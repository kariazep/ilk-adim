// Uygulama penceresinin seçenekleri (Y6-3 kartı A4, G11). Saf işlevdir; electron'dan yalnız tip ithal eder.
// Yalıtım ayarları iki kipte de aynıdır; paketli kipte yalnız geliştirici araçları kapanır. En küçük içerik boyutu
// çerçeve payı ölçülerek kabukta uygulanır (EN_AZ_ICERIK).
import type { BrowserWindowConstructorOptions } from 'electron';
import { baglantiKarari } from './erisim.ts';

export type PencereSecenekleri = BrowserWindowConstructorOptions;

export const EN_AZ_ICERIK = { genislik: 1024, yukseklik: 640 } as const;

// Y6-8 kartı A4, K-Y6-25 (a): pencerenin hata düzeyindeki konsol iletisinin günlük kaydı. Yalnız kaynak dosyanın
// adı (sorgu, parça ve yol atılır) ve satır; ileti metni bu işleve hiç girmez. `hata` ve Electron'un düzey adı
// `error` dışındaki her düzey null.
const HATA_DUZEYLERI: ReadonlySet<string> = new Set(['hata', 'error']);

export function konsolKaydi(girdi: { duzey: string; kaynak: string; satir: number }): { kaynak: string; satir: number } | null {
  if (!HATA_DUZEYLERI.has(girdi.duzey)) return null;
  const yol = girdi.kaynak.split(/[?#]/, 1)[0] ?? '';
  const kaynak = yol.slice(Math.max(yol.lastIndexOf('/'), yol.lastIndexOf('\\')) + 1);
  const satir = Number.isFinite(girdi.satir) ? Math.trunc(girdi.satir) : 0;
  return { kaynak, satir };
}

// Y7-4 kartı A2, K-Y7-21 (a): Sahne Modu penceresi uygulama kökeninde, yolu bu önekle başlayan adrestir. Tam ekran
// yalnız orada: F11 açar / kapatır, Esc yalnız tam ekrandayken kapatır. `tus` ve `tur`, Electron'un
// `before-input-event` girdisindeki `key` ve `type` değerleridir.
export const SAHNE_YOLU_ONEKI = '/lottery/sahne/';

export function sahneAdresiMi(adres: string): boolean {
  return baglantiKarari(adres).tur === 'uygulama' && new URL(adres).pathname.startsWith(SAHNE_YOLU_ONEKI);
}

export type TamEkranKarari = 'ac' | 'kapat' | 'yok';

export function tamEkranKarari(g: { tus: string; tur: string; adres: string; tamEkran: boolean }): TamEkranKarari {
  if (g.tur !== 'keyDown' || !sahneAdresiMi(g.adres)) return 'yok';
  if (g.tus === 'F11') return g.tamEkran ? 'kapat' : 'ac';
  return g.tus === 'Escape' && g.tamEkran ? 'kapat' : 'yok';
}

export function pencereSecenekleri(girdi: {
  paketli: boolean;
  onyuklemeYolu: string;
  surum: string;
  baslik: string;
}): PencereSecenekleri {
  return {
    width: 1280,
    height: 800,
    useContentSize: true,
    show: false,
    title: girdi.baslik,
    webPreferences: {
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      webviewTag: false,
      devTools: !girdi.paketli,
      preload: girdi.onyuklemeYolu,
      additionalArguments: [`--ilkadim-surum=${girdi.surum}`],
    },
  };
}
