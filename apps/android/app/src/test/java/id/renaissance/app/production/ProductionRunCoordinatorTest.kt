package id.renaissance.app.production

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class ProductionRunCoordinatorTest {
    private class MemoryTextStore : ProductionRunTextStore {
        private val values = mutableMapOf<String, String>()
        override fun read(key: String): String? = values[key]
        override fun write(key: String, value: String) { values[key] = value }
    }

    private fun coordinator(store: MemoryTextStore): ProductionRunCoordinator {
        var time = 100L
        return ProductionRunCoordinator(ProductionRunRepository(store)) { time++ }
    }

    @Test
    fun createsAndPersistsNewProductionRun() {
        val store = MemoryTextStore()
        val coordinator = coordinator(store)

        val created = coordinator.create("run-coordinator-1", "pak-guru-aidan")

        assertEquals(ProductionStage.BRIEF, created.nextStage)
        assertEquals(created, coordinator.restore(created.id))
    }

    @Test
    fun advancesOneStageAndPersistsItsArtifact() {
        val store = MemoryTextStore()
        val coordinator = coordinator(store)
        coordinator.create("run-coordinator-2", "pak-guru-aidan")

        val result = coordinator.advance("run-coordinator-2") { _, stage ->
            assertEquals(ProductionStage.BRIEF, stage)
            listOf("brief-output-1")
        }

        assertTrue(result is ProductionAdvanceResult.Completed)
        val restored = coordinator.restore("run-coordinator-2")!!
        assertEquals(listOf("brief-output-1"), restored.record(ProductionStage.BRIEF).artifactIds)
        assertEquals(ProductionStage.RESEARCH, restored.nextStage)
    }

    @Test
    fun failedStageIsSavedAndAutomaticallyRetriedOnNextAdvance() {
        val store = MemoryTextStore()
        val coordinator = coordinator(store)
        coordinator.create("run-coordinator-3", "pak-guru-aidan")

        val first = coordinator.advance("run-coordinator-3") { _, _ ->
            error("Temporary engine failure")
        }
        assertTrue(first is ProductionAdvanceResult.Failed)
        assertEquals(
            StageStatus.FAILED,
            coordinator.restore("run-coordinator-3")!!.record(ProductionStage.BRIEF).status,
        )

        val second = coordinator.advance("run-coordinator-3") { _, _ -> listOf("brief-output-retry") }
        assertTrue(second is ProductionAdvanceResult.Completed)
        assertEquals(
            listOf("brief-output-retry"),
            coordinator.restore("run-coordinator-3")!!.record(ProductionStage.BRIEF).artifactIds,
        )
    }

    @Test
    fun interruptedRunningStageIsRecoveredAfterCoordinatorRecreation() {
        val store = MemoryTextStore()
        val repository = ProductionRunRepository(store)
        val created = ProductionPipeline.createRun("run-coordinator-4", "pak-guru-aidan", 10L)
        val interrupted = ProductionPipeline.startStage(created, ProductionStage.BRIEF, 11L)
        repository.save(interrupted)

        val restoredCoordinator = coordinator(store)
        val result = restoredCoordinator.advance("run-coordinator-4") { _, _ ->
            listOf("recovered-brief")
        }

        assertTrue(result is ProductionAdvanceResult.Completed)
        val restored = restoredCoordinator.restore("run-coordinator-4")!!
        assertEquals(listOf("recovered-brief"), restored.record(ProductionStage.BRIEF).artifactIds)
        assertTrue(restored.events.any { it.detail == "Previous execution was interrupted before completion." })
    }

    @Test
    fun rejectsMissingRun() {
        val result = runCatching {
            coordinator(MemoryTextStore()).advance("unknown") { _, _ -> listOf("unused") }
        }.exceptionOrNull()

        assertTrue(result is IllegalArgumentException)
    }
}
