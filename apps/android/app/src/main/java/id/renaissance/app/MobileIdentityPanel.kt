package id.renaissance.app

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.ui.Modifier
import androidx.compose.runtime.Composable

/**
 * Identity UI remains intentionally unavailable until the mobile identity
 * provider and credential lifecycle receive separate CEO activation approval.
 */
@Composable
fun MobileIdentityPanel() {
    Column(modifier = Modifier.fillMaxWidth()) {
        Text(
            "IDENTITAS AKUN",
            color = MaterialTheme.colorScheme.primary,
            style = MaterialTheme.typography.labelMedium,
        )
        Text(
            "Login mobile belum diaktifkan. Fitur lokal Renaissance tetap dapat digunakan.",
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            style = MaterialTheme.typography.bodySmall,
        )
    }
}
