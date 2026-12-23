package id.renaissance.app.production

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class ProductionPipelineTest {
    private fun newRun() = ProductionPipeline.createRun("run-1", "pak-guru-aidan", 1L)

    @Test
    fun createsCompleteOrderedEndToEndWorkflow() {
        val run = newRun()
        assertEquals(ProductionStage.entries.toList(), run.stages.map { it.stage })
        assertEquals(ProductionStage.BRIEF, run.nextStage)
        assertFalse(run.isCompleted)
        assertEquals(12, run.stages.size)
    }

    @Test
    fun blocksStartingLaterStageBeforeEarlierStageCompletes() {
        val error = runCatching {
            ProductionPipeline.startStage(newRun(), ProductionStage.SCRIPT, 2L)
        }.exceptionOrNull()
        assertTrue(error is IllegalArgumentException)
    }

    @Test
    fun recordsArtifactsAndAdvancesToNextStage() {
        val started = ProductionPipeline.startStage(newRun(), ProductionStage.BRIEF, 2L)
        val completed = ProductionPipeline.completeStage(started, ProductionStage.BRIEF, listOf("brief-1"), 3L)

        assertEquals(StageStatus.COMPLETED, completed.record(ProductionStage.BRIEF).status)
        assertEquals(listOf("brief-1"), completed.record(ProductionStage.BRIEF).artifactIds)
        assertEquals(ProductionStage.RESEARCH, completed.nextStage)
        assertEquals(2, completed.events.size)
    }

    @Test
    fun failedStageCanBeRetriedWithoutLosingEarlierArtifacts() {
        val started = ProductionPipeline.startStage(newRun(), ProductionStage.BRIEF, 2L)
        val completed = ProductionPipeline.completeStage(started, ProductionStage.BRIEF, listOf("brief-1"), 3L)
        val researchStarted = ProductionPipeline.startStage(completed, ProductionStage.RESEARCH, 4L)
        val failed = ProductionPipeline.failStage(researchStarted, ProductionStage.RESEARCH, "Source unavailable", 5L)
        val retried = ProductionPipeline.retryStage(failed, ProductionStage.RESEARCH, 6L)

        assertEquals(listOf("brief-1"), retried.record(ProductionStage.BRIEF).artifactIds)
        assertEquals(StageStatus.PENDING, retried.record(ProductionStage.RESEARCH).status)
        assertNull(retried.record(ProductionStage.RESEARCH).failureReason)
        assertEquals(ProductionStage.RESEARCH, retried.nextStage)
    }

    @Test
    fun cannotCompleteStageWithoutArtifactReference() {
        val started = ProductionPipeline.startStage(newRun(), ProductionStage.BRIEF, 2L)
        val error = runCatching {
            ProductionPipeline.completeStage(started, ProductionStage.BRIEF, emptyList(), 3L)
        }.exceptionOrNull()
        assertTrue(error is IllegalArgumentException)
    }

    @Test
    fun rejectsBlankFailureReason() {
        val started = ProductionPipeline.startStage(newRun(), ProductionStage.BRIEF, 2L)
        val error = runCatching {
            ProductionPipeline.failStage(started, ProductionStage.BRIEF, " ", 3L)
        }.exceptionOrNull()
        assertTrue(error is IllegalArgumentException)
    }
}
