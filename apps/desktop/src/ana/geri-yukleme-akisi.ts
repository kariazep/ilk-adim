// Geri yükleme akışı (Y8-4 kartı G1 – G6, G8, G13 – G16): sihirbazın, geri yüklemenin ve "Yedek al ve bu kopyayı kapat"ın
// durum makinesi. Electron'ı ithal etmez; arka uç işlemleri, çekirdek işlevleri ve saat girdidir (giris.ts verir).
//
// Evreler: `yok` → `sihirbaz` → `suruyor` → `olmadi` ya da (arka uç yeniden açılınca) `bitti`; ayrıca `kapatiliyor`. Aynı
// anda tek iş yürür. `durum()` evrenin açılış durumunu verir; `null` ise aşamayı giris.ts'in olağan kuralları belirler.
//   - Sihirbaz: yol → kimlik eşlemesi ve sınanmış anahtar yalnız sihirbazın nesnesindedir; sihirbaz kapanınca (Vazgeç,
//     kilitlenme, başlama) nesne bırakılır. Süren bir sınama ya da dosya seçimi sonucunu yalnız aynı sihirbaz hâlâ
//     açıksa uygular. Ayarlar'dan açılan sihirbaz kilit `acik` olmadığı anda kapanır (G2).
//   - Geri yükleme (G5): kilit → güvenlik yedeği (gerekiyorsa) → arka uç durur → `geriYukle` → arka uç açılır. Güvenlik
//     yedeği alınamazsa arka uca ve veriye dokunulmaz. Başarıda sonuç arka uç hazır olunca görünür, açılamazsa evre
//     boşalır ve olağan açılış hatası görünür (G6). Başarısızlıkta önce sonuç görünür; "Devam" arka uç kapalıysa açar.
//   - Kopya kapatma (G13): kapı sayfası → kilit → yedek → YALNIZ klasör kopyası tamamsa işaret → arka uç durur. İşaret
//     varken `ac` arka ucu başlatmaz (`kopyaKapaliMi` her çağrıda diskten okur).
// Her hata yolu bir sonuç ekranında, düğmeli bir hata durumunda ya da olağan durumda biter. Program kapanırken
// (`cikiliyorMu`) adımlar arasında durulur: yeni bir yıkıcı adım başlatılmaz.
// Günlüğe yalnız olay, durum, giriş ve hata adı yazılır; yol, dosya adı ve anahtar yazılmaz.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  AcilisDurumu,
  AcilisHataNedeni,
  GeriYuklemeAdimi,
  GeriYuklemeDosyaSecimi,
  GeriYuklemeHataNedeni,
  GeriYuklemeListesi,
  GeriYuklemeOzeti,
  GeriYuklemeSinamaGirdisi,
  GeriYuklemeSinamasi,
  GeriYuklenebilirYedek,
  KopyaKapatmaBaslangici,
  YedekAlmaHatasi,
  YedekAlmaSonucu,
  YedekDosyasiNedeni,
} from '../../../../packages/shared/src/masaustu-kopru.js';
import type { Gunluk } from '../cekirdek/gunluk.ts';
import type { KilitYoneticisi } from '../cekirdek/kilit/yonetici.ts';
import type { YedekAyari } from '../cekirdek/yedek/ayar.ts';
import type { GeriYukleAnahtari, geriYukle, yedegiSina } from '../cekirdek/yedek/geri-yukle.ts';
import { YedekDosyasiHatasi } from '../cekirdek/yedek/kapsayici.ts';
import type { kopyaKapaliMi } from '../cekirdek/yedek/kopya-kapali.ts';
import { yedekAdiniCoz } from '../cekirdek/yedek/saklama.ts';
import type { YedekYoneticisi } from '../cekirdek/yedek/yonetici.ts';
import { geriYuklemeAdimi, geriYuklemeKurali, type GeriYuklemeKurali } from './kurallar/geri-yukleme.ts';

/** Akışın arka uçtan okuduğu parça (`ArkaUc` bunu karşılar). */
export interface AkisArkaUcu {
  readonly kilit: Pick<KilitYoneticisi, 'durum'>;
  readonly yedek: Pick<YedekYoneticisi, 'durum' | 'al' | 'sonDegisiklik'>;
}

export interface AkisGirdisi {
  gunluk: Gunluk;
  acilisDurumu: () => AcilisDurumu;
  arkaUcAl: () => AkisArkaUcu | null; // hazır değilken ya da durdurulmuşken null
  cikiliyorMu: () => boolean;
  /** Kapı sayfasının başka işi sürüyor: sırlar kurtarılıyor ya da ilk kurulum koşuyor. */
  baskaIsSuruyorMu: () => boolean;
  yedeklerDizini: string;
  simdi: () => Date;
  /** Ana pencere kapı sayfasına gider (kaydedilmemiş değişiklik sorusu burada çıkar); "Sayfada kal" → false. */
  kapiyaGec: () => Promise<boolean>;
  /** Program kilitlenir (zaten kilitliyse olduğu gibi kalır), ikincil pencereler sormadan kapanır. */
  kilitle: () => void;
  /** Arka uç durur; hemen `arkaUcAl() === null` olur. Süresi içinde durmadıysa false. */
  durdur: () => Promise<boolean>;
  /** Arka uç baştan açılır; hazır olduysa true. Düşerse açılış hatası giris.ts'tedir. Kapatılmış kopyada açılmaz. */
  ac: () => Promise<boolean>;
  cekirdek: {
    baslikOku: (dosya: string) => Promise<{ tarih: string; neden: YedekDosyasiNedeni; bayt: number }>;
    sina: (dosya: string, anahtar: GeriYukleAnahtari) => ReturnType<typeof yedegiSina>;
    geriYukle: (is: {
      dosya: string;
      anahtar: GeriYukleAnahtari;
      eskiyiSakla: boolean;
      ilerleme: (asama: string) => void;
    }) => ReturnType<typeof geriYukle>;
    oncekiVeriVarMi: () => Promise<boolean>;
    oncekiVeriyeDon: () => Promise<boolean>;
    kopyaKapaliMi: () => ReturnType<typeof kopyaKapaliMi>;
    kopyayiKapaliYaz: (tarih: Date) => void;
    ayar: () => Pick<YedekAyari, 'hedef' | 'kurulumlar' | 'sonYedek'>;
  };
}

export interface GeriYuklemeAkisi {
  /** Akışın aşaması; akış boşsa kapatılmış kopyada `kopya-kapali`, yoksa `null`. */
  durum(): AcilisDurumu | null;
  /** G14: geri yükleme, önceki veriye dönüş ya da kapatma yedeği sürüyor. */
  mesgulMu(): boolean;
  gec(): Promise<boolean>;
  listele(): Promise<GeriYuklemeListesi | null>;
  dosyaEkle(yol: string): Promise<GeriYuklemeDosyaSecimi>;
  sina(kimlik: string, anahtar: GeriYuklemeSinamaGirdisi['anahtar']): Promise<GeriYuklemeSinamasi>;
  baslat(): boolean;
  cik(): void;
  oncekiVeriyeDon(): Promise<boolean>;
  kopyayiKapat(): Promise<KopyaKapatmaBaslangici>;
  kapatmaYaniti(yanit: 'yinele' | 'vazgec'): void;
  /** Uygulama kilitlendi (giris.ts haber verir). */
  kilitlendi(): void;
  /** Açılış hata ekranının durumu: iki düğmenin bayraklarıyla. */
  hataDurumu(neden: AcilisHataNedeni): Promise<Extract<AcilisDurumu, { asama: 'hata' }>>;
  /** Kapatılmış kopya mı; işareti diskten okur. */
  kopyaKapaliMi(): boolean;
}

interface Kayit extends GeriYuklenebilirYedek {
  yol: string;
}

interface Sihirbaz {
  tur: 'sihirbaz';
  kural: GeriYuklemeKurali;
  kayitlar: Map<string, Kayit>;
  /** Sınama sayacı: yeni sınama başlayınca öncekinin sonucu sayılmaz. */
  sira: number;
  sinanan: { dosya: string; anahtar: GeriYukleAnahtari; yedekTarihi: string } | null;
}

type Evre =
  | { tur: 'yok' }
  | Sihirbaz
  | { tur: 'suruyor'; adim: GeriYuklemeAdimi }
  | { tur: 'olmadi'; hata: GeriYuklemeHataNedeni }
  | { tur: 'bitti'; yedekTarihi: string; parolaDegisti: boolean }
  | { tur: 'kapatiliyor'; hata: YedekAlmaHatasi | null };

const YOK: Evre = { tur: 'yok' };
const KLASOR_SINIRI_MS = 5_000; // yanıt vermeyen klasör (ağ ya da eşitleme sürücüsü) listeyi bekletmez

type DizinDosyasi = { ad: string; bayt: number };

// Klasördeki yedek adlı dosyalar; dosyaların içi okunmaz (G3). Klasör okunamazsa hata fırlatır.
async function yedekDosyalari(dizin: string): Promise<DizinDosyasi[]> {
  const adlar = (await fs.promises.readdir(dizin)).filter((ad) => yedekAdiniCoz(ad) !== null);
  const bilgiler = await Promise.all(
    adlar.map(async (ad) => {
      const bilgi = await fs.promises.stat(path.join(dizin, ad)).catch(() => null);
      return bilgi !== null && bilgi.isFile() ? { ad, bayt: bilgi.size } : null;
    }),
  );
  return bilgiler.filter((b) => b !== null);
}

// Klasör okunamazsa ya da süresi içinde yanıt vermezse null.
async function sinirliOku(dizin: string): Promise<DizinDosyasi[] | null> {
  let sayac: NodeJS.Timeout | undefined;
  try {
    const sinir = new Promise<null>((coz) => {
      sayac = setTimeout(() => coz(null), KLASOR_SINIRI_MS);
    });
    return await Promise.race([yedekDosyalari(dizin), sinir]);
  } catch {
    return null;
  } finally {
    clearTimeout(sayac);
  }
}

function yolsuz({ kimlik, tarih, neden, bayt, yer }: Kayit): GeriYuklenebilirYedek {
  return { kimlik, tarih, neden, bayt, yer };
}

function dosyaHatasi(hata: unknown): 'bozuk' | 'surum-yeni' | 'okunamadi' {
  if (!(hata instanceof YedekDosyasiHatasi)) return 'okunamadi';
  return hata.tur === 'bicim-yeni' ? 'surum-yeni' : hata.tur;
}

export function geriYuklemeAkisi(girdi: AkisGirdisi): GeriYuklemeAkisi {
  const { gunluk, cekirdek, arkaUcAl } = girdi;
  let evre: Evre = YOK;
  let donuluyor = false; // "Önceki verilere dön" sürüyor
  let kapaliKopya: { tarih: string | null } | null = null;

  const kilitAcikMi = (): boolean => arkaUcAl()?.kilit.durum() === 'acik';

  // Açık sihirbaz; Ayarlar'dan açılmışsa ve kilit artık açık değilse kapatır (G2).
  function sihirbazAl(): Sihirbaz | null {
    if (evre.tur !== 'sihirbaz') return null;
    if (evre.kural.giris !== 'ayar' || kilitAcikMi()) return evre;
    evre = YOK;
    gunluk.bilgi('geri-yukleme-sihirbazi', { durum: 'kilitlendi' });
    return null;
  }

  function durum(): AcilisDurumu | null {
    const sihirbaz = sihirbazAl();
    if (sihirbaz !== null) return { asama: 'geri-yukleme', giris: sihirbaz.kural.giris };
    switch (evre.tur) {
      case 'suruyor':
        return { asama: 'geri-yukleniyor', adim: evre.adim };
      case 'olmadi':
        return { asama: 'geri-yukleme-bitti', sonuc: { tamam: false, hata: evre.hata } };
      case 'bitti': {
        const { yedekTarihi, parolaDegisti } = evre;
        return { asama: 'geri-yukleme-bitti', sonuc: { tamam: true, yedekTarihi, parolaDegisti } };
      }
      case 'kapatiliyor': {
        const adim = evre.hata === null ? (arkaUcAl()?.yedek.durum().suren ?? null) : null;
        return { asama: 'kopya-kapatiliyor', adim, hata: evre.hata };
      }
      default:
        return kapaliKopya === null ? null : { asama: 'kopya-kapali', tarih: kapaliKopya.tarih };
    }
  }

  const mesgulMu = (): boolean =>
    donuluyor || evre.tur === 'suruyor' || (evre.tur === 'kapatiliyor' && evre.hata === null);

  function kopyaKapali(): boolean {
    kapaliKopya = cekirdek.kopyaKapaliMi();
    return kapaliKopya !== null;
  }

  // Arka uca giden tek yol. Program kapanırken açılmaz: kapanış onu beklemeden biter, süreçleri yetim kalır.
  async function ac(): Promise<boolean> {
    if (girdi.cikiliyorMu()) return false;
    try {
      return await girdi.ac();
    } catch {
      gunluk.hata('geri-yukleme-akisi', undefined, { durum: 'acilis-hatasi' });
      return false;
    }
  }

  // Kapı sayfasına geçişten önce yazılan evre, geçiş olmazsa geri alınır. Geçiş sürerken evre değiştiyse dokunulmaz.
  async function evreyleGec(yeni: Evre): Promise<boolean> {
    evre = yeni;
    const gecti = await girdi.kapiyaGec().catch(() => false);
    if (evre !== yeni) return false;
    if (!gecti) evre = YOK;
    return gecti;
  }

  async function gec(): Promise<boolean> {
    // Süren kurtarma ya da kurulum programı açar: sihirbaz, bugünkü aşamanın kuralıyla çalışan programın üstünde kalırdı.
    if (donuluyor || evre.tur !== 'yok' || girdi.baskaIsSuruyorMu()) return false;
    const kural = geriYuklemeKurali(girdi.acilisDurumu());
    if (kural === null) return false;
    const yeni: Sihirbaz = { tur: 'sihirbaz', kural, kayitlar: new Map(), sira: 0, sinanan: null };
    if (kural.giris !== 'ayar') evre = yeni; // öbür girişler zaten kapı sayfasındadır
    else if (!kilitAcikMi() || !(await evreyleGec(yeni))) return false;
    gunluk.bilgi('geri-yukleme-sihirbazi', { durum: 'acildi', kaynak: kural.giris });
    return true;
  }

  async function listele(): Promise<GeriYuklemeListesi | null> {
    const sihirbaz = sihirbazAl();
    if (sihirbaz === null) return null;
    const { hedef } = cekirdek.ayar();
    const [bilgisayar, klasor] = await Promise.all([
      sinirliOku(girdi.yedeklerDizini),
      hedef === null ? [] : sinirliOku(hedef),
    ]);
    if (sihirbazAl() !== sihirbaz) return null;

    const eski = new Map([...sihirbaz.kayitlar.values()].map((k) => [k.yol, k.kimlik]));
    const gorulen = new Set<string>();
    const yedekler: Kayit[] = [];
    for (const [yer, dizin, dosyalar] of [
      ['bilgisayar', girdi.yedeklerDizini, bilgisayar],
      ['klasor', hedef, klasor],
    ] as const) {
      if (dizin === null) continue;
      for (const { ad, bayt } of dosyalar ?? []) {
        const cozum = yedekAdiniCoz(ad);
        if (cozum === null || gorulen.has(ad)) continue;
        gorulen.add(ad);
        const yol = path.join(dizin, ad);
        const kimlik = eski.get(yol) ?? crypto.randomUUID();
        yedekler.push({ kimlik, yol, tarih: cozum.an.toISOString(), neden: cozum.neden, bayt, yer });
      }
    }
    yedekler.sort((a, b) => b.tarih.localeCompare(a.tarih));
    for (const k of yedekler) sihirbaz.kayitlar.set(k.kimlik, k);
    return { yedekler: yedekler.map(yolsuz), klasorOkunamadi: klasor === null };
  }

  async function dosyaEkle(yol: string): Promise<GeriYuklemeDosyaSecimi> {
    const sihirbaz = sihirbazAl();
    if (sihirbaz === null) return { durum: 'hata', neden: 'okunamadi' };
    try {
      const { tarih, neden, bayt } = await cekirdek.baslikOku(yol);
      if (sihirbazAl() !== sihirbaz) return { durum: 'hata', neden: 'okunamadi' };
      const kayit: Kayit = { kimlik: crypto.randomUUID(), yol, tarih, neden, bayt, yer: 'secilen' };
      sihirbaz.kayitlar.set(kayit.kimlik, kayit);
      return { durum: 'secildi', yedek: yolsuz(kayit) };
    } catch (hata) {
      return { durum: 'hata', neden: dosyaHatasi(hata) };
    }
  }

  // G15, G16: onaydan önce gösterilen özet.
  async function ozetKur(
    kural: GeriYuklemeKurali,
    baslik: { tarih: string; kurulum: string },
    parolaDegisir: boolean,
  ): Promise<GeriYuklemeOzeti> {
    const okulVar = kural.giris !== 'kurulum';
    const { kurulumlar, sonYedek } = cekirdek.ayar();
    const sonDegisiklik = okulVar ? await arkaUcAl()?.yedek.sonDegisiklik().catch(() => null) : null;
    return {
      yedekTarihi: baslik.tarih,
      sonDegisiklik: sonDegisiklik ?? null,
      sonYedek: sonYedek?.tarih ?? null,
      okulVar,
      baskaKurulum: !kurulumlar.includes(baslik.kurulum),
      parolaDegisir,
      guvenlikYedegi: kural.guvenlikYedegi,
    };
  }

  async function sina(kimlik: string, anahtar: GeriYuklemeSinamaGirdisi['anahtar']): Promise<GeriYuklemeSinamasi> {
    const sihirbaz = sihirbazAl();
    if (sihirbaz === null) return { tamam: false, hata: 'okunamadi' };
    sihirbaz.sinanan = null;
    sihirbaz.sira += 1;
    const { sira } = sihirbaz;
    const kayit = sihirbaz.kayitlar.get(kimlik);
    if (kayit === undefined) return { tamam: false, hata: 'okunamadi' };
    const acan: GeriYukleAnahtari = anahtar === null ? { tur: 'bu-bilgisayar' } : anahtar;
    const sonuc = await cekirdek.sina(kayit.yol, acan);
    if (!sonuc.tamam) {
      const sorulacak = anahtar === null && sonuc.hata === 'anahtar-yanlis';
      return { tamam: false, hata: sorulacak ? 'anahtar-gerekli' : sonuc.hata };
    }
    const ozet = await ozetKur(sihirbaz.kural, sonuc.baslik, anahtar !== null);
    if (sihirbazAl() !== sihirbaz || sihirbaz.sira !== sira) return { tamam: false, hata: 'okunamadi' };
    sihirbaz.sinanan = { dosya: kayit.yol, anahtar: acan, yedekTarihi: ozet.yedekTarihi };
    return { tamam: true, ozet };
  }

  // Çalışan programda bugünkü verinin yedeği; alındıysa true (G5).
  async function guvenlikYedegiAl(dosya: string): Promise<boolean> {
    try {
      const sonuc = await arkaUcAl()?.yedek.al('geri-yukleme', { koru: path.basename(dosya) });
      return sonuc?.tamam === true;
    } catch {
      return false;
    }
  }

  // Geri yükleme; sonuç evresini verir. Program kapanıyorsa null (evre olduğu gibi kalır). Hata fırlatabilir.
  async function yukle(kural: GeriYuklemeKurali, is: NonNullable<Sihirbaz['sinanan']>): Promise<Evre | null> {
    girdi.kilitle();
    if (kural.guvenlikYedegi) {
      const alindi = await guvenlikYedegiAl(is.dosya);
      if (girdi.cikiliyorMu()) return null;
      if (!alindi) return { tur: 'olmadi', hata: 'guvenlik-yedegi' };
    }
    evre = { tur: 'suruyor', adim: 'denetim' };
    const durdu = await girdi.durdur();
    if (girdi.cikiliyorMu()) return null;
    if (!durdu) return { tur: 'olmadi', hata: 'kurulamadi' };
    const sonuc = await cekirdek.geriYukle({
      dosya: is.dosya,
      anahtar: is.anahtar,
      eskiyiSakla: kural.eskiyiSakla,
      ilerleme: (asama) => {
        evre = { tur: 'suruyor', adim: geriYuklemeAdimi(asama) };
      },
    });
    if (!sonuc.tamam) return { tur: 'olmadi', hata: sonuc.hata };
    evre = { tur: 'suruyor', adim: 'tamamlama' };
    if (girdi.cikiliyorMu()) return null; // sonraki açılış yeni veriyle sürer
    if (!(await ac())) return YOK;
    return { tur: 'bitti', yedekTarihi: is.yedekTarihi, parolaDegisti: is.anahtar.tur !== 'bu-bilgisayar' };
  }

  function baslat(): boolean {
    const sihirbaz = sihirbazAl();
    if (sihirbaz === null || sihirbaz.sinanan === null) return false;
    const { kural, sinanan } = sihirbaz;
    evre = { tur: 'suruyor', adim: kural.guvenlikYedegi ? 'guvenlik-yedegi' : 'denetim' };
    gunluk.bilgi('geri-yukleme-akisi', { durum: 'basladi', kaynak: kural.giris });
    void yukle(kural, sinanan)
      .catch((): Evre => {
        gunluk.hata('geri-yukleme-akisi', undefined, { durum: 'hata' });
        return { tur: 'olmadi', hata: 'kurulamadi' };
      })
      .then((son) => {
        if (son === null) return;
        evre = son;
        if (son.tur === 'olmadi') gunluk.uyari('geri-yukleme-akisi', { durum: 'olmadi', hata: son.hata });
        else if (son.tur === 'bitti') gunluk.bilgi('geri-yukleme-akisi', { durum: 'tamam' });
      });
    return true;
  }

  // Sihirbazda "Vazgeç", sonuç ekranında "Devam". Geri yükleme düştüyse kapalı kalan arka uç burada açılır (G6).
  function cik(): void {
    if (evre.tur === 'olmadi' && arkaUcAl() === null) {
      evre = YOK;
      void ac();
    } else if (evre.tur === 'sihirbaz' || evre.tur === 'olmadi' || evre.tur === 'bitti') {
      evre = YOK;
    }
  }

  async function oncekiVeriyeDon(): Promise<boolean> {
    const d = girdi.acilisDurumu();
    if (donuluyor || d.asama !== 'hata' || !d.oncekiVeri) return false;
    donuluyor = true;
    let dondu = false;
    try {
      dondu = await cekirdek.oncekiVeriyeDon();
    } catch {
      gunluk.hata('onceki-veriye-donus', undefined, { durum: 'hata' });
    } finally {
      donuluyor = false;
    }
    if (dondu) void ac();
    return dondu;
  }

  // Kapatma yedeği (G13). İşaret yalnız yedek klasöre de yazıldıysa konur; yoksa ekran nedeni gösterir.
  async function kapatmayiYurut(): Promise<void> {
    let hata: YedekAlmaHatasi | null = 'bilinmeyen';
    try {
      const sonuc: YedekAlmaSonucu | undefined = await arkaUcAl()?.yedek.al('kopya-kapat');
      if (girdi.cikiliyorMu()) return;
      if (sonuc !== undefined && !sonuc.tamam) hata = sonuc.hata;
      else if (sonuc !== undefined && sonuc.kopya !== 'tamam') hata = 'klasor-yok';
      else if (sonuc !== undefined) {
        cekirdek.kopyayiKapaliYaz(girdi.simdi());
        hata = null;
      }
    } catch {
      gunluk.hata('kopya-kapatma', undefined, { durum: 'hata' });
    }
    if (hata !== null) {
      gunluk.uyari('kopya-kapatma', { durum: 'olmadi', hata });
      evre = { tur: 'kapatiliyor', hata };
      return;
    }
    gunluk.bilgi('kopya-kapatma', { durum: 'tamam' });
    await girdi.durdur().catch(() => false);
    kopyaKapali();
    evre = YOK;
  }

  async function kopyayiKapat(): Promise<KopyaKapatmaBaslangici> {
    if (evre.tur !== 'yok' || girdi.acilisDurumu().asama !== 'hazir' || !kilitAcikMi()) {
      return { basladi: false, neden: 'bilinmeyen' };
    }
    if ((arkaUcAl()?.yedek.durum().hedef ?? null) === null) return { basladi: false, neden: 'klasor-yok' };
    if (!(await evreyleGec({ tur: 'kapatiliyor', hata: null }))) return { basladi: false, neden: 'vazgecildi' };
    girdi.kilitle();
    void kapatmayiYurut();
    return { basladi: true };
  }

  function kapatmaYaniti(yanit: 'yinele' | 'vazgec'): void {
    if (evre.tur !== 'kapatiliyor' || evre.hata === null) return;
    if (yanit === 'vazgec') {
      evre = YOK;
      gunluk.bilgi('kopya-kapatma', { durum: 'vazgecildi' });
      return;
    }
    evre = { tur: 'kapatiliyor', hata: null };
    void kapatmayiYurut();
  }

  return {
    durum,
    mesgulMu,
    gec,
    listele,
    dosyaEkle,
    sina,
    baslat,
    cik,
    oncekiVeriyeDon,
    kopyayiKapat,
    kapatmaYaniti,
    kilitlendi: () => void sihirbazAl(),
    async hataDurumu(neden) {
      const bos = { asama: 'hata', neden, geriYuklenebilir: false, oncekiVeri: false } as const;
      // Veri kökünü başka bir süreç kullanırken veri klasörlerinin yeri değiştirilmez.
      const oncekiVeri = neden !== 'veri-koku-kullanimda' && (await cekirdek.oncekiVeriVarMi().catch(() => false));
      return { ...bos, geriYuklenebilir: geriYuklemeKurali(bos) !== null, oncekiVeri };
    },
    kopyaKapaliMi: kopyaKapali,
  };
}
