// Tanılama ayıklaması (Y7-5 kartı A2, G1, K-Y7-25 (a)): günlük satırı izin listesiyle süzülür. Tanınmayan her değer
// atılır; "yasak kalıpları sil" tek başına kullanılmaz (ad-soyad kalıpla yakalanamaz). Saf işlevlerdir.
//   - `satiriAyikla`: tek günlük satırı → `<z> <d> <o> anahtar=değer …` ya da (satır atılırsa) `null`;
//   - `sonSuzgec`: bütün metne son süzgeç (veritabanı sırları, e-posta, `eyJ…` belirteci, 11+ rakam dizisi).
// Hata iletisi (`mesaj`) pakete hiç girmez; hata nesnesinden yalnız ad, kod ve yığının dosya adı + satırı geçer.
import { maskele, type VeritabaniSirlari } from '../vt-sirlari.ts';
import { SESSIZ_ISLER } from '../zamanlayici/isler.ts';

const CIKARILDI = '[çıkarıldı]';
const SAYI = '[sayı]';

// Dize değeri geçebilen anahtarlar: `apps/desktop/src` içindeki günlük çağrılarının envanterinden (P1 raporundaki
// tablo). Serbest metin, yol, köken ve kişi / okul adı taşıyabilen hiçbir anahtar burada değildir (`ad` dahil).
export const DIZE_IZINLI_ANAHTARLAR: ReadonlySet<string> = new Set([
  'adim',
  'asama',
  'duzey',
  'durum',
  'hata',
  'is',
  'izin',
  'kanal',
  'kaynak',
  'kod',
  'kova',
  'kurulum',
  'neden',
  'olay',
  'onek',
  'parca',
  'program',
  'sema',
  'secim',
  'surum',
  'tur',
  'uzanti',
]);

// Uzun kimlik kuralına (20+ karakter) takılan bilinen adlar (Y8-1 kartı G6): kapalı listedir ve yalnız kendi anahtarında
// geçer. Program listesi `supabase/functions` altındaki adı 20+ karakter olan klasörlerdir (bekçi: TA-13).
export const UZUN_PROGRAM_ADLARI: ReadonlySet<string> = new Set([
  'manage-bulletin-photos',
  'manage-child-documents',
  'manage-driver-documents',
  'manage-payment-receipts',
  'manage-attendance-alerts',
  'manage-finance-documents',
  'manage-guardian-documents',
]);
const UZUN_ADLAR: ReadonlyMap<string, ReadonlySet<string>> = new Map([
  ['is', new Set<string>(SESSIZ_ISLER.map((is) => is.ad))],
  ['program', UZUN_PROGRAM_ADLARI],
]);
// `ad` izinli anahtar değildir; bu anahtarda yalnız hata türü (`SurecHatasi`, `TypeError`, `Error`) geçer.
const HATA_TURU = /^(?:[A-Z][A-Za-z]{0,40})?(?:Hatasi|Error)$/;

const DUZEYLER = new Set(['bilgi', 'uyari', 'hata']);
const OLAY_DESENI = /^[a-z0-9-]{1,40}$/;
const ZAMAN_DESENI = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/;
const ANAHTAR_DESENI = /^[A-Za-z][A-Za-z0-9]{0,30}$/;
const DIZE_DESENI = /^[A-Za-z0-9_.:/-]+$/;
const UZUN_KIMLIK = /[A-Za-z0-9_-]{20,}/;
const UZUN_RAKAM = /\d{11,}/;
const AZAMI_DIZE = 64;
const SAYI_SINIRI = 10_000_000_000;
const HATA_ADI = /^[A-Za-z]{1,40}$/;
const HATA_KODU = /^[A-Z0-9_]{1,24}$/;
const CERCEVE = /([^\\/\s()]+):(\d+):\d+\)?$/;
const DOSYA_ADI = /^[A-Za-z0-9_.-]+\.(ts|js|cjs|mjs|cts)$/;
const AZAMI_CERCEVE = 5;

function nesneMi(deger: unknown): deger is Record<string, unknown> {
  return deger !== null && typeof deger === 'object' && !Array.isArray(deger);
}

function dizeGecerMi(anahtar: string, deger: string): boolean {
  if (anahtar === 'ad') return HATA_TURU.test(deger);
  if (UZUN_ADLAR.get(anahtar)?.has(deger) === true) return true;
  return (
    DIZE_IZINLI_ANAHTARLAR.has(anahtar) &&
    deger.length <= AZAMI_DIZE &&
    DIZE_DESENI.test(deger) &&
    !UZUN_KIMLIK.test(deger) &&
    !UZUN_RAKAM.test(deger)
  );
}

// Yığının `at …` satırlarından en çok beş `dosyaAdı:satır` (klasör yolu atılır).
function yiginOzeti(yigin: string): string {
  const cerceveler: string[] = [];
  for (const satir of yigin.split('\n')) {
    const temiz = satir.trim();
    if (!temiz.startsWith('at ')) continue;
    const eslesme = CERCEVE.exec(temiz);
    if (eslesme === null || !DOSYA_ADI.test(eslesme[1])) continue;
    cerceveler.push(`${eslesme[1]}:${eslesme[2]}`);
    if (cerceveler.length === AZAMI_CERCEVE) break;
  }
  return cerceveler.join(',');
}

function hataNesnesi(anahtar: string, hata: Record<string, unknown>): string[] {
  const parcalar: string[] = [];
  if ('ad' in hata) {
    parcalar.push(`${anahtar}.ad=${typeof hata.ad === 'string' && HATA_ADI.test(hata.ad) ? hata.ad : CIKARILDI}`);
  }
  if ('kod' in hata) {
    parcalar.push(`${anahtar}.kod=${typeof hata.kod === 'string' && HATA_KODU.test(hata.kod) ? hata.kod : CIKARILDI}`);
  }
  if (typeof hata.yigin === 'string') {
    const ozet = yiginOzeti(hata.yigin);
    if (ozet !== '') parcalar.push(`${anahtar}.yigin=${ozet}`);
  }
  return parcalar;
}

function degerParcalari(anahtar: string, deger: unknown): string[] {
  if (typeof deger === 'number') {
    if (!Number.isFinite(deger)) return [`${anahtar}=${CIKARILDI}`];
    return [`${anahtar}=${Number.isInteger(deger) && Math.abs(deger) >= SAYI_SINIRI ? SAYI : String(deger)}`];
  }
  if (typeof deger === 'boolean' || deger === null) return [`${anahtar}=${String(deger)}`];
  if (typeof deger === 'string') return [`${anahtar}=${dizeGecerMi(anahtar, deger) ? deger : CIKARILDI}`];
  if (nesneMi(deger) && ('ad' in deger || 'mesaj' in deger || 'yigin' in deger)) return hataNesnesi(anahtar, deger);
  return [`${anahtar}=${CIKARILDI}`];
}

export function satiriAyikla(ham: string): string | null {
  let kayit: unknown;
  try {
    kayit = JSON.parse(ham);
  } catch {
    return null;
  }
  if (!nesneMi(kayit)) return null;
  const { z, d, o, a } = kayit;
  if (typeof z !== 'string' || !ZAMAN_DESENI.test(z) || Number.isNaN(Date.parse(z))) return null;
  if (typeof d !== 'string' || !DUZEYLER.has(d)) return null;
  if (typeof o !== 'string' || !OLAY_DESENI.test(o)) return null;

  const parcalar = [z, d, o];
  if (nesneMi(a)) {
    for (const [anahtar, deger] of Object.entries(a)) {
      if (ANAHTAR_DESENI.test(anahtar)) parcalar.push(...degerParcalari(anahtar, deger));
    }
  }
  return parcalar.join(' ');
}

const EPOSTA = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const BELIRTEC = /eyJ[A-Za-z0-9_-]*(?:\.[A-Za-z0-9_-]+)*/g;
const RAKAM_DIZISI = /\d{11,}/g;

export function sonSuzgec(metin: string, sirlar?: VeritabaniSirlari | null): string {
  const maskeli = sirlar === undefined || sirlar === null ? metin : maskele(metin, sirlar);
  return maskeli.replace(EPOSTA, CIKARILDI).replace(BELIRTEC, CIKARILDI).replace(RAKAM_DIZISI, CIKARILDI);
}
