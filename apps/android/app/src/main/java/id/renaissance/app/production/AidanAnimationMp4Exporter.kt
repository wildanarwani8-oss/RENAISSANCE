package id.renaissance.app.production

import android.graphics.Bitmap
import java.io.File
import kotlin.math.ceil

data class AidanMp4ExportPlan(
    val durationMillis: Long,
    val framesPerSecond: Int,
    val frameCount: Int,
) {
    fun timestampMillis(frameIndex: Int): Long {
        require(frameIndex in 0 until frameCount)
        return frameIndex.toLong() * 1_000L / framesPerSecond
    }

    companion object {
        fun create(durationMillis: Long, framesPerSecond: Int): AidanMp4ExportPlan {
            require(durationMillis > 0L) { "Animation duration must be positive." }
            require(framesPerSecond in 1..60) { "Frame rate must be between 1 and 60 FPS." }
            val count = ceil(durationMillis.toDouble() * framesPerSecond / 1_000.0).toInt()
            require(count in 1..216_000) { "Export duration exceeds the two-hour safety limit." }
            return AidanMp4ExportPlan(durationMillis, framesPerSecond, count)
        }
    }
}

data class AidanMp4ExportResult(
    val file: File,
    val frameCount: Int,
    val framesPerSecond: Int,
    val durationMillis: Long,
    val fileSizeBytes: Long,
)

/**
 * Connects the accepted rig, deterministic animation evaluator, Android raster
 * renderer and native H.264 encoder. Frames are rendered lazily and recycled as
 * soon as the encoder has consumed them, keeping memory bounded to a small number
 * of full-canvas bitmaps.
 */
class AidanAnimationMp4Exporter(
    private val layerSource: AidanRasterLayerSource,
    private val encoderFactory: () -> AidanAndroidMp4Encoder = { AidanAndroidMp4Encoder() },
) {
    fun export(
        manifest: AidanRigManifest,
        timeline: AidanAnimationTimeline,
        outputFile: File,
        framesPerSecond: Int = 30,
        backgroundColor: Int = android.graphics.Color.TRANSPARENT,
    ): AidanMp4ExportResult {
        val rigValidation = PakGuruAidanRigContract.validate(manifest)
        require(rigValidation.isValid) {
            "Aidan rig manifest is not accepted: " + rigValidation.errors.joinToString(" ")
        }
        val plan = AidanMp4ExportPlan.create(timeline.durationMillis, framesPerSecond)
        val evaluator = AidanAnimationEvaluator(PakGuruAidanRigEvaluator(manifest), timeline)
        val renderer = AidanAndroidCanvasRenderer(layerSource, backgroundColor)
        val frames = RenderedFrames(plan, evaluator, renderer)

        try {
            val encodedFile = encoderFactory().use { encoder ->
                encoder.encode(frames, outputFile)
            }
            require(encodedFile.isFile && encodedFile.length() > 0L) {
                "MP4 encoder returned without creating a non-empty file."
            }
            return AidanMp4ExportResult(
                file = encodedFile,
                frameCount = plan.frameCount,
                framesPerSecond = framesPerSecond,
                durationMillis = timeline.durationMillis,
                fileSizeBytes = encodedFile.length()
            )
        } finally {
            frames.close()
            renderer.close()
        }
    }

    private class RenderedFrames(
        private val plan: AidanMp4ExportPlan,
        private val evaluator: AidanAnimationEvaluator,
        private val renderer: AidanAndroidCanvasRenderer,
    ) : Iterable<Bitmap>, AutoCloseable {
        private var previous: Bitmap? = null
        private var closed = false

        override fun iterator(): Iterator<Bitmap> = object : Iterator<Bitmap> {
            private var index = 0

            override fun hasNext(): Boolean = !closed && index < plan.frameCount

            override fun next(): Bitmap {
                if (!hasNext()) throw NoSuchElementException()
                previous?.let { if (!it.isRecycled) it.recycle() }
                previous = null
                val timestamp = plan.timestampMillis(index++)
                return renderer.render(evaluator.frameAt(timestamp)).also { previous = it }
            }
        }

        override fun close() {
            closed = true
            previous?.let { if (!it.isRecycled) it.recycle() }
            previous = null
        }
    }
}
