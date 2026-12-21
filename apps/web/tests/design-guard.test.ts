// apps/web/tests/design-guard.test.ts
// teknik-mimari.md §9.5 — 1. günden src/** genelinde. Eski uygulamanın
// V3-sonu guard'ından uyarlandı; greenfield olduğundan başlangıç allowlist'i
// yalnız showcase token-döküm istisnasını içerir.
import { describe, it, expect } from 'vitest';

const ALL_SOURCES = import.meta.glob('/src/**/*.{ts,tsx}', {
  query: '?raw', import: 'default', eager: true,
}) as Record<string, string>;
const ALL_FILES: string[] = Object.keys(ALL_SOURCES);

const RAW_HEX = /#[0-9a-fA-F]{6}\b/;
const ARBITRARY_PX = /\[[0-9]+px\]/;
const DARK_PREFIX = /(?<![a-zA-Z0-9-])dark:/;
const RAW_COLOR_FAMILY =
  /(?:text|bg|border|ring|fill|stroke)-(?:red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|slate|gray|zinc|neutral|stone)-[0-9]/;
const BG_WHITE = /bg-white(?![a-z-])/;
const BANNED_WEIGHT = /font-(?:black|extrabold)/;
const BANNED_TRACKING = /tracking-wide(?:r)?(?![a-z-])/;
const CAPTION_BOLD_LINE = (src: string): boolean =>
  src.split('\n').some((l) => l.includes('text-caption') && l.includes('font-bold'));
// G113 §3.6 S5 — bileşim kontrastı ÖLÇÜLEMEZ desen: AYNI satırda bir token'ın
// METİN rengi ile AYNI token'ın SAYDAM zemini (bg-<token>/N). Gerçek zemin
// alttaki yüzeyin alfa-karışımıdır; AA sessizce düşer (P16: tema düğmesi 3.89,
// sage/10 çipi). Çözüm: opak zemin (sidebar-item-active) ya da metin
// natural-accent. Desen src/** ham kaynak metnine yorumlar DAHİL uygulanır;
// kontrast kapısı kontrast.test.ts "G113 §3.6".
const S5_SIDEBAR =
  /text-sidebar-foreground[^\n]*bg-sidebar-foreground\/\d|bg-sidebar-foreground\/\d[^\n]*text-sidebar-foreground/;
const S5_SAGE =
  /text-natural-sage[^\n]*bg-natural-sage\/\d|bg-natural-sage\/\d[^\n]*text-natural-sage/;
// G113 §3.6 C06 — görünüm alanına sabitlenmiş yükseklik yaması (`max-h-[70vh]`
// biçimi) yasak: diyalog içeriğinin kaydırması DialogBody'dedir (Dialog v2,
// `max-h-diyalog-azami`); keyfi vh ölçüsü iç içe kaydırma ve dar ekranda taşma
// üretiyordu. Desen src/** ham kaynak metnine yorumlar DAHİL uygulanır (S5 kuralı
// gibi). Adlandırılmış token'lar (`max-h-lightbox`) ve Radix'in kullanılabilir-
// yükseklik sınıfı (`max-h-[min(…,var(--radix-…-available-height))]`) yakalanmaz.
const VH_YAMASI = /max-h-\[[^\]]*vh\]/;

/** Dosya+desen bazlı, gerekçeli istisnalar (§9.5). */
const ALLOWLIST: { file: string; rule: RegExp; allowed: RegExp; reason: string }[] = [
  {
    // Showcase token dökümü hex DEĞERLERİNİ metin olarak listeler (stil değil).
    file: '/src/routes/dev/showcase/tokens-section.tsx',
    rule: RAW_HEX,
    allowed: /#[0-9a-fA-F]{6}\b/,
    reason: 'Token tablosu hex değerlerini görüntüler; className içinde stil olarak kullanılmaz.',
  },
];

function violates(file: string, src: string, rule: RegExp): boolean {
  if (!rule.test(src)) return false;
  const entry = ALLOWLIST.find((e) => e.file === file && e.rule.source === rule.source);
  if (!entry) return true;
  const residue = src.replace(new RegExp(entry.allowed.source, 'g'), '');
  return rule.test(residue);
}

describe('design-guard (§9.5 — src/** tam tarama)', () => {
  const cases: [string, RegExp][] = [
    ['ham hex yok', RAW_HEX],
    ['rastgele px ölçüsü yok', ARBITRARY_PX],
    ['dark: yok (token tabanlı iki tema — bileşende yasak)', DARK_PREFIX],
    ['ham Tailwind renk ailesi yok', RAW_COLOR_FAMILY],
    ['bg-white yok (natural-surface-raised kullan)', BG_WHITE],
    ['font-black/extrabold yok', BANNED_WEIGHT],
    ['tracking-wide(r) yok', BANNED_TRACKING],
    ['S5: text-sidebar-foreground + bg-sidebar-foreground/N aynı satırda', S5_SIDEBAR],
    ['S5: text-natural-sage + bg-natural-sage/N aynı satırda', S5_SAGE],
    ['C06: max-h-[..vh] yaması', VH_YAMASI],
  ];
  for (const [name, rule] of cases) {
    it(name, () => {
      const violations = ALL_FILES.filter((f) => violates(f, ALL_SOURCES[f], rule));
      expect(violations).toEqual([]);
    });
  }

  it('caption + font-bold birlikte yok (§9.2)', () => {
    const violations = ALL_FILES.filter((f) => CAPTION_BOLD_LINE(ALL_SOURCES[f]));
    expect(violations).toEqual([]);
  });

  // Aşama 16 Dalga 0 Görev 6 — İlkadım'ın dokunmatik hedef (44px) ve rozet
  // (18px) ölçüleri G3'te ARBITRARY_PX'e takılmasın diye `--spacing-touch`/
  // `--spacing-badge` token'larına taşındı (app.css). Bu test o taşımanın
  // KALICI kaldığını doğrular — regresyon olursa ARBITRARY_PX kuralı zaten
  // yakalar, ama bu test niyeti isimlendirir.
  it('dokunmatik hedef ve rozet ölçüleri token ile yazılır (rastgele px yok)', () => {
    const sidebar = ALL_SOURCES['/src/components/layout/sidebar.tsx'];
    expect(sidebar).not.toMatch(/\[44px\]/);
    const badge = ALL_SOURCES['/src/components/layout/sidebar-badge.tsx'];
    expect(badge).not.toMatch(/\[18px\]/);
  });

  it('guard mekanizması gerçekten yakalar (öz-test)', () => {
    expect(RAW_HEX.test('className="text-[#059669]"')).toBe(true);
    expect(ARBITRARY_PX.test('className="w-[347px]"')).toBe(true);
    expect(ARBITRARY_PX.test('className="w-12"')).toBe(false);
    expect(DARK_PREFIX.test('className="dark:bg-black"')).toBe(true);
    expect(DARK_PREFIX.test('const x = "isDark:"')).toBe(false);
    expect(RAW_COLOR_FAMILY.test('bg-emerald-600')).toBe(true);
    expect(RAW_COLOR_FAMILY.test('bg-natural-sage')).toBe(false);
    expect(RAW_COLOR_FAMILY.test('text-class-3')).toBe(false);
    expect(BG_WHITE.test('bg-white/80')).toBe(true);
    expect(BG_WHITE.test('bg-natural-surface-raised')).toBe(false);
    expect(BANNED_TRACKING.test('tracking-widest')).toBe(false);
    expect(CAPTION_BOLD_LINE('className="text-caption font-bold"')).toBe(true);
    expect(CAPTION_BOLD_LINE('className="text-caption font-semibold"')).toBe(false);
  });

  // S5 öz-test: iki sınıf AYNI satırdaysa yakalanır (sıra fark etmez); ayrı
  // satırlardaysa ya da zemin başka bir token'sa yakalanmaz.
  it('S5 öz-test: aynı satırdaki saydam zemin yakalanır, ayrı satır ya da başka zemin yakalanmaz', () => {
    expect(S5_SIDEBAR.test('className="bg-sidebar-foreground/10 text-sidebar-foreground"')).toBe(true);
    expect(S5_SAGE.test('className="text-natural-sage bg-natural-sage/10"')).toBe(true);
    expect(
      S5_SIDEBAR.test('className="bg-sidebar-item-active text-sidebar-foreground border-sidebar-foreground/10"'),
    ).toBe(false);
    expect(S5_SAGE.test('<span className="bg-natural-sage/10">' + '\n' + '<span className="text-natural-sage">')).toBe(
      false,
    );
  });

  // C06 öz-test: keyfi vh yaması yakalanır (sınıf dizesinde de, yorum metninde de);
  // adlandırılmış token'lar ve Radix'in `max-h-[min(…)]` sınıfı yakalanmaz.
  it('C06 öz-test: max-h-[..vh] yakalanır; token ve Radix kullanılabilir-yükseklik sınıfı yakalanmaz', () => {
    expect(VH_YAMASI.test('className="flex max-h-[70vh] flex-col"')).toBe(true);
    expect(VH_YAMASI.test('max-h-[45vh]')).toBe(true);
    expect(VH_YAMASI.test('max-h-diyalog-azami')).toBe(false);
    expect(VH_YAMASI.test('max-h-lightbox')).toBe(false);
    expect(VH_YAMASI.test('max-h-[min(24rem,var(--radix-select-content-available-height))]')).toBe(false);
  });
});

// G56 Dalga 2 — ham etkileşim öğesi bekçisi (docs/audit/42 §8): src/** içinde
// `<button`/`<input` yalnız components/ui/ altında ya da gerekçeli istisnada.
const RAW_BUTTON = /<button\b/;
const RAW_INPUT = /<input\b/;
const HAM_ETKILESIM_ISTISNALARI: { file: string; reason: string }[] = [
  { file: '/src/components/layout/public-tema-dugmesi.tsx', reason: 'Tema düğmesi — ikon-only, Button cva dışı (mevcut)' },
  { file: '/src/components/layout/sidebar.tsx', reason: 'Kategori toggle (İlkadım klonu, §9.7)' },
  { file: '/src/components/layout/theme-toggle.tsx', reason: 'Tema düğmesi (mevcut)' },
  { file: '/src/features/announcements/components/sablon-kutuphanesi.tsx', reason: 'Şablon kartı seçim yüzeyi (mevcut)' },
  { file: '/src/features/bulletins/components/bulten-foto-bolumu.tsx', reason: 'Foto kaldır (mevcut)' },
  { file: '/src/features/settings/components/settings-shell.tsx', reason: 'Bölüm listesi (G55)' },
];
function hamIhlal(rule: RegExp): string[] {
  return ALL_FILES.filter((f) => {
    if (f.startsWith('/src/components/ui/')) return false;
    if (HAM_ETKILESIM_ISTISNALARI.some((e) => e.file === f)) return false;
    // Yorumlardaki anmalar sayılmaz: blok yorumlar ({/* */} dahil) + satır yorumları sökülür.
    const kod = ALL_SOURCES[f].replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    return rule.test(kod);
  });
}
describe('ham etkileşim öğesi bekçisi (G56 — §9.4 "yalnız components/ui")', () => {
  it('ham <button> yok', () => { expect(hamIhlal(RAW_BUTTON)).toEqual([]); });
  it('ham <input> yok', () => { expect(hamIhlal(RAW_INPUT)).toEqual([]); });
  it('istisna listesi bayat değil (her istisna hâlâ ham öğe içeriyor)', () => {
    const bayat = HAM_ETKILESIM_ISTISNALARI.filter((e) => {
      const src = ALL_SOURCES[e.file];
      return !src || !(RAW_BUTTON.test(src) || RAW_INPUT.test(src));
    });
    expect(bayat).toEqual([]);
  });
});

// G93-E — ortak yazdırma katmanı: PageHeader artık koşulsuz `print:hidden`
// TAŞIMAZ (eski G19 Görev 3 sözleşmesi) — kök `data-print-baslik` taşır;
// `styles/print.css`teki `body:has([data-print-area]) [data-print-baslik]`
// kuralı başlığı YALNIZ bir yazdırma alanı mount'luyken gizler, düz Ctrl+P'de
// (hiçbir `data-print-area` yokken) sayfa başlığı BASILIR. `actions`
// sarmalayıcısı (araç/eylem düğmeleri) her zaman `data-print-hidden` taşır.
// Kaynak-metin tarama kalıbı, yukarıdaki describe ile aynı `ALL_SOURCES`
// haritasını kullanır.
describe('yazdirma katmani (G93-E — PageHeader data-print-baslik)', () => {
  it('PageHeader kökü data-print-baslik taşır ve print:hidden İÇERMEZ', () => {
    const src = ALL_SOURCES['/src/components/ui/page-header.tsx'];
    const rootBlock = src.match(/<div\s+ref=\{ref\}[\s\S]*?\{\.\.\.props\}/)?.[0] ?? '';
    expect(rootBlock).toContain('data-print-baslik');
    const rootClassMatch = src.match(/className=\{cn\(\s*'([^']*)'/);
    expect(rootClassMatch?.[1]).not.toContain('print:hidden');
  });

  it('PageHeader actions sarmalayıcısı data-print-hidden taşır', () => {
    const src = ALL_SOURCES['/src/components/ui/page-header.tsx'];
    const actionsBlock = src.match(/\{actions \? \(?<div[\s\S]*?<\/div>/)?.[0] ?? '';
    expect(actionsBlock).toContain('data-print-hidden');
  });

  // G19 Görev 4 — DialogContent hiçbir print-area'nın içinde render
  // edilmez (modal-içi yazdırma tüketicileri data-print-area'yı Dialog'un
  // DIŞINA, body'ye kardeş render eder); panel kendisi asla basılmamalı (A3).
  it('DialogContent kök sınıfı print:hidden içerir (A3 — modal panel çıktıya karışmasın)', () => {
    const src = ALL_SOURCES['/src/components/ui/dialog.tsx'];
    const contentBlock = src.match(/<DialogPrimitive\.Content[\s\S]*?\{\.\.\.props\}/)?.[0] ?? '';
    expect(contentBlock).toContain('print:hidden');
  });
});

describe('components/ui yön bekçisi (§9.4 md.3 — ui, features/ ithal etmez)', () => {
  it("components/ui/* hiçbir dosyası '../../features/' ithal etmez", () => {
    const ihlal = ALL_FILES.filter(
      (f) => f.startsWith('/src/components/ui/') && /from\s+['"]\.\.\/\.\.\/features\//.test(ALL_SOURCES[f]),
    );
    expect(ihlal).toEqual([]);
  });
});

// ─── G113 Dalga 1 · T6 — dört yeni bekçi (plan docs/superpowers/plans/2026-10-20-g113-dalga1-temel.md, Task 6) ───
// Her biri AYRI describe: kendi dosya kümesi, kendi izin listesi, kör tarama sigortası ve bayatlık testi vardır;
// yukarıdaki `cases` dizisine EKLENMEZ. Desenler ham kaynak metnine YORUMLAR DAHİL uygulanır (S5 / C06 kuralları
// gibi). İzin listeleri sonraki dalgalarda yalnız DARALIR, genişletilmez; yeni bir dosya kendiliğinden izin almaz
// (açık yol — önek ya da glob YOK). Showcase (`routes/dev`) bu dört kuralın dışındadır.
type IzinKaydi = { file: string; reason: string };
const DEV_ONEKI = '/src/routes/dev/';
const dosyaKumesi = (): string[] => ALL_FILES.filter((f) => !f.startsWith(DEV_ONEKI));

// md.14 — büyük harf dönüşümü ve geniş harf aralığı sınıfları yalnız izin listesinde: marka adı, kategori başlığı,
// mühür, yazdırma ve resmî belge yüzeylerinde kimliğin parçasıdır; ekran başlıklarında okunabilirliği düşürür.
const BUYUK_HARF = /\buppercase\b|tracking-widest/;
const UPPERCASE_IZIN: IzinKaydi[] = [
  { file: '/src/components/brand/Logo.tsx', reason: 'Marka adı (logo yazısı).' },
  { file: '/src/components/layout/sidebar.tsx', reason: 'Marka satırı ve kategori başlıkları.' },
  { file: '/src/components/ui/muhur-rozet.tsx', reason: 'Mühür rozeti.' },
  { file: '/src/components/ui/yazdirma-anteti.tsx', reason: 'Yazdırma anteti.' },
  { file: '/src/features/announcements/components/yazdir-onizleme.tsx', reason: 'Yazdırma önizlemesi (pano varyantı).' },
  { file: '/src/features/official-letter/components/belge-govde.tsx', reason: 'Resmî belge.' },
  { file: '/src/features/official-letter/components/resmi-yazi-modal.tsx', reason: 'Resmî belge.' },
  { file: '/src/features/registration-forms/components/ek1-form.tsx', reason: 'Resmî belge (kayıt formu).' },
  { file: '/src/features/registration-forms/components/form-sayfasi.tsx', reason: 'Resmî belge (kayıt formu).' },
  { file: '/src/features/registration-forms/components/veli-sozlesmesi.tsx', reason: 'Resmî belge (kayıt formu).' },
];

describe('md.14 büyük harf bekçisi (izin listesi dışında uppercase ve tracking-widest yok)', () => {
  it('izin listesi dışındaki hiçbir dosyada uppercase ya da tracking-widest yok', () => {
    // Kör-tarama sigortası: küme boşalırsa aşağıdaki "ihlal yok" iddiası sahte yeşil olurdu.
    expect(dosyaKumesi().length).toBeGreaterThan(500);
    const izinli = new Set(UPPERCASE_IZIN.map((e) => e.file));
    const ihlal = dosyaKumesi().filter((f) => !izinli.has(f) && BUYUK_HARF.test(ALL_SOURCES[f]));
    expect(ihlal).toEqual([]);
  });

  it('izin listesi bayat değil: her kayıt kaynakta var ve deseni hâlâ içeriyor', () => {
    const bayat = UPPERCASE_IZIN.filter((e) => !ALL_SOURCES[e.file] || !BUYUK_HARF.test(ALL_SOURCES[e.file]));
    expect(bayat.map((e) => e.file)).toEqual([]);
  });

  it('izin listesi büyümez: en çok 22 açık yol, tekrarsız, her kaydın gerekçesi var', () => {
    expect(UPPERCASE_IZIN.length).toBeLessThanOrEqual(22);
    expect(new Set(UPPERCASE_IZIN.map((e) => e.file)).size).toBe(UPPERCASE_IZIN.length);
    expect(UPPERCASE_IZIN.filter((e) => e.reason.trim() === '')).toEqual([]);
  });

  it('md.14 öz-test: uppercase ve tracking-widest yakalanır; normal-case, tracking-wide ve benzer adlar yakalanmaz', () => {
    expect(BUYUK_HARF.test('className="text-caption uppercase"')).toBe(true);
    expect(BUYUK_HARF.test('className="text-caption tracking-widest"')).toBe(true);
    expect(BUYUK_HARF.test('className="normal-case"')).toBe(false);
    expect(BUYUK_HARF.test('className="tracking-wide"')).toBe(false);
    expect(BUYUK_HARF.test('const uppercaseHarf = 1;')).toBe(false);
  });
});

// Y3 — çok sözcüklü BÜYÜK HARF ekran etiketi (`'GENEL EVRAK UYUM ORANI'`) features/**/messages.ts dosyalarına yazılmaz:
// etiket cümle biçiminde yazılır. Resmî belge başlıkları ve iki KPI sözlüğü (sağlık, evrak — ikinci dalgada küçük
// harfe iner) izinlidir. Metinler bu görevde DEĞİŞMEZ; bu yalnız bir sayaç bekçisidir.
const MESSAGES_BUYUK_HARF = /'[A-ZÇĞİÖŞÜ]{3,}( [A-ZÇĞİÖŞÜ&/]{2,}){1,}'/;
const FEATURE_MESSAGES = /^\/src\/features\/.+\/messages\.ts$/;
const KPI_GEREKCESI = 'KPI etiketleri — ikinci dalgada küçük harfe iner, kayıt o dalgada silinir.';
const MESSAGES_BUYUK_HARF_IZIN: IzinKaydi[] = [
  { file: '/src/features/official-letter/messages.ts', reason: 'Resmî belge başlıkları büyük harfle yazılır.' },
  { file: '/src/features/registration-forms/messages.ts', reason: 'Resmî belge (kayıt formu) başlıkları büyük harfle yazılır.' },
  { file: '/src/features/health/messages.ts', reason: KPI_GEREKCESI },
  { file: '/src/features/documents/messages.ts', reason: KPI_GEREKCESI },
];

describe('Y3 messages.ts bekçisi (çok sözcüklü BÜYÜK HARF etiket yalnız izinli dosyalarda)', () => {
  const mesajDosyalari = (): string[] => ALL_FILES.filter((f) => FEATURE_MESSAGES.test(f));

  it('izin listesi dışındaki features messages dosyalarında çok sözcüklü BÜYÜK HARF etiket yok', () => {
    // Kör-tarama sigortası: bugün 40 dosya (Y3-2b: destek, destek oturumu ve platform duyurusu
    // sözlükleri silindi; Y3-3: ön kayıt sözlüğü silindi, 48 → 47; Y3-4b: ikinci adım giriş
    // sözlüğü silindi, 47 → 46; Y3-5a: yazı taslağı sözlüğü silindi, 46 → 45; Y3-6: ortak süre
    // metni sözlüğü silindi, 45 → 44; Y4-9a: mesajlar ve gelişim sözlükleri silindi, 44 → 42;
    // Y4-9c: personel daveti sözlüğü silindi, 42 → 41; Y4-11a: teacher-portal sözlüğü bülten ve galeri
    // sözlüklerine bölündü, 41 → 40); glob boşalırsa "ihlal yok" iddiası anlamsız kalırdı.
    expect(mesajDosyalari().length).toBeGreaterThanOrEqual(40);
    const izinli = new Set(MESSAGES_BUYUK_HARF_IZIN.map((e) => e.file));
    const ihlal = mesajDosyalari().filter((f) => !izinli.has(f) && MESSAGES_BUYUK_HARF.test(ALL_SOURCES[f]));
    expect(ihlal).toEqual([]);
  });

  it('izin listesi bayat değil: her kayıt kaynakta var ve deseni hâlâ içeriyor', () => {
    const bayat = MESSAGES_BUYUK_HARF_IZIN.filter(
      (e) => !ALL_SOURCES[e.file] || !MESSAGES_BUYUK_HARF.test(ALL_SOURCES[e.file]),
    );
    expect(bayat.map((e) => e.file)).toEqual([]);
  });

  it('izin listesi büyümez: en çok 4 açık yol, tekrarsız, her kaydın gerekçesi var', () => {
    expect(MESSAGES_BUYUK_HARF_IZIN.length).toBeLessThanOrEqual(4);
    expect(new Set(MESSAGES_BUYUK_HARF_IZIN.map((e) => e.file)).size).toBe(MESSAGES_BUYUK_HARF_IZIN.length);
    expect(MESSAGES_BUYUK_HARF_IZIN.filter((e) => e.reason.trim() === '')).toEqual([]);
  });

  it('Y3 öz-test: büyük harfli çok sözcüklü etiket yakalanır; cümle biçimi, tek sözcük ve kısaltma yakalanmaz', () => {
    expect(MESSAGES_BUYUK_HARF.test("oran: 'GENEL EVRAK UYUM ORANI',")).toBe(true);
    expect(MESSAGES_BUYUK_HARF.test("oran: 'Genel Durum',")).toBe(false);
    expect(MESSAGES_BUYUK_HARF.test("oran: 'KVKK',")).toBe(false);
    expect(MESSAGES_BUYUK_HARF.test("oran: 'Kayıt ve Kura',")).toBe(false);
  });
});

// SAGE_METIN — `text-natural-sage` beyaz kart (`surface-raised`) üstünde 4,60 oranıyla AA'yı geçer; nane zeminde
// (`natural-surface`, 4,35) geçmez. Metin rengi olarak yalnız aşağıdaki dosyalarda kullanılır; her satırın ata zemini
// Read ile doğrulanmış beyaz karttır. Başka her yerde metin rengi `text-natural-accent`tir. Dekoratif ikon
// (`aria-hidden`) ve saydam zeminli işaretler (`bg-natural-sage/N`, S5 kuralı) bu kuralın konusu değildir.
// Ölçü satır bazlıdır.
const SAGE_METIN_ZEMIN = 'beyaz kart (surface-raised) üstünde 4,60 AA';
const SAGE_METIN_IZIN: IzinKaydi[] = [
  {
    file: '/src/features/announcements/components/yazdir-onizleme.tsx',
    reason: `${SAGE_METIN_ZEMIN} — ata: Card (yazdırma önizleme kartı).`,
  },
  {
    file: '/src/features/documents/components/evrak-ozet.tsx',
    reason: `${SAGE_METIN_ZEMIN} — ata: Card (uyum oranı kartı).`,
  },
  {
    file: '/src/features/staff-members/components/personel-listesi.tsx',
    reason: `${SAGE_METIN_ZEMIN} — ata: Card (personel listesi, vardiya başlığı).`,
  },
  {
    file: '/src/features/medication/components/ilac-kayitlari.tsx',
    reason: `${SAGE_METIN_ZEMIN} — ata: kayıt satırının kendi zemini (surface-raised).`,
  },
  {
    file: '/src/features/transport/components/guzergah-listesi.tsx',
    reason: `${SAGE_METIN_ZEMIN} — ata: Card (güzergah listesi, atama paneli).`,
  },
];
const sageMetinSatiri = (satir: string): boolean =>
  satir.includes('text-natural-sage') && !satir.includes('aria-hidden') && !satir.includes('bg-natural-sage/');
const sageMetinSatirlari = (src: string): string[] => src.split('\n').filter(sageMetinSatiri);

describe('SAGE_METIN bekçisi (text-natural-sage düz metin yalnız beyaz kart üstünde)', () => {
  it('izin listesi dışında text-natural-sage taşıyan düz metin satırı yok', () => {
    expect(dosyaKumesi().length).toBeGreaterThan(500);
    const izinli = new Set(SAGE_METIN_IZIN.map((e) => e.file));
    const ihlal = dosyaKumesi()
      .filter((f) => !izinli.has(f))
      .flatMap((f) => sageMetinSatirlari(ALL_SOURCES[f]).map((satir) => `${f}: ${satir.trim()}`));
    expect(ihlal).toEqual([]);
  });

  it('izin listesi bayat değil: her kayıt kaynakta var ve en az bir düz metin satırı içeriyor', () => {
    const bayat = SAGE_METIN_IZIN.filter(
      (e) => !ALL_SOURCES[e.file] || sageMetinSatirlari(ALL_SOURCES[e.file]).length === 0,
    );
    expect(bayat.map((e) => e.file)).toEqual([]);
  });

  it('izin listesi büyümez: en çok 6 açık yol, tekrarsız, her kaydın gerekçesi beyaz kart', () => {
    expect(SAGE_METIN_IZIN.length).toBeLessThanOrEqual(6);
    expect(new Set(SAGE_METIN_IZIN.map((e) => e.file)).size).toBe(SAGE_METIN_IZIN.length);
    expect(SAGE_METIN_IZIN.filter((e) => !e.reason.startsWith(SAGE_METIN_ZEMIN))).toEqual([]);
  });

  it('SAGE_METIN öz-test: düz metin satırı yakalanır; aria-hidden ikon ve saydam zeminli işaret yakalanmaz', () => {
    expect(sageMetinSatiri('<span className="text-natural-sage">Ödendi</span>')).toBe(true);
    expect(sageMetinSatiri('<Users size={16} aria-hidden className="text-natural-sage" />')).toBe(false);
    expect(sageMetinSatiri('<span className="bg-natural-sage/10 text-natural-sage">Etiket</span>')).toBe(false);
    expect(sageMetinSatiri('<span className="text-natural-accent">Etiket</span>')).toBe(false);
  });
});

// 'Tekrar dene' sayacı — hata durumu düğmesi bir kez tanımlanır (ErrorState, `UI_METIN.hata.tekrarDene`); sayfa ve
// kart dosyalarındaki literal kopyalar sonraki dalgalarda ErrorState'e taşınır, sayı düşer. Artış ihlaldir: tavan
// taban ölçümdür (81 eşleşme, 49 dosya) ve yalnız aşağı iner.
const TEKRAR_DENE = /'Tekrar dene'/g;
const TEKRAR_DENE_TAVANI = 81;
const tekrarDeneSayisi = (src: string): number => (src.match(TEKRAR_DENE) ?? []).length;

describe("'Tekrar dene' sayacı (components/ui dışında literal sayısı tavanı aşmaz)", () => {
  it("components/ui dışındaki 'Tekrar dene' literal sayısı tavanı aşmaz", () => {
    // Kör-tarama sigortası: küme boşalırsa sayaç sıfır görünür ve sahte yeşil olurdu.
    expect(ALL_FILES.length).toBeGreaterThan(500);
    const toplam = ALL_FILES.filter((f) => !f.startsWith('/src/components/ui/')).reduce(
      (sayi, f) => sayi + tekrarDeneSayisi(ALL_SOURCES[f]),
      0,
    );
    expect(toplam).toBeLessThanOrEqual(TEKRAR_DENE_TAVANI);
  });

  it("'Tekrar dene' sayacı öz-test: literal yakalanır, benzer cümle yakalanmaz", () => {
    expect(tekrarDeneSayisi("tekrarDene: 'Tekrar dene',")).toBe(1);
    expect(tekrarDeneSayisi("a: 'Tekrar dene', b: 'Tekrar dene',")).toBe(2);
    expect(tekrarDeneSayisi("mesaj: 'Tekrar deneyin.',")).toBe(0);
  });
});

// ─── G113 Dalga 1 · T12 — UI_TURKCE_DIZE: components/ui arayüz metni taşımaz ───
// CLAUDE.md "arayüz metni koda gömülmez": `components/ui/*.tsx` dosyalarında Türkçe harf (ç ğ ı ö ş ü ve büyükleri)
// içeren dize değişmezi ya da JSX metin düğümü YAZILMAZ; ekranda görünen ve ekran okuyucuya okunan her metin
// `UI_METIN`den (`components/ui/messages.ts`) gelir. Ölçüm Unicode'dur (`u` bayrağı): byte düzeyinde bir `grep`
// emoji baytlarını ve blok yorum devam satırlarını sahte eşleşme sayar. Yorumlar ÖNCE sökülür (blok yorumlar, JSX
// `{/* */}` dahil; sonra satır yorumları — `://` URL ayracı korunur), sonra dize değişmezleri (tek, çift, ters
// tırnak) ve en son dizeleri boşaltılmış kaynaktaki JSX metin düğümleri taranır. Kapsam yalnız `components/ui/*.tsx`;
// `messages.ts` zaten `.ts`tir, `routes/dev` ve öbür klasörler bu kuralın dışındadır. İzin listesi YOKTUR: yeni bir
// dosya kendiliğinden izin almaz.
const UI_TURKCE_DIZE = /[çğıöşüÇĞİÖŞÜ]/u;
const UI_TSX_DOSYASI = /^\/src\/components\/ui\/[^/]+\.tsx$/;
const UI_DIZE_DEGISMEZI = /'[^'\n]*'|"[^"\n]*"|`[^`]*`/gu;
const UI_JSX_METNI = /[>}]([^<>{}]+)[<{]/gu;

function uiTurkceDizeler(src: string): string[] {
  const kod = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
  const bulunan: string[] = [];
  const dizesiz = kod.replace(UI_DIZE_DEGISMEZI, (dize) => {
    if (UI_TURKCE_DIZE.test(dize)) bulunan.push(dize);
    return "''";
  });
  for (const eslesme of dizesiz.matchAll(UI_JSX_METNI)) {
    const metin = eslesme[1].trim();
    if (metin !== '' && UI_TURKCE_DIZE.test(metin)) bulunan.push(metin);
  }
  return bulunan;
}

describe('components/ui Türkçe dize bekçisi (G113 T12 — UI_TURKCE_DIZE)', () => {
  it('components/ui/*.tsx dosyalarında Türkçe harfli dize ya da JSX metni yok', () => {
    const dosyalar = ALL_FILES.filter((f) => UI_TSX_DOSYASI.test(f));
    // Kör-tarama sigortası: bugün 59 dosya; glob boşalırsa "ihlal yok" iddiası sahte yeşil olurdu.
    expect(dosyalar.length).toBeGreaterThanOrEqual(50);
    const ihlal = dosyalar.flatMap((f) => uiTurkceDizeler(ALL_SOURCES[f]).map((dize) => `${f}: ${dize}`));
    expect(ihlal).toEqual([]);
  });

  it('UI_TURKCE_DIZE öz-test: dize ve JSX metni yakalanır; yorum, URL, emoji ve Türkçe harfsiz dize yakalanmaz', () => {
    expect(uiTurkceDizeler("const a = { label: 'Geç geldi' };")).toHaveLength(1);
    expect(uiTurkceDizeler('<p className="x">{n} tamamlandı</p>')).toHaveLength(1);
    expect(uiTurkceDizeler("// 'Geç geldi' yalnız yorumda\nconst a = 1;")).toHaveLength(0);
    expect(uiTurkceDizeler("/* 'İzinli' */ const b = 2;\n{/* Öğretmen */}")).toHaveLength(0);
    expect(uiTurkceDizeler("const u = 'https://ornek.test'; const k = 'Kapat';")).toHaveLength(0);
    expect(uiTurkceDizeler("const e = '😊';")).toHaveLength(0);
    expect(uiTurkceDizeler('const t = `${n} kayıt`;')).toHaveLength(1);
  });
});
