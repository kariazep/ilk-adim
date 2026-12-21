import { staffImportRowSchema, staffImportRowToRpc, dosyaIciMukerrerIndeksleri } from '@shared/staff-import';
import type { StaffImportAlan, StaffImportDenemeSonucu, StaffImportHataKodu, StaffImportRowInput } from '@shared/staff-import';
import { personelRolEtiket, vardiyaEtiket } from '../messages';
import type { HamSatir, HucreDegeri, OnizlemeSatiri, SatirHatasi } from './tipler';

// features/staff-members/import/dogrula.ts — G85-B (Dalga B, görev kartı
// adım 3). Ham satırları (`HamSatir[]`, ayristir.ts) istemci tarafında
// doğrular ve önizleme satırlarına (`OnizlemeSatiri[]`) çevirir; ayrıca
// sunucunun deneme (dry_run) sonucunu bu satırlarla birleştirir.
// `staffImportRowSchema` (@shared/staff-import, Sonnet-A) hücre METİNLERİNİ
// doğrudan kabul eder (rol/vardiya etiket-ya-da-slug-ya-da-boş) ve issue.
// message'ı bir `StaffImportHataKodu` dizesi olarak üretir — children/import/
// dogrula.ts'teki cinsiyetKoduCoz/yakinlikKoduCoz gibi bir ÖN-ÇÖZÜMLEME
// AŞAMASI burada YOK (arayüz notu: "hücreleri metne çevirir,
// staffImportRowSchema.safeParse").

export interface IceAktarOzeti {
  toplam: number;
  hazir: number;
  hatali: number;
  zatenKayitli: number;
}
export type IceAktarKilitSebebi = 'hatali' | 'bos';

function metneCevir(deger: HucreDegeri | undefined): string {
  if (deger === null || deger === undefined) return '';
  if (deger instanceof Date) return '';
  return String(deger).trim();
}

// zod issue `path`'i doğrudan StaffImportAlan alan adlarıyla (adSoyad/rol/
// telefon/eposta/vardiya) örtüşür — @shared/staff-import'un StaffImportRowInput
// anahtarları BUNLAR (children'daki firstName→ad gibi bir çeviri katmanı YOK).
const ALAN_KUMESI = new Set<string>(['adSoyad', 'rol', 'telefon', 'eposta', 'vardiya']);
function pathToAlan(path: readonly (string | number | symbol)[]): StaffImportAlan | 'genel' {
  const [ilk] = path;
  if (typeof ilk === 'string' && ALAN_KUMESI.has(ilk)) return ilk as StaffImportAlan;
  return 'genel';
}

function satirDogrula(satir: HamSatir): OnizlemeSatiri {
  const h = satir.hucreler;
  const adSoyadHam = metneCevir(h.adSoyad);
  const rolHam = metneCevir(h.rol);
  const telefonHam = metneCevir(h.telefon);
  const epostaHam = metneCevir(h.eposta);
  const vardiyaHam = metneCevir(h.vardiya);

  const aday = { adSoyad: adSoyadHam, rol: rolHam, telefon: telefonHam, eposta: epostaHam, vardiya: vardiyaHam };
  const parseSonucu = staffImportRowSchema.safeParse(aday);

  const hatalar: SatirHatasi[] = [];
  if (!parseSonucu.success) {
    for (const issue of parseSonucu.error.issues) {
      const alan = pathToAlan(issue.path);
      hatalar.push({ alan, kod: issue.message as StaffImportHataKodu });
    }
  }

  // Önizleme tablosunda telefon/eposta HER ZAMAN kullanıcının yazdığı ham
  // metindir (staffImportRowSchema'nın normalize ettiği — yalnız-rakam
  // telefon, küçük-harf eposta — çıktısı burada GÖSTERİLMEZ, yalnız
  // doğrulama/gövde için kullanılır); rol/vardiya ise parse başarılıysa
  // okunabilir Türkçe etikete çevrilir (kullanıcı "ogretmen" slug'ı yazmış
  // olsa bile önizlemede "Öğretmen" görür).
  const ozet = {
    adSoyad: adSoyadHam,
    rol: parseSonucu.success ? personelRolEtiket(parseSonucu.data.rol) : rolHam,
    telefon: telefonHam,
    eposta: epostaHam,
    vardiya: parseSonucu.success ? vardiyaEtiket(parseSonucu.data.vardiya) : vardiyaHam,
  };

  if (parseSonucu.success && hatalar.length === 0) {
    const girdi: StaffImportRowInput = parseSonucu.data;
    return { index: satir.index, ozet, durum: 'hazir', hatalar: [], girdi, rpc: staffImportRowToRpc(girdi) };
  }
  return { index: satir.index, ozet, durum: 'hata', hatalar };
}

export function satirlariDogrula(ham: HamSatir[]): OnizlemeSatiri[] {
  const sonuclar = ham.map(satirDogrula);

  // Dosya içi mükerrer (@shared/staff-import:dosyaIciMukerrerIndeksleri —
  // aynı ad+telefon YA DA aynı ad+eposta iki ya da daha fazla satırda
  // görülüyorsa TÜMÜ hata alır — SONDA eklenir, children'daki AYNI kalıp).
  // Telefon/eposta parse BAŞARILIYSA şemanın normalize ettiği (yalnız-rakam
  // telefon, küçük-harf eposta) değerle karşılaştırılır — sunucunun kapı
  // 6'sı da (import_staff SQL'i) AYNI normalize biçimle karşılaştırır;
  // istemci ön-kontrolü sunucuyla AYNI biçimsel farklılıkları (ör. "0500 000
  // 00 01" ile "05000000001") mükerrer sayabilsin diye. Parse BAŞARISIZSA
  // (telefon/eposta biçimi zaten geçersiz) ham metin kullanılır — o satır
  // her hâlükârda 'hata' durumundadır.
  const anahtarAlanlari = ham.map((satir, i) => {
    const girdi = sonuclar[i].girdi;
    return {
      adSoyad: metneCevir(satir.hucreler.adSoyad),
      telefon: girdi ? girdi.telefon : metneCevir(satir.hucreler.telefon),
      eposta: girdi ? girdi.eposta : metneCevir(satir.hucreler.eposta),
    };
  });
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

/**
 * İstemci önizlemesini sunucunun deneme (`dry_run`) sonucuyla birleştirir.
 * Sunucuya HİÇ gitmemiş satırlar (istemci tarafında zaten hatalı olanlar)
 * AYNEN kalır. Sunucunun 1-tabanlı `satir` ordinality'si dosyadaki Excel/CSV
 * satır numarasına DEĞİL, sunucuya GÖNDERİLEN (yalnız `rpc`'li/geçerli)
 * satırların SIRASINA karşılık gelir (görev kartı arayüz notu) — bu yüzden
 * eşleme dosya `index`'i ile DEĞİL, `rpc`'li satırlar arasındaki 1-tabanlı
 * sıra numarasıyla yapılır.
 */
export function sunucuSonucunuBirlestir(satirlar: OnizlemeSatiri[], deneme: StaffImportDenemeSonucu): OnizlemeSatiri[] {
  const sunucuSatirlari = new Map(deneme.satirlar.map((s) => [s.satir, s]));
  let sira = 0;
  return satirlar.map((satir) => {
    if (!satir.rpc) return satir;
    sira += 1;
    const sunucu = sunucuSatirlari.get(sira);
    if (!sunucu) return satir;

    if (sunucu.durum === 'zaten_kayitli') {
      return { ...satir, durum: 'zaten_kayitli', hatalar: [] };
    }
    if (sunucu.durum === 'hata') {
      const hatalar: SatirHatasi[] = sunucu.kod ? [{ alan: 'genel', kod: sunucu.kod }] : satir.hatalar;
      return { ...satir, durum: 'hata', hatalar };
    }
    // durum 'yeni' — istemci zaten 'hazir'.
    return satir;
  });
}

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

export function iceAktarKilidi(ozet: IceAktarOzeti): IceAktarKilitSebebi | null {
  if (ozet.hatali > 0) return 'hatali';
  if (ozet.hazir === 0) return 'bos';
  return null;
}
