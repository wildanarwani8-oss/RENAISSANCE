package id.renaissance.app.production

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class ProductionRunRepositoryTest {
    private class MemoryTextStore : ProductionRunTextStore {
        private val values = mutableMapOf<String, String>()
        override fun read(key: String): String? = values[key]
        override fun write(key: String, value: String) { values[key] = value }
    }

    private fun completedBriefRun(): ProductionRun {
        val created = ProductionPipeline.createRun("run-restore-1", "pak-guru-aidan", 100L)
        val started = ProductionPipeline.startStage(created, ProductionStage.BRIEF, 110L)
        return ProductionPipeline.completeStage(started, ProductionStage.BRIEF, listOf("brief-artifact"), 120L)
    }

    @Test
    fun codecRoundTripsAllStagesArtifactsAndEvents() {
        val original = completedBriefRun()
        assertEquals(original, ProductionRunCodec.decode(ProductionRunCodec.encode(original)))
    }

    @Test
    fun repositoryRestoresSavedRunAfterRecreation() {
        val store = MemoryTextStore()
        ProductionRunRepository(store).save(completedBriefRun())

        val restored = ProductionRunRepository(store).load("run-restore-1")

        assertEquals("pak-guru-aidan", restored?.projectId)
        assertEquals(listOf("brief-artifact"), restored?.record(ProductionStage.BRIEF)?.artifactIds)
        assertEquals(ProductionStage.RESEARCH, restored?.nextStage)
    }

    @Test
    fun repositoryReturnsNullForUnknownRun() {
        assertNull(ProductionRunRepository(MemoryTextStore()).load("missing"))
    }

    @Test
    fun codecRejectsCorruptedPayload() {
        val encoded = ProductionRunCodec.encode(completedBriefRun())
        val error = runCatching { ProductionRunCodec.decode(encoded.dropLast(4) + "!!!!") }.exceptionOrNull()
        assertTrue(error is IllegalArgumentException || error is java.io.IOException)
    }
}
