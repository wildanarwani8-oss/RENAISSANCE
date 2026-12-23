package id.renaissance.app.production

import kotlin.math.cos
import kotlin.math.sin

enum class AidanLayerId(val fileName: String) {
    LEG_LEFT("leg-left.png"),
    LEG_RIGHT("leg-right.png"),
    TORSO("torso.png"),
    SHIRT("shirt.png"),
    VEST("vest.png"),
    JACKET_BACK("jacket-back.png"),
    ARM_LEFT_UPPER("arm-left-upper.png"),
    ARM_RIGHT_UPPER("arm-right-upper.png"),
    ARM_LEFT_FORE("arm-left-fore.png"),
    ARM_RIGHT_FORE("arm-right-fore.png"),
    HAND_LEFT("hand-left.png"),
    HAND_RIGHT("hand-right.png"),
    HAND_LEFT_OPEN("hand-left-open.png"),
    HAND_RIGHT_OPEN("hand-right-open.png"),
    HAND_RIGHT_POINT("hand-right-point.png"),
    NECK("neck.png"),
    HEAD_BASE("head-base.png"),
    HAIR("hair.png"),
    EYEBROWS("eyebrows.png"),
    EYES("eyes.png"),
    GLASSES("glasses.png"),
    NOSE("nose.png"),
    MOUTH("mouth.png"),
    FACIAL_HAIR("facial-hair.png")
}

enum class AidanJointId {
    HIP, NECK, SHOULDER_LEFT, ELBOW_LEFT, WRIST_LEFT,
    SHOULDER_RIGHT, ELBOW_RIGHT, WRIST_RIGHT
}

data class RigPoint(val x: Double, val y: Double) {
    fun isInside(width: Int, height: Int): Boolean =
        x.isFinite() && y.isFinite() && x >= 0.0 && x < width && y >= 0.0 && y < height
}

data class AidanPivotAcceptance(
    val schemaVersion: Int,
    val status: String,
    val reportSha256: String,
    val sourcePsdSha256: String,
    val acceptedAt: String,
    val reviewer: String,
    val rootPivotJoint: AidanJointId,
    val acceptedJoints: Map<AidanJointId, RigPoint>
)

data class AidanRigLayer(
    val path: String,
    val order: Int,
    val pivot: RigPoint,
    val pivotJointId: AidanJointId,
    val dependsOn: Set<AidanLayerId> = emptySet()
)

data class AidanRigManifest(
    val canvasWidth: Int,
    val canvasHeight: Int,
    val pivotAcceptance: AidanPivotAcceptance,
    val layers: Map<AidanLayerId, AidanRigLayer>
)

data class AidanRigValidation(val errors: List<String>) {
    val isValid: Boolean get() = errors.isEmpty()
}

object PakGuruAidanRigContract {
    const val CANVAS_WIDTH = 900
    const val CANVAS_HEIGHT = 1200
    private val sha256 = Regex("^[a-f0-9]{64}$")
    private val pathPattern = Regex("^/assets/characters/pak-guru-aidan/[a-z0-9-]+[.]png$")

    val orderedLayers = AidanLayerId.entries
    val requiredJoints = AidanJointId.entries.toSet()

    val pivotBinding = mapOf(
        AidanLayerId.LEG_LEFT to AidanJointId.HIP,
        AidanLayerId.LEG_RIGHT to AidanJointId.HIP,
        AidanLayerId.TORSO to AidanJointId.HIP,
        AidanLayerId.SHIRT to AidanJointId.HIP,
        AidanLayerId.VEST to AidanJointId.HIP,
        AidanLayerId.JACKET_BACK to AidanJointId.HIP,
        AidanLayerId.ARM_LEFT_UPPER to AidanJointId.SHOULDER_LEFT,
        AidanLayerId.ARM_RIGHT_UPPER to AidanJointId.SHOULDER_RIGHT,
        AidanLayerId.ARM_LEFT_FORE to AidanJointId.ELBOW_LEFT,
        AidanLayerId.ARM_RIGHT_FORE to AidanJointId.ELBOW_RIGHT,
        AidanLayerId.HAND_LEFT to AidanJointId.WRIST_LEFT,
        AidanLayerId.HAND_LEFT_OPEN to AidanJointId.WRIST_LEFT,
        AidanLayerId.HAND_RIGHT to AidanJointId.WRIST_RIGHT,
        AidanLayerId.HAND_RIGHT_OPEN to AidanJointId.WRIST_RIGHT,
        AidanLayerId.HAND_RIGHT_POINT to AidanJointId.WRIST_RIGHT,
        AidanLayerId.NECK to AidanJointId.NECK,
        AidanLayerId.HEAD_BASE to AidanJointId.NECK,
        AidanLayerId.HAIR to AidanJointId.NECK,
        AidanLayerId.EYEBROWS to AidanJointId.NECK,
        AidanLayerId.EYES to AidanJointId.NECK,
        AidanLayerId.GLASSES to AidanJointId.NECK,
        AidanLayerId.NOSE to AidanJointId.NECK,
        AidanLayerId.MOUTH to AidanJointId.NECK,
        AidanLayerId.FACIAL_HAIR to AidanJointId.NECK
    )

    val jointParents: Map<AidanJointId, AidanJointId?> = mapOf(
        AidanJointId.HIP to null,
        AidanJointId.NECK to AidanJointId.HIP,
        AidanJointId.SHOULDER_LEFT to AidanJointId.HIP,
        AidanJointId.ELBOW_LEFT to AidanJointId.SHOULDER_LEFT,
        AidanJointId.WRIST_LEFT to AidanJointId.ELBOW_LEFT,
        AidanJointId.SHOULDER_RIGHT to AidanJointId.HIP,
        AidanJointId.ELBOW_RIGHT to AidanJointId.SHOULDER_RIGHT,
        AidanJointId.WRIST_RIGHT to AidanJointId.ELBOW_RIGHT
    )

    private val angleLimits = mapOf(
        AidanJointId.HIP to (-8.0..8.0),
        AidanJointId.NECK to (-12.0..12.0),
        AidanJointId.SHOULDER_LEFT to (-55.0..65.0),
        AidanJointId.ELBOW_LEFT to (0.0..125.0),
        AidanJointId.WRIST_LEFT to (-35.0..35.0),
        AidanJointId.SHOULDER_RIGHT to (-65.0..55.0),
        AidanJointId.ELBOW_RIGHT to (-125.0..0.0),
        AidanJointId.WRIST_RIGHT to (-35.0..35.0)
    )

    fun validate(manifest: AidanRigManifest): AidanRigValidation {
        val errors = mutableListOf<String>()
        if (manifest.canvasWidth != CANVAS_WIDTH || manifest.canvasHeight != CANVAS_HEIGHT) {
            errors += "Canvas must be exactly 900x1200."
        }
        val acceptance = manifest.pivotAcceptance
        if (acceptance.schemaVersion != 1 || acceptance.status != "accepted") {
            errors += "Pivot acceptance attestation is missing or not accepted."
        }
        if (!sha256.matches(acceptance.reportSha256) || !sha256.matches(acceptance.sourcePsdSha256)) {
            errors += "Pivot report and source PSD SHA-256 values are required."
        }
        if (acceptance.acceptedAt.isBlank() || acceptance.reviewer.isBlank()
            || acceptance.rootPivotJoint != AidanJointId.HIP) {
            errors += "Pivot acceptance provenance is incomplete."
        }
        if (acceptance.acceptedJoints.keys != requiredJoints) {
            errors += "All eight measured joints must be present exactly once."
        }
        acceptance.acceptedJoints.forEach { (joint, point) ->
            if (!point.isInside(CANVAS_WIDTH, CANVAS_HEIGHT)) {
                errors += "Accepted pivot is outside the canvas: $joint."
            }
        }
        if (manifest.layers.keys != orderedLayers.toSet()) {
            errors += "Manifest must contain the exact 24 runtime layers."
        }
        val paths = mutableSetOf<String>()
        val orders = mutableSetOf<Int>()
        manifest.layers.forEach { (id, layer) ->
            if (!pathPattern.matches(layer.path) || !layer.path.endsWith("/${id.fileName}")) {
                errors += "Raster path does not match the canonical layer ID: $id."
            }
            if (!paths.add(layer.path)) errors += "Duplicate raster path: $id."
            if (layer.order != id.ordinal || !orders.add(layer.order)) {
                errors += "Layer order does not match the canonical back-to-front order: $id."
            }
            if (layer.pivotJointId != pivotBinding[id]) {
                errors += "Layer is bound to the wrong anatomical joint: $id."
            }
            if (layer.pivot != acceptance.acceptedJoints[layer.pivotJointId]) {
                errors += "Layer pivot does not match its accepted measured joint: $id."
            }
            if (layer.dependsOn.contains(id) || !orderedLayers.containsAll(layer.dependsOn)) {
                errors += "Layer dependency is invalid: $id."
            }
        }
        if (manifest.layers.values.any { it.dependsOn.isNotEmpty() } && hasDependencyCycle(manifest.layers)) {
            errors += "Layer dependencies must form an acyclic graph."
        }
        return AidanRigValidation(errors.distinct())
    }

    fun validatePose(pose: AidanRigPose): List<String> {
        val errors = mutableListOf<String>()
        pose.jointAnglesDegrees.forEach { (joint, angle) ->
            val limit = angleLimits[joint]
            if (limit == null || !angle.isFinite() || angle !in limit) {
                errors += "Joint angle is outside the approved range: $joint."
            }
        }
        val leftHands = setOf(AidanLayerId.HAND_LEFT, AidanLayerId.HAND_LEFT_OPEN)
        val rightHands = setOf(
            AidanLayerId.HAND_RIGHT,
            AidanLayerId.HAND_RIGHT_OPEN,
            AidanLayerId.HAND_RIGHT_POINT
        )
        if (pose.visibleLayers.intersect(leftHands).size > 1) {
            errors += "Only one left-hand pose may be visible at a time."
        }
        if (pose.visibleLayers.intersect(rightHands).size > 1) {
            errors += "Only one right-hand pose may be visible at a time."
        }
        if (!orderedLayers.containsAll(pose.visibleLayers)) errors += "Pose references an unknown layer."
        return errors
    }

    private fun hasDependencyCycle(layers: Map<AidanLayerId, AidanRigLayer>): Boolean {
        val visiting = mutableSetOf<AidanLayerId>()
        val visited = mutableSetOf<AidanLayerId>()
        fun visit(id: AidanLayerId): Boolean {
            if (id in visiting) return true
            if (id in visited) return false
            visiting += id
            for (dependency in layers[id]?.dependsOn.orEmpty()) {
                if (visit(dependency)) return true
            }
            visiting -= id
            visited += id
            return false
        }
        return orderedLayers.any(::visit)
    }
}

data class AidanRigPose(
    val jointAnglesDegrees: Map<AidanJointId, Double> = emptyMap(),
    val visibleLayers: Set<AidanLayerId> = AidanLayerId.entries.toSet() -
        setOf(AidanLayerId.HAND_LEFT_OPEN, AidanLayerId.HAND_RIGHT_OPEN, AidanLayerId.HAND_RIGHT_POINT)
)

data class AffineTransform(
    val a: Double = 1.0,
    val b: Double = 0.0,
    val c: Double = 0.0,
    val d: Double = 1.0,
    val tx: Double = 0.0,
    val ty: Double = 0.0
) {
    fun map(point: RigPoint) = RigPoint(
        a * point.x + c * point.y + tx,
        b * point.x + d * point.y + ty
    )

    operator fun times(other: AffineTransform) = AffineTransform(
        a = a * other.a + c * other.b,
        b = b * other.a + d * other.b,
        c = a * other.c + c * other.d,
        d = b * other.c + d * other.d,
        tx = a * other.tx + c * other.ty + tx,
        ty = b * other.tx + d * other.ty + ty
    )

    companion object {
        fun around(pivot: RigPoint, degrees: Double): AffineTransform {
            val radians = Math.toRadians(degrees)
            val cosine = cos(radians)
            val sine = sin(radians)
            return AffineTransform(
                a = cosine,
                b = sine,
                c = -sine,
                d = cosine,
                tx = pivot.x - cosine * pivot.x + sine * pivot.y,
                ty = pivot.y - sine * pivot.x - cosine * pivot.y
            )
        }
    }
}

/**
 * Evaluates measured-pivot skeletal transforms. It consumes an accepted manifest;
 * it never estimates or invents artwork, pivots, or hidden anatomy.
 */
class PakGuruAidanRigEvaluator(private val manifest: AidanRigManifest) {
    init {
        val validation = PakGuruAidanRigContract.validate(manifest)
        require(validation.isValid) { validation.errors.joinToString(" ") }
    }

    fun transformFor(layerId: AidanLayerId, pose: AidanRigPose): AffineTransform {
        val poseErrors = PakGuruAidanRigContract.validatePose(pose)
        require(poseErrors.isEmpty()) { poseErrors.joinToString(" ") }
        require(layerId in pose.visibleLayers) { "Layer is hidden in this pose." }
        val joint = manifest.layers.getValue(layerId).pivotJointId
        val chain = generateSequence(joint) { PakGuruAidanRigContract.jointParents[it] }
            .toList()
            .asReversed()
        return chain.fold(AffineTransform()) { matrix, current ->
            val pivot = manifest.pivotAcceptance.acceptedJoints.getValue(current)
            val angle = pose.jointAnglesDegrees[current] ?: 0.0
            matrix * AffineTransform.around(pivot, angle)
        }
    }
}
