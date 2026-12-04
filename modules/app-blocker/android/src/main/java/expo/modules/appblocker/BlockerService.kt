// Runs ONLY during a focus session. About once a second it asks UsageStatsManager which app is in
// front; EVERY time a blocked app comes to the front (again), it brings Hobodoro forward on
// hobodoro://blocked (at most once per COOLDOWN_MS, so it can never loop). Android 10+ only allows
// that from the background when the user granted "Display over other apps"; without it, it posts a
// heads-up notification instead.
// Stops itself at endsAt or when Usage access is turned off. Swiping the app away stops it too:
// the manifest declares it android:stopWithTask="true" (app.plugin.js), so Android does that for us.
// Safety rules (owner's phone, 2026-12-03: after "Close all", reopening Hobodoro closed it every time):
// - stop() while a start is still on its way never calls stopService() (Android kills the whole app
//   if a foreground service is stopped before startForeground()); it stops right after instead.
// - the service never stops itself while a newer start is on its way: finish() skips the stop when
//   pendingStarts > 0 and uses stopSelf(lastStartId), which Android ignores if a newer start is queued.
// - usage events from before this service started are ignored;
// - Hobodoro, the home screen, Settings, the dialer and the system UI are never treated as blocked;
// - loop guard: more than MAX_BOUNCES bounces in BOUNCE_WINDOW_MS -> notification only.
package expo.modules.appblocker

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper

class BlockerService : Service() {
  companion object {
    private const val SCHEME = "hobodoro" // default; JS passes this build's scheme as texts["scheme"] (Galaxy: "hobodoro-galaxy")
    private const val CHANNEL_ONGOING = "hobodoro-blocker"
    private const val CHANNEL_ALERT = "hobodoro-blocker-alert"
    private const val ONGOING_ID = 73001
    private const val ALERT_ID = 73002
    private const val POLL_MS = 1000L
    private const val FALLBACK_AFTER_MS = 1500L // still in the blocked app this long after we tried: notify
    private const val RETRY_MS = 5000L
    private const val COOLDOWN_MS = 1800L // never bounce twice within this time (no loops)
    private const val MAX_BOUNCES = 4 // at most this many bounces...
    private const val BOUNCE_WINDOW_MS = 10_000L // ...within this time; after that, notification only
    private val ALWAYS_ALLOWED = setOf("com.android.systemui", "android")

    private const val EXTRA_PACKAGES = "packages"
    private const val EXTRA_ENDS_AT = "endsAt"
    private const val EXTRA_TEXTS_KEYS = "textKeys"
    private const val EXTRA_TEXTS_VALUES = "textValues"

    @Volatile
    var running = false
      private set

    // startForegroundService() calls whose onStartCommand hasn't run yet, and a stop asked meanwhile.
    private val lock = Any()
    private var pendingStarts = 0
    private var pendingSince = 0L
    private var stopRequested = false
    private const val PENDING_STALE_MS = 15_000L // a start that never arrived (Android refused it) stops counting

    /** Called by onStartCommand right after startForeground(): true = a stop came in meanwhile, stop now. */
    private fun startArrived(): Boolean = synchronized(lock) {
      if (pendingStarts > 0) pendingStarts--
      val stopNow = stopRequested && pendingStarts == 0
      if (stopNow) stopRequested = false
      stopNow
    }

    /** Starts (or updates) the service. Returns false if Android refused (e.g. app in background). */
    fun start(ctx: Context, packages: List<String>, endsAtMs: Long, texts: Map<String, String>): Boolean {
      if (packages.isEmpty() || endsAtMs <= System.currentTimeMillis()) {
        stop(ctx)
        return false
      }
      val intent = Intent(ctx, BlockerService::class.java)
        .putStringArrayListExtra(EXTRA_PACKAGES, ArrayList(packages))
        .putExtra(EXTRA_ENDS_AT, endsAtMs)
        .putStringArrayListExtra(EXTRA_TEXTS_KEYS, ArrayList(texts.keys))
        .putStringArrayListExtra(EXTRA_TEXTS_VALUES, ArrayList(texts.values))
      synchronized(lock) {
        stopRequested = false
        pendingStarts++
        pendingSince = System.currentTimeMillis()
      }
      return try {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) ctx.startForegroundService(intent) else ctx.startService(intent)
        true
      } catch (e: Exception) {
        synchronized(lock) { if (pendingStarts > 0) pendingStarts-- }
        false
      }
    }

    /** True while a start is on its way (a start that never arrived stops counting after PENDING_STALE_MS). Call inside synchronized(lock). */
    private fun startPending(): Boolean {
      if (pendingStarts > 0 && System.currentTimeMillis() - pendingSince > PENDING_STALE_MS) pendingStarts = 0
      return pendingStarts > 0
    }

    fun stop(ctx: Context) {
      running = false // isRunning() is false as soon as a stop is asked, even if it happens a bit later
      synchronized(lock) {
        if (startPending()) {
          // Not started yet: stopService() now would make Android kill the app. Stop right after startForeground().
          stopRequested = true
          return
        }
        // Inside the lock, so a start() can't slip in between the check and the stop.
        try {
          ctx.stopService(Intent(ctx, BlockerService::class.java))
        } catch (e: Exception) {}
      }
    }
  }

  private val handler = Handler(Looper.getMainLooper())
  private var blocked: Set<String> = emptySet()
  private var endsAt = 0L
  private var texts: Map<String, String> = emptyMap()

  private var foreground: String? = null // the app in front, from usage events
  private var lastEventAt = 0L
  private var bouncedFor: String? = null // blocked app we last tried to send the user away from
  private var bouncedAt = 0L
  private var alerted = false
  private var lastTriggerAt = 0L // last bounce + alert (for the cooldown)
  private var pendingArrival = false // a blocked app came to the front and we haven't reacted yet
  private var startedAt = 0L // when this service started: older usage events are ignored
  private val bounceTimes = ArrayDeque<Long>() // recent bounces (loop guard)
  private var lastStartId = 0 // newest onStartCommand startId: stopSelf(lastStartId) never cancels a newer start

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    lastStartId = startId
    // Read the texts first (channel names and the ongoing note use them).
    if (intent != null) {
      val keys = intent.getStringArrayListExtra(EXTRA_TEXTS_KEYS) ?: arrayListOf()
      val values = intent.getStringArrayListExtra(EXTRA_TEXTS_VALUES) ?: arrayListOf()
      texts = keys.zip(values).toMap()
    }
    // Always call startForeground right away: Android kills a foreground-started service that doesn't.
    // Every exit below (also the early ones) comes AFTER this call.
    // If startForeground() itself throws (e.g. Android 12+ refusing a foreground start), we can't fix
    // that from here: we just stop. Android may still report the missed startForeground (rare, and
    // start() already returns false in the usual "app in background" case).
    createChannels()
    val notif = ongoingNotification()
    try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
        startForeground(ONGOING_ID, notif, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE)
      } else {
        startForeground(ONGOING_ID, notif)
      }
    } catch (e: Exception) {
      startArrived()
      finish()
      return START_NOT_STICKY
    }
    if (startArrived()) {
      finish() // stop() was called while this start was on its way
      return START_NOT_STICKY
    }

    if (intent == null) {
      finish() // restarted by the system without a session: nothing to guard
      return START_NOT_STICKY
    }
    // Never block Hobodoro itself, the home screen, Settings, the dialer or the system UI (recents).
    val never = protectedPackages(this).toSet() + ALWAYS_ALLOWED + packageName
    blocked = (intent.getStringArrayListExtra(EXTRA_PACKAGES) ?: arrayListOf()).filter { it !in never }.toSet()
    endsAt = intent.getLongExtra(EXTRA_ENDS_AT, 0L)
    if (blocked.isEmpty() || System.currentTimeMillis() >= endsAt) {
      finish()
      return START_NOT_STICKY
    }
    running = true
    if (startedAt == 0L) {
      startedAt = System.currentTimeMillis()
      lastEventAt = startedAt // only what happens from now on counts (not the app that was open before)
    }
    handler.removeCallbacks(tick)
    handler.post(tick)
    return START_NOT_STICKY
  }

  override fun onDestroy() {
    handler.removeCallbacks(tick)
    running = false
    super.onDestroy()
  }

  @Suppress("DEPRECATION")
  private fun finish() {
    handler.removeCallbacks(tick)
    running = false
    synchronized(lock) {
      // A newer start is on its way: don't stop, its onStartCommand decides (it calls startForeground first).
      if (startPending()) return
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
        stopForeground(Service.STOP_FOREGROUND_REMOVE)
      } else {
        stopForeground(true)
      }
      stopSelf(lastStartId) // Android ignores this if a newer start was already queued
    }
  }

  private val tick = object : Runnable {
    override fun run() {
      val now = System.currentTimeMillis()
      if (now >= endsAt || !hasUsageAccess(this@BlockerService)) {
        finish()
        return
      }
      try {
        checkForeground(now)
      } catch (e: Exception) {
        // Never crash the app over one bad poll.
      }
      handler.postDelayed(this, POLL_MS)
    }
  }

  private fun checkForeground(now: Long) {
    val arrived = updateForeground(now)
    val fg = foreground
    if (fg == null || fg !in blocked) {
      // Hobodoro, the home screen or any allowed app is in front: the next blocked app counts as new.
      bouncedFor = null
      pendingArrival = false
      return
    }
    if (arrived || bouncedFor != fg) pendingArrival = true
    if (pendingArrival && now - lastTriggerAt >= COOLDOWN_MS) {
      pendingArrival = false
      bouncedFor = fg
      bouncedAt = now
      lastTriggerAt = now
      alerted = false
      if (tooManyBounces(now) || !bringBack(fg)) {
        alerted = true
        alert(fg)
      }
      return
    }
    if (bouncedFor != fg) return // waiting for the cooldown
    // We already tried and the user is still in the blocked app: Android said no. Notify instead.
    if (!alerted && now - bouncedAt >= FALLBACK_AFTER_MS) {
      alerted = true
      alert(fg)
    }
    if (now - bouncedAt >= RETRY_MS) {
      bouncedAt = now
      if (!tooManyBounces(now)) bringBack(fg)
    }
  }

  /** Loop guard: true when we already bounced MAX_BOUNCES times in the last BOUNCE_WINDOW_MS. Else counts this one. */
  private fun tooManyBounces(now: Long): Boolean {
    while (bounceTimes.isNotEmpty() && now - bounceTimes.first() >= BOUNCE_WINDOW_MS) bounceTimes.removeFirst()
    if (bounceTimes.size >= MAX_BOUNCES) return true
    bounceTimes.addLast(now)
    return false
  }

  /**
   * Reads new usage events and remembers the last app that came to the front.
   * Returns true if a blocked app ARRIVED (came to the front from a different app) since the last
   * poll. Checked per event, so "Instagram -> Home -> Instagram" inside one second still counts.
   */
  @Suppress("DEPRECATION")
  private fun updateForeground(now: Long): Boolean {
    val usm = getSystemService(Context.USAGE_STATS_SERVICE) as? UsageStatsManager ?: return false
    val events = usm.queryEvents(lastEventAt - 1000L, now) ?: return false
    val e = UsageEvents.Event()
    var newest = lastEventAt
    var arrived = false
    while (events.hasNextEvent()) {
      events.getNextEvent(e)
      if (e.timeStamp <= lastEventAt) continue
      if (e.eventType == UsageEvents.Event.MOVE_TO_FOREGROUND) {
        val pkg = e.packageName
        if (pkg != null) {
          if (pkg != foreground && pkg in blocked) arrived = true
          foreground = pkg
        }
      }
      if (e.timeStamp > newest) newest = e.timeStamp
    }
    lastEventAt = newest
    return arrived
  }

  private fun blockedUri(pkg: String): Uri {
    val label = appLabel(this, pkg)
    val scheme = texts["scheme"]?.takeIf { it.matches(Regex("[a-z][a-z0-9+.-]*")) } ?: SCHEME
    return Uri.parse("$scheme://blocked?app=${Uri.encode(pkg)}&label=${Uri.encode(label)}")
  }

  private fun openIntent(pkg: String): Intent =
    Intent(Intent.ACTION_VIEW, blockedUri(pkg))
      .setPackage(packageName)
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_REORDER_TO_FRONT or Intent.FLAG_ACTIVITY_SINGLE_TOP)

  /**
   * Tries to bring Hobodoro to the front. Returns true only when Android will allow it: before
   * Android 10, or when "Display over other apps" is granted. Otherwise Android 10+ silently
   * ignores the start, so we return false and the caller posts the notification right away.
   */
  private fun bringBack(pkg: String): Boolean {
    val allowed = Build.VERSION.SDK_INT < Build.VERSION_CODES.Q || canDrawOverlays(this)
    return try {
      startActivity(openIntent(pkg))
      allowed
    } catch (e: Exception) {
      false
    }
  }

  /** Fallback: heads-up notification that opens the blocked screen. */
  @Suppress("DEPRECATION")
  private fun alert(pkg: String) {
    val label = appLabel(this, pkg)
    val pi = PendingIntent.getActivity(
      this,
      1,
      openIntent(pkg),
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )
    val title = (texts["alertTitle"] ?: "{app} is blocked during focus").replace("{app}", label)
    val body = (texts["alertBody"] ?: "Back to your focus session.").replace("{app}", label)
    val n = builder(CHANNEL_ALERT)
      .setContentTitle(title)
      .setContentText(body)
      .setContentIntent(pi)
      .setAutoCancel(true)
      .setCategory(Notification.CATEGORY_REMINDER)
      .apply {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
          setPriority(Notification.PRIORITY_HIGH)
          setDefaults(Notification.DEFAULT_VIBRATE)
        }
      }
      .build()
    try {
      // Cancel first so a repeat visit pops up (heads-up) again instead of silently updating.
      notificationManager()?.cancel(ALERT_ID)
      notificationManager()?.notify(ALERT_ID, n)
    } catch (e: Exception) {}
  }

  @Suppress("DEPRECATION")
  private fun ongoingNotification(): Notification {
    val launch = packageManager.getLaunchIntentForPackage(packageName)
    val pi = launch?.let {
      PendingIntent.getActivity(this, 0, it, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    }
    return builder(CHANNEL_ONGOING)
      .setContentTitle(texts["ongoingTitle"] ?: "App blocker is on")
      .setContentText(texts["ongoingBody"] ?: "Blocked apps stay closed until the session ends.")
      .setOngoing(true)
      .apply { if (pi != null) setContentIntent(pi) }
      .apply {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
          setPriority(Notification.PRIORITY_LOW)
        }
      }
      .build()
  }

  @Suppress("DEPRECATION")
  private fun builder(channel: String): Notification.Builder {
    val b = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      Notification.Builder(this, channel)
    } else {
      Notification.Builder(this)
    }
    return b.setSmallIcon(R.drawable.hobo_blocker_small_icon).setShowWhen(false)
  }

  private fun notificationManager(): NotificationManager? =
    getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager

  private fun createChannels() {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    val nm = notificationManager() ?: return
    val ongoingName = texts["ongoingChannel"] ?: "App blocker"
    val alertName = texts["alertChannel"] ?: "Blocked app alerts"
    nm.createNotificationChannel(
      NotificationChannel(CHANNEL_ONGOING, ongoingName, NotificationManager.IMPORTANCE_LOW).apply { setShowBadge(false) },
    )
    nm.createNotificationChannel(
      NotificationChannel(CHANNEL_ALERT, alertName, NotificationManager.IMPORTANCE_HIGH).apply { enableVibration(true) },
    )
  }
}
