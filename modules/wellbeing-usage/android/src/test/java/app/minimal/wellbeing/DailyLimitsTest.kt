package app.minimal.wellbeing

import org.junit.Assert.*
import org.junit.Test

class DailyLimitsTest {
  private fun rule(type: String = "app", target: String = "a", extended: Boolean = false) =
    DailyLimit("rule", type, target, 10 * 60_000L, 60_000L, true, extended, true)

  private fun progress(rule: DailyLimit, a: Long, b: Long = 0) =
    rule.progress(mapOf("a" to AppTotals(a), "b" to AppTotals(b))) { AppInfo(it, "Social") }

  @Test fun countsOnlyMatchedAppsAndWarnsAtTheExactThreshold() {
    assertNull(progress(rule(), 539_999L, 2_000_000L).noticeKey)
    assertEquals("limit/rule/80", progress(rule(), 540_000L).noticeKey)
    assertEquals("limit/rule/reached", progress(rule(), 600_000L).noticeKey)
    assertEquals(1L, progress(rule(), 599_999L).remainingMs)
  }

  @Test fun categoryMatchesAllMembersAndExtendedThresholdUsesItsOwnNotice() {
    val category = rule("category", "Social", extended = true)
    assertTrue(category.matches("a", "Social"))
    assertFalse(category.matches("a", "Video"))
    assertEquals("limit/rule/extended", progress(category, 400_000L, 200_000L).noticeKey)
  }
}
