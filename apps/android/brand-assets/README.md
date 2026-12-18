# Renaissance Android Visual Asset Package

This directory is the controlled intake point for approved brand artwork.

## Identity boundaries

Keep these identities as separate assets. Do not combine their source artwork into one flattened logo:

1. AQUILA — heraldic emblem.
2. AINUN CORE — intelligence/orchestration identity.
3. FABER LUDENS — learning and creative-world identity.
4. LYCEUM | IX — academy identity.
5. RENAISSANCE — Android application identity.

## Required source intake

Place only verified, approved source artwork in the matching directory:

- `aquila/source/`
- `ainun-core/source/`
- `faber-ludens/source/`
- `lyceum-ix/source/`
- `renaissance/source/`

Preserve original filenames and source files. Never overwrite an original. Record provenance, owner/approval, source repository or Library reference, version, and SHA-256 in the package manifest before generating derivatives.

## Export groups

- `android/adaptive-icon/`: foreground, background, and optional monochrome artwork.
- `android/splash/`: splash icon/brand artwork and approved background.
- `android/notification/`: dedicated monochrome small notification glyph.
- `android/identity/`: in-app logo and wordmark variants.

## Important

The Renaissance repository audit did not find verified master logo artwork for these five identities. Existing portraits, character art, and branding reference sheets are not substitutes for clean master logos. Therefore this directory intentionally contains no fabricated master logo and no launcher/splash resource wired to an unverified image.

See the [visual source register](../../../docs/brand/CP-R2.7-SOURCE-REGISTER.md) for located source candidates and the [implementation record](../../../docs/brand/CP-R2.7-IMPLEMENTATION.md) for export rules and remaining gates.
