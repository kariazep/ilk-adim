// API akış sınaması (deneme D3-B, kapı DK-3): ürünün kullandığı supabase-js istemcisiyle,
// ağ geçidi (arac/gecit.mjs) üzerinden gömülü kümedeki PostgREST 16.5'e temsilci akışlar.
//
//   node arac/akis-test.mjs
//
// PostgREST ve ağ geçidi bu sürecin İÇİNDE başlatılır ve `finally` ile durdurulur; küme
// (PostgreSQL) başlatılmaz ya da durdurulmaz, Fable'ındır. Akışlar: sunucu sürümü, anon
// reddi, owner okuması (RLS), yazma (ekle + sil + sayım), rpc, service_role, GET
// /auth/v1/user taklidi, rol karşılaştırması, gecikme (ağ geçidi ve doğrudan, 50'şer
// istek) ve asgari DLL denemesi. Her akış HTTP hatası ya da zaman aşımında 2 sn sonra BİR
// kez yinelenir (eşzamanlı pgTAP koşusu kısa kilitler tutabilir).
//
// Çıktı: olcum/d3-api.json (baştan yazılır; başta YALNIZ bu dosya silinir) ve stdout'un
// SON satırı:
//   API_OK sunucu=<0|1> anon=<0|1> owner=<0|1> yaz=<0|1> rpc=<0|1> servis=<0|1> kullanici=<0|1> gecikmeP95=<ms>
// Çıkış kodu 0 = yedi bayrağın hepsi 1 ve hiçbir süreç ya da port açık kalmadı; aksi 1.
// İlerleme ve uyarı satırları stderr'e gider. Ölçüm dosyasına ve çıktıya tam jeton, gizli
// değer ya da yığın izi girmez; hata metinleri tek satıra indirilir ve maskelenir.
//
// Yazma sınaması public.announcement_templates tablosuna `deneme_` önekli TEK satır ekler ve
// siler (authenticated rolüne SELECT + INSERT + DELETE açıktır; classes tablosunda DELETE
// hakkı yoktur ve sayım kümesindedir). Sayım kümesindeki tablolara (children, invoices,
// classes, auth.users) YAZILMAZ.
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import { createRequire } from 'node:module';
import path from 'node:path';
import * as gecit from './gecit.mjs';
import * as jwt from './jwt.mjs';
import { olcumYaz } from './olcum.mjs';
import { KOK } from './pg-ortak.mjs';
import * as postgrest from './postgrest.mjs';

const OLCUM_ADI = 'd3-api.json';
const OLCUM_YOLU = path.join(KOK, 'olcum', OLCUM_ADI);
// Ürün bağımlılığı: deneme package.json'una eklenmez, kurulu kopyadan yüklenir. Yükleme
// calistir() içinde yapılır: bir yükleme hatası da API_OK satırına dönüşür.
const SUPABASE_JS = path.join(KOK, '..', '..', 'apps', 'web', 'node_modules', '@supabase', 'supabase-js');
let createClient = null;

const GECIT_ADRESI = `http://${postgrest.DINLEME_ADRESI}:${gecit.GECIT_PORTU}`;
const POSTGREST_ADRESI = `http://${postgrest.DINLEME_ADRESI}:${postgrest.POSTGREST_PORTU}`;
const ISTEK_ZAMAN_ASIMI_MS = 15000;
const YINELEME_BEKLEME_MS = 2000;
const GECIKME_N = 50;
const YAZ_TABLOSU = 'announcement_templates';
const BAYRAK_ADLARI = ['sunucu', 'anon', 'owner', 'yaz', 'rpc', 'servis', 'kullanici'];
// electron/kopru-test.mjs hataMetni ile aynı süzgeç: dosya adı + iki nokta / satır + numara atfı atılır.
const ATIF_DESENI = /\.(mjs|cjs|js|ts|tsx|sql|md|json|html)(?::| satır )\d+/g;

// Seed sabitleri (supabase/seed.sql): tek okul ve dört kullanıcı.
const ORG_ID = '90000000-9999-0000-0000-000000000000';
const KULLANICILAR = {
  owner: { sub: '90000000-0000-0000-0000-000000000001', email: 'demo-mudur@ornek.local' },
  teacher: { sub: '90000000-0000-0000-0000-000000000002', email: 'demo-ogretmen@ornek.local' },
  parent: { sub: '90000000-0000-0000-0000-000000000003', email: 'demo-veli@ornek.local' },
  accounting: { sub: '90000000-0000-0000-0000-000000000004', email: 'muhasebe-a@test.local' },
};

// --- yardımcılar ----------------------------------------------------------------------------

// Tek satır, maskeli, atıfsız, en çok 300 karakter; yığın izi YOK.
function hataMetni(hata) {
  const ham = String(hata && hata.message ? hata.message : hata).split('\n')[0];
  return postgrest.maskele(ham).replace(ATIF_DESENI, '.$1').slice(0, 300);
}

// PostgREST hata nesnesi: "kod ileti".
function postgrestHatasi(hata) {
  return hataMetni([hata?.code, hata?.message].filter(Boolean).join(' '));
}

function yuvarla(deger) {
  return deger === null ? null : Math.round(deger * 100) / 100;
}

// Ağ hatası (supabase-js durum 0 verir) ve 5xx geçici sayılır; 4xx beklenen bir sonuç olabilir.
function httpGecici(yanit) {
  return yanit.status === 0 || yanit.status >= 500;
}

function zamanAsimliFetch(girdi, init = {}) {
  const zaman = AbortSignal.timeout(ISTEK_ZAMAN_ASIMI_MS);
  return fetch(girdi, { ...init, signal: init.signal ? AbortSignal.any([init.signal, zaman]) : zaman });
}

// anon istemcisinde Authorization verilmez (supabase-js apikey'i Bearer olarak kendisi ekler,
// rol yine anon); diğerlerinde verilen jeton Authorization olur.
function istemciKur(apikey, bearer) {
  const global = { fetch: zamanAsimliFetch };
  if (bearer !== null) global.headers = { Authorization: `Bearer ${bearer}` };
  return createClient(GECIT_ADRESI, apikey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global,
  });
}

// Akış sonucu { gecici, alanlar, bayrak }; gecici ya da fırlatma bir kez yinelenir.
async function yinele(ad, is) {
  const bas = performance.now();
  let sonuc;
  for (let deneme = 1; ; deneme += 1) {
    try {
      sonuc = await is();
    } catch (hata) {
      sonuc = { gecici: true, alanlar: {}, bayrak: false, hata: hataMetni(hata) };
    }
    if (!sonuc.gecici || deneme >= 2) break;
    console.error(`API_YINELEME ${ad}: geçici hata, ${YINELEME_BEKLEME_MS / 1000} sn sonra bir kez daha`);
    await postgrest.uyku(YINELEME_BEKLEME_MS);
  }
  console.error(
    `API_ADIM ${ad} ${sonuc.bayrak ? 'tamam' : 'BAŞARISIZ'} ${Math.round(performance.now() - bas)} ms${
      sonuc.hata ? ` (${sonuc.hata})` : ''
    }`,
  );
  return sonuc;
}

// --- akışlar --------------------------------------------------------------------------------

async function anonAkisi({ istemciler }) {
  const cocuklar = await istemciler.anon.from('children').select('id');
  const planlar = await istemciler.anon.from('plans').select('code');
  const alanlar = {
    childrenStatus: cocuklar.status,
    childrenKod: cocuklar.error?.code ?? null,
    plansSayisi: Array.isArray(planlar.data) ? planlar.data.length : null,
  };
  return {
    gecici: httpGecici(cocuklar) || httpGecici(planlar),
    alanlar,
    bayrak: [401, 403].includes(cocuklar.status) || cocuklar.error?.code === '42501',
  };
}

async function ownerAkisi({ istemciler }) {
  const owner = istemciler.owner;
  const cocuklar = await owner.from('children').select('id, organization_id');
  const faturalar = await owner.from('invoices').select('id');
  const siniflar = await owner.from('classes').select('id');
  const satirSayisi = (yanit) => (Array.isArray(yanit.data) ? yanit.data.length : null);
  const alanlar = {
    children: satirSayisi(cocuklar),
    invoices: satirSayisi(faturalar),
    classes: satirSayisi(siniflar),
    orgTek:
      Array.isArray(cocuklar.data) &&
      cocuklar.data.length > 0 &&
      cocuklar.data.every((satir) => satir.organization_id === ORG_ID),
  };
  return {
    gecici: [cocuklar, faturalar, siniflar].some(httpGecici),
    alanlar,
    bayrak: alanlar.children === 3 && alanlar.invoices === 3 && alanlar.classes === 2 && alanlar.orgTek,
  };
}

// owner ile TEK satır ekler (insert + select id), owner ile siler (delete + select id) ve
// service_role ile doğrular. 204 ya da hatasızlık tek başına kanıt DEĞİLDİR: RLS süzerse 0
// satır silinir ve hata dönmez; bu yüzden silinen satır sayısı ve satırın artık görünmediği
// ayrıca ölçülür. Satır kalırsa service_role ile id üzerinden silinir.
async function yazAkisi({ istemciler }) {
  const alanlar = { tablo: YAZ_TABLOSU, eklendi: false, silindi: false, sonSayimEsit: false, hata: null };
  const { owner, servis } = istemciler;
  let gecici = false;
  let kalanId = null;
  const hatalar = [];
  const geciciIsaretle = (yanit) => {
    if (httpGecici(yanit)) gecici = true;
    return yanit;
  };
  try {
    const once = geciciIsaretle(await servis.from(YAZ_TABLOSU).select('id', { count: 'exact', head: true }));
    if (once.error) throw new Error(`başlangıç sayımı: ${postgrestHatasi(once.error)}`);

    const ad = `deneme_${crypto.randomBytes(4).toString('hex')}`;
    const ekle = geciciIsaretle(
      await owner
        .from(YAZ_TABLOSU)
        .insert({
          organization_id: ORG_ID,
          name: ad,
          category: 'deneme',
          title: 'Deneme başlığı',
          body: 'Deneme gövdesi',
          created_by: KULLANICILAR.owner.sub,
        })
        .select('id')
        .single(),
    );
    if (ekle.error) throw new Error(`ekleme: ${postgrestHatasi(ekle.error)}`);
    kalanId = typeof ekle.data?.id === 'string' ? ekle.data.id : null;
    alanlar.eklendi = kalanId !== null;
    if (kalanId === null) throw new Error('ekleme: dönen satırda id yok');

    const sil = geciciIsaretle(await owner.from(YAZ_TABLOSU).delete().eq('id', kalanId).select('id'));
    if (sil.error) throw new Error(`silme: ${postgrestHatasi(sil.error)}`);
    const silinenSatir = Array.isArray(sil.data) ? sil.data.length : 0;
    const gorunen = geciciIsaretle(await servis.from(YAZ_TABLOSU).select('id').eq('id', kalanId));
    if (gorunen.error) throw new Error(`silme doğrulaması: ${postgrestHatasi(gorunen.error)}`);
    alanlar.silindi = silinenSatir === 1 && Array.isArray(gorunen.data) && gorunen.data.length === 0;
    if (alanlar.silindi) kalanId = null;

    const sonra = geciciIsaretle(await servis.from(YAZ_TABLOSU).select('id', { count: 'exact', head: true }));
    if (sonra.error) throw new Error(`son sayım: ${postgrestHatasi(sonra.error)}`);
    alanlar.sonSayimEsit = typeof once.count === 'number' && once.count === sonra.count;
  } catch (hata) {
    hatalar.push(hataMetni(hata));
  } finally {
    if (kalanId !== null) {
      try {
        const temizlik = await servis.from(YAZ_TABLOSU).delete().eq('id', kalanId);
        if (temizlik.error) hatalar.push(`temizlik: ${postgrestHatasi(temizlik.error)}`);
      } catch (hata) {
        hatalar.push(`temizlik: ${hataMetni(hata)}`);
      }
    }
  }
  alanlar.hata = hatalar.length > 0 ? hataMetni(hatalar.join(' | ')) : null;
  return { gecici, alanlar, bayrak: alanlar.eklendi && alanlar.silindi && alanlar.sonSayimEsit };
}

async function rpcAkisi({ istemciler }) {
  const owner = istemciler.owner;
  const orgler = await owner.rpc('current_org_ids');
  const rol = await owner.rpc('current_role', { org: ORG_ID });
  const abonelik = await owner.rpc('abonelik_gecerli', { p_org: ORG_ID });
  const alanlar = {
    currentOrgIds: orgler.data ?? null,
    currentRole: rol.data ?? null,
    abonelikGecerli: abonelik.data ?? null,
  };
  const orgEsit =
    Array.isArray(alanlar.currentOrgIds) &&
    alanlar.currentOrgIds.length === 1 &&
    alanlar.currentOrgIds[0] === ORG_ID;
  return {
    gecici: [orgler, rol, abonelik].some(httpGecici),
    alanlar,
    bayrak: orgEsit && alanlar.currentRole === 'owner' && alanlar.abonelikGecerli === true,
  };
}

async function servisAkisi({ istemciler }) {
  const yanit = await istemciler.servis.from('children').select('id', { count: 'exact', head: true });
  const alanlar = { childrenCount: typeof yanit.count === 'number' ? yanit.count : null };
  return { gecici: httpGecici(yanit), alanlar, bayrak: alanlar.childrenCount === 3 };
}

// GET /auth/v1/user taklidi: apikey anon, Authorization owner jetonu.
async function kullaniciAkisi({ anonAnahtar, ownerJeton }) {
  const yanit = await fetch(`${GECIT_ADRESI}/auth/v1/user`, {
    headers: { apikey: anonAnahtar, Authorization: `Bearer ${ownerJeton}` },
    signal: AbortSignal.timeout(ISTEK_ZAMAN_ASIMI_MS),
  });
  const govde = await yanit.json().catch(() => null);
  const alanlar = {
    status: yanit.status,
    id: typeof govde?.id === 'string' ? govde.id : null,
    esit: govde?.id === KULLANICILAR.owner.sub,
  };
  return { gecici: yanit.status >= 500, alanlar, bayrak: alanlar.status === 200 && alanlar.esit };
}

// Kaydedilir, iddia değildir: aynı children sorgusu rol başına kaç satır ya da hangi kodu verir.
async function rollerAkisi({ istemciler }) {
  const alanlar = {};
  let gecici = false;
  for (const rol of ['parent', 'teacher', 'accounting']) {
    const yanit = await istemciler[rol].from('children').select('id');
    if (httpGecici(yanit)) gecici = true;
    alanlar[rol] = {
      status: yanit.status,
      satir: Array.isArray(yanit.data) ? yanit.data.length : null,
      kod: yanit.error?.code ?? null,
    };
  }
  return { gecici, alanlar, bayrak: true };
}

// Gecikme node:http canlı tutma istemcisiyle ölçülür, fetch ile DEĞİL: bu makinede Node
// fetch (undici) boş bir yerel sunucuya bile istek başına yaklaşık 15,7 ms taban ekler (aynı
// sunucuda http.request ile 0,16 ms ölçüldü); fetch ile ölçülen süre ağ geçidini değil
// istemci tabanını ölçerdi. Gövde sonuna dek okunur, 200 dışı durum hatadır.
function sureOlc(ajan, adres, basliklar) {
  const url = new URL(adres);
  return new Promise((coz, reddet) => {
    const bas = performance.now();
    const istek = http.request(
      {
        agent: ajan,
        host: url.hostname,
        port: url.port,
        path: `${url.pathname}${url.search}`,
        method: 'GET',
        headers: basliklar,
      },
      (yanit) => {
        yanit.once('error', reddet);
        yanit.once('end', () => {
          const ms = performance.now() - bas;
          if (yanit.statusCode === 200) coz(ms);
          else reddet(new Error(`gecikme isteği ${yanit.statusCode} döndü`));
        });
        yanit.resume();
      },
    );
    istek.setTimeout(ISTEK_ZAMAN_ASIMI_MS, () => istek.destroy(new Error('gecikme isteği zaman aşımı')));
    istek.once('error', reddet);
    istek.end();
  });
}

// owner children?select=id: ağ geçidi ve doğrudan PostgREST, aynı başlıklar, sırayla ikişer.
async function gecikmeAkisi({ anonAnahtar, ownerJeton }) {
  const basliklar = { apikey: anonAnahtar, Authorization: `Bearer ${ownerJeton}`, 'Accept-Profile': 'public' };
  const gecitSureleri = [];
  const dogrudanSureleri = [];
  const gecitAjan = new http.Agent({ keepAlive: true, maxSockets: 1 });
  const dogrudanAjan = new http.Agent({ keepAlive: true, maxSockets: 1 });
  try {
    for (let i = 0; i < GECIKME_N; i += 1) {
      gecitSureleri.push(await sureOlc(gecitAjan, `${GECIT_ADRESI}/rest/v1/children?select=id`, basliklar));
      dogrudanSureleri.push(await sureOlc(dogrudanAjan, `${POSTGREST_ADRESI}/children?select=id`, basliklar));
    }
  } finally {
    gecitAjan.destroy();
    dogrudanAjan.destroy();
  }
  const alanlar = {
    gecit: {
      p50: yuvarla(gecit.yuzdelik(gecitSureleri, 50)),
      p95: yuvarla(gecit.yuzdelik(gecitSureleri, 95)),
    },
    dogrudan: {
      p50: yuvarla(gecit.yuzdelik(dogrudanSureleri, 50)),
      p95: yuvarla(gecit.yuzdelik(dogrudanSureleri, 95)),
    },
    n: GECIKME_N,
  };
  return { gecici: false, alanlar, bayrak: true };
}

// --- ana akış -------------------------------------------------------------------------------

function bosParca() {
  return {
    postgrest: {
      surum: null,
      baslatMs: null,
      ayar: postgrest.ayarOzeti(),
      asgariDll: { helpCikisKodu: null, helpZamanAsimi: null, baglanti: null },
    },
    gecit: { port: gecit.GECIT_PORTU, istekSayisi: 0 },
    anon: { childrenStatus: null, childrenKod: null, plansSayisi: null },
    owner: { children: null, invoices: null, classes: null, orgTek: false },
    yaz: { tablo: YAZ_TABLOSU, eklendi: false, silindi: false, sonSayimEsit: false, hata: null },
    rpc: { currentOrgIds: null, currentRole: null, abonelikGecerli: null },
    servis: { childrenCount: null },
    kullanici: { status: null, id: null, esit: false },
    roller: { parent: null, teacher: null, accounting: null },
    gecikme: {
      gecit: { p50: null, p95: null },
      dogrudan: { p50: null, p95: null },
      n: GECIKME_N,
    },
  };
}

async function calistir() {
  const baslangic = performance.now();
  fs.rmSync(OLCUM_YOLU, { force: true });

  const parca = bosParca();
  const bayrak = Object.fromEntries(BAYRAK_ADLARI.map((ad) => [ad, false]));
  let gecitSurucusu = null;
  let temizlikTamam = true;

  try {
    ({ createClient } = createRequire(import.meta.url)(SUPABASE_JS));
    const baslatma = await postgrest.baslat();
    parca.postgrest.surum = baslatma.surum;
    parca.postgrest.baslatMs = baslatma.baslatMs;
    bayrak.sunucu = typeof baslatma.surum === 'string' && baslatma.surum.includes('16.5');
    console.error(`API_ADIM sunucu ${bayrak.sunucu ? 'tamam' : 'BAŞARISIZ'} (${baslatma.surum}, ${baslatma.baslatMs} ms)`);

    gecitSurucusu = await gecit.baslat();

    const anonAnahtar = jwt.anon();
    const servisAnahtar = jwt.servis();
    const jetonlar = Object.fromEntries(
      Object.entries(KULLANICILAR).map(([rol, k]) => [rol, jwt.kullanici(k.sub, k.email)]),
    );
    const istemciler = {
      anon: istemciKur(anonAnahtar, null),
      owner: istemciKur(anonAnahtar, jetonlar.owner),
      parent: istemciKur(anonAnahtar, jetonlar.parent),
      teacher: istemciKur(anonAnahtar, jetonlar.teacher),
      accounting: istemciKur(anonAnahtar, jetonlar.accounting),
      servis: istemciKur(servisAnahtar, servisAnahtar),
    };
    const baglam = { istemciler, anonAnahtar, ownerJeton: jetonlar.owner };

    const akislar = [
      ['anon', 'anon', anonAkisi],
      ['owner', 'owner', ownerAkisi],
      ['yaz', 'yaz', yazAkisi],
      ['rpc', 'rpc', rpcAkisi],
      ['servis', 'servis', servisAkisi],
      ['kullanici', 'kullanici', kullaniciAkisi],
      ['roller', 'roller', rollerAkisi],
      ['gecikme', 'gecikme', gecikmeAkisi],
    ];
    for (const [ad, bolum, akis] of akislar) {
      const sonuc = await yinele(ad, () => akis(baglam));
      Object.assign(parca[bolum], sonuc.alanlar);
      if (ad in bayrak) bayrak[ad] = sonuc.bayrak === true;
    }

    // Asgari DLL denemesi ana akışlardan SONRA; ana PostgREST'e dokunmaz (54412). Bilgilendiricidir,
    // yedi bayrağa girmez: beklenmedik bir istisna koşuyu düşürmez, bağlantı yok olarak kaydedilir.
    try {
      parca.postgrest.asgariDll = await postgrest.asgariDllDene();
    } catch (hata) {
      parca.postgrest.asgariDll = { helpCikisKodu: null, helpZamanAsimi: false, baglanti: false };
      console.error(`API_UYARI asgari DLL denemesi tamamlanamadı: ${hataMetni(hata)}`);
    }
    console.error(`API_ADIM asgariDll ${JSON.stringify(parca.postgrest.asgariDll)}`);

    parca.gecit.istekSayisi = gecitSurucusu.istatistik().istekSayisi;
  } catch (hata) {
    console.error(`API_HATA ${hataMetni(hata)}`);
    temizlikTamam = false;
  } finally {
    if (gecitSurucusu !== null) {
      try {
        await gecitSurucusu.durdur();
      } catch (hata) {
        console.error(`API_HATA ağ geçidi durdurulamadı: ${hataMetni(hata)}`);
        temizlikTamam = false;
      }
    }
    try {
      await postgrest.durdur();
    } catch (hata) {
      console.error(`API_HATA PostgREST durdurulamadı: ${hataMetni(hata)}`);
      temizlikTamam = false;
    }
    for (const port of [postgrest.POSTGREST_PORTU, gecit.GECIT_PORTU, postgrest.ASGARI_PORTU]) {
      if (!(await postgrest.portKapanisiniBekle(port))) {
        console.error(`API_HATA 127.0.0.1:${port} kapanmadı`);
        temizlikTamam = false;
      }
    }
  }

  parca.bayraklar = bayrak;
  parca.sureMs = Math.round(performance.now() - baslangic);
  try {
    olcumYaz(parca, OLCUM_ADI);
  } catch (hata) {
    console.error(`API_HATA ölçüm yazılamadı: ${hataMetni(hata)}`);
    temizlikTamam = false;
  }

  const p95 = parca.gecikme.gecit.p95;
  const satir = `API_OK ${BAYRAK_ADLARI.map((ad) => `${ad}=${bayrak[ad] ? 1 : 0}`).join(' ')} gecikmeP95=${
    p95 === null ? 0 : p95.toFixed(1)
  }`;
  return { satir, kod: BAYRAK_ADLARI.every((ad) => bayrak[ad]) && temizlikTamam ? 0 : 1 };
}

if (import.meta.main) {
  calistir()
    .catch((hata) => {
      console.error(`API_HATA ${hataMetni(hata)}`);
      return {
        satir: `API_OK ${BAYRAK_ADLARI.map((ad) => `${ad}=0`).join(' ')} gecikmeP95=0`,
        kod: 1,
      };
    })
    .then(({ satir, kod }) => {
      process.stdout.write(`${satir}\n`, () => process.exit(kod));
    });
}
