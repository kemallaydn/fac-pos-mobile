# LEG-144 | Safe device diagnostics and support screen (partial source)

Source [LEG-144 issue #163](https://github.com/kemallaydn/fac-pos-mobile/issues/163), market Kasa [epic #164](https://github.com/kemallaydn/fac-pos-mobile/issues/164). Frozen legacy `mobile-sales-new@6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/Settings/Tablet/index.js` was read for a narrow characterization; its settings menu offers Profilo and Other Settings, an administrator-password modal, and conditional PAYCORE/PAX vendor native menu commands (`SoftPosModule.startMenu` and `TechPosBridge.StartMenu`). **None of those privileged device operations is implemented or certified in this change.**

## Source delivery

- The prior Settings-only "Cihaz yetenekleri" generic text becomes `src/features/device/DeviceDiagnosticsPanel.tsx`, a read-only presentation with **actual React Native public runtime** `Platform.OS`, `Platform.Version` and `useWindowDimensions` width/height/fontScale. A viewport is **application dp**, not a screen model, physical size or printer/scanner pairing result.
- Pure `deviceDiagnosticsModel.ts` formats public metrics; invalid/secret-like OS version and impossible/non-finite dimensions/font scale render `Bilinmiyor` rather than leaking unsanitized values. No session, bearer token, merchant/store ID, URL, IP, hardware serial/MAC address, transaction or vendor SDK is read or retained.
- Light/dark semantic palette, readable labels and a `PosNotice` caution explicitly say that **barcode scanner, scale, receipt printer and bank payment terminal are NOT physically verified**. Payment stays disabled; the label does not suggest payment, receipt, terminal pairing or certified price capability.
- The existing `ConnectivityPanel` remains the ONLY opt-in HTTPS ping/host test (and remains independent of sale or terminal authorization). The new panel never calls the network, payment provider or a native vendor/device bridge. POS-UX-045 adds exactly one opt-in OS share-sheet action for sanitized public metrics, not a hardware, network, payment or admin action.
- Current navigation `Settings` is already an ordinary top-level route, so this panel is safe general read-only support information, **not the legacy admin-only Settings menu**, and does not elevate authorization.

## Evidence and remaining blockers

| Requirement | Test / status |
| --- | --- |
| Android/iOS/unknown OS version formatting and screen dp/fontScale, reject malformed/secret-like data | `__tests__/DeviceDiagnosticsModel.test.ts` |
| Single read-only panel, light/dark palette, accessible warning and truthful unverified hardware; the only action is explicit OS share of sanitized metrics | `__tests__/DeviceDiagnosticsPanel.test.tsx` |
| Only Settings shows support panel; existing ConnectivityPanel and disabled operations/navigation unaffected | `__tests__/App.test.tsx` and existing App regression suites |
| TypeScript/ESLint/Jest and unchanged source HTTP contracts | Required **exact-head GitHub Actions** JS baseline + source-contract completed SUCCESS, inspect runs before merging |
| Approved Android 360–1280dp screenshot, scale 200%, TalkBack, actual OS/IME/font-size display comparison | **NOT RUN** |
| Scanner wedge focus, USB/Bluetooth reader compatibility, manufacturer SDK, paper/scale hardware, terminal provisioning | **NOT RUN**, do not mark CONNECTED from app source alone |
| Legacy Profilo/Other Settings password escalation, PAYCORE/PAX menus, provider commands, fiscal/PSP payment/receipt | **NOT IMPLEMENTED / NOT APPROVED**, require separate licensed adapters, role and provider evidence |

## Device acceptance checklist

On an approved **nonfinancial test device**, record application build SHA, Android version, viewport dp and font scale shown by this read-only screen, sanitized photo/screenshot, scanner model and whether key/IME events are emitted, and TalkBack traversal at 100% and 200% text. Verify no token/PII/serial is exposed and no button can start a native vendor/financial operation. Record PASS/FAIL/NOT RUN per check on LEG-144 issue #163. **Source CI green means only partial foundation**: keep the LEG issue OPEN until the real device, role, provider and hardware evidence is supplied.

No backend pricing, stock, tax, quote, payment, receipt, license or merchant authority is enabled by this source slice.


## POS-UX-045 | Explicit non-sensitive support summary (source-only)

- [POS-UX-045 issue #289](https://github.com/kemallaydn/fac-pos-mobile/issues/289), partial LEG-144 [#163](https://github.com/kemallaydn/fac-pos-mobile/issues/163): **Tanılama özetini paylaş** opens React Native's OS share sheet **only on user press**. It does not silently upload data, save a report, access clipboard, call vendor SDK or ask for elevated authorization.
- `buildPublicDeviceSupportSummary` accepts only the original public runtime metrics (platform/version, viewport dp, font scale), reuses the strict `describePublicDeviceMetrics` sanitizer and adds fixed **scanner/printer/scale/payment terminal NOT VERIFIED** warnings. No session, user, merchant, IP, URL, token, serial, financial journal, card data, payment status, or backend response is read or formatted.
- The share control has min 56dp target and accessible label/hint. A synchronous single-flight ref blocks double press while a share sheet is open; an unmounted stale callback is a no-op; the latest render's metrics are used. OS dismiss is never reported as delivered. A native exception produces only a generic accessible error without logging or showing raw error fields.
- Tests: `DeviceDiagnosticsModel.test.ts` exact public payload and hostile OS fields; `DeviceDiagnosticsPanel.test.tsx` light/dark opt-in, no secret payload, single-flight/unmount and generic native-error warning. Existing Settings routing, disabled money controls and hardware-unverified status remain unchanged.
- PR source CI on exact latest HEAD required separately (TypeScript/ESLint/Jest/Source Contracts). Real Android share-sheet UX, TalkBack/200% font, installed apps, device screenshot, scanner/printer/scale/bank terminal, approved provider/staging and fiscal acceptance **NOT RUN**. LEG-144 #163 stays OPEN. Vendor privileged menus from frozen legacy are not copied.

## 2026-12-11 | Consumed support share action

A previously used enabled share handler cannot reopen the native share sheet after dismissal or failure. The synchronous generation check consumes an admitted gesture before the native call; a fresh rendered action is available after settlement, even if the promise resolves immediately. Four light/dark Jest cases cover success/dismissal and native failure, retained used handlers and a fresh explicit gesture. The sanitized summary and single-flight/unmount checks remain unchanged. Local/native tests NOT RUN; exact-head JavaScript and Source Contracts CI required. Physical share-sheet/device acceptance remains open. See [session checkpoint](../agent/sessions/2026-12-11-leg-144-consume-support-share-action.md).
