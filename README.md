# FAC POS Mobile

React Native CLI + TypeScript based POS client.

## Goals
- Modern and responsive phone/tablet POS interface
- Preserve verified legacy business behavior while progressively migrating
- Reliable offline transaction persistence and sync
- Native Android POS device SDK integrations behind adapters

## References
- Existing app and POS SDK baseline: [mobile-sales-new](https://github.com/kemallaydn/mobile-sales-new)
- New backend: [fac-pos-backend](https://github.com/kemallaydn/fac-pos-backend)

## Status
Bootstrap and compatibility discovery. No POS SDK, payment or device support is claimed until hardware validation.

Read AGENTS.md, PROJECT_CONTEXT.md and PROJECT_STATUS.md before making changes.

## Read-only backend client (POS-INT-003)

The current TypeScript foundation implements only shipped `GET /api/v1/system/ping` and `GET /api/v1/auth/me`. See [client and test evidence](docs/POS_INT_003_READONLY_CLIENT.md). To run source-only tests with Node 22.10+:

```sh
node --experimental-strip-types --test tests/pos-api-client.test.mjs
```

The official RN 0.88.1 native project must still be generated from the CLI, **not hand-written**. On a connected Node 24+ environment run `bash scripts/bootstrap-react-native.sh`, review the generated files, then validate `npm ci`, Jest, TypeScript, Android build and hardware separately. There is no APK yet.
