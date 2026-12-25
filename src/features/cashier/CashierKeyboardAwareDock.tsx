import React, {useEffect, useState} from 'react';
import {Keyboard} from 'react-native';
import type {CatalogDraftLine} from '../catalog/catalogDraftModel';
import type {PosPalette} from '../../design-system/posTheme';
import CashierHandheldDock from './CashierHandheldDock';

type Props = Readonly<{
  palette: PosPalette;
  lines: readonly CatalogDraftLine[];
  scoped: boolean;
  fontScale?:number;
}>;

/**
 * Handheld presentation only: temporarily release vertical space for the
 * software keyboard, but never touch the scanner, basket or payment authority.
 * The parent mounts this exclusively for the phone Kasa route.
 */
export function defaultCompactCashierDock(fontScale:number):boolean {
  return Number.isFinite(fontScale)&&fontScale>=1.6;
}
export default function CashierKeyboardAwareDock({fontScale=1,...props}: Props) {
  const [softwareKeyboardVisible, setSoftwareKeyboardVisible] = useState(()=>Keyboard.isVisible?.()===true);
  const [compactPreference,setCompactPreference]=useState<boolean|null>(null);
  const compact=compactPreference??defaultCompactCashierDock(fontScale);

  useEffect(() => {
    const shown = Keyboard.addListener('keyboardDidShow', () => {
      setSoftwareKeyboardVisible(true);
    });
    const hidden = Keyboard.addListener('keyboardDidHide', () => {
      setSoftwareKeyboardVisible(false);
    });
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, []);

  if (softwareKeyboardVisible) {
    return null;
  }
  return <CashierHandheldDock {...props} compact={compact} onToggleCompact={()=>setCompactPreference(!compact)}/>;
}
