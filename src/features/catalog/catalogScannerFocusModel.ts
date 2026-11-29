type EligibleTerminal = Readonly<{id: string}>;

/**
 * Pure transcription of the existing keyboard-wedge autofocus gate.
 * This is a UI-focus decision, NOT terminal financial authorization.
 * The caller must get validScope from sessionHasValidScope and storeVerified
 * from the already resolved server-owned merchant/store selection.
 */
export function shouldFocusCatalogBarcode({
  quickScan, validScope, storeVerified, terminalId, eligibleTerminals,
}: Readonly<{
  quickScan: boolean;
  validScope: boolean;
  storeVerified: boolean;
  terminalId: string;
  eligibleTerminals: readonly EligibleTerminal[];
}>): boolean {
  return quickScan && validScope && storeVerified &&
    eligibleTerminals.some(terminal => terminal.id === terminalId);
}

/**
 * Explicit focus recovery after the user leaves the barcode TextInput for
 * basket/filter controls. This is a purely local focus request, NEVER an
 * entitlement to start scanning, reading prices, or initiating payment.
 * A server-returned eligible terminal is required even when quickScan is OFF.
 */
export function canRequestCatalogBarcodeFocus({
  validScope, storeVerified, terminalId, eligibleTerminals, busy, loadingTerminals,
}: Readonly<{
  validScope: boolean;
  storeVerified: boolean;
  terminalId: string;
  eligibleTerminals: readonly EligibleTerminal[];
  busy: boolean;
  loadingTerminals: boolean;
}>): boolean {
  return validScope && storeVerified && !busy && !loadingTerminals &&
    eligibleTerminals.some(terminal => terminal.id === terminalId);
}
