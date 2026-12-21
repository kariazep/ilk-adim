import {
  IMPORT_ALANLAR,
  IMPORT_DOSYA_TAVAN_BYTE,
  IMPORT_SATIR_TAVAN,
} from '@shared/children-import';
import type { ImportAlan } from '@shared/children-import';
import { csvAyristir } from '@shared/csv';
import { CHILDREN_METIN } from '../messages';
import type { AyristirmaSonucu, DosyaHataKodu, HamSatir, HucreDegeri } from './tipler';

// features/children/import/ayristir.ts — G64 Dalga C (görev kartı C2) +
// G85-A (T2 CSV, T3 dosya tavanı). Excel/CSV dosyasını ham satırlara
// (`HamSatir[]`) çevirir; iş kuralı/doğrulama YOK (bkz. dogrula.ts) — yalnız
// dosya okunabilirliği, başlık eşlemesi, hücre dönüşümü ve tavan kontrolleri.
// exceljs YALNIZ dinamik `await import('exceljs')` ile yüklenir (sablon.ts'teki
// AYNI CJS/ESM gerekçesi — paket CommonJS).
async function workbookOlusturucuYukle() {
  const mod = await import('exceljs');
  const kok = (mod as unknown as { default?: typeof mod }).default ?? mod;
  return kok.Workbook;
}

// Türkçe karakterleri ASCII karşılıklarına indirger — hem başlık hem değer
// (Kız/Erkek/Anne/… gibi etiket) eşlemesinde kullanılır (dogrula.ts da bunu
// içe aktarır, kopyalanmaz).
const TR_HARF_DONUSUMU: Record<string, string> = {
  ı: 'i',
  ş: 's',
  ç: 'c',
  ğ: 'g',
  ö: 'o',
  ü: 'u',
  â: 'a',
};

/**
 * `trim` + Türkçe küçültme (`toLocaleLowerCase('tr')`) + Türkçe harf
 * sadeleştirme + çoklu boşluk tek — başlık ve değer karşılaştırmalarının TEK
 * doğru anahtarı (kullanıcı "  Ad ", "AD", "Ad" hepsini aynı sütuna yazabilir).
 */
export function etiketAnahtari(s: string): string {
  const kucuk = s.trim().toLocaleLowerCase('tr');
  const sadelesmis = kucuk.replace(/[ışçğöüâ]/g, (harf) => TR_HARF_DONUSUMU[harf] ?? harf);
  return sadelesmis.replace(/\s+/g, ' ');
}

// CHILDREN_METIN.iceAktar.sutunlar başlık metinlerinin etiketAnahtari'ndan
// ImportAlan'a eşlemesi — şablon üretimi (sablon.ts) ile AYNI 18 başlığı okur.
const BASLIK_ANAHTARLARI: Record<string, ImportAlan> = Object.fromEntries(
  IMPORT_ALANLAR.map((alan) => [etiketAnahtari(CHILDREN_METIN.iceAktar.sutunlar[alan]), alan]),
);

// G88-B (K1) — 'servis'/'aidatPlani' İKİ YENİ sütun İSTEĞE BAĞLIDIR: eski
// (16 sütunlu, bu ikisi olmayan) şablon dosyaları VE gerçek pencere testinin
// sabit başlık listesi bu iki başlık OLMADAN çalışmaya devam etmeli; `sutunEksik` hatası bu
// yüzden YALNIZ kalan 16 ZORUNLU alan için üretilir (aşağıda `eksikAlanlar`).
const IMPORT_OPSIYONEL_ALANLAR: readonly ImportAlan[] = ['servis', 'aidatPlani'];

/**
 * Bir Excel hücre değerini (`cell.value`) `HucreDegeri`'ye çözer: `Date` aynen,
 * formül `{result}` → sonuç (özyinelemeli), zengin metin `{richText}` →
 * birleşik metin, hyperlink `{text}` → metin, sayı aynen, null/undefined →
 * null, diğer her şey → `String(v)`.
 */
function hucreDegeriCoz(deger: unknown): HucreDegeri {
  if (deger === null || deger === undefined) return null;
  if (deger instanceof Date) return deger;
  if (typeof deger === 'number') return deger;
  if (typeof deger === 'object') {
    const nesne = deger as Record<string, unknown>;
    if ('result' in nesne) return hucreDegeriCoz(nesne.result);
    if ('richText' in nesne && Array.isArray(nesne.richText)) {
      return (nesne.richText as { text?: unknown }[]).map((p) => (p.text === undefined ? '' : String(p.text))).join('');
    }
    if ('text' in nesne) return String(nesne.text);
    return null; // tanınmayan obje şekli (ör. hücre hatası) — güvenli varsayılan
  }
  return String(deger);
}

function tumuBosMu(hucreler: Partial<Record<ImportAlan, HucreDegeri>>): boolean {
  return IMPORT_ALANLAR.every((alan) => {
    const v = hucreler[alan];
    return v === null || v === undefined || v === '';
  });
}

// G85-A (T2) — .csv uzantısı ya da tarayıcının verdiği MIME tipi 'text/csv'
// olan dosyalar CSV dalına girer; geri kalan HER ŞEY (uzantısız, .xlsx, …)
// xlsx dalına düşer (mevcut davranış AYNEN — ayristir-chunk.test.ts'in
// '.xlsx' uzantılı bozuk baytlarla 'okunamadi' beklentisi bu yüzden bozulmaz).
function csvDosyasiMi(file: File): boolean {
  return file.name.toLocaleLowerCase('tr').endsWith('.csv') || file.type === 'text/csv';
}

/**
 * Genel tablo okuyucu (G85-A, T2/T3) — bir Excel (.xlsx) ya da CSV dosyasını
 * ham hücre tablosuna (`HucreDegeri[][]`, 1. satır = başlıklar) çevirir. İş/
 * alan bilgisi TAŞIMAZ (bu yüzden Dalga B'nin personel içe aktarma sihirbazı
 * da BUNU yeniden kullanabilir — arayüz notu). Dönüş tipi bilinçli olarak
 * `string[][]` DEĞİL `HucreDegeri[][]`dir: xlsx tarafında Date/sayı/formül
 * hücrelerinin (`hucreDegeriCoz`) zengin tipini KORUR — CSV'nin ürettiği
 * `string[][]` bu daha geniş tipe (TS dizi kovaryansıyla) sorunsuz atanır,
 * ama tersi (Date'i stringe indirgemek) kapsam dışı ayristir.test.ts'in
 * "tarih hücresi Date instance olarak okunur" beklentisini KIRARDI — bu
 * yüzden `normalizeImportDate`in Date/sayı/metin üç girdi tipini de kabul
 * etmesi bilerek KORUNDU (dogrula.ts:normalizeImportDate çağrısı DEĞİŞMEDİ).
 */
export async function dosyayiTabloyaCevir(
  file: File,
  tavanSatir: number = IMPORT_SATIR_TAVAN,
): Promise<{ ok: true; satirlar: HucreDegeri[][] } | { ok: false; kod: DosyaHataKodu }> {
  if (file.size > IMPORT_DOSYA_TAVAN_BYTE) {
    return { ok: false, kod: 'tavanBoyut' };
  }

  let tablo: HucreDegeri[][];

  if (csvDosyasiMi(file)) {
    let metin: string;
    try {
      metin = await file.text();
    } catch {
      return { ok: false, kod: 'okunamadi' };
    }
    // U+FFFD (REPLACEMENT CHARACTER) — tarayıcının `TextDecoder`'ı çözemediği
    // baytları bununla değiştirir; varlığı kodlama sorununun işaretidir.
    if (metin.includes('�')) {
      return { ok: false, kod: 'okunamadi' };
    }
    tablo = csvAyristir(metin);
  } else {
    // D2-b (G64 Dalga D) AYNEN korunur — `workbookOlusturucuYukle()`
    // (dinamik `import('exceljs')`) ile `workbook.xlsx.load(...)` AYNI
    // try/catch'te: chunk yükleme başarısız olursa (ör. ağ/derleme hatası)
    // reddedilen promise yakalanmadan yukarı kaçmaz — ikisi de "dosya
    // okunamadı" ile aynı sonuca (`okunamadi`) düşer.
    let workbook: InstanceType<Awaited<ReturnType<typeof workbookOlusturucuYukle>>>;
    try {
      const WorkbookCtor = await workbookOlusturucuYukle();
      workbook = new WorkbookCtor();
      await workbook.xlsx.load(await file.arrayBuffer());
    } catch {
      return { ok: false, kod: 'okunamadi' };
    }

    const sayfa = workbook.worksheets[0];
    if (!sayfa) {
      return { ok: false, kod: 'okunamadi' };
    }

    // `includeEmpty: true` (satır düzeyinde) BİLİNÇLİ: tamamen boş bir ARA
    // satır (ör. sayfa.addRow([])) tabloya BOŞ bir satır ([]) olarak girer —
    // bu, dosyayiAyristir'in "tamamen boş ara satır atlanır (indeksler
    // korunur)" davranışını (ayristir.test.ts, KAPSAM DIŞI) korumak için
    // ZORUNLU: tablo satırları Excel satır numaralarıyla POZİSYONEL olarak
    // birebir kalmalı (atlanan bir satır tabloda da atlansaydı, ondan
    // SONRAKİ satırların Excel satır numarası kayardı).
    tablo = [];
    sayfa.eachRow({ includeEmpty: true }, (row) => {
      const hucreHaritasi = new Map<number, HucreDegeri>();
      let maxKolon = 0;
      row.eachCell({ includeEmpty: false }, (cell, colNumber) => {
        hucreHaritasi.set(colNumber, hucreDegeriCoz(cell.value));
        if (colNumber > maxKolon) maxKolon = colNumber;
      });
      const satir: HucreDegeri[] = [];
      for (let col = 1; col <= maxKolon; col += 1) {
        satir.push(hucreHaritasi.get(col) ?? null);
      }
      tablo.push(satir);
    });
  }

  const [, ...veriSatirlari] = tablo;
  if (veriSatirlari.length > tavanSatir) {
    return { ok: false, kod: 'tavanSatir' };
  }
  if (tablo.length === 0 || veriSatirlari.length === 0) {
    return { ok: false, kod: 'bos' };
  }

  return { ok: true, satirlar: tablo };
}

/**
 * `dosyayiTabloyaCevir`in ÜSTÜNDE çalışır: 1. satırı (başlık) 18 alanla
 * eşler (`etiketAnahtari` + `BASLIK_ANAHTARLARI` — xlsx VE csv için AYNI
 * mekanizma, K2; iki alan — servis/aidatPlani — İSTEĞE BAĞLIDIR, G88-B),
 * sonraki satırları `HamSatir[]`e çevirir (alan-bazlı
 * "tamamen boş" satırlar atlanır — dosyayiTabloyaCevir'in RAW satır sayısı
 * tavanı bundan BAĞIMSIZ, önceden uygulanır). `tavanSatir` PARAMETRELİ:
 * varsayılanı `IMPORT_SATIR_TAVAN` (500, Dalga B personel sihirbazının
 * kullanacağı değer) — öğrenci sihirbazı (use-ice-aktar.ts:dosyaSec)
 * `IMPORT_DOSYA_SATIR_TAVAN` (2000) ile AÇIKÇA çağırır (K3/madde 0-e).
 */
export async function dosyayiAyristir(
  file: File,
  tavanSatir: number = IMPORT_SATIR_TAVAN,
): Promise<AyristirmaSonucu> {
  const tabloSonucu = await dosyayiTabloyaCevir(file, tavanSatir);
  if (!tabloSonucu.ok) {
    return { tur: 'hata', kod: tabloSonucu.kod };
  }

  const [baslikSatiri, ...veriSatirlari] = tabloSonucu.satirlar;

  const sutunAlanlari = new Map<number, ImportAlan>();
  baslikSatiri.forEach((deger, index) => {
    const anahtar = etiketAnahtari(deger === null || deger === undefined ? '' : String(deger));
    const alan = BASLIK_ANAHTARLARI[anahtar];
    if (alan) sutunAlanlari.set(index, alan);
  });

  const bulunanAlanlar = new Set(sutunAlanlari.values());
  // G88-B — opsiyonel alanlar (servis/aidatPlani) eksik olsa da 'sutunEksik'
  // ÜRETİLMEZ (üstteki IMPORT_OPSIYONEL_ALANLAR yorumu); başlığı yoksa
  // aşağıdaki hucreler[alan] hiç doldurulmaz (undefined kalır).
  const eksikAlanlar = IMPORT_ALANLAR.filter(
    (alan) => !bulunanAlanlar.has(alan) && !IMPORT_OPSIYONEL_ALANLAR.includes(alan),
  );
  if (eksikAlanlar.length > 0) {
    return {
      tur: 'hata',
      kod: 'sutunEksik',
      eksikBasliklar: eksikAlanlar.map((alan) => CHILDREN_METIN.iceAktar.sutunlar[alan]),
    };
  }

  const satirlar: HamSatir[] = [];
  veriSatirlari.forEach((satir, i) => {
    const excelSatirNo = i + 2; // başlık = satır 1, ilk veri satırı = 2
    const hucreler: Partial<Record<ImportAlan, HucreDegeri>> = {};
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
