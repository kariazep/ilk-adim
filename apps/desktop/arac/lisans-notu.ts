// Üçüncü taraf lisans notu (Y8-6 kartı L6, A1). arac/paket-hazirla.ts çağırır; komut satırından çağrılmaz.
//
// Kilit dosyalarındaki (apps/desktop, apps/web) üretim bağımlılıkları okunur: `dev`, `devOptional` ve `link` kayıtları
// girmez. Her paket için ad, sürüm, kilitteki lisans beyanı ve paket klasöründeki lisans dosyalarının metni yazılır;
// paketler `ad@sürüm` sırasıyla ve yinelenmeden dizilir. Önce beş sabit bölüm gelir (Electron ve Chromium, PostgreSQL,
// PostgREST, Microsoft Visual C++ çalışma dosyaları, Inter yazı tipi).
//
// Lisansı izinli listede olmayan paket koşuyu `lisans-izinsiz <ad>` ile durdurur; SPDX ifadesinde `OR` seçeneklerinden
// birinin, `AND` terimlerinin hepsinin izinli olması gerekir; çözülemeyen ifade izinsiz sayılır. Beyanı olmayan paket
// durdurmaz, `uyarilar`a girer. Çıktı makineden bağımsızdır: mutlak yol, saat ya da sıra bağımlılığı yazılmaz; satır sonu
// CRLF'dir.
import fs from 'node:fs';
import path from 'node:path';
import { VCRUNTIME_HEDEFLERI } from './paket-kurallari.ts';

const IZINLI_LISANSLAR: ReadonlySet<string> = new Set(
  [
    'MIT',
    'MIT/X11',
    'ISC',
    'BSD-2-Clause',
    'BSD-3-Clause',
    'Apache-2.0',
    '0BSD',
    'BlueOak-1.0.0',
    'OFL-1.1',
    'Python-2.0',
    'Unlicense',
    'Zlib',
    'CC0-1.0',
  ].map((ad) => ad.toLowerCase()),
);

const LISANS_DOSYASI = /^(licen[cs]e|copying)([.\-_].*)?$/i;
const CIZGI = '-'.repeat(72);

interface KilitKaydi {
  version?: string;
  license?: string;
  dev?: boolean;
  devOptional?: boolean;
  link?: boolean;
}

interface Paket {
  ad: string;
  surum: string;
  lisans: string | null;
  metinler: string[];
}

/** SPDX ifadesi izinli mi: ifade := terim (OR terim)*, terim := öge (AND öge)*, öge := ( ifade ) | ad. */
function lisansIzinliMi(ifade: string): boolean {
  const parcalar = ifade.replace(/[()]/g, ' $& ').trim().split(/\s+/);
  let i = 0;
  const oge = (): boolean => {
    const p = parcalar[i++];
    if (p === undefined || p === ')' || /^(and|or)$/i.test(p)) throw new Error('cozulemedi');
    if (p !== '(') return IZINLI_LISANSLAR.has(p.toLowerCase());
    const sonuc = veya();
    if (parcalar[i++] !== ')') throw new Error('cozulemedi');
    return sonuc;
  };
  const ve = (): boolean => {
    let sonuc = oge();
    while (/^and$/i.test(parcalar[i] ?? '')) {
      i += 1;
      sonuc = oge() && sonuc;
    }
    return sonuc;
  };
  const veya = (): boolean => {
    let sonuc = ve();
    while (/^or$/i.test(parcalar[i] ?? '')) {
      i += 1;
      sonuc = ve() || sonuc;
    }
    return sonuc;
  };
  try {
    const sonuc = veya();
    return i === parcalar.length && sonuc;
  } catch {
    return false;
  }
}

/** Metni CRLF satır sonlu, BOM'suz ve sondaki boşluksuz yapar. */
function duzelt(metin: string): string {
  return metin.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').trimEnd().split('\n').join('\r\n');
}

function paketMetinleri(dizin: string): string[] {
  if (!fs.existsSync(dizin)) return [];
  return fs
    .readdirSync(dizin, { withFileTypes: true })
    .filter((girdi) => girdi.isFile() && LISANS_DOSYASI.test(girdi.name))
    .map((girdi) => girdi.name)
    .sort()
    .map((ad) => duzelt(fs.readFileSync(path.join(dizin, ad), 'utf8')));
}

function paketleriOku(kilit: string): Paket[] {
  const kok = path.dirname(kilit);
  const icerik = JSON.parse(fs.readFileSync(kilit, 'utf8')) as { packages?: Record<string, KilitKaydi> };
  const sonuc: Paket[] = [];
  for (const [anahtar, kayit] of Object.entries(icerik.packages ?? {})) {
    if (anahtar === '' || kayit.dev || kayit.devOptional || kayit.link) continue;
    const ad = anahtar.slice(anahtar.lastIndexOf('node_modules/') + 'node_modules/'.length);
    sonuc.push({
      ad,
      surum: kayit.version ?? '',
      lisans: typeof kayit.license === 'string' && kayit.license.trim() !== '' ? kayit.license.trim() : null,
      metinler: paketMetinleri(path.join(kok, ...anahtar.split('/'))),
    });
  }
  return sonuc;
}

function bolum(baslik: string, satirlar: readonly string[]): string[] {
  return [CIZGI, `Bölüm: ${baslik}`, CIZGI, ...satirlar, ''];
}

export function lisansNotuUret(girdi: { kilitler: readonly string[]; vcSurumu: string; ekler: string }): {
  metin: string;
  uyarilar: string[];
} {
  const paketler = new Map<string, Paket>();
  for (const kilit of girdi.kilitler) {
    for (const paket of paketleriOku(kilit)) {
      const anahtar = `${paket.ad}@${paket.surum}`;
      if (!paketler.has(anahtar)) paketler.set(anahtar, paket);
    }
  }
  const anahtarlar = [...paketler.keys()].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));

  const uyarilar: string[] = [];
  for (const anahtar of anahtarlar) {
    const paket = paketler.get(anahtar) as Paket;
    if (paket.lisans === null) uyarilar.push(`lisans-beyani-yok ${anahtar}`);
    else if (!lisansIzinliMi(paket.lisans)) throw new Error(`lisans-izinsiz ${paket.ad}`);
  }

  const postgrest = duzelt(fs.readFileSync(path.join(girdi.ekler, 'postgrest-LICENSE.txt'), 'utf8'));
  const dller = [...new Set(VCRUNTIME_HEDEFLERI.flatMap((h) => h.dosyalar))];
  const satirlar: string[] = [
    'İLK ADIM — Üçüncü Taraf Yazılım Lisansları',
    '',
    'Bu dosya, İLK ADIM programının içerdiği ve başkalarına ait olan yazılımların lisans bildirimlerini içerir.',
    '',
    ...bolum('Electron ve Chromium', [
      'Lisans metinleri kurulum klasöründeki LICENSE.electron.txt ve LICENSES.chromium.html dosyalarındadır.',
    ]),
    ...bolum('PostgreSQL', [
      'Lisans metinleri kurulum klasöründe resources\\postgresql altındaki LICENSE ve COPYRIGHT dosyalarındadır;',
      'PostgreSQL ile gelen kitaplıklarınkiler resources\\postgresql\\dependency-notices klasöründedir.',
    ]),
    ...bolum('PostgREST', ['Lisans: MIT', '', postgrest]),
    ...bolum('Microsoft Visual C++ çalışma dosyaları', [
      `Dosyalar: ${dller.join(', ')} (sürüm ${girdi.vcSurumu}).`,
      'Microsoft Visual Studio ile gelen yeniden dağıtılabilir dosyalardır; Microsoft yazılım lisans koşullarına tabidir.',
    ]),
    ...bolum('Inter yazı tipi', ['Program, PDF belgelerine Inter yazı tipini gömer. Lisans: SIL Open Font License 1.1.']),
    `Program içindeki npm paketleri (${anahtarlar.length})`,
    '',
  ];
  for (const anahtar of anahtarlar) {
    const paket = paketler.get(anahtar) as Paket;
    satirlar.push(
      CIZGI,
      `Paket: ${anahtar}`,
      `Lisans: ${paket.lisans ?? 'beyan yok'}`,
      CIZGI,
      ...(paket.metinler.length > 0 ? paket.metinler.flatMap((metin) => [metin, '']) : ['Pakette lisans dosyası yok.', '']),
    );
  }
  return { metin: satirlar.join('\r\n'), uyarilar };
}
