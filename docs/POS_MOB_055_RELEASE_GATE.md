# POS-MOB-055 — fail-closed Android release gate

## Why

The generated React Native starter config declared a release build type using `signingConfigs.debug`. A debug-signed artifact must never be confused with a production-ready POS release. Device, bank/provider, printer and fiscal certification have not been completed.

## Gate

The debug build remains enabled and uses the disposable CI debug keystore. An Android Gradle Plugin `androidComponents.beforeVariants(selector().withBuildType("release"))` callback sets `variantBuilder.enable = false` for the release variant. This ensures production release artifact tasks are not registered. The release build type remains declared for generated RN compatibility, but it has **no signing configuration** and is disabled as a variant. Any attempt to distribute a release artifact is therefore a separate controlled implementation, not a toggle in CI.

Re-enabling release requires a separate PR with explicit provider SDK/ABI approval, complete authenticated staging checks, signing-key handling external to Git, security review and physical-device acceptance. Do not copy vendor libraries or signing keys from the legacy repository.

## Verification

Source test `tests/android-release-gate.test.mjs` asserts the disabled release variant, absence of debug-key release signing, retained debug build and existing default-off HOLD submission flag. Source inspection passed on authoring. Exact-head Android debug build and full CI remain pending. This source test alone does not prove AGP compilation; that is determined by the native Actions build. Physical POS tests remain with the device owner.

## CI dependency connectivity

The original PR #66 Android build could not resolve `repo.maven.apache.org` when downloading Kotlin 2.2.0 compiler artifacts. This is an infrastructure DNS/HTTPS failure, **not** evidence of Gradle source compilation passing or failing. The Android debug workflow now checks a public Kotlin Maven POM using a bounded HEAD request before downloading npm packages or starting the native compile, so a broken runner network fails fast rather than occupying the sole Mac worker for many minutes. The check does not replace the actual dependency download, disable TLS validation, alter Gradle repositories, or claim offline build support. Full native CI success is still mandatory for this PR.
