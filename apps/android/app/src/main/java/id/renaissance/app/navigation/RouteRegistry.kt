package id.renaissance.app.navigation

object RouteRegistry {
    val all: List<RouteId> = RouteId.entries.toList()
    val primary: List<RouteId> = all.filter(RouteId::primary)
    val supporting: List<RouteId> = all.filterNot(RouteId::primary)

    fun find(value: String): RouteId? = all.firstOrNull { it.value == value }

    fun isPlatformSecurityOwned(value: String): Boolean =
        find(value)?.owner == RouteOwner.PLATFORM
}
