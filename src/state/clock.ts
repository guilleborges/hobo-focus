// Clock text in the phone's own format. Kept tiny (no React, no Expo) so the home screen
// widget can use it from its background task too.

/** A clock time in the phone's own format (14:35 or 2:35 PM). */
export function formatClock(ms: number): string {
  try {
    return new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  } catch {
    const d = new Date(ms);
    return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
  }
}
