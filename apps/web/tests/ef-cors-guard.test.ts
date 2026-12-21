// apps/web/tests/ef-cors-guard.test.ts
// G27 DÜŞÜK turu #12 (docs/audit/09-guvenlik-denetimi.md §1 bulgu #12) —
// Edge Function CORS origin-allowlist bekçisi. D3 Aşama 2 (Opus hükmü,
// corsUygula sınır sarmalayıcısı) TAMAMLANDI: 18/18 EF ortak modüle
// geçirildi; G30 Faz 5/B Adım 1'in manage-payment-receipts EF'i listeyi
// 19'a çıkardı; G30 Faz 5/C Adım 1'in YENİ public-prereg EF'i (silindi (Y3-3)) de AYNI
// corsUygula kalıbıyla yazıldığından liste 20'ye çıktı; G37'nin YENİ
// manage-support EF'i de AYNI kalıpla yazıldığından liste 21'e çıktı; G57
// Dalga D'nin YENİ purge-storage EF'i de AYNI kalıpla yazıldığından liste
// 22'ye çıktı; G72 Dalga B'nin YENİ trial-emails EF'i de AYNI kalıpla
// yazıldığından liste 23'e çıktı; G89 Dalga C'nin YENİ document-pdf EF'i de
// AYNI kalıpla yazıldığından liste 24'e çıktı; G96 Koşu C'nin YENİ
// yardım programı da AYNI kalıpla yazıldığından liste 25'e çıktı.
// G99 Koşu B'nin YENİ manage-finance-documents EF'i de AYNI kalıpla yazıldı
// (güncel EF sayısı yalnız aşağıdaki assert'te yaşar; burada yinelenmez).
// Y2-3 (2026-11-12, yerel Windows geçişi): deneme-bitiş e-postası EF'i (trial-emails)
// söküldü; adlandırılmış listeden de düştü.
// Y3-1 (2026-11-12, yerel Windows geçişi): ürün sahibi paneli EF'i (üç dosyası ve tek
// tüketicisi olan ortak takvim modülüyle birlikte) söküldü; adlandırılmış listeden de düştü.
// Y3-2a (2026-11-14, yerel Windows geçişi): destek talebi EF'i (manage-support) söküldü;
// adlandırılmış listeden de düştü.
// Y3-3: health ve public-prereg silindi, 23 → 21 (2026-11-14, yerel Windows geçişi): sağlık
// kontrolü EF'i ile herkese açık ön kayıt EF'i söküldü; adlandırılmış listeden de düştüler.
// Y3-4a: manage-mfa silindi, 21 → 20 (2026-11-14, yerel Windows geçişi): iki aşamalı
// doğrulama EF'i söküldü; adlandırılmış listeden de düştü.
// Y3-5a: iki program silindi, 20 → 18 (2026-11-16, yerel Windows geçişi): yazı taslağı programı ile
// yardım programı söküldü; adlandırılmış listeden de düştüler.
// Y4-9c: accept-invite silindi, 18 → 17 (2026-11-29, yerel Windows geçişi): davet kabul programı
// söküldü; adlandırılmış listeden de düştü.
// Y4-10: bir program silindi, 17 → 16 (2026-11-30, yerel Windows geçişi): çağıranı kalmayan üyelik ve
// davet programı söküldü; adlandırılmış listeden de düştü.
// Y7-4: lottery-verify silindi, 16 → 15 (2026-12-14, yerel Windows geçişi): halka açık kura
// programı söküldü (Sahne Modu veritabanı işlevlerini doğrudan çağırır); listeden de düştü.
// Y7-8 (2026-12-16, kart G5): `_shared/cors.ts` izin listesi kalktı; tek kabul edilen köken
// `UYGULAMA_KOKENI` sabitidir ve masaüstündeki aynı adlı sabitle eşitliği aşağıda ölçülür.
// Aşama 1'in İSKELET tasarımı (GECIS_TAMAMLANAN_EFLER listesi) KORUNDU —
// liste her EF'i adıyla içeriyor ve kapsam özdenetimi testi listenin TÜM EF
// sayısıyla eşleştiğini doğruluyor (liste yanlışlıkla eksik kalırsa test KIRILIR).
// Buna EK olarak, listeden TAMAMEN BAĞIMSIZ bir global tarama bloğu var
// (bkz. altta) — liste bozulsa/yanlış yazılsa bile gerçek kaynak durumunu
// ayrıca doğrular.
//
// Emsal: sunucu kaynağını metin olarak tarayan bekçi testleri — EF Deno
// kodu (Deno.env/Deno.serve içerir) hiç ÇALIŞTIRILMAZ/import EDİLMEZ
// (`tsc --noEmit`'i kırar), kaynak METİN olarak `?raw` ile taranır.
// Kör-tarama sigortası: glob boş dönerse ya da beklenen sayıda dosya
// bulunmazsa test FAIL (yol kayması sessizce "temiz" YALANINI söylemez).
import { describe, it, expect } from 'vitest';

const CORS_SOURCE = import.meta.glob('../../../supabase/functions/_shared/cors.ts', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

// Masaüstü uygulamasının kökeni (`UYGULAMA_KOKENI`); sunucu programlarının tek izinli kökeni bununla aynıdır.
const MASAUSTU_SEMA_SOURCE = import.meta.glob('../../../apps/desktop/src/ana/kurallar/sema.ts', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

// `_shared` HARİÇ tüm EF dizinlerindeki `index.ts` — kör-tarama sigortası
// bulunan dosya sayısını aşağıdaki kapsam özdenetimi testindeki beklenen EF
// sayısıyla karşılaştırır. Beklenen sayı burada yinelenmez (bir sonraki EF
// eklemesinde bayatlamasın diye): güncel değeri o testin assert'inde,
// tarihçesi dosya başındaki yorumdadır.
const ALL_EF_SOURCES = import.meta.glob('../../../supabase/functions/*/index.ts', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

// D3 Aşama 2 TAMAMLANDI — 18/18 EF ortak corsUygula sarmalayıcısına
// geçirildi (Aşama 1'de yalnız `health` idi; silindi (Y3-3)). Bu liste kasıtlı olarak
// AÇIK/adlandırılmış tutulur (glob'un kendisiyle OTOMATİK türetilmez) —
// aşağıdaki "liste TÜM EF sayısıyla eşleşiyor" testi listenin yanlışlıkla
// eksik kalmasını yakalar; "liste-bağımsız global tarama" bloğu ise
// listenin YANLIŞ YAZILMASINI (ör. var olmayan bir ad) da yakalar.
const GECIS_TAMAMLANAN_EFLER = [
  'create-organization',
  // G89 Dalga C — kayıt belgesi/makbuz PDF üreten YENİ EF; AYNI corsUygula
  // kalıbıyla yazıldı, alfabetik konum.
  'document-pdf',
  'lottery-report',
  'manage-attendance-alerts',
  'manage-bulletin-photos',
  'manage-child',
  'manage-child-documents',
  'manage-driver-documents',
  'manage-fees',
  // G99 Koşu B — gelir-gider belge dosyası EF'i; AYNI corsUygula kalıbıyla yazıldı.
  'manage-finance-documents',
  'manage-guardian-documents',
  'manage-lottery',
  'manage-media',
  'manage-payment-receipts',
  // G57 Dalga D — imha kuyruğunu (purge_queue) storage'da fiilen işleyen
  // YENİ EF; AYNI corsUygula kalıbıyla yazıldı, alfabetik konum.
  'purge-storage',
];

describe('ef-cors-guard — kapsam özdenetimi (kör-tarama sigortası)', () => {
  it('_shared/cors.ts kaynağı gerçekten bulunuyor', () => {
    expect(Object.keys(CORS_SOURCE).length).toBe(1);
  });

  it('supabase/functions altında (_shared hariç) beklenen sayıda EF (index.ts) bulunuyor', () => {
    expect(Object.keys(ALL_EF_SOURCES).length).toBe(15);
  });

  it('GECIS_TAMAMLANAN_EFLER listesi TÜM EF sayısıyla eşleşiyor (liste eksikse bu test KIRILIR)', () => {
    expect(GECIS_TAMAMLANAN_EFLER.length).toBe(Object.keys(ALL_EF_SOURCES).length);
  });
});

describe('_shared/cors.ts — modül sözleşmesi', () => {
  const kaynak = Object.values(CORS_SOURCE)[0] ?? '';

  it('kapsam özdenetimi — kaynak yeterince büyük', () => {
    expect(kaynak.length).toBeGreaterThan(500);
  });

  it('corsBasliklari() argümansız export ediliyor', () => {
    expect(kaynak.includes('export function corsBasliklari(): Record<string, string>')).toBe(true);
  });

  it('Vary: Origin başlığı döndürülüyor (CDN/ara önbellek doğruluğu için zorunlu)', () => {
    expect(kaynak.includes("'Vary': 'Origin'")).toBe(true);
  });

  it('tek izinli köken UYGULAMA_KOKENI sabitidir (asla \'*\' değil)', () => {
    expect(kaynak.includes("const UYGULAMA_KOKENI = 'app://ilkadim';")).toBe(true);
    expect(kaynak.includes("'Access-Control-Allow-Origin': UYGULAMA_KOKENI")).toBe(true);
    expect(kaynak.includes("'Access-Control-Allow-Origin': '*'")).toBe(false);
  });

  it('UYGULAMA_KOKENI masaüstündeki UYGULAMA_KOKENI ile aynı değer', () => {
    expect(Object.keys(MASAUSTU_SEMA_SOURCE).length).toBe(1);
    const masaustu = /^export const UYGULAMA_KOKENI = '([^']+)';\r?$/m.exec(Object.values(MASAUSTU_SEMA_SOURCE)[0] ?? '');
    const sunucu = /^const UYGULAMA_KOKENI = '([^']+)';\r?$/m.exec(kaynak);
    expect(masaustu?.[1]).toBe('app://ilkadim');
    expect(sunucu?.[1]).toBe(masaustu?.[1]);
  });

  it('izin listesi, Vite geliştirme kökenleri ve CORS_EK_ORIGIN genişlemesi kalktı', () => {
    expect(kaynak.includes("'http://localhost:5173'")).toBe(false);
    expect(kaynak.includes("'http://127.0.0.1:5173'")).toBe(false);
    expect(kaynak.includes("Deno.env.get('CORS_EK_ORIGIN')")).toBe(false);
    expect(kaynak.includes('SABIT_ALLOWLIST')).toBe(false);
  });

  it('modül kapsamında mutable "let" origin state YOK (yalnız sabit const\'lar)', () => {
    // Fail-closed öz-test: modül-üstü herhangi bir `let` bildirimi ARANIR —
    // bu dosyada hiç `let` OLMAMASI beklenir (yalnız `const` + fonksiyon
    // parametreleri). Varsa bu bekçi KIRILIR (sessizce "temiz" demez).
    expect(/^\s*let\s+/m.test(kaynak)).toBe(false);
  });

  it('corsUygula(yanit: Response, _istek: Request): Response fonksiyonu export ediliyor', () => {
    expect(kaynak.includes('export function corsUygula(yanit: Response, _istek: Request): Response')).toBe(true);
  });

  it('corsUygula MUTASYON değil YENİDEN KURMA yapıyor (new Headers( + new Response( kullanır)', () => {
    // D3 Aşama 2 (Opus hükmü) — corsUygula gelen yanıtın headers'ını
    // MUTATE etmez (`.headers.set(...)` DOĞRUDAN çağrılmaz), önce yeni bir
    // `Headers` nesnesi kurar, sonra TAZE bir `Response` döner.
    expect(kaynak.includes('new Headers(yanit.headers)')).toBe(true);
    expect(kaynak.includes('new Response(yanit.body,')).toBe(true);
  });
});

describe('EF geçiş bekçisi — liste-tabanlı (GECIS_TAMAMLANAN_EFLER listesindeki her EF)', () => {
  for (const efAdi of GECIS_TAMAMLANAN_EFLER) {
    const girdi = Object.entries(ALL_EF_SOURCES).find(([yol]) => yol.endsWith(`/functions/${efAdi}/index.ts`));
    const kaynak = girdi?.[1] ?? '';

    it(`${efAdi}: kaynak bulunuyor (kör-tarama sigortası)`, () => {
      expect(girdi).toBeDefined();
      expect(kaynak.length).toBeGreaterThan(100);
    });

    it(`${efAdi}: 'Access-Control-Allow-Origin': '*' KALMADI`, () => {
      expect(kaynak.includes("'Access-Control-Allow-Origin': '*'")).toBe(false);
    });

    it(`${efAdi}: _shared/cors.ts'ten corsUygula import ediyor`, () => {
      expect(kaynak.includes("import { corsUygula } from '../_shared/cors.ts';")).toBe(true);
    });

    it(`${efAdi}: OPTIONS handler HÂLÂ mevcut (davranış korunuyor, keşif çürütmesi)`, () => {
      expect(kaynak.includes("req.method === 'OPTIONS'")).toBe(true);
    });
  }
});

// ════════════════════════════════════════════════════════════════════
// LİSTEDEN BAĞIMSIZ GLOBAL TARAMA (D3 Aşama 2 bekçi sertleştirmesi, zorunlu)
// — GECIS_TAMAMLANAN_EFLER listesine HİÇ BAKMAZ, doğrudan ALL_EF_SOURCES'in
// TÜMÜNÜ tarar. Liste yanlışlıkla eksik/hatalı yazılsa BİLE bu blok gerçek
// kaynak durumunu bağımsız doğrular — "listede yoktu ama kaynakta hâlâ
// wildcard vardı" senaryosunu yakalayan TEK bekçi budur.
// ════════════════════════════════════════════════════════════════════
describe('EF geçiş bekçisi — LİSTEDEN BAĞIMSIZ global tarama (EF kaynaklarının tamamı)', () => {
  it('HİÇBİR EF kaynağında wildcard ACAO kalmadı', () => {
    const ihlaller = Object.entries(ALL_EF_SOURCES)
      .filter(([, kaynak]) => kaynak.includes("'Access-Control-Allow-Origin': '*'"))
      .map(([yol]) => yol);
    expect(ihlaller).toEqual([]);
  });

  it('TÜM EF\'ler _shared/cors.ts\'ten corsUygula import ediyor', () => {
    const eksikler = Object.entries(ALL_EF_SOURCES)
      .filter(([, kaynak]) => !kaynak.includes("import { corsUygula } from '../_shared/cors.ts';"))
      .map(([yol]) => yol);
    expect(eksikler).toEqual([]);
  });
});
