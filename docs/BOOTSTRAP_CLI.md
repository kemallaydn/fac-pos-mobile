# RN CLI bootstrap procedure (POS-MOB-001, NOT YET EXECUTED)

As of 2026-11-15 React Native 0.88.1 is the stable candidate. Use community CLI, not Expo. Current vendor AAR/JAR and legacy JS APIs may need replacement/recompilation for the new architecture.

1. Install verified Node 24+, compatible JDK, Android SDK/NDK and Xcode (if testing iOS).
2. In a temporary directory run:
   `npx @react-native-community/cli@latest init FacPosMobile --version 0.88.1`
3. Preserve generated android/, ios/, package lock, package.json, TypeScript config and app entry; merge them into this repository on a feature branch, keeping this repository's docs.
4. Run package manager install, TypeScript checks, ESLint, Jest and Android emulator build.
5. Pin exact resolved CLI and dependencies, record build logs and environment in PROJECT_STATUS.md.
6. Add vendor bridges only after compatibility audit and signature/license review.
7. Configure CI only after verifying the self-hosted runner labels and Docker/Android toolchain.

Do not call this a working app until a native build succeeds. No generated files should include credentials.
