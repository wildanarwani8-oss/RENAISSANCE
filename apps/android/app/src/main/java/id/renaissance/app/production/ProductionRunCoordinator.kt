package id.renaissance.app.production

/**
 * Executes one production stage at a time and checkpoints every state transition.
 * The coordinator is platform-independent; Android WorkManager and concrete media
 * executors can be connected without changing the production state machine.
 */
fun interface ProductionStageExecutor {
    fun execute(run: ProductionRun, stage: ProductionStage): List<String>
}

sealed interface ProductionAdvanceResult {
    data class Completed(
        val run: ProductionRun,
        val stage: ProductionStage,
    ) : ProductionAdvanceResult

    data class Failed(
        val run: ProductionRun,
        val stage: ProductionStage,
        val reason: String,
    ) : ProductionAdvanceResult

    data class Finished(val run: ProductionRun) : ProductionAdvanceResult
}

class ProductionRunCoordinator(
    private val repository: ProductionRunRepository,
    private val nowMillis: () -> Long,
) {
    @Synchronized
    fun create(runId: String, projectId: String): ProductionRun {
        require(repository.load(runId) == null) { "A production run with this ID already exists." }
        return ProductionPipeline.createRun(runId, projectId, checkedNow()).also(repository::save)
    }

    fun restore(runId: String): ProductionRun? = repository.load(runId)

    /**
     * Advances exactly one stage. The RUNNING checkpoint is persisted before execution,
     * then either its artifacts or a recoverable failure is persisted afterwards.
     */
    @Synchronized
    fun advance(
        runId: String,
        executor: ProductionStageExecutor,
    ): ProductionAdvanceResult {
        var run = repository.load(runId)
            ?: throw IllegalArgumentException("Production run was not found.")
        val stage = run.nextStage ?: return ProductionAdvanceResult.Finished(run)
        val existing = run.record(stage)

        if (existing.status == StageStatus.RUNNING) {
            // A RUNNING checkpoint after process recreation means the previous worker
            // was interrupted. Convert it into a recoverable failure before retrying.
            run = ProductionPipeline.failStage(
                run,
                stage,
                "Previous execution was interrupted before completion.",
                checkedNow(),
            )
            repository.save(run)
        }

        if (run.record(stage).status == StageStatus.FAILED) {
            run = ProductionPipeline.retryStage(run, stage, checkedNow())
            repository.save(run)
        }

        run = ProductionPipeline.startStage(run, stage, checkedNow())
        repository.save(run)

        return try {
            val artifactIds = executor.execute(run, stage)
            require(artifactIds.isNotEmpty() && artifactIds.all { it.isNotBlank() }) {
                "Stage executor returned no valid artifact references."
            }
            run = ProductionPipeline.completeStage(run, stage, artifactIds, checkedNow())
            repository.save(run)
            ProductionAdvanceResult.Completed(run, stage)
        } catch (error: Exception) {
            val reason = error.message?.takeIf { it.isNotBlank() }
                ?: error::class.simpleName
                ?: "Stage execution failed."
            run = ProductionPipeline.failStage(run, stage, reason, checkedNow())
            repository.save(run)
            ProductionAdvanceResult.Failed(run, stage, reason)
        }
    }

    private fun checkedNow(): Long = nowMillis().also {
        require(it >= 0) { "Clock returned a negative timestamp." }
    }
}
