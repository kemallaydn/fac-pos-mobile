/** POS-MOB-003. Navigation is local only; no network or financial command. */
import {layoutTokens} from '../../design-system/posTheme.ts';

export const NAV_ITEMS = [
  {id: 'home', title: 'Başlangıç', hint: 'Kurulum ve servis durumu'},
  {id: 'operations', title: 'İşlemler', hint: 'Henüz kapalı iş akışları'},
  {id: 'settings', title: 'Ayarlar', hint: 'Bağlantı ve cihaz bilgisi'},
] as const;

export type PosRoute = (typeof NAV_ITEMS)[number]['id'];
export type PosViewport = 'handheld' | 'tablet';

export function getPosViewport(width: number): PosViewport {
  return Number.isFinite(width) && width >= layoutTokens.tabletBreakpoint
    ? 'tablet'
    : 'handheld';
}

export function resolvePosRoute(candidate: unknown): PosRoute {
  for (const item of NAV_ITEMS) {
    if (item.id === candidate) {
      return item.id;
    }
  }
  return 'home';
}

export const PLANNED_OPERATIONS = [
  {
    title: 'Ürün ve barkod',
    detail: 'Yeni katalog API sözleşmesi ve cihaz tarayıcısı doğrulaması bekleniyor.',
  },
  {
    title: 'Satış ve sepet',
    detail: 'Sunucu kontrollü fiyat, vergi ve kalıcı işlem kimliği henüz bağlı değil.',
  },
  {
    title: 'Ödeme ve fiş',
    detail: 'Onaylı terminal, ödeme sağlayıcısı ve fiş akışı henüz etkin değil.',
  },
  {
    title: 'İade ve gün sonu',
    detail: 'Yetkilendirme, TMS mutabakatı ve operatör iş kuralları bekleniyor.',
  },
] as const;
