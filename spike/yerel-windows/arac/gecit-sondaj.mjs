// Ağ geçidi sondajı (deneme D4b-A): CORS davranışını, üst akış bağlantı havuzunun bayat soket
// sorununu ve gecikmeyi ölçer.
//
//   node spike/yerel-windows/arac/gecit-sondaj.mjs     (depo kökünden ya da bu klasörden; npm run gecit:sondaj)
//
// Ön koşul: gömülü küme ve PostgREST (127.0.0.1:54402) Fable'ın süreçleri olarak çalışıyor olmalı;
// bu araç onları BAŞLATMAZ ve DURDURMAZ, 54403'teki ağ geçidine de DOKUNMAZ. Kendi süreçleri bu
// sürecin İÇİNDE başlayan iki ağ geçidi örneğidir: 54414 (YENİ kod: arac/gecit.mjs) ve 54415 (ESKİ
// kod: D4a commit'indeki arac/gecit.mjs). 54414 ya da 54415 doluysa hiçbir şey başlatılmadan çıkış 1.
// Eski kod `git show` çıktısından BELLEKTE yüklenir (göreli içe aktarmalar mutlak adrese çevrilir,
// data: modülü olarak içe aktarılır); diske YAZILMAZ.
//
// Adımlar:
//   1. PostgREST'in boşta kapanma süresi T: ham net.connect ile tek GET, yanıtın son baytından
//      sunucunun FIN / RST gönderdiği ana dek geçen süre (65 sn tavan, aşılırsa null).
//   2. YENİ kod (54414): CORS yoklamaları (ön-uçuş, yabancı köken, basit GET, /auth/v1/user, Edge
//      Function ön-uçuşu, Origin'siz istek) ve gecikme (50 sıralı GET, D3 yöntemi).
//   3. Yöntem karşılaştırması: aynı gecikme ölçümü canlı tutma kapalı ve açık (boşta zaman aşımlı)
//      üst akış ajanıyla; ağ geçidinin seçtiği yöntemin gerekçesi sayılarla secilenYontem'e yazılır.
//   4. Döngü: ESKİ ve YENİ kod ayrı ayrı, paralel: 8 paralel GET (ısınma) -> aralık kadar bekleme
//      -> AYNI ANDA 1 GET + 1 POST (rpc). Aralıklar [T-200, T, T+200, 2T] ms (T ölçülemediyse
//      [5000, 13000, 30000, 45000]); her aralık en çok 45 sn. Döngüdeki 502 ve ağ hatası sayılır.
//
// Çıktı: olcum/d4-gecit.json (baştan yazılır) ve stdout'un SON satırı:
//   GECIT_SONDAJ_OK bostaMs=<tamsayı|yok> eski502=<n|yok> yeni502=<n> cors=<0|1> p95=<n>
// Çıkış kodu 0 = yeniKod.iki502 === 0 VE yeniKod.hata === 0 VE bayraklar.cors VE temiz kapanış (iki
// port kapalı, pid dosyası kalmadı, Fable'ın pid dosyaları aynı, gizli değer taraması 0); aksi 1.
// İlerleme stderr'e gider. Eski kod 502 üretmezse bu başarısızlık DEĞİLDİR (eski502=0; hipotez
// doğrulanamaz). Tam jeton, apikey ve gizli değer stdout'a, JSON'a ya da günlüğe yazılmaz.
//
// Koşu birkaç dakika sürer (T ölçümü en çok 65 sn, döngü en çok yaklaşık 3 dk).
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import * as gecit from './gecit.mjs';
import * as jwt from './jwt.mjs';
import { olcumYaz } from './olcum.mjs';
import { KOK, PAROLA_DOSYASI, VERI } from './pg-ortak.mjs';
import * as postgrest from './postgrest.mjs';

const OLCUM_ADI = 'd4-gecit.json';
const OLCUM_YOLU = path.join(KOK, 'olcum', OLCUM_ADI);
const DEPO = path.resolve(KOK, '..', '..');
const ADRES = postgrest.DINLEME_ADRESI;

const YENI_PORT = 54414;
const ESKI_PORT = 54415;
const YENI_PID = path.join(VERI, 'gecit-54414.pid');
const YENI_GUNLUK = path.join(VERI, 'gecit-54414.log');
const ESKI_PID = path.join(VERI, 'gecit-54415.pid');
const ESKI_GUNLUK = path.join(VERI, 'gecit-54415.log');
const FABLE_PID_DOSYALARI = [path.join(VERI, 'gecit.pid'), path.join(VERI, 'postgrest.pid')];
// D4a'nın commit'i: bugün HEAD ile aynıdır; commit sonrasında da ESKİ kodu ölçsün diye sabittir.
const ESKI_KOD_KAYNAGI = 'd9d4fcd9:spike/yerel-windows/arac/gecit.mjs';

// Seed sabiti (supabase/seed.sql): owner. current_org_ids authenticated'a açıktır, anon 401 alır.
const OWNER = { sub: '90000000-0000-0000-0000-000000000001', email: 'demo-mudur@ornek.local' };
const IZINLI_KOKEN = gecit.CORS_VARSAYILAN_KOKEN;
const YABANCI_KOKEN = 'http://kotu.invalid';
// public.plans tablosunda id kolonu YOKTUR (code, name, price_monthly ...): select=id 400 döner.
const SORGU_YOLU = '/rest/v1/plans?select=code';
const RPC_YOLU = '/rest/v1/rpc/current_org_ids';
const POSTGREST_SORGU_YOLU = '/plans?select=code';

const JETON_OMRU_SN = 600;
const BOSTA_TAVAN_MS = 65000;
// Plan: T ölçülemediyse boşta zaman aşımı 5000 ms ve aralıklar 5 / 13 / 30 / 45 sn.
const YEDEK_BOSTA_MS = 5000;
const YEDEK_ARALIKLAR_MS = [5000, 13000, 30000, 45000];
const ARALIK_TAVANI_MS = 45000;
const ISINMA_ISTEGI = 8;
const GECIKME_N = 50;
// PostgREST veritabanı havuzu 10 bağlantıdır (arac/postgrest.mjs, PGRST_DB_POOL); 16 paralel istek doldurur.
const GECIKME_ISINMA_ISTEGI = 16;
// D3 tabanı (olcum/d3-api.json, gecikme.gecit.p95) ve plandaki eşik: 2 x taban.
const D3_TABAN_P95_MS = 4.16;
const GECIKME_ESIGI_MS = 2 * D3_TABAN_P95_MS;
const GECIKME_BAYRAK_MS = 10;
const ISTEK_ZAMAN_ASIMI_MS = 15000;
// İstemci -> ağ geçidi bağlantısı: ağ geçidinin keepAliveTimeout değeri 30 sn'dir. İstemci ajanı boşta
// soketi ondan ÖNCE kapatmazsa, 30 sn'lik bekleme aralığında istemci tarafında ikinci bir bayat soket
// yarışı doğar ve `hata` sayımı üst akış sorunuyla karışırdı.
const ISTEMCI_BOSTA_MS = 20000;

// electron/kopru-test.mjs ve arac/ef-test.mjs ile aynı süzgeç: dosya adı + iki nokta / satır + numara atfı.
const ATIF_DESENI = /\.(mjs|cjs|js|ts|tsx|sql|md|json|html)(?::| satır )\d+/g;
const JETON_DESENI = /eyJ[\w-]+\.[\w-]+\.[\w-]+/g;

// --- yardımcılar ----------------------------------------------------------------------------

function ilerleme(metin) {
  console.error(`SONDAJ_ADIM ${metin}`);
}

// JSON'a ve stdout'a giden hata metni: tek satır, gizli değerler ve jetonlar ***, atıflar kırpılmış.
function temiz(metin, sinir = 300) {
  let sonuc = String(metin ?? '').split('\n')[0];
  sonuc = postgrest.maskele(sonuc).replace(JETON_DESENI, '***').slice(0, sinir);
  let onceki;
  do {
    onceki = sonuc;
    sonuc = sonuc.replace(ATIF_DESENI, '.$1');
  } while (sonuc !== onceki);
  return sonuc;
}

function yuvarla(deger) {
  return Math.round(deger * 100) / 100;
}

function dosyaMetni(yol) {
  try {
    return fs.readFileSync(yol, 'utf8').trim();
  } catch {
    return null;
  }
}

// Başlık değeri: yoksa null, dizi ise virgülle birleştirilmiş tek metin.
function baslikDegeri(basliklar, ad) {
  const deger = basliklar?.[ad];
  if (deger === undefined) return null;
  return Array.isArray(deger) ? deger.join(', ') : String(deger);
}

// Tek HTTP isteği; ASLA reddetmez: { durum, basliklar, ms } ya da ağ hatasında { durum: null, hata, ms }.
// Gövde sonuna dek okunur (soket boşa çıksın). ajan verilmezse (false) her istek yeni bağlantı açar.
function istekYap({ port, yontem = 'GET', yol, basliklar = {}, govde, ajan = false }) {
  return new Promise((coz) => {
    const bas = performance.now();
    const gonderilecek = { ...basliklar };
    let tampon;
    if (govde !== undefined) {
      tampon = Buffer.from(govde, 'utf8');
      gonderilecek['content-type'] = 'application/json';
      gonderilecek['content-length'] = String(tampon.length);
    }
    let bitti = false;
    const bitir = (sonuc) => {
      if (bitti) return;
      bitti = true;
      coz({ ...sonuc, ms: performance.now() - bas });
    };
    const istek = http.request(
      { agent: ajan, host: ADRES, port, method: yontem, path: yol, headers: gonderilecek },
      (yanit) => {
        yanit.once('error', (hata) => bitir({ durum: null, hata: hata.code ?? 'yanit hatasi' }));
        yanit.once('end', () => bitir({ durum: yanit.statusCode, basliklar: yanit.headers }));
        yanit.once('close', () => bitir({ durum: null, hata: 'yanit kesildi' }));
        yanit.resume();
      },
    );
    istek.setTimeout(ISTEK_ZAMAN_ASIMI_MS, () => istek.destroy(Object.assign(new Error('zaman asimi'), { code: 'ZAMAN_ASIMI' })));
    istek.once('error', (hata) => bitir({ durum: null, hata: hata.code ?? 'istek hatasi' }));
    istek.end(tampon);
  });
}

// Her aşama kendi jetonlarını üretir (omür 600 sn); tam jeton hiçbir yere yazılmaz.
function jetonlar() {
  return {
    anon: jwt.anon(JETON_OMRU_SN),
    owner: jwt.kullanici(OWNER.sub, OWNER.email, JETON_OMRU_SN),
  };
}

function kullaniciBasliklari(j) {
  return { apikey: j.anon, authorization: `Bearer ${j.owner}` };
}

// --- 1. PostgREST'in boşta kapanma süresi ---------------------------------------------------

// Ham net.connect; tek GET, Connection: keep-alive. Yanıtın SON baytı (Content-Length ya da chunked
// sonu) alındıktan sonra boşta beklenir; sunucunun FIN ('end' / 'close') ya da RST ('error')
// gönderdiği ana dek geçen süre TAMSAYI ms'dir. tavanMs içinde kapanma olmazsa bostaMs null.
function bostaKapanmaOlc(tavanMs = BOSTA_TAVAN_MS) {
  return new Promise((coz) => {
    const soket = net.connect({ host: ADRES, port: postgrest.POSTGREST_PORTU });
    let tampon = Buffer.alloc(0);
    let baslikSonu = -1;
    let uzunluk = null;
    let parcali = false;
    let yanitBitis = null;
    let bitti = false;
    let tavanZamani = null;
    const yanitZamani = setTimeout(() => bitir('yanit-yok'), ISTEK_ZAMAN_ASIMI_MS);
    function bitir(sonuc) {
      if (bitti) return;
      bitti = true;
      clearTimeout(yanitZamani);
      clearTimeout(tavanZamani);
      const bostaMs = yanitBitis !== null && sonuc !== 'tavan' && sonuc !== 'yanit-yok' && sonuc !== 'yanit-kesildi'
        ? Math.round(performance.now() - yanitBitis)
        : null;
      soket.destroy();
      coz({ bostaMs, sonuc });
    }
    const yanitTamam = () => {
      yanitBitis = performance.now();
      clearTimeout(yanitZamani);
      tavanZamani = setTimeout(() => bitir('tavan'), tavanMs);
    };
    soket.once('connect', () => {
      soket.write(
        `GET ${POSTGREST_SORGU_YOLU} HTTP/1.1\r\nHost: ${ADRES}:${postgrest.POSTGREST_PORTU}\r\nConnection: keep-alive\r\nAccept: application/json\r\n\r\n`,
      );
    });
    soket.on('data', (parca) => {
      if (yanitBitis !== null) return;
      tampon = Buffer.concat([tampon, parca]);
      if (baslikSonu === -1) {
        baslikSonu = tampon.indexOf('\r\n\r\n');
        if (baslikSonu === -1) return;
        const baslik = tampon.subarray(0, baslikSonu).toString('latin1').toLowerCase();
        const eslesme = /content-length:\s*(\d+)/.exec(baslik);
        uzunluk = eslesme ? Number(eslesme[1]) : null;
        parcali = /transfer-encoding:\s*chunked/.test(baslik);
      }
      const govde = tampon.subarray(baslikSonu + 4);
      if (uzunluk !== null && govde.length >= uzunluk) yanitTamam();
      else if (parcali && govde.toString('latin1').endsWith('0\r\n\r\n')) yanitTamam();
    });
    soket.once('end', () => bitir(yanitBitis === null ? 'yanit-kesildi' : 'FIN'));
    soket.once('error', (hata) => bitir(yanitBitis === null ? 'yanit-kesildi' : `RST:${hata.code ?? 'hata'}`));
    soket.once('close', () => bitir(yanitBitis === null ? 'yanit-kesildi' : 'FIN'));
  });
}

// --- ağ geçidi örnekleri --------------------------------------------------------------------

// YENİ kod: bu deponun arac/gecit.mjs dosyası. ayar verilmezse ağ geçidinin kendi üst akış ajanı.
function yeniOrnekBaslat(ayar) {
  return gecit.baslat({
    port: YENI_PORT,
    pidDosyasi: YENI_PID,
    gunlukDosyasi: YENI_GUNLUK,
    ...(ayar === undefined ? {} : { ustAkisAjani: ayar }),
  });
}

// ESKİ kod: D4a commit'indeki arac/gecit.mjs, `git show` çıktısından bellekte yüklenir. Göreli içe
// aktarmalar (./jwt.mjs, ./pg-ortak.mjs, ./postgrest.mjs) mutlak file: adreslerine çevrilir; modül
// data: adresiyle içe aktarılır (Node 24'te data: modülü mutlak file: adreslerini içe aktarabilir).
// Diske HİÇBİR ŞEY yazılmaz. Başarısızlıkta { modul: null, neden }.
async function eskiKodYukle() {
  try {
    const sonuc = spawnSync('git', ['--no-optional-locks', 'show', ESKI_KOD_KAYNAGI], {
      cwd: DEPO,
      encoding: 'utf8',
      timeout: 30000,
      windowsHide: true,
      maxBuffer: 8 * 1024 * 1024,
    });
    if (sonuc.error || sonuc.status !== 0 || !sonuc.stdout) {
      return { modul: null, neden: temiz(`git show başarısız (çıkış ${sonuc.status ?? '-'}; ${sonuc.error?.code ?? 'hata yok'})`) };
    }
    const aracDizini = import.meta.dirname;
    const kaynak = sonuc.stdout.replace(
      /(from\s+)(['"])\.\/([\w.-]+\.mjs)\2/g,
      (_eslesme, once, _tirnak, ad) => `${once}'${pathToFileURL(path.join(aracDizini, ad)).href}'`,
    );
    if (/from\s+['"]\.\.?\//.test(kaynak)) {
      return { modul: null, neden: 'eski kodda çözülemeyen göreli içe aktarma kaldı' };
    }
    const adres = `data:text/javascript;base64,${Buffer.from(kaynak, 'utf8').toString('base64')}`;
    const modul = await import(adres);
    if (typeof modul.baslat !== 'function') return { modul: null, neden: 'eski kod baslat dışa aktarmıyor' };
    return { modul, neden: null };
  } catch (hata) {
    return { modul: null, neden: temiz(hata?.message ?? hata) };
  }
}

// --- 2. CORS yoklamaları ve gecikme ---------------------------------------------------------

async function corsYokla(j) {
  const gecitIstegi = (secenek) => istekYap({ port: YENI_PORT, ...secenek });
  const kullanici = kullaniciBasliklari(j);
  const onUcusBasliklari = (kaynak, yontem = 'GET') => ({
    Origin: kaynak,
    'Access-Control-Request-Method': yontem,
    'Access-Control-Request-Headers': 'apikey,authorization,x-client-info',
  });

  const onUcus = await gecitIstegi({ yontem: 'OPTIONS', yol: '/rest/v1/children', basliklar: onUcusBasliklari(IZINLI_KOKEN) });
  const yabanci = await gecitIstegi({ yontem: 'OPTIONS', yol: '/rest/v1/children', basliklar: onUcusBasliklari(YABANCI_KOKEN) });
  const basit = await gecitIstegi({ yol: SORGU_YOLU, basliklar: { ...kullanici, Origin: IZINLI_KOKEN } });
  const authUser = await gecitIstegi({ yol: '/auth/v1/user', basliklar: { ...kullanici, Origin: IZINLI_KOKEN } });
  const onUcusFonksiyon = await gecitIstegi({
    yontem: 'OPTIONS',
    yol: '/functions/v1/health',
    basliklar: { Origin: IZINLI_KOKEN, 'Access-Control-Request-Method': 'POST' },
  });
  const originsiz = await gecitIstegi({ yol: SORGU_YOLU, basliklar: kullanici });

  // Ek tanı: yabancı kökenli GET'te üst akışın "*" değeri düşer; PostgREST'in kendisi Origin görünce
  // "*" döner (ağ geçidinin düşürmesinin gerekçesi); hata yanıtı da izinli kökende CORS taşır.
  const yabanciGet = await gecitIstegi({ yol: SORGU_YOLU, basliklar: { ...kullanici, Origin: YABANCI_KOKEN } });
  const dogrudan = await istekYap({
    port: postgrest.POSTGREST_PORTU,
    yol: POSTGREST_SORGU_YOLU,
    basliklar: { Origin: YABANCI_KOKEN },
  });
  const hata401 = await gecitIstegi({ yol: SORGU_YOLU, basliklar: { Origin: IZINLI_KOKEN } });

  return {
    onUcus: {
      status: onUcus.durum,
      allowOrigin: baslikDegeri(onUcus.basliklar, 'access-control-allow-origin'),
      allowHeaders: baslikDegeri(onUcus.basliklar, 'access-control-allow-headers'),
      allowMethods: baslikDegeri(onUcus.basliklar, 'access-control-allow-methods'),
      maxAge: baslikDegeri(onUcus.basliklar, 'access-control-max-age'),
    },
    yabanciKoken: {
      status: yabanci.durum,
      allowOrigin: baslikDegeri(yabanci.basliklar, 'access-control-allow-origin'),
    },
    basitGet: {
      status: basit.durum,
      allowOrigin: baslikDegeri(basit.basliklar, 'access-control-allow-origin'),
      vary: baslikDegeri(basit.basliklar, 'vary'),
      exposeHeaders: baslikDegeri(basit.basliklar, 'access-control-expose-headers'),
    },
    authUser: {
      status: authUser.durum,
      allowOrigin: baslikDegeri(authUser.basliklar, 'access-control-allow-origin'),
    },
    onUcusFonksiyon: {
      status: onUcusFonksiyon.durum,
      allowOrigin: baslikDegeri(onUcusFonksiyon.basliklar, 'access-control-allow-origin'),
    },
    originsiz: {
      status: originsiz.durum,
      allowOrigin: baslikDegeri(originsiz.basliklar, 'access-control-allow-origin'),
    },
    ekTani: {
      yabanciKokenGet: { status: yabanciGet.durum, allowOrigin: baslikDegeri(yabanciGet.basliklar, 'access-control-allow-origin') },
      postgrestDogrudanYabanciKoken: {
        status: dogrudan.durum,
        allowOrigin: baslikDegeri(dogrudan.basliklar, 'access-control-allow-origin'),
      },
      hata401: { status: hata401.durum, allowOrigin: baslikDegeri(hata401.basliklar, 'access-control-allow-origin') },
    },
  };
}

function corsTamam(cors) {
  return (
    cors.onUcus.status === 204 &&
    cors.onUcus.allowOrigin === IZINLI_KOKEN &&
    /apikey/i.test(cors.onUcus.allowHeaders ?? '') &&
    /GET/.test(cors.onUcus.allowMethods ?? '') &&
    cors.yabanciKoken.status === 204 &&
    cors.yabanciKoken.allowOrigin === null &&
    cors.basitGet.status === 200 &&
    cors.basitGet.allowOrigin === IZINLI_KOKEN &&
    /content-range/i.test(cors.basitGet.exposeHeaders ?? '') &&
    cors.authUser.status === 200 &&
    cors.authUser.allowOrigin === IZINLI_KOKEN &&
    cors.onUcusFonksiyon.status === 204 &&
    cors.originsiz.allowOrigin === null
  );
}

// D3 yöntemi: node:http canlı tutma istemcisi (maxSockets: 1), sıralı, gövde sonuna dek okunur, 200
// dışı hata. fetch (undici) KULLANILMAZ: bu makinede istek başına yaklaşık 15,7 ms taban ekler.
// Ölçümden önce (ölçüme girmeyen) paralel bir ısınma yapılır: PostgREST'in veritabanı bağlantı
// havuzu boşta kalınca soğur ve ilk istekler yeniden bağlanma maliyetini öder (ölçüldü, ağ geçidi
// gecikmesi değildir; ayrıntı README D4b-A).
async function gecikmeOlc(j) {
  const kullanici = kullaniciBasliklari(j);
  await Promise.all(
    Array.from({ length: GECIKME_ISINMA_ISTEGI }, () => istekYap({ port: YENI_PORT, yol: SORGU_YOLU, basliklar: kullanici })),
  );
  const ajan = new http.Agent({ keepAlive: true, maxSockets: 1 });
  const sureler = [];
  try {
    for (let i = 0; i < GECIKME_N; i += 1) {
      const sonuc = await istekYap({ port: YENI_PORT, yol: SORGU_YOLU, basliklar: kullanici, ajan });
      if (sonuc.durum !== 200) throw new Error(`gecikme isteği ${sonuc.durum ?? sonuc.hata} döndü`);
      sureler.push(sonuc.ms);
    }
  } finally {
    ajan.destroy();
  }
  return {
    n: sureler.length,
    p50: yuvarla(gecit.yuzdelik(sureler, 50)),
    p95: yuvarla(gecit.yuzdelik(sureler, 95)),
  };
}

// Verilen üst akış ajanıyla 54414'ü başlatır, gecikmeyi ölçer, durdurur.
async function ajanliGecikmeOlc(ayar, j) {
  const surucu = await yeniOrnekBaslat(ayar);
  try {
    return await gecikmeOlc(j);
  } finally {
    await surucu.durdur();
  }
}

// --- 4. bayat soket döngüsü -----------------------------------------------------------------

function araliklariBul(bostaMs) {
  if (bostaMs === null) return [...YEDEK_ARALIKLAR_MS];
  return [bostaMs - 200, bostaMs, bostaMs + 200, 2 * bostaMs].map((ms) => Math.min(ARALIK_TAVANI_MS, Math.max(0, ms)));
}

// 8 paralel GET (ısınma) -> aralık kadar bekleme -> AYNI ANDA 1 GET + 1 POST. iki502, ısınma
// istekleri DAHİL döngüdeki her 502'yi sayar; hata, durum kodu alınamayan (ağ hatası) istektir.
// donguler[].isinma502 tanı alanıdır: iki502 = ısınma 502'leri + getDurum / postDurum 502'leri.
async function donguKos(port, araliklar, j) {
  const kullanici = kullaniciBasliklari(j);
  const istemciAjani = new http.Agent({ keepAlive: true, maxSockets: 64, timeout: ISTEMCI_BOSTA_MS });
  const donguler = [];
  let iki502 = 0;
  let hata = 0;
  const say = (sonuc) => {
    if (sonuc.durum === 502) iki502 += 1;
    if (sonuc.durum === null) hata += 1;
  };
  try {
    for (const aralikMs of araliklar) {
      const isinma = await Promise.all(
        Array.from({ length: ISINMA_ISTEGI }, () => istekYap({ port, yol: SORGU_YOLU, basliklar: kullanici, ajan: istemciAjani })),
      );
      isinma.forEach(say);
      await postgrest.uyku(aralikMs);
      const [get, post] = await Promise.all([
        istekYap({ port, yol: SORGU_YOLU, basliklar: kullanici, ajan: istemciAjani }),
        istekYap({ port, yontem: 'POST', yol: RPC_YOLU, basliklar: kullanici, govde: '{}', ajan: istemciAjani }),
      ]);
      say(get);
      say(post);
      donguler.push({
        aralikMs,
        getDurum: get.durum,
        postDurum: post.durum,
        isinma502: isinma.filter((sonuc) => sonuc.durum === 502).length,
        ...(get.hata ? { getHata: temiz(get.hata, 60) } : {}),
        ...(post.hata ? { postHata: temiz(post.hata, 60) } : {}),
      });
      ilerleme(`port ${port} aralık ${aralikMs} ms: GET ${get.durum ?? get.hata}, POST ${post.durum ?? post.hata}`);
    }
  } finally {
    istemciAjani.destroy();
  }
  return { port, donguler, iki502, hata };
}

// --- seçilen yöntemin gerekçesi -------------------------------------------------------------

function secilenYontemMetni({ bostaMs, bostaSonuc, karsilastirma }) {
  const ajan = gecit.UST_AKIS_AJANI;
  const t =
    bostaMs === null
      ? `PostgREST ${BOSTA_TAVAN_MS / 1000} sn'lik tavan içinde boştaki bağlantıyı kapatmadı (${bostaSonuc}; T ölçülemedi)`
      : `PostgREST boştaki bağlantıyı ${bostaMs} ms sonra kapattı (T)`;
  const kapali = karsilastirma.canliTutmaKapali;
  const acik = karsilastirma.canliTutmaAcik;
  const sayilar = `canlı tutma kapalıyken p50 ${kapali.p50} ms ve p95 ${kapali.p95} ms, açıkken (boşta zaman aşımı ${acik.timeoutMs} ms) p50 ${acik.p50} ms ve p95 ${acik.p95} ms; eşik 2 x D3 tabanı = ${yuvarla(GECIKME_ESIGI_MS)} ms`;
  if (!ajan.keepAlive) {
    const karar = kapali.p95 <= GECIKME_ESIGI_MS ? 'kapalı p95 eşiğin altında: canlı tutma tamamen kapatıldı' : 'UYARI: kapalı p95 eşiği aşıyor';
    return `canlı tutma kapalı (keepAlive: false, maxSockets ${ajan.maxSockets}); GET / HEAD yinelemesi yeni bağlantıyla (agent: false). ${t}; ${sayilar}; ${karar}.`;
  }
  return `canlı tutma açık (maxSockets ${ajan.maxSockets}, boşta zaman aşımı ${ajan.timeoutMs} ms); GET / HEAD yinelemesi yeni bağlantıyla (agent: false). ${t}; ${sayilar}.`;
}

// --- gizli değer taraması -------------------------------------------------------------------

// Üç gizli dosyanın ilk 12 karakteri, ölçüm dosyasında ve iki ağ geçidi günlüğünde aranır. YALNIZ SAYI
// döner: aranan değerler ve bulunan metin hiçbir yere yazılmaz.
function gizliSizintiSay(olcumMetni) {
  const aranan = [
    ...['.jwt-gizli', '.parola-authenticator'].map((ad) => dosyaMetni(path.join(VERI, ad))),
    dosyaMetni(PAROLA_DOSYASI),
  ]
    .filter((deger) => typeof deger === 'string' && deger.length >= 12)
    .map((deger) => deger.slice(0, 12));
  const metinler = [olcumMetni, dosyaMetni(YENI_GUNLUK) ?? '', dosyaMetni(ESKI_GUNLUK) ?? ''];
  let sayi = 0;
  for (const metin of metinler) {
    for (const deger of aranan) sayi += metin.split(deger).length - 1;
  }
  return sayi;
}

// --- ana akış -------------------------------------------------------------------------------

async function calistir() {
  const baslangic = performance.now();
  const fablePidOnce = FABLE_PID_DOSYALARI.map(dosyaMetni);

  // Ön koşullar: hiçbir şey başlatılmadan önce.
  if (!(await postgrest.portAcikMi(postgrest.POSTGREST_PORTU))) {
    throw new Error(`${ADRES}:${postgrest.POSTGREST_PORTU} kapalı: PostgREST çalışmıyor (Fable başlatır)`);
  }
  for (const port of [YENI_PORT, ESKI_PORT]) {
    if (await postgrest.portAcikMi(port)) throw new Error(`${ADRES}:${port} dolu: önce kapatılmalı`);
  }
  fs.rmSync(OLCUM_YOLU, { force: true });
  for (const dosya of [YENI_PID, YENI_GUNLUK, ESKI_PID, ESKI_GUNLUK]) fs.rmSync(dosya, { force: true });

  const parca = {};
  let yeni = null;
  let eski = null;
  const durdurucular = [];

  try {
    // 1. PostgREST'in boşta kapanma süresi.
    ilerleme(`PostgREST boşta kapanma ölçümü (en çok ${BOSTA_TAVAN_MS / 1000} sn)`);
    const bosta = await bostaKapanmaOlc();
    const bostaMs = bosta.bostaMs;
    parca.postgrest = {
      bostaKapanmaMs: bostaMs,
      yontem:
        `ham net.connect ${ADRES}:${postgrest.POSTGREST_PORTU}, tek GET ${POSTGREST_SORGU_YOLU} HTTP/1.1 + Connection: keep-alive; ` +
        `yanıtın son baytından sunucunun FIN ya da RST gönderdiği ana dek geçen süre (ms); ${BOSTA_TAVAN_MS} ms tavan aşılırsa null`,
      sonuc: bosta.sonuc,
      tavanMs: BOSTA_TAVAN_MS,
    };
    ilerleme(`bosta: ${bosta.sonuc}, bostaKapanmaMs=${bostaMs ?? 'yok'}`);

    // 2. YENİ kod: CORS yoklamaları ve gecikme (ağ geçidinin kendi üst akış ajanıyla).
    ilerleme('YENİ kod 54414: CORS yoklamaları ve gecikme');
    yeni = await yeniOrnekBaslat();
    durdurucular.push(() => yeni?.durdur());
    let j = jetonlar();
    parca.cors = await corsYokla(j);
    parca.gecikme = await gecikmeOlc(j);
    await yeni.durdur();
    yeni = null;
    ilerleme(`gecikme p50 ${parca.gecikme.p50} ms, p95 ${parca.gecikme.p95} ms; cors ${corsTamam(parca.cors) ? 'tamam' : 'EKSİK'}`);

    // 3. Yöntem karşılaştırması: aynı ölçüm canlı tutma kapalı ve açık (boşta zaman aşımlı) ajanla.
    ilerleme('yöntem karşılaştırması: canlı tutma kapalı / açık');
    const acikZamanAsimiMs = bostaMs === null ? YEDEK_BOSTA_MS : Math.max(1000, bostaMs - 2000);
    j = jetonlar();
    const kapali = await ajanliGecikmeOlc({ keepAlive: false, maxSockets: gecit.UST_AKIS_AJANI.maxSockets, timeoutMs: null }, j);
    const acik = await ajanliGecikmeOlc(
      { keepAlive: true, maxSockets: gecit.UST_AKIS_AJANI.maxSockets, timeoutMs: acikZamanAsimiMs },
      j,
    );
    parca.yontemKarsilastirma = {
      esikMs: yuvarla(GECIKME_ESIGI_MS),
      d3TabanP95Ms: D3_TABAN_P95_MS,
      canliTutmaKapali: kapali,
      canliTutmaAcik: { ...acik, timeoutMs: acikZamanAsimiMs },
    };
    parca.secilenYontem = secilenYontemMetni({
      bostaMs,
      bostaSonuc: bosta.sonuc,
      karsilastirma: parca.yontemKarsilastirma,
    });
    parca.ajan = {
      keepAlive: gecit.UST_AKIS_AJANI.keepAlive,
      timeoutMs: gecit.UST_AKIS_AJANI.timeoutMs,
      yinelemeAgent: false,
    };

    // 4. Döngü: ESKİ ve YENİ kod paralel, ayrı havuzlar.
    const araliklar = araliklariBul(bostaMs);
    ilerleme(`döngü aralıkları (ms): ${araliklar.join(', ')}`);
    const eskiYuk = await eskiKodYukle();
    if (eskiYuk.modul !== null) {
      try {
        eski = await eskiYuk.modul.baslat({ port: ESKI_PORT, pidDosyasi: ESKI_PID, gunlukDosyasi: ESKI_GUNLUK });
        durdurucular.push(() => eski?.durdur());
      } catch (hata) {
        eskiYuk.modul = null;
        eskiYuk.neden = temiz(`eski kod başlamadı: ${hata?.message ?? hata}`);
      }
    }
    if (eskiYuk.modul === null) {
      parca.eskiKod = null;
      parca.eskiKodNeden = eskiYuk.neden;
      ilerleme(`ESKİ kod yüklenemedi: ${eskiYuk.neden}`);
    }
    yeni = await yeniOrnekBaslat();
    durdurucular.push(() => yeni?.durdur());
    j = jetonlar();
    const [yeniDongu, eskiDongu] = await Promise.all([
      donguKos(YENI_PORT, araliklar, j),
      eski === null ? Promise.resolve(null) : donguKos(ESKI_PORT, araliklar, j),
    ]);
    if (eskiDongu !== null) parca.eskiKod = { ...eskiDongu, kaynak: ESKI_KOD_KAYNAGI };
    parca.yeniKod = { ...yeniDongu, kaynak: 'çalışma ağacı: spike/yerel-windows/arac/gecit.mjs' };
  } finally {
    for (const durdur of durdurucular.reverse()) {
      try {
        await durdur();
      } catch (hata) {
        console.error(`SONDAJ_HATA örnek durdurulamadı: ${temiz(hata?.message ?? hata)}`);
      }
    }
  }

  // Kapanış denetimleri: kendi portlarımız kapalı, pid dosyalarımız yok, Fable'ın pid dosyaları değişmedi.
  const portKapali = [];
  for (const port of [YENI_PORT, ESKI_PORT]) portKapali.push(await postgrest.portKapanisiniBekle(port));
  const kalanPid = [YENI_PID, ESKI_PID].filter((dosya) => fs.existsSync(dosya)).length;
  const fablePidSonra = FABLE_PID_DOSYALARI.map(dosyaMetni);
  const fableAyni = fablePidOnce.every((deger, i) => deger === fablePidSonra[i]);
  parca.kapanis = { portlarKapali: portKapali.every(Boolean), kalanPidDosyasi: kalanPid, fablePidDosyalariAyni: fableAyni };

  parca.bayraklar = {
    yeni502Sifir: parca.yeniKod.iki502 === 0,
    cors: corsTamam(parca.cors),
    gecikme: parca.gecikme.p95 <= GECIKME_BAYRAK_MS,
  };
  parca.sureMs = Math.round(performance.now() - baslangic);

  // Gizli değer taraması, yazmadan önce metin üzerinde (yazılan dosya aynı metindir).
  const sizinti = gizliSizintiSay(JSON.stringify(parca));
  parca.gizliTarama = { sizinti };
  olcumYaz(parca, OLCUM_ADI);
  console.error(`SONDAJ_GIZLI_TARAMA sizinti=${sizinti}`);

  const eski502 = parca.eskiKod === null || parca.eskiKod === undefined ? 'yok' : parca.eskiKod.iki502;
  const satir = `GECIT_SONDAJ_OK bostaMs=${parca.postgrest.bostaKapanmaMs ?? 'yok'} eski502=${eski502} yeni502=${parca.yeniKod.iki502} cors=${parca.bayraklar.cors ? 1 : 0} p95=${parca.gecikme.p95}`;
  const temizlikTamam = parca.kapanis.portlarKapali && kalanPid === 0 && fableAyni && sizinti === 0;
  const tamam = parca.yeniKod.iki502 === 0 && parca.yeniKod.hata === 0 && parca.bayraklar.cors && temizlikTamam;
  return { satir, kod: tamam ? 0 : 1 };
}

if (import.meta.main) {
  calistir()
    .catch((hata) => {
      console.error(`SONDAJ_HATA ${temiz(hata?.message ?? hata)}`);
      return { satir: 'GECIT_SONDAJ_OK bostaMs=yok eski502=yok yeni502=-1 cors=0 p95=0', kod: 1 };
    })
    .then(({ satir, kod }) => {
      process.stdout.write(`${satir}\n`, () => process.exit(kod));
    });
}
