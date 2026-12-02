package app.minimal.wellbeing

import org.json.JSONArray
import org.json.JSONObject
import java.time.LocalDate
import java.time.ZoneId

internal fun usageDuration(ms: Long): String {
  val minutes = ms.coerceAtLeast(0L) / 60_000L
  return if (minutes >= 60) "${minutes / 60} hr ${minutes % 60} min" else "$minutes min"
}

internal fun objects(array: JSONArray?): List<JSONObject> =
  (0 until (array?.length() ?: 0)).mapNotNull { array?.optJSONObject(it) }

internal data class DailyLimit(
  val id: String,
  val targetType: String,
  val target: String,
  val budgetMs: Long,
  val graceMs: Long,
  val warnEarly: Boolean,
  val extended: Boolean,
  val block: Boolean,
) {
  fun matches(pkg: String, category: String) = if (targetType == "app") pkg == target else category == target

  fun progress(apps: Map<String, AppTotals>, labels: (String) -> AppInfo): LimitProgress {
    // Category totals use per-app time, which can overlap in multi-window mode.
    val used = if (targetType == "app") apps[target]?.duration ?: 0L
    else apps.entries.sumOf { (pkg, totals) -> if (labels(pkg).category == target) totals.duration else 0L }
    return LimitProgress(this, if (targetType == "app") labels(target).label else target, used)
  }
}

internal data class LimitProgress(val rule: DailyLimit, val label: String, val usedMs: Long) {
  val remainingMs get() = (rule.budgetMs - usedMs).coerceAtLeast(0L)
  val reached get() = usedMs >= rule.budgetMs
  val earlyWarning get() = !reached && rule.warnEarly && usedMs >= rule.budgetMs * 4 / 5 + rule.graceMs
  val noticeKey get() = when {
    reached && rule.extended -> "limit/${rule.id}/extended"
    reached -> "limit/${rule.id}/reached"
    earlyWarning -> "limit/${rule.id}/80"
    else -> null
  }
}

internal data class LimitReading(val now: Long, val zone: ZoneId, val visible: String?, val limits: List<LimitProgress>)

internal fun dailyLimits(policy: JSONObject, date: LocalDate): List<DailyLimit> =
  objects(policy.optJSONArray("limits")).mapNotNull { rule ->
    val id = rule.optString("id")
    val target = rule.optString("target")
    val type = rule.optString("targetType")
    if (id.isBlank() || target.isBlank() || (type != "app" && type != "category") ||
      rule.optString("period", "daily") != "daily") return@mapNotNull null
    val override = objects(rule.optJSONArray("dayOverrides")).firstOrNull {
      it.optInt("dayOfWeek", -1) == date.dayOfWeek.value % 7
    }
    val minutes = override?.optInt("minutes") ?: rule.optInt("minutes")
    if (minutes !in 1..1440) return@mapNotNull null
    val extended = rule.optString("extensionDay") == date.toString()
    DailyLimit(id, type, target, (minutes + if (extended) 10 else 0) * 60_000L,
      rule.optInt("graceMinutes").coerceIn(0, 1440) * 60_000L, rule.optBoolean("warnAt80"),
      extended, rule.optBoolean("blockWhenReached"))
  }
