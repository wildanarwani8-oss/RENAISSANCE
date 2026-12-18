package id.renaissance.app.navigation

object RouteStack {
    fun navigate(current: List<RouteId>, requested: RouteId): List<RouteId> {
        val resolved = RouteResolver.resolve(requested.value) as? RouteResolution.Resolved
            ?: return current
        val destination = resolved.destination
        if (destination.primary) return listOf(destination)
        val existingIndex = current.indexOf(destination)
        return if (existingIndex >= 0) current.take(existingIndex + 1) else current + destination
    }

    fun back(current: List<RouteId>): List<RouteId> =
        if (current.size > 1) current.dropLast(1) else current
}
