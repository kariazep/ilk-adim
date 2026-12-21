import { z } from 'zod';
import { TAM_SAYI_HATA, trSayi } from './sayi';
import { UUID_BICIM_REGEX } from './uuid';

// G24 Faz 3 Görev 3b — devamsızlık uyarı katmanının İSTEMCİ aynası:
// `save_alert_rules` / `save_alert_template` / `cancel_attendance_alert`
// RPC'lerinin girdi kapılarının zod aynası (kaydetme işlevlerinin son tanımı
// supabase/migrations/20261112185000_y3_sms.sql içindedir; iptal işlevinin tanımı
// supabase/migrations/20260816120000_g24_uyari_rpc.sql içinde kalır) +
// `manage-attendance-alerts` Edge Function'ının
// (supabase/functions/manage-attendance-alerts/index.ts) PDF şablon önizlemesi.
// Kanal ve şablon tipi listeleri ürünün YAZABİLDİĞİ değerleri anlatır: veritabanı
// kısıtları (CHECK) eski kısa mesaj değerlerini hâlâ kabul eder, kayıt işlevleri reddeder.
//
// ⚠ ÜÇLÜ ELLE SENKRON İKİLİ (drivers.ts başlık kalıbı AYNEN — Deno/npm
// paket sınırı yüzünden EF kendi kopyasını taşır, tek modülden import
// EDEMEZ): belirteç listesi (SABLON_DEGISKENLERI) ve doldurma mantığı
// (renderSablon) AŞAĞIDAKİ ÜÇ ADRESTE birebir aynı kalmalıdır:
//   1) BU DOSYA (istemci ayar ekranı önizlemesi — Faz 4-5)
//   2) supabase/functions/manage-attendance-alerts/render-sablon.ts (EF-yerel)
//   3) supabase/migrations/20261112185000_y3_sms.sql — `save_alert_template`
//      RPC'sinin `v_allowed` dizisi (atama tek satırdır; satır numarası yazılmaz)
// Senkronu apps/web/tests/shared/attendance-alerts.test.ts'in kör-tarama
// sigortalı bekçi testi korur — üç adresten biri kayarsa test KIRMIZI olur.
//
// Sınırlar (esikGunSayisi 1-365, rules ≤50, icerik resmi_yazi≤5000) RPC gövdeleriyle
// (`save_alert_rules` / `save_alert_template`: 20261112185000_y3_sms.sql) ELLE
// SENKRON tutulur — RPC değişirse bu dosya AYNI commit'te değişmeli, aksi
// halde istemcinin "geçerli" sandığı bir girdi sunucuda `gecersiz_girdi`ye
// çarpar (ya da tersi). İptal notu sınırı `cancelAlertSchema` üstündeki nottadır.

export const ALERT_DURUM_SLUGS = ['bekliyor', 'gonderildi', 'hata', 'iptal'] as const;

export type AlertDurum = (typeof ALERT_DURUM_SLUGS)[number];

export const ALERT_KANAL_SLUGS = ['eposta', 'resmi_yazi', 'uygulama_ici'] as const;

export type AlertKanal = (typeof ALERT_KANAL_SLUGS)[number];

export const SAYIM_TIPI_SLUGS = ['ardisik', 'toplam'] as const;

export type SayimTipi = (typeof SAYIM_TIPI_SLUGS)[number];

export const SABLON_TIP_SLUGS = ['resmi_yazi'] as const;

export type SablonTip = (typeof SABLON_TIP_SLUGS)[number];

// D5 — eposta kanalı bu fazda PASİF (tarama sırasında atlanır, hiçbir uyarı
// üretmez). Faz 4 UI'ı bu listedeki kanallar için "Yakında" rozeti gösterir.
export const PASIF_KANALLAR = ['eposta'] as const;

// ════════════════════════════════════════════════════════════════════
// SABLON_DEGISKENLERI / renderSablon — `manage-attendance-alerts/render-
// sablon.ts`'in BİREBİR AYNASI (dosya başı ÜÇLÜ SENKRON notu). İstemci bu
// fonksiyonu yalnız ÖNİZLEME için kullanır (Faz 4 ayar ekranı, "örnek
// mesaj" göstergesi) — GERÇEK gönderim/üretim EF'te olur.
// ════════════════════════════════════════════════════════════════════
export const SABLON_DEGISKENLERI = {
  resmi_yazi: [
    '[Öğrenci Adı]',
    '[Gün Sayısı]',
    '[Okul Adı]',
    '[Sınıf]',
    '[Veli Adı]',
    '[Devamsızlık Tarihleri]',
    '[Tarih]',
    '[Kampüs Adı]',
    '[Müdür Adı]',
  ],
} as const;

const BILINEN_BELIRTECLER: readonly string[] = Array.from(new Set<string>(SABLON_DEGISKENLERI.resmi_yazi));

// Deterministik `split`/`join` (regex-kaçış tuzağı YOK) — yalnız bilinen
// belirteçler değiştirilir, değer yoksa boş string; bilinmeyen belirteç
// OLDUĞU GİBİ kalır.
export function renderSablon(icerik: string, degerler: Record<string, string>): string {
  let sonuc = icerik;
  for (const belirtec of BILINEN_BELIRTECLER) {
    sonuc = sonuc.split(belirtec).join(degerler[belirtec] ?? '');
  }
  return sonuc;
}

// Metindeki TÜM `[...]` belirteçlerini çıkarır (SQL'in `\[[^\]\[]*\]`'i İLE
// AYNI kalıp — boş `[]` de eşleşir), `tip`e göre izinli listede OLMAYANLARI
// döner (3a'nın `save_alert_template` RPC kapısının istemci aynası —
// "kayıt anında reddedilecek" belirteçleri KAYDETMEDEN önce göstermek için).
export function bilinmeyenBelirtecler(icerik: string, tip: SablonTip): string[] {
  const izinli = new Set<string>(SABLON_DEGISKENLERI[tip]);
  const bulunanlar = icerik.match(/\[[^\][]*\]/g) ?? [];
  return Array.from(new Set(bulunanlar.filter((b) => !izinli.has(b))));
}

// Şablon `icerik` üst sınırı — `alertTemplateSchema` bu değeri engelleme sınırı olarak
// uygular (kayıt anında `save_alert_template` RPC'si de aynı sınırı zorlar).
export const RESMI_YAZI_MAX_UZUNLUK = 5000;

// ════════════════════════════════════════════════════════════════════
// alertRuleSchema — `save_alert_rules` RPC'sinin dizi öğesi doğrulamasının
// (20261112185000_y3_sms.sql içindeki gövde) aynası. `locationId` ZORUNLU
// bir anahtardır (`.nullable()`, `.optional()` DEĞİL — RPC `not (v_rule ?
// 'locationId')` ile anahtar-yokluğunu AYRICA reddeder: anahtar-yok ≠ null).
// `id` GERÇEKTEN opsiyoneldir (yeni kural eklerken anahtar hiç gönderilmez).
// ════════════════════════════════════════════════════════════════════
// K-2 (Oturum 2 Opus): z.object → z.strictObject (bulletins.ts emsali AYNEN)
// — düz `.object()` bilinmeyen anahtarı sessizce YUTAR; RPC (save_alert_
// rules) ise bilinmeyen anahtar taşıyan bir alan-alan doğrulama YAPMAZ ama
// istemcinin "geçerli" sandığı fazladan bir anahtarın kayıt anında sessizce
// göz ardı edilmesi yerine burada erkenden Türkçe mesajla reddedilmesi
// istenir (reports.ts mealsSchema dersi AYNEN: düz `.strict()` İngilizce
// yerleşik mesaj sızdırır, `z.strictObject(shape, mesaj)` KENDİ Türkçe
// mesajını üretir).
export const alertRuleSchema = z.strictObject(
  {
    id: z.string().regex(UUID_BICIM_REGEX, 'Geçersiz kural kimliği').optional(),
    // Form alanı ham metin gönderir; trSayi Türkçe yazımı ('5', '5,5') şemada ayrıştırır. Fabrika
    // ZodPipe'ın giriş tipini unknown'a düşürür; kural-listesi.tsx'teki cast'sız
    // `useForm<AlertRulesPayloadInput>` + zodResolver çiftinin tip çakışmasına (TS2322) düşmemesi
    // için giriş/çıkış tipi number'a daraltılır (zod preprocess giriş tipi dersi). Çalışma zamanı
    // davranışı AYNEN: ayrıştırma ve üç Türkçe mesaj değişmez.
    esikGunSayisi: trSayi(
      z
        .number({ error: TAM_SAYI_HATA })
        .int('Eşik gün sayısı tam sayı olmalı')
        .min(1, 'Eşik gün sayısı 1-365 arasında olmalı')
        .max(365, 'Eşik gün sayısı 1-365 arasında olmalı'),
    ) as unknown as z.ZodType<number, number>,
    sayimTipi: z.enum(SAYIM_TIPI_SLUGS, 'Geçerli bir sayım tipi seçin'),
    bildirimTipi: z.enum(ALERT_KANAL_SLUGS, 'Geçerli bir bildirim kanalı seçin'),
    locationId: z.string().regex(UUID_BICIM_REGEX, 'Geçerli bir kampüs seçin').nullable(),
    sablonId: z.string().regex(UUID_BICIM_REGEX, 'Geçerli bir şablon seçin'),
    aktif: z.boolean(),
  },
  'Geçersiz kural anahtarı',
);

export type AlertRuleInput = z.infer<typeof alertRuleSchema>;

// alertRulesPayloadSchema — ŞEMA FABRİKASI (statik obje DEĞİL): `resmi_yazi`
// kanalının şablon-tipi eşleşmesi doğrulaması, seçilen
// `sablonId`nin GERÇEKTEN hangi tipte olduğunu bilmeyi gerektirir — bu bilgi
// şemanın KENDİSİNDE yoktur (yalnız bir uuid taşır), çağıran zaten çekmiş
// olduğu şablon listesinden `sablonTipleri: Record<sablonId, SablonTip>`
// haritasını GEÇİRİR (RPC'nin `select tip into v_sablon_tip from
// attendance_alert_templates ...` sorgusunun istemci-taraflı aynası).
export function alertRulesPayloadSchema(sablonTipleri: Record<string, SablonTip>) {
  return z
    .strictObject(
      {
        organizationId: z.string().regex(UUID_BICIM_REGEX, 'Geçersiz organizasyon kimliği'),
        rules: z.array(alertRuleSchema).max(50, 'En fazla 50 kural eklenebilir'),
      },
      'Geçersiz istek anahtarı',
    )
    .superRefine((values, ctx) => {
      // (a) Payload-içi mükerrer dörtlü — RPC'nin `v_key` mantığının aynası
      // (`save_alert_rules`, 20261112185000_y3_sms.sql): coalesce(locationId, sıfır-uuid) + bildirimTipi +
      // esikGunSayisi + sayimTipi.
      const seen = new Set<string>();
      values.rules.forEach((rule, index) => {
        const key = `${rule.locationId ?? '00000000-0000-0000-0000-000000000000'}|${rule.bildirimTipi}|${rule.esikGunSayisi}|${rule.sayimTipi}`;
        if (seen.has(key)) {
          ctx.addIssue({
            code: 'custom',
            path: ['rules', index],
            message: 'Aynı kampüs/kanal/eşik/sayım tipi kombinasyonu birden fazla kural içinde kullanılamaz',
          });
        }
        seen.add(key);

        // (b) resmi_yazi kanalının şablon-tipi eşleşmesi — RPC'nin Ö-3
        // kapısının aynası (`save_alert_rules`, 20261112185000_y3_sms.sql).
        if (rule.bildirimTipi === 'resmi_yazi') {
          const sablonTipi = sablonTipleri[rule.sablonId];
          if (sablonTipi !== rule.bildirimTipi) {
            ctx.addIssue({
              code: 'custom',
              path: ['rules', index, 'sablonId'],
              message: 'Seçilen şablonun tipi bildirim kanalıyla uyuşmuyor',
            });
          }
        }
      });
    });
}

export type AlertRulesPayloadInput = z.infer<ReturnType<typeof alertRulesPayloadSchema>>;

// ════════════════════════════════════════════════════════════════════
// alertTemplateSchema — `save_alert_template` RPC'sinin (20261112185000_y3_sms.sql)
// aynası: `icerik` trim sonrası 1..5000 + bilinmeyen
// belirteç reddi (D6 — RPC'nin ÇEKİRDEK kapısı, `bilinmeyenBelirtecler` ile
// birebir aynı kural kullanılır).
// ════════════════════════════════════════════════════════════════════
export const alertTemplateSchema = z
  .strictObject(
    {
      organizationId: z.string().regex(UUID_BICIM_REGEX, 'Geçersiz organizasyon kimliği'),
      tip: z.enum(SABLON_TIP_SLUGS, 'Geçerli bir şablon tipi seçin'),
      icerik: z.string().trim(),
    },
    'Geçersiz şablon anahtarı',
  )
  .superRefine((values, ctx) => {
    if (values.icerik.length < 1) {
      ctx.addIssue({ code: 'custom', path: ['icerik'], message: 'İçerik gerekli' });
      return;
    }
    if (values.icerik.length > RESMI_YAZI_MAX_UZUNLUK) {
      ctx.addIssue({
        code: 'custom',
        path: ['icerik'],
        message: `İçerik en fazla ${RESMI_YAZI_MAX_UZUNLUK} karakter olabilir`,
      });
    }
    const bilinmeyen = bilinmeyenBelirtecler(values.icerik, values.tip);
    if (bilinmeyen.length > 0) {
      ctx.addIssue({
        code: 'custom',
        path: ['icerik'],
        message: `Bilinmeyen belirteç kullanıldı: ${bilinmeyen.join(', ')}`,
      });
    }
  });

export type AlertTemplateInput = z.infer<typeof alertTemplateSchema>;

// cancelAlertSchema — `cancel_attendance_alert` RPC'sinin (20260816120000_g24_uyari_rpc.sql:181-251)
// aynası: iptal notu ZORUNLU, üst sınır 500 (kırpma YOK — reddet).
export const cancelAlertSchema = z.strictObject(
  {
    organizationId: z.string().regex(UUID_BICIM_REGEX, 'Geçersiz organizasyon kimliği'),
    alertId: z.string().regex(UUID_BICIM_REGEX, 'Geçersiz uyarı kimliği'),
    iptalNotu: z.string().trim().min(1, 'İptal notu gerekli').max(500, 'İptal notu en fazla 500 karakter olabilir'),
  },
  'Geçersiz iptal isteği anahtarı',
);

export type CancelAlertInput = z.infer<typeof cancelAlertSchema>;
