// Kilit yöneticisi: uygulama kilidinin tek doğruluk kaynağı (Y6-6 kartı A2, G2, G7, G8, G17). Electron ithal ETMEZ;
// saat ve rastgelelik dışarıdan verilebilir. Modül günlük yazmaz (günlüğü çağıran yazar).
//
// Durumlar: `parola-yok` · `kilitli` · `acik` · `bozuk`. Açılışta (G2): geçerli kilit dosyası → `kilitli`; dosya yok
// ve "parola kuruldu" işareti yok → `parola-yok`; öbür her durum → `bozuk` (kapalı devre: yeni parola belirletmez).
//
// Parola iki adımda bağlanır (G7): `parolaHazirla` özeti, emaneti ve kurtarma anahtarını BELLEKTE hazırlar ve anahtarı
// döndürür; yönetici anahtarı not ettiğini onaylayınca `parolaOnayla` önce kilit dosyasını, sonra işareti yazar.
// Onaydan önce kapanırsa diske hiçbir şey yazılmamıştır.
//
// Yedek anahtarı (Y8-2 kartı A3, G1, G3): `parolaHazirla` yedek anahtarını üretir ve üç kopyasını (Windows koruması,
// parola, kurtarma anahtarı) hazırlar; kilit dosyasıyla birlikte tek yazımda bağlanır. `parolaDegistir` ve
// `kurtarmaIleYenile` anahtarı DEĞİŞTİRMEZ, yalnız parola kopyasını yeni parolayla sarar. Anahtar önce Windows
// kopyasından alınır; o çözülemezse az önce doğrulanan parolanın ya da kurtarma anahtarının kopyasından alınır ve
// Windows kopyası da yenilenir. Kurtarma anahtarının yenilenmesi de iki adımdır (`kurtarmaYenilemeHazirla` →
// `kurtarmaYenilemeOnayla`): yeni kurtarma anahtarı, yeni emanet ve yeni yedek anahtarı (üç kopyasıyla) bellekte
// hazırlanır, onayda tek yazımda bağlanır; kilitlenince ya da parola değişince hazırlık düşer. Parola kopyası
// yeniden sarılırken yedek kopyaları başka bir yazımla değiştiyse (ör. yenileme onayı) yazılmaz, `durum` döner: üç kopya
// hiçbir zaman ayrı düşmez (G1).
//
// Yanlış sayacı (G8): `ac`, `parolaDegistir`, `kurtarmaIleYenile` ve `kurtarmaYenilemeHazirla` aynı sayacı kullanır;
// deneme DOĞRULANMADAN önce sayılıp diske yazılır (süreç öldürülerek deneme kaçırılamaz), doğru girişte sıfırlanır.
// Bekleme sürerken deneme doğrulanmaz ve sayılmaz. Sayım diske yazılamazsa doğrulama yapılmaz (`durum`).
//
// Dönen nesneler parola, kurtarma anahtarı (yalnız hazırlık yanıtında, bir kez), özet ya da dosya yolu TAŞIMAZ;
// `yedekVerisi` yedek anahtarını yalnız yedek alacak çekirdeğe verir.
import type { VeritabaniSirlari } from '../vt-sirlari.ts';
import {
  bilgisayaraSar,
  bilgisayardanAc,
  yedekAnahtariniSar,
  yedekAnahtariUret,
  yedekSariminiAc,
  type AnahtarDeposu,
  type SarimKaydi,
  type YedekAnahtariKaydi,
} from '../yedek/anahtar.ts';
import { VARSAYILAN_BOSTA, bostaDakikaMi, type BostaDakika } from './bosta.ts';
import { kilitDosyasiniOku, kilitDosyasiniYaz, type EmanetKaydi, type KilitKaydi, type ParolaKaydi } from './depo.ts';
import { emanetCoz, emanetSar } from './emanet.ts';
import { kurtarmaAnahtariniDuzle, kurtarmaAnahtariUret } from './kurtarma-anahtari.ts';
import { parolaDogrula, parolaGecerliMi, parolaOzetle, varsayilanRastgele, type Rastgele } from './parola.ts';
import { BEKLEMESIZ_YANLIS, kalanBekleme, sayaciSifirla, saniyeye, yanlisIsle } from './sayac.ts';

export type KilitDurumu = 'parola-yok' | 'kilitli' | 'acik' | 'bozuk';
export type KilitRet =
  | { tamam: false; hata: 'yanlis'; kalanDeneme: number; beklemeSn: number } // kalanDeneme: beklemeye kaç yanlış kaldı (0 = bekleme başladı)
  | { tamam: false; hata: 'bekle'; beklemeSn: number }
  | { tamam: false; hata: 'gecersiz-parola' }
  | { tamam: false; hata: 'durum' }; // çağrı o durumda anlamsız

export interface YedekVerisi {
  anahtar: Buffer;
  sarimlar: { parola: SarimKaydi; kurtarma: SarimKaydi };
  kilit: { parola: ParolaKaydi; emanet: EmanetKaydi; bostaDakika: BostaDakika };
}

export interface KilitYoneticisi {
  durum(): KilitDurumu;
  beklemeSn(): number;
  bostaDakika(): BostaDakika;
  parolaHazirla(parola: unknown): Promise<{ tamam: true; kurtarmaAnahtari: string } | KilitRet>; // yalnız 'parola-yok'
  parolaOnayla(): Promise<boolean>; // hazırlanan yoksa false; başarıda 'acik'
  ac(parola: unknown): Promise<{ tamam: true } | KilitRet>; // yalnız 'kilitli'
  kilitle(): boolean; // 'acik' → 'kilitli'; değiştiyse true
  parolaDegistir(eski: unknown, yeni: unknown): Promise<{ tamam: true } | KilitRet>; // yalnız 'acik'
  kurtarmaIleYenile(anahtar: unknown, yeniParola: unknown): Promise<{ tamam: true } | KilitRet>; // yalnız 'kilitli'
  bostaDakikaYaz(dakika: unknown): Promise<boolean>; // yalnız 'acik'
  // Kilitliyken de çalışır; 'parola-yok', 'bozuk' ya da çözülemeyen Windows kopyasında null. Hepsi aynı kayıttan okunur.
  yedekVerisi(): Promise<YedekVerisi | null>;
  kurtarmaYenilemeHazirla(parola: unknown): Promise<{ tamam: true; kurtarmaAnahtari: string } | KilitRet>; // yalnız 'acik'
  kurtarmaYenilemeOnayla(): Promise<boolean>; // tek yazımda emanet + üç kopya; kilitlenince hazırlık düşer
}

const DURUM: KilitRet = { tamam: false, hata: 'durum' };
const GECERSIZ: KilitRet = { tamam: false, hata: 'gecersiz-parola' };
const TAMAM = { tamam: true } as const;

export function kilitYoneticisi(girdi: {
  dosya: string; // yollar.kilitDosyasi
  sirlar: VeritabaniSirlari; // emanete sarılacak sırlar
  depo: AnahtarDeposu; // Windows koruması: yedek anahtarının bilgisayar kopyası
  kilitKuruldu: boolean; // sirlar.bin işareti (A3)
  isaretiYaz: () => Promise<void>; // sirlar.bin'e "parola kuruldu" işaretini yazar
  simdi?: () => number;
  rastgele?: (bayt: number) => Buffer;
}): KilitYoneticisi {
  const { dosya, sirlar, depo, isaretiYaz } = girdi;
  const simdi = girdi.simdi ?? Date.now;
  const rastgele: Rastgele = girdi.rastgele ?? varsayilanRastgele;
  let kilitKuruldu = girdi.kilitKuruldu;
  let isaretYaziliyor = false;

  const okuma = kilitDosyasiniOku(dosya);
  let kayit: KilitKaydi | null = okuma.tur === 'tamam' ? okuma.kayit : null;
  let durum: KilitDurumu = kayit !== null ? 'kilitli' : okuma.tur === 'yok' && !kilitKuruldu ? 'parola-yok' : 'bozuk';

  let hazir: { parola: ParolaKaydi; emanet: EmanetKaydi; yedek: YedekAnahtariKaydi } | null = null;
  let hazirlamaNo = 0;
  let yenileme: { emanet: EmanetKaydi; yedek: YedekAnahtariKaydi } | null = null;
  let yenilemeNo = 0;

  function yaz(yeni: KilitKaydi): boolean {
    try {
      kilitDosyasiniYaz(dosya, yeni);
    } catch {
      return false;
    }
    kayit = yeni;
    return true;
  }

  function yenilemeyiDusur(): void {
    yenileme = null;
    yenilemeNo += 1;
  }

  // Kalan bekleme (ms). Saat geri alınıp bekleme yeniden başladıysa yeni başlangıç diske yazılır.
  function kalanMs(): number {
    if (kayit === null) return 0;
    const sonuc = kalanBekleme(kayit.sayac, simdi());
    const yeni = { ...kayit, sayac: sonuc.kayit };
    if (sonuc.kayit.baslangic === kayit.sayac.baslangic || !yaz(yeni)) kayit = yeni;
    return sonuc.kalanMs;
  }

  // G8: bekleme → say ve diske yaz → doğrula. Başarıda çağıran sayacı sıfırlayan kaydı yazar.
  async function dene(dogrula: () => Promise<boolean>): Promise<typeof TAMAM | KilitRet> {
    const kalan = kalanMs();
    if (kalan > 0) return { tamam: false, hata: 'bekle', beklemeSn: saniyeye(kalan) };
    if (kayit === null) return DURUM;
    const sayilmis = { ...kayit, sayac: yanlisIsle(kayit.sayac, simdi()) };
    if (!yaz(sayilmis)) return DURUM;
    if (await dogrula()) return TAMAM;
    const { yanlis, beklemeMs } = sayilmis.sayac;
    return {
      tamam: false,
      hata: 'yanlis',
      kalanDeneme: Math.max(0, BEKLEMESIZ_YANLIS + 1 - yanlis),
      beklemeSn: saniyeye(beklemeMs),
    };
  }

  async function isaretiOnar(): Promise<void> {
    if (kilitKuruldu || isaretYaziliyor) return;
    isaretYaziliyor = true;
    try {
      await isaretiYaz();
      kilitKuruldu = true;
    } catch {
      // İşaret sonraki başarılı açılışta yeniden denenir (kart A2 kuralları).
    } finally {
      isaretYaziliyor = false;
    }
  }

  function parolaDogrulayici(parola: string, parolaKaydi: ParolaKaydi): () => Promise<boolean> {
    return async () => parolaGecerliMi(parola) && (await parolaDogrula(parola, parolaKaydi));
  }

  // Yeni yedek anahtarı ve üç kopyası. Windows koruması kullanılamıyorsa null.
  async function yedekHazirla(parola: string, kurtarmaAnahtari: string): Promise<YedekAnahtariKaydi | null> {
    const anahtar = yedekAnahtariUret(rastgele);
    try {
      const [bilgisayar, parolaSarimi, kurtarmaSarimi] = await Promise.all([
        bilgisayaraSar(depo, anahtar),
        yedekAnahtariniSar({ anahtar, tur: 'parola', sir: parola, rastgele }),
        yedekAnahtariniSar({ anahtar, tur: 'kurtarma', sir: kurtarmaAnahtari, rastgele }),
      ]);
      return { bilgisayar, parola: parolaSarimi, kurtarma: kurtarmaSarimi };
    } catch {
      return null;
    } finally {
      anahtar.fill(0);
    }
  }

  // Parola değişirken: anahtar AYNI kalır, parola kopyası yeni parolayla sarılır. Anahtar önce Windows kopyasından,
  // o çözülemezse az önce doğrulanan kopyadan alınır; o durumda Windows kopyası da yenilenir.
  async function parolaKopyasiniYenile(
    yedek: YedekAnahtariKaydi,
    dogrulanan: { tur: 'parola' | 'kurtarma'; sir: string },
    yeniParola: string,
  ): Promise<YedekAnahtariKaydi | null> {
    let bilgisayar = yedek.bilgisayar;
    let anahtar = await bilgisayardanAc(depo, yedek.bilgisayar);
    if (anahtar === null) {
      anahtar = await yedekSariminiAc({ kayit: dogrulanan.tur === 'parola' ? yedek.parola : yedek.kurtarma, ...dogrulanan });
      if (anahtar === null) return null;
      try {
        bilgisayar = await bilgisayaraSar(depo, anahtar);
      } catch {
        // Windows koruması kullanılamıyor: eski kopya kalır; parola kopyası yine yenilenir.
      }
    }
    try {
      const parola = await yedekAnahtariniSar({ anahtar, tur: 'parola', sir: yeniParola, rastgele });
      return { bilgisayar, parola, kurtarma: yedek.kurtarma };
    } finally {
      anahtar.fill(0);
    }
  }

  return {
    durum: () => durum,

    beklemeSn: () => (durum === 'bozuk' ? 0 : saniyeye(kalanMs())),

    bostaDakika: () => kayit?.bostaDakika ?? VARSAYILAN_BOSTA,

    async parolaHazirla(parola) {
      if (durum !== 'parola-yok') return DURUM;
      if (!parolaGecerliMi(parola)) return GECERSIZ;
      hazirlamaNo += 1;
      const no = hazirlamaNo;
      hazir = null;
      const kurtarmaAnahtari = kurtarmaAnahtariUret(rastgele);
      const [parolaKaydi, emanet, yedek] = await Promise.all([
        parolaOzetle(parola, rastgele),
        emanetSar({ sirlar, anahtar: kurtarmaAnahtari.replaceAll('-', ''), rastgele }),
        yedekHazirla(parola, kurtarmaAnahtari),
      ]);
      if (no !== hazirlamaNo || durum !== 'parola-yok' || yedek === null) return DURUM;
      hazir = { parola: parolaKaydi, emanet, yedek };
      return { tamam: true, kurtarmaAnahtari };
    },

    async parolaOnayla() {
      if (durum !== 'parola-yok' || hazir === null) return false;
      const yeni: KilitKaydi = {
        s: 2,
        parola: hazir.parola,
        emanet: hazir.emanet,
        yedek: hazir.yedek,
        sayac: sayaciSifirla(simdi()),
        bostaDakika: VARSAYILAN_BOSTA,
      };
      hazir = null;
      hazirlamaNo += 1;
      if (!yaz(yeni)) return false;
      durum = 'acik';
      await isaretiOnar();
      return true;
    },

    async ac(parola) {
      if (durum !== 'kilitli' || kayit === null) return DURUM;
      if (typeof parola !== 'string') return GECERSIZ;
      const sonuc = await dene(parolaDogrulayici(parola, kayit.parola));
      if (!sonuc.tamam) return sonuc;
      if (kayit !== null) {
        const sifir = { ...kayit, sayac: sayaciSifirla(simdi()) };
        if (!yaz(sifir)) kayit = sifir;
      }
      durum = 'acik';
      await isaretiOnar();
      return TAMAM;
    },

    kilitle() {
      if (durum !== 'acik') return false;
      durum = 'kilitli';
      yenilemeyiDusur();
      return true;
    },

    async parolaDegistir(eski, yeni) {
      if (durum !== 'acik' || kayit === null) return DURUM;
      if (!parolaGecerliMi(yeni)) return GECERSIZ;
      if (typeof eski !== 'string') return GECERSIZ;
      const sonuc = await dene(parolaDogrulayici(eski, kayit.parola));
      if (!sonuc.tamam || kayit === null) return sonuc.tamam ? DURUM : sonuc;
      const yedekOnce = kayit.yedek;
      const [parolaKaydi, yedek] = await Promise.all([
        parolaOzetle(yeni, rastgele),
        parolaKopyasiniYenile(yedekOnce, { tur: 'parola', sir: eski }, yeni),
      ]);
      if (kayit === null || kayit.yedek !== yedekOnce || yedek === null) return DURUM;
      if (!yaz({ ...kayit, parola: parolaKaydi, yedek, sayac: sayaciSifirla(simdi()) })) return DURUM;
      yenilemeyiDusur();
      return TAMAM;
    },

    async kurtarmaIleYenile(anahtar, yeniParola) {
      if (durum !== 'kilitli' || kayit === null) return DURUM;
      if (!parolaGecerliMi(yeniParola)) return GECERSIZ;
      const duz = kurtarmaAnahtariniDuzle(anahtar);
      const emanet = kayit.emanet;
      const sonuc = await dene(async () => duz !== null && (await emanetCoz(emanet, duz)) !== null);
      if (!sonuc.tamam || kayit === null || duz === null) return sonuc.tamam ? DURUM : sonuc;
      const yedekOnce = kayit.yedek;
      const [parolaKaydi, yedek] = await Promise.all([
        parolaOzetle(yeniParola, rastgele),
        parolaKopyasiniYenile(yedekOnce, { tur: 'kurtarma', sir: duz }, yeniParola),
      ]);
      if (kayit === null || kayit.yedek !== yedekOnce || yedek === null) return DURUM;
      if (!yaz({ ...kayit, parola: parolaKaydi, yedek, sayac: sayaciSifirla(simdi()) })) return DURUM;
      durum = 'acik';
      await isaretiOnar();
      return TAMAM;
    },

    async bostaDakikaYaz(dakika) {
      if (durum !== 'acik' || kayit === null || !bostaDakikaMi(dakika)) return false;
      return yaz({ ...kayit, bostaDakika: dakika });
    },

    async yedekVerisi() {
      const k = kayit;
      if (k === null || durum === 'parola-yok' || durum === 'bozuk') return null;
      const anahtar = await bilgisayardanAc(depo, k.yedek.bilgisayar);
      if (anahtar === null) return null;
      return {
        anahtar,
        sarimlar: { parola: k.yedek.parola, kurtarma: k.yedek.kurtarma },
        kilit: { parola: k.parola, emanet: k.emanet, bostaDakika: k.bostaDakika },
      };
    },

    async kurtarmaYenilemeHazirla(parola) {
      if (durum !== 'acik' || kayit === null) return DURUM;
      if (typeof parola !== 'string') return GECERSIZ;
      yenilemeyiDusur();
      const no = yenilemeNo;
      const sonuc = await dene(parolaDogrulayici(parola, kayit.parola));
      if (!sonuc.tamam) return sonuc;
      if (kayit !== null) {
        const sifir = { ...kayit, sayac: sayaciSifirla(simdi()) };
        if (!yaz(sifir)) kayit = sifir;
      }
      const kurtarmaAnahtari = kurtarmaAnahtariUret(rastgele);
      const [emanet, yedek] = await Promise.all([
        emanetSar({ sirlar, anahtar: kurtarmaAnahtari.replaceAll('-', ''), rastgele }),
        yedekHazirla(parola, kurtarmaAnahtari),
      ]);
      if (no !== yenilemeNo || durum !== 'acik' || yedek === null) return DURUM;
      yenileme = { emanet, yedek };
      return { tamam: true, kurtarmaAnahtari };
    },

    async kurtarmaYenilemeOnayla() {
      const h = yenileme;
      yenilemeyiDusur();
      if (durum !== 'acik' || kayit === null || h === null) return false;
      return yaz({ ...kayit, emanet: h.emanet, yedek: h.yedek });
    },
  };
}
