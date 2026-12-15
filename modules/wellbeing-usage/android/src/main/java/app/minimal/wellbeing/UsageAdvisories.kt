package app.minimal.wellbeing

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.drawable.Icon
import android.net.Uri
import android.provider.Settings
import org.json.JSONArray
import org.json.JSONObject

internal object UsageAdvisories {
  private const val CHANNEL = "wellbeing"
  private const val TAG = "wellbeing:"

  private fun JSONArray?.containsValue(value: String): Boolean =
    (0 until (this?.length() ?: 0)).any { this?.optString(it) == value }

  fun notificationsEnabled(context: Context): Boolean {
    val manager = context.getSystemService(NotificationManager::class.java)
    return manager.areNotificationsEnabled() &&
      manager.getNotificationChannel(CHANNEL)?.importance != NotificationManager.IMPORTANCE_NONE
  }

  fun openSettings(context: Context): Boolean {
    val manager = context.getSystemService(NotificationManager::class.java)
    if (!manager.areNotificationsEnabled()) return false
    manager.createNotificationChannel(NotificationChannel(CHANNEL, "Digital Wellbeing", NotificationManager.IMPORTANCE_DEFAULT))
    val intent = Intent(Settings.ACTION_CHANNEL_NOTIFICATION_SETTINGS)
      .putExtra(Settings.EXTRA_APP_PACKAGE, context.packageName)
      .putExtra(Settings.EXTRA_CHANNEL_ID, CHANNEL)
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    return try {
      context.startActivity(intent)
      true
    } catch (_: ActivityNotFoundException) { false }
      catch (_: SecurityException) { false }
  }

  fun dismiss(context: Context) {
    val manager = context.getSystemService(NotificationManager::class.java)
    manager.activeNotifications.filter { it.tag?.startsWith(TAG) == true }.forEach {
      manager.cancel(it.tag, it.id)
    }
  }

  fun evaluate(context: Context, db: UsageDatabase, policy: JSONObject, reading: LimitReading, labels: AppLabels) {
    val (now, zone, visible, limits) = reading
    if (!policy.optBoolean("warningsEnabled")) return
    val manager = context.getSystemService(NotificationManager::class.java)
    if (!notificationsEnabled(context)) return
    manager.createNotificationChannel(NotificationChannel(CHANNEL, "Digital Wellbeing", NotificationManager.IMPORTANCE_DEFAULT))
    val today = localDay(now, zone)
    val date = today.toString()

    fun send(token: String, title: String, body: String, section: String, id: String) {
      if (db.alreadySent(date, token)) return
      val uri = Uri.parse("productivityhub:///wellbeing").buildUpon()
        .appendQueryParameter("section", section).appendQueryParameter("ruleId", id)
        .appendQueryParameter("day", date).build()
      val open = Intent(Intent.ACTION_VIEW, uri).setPackage(context.packageName)
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
      val intent = PendingIntent.getActivity(context, token.hashCode(), open, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
      // Use the host app's Expo notification resources, also in background workers.
      val meta = context.packageManager.getApplicationInfo(context.packageName, PackageManager.GET_META_DATA).metaData
      val smallIcon = meta?.getInt("expo.modules.notifications.default_notification_icon") ?: 0
      val largeIcon = meta?.getInt("expo.modules.notifications.large_notification_icon") ?: 0
      val notice = Notification.Builder(context, CHANNEL).setContentTitle(title).setContentText(body)
        .setSmallIcon(if (smallIcon != 0) smallIcon else android.R.drawable.ic_lock_idle_alarm)
        .apply { if (largeIcon != 0) setLargeIcon(Icon.createWithResource(context, largeIcon)) }
        .setVisibility(Notification.VISIBILITY_PRIVATE)
        .setStyle(Notification.BigTextStyle().bigText(body))
        .setContentIntent(intent).setOnlyAlertOnce(true).setAutoCancel(true).build()
      try {
        manager.notify(TAG + token, 1, notice)
        db.markSent(date, token)
      } catch (_: SecurityException) { /* Permission can change between the check and notify. */ }
    }

    for (progress in limits) {
      val token = progress.noticeKey ?: continue
      val id = progress.rule.id
      if (progress.reached) {
        val used = usageDuration(progress.usedMs)
        val limit = usageDuration(progress.rule.budgetMs)
        send(token, "Daily limit reached · ${progress.label}",
          "$used used of $limit. Your daily allowance resets at local midnight.", "limits", id)
      } else if (!db.alreadySent(date, "limit/$id/reached")) {
        send(token, "Approaching your limit · ${progress.label}",
          "${usageDuration(progress.usedMs)} used of ${usageDuration(progress.rule.budgetMs)}.", "limits", id)
      }
    }

    if (visible == null) return
    val category = labels.get(visible).category
    fun matches(rule: JSONObject) = rule.optJSONArray("apps").containsValue(visible) ||
      rule.optJSONArray("categories").containsValue(category)
    val sessions = mutableListOf<String>()
    for (rule in objects(policy.optJSONArray("focusSessions"))) {
      if (matches(rule) && now >= rule.optLong("startAt") && now < rule.optLong("endAt")) sessions.add(rule.getString("id"))
    }
    for (rule in objects(policy.optJSONArray("focusSchedules"))) {
      if (!matches(rule)) continue
      val minute = rule.optInt("startMinute", -1)
      if (minute !in 0..1439) continue
      for (day in listOf(today.minusDays(1), today)) {
        if (!rule.optJSONArray("days").containsValue((day.dayOfWeek.value % 7).toString())) continue
        val start = day.atTime(minute / 60, minute % 60).atZone(zone).toInstant().toEpochMilli()
        val occurrence = rule.getString("id") + "/" + day
        if (start >= rule.optLong("startsAfter") && now >= start && now < start + rule.optLong("durationMinutes") * 60_000 &&
          !policy.optJSONArray("suppressions").containsValue(occurrence)) sessions.add(occurrence)
      }
    }
    val pending = sessions.distinct().filterNot { db.alreadySent(date, "focus/$it/$visible") }
    if (pending.isNotEmpty()) {
      val first = pending.first()
      send("focus/$first/$visible", "Focus is active", labels.get(visible).label + " is on your focus list.", "focus", first)
      if (db.alreadySent(date, "focus/$first/$visible")) pending.drop(1).forEach { db.markSent(date, "focus/$it/$visible") }
    }
  }
}
