package id.renaissance.app.production

/**
 * Provider-neutral registry and policy gate for optional GPU workers.
 *
 * This module does not create cloud accounts, bypass provider quotas, or upload assets.
 * Concrete provider adapters must be added only after their official free-tier and
 * data-transfer behavior have been verified.
 */
enum class GpuWorkerProvider(val selectionPriority: Int, val isCloud: Boolean) {
    KAGGLE(0, true),
    GOOGLE_COLAB(1, true),
    HUGGING_FACE_ZEROGPU(2, true),
    LOCAL(3, false),
}

enum class GpuWorkerAvailability {
    AVAILABLE,
    BUSY,
    OFFLINE,
    UNKNOWN,
}

enum class GpuTaskDataPolicy {
    LOCAL_ONLY,
    CLOUD_TRANSFER_APPROVED,
}

data class GpuTaskRequirements(
    val minimumVramMb: Int,
    val requiresCuda: Boolean = true,
    val estimatedRuntimeMillis: Long,
    val dataPolicy: GpuTaskDataPolicy = GpuTaskDataPolicy.LOCAL_ONLY,
) {
    init {
        require(minimumVramMb >= 0) { "Minimum VRAM cannot be negative." }
        require(estimatedRuntimeMillis > 0) { "Estimated runtime must be positive." }
    }
}

/**
 * A point-in-time offer reported by a provider adapter or checked manually.
 *
 * Null cost/quota values mean unknown, not free or unlimited.
 */
data class GpuWorkerOffer(
    val workerId: String,
    val provider: GpuWorkerProvider,
    val gpuModel: String,
    val vramMb: Int,
    val supportsCuda: Boolean,
    val availability: GpuWorkerAvailability,
    val isFreeTier: Boolean,
    val hourlyCostMicros: Long?,
    val freeQuotaRemainingMillis: Long?,
    val requiresExternalDataTransfer: Boolean,
    val observedAtMillis: Long,
) {
    init {
        require(workerId.isNotBlank()) { "Worker ID is required." }
        require(gpuModel.isNotBlank()) { "GPU model is required." }
        require(vramMb >= 0) { "VRAM cannot be negative." }
        require(hourlyCostMicros == null || hourlyCostMicros >= 0) {
            "Hourly cost cannot be negative."
        }
        require(freeQuotaRemainingMillis == null || freeQuotaRemainingMillis >= 0) {
            "Remaining free quota cannot be negative."
        }
        require(observedAtMillis >= 0) { "Observation time cannot be negative." }
    }
}

sealed interface GpuWorkerSelection {
    data class Selected(val offer: GpuWorkerOffer) : GpuWorkerSelection
    data class NoEligibleWorker(val rejected: Map<String, String>) : GpuWorkerSelection
}

data class GpuWorkerTaskAssignment(
    val taskIndex: Int,
    val selection: GpuWorkerSelection,
)

/**
 * Selects one worker for one GPU task. VRAM from separate machines is never combined.
 * A worker is rejected if its cost, free quota, availability, or privacy conditions
 * cannot be positively established.
 */
class GpuWorkerManager(
    private val maximumOfferAgeMillis: Long = 15 * 60 * 1000L,
) {
    init {
        require(maximumOfferAgeMillis > 0) { "Offer freshness window must be positive." }
    }

    fun selectWorker(
        offers: List<GpuWorkerOffer>,
        requirements: GpuTaskRequirements,
        nowMillis: Long,
    ): GpuWorkerSelection {
        require(nowMillis >= 0) { "Current time cannot be negative." }

        val rejected = linkedMapOf<String, String>()
        val eligible = offers.filter { offer ->
            val reason = rejectionReason(offer, requirements, nowMillis)
            if (reason != null) rejected[offer.workerId] = reason
            reason == null
        }

        val selected = eligible.sortedWith(
            compareBy<GpuWorkerOffer> { it.provider.selectionPriority }
                .thenByDescending { it.vramMb }
                .thenBy { it.workerId }
        ).firstOrNull()

        return if (selected != null) {
            GpuWorkerSelection.Selected(selected)
        } else {
            GpuWorkerSelection.NoEligibleWorker(rejected)
        }
    }

    /**
     * Assigns independent tasks to distinct workers. One worker is never double-booked
     * by this batch, and VRAM is never pooled across workers.
     */
    fun selectWorkersForIndependentTasks(
        offers: List<GpuWorkerOffer>,
        taskRequirements: List<GpuTaskRequirements>,
        nowMillis: Long,
    ): List<GpuWorkerTaskAssignment> {
        val remainingOffers = offers.toMutableList()
        val assignedWorkerIds = mutableSetOf<String>()

        return taskRequirements.mapIndexed { index, requirements ->
            when (val selection = selectWorker(remainingOffers, requirements, nowMillis)) {
                is GpuWorkerSelection.Selected -> {
                    assignedWorkerIds += selection.offer.workerId
                    remainingOffers.removeAll { it.workerId == selection.offer.workerId }
                    GpuWorkerTaskAssignment(index, selection)
                }
                is GpuWorkerSelection.NoEligibleWorker -> {
                    GpuWorkerTaskAssignment(index, selection)
                }
            }
        }
    }

    private fun rejectionReason(
        offer: GpuWorkerOffer,
        requirements: GpuTaskRequirements,
        nowMillis: Long,
    ): String? {
        if (offer.availability != GpuWorkerAvailability.AVAILABLE) {
            return "Worker is not confirmed available."
        }
        if (!offer.isFreeTier || offer.hourlyCostMicros != 0L) {
            return "Worker is not verified as strictly free."
        }
        if (offer.provider.isCloud && offer.freeQuotaRemainingMillis == null) {
            return "Remaining free quota is unknown."
        }
        if (offer.provider.isCloud &&
            offer.freeQuotaRemainingMillis?.let { it < requirements.estimatedRuntimeMillis } == true
        ) {
            return "Remaining free quota is insufficient for the estimated task."
        }
        if (requirements.requiresCuda && !offer.supportsCuda) {
            return "CUDA support is required."
        }
        if (offer.vramMb < requirements.minimumVramMb) {
            return "GPU VRAM is below the task requirement."
        }
        if (offer.requiresExternalDataTransfer &&
            requirements.dataPolicy != GpuTaskDataPolicy.CLOUD_TRANSFER_APPROVED
        ) {
            return "Cloud transfer has not been approved for this task."
        }
        if (offer.observedAtMillis > nowMillis ||
            nowMillis - offer.observedAtMillis > maximumOfferAgeMillis
        ) {
            return "Worker availability or quota information is stale."
        }
        return null
    }
}

/** Contract for future provider-specific execution adapters. */
interface GpuWorkerAdapter {
    val provider: GpuWorkerProvider
    fun submit(jobId: String, inputArtifactIds: List<String>): String
}
