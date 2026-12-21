// apps/web/tests/features/audit-etiketler-yaprak.test.ts — G39 Task 3
// (docs/plans/39-denetim-kullanim.md; spec §7.2 "yaprak modül" doktrini).
//
// Kalıcı regresyon kapısı: `features/audit/etiketler.ts` bir YAPRAK modüldür —
// `features/privacy/messages.ts`i (532 satırlık sözlük) İTHAL ETMEZ. Bu kapı
// olmadan biri "yedek metni tek kaynaktan alalım" diye `PRIVACY_METIN`i geri
// bağlayabilir ve 532 satırlık privacy sözlüğü etiket modülünü ithal eden her
// yüzeye sessizce sızardı (yaprak modül doktrini; Y3-1'e dek ürün sahibi panelinin
// denetim ekranı da bu modülü kullanıyordu, ekran söküldü, doktrin kaldı).
//
// Kaynak okuma kalıbı: odak-halkasi-guard.test.ts'teki `import.meta.glob(...,
// '?raw', eager)` (mutlak `/src/...` deseni). Kör-tarama sigortası: glob boş
// dönerse ya da dosya kısalırsa test FAIL — yol kayması sessizce "temiz"
// YALANINI söylemez.
import { describe, it, expect } from 'vitest';
import {
  AUDIT_ISLEM_ETIKETLERI,
  AUDIT_KAYIT_TURU_ETIKETLERI,
  kayitTuruEtiketi,
} from '../../src/features/audit/etiketler';
import {
  AUDIT_ISLEM_ETIKETLERI as PRIVACY_ISLEM_ETIKETLERI,
  AUDIT_KAYIT_TURU_ETIKETLERI as PRIVACY_KAYIT_TURU_ETIKETLERI,
  kayitTuruEtiketi as privacyKayitTuruEtiketi,
} from '../../src/features/privacy/audit-etiketleri';
import { PRIVACY_METIN } from '../../src/features/privacy/messages';

const KAYNAKLAR = import.meta.glob(
  ['/src/features/audit/etiketler.ts', '/src/features/privacy/audit-etiketleri.ts'],
  { query: '?raw', import: 'default', eager: true },
) as Record<string, string>;

function kaynak(sonEk: string): string {
  const dosya = Object.keys(KAYNAKLAR).find((f) => f.endsWith(sonEk));
  if (!dosya) throw new Error(`${sonEk} glob ile bulunamadı — desen kırık olabilir.`);
  return KAYNAKLAR[dosya];
}

describe('features/audit/etiketler.ts — yaprak modül bekçisi', () => {
  it('öz-test: glob İKİ dosyayı da buluyor ve yaprak kaynağı gerçekten dolu', () => {
    expect(Object.keys(KAYNAKLAR).length).toBe(2);
    expect(kaynak('/features/audit/etiketler.ts').length).toBeGreaterThan(3000);
  });

  it('yaprak modül PRIVACY_METIN i (ve privacy dizinini) İTHAL ETMEZ', () => {
    const yaprak = kaynak('/features/audit/etiketler.ts');
    expect(yaprak).not.toMatch(/PRIVACY_METIN/);
    expect(yaprak).not.toMatch(/from '\.\.\/privacy\//);
    // final fix C6 (T3 M3) — eski desenler yalnız İKİ somut sızma yolunu
    // (privacy dizini, PRIVACY_METIN) kapatıyordu; doktrin ("hiçbir feature'ın
    // messages.ts'ini ithal etmez", etiketler.ts başlık yorumundaki 'YAPRAK modül' ilkesi) desenden GENİŞTİ. Bu iki
    // genel desen HERHANGİ bir feature'ın `messages.ts`'ini VE HERHANGİ bir
    // `*_METIN` sözlük adını (PRIVACY_METIN'in kendisi dahil, üst küme) kapatır.
    expect(yaprak).not.toMatch(/from '\.\.\/.+\/messages'/);
    expect(yaprak).not.toMatch(/\b[A-Z_]+_METIN\b/);
  });

  it('nötr yedek metin YEREL sabittir ve privacy sözlüğüyle AYNI dizedir', () => {
    expect(kaynak('/features/audit/etiketler.ts')).toMatch(/const KAYIT_TURU_BILINMIYOR = /);
    expect(kayitTuruEtiketi(null)).toBe(PRIVACY_METIN.erisimKayitlari.kayitTuruBilinmiyor);
    expect(kayitTuruEtiketi('__katalogda_olmayan_tur__')).toBe(
      PRIVACY_METIN.erisimKayitlari.kayitTuruBilinmiyor,
    );
  });

  it('privacy/audit-etiketleri.ts YALNIZ yeniden dışa aktarır (ikinci kopya YOK)', () => {
    const privacy = kaynak('/features/privacy/audit-etiketleri.ts');
    expect(privacy).toMatch(/export \{/);
    expect(privacy).toMatch(/from '\.\.\/audit\/etiketler'/);
    expect(privacy).not.toMatch(/Record<AuditAction, string> = \{/);
    expect(privacy).not.toMatch(/PRIVACY_METIN/);
  });

  it('eski yol ile yeni yol AYNI nesneleri verir (üç sembol de referans-eşit)', () => {
    expect(PRIVACY_ISLEM_ETIKETLERI).toBe(AUDIT_ISLEM_ETIKETLERI);
    expect(PRIVACY_KAYIT_TURU_ETIKETLERI).toBe(AUDIT_KAYIT_TURU_ETIKETLERI);
    expect(privacyKayitTuruEtiketi).toBe(kayitTuruEtiketi);
  });

  // G60-C4 — genel kapı: yaprak modülün TÜM import satırları (yalnız iki
  // somut kalıbı yasaklayan yukarıdaki testlerin AKSİNE) yalnız type-only ve
  // `@shared/*` kaynaklı olabilir — react/query/başka bir feature'ın kodunu
  // (yalnız messages.ts değil) da kapatan ÜST küme bir bekçi. Öz-test: en az
  // 1 import satırı bulunmalı (bugün tek satır — `AuditAction`), yoksa desen
  // kırılmış olabilir ve döngü sessizce "temiz" YALANINI söyler.
  it('etiketler.ts TÜM import satırları type-only ve @shared/*ten gelir', () => {
    const yaprak = kaynak('/features/audit/etiketler.ts');
    const importSatirlari = yaprak.match(/^import .*$/gm) ?? [];
    expect(importSatirlari.length).toBeGreaterThanOrEqual(1);
    for (const satir of importSatirlari) {
      expect(satir).toMatch(/^import type \{[^}]*\} from '@shared\//);
    }
  });
});
