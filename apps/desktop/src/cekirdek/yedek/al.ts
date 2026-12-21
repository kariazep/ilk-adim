// Yedek alma (Y8-2 kartı A5, G8 – G12).
//
// Sıra (G9): silmeler bekletilir → `bilgi` (sırlar ve kilit kaydı, s:1) → `dokum` (pg_dump akışı) → diskteki dosyaların
// listesi → her dosya `dosya/<kova>/<kimlik>` girdisi → dosya kapatılır ve diske indirilir (kapsayici.ts) → bütünüyle
// geri okunup doğrulanır → son ada taşınır → bekletilen silmeler yapılır → öbür hedeflere kopyalanır.
// Dosya adı `ILKADIM-<yyyy-aa-gg>-<ssddss>-<neden>.ilkyedek` (yerel saat); yazılırken sonuna `.yazim` eklenir; var olan
// dosyanın üstüne asla yazılmaz (G8). Hedefte bu biçimde kalmış `.yazim` artıkları başta silinir, başka dosyaya
// dokunulmaz. İlk hedef birincildir: o tutmazsa yedek yoktur; öbür hedeflerin hataları `kopyaHatalari`na yazılır (G11).
// Bütün dosyalar belleğe bütün okunur (G10). Yedek anahtarı ve okunan veri tamponları iş bitince sıfırlanır.
// Hata fırlatmaz; sonuç `{ tamam: false, hata }` olur. Günlüğe yol, araç çıktısı ya da hata iletisi yazılmaz (G12):
// `yedek-alindi` (neden, bayt, dosya sayısı, kopya sayısı, kopya hatası sayısı, süre) ve `yedek-alinamadi` (neden,
// hata, aşama, süre). Electron'ı ithal etmez.
//
// Y8-3 kartı A2, G6, G9, G13: `iptal` sinyali döküm parçalarında, dosya döngüsünde, doğrulamada ve kopyada denetlenir;
// iptal edilen yedeğin `.yazim` dosyası silinir, döküm aracı sonlandırılır, sonuç `iptal` olur. `goc` verilirse başlığa o
// yazılır (migration öncesi yedekte veritabanının son migration'ı); verilmezse programın son migration'ı.
// `yedegiKopyala` doğrulanmış tek yedeği bir klasöre yazar ve geri okuyup doğrular (klasör kopyası).
import fs from 'node:fs';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import { KOVALAR, kovaMi, type DosyaDeposu, type Kova } from '../dosyalar/depo.ts';
import { kurulumKimligi, sonGocSurumu } from '../goc.ts';
import type { Gunluk } from '../gunluk.ts';
import type { KilitYoneticisi } from '../kilit/yonetici.ts';
import { SurecHatasi, uyku } from '../surec/ortak.ts';
import type { PostgresDenetcisi } from '../surec/postgres.ts';
import type { VeritabaniSirlari } from '../vt-sirlari.ts';
import type { Yollar } from '../yollar.ts';
import { kapsayiciYaz, yedegiAc, YedekDosyasiHatasi, type YedekNedeni } from './kapsayici.ts';

export type YedekHatasi =
  | 'parola-yok'
  | 'mesgul'
  | 'hedef-yok'
  | 'yer-yok'
  | 'dokum'
  | 'dogrulama'
  | 'iptal'
  | 'bilinmeyen';
export type YedekSonucu =
  | { tamam: true; dosya: string; bayt: number; kopyaHatalari: Array<{ hedef: string; hata: YedekHatasi }> }
  | { tamam: false; hata: YedekHatasi };
export interface YedekIlerlemesi {
  asama: string;
  bayt: number;
}

export const YEDEK_UZANTISI = '.ilkyedek';
const YAZIM_UZANTISI = '.yazim';
const YAZIM_ARTIGI = /^ILKADIM-\d{4}-\d{2}-\d{2}-\d{6}-[a-z-]{1,20}\.ilkyedek\.yazim$/;
const KIMLIK = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const HEDEF_YOK_KODLARI = new Set(['ENOENT', 'ENOTDIR', 'ENODEV', 'EROFS']);
const YINELEME_MS = 10_000;
const GECICI_KODLAR = new Set(['EPERM', 'EBUSY', 'EACCES']);

// Windows'un kısa süreli EPERM / EBUSY / EACCES yanıtında (virüs tarayıcısı ya da dizin okuyucusu yeni dosyayı tutarken)
// işi 10 saniye boyunca yineler; başka her hata hemen fırlar. Geri yükleme de bunu kullanır.
export async function yinele<T>(is: () => Promise<T>): Promise<T> {
  const son = Date.now() + YINELEME_MS;
  for (;;) {
    try {
      return await is();
    } catch (hata) {
      const kod = typeof hata === 'object' && hata !== null ? (hata as { code?: unknown }).code : undefined;
      if (typeof kod !== 'string' || !GECICI_KODLAR.has(kod) || Date.now() >= son) throw hata;
      await uyku(250);
    }
  }
}

// `dosya/<kova>/<kimlik>` girdi adını çözer (G13); başka her biçimde null.
export function dosyaGirdisiCoz(ad: string): { kova: Kova; kimlik: string } | null {
  const parcalar = ad.split('/');
  if (parcalar.length !== 3 || parcalar[0] !== 'dosya') return null;
  const [, kova, kimlik] = parcalar;
  return kovaMi(kova) && KIMLIK.test(kimlik) ? { kova, kimlik } : null;
}

export function yedekDosyaAdi(tarih: Date, neden: YedekNedeni): string {
  const iki = (n: number): string => String(n).padStart(2, '0');
  const gun = `${tarih.getFullYear()}-${iki(tarih.getMonth() + 1)}-${iki(tarih.getDate())}`;
  const saat = `${iki(tarih.getHours())}${iki(tarih.getMinutes())}${iki(tarih.getSeconds())}`;
  return `ILKADIM-${gun}-${saat}-${neden}${YEDEK_UZANTISI}`;
}

// İptal sinyali görülünce fırlatılır; yedekHatasiEsle onu 'iptal'e çevirir.
class IptalEdildi extends Error {
  constructor() {
    super('Yedek iptal edildi');
    this.name = 'IptalEdildi';
  }
}

function iptalDenetle(iptal: AbortSignal | undefined): void {
  if (iptal?.aborted === true) throw new IptalEdildi();
}

export function yedekHatasiEsle(hata: unknown): YedekHatasi {
  if (hata instanceof IptalEdildi) return 'iptal';
  if (hata instanceof SurecHatasi) return 'dokum';
  const kod = typeof hata === 'object' && hata !== null ? (hata as { code?: unknown }).code : undefined;
  if (kod === 'ENOSPC') return 'yer-yok';
  if (typeof kod === 'string' && HEDEF_YOK_KODLARI.has(kod)) return 'hedef-yok';
  return 'bilinmeyen';
}

async function klasorMu(yol: string): Promise<boolean> {
  if (!path.isAbsolute(yol)) return false;
  const bilgi = await fs.promises.stat(yol).catch(() => null);
  return bilgi !== null && bilgi.isDirectory();
}

async function varMi(yol: string): Promise<boolean> {
  return (await fs.promises.lstat(yol).catch(() => null)) !== null;
}

async function sil(yol: string): Promise<void> {
  await fs.promises.rm(yol, { force: true }).catch(() => undefined);
}

// Hedefte yarım kalmış kendi `.yazim` artıklarımız (başka dosyaya dokunulmaz).
async function artiklariSil(dizin: string): Promise<void> {
  const adlar = await fs.promises.readdir(dizin).catch(() => [] as string[]);
  for (const ad of adlar) if (YAZIM_ARTIGI.test(ad)) await sil(path.join(dizin, ad));
}

async function diskeIndir(yol: string): Promise<void> {
  const dosya = await fs.promises.open(yol, 'r+');
  try {
    await dosya.sync();
  } finally {
    await dosya.close();
  }
}

// Dosya bütünüyle geri okunur: her parça doğrulanır, girdiler `bilgi`, `dokum`, sonra tekil `dosya/…` sırasındadır.
async function dogrula(yol: string, anahtar: Buffer, iptal?: AbortSignal): Promise<boolean> {
  const bozukMu = (hata: unknown): boolean => hata instanceof YedekDosyasiHatasi && hata.tur !== 'okunamadi';
  let okuyucu: Awaited<ReturnType<typeof yedegiAc>>;
  try {
    okuyucu = await yedegiAc(yol, { tur: 'bu-bilgisayar', anahtar });
  } catch (hata) {
    if (bozukMu(hata)) return false;
    throw hata;
  }
  if (okuyucu === null) return false;
  try {
    const gorulen = new Set<string>();
    for await (const olay of okuyucu.oku()) {
      iptalDenetle(iptal);
      if (olay.tur !== 'basla') continue;
      const sira = gorulen.size;
      const yerinde = sira === 0 ? olay.ad === 'bilgi' : sira === 1 ? olay.ad === 'dokum' : dosyaGirdisiCoz(olay.ad) !== null;
      if (!yerinde || gorulen.has(olay.ad)) return false;
      gorulen.add(olay.ad);
    }
    return gorulen.size >= 2;
  } catch (hata) {
    if (bozukMu(hata)) return false;
    throw hata;
  } finally {
    okuyucu.yedekAnahtari.fill(0);
  }
}

// Doğrulanmış yedeği bir hedefe kopyalar: `.yazim` adına (akışla; iptal edilebilir), diske indirilir, doğrulanır, son
// ada taşınır.
async function kopyala(
  kaynak: string,
  hedef: string,
  ad: string,
  anahtar: Buffer,
  iptal?: AbortSignal,
): Promise<YedekHatasi | null> {
  if (iptal?.aborted === true) return 'iptal';
  if (!(await klasorMu(hedef))) return 'hedef-yok';
  await artiklariSil(hedef);
  const son = path.join(hedef, ad);
  if (await varMi(son)) return 'bilinmeyen';
  const yazim = `${son}${YAZIM_UZANTISI}`;
  try {
    const okunan = fs.createReadStream(kaynak);
    const yazilan = fs.createWriteStream(yazim, { flags: 'wx' });
    try {
      if (iptal === undefined) await pipeline(okunan, yazilan);
      else await pipeline(okunan, yazilan, { signal: iptal });
    } catch (hata) {
      iptalDenetle(iptal);
      throw hata;
    }
    await diskeIndir(yazim);
    if (!(await dogrula(yazim, anahtar, iptal))) {
      await sil(yazim);
      return 'dogrulama';
    }
    if (await varMi(son)) {
      await sil(yazim);
      return 'bilinmeyen';
    }
    iptalDenetle(iptal);
    await yinele(() => fs.promises.rename(yazim, son));
    return null;
  } catch (hata) {
    await sil(yazim);
    return yedekHatasiEsle(hata);
  }
}

// Y8-3 G13: doğrulanmış tek yedeği klasöre yazar, geri okuyup doğrular; aynı ad orada varsa ya da klasör yoksa yazmaz.
// Hata fırlatmaz; başarıda null.
export async function yedegiKopyala(g: {
  kaynak: string;
  hedef: string;
  anahtar: Buffer;
  iptal?: AbortSignal;
}): Promise<YedekHatasi | null> {
  return kopyala(g.kaynak, g.hedef, path.basename(g.kaynak), g.anahtar, g.iptal).catch(yedekHatasiEsle);
}

export async function yedekAl(g: {
  yollar: Yollar;
  program: string;
  postgres: Pick<PostgresDenetcisi, 'dokumAl'>;
  dosyalar: Pick<DosyaDeposu, 'silmeyiBeklet' | 'kimlikler' | 'oku'>;
  kilit: Pick<KilitYoneticisi, 'durum' | 'yedekVerisi'>;
  sirlar: VeritabaniSirlari;
  gunluk: Gunluk;
  neden: YedekNedeni;
  hedefler: readonly string[];
  ilerleme?: (o: YedekIlerlemesi) => void;
  simdi?: () => Date;
  goc?: string; // başlığın `goc` alanı (G9); verilmezse programın son migration'ı
  iptal?: AbortSignal; // G6
}): Promise<YedekSonucu> {
  const baslangic = performance.now();
  const sure = (): number => Math.round(performance.now() - baslangic);
  let asama = 'hazirlik';
  const ilerle = (ad: string, bayt: number): void => {
    try {
      g.ilerleme?.({ asama: ad, bayt });
    } catch {
      // ilerleme bildirimi yedeği bozmaz
    }
  };
  const olmadi = (hata: YedekHatasi): YedekSonucu => {
    g.gunluk.uyari('yedek-alinamadi', { neden: g.neden, hata, asama, sureMs: sure() });
    return { tamam: false, hata };
  };

  let veri: Awaited<ReturnType<KilitYoneticisi['yedekVerisi']>> = null;
  try {
    if (g.iptal?.aborted === true) return olmadi('iptal');
    veri = await g.kilit.yedekVerisi().catch(() => null);
    if (veri === null) return olmadi(g.kilit.durum() === 'parola-yok' ? 'parola-yok' : 'bilinmeyen');
    const [birincil, ...kopyalar] = g.hedefler;
    if (birincil === undefined || !(await klasorMu(birincil))) return olmadi('hedef-yok');
    const kurulum = kurulumKimligi(g.yollar);
    if (kurulum === null) return olmadi('bilinmeyen');

    const tarih = (g.simdi ?? (() => new Date()))();
    const ad = yedekDosyaAdi(tarih, g.neden);
    const son = path.join(birincil, ad);
    await artiklariSil(birincil);
    if (await varMi(son)) return olmadi('bilinmeyen');
    const yazim = `${son}${YAZIM_UZANTISI}`;
    const { anahtar, sarimlar, kilit } = veri;
    let dosyaSayisi = 0;
    let bayt = 0;

    const bekletmeyiBitir = g.dosyalar.silmeyiBeklet();
    try {
      asama = 'yazim';
      ({ bayt } = await kapsayiciYaz({
        yol: yazim,
        baslik: {
          program: g.program,
          goc: g.goc ?? sonGocSurumu(g.yollar),
          tarih: tarih.toISOString(),
          kurulum,
          neden: g.neden,
        },
        sarimlar,
        yedekAnahtari: anahtar,
        icerik: async (yaz) => {
          const bilgi = Buffer.from(JSON.stringify({ s: 1, sirlar: g.sirlar, kilit }), 'utf8');
          try {
            await yaz.basla('bilgi');
            await yaz.parca(bilgi);
            await yaz.bitir();
          } finally {
            bilgi.fill(0);
          }

          asama = 'dokum';
          let toplam = 0;
          ilerle('dokum', toplam);
          await yaz.basla('dokum');
          await g.postgres.dokumAl(async (parca) => {
            try {
              iptalDenetle(g.iptal);
              await yaz.parca(parca);
              toplam += parca.length;
            } finally {
              parca.fill(0);
            }
            ilerle('dokum', toplam);
          });
          await yaz.bitir();
          iptalDenetle(g.iptal);

          asama = 'dosyalar';
          ilerle('dosyalar', toplam);
          const liste: Array<[Kova, string]> = [];
          for (const kova of KOVALAR) {
            for (const kimlik of await g.dosyalar.kimlikler(kova)) if (KIMLIK.test(kimlik)) liste.push([kova, kimlik]);
          }
          for (const [kova, kimlik] of liste) {
            iptalDenetle(g.iptal);
            // Listelendikten sonra silinen dosya bekletmede durur; yoksa listeden sonra hiç var olmamıştır.
            const icerik = await g.dosyalar.oku(kova, kimlik);
            if (icerik === null) continue;
            try {
              await yaz.basla(`dosya/${kova}/${kimlik}`);
              if (icerik.length > 0) await yaz.parca(icerik);
              await yaz.bitir();
              toplam += icerik.length;
              dosyaSayisi += 1;
            } finally {
              icerik.fill(0);
            }
            ilerle('dosyalar', toplam);
          }
        },
      }));

      asama = 'dogrulama';
      ilerle('dogrulama', bayt);
      if (!(await dogrula(yazim, anahtar, g.iptal))) {
        await sil(yazim);
        return olmadi('dogrulama');
      }
      iptalDenetle(g.iptal);
      asama = 'adlandirma';
      if (await varMi(son)) {
        await sil(yazim);
        return olmadi('bilinmeyen');
      }
      await yinele(() => fs.promises.rename(yazim, son));
    } catch (hata) {
      await sil(yazim);
      return olmadi(yedekHatasiEsle(hata));
    } finally {
      await bekletmeyiBitir();
    }

    asama = 'kopya';
    const kopyaHatalari: Array<{ hedef: string; hata: YedekHatasi }> = [];
    for (const [sira, hedef] of kopyalar.entries()) {
      ilerle('kopya', sira);
      const hata = await kopyala(son, hedef, ad, anahtar, g.iptal).catch(yedekHatasiEsle);
      if (hata !== null) kopyaHatalari.push({ hedef, hata });
    }

    g.gunluk.bilgi('yedek-alindi', {
      neden: g.neden,
      bayt,
      dosya: dosyaSayisi,
      kopya: kopyalar.length,
      kopyaHatasi: kopyaHatalari.length,
      sureMs: sure(),
    });
    return { tamam: true, dosya: son, bayt, kopyaHatalari };
  } catch (hata) {
    return olmadi(yedekHatasiEsle(hata));
  } finally {
    veri?.anahtar.fill(0);
  }
}
