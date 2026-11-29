import React from 'react';
import {Platform} from 'react-native';
import ReactTestRenderer, {act} from 'react-test-renderer';
import DeviceDiagnosticsPanel from '../src/features/device/DeviceDiagnosticsPanel';
import {getPosPalette} from '../src/design-system/posTheme';

test.each(['light', 'dark'] as const)(
  'Settings device support is read-only, accessible and honest about external hardware (%s)',
  scheme => {
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    act(() => {
      renderer = ReactTestRenderer.create(
        <DeviceDiagnosticsPanel palette={getPosPalette(scheme)} />,
      );
    });
    const root = renderer.root;
    const panel = root.findByProps({testID: 'device-diagnostics-panel'});
    expect(panel.props.style.backgroundColor).toBe(getPosPalette(scheme).surface);
    expect(root.findByProps({testID: 'device-diagnostics-heading'}).props.children)
      .toContain('salt okunur');
    const os = String(root.findByProps({testID: 'device-diagnostics-os'}).props.children);
    expect(os).toContain('İşletim sistemi:');
    expect(os).toContain(Platform.OS === 'android' ? 'Android' :
      Platform.OS === 'ios' ? 'iOS' : 'Diğer platform');
    const viewport = String(root.findByProps({testID: 'device-diagnostics-viewport'}).props.children);
    expect(viewport).toContain('dp (uygulama alanı)');
    const font = String(root.findByProps({testID: 'device-diagnostics-font-scale'}).props.children);
    expect(font).toContain('Yazı ölçeği:');
    // Test renderer has both the PosNotice composite and the actual native View.
    // Assert the native accessible surface rather than its wrapper props.
    const warning = root.findAllByProps({testID: 'device-diagnostics-unverified'})
      .find(node => typeof node.props.accessibilityLabel === 'string');
    expect(warning?.props.accessibilityLabel).toMatch(/doğrulanmadı/);
    const json = JSON.stringify(renderer.toJSON());
    expect(json).toContain('Barkod okuyucu');
    expect(json).toContain('fiş yazıcı');
    expect(json).toContain('tahsilat kapalı');
    expect(json).not.toContain('ödeme başarılı');
    expect(json).not.toContain('terminal eşleşti');
    expect(root.findAllByProps({accessibilityRole: 'button'})).toHaveLength(0);
    expect(json).not.toContain('SECRET_TOKEN');
    expect(json).not.toContain('merchantId');
    act(() => renderer.unmount());
  },
);
