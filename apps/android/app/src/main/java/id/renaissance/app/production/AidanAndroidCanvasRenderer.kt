package id.renaissance.app.production

import android.content.res.AssetManager
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Matrix
import android.graphics.Paint
import java.io.Closeable

fun interface AidanRasterLayerSource {
    fun load(layerId: AidanLayerId): Bitmap
}

/** Loads the canonical transparent PNG layers from the Android assets directory. */
class AndroidAidanAssetLayerSource(
    private val assets: AssetManager,
    private val directory: String = "characters/pak-guru-aidan"
) : AidanRasterLayerSource {
    override fun load(layerId: AidanLayerId): Bitmap {
        val options = BitmapFactory.Options().apply {
            inPreferredConfig = Bitmap.Config.ARGB_8888
            inScaled = false
        }
        val bitmap = assets.open(directory + "/" + layerId.fileName).use { input ->
            BitmapFactory.decodeStream(input, null, options)
        } ?: throw IllegalStateException("Unable to decode Aidan layer: " + layerId.fileName)

        require(bitmap.width == PakGuruAidanRigContract.CANVAS_WIDTH &&
            bitmap.height == PakGuruAidanRigContract.CANVAS_HEIGHT) {
            "Aidan layer must use the canonical 900x1200 canvas: " + layerId.fileName
        }
        require(bitmap.hasAlpha()) {
            "Aidan layer must preserve transparency: " + layerId.fileName
        }
        return bitmap
    }
}

/**
 * Rasterizes evaluated rig frames into Android Bitmaps. It consumes only canonical
 * PNG layers and accepted rig transforms; it does not segment, redraw, or alter art.
 */
class AidanAndroidCanvasRenderer(
    private val layerSource: AidanRasterLayerSource,
    private val backgroundColor: Int = Color.TRANSPARENT
) : Closeable {
    private val layerCache = mutableMapOf<AidanLayerId, Bitmap>()
    private val paint = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG)
    private val matrix = Matrix()

    @Synchronized
    fun render(frame: AidanAnimationFrame): Bitmap {
        val output = Bitmap.createBitmap(
            PakGuruAidanRigContract.CANVAS_WIDTH,
            PakGuruAidanRigContract.CANVAS_HEIGHT,
            Bitmap.Config.ARGB_8888
        )
        val canvas = Canvas(output)
        canvas.drawColor(backgroundColor)

        frame.layers.sortedBy { it.order }.forEach { layerFrame ->
            require(layerFrame.order == layerFrame.layerId.ordinal) {
                "Frame layer order does not match the canonical rig order."
            }
            val bitmap = layerCache.getOrPut(layerFrame.layerId) {
                layerSource.load(layerFrame.layerId)
            }
            matrix.setValues(
                floatArrayOf(
                    layerFrame.transform.a.toFloat(),
                    layerFrame.transform.c.toFloat(),
                    layerFrame.transform.tx.toFloat(),
                    layerFrame.transform.b.toFloat(),
                    layerFrame.transform.d.toFloat(),
                    layerFrame.transform.ty.toFloat(),
                    0f, 0f, 1f
                )
            )
            canvas.drawBitmap(bitmap, matrix, paint)
        }
        return output
    }

    @Synchronized
    override fun close() {
        layerCache.values.forEach { bitmap ->
            if (!bitmap.isRecycled) bitmap.recycle()
        }
        layerCache.clear()
    }
}
