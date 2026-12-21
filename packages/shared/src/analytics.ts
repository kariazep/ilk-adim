// packages/shared/src/analytics.ts — G87 Dalga A Sonnet-B. Plan
// docs/superpowers/plans/2026-09-22-g87-analitik-raporlar.md "Arayüzler" +
// "Dalga A — Sonnet-B". Spec docs/superpowers/specs/
// 2026-09-22-g87-analitik-raporlar-design.md §2.1 (dönüş şekilleri) + §3.1
// (bu modülün sözleşmesi).
//
// Ne yapar: `/reports/analytics`in PAYLAŞILAN sözleşmesi. (1) üç
// `analytics_*` DEFINER RPC'sinin jsonb dönüşlerini
// doğrulayan zod şemaları — SQL aynası: supabase/migrations/
// 20260924110000_g87_analytics_a.sql (attendance/children) +
// 20260924120000_g87_analytics_b.sql (cards; Y4-5a'da iletişim ve duyuru
// analitiği işlevleri ile şemaları kalktı);
// anahtar adları BİREBİR aynı tutulmalı (`.strict()` KULLANILMAZ — ileri
// uyum, RPC'nin ileride ekleyebileceği yeni bir anahtar istemciyi
// PATLATMAZ). (2) dönem seçici SAF yardımcıları (`donemAraligi`/
// `oncekiAralik`/`araligiKirp`) — istemci URL'den okunan seçime göre
// `[from, to]` aralığını türetir; RPC önceki aralığı KENDİSİ hesaplar (bkz.
// plan "Arayüzler" — ortak kapı sırası: `v_gun := p_to - p_from + 1;
// v_o_from := p_from - v_gun; v_o_to := p_from - 1;` — `oncekiAralik` BUNUNLA
// BİREBİR aynı aritmetiği yapar). (3) `yuzdeDelta` — StatDelta bileşeninin ok
// yönü/yüzdesini türeten tek kaynak.
//
// ⚠ TÜM tarih aritmetiği UTC getter'larıyla (`getUTCFullYear`/`getUTCMonth`/
// `getUTCDate`) ve `Date.UTC` ile yapılır (determinizm — testler sabit bir
// `bugun` fikstürü geçer, sistem saat dilimine BAĞIMSIZ çalışır). Çağıran
// (Dalga B `donem.ts`) İstanbul-çapalı bir `Date` geçirir; bu modül saat
// diliminden BAĞIMSIZ yalnız o Date'in takvim günü BİLEŞENLERİNİ okur.

import { z } from 'zod';

// ════════════════════════════════════════════════════════════════════
// 1. Dönem seçimi — sabitler + tipler.
// ════════════════════════════════════════════════════════════════════

export const ANALITIK_DONEMLER = ['buAy', 'gecenAy', 'son3Ay', 'egitimYili', 'ozel'] as const;
export type AnalitikDonem = (typeof ANALITIK_DONEMLER)[number];

// RPC'nin ortak kapı sırasındaki `(p_to - p_from) > 400 → gecersiz_girdi`
// eşiğiyle AYNI sayı (plan "Arayüzler") — `araligiKirp` istemcide bu tavanın
// AŞILMASINI önceden engeller (RPC'yi hatayla ÇAĞIRMADAN önce).
export const ANALITIK_ARALIK_TAVAN_GUN = 400;

/** `'YYYY-MM-DD'` metinleri — RPC'nin `date` parametreleriyle BİREBİR biçim. */
export interface TarihAraligi {
  from: string;
  to: string;
}

const EGITIM_YILI_DESENI = /^\d{4}-\d{4}$/;
const GUN_MS = 24 * 60 * 60 * 1000;

/** `Date`in UTC takvim günü bileşenlerinden `'YYYY-MM-DD'` metni üretir. */
function utcTarihMetni(d: Date): string {
  const yil = d.getUTCFullYear();
  const ay = String(d.getUTCMonth() + 1).padStart(2, '0');
  const gun = String(d.getUTCDate()).padStart(2, '0');
  return `${yil}-${ay}-${gun}`;
}

/** `'YYYY-MM-DD'` metnini o günün UTC gece yarısına karşılık gelen `Date`e çevirir. */
function metinToUtcTarih(t: string): Date {
  const [yil, ay, gun] = t.split('-').map(Number);
  return new Date(Date.UTC(yil, ay - 1, gun));
}

/**
 * `cariYil` biçime uymadığında (ör. `undefined`, boş, yabancı bir değer)
 * savunmacı geri düşüş: `bugun`ün takvim yılından türet. Eşik `cari_egitim_
 * yili` SQL yardımcısıyla (20260917150000_g67_yil_devri.sql:160-166) AYNI —
 * ay (0-tabanlı) >= 7 (Ağustos) ise ilk yıl = bugünün yılı, değilse bir
 * önceki yıl.
 */
function ilkYilTahminEt(bugun: Date): number {
  const yil = bugun.getUTCFullYear();
  const ay = bugun.getUTCMonth(); // 0-tabanlı; 7 = Ağustos
  return ay >= 7 ? yil : yil - 1;
}

/**
 * İstemci dönem seçimini `[from, to]` aralığına çevirir (spec §0 K3, plan
 * "Arayüzler"). `bugun` her zaman İstanbul-çapalı bir `Date` olarak gelir;
 * bu fonksiyon yalnız onun UTC getter'larla okunan takvim günü
 * bileşenlerini kullanır (saat diliminden bağımsız, deterministik).
 */
export function donemAraligi(secim: Exclude<AnalitikDonem, 'ozel'>, bugun: Date, cariYil: string): TarihAraligi {
  const bYil = bugun.getUTCFullYear();
  const bAy = bugun.getUTCMonth();
  const bGun = bugun.getUTCDate();
  const bugunMetni = utcTarihMetni(bugun);

  switch (secim) {
    case 'buAy': {
      const ayBasi = new Date(Date.UTC(bYil, bAy, 1));
      return { from: utcTarihMetni(ayBasi), to: bugunMetni };
    }
    case 'gecenAy': {
      const oncekiAyBasi = new Date(Date.UTC(bYil, bAy - 1, 1));
      const oncekiAySonu = new Date(Date.UTC(bYil, bAy, 0)); // bu ayın 0. günü = önceki ayın son günü
      return { from: utcTarihMetni(oncekiAyBasi), to: utcTarihMetni(oncekiAySonu) };
    }
    case 'son3Ay': {
      // `Date.UTC` negatif/taşan gün bileşenini otomatik ay/yıl sınırına
      // yayar (JS Date davranışı) — 90 gün öncesi TEK ifadeyle güvenle
      // hesaplanır.
      const ucAyOnce = new Date(Date.UTC(bYil, bAy, bGun - 90));
      return { from: utcTarihMetni(ucAyOnce), to: bugunMetni };
    }
    case 'egitimYili': {
      const ilkYil = EGITIM_YILI_DESENI.test(cariYil) ? Number(cariYil.slice(0, 4)) : ilkYilTahminEt(bugun);
      const baslangic = new Date(Date.UTC(ilkYil, 8, 1)); // 1 Eylül (0-tabanlı ay 8)
      const bitisUst = new Date(Date.UTC(ilkYil + 1, 7, 31)); // 31 Ağustos (0-tabanlı ay 7)
      const bugunGunu = Date.UTC(bYil, bAy, bGun);
      const bitis = bugunGunu < bitisUst.getTime() ? new Date(bugunGunu) : bitisUst;
      return { from: utcTarihMetni(baslangic), to: utcTarihMetni(bitis) };
    }
  }
}

/**
 * Aynı uzunlukta, aralığın HEMEN ÖNCESİndeki dönemi döner — RPC'nin ortak
 * kapı sırasındaki `v_gun := p_to - p_from + 1; v_o_from := p_from - v_gun;
 * v_o_to := p_from - 1;` aritmetiğiyle BİREBİR aynı (plan "Arayüzler").
 */
export function oncekiAralik(a: TarihAraligi): TarihAraligi {
  const from = metinToUtcTarih(a.from);
  const to = metinToUtcTarih(a.to);
  const gun = Math.round((to.getTime() - from.getTime()) / GUN_MS) + 1;
  const oncekiTo = new Date(from.getTime() - GUN_MS);
  const oncekiFrom = new Date(oncekiTo.getTime() - (gun - 1) * GUN_MS);
  return { from: utcTarihMetni(oncekiFrom), to: utcTarihMetni(oncekiTo) };
}

/**
 * Aralık `ANALITIK_ARALIK_TAVAN_GUN`ü (400) aşıyorsa `from`ı ileri çekerek
 * tam 400 güne kırpar (`to` SABİT kalır); aşmıyorsa aynen döner.
 */
export function araligiKirp(a: TarihAraligi): { aralik: TarihAraligi; kirpildi: boolean } {
  const from = metinToUtcTarih(a.from);
  const to = metinToUtcTarih(a.to);
  const gun = Math.round((to.getTime() - from.getTime()) / GUN_MS) + 1;
  if (gun <= ANALITIK_ARALIK_TAVAN_GUN) {
    return { aralik: a, kirpildi: false };
  }
  const yeniFrom = new Date(to.getTime() - (ANALITIK_ARALIK_TAVAN_GUN - 1) * GUN_MS);
  return { aralik: { from: utcTarihMetni(yeniFrom), to: a.to }, kirpildi: true };
}

// ════════════════════════════════════════════════════════════════════
// 2. StatDelta — ok yönü + yüzde (spec §0 K11).
// ════════════════════════════════════════════════════════════════════

export type DeltaYon = 'artis' | 'azalis' | 'sabit' | 'yok';

/**
 * `simdi`/`onceki` çiftinden StatDelta'nın ok yönünü ve yüzdesini türetir.
 * `onceki` `null`/`0` ya da `simdi` `null` ise karşılaştırma ANLAMSIZ → `yok`
 * (yüzde de `null`). Farkın mutlak değeri 0.05'in altındaysa `sabit` (nötr
 * ton) — küçük yuvarlama gürültüsü "artış/azalış" olarak GÖSTERİLMEZ.
 */
export function yuzdeDelta(simdi: number | null, onceki: number | null): { yuzde: number | null; yon: DeltaYon } {
  if (onceki === null || onceki === 0 || simdi === null) {
    return { yuzde: null, yon: 'yok' };
  }
  const fark = simdi - onceki;
  const yuzde = Math.round((fark / onceki) * 1000) / 10;
  if (Math.abs(fark) < 0.05) {
    return { yuzde, yon: 'sabit' };
  }
  return { yuzde, yon: fark > 0 ? 'artis' : 'azalis' };
}

// ════════════════════════════════════════════════════════════════════
// 3. RPC dönüş şemaları (spec §2.1-4..8) — `.strict()` KULLANILMAZ (ileri
//    uyum). Tüm oran alanları `z.number().nullable()` (payda 0 → RPC
//    `null` döner). Tarih `'YYYY-MM-DD'`, ay `'YYYY-MM'`, hafta ISO hafta
//    başı `'YYYY-MM-DD'` — üçü de düz `z.string()`.
// ════════════════════════════════════════════════════════════════════

// §2.1-4 — analytics_attendance (SQL: 20260924110000_g87_analytics_a.sql).
export const analyticsAttendanceSchema = z.object({
  ozet: z.object({
    oran: z.number().nullable(),
    onceki_oran: z.number().nullable(),
    isaretli_gun: z.number(),
    okul_gunu: z.number(),
  }),
  seri: z.array(
    z.object({
      gun: z.string(),
      present: z.number(),
      late: z.number(),
      excused: z.number(),
      absent: z.number(),
      oran: z.number().nullable(),
    }),
  ),
  siniflar: z.array(
    z.object({
      class_id: z.string(),
      name: z.string(),
      oran: z.number().nullable(),
      kayit: z.number(),
    }),
  ),
  devamsizlar: z.array(
    z.object({
      child_id: z.string(),
      ad: z.string(),
      absent: z.number(),
      excused: z.number(),
    }),
  ),
  mazeret: z.object({
    pending: z.number(),
    approved: z.number(),
    rejected: z.number(),
  }),
});
export type AnalyticsAttendance = z.infer<typeof analyticsAttendanceSchema>;

// §2.1-5 — analytics_children (SQL: 20260924110000_g87_analytics_a.sql).
export const analyticsChildrenSchema = z.object({
  ozet: z.object({
    aktif: z.number(),
    yeni_kayit: z.number(),
    onceki_yeni_kayit: z.number(),
  }),
  yeni_kayit_seri: z.array(z.object({ ay: z.string(), sayi: z.number() })),
  durum: z.object({
    active: z.number(),
    on_leave: z.number(),
    graduated: z.number(),
    left: z.number(),
  }),
  yas_grubu: z.array(z.object({ age_group: z.string(), sayi: z.number() })),
  kampus: z.array(z.object({ location_id: z.string(), ad: z.string(), sayi: z.number() })),
  doluluk: z.array(
    z.object({
      class_id: z.string(),
      name: z.string(),
      capacity: z.number().nullable(),
      mevcut: z.number(),
    }),
  ),
});
export type AnalyticsChildren = z.infer<typeof analyticsChildrenSchema>;

// §2.1-7 — analytics_cards (SQL: 20260924120000_g87_analytics_b.sql).
export const analyticsCardsSchema = z.object({
  tahsilat: z.object({
    faturalanan: z.number(),
    tahsil: z.number(),
    oran: z.number().nullable(),
    onceki_oran: z.number().nullable(),
    gecikmis: z.number(),
  }),
  kura: z
    .object({
      lottery_id: z.string(),
      period: z.string(),
      title: z.string(),
      status: z.string(),
      basvuru: z.number(),
      kontenjan: z.number(),
      yerlesen: z.number(),
    })
    .nullable(),
});
export type AnalyticsCards = z.infer<typeof analyticsCardsSchema>;
