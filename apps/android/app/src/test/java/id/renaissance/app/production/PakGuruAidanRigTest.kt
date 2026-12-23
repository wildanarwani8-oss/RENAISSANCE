package id.renaissance.app.production

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class PakGuruAidanRigTest {
    private fun manifest(): AidanRigManifest {
        val pivots = AidanJointId.entries.associateWith { joint ->
            if (joint == AidanJointId.NECK) RigPoint(10.0, 10.0)
            else RigPoint(100.0 + joint.ordinal * 10.0, 100.0)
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
                path = "/assets/characters/pak-guru-aidan/${id.fileName}",
                order = id.ordinal,
                pivot = pivots.getValue(joint),
                pivotJointId = joint
            )
        }
        return AidanRigManifest(900, 1200, acceptance, layers)
    }

    @Test
    fun acceptsExactTwentyFourLayerManifestWithMeasuredPivots() {
        val result = PakGuruAidanRigContract.validate(manifest())

        assertTrue(result.errors.joinToString(), result.isValid)
        assertEquals(24, manifest().layers.size)
    }

    @Test
    fun canonicalLayerOrderMatchesIxV2BackToFrontContract() {
        assertEquals(
            listOf(
                "leg-left.png", "leg-right.png", "arm-left-upper.png", "arm-right-upper.png",
                "arm-left-fore.png", "arm-right-fore.png", "hand-left.png", "hand-right.png",
                "hand-left-open.png", "hand-right-open.png", "hand-right-point.png", "torso.png",
                "jacket-back.png", "shirt.png", "vest.png", "neck.png", "head-base.png",
                "hair.png", "eyebrows.png", "eyes.png", "glasses.png", "nose.png",
                "facial-hair.png", "mouth.png"
            ),
            PakGuruAidanRigContract.orderedLayers.map { it.fileName }
        )
    }

    @Test
    fun rejectsLayerPivotThatDoesNotMatchAcceptedMeasurement() {
        val original = manifest()
        val layers = original.layers.toMutableMap()
        val layer = layers.getValue(AidanLayerId.ARM_LEFT_UPPER)
        layers[AidanLayerId.ARM_LEFT_UPPER] = layer.copy(pivot = RigPoint(0.0, 0.0))

        val result = PakGuruAidanRigContract.validate(original.copy(layers = layers))

        assertFalse(result.isValid)
        assertTrue(result.errors.any { it.contains("does not match") })
    }

    @Test
    fun rotatesLayerAroundMeasuredNeckPivotWithinApprovedRange() {
        val evaluator = PakGuruAidanRigEvaluator(manifest())
        val transformed = evaluator.transformFor(
            AidanLayerId.HEAD_BASE,
            AidanRigPose(jointAnglesDegrees = mapOf(AidanJointId.NECK to 12.0))
        ).map(RigPoint(20.0, 10.0))
        val radians = Math.toRadians(12.0)

        assertEquals(10.0 + 10.0 * kotlin.math.cos(radians), transformed.x, 0.0001)
        assertEquals(10.0 + 10.0 * kotlin.math.sin(radians), transformed.y, 0.0001)
    }

    @Test
    fun rejectsAnglesOutsideApprovedJointRange() {
        val errors = PakGuruAidanRigContract.validatePose(
            AidanRigPose(jointAnglesDegrees = mapOf(AidanJointId.NECK to 40.0))
        )

        assertTrue(errors.any { it.contains("outside the approved range") })
    }

    @Test
    fun preventsSimultaneousHandPoseVariants() {
        val errors = PakGuruAidanRigContract.validatePose(
            AidanRigPose(visibleLayers = AidanLayerId.entries.toSet())
        )

        assertTrue(errors.any { it.contains("left-hand") })
        assertTrue(errors.any { it.contains("right-hand") })
    }

    @Test
    fun rejectsUnattestedManifest() {
        val original = manifest()
        val invalid = original.copy(
            pivotAcceptance = original.pivotAcceptance.copy(status = "pending")
        )

        assertFalse(PakGuruAidanRigContract.validate(invalid).isValid)
    }
}
