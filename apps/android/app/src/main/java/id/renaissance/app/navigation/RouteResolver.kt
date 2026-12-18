package id.renaissance.app.navigation

sealed interface RouteResolution {
    data class Allowed(
        val destination: RouteId,
        val primaryDestination: RouteId
    ) : RouteResolution

    data class Denied(val reason: String) : RouteResolution
    data object NotFound : RouteResolution
}

/**
 * Resolves a stable route ID without granting module-owned security capabilities.
 * UI navigation can request a destination, but platform security routes remain
 * accessible only to platform-owned callers.
 */
object RouteResolver {
    fun resolve(value: String, requester: RouteOwner): RouteResolution {
        val destination = RouteRegistry.find(value) ?: return RouteResolution.NotFound

        if (destination.owner == RouteOwner.PLATFORM && requester != RouteOwner.PLATFORM) {
            return RouteResolution.Denied("Route is restricted to the platform security domain.")
        }

        val primary = if (destination.primary) {
            destination
        } else {
            RouteRegistry.find(value.substringBefore('.'))
                ?.takeIf { it.primary }
                ?: return RouteResolution.NotFound
        }

        return RouteResolution.Allowed(
            destination = destination,
            primaryDestination = primary
        )
    }
}
