# Native device SDK compatibility matrix (discovery only)

Legacy Android code contains ReactPackage registrations for TechPosBridge, Profilo, SoftPos, DBModule, TRXModule, Campaign, Lookup, Log and UserService; vendor binaries exist under android/app/libs and JNI directories.

| Component | Legacy source | Capability to verify | Result |
|---|---|---|---|
| TechPosBridge | android/app/src/main/java/com/mobilesales/TechPosBridge.java | terminal/printer/socket | NOT_TESTED |
| Profilo | ProfiloModule.java | device/EFT operations | NOT_TESTED |
| SoftPos | SoftPosModule.java / SoftPos/ | payment app bridge | NOT_TESTED |
| TRX | TRXModule.java | offline transaction SDK | NOT_TESTED |
| DB | DBModule.java | local SKU lookup | NOT_TESTED |
| Campaign / Lookup | CampaignModule.java / LookupModule.java | offer and catalog vendor modules | NOT_TESTED |
| Tardis | Tardis_PrintReceipt.java and .aar | receipt printing | NOT_TESTED |

Check each dependency's vendor permission, Android 0.88 template compatibility, ABI (arm64-v8a first), Java/Kotlin bridge API, licensing, min/target SDK, device model/firmware, emulator fallback, and required certification. No copying before review.
