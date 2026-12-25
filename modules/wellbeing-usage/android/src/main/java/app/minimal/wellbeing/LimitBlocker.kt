package app.minimal.wellbeing

import android.content.ActivityNotFoundException
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.PowerManager
import android.provider.Settings

/**
 * Chooses how daily limits are enforced, based on which component the build declares.
 *
 * - "overlay" (default): [UsageLimitMonitorService] reads the foreground app from Usage Access
 *   and covers it with a "display over other apps" window. Nothing here needs an
 *   Accessibility service, so Play Protect does not block sideloaded installs.
 * - "accessibility" (legacy): the original [LimitRestrictionService]. It is kept unchanged and
 *   only declared when the build sets WELLBEING_BLOCKING_MODE=accessibility.
 *
 * The plugin plugins/with-wellbeing-blocking.js declares at most one of the two.
 */
internal object LimitBlocker {
  const val OVERLAY = "overlay"
  const val ACCESSIBILITY = "accessibility"

  @Suppress("DEPRECATION")
  private fun declared(context: Context, type: Class<*>): Boolean = try {
    context.packageManager.getServiceInfo(ComponentName(context, type), 0).enabled
  } catch (_: PackageManager.NameNotFoundException) { false }

  fun mode(context: Context): String? = when {
    declared(context, UsageLimitMonitorService::class.java) -> OVERLAY
    LimitRestrictionService.supported(context) -> ACCESSIBILITY
    else -> null
  }

  fun supported(context: Context) = mode(context) != null

  /** The user has granted the access this mode needs. */
  fun enabled(context: Context) = when (mode(context)) {
    OVERLAY -> Build.VERSION.SDK_INT < 23 || Settings.canDrawOverlays(context)
    ACCESSIBILITY -> LimitRestrictionService.enabled(context)
    else -> false
  }

  /** Blocking can act now. The overlay monitor starts on demand, so access is enough. */
  fun connected(context: Context) = when (mode(context)) {
    OVERLAY -> enabled(context)
    ACCESSIBILITY -> LimitRestrictionService.connected()
    else -> false
  }

  /**
   * The app's battery use is unrestricted. Some phones, such as those with HyperOS, otherwise
   * freeze the app in the background, foreground service included, and blocking stops.
   */
  fun batteryUnrestricted(context: Context) =
    context.getSystemService(PowerManager::class.java).isIgnoringBatteryOptimizations(context.packageName)

  /** Opens the app's own page in Android Settings, where every phone keeps its battery choice. */
  fun openBatterySettings(context: Context): Boolean = try {
    context.startActivity(
      Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + context.packageName))
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    )
    true
  } catch (_: ActivityNotFoundException) { false } catch (_: SecurityException) { false }

  fun openSettings(context: Context): Boolean {
    val intents = when (mode(context)) {
      OVERLAY -> listOf(
        Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + context.packageName)),
        Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION),
      )
      ACCESSIBILITY -> listOf(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS))
      else -> emptyList()
    }
    return intents.any { intent ->
      try {
        context.startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        true
      } catch (_: ActivityNotFoundException) { false } catch (_: SecurityException) { false }
    }
  }

  /** Re-evaluate after the policy, usage access or history changes. */
  fun reconcile(context: Context) {
    when (mode(context)) {
      OVERLAY -> UsageLimitMonitorService.reconcile(context)
      ACCESSIBILITY -> LimitRestrictionService.reconcile()
    }
  }
}
