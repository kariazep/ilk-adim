// supabase/functions/_shared/pdf-yazici.ts — G89 Dalga C Görev C Adım A1/A2.
// `lottery-report/index.ts`ten ÇIKARILAN (extract) paylaşımlı PDF yazım
// altyapısı: A4 sayfa sabitleri, tembel (lazy) pdf-lib/@pdf-lib/fontkit/Inter
// font yükleyicisi, temel çizim sınıfı (`PdfYazici`, eski adı `ReportWriter`)
// ve okul logosu gömme yardımcısı (`logoGom`, eski adı `tryEmbedLogo`). Bu
// modül `lottery-report` VE `document-pdf` (G89) tarafından PAYLAŞILIR —
// davranış `lottery-report`teki asıllarla BİREBİR AYNI (yalnız isimler ve
// dışa-verme (`export`) durumu değişti); `keyValue`/`paragraph`/`table`
// üç metodu ise YENİ (A2, yalnız bu modülde — `lottery-report` bunları
// ÇAĞIRMAZ, kendi düzeni DEĞİŞMEDİ).
//
// G65 K9-b — boot hafifletme (rapor 63 §5): `pdf-lib` + `@pdf-lib/fontkit` +
// `inter-base64.ts` (45 733 bayt Windows/CRLF kopyasında, git'te LF ile 45 163
// bayt; çözülmüş font — Latin + Türkçe Inter alt kümesi — 27 472 bayt; ölçüm
// 2026-11-11, K-YW-28) modül ÜST DÜZEYİNDE DEĞER olarak import EDİLMEZ —
// yalnız tipler (aşağıda `PdfLib`), gerçek yükleme İLK `pdfYaziciYukle()`
// çağrısında üç `await import(...)` ile tembel yapılır ve belleğe alınır
// (ikinci çağrıda yeniden import ETMEZ).
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2.120.0';
import type { PDFDocument, PDFFont, PDFImage, PDFPage } from 'npm:pdf-lib@^1.17.1';

// ════════════════════════════════════════════════════════════════════
// Basit PDF yazım yardımcısı — A4, tek font, otomatik satır kaydırma +
// sayfa taşması. pdf-lib'in KENDİSİ bir metin akışı/rich-text motoru
// SUNMAZ (yalnız mutlak x/y çizim) — bu döngü onun yerini tutan MİNİMAL
// bir "imleç aşağı iner, taşarsa yeni sayfa" düzeni.
// ════════════════════════════════════════════════════════════════════
export const MARGIN = 56;
// İmza satırının yüksekliği; başlık da kendi yüksekliğine ek bu kadar yer arar (Y8-1 kartı G7) ki ardından gelen imza
// satırı ya da iki metin satırı başlıkla aynı sayfaya düşsün — başlık sayfa sonunda tek başına kalmaz.
export const BASLIK_PAYI = 40;

// G65 K9-b — pdf-lib'in modül NAMESPACE tipi: `PdfLib['rgb']`/`PdfLib
// ['PDFDocument']` gibi tek tek DEĞER importu YAPMADAN pdf-lib'in
// fonksiyon/sınıf TİPLERİNE erişmek için (çalışma zamanında hiçbir şey
// İMPORT ETMEZ, yalnız TypeScript derleme zamanında vardır).
type PdfLib = typeof import('npm:pdf-lib@^1.17.1');
export type PdfRenk = ReturnType<PdfLib['rgb']>;

// Aşağıdaki 7 değişken ÖNCEDEN modül üst düzeyinde `const` idi (doğrudan
// `PageSizes`/`rgb`den hesaplanıyordu) — artık `pdfYaziciYukle()` İLK
// çağrıldığında (aşağıda) doldurulur; bu ana kadar OKUNMAZLAR (tüketici
// EF'ler `PdfYazici`yi `pdfYaziciYukle()` SONRASI oluşturur), bu yüzden
// kesin-atama işareti (`!`) güvenlidir.
export let PAGE_WIDTH!: number;
export let PAGE_HEIGHT!: number;
export let CONTENT_WIDTH!: number;
export let A4_SIZE!: [number, number];
export let TEXT_COLOR!: PdfRenk;
export let MUTED_COLOR!: PdfRenk;
export let LINE_COLOR!: PdfRenk;

// G65 K9-b — `pdf-lib` + `@pdf-lib/fontkit` + `inter-base64.ts` (45 733 bayt
// CRLF'li kopyada; çözülmüş font 27 472 bayt) İLK PDF üretiminde 3
// `await import(...)` ile yüklenir (edge-runtime boot süresini kısaltmak
// için — 546 hipotezi, rapor 63 §5). Sonuç belleğe alınır (`pdfKit`),
// İKİNCİ çağrıda yeniden import ETMEZ. Tüketici EF'lerin (`lottery-report`,
// `document-pdf`) her PDF-üretim yolunun İLK satırı budur.
let pdfKit: { PDFDocument: PdfLib['PDFDocument']; fontkit: unknown; INTER_REGULAR_BASE64: string } | null = null;

export async function pdfYaziciYukle(): Promise<NonNullable<typeof pdfKit>> {
  if (pdfKit) return pdfKit;
  const pl = await import('npm:pdf-lib@^1.17.1');
  const fk = (await import('npm:@pdf-lib/fontkit@^1.1.1')).default;
  const { INTER_REGULAR_BASE64 } = await import('../_shared/inter-base64.ts');
  A4_SIZE = pl.PageSizes.A4;
  [PAGE_WIDTH, PAGE_HEIGHT] = A4_SIZE;
  CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;
  TEXT_COLOR = pl.rgb(0.11, 0.11, 0.11);
  MUTED_COLOR = pl.rgb(0.4, 0.4, 0.4);
  LINE_COLOR = pl.rgb(0.6, 0.6, 0.6);
  pdfKit = { PDFDocument: pl.PDFDocument, fontkit: fk, INTER_REGULAR_BASE64 };
  return pdfKit;
}

// base64 → Uint8Array (gömülü Inter fontu bu biçimde taşınır — bkz.
// `inter-base64.ts` başlığı; TTF'in KENDİSİ repoda tutulmuyor, üretim/
// doğrulama notu o dosyanın başlığında).
export function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

export class PdfYazici {
  doc: PDFDocument;
  font: PDFFont;
  page: PDFPage;
  y: number;

  constructor(doc: PDFDocument, font: PDFFont) {
    this.doc = doc;
    this.font = font;
    this.page = doc.addPage(A4_SIZE);
    this.y = PAGE_HEIGHT - MARGIN;
  }

  private newPage() {
    this.page = this.doc.addPage(A4_SIZE);
    this.y = PAGE_HEIGHT - MARGIN;
  }

  private ensureSpace(height: number) {
    if (this.y - height < MARGIN) this.newPage();
  }

  private wrap(text: string, size: number, maxWidth: number): string[] {
    const words = text.split(' ');
    const lines: string[] = [];
    let current = '';
    for (const word of words) {
      // Boşluksuz TEK kelime kendi başına maxWidth'i aşıyorsa (örn. 25+
      // karakter soyad) — aşağıdaki boşluk-bazlı akış onu ASLA bölemez
      // (candidate her zaman maxWidth'i aşar, kelimenin TAMAMI tek satıra
      // yazılıp sağ kenardan taşar). Bu durumda kelime, genişlik ölçülerek
      // karakter karakter maxWidth'i dolduran parçalara bölünür (chunkHex'in
      // "boşluksuz uzun diziyi böl" fikriyle TUTARLI, ama chunkHex SABİT 8
      // karakterlik parçalar üretirken burada GERÇEK glif genişliği ölçülür).
      // Tam dolan parçalar doğrudan ayrı satır olur; son (maxWidth'i
      // doldurmayan) artık parça `current`e devrolur ki normal kelime akışı
      // (bir sonraki kelimeyle aynı satırda birleşme) BOZULMASIN.
      if (this.font.widthOfTextAtSize(word, size) > maxWidth) {
        if (current) {
          lines.push(current);
          current = '';
        }
        const parts = this.splitLongWord(word, size, maxWidth);
        for (let i = 0; i < parts.length - 1; i += 1) lines.push(parts[i]);
        current = parts[parts.length - 1] ?? '';
        continue;
      }
      const candidate = current ? `${current} ${word}` : word;
      if (current && this.font.widthOfTextAtSize(candidate, size) > maxWidth) {
        lines.push(current);
        current = word;
      } else {
        current = candidate;
      }
    }
    if (current) lines.push(current);
    return lines;
  }

  // wrap()'in yalnız boşluktan bölen mantığının TEK BAŞINA maxWidth'i aşan
  // kelimeler için yardımcısı (bkz. yukarıdaki yorum) — greedy doldurma
  // wrap()'teki `current`/`candidate` desenle AYNI, yalnız birim kelime
  // yerine TEK KARAKTER.
  private splitLongWord(word: string, size: number, maxWidth: number): string[] {
    const chunks: string[] = [];
    let chunk = '';
    for (const ch of word) {
      const candidate = chunk + ch;
      if (chunk && this.font.widthOfTextAtSize(candidate, size) > maxWidth) {
        chunks.push(chunk);
        chunk = ch;
      } else {
        chunk = candidate;
      }
    }
    if (chunk) chunks.push(chunk);
    return chunks;
  }

  text(value: string, opts: { size?: number; color?: PdfRenk; gapAfter?: number } = {}) {
    const size = opts.size ?? 10.5;
    const color = opts.color ?? TEXT_COLOR;
    const lineHeight = size * 1.35;
    for (const line of this.wrap(value, size, CONTENT_WIDTH)) {
      this.ensureSpace(lineHeight);
      this.page.drawText(line, { x: MARGIN, y: this.y - size, size, font: this.font, color });
      this.y -= lineHeight;
    }
    this.y -= opts.gapAfter ?? 0;
  }

  heading(value: string, size = 13) {
    this.ensureSpace(size * 1.35 + 10 + BASLIK_PAYI);
    this.y -= 6;
    this.text(value, { size, gapAfter: 4 });
  }

  // okul logosu (varsa). Sol üstten (MARGIN) çizilir, en-boy oranı KORUNUR
  // (yalnız yükseklik sabitlenir, genişlik img.width/img.height oranından
  // hesaplanır). `text()`/`heading()` ile AYNI imleç deseni — logo
  // yüksekliği kadar `this.y` aşağı iner, bundan sonraki TÜM içerik doğal
  // olarak bu kadar kayar; mevcut düzen bozulmaz.
  image(img: PDFImage, opts: { height?: number; gapAfter?: number } = {}) {
    const ratio = img.width > 0 && img.height > 0 ? img.width / img.height : 1;
    let height = opts.height ?? 40;
    let width = ratio * height;
    // Aşırı geniş bir logo (alışılmadık en-boy oranı) CONTENT_WIDTH'i
    // aşarsa sağ kenardan taşar — en-boy oranı KORUNARAK genişlik
    // CONTENT_WIDTH'e sığdırılır (mevcut düzeni bozmama gereğiyle tutarlı).
    if (width > CONTENT_WIDTH) {
      width = CONTENT_WIDTH;
      height = width / ratio;
    }
    this.ensureSpace(height);
    this.page.drawImage(img, { x: MARGIN, y: this.y - height, width, height });
    this.y -= height;
    this.y -= opts.gapAfter ?? 0;
  }

  spacer(height = 10) {
    this.y -= height;
  }

  // `adSoyad` — üye/ilgili adı, doluysa imza ÇİZGİSİNİN HEMEN ÜSTÜNE ÖN-
  // DOLDURULUR; SATIRIN GERİ KALANI (yükseklik/çizgi/"Ad Soyad / Unvan:" ve
  // alt etiket konumu) boşsa da AYNI kalır.
  // K-YW-28 (2026-11-11): etiket satırın tepesinde (imleç − 10) kalır; çizgi
  // ve ön-doldurulan ad 6 pt aşağı indi (çizgi imleç − 28, yükseklik 40) —
  // etiket tabanı ile adın üst sınırı (taban + punto) arasında 4,5 pt boşluk
  // kalır; eski düzende etiket adın üstüne biniyordu.
  signatureLine(label: string, adSoyad?: string) {
    const lineHeight = BASLIK_PAYI;
    this.ensureSpace(lineHeight);
    const lineY = this.y - 28;
    if (adSoyad) {
      this.page.drawText(adSoyad, { x: MARGIN, y: lineY + 4, size: 9.5, font: this.font, color: TEXT_COLOR });
    }
    this.page.drawLine({
      start: { x: MARGIN, y: lineY },
      end: { x: MARGIN + 220, y: lineY },
      thickness: 0.75,
      color: LINE_COLOR,
    });
    this.page.drawText(`Ad Soyad / Unvan:`, { x: MARGIN + 232, y: lineY, size: 9, font: this.font, color: MUTED_COLOR });
    this.page.drawText(label, { x: MARGIN, y: this.y - 10, size: 9, font: this.font, color: MUTED_COLOR });
    this.y -= lineHeight;
  }

  finishWithPageNumbers() {
    const pages = this.doc.getPages();
    pages.forEach((page, index) => {
      const label = `Sayfa ${index + 1}/${pages.length}`;
      const size = 8.5;
      const width = this.font.widthOfTextAtSize(label, size);
      page.drawText(label, {
        x: PAGE_WIDTH - MARGIN - width,
        y: MARGIN / 2,
        size,
        font: this.font,
        color: MUTED_COLOR,
      });
    });
  }

  // ── G89 Dalga C (A2) — YENİ, yalnız bu modülde: `lottery-report`in
  //    `build*Pdf` fonksiyonları bu üçünü ÇAĞIRMAZ, kendi `text`/`heading`
  //    tabanlı düzeni DEĞİŞMEDİ. `document-pdf` EF'i (kayıt belgeleri +
  //    tahsilat makbuzu) etiket-değer çiftleri ve tablo düzeni için kullanır.

  // `label: value` — aynı satırda, etiket sol sütunda MUTED_COLOR 9pt, değer
  // TEXT_COLOR 10.5pt (varsayılan `text()` boyutuyla TUTARLI). `ensureSpace`
  // disiplini `text()`/`heading()` İLE AYNI — imleç yönetimi merkezîleşir.
  keyValue(label: string, value: string, opts: { size?: number; gapAfter?: number } = {}) {
    const size = opts.size ?? 10.5;
    const lineHeight = size * 1.35;
    this.ensureSpace(lineHeight);
    this.page.drawText(`${label}:`, { x: MARGIN, y: this.y - size, size: 9, font: this.font, color: MUTED_COLOR });
    const labelWidth = this.font.widthOfTextAtSize(`${label}:`, 9);
    const valueX = MARGIN + labelWidth + 8;
    const valueMaxWidth = CONTENT_WIDTH - labelWidth - 8;
    if (valueMaxWidth > 0 && this.font.widthOfTextAtSize(value, size) <= valueMaxWidth) {
      this.page.drawText(value, { x: valueX, y: this.y - size, size, font: this.font, color: TEXT_COLOR });
      this.y -= lineHeight;
      this.y -= opts.gapAfter ?? 0;
    } else {
      // Değer sığmıyorsa (uzun adres vb.) — etiket satırının ALTINA, tam
      // genişlikte, normal `text()` kaydırmasıyla basılır.
      this.y -= lineHeight;
      this.text(value, { size, gapAfter: opts.gapAfter });
    }
  }

  // `wrap()` üzerinden kelime kaydırmalı paragraf — `text()`ten TEK farkı
  // paragraf SONRASI küçük bir boşluk bırakması (madde/fıkra metinleri için).
  paragraph(text: string, size = 10.5) {
    this.text(text, { size, gapAfter: 6 });
  }

  // Basit tablo — `widths` verilmezse `CONTENT_WIDTH` sütunlar arasında EŞİT
  // bölüşülür (toplamı her zaman `CONTENT_WIDTH` içinde kalır). Başlık
  // satırı `MUTED_COLOR` + altına `LINE_COLOR` ince bir çizgi; satır
  // taşarsa (sayfa sonu) `newPage()` + başlık satırı YENİ sayfada TEKRAR
  // çizilir (çok sayfalı tablo okunurluğu). Hücre metni sütun genişliğine
  // `wrap()` ile kırpılır/kaydırılır (birden fazla satır sürebilir — bu
  // durumda satırın TÜM hücreleri en uzun hücrenin satır sayısı kadar
  // yükseklik paylaşır ki sütunlar hizalı kalsın).
  table(headers: string[], rows: string[][], widths?: number[]) {
    const colCount = headers.length;
    const colWidths = widths ?? headers.map(() => CONTENT_WIDTH / colCount);
    const headerSize = 9;
    const cellSize = 9.5;
    const rowGap = 4;

    const drawHeader = () => {
      this.ensureSpace(headerSize * 1.35 + 6);
      let x = MARGIN;
      for (let i = 0; i < colCount; i += 1) {
        this.page.drawText(headers[i] ?? '', { x, y: this.y - headerSize, size: headerSize, font: this.font, color: MUTED_COLOR });
        x += colWidths[i] ?? 0;
      }
      this.y -= headerSize * 1.35 + 2;
      this.page.drawLine({
        start: { x: MARGIN, y: this.y },
        end: { x: MARGIN + colWidths.reduce((a, b) => a + b, 0), y: this.y },
        thickness: 0.5,
        color: LINE_COLOR,
      });
      this.y -= 6;
    };

    drawHeader();
    for (const row of rows) {
      const cellLines = row.map((cell, i) => this.wrap(cell ?? '', cellSize, (colWidths[i] ?? CONTENT_WIDTH / colCount) - 6));
      const lineCount = Math.max(1, ...cellLines.map((l) => l.length));
      const rowHeight = lineCount * cellSize * 1.3;
      if (this.y - rowHeight < MARGIN) {
        this.newPage();
        drawHeader();
      }
      let x = MARGIN;
      for (let i = 0; i < colCount; i += 1) {
        const lines = cellLines[i] ?? [];
        lines.forEach((line, li) => {
          this.page.drawText(line, {
            x,
            y: this.y - cellSize - li * cellSize * 1.3,
            size: cellSize,
            font: this.font,
            color: TEXT_COLOR,
          });
        });
        x += colWidths[i] ?? 0;
      }
      this.y -= rowHeight + rowGap;
    }
  }
}

// C4 — belge üst bilgisine okul logosu. Fail-open ZORUNLU: logo kolonu boş /
// indirme hatası / desteklenmeyen biçim / embed hatası → try-catch ile
// yutulur, `null` döner, belge MEVCUT düzeniyle LOGOSUZ üretilir — belge
// üretimi logo yüzünden ASLA başarısız olmaz.
//
// `logoUrl` bir STORAGE YOLU DEĞİL, TAM public URL'dir (`organizations.
// logo_url` — org-logos PUBLIC bucket'ının `getPublicUrl()` çıktısı +
// önbellek-kesici sorgu dizesi). Bucket PUBLIC olduğundan doğrudan
// `fetch(logoUrl)` de çalışırdı, ama service-role storage istemcisiyle
// TUTARLI kalmak için `storage.from('org-logos').download(yol)` kullanılır —
// bunun için URL'den bucket-göreceli YOL çıkarılır: Supabase'in public URL
// biçimi `.../object/public/org-logos/{yol}?v=...` olduğundan işaretten
// sonrası (sorgu dizesi hariç) yoldur.
export async function logoGom(
  doc: PDFDocument,
  serviceClient: SupabaseClient,
  logoUrl: string | null,
): Promise<PDFImage | null> {
  if (!logoUrl) return null;
  try {
    const marker = '/object/public/org-logos/';
    const markerIndex = logoUrl.indexOf(marker);
    if (markerIndex === -1) return null;
    let path = logoUrl.slice(markerIndex + marker.length);
    const queryIndex = path.indexOf('?');
    if (queryIndex !== -1) path = path.slice(0, queryIndex);
    path = decodeURIComponent(path);
    if (!path) return null;

    const { data: blob, error } = await serviceClient.storage.from('org-logos').download(path);
    if (error || !blob) return null;

    const bytes = new Uint8Array(await blob.arrayBuffer());
    const contentType = (blob.type || '').toLowerCase();
    const isPng = contentType.includes('png') || /\.png$/i.test(path);
    const isJpg = contentType.includes('jpeg') || contentType.includes('jpg') || /\.jpe?g$/i.test(path);

    // webp/svg/başka biçim — pdf-lib yalnız embedPng/embedJpg sunar, GÖMME.
    if (isPng) return await doc.embedPng(bytes);
    if (isJpg) return await doc.embedJpg(bytes);
    return null;
  } catch (e) {
    console.error(
      'pdf-yazici: logo embed hata (yutuldu, belge logosuz üretilir)',
      e instanceof Error ? (e.stack ?? e.message) : String(e),
    );
    return null;
  }
}
