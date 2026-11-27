package expo.modules.screenreader

import android.app.AppOpsManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.os.Process

/**
 * Keeps capture switched off except while a shopping/food app is in front: on when one comes to the
 * front, off the moment anything else does (payment apps refuse to work while any accessibility
 * service is on). After a cart is captured the service turns itself off and stays off until the
 * next switch into a shopping app.
 *
 * Battery: one small system call a second, only while the screen is on (stops when it goes off).
 * No wake locks, no alarms, no network, nothing written to disk. The notification Android requires
 * is posted once and never updated; without the notification permission (Splitter doesn't ask for
 * it) Android shows it only in the Task Manager, not in the notification shade.
 * Privacy: reads only which app is in front (Usage access), compares it with TargetApps, keeps nothing.
 */
class AppWatcher : Service() {
  private val handler = Handler(Looper.getMainLooper())
  private var foreground: String? = null
  private var checkedUntil = 0L
  private var polling = false

  private val tick = object : Runnable {
    override fun run() {
      check()
      if (polling) handler.postDelayed(this, CHECK_MS)
    }
  }

  private val screen = object : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
      when (intent.action) {
        Intent.ACTION_SCREEN_ON -> startPolling()
        Intent.ACTION_SCREEN_OFF -> stopPolling()
      }
    }
  }

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onCreate() {
    super.onCreate()
    showNotice()
    val filter = IntentFilter().apply {
      addAction(Intent.ACTION_SCREEN_ON)
      addAction(Intent.ACTION_SCREEN_OFF)
    }
    // Screen on/off come from the system; no other app can reach this receiver.
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) registerReceiver(screen, filter, RECEIVER_NOT_EXPORTED)
    else registerReceiver(screen, filter)
    checkedUntil = System.currentTimeMillis() - FIRST_LOOK_BACK_MS // first check finds the app in front now
    if (getSystemService(PowerManager::class.java).isInteractive) startPolling()
  }

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    if (!canRun(this)) {
      stopSelf()
      return START_NOT_STICKY
    }
    return START_STICKY // restarted if Android ever stops it
  }

  override fun onDestroy() {
    stopPolling()
    unregisterReceiver(screen)
    super.onDestroy()
  }

  private fun startPolling() {
    if (polling) return
    polling = true
    handler.post(tick)
  }

  private fun stopPolling() {
    polling = false
    handler.removeCallbacks(tick)
  }

  private fun check() {
    if (!canRun(this)) {
      stopSelf() // a permission was taken back: nothing useful to do
      return
    }
    // Only the events since the last check (plus a little overlap for late-recorded ones).
    val now = System.currentTimeMillis()
    val events = getSystemService(UsageStatsManager::class.java).queryEvents(checkedUntil - OVERLAP_MS, now)
    checkedUntil = now
    val event = UsageEvents.Event()
    var latest: String? = null
    var latestAt = 0L
    while (events.getNextEvent(event)) {
      if (event.eventType == RESUMED && event.timeStamp >= latestAt) {
        latest = event.packageName
        latestAt = event.timeStamp
      }
    }
    if (latest == null || latest == foreground) return
    foreground = latest
    if (TargetApps.isTarget(latest)) CaptureSwitch.enable(this) else CaptureSwitch.disable(this)
  }

  private fun showNotice() {
    val nm = getSystemService(NotificationManager::class.java)
    val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      nm.createNotificationChannel(
        NotificationChannel(CHANNEL, "Order watch", NotificationManager.IMPORTANCE_MIN).apply { setShowBadge(false) }
      )
      Notification.Builder(this, CHANNEL)
    } else {
      @Suppress("DEPRECATION") Notification.Builder(this)
    }
    val notice = builder
      .setSmallIcon(applicationInfo.icon)
      .setContentTitle("Splitter")
      .setContentText("Capture switches on only in food and grocery apps")
      .setOngoing(true)
      .build()
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
      startForeground(NOTICE_ID, notice, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE)
    } else {
      startForeground(NOTICE_ID, notice)
    }
  }

  companion object {
    private const val CHECK_MS = 1000L
    private const val OVERLAP_MS = 2000L
    private const val FIRST_LOOK_BACK_MS = 60 * 60_000L
    private const val CHANNEL = "order-watch"
    private const val NOTICE_ID = 1

    @Suppress("DEPRECATION")
    private val RESUMED =
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) UsageEvents.Event.ACTIVITY_RESUMED else UsageEvents.Event.MOVE_TO_FOREGROUND

    /** Both one-time grants are in place: switching capture (adb) and Usage access. */
    fun canRun(ctx: Context) = CaptureSwitch.canSwitch(ctx) && hasUsageAccess(ctx)

    fun hasUsageAccess(ctx: Context): Boolean {
      val ops = ctx.getSystemService(AppOpsManager::class.java)
      val mode = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
        ops.unsafeCheckOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), ctx.packageName)
      } else {
        @Suppress("DEPRECATION") ops.checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), ctx.packageName)
      }
      return if (mode == AppOpsManager.MODE_DEFAULT) {
        ctx.checkSelfPermission(android.Manifest.permission.PACKAGE_USAGE_STATS) == PackageManager.PERMISSION_GRANTED
      } else {
        mode == AppOpsManager.MODE_ALLOWED
      }
    }

    /** Starts the watcher if both grants are in place; safe to call again while it runs. */
    fun start(ctx: Context) {
      if (!canRun(ctx)) return
      val intent = Intent(ctx, AppWatcher::class.java)
      try {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) ctx.startForegroundService(intent) else ctx.startService(intent)
      } catch (e: IllegalStateException) {
        // Android refused a start from the background; the next app open or reboot starts it.
      }
    }
  }
}

/** Starts the watcher after a reboot or an app update. Only these system broadcasts are acted on. */
class WatcherStartReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    if (intent.action == Intent.ACTION_BOOT_COMPLETED || intent.action == Intent.ACTION_MY_PACKAGE_REPLACED) {
      AppWatcher.start(context)
    }
  }
}
