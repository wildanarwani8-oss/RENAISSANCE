package id.renaissance.app.navigation

sealed interface RouteResolution {
    data class Resolved(
        val destination: RouteId,
        val primaryDestination: RouteId
    ) : RouteResolution

    data object NotFound : RouteResolution
}

/**
 * Maps stable route IDs to their primary navigation destination.
 * Route ownership is metadata for module composition, not an authorization
 * boundary. Platform security permissions must be enforced by platform services.
 */
object RouteResolver {
    fun resolve(value: String): RouteResolution {
        val destination = RouteRegistry.find(value) ?: return RouteResolution.NotFound
        val primary = if (destination.primary) {
            destination
        } else {
            RouteRegistry.find(value.substringBefore('.'))
                ?.takeIf { it.primary }
                ?: return RouteResolution.NotFound
        }
        return RouteResolution.Resolved(destination, primary)
    }
}
