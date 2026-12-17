package id.renaissance.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.background
import androidx.compose.foundation.border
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
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

private val Ink = Color(0xFF10172A)
private val InkDeep = Color(0xFF0C1323)
private val Panel = Color(0xFF151F35)
private val PanelRaised = Color(0xFF1A2943)
private val Gold = Color(0xFFD7B777)
private val Paper = Color(0xFFF4F0E7)
private val Muted = Color(0xFFAAB4C5)
private val Line = Color(0x2EF4F0E7)

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            MaterialTheme(
                colorScheme = darkColorScheme(
                    primary = Gold,
                    background = Ink,
                    surface = Panel,
                    onPrimary = Ink,
                    onBackground = Paper,
                    onSurface = Paper
                )
            ) { RenaissanceHome() }
        }
    }
}

@Composable
private fun RenaissanceHome() {
    Surface(modifier = Modifier.fillMaxSize(), color = Ink) {
        Column(
            modifier = Modifier.fillMaxSize().verticalScroll(rememberScrollState())
                .background(Ink).padding(horizontal = 20.dp, vertical = 18.dp),
            verticalArrangement = Arrangement.spacedBy(22.dp)
        ) {
            BrandHeader()
            Column(verticalArrangement = Arrangement.spacedBy(5.dp)) {
                Text("LYCEUM  /  BERANDA", color = Muted, fontSize = 9.sp, letterSpacing = 2.sp)
                Text("Ruang tumbuh dan berkarya", color = Paper, fontFamily = FontFamily.Serif, fontSize = 15.sp)
            }
            HeroPanel()
            OverviewStrip()
            Column(verticalArrangement = Arrangement.spacedBy(13.dp)) {
                Text("YOUR WORLD, YOUR JOURNEY", color = Gold, fontSize = 9.sp, letterSpacing = 2.1.sp, fontWeight = FontWeight.Bold)
                Text("Pilih ruang perjalananmu", color = Paper, fontFamily = FontFamily.Serif, fontSize = 27.sp, lineHeight = 32.sp)
                Text("Tiga ruang untuk belajar, mencipta, dan bertumbuh.", color = Muted, fontSize = 12.sp, lineHeight = 19.sp)
                SpaceCard("01", "ACADEMIC", "Academic & Learning", "Ruang belajar, mengajar, dan bertumbuh bersama.")
                SpaceCard("02", "CREATE & PLAY", "Faber Ludens", "Ruang eksplorasi, kreativitas, dan pengalaman belajar.")
                SpaceCard("03", "PRODUCTION", "Studio & Virtual Classroom", "Ruang produksi konten dan pembelajaran virtual.")
            }
            AinunPanel()
            Column(
                modifier = Modifier.fillMaxWidth().padding(top = 4.dp)
                    .border(1.dp, Line).padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(7.dp)
            ) {
                Text("IDENTITAS EKOSISTEM", color = Gold, fontSize = 9.sp, letterSpacing = 1.8.sp, fontWeight = FontWeight.Bold)
                Text("LYCEUM | IX — Imperial Academy", color = Paper, fontFamily = FontFamily.Serif, fontSize = 16.sp)
                Text("Human dignity · Lifelong learning · Meaningful creation", color = Muted, fontSize = 10.sp, lineHeight = 16.sp)
            }
            Text("RENAISSANCE  ·  ANDROID FOUNDATION", color = Muted, fontSize = 9.sp, letterSpacing = 1.2.sp,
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
            modifier = Modifier.size(42.dp).border(1.dp, Gold),
            contentAlignment = Alignment.Center
        ) {
            Text("L", color = Gold, fontFamily = FontFamily.Serif, fontSize = 27.sp)
        }
        Spacer(Modifier.width(12.dp))
        Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
            Text("LYCEUM  |  IX", color = Paper, fontSize = 13.sp, letterSpacing = 1.7.sp, fontWeight = FontWeight.Bold)
            Text("IMPERIAL ACADEMY", color = Muted, fontSize = 8.sp, letterSpacing = 2.sp)
        }
        Spacer(Modifier.weight(1f))
        Box(
            modifier = Modifier.border(1.dp, Line, CircleShape).padding(horizontal = 11.dp, vertical = 7.dp)
        ) { Text("PREVIEW", color = Muted, fontSize = 8.sp, letterSpacing = 1.1.sp) }
    }
}

@Composable
private fun HeroPanel() {
    Column(
        modifier = Modifier.fillMaxWidth()
            .background(Brush.radialGradient(listOf(Color(0xFF2B3B59), Panel, Ink)))
            .border(1.dp, Color(0x55D7B777), RoundedCornerShape(2.dp))
            .padding(horizontal = 21.dp, vertical = 25.dp),
        verticalArrangement = Arrangement.spacedBy(11.dp)
    ) {
        Text("THE RENAISSANCE OF LEARNING", color = Gold, fontSize = 9.sp, letterSpacing = 2.sp, fontWeight = FontWeight.Bold)
        Text("RENAISSANCE", color = Paper, fontFamily = FontFamily.Serif, fontSize = 30.sp, lineHeight = 35.sp)
        Text("FABER LUDENS", color = Gold, fontFamily = FontFamily.Serif, fontSize = 18.sp, letterSpacing = 2.sp)
        Text(
            "Belajar bukan sekadar mengetahui. Belajar adalah menjadi. Temukan ruang untuk belajar, mencipta, dan bertumbuh.",
            color = Color(0xFFC0C8D4), fontSize = 12.sp, lineHeight = 19.sp
        )
        Text("LEARN  ·  CREATE  ·  GROW", color = Gold, fontSize = 8.sp, letterSpacing = 1.8.sp, fontWeight = FontWeight.Bold)
    }
}

@Composable
private fun OverviewStrip() {
    Row(modifier = Modifier.fillMaxWidth().border(1.dp, Line)) {
        MetricCell("01", "EKOSISTEM", Modifier.weight(1f))
        Box(Modifier.width(1.dp).height(82.dp).background(Line))
        MetricCell("03", "RUANG UTAMA", Modifier.weight(1f))
        Box(Modifier.width(1.dp).height(82.dp).background(Line))
        MetricCell("IX", "IMPERIAL", Modifier.weight(1f))
    }
}

@Composable
private fun MetricCell(value: String, label: String, modifier: Modifier) {
    Column(modifier = modifier.padding(vertical = 13.dp, horizontal = 9.dp), verticalArrangement = Arrangement.spacedBy(5.dp)) {
        Text(label, color = Muted, fontSize = 7.sp, letterSpacing = 1.sp)
        Text(value, color = Gold, fontFamily = FontFamily.Serif, fontSize = 25.sp)
    }
}

@Composable
private fun SpaceCard(number: String, tag: String, title: String, description: String) {
    Column(
        modifier = Modifier.fillMaxWidth().background(Panel).border(1.dp, Line).padding(17.dp),
        verticalArrangement = Arrangement.spacedBy(9.dp)
    ) {
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
            Text(number, color = Gold, fontFamily = FontFamily.Serif, fontSize = 14.sp)
            Text(tag, color = Gold, fontSize = 8.sp, letterSpacing = 1.4.sp, fontWeight = FontWeight.Bold)
        }
        Text(title, color = Paper, fontFamily = FontFamily.Serif, fontSize = 20.sp)
        Text(description, color = Muted, fontSize = 11.sp, lineHeight = 17.sp)
        Text("KENALI RUANG  →", color = Gold, fontSize = 8.sp, letterSpacing = 1.2.sp, fontWeight = FontWeight.Bold)
    }
}

@Composable
private fun AinunPanel() {
    Column(
        modifier = Modifier.fillMaxWidth().background(PanelRaised)
            .border(1.dp, Color(0x55D7B777)).padding(19.dp),
        verticalArrangement = Arrangement.spacedBy(9.dp)
    ) {
        Text("AINUN CORE", color = Gold, fontSize = 10.sp, letterSpacing = 2.2.sp, fontWeight = FontWeight.Bold)
        Text("Orkestrasi dan kecerdasan ekosistem", color = Paper, fontFamily = FontFamily.Serif, fontSize = 20.sp, lineHeight = 25.sp)
        Text(
            "Pusat koordinasi LYCEUM untuk membantu berpikir, merencanakan, dan menghubungkan ruang kerja.",
            color = Muted, fontSize = 11.sp, lineHeight = 18.sp
        )
        Text("IDENTITAS LOGO ASLI MENUNGGU ASET SUMBER", color = Gold, fontSize = 7.sp, letterSpacing = 1.sp)
    }
}
