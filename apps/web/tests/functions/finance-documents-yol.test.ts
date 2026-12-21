// apps/web/tests/functions/finance-documents-yol.test.ts — G99 Koşu B.
// manage-finance-documents EF'inin SAF yol modülünün
// (`supabase/functions/manage-finance-documents/yol.ts`) birim testleri.
// Kalıp: EF'in saf modülü apps/web dışından göreli içe aktarma ile
// (UZANTISIZ) doğrudan okunur; modülde içe aktarma satırı olmadığı için
// derleyici Deno'ya özgü hiçbir şey görmez. Deno tarafı (`index.ts`) hiç
// içe aktarılmaz.
import { describe, expect, it } from 'vitest';

import {
  CONTENT_TYPE_TO_EXT,
  EXT_TO_CONTENT_TYPE,
  FINANCE_SCOPES,
  MAX_FILE_NAME,
  dosyaAdiTemizle,
  financePathOlustur,
  financeScopeMu,
  parseFinancePath,
  tabloAdi,
} from '../../../../supabase/functions/manage-finance-documents/yol';

// Üç ayrı, geçerli (küçük harfli) uuid.
const ORG = '3f2a9c1e-7b4d-4e8a-9c3b-1a2b3c4d5e6f';
const ENTRY = '8d1e5f20-0a6b-4c7d-8e9f-a0b1c2d3e4f5';
const DOSYA = 'c4b3a2f1-9e8d-4c7b-a6f5-e4d3c2b1a0f9';

// Vekil çift (iki UTF-16 birimi, tek kod noktası) — kaçış dizisi olarak yazılır.
const EMOJI = '\u{1F600}';

describe('financePathOlustur', () => {
  it('gider yolu {org}/expense/{entry}/{uuid}.{ext} biçiminde kurulur', () => {
    expect(financePathOlustur(ORG, 'expense', ENTRY, DOSYA, 'pdf')).toBe(`${ORG}/expense/${ENTRY}/${DOSYA}.pdf`);
  });

  it('gelir yolu {org}/income/{entry}/{uuid}.{ext} biçiminde kurulur', () => {
    expect(financePathOlustur(ORG, 'income', ENTRY, DOSYA, 'jpg')).toBe(`${ORG}/income/${ENTRY}/${DOSYA}.jpg`);
  });

  it('yol tam dört segmentten oluşur', () => {
    expect(financePathOlustur(ORG, 'expense', ENTRY, DOSYA, 'png').split('/')).toHaveLength(4);
  });

  it('kurucu doğrulamasızdır (olduğu gibi birleştirir) — doğrulama parseFinancePath içindedir', () => {
    const yol = financePathOlustur('x', 'income', 'y', 'z', 'pdf');
    expect(yol).toBe('x/income/y/z.pdf');
    expect(parseFinancePath(yol)).toBeNull();
  });
});

describe('parseFinancePath — geçerli yollar', () => {
  it('geçerli gider yolunu çözer', () => {
    expect(parseFinancePath(`${ORG}/expense/${ENTRY}/${DOSYA}.pdf`)).toEqual({
      scope: 'expense',
      organizationId: ORG,
      entryId: ENTRY,
      ext: 'pdf',
    });
  });

  it('geçerli gelir yolunu çözer', () => {
    expect(parseFinancePath(`${ORG}/income/${ENTRY}/${DOSYA}.png`)).toEqual({
      scope: 'income',
      organizationId: ORG,
      entryId: ENTRY,
      ext: 'png',
    });
  });

  it.each(['pdf', 'jpg', 'png', 'webp'])('%s uzantısı kabul edilir', (ext) => {
    expect(parseFinancePath(`${ORG}/expense/${ENTRY}/${DOSYA}.${ext}`)?.ext).toBe(ext);
  });

  it('financePathOlustur çıktısı parseFinancePath ile gidiş-dönüş yapar', () => {
    for (const scope of FINANCE_SCOPES) {
      const yol = financePathOlustur(ORG, scope, ENTRY, DOSYA, 'webp');
      expect(parseFinancePath(yol)).toEqual({ scope, organizationId: ORG, entryId: ENTRY, ext: 'webp' });
    }
  });

  it('büyük harfli uuid içeren yol kabul edilir (çözüm harfi değiştirmez; küçültme request-upload işidir)', () => {
    const yol = `${ORG.toUpperCase()}/income/${ENTRY.toUpperCase()}/${DOSYA.toUpperCase()}.webp`;
    expect(parseFinancePath(yol)).toEqual({
      scope: 'income',
      organizationId: ORG.toUpperCase(),
      entryId: ENTRY.toUpperCase(),
      ext: 'webp',
    });
  });
});

describe('parseFinancePath — reddedilen yollar (null)', () => {
  it('3 segmentli yol null', () => {
    expect(parseFinancePath(`${ORG}/${ENTRY}/${DOSYA}.pdf`)).toBeNull();
    expect(parseFinancePath(`${ORG}/expense/${DOSYA}.pdf`)).toBeNull();
  });

  it('5 segmentli yol null', () => {
    expect(parseFinancePath(`${ORG}/expense/${ENTRY}/ek/${DOSYA}.pdf`)).toBeNull();
  });

  it('başta ya da sonda eğik çizgi null', () => {
    expect(parseFinancePath(`/${ORG}/expense/${ENTRY}/${DOSYA}.pdf`)).toBeNull();
    expect(parseFinancePath(`${ORG}/expense/${ENTRY}/${DOSYA}.pdf/`)).toBeNull();
  });

  it('scope drivers (başka EF yol şeması) null', () => {
    expect(parseFinancePath(`${ORG}/drivers/${ENTRY}/${DOSYA}.pdf`)).toBeNull();
  });

  it('tanınmayan scope null (büyük harf, boş, foto)', () => {
    expect(parseFinancePath(`${ORG}/Income/${ENTRY}/${DOSYA}.pdf`)).toBeNull();
    expect(parseFinancePath(`${ORG}//${ENTRY}/${DOSYA}.pdf`)).toBeNull();
    expect(parseFinancePath(`${ORG}/foto/${ENTRY}/${DOSYA}.pdf`)).toBeNull();
  });

  it('birinci segment uuid değilse null', () => {
    expect(parseFinancePath(`okul-1/expense/${ENTRY}/${DOSYA}.pdf`)).toBeNull();
    expect(parseFinancePath(`${ORG.slice(1)}/expense/${ENTRY}/${DOSYA}.pdf`)).toBeNull();
  });

  it('üçüncü segment (kayıt kimliği) uuid değilse null', () => {
    expect(parseFinancePath(`${ORG}/expense/kayit-1/${DOSYA}.pdf`)).toBeNull();
    expect(parseFinancePath(`${ORG}/expense/${ENTRY}x/${DOSYA}.pdf`)).toBeNull();
  });

  it('dosya adı kısmı uuid değilse null', () => {
    expect(parseFinancePath(`${ORG}/expense/${ENTRY}/fatura.pdf`)).toBeNull();
    expect(parseFinancePath(`${ORG}/expense/${ENTRY}/${DOSYA.slice(0, 35)}.pdf`)).toBeNull();
  });

  it('uzantı exe (beyaz liste dışı) null', () => {
    expect(parseFinancePath(`${ORG}/expense/${ENTRY}/${DOSYA}.exe`)).toBeNull();
  });

  it('uzantı büyük harfliyse null (EF uzantıyı hep küçük harfle üretir)', () => {
    expect(parseFinancePath(`${ORG}/expense/${ENTRY}/${DOSYA}.PDF`)).toBeNull();
  });

  it('jpeg uzantısı null (EF jpg üretir)', () => {
    expect(parseFinancePath(`${ORG}/expense/${ENTRY}/${DOSYA}.jpeg`)).toBeNull();
  });

  it('uzantısız dosya adı null', () => {
    expect(parseFinancePath(`${ORG}/expense/${ENTRY}/${DOSYA}`)).toBeNull();
  });

  it('yalnız uzantıdan oluşan dosya adı null', () => {
    expect(parseFinancePath(`${ORG}/expense/${ENTRY}/.pdf`)).toBeNull();
  });

  it('çift uzantı null (SON noktadan bölünür, öncesi uuid olmalı)', () => {
    expect(parseFinancePath(`${ORG}/expense/${ENTRY}/${DOSYA}.pdf.pdf`)).toBeNull();
    expect(parseFinancePath(`${ORG}/expense/${ENTRY}/${DOSYA}.exe.pdf`)).toBeNull();
  });

  it('Object.prototype anahtarları uzantı olarak geçmez', () => {
    for (const ext of ['constructor', 'toString', 'hasOwnProperty', '__proto__']) {
      expect(parseFinancePath(`${ORG}/expense/${ENTRY}/${DOSYA}.${ext}`)).toBeNull();
    }
  });

  it('513 karakterlik dize null', () => {
    expect(parseFinancePath('a'.repeat(513))).toBeNull();
    expect(parseFinancePath(`${ORG}/expense/${ENTRY}/${DOSYA}.pdf${'x'.repeat(513)}`)).toBeNull();
  });

  it('boş dize null', () => {
    expect(parseFinancePath('')).toBeNull();
  });

  it('dize olmayan girdi null', () => {
    expect(parseFinancePath(undefined)).toBeNull();
    expect(parseFinancePath(null)).toBeNull();
    expect(parseFinancePath(42)).toBeNull();
    expect(parseFinancePath({})).toBeNull();
    expect(parseFinancePath([`${ORG}/expense/${ENTRY}/${DOSYA}.pdf`])).toBeNull();
  });
});

describe('financeScopeMu', () => {
  it('income ve expense true', () => {
    expect(financeScopeMu('income')).toBe(true);
    expect(financeScopeMu('expense')).toBe(true);
  });

  it('başka her şey false', () => {
    expect(financeScopeMu('drivers')).toBe(false);
    expect(financeScopeMu('Income')).toBe(false);
    expect(financeScopeMu('constructor')).toBe(false);
    expect(financeScopeMu('')).toBe(false);
    expect(financeScopeMu(undefined)).toBe(false);
    expect(financeScopeMu(null)).toBe(false);
    expect(financeScopeMu(42)).toBe(false);
  });

  it('FINANCE_SCOPES tam iki değer taşır', () => {
    expect([...FINANCE_SCOPES]).toEqual(['income', 'expense']);
  });
});

describe('tabloAdi', () => {
  it('income → incomes, expense → expenses', () => {
    expect(tabloAdi('income')).toBe('incomes');
    expect(tabloAdi('expense')).toBe('expenses');
  });
});

describe('mime ve uzantı haritaları', () => {
  it('CONTENT_TYPE_TO_EXT dört çifti taşır', () => {
    expect(CONTENT_TYPE_TO_EXT).toEqual({
      'application/pdf': 'pdf',
      'image/jpeg': 'jpg',
      'image/png': 'png',
      'image/webp': 'webp',
    });
  });

  it('EXT_TO_CONTENT_TYPE dört çifti taşır', () => {
    expect(EXT_TO_CONTENT_TYPE).toEqual({
      pdf: 'application/pdf',
      jpg: 'image/jpeg',
      png: 'image/png',
      webp: 'image/webp',
    });
  });

  it('EXT_TO_CONTENT_TYPE, CONTENT_TYPE_TO_EXT haritasının tam tersidir', () => {
    const tersi = Object.fromEntries(Object.entries(CONTENT_TYPE_TO_EXT).map(([mime, ext]) => [ext, mime]));
    expect(EXT_TO_CONTENT_TYPE).toEqual(tersi);
    expect(Object.keys(EXT_TO_CONTENT_TYPE)).toHaveLength(Object.keys(CONTENT_TYPE_TO_EXT).length);
    for (const [mime, ext] of Object.entries(CONTENT_TYPE_TO_EXT)) {
      expect(EXT_TO_CONTENT_TYPE[ext]).toBe(mime);
    }
  });
});

describe('dosyaAdiTemizle', () => {
  it('eğik çizgi alt çizgiye çevrilir', () => {
    expect(dosyaAdiTemizle('fatura/ocak.pdf')).toBe('fatura_ocak.pdf');
  });

  it('ters bölü de alt çizgiye çevrilir', () => {
    expect(dosyaAdiTemizle('fatura\\ocak.pdf')).toBe('fatura_ocak.pdf');
  });

  it('yol atlatma denemesi ayraçsız kalır', () => {
    expect(dosyaAdiTemizle('../../etc/passwd')).toBe('.._.._etc_passwd');
  });

  it('kontrol karakterleri (U+0000–U+001F ve U+007F) silinir', () => {
    expect(dosyaAdiTemizle('fa\u0007tu\u0000ra\u001f.pdf\u007f')).toBe('fatura.pdf');
    expect(dosyaAdiTemizle('fatura\t\r\n.pdf')).toBe('fatura.pdf');
  });

  it('baştaki ve sondaki boşluk kırpılır, Türkçe karakterler korunur', () => {
    expect(dosyaAdiTemizle('  Şubat faturası ığüşöç.pdf  ')).toBe('Şubat faturası ığüşöç.pdf');
  });

  it('boş dize ve yalnız boşluk null', () => {
    expect(dosyaAdiTemizle('')).toBeNull();
    expect(dosyaAdiTemizle('   ')).toBeNull();
  });

  it('yalnız kontrol karakterinden oluşan ad (silindikten sonra boş) null', () => {
    expect(dosyaAdiTemizle('\u0007\u0000')).toBeNull();
    expect(dosyaAdiTemizle(' \t ')).toBeNull();
  });

  it('dize olmayan girdi null', () => {
    expect(dosyaAdiTemizle(undefined)).toBeNull();
    expect(dosyaAdiTemizle(null)).toBeNull();
    expect(dosyaAdiTemizle(42)).toBeNull();
    expect(dosyaAdiTemizle({})).toBeNull();
    expect(dosyaAdiTemizle(['fatura.pdf'])).toBeNull();
  });

  it('MAX_FILE_NAME 120', () => {
    expect(MAX_FILE_NAME).toBe(120);
  });

  it('130 karakterlik ad: uzunluğu 120 olan ve .pdf ile biten SON 120 karakter', () => {
    const ad = `${'a'.repeat(126)}.pdf`;
    expect(ad).toHaveLength(130);
    const sonuc = dosyaAdiTemizle(ad);
    expect(sonuc).toHaveLength(120);
    expect(sonuc?.endsWith('.pdf')).toBe(true);
    expect(sonuc).toBe(ad.slice(-120));
  });

  it('tam 120 karakter olduğu gibi kalır, 121 karakterde baştan BİR karakter düşer', () => {
    const tam = `${'a'.repeat(116)}.pdf`;
    expect(tam).toHaveLength(120);
    expect(dosyaAdiTemizle(tam)).toBe(tam);
    expect(dosyaAdiTemizle(`b${tam}`)).toBe(tam);
  });

  it('baştaki ve sondaki boşluk uzunluğa sayılmaz (önce kırp, sonra ölç)', () => {
    const govde = 'a'.repeat(120);
    expect(dosyaAdiTemizle(`  ${govde}  `)).toBe(govde);
  });

  it('uzunluk kod noktası olarak sayılır: 100 vekil çiftli karakter (200 UTF-16 birimi) olduğu gibi kalır', () => {
    const ad = EMOJI.repeat(100);
    expect(ad).toHaveLength(200);
    expect(dosyaAdiTemizle(ad)).toBe(ad);
  });

  it('130 vekil çiftli karakter: SON 120 kod noktası kalır, vekil çift bölünmez', () => {
    const sonuc = dosyaAdiTemizle(EMOJI.repeat(130));
    expect(sonuc).not.toBeNull();
    const noktalar = Array.from(sonuc ?? '');
    expect(noktalar).toHaveLength(120);
    expect(noktalar.every((nokta) => nokta === EMOJI)).toBe(true);
  });
});
