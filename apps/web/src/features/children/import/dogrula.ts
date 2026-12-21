import {
  ICE_AKTAR_HATA_KODLARI,
  IMPORT_GENDERS,
  IMPORT_RELATIONS,
  IMPORT_SATIR_TAVAN,
  dosyaIciMukerrerIndeksleri,
  importRowSchema,
  importRowToRpc,
  normalizeImportDate,
} from '@shared/children-import';
import type {
  IceAktarHataKodu,
  ImportAlan,
  ImportDenemeSonucu,
  ImportRowInput,
  ImportSatirKodu,
} from '@shared/children-import';
import { CHILDREN_METIN, formatTarih } from '../messages';
import { etiketAnahtari } from './ayristir';
import type { HamSatir, HucreDegeri, OnizlemeSatiri, SatirHatasi } from './tipler';

// features/children/import/dogrula.ts — G64 Dalga C (görev kartı C3). Ham
// satırları (`HamSatir[]`, ayristir.ts) istemci tarafında doğrular ve
// önizleme satırlarına (`OnizlemeSatiri[]`) çevirir; ayrıca sunucunun
// deneme (dry_run) sonucunu bu satırlarla birleştirir. Etiket→değer
// haritaları CHILDREN_METIN.iceAktar.degerler'den TERS çevrilir (metin UI'ya
// aittir — @shared/children-import şemada YOK, spec §5).

export interface IceAktarOzeti {
  toplam: number;
  hazir: number;
  hatali: number;
  zatenKayitli: number;
}
// G88-B (K3) — 'aidat_vade_gerekli' eklendi: aidat planı atanan bir satır
// varsa ve ilk vade tarihi henüz seçilmediyse yazma kilitlenir (use-ice-
// aktar.ts:planliSatirVar).
export type IceAktarKilitSebebi = 'hatali' | 'bos' | 'aidat_vade_gerekli';

// ── Etiket → değer haritaları (ters çevrilmiş, etiketAnahtari ile) ─────────
const CINSIYET_ETIKETLERI: Record<string, string> = Object.fromEntries(
  IMPORT_GENDERS.map((g) => [etiketAnahtari(CHILDREN_METIN.iceAktar.degerler.cinsiyet[g]), g]),
);
const YAKINLIK_ETIKETLERI: Record<string, string> = Object.fromEntries(
  IMPORT_RELATIONS.map((r) => [etiketAnahtari(CHILDREN_METIN.iceAktar.degerler.yakinlik[r]), r]),
);
const EVET_ANAHTARI = etiketAnahtari(CHILDREN_METIN.iceAktar.degerler.evet);
const HAYIR_ANAHTARI = etiketAnahtari(CHILDREN_METIN.iceAktar.degerler.hayir);
// K1 — 'Vasi' CHILDREN_METIN.iceAktar.degerler.yakinlik'te BİLEREK YOK (vasi
// mahkeme kararıyla çocuk formundan eklenir); burada yalnız TANIMA amacıyla.
const VASI_ANAHTARI = 'vasi';

function metneCevir(deger: HucreDegeri | undefined): string {
  if (deger === null || deger === undefined) return '';
  if (deger instanceof Date) return '';
  return String(deger).trim();
}

// Tarih dışı bir hücrede yanlışlıkla Date değeri varsa bile kullanıcıya
// gösterilecek bir şey üretir (ozet.dogumTarihi'nin geçersiz-tarih dalı için).
function hamGoster(deger: HucreDegeri | undefined): string {
  if (deger === null || deger === undefined) return '';
  if (deger instanceof Date) {
    const g = String(deger.getDate()).padStart(2, '0');
    const a = String(deger.getMonth() + 1).padStart(2, '0');
    return `${g}.${a}.${deger.getFullYear()}`;
  }
  return String(deger).trim();
}

// Cinsiyet: boş → 'unspecified' (spec §2: "boş (= Belirtilmemiş)"); tanınmayan
// etiket → ham metin AYNEN (importRowSchema'nın z.enum(...,'cinsiyetTanimsiz')
// mesajı bu durumda kendiliğinden üretilir — kod burada TEKRAR edilmez).
function cinsiyetKoduCoz(hamMetin: string): string {
  if (hamMetin === '') return 'unspecified';
  const anahtar = etiketAnahtari(hamMetin);
  return CINSIYET_ETIKETLERI[anahtar] ?? hamMetin;
}

// Yakınlık: 'Vasi' → literal 'vasi' (şemanın superRefine'ı bunu 'veliVasi'
// koduna çevirir — K1); tanınmayan → ham metin AYNEN (şema 'veliYakinlik'
// üretir). Kod burada TEKRAR EDİLMEZ (children-import.ts'in kendi mantığı).
function yakinlikKoduCoz(hamMetin: string): string {
  const anahtar = etiketAnahtari(hamMetin);
  if (anahtar === VASI_ANAHTARI) return 'vasi';
  return YAKINLIK_ETIKETLERI[anahtar] ?? hamMetin;
}

// Evet/Hayır: boş → Evet (spec §2); tanınmayan → ham metni AYNEN döner —
// importRowSchema'nın `isLegalRepresentative: z.boolean()` alanı özel
// mesajsız olduğundan (tip hatası üretir), issueToKod bunu 'alan tipine
// göre' 'evetHayirTanimsiz'e çevirir (aşağıda).
function evetHayirCoz(hamMetin: string): boolean | string {
  if (hamMetin === '') return true;
  const anahtar = etiketAnahtari(hamMetin);
  if (anahtar === EVET_ANAHTARI) return true;
  if (anahtar === HAYIR_ANAHTARI) return false;
  return hamMetin;
}

interface VeliAlanlari {
  ad: ImportAlan;
  tel: ImportAlan;
  eposta: ImportAlan;
  yakinlik: ImportAlan;
  yasalTemsilci: ImportAlan;
}
const VELI_ALANLARI: Record<1 | 2, VeliAlanlari> = {
  1: { ad: 'veli1AdSoyad', tel: 'veli1Telefon', eposta: 'veli1Eposta', yakinlik: 'veli1Yakinlik', yasalTemsilci: 'veli1YasalTemsilci' },
  2: { ad: 'veli2AdSoyad', tel: 'veli2Telefon', eposta: 'veli2Eposta', yakinlik: 'veli2Yakinlik', yasalTemsilci: 'veli2YasalTemsilci' },
};

function veliAdayiOlustur(h: Partial<Record<ImportAlan, HucreDegeri>>, n: 1 | 2) {
  const alan = VELI_ALANLARI[n];
  return {
    fullName: metneCevir(h[alan.ad]),
    phone: metneCevir(h[alan.tel]),
    email: metneCevir(h[alan.eposta]),
    relation: yakinlikKoduCoz(metneCevir(h[alan.yakinlik])),
    isLegalRepresentative: evetHayirCoz(metneCevir(h[alan.yasalTemsilci])),
  };
}

// Veli 2'nin üç ZORUNLU alanı (ad, telefon, yakınlık — e-posta ve yasal
// temsilci hariç, spec §2): hiçbiri dolu değilse veli 2 yok;
// TAMAMI doluysa geçerli aday; bir kısmı doluysa 'veli2Eksik' hatası.
function veli2Doluluk(h: Partial<Record<ImportAlan, HucreDegeri>>): 'bos' | 'tam' | 'kismi' {
  const zorunlu: ImportAlan[] = ['veli2AdSoyad', 'veli2Telefon', 'veli2Yakinlik'];
  const doluSayisi = zorunlu.filter((alan) => metneCevir(h[alan]) !== '').length;
  if (doluSayisi === 0) return 'bos';
  if (doluSayisi === zorunlu.length) return 'tam';
  return 'kismi';
}

// zod issue `path`'ini SatirHatasi.alan'a çevirir — task kartı C3 adım (e)
// haritasıyla BİREBİR.
function pathToAlan(path: readonly (string | number | symbol)[]): ImportAlan | 'genel' {
  const [ilk, ikinci, ucuncu] = path;
  if (ilk === 'firstName') return 'ad';
  if (ilk === 'lastName') return 'soyad';
  if (ilk === 'birthDate') return 'dogumTarihi';
  if (ilk === 'gender') return 'cinsiyet';
  if (ilk === 'classRef') return 'sinif';
  if (ilk === 'primaryGuardian') return 'birincilVeli';
  // G88-B (K1) — importRowSchema'nın servis/aidatPlani alanları (80 karakter
  // biçim sınırı) zod issue path'i BUNLARI AYNEN taşır.
  if (ilk === 'servis') return 'servis';
  if (ilk === 'aidatPlani') return 'aidatPlani';
  if (ilk === 'guardians') {
    if (typeof ikinci !== 'number') return 'genel'; // ör. yasalTemsilciYok (path: ['guardians'])
    const n: 1 | 2 = ikinci === 0 ? 1 : 2;
    if (ucuncu === 'fullName') return VELI_ALANLARI[n].ad;
    if (ucuncu === 'phone') return VELI_ALANLARI[n].tel;
    if (ucuncu === 'email') return VELI_ALANLARI[n].eposta;
    if (ucuncu === 'relation') return VELI_ALANLARI[n].yakinlik;
    if (ucuncu === 'isLegalRepresentative') return VELI_ALANLARI[n].yasalTemsilci;
    return 'genel';
  }
  return 'genel';
}

// zod mesajı KOD'sa (importRowSchema'nın hemen hemen tüm alanları özel
// mesaj=kod ile yazılmıştır) aynen kullanılır; DEĞİLSE (yalnız
// isLegalRepresentative'in z.boolean() tip hatası gibi özel mesajsız
// durumlarda görülür) alan tipine göre bilinen bir yedek koda düşer.
function issueToKod(mesaj: string, alan: ImportAlan | 'genel'): IceAktarHataKodu | ImportSatirKodu {
  if ((ICE_AKTAR_HATA_KODLARI as readonly string[]).includes(mesaj)) {
    return mesaj as IceAktarHataKodu;
  }
  if (alan === 'veli1YasalTemsilci' || alan === 'veli2YasalTemsilci') return 'evetHayirTanimsiz';
  if (alan === 'cinsiyet') return 'cinsiyetTanimsiz';
  if (alan === 'dogumTarihi') return 'dogumTarihiGecersiz';
  if (alan === 'birincilVeli') return 'birincilGecersiz';
  if (alan === 'veli1Yakinlik' || alan === 'veli2Yakinlik') return 'veliYakinlik';
  return 'gecersiz_girdi';
}

function satirDogrula(satir: HamSatir): OnizlemeSatiri {
  const h = satir.hucreler;
  const adHam = metneCevir(h.ad);
  const soyadHam = metneCevir(h.soyad);
  const sinifHam = metneCevir(h.sinif);
  const dogumTarihiKodu = normalizeImportDate(h.dogumTarihi);

  const veli1 = veliAdayiOlustur(h, 1);
  const veli2Durum = veli2Doluluk(h);
  const guardians: ReturnType<typeof veliAdayiOlustur>[] = [veli1];
  const manuelHatalar: SatirHatasi[] = [];
  if (veli2Durum === 'tam') {
    guardians.push(veliAdayiOlustur(h, 2));
  } else if (veli2Durum === 'kismi') {
    manuelHatalar.push({ alan: 'veli2AdSoyad', kod: 'veli2Eksik' });
  }

  const birincilVeliHam = metneCevir(h.birincilVeli);
  const primaryGuardian = birincilVeliHam === '' ? 1 : Number(birincilVeliHam);
  // G88-B (K1) — servis/aidatPlani opsiyonel: boş hücre → undefined (importRowSchema
  // alanı `.optional()`, class_ref İLE AYNI "boş dize → undefined" kalıbı).
  const servisHam = metneCevir(h.servis);
  const aidatPlaniHam = metneCevir(h.aidatPlani);

  const aday = {
    index: satir.index,
    firstName: adHam,
    lastName: soyadHam,
    birthDate: dogumTarihiKodu ?? '',
    gender: cinsiyetKoduCoz(metneCevir(h.cinsiyet)),
    classRef: sinifHam === '' ? undefined : sinifHam,
    guardians,
    primaryGuardian,
    servis: servisHam === '' ? undefined : servisHam,
    aidatPlani: aidatPlaniHam === '' ? undefined : aidatPlaniHam,
  };

  const parseSonucu = importRowSchema.safeParse(aday);
  const hatalar: SatirHatasi[] = [...manuelHatalar];
  if (!parseSonucu.success) {
    for (const issue of parseSonucu.error.issues) {
      const alan = pathToAlan(issue.path);
      hatalar.push({ alan, kod: issueToKod(issue.message, alan) });
    }
  }

  const ozet = {
    adSoyad: `${adHam} ${soyadHam}`.trim(),
    dogumTarihi: dogumTarihiKodu ? formatTarih(dogumTarihiKodu) : hamGoster(h.dogumTarihi),
    sinif: sinifHam,
    veli1: metneCevir(h.veli1AdSoyad),
    veli2: metneCevir(h.veli2AdSoyad),
    // G88-B (K1) — ham metinler (tipler.ts:OnizlemeSatiri.ozet OPSİYONEL).
    servis: servisHam,
    aidatPlani: aidatPlaniHam,
  };

  if (parseSonucu.success && hatalar.length === 0) {
    const girdi: ImportRowInput = parseSonucu.data;
    return { index: satir.index, ozet, durum: 'hazir', hatalar: [], girdi, rpc: importRowToRpc(girdi) };
  }
  return { index: satir.index, ozet, durum: 'hata', hatalar };
}

export function satirlariDogrula(ham: HamSatir[]): OnizlemeSatiri[] {
  const sonuclar = ham.map(satirDogrula);

  // Dosya içi mükerrer (K2 — sunucu aynı kontrolü parse edilmiş tarihle
  // yeniden koşar): aynı ad+soyad+doğum tarihi (normalize) iki ya da daha
  // fazla satırda görülüyorsa TÜMÜ hata alır — SONDA eklenir (task adım g).
  const anahtarAlanlari = ham.map((satir) => ({
    firstName: metneCevir(satir.hucreler.ad),
    lastName: metneCevir(satir.hucreler.soyad),
    birthDate: normalizeImportDate(satir.hucreler.dogumTarihi) ?? '',
  }));
  const mukerrerIndeksleri = dosyaIciMukerrerIndeksleri(anahtarAlanlari);

  return sonuclar.map((satir, i) => {
    if (!mukerrerIndeksleri.has(i)) return satir;
    return {
      index: satir.index,
      ozet: satir.ozet,
      durum: 'hata',
      hatalar: [...satir.hatalar, { alan: 'genel', kod: 'dosyaIciMukerrer' }],
    };
  });
}

const SINIF_SUNUCU_KODLARI = new Set(['sinif_bulunamadi', 'sinif_belirsiz', 'kampus_gerekli']);
// G88-B (K1) — servis/aidat sunucu kodlarının düştüğü alan (SINIF_SUNUCU_
// KODLARI İLE AYNI kalıp, ayrı kod → ayrı alan).
const SUNUCU_KOD_ALAN: Partial<Record<ImportSatirKodu, ImportAlan>> = {
  gecersiz_servis: 'servis',
  gecersiz_aidat_plani: 'aidatPlani',
};

/**
 * İstemci önizlemesini sunucunun deneme (`dry_run`) sonucuyla birleştirir.
 * Sunucuya HİÇ gitmemiş satırlar (istemci tarafında zaten hatalı olanlar)
 * AYNEN kalır.
 */
export function sunucuSonucunuBirlestir(satirlar: OnizlemeSatiri[], deneme: ImportDenemeSonucu): OnizlemeSatiri[] {
  const sunucuSatirlari = new Map(deneme.satirlar.map((s) => [s.index, s]));
  return satirlar.map((satir) => {
    const sunucu = sunucuSatirlari.get(satir.index);
    if (!sunucu) return satir;

    if (sunucu.durum === 'zaten_kayitli') {
      return { ...satir, durum: 'zaten_kayitli', hatalar: [] };
    }
    // G85-A (T1) — p.guncelle=true iken sunucu 'zaten_kayitli' yerine bu
    // durumu döner (satır silinmeyecek, GÜNCELLENECEK).
    if (sunucu.durum === 'guncellenecek') {
      return { ...satir, durum: 'guncellenecek', hatalar: [] };
    }
    if (sunucu.durum === 'hata') {
      const kod = sunucu.kod ?? 'gecersiz_girdi';
      const alan: ImportAlan | 'genel' = SINIF_SUNUCU_KODLARI.has(kod)
        ? 'sinif'
        : (SUNUCU_KOD_ALAN[kod] ?? 'genel');
      return { ...satir, durum: 'hata', hatalar: [{ alan, kod }] };
    }
    // durum 'yeni' — istemci zaten 'hazir'; sunucu uyarısı varsa taşınır.
    const uyari = sunucu.uyari ? { kod: sunucu.uyari, mevcutAd: sunucu.mevcut_veli_adi ?? '' } : satir.uyari;
    return { ...satir, uyari };
  });
}

// G85-A madde 0/a — BAĞLAYICI: IceAktarOzeti/ozetHesapla 4 alanlı KALIR (5.
// alan EKLENMEZ, tests/shared/children-import/dogrula.test.ts KAPSAM DIŞI bu
// dönüş şeklini `toEqual` ile TAM eşleşme bekliyor). 'guncellenecek' sayısı
// AYRI bir fonksiyonla (guncellenecekSayisi, aşağıda) hesaplanır — hook bunu
// KENDİ dönüş alanına (guncellenecek: number) koyar, ozet'in İÇİNE değil.
export function ozetHesapla(satirlar: OnizlemeSatiri[]): IceAktarOzeti {
  let hazir = 0;
  let hatali = 0;
  let zatenKayitli = 0;
  for (const satir of satirlar) {
    if (satir.durum === 'hazir') hazir += 1;
    else if (satir.durum === 'hata') hatali += 1;
    else if (satir.durum === 'zaten_kayitli') zatenKayitli += 1;
  }
  return { toplam: satirlar.length, hazir, hatali, zatenKayitli };
}

/** 'guncellenecek' durumundaki satır sayısı (ozetHesapla'nın DIŞINDA — yukarıdaki not). */
export function guncellenecekSayisi(satirlar: OnizlemeSatiri[]): number {
  return satirlar.filter((satir) => satir.durum === 'guncellenecek').length;
}

// `guncellenecek` OPSİYONEL, varsayılan 0 — tek argümanlı çağıranın davranışı
// BİREBİR aynı kalır (`ozet.hazir + 0 === 0` ⟺ `ozet.hazir === 0`). G88-B —
// `vadeGerekli` OPSİYONEL, varsayılan false. Sıra BAĞLAYICI: hatalı → boş →
// aidat_vade_gerekli (görev kartı adım 5-e).
export function iceAktarKilidi(
  ozet: IceAktarOzeti,
  guncellenecek: number = 0,
  vadeGerekli: boolean = false,
): IceAktarKilitSebebi | null {
  if (ozet.hatali > 0) return 'hatali';
  if (ozet.hazir + guncellenecek === 0) return 'bos';
  if (vadeGerekli) return 'aidat_vade_gerekli';
  return null;
}

/**
 * Geçerli (rpc'li) satırları `IMPORT_SATIR_TAVAN` (500) boyutunda partilere
 * böler — sıra KORUNUR, boş girdi → `[]` (G85-A, T3). Hem önizleme (dry_run
 * her parti için ayrı) hem yazma (partiler sırayla, ilk hatada durur) BUNU
 * kullanır — bkz. use-ice-aktar.ts.
 */
export function partileriOlustur(satirlar: OnizlemeSatiri[]): OnizlemeSatiri[][] {
  if (satirlar.length === 0) return [];
  const partiler: OnizlemeSatiri[][] = [];
  for (let i = 0; i < satirlar.length; i += IMPORT_SATIR_TAVAN) {
    partiler.push(satirlar.slice(i, i + IMPORT_SATIR_TAVAN));
  }
  return partiler;
}
