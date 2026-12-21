// Kong yerine geçen küçük ağ geçidi (deneme D3-B): supabase-js'in beklediği adres düzenini
// PostgREST'e çevirir.
//
//   node arac/gecit.mjs start | stop
//
// Dinleme varsayılan olarak yalnız 127.0.0.1:54403'tür (baslat({ port }) başka bir port seçer).
// Yollar:
//   /rest/v1/*        -> http://127.0.0.1:54402/*  (apikey denetimi, sonra akış olarak iletim)
//   /functions/v1/<ad>[/<kalan>][?sorgu]
//                     -> http://127.0.0.1:<EF portu>/<kalan>?sorgu  (apikey denetimi; D4a: Edge
//                        Function'lar Node kabuğunda koşar, port eşlemesi EF_PORTLARI; bilinmeyen
//                        ad 404 { "message": "Function not found" })
//   GET /auth/v1/user -> Authorization: Bearer jetonunu doğrular, kullanıcı özeti döner
//   GET /health       -> 200 { "ok": true } (apikey istemez)
//   OPTIONS /rest/v1/*, /functions/v1/*, /auth/v1/*
//                     -> 204 CORS ön-uçuşu (D4b): apikey istemez, üst akışa GİTMEZ
//   diğer her şey     -> 404
//
// Kong'dan tasarım farkları: apikey birebir karşılaştırılmaz, JWT imzası ve role (anon ya da
// service_role) doğrulanır; GoTrue yoktur (yalnız GET /auth/v1/user taklidi); /storage/v1 ve
// /realtime/v1 yoktur (404); CORS yalnız izin listesindeki kökenler içindir (aşağıda); yalnız
// 127.0.0.1 dinlenir.
//
// CORS (D4b): izinli köken app://ilkadim ile GECIT_CORS_KOKENLER ortam değişkeninde virgülle
// verilen ek kökenlerdir (kırpılır, boş parça atılır; TAM eşleşme, joker yok). Ön-uçuş (OPTIONS)
// bu ağ geçidinde yanıtlanır: Origin izinliyse 204 ve Access-Control-Allow-* başlıkları (istenen
// başlıklar aynen yankılanır; Access-Control-Request-Private-Network: true ise Allow-Private-Network
// de), değilse yine 204 ama CORS başlığı olmadan (tarayıcı engeller; durum kodu uydurulmaz).
// Diğer her yanıtta (iletilen yanıt, /auth/v1/user, /health, 401 / 404 / 502 / 504 JSON dahil)
// istekte Origin VARSA üst akışın tüm access-control-* başlıkları düşürülür ve izinli kökende
// ağ geçidinin kendisi TEK bir Access-Control-Allow-Origin, Vary ve Access-Control-Expose-Headers
// yazar. Düşürme zorunludur (ölçüldü): PostgREST 16.5, Origin gören her yanıta
// Access-Control-Allow-Origin: * ve kendi Expose-Headers listesini ekler; Edge Function'lar
// (supabase/functions/_shared/cors.ts) izin listesi dışındaki kökene sabit bir ACAO döner.
// Düşürülmezse tarayıcı çoklu ACAO değerini reddeder ya da yabancı köken * ile okur. Origin yoksa
// (Node istemcileri) üst akış başlıkları bugünkü gibi aynen geçer.
//
// İletimde yöntem, /rest/v1 sonrası yol ve sorgu dizesi aynen geçer; gövde akış olarak
// iletilir. host, connection ve hop-by-hop başlıklar düşer; /rest/v1 için apikey de düşer
// (PostgREST istemez); Authorization, Prefer, Accept, Content-Type, Range, Accept-Profile,
// Content-Profile aynen geçer ve Authorization yoksa EKLENMEZ (PostgREST o zaman anon rolünü
// kullanır). /functions/v1 için apikey, Authorization, Content-Type, x-client-info ve diğer
// başlıkların hepsi aynen geçer (Edge Function istemci başlıklarını kendisi okur). Yanıtta durum
// kodu, başlıklar (supabase-js count değerini Content-Range başlığından okur) ve gövde aynen
// döner. Üst akış 15 sn içinde yanıt vermezse 504, bağlantı hatasında 502 döner.
//
// Üst akış bağlantıları (D4b): canlı tutma kapalıdır (UST_AKIS_AJANI; gerekçe ve ölçüm
// olcum/d4-gecit.json içindedir): 32'ye kadar eşzamanlı istekte her istek yeni bağlantı açar;
// fazlası kuyrukta boşalan soketi yeniden kullanır (maxSockets 32). Gövdesiz GET / HEAD
// isteği, üst akıştan yanıt başlığı gelmeden bağlantı sıfırlanırsa (ECONNRESET / EPIPE / socket
// hang up) TEK kez ve yeni bağlantıyla (agent: false) yinelenir; zaman aşımı yinelenmez. POST
// yinelenmez: idempotens bilinmez.
//
// Günlük (varsayılan veri/gecit.log): zaman, yöntem, yol (sorgusuz), durum, ms. Başlık
// değerleri (apikey, Authorization) ASLA yazılmaz. pid varsayılan olarak veri/gecit.pid
// dosyasındadır. baslat({ pidDosyasi, gunlukDosyasi }) başka bir örneğin kendi dosyalarını
// seçmesini sağlar: ikinci örnek (ör. 54413) ilk örneğin pid ve günlük dosyalarına ASLA
// dokunmaz. İçe aktarmak yan etki üretmez; komut satırı yalnız doğrudan çalıştırmada devreye girer.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { dogrula } from './jwt.mjs';
import { VERI } from './pg-ortak.mjs';
import {
  DINLEME_ADRESI,
  POSTGREST_PORTU,
  cikisBekle,
  portAcikMi,
  surecAdi,
  surecCanliMi,
} from './postgrest.mjs';

export const GECIT_PORTU = 54403;
export const GUNLUK_DOSYASI = path.join(VERI, 'gecit.log');
export const PID_DOSYASI = path.join(VERI, 'gecit.pid');

// Edge Function adı -> Node kabuğunda dinlediği port (arac/ef-kos.mjs bu portlarda başlatır).
export const EF_PORTLARI = Object.freeze({
  health: 54421,
  'manage-fees': 54422,
  'manage-child-documents': 54423,
  'document-pdf': 54424,
});

// Üst akış (PostgREST ve Edge Function süreçleri) bağlantı havuzu: canlı tutma KAPALI (D4b).
// Gerekçe (arac/gecit-sondaj.mjs, olcum/d4-gecit.json): PostgREST boşta kalan bağlantıyı
// kapatmaz (65 sn tavanı içinde FIN ya da RST yok; elle yapılan 330 sn'lik keşif ölçümünde de
// yok). "Sunucu önce kapatıyor" varsayımına dayanan bir boşta zaman aşımı (agent timeout) bu
// yüzden bayat soket sorununu çözemezdi. D4a günlüğündeki 14 satırlık 502'nin üçü otomatik duman
// denemelerindeydi (ilki PostgREST'in başlatılmasından 0,5 sn önce); onbiri PostgREST sürekli
// ayaktayken Electron oturumlarında, duraklamadan sonraki ilk istekte çıktı (süre GET'te iki,
// POST'ta tek bağlantı denemesiyle uyumlu: çıkarım). Sondaj bunu Node istemcileriyle yalnız
// nadiren yeniden üretebildi (eski kod, uzun bekleme sonrası bir POST); nedeni kesinleşmedi.
// 32'ye kadar eşzamanlı istekte her istek yeni bağlantı açar; fazlası kuyrukta boşalan soketi
// yeniden kullanır (maxSockets 32). Maliyet ölçüldü ve küçüktür
// (olcum/d4-gecit.json, yontemKarsilastirma). maxSockets eşzamanlı üst akış bağlantısını sınırlar,
// fazlası kuyruğa girer. timeoutMs yalnız canlı tutma AÇIKKEN anlamlıdır (boşta soketi bu kadar ms
// sonra kapatır; sondajın karşılaştırma ölçümü kullanır).
export const UST_AKIS_AJANI = Object.freeze({ keepAlive: false, maxSockets: 32, timeoutMs: null });

function ajanKur(ayar) {
  const secenekler = { keepAlive: ayar.keepAlive, maxSockets: ayar.maxSockets };
  if (ayar.keepAlive && typeof ayar.timeoutMs === 'number') secenekler.timeout = ayar.timeoutMs;
  return new http.Agent(secenekler);
}

const UST_AKIS_ZAMAN_ASIMI_MS = 15000;
const CIKIS_BEKLEME_MS = 5000;
const REST_ONEKI = '/rest/v1';
const FONKSIYON_ONEKI = '/functions/v1';
const AUTH_ONEKI = '/auth/v1';

// CORS (D4b). app://ilkadim, Electron masaüstü uygulamasının kökenidir (app şeması).
export const CORS_VARSAYILAN_KOKEN = 'app://ilkadim';
export const CORS_ORTAM_DEGISKENI = 'GECIT_CORS_KOKENLER';
// Ön-uçuş yalnız bu üç önekte yanıtlanır; diğer OPTIONS istekleri bugünkü dallara düşer.
const CORS_ONUCUS_ONEKLERI = [REST_ONEKI, FONKSIYON_ONEKI, AUTH_ONEKI];
const CORS_YONTEMLER = 'GET, POST, PUT, PATCH, DELETE, OPTIONS';
// İstek Access-Control-Request-Headers göndermediyse yanıtlanan sabit liste (supabase-js başlıkları).
const CORS_ISTEK_BASLIKLARI =
  'apikey, authorization, content-type, x-client-info, prefer, range, accept-profile, content-profile, x-supabase-api-version';
const CORS_ACIGA_CIKAN_BASLIKLAR = 'content-range, content-location, x-supabase-api-version, sb-gateway-version';
const CORS_ONUCUS_ONBELLEK_SN = '600';

// Hop-by-hop başlıklar ve ağ geçidinin kendi ürettiği başlıklar iletilmez.
const HOP_BY_HOP = ['host', 'connection', 'keep-alive', 'transfer-encoding', 'upgrade', 'te', 'trailer', 'expect'];
// /rest/v1: apikey de düşer (PostgREST istemez).
const ISTEK_DUSURULEN = new Set([...HOP_BY_HOP, 'apikey']);
// /functions/v1: apikey ve Authorization Edge Function'a aynen gider.
const FONKSIYON_ISTEK_DUSURULEN = new Set(HOP_BY_HOP);
const YANIT_DUSURULEN = new Set([
  'connection',
  'keep-alive',
  'transfer-encoding',
  'upgrade',
  'te',
  'trailer',
]);

// En yakın sıra yöntemi: sıralı n değerde p. yüzdelik = sıra ceil(p/100 * n) (1 tabanlı).
export function yuzdelik(degerler, p) {
  if (degerler.length === 0) return null;
  const sirali = [...degerler].sort((a, b) => a - b);
  const sira = Math.max(1, Math.ceil((p / 100) * sirali.length));
  return sirali[sira - 1];
}

function yuvarla(deger) {
  return deger === null ? null : Math.round(deger * 100) / 100;
}

// --- CORS yardımcıları (D4b) ----------------------------------------------------------------

// GECIT_CORS_KOKENLER: virgülle ayrılmış ek kökenler (kırpılır, boş parça atılır). TAM eşleşme.
function corsKokenleriniOku(ortam = process.env) {
  const ek = String(ortam[CORS_ORTAM_DEGISKENI] ?? '')
    .split(',')
    .map((koken) => koken.trim())
    .filter((koken) => koken !== '');
  return new Set([CORS_VARSAYILAN_KOKEN, ...ek]);
}

// İsteğin CORS durumu: Origin başlığı var mı, izin listesinde mi.
function corsBaglami(istek, kokenler) {
  const kaynak = istek.headers.origin;
  const originVar = typeof kaynak === 'string';
  return { originVar, izinli: originVar && kokenler.has(kaynak), kaynak: originVar ? kaynak : null };
}

// Aynı başlık (büyük / küçük harf duyarsız) başlık nesnesinde YALNIZ BİR KEZ bulunur: Node'da
// writeHead yalnız nesneyle çağrılırsa her anahtar kendi yazımıyla gider ve iki yazım iki
// başlık üretir. Üst akış anahtarları küçük harftir; eşini silip kanonik yazımı koyarız.
function basligiAyarla(basliklar, ad, deger) {
  const kucuk = ad.toLowerCase();
  for (const mevcut of Object.keys(basliklar)) {
    if (mevcut.toLowerCase() === kucuk) delete basliklar[mevcut];
  }
  basliklar[ad] = deger;
}

// Üst akışın Vary değeri + Origin, TEK değerde; Origin (ya da *) zaten varsa tekrarlanmaz.
function varyDegeri(basliklar) {
  const mevcutAd = Object.keys(basliklar).find((ad) => ad.toLowerCase() === 'vary');
  const parcalar =
    mevcutAd === undefined
      ? []
      : String(basliklar[mevcutAd])
          .split(',')
          .map((parca) => parca.trim())
          .filter((parca) => parca !== '');
  if (!parcalar.some((parca) => parca === '*' || parca.toLowerCase() === 'origin')) parcalar.push('Origin');
  return parcalar.join(', ');
}

// İzinli kökende ağ geçidinin kendi CORS yanıt başlıklarını ekler (izinli değilse dokunmaz).
function corsEkle(basliklar, cors) {
  if (!cors.izinli) return basliklar;
  basligiAyarla(basliklar, 'Vary', varyDegeri(basliklar));
  basligiAyarla(basliklar, 'Access-Control-Allow-Origin', cors.kaynak);
  basligiAyarla(basliklar, 'Access-Control-Expose-Headers', CORS_ACIGA_CIKAN_BASLIKLAR);
  return basliklar;
}

function corsOnUcusYoluMu(yol) {
  return CORS_ONUCUS_ONEKLERI.some((onek) => yol === onek || yol.startsWith(`${onek}/`));
}

// Ön-uçuş: apikey istemez ve üst akışa gitmez. Köken izinli değilse (ya da Origin yoksa) 204
// yine döner ama HİÇBİR CORS başlığı yazılmaz; engellemeyi tarayıcı yapar.
function onUcusYaniti(istek, yanit, cors) {
  const basliklar = { 'content-length': '0' };
  if (cors.izinli) {
    basliklar.Vary = 'Origin';
    basliklar['Access-Control-Allow-Origin'] = cors.kaynak;
    basliklar['Access-Control-Allow-Methods'] = CORS_YONTEMLER;
    const istenen = istek.headers['access-control-request-headers'];
    basliklar['Access-Control-Allow-Headers'] =
      typeof istenen === 'string' && istenen.trim() !== '' ? istenen : CORS_ISTEK_BASLIKLARI;
    basliklar['Access-Control-Max-Age'] = CORS_ONUCUS_ONBELLEK_SN;
    if (String(istek.headers['access-control-request-private-network'] ?? '').toLowerCase() === 'true') {
      basliklar['Access-Control-Allow-Private-Network'] = 'true';
    }
  }
  yanit.writeHead(204, basliklar);
  yanit.end();
}

function jsonYanit(yanit, durum, nesne, cors = null) {
  const govde = JSON.stringify(nesne);
  const basliklar = {
    'content-type': 'application/json; charset=utf-8',
    'content-length': Buffer.byteLength(govde),
  };
  yanit.writeHead(durum, cors === null ? basliklar : corsEkle(basliklar, cors));
  yanit.end(govde);
}

// Anon ya da service_role rollü, imzası ve süresi geçerli bir JWT apikey olarak kabul edilir.
function apikeyGecerliMi(istek) {
  const anahtar = istek.headers.apikey;
  if (typeof anahtar !== 'string') return false;
  const iddialar = dogrula(anahtar);
  return iddialar !== null && (iddialar.role === 'anon' || iddialar.role === 'service_role');
}

function apikeyYok(yanit, cors) {
  jsonYanit(yanit, 401, { message: 'No API key found in request' }, cors);
}

// GoTrue GET /user taklidi: yalnız Authorization: Bearer jetonu doğrulanır.
function kullaniciYaniti(istek, yanit, cors) {
  const baslik = istek.headers.authorization;
  const eslesme = typeof baslik === 'string' ? /^Bearer\s+(\S+)$/i.exec(baslik) : null;
  const iddialar = eslesme ? dogrula(eslesme[1]) : null;
  if (iddialar === null) {
    jsonYanit(yanit, 401, { code: 401, error_code: 'bad_jwt', msg: 'invalid JWT' }, cors);
    return;
  }
  if (typeof iddialar.sub !== 'string') {
    jsonYanit(yanit, 403, { code: 403, error_code: 'bad_jwt', msg: 'invalid claim: missing sub claim' }, cors);
    return;
  }
  jsonYanit(
    yanit,
    200,
    {
      id: iddialar.sub,
      aud: iddialar.aud ?? 'authenticated',
      role: iddialar.role,
      email: iddialar.email ?? '',
      app_metadata: iddialar.app_metadata ?? {},
      user_metadata: iddialar.user_metadata ?? {},
      created_at: new Date(iddialar.iat * 1000).toISOString(),
    },
    cors,
  );
}

// Günlük satırına giren yol tek satırlık ve yazdırılabilir tutulur.
function guvenliYol(yol) {
  return yol.replace(/[^\x21-\x7e]/g, '?').slice(0, 200);
}

function istekBasliklari(istek, dusurulen = ISTEK_DUSURULEN) {
  const basliklar = {};
  for (const [ad, deger] of Object.entries(istek.headers)) {
    if (dusurulen.has(ad) || ad.startsWith('proxy-')) continue;
    basliklar[ad] = deger;
  }
  return basliklar;
}

// Origin gelmişse üst akışın access-control-* başlıkları düşer (ağ geçidinin CORS kararı tek
// geçerli karardır); izinli kökende ağ geçidinin kendi başlıkları eklenir. Origin yoksa üst akış
// başlıkları bugünkü gibi aynen geçer.
function yanitBasliklari(ustYanit, cors) {
  const basliklar = {};
  for (const [ad, deger] of Object.entries(ustYanit.headers)) {
    if (YANIT_DUSURULEN.has(ad) || ad.startsWith('proxy-')) continue;
    if (cors.originVar && ad.startsWith('access-control-')) continue;
    basliklar[ad] = deger;
  }
  return corsEkle(basliklar, cors);
}

// İstek gövde taşıyor mu? (Content-Length 0'dan büyük ya da Transfer-Encoding var.)
function govdeVarMi(istek) {
  if (istek.headers['transfer-encoding'] !== undefined) return true;
  const uzunluk = istek.headers['content-length'];
  return uzunluk !== undefined && uzunluk !== '0';
}

// Üst akış bağlantısı yanıt başlığı gelmeden koptu mu? (ECONNRESET / EPIPE ya da 'socket hang up')
function baglantiSifirlandiMi(hata) {
  return ['ECONNRESET', 'EPIPE'].includes(hata?.code) || /socket hang up/i.test(hata?.message ?? '');
}

// Üst akışa yönlendirme. Gövde varsa istekten üst akışa akıtılır, yoksa istek hemen bitirilir.
// Yeniden kullanılan bir canlı tutma bağlantısı yanıt başlığı gelmeden sıfırlanırsa, gövdesiz
// GET / HEAD isteği TEK kez ve YENİ bir bağlantıyla yinelenir (agent: false; havuzdaki öbür
// soketler de aynı anda bayatlamış olabilir, yineleme onlardan almaz). POST yinelenmez: idempotens
// bilinmez. hedef: { port, dusurulen } çağrı başınadır (varsayılan: PostgREST portu ve /rest/v1
// başlık kümesi); /functions/v1 kendi portunu ve kümesini verir.
function ustAkisaYonlendir(istek, yanit, ustYol, ctx, hedef = null, deneme = 0) {
  const ustPort = hedef?.port ?? ctx.ustPort;
  const dusurulen = hedef?.dusurulen ?? ISTEK_DUSURULEN;
  const cors = corsBaglami(istek, ctx.corsKokenleri);
  let zamanAsimi = false;
  const ustIstek = http.request(
    {
      ...(deneme === 0 ? { agent: ctx.agent } : { agent: false }),
      host: DINLEME_ADRESI,
      port: ustPort,
      method: istek.method,
      path: ustYol,
      headers: istekBasliklari(istek, dusurulen),
    },
    (ustYanit) => {
      yanit.writeHead(ustYanit.statusCode, ustYanit.statusMessage, yanitBasliklari(ustYanit, cors));
      ustYanit.pipe(yanit);
      ustYanit.once('error', () => yanit.destroy());
    },
  );
  const zamanlayici = setTimeout(() => {
    zamanAsimi = true;
    ustIstek.destroy(new Error('üst akış zaman aşımı'));
  }, UST_AKIS_ZAMAN_ASIMI_MS);
  ustIstek.once('close', () => clearTimeout(zamanlayici));
  yanit.once('close', () => {
    clearTimeout(zamanlayici);
    if (!yanit.writableFinished) ustIstek.destroy();
  });
  ustIstek.once('error', (hata) => {
    if (yanit.headersSent || yanit.destroyed) {
      yanit.destroy();
      return;
    }
    const yinelenebilir = (istek.method === 'GET' || istek.method === 'HEAD') && !govdeVarMi(istek);
    if (deneme === 0 && yinelenebilir && !zamanAsimi && baglantiSifirlandiMi(hata)) {
      ustAkisaYonlendir(istek, yanit, ustYol, ctx, hedef, 1);
      return;
    }
    if (zamanAsimi) jsonYanit(yanit, 504, { message: 'Gateway Timeout' }, cors);
    else jsonYanit(yanit, 502, { message: 'Bad Gateway' }, cors);
  });
  istek.once('error', () => ustIstek.destroy());
  if (govdeVarMi(istek)) istek.pipe(ustIstek);
  else ustIstek.end();
}

// Ağ geçidini yalnız 127.0.0.1:port üzerinde başlatır. hedef http://127.0.0.1:<port> olmalıdır.
// pidDosyasi ve gunlukDosyasi ÖRNEĞE özgüdür: örnek içindeki tüm pid okuma / yazma / silme ve
// günlük bu dosyalarla yapılır; varsayılanlar (veri/gecit.pid, veri/gecit.log) yalnız
// varsayılan örneğe (54403, CLI start / stop) aittir. Başka portta açılan örnek ASLA varsayılan
// dosyalara dokunmaz: dokunsa, çalışan 54403 örneğinin pid dosyasını ezerdi ve durdururken silerdi.
export async function baslat({
  port = GECIT_PORTU,
  hedef = `http://${DINLEME_ADRESI}:${POSTGREST_PORTU}`,
  pidDosyasi = PID_DOSYASI,
  gunlukDosyasi = GUNLUK_DOSYASI,
  ustAkisAjani = UST_AKIS_AJANI,
} = {}) {
  const ust = new URL(hedef);
  if (ust.protocol !== 'http:' || ust.hostname !== DINLEME_ADRESI || ust.port === '') {
    throw new Error(`hedef http://${DINLEME_ADRESI}:<port> biçiminde olmalı`);
  }
  const eskiPid = pidOku(pidDosyasi);
  if (eskiPid !== null && eskiPid !== process.pid && surecCanliMi(eskiPid) && (await portAcikMi(port))) {
    throw new Error(`Ağ geçidi zaten çalışıyor (pid ${eskiPid}, ${DINLEME_ADRESI}:${port}); önce durdurulmalı`);
  }

  fs.mkdirSync(path.dirname(gunlukDosyasi), { recursive: true });
  fs.mkdirSync(path.dirname(pidDosyasi), { recursive: true });
  const gunluk = fs.createWriteStream(gunlukDosyasi, { flags: 'a' });
  gunluk.on('error', () => {});
  const ctx = {
    ustPort: Number(ust.port),
    agent: ajanKur(ustAkisAjani),
    corsKokenleri: corsKokenleriniOku(),
  };
  const sureler = [];
  let istekSayisi = 0;

  const sunucu = http.createServer((istek, yanit) => {
    const bas = performance.now();
    const yontem = istek.method ?? '-';
    const ham = typeof istek.url === 'string' ? istek.url : '/';
    const yol = ham.split('?')[0];
    yanit.once('close', () => {
      const ms = performance.now() - bas;
      istekSayisi += 1;
      sureler.push(ms);
      const durum = yanit.headersSent ? yanit.statusCode : '-';
      gunluk.write(`${new Date().toISOString()} ${yontem} ${guvenliYol(yol)} ${durum} ${ms.toFixed(1)}\n`);
    });

    const cors = corsBaglami(istek, ctx.corsKokenleri);

    if (yontem === 'OPTIONS' && corsOnUcusYoluMu(yol)) {
      onUcusYaniti(istek, yanit, cors);
      return;
    }
    if (yol === '/health' && (yontem === 'GET' || yontem === 'HEAD')) {
      jsonYanit(yanit, 200, { ok: true }, cors);
      return;
    }
    if (yol === REST_ONEKI || yol.startsWith(`${REST_ONEKI}/`)) {
      if (!apikeyGecerliMi(istek)) {
        apikeyYok(yanit, cors);
        return;
      }
      const kalan = ham.slice(REST_ONEKI.length);
      let ustYol = kalan;
      if (kalan === '') ustYol = '/';
      else if (kalan.startsWith('?')) ustYol = `/${kalan}`;
      ustAkisaYonlendir(istek, yanit, ustYol, ctx);
      return;
    }
    if (yol === FONKSIYON_ONEKI || yol.startsWith(`${FONKSIYON_ONEKI}/`)) {
      if (!apikeyGecerliMi(istek)) {
        apikeyYok(yanit, cors);
        return;
      }
      const hedefEf = fonksiyonHedefi(ham);
      if (hedefEf === null) {
        jsonYanit(yanit, 404, { message: 'Function not found' }, cors);
        return;
      }
      ustAkisaYonlendir(istek, yanit, hedefEf.ustYol, ctx, {
        port: hedefEf.port,
        dusurulen: FONKSIYON_ISTEK_DUSURULEN,
      });
      return;
    }
    if (yol === `${AUTH_ONEKI}/user` && yontem === 'GET') {
      if (!apikeyGecerliMi(istek)) {
        apikeyYok(yanit, cors);
        return;
      }
      kullaniciYaniti(istek, yanit, cors);
      return;
    }
    jsonYanit(yanit, 404, { message: 'Not found' }, cors);
  });
  sunucu.keepAliveTimeout = 30000;

  try {
    await new Promise((coz, reddet) => {
      sunucu.once('error', reddet);
      sunucu.listen(port, DINLEME_ADRESI, () => {
        sunucu.off('error', reddet);
        coz();
      });
    });
  } catch (hata) {
    ctx.agent.destroy();
    gunluk.end();
    throw new Error(`Ağ geçidi ${DINLEME_ADRESI}:${port} dinlenemedi (${hata.code ?? hata.message})`);
  }
  sunucu.on('error', (hata) => console.error(`GECIT_UYARI sunucu hatası: ${hata.code ?? hata.message}`));
  fs.writeFileSync(pidDosyasi, String(process.pid), 'utf8');
  gunluk.write(`# ${new Date().toISOString()} gecit baslatildi ${DINLEME_ADRESI}:${port} hedef ${DINLEME_ADRESI}:${ctx.ustPort}\n`);

  let durduruldu = false;
  async function durdur() {
    if (durduruldu) return;
    durduruldu = true;
    await new Promise((coz) => {
      sunucu.close(() => coz());
      sunucu.closeAllConnections();
    });
    ctx.agent.destroy();
    await new Promise((coz) => {
      gunluk.end(`# ${new Date().toISOString()} gecit durdu\n`, coz);
    });
    if (pidOku(pidDosyasi) === process.pid) pidSil(pidDosyasi);
  }

  function istatistik() {
    return {
      istekSayisi,
      p50: yuvarla(yuzdelik(sureler, 50)),
      p95: yuvarla(yuzdelik(sureler, 95)),
    };
  }

  return { port, durdur, istatistik };
}

function pidOku(dosya = PID_DOSYASI) {
  try {
    const pid = Number.parseInt(fs.readFileSync(dosya, 'utf8').trim(), 10);
    return Number.isInteger(pid) && pid > 0 ? pid : null;
  } catch {
    return null;
  }
}

function pidSil(dosya = PID_DOSYASI) {
  fs.rmSync(dosya, { force: true });
}

// /functions/v1/<ad>[/<kalan>][?sorgu] -> { port, ustYol } ya da ad bilinmiyorsa null.
// ustYol Edge Function sürecine gider: '/<kalan>' (kalan boşsa '/') + sorgu dizesi aynen.
function fonksiyonHedefi(ham) {
  const sonrasi = ham.slice(FONKSIYON_ONEKI.length);
  const sorguKonumu = sonrasi.indexOf('?');
  const yolKismi = sorguKonumu === -1 ? sonrasi : sonrasi.slice(0, sorguKonumu);
  const sorgu = sorguKonumu === -1 ? '' : sonrasi.slice(sorguKonumu);
  const parcalar = yolKismi.split('/');
  const ad = parcalar[1] ?? '';
  if (!Object.hasOwn(EF_PORTLARI, ad)) return null;
  const kalan = parcalar.slice(2).join('/');
  return { port: EF_PORTLARI[ad], ustYol: `/${kalan}${sorgu}` };
}

// --- komut satırı --------------------------------------------------------------------------

function kullanimYaz() {
  console.error('Kullanım: node arac/gecit.mjs start | stop');
}

// start: ön planda kalır; Ctrl+C ile temiz kapanır.
async function onPlandaBaslat() {
  const gecit = await baslat();
  console.log(
    `Ağ geçidi çalışıyor: pid ${process.pid}, ${DINLEME_ADRESI}:${gecit.port} -> ${DINLEME_ADRESI}:${POSTGREST_PORTU}. Durdurmak için Ctrl+C ya da: node arac/gecit.mjs stop`,
  );
  const kapat = () => {
    gecit
      .durdur()
      .catch(() => {})
      .finally(() => process.exit(0));
  };
  process.once('SIGINT', kapat);
  process.once('SIGBREAK', kapat);
  return 0;
}

// stop: pid dosyasındaki süreç node.exe ise VE ağ geçidi portu açıksa öldürülür. Aksi hâlde
// pid bayattır (numara başka bir programa geçmiş olabilir): süreç öldürülmez, yalnız dosya silinir.
async function durdurKomutu() {
  const pid = pidOku();
  if (pid === null) {
    console.log('Ağ geçidi zaten durmuş (pid dosyası yok)');
    return 0;
  }
  if (!surecCanliMi(pid)) {
    pidSil();
    console.log(`Ağ geçidi zaten durmuş (bayat pid dosyası ${pid} silindi)`);
    return 0;
  }
  const ad = surecAdi(pid);
  const portAcik = await portAcikMi(GECIT_PORTU);
  if (ad !== 'node.exe' || !portAcik) {
    pidSil();
    console.log(
      `pid ${pid} ağ geçidi değil (ad ${ad ?? 'doğrulanamadı'}, port ${portAcik ? 'açık' : 'kapalı'}); öldürülmedi, bayat pid dosyası silindi`,
    );
    return 0;
  }
  process.kill(pid);
  if (!(await cikisBekle(pid, CIKIS_BEKLEME_MS))) {
    throw new Error(`pid ${pid} ${CIKIS_BEKLEME_MS / 1000} sn içinde çıkmadı`);
  }
  pidSil();
  console.log(`Ağ geçidi durduruldu (pid ${pid})`);
  return 0;
}

// Çıkış kodunu döndürür.
async function main(argumanlar) {
  const [komut] = argumanlar;
  switch (komut) {
    case 'start':
      return onPlandaBaslat();
    case 'stop':
      return durdurKomutu();
    default:
      kullanimYaz();
      return 2;
  }
}

if (import.meta.main) {
  main(process.argv.slice(2)).then(
    (kod) => {
      process.exitCode = kod;
    },
    (hata) => {
      console.error(`HATA: ${hata.message}`);
      process.exitCode = 1;
    },
  );
}
