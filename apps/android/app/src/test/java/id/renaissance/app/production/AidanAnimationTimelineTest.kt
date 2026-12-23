package id.renaissance.app.production

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class AidanAnimationTimelineTest {
    private fun rigManifest(): AidanRigManifest {
        val pivots = AidanJointId.entries.associateWith { joint ->
            if (joint == AidanJointId.NECK) RigPoint(450.0, 180.0)
            else RigPoint(450.0, 600.0)
        }
        val acceptance = AidanPivotAcceptance(
            schemaVersion = 1,
            status = "accepted",
            reportSha256 = "a".repeat(64),
            sourcePsdSha256 = "b".repeat(64),
            acceptedAt = "2026-12-23T00:00:00Z",
            reviewer = "independent-reviewer",
            rootPivotJoint = AidanJointId.HIP,
            acceptedJoints = pivots
        )
        val layers = AidanLayerId.entries.associateWith { id ->
            val joint = PakGuruAidanRigContract.pivotBinding.getValue(id)
            AidanRigLayer(
                path = "/assets/characters/pak-guru-aidan/" + id.fileName,
                order = id.ordinal,
                pivot = pivots.getValue(joint),
                pivotJointId = joint
            )
        }
        return AidanRigManifest(900, 1200, acceptance, layers)
    }

    private fun timeline() = AidanAnimationTimeline(
        durationMillis = 1_000L,
        keyframes = listOf(
            AidanAnimationKeyframe(0L, mapOf(AidanJointId.NECK to 0.0)),
            AidanAnimationKeyframe(1_000L, mapOf(AidanJointId.NECK to 10.0))
        )
    )

    @Test
    fun interpolatesJointAnglesDeterministically() {
        val evaluator = AidanAnimationEvaluator(
            PakGuruAidanRigEvaluator(rigManifest()),
            timeline()
        )
        assertEquals(5.0, evaluator.poseAt(500L).jointAnglesDegrees[AidanJointId.NECK] ?: Double.NaN, 0.0001)
    }

    @Test
    fun producesLayersInCanonicalBackToFrontOrder() {
        val evaluator = AidanAnimationEvaluator(
            PakGuruAidanRigEvaluator(rigManifest()),
            timeline()
        )
        val frame = evaluator.frameAt(500L)
        val expectedVisibleLayers = AidanRigPose().visibleLayers.sortedBy { it.ordinal }
        assertEquals(expectedVisibleLayers, frame.layers.map { it.layerId })
        assertEquals(expectedVisibleLayers.map { it.ordinal }, frame.layers.map { it.order })
    }

    @Test
    fun rejectsNonIncreasingKeyframeTimes() {
        val invalid = timeline().copy(
            keyframes = listOf(
                AidanAnimationKeyframe(0L, emptyMap()),
                AidanAnimationKeyframe(0L, emptyMap()),
                AidanAnimationKeyframe(1_000L, emptyMap())
            )
        )
        assertFalse(AidanAnimationTimelineContract.validate(invalid).isEmpty())
    }

    @Test
    fun rejectsOutOfRangeJointMotion() {
        val invalid = timeline().copy(
            keyframes = listOf(
                AidanAnimationKeyframe(0L, emptyMap()),
                AidanAnimationKeyframe(1_000L, mapOf(AidanJointId.NECK to 40.0))
            )
        )
        assertTrue(
            AidanAnimationTimelineContract.validate(invalid)
                .any { it.contains("outside the approved range") }
        )
    }

    @Test
    fun rejectsSamplingOutsideTimeline() {
        val evaluator = AidanAnimationEvaluator(
            PakGuruAidanRigEvaluator(rigManifest()),
            timeline()
        )
        val error = runCatching { evaluator.poseAt(1_001L) }.exceptionOrNull()
        assertTrue(error is IllegalArgumentException)
    }
}
