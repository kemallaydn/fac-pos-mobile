import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getPosViewport,
  NAV_ITEMS,
  PLANNED_OPERATIONS,
  resolvePosRoute,
} from '../src/app/navigation/posNavigation.ts';
import {getPosPalette, layoutTokens} from '../src/design-system/posTheme.ts';

test('phone and tablet share a single deterministic breakpoint', () => {
  assert.equal(getPosViewport(320), 'handheld');
  assert.equal(getPosViewport(767), 'handheld');
  assert.equal(getPosViewport(768), 'tablet');
  assert.equal(getPosViewport(1280), 'tablet');
  assert.equal(getPosViewport(Number.NaN), 'handheld');
  assert.equal(getPosViewport(-1), 'handheld');
  assert.ok(layoutTokens.minTouchTarget >= 48);
});

test('navigation limits itself to four implemented non-financial local screens', () => {
  assert.deepEqual(NAV_ITEMS.map(item => item.id),
    ['home', 'operations', 'price-lookup', 'settings']);
  assert.equal(NAV_ITEMS[2].title, 'Fiyat Gör');
  assert.equal(NAV_ITEMS[1].title, 'Kasa');
  for (const item of NAV_ITEMS) {
    assert.equal(resolvePosRoute(item.id), item.id);
    assert.ok(item.title.length > 0);
    assert.ok(item.hint.length > 0);
  }
  assert.equal(resolvePosRoute('payment'), 'home');
  assert.equal(resolvePosRoute('refund'), 'home');
  assert.equal(resolvePosRoute('admin'), 'home');
  assert.equal(resolvePosRoute(null), 'home');
});

test('still-unimplemented operations remain non-actionable informational records', () => {
  assert.equal(PLANNED_OPERATIONS.length, 3);
  for (const operation of PLANNED_OPERATIONS) {
    assert.deepEqual(Object.keys(operation).sort(), ['detail', 'title']);
    assert.ok(operation.detail.length > 10);
  }
});

test('semantic tokens support dark and light without losing contrast distinctions', () => {
  const light = getPosPalette('light');
  const dark = getPosPalette('dark');
  assert.equal(getPosPalette(null), light);
  for (const p of [light, dark]) {
    assert.notEqual(p.canvas, p.surface);
    assert.notEqual(p.ink, p.surface);
    assert.notEqual(p.muted, p.surface);
    assert.notEqual(p.accent, p.accentSoft);
  }
  assert.notEqual(light.canvas, dark.canvas);
});
