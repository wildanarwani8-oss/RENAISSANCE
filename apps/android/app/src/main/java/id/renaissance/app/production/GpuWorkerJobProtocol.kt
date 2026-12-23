package id.renaissance.app.production

/**
 * Portable, provider-neutral description of one bounded GPU task.
 *
 * The contract carries opaque artifact IDs and SHA-256 digests only. It deliberately
 * has no URL, credential, shell-command, or arbitrary environment-variable fields.
 */
enum class GpuWorkerJobType {
    CHARACTER_LAYER_DECOMPOSITION,
    RIG_VALIDATION,
    ANIMATION_RENDER,
    MODEL_QUALITY_CHECK,
}

enum class GpuWorkerExecutionTarget {
    LOCAL,
    CLOUD,
}

data class GpuWorkerArtifactRef(
    val artifactId: String,
    val sha256: String,
    val mediaType: String,
    val byteSize: Long,
)

data class GpuWorkerModelSpec(
    val modelId: String,
    val version: String,
    val licenseId: String,
    val weightsSha256: String,
)

data class GpuWorkerExpectedOutput(
    val logicalName: String,
    val mediaType: String,
)

data class GpuWorkerJob(
    val jobId: String,
    val taskType: GpuWorkerJobType,
    val inputs: List<GpuWorkerArtifactRef>,
    val model: GpuWorkerModelSpec,
    val expectedOutputs: List<GpuWorkerExpectedOutput>,
    val createdAtMillis: Long,
    val timeoutMillis: Long,
    val dataPolicy: GpuTaskDataPolicy = GpuTaskDataPolicy.LOCAL_ONLY,
    val cloudApprovalId: String? = null,
)

data class GpuWorkerOutputArtifact(
    val logicalName: String,
    val artifactId: String,
    val sha256: String,
    val mediaType: String,
    val byteSize: Long,
)

data class GpuWorkerJobResult(
    val jobId: String,
    val workerId: String,
    val provider: GpuWorkerProvider,
    val modelId: String,
    val modelVersion: String,
    val inputSha256s: List<String>,
    val outputs: List<GpuWorkerOutputArtifact>,
    val elapsedMillis: Long,
    val succeeded: Boolean,
    val failureCode: String? = null,
    val failureMessage: String? = null,
)

data class GpuWorkerJobValidation(
    val errors: List<String>,
) {
    val isValid: Boolean get() = errors.isEmpty()
}

/** Strict validation at the Android/cloud boundary. */
object GpuWorkerJobContract {
    private val sha256Pattern = Regex("^[a-fA-F0-9]{64}$")
    private val identifierPattern = Regex("^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$")
    private const val MAX_TIMEOUT_MILLIS = 24L * 60L * 60L * 1000L

    fun validate(
        job: GpuWorkerJob,
        target: GpuWorkerExecutionTarget,
    ): GpuWorkerJobValidation {
        val errors = mutableListOf<String>()

        if (!identifierPattern.matches(job.jobId)) errors += "Job ID is invalid."
        if (job.inputs.isEmpty()) errors += "At least one input artifact is required."
        if (job.inputs.map { it.artifactId }.distinct().size != job.inputs.size) {
            errors += "Input artifact IDs must be unique."
        }
        job.inputs.forEachIndexed { index, input ->
            if (!identifierPattern.matches(input.artifactId)) {
                errors += "Input artifact ID at index $index is invalid."
            }
            if (!sha256Pattern.matches(input.sha256)) {
                errors += "Input artifact hash at index $index is invalid."
            }
            if (input.mediaType.isBlank() || input.mediaType.length > 128) {
                errors += "Input media type at index $index is invalid."
            }
            if (input.byteSize <= 0) errors += "Input byte size at index $index must be positive."
        }

        if (!identifierPattern.matches(job.model.modelId)) errors += "Model ID is invalid."
        if (job.model.version.isBlank() || job.model.version.length > 128) {
            errors += "Model version is required."
        }
        if (job.model.licenseId.isBlank() || job.model.licenseId.length > 128) {
            errors += "Model license identifier is required."
        }
        if (!sha256Pattern.matches(job.model.weightsSha256)) {
            errors += "Model weights hash is invalid."
        }

        if (job.expectedOutputs.isEmpty()) errors += "At least one expected output is required."
        if (job.expectedOutputs.map { it.logicalName }.distinct().size != job.expectedOutputs.size) {
            errors += "Expected output names must be unique."
        }
        job.expectedOutputs.forEachIndexed { index, output ->
            if (!identifierPattern.matches(output.logicalName)) {
                errors += "Expected output name at index $index is invalid."
            }
            if (output.mediaType.isBlank() || output.mediaType.length > 128) {
                errors += "Expected output media type at index $index is invalid."
            }
        }

        if (job.createdAtMillis < 0) errors += "Creation timestamp cannot be negative."
        if (job.timeoutMillis <= 0 || job.timeoutMillis > MAX_TIMEOUT_MILLIS) {
            errors += "Job timeout must be between 1 ms and 24 hours."
        }

        if (target == GpuWorkerExecutionTarget.CLOUD) {
            if (job.dataPolicy != GpuTaskDataPolicy.CLOUD_TRANSFER_APPROVED) {
                errors += "Cloud execution requires explicit data-transfer approval."
            }
            if (job.cloudApprovalId.isNullOrBlank() ||
                !identifierPattern.matches(job.cloudApprovalId)
            ) {
                errors += "A valid cloud approval reference is required."
            }
        }

        return GpuWorkerJobValidation(errors)
    }

    fun validateResult(
        job: GpuWorkerJob,
        result: GpuWorkerJobResult,
    ): GpuWorkerJobValidation {
        val errors = mutableListOf<String>()

        if (result.jobId != job.jobId) errors += "Result job ID does not match."
        if (!identifierPattern.matches(result.workerId)) errors += "Worker ID is invalid."
        if (result.modelId != job.model.modelId) errors += "Result model ID does not match."
        if (result.modelVersion != job.model.version) errors += "Result model version does not match."
        if (result.inputSha256s.toSet() != job.inputs.map { it.sha256 }.toSet() ||
            result.inputSha256s.size != job.inputs.size
        ) {
            errors += "Result input hashes do not match the submitted inputs."
        }
        if (result.elapsedMillis < 0 || result.elapsedMillis > job.timeoutMillis) {
            errors += "Result runtime exceeds the job timeout."
        }

        if (result.succeeded) {
            if (result.outputs.isEmpty()) errors += "Successful result must include output artifacts."
            if (result.failureCode != null || result.failureMessage != null) {
                errors += "Successful result cannot include failure details."
            }
        } else if (result.failureCode.isNullOrBlank() || result.failureMessage.isNullOrBlank()) {
            errors += "Failed result must include a failure code and explanation."
        }

        if (result.outputs.map { it.logicalName }.distinct().size != result.outputs.size) {
            errors += "Result output names must be unique."
        }
        result.outputs.forEachIndexed { index, output ->
            if (!identifierPattern.matches(output.logicalName) ||
                !identifierPattern.matches(output.artifactId)
            ) {
                errors += "Output identifiers at index $index are invalid."
            }
            if (!sha256Pattern.matches(output.sha256)) {
                errors += "Output hash at index $index is invalid."
            }
            if (output.mediaType.isBlank() || output.mediaType.length > 128 ||
                output.byteSize <= 0
            ) {
                errors += "Output metadata at index $index is invalid."
            }
        }

        if (result.succeeded) {
            val expected = job.expectedOutputs.map { it.logicalName }.toSet()
            val actual = result.outputs.map { it.logicalName }.toSet()
            if (actual != expected) errors += "Result outputs do not match the expected output set."
            job.expectedOutputs.forEach { expectedOutput ->
                val actualOutput = result.outputs.firstOrNull {
                    it.logicalName == expectedOutput.logicalName
                }
                if (actualOutput != null && actualOutput.mediaType != expectedOutput.mediaType) {
                    errors += "Output media type does not match for " + expectedOutput.logicalName + "."
                }
            }
        }

        return GpuWorkerJobValidation(errors)
    }
}
