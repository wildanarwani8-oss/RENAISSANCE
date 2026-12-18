package id.renaissance.app
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.material3.Button
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import id.renaissance.app.identity.MobileIdentityClient
import id.renaissance.app.identity.SecureTokenStore
import id.renaissance.app.network.ApiEnvironment
import kotlinx.coroutines.launch

@Composable
fun MobileIdentityPanel() {
    val context=LocalContext.current
    val store=remember { SecureTokenStore(context) }
    val environment=remember { runCatching { ApiEnvironment.from(BuildConfig.API_BASE_URL) }.getOrNull() }
    val client=remember(environment,store) { environment?.let { MobileIdentityClient(it,store) } }
    val scope=rememberCoroutineScope()
    var email by remember { mutableStateOf("") }; var password by remember { mutableStateOf("") }
    var account by remember { mutableStateOf<String?>(null) }; var busy by remember { mutableStateOf(false) }
    var message by remember { mutableStateOf<String?>(null) }
    LaunchedEffect(client) {
        if(client!=null && store.read()!=null) {
            try { val user=client.currentSession(); account=user.email ?: user.id }
            catch(_:Exception) { store.clear() }
        }
    }
    Column(verticalArrangement=Arrangement.spacedBy(10.dp)) {
        Text("AKUN RENAISSANCE",color=MaterialTheme.colorScheme.primary,style=MaterialTheme.typography.labelMedium)
        Text(account?.let { "Masuk sebagai $it" } ?: "Masuk untuk menghubungkan identitas akun.",color=MaterialTheme.colorScheme.onSurface)
        if(account==null) {
            OutlinedTextField(email,{email=it;message=null},modifier=Modifier.fillMaxWidth(),label={Text("Email")},singleLine=true,enabled=!busy)
            OutlinedTextField(password,{password=it;message=null},modifier=Modifier.fillMaxWidth(),label={Text("Kata sandi")},singleLine=true,enabled=!busy)
            Button(onClick={scope.launch { busy=true;message=null
                try { val user=client?.signIn(email,password) ?: error("API belum dikonfigurasi."); account=user.email ?: user.id; password="" }
                catch(e:Exception){message=e.message ?: "Login gagal."} finally{busy=false}
            }},enabled=client!=null && !busy && email.isNotBlank() && password.isNotBlank(),modifier=Modifier.fillMaxWidth()) { Text(if(busy) "Memproses..." else "Masuk") }
        } else {
            OutlinedButton(onClick={scope.launch { busy=true
                try { client?.signOut();account=null;message="Anda sudah keluar." }
                catch(e:Exception){message=e.message ?: "Keluar gagal."} finally{busy=false}
            }},enabled=!busy,modifier=Modifier.fillMaxWidth()){Text("Keluar")}
        }
        message?.let { Text(it,color=MaterialTheme.colorScheme.error,style=MaterialTheme.typography.bodySmall) }
        if(environment==null) Text("API belum dikonfigurasi untuk aplikasi ini.",color=MaterialTheme.colorScheme.onSurfaceVariant,style=MaterialTheme.typography.bodySmall)
    }
}
