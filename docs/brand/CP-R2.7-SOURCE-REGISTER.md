# CP-R2.7 — Visual Source Register

Status: **REFERENCE INVENTORY, NOT MASTER APPROVAL**
Working branch: `feat/cp-r2-7-android-visual-assets`

This register records located source material without promoting composite or uninspected imagery into production logo masters.

## Library visual references inspected

| Source | Visual contents | Classification | Production use |
|---|---|---|---|
| `Lembar Identitas Akademi Lyceum Berlapis Emas.png` | AQUILA/eagle crest, LYCEUM | IX wordmark, FABER LUDENS, AINUN CORE mark, laurel, academy/book symbols, compact and horizontal compositions | REFERENCE_ONLY |
| `Emblem Akademi Ainun Core Berjaya.png` | AINUN CORE/Nun+AI shield, eagle, LYCEUM | IX and FABER LUDENS lockup, crest/horizontal/compact variants | REFERENCE_ONLY |

Both inspected Library images are 1536×1024 PNG presentation sheets. They are not clean isolated logo masters and do not provide production-ready transparent exports. Do not crop and ship any portion as an official master without explicit acceptance of that individual crop.

Library file identifiers:
- `Lembar Identitas Akademi Lyceum Berlapis Emas.png`: `file_00000000466c8207a073ac137171b018`
- `Emblem Akademi Ainun Core Berjaya.png`: `file_000000005b9c82119eeb424c31bc2cfc`

## Related repository candidates

The following image paths exist in repository trees. Their presence is verified; their role as master artwork is **not** verified.

### `wildanarwani8-oss/new-lyceum`
- `01-aqila-crest-original-reference.webp` — explicitly named original-reference candidate; binary visual inspection and approval record still required.
- `02-aqila-crest-ainun-core-inside-candidate.webp` — explicitly named composite candidate; not an approved standalone master.
- `Emblem Nun-AI AINUN CORE.png`
- `Lambang Elang Akademi Ainun Core.png`
- `Lambang Elang Biru Keemasan Ainun Core.png`
- `Lencana Akademi Lyceum IX Qarun Langit.png`
- `Lencana Aqila Emas Lyceum IX.png`

These files are confirmed in the repository tree. Filenames and tree presence alone do not establish visual fidelity, transparency, or approval.

### `wildanarwani8-oss/LYCEUM-IX-IMPERIAL-ACADEMY`
- `public/assets/aistudio/Akademi_Imperial_Lyceum_IX_Sunda-Romawi__1__38ec3692.png`
- `public/assets/aistudio/Gambar_ChatGPT_4_Des_2026__22.55.22_f5d63461.png`
- `public/assets/aistudio/Gambar_ChatGPT_4_Des_2026__22.55.35_65e598b8.png`
- `public/assets/aistudio/Gambar_ChatGPT_4_Des_2026__22.55.48_1a1a6ad4.png`
- `public/assets/aistudio/Gambar_ChatGPT_4_Des_2026__22.56.17_d96ecf09.png`

### `wildanarwani8-oss/LYCEUM-IX-FABER-LUDENS-origins`
- `public/assets/aistudio/Gemini_Generated_Image__1__a51ada71.jpeg`
- `public/assets/aistudio/Gemini_Generated_Image__3__9b39d899.jpeg`
- `public/assets/aistudio/Gemini_Generated_Image__5__2d41e824.jpeg`
- `public/assets/aistudio/Gemini_Generated_Image_f746517c.jpeg`
- `public/assets/aistudio/Gemini_Generated_Image_sa9q8rsa9q8rsa9q_95c49e4f.jpeg`
- `public/assets/aistudio/c5af1396-ca8f-4cb3-92cf-6992f50e5f16_b153791c.png`

### `wildanarwani8-oss/LYCEUM-IX-Ainun-Superbrain`
- `src/assets/images/avatar_ainun_profile_1795507884070.jpg` — portrait/UI candidate, not a logo master.

## Identity-by-identity disposition

| Identity | Current evidence | Status |
|---|---|---|
| AQUILA | Eagle emblem appears in both composite sheets; a separately named original-reference WebP exists in `new-lyceum` | PARTIALLY_IDENTIFIED / SOURCE_CANDIDATE_REQUIRES_VISUAL_QC |
| AINUN CORE | Nun+AI shield and eagle appear in both composite sheets; standalone master not verified | PARTIALLY_IDENTIFIED / MASTER_NOT_VERIFIED |
| LYCEUM | IX | Wordmark appears in composite sheets; isolated wordmark not verified | PARTIALLY_IDENTIFIED / MASTER_NOT_VERIFIED |
| FABER LUDENS | Wordmark and book symbol appear in composite sheets; standalone logo not verified | PARTIALLY_IDENTIFIED / MASTER_NOT_VERIFIED |
| RENAISSANCE | Android application ID is `id.renaissance.app`; no approved Renaissance visual mark found | NOT_VERIFIED |

## Android integration gate

The Android app currently has no configured `android:icon` or `android:roundIcon` in its manifest. Do not wire a guessed, composite, portrait, or promotional asset as the final icon. Once an approved mark is supplied, implement the Android adaptive foreground/background and optional monochrome layer, splash art, and a dedicated monochrome notification glyph according to CP-R2.7.

Android platform guidance: adaptive icons use 108×108 dp foreground/background layers with essential content in the 66×66 dp safe zone; themed icons can use a monochrome layer. See the Android developer guidance:
- https://developer.android.com/develop/ui/compose/system/icon_design_adaptive
