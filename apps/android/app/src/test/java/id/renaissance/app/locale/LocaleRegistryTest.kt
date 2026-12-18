package id.renaissance.app.locale

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class LocaleRegistryTest {
    @Test fun IndonesianIsMandatoryDefaultAndEnglishIsFirstRelease() {
        assertEquals("id-ID", LocaleRegistry.DEFAULT_TAG)
        assertTrue(LocaleRegistry.find("id-ID")!!.mandatory)
        assertEquals(LocaleStage.FIRST_RELEASE, LocaleRegistry.find("en-US")!!.stage)
    }

    @Test fun phasedLocalesRemainEvidenceGated() {
        assertEquals(LocaleStage.PHASE_1, LocaleRegistry.find("ja-JP")!!.stage)
        assertEquals(LocaleStage.PHASE_2, LocaleRegistry.find("ko-KR")!!.stage)
        assertEquals(LocaleStage.PHASE_2, LocaleRegistry.find("ko-KP")!!.stage)
        assertEquals("한국어 · 표준어 (South Korea)", LocaleRegistry.find("ko-KR")!!.displayName)
        assertEquals("조선말 · 문화어 (North Korea)", LocaleRegistry.find("ko-KP")!!.displayName)
        assertEquals(LocaleStage.PHASE_3, LocaleRegistry.find("de-DE")!!.stage)
        assertEquals("Deutsch", LocaleRegistry.find("de-DE")!!.displayName)
        assertEquals(LocaleStage.PHASE_3, LocaleRegistry.find("ru-RU")!!.stage)
        assertEquals(LocaleStage.PREVIEW, LocaleRegistry.find("ar")!!.stage)
        assertEquals(TextDirection.RTL, LocaleRegistry.find("ar")!!.direction)
    }

    @Test fun firstReleaseFallsBackToIndonesianForPhasedAndUnknownLocales() {
        assertEquals("id-ID", LocaleRegistry.resolveForFirstRelease("ja-JP").tag)
        assertEquals("id-ID", LocaleRegistry.resolveForFirstRelease("xx-XX").tag)
        assertEquals("en-US", LocaleRegistry.resolveForFirstRelease("en-US").tag)
    }

    @Test fun sundaneseDialectsAreMetadataNotInventedLocaleTags() {
        assertEquals(setOf("lemes", "loma"), LocaleRegistry.sundaneseDialects.map { it.id }.toSet())
        assertFalse(LocaleRegistry.locales.any { it.tag == "su-Lemes" || it.tag == "su-Loma" })
    }
}
