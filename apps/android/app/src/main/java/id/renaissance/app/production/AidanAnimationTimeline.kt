package id.renaissance.app.production

/**
 * Deterministic, time-based animation for the accepted Pak Guru Aidan raster rig.
 * Keyframes contain only joint angles and layer visibility; artwork and pivots
 * remain sourced from the accepted asset pack and rig manifest.
 */
data class AidanAnimationKeyframe(
    val timeMillis: Long,
    val jointAnglesDegrees: Map<AidanJointId, Double>,
    val visibleLayers: Set<AidanLayerId> = AidanLayerId.entries.toSet() - setOf(
        AidanLayerId.HAND_LEFT_OPEN,
        AidanLayerId.HAND_RIGHT_OPEN,
        AidanLayerId.HAND_RIGHT_POINT
    )
)

data class AidanAnimationTimeline(
    val durationMillis: Long,
    val keyframes: List<AidanAnimationKeyframe>
)

data class AidanLayerFrame(
    val layerId: AidanLayerId,
    val order: Int,
    val transform: AffineTransform
)

data class AidanAnimationFrame(
    val timeMillis: Long,
    val layers: List<AidanLayerFrame>
)

object AidanAnimationTimelineContract {
    fun validate(timeline: AidanAnimationTimeline): List<String> {
        val errors = mutableListOf<String>()
        if (timeline.durationMillis <= 0L) errors += "Animation duration must be positive."
        if (timeline.keyframes.size < 2) errors += "At least two keyframes are required."
        if (timeline.keyframes.firstOrNull()?.timeMillis != 0L) {
            errors += "The first keyframe must start at zero."
        }
        if (timeline.keyframes.lastOrNull()?.timeMillis != timeline.durationMillis) {
            errors += "The final keyframe must match the animation duration."
        }
        timeline.keyframes.zipWithNext().forEach { (first, second) ->
            if (second.timeMillis <= first.timeMillis) {
                errors += "Keyframe timestamps must be strictly increasing."
            }
        }
        timeline.keyframes.forEachIndexed { index, keyframe ->
            if (keyframe.timeMillis < 0L || keyframe.timeMillis > timeline.durationMillis) {
                errors += "Keyframe timestamp is outside the animation duration at index $index."
            }
            val poseErrors = PakGuruAidanRigContract.validatePose(
                AidanRigPose(keyframe.jointAnglesDegrees, keyframe.visibleLayers)
            )
            errors += poseErrors.map { "Keyframe $index: $it" }
        }
        return errors.distinct()
    }
}

class AidanAnimationEvaluator(
    private val rig: PakGuruAidanRigEvaluator,
    private val timeline: AidanAnimationTimeline
) {
    init {
        val errors = AidanAnimationTimelineContract.validate(timeline)
        require(errors.isEmpty()) { errors.joinToString(" ") }
    }

    fun poseAt(timeMillis: Long): AidanRigPose {
        require(timeMillis in 0L..timeline.durationMillis) {
            "Animation time is outside the timeline."
        }
        val frames = timeline.keyframes
        val rightIndex = frames.indexOfFirst { it.timeMillis >= timeMillis }
        if (rightIndex <= 0) {
            val first = frames.first()
            return AidanRigPose(first.jointAnglesDegrees, first.visibleLayers)
        }
        val left = frames[rightIndex - 1]
        val right = frames[rightIndex]
        if (timeMillis == right.timeMillis) {
            return AidanRigPose(right.jointAnglesDegrees, right.visibleLayers)
        }
        val progress = (timeMillis - left.timeMillis).toDouble() /
            (right.timeMillis - left.timeMillis).toDouble()
        val angles = AidanJointId.entries.associateWith { joint ->
            val start = left.jointAnglesDegrees[joint] ?: 0.0
            val end = right.jointAnglesDegrees[joint] ?: 0.0
            start + (end - start) * progress
        }.filterValues { it != 0.0 }
        return AidanRigPose(angles, left.visibleLayers)
    }

    fun frameAt(timeMillis: Long): AidanAnimationFrame {
        val pose = poseAt(timeMillis)
        val layers = pose.visibleLayers.sortedBy { it.ordinal }.map { layerId ->
            AidanLayerFrame(
                layerId = layerId,
                order = layerId.ordinal,
                transform = rig.transformFor(layerId, pose)
            )
        }
        return AidanAnimationFrame(timeMillis, layers)
    }
}
