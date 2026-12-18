package id.renaissance.app.navigation

enum class RouteOwner { PLATFORM, MIA, LIA, VIA }

enum class RouteId(
    val value: String,
    val primary: Boolean,
    val owner: RouteOwner
) {
    HOME("home", true, RouteOwner.LIA),
    ACADEMY("academy", true, RouteOwner.LIA),
    AINUN("ainun", true, RouteOwner.MIA),
    STUDIO("studio", true, RouteOwner.VIA),
    PERSONAL("personal", true, RouteOwner.LIA),

    HOME_COMMAND_CENTER("home.command_center", false, RouteOwner.LIA),
    ACADEMY_TEACHER_WORKSPACE("academy.teacher_workspace", false, RouteOwner.LIA),
    ACADEMY_VIRTUAL_CLASSROOM("academy.virtual_classroom", false, RouteOwner.LIA),
    ACADEMY_WISDOM_LIBRARY("academy.wisdom_library", false, RouteOwner.MIA),
    AINUN_INTEGRATION_HUB("ainun.integration_hub", false, RouteOwner.MIA),
    AINUN_NOTIFICATIONS_APPROVALS("ainun.notifications_approvals", false, RouteOwner.MIA),
    PERSONAL_SAFETY_RECOVERY("personal.safety_recovery", false, RouteOwner.PLATFORM),
    STUDIO_FABER_LABS("studio.faber_labs", false, RouteOwner.VIA),
    STUDIO_LIVING_WORLD("studio.living_world", false, RouteOwner.VIA),
    STUDIO_PRODUCTION("studio.production", false, RouteOwner.VIA),
    PERSONAL_PROFILE("personal.profile", false, RouteOwner.LIA),
    PERSONAL_PREFERENCES("personal.preferences", false, RouteOwner.LIA)
}
