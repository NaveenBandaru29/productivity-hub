package app.minimal.wellbeing

import android.app.KeyguardManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.content.res.Configuration
import android.graphics.PixelFormat
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.HandlerThread
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.provider.Settings
import android.view.View
import android.view.WindowManager
import java.time.ZoneId

/**
 * Enforces "block when reached" limits without an Accessibility service.
 *
 * While the screen is on and unlocked it reads the foreground app from Usage Access about
 * once a second, and covers a restricted app with a "display over other apps" window.
 * It runs as a foreground service only while at least one blocking limit exists, and
 * stops itself otherwise. Usage totals and rules come from [UsageRepository], the same
 * evaluator the legacy [LimitRestrictionService] and the alerts use.
 */
class UsageLimitMonitorService : Service() {
  private val main = Handler(Looper.getMainLooper())
  private lateinit var thread: HandlerThread
  private lateinit var worker: Handler
  private var receiverRegistered = false

  // Worker-thread state. The foreground package is also read on the main thread.
  @Volatile private var foreground: String? = null
  private var eventsFrom = 0L
  private var checkAt = 0L
  private var runCheckedAt = 0L
  private var evaluated: String? = null

  // Main-thread state.
  private var overlay: View? = null
  private var displayed: Pair<String, LimitProgress>? = null

  private val screen = object : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
      if (intent.action == Intent.ACTION_SCREEN_OFF) {
        main.post { hide() }
        worker.removeCallbacks(tick)
      } else post(reset = true)
    }
  }

  private val tick = object : Runnable {
    override fun run() {
      val delay = try { step() } catch (_: RuntimeException) { IDLE_MS }
      worker.removeCallbacks(this)
      if (delay != null) worker.postDelayed(this, delay)
    }
  }

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onCreate() {
    super.onCreate()
    thread = HandlerThread("wellbeing-limit-monitor").also { it.start() }
    worker = Handler(thread.looper)
    val filter = IntentFilter().apply {
      addAction(Intent.ACTION_SCREEN_OFF)
      addAction(Intent.ACTION_USER_PRESENT)
      addAction(Intent.ACTION_TIME_CHANGED)
      addAction(Intent.ACTION_TIMEZONE_CHANGED)
      addAction(Intent.ACTION_DATE_CHANGED)
    }
    if (Build.VERSION.SDK_INT >= 33) registerReceiver(screen, filter, RECEIVER_NOT_EXPORTED)
    else @Suppress("UnspecifiedRegisterReceiverFlag") registerReceiver(screen, filter)
    receiverRegistered = true
    running = true
  }

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    // A started foreground service must call startForeground promptly, even if it then stops.
    if (!promote()) {
      stopSelf()
      return START_NOT_STICKY
    }
    post(reset = true)
    return START_STICKY
  }

  override fun onDestroy() {
    running = false
    if (receiverRegistered) {
      unregisterReceiver(screen)
      receiverRegistered = false
    }
    worker.removeCallbacksAndMessages(null)
    thread.quitSafely()
    hide()
    super.onDestroy()
  }

  override fun onConfigurationChanged(newConfig: Configuration) {
    super.onConfigurationChanged(newConfig)
    displayed?.let { (pkg, progress) ->
      hide()
      show(pkg, progress)
    }
  }

  private fun post(reset: Boolean) = worker.post {
    if (reset) {
      foreground = null
      evaluated = null
      eventsFrom = 0L
      checkAt = 0L
      runCheckedAt = 0L
    }
    tick.run()
  }

  /** One monitoring step on the worker thread. Returns the delay to the next step, or null to wait for the screen. */
  private fun step(): Long? {
    val now = System.currentTimeMillis()
    // Access and rules change rarely, and every change also calls reconcile(), so check them every 30 s.
    if (now - runCheckedAt >= RUN_CHECK_MS || now < runCheckedAt) {
      if (!shouldRun(this)) {
        main.post { hide(); stopSelf() }
        return null
      }
      runCheckedAt = now
    }
    if (!interactive()) {
      main.post { hide() }
      return null
    }
    if (eventsFrom == 0L) {
      foreground = runCatching { UsageRepository.restrictionForeground(this) }.getOrNull()
      eventsFrom = now
    } else {
      latestResumed(eventsFrom, now)?.let { foreground = it }
      eventsFrom = now
    }
    val pkg = foreground
    if (pkg == null || !LimitBlockScreen.eligible(this, pkg)) {
      evaluated = pkg
      main.post { hide() }
      return POLL_MS
    }
    if (pkg != evaluated || now >= checkAt) {
      evaluated = pkg
      checkAt = evaluate(pkg, now)
    }
    return POLL_MS
  }

  /** Shows or hides the block screen for [pkg] and returns when to measure it again. */
  private fun evaluate(pkg: String, now: Long): Long {
    val reading = runCatching { UsageRepository.restrictions(this, pkg) }.getOrNull()
    if (reading == null || reading.limits.isEmpty()) {
      main.post { hide() }
      // A matching rule can briefly lack observations at unlock or local midnight.
      return now + RETRY_MS
    }
    val zone = ZoneId.systemDefault()
    val resetAt = midnight(localDay(reading.now, reading.zone).plusDays(1), reading.zone)
    if (now >= resetAt || reading.zone != zone) {
      main.post { hide() }
      return now
    }
    val reached = reading.limits.firstOrNull { it.reached }
    if (reached == null) {
      main.post { if (displayed?.first == pkg) hide() }
      return now + minOf(resetAt - now, reading.limits.minOf { it.remainingMs }.coerceAtLeast(2_000L))
    }
    main.post { if (foreground == pkg) show(pkg, reached) }
    return resetAt
  }

  /** The package of the most recent activity resumed in [from, to), if any. */
  private fun latestResumed(from: Long, to: Long): String? {
    if (to <= from) return null
    val manager = getSystemService(UsageStatsManager::class.java)
    val events = try { manager.queryEvents(from - OVERLAP_MS, to) } catch (_: SecurityException) { null } ?: return null
    val event = UsageEvents.Event()
    var latest: String? = null
    var latestAt = Long.MIN_VALUE
    while (events.hasNextEvent()) {
      events.getNextEvent(event)
      // 1 is ACTIVITY_RESUMED (API 29+), formerly MOVE_TO_FOREGROUND.
      if (event.eventType == 1 && event.timeStamp >= latestAt) {
        latest = event.packageName
        latestAt = event.timeStamp
      }
    }
    return latest
  }

  private fun interactive() = getSystemService(PowerManager::class.java).isInteractive &&
    !getSystemService(KeyguardManager::class.java).isKeyguardLocked

  private fun hide() {
    overlay?.let { view ->
      try { getSystemService(WindowManager::class.java).removeViewImmediate(view) }
      catch (_: IllegalArgumentException) { }
    }
    overlay = null
    displayed = null
  }

  private fun show(pkg: String, progress: LimitProgress) {
    val key = pkg to progress
    if (displayed == key) return
    if (Build.VERSION.SDK_INT < 26 || !Settings.canDrawOverlays(this)) return
    hide()
    val label = AppLabels(this).get(pkg).label
    val view = LimitBlockScreen.build(this, label, progress, onHome = ::goHome, onReview = { review(progress) })
    val params = WindowManager.LayoutParams(
      WindowManager.LayoutParams.MATCH_PARENT, WindowManager.LayoutParams.MATCH_PARENT,
      WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
      WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN, PixelFormat.OPAQUE
    )
    try {
      getSystemService(WindowManager::class.java).addView(view, params)
      overlay = view
      displayed = key
    } catch (_: WindowManager.BadTokenException) { }
      catch (_: SecurityException) { }
      catch (_: IllegalStateException) { }
  }

  private fun goHome() {
    val home = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    try { startActivity(home) } catch (_: RuntimeException) { }
    hide()
    post(reset = true)
  }

  private fun review(progress: LimitProgress) {
    val uri = Uri.parse("productivityhub:///wellbeing").buildUpon()
      .appendQueryParameter("section", "limits").appendQueryParameter("ruleId", progress.rule.id).build()
    val open = Intent(Intent.ACTION_VIEW, uri).setPackage(packageName).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    try { startActivity(open) } catch (_: RuntimeException) { return }
    hide()
    post(reset = true)
  }

  private fun promote(): Boolean {
    val manager = getSystemService(NotificationManager::class.java)
    manager.createNotificationChannel(NotificationChannel(CHANNEL,
      getString(R.string.wellbeing_monitor_channel), NotificationManager.IMPORTANCE_MIN).apply { setShowBadge(false) })
    val uri = Uri.parse("productivityhub:///wellbeing").buildUpon().appendQueryParameter("section", "limits").build()
    val open = Intent(Intent.ACTION_VIEW, uri).setPackage(packageName)
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
    val content = PendingIntent.getActivity(this, NOTIFICATION_ID, open, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
    val meta = try {
      packageManager.getApplicationInfo(packageName, PackageManager.GET_META_DATA).metaData
    } catch (_: PackageManager.NameNotFoundException) { null }
    val smallIcon = meta?.getInt("expo.modules.notifications.default_notification_icon") ?: 0
    val notice = Notification.Builder(this, CHANNEL)
      .setContentTitle(getString(R.string.wellbeing_monitor_title))
      .setContentText(getString(R.string.wellbeing_monitor_text))
      .setSmallIcon(if (smallIcon != 0) smallIcon else android.R.drawable.ic_lock_idle_alarm)
      .setContentIntent(content).setOngoing(true).setShowWhen(false)
      .setVisibility(Notification.VISIBILITY_PUBLIC).build()
    return try {
      if (Build.VERSION.SDK_INT >= 34) startForeground(NOTIFICATION_ID, notice, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE)
      else startForeground(NOTIFICATION_ID, notice)
      true
    } catch (_: RuntimeException) { false }
  }

  companion object {
    private const val CHANNEL = "wellbeing-limit-monitor"
    private const val NOTIFICATION_ID = 4107
    private const val POLL_MS = 1_000L
    private const val IDLE_MS = 5_000L
    private const val RETRY_MS = 5_000L
    private const val OVERLAP_MS = 2_000L
    private const val RUN_CHECK_MS = 30_000L

    @Volatile private var running = false

    /** True when blocking has something to enforce and the user granted both accesses. */
    internal fun shouldRun(context: Context) = Build.VERSION.SDK_INT >= 28 &&
      Settings.canDrawOverlays(context) && UsageRepository.blockingActive(context)

    /**
     * Starts or nudges the monitor when blocking applies, stops it otherwise.
     * Android only lets an app start a foreground service from the background in some
     * cases (boot, a visible app), so a refused start is ignored and retried on the next call.
     */
    fun reconcile(context: Context) {
      val app = context.applicationContext
      val intent = Intent(app, UsageLimitMonitorService::class.java)
      val wanted = runCatching { shouldRun(app) }.getOrDefault(false)
      try {
        if (wanted) app.startForegroundService(intent)
        else if (running) app.stopService(intent)
      } catch (_: RuntimeException) { }
    }
  }
}

/** Restarts the monitor after a reboot or an app update. */
class UsageLimitMonitorBootReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    when (intent.action) {
      Intent.ACTION_BOOT_COMPLETED, Intent.ACTION_MY_PACKAGE_REPLACED -> {
        val pending = goAsync()
        Thread {
          try { UsageLimitMonitorService.reconcile(context) } finally { pending.finish() }
        }.start()
      }
    }
  }
}
