package id.renaissance.app.production

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class GpuWorkerJobContractTest {
    private val job = GpuWorkerJob(
        jobId = "aidan-layer-test-001",
        taskType = GpuWorkerJobType.CHARACTER_LAYER_DECOMPOSITION,
        inputs = listOf(
            GpuWorkerArtifactRef(
                artifactId = "source-image",
                sha256 = "a".repeat(64),
                mediaType = "image/png",
                byteSize = 120_000L,
            ),
        ),
        model = GpuWorkerModelSpec(
            modelId = "see-through-test",
            version = "0.1.0",
            licenseId = "Apache-2.0",
            weightsSha256 = "b".repeat(64),
        ),
        expectedOutputs = listOf(
            GpuWorkerExpectedOutput("layer-pack", "application/zip"),
        ),
        createdAtMillis = 1_000L,
        timeoutMillis = 60_000L,
    )

    private fun successResult(
        source: GpuWorkerJob = job,
    ) = GpuWorkerJobResult(
        jobId = source.jobId,
        workerId = "kaggle-worker-1",
        provider = GpuWorkerProvider.KAGGLE,
        modelId = source.model.modelId,
        modelVersion = source.model.version,
        inputSha256s = source.inputs.map { it.sha256 },
        outputs = listOf(
            GpuWorkerOutputArtifact(
                logicalName = "layer-pack",
                artifactId = "output-pack",
                sha256 = "c".repeat(64),
                mediaType = "application/zip",
                byteSize = 240_000L,
            ),
        ),
        elapsedMillis = 45_000L,
        succeeded = true,
    )

    @Test
    fun acceptsValidLocalJob() {
        assertTrue(GpuWorkerJobContract.validate(job, GpuWorkerExecutionTarget.LOCAL).isValid)
    }

    @Test
    fun rejectsCloudExecutionWithoutExplicitApproval() {
        val result = GpuWorkerJobContract.validate(job, GpuWorkerExecutionTarget.CLOUD)
        assertFalse(result.isValid)
        assertTrue(result.errors.any { it.contains("approval") })
    }

    @Test
    fun acceptsCloudJobWithApprovalReference() {
        val approved = job.copy(
            dataPolicy = GpuTaskDataPolicy.CLOUD_TRANSFER_APPROVED,
            cloudApprovalId = "CEO-APPROVAL-001",
        )
        assertTrue(GpuWorkerJobContract.validate(approved, GpuWorkerExecutionTarget.CLOUD).isValid)
    }

    @Test
    fun rejectsMalformedInputAndModelHashes() {
        val invalid = job.copy(
            inputs = listOf(job.inputs.first().copy(sha256 = "not-a-hash")),
            model = job.model.copy(weightsSha256 = "bad"),
        )
        val result = GpuWorkerJobContract.validate(invalid, GpuWorkerExecutionTarget.LOCAL)
        assertFalse(result.isValid)
        assertTrue(result.errors.any { it.contains("Input artifact hash") })
        assertTrue(result.errors.any { it.contains("Model weights hash") })
    }

    @Test
    fun rejectsDuplicateInputsAndOutputs() {
        val invalid = job.copy(
            inputs = listOf(job.inputs.first(), job.inputs.first()),
            expectedOutputs = listOf(
                job.expectedOutputs.first(),
                job.expectedOutputs.first(),
            ),
        )
        assertFalse(GpuWorkerJobContract.validate(invalid, GpuWorkerExecutionTarget.LOCAL).isValid)
    }

    @Test
    fun rejectsInvalidTimeoutAndMissingExpectedOutput() {
        val invalid = job.copy(timeoutMillis = 0, expectedOutputs = emptyList())
        assertFalse(GpuWorkerJobContract.validate(invalid, GpuWorkerExecutionTarget.LOCAL).isValid)
    }

    @Test
    fun acceptsMatchingSuccessfulResult() {
        assertTrue(GpuWorkerJobContract.validateResult(job, successResult()).isValid)
    }

    @Test
    fun rejectsResultWithDifferentInputHash() {
        val invalid = successResult().copy(inputSha256s = listOf("d".repeat(64)))
        assertFalse(GpuWorkerJobContract.validateResult(job, invalid).isValid)
    }

    @Test
    fun rejectsResultWithWrongOutputSetOrHash() {
        val invalid = successResult().copy(
            outputs = listOf(
                successResult().outputs.first().copy(
                    logicalName = "unexpected",
                    sha256 = "invalid",
                ),
            ),
        )
        val result = GpuWorkerJobContract.validateResult(job, invalid)
        assertFalse(result.isValid)
        assertTrue(result.errors.any { it.contains("expected output set") })
    }

    @Test
    fun rejectsResultThatRunsPastTimeout() {
        val invalid = successResult().copy(elapsedMillis = job.timeoutMillis + 1)
        assertFalse(GpuWorkerJobContract.validateResult(job, invalid).isValid)
    }

    @Test
    fun failedResultMustExplainFailure() {
        val invalid = successResult().copy(
            succeeded = false,
            outputs = emptyList(),
            failureCode = null,
            failureMessage = null,
        )
        assertFalse(GpuWorkerJobContract.validateResult(job, invalid).isValid)
    }
}
