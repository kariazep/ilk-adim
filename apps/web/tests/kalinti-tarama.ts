// apps/web/tests/kalinti-tarama.ts — kalıntı bekçilerinin ortak tarama yardımcısı (Y3-7).
//
// Test dosyası DEĞİLDİR; yalnız iki bekçi içe aktarır: abonelik-kalinti-bekcisi.test.ts (Y2-5a) ve
// platform-kimlik-kalinti-bekcisi.test.ts (Y3-7). Her bekçi kendi kapsamını (import.meta.glob ?raw),
// sözcük desenini ve izin listesini tutar; burada yalnız yol normalleştirme, yorum ayıklama ve ihlal
// bulma yaşar. Node dosya modülü KULLANILMAZ: Node tipleri ana programın `types` listesinde değildir
// (G117, tests/types-node-kapsam-bekcisi).
//
// Desen sözleşmesi: `desen` tek bir düzenli ifadedir ve `g` bayrağı TAŞIMAZ — `g` bayraklı ifadede
// `test` çağrısı `lastIndex`i ilerletir ve ardışık satırlarda sonucu bozar.
//
// Yorum ayıklama SATIR SAYISINI korur (yorumun yerine boş satır kalır); raporlanan satır numaraları
// kaynak dosyadakiyle aynıdır. Çalışma kopyası CRLF olabilir: satırlar /\r?\n/ ile bölünür.
//   - .ts / .tsx: dize-duyarlı durum makinesi. Tek / çift tırnaklı dizelerin ve şablon dizelerinin
//     (içlerindeki `${…}` dahil) ve düzenli ifade değişmezlerinin içindeki `//` ile `/*` yorum SAYILMAZ
//     (URL'ler ve '/src/**/*.tsx' gibi glob dizeleri). `//` yorumu satır sonuna dek, `/* … */` çok
//     satırlı sürer (JSX içindeki süslü parantezli blok yorumu dahil).
//   - .sql: `--` satır sonuna dek ve `/* … */` (iç içe olabilir); tek tırnaklı dizenin içindeki `--`
//     yorum sayılmaz.
//   - .yml / .toml: `#` satır sonuna dek; tırnaklı dizenin içindeki `#` yorum sayılmaz.

// ---- Yol normalleştirme -----------------------------------------------------------------------
/** Glob anahtarını depo-göreli yola çevirir: '/src/x' → 'apps/web/src/x', '../../../X' → 'X'. */
export function yolNormalle(anahtar: string): string {
  if (anahtar.startsWith('../../../')) return anahtar.slice('../../../'.length);
  if (anahtar.startsWith('/')) return `apps/web${anahtar}`;
  return anahtar;
}

// ---- Yorum ayıklama ---------------------------------------------------------------------------
// Düzenli ifade değişmezi önceleyen karakterler ve anahtar sözcükler: `/` bunlardan sonra gelirse
// bölme değil, düzenli ifade başlangıcıdır.
const REGEX_ONCESI_KARAKTERLER = '(,=:[!&|?{;';
const REGEX_ONCESI_ANAHTARLAR: ReadonlySet<string> = new Set([
  'return', 'typeof', 'case', 'throw', 'else', 'do', 'in', 'of', 'new', 'delete', 'void', 'yield', 'await',
]);
const URL_ONEKI = /(?:https?|wss?|ftp|file|data):$/i;

function regexBaslarMi(kaynak: string, konum: number): boolean {
  let k = konum - 1;
  while (k >= 0 && /\s/.test(kaynak[k])) k--;
  if (k < 0) return true;
  const son = kaynak[k];
  if (REGEX_ONCESI_KARAKTERLER.includes(son)) return true;
  if (/[A-Za-z_$]/.test(son)) {
    let b = k;
    while (b >= 0 && /[\w$]/.test(kaynak[b])) b--;
    return REGEX_ONCESI_ANAHTARLAR.has(kaynak.slice(b + 1, k + 1));
  }
  return false;
}

/** `bas` konumundaki `/` ile başlayan düzenli ifadenin bitişini (kapanış `/` dahil sonrası) verir; yoksa -1. */
function regexSonu(kaynak: string, bas: number): number {
  let sinif = false;
  for (let j = bas + 1; j < kaynak.length; j++) {
    const c = kaynak[j];
    if (c === '\n') return -1;
    if (c === '\\') {
      j++;
    } else if (c === '[') {
      sinif = true;
    } else if (c === ']') {
      sinif = false;
    } else if (c === '/' && !sinif) {
      return j + 1;
    }
  }
  return -1;
}

function tsYorumAyikla(kaynak: string): string {
  const n = kaynak.length;
  let cikti = '';
  let i = 0;
  // Katman yığını: 'kod' ya da 'sablon'; kod katmanı için açık süslü parantez sayısı (`${…}` içi).
  const katmanlar: Array<{ tur: 'kod' | 'sablon'; suslu: number }> = [{ tur: 'kod', suslu: 0 }];
  while (i < n) {
    const katman = katmanlar[katmanlar.length - 1];
    const c = kaynak[i];
    const c2 = kaynak[i + 1];
    if (katman.tur === 'sablon') {
      if (c === '\\') {
        cikti += kaynak.slice(i, i + 2);
        i += 2;
      } else if (c === '`') {
        katmanlar.pop();
        cikti += c;
        i++;
      } else if (c === '$' && c2 === '{') {
        katmanlar.push({ tur: 'kod', suslu: 0 });
        cikti += '${';
        i += 2;
      } else {
        cikti += c;
        i++;
      }
      continue;
    }
    if (c === "'" || c === '"') {
      // Dize satır sonunda biter (kapanmamış tırnak sonraki satırları yutmaz).
      let j = i + 1;
      while (j < n && kaynak[j] !== c && kaynak[j] !== '\n') j += kaynak[j] === '\\' ? 2 : 1;
      const bitis = Math.min(j < n && kaynak[j] === c ? j + 1 : j, n);
      cikti += kaynak.slice(i, bitis);
      i = bitis;
    } else if (c === '`') {
      katmanlar.push({ tur: 'sablon', suslu: 0 });
      cikti += c;
      i++;
    } else if (c === '{') {
      katman.suslu++;
      cikti += c;
      i++;
    } else if (c === '}') {
      if (katman.suslu === 0 && katmanlar.length > 1) katmanlar.pop();
      else katman.suslu = Math.max(0, katman.suslu - 1);
      cikti += c;
      i++;
    } else if (c === '/' && c2 === '/') {
      if (URL_ONEKI.test(kaynak.slice(Math.max(0, i - 8), i))) {
        cikti += '//';
        i += 2;
      } else {
        while (i < n && kaynak[i] !== '\n') i++;
      }
    } else if (c === '/' && c2 === '*') {
      const son = kaynak.indexOf('*/', i + 2);
      const bitis = son === -1 ? n : son + 2;
      for (let k = i; k < bitis; k++) if (kaynak[k] === '\n') cikti += '\n';
      i = bitis;
    } else if (c === '/' && regexBaslarMi(kaynak, i) && regexSonu(kaynak, i) !== -1) {
      const bitis = regexSonu(kaynak, i);
      cikti += kaynak.slice(i, bitis);
      i = bitis;
    } else {
      cikti += c;
      i++;
    }
  }
  return cikti;
}

function sqlYorumAyikla(kaynak: string): string {
  const n = kaynak.length;
  let cikti = '';
  let i = 0;
  while (i < n) {
    const c = kaynak[i];
    const c2 = kaynak[i + 1];
    if (c === "'") {
      // E'…' dizesinde ters bölü kaçışı geçerlidir; düz dizede yalnız '' kaçışı.
      const kacisli = i > 0 && /[eE]/.test(kaynak[i - 1]) && (i < 2 || !/\w/.test(kaynak[i - 2]));
      let j = i + 1;
      while (j < n) {
        if (kacisli && kaynak[j] === '\\') {
          j += 2;
        } else if (kaynak[j] === "'") {
          if (kaynak[j + 1] === "'") j += 2;
          else break;
        } else {
          j++;
        }
      }
      const bitis = Math.min(j + 1, n);
      cikti += kaynak.slice(i, bitis);
      i = bitis;
    } else if (c === '"') {
      let j = i + 1;
      while (j < n && kaynak[j] !== '"' && kaynak[j] !== '\n') j++;
      const bitis = Math.min(j < n && kaynak[j] === '"' ? j + 1 : j, n);
      cikti += kaynak.slice(i, bitis);
      i = bitis;
    } else if (c === '-' && c2 === '-') {
      while (i < n && kaynak[i] !== '\n') i++;
    } else if (c === '/' && c2 === '*') {
      // PostgreSQL blok yorumları iç içe olabilir.
      let derinlik = 1;
      let j = i + 2;
      while (j < n && derinlik > 0) {
        if (kaynak[j] === '/' && kaynak[j + 1] === '*') {
          derinlik++;
          j += 2;
        } else if (kaynak[j] === '*' && kaynak[j + 1] === '/') {
          derinlik--;
          j += 2;
        } else {
          j++;
        }
      }
      for (let k = i; k < j; k++) if (kaynak[k] === '\n') cikti += '\n';
      i = j;
    } else {
      cikti += c;
      i++;
    }
  }
  return cikti;
}

function hashSatirAyikla(satir: string): string {
  let tirnak: string | null = null;
  for (let i = 0; i < satir.length; i++) {
    const c = satir[i];
    const onceki = i === 0 ? ' ' : satir[i - 1];
    if (tirnak) {
      if (c === '\\' && tirnak === '"') i++;
      else if (c === tirnak) tirnak = null;
    } else if ((c === '"' || c === "'") && /[\s:[{,(=]/.test(onceki)) {
      // Kelime içindeki kesme işareti (ör. team's) dize başlatmaz.
      tirnak = c;
    } else if (c === '#' && /\s/.test(onceki)) {
      return satir.slice(0, i);
    }
  }
  return satir;
}

function hashYorumAyikla(kaynak: string): string {
  return kaynak.split(/\r?\n/).map(hashSatirAyikla).join('\n');
}

export function yorumAyikla(yol: string, icerik: string): string {
  if (/\.sql$/i.test(yol)) return sqlYorumAyikla(icerik);
  if (/\.(?:ya?ml|toml)$/i.test(yol)) return hashYorumAyikla(icerik);
  return tsYorumAyikla(icerik);
}

// ---- Ihlal bulma ------------------------------------------------------------------------------
export interface Ihlal {
  dosya: string;
  satir: number;
  metin: string;
}

/** Bir dosyanın YORUM DIŞI, `desen`e uyan satırları (satır VEYA `toLocaleLowerCase('tr')` hâli eşleşirse). */
export function eslesenSatirlar(yol: string, icerik: string, desen: RegExp): Ihlal[] {
  const sonuc: Ihlal[] = [];
  yorumAyikla(yol, icerik)
    .split(/\r?\n/)
    .forEach((satir, sira) => {
      // Türkçe büyük harf: `/i` büyük İ'yi (U+0130) `i`ye eşlemez ('ABONELİK'); tr küçültme ise ASCII büyük
      // I'yı noktasız ı'ya çevirir ('ABONELIK' → 'abonelık'). İkisinden biri eşleşirse satır yakalanır;
      // yalnız küçültülmüş satırı sınamak ASCII yazımı ('ABONELIK', 'TRIALING') kaçırırdı.
      if (desen.test(satir) || desen.test(satir.toLocaleLowerCase('tr'))) {
        sonuc.push({ dosya: yol, satir: sira + 1, metin: satir.trim().slice(0, 140) });
      }
    });
  return sonuc;
}

/** Anahtarları normalleştirilmiş, izinli ve hariç dosyalar çıkarılmış tüm eşleşmeler (sıralı). */
export function ihlalBul(
  kaynaklar: Record<string, string>,
  desen: RegExp,
  izinli: ReadonlySet<string>,
  haric: ReadonlySet<string>,
): Ihlal[] {
  const ihlaller: Ihlal[] = [];
  for (const [anahtar, icerik] of Object.entries(kaynaklar)) {
    const yol = yolNormalle(anahtar);
    if (haric.has(yol) || izinli.has(yol)) continue;
    ihlaller.push(...eslesenSatirlar(yol, icerik, desen));
  }
  return ihlaller.sort((a, b) => (a.dosya === b.dosya ? a.satir - b.satir : a.dosya < b.dosya ? -1 : 1));
}

/** Hata mesajı: toplam, dosya başına sayı (sahiplik için) ve ilk `dosya:satır: metin` satırları. */
export function ihlalMesaji(baslik: string, ihlaller: readonly Ihlal[]): string {
  const DETAY_SINIRI = 150;
  const dosyaSayilari = new Map<string, number>();
  for (const x of ihlaller) dosyaSayilari.set(x.dosya, (dosyaSayilari.get(x.dosya) ?? 0) + 1);
  const detay = ihlaller.slice(0, DETAY_SINIRI).map((x) => `  ${x.dosya}:${x.satir}: ${x.metin}`);
  const fazla = ihlaller.length - detay.length;
  return [
    `${baslik}: ${ihlaller.length} yorum-dışı eşleşen satır, ${dosyaSayilari.size} dosya (izin dışı)`,
    'Dosya başına:',
    ...[...dosyaSayilari].map(([dosya, sayi]) => `  ${dosya} (${sayi})`),
    `İlk ${detay.length} satır:`,
    ...detay,
    ...(fazla > 0 ? [`  … ve ${fazla} satır daha`] : []),
  ].join('\n');
}
