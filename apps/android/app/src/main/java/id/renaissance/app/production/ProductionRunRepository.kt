package id.renaissance.app.production

import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import java.io.DataInputStream
import java.io.DataOutputStream
import java.util.Base64

/**
 * Text storage boundary keeps the production domain independent from Android storage.
 * Implementations must protect stored values at rest.
 */
interface ProductionRunTextStore {
    fun read(key: String): String?
    fun write(key: String, value: String)
}

class ProductionRunRepository(
    private val store: ProductionRunTextStore,
) {
    fun save(run: ProductionRun) {
        require(run.id.isNotBlank()) { "Production run ID is required." }
        store.write(storageKey(run.id), ProductionRunCodec.encode(run))
    }

    fun load(runId: String): ProductionRun? {
        require(runId.isNotBlank()) { "Production run ID is required." }
        return store.read(storageKey(runId))?.let(ProductionRunCodec::decode)
    }

    private fun storageKey(runId: String): String = "production-run:$runId"
}

/**
 * Stable, versioned binary representation wrapped as Base64 for encrypted text stores.
 * The codec rejects unsupported versions, malformed enums, excessive collections and
 * trailing bytes instead of silently accepting a partially decoded production run.
 */
object ProductionRunCodec {
    private const val MAGIC = 0x5250524E // RPRN
    private const val VERSION = 1
    private const val MAX_ENCODED_CHARS = 4 * 1024 * 1024
    private const val MAX_EVENTS = 100_000
    private const val MAX_ARTIFACTS_PER_STAGE = 10_000

    fun encode(run: ProductionRun): String {
        require(run.stages.size == ProductionStage.entries.size) {
            "Production run must contain every pipeline stage."
        }
        require(run.stages.map { it.stage } == ProductionStage.entries.toList()) {
            "Production stages are not in canonical order."
        }
        require(run.events.size <= MAX_EVENTS) { "Production event history is too large." }

        val bytes = ByteArrayOutputStream()
        DataOutputStream(bytes).use { output ->
            output.writeInt(MAGIC)
            output.writeInt(VERSION)
            output.writeUTF(run.id)
            output.writeUTF(run.projectId)
            output.writeLong(run.createdAtMillis)
            output.writeInt(run.stages.size)
            run.stages.forEach { stage ->
                require(stage.artifactIds.size <= MAX_ARTIFACTS_PER_STAGE) {
                    "Stage artifact list is too large."
                }
                output.writeUTF(stage.stage.name)
                output.writeUTF(stage.status.name)
                output.writeInt(stage.artifactIds.size)
                stage.artifactIds.forEach(output::writeUTF)
                output.writeBoolean(stage.failureReason != null)
                stage.failureReason?.let(output::writeUTF)
            }
            output.writeInt(run.events.size)
            run.events.forEach { event ->
                output.writeUTF(event.stage.name)
                output.writeUTF(event.status.name)
                output.writeLong(event.occurredAtMillis)
                output.writeBoolean(event.detail != null)
                event.detail?.let(output::writeUTF)
            }
        }
        return Base64.getEncoder().encodeToString(bytes.toByteArray()).also {
            require(it.length <= MAX_ENCODED_CHARS) { "Production run record is too large." }
        }
    }

    fun decode(encoded: String): ProductionRun {
        require(encoded.isNotBlank() && encoded.length <= MAX_ENCODED_CHARS) {
            "Stored production run is empty or too large."
        }
        val bytes = Base64.getDecoder().decode(encoded)
        return DataInputStream(ByteArrayInputStream(bytes)).use { input ->
            require(input.readInt() == MAGIC) { "Stored production run has an invalid signature." }
            require(input.readInt() == VERSION) { "Stored production run version is unsupported." }
            val id = input.readUTF()
            val projectId = input.readUTF()
            val createdAtMillis = input.readLong()
            val stageCount = input.readInt()
            require(stageCount == ProductionStage.entries.size) {
                "Stored production run has an invalid stage count."
            }
            val stages = List(stageCount) {
                val stage = enumValue<ProductionStage>(input.readUTF())
                val status = enumValue<StageStatus>(input.readUTF())
                val artifactCount = input.readInt()
                require(artifactCount in 0..MAX_ARTIFACTS_PER_STAGE) {
                    "Stored production run has an invalid artifact count."
                }
                val artifacts = List(artifactCount) { input.readUTF() }
                val failureReason = if (input.readBoolean()) input.readUTF() else null
                StageRecord(stage, status, artifacts, failureReason)
            }
            val eventCount = input.readInt()
            require(eventCount in 0..MAX_EVENTS) { "Stored production run has an invalid event count." }
            val events = List(eventCount) {
                val stage = enumValue<ProductionStage>(input.readUTF())
                val status = enumValue<StageStatus>(input.readUTF())
                val occurredAtMillis = input.readLong()
                val detail = if (input.readBoolean()) input.readUTF() else null
                ProductionEvent(stage, status, occurredAtMillis, detail)
            }
            require(input.available() == 0) { "Stored production run contains unexpected trailing data." }
            require(id.isNotBlank() && projectId.isNotBlank() && createdAtMillis >= 0) {
                "Stored production run metadata is invalid."
            }
            require(stages.map { it.stage } == ProductionStage.entries.toList()) {
                "Stored production stages are not in canonical order."
            }
            ProductionRun(id, projectId, createdAtMillis, stages, events)
        }
    }

    private inline fun <reified T : Enum<T>> enumValue(value: String): T =
        enumValues<T>().firstOrNull { it.name == value }
            ?: throw IllegalArgumentException("Stored production run contains an unknown value.")
}
