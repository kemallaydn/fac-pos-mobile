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
