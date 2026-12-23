package id.renaissance.app.production

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class GpuWorkerManagerTest {
    private val manager = GpuWorkerManager()
    private val task = GpuTaskRequirements(
        minimumVramMb = 8_000,
        estimatedRuntimeMillis = 30 * 60 * 1000L,
    )

    private fun offer(
        id: String = "kaggle-p100",
        provider: GpuWorkerProvider = GpuWorkerProvider.KAGGLE,
        vramMb: Int = 16_000,
        availability: GpuWorkerAvailability = GpuWorkerAvailability.AVAILABLE,
        isFreeTier: Boolean = true,
        hourlyCostMicros: Long? = 0L,
        quotaMillis: Long? = 60 * 60 * 1000L,
        transferRequired: Boolean = true,
        observedAtMillis: Long = 1_000L,
    ) = GpuWorkerOffer(
        workerId = id,
        provider = provider,
        gpuModel = "Test NVIDIA GPU",
        vramMb = vramMb,
        supportsCuda = true,
        availability = availability,
        isFreeTier = isFreeTier,
        hourlyCostMicros = hourlyCostMicros,
        freeQuotaRemainingMillis = quotaMillis,
        requiresExternalDataTransfer = transferRequired,
        observedAtMillis = observedAtMillis,
    )

    @Test
    fun selectsFreeWorkerOnlyAfterExplicitCloudTransferApproval() {
        val requirements = task.copy(dataPolicy = GpuTaskDataPolicy.CLOUD_TRANSFER_APPROVED)
        val result = manager.selectWorker(listOf(offer()), requirements, nowMillis = 2_000L)
        assertTrue(result is GpuWorkerSelection.Selected)
        assertEquals("kaggle-p100", (result as GpuWorkerSelection.Selected).offer.workerId)
    }

    @Test
    fun rejectsCloudWorkerWhenAssetTransferHasNotBeenApproved() {
        val result = manager.selectWorker(listOf(offer()), task, nowMillis = 2_000L)
        assertTrue(result is GpuWorkerSelection.NoEligibleWorker)
        assertEquals(
            "Cloud transfer has not been approved for this task.",
            (result as GpuWorkerSelection.NoEligibleWorker).rejected["kaggle-p100"],
        )
    }

    @Test
    fun rejectsUnknownOrPaidPricingAndUnknownQuota() {
        val approved = task.copy(dataPolicy = GpuTaskDataPolicy.CLOUD_TRANSFER_APPROVED)
        val offers = listOf(
            offer(id = "unknown-cost", hourlyCostMicros = null),
            offer(id = "paid", isFreeTier = false, hourlyCostMicros = 1L),
            offer(id = "unknown-quota", quotaMillis = null),
        )
        val result = manager.selectWorker(offers, approved, nowMillis = 2_000L)
        assertTrue(result is GpuWorkerSelection.NoEligibleWorker)
        assertEquals(3, (result as GpuWorkerSelection.NoEligibleWorker).rejected.size)
    }

    @Test
    fun rejectsInsufficientVramQuotaAndUnavailableWorkers() {
        val approved = task.copy(dataPolicy = GpuTaskDataPolicy.CLOUD_TRANSFER_APPROVED)
        val offers = listOf(
            offer(id = "small-vram", vramMb = 4_000),
            offer(id = "small-quota", quotaMillis = 1_000L),
            offer(id = "busy", availability = GpuWorkerAvailability.BUSY),
        )
        val result = manager.selectWorker(offers, approved, nowMillis = 2_000L)
        assertTrue(result is GpuWorkerSelection.NoEligibleWorker)
        assertEquals(3, (result as GpuWorkerSelection.NoEligibleWorker).rejected.size)
    }

    @Test
    fun rejectsStaleWorkerInformation() {
        val approved = task.copy(dataPolicy = GpuTaskDataPolicy.CLOUD_TRANSFER_APPROVED)
        val result = manager.selectWorker(
            listOf(offer(observedAtMillis = 1L)),
            approved,
            nowMillis = 20 * 60 * 1000L,
        )
        assertTrue(result is GpuWorkerSelection.NoEligibleWorker)
        assertEquals(
            "Worker availability or quota information is stale.",
            (result as GpuWorkerSelection.NoEligibleWorker).rejected["kaggle-p100"],
        )
    }

    @Test
    fun prefersKaggleThenColabThenHuggingFaceForEquivalentEligibleOffers() {
        val approved = task.copy(dataPolicy = GpuTaskDataPolicy.CLOUD_TRANSFER_APPROVED)
        val offers = listOf(
            offer(id = "hf", provider = GpuWorkerProvider.HUGGING_FACE_ZEROGPU),
            offer(id = "colab", provider = GpuWorkerProvider.GOOGLE_COLAB),
            offer(id = "kaggle", provider = GpuWorkerProvider.KAGGLE),
        )
        val result = manager.selectWorker(offers, approved, nowMillis = 2_000L)
        assertEquals("kaggle", (result as GpuWorkerSelection.Selected).offer.workerId)
    }

    @Test
    fun localWorkerDoesNotRequireCloudQuotaOrTransferApproval() {
        val local = offer(
            id = "local-gpu",
            provider = GpuWorkerProvider.LOCAL,
            quotaMillis = null,
            transferRequired = false,
        )
        val result = manager.selectWorker(listOf(local), task, nowMillis = 2_000L)
        assertEquals("local-gpu", (result as GpuWorkerSelection.Selected).offer.workerId)
    }

    @Test
    fun doesNotCombineVramAcrossSeparateWorkers() {
        val approved = task.copy(dataPolicy = GpuTaskDataPolicy.CLOUD_TRANSFER_APPROVED)
        val offers = listOf(
            offer(id = "gpu-a", vramMb = 4_000),
            offer(id = "gpu-b", vramMb = 4_000),
        )
        val result = manager.selectWorker(offers, approved, nowMillis = 2_000L)
        assertTrue(result is GpuWorkerSelection.NoEligibleWorker)
    }
}
