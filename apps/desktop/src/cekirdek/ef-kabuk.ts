// Sunucu programı kabuğu (Y6-4 kartı A4, G2, G10, G11).
//
// arac/ef-derle.ts'in JavaScript'e çevirdiği programlar ana süreçte, aynı süreç içinde yüklenir. Programlar Deno'dan
// yalnız `Deno.serve(isleyici)` ve `Deno.env.get(ad)` kullanır; `globalThis.Deno` bu iki üyeyi taşıyan bir nesnedir.
// Her program yüklenirken `Deno.serve`i TAM BİR kez çağırmalıdır; çağrılan işleyici programın adıyla saklanır ve
// `cagir(ad, istek)` onu koşturur. Ortam yalnız kurulumda verilen değerlerdir (G11).
//
// Her çağrı bir AsyncLocalStorage bağlamında koşar: o bağlamda `Deno.env.get` kurulumun ortamını okur, `console.*`
// satırları ise yerel günlüğe `ef-cikti` olayıyla aktarılır (G10). Aktarmadan önce verilen gizli değerler, `eyJ…`
// biçimli belirteçler, e-posta adresleri ve 11 haneli sayılar `***` olur; 1 000 karakterden uzun çıktı kesilir. Bağlam
// dışında `console` özgün davranır. İşleyici fırlatırsa ya da Response döndürmezse günlüğe yalnız program adı ve
// hata ADI yazılır (mesaj kişisel veri taşıyabilir) ve 500 `{"error":"bilinmeyen"}` döner.
//
// Programlar sırayla yüklenir; dosya adresine her kurulumda değişen bir sorgu eklenir ki aynı süreçte ikinci kurulum
// modül önbelleğine takılmasın. Ortak modüller (`_shared`) ithal edenin adresinden çözüldüğü için önbellekte kalır:
// ürün tek kurulum yapar; bu sınır yalnız aynı süreçte farklı ortamla ikinci kurulum yapan testleri ilgilendirir.
// Kurulumlar aynı anda yapılmamalıdır (yükleme anındaki `Deno.serve` çağrısı o an yüklenen programa yazılır).
import { AsyncLocalStorage } from 'node:async_hooks';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { format } from 'node:util';
import type { Gunluk } from './gunluk.ts';

export interface EfKabugu {
  readonly adlar: readonly string[];
  cagir(ad: string, istek: Request): Promise<Response>; // bilinmeyen ad hata fırlatır
}

type Isleyici = (istek: Request) => unknown;

interface Baglam {
  program: string;
  ortam: Readonly<Record<string, string>>;
  gunluk: Gunluk;
  gizliler: readonly string[];
}

const DUZEYLER = ['error', 'warn', 'log', 'info', 'debug'] as const;
type Duzey = (typeof DUZEYLER)[number];
const AZAMI_SATIR = 1000;
const MASKE = '***';
const BELIRTEC = /eyJ[A-Za-z0-9_-]*(?:\.[A-Za-z0-9_-]*){0,2}/g;
const EPOSTA = /[\p{L}\p{N}._%+-]+@[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)+/gu;
const ON_BIR_HANE = /(?<!\d)\d{11}(?!\d)/g;

const baglamDeposu = new AsyncLocalStorage<Baglam>();
let yukleme: { ortam: Readonly<Record<string, string>>; isleyiciler: Isleyici[] } | null = null;
let kurulumSayaci = 0;
let konsolKuruldu = false;

function maskele(satir: string, gizliler: readonly string[]): string {
  let sonuc = satir;
  for (const gizli of [...gizliler].filter((g) => g !== '').sort((a, b) => b.length - a.length)) {
    sonuc = sonuc.split(gizli).join(MASKE);
  }
  return sonuc.replace(BELIRTEC, MASKE).replace(EPOSTA, MASKE).replace(ON_BIR_HANE, MASKE).slice(0, AZAMI_SATIR);
}

function denoyuKur(): void {
  const deno = {
    env: {
      get(ad: string): string | undefined {
        const ortam = baglamDeposu.getStore()?.ortam ?? yukleme?.ortam;
        return ortam !== undefined && Object.hasOwn(ortam, ad) ? ortam[ad] : undefined;
      },
    },
    serve(...argumanlar: unknown[]): void {
      const isleyici = argumanlar.find((a): a is Isleyici => typeof a === 'function');
      if (yukleme === null || isleyici === undefined) {
        throw new Error('Deno.serve yalnız program yüklenirken ve bir işleyiciyle çağrılabilir');
      }
      yukleme.isleyiciler.push(isleyici);
    },
  };
  Object.defineProperty(globalThis, 'Deno', { value: deno, configurable: true, writable: true, enumerable: false });
}

function konsoluKur(): void {
  if (konsolKuruldu) return;
  konsolKuruldu = true;
  const konsol = console as unknown as Record<Duzey, (...argumanlar: unknown[]) => void>;
  for (const duzey of DUZEYLER) {
    const ozgun = konsol[duzey];
    konsol[duzey] = (...argumanlar: unknown[]): void => {
      const baglam = baglamDeposu.getStore();
      if (baglam === undefined) {
        ozgun.apply(console, argumanlar);
        return;
      }
      baglam.gunluk.uyari('ef-cikti', {
        program: baglam.program,
        duzey,
        satir: maskele(format(...argumanlar), baglam.gizliler),
      });
    };
  }
}

function programlariBul(efDizini: string): string[] {
  const adlar = fs
    .readdirSync(efDizini, { withFileTypes: true })
    .filter((g) => g.isDirectory() && !g.name.startsWith('_') && fs.existsSync(path.join(efDizini, g.name, 'index.js')))
    .map((g) => g.name)
    .sort();
  if (adlar.length === 0) throw new Error('Sunucu programı bulunamadı');
  return adlar;
}

// Özgün hata `cause` olarak taşınmaz: mesajı dosya yolu taşır (günlüğe ve iletişim kutusuna dosya adı yazılmaz).
function yuklemeHatasi(ad: string, hata: unknown): Error {
  return new Error(`Sunucu programı yüklenemedi: ${ad} (${hata instanceof Error ? hata.name : typeof hata})`);
}

function hataYaniti(): Response {
  return new Response(JSON.stringify({ error: 'bilinmeyen' }), {
    status: 500,
    headers: { 'content-type': 'application/json' },
  });
}

export async function efKabuguKur(girdi: {
  efDizini: string;
  ortam: Readonly<Record<string, string>>;
  gunluk: Gunluk;
  gizliler: readonly string[]; // günlüğe aktarılırken *** olacak değerler
}): Promise<EfKabugu> {
  const { efDizini, ortam, gunluk, gizliler } = girdi;
  denoyuKur();
  konsoluKur();
  const baglam = (program: string): Baglam => ({ program, ortam, gunluk, gizliler });

  const kurulum = ++kurulumSayaci;
  const isleyiciler = new Map<string, Isleyici>();
  for (const ad of programlariBul(efDizini)) {
    const adres = `${pathToFileURL(path.join(efDizini, ad, 'index.js')).href}?kurulum=${kurulum}`;
    const yuklenen: Isleyici[] = [];
    yukleme = { ortam, isleyiciler: yuklenen };
    try {
      await baglamDeposu.run(baglam(ad), () => import(adres));
    } catch (hata) {
      throw yuklemeHatasi(ad, hata);
    } finally {
      yukleme = null;
    }
    if (yuklenen.length !== 1) {
      throw new Error(`Sunucu programı ${ad}: Deno.serve ${yuklenen.length} kez çağrıldı (tam bir kez olmalı)`);
    }
    isleyiciler.set(ad, yuklenen[0]);
  }

  return {
    adlar: Object.freeze([...isleyiciler.keys()]),
    cagir(ad, istek) {
      const isleyici = isleyiciler.get(ad);
      if (isleyici === undefined) return Promise.reject(new Error(`Bilinmeyen sunucu programı: ${ad}`));
      return baglamDeposu.run(baglam(ad), async () => {
        try {
          const yanit = await isleyici(istek);
          if (yanit instanceof Response) return yanit;
          gunluk.hata('ef-hata', undefined, { program: ad, hata: 'yanit-degil' });
        } catch (hata) {
          gunluk.hata('ef-hata', undefined, { program: ad, hata: hata instanceof Error ? hata.name : typeof hata });
        }
        return hataYaniti();
      });
    },
  };
}
