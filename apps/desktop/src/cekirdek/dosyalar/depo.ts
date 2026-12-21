// Dosya baytlarının disk yerleşimi (Y7-1 kartı A2, G4).
//
// Kalıcı yol: <dosyalarDizini>\<kova>\<kimliğin ilk iki hanesi>\<kimlik> — kova sekiz sabit addan biri, kimlik
// storage.objects.id (küçük harfli uuid), uzantı yok. Diskteki hiçbir yol nesne adından ya da istekten gelen başka
// bir metinden kurulmaz; kalıba uymayan kova ya da kimlik işlemi reddeder (hata metni değeri taşımaz).
// Geçici dosyalar <dosyalarDizini>\.gecici altındadır: aynı sürücü olduğundan kalıcı ada taşıma atomik yeniden
// adlandırmadır. Boşalan iki haneli klasör silinmez: aynı klasöre süren bir taşımayla yarışmasın.
// Modül Electron ithal etmez.
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export const KOVALAR = [
  'bulletin-photos',
  'child-photos',
  'class-media',
  'documents',
  'finance-documents',
  'org-logos',
  'payment-receipts',
  'report-photos',
] as const;
export type Kova = (typeof KOVALAR)[number];

export function kovaMi(deger: string): deger is Kova {
  return (KOVALAR as readonly string[]).includes(deger);
}

export interface GeciciDosya {
  tasi(kova: Kova, kimlik: string): Promise<void>; // kalıcı ada atomik taşır (varsa üstüne); bir kez çağrılır
  vazgec(): Promise<void>; // geçici dosyayı siler; hata fırlatmaz
}

export interface DosyaDeposu {
  geciciYaz(icerik: Uint8Array): Promise<GeciciDosya>; // yazar + fsync
  boyut(kova: Kova, kimlik: string): Promise<number | null>;
  ac(kova: Kova, kimlik: string, aralik?: { bas: number; son: number }): NodeJS.ReadableStream; // son DAHİL
  sil(kova: Kova, kimlik: string): Promise<boolean>; // dosya yoksa false; hata fırlatmaz
  kimlikler(kova: Kova): Promise<string[]>;
  geciciyiBosalt(): Promise<number>;
  // Y8-2 kartı A2, G9: bekletme açıkken `sil` dosyayı silmez, kuyruğa alır (dosya varsa true). Dönen işlev bekletmeyi
  // bitirir ve kuyruktakileri siler. Zaten bekletiliyorsa hata fırlatır.
  silmeyiBeklet(): () => Promise<void>;
  // G10: dosyanın tamamı; dosya yoksa null. Okuma sürerken aynı dosyaya `tasi` bekler (Windows'ta açık dosyanın
  // üstüne taşıma EPERM verir).
  oku(kova: Kova, kimlik: string): Promise<Buffer | null>;
}

const KIMLIK = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const ONEK = /^[0-9a-f]{2}$/;
const GECICI = '.gecici';

function kodu(hata: unknown): string | undefined {
  return (hata as NodeJS.ErrnoException | null)?.code;
}

export function dosyaDeposu(girdi: { dosyalarDizini: string }): DosyaDeposu {
  const kok = girdi.dosyalarDizini;
  const geciciDizin = path.join(kok, GECICI);
  // Bu deponun yazıp henüz taşımadığı ya da vazgeçmediği geçiciler: geciciyiBosalt bunlara dokunmaz.
  const surenler = new Set<string>();
  // Y8-2 kartı A2: bekletme açıkken silinmesi istenen kalıcı yollar; kapalıyken null.
  let bekleyenSilmeler: Set<string> | null = null;
  // G10: aynı kalıcı yola oku ve tasi sırayla girer. Anahtar kalıcı yoldur (kimlik küçük harfli olduğundan tek yazımlı).
  const kuyruklar = new Map<string, Promise<void>>();

  async function sirayla<T>(yol: string, is: () => Promise<T>): Promise<T> {
    const onceki = kuyruklar.get(yol) ?? Promise.resolve();
    let birak!: () => void;
    const benim = new Promise<void>((coz) => (birak = coz));
    const sira = onceki.then(() => benim);
    kuyruklar.set(yol, sira);
    await onceki;
    try {
      return await is();
    } finally {
      birak();
      if (kuyruklar.get(yol) === sira) kuyruklar.delete(yol);
    }
  }

  function kovaDizini(kova: string): string {
    if (!kovaMi(kova)) throw new Error('dosya-deposu: geçersiz kova');
    return path.join(kok, kova);
  }

  function kaliciYol(kova: string, kimlik: string): string {
    const dizin = kovaDizini(kova);
    if (!KIMLIK.test(kimlik)) throw new Error('dosya-deposu: geçersiz kimlik');
    return path.join(dizin, kimlik.slice(0, 2), kimlik);
  }

  async function geciciYaz(icerik: Uint8Array): Promise<GeciciDosya> {
    await fs.promises.mkdir(geciciDizin, { recursive: true });
    const ad = randomUUID();
    const geciciYol = path.join(geciciDizin, ad);
    surenler.add(ad);
    try {
      const tutamac = await fs.promises.open(geciciYol, 'wx');
      try {
        await tutamac.writeFile(icerik);
        await tutamac.sync();
      } finally {
        await tutamac.close();
      }
    } catch (hata) {
      surenler.delete(ad);
      await fs.promises.rm(geciciYol, { force: true }).catch(() => undefined);
      throw hata;
    }

    let bitti = false;
    async function vazgec(): Promise<void> {
      bitti = true;
      surenler.delete(ad);
      await fs.promises.rm(geciciYol, { force: true }).catch(() => undefined);
    }
    return {
      async tasi(kova, kimlik) {
        if (bitti) throw new Error('dosya-deposu: geçici dosya kullanıldı');
        bitti = true;
        try {
          const hedef = kaliciYol(kova, kimlik);
          await fs.promises.mkdir(path.dirname(hedef), { recursive: true });
          await sirayla(hedef, () => fs.promises.rename(geciciYol, hedef));
          surenler.delete(ad);
        } catch (hata) {
          await vazgec();
          throw hata;
        }
      },
      vazgec,
    };
  }

  async function boyut(kova: Kova, kimlik: string): Promise<number | null> {
    const yol = kaliciYol(kova, kimlik);
    try {
      const bilgi = await fs.promises.stat(yol);
      return bilgi.isFile() ? bilgi.size : null;
    } catch (hata) {
      if (kodu(hata) === 'ENOENT' || kodu(hata) === 'ENOTDIR') return null;
      throw hata;
    }
  }

  function ac(kova: Kova, kimlik: string, aralik?: { bas: number; son: number }): NodeJS.ReadableStream {
    const yol = kaliciYol(kova, kimlik);
    return fs.createReadStream(yol, aralik ? { start: aralik.bas, end: aralik.son } : undefined);
  }

  async function sil(kova: Kova, kimlik: string): Promise<boolean> {
    const yol = kaliciYol(kova, kimlik);
    if (bekleyenSilmeler !== null) {
      const bilgi = await fs.promises.stat(yol).catch(() => null);
      if (bilgi === null || !bilgi.isFile()) return false;
      // Bekletme bu arada bittiyse dosya aşağıda hemen silinir.
      if (bekleyenSilmeler !== null) {
        bekleyenSilmeler.add(yol);
        return true;
      }
    }
    try {
      await fs.promises.unlink(yol);
      return true;
    } catch {
      return false;
    }
  }

  async function oku(kova: Kova, kimlik: string): Promise<Buffer | null> {
    const yol = kaliciYol(kova, kimlik);
    return sirayla(yol, async () => {
      try {
        return await fs.promises.readFile(yol);
      } catch (hata) {
        if (kodu(hata) === 'ENOENT' || kodu(hata) === 'ENOTDIR') return null;
        throw hata;
      }
    });
  }

  function silmeyiBeklet(): () => Promise<void> {
    if (bekleyenSilmeler !== null) throw new Error('dosya-deposu: silme zaten bekletiliyor');
    const kuyruk = new Set<string>();
    bekleyenSilmeler = kuyruk;
    let bitti = false;
    return async () => {
      if (bitti) return;
      bitti = true;
      bekleyenSilmeler = null;
      for (const yol of kuyruk) await fs.promises.unlink(yol).catch(() => undefined);
    };
  }

  // Liste okunamazsa (klasörün yokluğu dışında) hata fırlatır: boş liste dönmek, temizliğin bütün kayıtları
  // dosyasız sanmasına yol açardı.
  async function kimlikler(kova: Kova): Promise<string[]> {
    const dizin = kovaDizini(kova);
    let onekler: fs.Dirent[];
    try {
      onekler = await fs.promises.readdir(dizin, { withFileTypes: true });
    } catch (hata) {
      if (kodu(hata) === 'ENOENT') return [];
      throw hata;
    }
    const sonuc: string[] = [];
    for (const onek of onekler) {
      if (!onek.isDirectory() || !ONEK.test(onek.name)) continue;
      const girdiler = await fs.promises.readdir(path.join(dizin, onek.name), { withFileTypes: true });
      for (const g of girdiler) {
        if (g.isFile() && KIMLIK.test(g.name) && g.name.startsWith(onek.name)) sonuc.push(g.name);
      }
    }
    return sonuc.sort();
  }

  async function geciciyiBosalt(): Promise<number> {
    let adlar: string[];
    try {
      adlar = await fs.promises.readdir(geciciDizin);
    } catch {
      return 0;
    }
    let sayi = 0;
    for (const ad of adlar) {
      if (surenler.has(ad)) continue;
      try {
        await fs.promises.rm(path.join(geciciDizin, ad), { recursive: true, force: true });
        sayi++;
      } catch {
        // Silinemeyen geçici bir sonraki açılışta yeniden denenir.
      }
    }
    return sayi;
  }

  return { geciciYaz, boyut, ac, sil, kimlikler, geciciyiBosalt, silmeyiBeklet, oku };
}
