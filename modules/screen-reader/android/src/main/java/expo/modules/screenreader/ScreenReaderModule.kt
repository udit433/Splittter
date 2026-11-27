package expo.modules.screenreader

import android.content.Context
import android.content.Intent
import android.provider.Settings
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class ScreenReaderModule : Module() {
  private val context: Context
    get() = requireNotNull(appContext.reactContext) { "React context not available" }

  override fun definition() = ModuleDefinition {
    Name("ScreenReader")

    Function("isServiceEnabled") { CaptureSwitch.isEnabled(context) }

    Function("canSwitchCapture") { CaptureSwitch.canSwitch(context) }

    Function("hasUsageAccess") { AppWatcher.hasUsageAccess(context) }

    Function("startWatcher") { AppWatcher.start(context) }

    Function("openUsageAccessSettings") {
      context.startActivity(Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    }

    Function("openAccessibilitySettings") {
      context.startActivity(
        Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      )
    }

    Function("getDumps") {
      val appDirs = ScreenDumpService.dumpDir(context).listFiles() ?: emptyArray()
      appDirs.flatMap { appDir ->
        (appDir.listFiles() ?: emptyArray()).map { f -> appDir.name to f }
      }.sortedByDescending { (_, f) -> f.lastModified() }.map { (pkg, f) ->
        mapOf(
          "packageName" to pkg,
          "file" to f.name,
          "savedAt" to f.lastModified().toDouble(),
          "text" to f.readText()
        )
      }
    }

    Function("clearDumps") {
      ScreenDumpService.dumpDir(context).deleteRecursively()
      Unit
    }
  }
}
