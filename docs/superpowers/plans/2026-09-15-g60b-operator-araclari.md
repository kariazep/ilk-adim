# G60b · Operatör Araçları — Uygulama Planı

> **Ajan çalışanlar için:** Bu plan `fable-opus-sonnet` iş akışıyla (CLAUDE.md Orkestrasyon) dalga dalga koşulur.
> Her dalga tek bir Workflow çağrısıdır: Opus böler → Sonnet-A ‖ Sonnet-B yazar → Opus denetler. SDD skill'inin kendi
> ajan dağıtımı KULLANILMAZ. Dalga E Fable'ın görsel doğrulama turudur (kod yazılmaz); Dalga F Fable'ın doküman
> kapanışıdır. Tek kod-yazan mercii Sonnet'lerdir; plan kod göstermez, sözleşme ve kabul ölçütü verir.

**Amaç:** Platform operatörüne dört araç: (1) global duyuru şeridi + gerçek bakım kilidi, (2) üç listede Excel'e
aktarma (KVKK: denetimde IP yok, her aktarma audit), (3) okul listesinde seçimli sıralama, (4) paket günlük AI limiti.

**Mimari:** Tek yeni tablo `platform_announcements` (tabloya grant yok, yalnız DEFINER RPC) + 5 yeni RPC + 3 değişen
RPC (`admin_update_plan` drop+create 6-param; `admin_search_organizations` sıralama/keyset; `destek_yazma_bekci()` ve
`destek_yazma_engelli()` gövdelerine `bakim_modu` dalı — yeni trigger YOK). İstemci: bir şerit bileşeni dört kabukta,
bir yönetim ekranı, bir dışa aktarma hook'u, sıralama başlıkları, paket diyaloğu alanı. Yeni bağımlılık YOK; xlsx
mevcut `lib/excel.ts`.

**Teknoloji:** PostgreSQL/PL-pgSQL + pgTAP · React 19 + TanStack Query v5 + react-router + Radix/cva `components/ui/`
· zod · Vitest + Testing Library · Deno (`npx -y deno@2 check`) · Playwright MCP (Dalga E).

**Spec:** `docs/superpowers/specs/2026-09-15-g60b-operator-araclari-design.md` (K1-K5, Y1-Y3; §1 veri, §2 RPC, §3
ekranlar, §4 test, §5 güvenlik). Her görev spec'ten argüman alır; çelişkide spec kazanır.

## Küresel kısıtlar (spec + CLAUDE.md, her görev için örtük)

- Migration damgaları `20260913100000`'dan BÜYÜK: Dalga A **`20260914100000_g60b_platform_duyuru.sql`** (tablo + 5 RPC +
  bekçiler + audit kataloğu) ve **`20260914110000_g60b_plan_ai_limit_siralama.sql`** (`admin_update_plan` drop+create,
  `admin_search_organizations` create-or-replace). Her migration başında rollback yorumu.
- Her fonksiyon: `security definer set search_path = public` (bekçiler `public, pg_temp` — mevcut), üçlü revoke
  `from public, anon, authenticated` + açık `grant execute … to authenticated` (anon RPC'de `to anon, authenticated`).
  `service_role` grant'i yalnız mevcut sözleşmede varsa aynen (bekçiler/`admin_update_plan` bugünkü ACL'leriyle).
- Yeni tablo: RLS `enable`, **hiçbir role grant yok** (G40); `95_g40_grant_paritesi.sql` yeşil kalmalı. `create trigger
  destek_yazma_bekci … for each statement execute function public.destek_yazma_bekci()` bu tabloya da bağlanır.
- **`NOT IN (select …)` YASAK**; `create or replace` yalnız imzası aynı fonksiyonlarda; `admin_update_plan` için
  `drop function public.admin_update_plan(text, numeric, int, int, jsonb); create function … (…, p_ai_daily_limit int)`.
- **Audit kataloğu paritesi (G46 A dersi):** 3 yeni anahtar TEK dalgada dört yerde: `packages/shared/src/audit-actions.ts`
  (`AUDIT_ACTIONS` + `PLATFORM_AUDIT_ACTIONS`), `admin_audit_actions()` SQL (yeni migration'da create-or-replace, TAM
  liste 21 + 3), `features/audit/etiketler.ts` + `AuditAction` tüketicisi tüm `Record<AuditAction,string>` haritaları
  (`grep -rn "Record<AuditAction" apps/web/src`), `teknik-mimari.md` §7.2c "Katalog:" satırı (Fable, Dalga F — parite
  testi `audit-katalog-dokuman-paritesi.test.ts` Dalga A'da geçici kırmızı KALMAZ: Sonnet §7.2c satırını GÜNCELLEMEZ;
  bunun yerine Opus bu testi Dalga A kabulünde "Fable Dalga F'de kapatır" notuyla RAPORLAR — bkz. A kabul 9).
  `platform-audit-actions.test.ts` sabiti `DENETIM_MIGRATION_EKI` yeni migration adına çekilir.
- aal2 kapısı emsali: `20260901130000_g43_aal2_kapisi.sql:53-55` (`coalesce((select auth.jwt() ->> 'aal'),'aal1') <> 'aal2'
  → mfa_gerekli`). Bayrak kapısı: `coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false)`.
- Arayüz metni yalnız kataloglardan (`PLATFORM_ADMIN_METIN`, yeni `PLATFORM_DUYURU_METIN`); ham `<button>`/`<input>`,
  ham hex, `dark:`, `w-[…px]` YASAK; yeni `components/ui/` bileşeni YOK (mevcut `AdminTablo` API'si geriye uyumlu
  genişletilir — D4); kart başlığı kuralı; her ekranda 4 durum; kategori etiketi (tür) accent pill, semantic tone almaz.
- react-router 8.3: `setSearchParams` fonksiyonel formu YOK; `Tabs` `defaultValue`+`value` birlikte YOK.
- Sonnet'ler `npm run build` KOŞMAZ; `tsc --noEmit`, hedefli `vitest run`, `npx -y supabase@2.116.0 db reset` + `test db`,
  `npx -y deno@2 check`. Commit yalnız Fable; her dalga temiz ağaçta (`git status` boş) başlar; sahiplik `git diff --stat --
  <dosyalar>`. Opus'un düşük bulguları bir sonraki dalgaya taşınır.
- Workflow'dan önce çalışma dizini repo kökü (G60 dersi).

---

## Onaylı kararlar (spec §0; yeniden sorulmaz)

K1 (c) kapsam · K2 (b) şerit + gerçek kilit · K3 (a) IP yok + `platform.export` · K4 (a) 3 kolon keyset · K5 (a) pencere/
muafiyet/giriş sayfası/aal2 · Y1 bekçi dalı · Y2 anon RPC + 60 sn · Y3 istemci xlsx + log önce.

---

## Faz 0 — Keşif çıktısı (Fable 2026-09-15; alt ajan YOK)

| Alan | Bulgu | Kaynak |
|---|---|---|
| Bekçi fonksiyonları | `destek_yazma_bekci()` statement trigger (tüm `public` tabloları − `audit_log`, `support_sessions`, `support_tickets`, `support_messages`); `if v_uid is null then return null` ilk satır; kara liste + salt-okuma; `destek_yazma_engelli()` storage restrictive policy'lerde. **SON tanım `20260901120000_g43_bayrak_oturum.sql`** (G43 Y5 `is_platform_admin` WHERE eklemesi) — `20260828200000` ilk tanımdır, taban olarak KULLANILMAZ (G60b-A dersi) | `20260901120000_g43_bayrak_oturum.sql` (fn), `20260828200000_g38_yazma_bekci.sql` (trigger DO döngüsü), sonraki tablolar kendi migration'larında trigger bağlar (`20260912100000_g46_contract_terms.sql`) |
| `plans.ai_daily_limit` | int, null = AI kapalı (fail-closed); EF `ai-assistant` `plans(features,ai_daily_limit)` okur | `20260805100000_ai_daily_limit.sql`, `ai-assistant/index.ts:384-419` |
| `admin_update_plan` | 5-param; çağıranlar EF `platform-admin` `update_plan` (`:353-370`), pgTAP `87:65,122,139,142,148,151`, `92:466`, `api/plans.ts updatePlan`, `plan-duzenle-dialog.tsx` zod şeması `:70-84`, `etiketler.ts` (plan.catalog_updated etiketi) | grep 2026-09-15 |
| `admin_search_organizations(p jsonb)` | `durum`, `arama` (translate İIı), `imlec_ts`+`imlec_id`; `order by created_at desc, id desc`; `limit 51`; dönüş `organization_id … child_count, staff_count, upgrade_requested` | `20260901180000_g43_p4_liste_imlec.sql`; istemci `api/organizations-arama.ts:30-100` |
| `admin_list_audit(p jsonb)` | `kapsam`, `organization_id`, `islem`, `baslangic`, `bitis`, `imlec` (bigint id desc), `limit 51`; dönüş `AdminAuditRow` (id, createdAt, okulAd, action, entityType, aktorEmail, destekOturumuId, ip) | `20260828230000:147-233`; `api/audit.ts:15-60` |
| `admin_search_subscription_requests(p jsonb)` | `durum`, `organization_id`, `imlec_ts`, `imlec_id`; `AdminSubscriptionRequestRow` | `api/requests-arama.ts:28-48` |
| Audit parite testleri | `platform-audit-actions.test.ts` `DENETIM_MIGRATION_EKI='20260901160000_g43_davet_aksiyonlari.sql'` (SON tanım dosyası sabit); `audit-katalog-dokuman-paritesi.test.ts` §7.2c "Katalog:" ↔ `AUDIT_ACTIONS` | `apps/web/tests/shared/` |
| Şerit emsali | `DestekOturumuSeridi kabuk="okul"|"admin"`; AppShell `:105` (TrialBanner üstü), AdminShell `:356`; `auth-split-layout.tsx` `<main className="min-h-dvh">` | `components/layout/` |
| Hata eşleme | `mapSupportSessionError` + `destekToastKodu` (`support-session/messages.ts:118-145`), sözlük `hatalar` `:98-112` | — |
| UI parçaları | `DatePicker {value?: Date; onChange(date?: Date)}` (`date-picker.tsx:65-84`), `Select*`, `Textarea`, `FormField`, `ConfirmDialog`, `Dialog`, `Badge`, `AdminTablo {kolonlar: readonly string[]; children; kartlar?; etiket?}` + `AdminKart` | `components/ui/`, `admin-tablo.tsx:8-15` |
| Anahtar uzayı | `platformAdminKeys.*` (`['platform-admin','veri',…]`), kök `veri()` invalidate | `api/keys.ts` |
| xlsx | `xlsxIndir<T>({dosyaAdiGovdesi, sayfaAdi, baslikSatirlari, kolonlar: ExcelKolon<T>[], satirlar})`, `ExcelKolon {baslik, deger, tip, genislik?}` | `lib/excel.ts:7-20,101` |
| Nav / rota | `admin-nav-items.ts` Sistem grubu `:44-52`; `router.tsx:612-622` admin rotaları (`suspended(<Page/>)`, lazy) | — |
| Rol | `useOrganization().organization.role: Role` (`@shared/roles`) | `hooks/use-organization.tsx:25-57` |
| `set_updated_at()` | mevcut trigger fonksiyonu (`for each row execute function public.set_updated_at()`) | migrations grep |

### Anti-pattern bekçileri (uydurma yok)
- `admin_search_subscription_requests`/`admin_list_audit`/`admin_search_organizations` p-sözleşmeleri yukarıdaki anahtarların
  dışına ÇIKMAZ (`limit`, `sayfa` anahtarı yok; export döngüsü imleçle sayfalar).
- `DatePicker` saat almaz: başlangıç/bitiş için `DatePicker` (gün) + `Input type="time"` (saat) ikilisi; birleştirme
  istemcide `Date` → ISO.
- `Badge` tone kümesi 5 (genişletilmez); tür etiketi accent pill (`class-badge`/accent kalıbı), durum etiketi Badge.
- `get_active_platform_announcements` `stable`; `admin_*` RPC'ler `volatile` (audit yazar).
- Bekçide `profiles` okuması `coalesce(..., false)`; `search_path = public, pg_temp` AYNEN.
- `admin_log_export` audit satırı `organization_id null` (okul denetiminde görünmez — G26 D2).

---

## Dalga A — Veri, RPC, bekçi, audit kataloğu (1 koşu · `G60b-A`) — **KAPANDI 2026-09-15**

> **Koşu kaydı:** G60b-A `wf_c183ab20-6cd` (10 ajan, 1,62 M token, 85 dk, **yükseltildi** — 3 ret) + G60b-A2
> `wf_8a513c0d-c75` (3 ajan, 0,30 M, 10 dk, kabul tur 0). Tur 0 kritik bulgu: `admin_list_platform_announcements`
> `auth.users.email` `varchar(255)` ↔ `returns table … text` (42804, her çağrıda) — 110'da RPC hiç test edilmemişti;
> tur 1'de `::text` cast + 8 assert kapandı. Ret sebebi tur 1-2'de plan boşluğuydu: 66/91/94/95 bekçi sabitleri
> (21→24 anahtar, 9→10 grant'siz tablo, anon EXECUTE 2→3) yasak listemdeydi → kullanıcı onayıyla A2 koşusu; 66 için
> yeni tabloya `mfa_aal2_kapisi` RESTRICTIVE policy (grant yine yok). Sonnet-A bekçi tabanı olarak planın gösterdiği
> `20260828200000` yerine SON tanımı (`20260901120000`) doğru buldu. Opus ayrıca `admin-plans`/`admin-org-detail`
> test fikstürlerine `aiDailyLimit: null` (+5 satır, kapsam genişlemesi) yönlendirdi. Kapı: pgTAP 115 dosya / 5578
> PASS, tsc 0, deno 0, lint/build temiz; §7.2c Katalog satırı Dalga F beklemeden Fable tarafından güncellendi.

**Dosyalar (Opus böler):**
- `supabase/migrations/20260914100000_g60b_platform_duyuru.sql` (YENİ) — tablo + indeks + RLS + trigger bağlama +
  `set_updated_at` + 5 RPC (`get_active_platform_announcements`, `admin_list_platform_announcements`,
  `admin_save_platform_announcement`, `admin_unpublish_platform_announcement`, `admin_log_export`) + `destek_yazma_bekci()`
  ve `destek_yazma_engelli()` create-or-replace + `admin_audit_actions()` create-or-replace (24 anahtar).
- `supabase/migrations/20260914110000_g60b_plan_ai_limit_siralama.sql` (YENİ) — `admin_update_plan` drop+create 6-param;
  `admin_search_organizations` create-or-replace (sıralama/keyset).
- `supabase/tests/database/110_g60b_operator_araclari.sql` (YENİ) — spec §4 (a)-(g).
- `supabase/tests/database/87_g35_platform_panel.sql` + `92_g43_guvenlik_cekirdegi.sql` — `admin_update_plan` çağrıları
  6-param (`plan(N)` sabit; assert sayısı değişmez).
- `packages/shared/src/audit-actions.ts` — `AUDIT_ACTIONS` + `PLATFORM_AUDIT_ACTIONS` +3 (`platform.announcement_published`,
  `platform.announcement_unpublished`, `platform.export`).
- `apps/web/src/features/audit/etiketler.ts` + `grep -rln "Record<AuditAction" apps/web/src` çıktısındaki her harita — 3 etiket
  (Türkçe: "Platform duyurusu yayınlandı" · "Platform duyurusu yayından kaldırıldı" · "Liste dışa aktarıldı").
- `apps/web/tests/shared/platform-audit-actions.test.ts` — `DENETIM_MIGRATION_EKI = '20260914100000_g60b_platform_duyuru.sql'`.
- `supabase/functions/platform-admin/index.ts` — `update_plan` action: `aiDailyLimit` (null | 0..10000 sayı, aksi
  `gecersiz_girdi`), RPC parametresi `p_ai_daily_limit`.
- `apps/web/src/features/platform-admin/api/plans.ts` — `AdminPlanRow.aiDailyLimit: number | null`, `UpdatePlanInput.aiDailyLimit`,
  select projeksiyonuna `ai_daily_limit`.

**Sözleşmeler (Opus önceden yazar; spec §2 birebir):**
- `get_active_platform_announcements(p_hedef text default 'tumu') returns table(id uuid, baslik text, metin text, tur text,
  hedef text, baslangic timestamptz, bitis timestamptz)` — grant `anon, authenticated`.
- `admin_list_platform_announcements(p jsonb) returns table(id, baslik, metin, tur, hedef, baslangic, bitis, yayinda boolean,
  created_at, updated_at, created_by_email text)`; `p.durum` (`aktif|planli|gecmis|tumu`), `p.imlec_ts`, `p.imlec_id`; `limit 51`.
- `admin_save_platform_announcement(p jsonb) returns uuid`; `p.id?`, `p.baslik`, `p.metin`, `p.tur`, `p.hedef`, `p.baslangic`,
  `p.bitis?`.
- `admin_unpublish_platform_announcement(p_id uuid) returns void`.
- `admin_log_export(p jsonb) returns void`; `p.liste`, `p.satir_sayisi`, `p.filtre`.
- `admin_search_organizations(p jsonb)`: ek anahtarlar `sirala`, `yon`, `imlec_deger`, `imlec_id`; eski `imlec_ts` yalnız
  `sirala='olusturulma'` için kabul (geriye uyumluluk).
- Hata kodları: `yetkisiz`, `mfa_gerekli`, `gecersiz_girdi`, `bulunamadi`, `gecersiz_durum`, `bakim_modu`.

**Kabul ölçütleri (Opus koşar):**
1. `npx -y supabase@2.116.0 db reset` temiz (iki migration uygulanır); `npx -y supabase@2.116.0 test db` TAMAMI yeşil
   (110 dahil; 87/92/95 yeşil); çıktı özeti raporda.
2. pgTAP 110 `plan(N)` gerçek assert sayısı; spec §4 (a)-(g) her madde en az bir assert; özellikle: anon `get_active…` PII
   kolonu yok (kolon listesi asserti), bakım penceresinde personel INSERT `bakim_modu`, platform admin geçer, `support_messages`
   geçer, `destek_yazma_engelli()` bakımda `true`, `admin_save` aal1 `mfa_gerekli`, 72 sa üstü bakım `gecersiz_girdi`,
   `admin_search_organizations` 3×2 keyset tutarlılığı, `has_function` 5-param negatifi.
3. `grep -c "not in (select" <iki migration>` = 0; `grep -c "drop function public.admin_update_plan(text, numeric, int, int, jsonb)"
   …110000.sql` = 1; bekçi migration'ında `create or replace function public.destek_yazma_bekci()` ve
   `destek_yazma_engelli()` 1'er; `bakim_modu` ≥ 2.
4. Yeni tabloya grant 0: `grep -c "grant .* on table public.platform_announcements" …100000.sql` = 0; `enable row level
   security` 1; `create trigger destek_yazma_bekci` 1; `set_updated_at` trigger 1.
5. `admin_audit_actions()` listesi = `PLATFORM_AUDIT_ACTIONS` kümesi: `cd apps/web && npx vitest run
   tests/shared/platform-audit-actions.test.ts tests/shared/audit-actions.test.ts tests/features/audit-etiketleri.test.ts
   tests/features/audit-etiketler-yaprak.test.ts` yeşil.
6. `npx -y deno@2 check supabase/functions/platform-admin/index.ts` 0; `cd apps/web && npx tsc --noEmit` 0.
7. `admin_update_plan` çağıran testler güncel: `grep -c "admin_update_plan(" 87/92` sayıları öncekiyle aynı, hepsi 6 argüman.
8. Bekçi mutasyon kanıtı (Opus): bakım penceresi fikstürüyle personel yazması `bakim_modu`; migration'daki `is_platform_admin`
   koşulu geçici kaldırılınca platform admin de reddedilir (test kırmızı) → geri al.
9. `audit-katalog-dokuman-paritesi.test.ts` bu dalgada KIRMIZI olabilir (§7.2c satırı Fable'ın); Opus raporda "Dalga F'de
   Fable kapatır" diye işaretler, ret sebebi saymaz. Diğer tüm bekçiler yeşil.
10. `git diff --name-only` ⊆ dosya listesi; ek dosya yok.

---

## Dalga B — Şerit + Duyurular ekranı (1 koşu · `G60b-B`) — **KAPANDI 2026-09-15**

> **Koşu kaydı:** `wf_3b766090-70a` (4 ajan, 0,90 M token, 35 dk, kabul tur 0; +35 test; Opus tam paket 303/5745).
> Notlar: şerit `AuthSplitLayout`'ta QueryClientProvider dışında mount edilebildiğinden `QueryClientContext` guard'ı
> (sağlayıcı yoksa null); sorgu anahtarı `['platform-duyuru','aktif',hedef]` (spec §3.1'deki iki segmentli yazım
> yerine — kök invalidate ön-ek eşleşmesiyle kapsar). Düşük not (C'ye taşınmaz, metin): `form.hatalar.baslikZorunlu`
> zorunluluk+uzunluk bilgisini birleştiriyor. Bundle 243,97 → 245,76 KB (şerit her kabukta).

**Dosyalar:**
- `apps/web/src/features/platform-duyuru/api.ts` (YENİ) — `fetchActivePlatformAnnouncements(hedef)`, `PlatformDuyuru` tipi,
  `platformDuyuruKeys.aktif(hedef)`; `apps/web/src/features/platform-duyuru/messages.ts` (YENİ) — `PLATFORM_DUYURU_METIN`
  (şerit: kapat, "N duyuru daha", tür etiketleri; yönetim: başlıklar/kolonlar/form/hatalar/onaylar; `bakim_modu` hata metni
  "Sistem bakımda; değişiklikler geçici olarak kapalı.").
- `apps/web/src/components/layout/platform-duyuru-seridi.tsx` (YENİ) — spec §3.1; `hedef: 'personel'|'veli'|'platform'|'giris'`.
- `apps/web/src/components/layout/app-shell.tsx` (`:105` üstüne `<PlatformDuyuruSeridi hedef={role === 'parent' ? 'veli' : 'personel'} />`),
  `admin-shell.tsx` (`:356` yanına `hedef="platform"`), `auth-split-layout.tsx` (`<main>` başına `hedef="giris"`).
- `apps/web/src/features/platform-admin/api/duyurular.ts` (YENİ) — `fetchAdminPlatformAnnouncements(filtre, imlec?)`,
  `savePlatformAnnouncement(input)`, `unpublishPlatformAnnouncement(id)`; `api/keys.ts` `duyurular(filtre)`; `api.ts` barrel
  re-export.
- `apps/web/src/routes/admin/announcements.tsx` (YENİ) + `features/platform-admin/components/duyuru-form-dialog.tsx` (YENİ)
  — spec §3.2; `router.tsx` rota `/admin/announcements`; `admin-nav-items.ts` Sistem grubu 2. sıra `Megaphone`;
  `PLATFORM_ADMIN_METIN.kabuk.duyurular`.
- `apps/web/src/features/support-session/messages.ts` — `hatalar.bakim_modu` + `mapSupportSessionError`'a dal +
  `destekToastKodu` dönüş tipine `'bakim_modu'` (tüketicileri: `grep -rn destekToastKodu apps/web/src`, 6 dosya — yalnız
  tip genişler, davranış aynı: toast metni gösterilir).
- Testler: `tests/components/platform-duyuru-seridi.test.tsx` (YENİ), `tests/routes/admin-announcements.test.tsx` (YENİ),
  `tests/features/duyuru-form-dialog.test.tsx` (YENİ), `tests/components/app-shell.test.tsx` / `admin-shell.test.tsx` (yalnız
  ekleme: şerit mount), `tests/features/support-session-messages.test.ts` (varsa; `bakim_modu` eşlemesi), `tests/shared/`
  yaprak bekçisi (yeni messages dosyası import kuralları).

**Kabul ölçütleri:**
1. `tsc` 0; `vitest run` listedeki dosyalar + `design-guard`, `turkce-yerel-guard`, `kart-basligi-paritesi`, `h1-parite-guard`,
   UI_METIN bekçisi yeşil; yeni test ≥ 18 (şerit 7, ekran 6, form 4, eşleme 1).
2. Şerit: 3 tür tone'u (bilgi nötr / uyarı warning / bakım danger + `role="alert"`), bakımda "Kapat" YOK, bilgi/uyarıda "Kapat"
   → `localStorage` `anaokulu.duyuru-kapatildi:<id>` (try/catch), hedef eşlemesi (`personel`→`personel`, `veli`→`veli`,
   `platform`/`giris`→`tumu`), `refetchInterval: 60_000`, `retry: 0`, hata → boş render; >2 aktif → 2 şerit + "N duyuru daha".
3. `grep -c "PlatformDuyuruSeridi" app-shell.tsx admin-shell.tsx auth-split-layout.tsx` her biri ≥ 1.
4. `/admin/announcements`: 4 durum + `yetkisizSayfa`; `?durum=` sekmeleri (`aktif|planli|gecmis|tumu`, bilinmeyen → `aktif`);
   `AdminTablo`+`AdminKart` (`role="list"`); "Daha fazla" `isPlaceholderData`; satır işlemleri Düzenle / Yayından kaldır
   (`ConfirmDialog`; bakım için farklı başlık metni).
5. Form: zod — başlık 1-120, metin 1-1000, tür/hedef Select, başlangıç `DatePicker`+saat, bitiş isteğe bağlı; tür=bakım →
   bitiş zorunlu ve ≤ 72 sa (istemci doğrulaması + hata metni); `mfa_gerekli` → mevcut toast/yönlendirme; başarıda `veri()`
   invalidate + `platformDuyuruKeys` invalidate.
6. Nav: `admin-nav-items.ts` Sistem grubunda "Duyurular" (`Megaphone`) `/admin/plans`'tan sonra; `router.tsx` lazy rota.
7. `destekToastKodu` dönüş tipi `'destek_oturumu_yasak' | 'salt_okuma' | 'bakim_modu' | null`; `mapSupportSessionError`
   `bakim_modu` → `hatalar.bakim_modu` (mevcut sıra: `destek_oturumu_yasak` önce kalır).
8. Yeni metin yalnız `messages.ts` dosyalarında; ham hex/`dark:`/`w-[`/ham `<button` 0; `git diff --name-only` ⊆ liste.

---

## Dalga C — Excel'e aktarma (1 koşu · `G60b-C`) — **KAPANDI 2026-09-15**

> **Koşu kaydı:** `wf_9e027a3a-4d7` (4 ajan, 0,75 M token, 27 dk, kabul tur 0; +13 test; Opus tam paket 304/5758).
> Düşük bulgu (D'ye devir): `tavanAsildi = satirlar.length > EXPORT_TAVAN` — toplam TAM 2 000'e denk gelip `dahaVar`
> true iken uyarı çıkmıyor; D'de `>=` + `dahaVar` koşulu ve test. Excel başlıkları ekran sütunlarından bilerek daha
> açık ("Okul adı", "Yapan e-posta"); tarih satırı `formatDestekZamani` (yaprak).

**Dosyalar:**
- `apps/web/src/features/platform-admin/use-excel-aktar.ts` (YENİ) — `useExcelAktar<T>({ liste, filtreOzeti, sayfalayici, kolonlar,
  dosyaAdiGovdesi, sayfaAdi })` → `{ aktar(): Promise<void>, calisiyor: boolean, ilerleme: number }`; `sayfalayici(imlec?)`
  → `{ satirlar: T[]; dahaVar: boolean; sonImlec?: unknown }`; tavan `EXPORT_TAVAN = 2000`; sıra: döngü → `admin_log_export`
  (`api/export.ts` YENİ: `logExport({liste, satirSayisi, filtre})`) → başarısızsa toast + dur (dosya inmez) → `xlsxIndir`.
- `apps/web/src/routes/admin/organizations/index.tsx`, `routes/admin/requests.tsx`, `routes/admin/audit.tsx` +
  `features/platform-admin/components/audit-listesi.tsx` (düğme `AuditListesi`'nde; okul detayı sekmesinde de görünür — org
  filtresi dahil) — "Excel'e aktar" düğmesi (`Download`, `secondary`, `loading`), kolon tanımları spec §3.3 (Denetim: IP YOK).
- `features/platform-admin/messages.ts` — `disaAktar` bloğu (düğme, ilerleme, tavan uyarısı, log hatası, kolon başlıkları, dosya
  adları, sayfa adları).
- Testler: `tests/features/use-excel-aktar.test.ts` (YENİ; `xlsxIndir` ve `logExport` mock), `admin-organizations.test.tsx`,
  `admin-requests.test.tsx`, `admin-audit.test.tsx` (ekleme: düğme + çağrı).

**Kabul ölçütleri:**
1. `tsc` 0; listedeki testler + bekçiler yeşil; yeni test ≥ 10 (hook 6: tek sayfa, çok sayfa, tavan kesme + uyarı, log önce
   dosya sonra sırası, log hatası → `xlsxIndir` ÇAĞRILMAZ, filtre özeti başlık satırında; ekranlar 3+1).
2. `grep -n "ip" apps/web/src/routes/admin/audit.tsx apps/web/src/features/platform-admin/components/audit-listesi.tsx` —
   export kolon tanımlarında `ip` YOK (Opus diff'te doğrular); Okullar 8, Talepler 7, Denetim 5 kolon.
3. Hook `EXPORT_TAVAN = 2000` tek sabit; döngü `dahaVar` false ya da tavana dek; `admin_log_export` çağrısı `satir_sayisi` =
   gerçek satır sayısı; `xlsxIndir` çağrısı tam bir kez.
4. Düğme 4 durumla uyumlu: liste yükleniyor/hata iken disabled; yetkisiz sayfada görünmez.
5. Yeni metin yalnız `messages.ts`; ham `<button` 0; `git diff --name-only` ⊆ liste.

---

## Dalga D — Sıralama + paket AI limiti (1 koşu · `G60b-D`) — **KAPANDI 2026-09-15**

> **Koşu kaydı:** `wf_91674ac5-57b` (4 ajan, 0,77 M token, 28 dk, kabul tur 0; +26 test; Opus 18 dosya/301). Tam vitest
> 305 dosya / 5771 PASS. Düşük notlar: Sonnet-B raporunda "tsc 10 hata, exit 0" ifadesi bayat ara-durum snapshot'ıydı
> (nihai 0); Sonnet-A iki mevcut testte `.md:hidden` sorgusunu `getByRole('list')` ile tekilleştirdi (md-altı Sırala
> Select'i aynı sınıfı taşıdığı için zorunlu; iddialar korundu).
> **Düzeltme (Fable, 2026-09-15):** `54d16bb5` commit mesajındaki "tam vitest 305 dosya / 5771 PASS" iddiası YANLIŞ —
> gerçek koşu 305 dosya / 5784 test, **1 kırmızı**: `tests/routes/documents.test.tsx` "daha göster" testi 10 s zaman aşımı
> (11,7 s). Sebep yük: tam koşu sırasında Fable `db reset` + `functions serve` başlattı. Tek başına 76/76 yeşil (27 s).
> Komut zinciri `grep` çıkışına bağlıydı, `VITEST_EXIT` kontrol edilmedi — ders: kapı komutunun kendi çıkış kodu
> zincire bağlanır, paralel ağır iş başlatılmaz. Faz 7 notu: bu test 10 s tavanına yakın (G59 A2), `testTimeout`
> ya da 50-satır fikstürü daraltılmalı.

**Dosyalar:**
- `apps/web/src/features/platform-admin/components/admin-tablo.tsx` — `kolonlar: ReadonlyArray<string | { etiket: string; icerik:
  ReactNode; ariaSort?: 'ascending' | 'descending' | 'none' }>` (geriye uyumlu; dize aynen render); `<th aria-sort>`.
- `apps/web/src/features/platform-admin/api/organizations-arama.ts` — filtre `sirala?: 'ad'|'olusturulma'|'abonelik_bitis'`,
  `yon?: 'asc'|'desc'`; imleç `{ deger: string; id: string }` (RPC `imlec_deger`/`imlec_id`); `api/keys.ts organizationsArama`
  filtresi genişler.
- `apps/web/src/routes/admin/organizations/index.tsx` — başlıklar Ad / Kayıt tarihi / Abonelik bitişi tıklanabilir (`Button
  variant="ghost" size="sm"` + ok ikonu), `?sirala=&yon=` URL (`?arama=&durum=` korunur), `ekSatirlar` sıfırlama, kart görünümünde
  `Select` "Sırala".
- `apps/web/src/features/platform-admin/components/plan-duzenle-dialog.tsx` — "Günlük AI istek limiti" (`Input type="number"`,
  boş = kapalı, 0..10000 zod); `routes/admin/plans.tsx` — kolon "AI limiti" ("Kapalı" / N); `routes/admin/organizations/detail.tsx`
  — Özet plan kartına "AI: N istek/gün" / "AI kapalı" satırı (`eslesenPlan.aiDailyLimit`).
- `features/platform-admin/messages.ts` — `siralama.*`, `planlar.aiLimiti*`, `detay.aiLimiti*`.
- Testler: `tests/features/admin-tablo.test.tsx` (nesne kolon + `aria-sort`), `tests/routes/admin-organizations.test.tsx` (sıralama
  URL ↔ `aria-sort`, yön çevirme, imleç sıfırlama, kart Select), `tests/routes/admin-plans.test.tsx` + `tests/features/plan-duzenle-dialog.test.tsx`
  (varsa; alan, doğrulama, `updatePlan` parametresi), `tests/routes/admin-org-detail.test.tsx` (ekleme: AI satırı).

**Kabul ölçütleri:**
1. `tsc` 0; listedeki testler + bekçiler yeşil; yeni test ≥ 10.
2. `AdminTablo` dize kolonlu 6 tüketici DEĞİŞMEDEN yeşil (`admin-sessions/support/requests/audit/announcements` testleri).
3. `?sirala=ad&yon=asc` ile açılış → RPC `sirala:'ad', yon:'asc'`; başlık tıklama URL'yi günceller, aynı başlık ikinci tıklama yönü
   çevirir; `aria-sort` doğru; sıralama değişince `ekSatirlar` boşalır (mock ile).
4. Paket diyaloğu: boş → `aiDailyLimit: null`; `10001` → hata metni; `updatePlan` çağrısı `aiDailyLimit` taşır; EF gövdesi
   `aiDailyLimit` ile çağrılır (`api/plans.ts` mock).
5. `git diff --name-only` ⊆ liste; yeni metin yalnız `messages.ts`.

---

## Dalga E — Fable görsel tur (kod YOK) — **KOŞULDU 2026-09-15, 3 bulgu (düzeltme kararı kullanıcıda)**

> **Ortam:** `db reset` → `g60b-tur-fikstur.sql` (5 duyuru: bilgi/tümü süresiz, uyarı/veli, bakım aktif 2 sa, planlı
> personel, kaldırılmış; talep + audit) → `functions serve` → `/login` demo-mudur → `/admin` MFA sihirbazı (secret →
> `totp.py`) → tur; bakım kilidi için demo-mudur'un bayrağı SQL ile geçici kaldırıldı (bayraklı hesap muaf).
> Toast'lar 4 sn'de kaybolduğundan tıklama + DOM yoklaması tek `evaluate` betiğinde yapıldı (yöntem notu).
>
> **Doğrulananlar:** `/login` kimliksiz şerit: bakım (`role=alert`, Kapat yok) + bilgi (Kapat) — veli hedefli uyarı
> görünmedi (doğru) · okul paneli (personel) aynı iki şerit · veli portalı: bakım + uyarı/veli + "1 duyuru daha" (en
> fazla 2 kuralı) · `/admin` şeritler + nav "Duyurular" (Paketler'den sonra) · **bakım kilidi:** bayraksız okul
> kullanıcısı duyuru yayınlama → PostgREST 400, satır yok, global toast "Sistem bakımda; değişiklikler geçici olarak
> kapalı." · `/admin/announcements`: 3 aktif satır, bakımda "Bakımı şimdi bitir", `?durum=planli` URL, form diyaloğu
> (tür/hedef Select, tarih+saat, bakımda bitiş zorunlu notu, boş gönderimde alan hataları) · Okullar
> `?sirala=ad&yon=asc` → `aria-sort="ascending"`, başlık tıklaması `yon=desc`, "Kayıt Tarihi" kolonu · **Excel:**
> Okullar → `okul-listesi_2026-09-15.xlsx` (8 kolon + 3 başlık satırı) + audit `platform.export` (okullar, 1 satır,
> org-NULL); Denetim → `denetim-kayitlari_…xlsx` 5 kolon, **IP ve 10.0.0.1 YOK**, audit (denetim, 2 satır) · Paketler
> kartında "AI asistan limiti" (Kapalı / 20 / 100 / 100), düzenleme diyaloğunda `aiDailyLimit` alanı (=20) + açıklama ·
> 375: `/admin/announcements` kart listesi (`role=list`, eylemler kartta) `scrollWidth` 366, `/login` 366, veli 366 ·
> koyu tema (Playwright profili) tutarlı. Görüntüler `.playwright-mcp/g60b-*.png` (+ scratchpad).
>
> **Bulgular (kod gerekir → ayrı karar):**
> | # | Ciddiyet | Bulgu | Öneri |
> |---|---|---|---|
> | E-1 | **orta** | Global mutasyon toast'ı (`providers.tsx` `createDestekMutationCache`) her kod için "Panelden kapat" (→ `/admin`) eylemi ekliyor; `bakim_modu` için okul kullanıcısına `/admin`'e giden düğme çıkıyor (yetkisiz sayfa) | `bakim_modu` kodunda `action` verilmez (yalnız metin); test |
> | E-2 | düşük | Çift toast: özelliğin kendi genel hatası ("Bir şeyler ters gitti…") + global bakım toast'ı (destek kodları için "bilinçli çift-toast" kabulü vardı; bakımda genel hata gürültü) | `map*Error` yardımcıları `bakim_modu` görürse `null`/sessiz dönsün — tek ortak yardımcı (`destekToastKodu`'nu yeniden kullanan) ya da kabul |
> | E-3 | düşük | Şerit metni 375'te `truncate` ile kesiliyor (bilgi/uyarı gövdesi okunamıyor; bakım şeridinin ikinci notu sarıyor) | md-altında `line-clamp-2` (tam metin için `title`/genişletme) |

> **Karar (kullanıcı, 2026-09-15 — "a seçeneği"): E-1 + E-3 düzeltildi, E-2 Faz 7'ye devredildi.** Koşu `G60b-E1`
> (`wf_25871c3f-f14`, 3 ajan, ≈ 0,27 M token, 8 dk, tur 0 kabul, bulgu 0): `providers.tsx` `bakim_modu` dalında eylemsiz
> `toast.error` (yorumda gerekçe), `platform-duyuru-seridi.tsx:130` `line-clamp-2 md:line-clamp-none md:truncate` +
> `title`; 4 yeni test (`use-destek-oturumu` 2: eylemsiz bakım toast'ı + `destek_oturumu_yasak` eylemi sigortası;
> `platform-duyuru-seridi` 2: sınıflar + `title` tam metin). Fable kapısı: tsc 0 · lint 0 · build · bundle 245,87/260 KB ·
> hedefli vitest 4 dosya / 64 test PASS. **E-2 neden Faz 7:** çift toast'ın kaynağı özelliklerin kendi `map*Error`
> yardımcıları; tekil düzeltme 10'dan fazla eşleyiciye dokunur, doğru yer ortak hata-eşleme katmanı (Faz 7 refactor
> adayı — `useImlecliListe`/mock fabrikası ile aynı sepet). Bakım penceresinde çift toast gürültüdür ama yanlış bilgi
> vermez.

Yerel yığın (`db reset` → platform bayrağı → `functions serve` → MFA) + fikstür SQL: 3 duyuru (bilgi tümü, uyarı veli,
bakım pencere içi). Kontroller: şerit `/login`, `/admin/login`, okul paneli (demo-mudur), veli portalı (demo-veli), `/admin`
— 375/1280 × açık/koyu; bakım penceresinde okul tarafında bir kayıt değiştirme → `bakim_modu` toast'ı, platform admin
düzenleme geçer; `/admin/announcements` 4 durum + form + yayından kaldır; Excel'e aktar (üç liste; dosya scratchpad'e,
kolonlar/IP yokluğu, audit satırı); sıralama tıklama + URL; paket AI limiti alanı. `scrollWidth` 375'te ≤ 375.
Bulgular rapor 62 §4; kod gerektiren kusur → ayrı karar.

## Dalga F — Doküman kapanışı (Fable)

`docs/audit/62-operator-araclari.md` · `teknik-mimari.md` §7.2c "Katalog:" (+3 anahtar — parite testi yeşile döner), §7.2t YENİ
"G60b — Platform duyurusu, bakım kilidi, dışa aktarma, sıralama, AI limiti", §7.2p bekçi notu (bakım dalı), §10 (şerit),
§19 satırı · `CLAUDE.md` damga `20260914110000` · yol haritası Faz 5 notu (G60b KAPANDI) · hafıza.

---

## Faz 9 — Doğrulama ve kapanış (her dalga sonunda Fable)

`tsc` · `npm run lint` · `npm run build` · hedefli vitest (+ kapanışta tam paket) · `check:bundle` (bütçe 260 KB — yeni ekran
lazy; `Megaphone` ikonu tree-shake) · pgTAP tamamı (A sonrası) · `deno check` · anti-pattern grep'leri · commit (dalga başına
1 kod + 1 docs) · rapor 62 + §19 + hafıza; `dev`'e toplu push kararı kullanıcıda.
