// Ana sürecin günlüğü (Y6-3 kartı A2, G14).
//
// <dizin>\ilkadim.log dosyasına her kayıt tek satır JSON + LF olarak eşzamanlı eklenir:
//   {"z":"<ISO 8601 UTC>","d":"bilgi"|"uyari"|"hata","o":"<olay>","a":{…}}   ("a" boşsa yazılmaz)
// Yeni satır dosyayı azamiBayt'ın üstüne çıkaracaksa önce döndürülür (ilkadim.log → .1 → … ; en eski silinir).
// Günlük kişisel veri ve sır taşımaz: çağıran taraf böyle değer VERMEZ; ayrıca adı sır sözcüğü içeren her anahtarın
// değeri "[gizli]" yazılır. Günlük ASLA hata fırlatmaz: yazılamazsa kayıt sessizce düşer.
import fs from 'node:fs';
import path from 'node:path';

export interface Gunluk {
  bilgi(olay: string, ayrinti?: Record<string, unknown>): void;
  uyari(olay: string, ayrinti?: Record<string, unknown>): void;
  hata(olay: string, hata?: unknown, ayrinti?: Record<string, unknown>): void;
}

type Duzey = 'bilgi' | 'uyari' | 'hata';

const DOSYA_ADI = 'ilkadim.log';
const VARSAYILAN_AZAMI_BAYT = 1_048_576;
const VARSAYILAN_AZAMI_DOSYA = 5;
const AZAMI_DIZE = 2000;
const GIZLI = '[gizli]';
const DONGU = '[döngü]';
const SIR_SOZCUKLERI = [
  'parola',
  'sifre',
  'şifre',
  'gizli',
  'jeton',
  'anahtar',
  'secret',
  'token',
  'password',
  'apikey',
  'authorization',
  'cookie',
];

// İki küçültme birlikte denenir: Türkçe kurallı küçültme "ŞİFRE"yi "şifre" yapar ama "API" → "apı" bozar;
// dilden bağımsız küçültme tersini yapar.
function sirAnahtariMi(ad: string): boolean {
  const adaylar = [ad.toLowerCase(), ad.toLocaleLowerCase('tr')];
  return adaylar.some((aday) => SIR_SOZCUKLERI.some((sozcuk) => aday.includes(sozcuk)));
}

function kes(metin: string): string {
  return metin.length > AZAMI_DIZE ? `${metin.slice(0, AZAMI_DIZE)}…` : metin;
}

function hatayiSerilestir(hata: Error): Record<string, string> {
  const sonuc: Record<string, string> = { ad: kes(hata.name), mesaj: kes(hata.message) };
  if (typeof hata.stack === 'string') sonuc.yigin = kes(hata.stack);
  return sonuc;
}

// Değeri JSON'a yazılabilir, gizlenmiş ve kesilmiş bir kopyaya çevirir. `yol` yalnız o an inilen atalar kümesidir:
// döngü işaretlenir, aynı nesnenin iki ayrı dalda görünmesi ise döngü sayılmaz.
function temizle(deger: unknown, yol: Set<object>): unknown {
  if (typeof deger === 'string') return kes(deger);
  if (typeof deger === 'bigint') return deger.toString();
  if (typeof deger === 'function' || typeof deger === 'symbol') return undefined;
  if (deger === null || typeof deger !== 'object') return deger;
  if (yol.has(deger)) return DONGU;
  if (deger instanceof Error) return hatayiSerilestir(deger);
  if (deger instanceof Date) return Number.isNaN(deger.getTime()) ? null : deger.toISOString();
  if (ArrayBuffer.isView(deger) || deger instanceof ArrayBuffer) return '[ikili veri]';
  yol.add(deger);
  try {
    if (Array.isArray(deger)) return deger.map((oge) => temizle(oge, yol) ?? null);
    const sonuc: Record<string, unknown> = {};
    for (const [ad, ic] of Object.entries(deger)) {
      sonuc[ad] = sirAnahtariMi(ad) ? GIZLI : temizle(ic, yol);
    }
    return sonuc;
  } finally {
    yol.delete(deger);
  }
}

function dondur(dosya: string, azamiDosya: number): void {
  const enBuyuk = azamiDosya - 1;
  if (enBuyuk < 1) {
    fs.rmSync(dosya, { force: true });
    return;
  }
  fs.rmSync(`${dosya}.${enBuyuk}`, { force: true });
  for (let i = enBuyuk - 1; i >= 1; i--) {
    if (fs.existsSync(`${dosya}.${i}`)) fs.renameSync(`${dosya}.${i}`, `${dosya}.${i + 1}`);
  }
  fs.renameSync(dosya, `${dosya}.1`);
}

function boyut(dosya: string): number {
  try {
    return fs.statSync(dosya).size;
  } catch {
    return 0;
  }
}

export function gunlukAc(girdi: {
  dizin: string;
  azamiBayt?: number; // varsayılan 1 048 576
  azamiDosya?: number; // varsayılan 5 (güncel dosya dahil)
  simdi?: () => Date;
}): Gunluk {
  const dosya = path.join(girdi.dizin, DOSYA_ADI);
  const azamiBayt = girdi.azamiBayt ?? VARSAYILAN_AZAMI_BAYT;
  const azamiDosya = girdi.azamiDosya ?? VARSAYILAN_AZAMI_DOSYA;
  const simdi = girdi.simdi ?? (() => new Date());

  // `ayrinti` bir işlevdir ki çağıranın verdiği değerden okurken çıkan hata da aşağıdaki try içinde kalsın.
  function yaz(duzey: Duzey, olay: string, ayrinti: () => Record<string, unknown>): void {
    try {
      const kayit: Record<string, unknown> = { z: simdi().toISOString(), d: duzey, o: kes(String(olay)) };
      const temiz = temizle(ayrinti(), new Set()) as Record<string, unknown>;
      if (Object.keys(temiz).length > 0) kayit.a = temiz;
      const satir = `${JSON.stringify(kayit)}\n`;
      fs.mkdirSync(girdi.dizin, { recursive: true });
      const mevcut = boyut(dosya);
      if (mevcut > 0 && mevcut + Buffer.byteLength(satir, 'utf8') > azamiBayt) dondur(dosya, azamiDosya);
      fs.appendFileSync(dosya, satir, 'utf8');
    } catch {
      // Günlük uygulamayı düşürmez (A2).
    }
  }

  return {
    bilgi: (olay, ayrinti) => yaz('bilgi', olay, () => ayrinti ?? {}),
    uyari: (olay, ayrinti) => yaz('uyari', olay, () => ayrinti ?? {}),
    hata: (olay, hata, ayrinti) =>
      yaz('hata', olay, () => {
        const a: Record<string, unknown> = { ...ayrinti };
        if (hata !== undefined) {
          a.hata = hata instanceof Error ? hata : { ad: typeof hata, mesaj: String(hata) };
        }
        return a;
      }),
  };
}
