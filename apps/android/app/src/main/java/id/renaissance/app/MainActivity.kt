package id.renaissance.app

import android.app.Activity
import android.os.Bundle
import android.view.View
import android.content.res.Configuration
import java.util.Locale
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Button
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import kotlinx.coroutines.launch
import id.renaissance.app.navigation.RouteId
import id.renaissance.app.navigation.RouteRegistry
import id.renaissance.app.navigation.RouteResolution
import id.renaissance.app.navigation.RouteResolver
import id.renaissance.app.navigation.RouteStack

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val themePreferences = ThemePreferenceRepository(applicationContext)
        val ainunDrafts = AinunDraftRepository(applicationContext)
        val localePreferences = LocalePreferenceRepository(applicationContext)
        val nativeIdentity = id.renaissance.app.identity.NativeIdentityRepository(applicationContext, BuildConfig.RENAISSANCE_API_BASE_URL)
        setContent {
            val savedLocales by localePreferences.preferences.collectAsStateWithLifecycle(
                initialValue = LocalePreferences()
            )
            val localizedContext = remember(savedLocales.interfaceTag) {
                val configuration = Configuration(resources.configuration)
                configuration.setLocale(Locale.forLanguageTag(savedLocales.interfaceTag))
                applicationContext.createConfigurationContext(configuration)
            }
            val savedThemeId by themePreferences.themeId.collectAsStateWithLifecycle(
                initialValue = ThemePreset.RENAISSANCE_COSMIC_INTELLIGENCE.id
            )
            var identityState by remember { mutableStateOf<id.renaissance.app.identity.IdentityState>(id.renaissance.app.identity.IdentityState.Guest) }
            LaunchedEffect(Unit) {
                themePreferences.migrateLegacyThemeId()
                identityState = nativeIdentity.restoreSession()
            }
            var previewThemeId by remember { mutableStateOf<String?>(null) }
            val activePreset = ThemePreset.fromId(savedThemeId)
            val renderedPreset = previewThemeId?.let(ThemePreset::fromId) ?: activePreset
            val scope = rememberCoroutineScope()

            CompositionLocalProvider(LocalContext provides localizedContext) {
                RenaissanceTheme(preset = renderedPreset) {
                    SideEffect {
                        val themedWindow = this@MainActivity.window
                        themedWindow.statusBarColor = renderedPreset.tokens.background.toArgb()
                        themedWindow.navigationBarColor = renderedPreset.tokens.background.toArgb()
                        val lightBarFlags = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR or View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR
                        val currentFlags = themedWindow.decorView.systemUiVisibility
                        themedWindow.decorView.systemUiVisibility = if (renderedPreset.isLight) {
                            currentFlags or lightBarFlags
                        } else {
                            currentFlags and lightBarFlags.inv()
                        }
                    }
                    RenaissanceApp(
                    activePreset = activePreset,
                    nativeIdentity = nativeIdentity,
                    identityState = identityState,
                    onIdentityStateChange = { identityState = it },
                    ainunDrafts = ainunDrafts,
                    interfaceLocale = savedLocales.interfaceTag,
                    onSetInterfaceLocale = { tag -> scope.launch { localePreferences.setInterfaceLocale(tag) } },
                    previewThemeId = previewThemeId,
                    onPreviewTheme = { previewThemeId = it },
                    onApplyTheme = { presetId ->
                        scope.launch {
                            themePreferences.setTheme(presetId)
                            previewThemeId = null
                        }
                    },
                    onCancelTheme = { previewThemeId = null }
                    )
                }
            }
        }
    }
}

@Composable
private fun RenaissanceApp(
    activePreset: ThemePreset,
    ainunDrafts: AinunDraftRepository,
    nativeIdentity: id.renaissance.app.identity.NativeIdentityRepository,
    identityState: id.renaissance.app.identity.IdentityState,
    onIdentityStateChange: (id.renaissance.app.identity.IdentityState) -> Unit,
    interfaceLocale: String,
    onSetInterfaceLocale: (String) -> Unit,
    previewThemeId: String?,
    onPreviewTheme: (String) -> Unit,
    onApplyTheme: (String) -> Unit,
    onCancelTheme: () -> Unit
) {
    val context = LocalContext.current
    fun contextString(id: Int) = context.getString(id)
    val destinations = RouteRegistry.primary.map { route ->
        route to when (route) {
            RouteId.HOME -> contextString(R.string.nav_home) to "⌂"
            RouteId.ACADEMY -> contextString(R.string.nav_academy) to "A"
            RouteId.AINUN -> contextString(R.string.nav_ainun) to "✦"
            RouteId.STUDIO -> contextString(R.string.nav_studio) to "▣"
            RouteId.PERSONAL -> contextString(R.string.nav_personal) to "●"
            else -> route.value to "•"
        }
    }
    var routeStackEncoded by rememberSaveable { mutableStateOf(RouteId.HOME.value) }
    val routeStack = routeStackEncoded.split('|').mapNotNull(RouteRegistry::find).ifEmpty { listOf(RouteId.HOME) }
    val currentRoute = routeStack.last()
    val currentPrimary = (RouteResolver.resolve(currentRoute.value) as? RouteResolution.Resolved)
        ?.primaryDestination ?: RouteId.HOME

    fun navigate(route: RouteId) {
        routeStackEncoded = RouteStack.navigate(routeStack, route)
            .joinToString("|") { it.value }
    }

    BackHandler(enabled = routeStack.size > 1) {
        routeStackEncoded = RouteStack.back(routeStack).joinToString("|") { it.value }
    }

    Scaffold(
        containerColor = MaterialTheme.colorScheme.background,
        bottomBar = {
            NavigationBar(containerColor = MaterialTheme.colorScheme.surface) {
                destinations.forEach { (route, display) ->
                    val (label, symbol) = display
                    NavigationBarItem(
                        selected = currentPrimary == route,
                        onClick = { navigate(route) },
                        icon = { Text(symbol, fontSize = 18.sp) },
                        label = { Text(label, fontSize = 9.sp, maxLines = 1) }
                    )
                }
            }
        }
    ) { contentPadding ->
        Box(modifier = Modifier.fillMaxSize().padding(contentPadding)) {
            if (currentRoute == RouteId.HOME) {
                RenaissanceHome(
                    nativeIdentity = nativeIdentity,
                    identityState = identityState,
                    onIdentityStateChange = onIdentityStateChange,
                    onNavigate = { destination ->
                        navigate(
                            when (destination) {
                                "Akademi" -> RouteId.ACADEMY
                                "AINUN" -> RouteId.AINUN
                                "Studio" -> RouteId.STUDIO
                                "Ruang Saya" -> RouteId.PERSONAL
                                else -> RouteId.HOME
                            }
                        )
                    },
                    supportingRoutes = listOf(RouteId.HOME_COMMAND_CENTER),
                    onNavigateRoute = ::navigate
                )
            } else {
                DestinationScreen(
                    route = currentRoute,
                    destination = when (currentRoute) {
                        RouteId.ACADEMY -> contextString(R.string.nav_academy)
                        RouteId.AINUN -> contextString(R.string.nav_ainun)
                        RouteId.STUDIO -> contextString(R.string.nav_studio)
                        RouteId.PERSONAL -> contextString(R.string.nav_personal)
                        RouteId.HOME_COMMAND_CENTER -> contextString(R.string.route_home_command_center)
                        RouteId.ACADEMY_TEACHER_WORKSPACE -> contextString(R.string.route_academy_teacher_workspace)
                        RouteId.ACADEMY_VIRTUAL_CLASSROOM -> contextString(R.string.route_academy_virtual_classroom)
                        RouteId.ACADEMY_WISDOM_LIBRARY -> contextString(R.string.route_academy_wisdom_library)
                        RouteId.AINUN_INTEGRATION_HUB -> contextString(R.string.route_ainun_integration_hub)
                        RouteId.AINUN_NOTIFICATIONS_APPROVALS -> contextString(R.string.route_ainun_notifications_approvals)
                        RouteId.PERSONAL_SAFETY_RECOVERY -> contextString(R.string.route_personal_safety_recovery)
                        RouteId.STUDIO_FABER_LABS -> contextString(R.string.route_studio_faber_labs)
                        RouteId.STUDIO_LIVING_WORLD -> contextString(R.string.route_studio_living_world)
                        RouteId.PERSONAL_PROFILE -> contextString(R.string.route_personal_profile)
                        RouteId.PERSONAL_PREFERENCES -> contextString(R.string.route_personal_preferences)
                        else -> currentRoute.value
                    },
                    ainunDrafts = ainunDrafts,
                    nativeIdentity = nativeIdentity,
                    identityState = identityState,
                    onIdentityStateChange = onIdentityStateChange,
                    activePreset = activePreset,
                    previewThemeId = previewThemeId,
                    onPreviewTheme = onPreviewTheme,
                    onApplyTheme = onApplyTheme,
                    onCancelTheme = onCancelTheme,
                    interfaceLocale = interfaceLocale,
                    onSetInterfaceLocale = onSetInterfaceLocale,
                    supportingRoutes = RouteRegistry.supporting.filter { route ->
                        route != currentRoute &&
                            (RouteResolver.resolve(route.value) as? RouteResolution.Resolved)
                                ?.primaryDestination == currentPrimary
                    },
                    onNavigate = ::navigate
                )
            }
        }
    }
}

@Composable
private fun DestinationScreen(
    route: RouteId,
    destination: String,
    ainunDrafts: AinunDraftRepository,
    nativeIdentity: id.renaissance.app.identity.NativeIdentityRepository,
    identityState: id.renaissance.app.identity.IdentityState,
    onIdentityStateChange: (id.renaissance.app.identity.IdentityState) -> Unit,
    activePreset: ThemePreset,
    previewThemeId: String?,
    onPreviewTheme: (String) -> Unit,
    onApplyTheme: (String) -> Unit,
    onCancelTheme: () -> Unit,
    interfaceLocale: String,
    onSetInterfaceLocale: (String) -> Unit,
    supportingRoutes: List<RouteId>,
    onNavigate: (RouteId) -> Unit
) {
    when (route) {
        RouteId.AINUN -> {
            // Keep AINUN's own scroll container outside the generic destination scroller.
            AinunInteractionScreen(
                repository = ainunDrafts,
                supportingRoutes = supportingRoutes,
                onNavigate = onNavigate
            )
        }
        RouteId.PERSONAL, RouteId.PERSONAL_PREFERENCES -> {
            ThemeSettingsScreen(
                nativeIdentity = nativeIdentity,
                identityState = identityState,
                onIdentityStateChange = onIdentityStateChange,
                activePreset = activePreset,
                previewThemeId = previewThemeId,
                onPreviewTheme = onPreviewTheme,
                onApplyTheme = onApplyTheme,
                onCancelTheme = onCancelTheme,
                interfaceLocale = interfaceLocale,
                onSetInterfaceLocale = onSetInterfaceLocale,
                supportingRoutes = supportingRoutes,
                onNavigate = onNavigate
            )
        }
        else -> {
            Surface(modifier = Modifier.fillMaxSize(), color = MaterialTheme.colorScheme.background) {
                Column(
                    modifier = Modifier.fillMaxSize().verticalScroll(rememberScrollState())
                        .padding(horizontal = 20.dp, vertical = 24.dp),
                    verticalArrangement = Arrangement.spacedBy(16.dp)
                ) {
                    Text(stringResource(R.string.destination_heading, destination.uppercase()), color = MaterialTheme.colorScheme.primary, fontSize = 9.sp, letterSpacing = 2.sp)
                    Text(destination, color = MaterialTheme.colorScheme.onBackground, fontFamily = FontFamily.Serif, fontSize = 30.sp)
                    Text(
                        stringResource(R.string.destination_status, destination),
                        color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 13.sp, lineHeight = 21.sp
                    )
                    supportingRoutes.forEach { route ->
                        OutlinedButton(
                            onClick = { onNavigate(route) },
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text(stringResource(route.supportingLabelResId()))
                        }
                    }
                }
            }
        }
    }
}
@Composable
private fun ThemeSettingsScreen(
    nativeIdentity: id.renaissance.app.identity.NativeIdentityRepository,
    identityState: id.renaissance.app.identity.IdentityState,
    onIdentityStateChange: (id.renaissance.app.identity.IdentityState) -> Unit,
    activePreset: ThemePreset,
    interfaceLocale: String,
    onSetInterfaceLocale: (String) -> Unit,
    previewThemeId: String?,
    onPreviewTheme: (String) -> Unit,
    onApplyTheme: (String) -> Unit,
    onCancelTheme: () -> Unit,
    supportingRoutes: List<RouteId>,
    onNavigate: (RouteId) -> Unit
) {
    val selectedId = previewThemeId ?: activePreset.id
    val hasPendingPreview = previewThemeId != null && previewThemeId != activePreset.id

    Surface(modifier = Modifier.fillMaxSize(), color = MaterialTheme.colorScheme.background) {
        Column(
            modifier = Modifier.fillMaxSize().verticalScroll(rememberScrollState())
                .padding(horizontal = 20.dp, vertical = 24.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            Text(stringResource(R.string.personal_preferences_heading), color = MaterialTheme.colorScheme.primary, fontSize = 9.sp, letterSpacing = 2.sp)
            Text(stringResource(R.string.settings_title), color = MaterialTheme.colorScheme.onBackground, fontFamily = FontFamily.Serif, fontSize = 29.sp)
            Text(stringResource(R.string.interface_language), color = MaterialTheme.colorScheme.primary, fontSize = 12.sp, fontWeight = FontWeight.Bold)
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                OutlinedButton(onClick = { onSetInterfaceLocale("id-ID") }, enabled = interfaceLocale != "id-ID") { Text(stringResource(R.string.language_indonesian)) }
                OutlinedButton(onClick = { onSetInterfaceLocale("en-US") }, enabled = interfaceLocale != "en-US") { Text(stringResource(R.string.language_english)) }
            }
            Text(
                stringResource(R.string.theme_intro),
                color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 13.sp, lineHeight = 20.sp
            )
            ThemePreset.entries.forEach { preset ->
                val isActive = preset.id == activePreset.id
                val isPreviewed = preset.id == selectedId
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .border(
                            width = if (isPreviewed) 2.dp else 1.dp,
                            color = if (isPreviewed) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.outline,
                            shape = RoundedCornerShape(12.dp)
                        )
                        .background(MaterialTheme.colorScheme.surface, RoundedCornerShape(12.dp))
                        .clickable { onPreviewTheme(preset.id) }
                        .padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(stringResource(preset.titleResId), color = MaterialTheme.colorScheme.onSurface, fontWeight = FontWeight.SemiBold, fontSize = 15.sp)
                        Text(
                            when {
                                isActive && isPreviewed -> stringResource(R.string.theme_status_active)
                                isPreviewed -> stringResource(R.string.theme_status_preview)
                                isActive -> stringResource(R.string.theme_status_current)
                                else -> stringResource(R.string.theme_status_select)
                            },
                            color = if (isPreviewed) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurfaceVariant,
                            fontSize = 8.sp,
                            letterSpacing = 1.sp,
                            fontWeight = FontWeight.Bold
                        )
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        listOf(preset.tokens.background, preset.tokens.surface, preset.tokens.primary, preset.tokens.secondary, preset.tokens.outline).forEach { swatch ->
                            Box(
                                modifier = Modifier
                                    .weight(1f)
                                    .height(24.dp)
                                    .background(swatch, RoundedCornerShape(5.dp))
                                    .border(1.dp, preset.tokens.outline.copy(alpha = 0.65f), RoundedCornerShape(5.dp))
                            )
                        }
                    }
                    Text(stringResource(preset.descriptionResId), color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 11.sp, lineHeight = 17.sp)
                }
            }
            if (hasPendingPreview) {
                Text(
                    stringResource(R.string.theme_preview_help),
                    color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 11.sp, lineHeight = 17.sp
                )
            }
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                OutlinedButton(
                    onClick = onCancelTheme,
                    enabled = previewThemeId != null,
                    modifier = Modifier.weight(1f)
                ) { Text(stringResource(R.string.action_cancel)) }
                Button(
                    onClick = { onApplyTheme(selectedId) },
                    enabled = hasPendingPreview,
                    modifier = Modifier.weight(1f)
                ) { Text(stringResource(R.string.action_apply_theme)) }
            }
            Text(
                stringResource(R.string.preferences_offline),
                color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 10.sp, lineHeight = 16.sp
            )
            SupportingRouteLinks(supportingRoutes, onNavigate)
        }
    }
}


@Composable
private fun NativeIdentityPanel(
    repository: id.renaissance.app.identity.NativeIdentityRepository,
    identityState: id.renaissance.app.identity.IdentityState,
    onStateChange: (id.renaissance.app.identity.IdentityState) -> Unit
) {
    var email by rememberSaveable { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var error by remember { mutableStateOf<String?>(null) }
    var busy by remember { mutableStateOf(false) }
    val scope = rememberCoroutineScope()
    val activity = LocalContext.current as? Activity
    Column(
        modifier = Modifier.fillMaxWidth()
            .border(1.dp, MaterialTheme.colorScheme.outline, RoundedCornerShape(14.dp))
            .background(MaterialTheme.colorScheme.surface, RoundedCornerShape(14.dp))
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        Text("Akun Renaissance", color = MaterialTheme.colorScheme.onSurface, fontWeight = FontWeight.SemiBold, fontSize = 17.sp)
        when (val state = identityState) {
            is id.renaissance.app.identity.IdentityState.SignedIn -> {
                Text("Masuk sebagai " + (state.user.email ?: state.user.id), color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 12.sp)
                OutlinedButton(onClick = {
                    scope.launch {
                        busy = true
                        error = null
                        try {
                            if (activity == null) error = "Konteks perangkat tidak tersedia."
                            else repository.registerPasskey(activity)
                        } catch (_: Exception) { error = "Pendaftaran passkey gagal. Periksa konfigurasi perangkat dan server." }
                        finally { busy = false }
                    }
                }, enabled = repository.isConfigured && activity != null && !busy, modifier = Modifier.fillMaxWidth()) {
                    Text(if (busy) "Memproses..." else "Daftarkan Passkey pada Perangkat Ini")
                }
                OutlinedButton(onClick = {
                    scope.launch {
                        busy = true
                        error = null
                        try { onStateChange(repository.logout()) }
                        catch (_: Exception) { error = "Logout server belum terkonfirmasi. Periksa koneksi." }
                        finally { busy = false }
                    }
                }, enabled = !busy, modifier = Modifier.fillMaxWidth()) {
                    Text(if (busy) "Memproses..." else "Keluar")
                }
            }
            id.renaissance.app.identity.IdentityState.Guest -> {
                Text("Mode Guest. Aplikasi tetap dapat digunakan tanpa akun.", color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 12.sp)
                if (!repository.isConfigured) Text("Login belum aktif pada build ini. Endpoint HTTPS belum dikonfigurasi.", color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 11.sp)
                Button(onClick = {
                    scope.launch {
                        busy = true
                        error = null
                        try {
                            if (activity == null) error = "Konteks perangkat tidak tersedia."
                            else onStateChange(repository.loginWithPasskey(activity))
                        } catch (_: Exception) { error = "Passkey belum tersedia atau verifikasi gagal. Gunakan pemulihan email." }
                        finally { busy = false }
                    }
                }, enabled = repository.isConfigured && activity != null && !busy, modifier = Modifier.fillMaxWidth()) {
                    Text(if (busy) "Memproses..." else "Masuk dengan Passkey")
                }
                Text("Pemulihan akun", color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
                OutlinedTextField(email, { email = it }, label = { Text("Email") }, singleLine = true, enabled = repository.isConfigured && !busy, modifier = Modifier.fillMaxWidth())
                OutlinedTextField(password, { password = it }, label = { Text("Kata sandi pemulihan") }, singleLine = true, enabled = repository.isConfigured && !busy, modifier = Modifier.fillMaxWidth())
                Button(onClick = {
                    scope.launch {
                        busy = true
                        error = null
                        try { onStateChange(repository.login(email.trim(), password)); password = "" }
                        catch (_: Exception) { error = "Login gagal. Periksa koneksi dan kredensial." }
                        finally { busy = false }
                    }
                }, enabled = repository.isConfigured && !busy && email.isNotBlank() && password.isNotEmpty(), modifier = Modifier.fillMaxWidth()) {
                    Text(if (busy) "Memproses..." else "Masuk")
                }
            }
        }
        error?.let { Text(it, color = MaterialTheme.colorScheme.error, fontSize = 11.sp) }
    }
}

@Composable
private fun RenaissanceHome(
    nativeIdentity: id.renaissance.app.identity.NativeIdentityRepository,
    identityState: id.renaissance.app.identity.IdentityState,
    onIdentityStateChange: (id.renaissance.app.identity.IdentityState) -> Unit,
    onNavigate: (String) -> Unit,
    supportingRoutes: List<RouteId>,
    onNavigateRoute: (RouteId) -> Unit
) {
    Surface(modifier = Modifier.fillMaxSize(), color = MaterialTheme.colorScheme.background) {
        Column(
            modifier = Modifier.fillMaxSize().verticalScroll(rememberScrollState())
                .background(MaterialTheme.colorScheme.background).padding(horizontal = 20.dp, vertical = 18.dp),
            verticalArrangement = Arrangement.spacedBy(22.dp)
        ) {
            BrandHeader()
            Column(verticalArrangement = Arrangement.spacedBy(5.dp)) {
                Text(stringResource(R.string.home_section_heading), color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 9.sp, letterSpacing = 2.sp)
                Text(stringResource(R.string.home_tagline), color = MaterialTheme.colorScheme.onBackground, fontFamily = FontFamily.Serif, fontSize = 15.sp)
            }
            HeroPanel()
            NativeIdentityPanel(nativeIdentity, identityState, onIdentityStateChange)
            Text(
                "PREVIEW BUILD ${BuildConfig.VERSION_NAME} · RUN ${BuildConfig.BUILD_ID}",
                color = MaterialTheme.colorScheme.primary,
                fontSize = 9.sp,
                letterSpacing = 1.5.sp,
                fontWeight = FontWeight.Bold
            )
            Text(
                "COMMIT ${BuildConfig.BUILD_COMMIT} · ${BuildConfig.BUILD_TIMESTAMP}",
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                fontSize = 8.sp
            )
            OverviewStrip()
            Column(verticalArrangement = Arrangement.spacedBy(13.dp)) {
                Text(stringResource(R.string.home_eyebrow), color = MaterialTheme.colorScheme.primary, fontSize = 9.sp, letterSpacing = 2.1.sp, fontWeight = FontWeight.Bold)
                Text(stringResource(R.string.home_choose_space), color = MaterialTheme.colorScheme.onBackground, fontFamily = FontFamily.Serif, fontSize = 27.sp, lineHeight = 32.sp)
                Text(stringResource(R.string.home_intro), color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 12.sp, lineHeight = 19.sp)
                SpaceCard("01", stringResource(R.string.home_academic_tag), stringResource(R.string.home_academic_title), stringResource(R.string.home_academic_description)) { onNavigate("Akademi") }
                SpaceCard("02", stringResource(R.string.home_create_tag), stringResource(R.string.home_create_title), stringResource(R.string.home_create_description)) { onNavigate("Studio") }
                SpaceCard("03", stringResource(R.string.home_production_tag), stringResource(R.string.home_production_title), stringResource(R.string.home_production_description)) { onNavigate("Studio") }
            }
            AinunPanel()
            SupportingRouteLinks(supportingRoutes, onNavigateRoute)
            Column(
                modifier = Modifier.fillMaxWidth().padding(top = 4.dp)
                    .border(1.dp, MaterialTheme.colorScheme.outline).padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(7.dp)
            ) {
                Text(stringResource(R.string.ecosystem_identity), color = MaterialTheme.colorScheme.primary, fontSize = 9.sp, letterSpacing = 1.8.sp, fontWeight = FontWeight.Bold)
                Text("LYCEUM | IX — Imperial Academy", color = MaterialTheme.colorScheme.onBackground, fontFamily = FontFamily.Serif, fontSize = 16.sp)
                Text(stringResource(R.string.ecosystem_values), color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 10.sp, lineHeight = 16.sp)
            }
            Text(stringResource(R.string.android_foundation_footer), color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 9.sp, letterSpacing = 1.2.sp,
                modifier = Modifier.fillMaxWidth().padding(bottom = 12.dp), textAlign = TextAlign.Center)
        }
    }
}

@Composable
private fun BrandHeader() {
    Row(
        modifier = Modifier.fillMaxWidth().padding(bottom = 2.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Box(
            modifier = Modifier.size(42.dp).border(1.dp, MaterialTheme.colorScheme.primary),
            contentAlignment = Alignment.Center
        ) {
            Text("L", color = MaterialTheme.colorScheme.primary, fontFamily = FontFamily.Serif, fontSize = 27.sp)
        }
        Spacer(Modifier.width(12.dp))
        Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
            Text("LYCEUM  |  IX", color = MaterialTheme.colorScheme.onBackground, fontSize = 13.sp, letterSpacing = 1.7.sp, fontWeight = FontWeight.Bold)
            Text("IMPERIAL ACADEMY", color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 8.sp, letterSpacing = 2.sp)
        }
        Spacer(Modifier.weight(1f))
        Box(
            modifier = Modifier.border(1.dp, MaterialTheme.colorScheme.outline, CircleShape).padding(horizontal = 11.dp, vertical = 7.dp)
        ) { Text(stringResource(R.string.preview_label), color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 8.sp, letterSpacing = 1.1.sp) }
    }
}

@Composable
private fun HeroPanel() {
    Column(
        modifier = Modifier.fillMaxWidth()
            .background(Brush.radialGradient(listOf(MaterialTheme.colorScheme.secondaryContainer, MaterialTheme.colorScheme.surface, MaterialTheme.colorScheme.background)))
            .border(1.dp, MaterialTheme.colorScheme.primary.copy(alpha = 0.34f), RoundedCornerShape(2.dp))
            .padding(horizontal = 21.dp, vertical = 25.dp),
        verticalArrangement = Arrangement.spacedBy(11.dp)
    ) {
        Text(stringResource(R.string.hero_eyebrow), color = MaterialTheme.colorScheme.primary, fontSize = 9.sp, letterSpacing = 2.sp, fontWeight = FontWeight.Bold)
        Text("RENAISSANCE", color = MaterialTheme.colorScheme.onBackground, fontFamily = FontFamily.Serif, fontSize = 30.sp, lineHeight = 35.sp)
        Text("FABER LUDENS", color = MaterialTheme.colorScheme.primary, fontFamily = FontFamily.Serif, fontSize = 18.sp, letterSpacing = 2.sp)
        Text(
            stringResource(R.string.hero_description),
            color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 12.sp, lineHeight = 19.sp
        )
        Text(stringResource(R.string.hero_motto), color = MaterialTheme.colorScheme.primary, fontSize = 8.sp, letterSpacing = 1.8.sp, fontWeight = FontWeight.Bold)
    }
}

@Composable
private fun OverviewStrip() {
    Row(modifier = Modifier.fillMaxWidth().border(1.dp, MaterialTheme.colorScheme.outline)) {
        MetricCell("01", stringResource(R.string.metric_ecosystem), Modifier.weight(1f))
        Box(Modifier.width(1.dp).height(82.dp).background(MaterialTheme.colorScheme.outline))
        MetricCell("03", stringResource(R.string.metric_main_spaces), Modifier.weight(1f))
        Box(Modifier.width(1.dp).height(82.dp).background(MaterialTheme.colorScheme.outline))
        MetricCell("IX", stringResource(R.string.metric_imperial), Modifier.weight(1f))
    }
}

@Composable
private fun MetricCell(value: String, label: String, modifier: Modifier) {
    Column(modifier = modifier.padding(vertical = 13.dp, horizontal = 9.dp), verticalArrangement = Arrangement.spacedBy(5.dp)) {
        Text(label, color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 7.sp, letterSpacing = 1.sp)
        Text(value, color = MaterialTheme.colorScheme.primary, fontFamily = FontFamily.Serif, fontSize = 25.sp)
    }
}

@Composable
private fun SpaceCard(number: String, tag: String, title: String, description: String, onClick: () -> Unit) {
    Column(
        modifier = Modifier.fillMaxWidth().clickable(onClick = onClick).background(MaterialTheme.colorScheme.surface).border(1.dp, MaterialTheme.colorScheme.outline).padding(17.dp),
        verticalArrangement = Arrangement.spacedBy(9.dp)
    ) {
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
            Text(number, color = MaterialTheme.colorScheme.primary, fontFamily = FontFamily.Serif, fontSize = 14.sp)
            Text(tag, color = MaterialTheme.colorScheme.primary, fontSize = 8.sp, letterSpacing = 1.4.sp, fontWeight = FontWeight.Bold)
        }
        Text(title, color = MaterialTheme.colorScheme.onBackground, fontFamily = FontFamily.Serif, fontSize = 20.sp)
        Text(description, color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 11.sp, lineHeight = 17.sp)
        Text(stringResource(R.string.action_explore_space), color = MaterialTheme.colorScheme.primary, fontSize = 8.sp, letterSpacing = 1.2.sp, fontWeight = FontWeight.Bold)
    }
}

@Composable
private fun AinunPanel() {
    Column(
        modifier = Modifier.fillMaxWidth().background(MaterialTheme.colorScheme.surfaceVariant)
            .border(1.dp, MaterialTheme.colorScheme.primary.copy(alpha = 0.34f)).padding(19.dp),
        verticalArrangement = Arrangement.spacedBy(9.dp)
    ) {
        Text("AINUN CORE", color = MaterialTheme.colorScheme.primary, fontSize = 10.sp, letterSpacing = 2.2.sp, fontWeight = FontWeight.Bold)
        Text(stringResource(R.string.ainun_summary_title), color = MaterialTheme.colorScheme.onBackground, fontFamily = FontFamily.Serif, fontSize = 20.sp, lineHeight = 25.sp)
        Text(
            stringResource(R.string.ainun_summary_description),
            color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 11.sp, lineHeight = 18.sp
        )
        Text(stringResource(R.string.logo_asset_pending), color = MaterialTheme.colorScheme.primary, fontSize = 7.sp, letterSpacing = 1.sp)
    }
}

@Composable
fun SupportingRouteLinks(
    routes: List<RouteId>,
    onNavigate: (RouteId) -> Unit
) {
    if (routes.isEmpty()) return
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Text(
            stringResource(R.string.related_spaces),
            color = MaterialTheme.colorScheme.primary,
            fontSize = 9.sp,
            letterSpacing = 1.8.sp,
            fontWeight = FontWeight.Bold
        )
        routes.forEach { route ->
            OutlinedButton(
                onClick = { onNavigate(route) },
                modifier = Modifier.fillMaxWidth()
            ) { Text(stringResource(route.supportingLabelResId())) }
        }
    }
}


@androidx.annotation.StringRes
private fun RouteId.supportingLabelResId(): Int = when (this) {
    RouteId.HOME_COMMAND_CENTER -> R.string.route_home_command_center
    RouteId.ACADEMY_TEACHER_WORKSPACE -> R.string.route_academy_teacher_workspace
    RouteId.ACADEMY_VIRTUAL_CLASSROOM -> R.string.route_academy_virtual_classroom
    RouteId.ACADEMY_WISDOM_LIBRARY -> R.string.route_academy_wisdom_library
    RouteId.AINUN_INTEGRATION_HUB -> R.string.route_ainun_integration_hub
    RouteId.AINUN_NOTIFICATIONS_APPROVALS -> R.string.route_ainun_notifications_approvals
    RouteId.PERSONAL_SAFETY_RECOVERY -> R.string.route_personal_safety_recovery
    RouteId.STUDIO_FABER_LABS -> R.string.route_studio_faber_labs
    RouteId.STUDIO_LIVING_WORLD -> R.string.route_studio_living_world
    RouteId.PERSONAL_PROFILE -> R.string.route_personal_profile
    RouteId.PERSONAL_PREFERENCES -> R.string.route_personal_preferences
    else -> R.string.related_spaces
}
