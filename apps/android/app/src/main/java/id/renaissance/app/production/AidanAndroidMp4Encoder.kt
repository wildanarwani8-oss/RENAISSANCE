package id.renaissance.app.production

import android.graphics.Bitmap
import android.graphics.ImageFormat
import android.media.MediaCodec
import android.media.MediaCodecInfo
import android.media.MediaCodecList
import android.media.MediaFormat
import android.media.MediaMuxer
import android.os.SystemClock
import java.io.Closeable
import java.io.File
import java.nio.ByteBuffer

/**
 * Encodes rendered Aidan frames to an H.264 MP4 using Android's on-device codec.
 *
 * Frames are streamed one at a time; this avoids retaining an entire animation in
 * memory. The caller owns the supplied Bitmaps and remains responsible for recycling
 * them after encode() returns. No network service or external binary is required.
 */
class AidanAndroidMp4Encoder(
    private val width: Int = PakGuruAidanRigContract.CANVAS_WIDTH,
    private val height: Int = PakGuruAidanRigContract.CANVAS_HEIGHT,
    private val framesPerSecond: Int = 30,
    private val bitRate: Int = 4_000_000,
    private val iFrameIntervalSeconds: Int = 2,
) : Closeable {
    private var activeCodec: MediaCodec? = null
    private var activeMuxer: MediaMuxer? = null

    init {
        require(width > 0 && width % 2 == 0) { "Video width must be a positive even number." }
        require(height > 0 && height % 2 == 0) { "Video height must be a positive even number." }
        require(framesPerSecond in 1..60) { "Frame rate must be between 1 and 60 FPS." }
        require(bitRate >= 250_000) { "Video bitrate is too low." }
        require(iFrameIntervalSeconds > 0) { "I-frame interval must be positive." }
        require(width.toLong() * height.toLong() * 3L / 2L <= Int.MAX_VALUE) {
            "Video frame is too large for the encoder input buffer."
        }
    }

    @Synchronized
    fun encode(frames: Iterable<Bitmap>, outputFile: File): File {
        check(activeCodec == null && activeMuxer == null) { "Encoder is already running." }
        require(outputFile.extension.equals("mp4", ignoreCase = true)) {
            "Output file must use the .mp4 extension."
        }
        val parent = outputFile.absoluteFile.parentFile
        require(parent == null || (parent.exists() || parent.mkdirs())) {
            "Unable to create the output directory."
        }

        var frameCount = 0
        var muxerStarted = false
        var muxerTrack = -1
        var outputEos = false
        var codec: MediaCodec? = null
        var muxer: MediaMuxer? = null
        var success = false

        try {
            val format = MediaFormat.createVideoFormat(MediaFormat.MIMETYPE_VIDEO_AVC, width, height)
                .apply {
                    setInteger(MediaFormat.KEY_COLOR_FORMAT, MediaCodecInfo.CodecCapabilities.COLOR_FormatYUV420Flexible)
                    setInteger(MediaFormat.KEY_BIT_RATE, bitRate)
                    setInteger(MediaFormat.KEY_FRAME_RATE, framesPerSecond)
                    setInteger(MediaFormat.KEY_I_FRAME_INTERVAL, iFrameIntervalSeconds)
                }
            val codecName = MediaCodecList(MediaCodecList.REGULAR_CODECS).codecInfos
                .firstOrNull { info ->
                    info.isEncoder &&
                        info.supportedTypes.any { it.equals(MediaFormat.MIMETYPE_VIDEO_AVC, true) } &&
                        runCatching {
                            val capabilities = info.getCapabilitiesForType(MediaFormat.MIMETYPE_VIDEO_AVC)
                            val video = capabilities.videoCapabilities
                            capabilities.colorFormats.contains(
                                MediaCodecInfo.CodecCapabilities.COLOR_FormatYUV420Flexible
                            ) &&
                                video.areSizeAndRateSupported(width, height, framesPerSecond.toDouble()) &&
                                video.bitrateRange.contains(bitRate)
                        }.getOrDefault(false)
                }?.name ?: throw IllegalStateException(
                    "No AVC encoder supports ${width}x${height} at ${framesPerSecond} FPS and ${bitRate} bps with flexible YUV420 input."
                )

            codec = MediaCodec.createByCodecName(codecName)
            activeCodec = codec
            muxer = MediaMuxer(outputFile.absolutePath, MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4)
            activeMuxer = muxer
            codec.configure(format, null, null, MediaCodec.CONFIGURE_FLAG_ENCODE)
            codec.start()

            val info = MediaCodec.BufferInfo()
            val iterator = frames.iterator()
            while (iterator.hasNext()) {
                val bitmap = iterator.next()
                require(bitmap.width == width && bitmap.height == height) {
                    "Every frame must be exactly ${width}x${height}."
                }
                require(!bitmap.isRecycled) { "A frame bitmap has already been recycled." }

                val inputIndex = waitForInputBuffer(codec)
                val inputImage = codec.getInputImage(inputIndex)
                    ?: throw IllegalStateException("AVC encoder did not expose an input Image.")
                try {
                    require(inputImage.format == ImageFormat.YUV_420_888) {
                        "Encoder input image must use YUV_420_888 format."
                    }
                    require(inputImage.width == width && inputImage.height == height) {
                        "Encoder input image must be exactly ${width}x${height}."
                    }
                    val crop = inputImage.cropRect
                    require(
                        crop.left == 0 && crop.top == 0 &&
                            crop.right == width && crop.bottom == height
                    ) {
                        "Encoder input image must have a full-frame crop rectangle."
                    }
                    writeBitmapAsYuv420(bitmap, inputImage.planes)
                } finally {
                    inputImage.close()
                }
                val presentationTimeUs = frameCount.toLong() * 1_000_000L / framesPerSecond
                val inputSize = (width.toLong() * height.toLong() * 3L / 2L).toInt()
                codec.queueInputBuffer(inputIndex, 0, inputSize, presentationTimeUs, 0)
                frameCount++

                val drainResult = drainAvailable(codec, muxer, info, muxerStarted, muxerTrack)
                if (drainResult.first) muxerStarted = true
                if (drainResult.second >= 0) muxerTrack = drainResult.second
                outputEos = drainResult.third
                check(!outputEos) { "Encoder ended before all frames were submitted." }
            }
            require(frameCount > 0) { "At least one frame is required to create an MP4." }

            val eosIndex = waitForInputBuffer(codec)
            val endTimeUs = frameCount.toLong() * 1_000_000L / framesPerSecond
            codec.queueInputBuffer(eosIndex, 0, 0, endTimeUs, MediaCodec.BUFFER_FLAG_END_OF_STREAM)

            var endReached = false
            val outputDeadline = SystemClock.elapsedRealtime() + OUTPUT_DRAIN_TIMEOUT_MS
            while (!endReached) {
                check(SystemClock.elapsedRealtime() < outputDeadline) {
                    "Timed out while waiting for the H.264 encoder to finish the MP4."
                }
                val result = drainAvailable(codec, muxer, info, muxerStarted, muxerTrack, waitForOutput = true)
                if (result.first) muxerStarted = true
                if (result.second >= 0) muxerTrack = result.second
                endReached = result.third
            }
            check(muxerStarted && muxerTrack >= 0) { "Encoder produced no muxable video track." }
            success = true
            return outputFile
        } finally {
            runCatching { codec?.stop() }
            runCatching { codec?.release() }
            runCatching { muxer?.let { if (muxerStarted) it.stop() } }
            runCatching { muxer?.release() }
            activeCodec = null
            activeMuxer = null
            if (!success) outputFile.delete()
        }
    }

    private fun waitForInputBuffer(codec: MediaCodec): Int {
        val deadline = SystemClock.elapsedRealtime() + INPUT_BUFFER_TIMEOUT_MS
        while (SystemClock.elapsedRealtime() < deadline) {
            val index = codec.dequeueInputBuffer(TIMEOUT_US)
            if (index >= 0) return index
        }
        throw IllegalStateException("Timed out waiting for an H.264 encoder input buffer.")
    }

    /**
     * Returns (muxerStarted, trackIndex, outputEos). The current muxer state is
     * passed in because MediaMuxer must be started exactly once, after format change.
     */
    private fun drainAvailable(
        codec: MediaCodec,
        muxer: MediaMuxer,
        info: MediaCodec.BufferInfo,
        alreadyStarted: Boolean,
        currentTrack: Int,
        waitForOutput: Boolean = false,
    ): Triple<Boolean, Int, Boolean> {
        var started = alreadyStarted
        var track = currentTrack
        var eos = false
        var first = true
        while (first || waitForOutput) {
            first = false
            when (val outputIndex = codec.dequeueOutputBuffer(info, if (waitForOutput) TIMEOUT_US else 0L)) {
                MediaCodec.INFO_TRY_AGAIN_LATER -> return Triple(started, track, eos)
                MediaCodec.INFO_OUTPUT_FORMAT_CHANGED -> {
                    check(!started) { "Encoder changed output format more than once." }
                    track = muxer.addTrack(codec.outputFormat)
                    muxer.start()
                    started = true
                }
                MediaCodec.INFO_OUTPUT_BUFFERS_CHANGED -> Unit
                else -> if (outputIndex >= 0) {
                    val output = codec.getOutputBuffer(outputIndex)
                    if (output != null && info.size > 0 &&
                        info.flags and MediaCodec.BUFFER_FLAG_CODEC_CONFIG == 0
                    ) {
                        check(started && track >= 0) { "Codec data arrived before output format." }
                        output.position(info.offset)
                        output.limit(info.offset + info.size)
                        muxer.writeSampleData(track, output, info)
                    }
                    eos = info.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM != 0
                    codec.releaseOutputBuffer(outputIndex, false)
                    if (eos) return Triple(started, track, true)
                }
            }
            if (!waitForOutput && !started) return Triple(started, track, eos)
        }
        return Triple(started, track, eos)
    }

    private fun writeBitmapAsYuv420(bitmap: Bitmap, planes: Array<android.media.Image.Plane>) {
        require(planes.size == 3) { "Flexible YUV420 input must expose Y, U and V planes." }
        planes.forEachIndexed { index, plane ->
            require(plane.rowStride > 0 && plane.pixelStride > 0) {
                "Encoder input plane $index has invalid row or pixel stride."
            }
        }
        val pixels = IntArray(width * height)
        bitmap.getPixels(pixels, 0, width, 0, 0, width, height)
        writePlane(planes[0].buffer, planes[0].rowStride, planes[0].pixelStride, width, height) { x, y ->
            val color = pixels[y * width + x]
            val r = color shr 16 and 0xff
            val g = color shr 8 and 0xff
            val b = color and 0xff
            ((66 * r + 129 * g + 25 * b + 128) shr 8) + 16
        }
        writePlane(planes[1].buffer, planes[1].rowStride, planes[1].pixelStride, width / 2, height / 2) { x, y ->
            val (r, g, b) = averageRgb(pixels, x * 2, y * 2)
            ((-38 * r - 74 * g + 112 * b + 128) shr 8) + 128
        }
        writePlane(planes[2].buffer, planes[2].rowStride, planes[2].pixelStride, width / 2, height / 2) { x, y ->
            val (r, g, b) = averageRgb(pixels, x * 2, y * 2)
            ((112 * r - 94 * g - 18 * b + 128) shr 8) + 128
        }
    }

    private fun averageRgb(pixels: IntArray, x: Int, y: Int): Triple<Int, Int, Int> {
        var red = 0
        var green = 0
        var blue = 0
        for (dy in 0..1) for (dx in 0..1) {
            val color = pixels[(y + dy) * width + x + dx]
            red += color shr 16 and 0xff
            green += color shr 8 and 0xff
            blue += color and 0xff
        }
        return Triple(red / 4, green / 4, blue / 4)
    }

    private inline fun writePlane(
        target: ByteBuffer,
        rowStride: Int,
        pixelStride: Int,
        planeWidth: Int,
        planeHeight: Int,
        valueAt: (Int, Int) -> Int,
    ) {
        val buffer = target.duplicate()
        val base = buffer.position()
        for (y in 0 until planeHeight) {
            for (x in 0 until planeWidth) {
                val index = base.toLong() + y.toLong() * rowStride.toLong() +
                    x.toLong() * pixelStride.toLong()
                require(index >= base && index < buffer.limit().toLong()) {
                    "Codec input plane buffer is smaller than its stride."
                }
                buffer.put(index.toInt(), valueAt(x, y).coerceIn(0, 255).toByte())
            }
        }
    }

    @Synchronized
    override fun close() {
        runCatching { activeCodec?.stop() }
        runCatching { activeCodec?.release() }
        runCatching { activeMuxer?.stop() }
        runCatching { activeMuxer?.release() }
        activeCodec = null
        activeMuxer = null
    }

    private companion object {
        const val TIMEOUT_US = 10_000L
        const val INPUT_BUFFER_TIMEOUT_MS = 10_000L
        const val OUTPUT_DRAIN_TIMEOUT_MS = 30_000L
    }
}
