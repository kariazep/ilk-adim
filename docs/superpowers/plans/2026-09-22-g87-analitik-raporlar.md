# G87 — Analitik Raporlar (C4 + C10 export tavanı) — Uygulama Planı

> **For agentic workers:** `fable-opus-sonnet` ile DÖRT dalga (A: SQL + shared + izin · B: `/reports/analytics` UI · C: Duyurular Analitik sekmesi +
> veli portalı okundu · D: platform export EF xlsx). Fable kod yazmaz. Her Workflow çağrısından ÖNCE `cd "E:/Proje/Kayıt"`. Temiz çalışma ağacıyla
> başlanır. Brainstorming sınıflandırması: **architectural**; spec `docs/superpowers/specs/2026-09-22-g87-analitik-raporlar-design.md` (`22894edc`);
> kullanıcı spec onayı 2026-09-22 "Onay — planı yaz". **e2e kabulü YALNIZ Opus kapısında ölçülür** (Sonnet build koşamaz, `dist` bayat kalır —
> G86 dersi 3); Sonnet'ler e2e spec'ini YAZAR ama koşmaz.

**Hedef:** owner/admin için `/reports/analytics` (dönem + kampüs + dört blok + StatDelta + grafik + Excel), yeni `analytics.view` izni, duyuru okunma
takibi (`announcement_reads` + veli portalı yazımı + Duyurular "Analitik" sekmesi), platform export'unun sunucuda xlsx üretimi (tavan 50 000).

**Mimari:** spec §0 K1–K15. Toplama DEFINER RPC'lerde (`[p_from, p_to]`; önceki aralık sunucuda), sözleşme `@shared/analytics` (zod), recharts ikinci
izinli dosya `features/analytics/components/grafikler.tsx` (lazy chunk), renk yardımcısı `lib/grafik-renk.ts`e taşınır, StatDelta `components/ui`.

**Stack:** PostgreSQL/pgTAP · React 19 + TanStack Query + recharts (mevcut) · exceljs (web mevcut; EF `npm:exceljs@4.4.0` — kullanıcı onaylı) · Deno EF ·
vitest/RTL · Playwright.

**Spec:** `docs/superpowers/specs/2026-09-22-g87-analitik-raporlar-design.md` — plan spec'in K numaralarına başvurur.

---

## §0 Keşif kaydı (Fable, 2026-09-22 — tüm yollar `ls`/`test -f` ile doğrulandı)

| # | Bulgu |
|---|---|
| F1 | `role_can` son tanım `20260910100000_g58_child_view_kaldir.sql:37-` (`language sql`, `case p_permission … when 'attendance.history' then p_role in ('owner','admin')`); pgTAP `43_role_can.sql` `plan(25)` örneklem; `packages/shared/src/permissions.ts` `PERMISSIONS` (`'summaries.view': ['owner','admin']` :196) + `apps/web/tests/shared/permissions-bekci.test.ts` `BEKLENEN` fikstürü (`toEqual`). |
| F2 | `95_g40_grant_paritesi.sql:165-168` assert 10: authenticated SELECT'siz tablo listesi `'drivers, guardians, lottery_entry_secrets, lottery_secrets, mfa_recovery_codes, payments, platform_announcements, prereg_submissions, purge_queue, subscriptions'` (alfabetik; açıklama "10 tablo"). `announcement_reads` başa eklenir → 11. |
| F3 | `bulletin_reads` (`organization_id,id,bulletin_id,guardian_user_id,read_at`; unique `(bulletin_id, guardian_user_id)`); `mark_bulletin_read` (`20260815130000:580-`) parent kapısı + `guardian_sees_class_on(p_class_id, p_on)`. `announcements`: `audience in ('all','classes','staff')`, `class_ids`, `published_at`, `location_id`, `deleted_at`; RLS `announcements_select` parent için `published_at is not null` + hedef kuralı (Sonnet-A politika metnini `pg_policies`ten okur ve `mark_announcements_read` görünürlüğünü AYNI ifadeyle kurar). |
| F4 | Kaynak tablolar: `attendance(status in present/absent/late/excused, date, class_id, location_id)`, `daily_reports(published_at, date, location_id)`, `daily_bulletins(status, bulletin_date, class_id, location_id)`, `bulletin_reads`, `messages(created_at; kampüssüz)`, `children(status in active/on_leave/graduated/left, enrollment_date, class_id, location_id, deleted_at)`, `classes(capacity, age_group, location_id, deleted_at)`, `guardians(user_id)`, `child_guardians`, `invoices(status in pending/partial/paid/overdue/cancelled, due_date, amount, location_id, deleted_at)`, `payments(invoice_id, amount, paid_at)`, `lotteries(period, status, quota, location_id)`, `applications(period, status, deleted_at, location_id)`, `lottery_results(outcome in placed/reserve)`, `absence_notices(status in pending/approved/rejected, date_from, date_to, location_id)`, `organization_settings.current_academic_year`. İndeksler var: `attendance(organization_id,date)`, `daily_reports(organization_id,date)`, `announcements(organization_id,published_at)`. |
| F5 | `admin_log_export(p jsonb)` `20260914100000:386-420` `v_satir > 2000 → gecersiz_girdi`; audit `platform.export`. Platform EF `platform-admin/index.ts`: `json()` yardımcısı, `assertRate(serviceClient(), …, 300, 300)`, `const { action } = body`, `if (action === '…')` zinciri; npm import kalıbı `lottery-report/index.ts:237` `await import('npm:pdf-lib@^1.17.1')`. |
| F6 | `use-excel-aktar.ts` sözleşmesi: `useExcelAktar<T,I>({ liste, filtreOzeti, filtre, sayfalayici, kolonlar: ExcelKolon<T>[], dosyaAdiGovdesi, sayfaAdi }) → { aktar, calisiyor, ilerleme }`; `EXPORT_TAVAN = 2000`; tüketiciler `routes/admin/organizations/index.tsx`, `routes/admin/requests.tsx`, `features/platform-admin/components/audit-listesi.tsx`; test `apps/web/tests/features/use-excel-aktar.test.ts` (+ `tests/routes/admin-{organizations,requests,audit}.test.tsx` hook'u mock'lar). Metinler `PLATFORM_ADMIN_METIN.disaAktar.*` (:885-). |
| F7 | recharts yalnız `features/finance/components/finans-grafikler.tsx` (:44 `temaRengi`, :58 `grafikRenkleriniOku`); `tests/routes/finance-analytics.test.tsx` `finans-grafikler-…` test-id; `tests/features/kart-basligi-paritesi.test.ts` dosya adını sayar. Bekçi testi YOK (kural = bundle kanıtı). |
| F8 | `components/ui/stat.tsx` `Stat({label, value, hint?, tone?, action?})`; showcase kaydı `routes/dev/showcase.tsx` (import + entry listesi); `nav-items.ts:286-292` kategori `{ id: 'rol-ozetleri', baslik: NAV_METIN.kategori.rolOzetleri, items: [OGRETMEN_OZETI, VELI_OZETI] }`; `tests/nav-items-ozet.test.ts` son kategori/iki öğe/`summaries.view` assert'leri. |
| F9 | Duyurular: `routes/announcements/index.tsx:534` `sekme === 'analitik' ? <YakindaSekme …>`; `tests/routes/announcements-index.test.tsx:327` "5 sekme (3 gerçek + 2 Yakında)" + :365 Yakında açıklaması assert'i. Veli portalı: `features/parent-portal/api.ts:398 useVeliDuyurular` (`fetchAnnouncements` + `filterAnnouncementsForRole`), `components/duyurular-karti.tsx` tüketir; test `tests/features/parent-portal-api.test.ts`. |
| F10 | Yardımcılar: `hooks/use-locations.tsx useLocations()` (`activeLocationId`, `locations`), `features/academic-year/use-cari-yil.ts useCariYil(orgId) → {yil, kaynak, isPending}`, `components/ui/{date-picker,select,page-header,unauthorized-state,empty-state,skeleton}`, `components/layout/page-container`, `lib/excel.ts xlsxIndir({dosyaAdiGovdesi, sayfaAdi, kolonlar: ExcelKolon<T>[], satirlar})`. e2e yardımcıları `e2e/helpers/kurulum.ts` (`yeniOkulKur`, `cocukEkle`, `siniflariGetir`, `davetTokenGetir`, `platformYetkilisiKur`), `helpers/giris.ts` (`uiGirisYap`); veli portalı giriş kalıbı `veli-portal.spec.ts:57-63` (`/invite/<token>`). |
| F11 | Damgalar: A `20260924110000_g87_analytics_a.sql`, B `20260924120000_g87_analytics_b.sql`; pgTAP `127_g87_analytics_a.sql`, `128_g87_analytics_b.sql`. CLAUDE.md damga Fable kapanışta `20260924120000`. |

## Küresel kısıtlar

- CLAUDE.md aynen: ham `<button>`/hex/`dark:` yok; metinler `messages.ts`; migration rollback yorumu; fonksiyon üçlü revoke + açık grant; `not in (select`
  yasak; yeni tablo "kimse erişemez" doğar (`announcement_reads` grant YOK → `95_g40` listesi); 4 durum; Badge 5 tone.
- Yeni npm paketi YOK (web). EF `npm:exceljs@4.4.0` yalnız Dalga D `export-xlsx.ts` içinde lazy `import()` (kullanıcı onayı 2026-09-22).
- recharts yalnız `finans-grafikler.tsx` + `features/analytics/components/grafikler.tsx` (lazy `import()` ile tüketilir; `check:bundle` ilk yükleme değişmez).
- `@shared/analytics` zod'lu: e2e spec'leri onu DEĞER olarak ithal etmez; `features/analytics/messages.ts` ve `announcements/messages.ts` zod'lu
  modül ithal ETMEZ (`tests/e2e-import-zinciri-bekcisi.test.ts`).
- Sonnet'ler `npm run build` KOŞMAZ, e2e KOŞMAZ; hedefli `vitest run` + `tsc --noEmit`; Sonnet-A (SQL) `npx -y supabase@2.116.0 db reset` + `test db`.
- Kabul ölçütleri ölçülebilir (komut + çıktı). Kanıtsız beyan = ret. Negatif senaryo zorunlu (G86 dersi 1: "tek savunma bu mu?").

## Arayüzler (Opus bölmeden ÖNCE sabit)

**RPC imzaları (Dalga A):**
```sql
public.mark_announcements_read(p_organization_id uuid, p_ids uuid[]) returns int          -- parent; eklenen satır sayısı
public.analytics_attendance(p_org uuid, p_from date, p_to date, p_location_id uuid default null) returns jsonb
public.analytics_children(p_org uuid, p_from date, p_to date, p_location_id uuid default null) returns jsonb
public.analytics_communication(p_org uuid, p_from date, p_to date, p_location_id uuid default null) returns jsonb
public.analytics_cards(p_org uuid, p_from date, p_to date, p_location_id uuid default null) returns jsonb
public.analytics_announcements(p_org uuid, p_from date, p_to date, p_location_id uuid default null) returns jsonb
```
Ortak kapı sırası: `p_org null` → `gecersiz_girdi` · `role_can(coalesce(current_role(p_org),''),'analytics.view')` değilse `yetkisiz` · `p_to < p_from`
ya da `p_to - p_from > 400` → `gecersiz_girdi` · `p_location_id` verildiyse `current_location_ids(p_org)` içinde değilse `gecersiz_girdi` · önceki aralık:
`v_gun := p_to - p_from + 1; v_o_from := p_from - v_gun; v_o_to := p_from - 1`. Dönüş şekilleri spec §2.1 (4-8) BİREBİR; sayılar `int`, oranlar
`numeric(5,2)` → JSON number (0-100, yüzde) ya da `null` (payda 0). Tarihler `'YYYY-MM-DD'`, aylar `'YYYY-MM'`, haftalar ISO hafta başı `'YYYY-MM-DD'`.

**`packages/shared/src/analytics.ts` (Dalga A Sonnet-B yazar):**
```ts
import { z } from 'zod';
export const ANALITIK_DONEMLER = ['buAy', 'gecenAy', 'son3Ay', 'egitimYili', 'ozel'] as const;
export type AnalitikDonem = (typeof ANALITIK_DONEMLER)[number];
export const ANALITIK_ARALIK_TAVAN_GUN = 400;
export interface TarihAraligi { from: string; to: string }                       // 'YYYY-MM-DD'
export function donemAraligi(secim: Exclude<AnalitikDonem,'ozel'>, bugun: Date, cariYil: string): TarihAraligi;
   // buAy: ayın 1'i–bugün · gecenAy: önceki ayın 1'i–son günü · son3Ay: (bugün-90 gün)–bugün · egitimYili: cariYil 'YYYY-YYYY' → 1 Eyl–31 Ağu (to = min(bugün, 31 Ağu))
export function oncekiAralik(a: TarihAraligi): TarihAraligi;                     // aynı gün sayısı, hemen önce
export function araligiKirp(a: TarihAraligi): { aralik: TarihAraligi; kirpildi: boolean }; // > 400 gün → from ileri çekilir
export type DeltaYon = 'artis' | 'azalis' | 'sabit' | 'yok';
export function yuzdeDelta(simdi: number | null, onceki: number | null): { yuzde: number | null; yon: DeltaYon };
   // onceki null/0 ya da simdi null → {null,'yok'}; |fark| < 0.05 → 'sabit'
export const analyticsAttendanceSchema, analyticsChildrenSchema, analyticsCommunicationSchema, analyticsCardsSchema, analyticsAnnouncementsSchema; // spec §2.1 şekilleri, `.strict()` DEĞİL (ileri uyum), oranlar z.number().nullable()
export type AnalyticsAttendance = z.infer<…>; // beşi için
```

**`features/analytics/api.ts` (Dalga B Sonnet-A):** `analyticsKeys.blok(orgId, blok: 'attendance'|'children'|'communication'|'cards', from, to, kampus)`,
`fetchAnalyticsAttendance(orgId, aralik, locationId?)` … dört fonksiyon (rpc + schema.parse). **`use-analitik.ts`:** `useAnalitik(aralik, locationId) →
{ attendance, children, communication, cards }` her biri `UseQueryResult` (enabled `orgId && can('analytics.view')`, `placeholderData: keepPreviousData`).
**`donem.ts`:** `useDonemSecimi() → { secim, aralik, kirpildi, setSecim, setOzel }` (URL `?donem=&from=&to=`; `useCariYil`).

**Bileşen props (B-A yazar, B-B tüketir):**
```ts
// components/ui/stat-delta.tsx
export interface StatDeltaProps extends Omit<StatProps,'hint'> { delta: { yuzde: number | null; yon: DeltaYon }; iyiYon?: 'artis' | 'azalis'; deltaEtiketi: string; hint?: string }
// features/analytics/components/blok-kabugu.tsx
export function BlokKabugu(p: { baslik: string; aciklama?: string; durum: 'yukleniyor' | 'bos' | 'hata' | 'hazir'; hataMetni?: string; onTekrar?: () => void; excel?: { dosyaAdiGovdesi: string; sayfalar: ExcelSayfa[] }; children: ReactNode })
// components/excel-aktar-dugmesi.tsx
export interface ExcelSayfa { sayfaAdi: string; kolonlar: ExcelKolon<Record<string, string | number | null>>[]; satirlar: Record<string, string | number | null>[] }
export function ExcelAktarDugmesi(p: { dosyaAdiGovdesi: string; sayfalar: ExcelSayfa[] })   // lib/excel.ts bosWorkbook + sayfaEkle + workbookIndir
// components/grafikler.tsx (recharts; default export nesnesi lazy import edilir)
export function KatilimSerisi(p: { seri: AnalyticsAttendance['seri'] }), YeniKayitSerisi(p: { seri: {ay: string; sayi: number}[] }), MesajSerisi(p: { seri: {hafta: string; sayi: number}[] }), DagilimCubugu(p: { satirlar: {etiket: string; deger: number}[] }), DuyuruAylik(p: { aylik: {ay: string; all: number; classes: number; staff: number}[] })
// components/donem-secici.tsx
export function DonemSecici(p: { secim: AnalitikDonem; aralik: TarihAraligi; kirpildi: boolean; onSecim: (s: AnalitikDonem) => void; onOzel: (a: TarihAraligi) => void })
```
Grafik bileşenleri `React.lazy(() => import('./grafikler').then(m => ({ default: m.KatilimSerisi })))` kalıbıyla blok içinden yüklenir (Suspense → Skeleton).

**Dalga C:** `features/announcements/api.ts` `fetchAnnouncementAnalytics(orgId, aralik, locationId?) → AnalyticsAnnouncements` (rpc `analytics_announcements`) ·
`features/parent-portal/api.ts` `markAnnouncementsRead(orgId, ids: string[]) → Promise<number>` (rpc `mark_announcements_read`).

**Dalga D:** EF `platform-admin` `action: 'export'` gövde `{ action: 'export', liste: 'okullar'|'talepler'|'denetim', filtre: Record<string, unknown> }` →
`200` `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet` + `Content-Disposition: attachment; filename="<dosyaAdi>-<YYYY-MM-DD>.xlsx"` +
`X-Satir-Sayisi: <n>` + `X-Tavan-Asildi: 0|1`; hata JSON `{error}` (`gecersiz_girdi` / `yetkisiz` / `hiz_siniri`). İstemci `features/platform-admin/api/export.ts`
`exportXlsx({ liste, filtre }) → { blob: Blob; satirSayisi: number; tavanAsildi: boolean }` (`supabase.functions.invoke('platform-admin', { body, headers })`
ikili yanıtı `Blob` olarak alır — Sonnet-B supabase-js `invoke`in `responseType`/`Blob` davranışını doğrular; olmazsa `fetch` + `Authorization` başlığı).

---

## Dalga A — SQL + shared + izin (1 koşu · `G87-A`) — Sonnet-A ‖ Sonnet-B

### Sonnet-A — izin + tablo + okundu + yoklama/öğrenci RPC'leri (yalnız bu dosyalar)
- Create: `supabase/migrations/20260924110000_g87_analytics_a.sql`
- Create: `supabase/tests/database/127_g87_analytics_a.sql`
- Modify: `supabase/tests/database/43_role_can.sql` (plan 25 → 29; `analytics.view` owner/admin true, teacher/parent false)
- Modify: `supabase/tests/database/95_g40_grant_paritesi.sql` (assert 10 listesi `announcement_reads, drivers, …` + açıklama "11 tablo")

Adımlar: (1) rollback yorumu; (2) `role_can` `create or replace` — `20260910100000:37-` gövdesi AYNEN + `when 'analytics.view' then p_role in ('owner','admin')`
(başka satır değişmez; Opus diff ile doğrular); (3) `announcement_reads` (spec K8) + `alter table … enable row level security` + index; grant YOK; (4)
`mark_announcements_read` (K8; görünürlük = `announcements_select` politikasının parent koluyla aynı ifade; `> 200` id → `gecersiz_girdi`; `on conflict do
nothing`; dönüş `int`); (5) `analytics_attendance` (spec §2.1-4; K5 oran; `devamsizlar` ad = `first_name || ' ' || last_name`; `siniflar` yalnız aralıkta
kaydı olan sınıflar; `mazeret` = `absence_notices` `date_from <= p_to and date_to >= p_from`); (6) `analytics_children` (§2.1-5; K6); (7) her fonksiyon
`security definer set search_path = public` + üçlü revoke + `grant execute … to authenticated`; (8) pgTAP 127 plan(N ≥ 24): role_can 4 assert → 43'e;
127: `announcement_reads` RLS açık (`relrowsecurity`), anon/authenticated `select/insert` yok (`has_table_privilege`), `has_function` ×3, ACL anon ×3;
fikstür: iki org, kampüs ×2, sınıf ×2, çocuk ×4 (biri `deleted_at`, biri başka kampüs), veli (portal `user_id`) + `child_guardians`, teacher üyesi,
parent üyesi; yayımlanmış duyuru ×2 (`all` + `classes`) + yayımlanmamış ×1 + org B duyurusu; attendance 2 gün × 3 çocuk; absence_notices ×2. Assert'ler:
parent `mark` → 2 (görünür iki), tekrar → 0, yayımlanmamış/org B/başka sınıf id'leri EKLENMEZ (toplam satır 2), teacher `mark` → `throws_ok yetkisiz`, 201 id →
`gecersiz_girdi`; `analytics_attendance`: teacher `yetkisiz`, org B kurucusu org A verisini GÖRMEZ (seri boş), `ozet.oran` beklenen değer, `seri` uzunluğu
= 2, `siniflar` 1 satır oran, `devamsizlar` ilk satır en çok absent, `mazeret.pending`, `p_location_id` başka kampüs çocuğunu dışlar, `onceki_oran` (önceki
aralıkta farklı veri → farklı sayı), `p_to < p_from` → `gecersiz_girdi`, 401 gün → `gecersiz_girdi`; `analytics_children`: `yeni_kayit_seri` ay kırılımı,
`durum.active`, `doluluk[0].capacity/mevcut`, `yas_grubu` `'sinifsiz'` satırı. (9) Kanıt: `db reset` + `test db` (Sonnet-B'nin 128'i ile birlikte) →
Files=133, PASS.

### Sonnet-B — iletişim/kart/duyuru RPC'leri + export tavanı + shared + izin fikstürü (yalnız bu dosyalar)
- Create: `supabase/migrations/20260924120000_g87_analytics_b.sql`
- Create: `supabase/tests/database/128_g87_analytics_b.sql`
- Create: `packages/shared/src/analytics.ts`
- Create: `apps/web/tests/shared/analytics.test.ts`
- Modify: `packages/shared/src/permissions.ts` (`'analytics.view': ['owner', 'admin']` — `summaries.view` satırından SONRA, yorum: "G87 — /reports/analytics
  + Duyurular Analitik; role_can()'da VAR (RPC kapısı)")
- Modify: `apps/web/tests/shared/permissions-bekci.test.ts` (`BEKLENEN` aynı satır)

Adımlar: (1) rollback yorumu; (2) `analytics_communication` (§2.1-6; K7: `beklenen` = aktif çocuk × hafta içi gün; bülten hedef = `guardians.user_id not null`
∧ `guardian_sees_class_on(b.class_id, b.bulletin_date)` yerine SAYIM için: bültenin sınıfındaki aktif çocukların portal hesaplı velileri; duyuru hedef K8);
(3) `analytics_cards` (§2.1-7; K9: `tahsil` = `payments.amount` toplamı `paid_at ∈ aralık` ve faturası aralıkta vadeli; `kura` = `lotteries` `period =
kura dönemi` (cari yıl + 1 kuralı: `public.cari_egitim_yili(p_org, p_bugun)` [G67 migration, mevcut] → `'YYYY-YYYY'` → bir yıl ileri) en yeni satır; `basvuru` = `applications` aynı period, `deleted_at null`; `yerlesen` =
`lottery_results.outcome='placed'`); (4) `analytics_announcements` (§2.1-8); (5) `admin_log_export` `create or replace` — gövde AYNEN, yalnız
`v_satir > 2000` → `> 50000` (+ revoke/grant satırları aynen); (6) revoke/grant; (7) pgTAP 128 plan(N ≥ 16): `has_function` ×3, anon ACL ×3, teacher
`yetkisiz` ×1, org izolasyonu ×1, `gunluk_rapor.oran` (yayımlanmamış rapor SAYILMAZ), `bulten.oran` (portal hesapsız veli paydada DEĞİL), `duyuru.okunma_orani`
(`announcement_reads` fikstürü — Sonnet-A'nın tablosu; 128 fikstürü kendi satırlarını `insert` eder), `mesaj_seri` hafta kırılımı, `tahsilat.oran`
(paid + partial ödemesi; cancelled dışarıda), `gecikmis`, `kura` null (yoksa) ve dolu (varsa), `analytics_announcements` satır `hedef/okuyan/oran` +
`staff` hedefi `oran null` + `aylik`, `admin_log_export` 50000 kabul / 50001 `gecersiz_girdi`; (8) `analytics.ts` Arayüzler'deki gibi + testler
(`donemAraligi` beş seçenek — sabit `bugun` fikstürü, Ağustos/Eylül sınırı; `oncekiAralik`; `araligiKirp`; `yuzdeDelta` 0/null/sabit; beş şema geçerli
örnek + hatalı reddi); (9) Kanıt: `db reset` + `test db` 133 PASS; `npx vitest run tests/shared/analytics.test.ts tests/shared/permissions-bekci.test.ts`;
`tsc --noEmit` (packages/shared).

### Opus kapısı (Dalga A)
Sahiplik; `tsc` (web + shared); eslint; `db reset` + `test db` (133 dosya, ≥ 6209 + 40); `npx vitest run tests/shared/analytics.test.ts
tests/shared/permissions-bekci.test.ts`; `grep -c "not in (select" supabase/migrations/20260924110000* supabase/migrations/20260924120000*` → 0;
`role_can` diff'i tek satır ekleme; mutasyon: (a) `mark_announcements_read` görünürlük kesişimini kaldır → 127 kırmızı; (b) `analytics_attendance` rol
kapısını kaldır → teacher testi kırmızı; (c) `analytics_communication` günlük raporda `published_at is not null` kaldır → 128 kırmızı; (d)
`admin_log_export` 50000 → 2000 → 128 kırmızı; (e) `yuzdeDelta` sabit eşiğini kaldır → shared test kırmızı.

**Kabul (Dalga A):** kapılar yeşil; `95_g40` 11 tablo; `43_role_can` plan(29); `announcement_reads` grant'siz.

---

## Dalga B — `/reports/analytics` (1 koşu · `G87-B`, Dalga A commit'lendikten sonra) — Sonnet-A ‖ Sonnet-B

### Sonnet-A — altyapı bileşenleri + veri katmanı (yalnız bu dosyalar)
- Create: `apps/web/src/components/ui/stat-delta.tsx` · `apps/web/src/routes/dev/showcase/stat-delta-section.tsx`
- Modify: `apps/web/src/routes/dev/showcase.tsx` (import + entry)
- Create: `apps/web/src/lib/grafik-renk.ts` (`temaRengi`, `grafikRenkleriniOku` → genel: `temaRengi(cssDegiskeni)` + `grafikTemelRenkleri(): {bar, izgara,
  eksenMetni, basari, tehlike, uyari, vurgu}`) · Modify: `apps/web/src/features/finance/components/finans-grafikler.tsx` (yerel `temaRengi`/`grafikRenkleriniOku`
  silinir, `lib/grafik-renk` ithal edilir; `GrafikRenkleri` eşlemesi aynen: gelir=basari, gider=tehlike, bar, izgara, eksenMetni — davranış/test-id
  DEĞİŞMEZ)
- Create: `apps/web/src/features/analytics/api.ts` · `messages.ts` · `donem.ts` · `use-analitik.ts` · `components/grafikler.tsx` ·
  `components/donem-secici.tsx` · `components/blok-kabugu.tsx` · `components/excel-aktar-dugmesi.tsx`
- Create: `apps/web/tests/components/stat-delta.test.tsx` · `apps/web/tests/features/analytics/use-analitik.test.tsx` · `apps/web/tests/features/analytics/donem.test.tsx`
  · `apps/web/tests/features/analytics/blok-kabugu.test.tsx`

Adımlar: StatDelta (spec K11; `Stat`i sarar, delta satırı `▲ %12,5` / `▼` / `—` / "karşılaştırma yok"; `iyiYon` ile ton `success`/`danger`, `sabit`/`yok`
nötr; `aria-label` metni `deltaEtiketi`); showcase bölümü dört yön × iki iyiYon; `grafikler.tsx` (recharts; `finans-grafikler` kalıbı: tema
dinleyicisi, tooltip, `data-testid="analitik-grafik-<ad>"`, `ResponsiveContainer` yükseklik token/`h-64`); `donem-secici` (Select 5 seçenek + `ozel`de iki
DatePicker `disableFuture`; `kirpildi` uyarısı `ANALYTICS_METIN.donem.kirpildi`); `blok-kabugu` 4 durum (Skeleton / EmptyState / hata + "Tekrar dene" /
içerik) + sağ üst `ExcelAktarDugmesi`; `excel-aktar-dugmesi` `bosWorkbook` + `sayfaEkle` × n + `workbookIndir`; `api.ts`/`use-analitik.ts`/`donem.ts`
Arayüzler. Testler: StatDelta dört yön + iyiYon tonları + `yok`; `use-analitik` dört sorgu tek `orgId`de, izinsiz `enabled=false` (rpc çağrılmaz);
`donem` URL senkronu + eğitim yılı aralığı + kırpma; `blok-kabugu` 4 durum + Excel çağrısı (lib/excel mock). Kanıt: hedefli vitest + `tests/routes/
finance-analytics.test.tsx` (taşıma sonrası yeşil) + `tests/design-guard.test.ts` + `tsc`.

### Sonnet-B — bloklar + rota + nav + e2e (yalnız bu dosyalar)
- Create: `apps/web/src/features/analytics/components/yoklama-blogu.tsx` · `ogrenci-blogu.tsx` · `iletisim-blogu.tsx` · `kartlar-blogu.tsx`
- Create: `apps/web/src/routes/reports/analytics.tsx`
- Modify: `apps/web/src/routes/router.tsx` (lazy `ReportsAnalyticsPage`, `/reports/analytics` `/reports/new` satırının yanına)
- Modify: `apps/web/src/components/layout/nav-items.ts` (`ANALITIK` öğesi `{ label: NAV_METIN.oge.analitik, to: '/reports/analytics', icon: BarChart3,
  izin: 'analytics.view' }`; kategori `id: 'raporlar'`, `baslik: NAV_METIN.kategori.raporlar`, items `[ANALITIK, OGRETMEN_OZETI, VELI_OZETI]`)
- Modify: `apps/web/src/components/layout/messages.ts` (`kategori.raporlar: 'Raporlar'` — `rolOzetleri` anahtarı SİLİNİR; `oge.analitik: 'Analitik'`)
- Modify: `apps/web/tests/nav-items-ozet.test.ts` (kategori id/başlık/üç öğe/izinler: ANALITIK `analytics.view`, diğer ikisi `summaries.view`)
- Create: `apps/web/tests/routes/reports-analytics.test.tsx` · `apps/web/tests/features/analytics/bloklar.test.tsx`
- Create: `apps/web/e2e/analitik.spec.ts` (YAZAR, KOŞMAZ)

Adımlar: bloklar spec §3.2 (yoklama: 3 StatDelta [katılım oranı iyiYon artis · işaretli gün · mazeret bekleyen] + `KatilimSerisi` + sınıf tablosu +
devamsız listesi; öğrenci: 2 StatDelta [aktif, yeni kayıt] + `YeniKayitSerisi` + durum/yaş/kampüs `DagilimCubugu` + doluluk tablosu (kapasite aşımı
`Badge` danger); iletişim: 3 StatDelta [günlük rapor oranı, bülten okunma, duyuru okunma] + `MesajSerisi`; kartlar: tahsilat StatDelta + gecikmiş + kura
kartı (`Stat` + durum Badge tone neutral/accent) + "Finans analitiğine git" / "Kura sonuçlarına git" Link); her blok `BlokKabugu` + Excel sayfaları (blok başına
1-3 sayfa; kolonlar `ANALYTICS_METIN.excel.*`); rota: `PageContainer` + `PageHeader` + `DonemSecici` + kampüs bilgisi (aktif kampüs adı; `useLocations`) +
dört blok; `can('analytics.view')` değilse `UnauthorizedState`; e2e: kurucu `yeniOkulKur` + sınıf + 2 çocuk + REST ile 1 gün yoklama (`attendance`
insert `helpers/kurulum` `girisYap` token'ıyla PostgREST; Sonnet-B mevcut `cocukEkle` kalıbını kopyalar) → `/reports/analytics` → dört blok başlığı
görünür → yoklama oranı `%` metni → dönem "Geçen ay" → boş durum metni → Excel düğmesi `download` olayı (`page.waitForEvent('download')`, dosya adı
`.xlsx`). Testler: rota (yetkisiz / dört blok / Excel) + bloklar (4 durum, StatDelta yönleri, doluluk aşımı rozeti) — Sonnet-A'nın bileşenleri `vi.mock`
ile SAHTELENMEZ (gerçek bileşen, recharts `grafikler` lazy modülü mock'lanır). Kanıt: hedefli vitest + `nav-items-ozet` + `e2e-import-zinciri-bekcisi`
+ `tsc`.

### Opus kapısı (Dalga B)
Sahiplik; `tsc`; eslint; Sonnet'lerin testleri + `finance-analytics` + `design-guard` + `appshell-lazy-guard` (varsa); `npm run build` + `check:bundle`
(ilk yükleme ≤ 260 KB — recharts ilk yüklemede DEĞİL: `dist` chunk listesinde recharts yalnız lazy chunk'ta); e2e `analitik` 1/1 + `temel-akis`
(regresyon); görsel: `/reports/analytics` ve `/dev/showcase#stat-delta` DOM turu (dört blok, delta ok yönleri, koyu tema token'ları); mutasyon: (a)
StatDelta `iyiYon` tersine → test kırmızı; (b) blok-kabugu hata durumunda "Tekrar dene" kaldır → test kırmızı; (c) rota izin kapısını kaldır →
yetkisiz testi kırmızı; (d) nav izin `summaries.view` yap → nav testi kırmızı.

**Kabul (Dalga B):** kapılar yeşil; `grep -rln "from 'recharts'" apps/web/src` → tam 2 dosya; `NAV_METIN.kategori.rolOzetleri` repo'da 0.

---

## Dalga C — Duyurular Analitik sekmesi + veli portalı okundu (1 koşu · `G87-C`) — Sonnet-A ‖ Sonnet-B

### Sonnet-A — sekme (yalnız bu dosyalar)
- Create: `apps/web/src/features/announcements/components/analitik-sekmesi.tsx`
- Modify: `apps/web/src/features/announcements/api.ts` (`fetchAnnouncementAnalytics` + `announcementKeys.analitik(orgId, from, to, kampus)`)
- Modify: `apps/web/src/features/announcements/messages.ts` (`yakinda.analitik` SİLİNİR; `analitik: { baslik, aciklama, kolon: {…}, bos, hedefYok, excel }`)
- Modify: `apps/web/src/routes/announcements/index.tsx` (`sekme === 'analitik'` → `<AnalitikSekmesi />`; `YakindaSekme` yalnız toplu-iletisim)
- Modify: `apps/web/tests/routes/announcements-index.test.tsx` (:327 "5 sekme (4 gerçek + 1 Yakında)"; :365 yalnız Toplu İletişim Yakında; yeni: analitik
  sekmesi tablo satırı + `staff` hedefinde "—" + izinsiz `UnauthorizedState`)
- Create: `apps/web/tests/features/announcements-analitik.test.tsx`

Adımlar: sekme = `DonemSecici` (Dalga B bileşeni) + `BlokKabugu` + tablo (başlık · tarih · hedef kitle etiketi · hedef/okuyan · oran çubuğu
`ilerleme-cubugu` bileşeni varsa o, yoksa `Badge`) + `DuyuruAylik` grafik (lazy) + Excel; `can('analytics.view')` yoksa `UnauthorizedState`.

### Sonnet-B — veli portalı okundu + e2e (yalnız bu dosyalar)
- Modify: `apps/web/src/features/parent-portal/api.ts` (`markAnnouncementsRead`; `useVeliDuyurular` içinde `useEffect`: `status==='ready'` ve
  `duyurular.length > 0` → id'ler değiştiğinde TEK çağrı; hata sessiz; `useRef` ile aynı küme tekrar gönderilmez)
- Modify: `apps/web/tests/features/parent-portal-api.test.ts` (rpc `mark_announcements_read` bir kez `p_ids` = görünen id'ler; boş listede çağrı YOK;
  hata toast/hata ÜRETMEZ)
- Create: `apps/web/e2e/duyuru-analitik.spec.ts` (YAZAR, KOŞMAZ): kurucu duyuru yayınlar (`/announcements` Oluştur) → veli daveti (`veli-portal.spec.ts`
  :57-63 kalıbı) → veli portalı Duyurular sayfası (`/portal/parent/duyurular`) duyuruyu görür → kurucu Duyurular › Analitik → satırda `1 / 1` okuyan ve
  `%100`.

### Opus kapısı (Dalga C)
Sahiplik; `tsc`; eslint; testler + `e2e-import-zinciri-bekcisi`; `npm run build`; e2e `duyuru-analitik` 1/1 + `veli-portal` (regresyon); mutasyon: (a)
`useEffect` çağrısını kaldır → parent-portal testi kırmızı; (b) sekme izin kapısını kaldır → rota testi kırmızı.

**Kabul (Dalga C):** kapılar yeşil; `grep -rn "yakinda.analitik" apps/web/src apps/web/tests` → 0.

---

## Dalga D — Platform export sunucuda xlsx (1 koşu · `G87-D`) — Sonnet-A ‖ Sonnet-B

### Sonnet-A — EF (yalnız bu dosyalar)
- Create: `supabase/functions/platform-admin/export-xlsx.ts`
- Modify: `supabase/functions/platform-admin/index.ts` (`if (action === 'export')` → `exportXlsx(...)`; `sentry_stats` dalından ÖNCE)

Adımlar: `export-xlsx.ts`: `EXPORT_SUNUCU_TAVAN = 50_000`, `SAYFA = 1000`; liste → RPC eşlemesi (`okullar`: `admin_list_organizations` [tek çağrı, tüm
satırlar — F5 `list` dalı aynı RPC], `talepler`: EF'in mevcut `list_requests` dalının veri yolu AYNEN (`index.ts:411-435` — Sonnet-A ortak yardımcı
fonksiyona çıkarır, `list_requests` dalı da onu çağırır; davranış değişmez), `denetim`: `admin_list_audit` [`api/audit.ts:78` parametreleri AYNEN]) —
`userClient.rpc` ile (çağıranın kimliği; RPC'ler platform admin kapısı taşır); kolon tanımları `KOLONLAR: Record<liste, {baslik: string; anahtar: string; bicim?: 'tarih'|'tarihSaat'|'etiket'}[]>` — başlıklar ve etiket
eşlemeleri üç ekranın `kolonlar` dizilerinden (F6) BİREBİR (Sonnet-A `routes/admin/organizations/index.tsx`, `requests.tsx`, `audit-listesi.tsx`
`kolonlar`ı okur; etiket kaynakları `PLATFORM_ADMIN_METIN` — EF bu modülü ithal EDEMEZ, dizgeleri kopyalar; parite bekçisi Sonnet-B'de); ÖNCE
`userClient.rpc('admin_log_export', { p: { liste, satir_sayisi, filtre } })` (kayıt yazılmadan dosya dönmez), sonra `const { Workbook } = await
import('npm:exceljs@4.4.0')`, sayfa + başlık satırı kalın + kolon genişliği; `workbook.xlsx.writeBuffer()` → `new Response(buffer, { headers })`
(Arayüzler); `filtre` şekil kontrolü (`object`, ≤ 1 KB). Kanıt: `cd supabase/functions && npx -y deno@2.9.6 check --quiet platform-admin/index.ts` → 0
(npm paketi çözümlenir); `grep -n "npm:exceljs@4.4.0" export-xlsx.ts` = 1 satır; `index.ts` diff yalnız yeni dal + import.

### Sonnet-B — istemci (yalnız bu dosyalar)
- Modify: `apps/web/src/features/platform-admin/api/export.ts` (`exportXlsx` — Arayüzler; `logExport` KALIR ama hook artık çağırmaz — EF yazıyor; dosya
  başı yorumu güncellenir)
- Modify: `apps/web/src/features/platform-admin/use-excel-aktar.ts` (sayfalayıcı döngüsü + `logExport` + `xlsxIndir` → `exportXlsx` + blob indirme
  (`URL.createObjectURL` + `a[download]`); `EXPORT_TAVAN = 50_000`; `ilerleme` → `'indiriliyor'` tek adım (imza korunur: `ilerleme: number`, 0 → satır
  sayısı sonuçta); `sayfalayici`/`kolonlar` opsiyonları TİPTE KALIR ama kullanılmaz (üç ekran değişmez) — dosya başı yorumu "sunucu üretimi (G87)" açıklar)
- Modify: `apps/web/src/features/platform-admin/messages.ts` (`disaAktar.basarili/tavanUyarisi` aynen; yeni `sunucuHatasi`)
- Modify: `apps/web/tests/features/use-excel-aktar.test.ts` (EF çağrısı `{action:'export', liste, filtre}`; tavan aşıldı başlığı → uyarı toast; `yetkisiz`/
  `hiz_siniri` eşlemesi; `logExport` ÇAĞRILMAZ; blob indirme `createObjectURL` çağrısı)
- Create: `apps/web/tests/features/platform-admin/export-kolon-paritesi.test.ts` (EF `export-xlsx.ts` ham metnini okur — `import.meta.glob(..., {query:'?raw'})`
  kalıbı `tests/e2e-import-zinciri-bekcisi.test.ts` — `KOLONLAR` başlık dizgelerinin üç ekranın `kolonlar` başlıklarıyla (test ekranların dizilerini
  `import`la okur) BİREBİR aynı olduğunu doğrular)
- Create: `apps/web/e2e/platform-export.spec.ts` (YAZAR, KOŞMAZ): `platformYetkilisiKur` → `/admin/login` → Okullar › "Excel'e aktar" → `download` olayı
  → dosya adı `okul-listesi-<tarih>.xlsx`, boyut > 0; denetim listesinde `platform.export` satırı.

### Opus kapısı (Dalga D)
Sahiplik; `tsc`; eslint; `npx -y deno@2.9.6 check` (platform-admin); testler + `admin-{organizations,requests,audit}` rota testleri + parite bekçisi;
`npm run build`; e2e `platform-export` 1/1 + `platform-sistem-egilim` (regresyon); yerel EF (`supabase_edge_runtime` ayakta; Opus `supabase functions
serve` GEREKMEZ — yerel yığın EF'leri sunar) ile gerçek indirme; mutasyon: (a) EF'te `admin_log_export` çağrısını kaldır → e2e denetim satırı yok
(Opus elle); (b) hook'ta tavan başlığı okumayı kaldır → hook testi kırmızı; (c) EF başlık dizgesini değiştir → parite bekçisi kırmızı.

**Kabul (Dalga D):** kapılar yeşil; `EXPORT_TAVAN` 50 000 tek tanım; üç admin ekranı diff'te YOK.

---

> **G87 KAPANDI 2026-09-22** — koşular A `wf_060ec93a` 6 ajan ≈ 1,23 M / 67 dk, kabul tur 1 · B `wf_1e76cbb0` 6 ajan ≈ 1,65 M / 76 dk, kabul tur 1 · C `wf_a89937f3` 7 ajan ≈ 1,27 M / 43 dk, kabul tur 1 · D `wf_0dae7811` 10 ajan ≈ 1,78 M / 67 dk, kabul tur 2 · D-1 `wf_17f86c7b` 4 ajan ≈ 0,56 M / 37 dk, kabul tur 0; commit'ler `f1bc09eb`/`e1c59d0e` (A) · `435b9ad4`/`22ac9e99` (B) · `d99dbb05`/`6647ea4e` (C) · `249bcd6c`/`13dad265` (D) · `64a1f94e`/`b4ba13ca` (D-1); rapor `docs/audit/87-analitik-raporlar.md`.

## Kapanış (Fable)
Her dalga: build + lint + bundle + TAM vitest + `db reset`/`test db` + `npx -y deno@2.9.6 check` + e2e (`analitik`, `duyuru-analitik`, `platform-export`,
`veli-portal`, `temel-akis`) → sahip başına `feat(g87)` commit. Sonra rapor `docs/audit/87-analitik-raporlar.md` + teknik-mimari §11.1 #33 ✅ (+
Duyurular satırı, nav kategorisi) + §7.2 (announcement_reads, `mark_announcements_read`, beş `analytics_*`, `admin_log_export` 50 000, `analytics.view`)
+ §4 izin tablosu + §19 + CLAUDE.md damga `20260924120000` + envanter C4 ✅ / C10 export ✅ + `docs/audit/08-kvkk-envanteri.md` `announcement_reads`
satırı + hafıza. Push YOK.
