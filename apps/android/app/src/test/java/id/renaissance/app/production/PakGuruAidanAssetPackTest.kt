package id.renaissance.app.production

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class PakGuruAidanAssetPackTest {
    private fun validManifest(): AidanAssetPackManifest {
        val layers = PakGuruAidanAssetPackContract.requiredLayerFileNames.mapIndexed { index, name ->
            AidanLayerAssetEvidence(
                fileName = name,
                sha256 = index.toString(16).padStart(64, '0'),
                width = 900,
                height = 1200,
                hasAlphaChannel = true,
                nonTransparentPixelCount = 100L + index
            )
        }
        return AidanAssetPackManifest(
            schemaVersion = 1,
            canvasWidth = 900,
            canvasHeight = 1200,
            sourcePsdSha256 = "a".repeat(64),
            canonicalReferenceSha256s = PakGuruAidanAssetPackContract.canonicalReferenceSha256s,
            anatomyReconstructionReportSha256 = "b".repeat(64),
            identityQcReportSha256 = "c".repeat(64),
            compositeQcReportSha256 = "d".repeat(64),
            generator = AidanAssetGeneratorProvenance(
                generatorId = "see-through",
                generatorVersion = "v3",
                modelSha256 = "e".repeat(64),
                modelLicenseIdentifiers = setOf("Apache-2.0", "CreativeML Open RAIL++-M", "CreativeML Open RAIL-M")
            ),
            layers = layers
        )
    }

    @Test
    fun acceptsCompleteCanonicalPackEvidence() {
        assertTrue(PakGuruAidanAssetPackContract.validate(validManifest()).isValid)
    }

    @Test
    fun rejectsMissingOrReorderedLayer() {
        val original = validManifest()
        val invalid = original.copy(layers = original.layers.dropLast(1).reversed())

        val result = PakGuruAidanAssetPackContract.validate(invalid)

        assertFalse(result.isValid)
        assertTrue(result.errors.any { it.contains("exact 24 canonical layer names") })
    }

    @Test
    fun rejectsDuplicateLayerContent() {
        val original = validManifest()
        val layers = original.layers.toMutableList()
        layers[1] = layers[1].copy(sha256 = layers[0].sha256)

        val result = PakGuruAidanAssetPackContract.validate(original.copy(layers = layers))

        assertFalse(result.isValid)
        assertTrue(result.errors.any { it.contains("Duplicate layer content") })
    }

    @Test
    fun rejectsNonAlignedOrOpaqueLayer() {
        val original = validManifest()
        val layers = original.layers.toMutableList()
        layers[0] = layers[0].copy(width = 899, hasAlphaChannel = false)

        val result = PakGuruAidanAssetPackContract.validate(original.copy(layers = layers))

        assertFalse(result.isValid)
        assertTrue(result.errors.any { it.contains("canvas mismatch") })
        assertTrue(result.errors.any { it.contains("Transparent RGBA") })
    }

    @Test
    fun rejectsMissingCanonicalIdentityAuthority() {
        val original = validManifest()

        val result = PakGuruAidanAssetPackContract.validate(
            original.copy(canonicalReferenceSha256s = setOf("f".repeat(64)))
        )

        assertFalse(result.isValid)
        assertTrue(result.errors.any { it.contains("canonical reference hashes") })
    }

    @Test
    fun rejectsMissingAnatomyAndIdentityEvidence() {
        val original = validManifest()
        val invalid = original.copy(
            anatomyReconstructionReportSha256 = "",
            identityQcReportSha256 = ""
        )

        val result = PakGuruAidanAssetPackContract.validate(invalid)

        assertFalse(result.isValid)
        assertTrue(result.errors.any { it.contains("Concealed-anatomy") })
        assertTrue(result.errors.any { it.contains("identity QC") })
    }
}
