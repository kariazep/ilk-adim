// Sessiz gece işlerinin zamanlayıcısı (Y7-3 kartı A1, G3, G5, G6, G7).
//
// İlk tur `once` sonuçlanınca (çözülse de reddedilse de), sonraki her tur öncekinin bitişinden `aralikMs` sonra koşar.
// Bir turda, o İstanbul gününe ait başarılı kaydı olmayan her iş SESSIZ_ISLER sırasıyla bir kez koşar: kaçırılan gün
// sayısı önemsizdir, gelecek tarihli kayıt bugünü engellemez. Bugünün işleri bittiyse gün değişene dek kayıt da
// okunmaz. Bir turun kararı ve kayıtları aynı `simdi()` değerini kullanır.
//
// Bir işin hatası öbürlerini engellemez; iş sonraki turda yeniden denenir. Kayıt okunamazsa o turda hiçbir iş koşmaz.
// Günlük: `zamanlayici` { is, sonuc, sureMs }; `zamanlayici-hata` { is } — aynı ad için günde tek satır, hata metni
// yazılmaz. `durdur()` süren işi bekler, sıradakini başlatmaz.
import type { Gunluk } from '../gunluk.ts';
import { istanbulGunu, SESSIZ_ISLER } from './isler.ts';
import type { KosuKaydi } from './kosu-kaydi.ts';

export interface Zamanlayici {
  durdur(): Promise<void>; // yinelenebilir; süren işi bekler; hata fırlatmaz
}

const VARSAYILAN_ARALIK_MS = 900_000;

export function zamanlayiciKur(girdi: {
  kayit: KosuKaydi;
  gunluk: Gunluk;
  once?: Promise<unknown>;
  simdi?: () => number;
  aralikMs?: number;
}): Zamanlayici {
  const { kayit, gunluk } = girdi;
  const simdi = girdi.simdi ?? (() => Date.now());
  const aralik = girdi.aralikMs ?? VARSAYILAN_ARALIK_MS;

  const hataYazilanGun = new Map<string, string>();
  let bitenGun: string | null = null;
  let ucus: Promise<void> = Promise.resolve();
  let sayac: NodeJS.Timeout | null = null;
  let durdu = false;

  function hataYaz(is: string, gun: string): void {
    if (hataYazilanGun.get(is) === gun) return;
    hataYazilanGun.set(is, gun);
    gunluk.hata('zamanlayici-hata', undefined, { is });
  }

  async function turKos(): Promise<void> {
    const an = simdi();
    const gun = istanbulGunu(an);
    if (gun === bitenGun) return;
    let kosanlar: ReadonlySet<string>;
    try {
      kosanlar = await kayit.kosanlar(gun);
    } catch {
      hataYaz('kayit-okuma', gun);
      return;
    }
    let hepsiBitti = true;
    for (const { ad } of SESSIZ_ISLER) {
      if (kosanlar.has(ad)) continue;
      if (durdu) return;
      const baslangic = performance.now();
      try {
        const sonuc = await kayit.kos(ad, an);
        gunluk.bilgi('zamanlayici', { is: ad, sonuc, sureMs: Math.round(performance.now() - baslangic) });
      } catch {
        hepsiBitti = false;
        hataYaz(ad, gun);
      }
    }
    if (hepsiBitti) bitenGun = gun;
  }

  function tur(): void {
    if (durdu) return;
    ucus = turKos().then(() => {
      if (durdu) return;
      sayac = setTimeout(tur, aralik);
      sayac.unref();
    });
  }

  void (girdi.once ?? Promise.resolve()).then(tur, tur);

  return {
    durdur() {
      durdu = true;
      if (sayac !== null) clearTimeout(sayac);
      return ucus;
    },
  };
}
