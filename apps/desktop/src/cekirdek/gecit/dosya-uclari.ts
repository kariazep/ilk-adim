// Ağ geçidinin dosya uçları (Y7-1 kartı A4, G3, G5, G7 – G14, G16). `/storage/v1` altında yalnız dokuz uç sunulur
// (kapalı liste); listede olmayan her yol 404 `gecit-desteklenmiyor`:
//   POST     /object/<kova>/<ad>                     upload                 çağıranın belirteci
//   POST     /object/upload/sign/<kova>/<ad>         createSignedUploadUrl  yalnız servis
//   PUT      /object/upload/sign/<kova>/<ad>?token=  uploadToSignedUrl      belirteç; kayıt servis yetkisiyle
//   POST     /object/sign/<kova>/<ad>                createSignedUrl        çağıranın belirteci
//   GET|HEAD /object/sign/<kova>/<ad>?token=         imzalı okuma           belirteç; anahtarsız
//   GET|HEAD /object/public/org-logos/<ad>          getPublicUrl           anahtarsız
//   GET|HEAD /object/<kova>/<ad>                     download               çağıranın belirteci
//   POST     /object/list/<kova>                     list                   çağıranın belirteci
//   DELETE   /object/<kova>                          remove                 yalnız servis
// Kayıt `storage.objects` satırıdır (dosya-kayit.ts); bayt depoda kaydın kimliğiyle durur. Diskteki hiçbir yol nesne
// adından kurulmaz: depoya yalnız sabit kova adı ve kaydın kimliği verilir.
// Yükleme sırası (G5): gövde okunur, kova sınırı ve tür listesi denetlenir → baytlar geçici dosyaya yazılır → kayıt
// yazılır (yetki burada belli olur; ret → geçici silinir) → geçici dosya kalıcı adına taşınır → yanıt. Taşıma düşerse
// yeni yazılmış kayıt geri silinir ve 500 döner.
// Sağlık kilidi (G14): `saglikKilitliMi()` doğruyken sağlık taramasının imzalı adres, imzalı okuma, indirme, imzalı
// yükleme adresi ve yükleme istekleri 403 `gecit-saglik-kilitli` alır; depoya ve kayda istek gitmez. Silme ve
// listeleme serbesttir.
// Hata gövdesi `{ statusCode, error, message }` (istemcinin beklediği); ağ geçidinin kendi kapıları `{ code, message }`.
// Günlük (G16): yalnız 5xx ve tutarsızlık, olay adı + kova + durum (+ bayt); nesne adı, yol, belirteç, imzalı adres ve
// dosya adı yazılmaz. İçe aktarmak yan etki üretmez.
import crypto from 'node:crypto';
import type http from 'node:http';
import { kovaMi, type DosyaDeposu, type Kova } from '../dosyalar/depo.ts';
import type { Gunluk } from '../gunluk.ts';
import { araligiCoz } from './dosya-aralik.ts';
import { YUKLEME_SURESI_SN, type DosyaImzacisi } from './dosya-imza.ts';
import type { DosyaKayitlari, KayitReddi, KovaAyari, NesneKaydi } from './dosya-kayit.ts';
import { saglikDosyasiMi } from './saglik-kapisi.ts';

export const DOSYA_ONEKI = '/storage/v1';
const ACIK_KOVA = 'org-logos';
const AD_SINIRI_BAYT = 1024;
const MB = 1024 * 1024;
const GENEL_SINIR = 25 * MB;
const COK_PARCA_PAYI = MB;
const JSON_SINIRI = MB;
const LISTE_VARSAYILAN = 100;
// Denetim karakteri: U+0000 – U+001F ve U+007F.
function denetimMi(karakter: string): boolean {
  const kod = karakter.charCodeAt(0);
  return kod <= 0x1f || kod === 0x7f;
}

// Dosya ucunun çağrıldığı bağlam (ağ geçidinin 1 – 4c adımlarından sonra).
export interface DosyaBaglami {
  cors: Record<string, string>;
  belirtec: string; // PostgREST'e iletilecek belirteç: kullanıcı, anon ya da servis
  servis: boolean; // servis yetkili istek (servis anahtarı + Bearer servis, Origin yok)
  kullanici: string | null; // oturum kullanıcısının kimliği (kayıt sahibi)
}

type GecitKodu = 'gecit-desteklenmiyor' | 'gecit-saglik-kilitli' | 'gecit-ust-akis';

export interface DosyaUclari {
  anahtarsizMi(yontem: string, yol: string): boolean;
  anahtarsizIsle(istek: http.IncomingMessage, yanit: http.ServerResponse, yol: string, sorgu: string, cors: Record<string, string>): Promise<void>;
  isle(istek: http.IncomingMessage, yanit: http.ServerResponse, yol: string, sorgu: string, baglam: DosyaBaglami): Promise<void>;
}

class IstemciHatasi extends Error {
  readonly durum: number;
  readonly hata: string;
  constructor(durum: number, hata: string, mesaj: string) {
    super(mesaj);
    this.name = 'IstemciHatasi';
    this.durum = durum;
    this.hata = hata;
  }
}

class GecitRet extends Error {
  readonly durum: number;
  readonly kod: GecitKodu;
  constructor(durum: number, kod: GecitKodu) {
    super(kod);
    this.name = 'GecitRet';
    this.durum = durum;
    this.kod = kod;
  }
}

const desteklenmiyor = (): GecitRet => new GecitRet(404, 'gecit-desteklenmiyor');
const bulunamadi = (): IstemciHatasi => new IstemciHatasi(400, 'not_found', 'Object not found');
const yetkisiz = (): IstemciHatasi => new IstemciHatasi(403, 'Unauthorized', 'new row violates row-level security policy');

// Nesne adı kuralları (G13): yüzde kodu çözülür; boş ad, boş / `.` / `..` bölümü, ters bölü, denetim karakteri, bozuk
// yüzde kodu ya da 1 024 bayttan uzun ad reddedilir.
export function nesneAdiCoz(ham: string): string | null {
  let ad: string;
  try {
    ad = decodeURIComponent(ham);
  } catch {
    return null;
  }
  return nesneAdiGecerliMi(ad) ? ad : null;
}

export function nesneAdiGecerliMi(ad: string): boolean {
  if (ad === '' || Buffer.byteLength(ad, 'utf8') > AD_SINIRI_BAYT) return false;
  if (ad.includes('\\') || [...ad].some(denetimMi)) return false;
  return ad.split('/').every((b) => b !== '' && b !== '.' && b !== '..');
}

function medyaTuru(tur: string): string {
  return tur.split(';')[0].trim().toLowerCase();
}

function turIzinliMi(tur: string, ayar: KovaAyari): boolean {
  const liste = ayar.allowed_mime_types ?? [];
  const medya = medyaTuru(tur);
  return liste.some((izin) => {
    const kucuk = izin.trim().toLowerCase();
    return kucuk === medya || (kucuk.endsWith('/*') && medya.startsWith(kucuk.slice(0, -1)));
  });
}

// Content-Disposition dosya adı: denetim karakterleri ayıklanır, RFC 5987 ile kodlanır.
function ekAdi(ad: string): string {
  const temiz = [...ad].filter((k) => !denetimMi(k)).join('');
  return encodeURIComponent(temiz).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
}

// `download` değeri: supabase-js imzalı adreste onu iki kez kodlar (URLSearchParams, ardından tüm adrese encodeURI);
// sorgu çözümünden sonra yüzde kodu kalmışsa bir kez daha çözülür.
function indirmeAdi(ham: string): string {
  if (!/%[0-9A-Fa-f]{2}/.test(ham)) return ham;
  try {
    return decodeURIComponent(ham);
  } catch {
    return ham;
  }
}

function baslikDegeri(istek: http.IncomingMessage, ad: string): string | undefined {
  const deger = istek.headers[ad];
  return Array.isArray(deger) ? deger.join(', ') : deger;
}

// Gövde belleğe alınır; sınır aşılırsa kalan okunup atılır ve 'buyuk' döner.
function govdeOku(istek: http.IncomingMessage, sinir: number): Promise<Buffer | 'buyuk'> {
  return new Promise((coz, reddet) => {
    const beyan = Number(baslikDegeri(istek, 'content-length'));
    let buyuk = Number.isFinite(beyan) && beyan > sinir;
    let toplam = 0;
    const parcalar: Buffer[] = [];
    istek.on('data', (parca: Buffer) => {
      if (buyuk) return;
      toplam += parca.length;
      if (toplam > sinir) {
        buyuk = true;
        parcalar.length = 0;
      } else parcalar.push(parca);
    });
    istek.once('end', () => coz(buyuk ? 'buyuk' : Buffer.concat(parcalar)));
    istek.once('error', reddet);
  });
}

// Okunmayacak gövde atılır (istemci yanıtı okuyabilsin).
function govdeyiAt(istek: http.IncomingMessage): Promise<void> {
  return new Promise((coz) => {
    if (istek.readableEnded) {
      coz();
      return;
    }
    istek.once('end', () => coz());
    istek.once('error', () => coz());
    istek.resume();
  });
}

async function jsonGovde(istek: http.IncomingMessage): Promise<Record<string, unknown>> {
  const govde = await govdeOku(istek, JSON_SINIRI);
  if (govde === 'buyuk') throw new IstemciHatasi(413, 'Payload too large', 'The request body is too large');
  if (govde.length === 0) return {};
  let deger: unknown;
  try {
    deger = JSON.parse(govde.toString('utf8'));
  } catch {
    throw new IstemciHatasi(400, 'invalid', 'Body is not valid JSON');
  }
  if (deger === null || typeof deger !== 'object' || Array.isArray(deger)) {
    throw new IstemciHatasi(400, 'invalid', 'Body must be a JSON object');
  }
  return deger as Record<string, unknown>;
}

export function dosyaUclari(girdi: {
  depo: DosyaDeposu;
  kayit: DosyaKayitlari;
  imzaci: DosyaImzacisi;
  servisAnahtari: string;
  saglikKilitliMi: () => boolean;
  gunluk: Gunluk;
  corsEkle: (basliklar: Record<string, string | string[]>, cors: Record<string, string>) => Record<string, string | string[]>;
}): DosyaUclari {
  const { depo, kayit, imzaci, servisAnahtari, saglikKilitliMi, gunluk, corsEkle } = girdi;
  let kovaOnbellegi: Promise<Map<string, KovaAyari>> | null = null;

  // Kova adı yalnız `kovaMi` ile denetlenir (G4). Ayar (boyut sınırı, tür listesi; G11) servis anahtarıyla bir kez
  // okunur ve o açılış boyunca bellekte tutulur; okuma düşerse tutulmaz. Geçerli kovanın ayar satırı yoksa bu bir ad
  // reddi değil, eksik kurulumdur: hata (502) olarak döner.
  async function kovaAyari(hamKova: string | undefined): Promise<{ kova: Kova; ayar: KovaAyari }> {
    if (hamKova === undefined) throw desteklenmiyor();
    let kova: string;
    try {
      kova = decodeURIComponent(hamKova);
    } catch {
      throw desteklenmiyor();
    }
    if (!kovaMi(kova)) throw desteklenmiyor();
    if (kovaOnbellegi === null) {
      const yukleniyor = kayit.kovalar().then((liste) => new Map(liste.map((k) => [k.id, k])));
      kovaOnbellegi = yukleniyor;
      yukleniyor.catch(() => {
        if (kovaOnbellegi === yukleniyor) kovaOnbellegi = null;
      });
    }
    const ayar = (await kovaOnbellegi).get(kova);
    if (ayar === undefined) throw new Error('kova ayarı okunamadı');
    return { kova, ayar };
  }

  function adAl(hamParcalar: readonly string[]): string {
    const ad = nesneAdiCoz(hamParcalar.join('/'));
    if (ad === null) throw new IstemciHatasi(400, 'invalid_key', 'Invalid object name');
    return ad;
  }

  // Kova ayarından da önce sorulur: kilitliyken kayda ve depoya hiç istek gitmez. Çözülemeyen kova adı burada
  // kilitlenmez; ardından kova denetimi onu 404 ile düşürür.
  function saglikDenetle(hamKova: string | undefined, ad: string): void {
    if (!saglikKilitliMi() || hamKova === undefined) return;
    let kova: string;
    try {
      kova = decodeURIComponent(hamKova);
    } catch {
      return;
    }
    if (saglikDosyasiMi({ kova, ad })) throw new GecitRet(403, 'gecit-saglik-kilitli');
  }

  function reddiCevir(r: KayitReddi, okuma: boolean): Error {
    if (r.durum >= 500) return new Error(`kayıt üst akışı ${r.durum}`);
    if (okuma) return bulunamadi();
    if (r.durum === 401 || r.durum === 403) return yetkisiz();
    return new IstemciHatasi(400, 'invalid', 'The object could not be saved');
  }

  // --- yanıt yazıcıları ---------------------------------------------------------------------------------------

  function jsonYaz(yanit: http.ServerResponse, durum: number, nesne: unknown, cors: Record<string, string>): void {
    const govde = JSON.stringify(nesne);
    yanit.writeHead(
      durum,
      corsEkle({ 'content-type': 'application/json; charset=utf-8', 'content-length': String(Buffer.byteLength(govde)) }, cors),
    );
    yanit.end(govde);
  }

  function hataYaz(yanit: http.ServerResponse, hata: unknown, cors: Record<string, string>, onek: string): void {
    if (yanit.headersSent) {
      yanit.destroy();
      return;
    }
    if (hata instanceof GecitRet) {
      jsonYaz(yanit, hata.durum, { code: hata.kod, message: hata.kod }, cors);
      return;
    }
    if (hata instanceof IstemciHatasi) {
      jsonYaz(yanit, hata.durum, { statusCode: String(hata.durum), error: hata.hata, message: hata.message }, cors);
      return;
    }
    gunluk.hata('gecit-hata', undefined, { onek, durum: 502, neden: hata instanceof Error ? hata.name : 'bilinmeyen' });
    jsonYaz(yanit, 502, { code: 'gecit-ust-akis', message: 'gecit-ust-akis' }, cors);
  }

  // Bayt yanıtı (G10, G12): kayıttaki tür yalnız kovanın listesindeyse; aralık; nosniff, no-store; ek ya da satır içi.
  async function baytYaz(
    istek: http.IncomingMessage,
    yanit: http.ServerResponse,
    kova: Kova,
    ayar: KovaAyari,
    satir: NesneKaydi,
    sorgu: URLSearchParams,
    cors: Record<string, string>,
  ): Promise<void> {
    const boyut = await depo.boyut(kova, satir.id);
    if (boyut === null) {
      gunluk.uyari('dosya-eksik', { kova });
      throw new IstemciHatasi(404, 'not_found', 'Object not found');
    }
    const kayitTuru = (satir.metadata as { mimetype?: unknown } | null)?.mimetype;
    const tur = typeof kayitTuru === 'string' && turIzinliMi(kayitTuru, ayar) ? medyaTuru(kayitTuru) : 'application/octet-stream';
    const indir = sorgu.has('download');
    const adi = indirmeAdi(sorgu.get('download') ?? '') || (satir.name.split('/').at(-1) ?? '');
    const ortak: Record<string, string> = {
      'accept-ranges': 'bytes',
      'x-content-type-options': 'nosniff',
      'cache-control': 'no-store',
    };
    const aralik = araligiCoz(baslikDegeri(istek, 'range'), boyut);
    if (aralik.tur === 'karsilanamaz') {
      const govde = JSON.stringify({ statusCode: '416', error: 'InvalidRange', message: 'The requested range is not satisfiable' });
      yanit.writeHead(
        416,
        corsEkle(
          {
            ...ortak,
            'content-range': `bytes */${boyut}`,
            'content-type': 'application/json; charset=utf-8',
            'content-length': String(Buffer.byteLength(govde)),
          },
          cors,
        ),
      );
      yanit.end(istek.method === 'HEAD' ? undefined : govde);
      return;
    }
    const parca = aralik.tur === 'parca' ? { bas: aralik.bas, son: aralik.son } : undefined;
    const uzunluk = parca === undefined ? boyut : parca.son - parca.bas + 1;
    const basliklar: Record<string, string> = {
      ...ortak,
      'content-type': tur,
      'content-length': String(uzunluk),
      'content-disposition': indir ? `attachment; filename*=UTF-8''${ekAdi(adi)}` : 'inline',
    };
    if (parca !== undefined) basliklar['content-range'] = `bytes ${parca.bas}-${parca.son}/${boyut}`;
    yanit.writeHead(parca === undefined ? 200 : 206, corsEkle(basliklar, cors));
    if (istek.method === 'HEAD' || uzunluk === 0) {
      yanit.end();
      return;
    }
    const akis = depo.ac(kova, satir.id, parca);
    akis.once('error', () => {
      gunluk.hata('gecit-hata', undefined, { onek: DOSYA_ONEKI, durum: 500, kova, neden: 'okuma' });
      yanit.destroy();
    });
    yanit.once('close', () => {
      if (!yanit.writableFinished && 'destroy' in akis && typeof akis.destroy === 'function') akis.destroy();
    });
    akis.pipe(yanit);
  }

  // Yükleme gövdesi: çok parçalı (tarayıcıda File / Blob) ya da ham (programda bayt dizisi).
  async function yuklemeGovdesi(
    istek: http.IncomingMessage,
    ayar: KovaAyari,
  ): Promise<{ bayt: Buffer; tur: string; cacheControl: string }> {
    const sinir = (ayar.file_size_limit ?? GENEL_SINIR) + COK_PARCA_PAYI;
    const govde = await govdeOku(istek, sinir);
    if (govde === 'buyuk') throw new IstemciHatasi(413, 'Payload too large', 'The object exceeded the maximum allowed size');
    const istekTuru = baslikDegeri(istek, 'content-type') ?? '';
    let sonuc: { bayt: Buffer; tur: string; cacheControl: string };
    if (medyaTuru(istekTuru) === 'multipart/form-data') {
      let form: FormData;
      try {
        form = await new Response(new Uint8Array(govde), { headers: { 'content-type': istekTuru } }).formData();
      } catch {
        throw new IstemciHatasi(400, 'invalid', 'Malformed multipart body');
      }
      let dosya: Blob | null = null;
      for (const [, deger] of form.entries()) {
        if (typeof deger !== 'string') {
          dosya = deger;
          break;
        }
      }
      if (dosya === null) throw new IstemciHatasi(400, 'invalid', 'No file part in multipart body');
      const onbellek = form.get('cacheControl');
      sonuc = {
        bayt: Buffer.from(await dosya.arrayBuffer()),
        tur: dosya.type || 'application/octet-stream',
        cacheControl: typeof onbellek === 'string' && onbellek !== '' ? `max-age=${onbellek}` : 'no-cache',
      };
    } else {
      sonuc = {
        bayt: govde,
        tur: istekTuru || 'application/octet-stream',
        cacheControl: baslikDegeri(istek, 'cache-control') ?? 'no-cache',
      };
    }
    if (ayar.file_size_limit !== null && sonuc.bayt.length > ayar.file_size_limit) {
      throw new IstemciHatasi(413, 'Payload too large', 'The object exceeded the maximum allowed size');
    }
    if (!turIzinliMi(sonuc.tur, ayar)) {
      throw new IstemciHatasi(415, 'invalid_mime_type', `mime type ${medyaTuru(sonuc.tur)} is not supported`);
    }
    return sonuc;
  }

  // G5: geçici dosya → kayıt → kalıcı ad. Döner: kaydın kimliği.
  async function kaydet(girdi2: {
    belirtec: string;
    kova: Kova;
    ad: string;
    sahip: string | null;
    upsert: boolean;
    icerik: { bayt: Buffer; tur: string; cacheControl: string };
  }): Promise<string> {
    const { belirtec, kova, ad, sahip, upsert, icerik } = girdi2;
    const metadata = {
      eTag: `"${crypto.createHash('md5').update(icerik.bayt).digest('hex')}"`,
      size: icerik.bayt.length,
      mimetype: medyaTuru(icerik.tur),
      cacheControl: icerik.cacheControl,
      lastModified: new Date().toUTCString(),
      contentLength: icerik.bayt.length,
      httpStatusCode: 200,
    };
    const gecici = await depo.geciciYaz(new Uint8Array(icerik.bayt));
    let satir: NesneKaydi;
    let yeni = true;
    try {
      const eklenen = await kayit.ekle(belirtec, { kova, ad, sahip, metadata });
      if (eklenen.tamam) satir = eklenen.deger;
      else if (eklenen.durum === 409 && upsert) {
        const guncel = await kayit.guncelle(belirtec, { kova, ad, sahip, metadata });
        if (!guncel.tamam) throw reddiCevir(guncel, false);
        if (guncel.deger === null) throw yetkisiz();
        satir = guncel.deger;
        yeni = false;
      } else if (eklenen.durum === 409) {
        throw new IstemciHatasi(409, 'Duplicate', 'The resource already exists');
      } else throw reddiCevir(eklenen, false);
    } catch (hata) {
      await gecici.vazgec();
      throw hata;
    }
    try {
      await gecici.tasi(kova, satir.id);
    } catch {
      await gecici.vazgec();
      if (yeni) {
        await kayit.kimlikleSil(kova, [satir.id]).catch(() => {
          gunluk.hata('gecit-hata', undefined, { onek: DOSYA_ONEKI, durum: 500, kova, neden: 'geri-silme' });
        });
      }
      gunluk.hata('gecit-hata', undefined, { onek: DOSYA_ONEKI, durum: 500, kova, neden: 'tasima' });
      throw new IstemciHatasi(500, 'internal', 'Internal Server Error');
    }
    return satir.id;
  }

  // --- uçlar ----------------------------------------------------------------------------------------------------

  async function yukle(istek: http.IncomingMessage, yanit: http.ServerResponse, hamKova: string, hamAd: string[], b: DosyaBaglami): Promise<void> {
    const ad = adAl(hamAd);
    saglikDenetle(hamKova, ad);
    const { kova, ayar } = await kovaAyari(hamKova);
    const icerik = await yuklemeGovdesi(istek, ayar);
    const upsert = baslikDegeri(istek, 'x-upsert') === 'true';
    const kimlik = await kaydet({ belirtec: b.belirtec, kova, ad, sahip: b.kullanici, upsert, icerik });
    jsonYaz(yanit, 200, { Id: kimlik, Key: `${kova}/${ad}` }, b.cors);
  }

  async function imzaliYuklemeAdresi(istek: http.IncomingMessage, yanit: http.ServerResponse, hamKova: string, hamAd: string[], b: DosyaBaglami): Promise<void> {
    if (!b.servis) throw new IstemciHatasi(403, 'Unauthorized', 'Signed upload URLs require the service role');
    const ad = adAl(hamAd);
    saglikDenetle(hamKova, ad);
    const { kova } = await kovaAyari(hamKova);
    const upsert = baslikDegeri(istek, 'x-upsert') === 'true';
    const token = imzaci.uret({ tur: 'yukleme', kova, ad, sureSn: YUKLEME_SURESI_SN, upsert });
    jsonYaz(yanit, 200, { url: `/object/upload/sign/${kova}/${ad}?token=${token}`, token }, b.cors);
  }

  async function imzaliYukle(istek: http.IncomingMessage, yanit: http.ServerResponse, hamKova: string, hamAd: string[], sorgu: URLSearchParams, b: DosyaBaglami): Promise<void> {
    const ad = adAl(hamAd);
    saglikDenetle(hamKova, ad);
    const { kova, ayar } = await kovaAyari(hamKova);
    const izin = imzaci.dogrula(sorgu.get('token') ?? '', { tur: 'yukleme', kova, ad });
    if (izin === null) throw new IstemciHatasi(401, 'InvalidSignature', 'Invalid or expired upload token');
    const icerik = await yuklemeGovdesi(istek, ayar);
    await kaydet({ belirtec: servisAnahtari, kova, ad, sahip: null, upsert: izin.upsert, icerik });
    jsonYaz(yanit, 200, { Key: `${kova}/${ad}` }, b.cors);
  }

  async function imzaliAdres(istek: http.IncomingMessage, yanit: http.ServerResponse, hamKova: string, hamAd: string[], b: DosyaBaglami): Promise<void> {
    const ad = adAl(hamAd);
    saglikDenetle(hamKova, ad);
    const { kova } = await kovaAyari(hamKova);
    const govde = await jsonGovde(istek);
    const sure = govde.expiresIn;
    if (typeof sure !== 'number' || !Number.isFinite(sure) || sure < 1) {
      throw new IstemciHatasi(400, 'invalid', 'expiresIn must be a positive number');
    }
    const bulunan = await kayit.bul(b.belirtec, kova, ad);
    if (!bulunan.tamam) throw reddiCevir(bulunan, true);
    if (bulunan.deger === null) throw bulunamadi();
    const token = imzaci.uret({ tur: 'okuma', kova, ad, sureSn: sure });
    jsonYaz(yanit, 200, { signedURL: `/object/sign/${kova}/${ad}?token=${token}` }, b.cors);
  }

  async function indir(istek: http.IncomingMessage, yanit: http.ServerResponse, hamKova: string, hamAd: string[], sorgu: URLSearchParams, b: DosyaBaglami): Promise<void> {
    const ad = adAl(hamAd);
    saglikDenetle(hamKova, ad);
    const { kova, ayar } = await kovaAyari(hamKova);
    const bulunan = await kayit.bul(b.belirtec, kova, ad);
    if (!bulunan.tamam) throw reddiCevir(bulunan, true);
    if (bulunan.deger === null) throw bulunamadi();
    await baytYaz(istek, yanit, kova, ayar, bulunan.deger, sorgu, b.cors);
  }

  async function listele(istek: http.IncomingMessage, yanit: http.ServerResponse, hamKova: string, b: DosyaBaglami): Promise<void> {
    const { kova } = await kovaAyari(hamKova);
    const govde = await jsonGovde(istek);
    const hamOnek = typeof govde.prefix === 'string' ? govde.prefix : '';
    const onek = hamOnek.replace(/^\/+|\/+$/g, '');
    if (onek !== '' && !nesneAdiGecerliMi(onek)) throw new IstemciHatasi(400, 'invalid_key', 'Invalid prefix');
    const arama = (typeof govde.search === 'string' ? govde.search : '').toLowerCase();
    const sinir = typeof govde.limit === 'number' && govde.limit >= 0 ? Math.floor(govde.limit) : LISTE_VARSAYILAN;
    const atla = typeof govde.offset === 'number' && govde.offset >= 0 ? Math.floor(govde.offset) : 0;
    const siralama = (govde.sortBy as { order?: unknown } | undefined)?.order === 'desc' ? -1 : 1;
    const sonuc = await kayit.listele(b.belirtec, kova, onek);
    if (!sonuc.tamam) throw reddiCevir(sonuc, true);
    const bas = onek === '' ? '' : `${onek}/`;
    const girdiler = sonuc.deger
      .filter((s) => s.name.startsWith(bas))
      .map((s) => ({ s, kalan: s.name.slice(bas.length) }))
      .filter(({ kalan }) => kalan !== '' && !kalan.includes('/') && kalan.toLowerCase().startsWith(arama))
      .sort((x, y) => (x.kalan < y.kalan ? -siralama : x.kalan > y.kalan ? siralama : 0))
      .slice(atla, atla + sinir)
      .map(({ s, kalan }) => ({
        name: kalan,
        id: s.id,
        created_at: s.created_at,
        updated_at: s.updated_at,
        last_accessed_at: s.last_accessed_at,
        metadata: s.metadata,
      }));
    jsonYaz(yanit, 200, girdiler, b.cors);
  }

  async function sil(istek: http.IncomingMessage, yanit: http.ServerResponse, hamKova: string, b: DosyaBaglami): Promise<void> {
    if (!b.servis) throw new IstemciHatasi(403, 'Unauthorized', 'Deletion requires the service role');
    const { kova } = await kovaAyari(hamKova);
    const govde = await jsonGovde(istek);
    const adlar = govde.prefixes;
    if (!Array.isArray(adlar) || adlar.some((a) => typeof a !== 'string' || !nesneAdiGecerliMi(a))) {
      throw new IstemciHatasi(400, 'invalid_key', 'Invalid object name');
    }
    const silinen = await kayit.adlarlaSil(kova, adlar as string[]);
    for (const s of silinen) {
      if (!(await depo.sil(kova, s.id))) gunluk.uyari('dosya-eksik', { kova });
    }
    jsonYaz(yanit, 200, silinen.map((s) => ({ name: s.name, bucket_id: s.bucket_id, id: s.id })), b.cors);
  }

  // --- yönlendirme ---------------------------------------------------------------------------------------------

  return {
    anahtarsizMi(yontem, yol) {
      return (
        (yontem === 'GET' || yontem === 'HEAD') &&
        (yol.startsWith(`${DOSYA_ONEKI}/object/sign/`) || yol.startsWith(`${DOSYA_ONEKI}/object/public/`))
      );
    },

    async anahtarsizIsle(istek, yanit, yol, sorguMetni, cors) {
      try {
        const parcalar = yol.split('/').slice(2); // '', 'object'
        const sorgu = new URLSearchParams(sorguMetni);
        const [tur, hamKova, ...hamAd] = parcalar;
        if (tur === 'sign') {
          const ad = adAl(hamAd);
          saglikDenetle(hamKova, ad);
          const { kova, ayar } = await kovaAyari(hamKova);
          if (imzaci.dogrula(sorgu.get('token') ?? '', { tur: 'okuma', kova, ad }) === null) {
            throw new IstemciHatasi(401, 'InvalidSignature', 'Invalid or expired token');
          }
          const bulunan = await kayit.bul(servisAnahtari, kova, ad);
          if (!bulunan.tamam) throw reddiCevir(bulunan, true);
          if (bulunan.deger === null) throw bulunamadi();
          await baytYaz(istek, yanit, kova, ayar, bulunan.deger, sorgu, cors);
          return;
        }
        if (tur === 'public') {
          if (hamKova !== ACIK_KOVA) throw new IstemciHatasi(404, 'not_found', 'Bucket not found');
          const ad = adAl(hamAd);
          const { kova, ayar } = await kovaAyari(hamKova);
          const bulunan = await kayit.bul(servisAnahtari, kova, ad);
          if (!bulunan.tamam) throw reddiCevir(bulunan, true);
          if (bulunan.deger === null) throw bulunamadi();
          await baytYaz(istek, yanit, kova, ayar, bulunan.deger, sorgu, cors);
          return;
        }
        throw desteklenmiyor();
      } catch (hata) {
        hataYaz(yanit, hata, cors, DOSYA_ONEKI);
      }
    },

    async isle(istek, yanit, yol, sorguMetni, b) {
      try {
        const yontem = istek.method ?? 'GET';
        const parcalar = yol.split('/');
        if (parcalar[0] !== '' || parcalar[1] !== 'object') throw desteklenmiyor();
        const geri = parcalar.slice(2);
        const sorgu = new URLSearchParams(sorguMetni);
        if (geri[0] === 'upload' && geri[1] === 'sign' && geri.length >= 4) {
          if (yontem === 'POST') return await imzaliYuklemeAdresi(istek, yanit, geri[2], geri.slice(3), b);
          if (yontem === 'PUT') return await imzaliYukle(istek, yanit, geri[2], geri.slice(3), sorgu, b);
          throw desteklenmiyor();
        }
        if (geri[0] === 'sign' && geri.length >= 3 && yontem === 'POST') {
          return await imzaliAdres(istek, yanit, geri[1], geri.slice(2), b);
        }
        if (geri[0] === 'list' && geri.length === 2 && yontem === 'POST') return await listele(istek, yanit, geri[1], b);
        if (geri.length === 1 && yontem === 'DELETE') return await sil(istek, yanit, geri[0], b);
        if (geri.length >= 2 && !['sign', 'upload', 'list', 'public'].includes(geri[0])) {
          if (yontem === 'POST') return await yukle(istek, yanit, geri[0], geri.slice(1), b);
          if (yontem === 'GET' || yontem === 'HEAD') return await indir(istek, yanit, geri[0], geri.slice(1), sorgu, b);
        }
        throw desteklenmiyor();
      } catch (hata) {
        await govdeyiAt(istek);
        hataYaz(yanit, hata, b.cors, DOSYA_ONEKI);
      }
    },
  };
}
