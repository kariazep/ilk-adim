// Yerel ağ geçidi (Y6-4 kartı A5, G7, G8, G16; Y6-6 kartı A4 kilit kapısı): arayüzün supabase-js istemcisinin konuştuğu
// adres düzenini PostgREST'e, yerel oturuma ve sunucu programı kabuğuna çevirir. Yalnız 127.0.0.1'de dinler.
//
// İstek sırası (bağlayıcı): (1) Host kendi adresi değilse 403 · (2) Origin var ve izinli köken değilse 403, CORS
// yazılmaz · (3) OPTIONS → 204 + CORS · (4) apikey o açılışın anon ya da servis anahtarı değilse 401 (servis anahtarı
// Origin taşıyan istekte kabul edilmez; aynı istekte "Authorization: Bearer <servis>" da reddedilir; Y7-1 kartı G8:
// yalnız `GET|HEAD /storage/v1/object/sign/…` ve `GET|HEAD /storage/v1/object/public/…` bu adımdan muaftır — yetki
// adresteki belirteçtir, kilitliyken 401 `gecit-kilitli`) · (4b) kilit açık
// değilse (`acikMi()` her istekte sorulur) servis yetkili istek (servis anahtarı VE Origin yok) dışındaki her istek 401
// `gecit-kilitli` (/auth/v1 dahil) · (4c) /rest/v1, /functions/v1 ve /storage/v1 altında anon ve servis anahtarından farklı Bearer
// belirteci oturum yöneticisiyle doğrulanır (imza + süre + oturum dönemi); geçmeyen 401. Aynı yollarda servis yetkili
// olmayan istekte Authorization başlığı VAR ama "Bearer <belirteç>" olarak okunamıyorsa (boş dize dahil) 401 — kapalı
// devre: üst akışın böyle bir başlığı nasıl okuduğuna güvenilmez. Başlık hiç yoksa istek anon olarak geçer · (4d)
// /functions/v1 altında Bearer belirteci yoksa ya da anon anahtarsa 401 (Y7-2 kartı G1 – G4): hiçbir program oturumsuz
// çağrılamaz, istisna listesi yoktur; program adı çözülmeden ve gövde okunmadan önce · (5)
// yönlendirme. /rest/v1 altında gövde okunduktan sonra, üst akışa iletimden önce sağlık kapısı (Y6-7 kartı A2, G5):
// `saglikKilitliMi()` her istekte sorulur; true iken `saglikIstegiMi` diyen istek 403 `gecit-saglik-kilitli` alır —
// servis yetkili istek dahil. /rest/v1 isteğinde `accept-profile` ya da `content-profile` başlığı `public` dışında
// bir değer taşırsa 403 `gecit-yasak` (Y7-1 kartı G2: storage şeması yalnız ağ geçidinin dosya kayıtları içindir).
// Yollar: /rest/v1/* → PostgREST · /auth/v1/{user, token?grant_type=refresh_token, logout} yerelde · /functions/v1/<ad>
// → kabuk · /storage/v1/* → dosya uçları (dosya-uclari.ts; kapalı liste, gerisi 404 `gecit-desteklenmiyor`) · gerisi
// 404.
// İstek gövdesi belleğe alınır (en çok 25 MB; program çağrısında 10 MB) ve üst akışa uzunluğuyla gider; üst akış
// yanıtı akıtılır. Üst akışta canlı tutma kapalıdır. Erişim günlüğü YOKTUR: yalnız 5xx ve üst akış hataları yol
// öneki ve durumla yazılır; yol, sorgu, başlık, belirteç ve gövde günlüğe yazılmaz. İçe aktarmak yan etki üretmez.
import crypto from 'node:crypto';
import http from 'node:http';
import type net from 'node:net';
import type { DosyaDeposu } from '../dosyalar/depo.ts';
import type { Gunluk } from '../gunluk.ts';
import type { PostgresDenetcisi } from '../surec/postgres.ts';
import { HOST, portAcikMi } from '../surec/ortak.ts';
import { corsBasliklari } from './cors.ts';
import { dosyaImzacisi } from './dosya-imza.ts';
import { dosyaKayitlari } from './dosya-kayit.ts';
import { DOSYA_ONEKI, dosyaUclari } from './dosya-uclari.ts';
import type { OturumYoneticisi } from './oturum.ts';
import { saglikIstegiMi } from './saglik-kapisi.ts';

export interface Gecit {
  readonly adres: string;
  readonly port: number;
  kapat(): Promise<void>;
}

const MB = 1024 * 1024;
const GENEL_GOVDE_SINIRI = 25 * MB;
const PROGRAM_GOVDE_SINIRI = 10 * MB;
export const ZAMAN_ASIMI_MS = 60_000;
const KAPANIS_BEKLEMESI_MS = 2_000;
const PROGRAM_ADI = /^[a-z0-9-]+$/;

const BAGLANTI_BASLIKLARI = new Set(['connection', 'keep-alive', 'transfer-encoding', 'upgrade', 'te', 'trailer']);
const UST_AKISA_GITMEYEN = new Set([...BAGLANTI_BASLIKLARI, 'host', 'origin', 'apikey', 'content-length', 'expect']);
const PROGRAMA_GITMEYEN = new Set([...BAGLANTI_BASLIKLARI, 'host', 'content-length', 'expect']);
const YENILENEBILIR_HATALAR = new Set(['ECONNREFUSED', 'ECONNRESET', 'EPIPE']);

type HataKodu =
  | 'gecit-yasak'
  | 'gecit-yetkisiz'
  | 'gecit-kilitli'
  | 'gecit-saglik-kilitli'
  | 'gecit-desteklenmiyor'
  | 'gecit-bulunamadi'
  | 'gecit-buyuk-govde'
  | 'gecit-ust-akis'
  | 'gecit-zaman-asimi';

class UstAkisHatasi extends Error {
  readonly zamanAsimi: boolean;
  readonly kod: string;
  constructor(kod: string, zamanAsimi: boolean) {
    super(kod);
    this.name = 'UstAkisHatasi';
    this.kod = kod;
    this.zamanAsimi = zamanAsimi;
  }
}

function esitMi(a: string, b: string): boolean {
  const ozet = (m: string): Buffer => crypto.createHash('sha256').update(m, 'utf8').digest();
  return crypto.timingSafeEqual(ozet(a), ozet(b));
}

function baslik(istek: http.IncomingMessage, ad: string): string | undefined {
  const deger = istek.headers[ad];
  return Array.isArray(deger) ? deger.join(', ') : deger;
}

// "Authorization: Bearer <belirteç>" içindeki belirteç; şema büyük / küçük harf duyarsız, aradaki boşluk serbest.
function tasiyiciBelirtec(istek: http.IncomingMessage): string | null {
  return /^Bearer\s+(\S+)$/i.exec(baslik(istek, 'authorization') ?? '')?.[1] ?? null;
}

// Başlıkların süzülmüş kopyası (küçük harf adlarla). access-control-* düşürülecekse `cors` true.
function suz(
  basliklar: http.IncomingHttpHeaders | Headers,
  dusen: ReadonlySet<string>,
  cors: boolean,
): Record<string, string | string[]> {
  const sonuc: Record<string, string | string[]> = {};
  const girdiler: Iterable<[string, string | string[] | undefined]> =
    basliklar instanceof Headers ? basliklar.entries() : Object.entries(basliklar);
  for (const [ham, deger] of girdiler) {
    const ad = ham.toLowerCase();
    if (deger === undefined || dusen.has(ad) || ad.startsWith('proxy-')) continue;
    if (cors && ad.startsWith('access-control-')) continue;
    sonuc[ad] = deger;
  }
  return sonuc;
}

// Gövde belleğe alınır; sınır aşılırsa kalan okunup atılır (istemci yanıtı okuyabilsin) ve 'buyuk' döner.
function govdeOku(istek: http.IncomingMessage, sinir: number): Promise<Buffer | 'buyuk'> {
  return new Promise((coz, reddet) => {
    const beyan = Number(baslik(istek, 'content-length'));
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

export async function gecidiBaslat(girdi: {
  tercihPort: number;
  izinliKoken: string;
  postgrestPortu: number;
  anahtarlar: { anon: string; servis: string };
  oturum: OturumYoneticisi;
  efCagir: (ad: string, istek: Request) => Promise<Response | null>;
  gunluk: Gunluk;
  acikMi: () => boolean;
  saglikKilitliMi: () => boolean;
  dosyalar: { depo: DosyaDeposu; psql: PostgresDenetcisi['psql'] };
  zamanAsimiMs?: number; // verilmezse ZAMAN_ASIMI_MS; PostgREST yolu ve program yolu aynı değeri kullanır
}): Promise<Gecit> {
  const { izinliKoken, postgrestPortu, anahtarlar, oturum, efCagir, gunluk, acikMi, saglikKilitliMi } = girdi;
  const zamanAsimiMs = girdi.zamanAsimiMs ?? ZAMAN_ASIMI_MS;
  const ajan = new http.Agent({ keepAlive: false });
  let port = 0;

  // --- yanıt yardımcıları -------------------------------------------------------------------------------------

  function corsBasliklariAl(istek: http.IncomingMessage): Record<string, string> {
    if (baslik(istek, 'origin') !== izinliKoken) return {};
    const sonuc: Record<string, string> = {};
    const ham = corsBasliklari({ izinliKoken, istenenBasliklar: baslik(istek, 'access-control-request-headers') });
    for (const [ad, deger] of Object.entries(ham)) sonuc[ad.toLowerCase()] = deger;
    return sonuc;
  }

  // CORS başlıkları eklenir; üst akışın Vary değeri korunup Origin eklenir.
  function corsEkle(
    basliklar: Record<string, string | string[]>,
    cors: Record<string, string>,
  ): Record<string, string | string[]> {
    if (Object.keys(cors).length === 0) return basliklar;
    const vary = basliklar.vary === undefined ? [] : String(basliklar.vary).split(',').map((p) => p.trim());
    const birlesik = vary.some((p) => p === '*' || p.toLowerCase() === 'origin') ? vary : [...vary.filter(Boolean), 'Origin'];
    return { ...basliklar, ...cors, vary: birlesik.join(', ') };
  }

  function hataYaz(yanit: http.ServerResponse, durum: number, kod: HataKodu, cors: Record<string, string>): void {
    const govde = JSON.stringify({ code: kod, message: kod });
    yanit.writeHead(durum, {
      ...cors,
      'content-type': 'application/json; charset=utf-8',
      'content-length': String(Buffer.byteLength(govde)),
    });
    yanit.end(govde);
  }

  function jsonYaz(yanit: http.ServerResponse, durum: number, nesne: unknown, cors: Record<string, string>): void {
    const govde = JSON.stringify(nesne);
    yanit.writeHead(durum, {
      ...cors,
      'content-type': 'application/json; charset=utf-8',
      'content-length': String(Buffer.byteLength(govde)),
    });
    yanit.end(govde);
  }

  function hataGunlugu(onek: string, durum: number, neden?: string): void {
    gunluk.hata('gecit-hata', undefined, neden === undefined ? { onek, durum } : { onek, durum, neden });
  }

  // --- /storage/v1 (Y7-1 kartı A4) ------------------------------------------------------------------------------

  const dosya = dosyaUclari({
    depo: girdi.dosyalar.depo,
    kayit: dosyaKayitlari({ postgrestPortu, servisAnahtari: anahtarlar.servis, psql: girdi.dosyalar.psql }),
    imzaci: dosyaImzacisi(),
    servisAnahtari: anahtarlar.servis,
    saglikKilitliMi,
    gunluk,
    corsEkle,
  });

  // --- /rest/v1 -------------------------------------------------------------------------------------------------

  function ustAkisIstegi(
    yontem: string,
    yol: string,
    basliklar: Record<string, string | string[]>,
    govde: Buffer,
  ): Promise<http.IncomingMessage> {
    return new Promise((coz, reddet) => {
      let zamanAsimi = false;
      const ust = http.request({ agent: ajan, host: HOST, port: postgrestPortu, method: yontem, path: yol, headers: basliklar });
      const zamanlayici = setTimeout(() => {
        zamanAsimi = true;
        ust.destroy();
      }, zamanAsimiMs);
      ust.once('response', (ustYanit) => {
        clearTimeout(zamanlayici);
        coz(ustYanit);
      });
      ust.once('error', (hata: NodeJS.ErrnoException) => {
        clearTimeout(zamanlayici);
        const kod = hata.code ?? (/socket hang up/i.test(hata.message) ? 'ECONNRESET' : 'bilinmeyen');
        reddet(new UstAkisHatasi(kod, zamanAsimi));
      });
      ust.end(govde.length > 0 ? govde : undefined);
    });
  }

  async function restIlet(
    istek: http.IncomingMessage,
    yanit: http.ServerResponse,
    kalan: string,
    sorgu: string,
    cors: Record<string, string>,
  ): Promise<void> {
    const govde = await govdeOku(istek, GENEL_GOVDE_SINIRI);
    if (govde === 'buyuk') {
      hataYaz(yanit, 413, 'gecit-buyuk-govde', cors);
      return;
    }
    if (saglikKilitliMi() && saglikIstegiMi({ yol: kalan, sorgu, govde })) {
      hataYaz(yanit, 403, 'gecit-saglik-kilitli', cors);
      return;
    }
    const ustYol = `${kalan === '' ? '/' : kalan}${sorgu}`;
    const yontem = istek.method ?? 'GET';
    const basliklar = suz(istek.headers, UST_AKISA_GITMEYEN, false);
    if (basliklar.authorization === undefined) basliklar.authorization = `Bearer ${anahtarlar.anon}`;
    if (govde.length > 0) basliklar['content-length'] = String(govde.length);
    const yinelenebilir = (yontem === 'GET' || yontem === 'HEAD') && govde.length === 0;

    let ustYanit: http.IncomingMessage;
    try {
      try {
        ustYanit = await ustAkisIstegi(yontem, ustYol, basliklar, govde);
      } catch (hata) {
        if (!(hata instanceof UstAkisHatasi) || hata.zamanAsimi || !yinelenebilir || !YENILENEBILIR_HATALAR.has(hata.kod)) {
          throw hata;
        }
        ustYanit = await ustAkisIstegi(yontem, ustYol, basliklar, govde);
      }
    } catch (hata) {
      const zamanAsimi = hata instanceof UstAkisHatasi && hata.zamanAsimi;
      const durum = zamanAsimi ? 504 : 502;
      hataGunlugu('/rest/v1', durum, hata instanceof UstAkisHatasi ? hata.kod : 'bilinmeyen');
      hataYaz(yanit, durum, zamanAsimi ? 'gecit-zaman-asimi' : 'gecit-ust-akis', cors);
      return;
    }
    const durum = ustYanit.statusCode ?? 502;
    if (durum >= 500) hataGunlugu('/rest/v1', durum);
    yanit.writeHead(durum, corsEkle(suz(ustYanit.headers, BAGLANTI_BASLIKLARI, true), cors));
    ustYanit.pipe(yanit);
    ustYanit.once('error', () => yanit.destroy());
    yanit.once('close', () => {
      if (!yanit.writableFinished) ustYanit.destroy();
    });
  }

  // --- /auth/v1 -------------------------------------------------------------------------------------------------

  async function authYanitla(
    istek: http.IncomingMessage,
    yanit: http.ServerResponse,
    altYol: string,
    sorgu: URLSearchParams,
    cors: Record<string, string>,
  ): Promise<void> {
    const govde = await govdeOku(istek, GENEL_GOVDE_SINIRI);
    if (govde === 'buyuk') {
      hataYaz(yanit, 413, 'gecit-buyuk-govde', cors);
      return;
    }
    const yontem = istek.method;
    if (altYol === '/user' && yontem === 'GET') {
      const belirtec = tasiyiciBelirtec(istek);
      const kullanici = belirtec === null ? null : oturum.kullaniciyiDogrula(belirtec);
      if (kullanici === null) hataYaz(yanit, 401, 'gecit-yetkisiz', cors);
      else jsonYaz(yanit, 200, kullanici, cors);
      return;
    }
    if (altYol === '/token' && yontem === 'POST' && sorgu.get('grant_type') === 'refresh_token') {
      let belirtec: unknown;
      try {
        belirtec = (JSON.parse(govde.toString('utf8')) as { refresh_token?: unknown } | null)?.refresh_token;
      } catch {
        belirtec = undefined;
      }
      const yeni = typeof belirtec === 'string' ? oturum.yenile(belirtec) : null;
      if (yeni === null) hataYaz(yanit, 400, 'gecit-yetkisiz', cors);
      else jsonYaz(yanit, 200, yeni, cors);
      return;
    }
    if (altYol === '/logout' && yontem === 'POST') {
      yanit.writeHead(204, cors);
      yanit.end();
      return;
    }
    hataYaz(yanit, 404, 'gecit-desteklenmiyor', cors);
  }

  // --- /functions/v1 --------------------------------------------------------------------------------------------

  async function programCagir(
    istek: http.IncomingMessage,
    yanit: http.ServerResponse,
    ad: string,
    hamYol: string,
    cors: Record<string, string>,
  ): Promise<void> {
    const govde = await govdeOku(istek, PROGRAM_GOVDE_SINIRI);
    if (govde === 'buyuk') {
      hataYaz(yanit, 413, 'gecit-buyuk-govde', cors);
      return;
    }
    const yontem = istek.method ?? 'GET';
    const basliklar = new Headers();
    for (const [anahtar, deger] of Object.entries(suz(istek.headers, PROGRAMA_GITMEYEN, false))) {
      for (const tek of Array.isArray(deger) ? deger : [deger]) basliklar.append(anahtar, tek);
    }
    const programIstegi = new Request(`http://${HOST}:${port}${hamYol}`, {
      method: yontem,
      headers: basliklar,
      body: govde.length > 0 && yontem !== 'GET' && yontem !== 'HEAD' ? new Uint8Array(govde) : undefined,
    });

    let zamanlayici: NodeJS.Timeout | undefined;
    const zamanAsimi = new Promise<'zaman-asimi'>((coz) => {
      zamanlayici = setTimeout(() => coz('zaman-asimi'), zamanAsimiMs);
    });
    let sonuc: Response | null | 'zaman-asimi';
    let yanitGovdesi: Buffer;
    try {
      sonuc = await Promise.race([efCagir(ad, programIstegi), zamanAsimi]);
      yanitGovdesi = sonuc instanceof Response ? Buffer.from(await sonuc.arrayBuffer()) : Buffer.alloc(0);
    } catch (hata) {
      hataGunlugu('/functions/v1', 502, hata instanceof Error ? hata.name : 'bilinmeyen');
      hataYaz(yanit, 502, 'gecit-ust-akis', cors);
      return;
    } finally {
      clearTimeout(zamanlayici);
    }
    if (sonuc === 'zaman-asimi') {
      hataGunlugu('/functions/v1', 504);
      hataYaz(yanit, 504, 'gecit-zaman-asimi', cors);
      return;
    }
    if (sonuc === null) {
      hataYaz(yanit, 404, 'gecit-bulunamadi', cors);
      return;
    }
    if (sonuc.status >= 500) hataGunlugu('/functions/v1', sonuc.status);
    const basliklarYanit = suz(sonuc.headers, new Set([...BAGLANTI_BASLIKLARI, 'content-length']), true);
    basliklarYanit['content-length'] = String(yanitGovdesi.length);
    yanit.writeHead(sonuc.status, corsEkle(basliklarYanit, cors));
    yanit.end(yanitGovdesi);
  }

  // --- istek sırası ---------------------------------------------------------------------------------------------

  async function isle(istek: http.IncomingMessage, yanit: http.ServerResponse): Promise<void> {
    const ham = istek.url ?? '/';
    const soru = ham.indexOf('?');
    const yol = soru < 0 ? ham : ham.slice(0, soru);
    const sorgu = soru < 0 ? '' : ham.slice(soru);

    // (1) alan adı yeniden bağlama saldırısı: yalnız kendi adresimiz
    if (baslik(istek, 'host') !== `${HOST}:${port}`) {
      hataYaz(yanit, 403, 'gecit-yasak', {});
      return;
    }
    // (2) yabancı köken
    const koken = baslik(istek, 'origin');
    if (koken !== undefined && koken !== izinliKoken) {
      hataYaz(yanit, 403, 'gecit-yasak', {});
      return;
    }
    const cors = corsBasliklariAl(istek);
    // (3) ön uçuş
    if (istek.method === 'OPTIONS') {
      yanit.writeHead(204, cors);
      yanit.end();
      return;
    }
    // (3b) anahtarsız iki dosya kalıbı (G8): <img>, <video>, yeni pencere ve programların başlıksız fetch'i apikey
    // gönderemez; yetki adresteki belirteçtir. Kilitliyken servis sayılmaz → 401 gecit-kilitli.
    if (dosya.anahtarsizMi(istek.method ?? 'GET', yol)) {
      if (!acikMi()) {
        hataYaz(yanit, 401, 'gecit-kilitli', cors);
        return;
      }
      await dosya.anahtarsizIsle(istek, yanit, yol.slice(DOSYA_ONEKI.length), sorgu, cors);
      return;
    }
    // (4) anahtar
    const apikey = baslik(istek, 'apikey');
    const anonMu = apikey !== undefined && esitMi(apikey, anahtarlar.anon);
    const servisMi = apikey !== undefined && esitMi(apikey, anahtarlar.servis);
    const pencereden = koken !== undefined;
    const belirtec = tasiyiciBelirtec(istek);
    const servisYetkisi = esitMi(belirtec ?? '', anahtarlar.servis);
    if (!(anonMu || (servisMi && !pencereden)) || (pencereden && servisYetkisi)) {
      hataYaz(yanit, 401, 'gecit-yetkisiz', cors);
      return;
    }
    // (4b) kilit: servis yetkili istek (sunucu programlarının kendi çağrısı) yarıda kesilmesin diye serbest
    if (!acikMi() && !(servisMi && !pencereden)) {
      hataYaz(yanit, 401, 'gecit-kilitli', cors);
      return;
    }
    // (4c) belirteç: kullanıcı belirteci PostgREST'e ve programa gitmeden önce oturum döneminde doğrulanır;
    // okunamayan Authorization başlığı (servis yetkili istek dışında) kapalı devre reddedilir
    const dosyaYolu = yol === DOSYA_ONEKI || yol.startsWith(`${DOSYA_ONEKI}/`);
    const programYolu = yol === '/functions/v1' || yol.startsWith('/functions/v1/');
    const dogrulanacakYol = yol === '/rest/v1' || yol.startsWith('/rest/v1/') || programYolu || dosyaYolu;
    const okunamayanYetki = belirtec === null && baslik(istek, 'authorization') !== undefined && !(servisMi && !pencereden);
    if (
      dogrulanacakYol &&
      (okunamayanYetki ||
        (belirtec !== null &&
          !esitMi(belirtec, anahtarlar.anon) &&
          !servisYetkisi &&
          oturum.kullaniciyiDogrula(belirtec) === null))
    ) {
      hataYaz(yanit, 401, 'gecit-yetkisiz', cors);
      return;
    }
    // (4d) oturumsuz program çağrısı: buraya gelen belirteç doğrulanmış kullanıcının, servis anahtarı ya da anon'dur
    if (programYolu && (belirtec === null || esitMi(belirtec, anahtarlar.anon))) {
      hataYaz(yanit, 401, 'gecit-yetkisiz', cors);
      return;
    }
    // (5) yönlendirme
    if (yol === '/rest/v1' || yol.startsWith('/rest/v1/')) {
      // G2: storage şeması yalnız ağ geçidinin kendi dosya kayıtları içindir; public dışı profil başlığı reddedilir.
      for (const ad of ['accept-profile', 'content-profile']) {
        const profil = baslik(istek, ad);
        if (profil !== undefined && profil.trim() !== 'public') {
          hataYaz(yanit, 403, 'gecit-yasak', cors);
          return;
        }
      }
      await restIlet(istek, yanit, yol.slice('/rest/v1'.length), sorgu, cors);
      return;
    }
    if (yol.startsWith('/auth/v1/')) {
      await authYanitla(istek, yanit, yol.slice('/auth/v1'.length), new URLSearchParams(sorgu), cors);
      return;
    }
    if (yol.startsWith('/functions/v1/') && PROGRAM_ADI.test(yol.slice('/functions/v1/'.length))) {
      await programCagir(istek, yanit, yol.slice('/functions/v1/'.length), ham, cors);
      return;
    }
    if (dosyaYolu) {
      const servisDosya = servisMi && !pencereden && servisYetkisi;
      const kullanici =
        belirtec !== null && !servisYetkisi && !esitMi(belirtec, anahtarlar.anon)
          ? (oturum.kullaniciyiDogrula(belirtec)?.id ?? null)
          : null;
      await dosya.isle(istek, yanit, yol.slice(DOSYA_ONEKI.length), sorgu, {
        cors,
        belirtec: belirtec ?? anahtarlar.anon,
        servis: servisDosya,
        kullanici,
      });
      return;
    }
    hataYaz(yanit, 404, 'gecit-bulunamadi', cors);
  }

  const sunucu = http.createServer((istek, yanit) => {
    isle(istek, yanit).catch((hata: unknown) => {
      hataGunlugu('/', 502, hata instanceof Error ? hata.name : 'bilinmeyen');
      if (yanit.headersSent) yanit.destroy();
      else hataYaz(yanit, 502, 'gecit-ust-akis', {});
    });
  });

  function dinle(hedef: number): Promise<number | null> {
    return new Promise((coz) => {
      const hata = (): void => coz(null);
      sunucu.once('error', hata);
      sunucu.listen({ host: HOST, port: hedef, exclusive: true }, () => {
        sunucu.off('error', hata);
        coz((sunucu.address() as net.AddressInfo).port);
      });
    });
  }

  let verilen: number | null = null;
  if (girdi.tercihPort > 0 && !(await portAcikMi(girdi.tercihPort))) verilen = await dinle(girdi.tercihPort);
  verilen ??= await dinle(0);
  if (verilen === null) {
    ajan.destroy();
    throw new Error('ağ geçidi 127.0.0.1 üzerinde dinleyemedi');
  }
  port = verilen;

  let kapanis: Promise<void> | null = null;
  return {
    adres: `http://${HOST}:${port}`,
    port,
    kapat() {
      kapanis ??= new Promise<void>((coz) => {
        const zamanlayici = setTimeout(() => sunucu.closeAllConnections(), KAPANIS_BEKLEMESI_MS);
        sunucu.close(() => {
          clearTimeout(zamanlayici);
          ajan.destroy();
          coz();
        });
        sunucu.closeIdleConnections();
      });
      return kapanis;
    },
  };
}
