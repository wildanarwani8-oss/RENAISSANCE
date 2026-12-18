package id.renaissance.app.identity

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class CanonicalTermRegistryTest {
    @Test fun preservesCanonicalProductIdentities() {
        assertEquals("RENAISSANCE", CanonicalTermRegistry.canonicalize("Renaissance"))
        assertEquals("LYCEUM | IX", CanonicalTermRegistry.canonicalize("LYCEUM IX"))
        assertEquals("IMPERIAL ACADEMY", CanonicalTermRegistry.canonicalize("Imperial Academy"))
        assertEquals("FABER LUDENS", CanonicalTermRegistry.canonicalize("Faber-Ludens"))
        assertEquals("AINUN CORE", CanonicalTermRegistry.canonicalize("Ainun Core"))
    }

    @Test fun keepsWisdomEngineAndLibraryDistinct() {
        assertEquals("WISDOM ENGINE", CanonicalTermRegistry.canonicalize("Renaissance Wisdom Engine"))
        assertEquals("WISDOM LIBRARY", CanonicalTermRegistry.canonicalize("Wisdom Collection"))
        assertNull(CanonicalTermRegistry.canonicalize("Wisdom Engine").takeIf { it == "WISDOM LIBRARY" })
    }

    @Test fun doesNotInferUnverifiedHistoricalAliases() {
        assertNull(CanonicalTermRegistry.canonicalize("Ainun Superbrain"))
        assertNull(CanonicalTermRegistry.canonicalize("LUSIO"))
    }
}
