package expo.modules.screenreader

import android.Manifest
import android.content.ComponentName
import android.content.Context
import android.content.pm.PackageManager
import android.provider.Settings

/**
 * Switches the capture service on and off by writing the accessibility setting directly. That
 * needs a permission only adb can grant, once:
 *   adb shell pm grant com.splitter.app android.permission.WRITE_SECURE_SETTINGS
 * Only Splitter's own entry is ever added or removed; other accessibility services are left as they are.
 */
internal object CaptureSwitch {
  fun canSwitch(ctx: Context) =
    ctx.checkSelfPermission(Manifest.permission.WRITE_SECURE_SETTINGS) == PackageManager.PERMISSION_GRANTED

  fun isEnabled(ctx: Context) = enabledServices(ctx).any { isMe(ctx, it) }

  fun enable(ctx: Context) {
    if (!canSwitch(ctx) || isEnabled(ctx)) return
    val me = ComponentName(ctx, ScreenDumpService::class.java).flattenToString()
    val cr = ctx.contentResolver
    Settings.Secure.putString(cr, Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES, (enabledServices(ctx) + me).joinToString(":"))
    Settings.Secure.putInt(cr, Settings.Secure.ACCESSIBILITY_ENABLED, 1)
  }

  fun disable(ctx: Context) {
    if (!canSwitch(ctx) || !isEnabled(ctx)) return
    val others = enabledServices(ctx).filterNot { isMe(ctx, it) }
    Settings.Secure.putString(ctx.contentResolver, Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES, others.joinToString(":"))
  }

  private fun isMe(ctx: Context, entry: String): Boolean {
    val me = ComponentName(ctx, ScreenDumpService::class.java)
    return entry.equals(me.flattenToString(), ignoreCase = true) || entry.equals(me.flattenToShortString(), ignoreCase = true)
  }

  private fun enabledServices(ctx: Context) =
    (Settings.Secure.getString(ctx.contentResolver, Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES) ?: "")
      .split(':')
      .filter { it.isNotBlank() }
}
