package app.minimal.wellbeing

import android.accessibilityservice.AccessibilityService
import android.accessibilityservice.AccessibilityServiceInfo
import android.app.AppOpsManager
import android.app.KeyguardManager
import android.content.BroadcastReceiver
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.content.res.ColorStateList
import android.content.res.Configuration
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.graphics.drawable.RippleDrawable
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.PowerManager
import android.provider.Settings
import android.telecom.TelecomManager
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityManager
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import java.util.concurrent.Executors

/**
 * Watches foreground package changes only. The system owns activation and the
 * selected daily rules come from the same evaluator as the app's alerts.
 */
class LimitRestrictionService : AccessibilityService() {
  private val main = Handler(Looper.getMainLooper())
  private val worker = Executors.newSingleThreadExecutor()
  private var foreground: String? = null
  private var overlay: View? = null
  private var displayed: Pair<String, LimitProgress>? = null
  private var pending: Runnable? = null
  private var revision = 0
  private var registered = false
  private var connected = false

  private val changed = object : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
      if (intent.action == Intent.ACTION_SCREEN_OFF) select(null)
      else if (foreground != null) evaluate(clear = true)
      else recoverForeground()
    }
  }
  private val accessChange = AppOpsManager.OnOpChangedListener { _, _ ->
    main.post { if (connected) evaluate(clear = true) }
  }

  override fun onServiceConnected() {
    super.onServiceConnected()
    connected = true
    current = this
    if (!registered) {
      val filter = IntentFilter().apply {
        addAction(Intent.ACTION_SCREEN_OFF)
        addAction(Intent.ACTION_USER_PRESENT)
        addAction(Intent.ACTION_TIME_CHANGED)
        addAction(Intent.ACTION_TIMEZONE_CHANGED)
      }
      if (Build.VERSION.SDK_INT >= 33) registerReceiver(changed, filter, RECEIVER_NOT_EXPORTED)
      else @Suppress("UnspecifiedRegisterReceiverFlag") registerReceiver(changed, filter)
      getSystemService(AppOpsManager::class.java).startWatchingMode(AppOpsManager.OPSTR_GET_USAGE_STATS, packageName, accessChange)
      registered = true
    }
    recoverForeground()
  }

  override fun onAccessibilityEvent(event: AccessibilityEvent) {
    if (!connected || event.eventType != AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED) return
    val pkg = event.packageName?.toString()
    // Ignore the service's own overlay events while still handling hub activity navigation.
    if (pkg == packageName && overlay != null && event.className?.toString()?.startsWith(packageName) != true) return
    if (pkg != foreground) select(pkg)
  }

  override fun onInterrupt() = select(null)

  override fun onUnbind(intent: Intent?): Boolean {
    disconnect()
    return super.onUnbind(intent)
  }
  override fun onDestroy() {
    disconnect()
    worker.shutdownNow()
    super.onDestroy()
  }

  private fun disconnect() {
    connected = false
    if (current === this) current = null
    select(null)
    if (registered) {
      unregisterReceiver(changed)
      getSystemService(AppOpsManager::class.java).stopWatchingMode(accessChange)
      registered = false
    }
  }

  private fun recoverForeground() {
    if (!connected || !interactive()) return
    val request = ++revision
    worker.execute {
      val pkg = runCatching { UsageRepository.restrictionForeground(this) }.getOrNull()
      main.post { if (connected && revision == request) select(pkg) }
    }
  }

  private fun select(pkg: String?) {
    foreground = pkg
    evaluate(clear = true)
  }

  private fun invalidate() {
    main.post {
      if (connected) {
        if (foreground == null) recoverForeground()
        else evaluate(clear = true)
      }
    }
  }

  private fun evaluate(clear: Boolean = false, retryMissingCoverage: Boolean = true) {
    val request = ++revision
    pending?.let(main::removeCallbacks)
    pending = null
    if (clear) hide()
    val pkg = foreground ?: return
    if (!connected || !interactive() || pkg == packageName) {
      hide()
      return
    }
    worker.execute {
      val reading = runCatching {
        if (isEligibleApp(pkg)) UsageRepository.restrictions(this, pkg) else null
      }.getOrNull()
      main.post {
        if (revision != request || !connected) return@post
        if (reading == null || !interactive()) {
          hide()
          return@post
        }
        if (reading.limits.isEmpty()) {
          hide()
          // A matching rule can briefly lack observations at unlock or local midnight.
          if (retryMissingCoverage) {
            pending = Runnable { evaluate(retryMissingCoverage = false) }.also { main.postDelayed(it, 1_000L) }
          }
          return@post
        }
        val now = System.currentTimeMillis()
        val resetAt = midnight(localDay(reading.now, reading.zone).plusDays(1), reading.zone)
        if (now >= resetAt || reading.zone != java.time.ZoneId.systemDefault()) {
          hide()
          evaluate()
          return@post
        }
        val reached = reading.limits.firstOrNull { it.reached }
        if (reached == null) hide() else show(pkg, reached)
        val next = if (reached != null) resetAt - now else {
          // The timer only wakes for an applicable foreground app, then checks measured time again.
          minOf(resetAt - now, reading.limits.minOf { it.remainingMs }.coerceAtLeast(2_000L))
        }
        pending = Runnable { evaluate() }.also { main.postDelayed(it, next.coerceAtLeast(1L)) }
      }
    }
  }

  private fun interactive() = getSystemService(PowerManager::class.java).isInteractive &&
    !getSystemService(KeyguardManager::class.java).isKeyguardLocked

  @Suppress("DEPRECATION")
  private fun isEligibleApp(pkg: String): Boolean {
    val pm = packageManager
    if (pkg == "android" || pkg == "com.android.settings" || pkg == "com.android.systemui" ||
      pkg == "com.android.permissioncontroller" || pkg == "com.google.android.permissioncontroller") return false
    val settings = Intent(Settings.ACTION_SETTINGS)
    if (pm.queryIntentActivities(settings, PackageManager.MATCH_DEFAULT_ONLY).any { it.activityInfo.packageName == pkg }) return false
    if (getSystemService(TelecomManager::class.java)?.defaultDialerPackage == pkg) return false
    if (Settings.Secure.getString(contentResolver, Settings.Secure.DEFAULT_INPUT_METHOD)?.substringBefore("/") == pkg) return false
    val home = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME)
    if (pm.queryIntentActivities(home, PackageManager.MATCH_DEFAULT_ONLY).any { it.activityInfo.packageName == pkg }) return false
    val launch = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER).setPackage(pkg)
    return pm.queryIntentActivities(launch, 0).isNotEmpty()
  }

  override fun onConfigurationChanged(newConfig: Configuration) {
    super.onConfigurationChanged(newConfig)
    displayed?.let { (pkg, progress) ->
      hide()
      show(pkg, progress)
    }
  }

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
    hide()
    val label = AppLabels(this).get(pkg).label
    val bg = getColor(R.color.wellbeing_limit_background)
    val fg = getColor(R.color.wellbeing_limit_text)
    val surface = getColor(R.color.wellbeing_limit_surface)
    val action = getColor(R.color.wellbeing_limit_action)
    val onAction = getColor(R.color.wellbeing_limit_on_action)
    val density = resources.displayMetrics.density
    fun dp(value: Int) = (density * value).toInt()

    val panel = LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      gravity = Gravity.CENTER
      setPadding(dp(24), dp(28), dp(24), dp(24))
      background = GradientDrawable().apply {
        setColor(surface)
        cornerRadius = dp(24).toFloat()
      }
      accessibilityPaneTitle = getString(R.string.wellbeing_limit_reached)
    }
    fun text(size: Float, value: String, heading: Boolean = false) = TextView(this).apply {
      text = value
      textSize = size
      gravity = Gravity.CENTER
      setTextColor(fg)
      setPadding(0, 0, 0, dp(16))
      if (heading) {
        setTypeface(typeface, Typeface.BOLD)
        isAccessibilityHeading = true
      }
    }
    panel.addView(text(26f, getString(R.string.wellbeing_blocked_app, label), true))
    panel.addView(text(16f, getString(R.string.wellbeing_block_details,
      usageDuration(progress.usedMs), usageDuration(progress.rule.budgetMs), progress.label)))
    fun button(title: Int, primary: Boolean, actionBody: () -> Unit) = Button(this).apply {
      setText(title)
      isAllCaps = false
      val ink = if (primary) onAction else action
      val shape = GradientDrawable().apply {
        cornerRadius = dp(14).toFloat()
        setColor(if (primary) action else surface)
        if (!primary) setStroke(dp(1).coerceAtLeast(1), action)
      }
      val ripple = Color.argb(32, Color.red(ink), Color.green(ink), Color.blue(ink))
      backgroundTintList = null
      background = RippleDrawable(ColorStateList.valueOf(ripple), shape, null)
      stateListAnimator = null
      setTextColor(ink)
      setTypeface(typeface, Typeface.BOLD)
      setPadding(dp(16), dp(10), dp(16), dp(10))
      layoutParams = LinearLayout.LayoutParams(
        LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT
      ).apply { if (!primary) topMargin = dp(8) }
      minHeight = dp(48)
      setOnClickListener { actionBody() }
    }
    panel.addView(button(R.string.wellbeing_go_home, primary = true) {
      if (performGlobalAction(GLOBAL_ACTION_HOME)) select(null)
    })
    panel.addView(button(R.string.wellbeing_review_limit, primary = false) {
      val uri = Uri.parse("productivityhub:///wellbeing").buildUpon()
        .appendQueryParameter("section", "limits").appendQueryParameter("ruleId", progress.rule.id).build()
      val open = Intent(Intent.ACTION_VIEW, uri).setPackage(packageName).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      try {
        startActivity(open)
        select(null)
      } catch (_: android.content.ActivityNotFoundException) { }
        catch (_: SecurityException) { }
    })
    val container = ScrollView(this).apply {
      if (Build.VERSION.SDK_INT >= 29) isForceDarkAllowed = false
      isFillViewport = true
      setBackgroundColor(bg)
      addView(LinearLayout(context).apply {
        gravity = Gravity.CENTER
        setPadding(dp(24), dp(24), dp(24), dp(24))
        addView(panel, LinearLayout.LayoutParams(dp(360).coerceAtMost(
          (resources.displayMetrics.widthPixels - dp(48)).coerceAtLeast(dp(160))), LinearLayout.LayoutParams.WRAP_CONTENT))
      })
    }
    val params = WindowManager.LayoutParams(
      WindowManager.LayoutParams.MATCH_PARENT, WindowManager.LayoutParams.MATCH_PARENT,
      WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY, 0, PixelFormat.OPAQUE
    )
    try {
      getSystemService(WindowManager::class.java).addView(container, params)
      overlay = container
      displayed = key
    } catch (_: WindowManager.BadTokenException) { }
      catch (_: SecurityException) { }
  }

  companion object {
    @Volatile private var current: LimitRestrictionService? = null
    fun connected() = current != null
    fun reconcile() = current?.invalidate()

    @Suppress("DEPRECATION")
    fun supported(context: Context): Boolean {
      val component = ComponentName(context, LimitRestrictionService::class.java)
      return try {
        context.packageManager.getServiceInfo(component, 0).enabled
      } catch (_: PackageManager.NameNotFoundException) {
        false
      }
    }

    fun enabled(context: Context): Boolean {
      val service = ComponentName(context, LimitRestrictionService::class.java)
      return context.getSystemService(AccessibilityManager::class.java)
        .getEnabledAccessibilityServiceList(AccessibilityServiceInfo.FEEDBACK_ALL_MASK)
        .any { ComponentName(it.resolveInfo.serviceInfo.packageName, it.resolveInfo.serviceInfo.name) == service }
    }
  }
}
