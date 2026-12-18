# CP-R2.7 — Android Master Visual Package Implementation

Status: **PARTIALLY_IMPLEMENTED**
Baseline: CP-R2.7 REV-01 (CEO approved)
Working branch: `feat/cp-r2-7-android-visual-assets`
Base commit: `aac73b85091fb5f25cac4c270815c5d4f57b63bc`

## 1. Scope delivered in this pass

- Added a dedicated Android brand asset intake structure.
- Defined five separate identity lanes: AQUILA, AINUN CORE, FABER LUDENS, LYCEUM | IX, and RENAISSANCE.
- Established source provenance and SHA-256 requirements before derivative export.
- Recorded explicit restrictions against substituting portraits, character art, or composite brand sheets for official master logos.
- Kept Android application resources untouched until verified master artwork is available.

## 2. Repository evidence

The Android foundation branch contains the native Kotlin/Jetpack Compose application under `apps/android`, with application ID `id.renaissance.app`.

The existing brand audit `docs/brand/CP-R2.2-ASSET-AUDIT.md` records that the recursive repository inspection did not find dedicated logo/image files or an Android drawable asset directory for the five identities. It specifically marks the original AINUN CORE logo as NOT_FOUND in the Renaissance repository and requires the source artwork before restoration.

The supplemental audit `docs/brand/CP-R2.2-SUPPLEMENTAL-REFERENCE-SEARCH.md` found AINUN portraits and Faber-related UI/world references in related repositories, but did not verify official clean master logos. Those references must not be promoted to production masters.

A subsequent Library and repository pass located two additional visual references: `Lembar Identitas Akademi Lyceum Berlapis Emas.png` and `Emblem Akademi Ainun Core Berjaya.png` in the account Library. Both are 1536×1024 composite identity/presentation sheets. Visual inspection confirms useful design direction for AQUILA, AINUN CORE, LYCEUM | IX, and FABER LUDENS, but neither is an isolated, transparent master logo. The sheets contain multiple variants and surrounding presentation artwork, so cropping them into production assets remains disallowed until an individual crop is explicitly accepted as a master.

Related repositories also contain visual candidates under `LYCEUM-IX-IMPERIAL-ACADEMY/public/assets/aistudio/` and `LYCEUM-IX-FABER-LUDENS-origins/public/assets/aistudio/`. Their filenames and tree entries are inventoried in `docs/brand/CP-R2.7-SOURCE-REGISTER.md`; they are candidates only until the actual pixels and provenance are inspected. No dedicated Renaissance identity master was verified.

## 3. Android export specification

### Adaptive launcher icon

- Android adaptive icon canvas: 108 × 108 dp.
- Keep the essential logo mark within the 66 × 66 dp safe zone.
- Supply foreground and background as separate layers.
- Supply a separate monochrome layer for themed icons where supported.
- Keep the outer 18 dp perimeter clear of essential identity detail.
- Prefer vector artwork for simple marks; use high-resolution transparent raster artwork where vector conversion would damage detail.
- Density raster sizes for a 108 dp canvas:
  - mdpi: 108 × 108 px
  - hdpi: 162 × 162 px
  - xhdpi: 216 × 216 px
  - xxhdpi: 324 × 324 px
  - xxxhdpi: 432 × 432 px

### Splash screen

Use Android SplashScreen API-compatible artwork:
- Icon with icon background: 240 × 240 dp asset canvas, with essential mark inside 160 × 160 dp.
- Icon without icon background: 288 × 288 dp asset canvas, with essential mark inside 192 × 192 dp.
- Optional branded image: 200 × 80 dp.
- Use an opaque, theme-appropriate window background.
- Keep splash artwork lightweight and avoid using a full promotional poster as the splash asset.

### Notification icon

- Use a dedicated, simple monochrome small icon.
- Transparent background; foreground silhouette only.
- No fine detail, gradients, full-colour logo, or small wordmark.
- Do not reuse the launcher icon as the notification small icon.
- Validate rendering on actual Android notification surfaces because the system applies its own tinting and sizing.

## 4. File and provenance policy

For every master and derivative, record:
- Asset ID and identity lane.
- Original source path or Library reference.
- Approval/provenance record.
- Original filename and version.
- MIME type and dimensions.
- Alpha/transparency status.
- Export target and density.
- SHA-256 checksum.
- QC status and reviewer.

Recommended formats:
- Preserve original editable source (AI, PSD, CDR, or equivalent) when available.
- SVG or vector drawable for simple, clean geometry when source fidelity is maintained.
- PNG RGBA for detailed raster marks requiring transparency.
- Do not convert a reference sheet into a logo by cropping unless the crop is explicitly approved as the official master.

## 5. QC gates

1. Provenance: exact source and approval are traceable.
2. Identity: all five identities remain distinct and spelled correctly.
3. Geometry: no accidental crop, distortion, or unsafe-area collision.
4. Transparency: alpha channel is clean, with no unintended matte/fringe.
5. Resolution: export dimensions meet target density and display use.
6. Adaptive mask: icon remains legible under common launcher masks.
7. Monochrome: themed and notification variants remain recognizable.
8. Splash: correct safe area, contrast, and opaque background.
9. Device: review on representative Android launchers and notification surfaces.
10. Integrity: manifest and SHA-256 match delivered files.

## 6. Remaining work and blockers

| Item | Status |
|---|---|
| Asset intake structure and policy | IMPLEMENTED |
| Five verified master logo sources | BLOCKED: only composite reference sheets and uninspected repository candidates found |
| Transparent master exports | BLOCKED: no isolated approved master source |
| Adaptive launcher resources | BLOCKED: approved isolated identity mark required |
| Splash resources and theme wiring | BLOCKED: approved isolated identity mark required |
| Notification glyph | BLOCKED: approved simplified monochrome master required |
| Asset manifest with real hashes | NOT_RUN |
| Gradle build and APK verification | NOT_RUN |
| Physical-device visual QC | NOT_RUN |

## 7. Change boundary

This pass adds documentation and an asset intake structure only. It does not alter Android manifest, application code, Gradle configuration, web application, database, signing configuration, or production deployment. No unverified artwork has been introduced.
