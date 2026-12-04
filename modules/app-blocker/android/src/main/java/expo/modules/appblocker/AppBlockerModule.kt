// Hobodoro app blocker: the JS door to Usage access, the app list and the blocking service.
// Spec: docs/specs/phase-3b.md section 5. Uses UsageStats (not AccessibilityService).
package expo.modules.appblocker

import android.app.AppOpsManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Process
import android.provider.Settings
import android.telecom.TelecomManager
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class AppBlockerModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw IllegalStateException("No Android context")

  override fun definition() = ModuleDefinition {
    Name("HoboAppBlocker")

    Function("hasUsageAccess") {
      hasUsageAccess(context)
    }

    Function("openUsageAccessSettings") {
      val intent = Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      try {
        (appContext.currentActivity ?: context).startActivity(intent)
        true
      } catch (e: Exception) {
        false
      }
    }

    // "Display over other apps": when granted, Android 10+ lets the service bring Hobodoro to the front.
    Function("canDrawOverlays") {
      canDrawOverlays(context)
    }

    Function("openOverlaySettings") {
      val intent = Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + context.packageName))
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      try {
        (appContext.currentActivity ?: context).startActivity(intent)
        true
      } catch (e: Exception) {
        false
      }
    }

    AsyncFunction("listLaunchableApps") {
      listLaunchableApps(context)
    }

    // Apps that must never be blocked on this phone: Hobodoro, the home screen, Settings, the dialer.
    Function("protectedPackages") {
      protectedPackages(context)
    }

    Function("startBlocking") { packages: List<String>, endsAtMs: Double, texts: Map<String, String> ->
      BlockerService.start(context, packages, endsAtMs.toLong(), texts)
    }

    Function("stopBlocking") {
      BlockerService.stop(context)
      true
    }

    Function("isRunning") {
      BlockerService.running
    }
  }
}

@Suppress("DEPRECATION")
internal fun hasUsageAccess(ctx: Context): Boolean {
  val ops = ctx.getSystemService(Context.APP_OPS_SERVICE) as? AppOpsManager ?: return false
  val mode = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
    ops.unsafeCheckOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), ctx.packageName)
  } else {
    ops.checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), ctx.packageName)
  }
  if (mode == AppOpsManager.MODE_DEFAULT) {
    // Some phones leave the op at "default": then the normal permission check decides.
    return ctx.checkCallingOrSelfPermission(android.Manifest.permission.PACKAGE_USAGE_STATS) == PackageManager.PERMISSION_GRANTED
  }
  return mode == AppOpsManager.MODE_ALLOWED
}

/** "Display over other apps" granted (always true before Android 6, where it is granted at install). */
internal fun canDrawOverlays(ctx: Context): Boolean =
  if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) Settings.canDrawOverlays(ctx) else true

private fun launcherIntent() = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)

/** Apps with a launcher icon (visible thanks to the <queries> launcher intent; no QUERY_ALL_PACKAGES). */
@Suppress("DEPRECATION")
internal fun listLaunchableApps(ctx: Context): List<Map<String, String>> {
  val pm = ctx.packageManager
  val infos = pm.queryIntentActivities(launcherIntent(), 0)
  val skip = protectedPackages(ctx).toSet()
  val seen = HashSet<String>()
  val out = ArrayList<Map<String, String>>()
  for (info in infos) {
    val pkg = info.activityInfo?.packageName ?: continue
    if (pkg in skip || !seen.add(pkg)) continue
    val label = try {
      info.loadLabel(pm).toString()
    } catch (e: Exception) {
      pkg
    }
    out.add(mapOf("packageName" to pkg, "label" to label))
  }
  out.sortBy { it["label"]?.lowercase() }
  return out
}

@Suppress("DEPRECATION")
internal fun protectedPackages(ctx: Context): List<String> {
  val pm = ctx.packageManager
  val out = linkedSetOf(ctx.packageName)
  try {
    pm.resolveActivity(Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME), PackageManager.MATCH_DEFAULT_ONLY)
      ?.activityInfo?.packageName?.let { if (it != "android") out.add(it) }
  } catch (e: Exception) {}
  try {
    pm.resolveActivity(Intent(Settings.ACTION_SETTINGS), PackageManager.MATCH_DEFAULT_ONLY)
      ?.activityInfo?.packageName?.let { out.add(it) }
  } catch (e: Exception) {}
  try {
    (ctx.getSystemService(Context.TELECOM_SERVICE) as? TelecomManager)?.defaultDialerPackage?.let { out.add(it) }
  } catch (e: Exception) {}
  return out.toList()
}

/** The user-visible name of an app (falls back to the package name). */
@Suppress("DEPRECATION")
internal fun appLabel(ctx: Context, pkg: String): String = try {
  val pm = ctx.packageManager
  pm.getApplicationLabel(pm.getApplicationInfo(pkg, 0)).toString()
} catch (e: Exception) {
  pkg
}
