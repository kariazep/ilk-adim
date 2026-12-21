// Edge Function'ları (supabase/functions/*) Deno yerine Node 24'te koşturan ön yükleme modülü
// (deneme D4a). Kullanım (arac/ef-kos.mjs böyle başlatır):
//
//   node --import <bu dosyanın file: URL'si> supabase/functions/<ad>/index.ts
//
// Windows'ta `--import` değeri `pathToFileURL(<bu dosya>).href` olmalıdır: çıplak `E:\...` yolu
// geçerli bir URL değildir.
//
// Ne yapar:
//   1. `module.register()` ile arac/ef-kanca.mjs çözümleme kancasını kaydeder (`npm:` belirteçleri
//      apps/web/node_modules içindeki kurulu paketlere çözülür).
//   2. EF modülü yüklenmeden ÖNCE `globalThis.Deno` kabuğunu kurar. Üç Edge Function'ın içe
//      aktarma ağacında yalnız `Deno.env.get` ve `Deno.serve` kullanılır (ölçüldü); `Deno.env.set /
//      delete / toObject`, `Deno.readFile`, `Deno.readTextFile`, `Deno.exit` ve `Deno.errors.NotFound`
//      yine de kabuktadır.
//
// Deno.serve: biçimler `(işleyici)`, `(seçenekler, işleyici)` ve `({ handler, ...seçenekler })`.
// Port YALNIZ `EF_PORT` ortam değişkeninden gelir (yoksa ya da geçersizse açık hata); seçenekteki
// port ve hostname YOK SAYILIR, dinleme adresi HER ZAMAN 127.0.0.1'dir. İstek Node http'den Fetch
// `Request` nesnesine, yanıt `Response` nesnesinden Node yanıtına çevrilir. İşleyici fırlatırsa
// istemciye 500 `{ "error": "bilinmeyen" }` döner ve stderr'e gizli değerleri maskeleyen TEK satır
// yazılır. Dönüş: `{ finished, shutdown(), addr }`.
//
// Tür sıyırma: Node 24'te `.ts` dosyaları varsayılan olarak tür sıyırılarak yüklenir
// (`process.features.typescript === 'strip'`); `--experimental-transform-types` KULLANILMAZ. EF
// kaynaklarında enum, namespace, decorator ve parametre özelliği yoktur, yalnız silinebilir söz
// dizimi vardır. Node'un ExperimentalWarning uyarısı EF günlüğüne düşebilir.
//
// Bu dosya yalnız `--import` ile yüklenir; doğrudan çalıştırılmaz.
import fs from 'node:fs';
import http from 'node:http';
import { register } from 'node:module';
import { Readable } from 'node:stream';

const DINLEME_ADRESI = '127.0.0.1';
// Gateway canlı tutma bağlantılarını yeniden kullanır; sunucu bağlantıyı gateway'den ÖNCE kapatmasın.
const CANLI_TUTMA_MS = 65000;
const HOP_BY_HOP = new Set(['connection', 'keep-alive', 'transfer-encoding', 'upgrade', 'te', 'trailer', 'expect']);
const YANIT_DUSURULEN = new Set(['connection', 'keep-alive', 'transfer-encoding', 'upgrade', 'te', 'trailer', 'content-length']);

if (globalThis.Deno !== undefined) {
  throw new Error('ef-kabuk: globalThis.Deno zaten tanımlı; bu modül yalnız Node içindir');
}

register(new URL('./ef-kanca.mjs', import.meta.url));

// --- yardımcılar --------------------------------------------------------------------------

// stderr'e giden metinde bu sürecin gizli ortam değerleri ve JWT benzeri üç parçalı dizeler ***'a çevrilir.
function maskele(metin) {
  let sonuc = String(metin);
  for (const ad of ['SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_ANON_KEY']) {
    const deger = process.env[ad];
    if (typeof deger === 'string' && deger.length >= 12) sonuc = sonuc.split(deger).join('***');
  }
  return sonuc.replace(/eyJ[\w-]+\.[\w-]+\.[\w-]*/g, '***');
}

function hataYaz(oncul, hata) {
  const ham = hata instanceof Error ? `${hata.name}: ${hata.message}` : String(hata);
  console.error(`[ef-kabuk] ${oncul}: ${maskele(ham.split('\n')[0]).slice(0, 300)}`);
}

function portOku() {
  const ham = process.env.EF_PORT ?? '';
  const port = Number.parseInt(ham, 10);
  if (!/^\d+$/.test(ham) || port < 1 || port > 65535) {
    throw new Error('ef-kabuk: EF_PORT ortam değişkeni 1-65535 arası bir port olmalı (arac/ef-kos.mjs verir)');
  }
  return port;
}

function istekBasliklari(istek) {
  const basliklar = new Headers();
  for (const [ad, deger] of Object.entries(istek.headers)) {
    if (HOP_BY_HOP.has(ad) || deger === undefined) continue;
    if (Array.isArray(deger)) {
      for (const parca of deger) basliklar.append(ad, parca);
    } else {
      basliklar.set(ad, deger);
    }
  }
  return basliklar;
}

function istegiKur(istek, port) {
  const govdeli = istek.method !== 'GET' && istek.method !== 'HEAD';
  const init = { method: istek.method, headers: istekBasliklari(istek) };
  if (govdeli) {
    init.body = Readable.toWeb(istek);
    init.duplex = 'half';
  }
  return new Request(`http://${DINLEME_ADRESI}:${port}${istek.url}`, init);
}

async function cevabiYaz(yanit, cevap, yontem) {
  const govde = Buffer.from(await cevap.arrayBuffer());
  yanit.statusCode = cevap.status;
  if (cevap.statusText) yanit.statusMessage = cevap.statusText;
  for (const [ad, deger] of cevap.headers) {
    if (YANIT_DUSURULEN.has(ad) || ad === 'set-cookie') continue;
    yanit.setHeader(ad, deger);
  }
  const cerezler = cevap.headers.getSetCookie();
  if (cerezler.length > 0) yanit.setHeader('set-cookie', cerezler);
  yanit.setHeader('content-length', String(govde.length));
  yanit.end(yontem === 'HEAD' ? undefined : govde);
}

function hatayiYanitla(yanit) {
  if (yanit.headersSent || yanit.destroyed) {
    yanit.destroy();
    return;
  }
  const govde = JSON.stringify({ error: 'bilinmeyen' });
  yanit.writeHead(500, { 'content-type': 'application/json', 'content-length': Buffer.byteLength(govde) });
  yanit.end(govde);
}

// --- Deno.serve ---------------------------------------------------------------------------

function serve(...argumanlar) {
  let isleyici;
  if (typeof argumanlar[0] === 'function') {
    [isleyici] = argumanlar;
  } else if (typeof argumanlar[1] === 'function') {
    [, isleyici] = argumanlar;
  } else {
    isleyici = argumanlar[0]?.handler;
  }
  if (typeof isleyici !== 'function') throw new TypeError('ef-kabuk: Deno.serve için işleyici bulunamadı');

  const port = portOku();
  const sunucu = http.createServer((istek, yanit) => {
    Promise.resolve()
      .then(async () => {
        const bilgi = {
          remoteAddr: { transport: 'tcp', hostname: istek.socket.remoteAddress ?? DINLEME_ADRESI, port: istek.socket.remotePort ?? 0 },
        };
        const cevap = await isleyici(istegiKur(istek, port), bilgi);
        if (!(cevap instanceof Response)) throw new TypeError('işleyici bir Response döndürmedi');
        await cevabiYaz(yanit, cevap, istek.method);
      })
      .catch((hata) => {
        hataYaz('işleyici hatası', hata);
        hatayiYanitla(yanit);
      });
  });
  sunucu.keepAliveTimeout = CANLI_TUTMA_MS;
  sunucu.on('error', (hata) => {
    hataYaz('sunucu hatası', hata);
    process.exit(1);
  });

  const addr = { transport: 'tcp', hostname: DINLEME_ADRESI, port };
  const finished = new Promise((coz) => {
    sunucu.once('close', coz);
  });
  sunucu.listen(port, DINLEME_ADRESI, () => {
    console.error(`[ef-kabuk] dinliyor ${DINLEME_ADRESI}:${port}`);
  });
  return {
    finished,
    addr,
    shutdown() {
      return new Promise((coz) => {
        sunucu.close(() => coz());
        sunucu.closeAllConnections();
      });
    },
  };
}

// --- Deno.env, dosya ve çıkış -------------------------------------------------------------

class NotFound extends Error {
  constructor(mesaj) {
    super(mesaj);
    this.name = 'NotFound';
  }
}

async function dosyaOku(yol, secenek) {
  try {
    return await fs.promises.readFile(yol, secenek);
  } catch (hata) {
    if (hata?.code === 'ENOENT') throw new NotFound(`No such file or directory: ${String(yol)}`);
    throw hata;
  }
}

globalThis.Deno = {
  env: {
    get: (ad) => process.env[ad],
    set: (ad, deger) => {
      process.env[ad] = String(deger);
    },
    delete: (ad) => {
      delete process.env[ad];
    },
    has: (ad) => Object.hasOwn(process.env, ad),
    toObject: () => ({ ...process.env }),
  },
  serve,
  readFile: (yol) => dosyaOku(yol),
  readTextFile: (yol) => dosyaOku(yol, 'utf8'),
  exit: (kod = 0) => process.exit(kod),
  errors: { NotFound },
};
