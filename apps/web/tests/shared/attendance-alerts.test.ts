// apps/web/tests/shared/attendance-alerts.test.ts
// G24 Faz 3 Görev 3b — `packages/shared/src/attendance-alerts.ts` birim
// testleri + ÜÇLÜ SENKRON bekçisi (render-sablon.ts ↔ attendance-alerts.ts
// ↔ 20261112185000_y3_sms.sql içindeki `v_allowed` ataması). Kaynak-okuyan bekçi kalıbı:
// `import.meta.glob('…', { query: '?raw' })` — audit-actions.test.ts'in dosya başı yorumu + `MIGRATIONS` glob'u +
// firebase-guard.test.ts (Y7-8'de silindi) doktrini (node:fs YASAK, kör-tarama sigortası
// ZORUNLU: glob boş dönerse ya da blok yakalanamazsa test FAIL).
import { describe, it, expect } from 'vitest';
import {
  SABLON_DEGISKENLERI,
  renderSablon,
  bilinmeyenBelirtecler,
  alertRuleSchema,
  alertRulesPayloadSchema,
  alertTemplateSchema,
  cancelAlertSchema,
  type SablonTip,
} from '@shared/attendance-alerts';
import { TAM_SAYI_HATA } from '@shared/sayi';

const ORG_ID = '11111111-1111-1111-1111-111111111111';
const ALERT_ID = '55555555-5555-5555-5555-555555555555';
const SABLON_RESMI_ID = '33333333-3333-3333-3333-333333333333';
// Şablon-tipi haritasında OLMAYAN (ör. başka bir okula ait ya da silinmiş) şablon kimliği.
const SABLON_HARITADA_YOK_ID = '22222222-2222-2222-2222-222222222222';
const LOCATION_ID = '44444444-4444-4444-4444-444444444444';

const SABLON_TIPLERI: Record<string, SablonTip> = {
  [SABLON_RESMI_ID]: 'resmi_yazi',
};

// ════════════════════════════════════════════════════════════════════
// renderSablon
// ════════════════════════════════════════════════════════════════════
describe('renderSablon', () => {
  it('bilinen belirteçler doldurulur', () => {
    const sonuc = renderSablon('Sayın [Veli Adı], [Öğrenci Adı] adlı öğrenciniz [Gün Sayısı] gün devamsız.', {
      '[Veli Adı]': 'Ayşe Yılmaz',
      '[Öğrenci Adı]': 'Ali Yılmaz',
      '[Gün Sayısı]': '5',
    });
    expect(sonuc).toBe('Sayın Ayşe Yılmaz, Ali Yılmaz adlı öğrenciniz 5 gün devamsız.');
  });

  it('bilinmeyen belirteç OLDUĞU GİBİ kalır', () => {
    expect(renderSablon('Merhaba [Rastgele].', {})).toBe('Merhaba [Rastgele].');
  });

  it('değer verilmeyen bilinen belirteç boş string olur', () => {
    expect(renderSablon('Sınıf: [Sınıf].', {})).toBe('Sınıf: .');
  });

  it('aynı belirteç metinde iki kez geçerse ikisi de dolar', () => {
    expect(renderSablon('[Öğrenci Adı] - [Öğrenci Adı]', { '[Öğrenci Adı]': 'Ali' })).toBe('Ali - Ali');
  });

  it('$&/$1 gibi regex-özel karakter içeren değer BOZULMADAN yazılır (split/join kanıtı)', () => {
    expect(renderSablon('[Okul Adı]', { '[Okul Adı]': 'Test $& Okulu $1' })).toBe('Test $& Okulu $1');
  });
});

// ════════════════════════════════════════════════════════════════════
// bilinmeyenBelirtecler
// ════════════════════════════════════════════════════════════════════
describe('bilinmeyenBelirtecler', () => {
  it('resmi_yazi tipinde tanınmayan belirteç ([Veli Soyadı]) bilinmeyen sayılır', () => {
    expect(bilinmeyenBelirtecler('Sayın [Veli Soyadı], çocuğunuz devamsız.', 'resmi_yazi')).toEqual(['[Veli Soyadı]']);
  });

  it('resmi_yazi tipinde [Veli Adı] bilinmeyen SAYILMAZ', () => {
    expect(bilinmeyenBelirtecler('Sayın [Veli Adı], çocuğunuz devamsız.', 'resmi_yazi')).toEqual([]);
  });

  it('boş [] belirteci bilinmeyen sayılır', () => {
    expect(bilinmeyenBelirtecler('Boş [] belirteç.', 'resmi_yazi')).toEqual(['[]']);
  });

  it('belirteçsiz metin boş dizi döner', () => {
    expect(bilinmeyenBelirtecler('Hiç belirteç yok burada.', 'resmi_yazi')).toEqual([]);
  });
});

// ════════════════════════════════════════════════════════════════════
// alertRuleSchema / alertRulesPayloadSchema
// ════════════════════════════════════════════════════════════════════
function gecerliKural(overrides: Record<string, unknown> = {}) {
  return {
    esikGunSayisi: 5,
    sayimTipi: 'ardisik',
    bildirimTipi: 'resmi_yazi',
    locationId: null,
    sablonId: SABLON_RESMI_ID,
    aktif: true,
    ...overrides,
  };
}

describe('alertRuleSchema — negatif dallar Türkçe mesaj üretir', () => {
  it('geçerli kural parse EDİLİR', () => {
    expect(alertRuleSchema.safeParse(gecerliKural()).success).toBe(true);
  });

  it('esikGunSayisi 0 → red, Türkçe mesaj', () => {
    const sonuc = alertRuleSchema.safeParse(gecerliKural({ esikGunSayisi: 0 }));
    expect(sonuc.success).toBe(false);
    if (!sonuc.success) expect(sonuc.error.issues[0].message).toBe('Eşik gün sayısı 1-365 arasında olmalı');
  });

  it('esikGunSayisi 366 → red', () => {
    expect(alertRuleSchema.safeParse(gecerliKural({ esikGunSayisi: 366 })).success).toBe(false);
  });

  it('esikGunSayisi tam sayı değilse → red', () => {
    const sonuc = alertRuleSchema.safeParse(gecerliKural({ esikGunSayisi: 1.5 }));
    expect(sonuc.success).toBe(false);
  });

  // G114 T1 — form eşiği HAM METİN olarak geçirir (trSayi); Türkçe yazım şemada ayrıştırılır.
  it("esikGunSayisi '5' (ham metin) → geçer, sayı 5 olur", () => {
    const sonuc = alertRuleSchema.safeParse(gecerliKural({ esikGunSayisi: '5' }));
    expect(sonuc.success).toBe(true);
    if (sonuc.success) expect(sonuc.data.esikGunSayisi).toBe(5);
  });

  it("esikGunSayisi '0' (ham metin) → red, aynı Türkçe aralık mesajı", () => {
    const sonuc = alertRuleSchema.safeParse(gecerliKural({ esikGunSayisi: '0' }));
    expect(sonuc.success).toBe(false);
    if (!sonuc.success) expect(sonuc.error.issues[0].message).toBe('Eşik gün sayısı 1-365 arasında olmalı');
  });

  it("esikGunSayisi '5,5' (ham metin) → red, tam sayı mesajı", () => {
    const sonuc = alertRuleSchema.safeParse(gecerliKural({ esikGunSayisi: '5,5' }));
    expect(sonuc.success).toBe(false);
    if (!sonuc.success) expect(sonuc.error.issues[0].message).toBe('Eşik gün sayısı tam sayı olmalı');
  });

  it("esikGunSayisi 'abc' (ham metin) → red, Türkçe TAM_SAYI_HATA mesajı", () => {
    const sonuc = alertRuleSchema.safeParse(gecerliKural({ esikGunSayisi: 'abc' }));
    expect(sonuc.success).toBe(false);
    if (!sonuc.success) expect(sonuc.error.issues[0].message).toBe(TAM_SAYI_HATA);
  });

  it('sayimTipi geçersiz → red, Türkçe mesaj', () => {
    const sonuc = alertRuleSchema.safeParse(gecerliKural({ sayimTipi: 'yanlis' }));
    expect(sonuc.success).toBe(false);
    if (!sonuc.success) expect(sonuc.error.issues[0].message).toBe('Geçerli bir sayım tipi seçin');
  });

  it('bildirimTipi geçersiz → red, Türkçe mesaj', () => {
    const sonuc = alertRuleSchema.safeParse(gecerliKural({ bildirimTipi: 'yanlis' }));
    expect(sonuc.success).toBe(false);
    if (!sonuc.success) expect(sonuc.error.issues[0].message).toBe('Geçerli bir bildirim kanalı seçin');
  });

  it('locationId anahtarı YOKSA → red (zorunlu anahtar, anahtar-yok ≠ null)', () => {
    const eksik: Record<string, unknown> = {
      esikGunSayisi: 5,
      sayimTipi: 'ardisik',
      bildirimTipi: 'resmi_yazi',
      sablonId: SABLON_RESMI_ID,
      aktif: true,
    };
    const sonuc = alertRuleSchema.safeParse(eksik);
    expect(sonuc.success).toBe(false);
  });

  it('locationId geçersiz uuid → red, Türkçe mesaj', () => {
    const sonuc = alertRuleSchema.safeParse(gecerliKural({ locationId: 'gecersiz' }));
    expect(sonuc.success).toBe(false);
    if (!sonuc.success) expect(sonuc.error.issues[0].message).toBe('Geçerli bir kampüs seçin');
  });

  it('locationId dolu (gerçek kampüs uuid\'i) → geçer', () => {
    const sonuc = alertRuleSchema.safeParse(gecerliKural({ locationId: LOCATION_ID }));
    expect(sonuc.success).toBe(true);
  });

  it('sablonId geçersiz uuid → red, Türkçe mesaj', () => {
    const sonuc = alertRuleSchema.safeParse(gecerliKural({ sablonId: 'gecersiz' }));
    expect(sonuc.success).toBe(false);
    if (!sonuc.success) expect(sonuc.error.issues[0].message).toBe('Geçerli bir şablon seçin');
  });

  it('İngilizce zod varsayılan metni SIZMAZ (Türkçe mesajlar zorunlu)', () => {
    const alanlar = [
      { esikGunSayisi: 0 },
      { sayimTipi: 'yanlis' },
      { bildirimTipi: 'yanlis' },
      { locationId: 'gecersiz' },
      { sablonId: 'gecersiz' },
    ];
    for (const override of alanlar) {
      const sonuc = alertRuleSchema.safeParse(gecerliKural(override));
      expect(sonuc.success).toBe(false);
      if (!sonuc.success) {
        for (const issue of sonuc.error.issues) {
          expect(issue.message).not.toMatch(/invalid|expected|required/i);
        }
      }
    }
  });
});

describe('alertRulesPayloadSchema — mükerrer kural + şablon-tipi eşleşme refine', () => {
  it('geçerli payload (tek kural) parse EDİLİR', () => {
    const payload = { organizationId: ORG_ID, rules: [gecerliKural()] };
    expect(alertRulesPayloadSchema(SABLON_TIPLERI).safeParse(payload).success).toBe(true);
  });

  it('rules 50 üzeri → red', () => {
    const rules = Array.from({ length: 51 }, () =>
      gecerliKural({ bildirimTipi: 'uygulama_ici', sablonId: SABLON_RESMI_ID, esikGunSayisi: Math.floor(Math.random() * 300) + 1 }),
    );
    const sonuc = alertRulesPayloadSchema(SABLON_TIPLERI).safeParse({ organizationId: ORG_ID, rules });
    expect(sonuc.success).toBe(false);
  });

  it('payload-içi mükerrer dörtlü (locationId+bildirimTipi+esikGunSayisi+sayimTipi) → red', () => {
    // uygulama_ici — şablon-tipi refine'ı buraya KARIŞMASIN diye bilinçli seçim.
    const rule1 = gecerliKural({ bildirimTipi: 'uygulama_ici', sablonId: SABLON_RESMI_ID, aktif: true });
    const rule2 = gecerliKural({ bildirimTipi: 'uygulama_ici', sablonId: SABLON_HARITADA_YOK_ID, aktif: false });
    const sonuc = alertRulesPayloadSchema(SABLON_TIPLERI).safeParse({ organizationId: ORG_ID, rules: [rule1, rule2] });
    expect(sonuc.success).toBe(false);
    if (!sonuc.success) {
      expect(sonuc.error.issues.some((i) => i.message.includes('birden fazla kural'))).toBe(true);
    }
  });

  it('resmi_yazi kanalı şablon-tipi haritasında OLMAYAN şablona işaret ederse → red (şablon-tipi eşleşme refine)', () => {
    const rule = gecerliKural({ bildirimTipi: 'resmi_yazi', sablonId: SABLON_HARITADA_YOK_ID });
    const sonuc = alertRulesPayloadSchema(SABLON_TIPLERI).safeParse({ organizationId: ORG_ID, rules: [rule] });
    expect(sonuc.success).toBe(false);
    if (!sonuc.success) {
      expect(sonuc.error.issues.some((i) => i.message.includes('tipi bildirim kanalıyla uyuşmuyor'))).toBe(true);
    }
  });

  it('eposta/uygulama_ici kanalında şablon-tipi kontrolü YAPILMAZ (herhangi bir şablon geçer)', () => {
    const rule = gecerliKural({ bildirimTipi: 'eposta', sablonId: SABLON_HARITADA_YOK_ID });
    const sonuc = alertRulesPayloadSchema(SABLON_TIPLERI).safeParse({ organizationId: ORG_ID, rules: [rule] });
    expect(sonuc.success).toBe(true);
  });
});

// ════════════════════════════════════════════════════════════════════
// alertTemplateSchema
// ════════════════════════════════════════════════════════════════════
describe('alertTemplateSchema — negatif dallar + bilinmeyen belirteç reddi', () => {
  it('geçerli resmi_yazi şablonu parse EDİLİR', () => {
    const sonuc = alertTemplateSchema.safeParse({
      organizationId: ORG_ID,
      tip: 'resmi_yazi',
      icerik: 'Sayın veli, [Öğrenci Adı] adlı öğrenciniz [Gün Sayısı] gün devamsız kaldı.',
    });
    expect(sonuc.success).toBe(true);
  });

  it('icerik trim sonrası boş → red, Türkçe mesaj', () => {
    const sonuc = alertTemplateSchema.safeParse({ organizationId: ORG_ID, tip: 'resmi_yazi', icerik: '   ' });
    expect(sonuc.success).toBe(false);
    if (!sonuc.success) expect(sonuc.error.issues[0].message).toBe('İçerik gerekli');
  });

  it('resmi_yazi içerik 5000 karakteri aşarsa → red, sınır metinde', () => {
    const sonuc = alertTemplateSchema.safeParse({ organizationId: ORG_ID, tip: 'resmi_yazi', icerik: 'a'.repeat(5001) });
    expect(sonuc.success).toBe(false);
    if (!sonuc.success) expect(sonuc.error.issues.some((i) => i.message.includes('5000'))).toBe(true);
  });

  it('resmi_yazi içeriğinde tanınmayan belirteç ([Veli Soyadı]) → bilinmeyen belirteç reddi', () => {
    const sonuc = alertTemplateSchema.safeParse({ organizationId: ORG_ID, tip: 'resmi_yazi', icerik: 'Sayın [Veli Soyadı]' });
    expect(sonuc.success).toBe(false);
    if (!sonuc.success) expect(sonuc.error.issues.some((i) => i.message.includes('Bilinmeyen belirteç'))).toBe(true);
  });

  it('resmi_yazi içeriğinde [Veli Adı] SERBESTTİR', () => {
    const sonuc = alertTemplateSchema.safeParse({
      organizationId: ORG_ID,
      tip: 'resmi_yazi',
      icerik: 'Sayın [Veli Adı], [Öğrenci Adı] adlı öğrenciniz hakkında bilgilendirme.',
    });
    expect(sonuc.success).toBe(true);
  });

  it('tip geçersiz → red, Türkçe mesaj', () => {
    const sonuc = alertTemplateSchema.safeParse({ organizationId: ORG_ID, tip: 'yanlis', icerik: 'metin' });
    expect(sonuc.success).toBe(false);
    if (!sonuc.success) expect(sonuc.error.issues[0].message).toBe('Geçerli bir şablon tipi seçin');
  });
});

// ════════════════════════════════════════════════════════════════════
// cancelAlertSchema
// ════════════════════════════════════════════════════════════════════
describe('cancelAlertSchema — negatif dallar', () => {
  it('geçerli girdi parse EDİLİR', () => {
    const sonuc = cancelAlertSchema.safeParse({ organizationId: ORG_ID, alertId: ALERT_ID, iptalNotu: 'Veli bilgilendirildi.' });
    expect(sonuc.success).toBe(true);
  });

  it('iptalNotu trim sonrası boş → red, Türkçe mesaj', () => {
    const sonuc = cancelAlertSchema.safeParse({ organizationId: ORG_ID, alertId: ALERT_ID, iptalNotu: '   ' });
    expect(sonuc.success).toBe(false);
    if (!sonuc.success) expect(sonuc.error.issues[0].message).toBe('İptal notu gerekli');
  });

  it('iptalNotu 500 karakteri aşarsa → red, Türkçe mesaj', () => {
    const sonuc = cancelAlertSchema.safeParse({ organizationId: ORG_ID, alertId: ALERT_ID, iptalNotu: 'a'.repeat(501) });
    expect(sonuc.success).toBe(false);
    if (!sonuc.success) expect(sonuc.error.issues[0].message).toBe('İptal notu en fazla 500 karakter olabilir');
  });

  it('organizationId geçersiz uuid → red', () => {
    expect(cancelAlertSchema.safeParse({ organizationId: 'gecersiz', alertId: ALERT_ID, iptalNotu: 'not' }).success).toBe(false);
  });

  it('alertId geçersiz uuid → red', () => {
    expect(cancelAlertSchema.safeParse({ organizationId: ORG_ID, alertId: 'gecersiz', iptalNotu: 'not' }).success).toBe(false);
  });
});

// ════════════════════════════════════════════════════════════════════
// ÜÇLÜ SENKRON BEKÇİSİ (kritik — kart §3.B.4) — EF-yerel render-sablon.ts'i
// ve `save_alert_template` işlevini kuran migration'ı HAM okur, belirteç
// listelerinin bu dosyayla BİREBİR aynı olduğunu doğrular. Kör-tarama
// sigortası: glob boş dönerse ya da blok yakalanamazsa test FAIL
// (audit-actions.test.ts + bulut-bekcisi.test.ts doktrini — yol kayması
// sessizce "temiz" YALANINI söylemez). İki ayrıştırıcı SATIR BAŞINA
// çapalıdır: yorumdaki ya da başka bir yerdeki anma ayrıştırmayı bozmaz.
// ════════════════════════════════════════════════════════════════════
const EF_SOURCE = import.meta.glob('../../../../supabase/functions/manage-attendance-alerts/render-sablon.ts', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

const RPC_MIGRATION_SOURCE = import.meta.glob('../../../../supabase/migrations/20261112185000_y3_sms.sql', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

// Sunucu kaynağında satır başındaki `resmi_yazi: [` etiketinden sonraki ilk
// `} as const;` satırına kadar `[...]` biçimli TÜM belirteç literallerini
// çıkarır — tırnak stiline (`'`/`"`) DUYARSIZ, çünkü regex yalnız KÖŞELİ
// PARANTEZ içeriğini yakalar (çevreleyen tırnak DEĞİL). Etiket yoksa `null`.
function efBelirtecleri(kaynak: string): string[] | null {
  const bas = /^ {2}resmi_yazi: \[/m.exec(kaynak);
  if (!bas) return null;
  const sonrasi = kaynak.slice(bas.index + bas[0].length);
  const bit = sonrasi.indexOf('} as const;');
  const blok = bit === -1 ? sonrasi : sonrasi.slice(0, bit);
  return blok.match(/\[[^\][]*\]/g) ?? [];
}

// Migration kaynağında `v_allowed` atamasını taşıyan SATIRLAR (satır başı çapalı;
// atama tek satırdır ve dosyada TAM bir kez geçer).
function vAllowedSatirlari(kaynak: string): string[] {
  return kaynak.split(/\r?\n/).filter((satir) => /^\s*v_allowed := array\[/.test(satir));
}

// Bir `v_allowed` satırındaki tırnaklı `'[...]'` belirteçlerini SIRASIYLA çıkarır.
function vAllowedBelirtecleri(satir: string): string[] {
  return Array.from(satir.matchAll(/'(\[[^\][']*\])'/g), (m) => m[1]);
}

describe('ÜÇLÜ SENKRON — render-sablon.ts (EF) ↔ attendance-alerts.ts (shared) ↔ 20261112185000_y3_sms (SQL)', () => {
  const efKaynaklar = Object.entries(EF_SOURCE);
  const migrasyonKaynaklar = Object.entries(RPC_MIGRATION_SOURCE);

  it('kapsam özdenetimi — glob\'lar gerçekten dosya buluyor (kör-tarama sigortası)', () => {
    expect(efKaynaklar.length).toBe(1);
    expect(migrasyonKaynaklar.length).toBe(1);
  });

  it('kapsam özdenetimi — EF kaynağından belirteç bloğu GERÇEKTEN yakalanıyor (dokuz belirteç)', () => {
    const [, efKaynak] = efKaynaklar[0];
    const resmiYaziBlok = efBelirtecleri(efKaynak);
    expect(resmiYaziBlok).not.toBeNull();
    expect(resmiYaziBlok).toHaveLength(9);
  });

  it('EF (render-sablon.ts) belirteç listesi shared (bu dosya) ile SIRASIYLA BİREBİR aynı', () => {
    const [, efKaynak] = efKaynaklar[0];
    expect(efBelirtecleri(efKaynak)).toEqual([...SABLON_DEGISKENLERI.resmi_yazi]);
  });

  it('migration (20261112185000_y3_sms) v_allowed satırı TAM bir kez bulunur ve belirteçleri shared ile SIRASIYLA BİREBİR aynı (üçlü senkronun üçüncü ayağı)', () => {
    const [, migrasyonKaynak] = migrasyonKaynaklar[0];
    const satirlar = vAllowedSatirlari(migrasyonKaynak);
    // Kör tarama sigortası: satır bulunamazsa ya da birden fazlaysa ayrıştırma güvenilmez.
    expect(satirlar).toHaveLength(1);
    expect(vAllowedBelirtecleri(satirlar[0])).toEqual([...SABLON_DEGISKENLERI.resmi_yazi]);
  });

  // Bekçinin GERÇEKTEN kırmızıya düştüğünü kanıtlar (mutasyon denemesi) —
  // dosya-kaynağını BURADA elle bozup (kaynak dosyaya DOKUNMADAN, yalnız
  // bellekteki string'i) aynı karşılaştırma mantığının FARK ATTIĞINI gösterir.
  it('öz-test — bekçi mantığı GERÇEKTEN fark yakalıyor (mutasyon denemesi)', () => {
    const bozukKaynak = 'export const SABLON_DEGISKENLERI = {\n  resmi_yazi: [\'[Yanlış Belirteç]\'],\n} as const;\n';
    expect(efBelirtecleri(bozukKaynak)).not.toEqual([...SABLON_DEGISKENLERI.resmi_yazi]);
    const bozukSatir = "  v_allowed := array['[Yanlış Belirteç]'];";
    expect(vAllowedSatirlari(bozukSatir)).toHaveLength(1);
    expect(vAllowedBelirtecleri(bozukSatir)).not.toEqual([...SABLON_DEGISKENLERI.resmi_yazi]);
  });
});
