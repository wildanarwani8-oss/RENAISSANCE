package id.renaissance.app

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotEquals
import org.junit.Test

class ThemePresetTest {
    @Test
    fun cosmicIsTheFirstLaunchDefault() {
        assertEquals("renaissance_cosmic", ThemePreset.default.id)
    }

    @Test
    fun allThreeThemeIdsAreStableAndUnique() {
        val ids = ThemePreset.entries.map { it.id }
        assertEquals(3, ids.size)
        assertEquals(3, ids.toSet().size)
        assertNotEquals(ThemePreset.IMPERIAL_COMMAND_CENTER.id, ThemePreset.NEO_CLASSICAL_DIGITAL_ACADEMY.id)
    }

    @Test
    fun legacyIdsResolveToCanonicalThemeIds() {
        assertEquals("imperial_command", ThemePreset.canonicalIdFor("imperial_command_center"))
        assertEquals("renaissance_cosmic", ThemePreset.canonicalIdFor("renaissance_cosmic_intelligence"))
        assertEquals("neo_classical", ThemePreset.canonicalIdFor("neo_classical_digital_academy"))
        assertEquals(ThemePreset.IMPERIAL_COMMAND_CENTER, ThemePreset.fromId("imperial_command_center"))
    }

    @Test
    fun unknownThemeFallsBackWithoutARecognizedMigrationTarget() {
        assertEquals(null, ThemePreset.canonicalIdFor("unrecognized-theme"))
        assertEquals(ThemePreset.default, ThemePreset.fromId("unrecognized-theme"))
    }
}
