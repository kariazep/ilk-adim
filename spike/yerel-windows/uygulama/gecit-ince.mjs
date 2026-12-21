// Uygulamanın ince ağ geçidi (D5a-B): supabase-js'in beklediği adres düzenini PostgREST'e çevirir.
//
// Neden ayrı bir kopya: arac/gecit.mjs apikey'i arac/jwt.mjs ile doğrular; o modül gizli değeri deponun SABİT
// yolundaki dosyadan okur (modül konumundan hesaplanan veri klasörü, enjekte edilemez). Paketli uygulamada o
// yol uygulama.asar içine düşer ve dosya yoktur; her apikey reddedilirdi. Geliştirme kipinde ise deponun
// kendi gizlisi okunurdu (kullanılmaz). Bu kopya gizliyi PARAMETRE olarak alır; geri kalan davranış D4b'de
// ölçülen arac/gecit.mjs ile aynıdır (CORS, canlı tutma kapalı, tek yineleme).
//
// Dinleme yalnız 127.0.0.1:54403'tür. Yollar:
//   /rest/v1/*        -> http://127.0.0.1:54481/*  (apikey denetimi, sonra akış olarak iletim)
//   GET /auth/v1/user -> Authorization: Bearer jetonunu doğrular, kullanıcı özeti döner
//   GET /health       -> 200 { "ok": true } (apikey istemez)
//   OPTIONS /rest/v1/*, /functions/v1/*, /auth/v1/*
//                     -> 204 CORS ön-uçuşu: apikey istemez, üst akışa GİTMEZ
//   /functions/v1, /storage/v1, /realtime/v1 ve diğer her şey -> 404 (bu denemede yoktur)
//
// apikey birebir karşılaştırılmaz: HS256 imzası, süresi ve role (anon ya da service_role) doğrulanır.
//
// CORS: izinli köken YALNIZ app://ilkadim'dir (TAM eşleşme, joker yok). Origin gelen her yanıtta üst akışın
// access-control-* başlıkları düşürülür ve izinli kökende ağ geçidinin kendisi TEK bir Access-Control-Allow-Origin,
// Vary ve Access-Control-Expose-Headers yazar: PostgREST 16.5, Origin gören her yanıta Access-Control-Allow-Origin: *
// ekler ve düşürülmezse tarayıcı çoklu değeri reddeder. Origin yoksa (Node istemcileri) üst akış başlıkları aynen geçer.
//
// Üst akış bağlantıları: canlı tutma kapalıdır (maxSockets 32). Gövdesiz GET / HEAD isteği, üst akıştan yanıt
// başlığı gelmeden bağlantı sıfırlanırsa TEK kez ve yeni bağlantıyla yinelenir; zaman aşımı yinelenmez; POST
// yinelenmez. Üst akış 15 sn içinde yanıt vermezse 504, bağlantı hatasında 502 döner.
//
// Günlük (gunluk/gecit.log): zaman, yöntem, yol (sorgusuz), durum, ms. Başlık değerleri (apikey, Authorization)
// ASLA yazılmaz. İçe aktarmak yan etki üretmez.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { dogrula } from './oturum.mjs';
import { HOST, KOK_ADRES, PORTLAR } from './yollar.mjs';

export const GECIT_KAYNAGI = 'uygulama/gecit-ince.mjs';

const UST_AKIS_ZAMAN_ASIMI_MS = 15000;
const REST_ONEKI = '/rest/v1';
const FONKSIYON_ONEKI = '/functions/v1';
const AUTH_ONEKI = '/auth/v1';

const CORS_ONUCUS_ONEKLERI = [REST_ONEKI, FONKSIYON_ONEKI, AUTH_ONEKI];
const CORS_YONTEMLER = 'GET, POST, PUT, PATCH, DELETE, OPTIONS';
// İstek Access-Control-Request-Headers göndermediyse yanıtlanan sabit liste (supabase-js başlıkları).
const CORS_ISTEK_BASLIKLARI =
  'apikey, authorization, content-type, x-client-info, prefer, range, accept-profile, content-profile, x-supabase-api-version';
const CORS_ACIGA_CIKAN_BASLIKLAR = 'content-range, content-location, x-supabase-api-version, sb-gateway-version';
const CORS_ONUCUS_ONBELLEK_SN = '600';

// Hop-by-hop başlıklar iletilmez; /rest/v1 için apikey de düşer (PostgREST istemez).
const HOP_BY_HOP = ['host', 'connection', 'keep-alive', 'transfer-encoding', 'upgrade', 'te', 'trailer', 'expect'];
const ISTEK_DUSURULEN = new Set([...HOP_BY_HOP, 'apikey']);
const YANIT_DUSURULEN = new Set(['connection', 'keep-alive', 'transfer-encoding', 'upgrade', 'te', 'trailer']);

// --- CORS yardımcıları ------------------------------------------------------------------------

// İsteğin CORS durumu: Origin başlığı var mı, izin listesinde mi.
function corsBaglami(istek) {
  const kaynak = istek.headers.origin;
  const originVar = typeof kaynak === 'string';
  return { originVar, izinli: originVar && kaynak === KOK_ADRES, kaynak: originVar ? kaynak : null };
}

// Aynı başlık (büyük / küçük harf duyarsız) başlık nesnesinde YALNIZ BİR KEZ bulunur: Node'da writeHead yalnız
// nesneyle çağrılırsa her anahtar kendi yazımıyla gider ve iki yazım iki başlık üretir.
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

// Ön-uçuş: apikey istemez ve üst akışa gitmez. Köken izinli değilse (ya da Origin yoksa) 204 yine döner ama
// HİÇBİR CORS başlığı yazılmaz; engellemeyi tarayıcı yapar.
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

function jsonYanit(yanit, durum, nesne, cors) {
  const govde = JSON.stringify(nesne);
  const basliklar = {
    'content-type': 'application/json; charset=utf-8',
    'content-length': Buffer.byteLength(govde),
  };
  yanit.writeHead(durum, corsEkle(basliklar, cors));
  yanit.end(govde);
}

// --- istek işleme -----------------------------------------------------------------------------

// Anon ya da service_role rollü, imzası ve süresi geçerli bir JWT apikey olarak kabul edilir.
function apikeyGecerliMi(istek, jwtGizli) {
  const anahtar = istek.headers.apikey;
  if (typeof anahtar !== 'string') return false;
  const iddialar = dogrula(anahtar, jwtGizli);
  return iddialar !== null && (iddialar.role === 'anon' || iddialar.role === 'service_role');
}

function apikeyYok(yanit, cors) {
  jsonYanit(yanit, 401, { message: 'No API key found in request' }, cors);
}

// GoTrue GET /user taklidi: yalnız Authorization: Bearer jetonu doğrulanır.
function kullaniciYaniti(istek, yanit, cors, jwtGizli) {
  const baslik = istek.headers.authorization;
  const eslesme = typeof baslik === 'string' ? /^Bearer\s+(\S+)$/i.exec(baslik) : null;
  const iddialar = eslesme ? dogrula(eslesme[1], jwtGizli) : null;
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

function istekBasliklari(istek) {
  const basliklar = {};
  for (const [ad, deger] of Object.entries(istek.headers)) {
    if (ISTEK_DUSURULEN.has(ad) || ad.startsWith('proxy-')) continue;
    basliklar[ad] = deger;
  }
  return basliklar;
}

// Origin gelmişse üst akışın access-control-* başlıkları düşer (ağ geçidinin CORS kararı tek geçerli karardır);
// izinli kökende ağ geçidinin kendi başlıkları eklenir. Origin yoksa üst akış başlıkları aynen geçer.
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

// Üst akışa yönlendirme. Gövde varsa istekten üst akışa akıtılır, yoksa istek hemen bitirilir. Gövdesiz GET / HEAD
// isteği bağlantı sıfırlanırsa TEK kez ve yeni bir bağlantıyla yinelenir (agent: false).
function ustAkisaYonlendir(istek, yanit, ustYol, ctx, deneme = 0) {
  const cors = corsBaglami(istek);
  let zamanAsimi = false;
  const ustIstek = http.request(
    {
      ...(deneme === 0 ? { agent: ctx.agent } : { agent: false }),
      host: HOST,
      port: ctx.ustPort,
      method: istek.method,
      path: ustYol,
      headers: istekBasliklari(istek),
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
      ustAkisaYonlendir(istek, yanit, ustYol, ctx, 1);
      return;
    }
    if (zamanAsimi) jsonYanit(yanit, 504, { message: 'Gateway Timeout' }, cors);
    else jsonYanit(yanit, 502, { message: 'Bad Gateway' }, cors);
  });
  istek.once('error', () => ustIstek.destroy());
  if (govdeVarMi(istek)) istek.pipe(ustIstek);
  else ustIstek.end();
}

// Ağ geçidini yalnız 127.0.0.1:port üzerinde başlatır. { port, durdur, istatistik } döner.
// jwtGizli: JWT imza gizlisi (DÜZ DİZE; gizli değerler nesnesi DEĞİL).
export async function gecitBaslat({ jwtGizli, gunlukDosyasi, port = PORTLAR.gecit, hedefPort = PORTLAR.postgrest }) {
  if (typeof jwtGizli !== 'string' || jwtGizli.length < 32) throw new Error('gecitBaslat: jwtGizli en az 32 karakterlik düz dize olmalı');
  fs.mkdirSync(path.dirname(gunlukDosyasi), { recursive: true });
  const gunluk = fs.createWriteStream(gunlukDosyasi, { flags: 'a' });
  gunluk.on('error', () => {});
  const ctx = { ustPort: hedefPort, agent: new http.Agent({ keepAlive: false, maxSockets: 32 }) };
  let istekSayisi = 0;

  const sunucu = http.createServer((istek, yanit) => {
    const bas = performance.now();
    const yontem = istek.method ?? '-';
    const ham = typeof istek.url === 'string' ? istek.url : '/';
    const yol = ham.split('?')[0];
    yanit.once('close', () => {
      const ms = performance.now() - bas;
      istekSayisi += 1;
      const durum = yanit.headersSent ? yanit.statusCode : '-';
      gunluk.write(`${new Date().toISOString()} ${yontem} ${guvenliYol(yol)} ${durum} ${ms.toFixed(1)}\n`);
    });

    const cors = corsBaglami(istek);

    if (yontem === 'OPTIONS' && corsOnUcusYoluMu(yol)) {
      onUcusYaniti(istek, yanit, cors);
      return;
    }
    if (yol === '/health' && (yontem === 'GET' || yontem === 'HEAD')) {
      jsonYanit(yanit, 200, { ok: true }, cors);
      return;
    }
    if (yol === REST_ONEKI || yol.startsWith(`${REST_ONEKI}/`)) {
      if (!apikeyGecerliMi(istek, jwtGizli)) {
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
    if (yol === `${AUTH_ONEKI}/user` && yontem === 'GET') {
      if (!apikeyGecerliMi(istek, jwtGizli)) {
        apikeyYok(yanit, cors);
        return;
      }
      kullaniciYaniti(istek, yanit, cors, jwtGizli);
      return;
    }
    jsonYanit(yanit, 404, { message: 'Not found' }, cors);
  });
  sunucu.keepAliveTimeout = 30000;

  try {
    await new Promise((coz, reddet) => {
      sunucu.once('error', reddet);
      sunucu.listen(port, HOST, () => {
        sunucu.off('error', reddet);
        coz();
      });
    });
  } catch (hata) {
    ctx.agent.destroy();
    gunluk.end();
    throw new Error(`Ağ geçidi ${HOST}:${port} dinlenemedi (${hata.code ?? hata.message})`);
  }
  sunucu.on('error', (hata) => gunluk.write(`# sunucu hatasi ${hata.code ?? hata.message}\n`));
  gunluk.write(`# ${new Date().toISOString()} gecit baslatildi ${HOST}:${port} hedef ${HOST}:${hedefPort}\n`);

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
  }

  return { port, durdur, istatistik: () => ({ istekSayisi }) };
}
