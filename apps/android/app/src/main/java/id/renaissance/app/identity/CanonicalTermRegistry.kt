package id.renaissance.app.identity

data class CanonicalTerm(val name: String, val aliases: Set<String> = emptySet())

object CanonicalTermRegistry {
    val terms = listOf(
        CanonicalTerm("RENAISSANCE", setOf("Renaissance Platform")),
        CanonicalTerm("LYCEUM | IX", setOf("LYCEUM IX", "LYCEUM-IX")),
        CanonicalTerm("IMPERIAL ACADEMY", setOf("Imperial Academy")),
        CanonicalTerm("FABER LUDENS", setOf("Faber-Ludens")),
        CanonicalTerm("AINUN CORE", setOf("Ainun Core")),
        CanonicalTerm("MIA", setOf("MIA Pillar")),
        CanonicalTerm("LIA", setOf("LIA Pillar")),
        CanonicalTerm("VIA", setOf("VIA Pillar")),
        CanonicalTerm("ARUNIKA", setOf("Arunika Ecosystem")),
        CanonicalTerm("WISDOM ENGINE", setOf("Renaissance Wisdom Engine")),
        CanonicalTerm("WISDOM LIBRARY", setOf("Wisdom Collection")),
        CanonicalTerm("COMMAND CENTER", setOf("Home Command Center")),
        CanonicalTerm("THEME ENGINE", setOf("Shared Theme Engine")),
        CanonicalTerm("LIVING WORLD", setOf("Virtual Living World")),
        CanonicalTerm("XR", setOf("Extended Reality")),
        CanonicalTerm("Pak Guru Aidan", setOf("Aidan"))
    )

    private val aliases: Map<String, String> = terms
        .flatMap { term -> term.aliases.map { it.lowercase() to term.name } }
        .toMap()

    fun canonicalize(value: String): String? {
        val normalized = value.trim()
        if (normalized.isEmpty()) return null
        return terms.firstOrNull { it.name.equals(normalized, ignoreCase = true) }?.name
            ?: aliases[normalized.lowercase()]
    }
}
