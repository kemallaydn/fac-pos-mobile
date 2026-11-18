/**
 * POS-MOB-003: official RN CLI entrypoint, replaced with the safe POS app shell.
 * Financial flows are intentionally unavailable until authenticated backend
 * contracts, durable journal and certified device adapters are implemented.
 */
import React from 'react';
import PosAppShell from './src/app/PosAppShell';

export default function App() {
  return <PosAppShell />;
}
