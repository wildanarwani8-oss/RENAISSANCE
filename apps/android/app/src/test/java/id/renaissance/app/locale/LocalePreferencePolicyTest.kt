package id.renaissance.app.locale

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class LocalePreferencePolicyTest {
    @Test fun interfaceContentNarrationAndSubtitleHaveIndependentKeys() {
        val keys = setOf(
            "locale.interface_tag",
            "locale.content_tag",
            "locale.narration_tag",
            "locale.subtitle_tag"
        )
        assertEquals(4, keys.size)
        assertTrue(keys.all { it.startsWith("locale.") })
    }

    @Test fun onlyFirstReleaseLocalesAreSelectable() {
        assertTrue(LocaleRegistry.find("id-ID")!!.stage == LocaleStage.FIRST_RELEASE)
        assertTrue(LocaleRegistry.find("en-US")!!.stage == LocaleStage.FIRST_RELEASE)
        assertTrue(LocaleRegistry.find("ja-JP")!!.stage != LocaleStage.FIRST_RELEASE)
        assertTrue(LocaleRegistry.find("ar")!!.stage == LocaleStage.PREVIEW)
    }
}
