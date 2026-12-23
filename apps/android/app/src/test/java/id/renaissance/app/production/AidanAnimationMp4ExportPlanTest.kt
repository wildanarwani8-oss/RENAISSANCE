package id.renaissance.app.production

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class AidanAnimationMp4ExportPlanTest {
    @Test
    fun calculatesFrameCountForExactSecond() {
        val plan = AidanMp4ExportPlan.create(1_000L, 30)
        assertEquals(30, plan.frameCount)
        assertEquals(0L, plan.timestampMillis(0))
        assertEquals(966L, plan.timestampMillis(29))
    }

    @Test
    fun roundsUpPartialFrameSoDurationIsCovered() {
        val plan = AidanMp4ExportPlan.create(1_001L, 30)
        assertEquals(31, plan.frameCount)
        assertEquals(1_000L, plan.timestampMillis(30))
    }

    @Test
    fun rejectsInvalidFrameRateAndExcessiveDuration() {
        assertTrue(runCatching { AidanMp4ExportPlan.create(1_000L, 0) }.isFailure)
        assertTrue(runCatching { AidanMp4ExportPlan.create(7_200_001L, 30) }.isFailure)
    }

    @Test
    fun rejectsInvalidFrameIndex() {
        val plan = AidanMp4ExportPlan.create(1_000L, 30)
        assertTrue(runCatching { plan.timestampMillis(30) }.isFailure)
    }
}
