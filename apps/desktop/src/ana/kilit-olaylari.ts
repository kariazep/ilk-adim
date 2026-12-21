// Kilit olayları (Y6-6 kartı A11, G12, G13): uygulamayı kendiliğinden kilitleyen olayların bağlanması. Electron'ı
// ithal etmez: güç izleyicisi dışarıdan verilir (ürün: `powerMonitor`).
//   - Windows olayları: `lock-screen` (Windows kilitlendi), `suspend` (uyku), `resume` (uykudan dönüş) — üçü de kilitler;
//   - boşta denetimi: `aralikMs`de (varsayılan 5 sn) bir, kilit açıksa `bostaKarari` (cekirdek/kilit/bosta.ts) sorulur;
//     süre aşıldıysa ya da saat 1 dakikadan çok geri alındıysa kilitler. Etkinliği (uygulamanın kullanımı) preload
//     bildirir; çağıran `etkinlik()` ile sayacı sıfırlar. Kilit açılınca çağıran `etkinlik()` çağırır (sayaç o andan
//     başlar). Kilitledikten sonra sayaç da sıfırlanır: aynı boşluk ikinci kez kilitleme çağrısı üretmez.
// Süreyi kısaltan ayar, ortam değişkeni ya da test kapısı YOKTUR (kart G12); saat her denetimde `simdi()` ile okunur.
import { bostaKarari, type BostaDakika } from '../cekirdek/kilit/bosta.ts';

export type KilitNedeni = 'bosta' | 'windows-kilidi' | 'uyku' | 'uyanma' | 'saat';

export interface GucIzleyici {
  on(olay: string, dinleyici: () => void): unknown;
  removeListener(olay: string, dinleyici: () => void): unknown;
}

const VARSAYILAN_ARALIK_MS = 5_000;
const OLAYLAR: ReadonlyArray<readonly [string, KilitNedeni]> = [
  ['lock-screen', 'windows-kilidi'],
  ['suspend', 'uyku'],
  ['resume', 'uyanma'],
];

export function kilitOlaylariniBagla(girdi: {
  gucIzleyici: GucIzleyici;
  kilitle: (neden: KilitNedeni) => void;
  acikMi: () => boolean;
  bostaDakika: () => BostaDakika;
  simdi?: () => number;
  aralikMs?: number;
}): { etkinlik(): void; durdur(): void } {
  const { gucIzleyici, kilitle, acikMi, bostaDakika } = girdi;
  const simdi = girdi.simdi ?? (() => Date.now());
  let sonEtkinlik = simdi();

  const dinleyiciler = OLAYLAR.map(([olay, neden]) => {
    const dinleyici = (): void => kilitle(neden);
    gucIzleyici.on(olay, dinleyici);
    return [olay, dinleyici] as const;
  });

  const zamanlayici = setInterval(() => {
    if (!acikMi()) return;
    const an = simdi();
    if (!bostaKarari({ simdi: an, sonEtkinlik, bostaDakika: bostaDakika() })) return;
    const neden: KilitNedeni = an < sonEtkinlik ? 'saat' : 'bosta';
    sonEtkinlik = an;
    kilitle(neden);
  }, girdi.aralikMs ?? VARSAYILAN_ARALIK_MS);
  zamanlayici.unref?.();

  let durdu = false;
  return {
    etkinlik() {
      sonEtkinlik = simdi();
    },
    durdur() {
      if (durdu) return;
      durdu = true;
      clearInterval(zamanlayici);
      for (const [olay, dinleyici] of dinleyiciler) gucIzleyici.removeListener(olay, dinleyici);
    },
  };
}
