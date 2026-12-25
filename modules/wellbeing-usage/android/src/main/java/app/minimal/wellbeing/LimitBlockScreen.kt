package app.minimal.wellbeing

import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.res.ColorStateList
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.graphics.drawable.RippleDrawable
import android.os.Build
import android.provider.Settings
import android.telecom.TelecomManager
import android.view.Gravity
import android.view.View
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView

/**
 * The full-screen "limit reached" view used by [UsageLimitMonitorService].
 * It mirrors the layout of the legacy [LimitRestrictionService] screen, which stays unchanged.
 */
internal object LimitBlockScreen {
  fun build(context: Context, label: String, progress: LimitProgress, onHome: () -> Unit, onReview: () -> Unit): View {
    val bg = context.getColor(R.color.wellbeing_limit_background)
    val fg = context.getColor(R.color.wellbeing_limit_text)
    val surface = context.getColor(R.color.wellbeing_limit_surface)
    val action = context.getColor(R.color.wellbeing_limit_action)
    val onAction = context.getColor(R.color.wellbeing_limit_on_action)
    val density = context.resources.displayMetrics.density
    fun dp(value: Int) = (density * value).toInt()

    val panel = LinearLayout(context).apply {
      orientation = LinearLayout.VERTICAL
      gravity = Gravity.CENTER
      setPadding(dp(24), dp(28), dp(24), dp(24))
      background = GradientDrawable().apply {
        setColor(surface)
        cornerRadius = dp(24).toFloat()
      }
      if (Build.VERSION.SDK_INT >= 28) accessibilityPaneTitle = context.getString(R.string.wellbeing_limit_reached)
    }
    fun text(size: Float, value: String, heading: Boolean = false) = TextView(context).apply {
      text = value
      textSize = size
      gravity = Gravity.CENTER
      setTextColor(fg)
      setPadding(0, 0, 0, dp(16))
      if (heading) {
        setTypeface(typeface, Typeface.BOLD)
        if (Build.VERSION.SDK_INT >= 28) isAccessibilityHeading = true
      }
    }
    panel.addView(text(26f, context.getString(R.string.wellbeing_blocked_app, label), true))
    panel.addView(text(16f, context.getString(R.string.wellbeing_block_details,
      usageDuration(progress.usedMs), usageDuration(progress.rule.budgetMs), progress.label)))
    fun button(title: Int, primary: Boolean, body: () -> Unit) = Button(context).apply {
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
      setOnClickListener { body() }
    }
    panel.addView(button(R.string.wellbeing_go_home, primary = true, body = onHome))
    panel.addView(button(R.string.wellbeing_review_limit, primary = false, body = onReview))
    return ScrollView(context).apply {
      if (Build.VERSION.SDK_INT >= 29) isForceDarkAllowed = false
      isFillViewport = true
      setBackgroundColor(bg)
      addView(LinearLayout(context).apply {
        gravity = Gravity.CENTER
        setPadding(dp(24), dp(24), dp(24), dp(24))
        addView(panel, LinearLayout.LayoutParams(dp(360).coerceAtMost(
          (context.resources.displayMetrics.widthPixels - dp(48)).coerceAtLeast(dp(160))), LinearLayout.LayoutParams.WRAP_CONTENT))
      })
    }
  }

  /** Never cover system screens, the dialer, the keyboard or the launcher. */
  @Suppress("DEPRECATION")
  fun eligible(context: Context, pkg: String): Boolean {
    val pm = context.packageManager
    if (pkg == context.packageName || pkg == "android" || pkg == "com.android.settings" || pkg == "com.android.systemui" ||
      pkg == "com.android.permissioncontroller" || pkg == "com.google.android.permissioncontroller") return false
    val settings = Intent(Settings.ACTION_SETTINGS)
    if (pm.queryIntentActivities(settings, PackageManager.MATCH_DEFAULT_ONLY).any { it.activityInfo.packageName == pkg }) return false
    if (context.getSystemService(TelecomManager::class.java)?.defaultDialerPackage == pkg) return false
    if (Settings.Secure.getString(context.contentResolver, Settings.Secure.DEFAULT_INPUT_METHOD)?.substringBefore("/") == pkg) return false
    val home = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME)
    if (pm.queryIntentActivities(home, PackageManager.MATCH_DEFAULT_ONLY).any { it.activityInfo.packageName == pkg }) return false
    val launch = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER).setPackage(pkg)
    return pm.queryIntentActivities(launch, 0).isNotEmpty()
  }
}
