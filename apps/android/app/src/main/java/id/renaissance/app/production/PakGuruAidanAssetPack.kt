package id.renaissance.app.production

/**
 * Metadata extracted from one exported RGBA layer. Values must be computed from
 * the actual PNG bytes by the importer, never copied from a model response.
 */
data class AidanLayerAssetEvidence(
    val fileName: String,
    val sha256: String,
    val width: Int,
    val height: Int,
    val hasAlphaChannel: Boolean,
    val nonTransparentPixelCount: Long
)

data class AidanAssetGeneratorProvenance(
    val generatorId: String,
    val generatorVersion: String,
    val modelSha256: String,
    val modelLicenseIdentifiers: Set<String>
)

data class AidanAssetPackManifest(
    val schemaVersion: Int,
    val canvasWidth: Int,
    val canvasHeight: Int,
    val sourcePsdSha256: String,
    val canonicalReferenceSha256s: Set<String>,
    val anatomyReconstructionReportSha256: String,
    val identityQcReportSha256: String,
    val compositeQcReportSha256: String,
    val generator: AidanAssetGeneratorProvenance,
    val layers: List<AidanLayerAssetEvidence>
)

data class AidanAssetPackValidation(val errors: List<String>) {
    val isValid: Boolean get() = errors.isEmpty()
}

object PakGuruAidanAssetPackContract {
    private val sha256 = Regex("^[a-f0-9]{64}$")

    val canonicalReferenceSha256s = setOf(
        "00ecfac25e1b6180216b70c84eb7813fab548705679608c2d5f6f4123e706c75",
        "ba2e47b2a3cf399132f689cdd98af22a67e3a7a5bf711fec9a2b3587d843bfbc"
    )

    val requiredLayerFileNames = listOf(
        "leg-left.png",
        "leg-right.png",
        "arm-left-upper.png",
        "arm-right-upper.png",
        "arm-left-fore.png",
        "arm-right-fore.png",
        "hand-left.png",
        "hand-right.png",
        "hand-left-open.png",
        "hand-right-open.png",
        "hand-right-point.png",
        "torso.png",
        "jacket-back.png",
        "shirt.png",
        "vest.png",
        "neck.png",
        "head-base.png",
        "hair.png",
        "eyebrows.png",
        "eyes.png",
        "glasses.png",
        "nose.png",
        "facial-hair.png",
        "mouth.png"
    )

    fun validate(manifest: AidanAssetPackManifest): AidanAssetPackValidation {
        val errors = mutableListOf<String>()
        if (manifest.schemaVersion != 1) errors += "Unsupported asset-pack schema version."
        if (manifest.canvasWidth != 900 || manifest.canvasHeight != 1200) {
            errors += "Every layer must preserve the canonical 900x1200 canvas."
        }
        if (!sha256.matches(manifest.sourcePsdSha256)) {
            errors += "Final source PSD SHA-256 is missing or invalid."
        }
        if (manifest.canonicalReferenceSha256s != canonicalReferenceSha256s) {
            errors += "Both owner-approved canonical reference hashes must be present exactly."
        }
        if (!sha256.matches(manifest.anatomyReconstructionReportSha256)) {
            errors += "Concealed-anatomy reconstruction evidence is required."
        }
        if (!sha256.matches(manifest.identityQcReportSha256)) {
            errors += "Character identity QC evidence is required."
        }
        if (!sha256.matches(manifest.compositeQcReportSha256)) {
            errors += "Layer-composite QC evidence is required."
        }
        val generator = manifest.generator
        if (generator.generatorId.isBlank() || generator.generatorVersion.isBlank()
            || !sha256.matches(generator.modelSha256) || generator.modelLicenseIdentifiers.isEmpty()) {
            errors += "Generator and model provenance must be complete and license-identifiable."
        }

        val names = manifest.layers.map { it.fileName }
        if (names != requiredLayerFileNames) {
            errors += "The asset pack must contain the exact 24 canonical layer names in back-to-front order."
        }
        val hashes = mutableSetOf<String>()
        manifest.layers.forEach { layer ->
            if (!sha256.matches(layer.sha256)) errors += "Invalid PNG SHA-256: ${layer.fileName}."
            if (!hashes.add(layer.sha256)) errors += "Duplicate layer content is not allowed: ${layer.fileName}."
            if (layer.width != 900 || layer.height != 1200) {
                errors += "Layer canvas mismatch: ${layer.fileName}."
            }
            if (!layer.hasAlphaChannel) errors += "Transparent RGBA export required: ${layer.fileName}."
            if (layer.nonTransparentPixelCount <= 0L) {
                errors += "Empty layer is not allowed: ${layer.fileName}."
            }
        }
        return AidanAssetPackValidation(errors.distinct())
    }
}
