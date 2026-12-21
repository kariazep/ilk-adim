import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// v1.1 G12 — depodaki İLK gerçek WCAG kontrast kapısı: tokens.test.ts yalnız
// hex-string varlığını doğrular; bu dosya ORANI hesaplar (≥ 4.5:1 = AA).
// `apps/web/package.json`'da "type": "module" — CJS'in __dirname'i YOKTUR;
// o tarihte tarayıcı e2e yapılandırmasının da kullandığı köprü (import.meta.url; e2e ağacı Y7-7'de silindi).
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const css = readFileSync(path.resolve(__dirname, '../src/styles/app.css'), 'utf-8');

const temaBlogu = css.slice(css.indexOf('@theme'), css.indexOf('.dark {'));
const koyuBlok = css.slice(css.indexOf('.dark {'));
// Vurgu (accent) aileleri: metin / -bg zemin çifti iki temada denetlenir.
// G03 Görev 12 — 'blue' eklendi: elle ~5.49/8.15 doğrulanmıştı; bu kapı
// bunu OTOMATİK sabitler.
const AILELER = ['purple', 'orange', 'pink', 'sky', 'amber', 'blue'] as const;

function tokenHex(blok: string, ad: string): string {
  const m = new RegExp(`--color-${ad}:\\s*(#[0-9a-fA-F]{6})`).exec(blok);
  if (!m) throw new Error(`token bulunamadı: ${ad}`);
  return m[1];
}

/** G30 Faz 0 (K1) — koyu semantic-*-bg token'ları v2'de yarı-saydam
 * (`rgb(R G B / A)`). `tokenHex` yalnız `#RRGGBB` hex'leri okur; bu yardımcı
 * ikisini de kabul eder — hex ise AYNEN döner, yarı-saydam ise `zeminHex`
 * üstünde düz alfa-karışımı (karisim() ile AYNI matematik) hesaplar.
 * Sözleşme dışı bir biçim (üçüncü bir söz dizimi) gelirse fail-closed throw. */
function tokenRenk(blok: string, ad: string, zeminHex: string): string {
  const hexMatch = new RegExp(`--color-${ad}:\\s*(#[0-9a-fA-F]{6})\\b`).exec(blok);
  if (hexMatch) return hexMatch[1];
  const rgbaMatch = new RegExp(`--color-${ad}:\\s*rgb\\((\\d+) (\\d+) (\\d+) \\/ ([\\d.]+)\\)`).exec(blok);
  if (rgbaMatch) {
    const [, r, g, b, a] = rgbaMatch;
    const ustHex = `#${[r, g, b].map((c) => Number(c).toString(16).padStart(2, '0')).join('')}`;
    return karisim(ustHex, zeminHex, Number(a));
  }
  throw new Error(`token beklenen biçimde değil (#RRGGBB veya rgb(R G B / A)): ${ad}`);
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function kontrastOrani(a: string, b: string): number {
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}

describe('accent kontrast kapısı (WCAG AA ≥ 4.5:1)', () => {
  it.each(AILELER)('açık tema: accent-%s metin/zemin', (aile) => {
    expect(
      kontrastOrani(tokenHex(temaBlogu, `accent-${aile}`), tokenHex(temaBlogu, `accent-${aile}-bg`)),
    ).toBeGreaterThanOrEqual(4.5);
  });
  it.each(AILELER)('koyu tema: accent-%s override VAR ve ≥ 4.5:1', (aile) => {
    expect(
      kontrastOrani(tokenHex(koyuBlok, `accent-${aile}`), tokenHex(koyuBlok, `accent-${aile}-bg`)),
    ).toBeGreaterThanOrEqual(4.5);
  });
});

// G17 OKUNAMAZ fazı — rapor (docs/audit/05-tema-denetimi.md) §1.2'nin tespit
// ettiği kapı boşluğu: accent-* test edilirken semantic-*/class-* hiç
// edilmiyordu, koyu karşılıkları da bu yüzden sessizce eksik kalmıştı.
// Bu blok G17'de düzeltilen aileleri KALICI sabitler. danger/warning/info
// metin kapıları BİLEREK YOK — rapor ZAYIF bulguları (T23+), ayrı faz.

/** bg-<token>/10 kalıbının düz alfa-karışımı (ClassBadge zemin kompoziti). */
function karisim(ustHex: string, altHex: string, alfa: number): string {
  const kanal = (i: number): number =>
    Math.round(
      alfa * parseInt(ustHex.slice(i, i + 2), 16) + (1 - alfa) * parseInt(altHex.slice(i, i + 2), 16),
    );
  const hex = (n: number): string => n.toString(16).padStart(2, '0');
  return `#${hex(kanal(1))}${hex(kanal(3))}${hex(kanal(5))}`;
}

describe('G17 semantic-success + class + ayraç kapıları', () => {
  it('açık tema: success metin/zemin ≥ 4.5:1', () => {
    expect(
      kontrastOrani(tokenHex(temaBlogu, 'semantic-success'), tokenHex(temaBlogu, 'semantic-success-bg')),
    ).toBeGreaterThanOrEqual(4.5);
  });
  // G30 Faz 0 (K1) — koyu success-bg artık yarı-saydam (tokenRenk, zemin
  // natural-surface-raised üstünde ölçülür).
  it('koyu tema: success override VAR, metin/zemin ≥ 4.5:1', () => {
    const oran = kontrastOrani(
      tokenHex(koyuBlok, 'semantic-success'),
      tokenRenk(koyuBlok, 'semantic-success-bg', tokenHex(koyuBlok, 'natural-surface-raised')),
    );
    expect(oran).toBeGreaterThanOrEqual(4.5);
    expect(oran).toBeCloseTo(7.24, 1);
  });
  it('koyu tema: success metni kart zemininde ≥ 4.5:1 (T01/T02)', () => {
    const oran = kontrastOrani(tokenHex(koyuBlok, 'semantic-success'), tokenHex(koyuBlok, 'natural-surface-raised'));
    expect(oran).toBeGreaterThanOrEqual(4.5);
    expect(oran).toBeCloseTo(8.46, 1);
  });
  // G113 D1 (K-G113-1 C + K-G113-2) — danger #C62828'e koyulaştı: TOKENS.css --dangbg
  // #FDECEA ile 4.92:1 — AA'ya DÖNDÜ (G30 Faz 0'daki K1 gevşetmesi kapandı;
  // eşik yeniden 4.5, AA-altı listesi docs/audit/30-tema-v2.md tarihçedir).
  it('açık tema: danger-bg TANIMLI ve danger metniyle ≥ 4.5:1 (G113 D1, 4.92)', () => {
    const oran = kontrastOrani(tokenHex(temaBlogu, 'semantic-danger'), tokenHex(temaBlogu, 'semantic-danger-bg'));
    expect(oran).toBeGreaterThanOrEqual(4.5);
    expect(oran).toBeCloseTo(4.92, 1);
  });
  it.each([1, 2, 3, 4, 5, 6] as const)(
    'koyu tema: class-%i metni yüzde 10 zemin kompoziti üstünde ≥ 4.5:1 (T05)',
    (n) => {
      const metin = tokenHex(koyuBlok, `class-${n}`);
      const zemin = karisim(metin, tokenHex(koyuBlok, 'natural-surface-raised'), 0.1);
      expect(kontrastOrani(metin, zemin)).toBeGreaterThanOrEqual(4.5);
    },
  );
  // G30 Faz 0 (K1) — G17 T12'nin 3:1 arayüz kapısı BİLİNÇLİ geri alındı: v2
  // koyu kenarlığı (#22302A) kart zemininde (#16211B) yalnız 1.20:1 verir.
  // Kapı KALDIRILDI (test SİLİNMEDİ) — artık ölçüm-kaydı. AA-altı listesi
  // docs/audit/30-tema-v2.md. G113 D16 kayıt: kart/tablo ayracı dekoratif;
  // kontrol sınırı K-G113-9 ile natural-border-strong'a taşındı (G101
  // describe'ı iki temada ≥ 3:1 kapıdır).
  it('koyu tema: natural-border / kart zemini — ölçüm kaydı 1.20:1 (D16 kayıt: kart/tablo ayracı dekoratif; kontrol sınırı K-G113-9 ile natural-border-strong\'a taşındı)', () => {
    const oran = kontrastOrani(tokenHex(koyuBlok, 'natural-border'), tokenHex(koyuBlok, 'natural-surface-raised'));
    expect(oran).toBeCloseTo(1.2, 1);
  });
});

// G17 ZAYIF fazı (T23-T34) — danger/warning koyu çiftleri, danger-solid ve
// class-2 açık düzeltmesi. info/neutral KOZMETİK fazda (T35).
describe('G17 ZAYIF kapıları (danger/warning/class açık)', () => {
  it('koyu tema: danger metni kart zemininde ≥ 4.5:1 (T23/T29)', () => {
    const oran = kontrastOrani(tokenHex(koyuBlok, 'semantic-danger'), tokenHex(koyuBlok, 'natural-surface-raised'));
    expect(oran).toBeGreaterThanOrEqual(4.5);
    expect(oran).toBeCloseTo(7.7, 1);
  });
  it('koyu tema: danger metni %10 rozet kompoziti üstünde ≥ 4.5:1 (T24/T25/T26)', () => {
    const metin = tokenHex(koyuBlok, 'semantic-danger');
    const zemin = karisim(metin, tokenHex(koyuBlok, 'natural-surface-raised'), 0.1);
    const oran = kontrastOrani(metin, zemin);
    expect(oran).toBeGreaterThanOrEqual(4.5);
    expect(oran).toBeCloseTo(6.45, 1);
  });
  // G30 Faz 0 (K1) — koyu danger-bg artık yarı-saydam (tokenRenk).
  it('koyu tema: danger metni danger-bg üstünde ≥ 4.5:1 (T22 çiftin tamamlanışı)', () => {
    const oran = kontrastOrani(
      tokenHex(koyuBlok, 'semantic-danger'),
      tokenRenk(koyuBlok, 'semantic-danger-bg', tokenHex(koyuBlok, 'natural-surface-raised')),
    );
    expect(oran).toBeGreaterThanOrEqual(4.5);
    expect(oran).toBeCloseTo(6.95, 1);
  });
  it('danger-solid: on-accent etiketle ≥ 4.5:1 ve .dark override YOK (T27/T28)', () => {
    expect(
      kontrastOrani(tokenHex(temaBlogu, 'semantic-danger-solid'), tokenHex(temaBlogu, 'natural-on-accent')),
    ).toBeGreaterThanOrEqual(4.5);
    expect(koyuBlok).not.toMatch(/--color-semantic-danger-solid:/);
  });
  // G30 Faz 1 (K1-istisna b, kullanıcı kararı 2026-08-19) — v2 --warn
  // #E65100 kendi zemininde yalnız 3.46:1 veriyordu (AA-ALTI, en ağır K1
  // gerilemesiydi) — K1'e istisna verildi, G17 T32 değeri #BF360C KORUNUR.
  it('açık tema: warning metni warning-bg üstünde (K1-istisna b uygulandı — G17 değeri korundu) ≥ 4.5:1 (5.11)', () => {
    const oran = kontrastOrani(tokenHex(temaBlogu, 'semantic-warning'), tokenHex(temaBlogu, 'semantic-warning-bg'));
    expect(oran).toBeGreaterThanOrEqual(4.5);
    expect(oran).toBeCloseTo(5.11, 1);
  });
  // G30 Faz 0 (K1) — koyu warning-bg artık yarı-saydam (tokenRenk).
  it('koyu tema: warning metni warning-bg üstünde VE kartta ≥ 4.5:1 (T32)', () => {
    const bgOran = kontrastOrani(
      tokenHex(koyuBlok, 'semantic-warning'),
      tokenRenk(koyuBlok, 'semantic-warning-bg', tokenHex(koyuBlok, 'natural-surface-raised')),
    );
    expect(bgOran).toBeGreaterThanOrEqual(4.5);
    expect(bgOran).toBeCloseTo(8.13, 1);
    const raisedOran = kontrastOrani(tokenHex(koyuBlok, 'semantic-warning'), tokenHex(koyuBlok, 'natural-surface-raised'));
    expect(raisedOran).toBeGreaterThanOrEqual(4.5);
    expect(raisedOran).toBeCloseTo(9.57, 1);
  });
  // G113 D1 (K-G113-1 C + K-G113-2) — class-2 #92400E'ye (G17 T33 değeri) DÖNDÜ: %10
  // kompozitte 6.08:1 — AA (G30 Faz 0'daki K1 gevşetmesi, v2 değeri ile 4.39:1,
  // kapandı). class-1/3/4/5/6 v2'de DEĞİŞMEDİ ve ≥4.5 geçer.
  it.each([
    [1, 4.5, 4.76],
    [2, 4.5, 6.08],
    [3, 4.5, 5.72],
    [4, 4.5, 5.36],
    [5, 4.5, 5.29],
    [6, 4.5, 6.04],
  ] as const)(
    'açık tema: class-%i metni yüzde 10 zemin kompoziti üstünde ≥ %s:1 (T33; G113 D1 — class-2 AA\'ya döndü)',
    (n, esik, beklenen) => {
      const metin = tokenHex(temaBlogu, `class-${n}`);
      const zemin = karisim(metin, tokenHex(temaBlogu, 'natural-surface-raised'), 0.1);
      const oran = kontrastOrani(metin, zemin);
      expect(oran).toBeGreaterThanOrEqual(esik);
      expect(oran).toBeCloseTo(beklenen, 1);
    },
  );
});

// G41 Görev 18 (kontrolör eki) — semantic-warning-border: info-border'ın
// metin≈900/zemin≈50/kenarlık≈700 Material merdiveniyle AYNI ilkeyle
// türetildi (app.css yorumu). 3:1 arayüz eşiği (WCAG 1.4.11, metin DEĞİL —
// yalnız kenarlık) hem warning-bg'ye hem raised karta karşı iki temada da.
describe('G41 Görev 18 — semantic-warning-border (3:1 arayüz eşiği)', () => {
  it('açık: warning-border / warning-bg ≥ 3:1 (3.57)', () => {
    const oran = kontrastOrani(tokenHex(temaBlogu, 'semantic-warning-border'), tokenHex(temaBlogu, 'semantic-warning-bg'));
    expect(oran).toBeGreaterThanOrEqual(3);
    expect(oran).toBeCloseTo(3.57, 1);
  });
  it('açık: warning-border / natural-surface-raised (beyaz kart) ≥ 3:1 (3.92)', () => {
    const oran = kontrastOrani(tokenHex(temaBlogu, 'semantic-warning-border'), tokenHex(temaBlogu, 'natural-surface-raised'));
    expect(oran).toBeGreaterThanOrEqual(3);
    expect(oran).toBeCloseTo(3.92, 1);
  });
  it('koyu: warning-border / natural-surface-raised ≥ 3:1 (4.77)', () => {
    const oran = kontrastOrani(tokenHex(koyuBlok, 'semantic-warning-border'), tokenHex(koyuBlok, 'natural-surface-raised'));
    expect(oran).toBeGreaterThanOrEqual(3);
    expect(oran).toBeCloseTo(4.77, 1);
  });
  it('koyu: warning-border / warning-bg kompoziti ≥ 3:1 (4.05)', () => {
    const zeminHex = tokenRenk(koyuBlok, 'semantic-warning-bg', tokenHex(koyuBlok, 'natural-surface-raised'));
    const oran = kontrastOrani(tokenHex(koyuBlok, 'semantic-warning-border'), zeminHex);
    expect(oran).toBeGreaterThanOrEqual(3);
    expect(oran).toBeCloseTo(4.05, 1);
  });
});

// G17 KOZMETİK fazı (T35) — info/neutral koyu çiftleri de artık kapıda;
// semantic ailesinin tamamı iki temada oranla doğrulanıyor.
describe('G17 KOZMETİK kapıları (info/neutral)', () => {
  // G30 Faz 0 (K1) — koyu info-bg artık yarı-saydam (tokenRenk); açık
  // DEĞİŞMEDİ (5.03).
  it.each([
    ['acik', 5.03] as const,
    ['koyu', 7.77] as const,
  ])('%s tema: info-text metni info-bg üstünde ≥ 4.5:1', (tema, beklenen) => {
    const blok = tema === 'acik' ? temaBlogu : koyuBlok;
    const infoBg =
      tema === 'acik'
        ? tokenHex(blok, 'semantic-info-bg')
        : tokenRenk(blok, 'semantic-info-bg', tokenHex(blok, 'natural-surface-raised'));
    const oran = kontrastOrani(tokenHex(blok, 'semantic-info-text'), infoBg);
    expect(oran).toBeGreaterThanOrEqual(4.5);
    expect(oran).toBeCloseTo(beklenen, 1);
  });
  it.each(['acik', 'koyu'] as const)('%s tema: neutral metni neutral-bg üstünde ≥ 4.5:1', (tema) => {
    const blok = tema === 'acik' ? temaBlogu : koyuBlok;
    expect(
      kontrastOrani(tokenHex(blok, 'semantic-neutral'), tokenHex(blok, 'semantic-neutral-bg')),
    ).toBeGreaterThanOrEqual(4.5);
  });
  it('koyu tema: info metni kart zemininde ≥ 4.5:1', () => {
    const oran = kontrastOrani(tokenHex(koyuBlok, 'semantic-info'), tokenHex(koyuBlok, 'natural-surface-raised'));
    expect(oran).toBeGreaterThanOrEqual(4.5);
    expect(oran).toBeCloseTo(7.48, 1);
  });
});

// G28 Adım 1 — açık palet çam/süt/kuma geçti (docs/plans/28-token-katmani.md);
// bu blok değişen 7 mevcut token'ın + yeni Patika/Yoklama ailelerinin AA
// kanıtıdır. Mevcut hiçbir test silinmedi/gevşetilmedi — bu tamamen EK.
const ATTENDANCE = ['present', 'absent', 'late', 'excused'] as const;

// G30 Faz 0 (K1) — bu describe artık G28'in "Patika" paleti DEĞİL,
// docs/arsiv/design-handoff-tema-v2/TOKENS.css v2 paletinin AA kanıtı (PROTOTİP
// BİRE-BİR). Ad KORUNDU (tarihsel iz), içerik G30'a göre nokta-güncellendi.
describe('G28 Adım 1 — Patika token katmanı kapıları (G30 Faz 0’da v2 değerlerine güncellendi)', () => {
  it('açık: natural-text-strong / natural-surface ≥ 4.5:1 (15.23)', () => {
    const oran = kontrastOrani(tokenHex(temaBlogu, 'natural-text-strong'), tokenHex(temaBlogu, 'natural-surface'));
    expect(oran).toBeGreaterThanOrEqual(4.5);
    expect(oran).toBeCloseTo(15.23, 1);
  });

  it('açık: natural-text-strong / natural-surface-raised (beyaz kart) ≥ 4.5:1 (16.11)', () => {
    const oran = kontrastOrani(
      tokenHex(temaBlogu, 'natural-text-strong'),
      tokenHex(temaBlogu, 'natural-surface-raised'),
    );
    expect(oran).toBeGreaterThanOrEqual(4.5);
    expect(oran).toBeCloseTo(16.11, 1);
  });

  it.each([
    ['natural-text', 7.66],
    ['natural-text-secondary', 7.6],
    ['natural-text-muted', 5.06],
  ] as const)('açık: %s / natural-surface (zemin regresyon kapısı) ≥ 4.5:1', (ad, beklenen) => {
    const oran = kontrastOrani(tokenHex(temaBlogu, ad), tokenHex(temaBlogu, 'natural-surface'));
    expect(oran).toBeGreaterThanOrEqual(4.5);
    expect(oran).toBeCloseTo(beklenen, 1);
  });

  // G30 Faz 1 (K1-istisna a) — v2 --sb #12A150 sidebar-foreground'la
  // (#FFFFFF) yalnız 3.37:1 veriyordu (AA-ALTI); kullanıcı kararıyla K1'e
  // BU NOKTADA istisna verildi — sidebar #0F8743'e (v2 hue'su ×0.84 kanal
  // ölçeklemesiyle korunarak koyulaştırıldı) geçti, AA artık SAĞLANIYOR.
  it('açık: sidebar-foreground / sidebar (K1-istisna a uygulandı — AA sağlandı) ≥ 4.5:1 (4.60)', () => {
    const oran = kontrastOrani(tokenHex(temaBlogu, 'sidebar-foreground'), tokenHex(temaBlogu, 'sidebar'));
    expect(oran).toBeGreaterThanOrEqual(4.5);
    expect(oran).toBeCloseTo(4.6, 1);
  });

  it('koyu: sidebar-foreground / sidebar (regresyon) ≥ 4.5:1 (17.53)', () => {
    expect(
      kontrastOrani(tokenHex(koyuBlok, 'sidebar-foreground'), tokenHex(koyuBlok, 'sidebar')),
    ).toBeGreaterThanOrEqual(4.5);
  });

  // G30 Faz 0 (K1) — v2 aktif öğeyi opaklık türevi olarak DEĞİL bağımsız bir
  // zeytin tonu olarak tanımlar (türev kuralı G28'e aitti, K1 ile terk
  // edildi): karışım(sidebar-foreground, sidebar, 0.20) = #41b473 ≠ v2
  // #586B4D. Test artık DEĞER ÇAPASI — türev kanıtı DEĞİL.
  it('açık: sidebar-item-active değeri v2 ile ÖZDEŞ (#586b4d) — türev kuralı K1 ile TERK EDİLDİ', () => {
    expect(tokenHex(temaBlogu, 'sidebar-item-active').toLowerCase()).toBe('#586b4d');
  });

  // G30 Faz 1 (K1-istisna a) — kayıt amaçlı, kapı YOK. sidebar #0F8743'e
  // koyulaşınca sbact↔zemin ayrımı 1.72'den 1.26'ya düştü. Matematiksel
  // tavan: beyazla ≥4.5 için sidebar luminansı ≤0.1833 olmalı; sbact
  // luminansı sabit 0.1313 olduğundan hiçbir AA-uyumlu yeşil zeminde ayrım
  // 1.29'u geçemez — bu kayıp istisnanın KENDİSİYLE gelir, ton seçimiyle
  // ÇÖZÜLEMEZ. Telafi: ~64° hue farkı (zeytin↔yeşil) + `aria-current="page"`
  // + `shadow-md shadow-sidebar-item-active/15` (sidebar.tsx'teki `PortalNavItem`) —
  // AA kapısı bilinçli KONMADI.
  it('açık: sidebar-item-active / sidebar (zemin ayrımı) — kayıt amaçlı 1.26 (kapı yok, K1-istisna a bedeli)', () => {
    const oran = kontrastOrani(tokenHex(temaBlogu, 'sidebar-item-active'), tokenHex(temaBlogu, 'sidebar'));
    expect(oran).toBeCloseTo(1.26, 1);
  });

  it('açık: sidebar-item-active / natural-on-accent (beyaz etiket) ≥ 4.5:1 (5.79)', () => {
    const oran = kontrastOrani(tokenHex(temaBlogu, 'sidebar-item-active'), tokenHex(temaBlogu, 'natural-on-accent'));
    expect(oran).toBeGreaterThanOrEqual(4.5);
    expect(oran).toBeCloseTo(5.79, 1);
  });

  it('koyu: sidebar-item-active / sidebar-foreground (regresyon) ≥ 4.5:1 (12.28)', () => {
    expect(
      kontrastOrani(tokenHex(koyuBlok, 'sidebar-item-active'), tokenHex(koyuBlok, 'sidebar-foreground')),
    ).toBeGreaterThanOrEqual(4.5);
  });

  // G30 Faz 2 (§3) — YENİ token `sidebar-hover`in AA kanıtı. Açık: hover
  // zemini üstünde nav etiketinin (solid beyaz, sidebar.tsx PORTAL_PASIF_
  // ITEM/PASIF_ITEM) okunabilirliği. Koyu: aynı çift, koyu tema hex'i
  // (#16211B) v2 --sbhov birebir — zaten yüksek marjlı (14.39), regresyon
  // çapası.
  it('açık: natural-on-accent (beyaz nav etiketi) / sidebar-hover ≥ 4.5:1 (5.43)', () => {
    const oran = kontrastOrani(tokenHex(temaBlogu, 'natural-on-accent'), tokenHex(temaBlogu, 'sidebar-hover'));
    expect(oran).toBeGreaterThanOrEqual(4.5);
    expect(oran).toBeCloseTo(5.43, 1);
  });

  it('koyu: sidebar-foreground / sidebar-hover ≥ 4.5:1 (14.39)', () => {
    const oran = kontrastOrani(tokenHex(koyuBlok, 'sidebar-foreground'), tokenHex(koyuBlok, 'sidebar-hover'));
    expect(oran).toBeGreaterThanOrEqual(4.5);
    expect(oran).toBeCloseTo(14.39, 1);
  });

  it('açık: natural-gold / natural-text-strong ≥ 3:1 — arayüz/fill eşiği, gold METİN rengi DEĞİL (6.75)', () => {
    const oran = kontrastOrani(tokenHex(temaBlogu, 'natural-gold'), tokenHex(temaBlogu, 'natural-text-strong'));
    expect(oran).toBeGreaterThanOrEqual(3);
    expect(oran).toBeCloseTo(6.75, 1);
  });

  it.each([
    ['present', 5.02],
    ['absent', 5.44],
    ['late', 4.92],
    ['excused', 5.07],
  ] as const)('attendance-%s / natural-on-accent (beyaz etiket) ≥ 4.5:1', (durum, beklenen) => {
    const oran = kontrastOrani(
      tokenHex(temaBlogu, `attendance-${durum}`),
      tokenHex(temaBlogu, 'natural-on-accent'),
    );
    expect(oran).toBeGreaterThanOrEqual(4.5);
    expect(oran).toBeCloseTo(beklenen, 1);
  });

  it.each(ATTENDANCE)('attendance-%s / açık natural-surface ≥ 3:1 (tema-bağımsızlık kanıtı, 4.65-5.14)', (durum) => {
    expect(
      kontrastOrani(tokenHex(temaBlogu, `attendance-${durum}`), tokenHex(temaBlogu, 'natural-surface')),
    ).toBeGreaterThanOrEqual(3);
  });

  it.each(ATTENDANCE)('attendance-%s / koyu natural-surface ≥ 3:1 (tema-bağımsızlık kanıtı, 3.40-3.76)', (durum) => {
    expect(
      kontrastOrani(tokenHex(temaBlogu, `attendance-${durum}`), tokenHex(koyuBlok, 'natural-surface')),
    ).toBeGreaterThanOrEqual(3);
  });

  it.each(ATTENDANCE)('attendance-%s .dark bloğunda override YOK (danger-solid kalıbı)', (durum) => {
    expect(koyuBlok).not.toMatch(new RegExp(`--color-attendance-${durum}:`));
  });

  it.each([
    ['path-done', 10.87],
    ['path-next', 9.03],
    ['path-info', 8.63],
  ] as const)('koyu: %s / koyu natural-surface-raised ≥ 4.5:1', (ad, beklenen) => {
    const oran = kontrastOrani(tokenHex(koyuBlok, ad), tokenHex(koyuBlok, 'natural-surface-raised'));
    expect(oran).toBeGreaterThanOrEqual(4.5);
    expect(oran).toBeCloseTo(beklenen, 1);
  });

  it('path-idle: AA kapısı YOK — açık ve koyu değeri VAR ve BİRBİRİNDEN farklı (pasif ray)', () => {
    const acik = tokenHex(temaBlogu, 'path-idle');
    const koyu = tokenHex(koyuBlok, 'path-idle');
    expect(acik).toBeTruthy();
    expect(koyu).toBeTruthy();
    expect(acik.toLowerCase()).not.toBe(koyu.toLowerCase());
  });

  // G30 Faz 0 (K1) — v2'de cream ve surface luminance olarak ÖZDEŞ (fark
  // yalnız TON, luminance-tabanlı kontrast oranı bunu ayırt edemez). Kapı
  // DEĞİL, yalnız kayıt — regresyon çapası olarak kalır.
  it('açık: natural-cream / natural-surface — regresyon değeri 1.00 (v2: luminance özdeş, kapı DEĞİL)', () => {
    const oran = kontrastOrani(tokenHex(temaBlogu, 'natural-cream'), tokenHex(temaBlogu, 'natural-surface'));
    expect(oran).toBeCloseTo(1.0, 1);
  });

  it('açık: natural-hover / natural-surface — regresyon değeri 1.08, süt zemininden AYRIŞIR (oran > 1.05)', () => {
    const oran = kontrastOrani(tokenHex(temaBlogu, 'natural-hover'), tokenHex(temaBlogu, 'natural-surface'));
    // Alt-eşik çapası: hover'ın zeminden görünür biçimde ayrışması gerekir
    // (G17 T11'in asıl amacı — "hover geri bildirimi hiç görünmüyordu"
    // kusurunun tekrarına karşı korkuluk), AA/arayüz eşiği (3:1) DEĞİL.
    expect(oran).toBeGreaterThan(1.05);
    expect(oran).toBeCloseTo(1.08, 1);
  });
});

// G28 Adım 2 — imza bileşenlerinin (Adım-patikası/Mühür-rozet/Dolu-blok
// yoklama) AA kanıtı. Mevcut hiçbir test silinmedi/gevşetilmedi.
describe('G28 Adım 2 — imza bileşenleri kapıları', () => {
  // Mühür-rozet: metin RENGİ = çerçeve rengi (border-current) — tek çift
  // yeterli. G28 Adım 4 Tur 2 · C5a'dan İTİBAREN Badge'in `danger` tonu da
  // semantic-danger-bg kullanır — MuhurRozet'le AYNI çift (aşağıdaki #3 artık
  // bir "ayrılma" değil, bu YAKINSAMAYI kanıtlar).
  const DAMGA_CIFTI: Record<string, [string, string]> = {
    success: ['semantic-success', 'semantic-success-bg'],
    warning: ['semantic-warning', 'semantic-warning-bg'],
    danger: ['semantic-danger', 'semantic-danger-bg'],
    info: ['semantic-info-text', 'semantic-info-bg'],
    neutral: ['semantic-neutral', 'semantic-neutral-bg'],
  };

  // G30 Faz 1 (K1-istisna b) — warning K1-istisnayla AA'ya DÖNDÜ (G17
  // #BF360C korundu). G113 D1 (K-G113-1 C + K-G113-2): danger de #C62828 ile AA'ya
  // DÖNDÜ (4.92). success/info/neutral DEĞİŞMEDİ.
  it.each([
    ['success', 4.5, 9.56],
    ['warning', 4.5, 5.11],
    ['danger', 4.5, 4.92],
    ['info', 4.5, 5.03],
    ['neutral', 4.5, 6.87],
  ] as const)('açık: damga %s metin/zemin ≥ %s:1', (tone, esik, beklenen) => {
    const [metinAd, zeminAd] = DAMGA_CIFTI[tone];
    const oran = kontrastOrani(tokenHex(temaBlogu, metinAd), tokenHex(temaBlogu, zeminAd));
    expect(oran).toBeGreaterThanOrEqual(esik);
    expect(oran).toBeCloseTo(beklenen, 1);
  });

  // G30 Faz 0 (K1) — koyu success-bg/warning-bg/danger-bg/info-bg artık
  // yarı-saydam (tokenRenk, zemin natural-surface-raised); neutral-bg hex
  // olarak kaldı (DEĞİŞMEDİ).
  it.each([
    ['success', 7.24],
    ['warning', 8.13],
    ['danger', 6.95],
    ['info', 7.77],
    ['neutral', 9.96],
  ] as const)('koyu: damga %s metin/zemin ≥ 4.5:1', (tone, beklenen) => {
    const [metinAd, zeminAd] = DAMGA_CIFTI[tone];
    const zeminHex = tokenRenk(koyuBlok, zeminAd, tokenHex(koyuBlok, 'natural-surface-raised'));
    const oran = kontrastOrani(tokenHex(koyuBlok, metinAd), zeminHex);
    expect(oran).toBeGreaterThanOrEqual(4.5);
    expect(oran).toBeCloseTo(beklenen, 1);
  });

  // G30 Faz 0 (K1) — G28 Adım 4'ün "Badge VE MuhurRozet AYNI -bg çiftini
  // kullanır, ikisi de AA" öncülü o tarihte ÖLMÜŞTÜ (v2 --dangbg ile iki yol
  // da AA-altı). G113 D1 (K-G113-1 C + K-G113-2): danger #C62828'e koyulaşınca öncül GERİ
  // GELDİ — kompozit (4.82) ve -bg (4.92) ikisi de AA (≥ 4.5).
  it('Badge ve MuhurRozet damga: her iki yol da AA — kompozit (4.82) ve -bg (4.92) ikisi de ≥ 4.5 (G113 D1)', () => {
    const danger = tokenHex(temaBlogu, 'semantic-danger');
    const kompozit = karisim(danger, tokenHex(temaBlogu, 'natural-surface-raised'), 0.1);
    const kompozitOrani = kontrastOrani(danger, kompozit);
    const bgOrani = kontrastOrani(danger, tokenHex(temaBlogu, 'semantic-danger-bg'));
    expect(kompozitOrani).toBeGreaterThanOrEqual(4.5);
    expect(kompozitOrani).toBeCloseTo(4.82, 1);
    expect(bgOrani).toBeGreaterThanOrEqual(4.5);
    expect(bgOrani).toBeCloseTo(4.92, 1);
  });

  // G113 D1 (K-G113-1 C + K-G113-2) — Badge'in `danger` tonu açık temada AA'ya döndü
  // (eşik 4.5, 4.92); koyu tema DEĞİŞMEDİ (koyu -bg yarı-saydam, tokenRenk).
  it.each([
    ['açık', 4.5, 4.92] as const,
    ['koyu', 4.5, 6.95] as const,
  ])('Badge danger tonu — %s ≥ %s:1', (tema, esik, beklenen) => {
    const blok = tema === 'açık' ? temaBlogu : koyuBlok;
    const zeminHex =
      tema === 'açık'
        ? tokenHex(blok, 'semantic-danger-bg')
        : tokenRenk(blok, 'semantic-danger-bg', tokenHex(blok, 'natural-surface-raised'));
    const oran = kontrastOrani(tokenHex(blok, 'semantic-danger'), zeminHex);
    expect(oran).toBeGreaterThanOrEqual(esik);
    expect(oran).toBeCloseTo(beklenen, 1);
  });

  it.each(['açık', 'koyu'] as const)(
    'patika nokta sınırı: natural-text-strong / natural-surface — %s ≥ 3:1',
    (tema) => {
      const blok = tema === 'açık' ? temaBlogu : koyuBlok;
      const beklenen = tema === 'açık' ? 15.23 : 16.08;
      const oran = kontrastOrani(tokenHex(blok, 'natural-text-strong'), tokenHex(blok, 'natural-surface'));
      expect(oran).toBeGreaterThanOrEqual(3);
      expect(oran).toBeCloseTo(beklenen, 1);
    },
  );

  it.each(['açık', 'koyu'] as const)(
    'patika etiketi (tamam/sirada): natural-text / natural-surface — %s ≥ 4.5:1',
    (tema) => {
      const blok = tema === 'açık' ? temaBlogu : koyuBlok;
      const beklenen = tema === 'açık' ? 7.66 : 11.87;
      const oran = kontrastOrani(tokenHex(blok, 'natural-text'), tokenHex(blok, 'natural-surface'));
      expect(oran).toBeGreaterThanOrEqual(4.5);
      expect(oran).toBeCloseTo(beklenen, 1);
    },
  );

  it.each(['açık', 'koyu'] as const)(
    'patika etiketi (bekliyor): natural-text-muted / natural-surface — %s ≥ 4.5:1',
    (tema) => {
      const blok = tema === 'açık' ? temaBlogu : koyuBlok;
      const beklenen = tema === 'açık' ? 5.06 : 6.62;
      const oran = kontrastOrani(tokenHex(blok, 'natural-text-muted'), tokenHex(blok, 'natural-surface'));
      expect(oran).toBeGreaterThanOrEqual(4.5);
      expect(oran).toBeCloseTo(beklenen, 1);
    },
  );

  // path-done/path-idle kesim ayrımı — KAPI YOK (dekoratif çizgi, aria-hidden;
  // ayrım şekil+metinle yedeklenir). Yalnız her iki temada da VAR olduğu
  // doğrulanır. Ölçülen oran (kayıt amaçlı, eşik DEĞİL — G30 Faz 0'da
  // path-idle v2 değerlerine geçince güncellendi): açık 1.70, koyu 9.04.
  it('path-done/path-idle: açık ve koyu ikisi de tanımlı (kapı yok — kayıt amaçlı ölçüm yoruma yazıldı)', () => {
    expect(tokenHex(temaBlogu, 'path-done')).toBeTruthy();
    expect(tokenHex(temaBlogu, 'path-idle')).toBeTruthy();
    expect(tokenHex(koyuBlok, 'path-done')).toBeTruthy();
    expect(tokenHex(koyuBlok, 'path-idle')).toBeTruthy();
  });

  it.each([
    ['present', 5.02],
    ['absent', 5.44],
    ['late', 4.92],
    ['excused', 5.07],
  ] as const)('dolu-blok %s / natural-on-accent (beyaz etiket) ≥ 4.5:1', (durum, beklenen) => {
    const oran = kontrastOrani(tokenHex(temaBlogu, `attendance-${durum}`), tokenHex(temaBlogu, 'natural-on-accent'));
    expect(oran).toBeGreaterThanOrEqual(4.5);
    expect(oran).toBeCloseTo(beklenen, 1);
  });

  it.each([
    ['present', 5.02],
    ['absent', 5.44],
    ['late', 4.92],
    ['excused', 5.07],
  ] as const)('açık: dolu-blok %s / pasif segment zemini (natural-surface-raised) ≥ 3:1', (durum, beklenen) => {
    const oran = kontrastOrani(
      tokenHex(temaBlogu, `attendance-${durum}`),
      tokenHex(temaBlogu, 'natural-surface-raised'),
    );
    expect(oran).toBeGreaterThanOrEqual(3);
    expect(oran).toBeCloseTo(beklenen, 1);
  });

  it.each(['açık', 'koyu'] as const)(
    'pasif segment metni: natural-text-secondary / natural-surface-raised — %s ≥ 4.5:1',
    (tema) => {
      const blok = tema === 'açık' ? temaBlogu : koyuBlok;
      const beklenen = tema === 'açık' ? 8.04 : 8.94;
      const oran = kontrastOrani(
        tokenHex(blok, 'natural-text-secondary'),
        tokenHex(blok, 'natural-surface-raised'),
      );
      expect(oran).toBeGreaterThanOrEqual(4.5);
      expect(oran).toBeCloseTo(beklenen, 1);
    },
  );

  // Kapı KOYULMADI (bilinçli — bilinçli kapısızlık kararı G30'da da KORUNDU).
  // G30 Faz 0 (K1) — koyu kart zemini #16211B'ye geçince (eski #1D2822)
  // dolu-blok 4 durumun KOYU KART zemininde oranları İYİLEŞTİ: present 3.30
  // · absent 3.05 · late 3.37 · excused 3.27 — dördü de artık 3:1 ÜSTÜNDE
  // (eski "absent 3:1 hemen altı" bulgusu kendiliğinden düzeldi). YENİ KAPI
  // EKLENMEDİ (bilinçli kararın kendisi değişmedi); iyileşme raporda "devir
  // adayı" olarak not edilir — Faz 1+ bu 3:1 kapısını EKLEMEYİ değerlendirebilir.
});

// G42 Task 10 (K-G42-1/O18) — natural-accent METİN olarak da kullanılır
// (auth ikincil bağlantıları); bu kapı yoktu, 3.56:1 fark edilmemişti.
describe('G42 — natural-accent metin kontrast kapısı', () => {
  it.each([
    ['natural-surface'],
    ['natural-surface-raised'],
  ] as const)('açık: natural-accent / %s ≥ 4.5:1', (zemin) => {
    expect(
      kontrastOrani(tokenHex(temaBlogu, 'natural-accent'), tokenHex(temaBlogu, zemin)),
    ).toBeGreaterThanOrEqual(4.5);
  });
  it.each([
    ['natural-surface'],
    ['natural-surface-raised'],
  ] as const)('koyu: natural-accent / %s ≥ 4.5:1', (zemin) => {
    expect(
      kontrastOrani(tokenHex(koyuBlok, 'natural-accent'), tokenHex(koyuBlok, zemin)),
    ).toBeGreaterThanOrEqual(4.5);
  });
});

// G93-B Görev B1/C0 — Button `dangerSecondary` varyantı (metin semantic-danger /
// zemin natural-surface-raised) AA kanıtı; token'lar zaten G17/G30'da mevcut
// (danger metni kart zemininde) — bu describe Button'ın YENİ varyantına
// bağlı, ayrı bir kilit noktası olarak eklendi (hex literal YOK). Dosya
// SONUNA taşındı (C0-1) — önceki konumu G42 yorum bloğu (o tarihte :607-608)
// ile G42 describe'ı arasına SIKIŞMIŞTI; G42 yorumu artık
// kendi describe'ıyla bitişik.
describe('G93-B — dangerSecondary kontrastı', () => {
  it('açık tema: semantic-danger / natural-surface-raised ≥ 4.5:1 (metin)', () => {
    const oran = kontrastOrani(tokenHex(temaBlogu, 'semantic-danger'), tokenHex(temaBlogu, 'natural-surface-raised'));
    expect(oran).toBeGreaterThanOrEqual(4.5);
  });
  it('koyu tema: semantic-danger / natural-surface-raised ≥ 4.5:1 (metin)', () => {
    const oran = kontrastOrani(tokenHex(koyuBlok, 'semantic-danger'), tokenHex(koyuBlok, 'natural-surface-raised'));
    expect(oran).toBeGreaterThanOrEqual(4.5);
  });

  // C0-1 — kenarlık kararı: `/40` yarı-saydam kompozit (G28 'AA-altı' kalıbıyla
  // AYNI yöntem, karisim() alfa-kompoziti) WCAG 1.4.11 arayüz eşiğinin (3:1)
  // ALTINDA kalıyor — belgeleme iddiası (kapı DEĞİL, ölçüm kaydı).
  it('açık tema: /40 kenarlık kompoziti < 3:1 (AA-altı — bu yüzden tam kenarlığa geçildi, 1.97)', () => {
    const kompozit = karisim(
      tokenHex(temaBlogu, 'semantic-danger'),
      tokenHex(temaBlogu, 'natural-surface-raised'),
      0.4,
    );
    const oran = kontrastOrani(kompozit, tokenHex(temaBlogu, 'natural-surface-raised'));
    expect(oran).toBeLessThan(3);
    expect(oran).toBeCloseTo(1.97, 1);
  });
  it('koyu tema: /40 kenarlık kompoziti < 3:1 (AA-altı — bu yüzden tam kenarlığa geçildi, 2.32)', () => {
    const kompozit = karisim(tokenHex(koyuBlok, 'semantic-danger'), tokenHex(koyuBlok, 'natural-surface-raised'), 0.4);
    const oran = kontrastOrani(kompozit, tokenHex(koyuBlok, 'natural-surface-raised'));
    expect(oran).toBeLessThan(3);
    expect(oran).toBeCloseTo(2.32, 1);
  });

  // C0-2 — zorlayıcı kapı: `/40` kaldırılıp kenarlık TAM `border-semantic-danger`
  // olunca (metin rengiyle aynı token) WCAG 1.4.11 arayüz eşiği (≥ 3:1) açık VE
  // koyu temada sağlanır (aynı çift zaten metin kapısında ≥ 4.5 — kenarlık daha
  // gevşek 3:1 eşiğini kat kat aşar).
  it('açık tema: tam kenarlık (semantic-danger) / natural-surface-raised ≥ 3:1 (arayüz eşiği, 5.62)', () => {
    const oran = kontrastOrani(tokenHex(temaBlogu, 'semantic-danger'), tokenHex(temaBlogu, 'natural-surface-raised'));
    expect(oran).toBeGreaterThanOrEqual(3);
  });
  it('koyu tema: tam kenarlık (semantic-danger) / natural-surface-raised ≥ 3:1 (arayüz eşiği, 7.70)', () => {
    const oran = kontrastOrani(tokenHex(koyuBlok, 'semantic-danger'), tokenHex(koyuBlok, 'natural-surface-raised'));
    expect(oran).toBeGreaterThanOrEqual(3);
  });
});

// G101 (kullanıcı talebi 2026-10-02: üst panel düğmeleri beyaz zeminde fark
// edilmiyordu) — YENİ token natural-border-strong, DÜĞME / ARAÇ ÇUBUĞU
// kenarlığı (Button secondary, SelectTrigger strong). WCAG 1.4.11 arayüz eşiği
// (≥ 3:1) iki temada üç zeminde de zorlayıcı kapı. natural-border /
// natural-border-subtle (alan, kart, tablo kenarlığı) DEĞİŞMEDİ — yukarıdaki
// 1.20:1 ölçüm kaydı olduğu gibi KALIR. Türetme: açık natural-text-muted ×1.25,
// koyu natural-text-muted ×0.75 (kanal ölçekleme; ton korunur).
describe('G101 — natural-border-strong arayüz kenarlığı (WCAG 1.4.11 ≥ 3:1)', () => {
  it('açık tema: natural-border-strong / natural-surface-raised ≥ 3:1 (arayüz eşiği, 3.66)', () => {
    const oran = kontrastOrani(
      tokenHex(temaBlogu, 'natural-border-strong'),
      tokenHex(temaBlogu, 'natural-surface-raised'),
    );
    expect(oran).toBeGreaterThanOrEqual(3);
    expect(oran).toBeCloseTo(3.66, 1);
  });
  it('açık tema: natural-border-strong / natural-surface ≥ 3:1 (arayüz eşiği, 3.46)', () => {
    const oran = kontrastOrani(
      tokenHex(temaBlogu, 'natural-border-strong'),
      tokenHex(temaBlogu, 'natural-surface'),
    );
    expect(oran).toBeGreaterThanOrEqual(3);
    expect(oran).toBeCloseTo(3.46, 1);
  });
  it('açık tema: natural-border-strong / natural-hover ≥ 3:1 (arayüz eşiği, 3.20)', () => {
    const oran = kontrastOrani(
      tokenHex(temaBlogu, 'natural-border-strong'),
      tokenHex(temaBlogu, 'natural-hover'),
    );
    expect(oran).toBeGreaterThanOrEqual(3);
    expect(oran).toBeCloseTo(3.2, 1);
  });
  it('koyu tema: natural-border-strong / natural-surface-raised ≥ 3:1 (arayüz eşiği, 3.54)', () => {
    const oran = kontrastOrani(
      tokenHex(koyuBlok, 'natural-border-strong'),
      tokenHex(koyuBlok, 'natural-surface-raised'),
    );
    expect(oran).toBeGreaterThanOrEqual(3);
    expect(oran).toBeCloseTo(3.54, 1);
  });
  it('koyu tema: natural-border-strong / natural-surface ≥ 3:1 (arayüz eşiği, 3.96)', () => {
    const oran = kontrastOrani(
      tokenHex(koyuBlok, 'natural-border-strong'),
      tokenHex(koyuBlok, 'natural-surface'),
    );
    expect(oran).toBeGreaterThanOrEqual(3);
    expect(oran).toBeCloseTo(3.96, 1);
  });
  it('koyu tema: natural-border-strong / natural-hover ≥ 3:1 (arayüz eşiği, 3.11)', () => {
    const oran = kontrastOrani(
      tokenHex(koyuBlok, 'natural-border-strong'),
      tokenHex(koyuBlok, 'natural-hover'),
    );
    expect(oran).toBeGreaterThanOrEqual(3);
    expect(oran).toBeCloseTo(3.11, 1);
  });
});

// G113 §3.2 (K-G113-1 C + K-G113-2 AA zorunlu, kullanıcı kararı 2026-10-19) — AA düzeltmeleri: açık
// natural-sage, semantic-danger, semantic-danger-solid ve class-2 koyulaştırıldı
// (kimlik sabit: ton korunur, yalnız açıklık düşer); koyu temanın değerleri
// DEĞİŞMEDİ. "≥ 4.5" başlıklı satırlar KAPIDIR; "ölçüm kaydı" başlıklı satırlar
// ölçümü belgeler ve kapı DEĞİLDİR.
describe('G113 §3.2 — AA düzeltmeleri', () => {
  it('açık: natural-sage / natural-surface-raised (beyaz kart) ≥ 4.5:1 (4.60)', () => {
    const oran = kontrastOrani(tokenHex(temaBlogu, 'natural-sage'), tokenHex(temaBlogu, 'natural-surface-raised'));
    expect(oran).toBeGreaterThanOrEqual(4.5);
    expect(oran).toBeCloseTo(4.6, 1);
  });

  // KAYIT (kapı değil): nane zeminde (natural-surface) natural-sage 4.35:1 verir.
  // Nane üstünde METİN natural-accent kullanılır (D7, 5.18:1); bu kuralı
  // design-guard (T6) zorlar, ölçüm burada belgelenir.
  it('açık: natural-sage / natural-surface — ölçüm kaydı 4.35:1 (kapı değil; nane üstünde metin natural-accent, D7)', () => {
    const oran = kontrastOrani(tokenHex(temaBlogu, 'natural-sage'), tokenHex(temaBlogu, 'natural-surface'));
    expect(oran).toBeCloseTo(4.35, 1);
  });

  it('açık: semantic-danger / natural-surface-raised (beyaz kart) ≥ 4.5:1 (5.62)', () => {
    const oran = kontrastOrani(tokenHex(temaBlogu, 'semantic-danger'), tokenHex(temaBlogu, 'natural-surface-raised'));
    expect(oran).toBeGreaterThanOrEqual(4.5);
    expect(oran).toBeCloseTo(5.62, 1);
  });

  it('semantic-danger-solid / natural-on-accent (beyaz etiket) ≥ 4.5:1 (5.62)', () => {
    const oran = kontrastOrani(tokenHex(temaBlogu, 'semantic-danger-solid'), tokenHex(temaBlogu, 'natural-on-accent'));
    expect(oran).toBeGreaterThanOrEqual(4.5);
    expect(oran).toBeCloseTo(5.62, 1);
  });

  it('açık: class-2 / natural-surface-raised (beyaz kart) ≥ 4.5:1 (7.09)', () => {
    const oran = kontrastOrani(tokenHex(temaBlogu, 'class-2'), tokenHex(temaBlogu, 'natural-surface-raised'));
    expect(oran).toBeGreaterThanOrEqual(4.5);
    expect(oran).toBeCloseTo(7.09, 1);
  });

  // Aktif menü öğesinin sol çubuğu (sidebar-foreground) sidebar zemininde 3:1
  // arayüz eşiğinin çok üstündedir (T2); aktif zemin ayrımı (1.26) çubuğa bağlıdır.
  it('açık: sidebar-foreground / sidebar ≥ 4.5:1 (4.60 — aktif öğe sol çubuğu)', () => {
    const oran = kontrastOrani(tokenHex(temaBlogu, 'sidebar-foreground'), tokenHex(temaBlogu, 'sidebar'));
    expect(oran).toBeGreaterThanOrEqual(4.5);
    expect(oran).toBeCloseTo(4.6, 1);
  });

  it('açık: sidebar-item-active / sidebar — ölçüm kaydı 1.26 (kapı değil; çubuk kuralına bağlı, T2)', () => {
    const oran = kontrastOrani(tokenHex(temaBlogu, 'sidebar-item-active'), tokenHex(temaBlogu, 'sidebar'));
    expect(oran).toBeCloseTo(1.26, 1);
  });

  // C05 — placeholder natural-text-secondary + opacity 1: beyaz kartta 8.04:1
  // (eski natural-text-muted + opacity .9 → 4.34:1, AA-altı).
  it('açık: natural-text-secondary / natural-surface-raised ≥ 4.5:1 (8.04 — placeholder) ve ::placeholder opacity: 1', () => {
    const oran = kontrastOrani(
      tokenHex(temaBlogu, 'natural-text-secondary'),
      tokenHex(temaBlogu, 'natural-surface-raised'),
    );
    expect(oran).toBeGreaterThanOrEqual(4.5);
    expect(oran).toBeCloseTo(8.04, 1);
    const placeholder = /::placeholder\s*\{([^}]*)\}/.exec(css);
    expect(placeholder).not.toBeNull();
    expect(placeholder![1]).toMatch(/color:\s*var\(--color-natural-text-secondary\)/);
    expect(placeholder![1]).toMatch(/opacity:\s*1;/);
  });

  it('koyu: sidebar-hover / sidebar — ölçüm kaydı 1.22 (D16 kayıt; kapı değil, hover dekoratif zemin)', () => {
    const oran = kontrastOrani(tokenHex(koyuBlok, 'sidebar-hover'), tokenHex(koyuBlok, 'sidebar'));
    expect(oran).toBeCloseTo(1.22, 1);
  });

  // D18 — warning (#BF360C) ile yeni danger göreli parlaklıkta AYNI: renk tek
  // başına durumları ayırt etmez, ikon ve metin birlikte taşınır.
  it('açık: semantic-warning / semantic-danger — ölçüm kaydı ≈ 1.00 (D18 ikon — renk tek başına ayırt etmez)', () => {
    const oran = kontrastOrani(tokenHex(temaBlogu, 'semantic-warning'), tokenHex(temaBlogu, 'semantic-danger'));
    expect(oran).toBeCloseTo(1.0, 1);
  });
});

// G113 §3.6 (S5) — bileşim çiftleri: saydam katmanlı yüzeylerin GERÇEK
// (alfa-karışımlı) zemini üstündeki metin kontrastı. design-guard S5 deseni
// (aynı satırda text-X + bg-X/N) ölçülemez hâli yasaklar; çözüm opak zemin
// (sidebar-item-active) ya da metin natural-accent. Tema-BAĞIMSIZ token'lar
// (natural-on-accent, natural-overlay) koyu blokta TANIMSIZDIR — koyu
// ölçümde de açık bloktan okunur. Başlıktaki değerler "açık · koyu".
describe('G113 §3.6 — bileşim çiftleri (S5)', () => {
  const overlay = tokenHex(temaBlogu, 'natural-overlay');
  const onAccent = tokenHex(temaBlogu, 'natural-on-accent');
  const blokOf = (tema: 'açık' | 'koyu'): string => (tema === 'açık' ? temaBlogu : koyuBlok);

  it.each([
    ['açık', 5.79],
    ['koyu', 12.28],
  ] as const)(
    'sidebar-foreground / sidebar-item-active — %s ≥ 4.5:1 (%s; tema düğmesi, profil kartı, giriş kartı)',
    (tema, beklenen) => {
      const b = blokOf(tema);
      const oran = kontrastOrani(tokenHex(b, 'sidebar-foreground'), tokenHex(b, 'sidebar-item-active'));
      expect(oran).toBeGreaterThanOrEqual(4.5);
      expect(oran).toBeCloseTo(beklenen, 1);
    },
  );

  it.each([
    ['açık', 5.83],
    ['koyu', 10.69],
  ] as const)(
    'natural-gold / overlay 0.70 plakası (sidebar zemininde) — %s ≥ 4.5:1 (%s; giriş yıl etiketi)',
    (tema, beklenen) => {
      const b = blokOf(tema);
      const plaka = karisim(overlay, tokenHex(b, 'sidebar'), 0.7);
      const oran = kontrastOrani(tokenHex(b, 'natural-gold'), plaka);
      expect(oran).toBeGreaterThanOrEqual(4.5);
      expect(oran).toBeCloseTo(beklenen, 1);
    },
  );

  // Adım numarası plakası, T2'de sidebar-item-active olan kartın ÜSTÜNDEDİR.
  it.each([
    ['açık', 6.14],
    ['koyu', 9.85],
  ] as const)(
    'natural-gold / overlay 0.70 plakası (sidebar-item-active kartında) — %s ≥ 4.5:1 (%s; giriş adım numarası)',
    (tema, beklenen) => {
      const b = blokOf(tema);
      const plaka = karisim(overlay, tokenHex(b, 'sidebar-item-active'), 0.7);
      const oran = kontrastOrani(tokenHex(b, 'natural-gold'), plaka);
      expect(oran).toBeGreaterThanOrEqual(4.5);
      expect(oran).toBeCloseTo(beklenen, 1);
    },
  );

  it.each([
    ['açık', 13.94],
    ['koyu', 17.06],
  ] as const)(
    'sidebar-foreground / overlay 0.70 plakası (sidebar zemininde) — %s ≥ 4.5:1 (%s; giriş çipi)',
    (tema, beklenen) => {
      const b = blokOf(tema);
      const plaka = karisim(overlay, tokenHex(b, 'sidebar'), 0.7);
      const oran = kontrastOrani(tokenHex(b, 'sidebar-foreground'), plaka);
      expect(oran).toBeGreaterThanOrEqual(4.5);
      expect(oran).toBeCloseTo(beklenen, 1);
    },
  );

  it.each([
    ['açık', 4.81],
    ['koyu', 5.36],
  ] as const)(
    'natural-accent / sage 0.10 kompoziti (natural-surface-raised üstünde) — %s ≥ 4.5:1 (%s; sage/10 çipleri)',
    (tema, beklenen) => {
      const b = blokOf(tema);
      const zemin = karisim(tokenHex(b, 'natural-sage'), tokenHex(b, 'natural-surface-raised'), 0.1);
      const oran = kontrastOrani(tokenHex(b, 'natural-accent'), zemin);
      expect(oran).toBeGreaterThanOrEqual(4.5);
      expect(oran).toBeCloseTo(beklenen, 1);
    },
  );

  it.each([
    ['açık', 4.6],
    ['koyu', 8.62],
  ] as const)(
    'natural-surface-raised / natural-sage — %s ≥ 4.5:1 (%s)',
    (tema, beklenen) => {
      const b = blokOf(tema);
      const oran = kontrastOrani(tokenHex(b, 'natural-surface-raised'), tokenHex(b, 'natural-sage'));
      expect(oran).toBeGreaterThanOrEqual(4.5);
      expect(oran).toBeCloseTo(beklenen, 1);
    },
  );

  it.each([
    ['açık', 5.18],
    ['koyu', 7.3],
  ] as const)(
    'natural-accent / natural-surface — %s ≥ 4.5:1 (%s)',
    (tema, beklenen) => {
      const b = blokOf(tema);
      const oran = kontrastOrani(tokenHex(b, 'natural-accent'), tokenHex(b, 'natural-surface'));
      expect(oran).toBeGreaterThanOrEqual(4.5);
      expect(oran).toBeCloseTo(beklenen, 1);
    },
  );

  // Veli Bugün h1: metin iki temada BEYAZ (natural-on-accent, tema-bağımsız);
  // plaka overlay 0.55, sage üstünde.
  it.each([
    ['açık', 11.09],
    ['koyu', 6.79],
  ] as const)(
    'natural-on-accent / overlay 0.55 plakası (natural-sage üstünde) — %s ≥ 4.5:1 (%s)',
    (tema, beklenen) => {
      const b = blokOf(tema);
      const plaka = karisim(overlay, tokenHex(b, 'natural-sage'), 0.55);
      const oran = kontrastOrani(onAccent, plaka);
      expect(oran).toBeGreaterThanOrEqual(4.5);
      expect(oran).toBeCloseTo(beklenen, 1);
    },
  );

  // Vurgu ailelerinin opak çiftleri (P16 KP01): metin / -bg zemin (kategori ve
  // kimlik etiketleri). accent-orange açık temada 4.52 ile AA sınırındadır —
  // accent-orange ailesine dokunan her değişiklik bu kapıya takılır.
  it.each([
    ['accent-purple', 5.92, 8.48],
    ['accent-orange', 4.52, 9.28],
    ['accent-blue', 5.49, 8.15],
    ['accent-pink', 5.14, 8.29],
  ] as const)('vurgu ailesi %s: metin / -bg zemin ≥ 4.5:1 (açık %s · koyu %s)', (aile, acik, koyu) => {
    for (const [tema, beklenen] of [
      ['açık', acik],
      ['koyu', koyu],
    ] as const) {
      const b = blokOf(tema);
      const oran = kontrastOrani(tokenHex(b, aile), tokenHex(b, `${aile}-bg`));
      expect(oran).toBeGreaterThanOrEqual(4.5);
      expect(oran).toBeCloseTo(beklenen, 1);
    }
  });
});
