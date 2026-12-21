// Yedek saklama kuralı (Y8-3 kartı A2, G7, G8; K-Y8-2). Saf: diske dokunmaz, saat girdidir. Electron ithal ETMEZ.
//
// İki havuz (G7): günlük havuz `gunluk`, `kapanis`, `elle`, `kopya-kapat`; işlem öncesi havuz `guncelleme`, `goc`,
// `imha`, `geri-yukleme`.
//   - Bilgisayar: günlük havuzdan son 7 farklı günün son yedeği + işlem öncesi havuzdan son 3 yedek.
//   - Klasör: günlük havuzdan son 3 farklı günün son yedeği + bu haftadan (pazartesi başlar) önceki 4 haftanın her
//     birinin son yedeği; en çok 7 dosya. İşlem öncesi yedek klasöre kopyalanmaz; orada bulunursa dokunulmaz.
//   - 35 günden eski yedek iki yerde de silinir; en yeni yedek hiçbir durumda silinmez.
//   - `simdi`den ileri tarihli yedek (saat geri alınmış) olduğu gibi kalır ve saymaya girmez.
// Gün ve hafta yerel saatle hesaplanır (dosya adı da yerel saatle yazılır, al.ts `yedekDosyaAdi`).
// Hangi dosyanın bu listeye girebileceği (adlandırma kalıbı, başlığındaki kurulum kimliği, yeni yedeğin doğrulanmış
// olması) çağıranın işidir (yonetici.ts); bu işlev yalnız verilen listeden seçer.
import type { YedekNedeni } from './kapsayici.ts';

export const GUNLUK_HAVUZ: readonly YedekNedeni[] = ['gunluk', 'kapanis', 'elle', 'kopya-kapat'];
export const ISLEM_ONCESI_HAVUZ: readonly YedekNedeni[] = ['guncelleme', 'goc', 'imha', 'geri-yukleme'];

const BILGISAYAR_GUN = 7;
const BILGISAYAR_ISLEM_ONCESI = 3;
const KLASOR_GUN = 3;
const KLASOR_HAFTA = 4;
const EN_ESKI_GUN = 35;
const GUN_MS = 86_400_000;

const AD = /^ILKADIM-(\d{4})-(\d{2})-(\d{2})-(\d{2})(\d{2})(\d{2})-([a-z-]{1,20})\.ilkyedek$/;
const NEDENLER: readonly string[] = [...GUNLUK_HAVUZ, ...ISLEM_ONCESI_HAVUZ];

export function gunlukHavuzMu(neden: YedekNedeni): boolean {
  return GUNLUK_HAVUZ.includes(neden);
}

// `yedekDosyaAdi`nın tersi: ad kalıba uymuyorsa, neden bilinmiyorsa ya da tarih takvimde yoksa null.
export function yedekAdiniCoz(ad: string): { an: Date; neden: YedekNedeni } | null {
  const es = AD.exec(ad);
  if (es === null || !NEDENLER.includes(es[7])) return null;
  const [y, a, g, s, d, sn] = es.slice(1, 7).map(Number);
  const an = new Date(y, a - 1, g, s, d, sn);
  const tutar =
    an.getFullYear() === y &&
    an.getMonth() === a - 1 &&
    an.getDate() === g &&
    an.getHours() === s &&
    an.getMinutes() === d &&
    an.getSeconds() === sn;
  return tutar ? { an, neden: es[7] as YedekNedeni } : null;
}

interface Girdi {
  ad: string;
  neden: YedekNedeni;
  an: Date;
}

function gunAnahtari(an: Date): string {
  return `${an.getFullYear()}-${an.getMonth() + 1}-${an.getDate()}`;
}

// Yeniden eskiye; aynı anda ada göre (kararlı sonuç).
function yenidenEskiye(a: Girdi, b: Girdi): number {
  const fark = b.an.getTime() - a.an.getTime();
  return fark !== 0 ? fark : a.ad < b.ad ? 1 : a.ad > b.ad ? -1 : 0;
}

// Sıralı listede her günün ilk (yani son) yedeği, en çok `sayi` gün.
function gunlerinSonu(sirali: readonly Girdi[], sayi: number): Girdi[] {
  const gorulen = new Set<string>();
  const secilen: Girdi[] = [];
  for (const d of sirali) {
    const gun = gunAnahtari(d.an);
    if (gorulen.has(gun)) continue;
    if (gorulen.size >= sayi) break;
    gorulen.add(gun);
    secilen.push(d);
  }
  return secilen;
}

// Bu haftadan önceki `sayi` haftanın her birinin son yedeği.
function haftalarinSonu(sirali: readonly Girdi[], simdi: Date, sayi: number): Girdi[] {
  const pazartesiFarki = (simdi.getDay() + 6) % 7;
  const buHafta = new Date(simdi.getFullYear(), simdi.getMonth(), simdi.getDate() - pazartesiFarki);
  const secilen: Girdi[] = [];
  for (let k = 1; k <= sayi; k += 1) {
    const bas = new Date(buHafta.getFullYear(), buHafta.getMonth(), buHafta.getDate() - 7 * k).getTime();
    const son = new Date(buHafta.getFullYear(), buHafta.getMonth(), buHafta.getDate() - 7 * (k - 1)).getTime();
    const bulunan = sirali.find((d) => d.an.getTime() >= bas && d.an.getTime() < son);
    if (bulunan !== undefined) secilen.push(bulunan);
  }
  return secilen;
}

export function silinecekler(g: {
  dosyalar: ReadonlyArray<{ ad: string; neden: YedekNedeni; an: Date }>;
  yer: 'bilgisayar' | 'klasor';
  simdi: Date;
}): string[] {
  const simdiMs = g.simdi.getTime();
  // İleri tarihli ve (klasörde) işlem öncesi yedek hiç değerlendirilmez: olduğu gibi kalır.
  const adaylar = g.dosyalar
    .filter((d) => d.an.getTime() <= simdiMs && (g.yer === 'bilgisayar' || gunlukHavuzMu(d.neden)))
    .sort(yenidenEskiye);
  if (adaylar.length === 0) return [];

  const gunluk = adaylar.filter((d) => gunlukHavuzMu(d.neden));
  const korunan = new Set<Girdi>(
    g.yer === 'bilgisayar'
      ? [
          ...gunlerinSonu(gunluk, BILGISAYAR_GUN),
          ...adaylar.filter((d) => !gunlukHavuzMu(d.neden)).slice(0, BILGISAYAR_ISLEM_ONCESI),
        ]
      : [...gunlerinSonu(gunluk, KLASOR_GUN), ...haftalarinSonu(gunluk, g.simdi, KLASOR_HAFTA)],
  );
  const sinir = simdiMs - EN_ESKI_GUN * GUN_MS;
  for (const d of korunan) if (d.an.getTime() < sinir) korunan.delete(d);
  korunan.add(adaylar[0]); // en yeni yedek

  return adaylar.filter((d) => !korunan.has(d)).map((d) => d.ad).sort();
}
