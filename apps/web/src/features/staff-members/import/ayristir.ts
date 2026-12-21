import { STAFF_IMPORT_ALANLAR, STAFF_IMPORT_SATIR_TAVAN } from '@shared/staff-import';
import type { StaffImportAlan } from '@shared/staff-import';
import { dosyayiTabloyaCevir, etiketAnahtari } from '../../children/import/ayristir';
import { STAFF_MEMBERS_METIN } from '../messages';
import type { AyristirmaSonucu, HamSatir, HucreDegeri } from './tipler';

// features/staff-members/import/ayristir.ts — G85-B (Dalga B, görev kartı
// adım 2). Excel/CSV dosyasını ham satırlara (`HamSatir[]`) çevirir; iş
// kuralı/doğrulama YOK (bkz. dogrula.ts) — yalnız dosya okunabilirliği,
// başlık eşlemesi ve hücre dönüşümü. Genel tablo okuyucu (`dosyayiTabloyaCevir`,
// hem xlsx hem CSV çözer) + başlık anahtarlama (`etiketAnahtari`)
// `features/children/import/ayristir.ts`ten (G64/G85-A) YENİDEN KULLANILIR —
// KOPYA DEĞİL, o dosya KAPSAM DIŞI, tek satırı bile değişmez. exceljs bu
// yüzden burada HİÇ import edilmez (yalnız sablon.ts'te, dinamik).

// STAFF_MEMBERS_METIN.iceAktar.sutunlar başlık metinlerinin etiketAnahtari'ndan
// StaffImportAlan'a eşlemesi — şablon üretimi (sablon.ts) ile AYNI 5 başlığı okur.
const BASLIK_ANAHTARLARI: Record<string, StaffImportAlan> = Object.fromEntries(
  STAFF_IMPORT_ALANLAR.map((alan) => [etiketAnahtari(STAFF_MEMBERS_METIN.iceAktar.sutunlar[alan]), alan]),
);

function tumuBosMu(hucreler: Partial<Record<StaffImportAlan, HucreDegeri>>): boolean {
  return STAFF_IMPORT_ALANLAR.every((alan) => {
    const v = hucreler[alan];
    return v === null || v === undefined || v === '';
  });
}

/**
 * `dosyayiTabloyaCevir`in (children/import/ayristir.ts) ÜSTÜNDE çalışır: 1.
 * satırı (başlık) 5 alanla eşler (`etiketAnahtari` + `BASLIK_ANAHTARLARI` —
 * xlsx VE csv için AYNI mekanizma), sonraki satırları `HamSatir[]`e çevirir
 * (alan-bazlı "tamamen boş" satırlar atlanır). `tavanSatir` varsayılanı
 * `STAFF_IMPORT_SATIR_TAVAN` (500) — bu sihirbazda PARTİ/2000'lik büyük dosya
 * tavanı YOK (görev kartı KAPSAM DIŞI kararı, G64/G85-A'nın AKSİNE).
 */
export async function dosyayiAyristir(
  file: File,
  tavanSatir: number = STAFF_IMPORT_SATIR_TAVAN,
): Promise<AyristirmaSonucu> {
  const tabloSonucu = await dosyayiTabloyaCevir(file, tavanSatir);
  if (!tabloSonucu.ok) {
    return { tur: 'hata', kod: tabloSonucu.kod };
  }

  const [baslikSatiri, ...veriSatirlari] = tabloSonucu.satirlar;

  const sutunAlanlari = new Map<number, StaffImportAlan>();
  baslikSatiri.forEach((deger, index) => {
    const anahtar = etiketAnahtari(deger === null || deger === undefined ? '' : String(deger));
    const alan = BASLIK_ANAHTARLARI[anahtar];
    if (alan) sutunAlanlari.set(index, alan);
  });

  const bulunanAlanlar = new Set(sutunAlanlari.values());
  const eksikAlanlar = STAFF_IMPORT_ALANLAR.filter((alan) => !bulunanAlanlar.has(alan));
  if (eksikAlanlar.length > 0) {
    return {
      tur: 'hata',
      kod: 'sutunEksik',
      eksikBasliklar: eksikAlanlar.map((alan) => STAFF_MEMBERS_METIN.iceAktar.sutunlar[alan]),
    };
  }

  const satirlar: HamSatir[] = [];
  veriSatirlari.forEach((satir, i) => {
    const excelSatirNo = i + 2; // başlık = satır 1, ilk veri satırı = 2
    const hucreler: Partial<Record<StaffImportAlan, HucreDegeri>> = {};
    sutunAlanlari.forEach((alan, index) => {
      const deger = satir[index];
      hucreler[alan] = deger === undefined ? null : deger;
    });
    if (tumuBosMu(hucreler)) return; // tamamen boş ara satır atlanır
    satirlar.push({ index: excelSatirNo, hucreler });
  });

  if (satirlar.length === 0) {
    return { tur: 'hata', kod: 'bos' };
  }

  return { tur: 'ok', satirlar };
}
