# FAC POS Mobile — context

## Goal
Modern Android-first POS app with stable payment flows, offline resilience, tablet/handheld UX, and compatibility with independently developed FAC POS Backend.

Repositories:
- Legacy READ ONLY: kemallaydn/mobile-sales-new, main SHA 6e58d67e28e2383cfb5152a43b7ae5d874d92718
- Backend: kemallaydn/fac-pos-backend
- Mobile: kemallaydn/fac-pos-mobile

Legacy: React Native 0.67.5, React 17, Redux/redux-persist, native Android Java modules and vendor AAR/JAR/.so SDKs. App.js registers Login, Home, SalesMain, Payment, Settings, Refund, Reports, WebPayment, EArchiveInvoice, Collections and more. Phone/tablet layouts appear in screens/Small and screens/Tablet.

Target: React Native community CLI (not Expo), TypeScript, modular architecture, Android first, iOS only for supported non-terminal flows after a separate feasibility check. RN 0.88.x is a candidate stable baseline as of 2026-11-15, pending vendor SDK/architecture compatibility.

Do not equate existing Android/iOS directories with verified functionality. No verified hardware, API, CI, build or PSP testing in new app yet.
