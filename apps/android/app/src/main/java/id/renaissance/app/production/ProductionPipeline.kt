package id.renaissance.app.production

/**
 * Domain contract for an end-to-end media production run.
 *
 * This layer deliberately has no Android, network, or provider dependency.
 * Platform and media engines will be connected through adapters in later slices.
 */
enum class ProductionStage {
    BRIEF,
    RESEARCH,
    SCRIPT,
    CHARACTER_ASSET_PREPARATION,
    CHARACTER_RIGGING,
    ANIMATION,
    VOICE,
    LIP_SYNC,
    SUBTITLES,
    COMPOSITION,
    QUALITY_CHECK,
    EXPORT
}

enum class StageStatus {
    PENDING,
    RUNNING,
    COMPLETED,
    FAILED
}

data class StageRecord(
    val stage: ProductionStage,
    val status: StageStatus = StageStatus.PENDING,
    val artifactIds: List<String> = emptyList(),
    val failureReason: String? = null
)

data class ProductionEvent(
    val stage: ProductionStage,
    val status: StageStatus,
    val occurredAtMillis: Long,
    val detail: String? = null
)

data class ProductionRun(
    val id: String,
    val projectId: String,
    val createdAtMillis: Long,
    val stages: List<StageRecord>,
    val events: List<ProductionEvent> = emptyList()
) {
    val isCompleted: Boolean
        get() = stages.all { it.status == StageStatus.COMPLETED }

    val nextStage: ProductionStage?
        get() = stages.firstOrNull { it.status != StageStatus.COMPLETED }?.stage

    fun record(stage: ProductionStage): StageRecord =
        stages.firstOrNull { it.stage == stage }
            ?: error("Stage is not part of this production run.")
}

/**
 * Validates and records workflow transitions. Persistence and execution are
 * intentionally injected later, keeping this state machine deterministic.
 */
object ProductionPipeline {
    val orderedStages: List<ProductionStage> = ProductionStage.entries.toList()

    fun createRun(
        id: String,
        projectId: String,
        createdAtMillis: Long
    ): ProductionRun {
        require(id.isNotBlank()) { "Production run ID is required." }
        require(projectId.isNotBlank()) { "Project ID is required." }
        require(createdAtMillis >= 0) { "Creation time cannot be negative." }
        return ProductionRun(
            id = id,
            projectId = projectId,
            createdAtMillis = createdAtMillis,
            stages = orderedStages.map { StageRecord(it) }
        )
    }

    fun startStage(
        run: ProductionRun,
        stage: ProductionStage,
        occurredAtMillis: Long
    ): ProductionRun {
        requireTime(occurredAtMillis)
        val current = run.record(stage)
        require(current.status == StageStatus.PENDING) { "Only a pending stage can be started." }
        require(run.nextStage == stage) { "Earlier production stages must finish first." }
        val updated = current.copy(status = StageStatus.RUNNING, failureReason = null)
        return run.replace(updated, ProductionEvent(stage, StageStatus.RUNNING, occurredAtMillis))
    }

    fun completeStage(
        run: ProductionRun,
        stage: ProductionStage,
        artifactIds: List<String>,
        occurredAtMillis: Long
    ): ProductionRun {
        requireTime(occurredAtMillis)
        require(artifactIds.isNotEmpty() && artifactIds.all { it.isNotBlank() }) {
            "A completed stage must reference at least one artifact."
        }
        val current = run.record(stage)
        require(current.status == StageStatus.RUNNING) { "Only a running stage can be completed." }
        val updated = current.copy(
            status = StageStatus.COMPLETED,
            artifactIds = artifactIds.distinct(),
            failureReason = null
        )
        return run.replace(
            updated,
            ProductionEvent(stage, StageStatus.COMPLETED, occurredAtMillis, artifactIds.joinToString(","))
        )
    }

    fun failStage(
        run: ProductionRun,
        stage: ProductionStage,
        reason: String,
        occurredAtMillis: Long
    ): ProductionRun {
        requireTime(occurredAtMillis)
        require(reason.isNotBlank()) { "A failure reason is required for recovery." }
        val current = run.record(stage)
        require(current.status == StageStatus.RUNNING) { "Only a running stage can fail." }
        val updated = current.copy(status = StageStatus.FAILED, failureReason = reason.trim())
        return run.replace(updated, ProductionEvent(stage, StageStatus.FAILED, occurredAtMillis, reason.trim()))
    }

    fun retryStage(
        run: ProductionRun,
        stage: ProductionStage,
        occurredAtMillis: Long
    ): ProductionRun {
        requireTime(occurredAtMillis)
        val current = run.record(stage)
        require(current.status == StageStatus.FAILED) { "Only a failed stage can be retried." }
        require(run.nextStage == stage) { "A failed stage must be recovered before continuing." }
        val updated = current.copy(status = StageStatus.PENDING, failureReason = null)
        return run.replace(updated, ProductionEvent(stage, StageStatus.PENDING, occurredAtMillis, "Retry requested"))
    }

    private fun ProductionRun.replace(
        updated: StageRecord,
        event: ProductionEvent
    ): ProductionRun = copy(
        stages = stages.map { if (it.stage == updated.stage) updated else it },
        events = events + event
    )

    private fun requireTime(value: Long) {
        require(value >= 0) { "Event time cannot be negative." }
    }
}
