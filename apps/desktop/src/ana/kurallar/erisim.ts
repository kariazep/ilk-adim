// Ana sürecin erişim kuralları (Y6-3 kartı A4, K2, G9, G10, G14). Saf işlevlerdir; electron'ı ithal etmez. Kabuk
// bunları ağ isteği süzgecine, izin işleyicisine, gezinti / yeni pencere olaylarına, indirme olayına ve IPC
// işleyicisine bağlar. Her karar "kapalı başlar": tanınmayan, bozuk ya da şüpheli girdi reddedilir.
import { GUNCELLEME_DEPOSU } from '../../cekirdek/guncelleme/depo.ts';

export type BaglantiKarari = { tur: 'uygulama' } | { tur: 'dis'; url: string } | { tur: 'engel'; sema: string };

const AG_SEMALARI = new Set(['http:', 'https:', 'ws:', 'wss:']);
const DIS_SEMALAR = new Set(['https:', 'mailto:']);
const VERILEN_IZIN = 'clipboard-sanitized-write';
const AZAMI_BAGLANTI = 2048;
const AZAMI_PDF_ADI = 100;

function ayristir(url: unknown): URL | null {
  if (typeof url !== 'string') return null;
  try {
    return new URL(url);
  } catch {
    return null;
  }
}

function kullaniciBilgisiVarMi(ayrik: URL): boolean {
  return ayrik.username !== '' || ayrik.password !== '';
}

// app://ilkadim — port ve kullanıcı bilgisi taşımayan, tam olarak uygulamanın kendi kökeni.
function uygulamaKokeniMi(ayrik: URL | null): boolean {
  return (
    ayrik !== null &&
    ayrik.protocol === 'app:' &&
    ayrik.hostname === 'ilkadim' &&
    ayrik.port === '' &&
    !kullaniciBilgisiVarMi(ayrik)
  );
}

// http / https / ws / wss isteği yalnız kökeni API kökenleri arasında BİREBİR varsa geçer; başka her şey engel.
export function agIstegiKarari(girdi: { url: string; apiKokenleri: readonly string[] }): 'izin' | 'engel' {
  const ayrik = ayristir(girdi.url);
  if (ayrik === null || !AG_SEMALARI.has(ayrik.protocol) || kullaniciBilgisiVarMi(ayrik)) return 'engel';
  return girdi.apiKokenleri.includes(ayrik.origin) ? 'izin' : 'engel';
}

// Y8-5 kartı L4, G9: güncelleme kütüphanesinin oturum bölümündeki istek. İzinli: güncelleme deposunun github.com altındaki
// adresleri ve sunucu adı `.githubusercontent.com` ile biten HTTPS adresleri (indirme sunucusu; tek alt alan YAZILMAZ —
// GitHub adı değiştirirse güncelleme kilitlenir, düzeltmesi de güncellemeyle gelemezdi). Varsayılan kapı dışı port ve
// kullanıcı bilgisi engeldir (`URL` yolu `..` bölümlerini önceden çözer). Test kipinde yalnız verilen yerel köken.
const GUNCELLEME_DEPO_KOKU = `https://github.com/${GUNCELLEME_DEPOSU.sahip}/${GUNCELLEME_DEPOSU.depo}/`;
const INDIRME_SUNUCUSU_SONEKI = '.githubusercontent.com';

export function guncellemeIstegiKarari(girdi: { url: string; testAdresi: string | null }): 'izin' | 'engel' {
  const ayrik = ayristir(girdi.url);
  if (ayrik === null || kullaniciBilgisiVarMi(ayrik)) return 'engel';
  if (girdi.testAdresi !== null) {
    const test = ayristir(girdi.testAdresi);
    return test !== null && ayrik.origin === test.origin ? 'izin' : 'engel';
  }
  if (ayrik.protocol !== 'https:' || ayrik.port !== '') return 'engel';
  if (ayrik.href.startsWith(GUNCELLEME_DEPO_KOKU)) return 'izin';
  return ayrik.hostname.endsWith(INDIRME_SUNUCUSU_SONEKI) ? 'izin' : 'engel';
}

// Güncelleme kütüphanesi her denetimde kalıcı, rastgele bir kurulum kimliğini (kademeli dağıtım için) başlıkla
// gönderir; bu üründe kullanılmaz, dışarı gitmez. Başlık adı harf biçiminden bağımsız silinir; girdi değişmez.
const KURULUM_KIMLIGI_BASLIGI = 'x-user-staging-id';

export function guncellemeBasliklari(basliklar: Record<string, string>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(basliklar).filter(([ad]) => ad.toLowerCase() !== KURULUM_KIMLIGI_BASLIGI),
  );
}

// Yalnız panoya yazma izni verilir (G10); konum, bildirim, kamera, mikrofon, pano okuma … reddedilir.
export function izinKarari(izin: string): boolean {
  return izin === VERILEN_IZIN;
}

// K2: uygulama içi adres ikinci uygulama penceresinde, https ve mailto varsayılan programda açılır; gerisi açılmaz.
// Engelde yalnız şema döner (G14: günlüğe adresin kendisi yazılmaz).
export function baglantiKarari(url: string): BaglantiKarari {
  const ayrik = ayristir(url);
  if (ayrik === null) return { tur: 'engel', sema: '' };
  const engel: BaglantiKarari = { tur: 'engel', sema: ayrik.protocol };
  // Sınır hem verilen metne hem açılacak (kaçışlanmış) adrese uygulanır.
  if (Math.max(url.length, ayrik.href.length) > AZAMI_BAGLANTI || kullaniciBilgisiVarMi(ayrik)) return engel;
  if (uygulamaKokeniMi(ayrik)) return { tur: 'uygulama' };
  if (DIS_SEMALAR.has(ayrik.protocol)) return { tur: 'dis', url: ayrik.href };
  return engel;
}

// Y7-1 kartı A5, G15: ağ geçidinin dosya adresi — kökeni API kökenleri arasında BİREBİR olan http adresinde yalnız
// imzalı okuma ve herkese açık okuma yolu (`URL` yolu `..` bölümlerini önceden çözer). Yeni pencere isteğinde `ac`
// varsayılan programda açılır, `indir` (`download` parametresi var) kayıt penceresinden geçer; `null` dosya adresi
// değildir ve `baglantiKarari` akışına döner.
const DOSYA_YOLLARI = ['/storage/v1/object/sign/', '/storage/v1/object/public/'];

function dosyaAdresiMi(ayrik: URL | null, apiKokenleri: readonly string[]): ayrik is URL {
  return (
    ayrik !== null &&
    ayrik.protocol === 'http:' &&
    !kullaniciBilgisiVarMi(ayrik) &&
    apiKokenleri.includes(ayrik.origin) &&
    DOSYA_YOLLARI.some((onek) => ayrik.pathname.startsWith(onek) && ayrik.pathname.length > onek.length)
  );
}

export function dosyaAdresiKarari(girdi: { url: string; apiKokenleri: readonly string[] }): 'ac' | 'indir' | null {
  const ayrik = ayristir(girdi.url);
  if (!dosyaAdresiMi(ayrik, girdi.apiKokenleri)) return null;
  return ayrik.searchParams.has('download') ? 'indir' : 'ac';
}

// İndirme yalnız uygulamanın kendi ürettiği kaynaktan (blob:app://ilkadim/… ya da app://ilkadim/…) ya da ağ
// geçidinin dosya adresinden (Y7-1 G15; köken listesi verilmezse dosya adresi kabul edilmez).
export function indirmeKaynagiUygunMu(url: string, apiKokenleri: readonly string[] = []): boolean {
  if (typeof url !== 'string') return false;
  if (url.startsWith('blob:')) return uygulamaKokeniMi(ayristir(url.slice('blob:'.length)));
  const ayrik = ayristir(url);
  return uygulamaKokeniMi(ayrik) || dosyaAdresiMi(ayrik, apiKokenleri);
}

// IPC çağrısı yalnız uygulama kökeninden yüklenmiş ANA çerçeveden kabul edilir.
export function gonderenUygunMu(girdi: { url: string; anaCerceve: boolean }): boolean {
  return girdi.anaCerceve === true && uygulamaKokeniMi(ayristir(girdi.url));
}

// Windows'ta güvenli, uzantısız dosya adı. Yasak karakterler (< > : " / \ | ? *), denetim ve biçim karakterleri
// (sağdan sola çevirme gibi görünmez işaretler dahil) "-" olur; baştaki / sondaki boşluk ve nokta atılır; en çok 100
// karakter; ayrılmış aygıt adları "_" önekini alır. Türkçe harfler korunur.
export function pdfAdiniTemizle(onerilen: unknown, varsayilan: string): string {
  if (typeof onerilen !== 'string') return varsayilan;
  const kirp = (metin: string): string => metin.replace(/^[\s.]+|[\s.]+$/g, '');
  const temiz = onerilen.replace(/[<>:"/\\|?*\p{Cc}\p{Cf}]/gu, '-');
  // Uzantı, sondaki boşluk / nokta atıldıktan sonra ama baştaki nokta atılmadan düşürülür (".pdf" adsızdır).
  let ad = kirp(temiz.replace(/[\s.]+$/, '').replace(/\.pdf$/i, ''));
  if (/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i.test(ad)) ad = `_${ad}`;
  ad = kirp(Array.from(ad).slice(0, AZAMI_PDF_ADI).join(''));
  return ad === '' ? varsayilan : ad;
}
