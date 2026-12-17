package id.renaissance.app

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotEquals
import org.junit.Test

class ThemePresetTest {
    @Test
    fun cosmicIsTheFirstLaunchDefault() {
        assertEquals("renaissance_cosmic_intelligence", ThemePreset.default.id)
    }

    @Test
    fun allThreeThemeIdsAreStableAndUnique() {
        val ids = ThemePreset.entries.map { it.id }
        assertEquals(3, ids.size)
        assertEquals(3, ids.toSet().size)
        assertNotEquals(ThemePreset.IMPERIAL_COMMAND_CENTER.id, ThemePreset.NEO_CLASSICAL_DIGITAL_ACADEMY.id)
    }

    @Test
    fun unknownThemeFallsBackToCosmic() {
        assertEquals(ThemePreset.default, ThemePreset.fromId("unrecognized-theme"))
    }
}
