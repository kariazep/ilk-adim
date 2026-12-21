# Aşama 13 — Hafta-17 Paketi Uygulama Planı (Abonelik + Platform Admin + KVKK + Sertleştirme)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development
> (recommended) or superpowers:executing-plans to implement this plan task-by-task.
> Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** teknik-mimari.md §14 Hafta-17 paketini uygulamak — abonelik ekranı/süre-bitti
zinciri, platform admin paneli, KVKK paketi (consents + /settings/privacy + ConsentBadge),
Turnstile, health + Sentry, e-posta şablonları/legal iskeleti, davet oran sınırı,
boş/hata taraması ve birikmiş kalite borçları.

**Architecture:** Yerleşik desenler AYNEN sürer: iş kuralı ince EF → SECURITY DEFINER
RPC (ÜÇ KAPI), RLS erişim kontrolü + pgTAP izolasyon negatifleri, ekranlar components/ui +
feature messages.ts + 4 durum, TanStack Query anahtar fabrikaları. Platform admin AYRI rota
ağacı ve AYRI EF ile gelir (kiracı EF'lerine platform yetkisi SIZDIRILMAZ). Kabul ölçütü
(§14): "Trial bitince erişim kapanıyor; health ucu izleniyor" — e-posta/uptime/Turnstile
anahtarları 🔒 kullanıcı adımı olduğundan kod tarafı env-yokken zarifçe devre dışı kalır.

**Tech Stack:** Mevcut yığın + YENİ bağımlılık (kullanıcı onayı plan sunumunda alındı):
`@sentry/react` (runtime) ve `@sentry/vite-plugin` (yalnız build — sourcemap). Turnstile
için npm paketi YOK (script yükleyici + tipli global). Başka yeni bağımlılık YASAK.

## Global Kısıtlar

- teknik-mimari.md tek doğru kaynak; bu plan §5.4, §6.1-6.4, §7.2c(consents), §8.3, §8.4,
  §8.8, §8.9, §11.1 (#20/#22/#23/#36), §16 bölümlerini uygular. Çelişkide doküman kazanır.
- TS strict, `any` yasak; metinler feature `messages.ts`'inde Türkçe; ham hex/px/`dark:`
  yasak (design-guard); ekranda yalnız `components/ui/`; her ekranda 4 durum
  (yükleniyor/boş/hata/yetkisiz); Badge 5 tone — kimlik/kategori etiketi semantic tone almaz.
- Her yeni tabloda: `organization_id not null` + RLS + index + enum CHECK + kiracı
  izolasyonu negatif pgTAP + migration sonunda DAR grant bloğu (yalnız yeni tablolar —
  Aşama 12 Görev 1 grant-regresyon dersi).
- RPC guard'ları `coalesce(public.current_role(org),'')` fail-closed; öneksiz
  `current_role` YASAK; rol daraltma AND-sarılı (§4.3). SECURITY DEFINER'da
  `set search_path = public` (pgcrypto gerekiyorsa `public, extensions`).
- ÜÇ KAPI sırası ve Türkçe hata literalleri: `yetkisiz` → `abonelik_yok` → `ozellik_yok`;
  alan cast'leri kapılardan SONRA; cast-sarma dörtlüsü → `gecersiz_girdi`. EF eşlemesi:
  `yetkisiz→401 · gecersiz_girdi→400 · abonelik_yok/ozellik_yok→402 · bulunamadi→404 ·
  çakışma→409 · hiz_siniri→429`.
- audit_log KAPALI katalog: yeni aksiyon = önce `packages/shared/src/audit-actions.ts`
  + doküman §7.2c, sonra kod (audit-actions.test.ts tarayıcısı yeşil kalmalı).
- İdempotency org-izolasyonu (Aşama 12 dersi): `withIdempotency` kullanılan her yeni
  akışta organizationId geçilir.
- Commit'ler Türkçe Conventional (`feat/fix/docs/test/refactor` tipleri) + trailer
  `Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>`; aşama içinde yalnız yerel commit.
- Lokal doğrulama her görevde: `npx supabase db reset` + `npx supabase test db` +
  apps/web `npm run lint && npm run typecheck && npm run test`; UI görevlerinde
  `npm run build && npm run check:bundle` (≤250KB) ve gerekiyorsa `npm run test:e2e`.
- 🔒 kullanıcı adımları (Resend/DNS, Supabase SMTP+Turnstile+Site URL panel ayarları,
  uptime hesabı, Sentry DSN/secret'ları, PITR) KODU BLOKLAMAZ — env yoksa zarif no-op +
  rapora "🔒 bekliyor" notu.

---

### Görev 1: KVKK temeli — `consents` migration + `set_consent` RPC + anonimleştirme cron'u

**Files:**
- Create: `supabase/migrations/20260804110000_consents.sql`
- Create: `supabase/tests/database/22_consents.sql`
- Modify: `packages/shared/src/audit-actions.ts` (yalnız gerekiyorsa — `consent.granted`/
  `consent.revoked` ZATEN katalogda; kontrol et, ekleme gerekmezse dokunma)

**Interfaces:**
- Consumes: `children.photo_consent boolean` (Aşama 8), `public.current_role(org)`,
  audit_log insert kalıbı (mevcut migration'lardaki gibi).
- Produces: `public.set_consent(p_organization_id uuid, p_subject_type text,
  p_subject_id uuid, p_consent_type text, p_text_version text, p_granted boolean)
  returns uuid` (consent satır id'si) — SECURITY DEFINER, ÜÇ KAPI'sız ama `yetkisiz`
  (owner/admin) + `gecersiz_girdi` kapılı (çekirdek modül — abonelik/feature kapısı YOK,
  KVKK yükümlülüğü paket kapatılamaz).

Gereksinimler:
1. `consents` tablosu §7.2c SQL'i BİREBİR (subject_type child|guardian; consent_type
   photo|health_data|kvkk_aydinlatma; text_version; granted; granted_by; channel
   panel|paper; granted_at; revoked_at) + `create index on consents (organization_id,
   subject_type, subject_id);` + RLS: SELECT owner/admin (AND-sarılı §4.3), yazma
   politikası YOK (yalnız RPC) + DAR grant.
2. `set_consent` RPC: subject doğrulama (child ise AYNI org'da `children` satırı var mı,
   guardian ise `guardians` — yoksa `bulunamadi`); `granted=true` → yeni satır insert
   (`granted_by = auth.uid()`, channel 'panel'); `granted=false` → aynı (subject,
   consent_type) için açık satırın `revoked_at = now()` + yeni granted=false satırı
   YAZILMAZ (tarihçe = satırlar + revoked_at). `consent_type='photo'` ve
   subject_type='child' ise `children.photo_consent` AYNI transaction'da senkronlanır
   (§7.2c: iki yazma yolu YOK). Audit: `consent.granted` / `consent.revoked`
   (mevcut audit insert deseniyle, details jsonb'ye consent_type + text_version).
3. Yerleşmeyen kura başvuruları anonimleştirme işi (§16): idempotent
   `cron.schedule('anonimize-lottery-applications', '30 3 * * *', $$ ... $$)` —
   `lottery_applications`'ta `status='waitlisted'` VE bağlı kuranın döneminin bitişinden
   6+ ay geçmiş satırlarda ad/soyad/veli alanlarını `'ANONİM'`/null'a çeker (dönem
   `'2027-2028'` metninden bitiş yılı 31 Ağustos kabul edilir; kesin kural migration
   yorumunda belgelenir), `priority_flags='{}'::jsonb`. Mevcut cron temizlik
   migration'larındaki idempotent kalıp (unschedule-if-exists) AYNEN.
4. pgTAP (`22_consents.sql`): izolasyon negatifi (B org'u A'nın rızasını GÖREMEZ) ·
   teacher SELECT reddi · client INSERT/UPDATE reddi · set_consent mutlu yol (satır +
   photo_consent senkron TRUE) · revoke (revoked_at dolu + photo_consent FALSE) ·
   yanlış org subject → `bulunamadi` · teacher çağrısı → `yetkisiz` · geçersiz
   consent_type → `gecersiz_girdi` (CHECK ihlali cast-sarmayla). Plan sayısını dosya
   başında `select plan(N)` ile doğru yaz.

Adımlar: (1) migration yaz → `db reset` temiz · (2) pgTAP yaz → KIRMIZI kanıtla
(fonksiyonu kasıtlı bozup değil — testlerden en az birini önce yazıp fonksiyonsuz koş) ·
(3) tamamla → `supabase test db` 589+N yeşil · (4) commit.

---

### Görev 2: Abonelik süre-bitti zinciri — durum API'si + guard + `/subscription-expired`

**Files:**
- Create: `apps/web/src/features/subscription/api.ts`, `apps/web/src/features/subscription/messages.ts`
- Create: `apps/web/src/routes/subscription-expired.tsx`
- Modify: `apps/web/src/routes/guards.tsx` (yeni `RequireActiveSubscription`)
- Modify: `apps/web/src/routes/router.tsx` (guard'ı org-korumalı ağaca tak + yeni rota)
- Test: `apps/web/tests/features/subscription-api.test.ts`, `apps/web/tests/routes/subscription-expired.test.tsx`

**Interfaces:**
- Consumes: `subscriptions` şeması: `status ∈ trialing|active|past_due|cancelled`,
  `current_period_end timestamptz`, `plan_code`, kısmi unique (org) where status in
  ('trialing','active','past_due'); `plans` (code, name, max_children, max_staff, features).
- Produces: `fetchSubscription(orgId): Promise<SubscriptionInfo | null>` —
  `SubscriptionInfo = { planCode: string; planName: string; status: 'trialing'|'active'|'past_due'|'cancelled'; currentPeriodEnd: string; maxChildren: number|null; maxStaff: number|null; }`;
  `subscriptionQueryOptions(orgId)` (queryKey `['subscription', orgId]`, staleTime 5 dk);
  türetme yardımcısı `isExpired(info: SubscriptionInfo | null, now?: Date): boolean` —
  `null → true`, `status='cancelled' → true`, `current_period_end < now → true`
  (past_due DAHİL süresi geçmişse true; geçmemişse past_due erişimi KAPATMAZ — elle
  havale gecikmesi toleransı, §6.2).

Gereksinimler:
1. `RequireActiveSubscription`: org-korumalı ağacın İÇİNDE, `isExpired` true ise
   `/subscription-expired`'a yönlendirir; İSTİSNA rotalar (yönlendirme dışı):
   `/subscription-expired`, `/settings/subscription`, `/settings/profile` (owner
   durumu görebilsin/çıkış yapabilsin). Sorgu yüklenirken mevcut `FullPageLoading`.
2. `/subscription-expired` (#22): Türkçe açıklama ("Aboneliğin sona erdi…"), iletişim
   yönergesi, "Aboneliği Görüntüle" (owner/admin → /settings/subscription) — veri
   SİLİNMEZ vurgusu. 4 durum: sorgu hata/yükleniyor durumları + aktif aboneliği
   OLANLAR bu rotaya gelirse panele geri yönlendirilir (ters guard).
3. Vitest: `isExpired` tablosu (null/cancelled/geçmiş-trialing/geçmiş-past_due/aktif) ·
   guard yönlendirmesi (expired org → rota değişimi; istisna rotalar serbest) ·
   ekran render + geri-yönlendirme. MSW/mock kalıbı mevcut route testlerindeki gibi.

DİKKAT: durum çevirme cron'u YOK (bilinçli — okuma anında türetme; elle uzatma
`current_period_end`'i ileri alınca erişim kendiliğinden açılır).

---

### Görev 3: Abonelik ekranı `/settings/subscription` + deneme uyarı şeridi

**Files:**
- Create: `apps/web/src/routes/settings/subscription.tsx`
- Create: `apps/web/src/features/subscription/components/plan-comparison.tsx` (gerekirse)
- Modify: `apps/web/src/features/subscription/{api.ts,messages.ts}` (kullanım sayıları +
  yükseltme talebi + şerit metinleri)
- Modify: `apps/web/src/components/layout/app-shell.tsx` (deneme şeridi)
- Modify: `apps/web/src/routes/router.tsx`, `apps/web/src/components/layout/sidebar.tsx`
  (Ayarlar altına "Abonelik" — yalnız owner)
- Modify: `apps/web/src/routes/dashboard.tsx` (abonelik uyarı şeridi borcu — §11.2 satır
  "Abonelik şeridi Hafta-17")
- Test: `apps/web/tests/routes/settings-subscription.test.tsx` + app-shell şerit testi

**Interfaces:**
- Consumes: Görev 2 `subscriptionQueryOptions`/`SubscriptionInfo`; kullanım için mevcut
  count sorguları deseni (children/staff sayfalarındaki `count: 'exact', head: true` kalıbı).
- Produces: `fetchUsage(orgId): Promise<{ children: number; staff: number }>`;
  `requestUpgrade(orgId): Promise<void>` — audit'e `subscription.upgrade_requested`
  yazan KÜÇÜK bir DEFINER RPC (`request_subscription_upgrade(p_organization_id uuid)`,
  owner-only, migration Görev 4'ün dosyasına DEĞİL — bu görevde
  `supabase/migrations/20260804120000_subscription_upgrade_request.sql` + katalog güncellemesi
  `subscription.upgrade_requested` (audit-actions.ts + §7.2c + pgTAP smoke 2 test
  `supabase/tests/database/23_upgrade_request.sql`).
- ROL: ekran yalnız `owner` (envanter #20); sidebar linki role bağlı.

Gereksinimler (#20 karta AYNEN): paket adı/durum/bitiş tarihi (İstanbul TZ format
kalıbı) · kullanım göstergeleri "X / limit çocuk", "X / limit personel" (null limit →
"sınırsız") · plans tablosundan karşılaştırma tablosu (fiyat `price_monthly` GÖSTERİLİR,
koda fiyat sabiti YAZILMAZ) · "Yükseltmek istiyorum" → `requestUpgrade` (başarı toast'ı;
tekrar tıklama 24 saat içinde disabled — client state yeter). Deneme şeridi: `status='trialing'`
VE bitişe ≤3 gün → AppShell üstünde kalıcı uyarı şeridi ("Deneme süren {tarih}'te bitiyor");
dashboard'da geciken-ödeme/pasif abonelik şeridi (`past_due` veya bitişe ≤7 gün).
4 durum + design-guard + vitest (şerit eşikleri: 4 gün kala YOK, 3 gün kala VAR).

---

### Görev 4: Platform admin — `platform-admin` EF + RPC'ler + `/admin/organizations`

**Files:**
- Create: `supabase/migrations/20260804130000_platform_admin_rpc.sql`
- Create: `supabase/functions/platform-admin/index.ts`
- Create: `supabase/tests/database/24_platform_admin.sql`
- Create: `apps/web/src/features/platform-admin/{api.ts,messages.ts}`
- Create: `apps/web/src/routes/admin/organizations.tsx`
- Modify: `apps/web/src/routes/router.tsx` (AYRI `/admin` ağacı + `RequirePlatformAdmin` guard — `apps/web/src/routes/guards.tsx`)
- Modify: `packages/shared/src/audit-actions.ts` + audit testi (yeni aksiyonlar)
- Test: `apps/web/tests/routes/admin-organizations.test.tsx`

**Interfaces:**
- Consumes: `profiles.is_platform_admin`; `plans`; `subscriptions`; §6.4 feature_overrides;
  FEATURE_KEYS (`packages/shared/src/features.ts`).
- Produces (SQL, hepsi SECURITY DEFINER, guard: `(select is_platform_admin from profiles
  where id = auth.uid())` coalesce-false değilse `yetkisiz`; ÜÇ KAPI'nın abonelik/özellik
  kapıları YOK — platform yönetimi kiracı aboneliğine tabi değil):
  - `admin_list_organizations() returns table(...)` — org + aktif abonelik + üye/çocuk sayısı özeti
  - `admin_extend_subscription(p_organization_id uuid, p_new_period_end timestamptz, p_note text)` → audit `subscription.extended`
  - `admin_change_plan(p_organization_id uuid, p_plan_code text, p_period_end timestamptz, p_note text)` — mevcut aktif satırı `cancelled` yapıp YENİ satır açar (feature_overrides bilinçli sıfırlanır §6.4) → audit `subscription.plan_changed`
  - `admin_set_org_status(p_organization_id uuid, p_status text)` — organizations.status active|suspended → audit `org.suspended` / `org.reactivated`
  - `admin_set_feature_override(p_organization_id uuid, p_feature_key text, p_value boolean | null)` — null = anahtarı kaldır; anahtar FEATURE_KEYS kapalı listesinde değilse `gecersiz_girdi` (SQL'de literal liste, yorumda shared kaynağa işaret) → audit `feature.override_changed` (ZATEN katalogda)
- Yeni katalog aksiyonları: `subscription.extended`, `subscription.plan_changed`,
  `org.suspended`, `org.reactivated` (+ Görev 3'ün `subscription.upgrade_requested`) —
  audit-actions.ts + §7.2c dokümana Görev 11'de işlenecek not düş.
- EF `platform-admin`: user-JWT client'la RPC çağırır (guard RPC'de), aksiyon eşlemesi
  `list|extend|change_plan|set_status|set_override`; audit dışı ek yetki kontrolü EF'te
  DE yapılır (§11.2 #23: "hem RLS'te hem Edge Function'da").

Gereksinimler:
1. §5.4 bağlayıcı kuralları: destek OTURUMU ekranı YOK (v1.1) — bu panel yalnız
   liste + abonelik/override/statü yönetimi; `support_sessions` tablosu bu aşamada
   YAZILMAZ.
2. RLS: platform admin'in kiracı tablolarına DOĞRUDAN select'i YOK (mevcut politikalar
   değişmez) — tüm okuma `admin_list_organizations` DEFINER RPC'sinden.
3. Ekran `/admin/organizations` (#23): tablo (okul, plan, durum, bitiş, çocuk sayısı) +
   satır aksiyonları (uzat — tarih seçici; plan değiştir — select; askıya al/aktifleştir;
   özellik override listesi FEATURE_KEYS'ten üç-durumlu: plan varsayılanı/açık/kapalı).
   `upgrade_requested` audit kaydı olan okullar rozetle işaretlenir (`admin_list_organizations`
   son 30 günün talebini döner). Sidebar'a GİRMEZ — ayrı minimal admin layout'u (topbar +
   çıkış); `RequirePlatformAdmin` profil bayrağını sorgular, değilse `/`'e yönlendirir.
4. pgTAP: platform-admin-olmayan çağrı → `yetkisiz` (5 RPC'de) · extend sonrası
   current_period_end güncel + audit satırı · change_plan sonrası eski satır cancelled +
   yeni satır + override'lar sıfır · set_override geçersiz anahtar → `gecersiz_girdi` ·
   suspend sonrası organizations.status. Vitest: ekran 4 durum + guard yönlendirmesi.

---

### Görev 5: `health` EF + Sentry (FE + Edge ince sarmalayıcı) + deploy sourcemap adımı

**Files:**
- Create: `supabase/functions/health/index.ts` (+ `supabase/config.toml`'a `[functions.health] verify_jwt = false`)
- Create: `apps/web/src/lib/sentry.ts`; Modify: `apps/web/src/main.tsx` (init) +
  hata sınırı entegrasyonu (mevcut ErrorBoundary/errorElement neredeyse oraya)
- Create: `supabase/functions/_shared/sentry.ts` (Edge: DSN env varsa `captureException`
  benzeri minimal fetch-tabanlı bildirim; YOKSA no-op — npm Sentry Deno SDK'sı EKLENMEZ)
- Modify: `apps/web/package.json` (+`@sentry/react`, devDep `@sentry/vite-plugin`),
  `apps/web/vite.config.ts` (plugin yalnız `SENTRY_AUTH_TOKEN` varken aktif)
- Modify: `.github/workflows/saas-deploy.yml` (build env'ine `VITE_SENTRY_DSN: ${{ vars.VITE_SENTRY_DSN }}`
  + `SENTRY_AUTH_TOKEN/ORG/PROJECT` secret'ları — hepsi yokken adımlar kırılmadan geçer)
- Test: `apps/web/tests/lib/sentry.test.ts` (DSN yokken init no-op; varken init çağrısı)

Gereksinimler (§8.8 AYNEN): health → `{ ok: boolean, sha: string, ts: string }` — DB
`select 1` (anon client, 2 sn timeout), `sha` build-time env `DEPLOY_SHA` yoksa `'dev'`;
auth YOK; rate limit `health:{ip}` 60/dk (`assertRate` — §8.9 tablosuna Görev 11'de satır).
Sentry FE: `VITE_SENTRY_DSN` yoksa TAM no-op (bundle'a etkisi ölçülüp raporlanır —
bütçe 250KB AŞILMAZ; gerekirse dynamic import ile lazy init). `release` = `VITE_DEPLOY_SHA`
(deploy workflow'unda `github.sha`). Edge `_shared/sentry.ts`: `reportError(e, ctx)` —
`SENTRY_DSN` secret'ı yoksa console.error; mevcut EF catch bloklarına dokunULMAZ (yalnız
manage-lottery + platform-admin'in genel catch'ine eklenir — dar kapsam).

---

### Görev 6: Turnstile — kayıt ekranı captcha'sı (bağımlılıksız)

**Files:**
- Create: `apps/web/src/features/auth/components/turnstile-widget.tsx` (script yükleyici +
  tipli `window.turnstile` global bildirimi — `apps/web/src/types/turnstile.d.ts`)
- Modify: `apps/web/src/routes/auth/register.tsx` (widget + `signUp({ options: { captchaToken } })`)
- Modify: `apps/web/src/features/auth/messages.ts`
- Test: `apps/web/tests/routes/register-turnstile.test.tsx`

Gereksinimler (§8.3): `VITE_TURNSTILE_SITE_KEY` YOKSA widget render edilmez ve
`captchaToken` gönderilmez (yerel dev + CI aynen çalışır — zorlama Supabase panelinde 🔒);
VARSA widget zorunlu — token gelmeden "Hesap Aç" disabled. Script `https://challenges.cloudflare.com/turnstile/v0/api.js`
yalnız site-key varken enjekte edilir; CSP güncellemesi `netlify.toml` `script-src` +
`frame-src`'ye challenges.cloudflare.com (Görev 11 doğrulamasına dahil). Vitest: anahtar
yokken widget yok + signUp captchasız; anahtar varken (env mock) buton token'a kadar
disabled. E2E temel-akış REGRESYON: anahtarsız ortamda akış değişmeden yeşil.

---

### Görev 7: Davet oran sınırı + `emails/` TR şablonları + `/legal` + runbook

**Files:**
- Modify: `supabase/functions/manage-staff/index.ts` (davet aksiyonuna
  `assertRate(service, \`invite:${orgId}\`, 30, 86400)` — §8.9 satırı AYNEN 30/gün)
- Create: `emails/{davet.html, dogrulama.html, sifre-sifirlama.html, deneme-bitis.html}` +
  `emails/README.md` (panele kopyalama 🔒 talimatı + sürümleme kuralı "v1.0-2026-08")
- Modify: `supabase/config.toml` (OTP/confirm şablon konuları ve gövde yollarını yerel
  TR şablonlarına bağla — `[auth.email.template.*]` subject TR)
- Create: `legal/{aydinlatma.md, acik-riza.md, kvkk-basvuru.md, incident.md}` — v0
  TASLAK başlığı: "TASLAK v0 — avukat onayı bekliyor (§15.2 kapısı)"; içerik iskeleti
  (veri sorumlusu/işleyen rolleri, işlenen veri kategorileri, saklama, haklar, başvuru yolu)
- Create: `docs/runbooks/restore.md` (§8.7'nin 5 adımı ayrıntılı komutlarla)
- Test: `apps/web` vitest DEĞİL — pgTAP de değil; kanıt canlı curl (31. davet 429) +
  şablon HTML'lerinin design-token bağımsız (inline stil, tablo-tabanlı) olduğu gözle

Gereksinimler: davet 429'u istemcide `hiz_siniri` → staff messages'a Türkçe metin
("Günlük davet sınırına ulaşıldı…"). E-posta şablonları: inline CSS, tablo yerleşim,
{{ .ConfirmationURL }} vb. Supabase değişkenleri; no-reply DEĞİL `bilgi@` göndereni
metinlerde varsayılır (§8.4). `deneme-bitis.html` şerit metniyle uyumlu. config.toml
değişikliği `npx supabase start`'ı KIRMAMALI (yerel doğrula).

---

### Görev 8: `/settings/privacy` (#36) + `ConsentBadge` + çocuk listesi rozeti

**Files:**
- Create: `apps/web/src/routes/settings/privacy.tsx`
- Create: `apps/web/src/components/ui/consent-badge.tsx` (+ `/dev/showcase` örneği)
- Create: `apps/web/src/features/privacy/{api.ts,messages.ts}`
- Modify: `apps/web/src/routes/children/list.tsx` (foto-rıza ConsentBadge kolonu),
  `sidebar.tsx` + `router.tsx` (Ayarlar → "KVKK & Onaylar", yalnız owner)
- Test: `apps/web/tests/routes/settings-privacy.test.tsx`, showcase/design-guard yeşil

**Interfaces:**
- Consumes: Görev 1 `set_consent` RPC (`supabase.rpc('set_consent', …)` — EF YOK,
  DEFINER RPC doğrudan; yetki RPC içinde) + `consents` SELECT (owner/admin RLS).
- Produces: `ConsentBadge({ granted, revokedAt }): 'Rıza var' (success) | 'Rıza yok'
  (danger) | 'Geri çekildi' (warning)` — durum rozeti semantic tone KULLANIR (kimlik
  etiketi değil, durum göstergesi).

Gereksinimler (#36 MVP kapsamı): çocuk seç → üç rıza türünün (photo, health_data,
kvkk_aydinlatma) güncel durumu + tarihçesi (consents satırları, text_version + kanal) ·
rıza ver/geri çek (onay Dialog'u + `set_consent`) · text_version seçimi YOK — aktif sürüm
`legal/` dosya başlığından sabit ('v0-taslak' MVP'de; sabit `packages/shared`'a DEĞİL
`features/privacy/api.ts`'e) · veri dışa aktarma/silme BU AŞAMADA YOK (v1.1 — §16 satır
2000; ekranda kısa bilgilendirme metni + KVKK başvuru yolu `legal/kvkk-basvuru.md`
içeriğine gönderme). 4 durum + İ/ı arama YOK (liste kısa). children listesine kolon:
photo_consent → ConsentBadge (liste sorgusu zaten kolonu çekiyor mu kontrol et; çekmiyorsa
select'e ekle).

---

### Görev 9: Davet→giriş E2E + boş/hata taraması + güvenlik başlıkları doğrulaması

**Files:**
- Create: `apps/web/e2e/davet-giris.spec.ts` (owner okul kurar → personel daveti →
  davet linki (yerel: DB'den token) → yeni kullanıcı kabul → teacher yalnız kendi
  sınıfını görür — 5-akış setinin 2. halkası §12.2a)
- Create: `apps/web/scripts/check-security-headers.mjs` (`netlify.toml` parse →
  zorunlu başlık seti assert: CSP [Turnstile domain'leri DAHİL — Görev 6 sonrası],
  X-Frame-Options, X-Content-Type-Options, Referrer-Policy, HSTS) + `package.json`
  script `check:headers` + `saas-ci.yml`'e adım
- Modify: gerekli ekran düzeltmeleri (tarama bulguları)
- Test: E2E 3/3 yeşil (temel-akış + kura-kabul + davet-giriş)

Boş/hata taraması: TÜM rotalar (28a+3 yeni dahil) için 4-durum matrisi çıkarılır
(rapor tablosu); eksik bulunan her durum KÜÇÜKSE bu görevde düzeltilir, büyükse
rapora "Görev 11 triyaj" notu. Özellikle: yeni abonelik/privacy/admin ekranları +
`ozellikYok`/`abonelik_yok` yollarının gerçek render'ları.

---

### Görev 10: Kalite borç turu (Aşama 12 devirleri)

**Files:**
- Create: `packages/shared/src/turkish-search.ts` (`turkishSearchVariants` TEK kaynak) —
  `apps/web/src/features/{children,lottery}/api.ts` ikisi de buradan import (kopyalar silinir)
- Modify: `supabase/migrations/20260804140000_enroll_kilit.sql` — `enroll_application`
  + `upsert_child_with_guardians` çocuk-limiti kontrolüne advisory lock
  (`pg_advisory_xact_lock(hashtext(org||':child-limit'))` — iki eşzamanlı kayıt limiti
  aşamaz; yalnız fonksiyon yeniden-bildirimi, davranış diff'i limit yarışı)
- Modify: aynı dosyada `approve_lottery` minutes_url doğrulamasına `position('..' in …) > 0 → gecersiz_girdi`
- Modify: `CLAUDE.md` (commit-tipi sözlüğü: yalnız feat/fix/docs/test/refactor/chore)
- Modify: `teknik-mimari.md` §19 (tr-TR-x-icu collation kararı AÇIK satırı)
- Test: pgTAP — twin-connection limit yarışı senaryosu (mevcut FOR UPDATE deney kalıbı)
  + minutes_url `..` reddi; vitest — turkish-search tek kaynaktan iki tüketici testi
- KAPSAM DIŞI (bilinçli): kalan 2 E2E akışı (yoklama, rapor yayınla) — Hafta-18 göç
  provası öncesine, ayrı küçük göreve (aşama kapanış raporunda borç satırı).

---

### Görev 11: Doküman senkronu + aşama kapanışı

teknik-mimari.md: #20/#22/#23 envanter durumları GERÇEĞE çekilir (bu aşamada yapıldı
işareti; önceki hatalı ✅'ler not düşülür) · #36 ✅ · §7.2c katalog yeni aksiyonlar ·
§8.9 tablo (invite TAMAMLANDI + health satırı) · §8.8/§8.3/§8.4 durum notları (🔒
bekleyenler AÇIK bırakılır) · §14 Hafta-17 satırı kısmi-tamam işaretleri (🔒'ler borç) ·
§19 karar satırları (yeni audit aksiyonları; adminde plan-değişimi=yeni satır teyidi).
CLAUDE.md gerekiyorsa. Ledger kapanışı · TÜM kapılar (lint/typecheck/vitest/pgTAP/
build+bütçe/design-guard/`check:headers`/E2E 3 spec) · kabul kanıtı: süresi biten deneme
org'unun panele girişte `/subscription-expired`'a düştüğü + platform adminin uzatınca
erişimin geri geldiği E2E-DÜZEYİ canlı kanıt · toplu push + `dev`'e PR.

---

## Self-Review Notları

- §14 W17 kalemleri ↔ görev eşlemesi: abonelik ekranı+limitler+süre-bitti (G2+G3),
  platform admin (G4), Turnstile (G6), health+🔒uptime (G5, uptime 🔒), Sentry+sourcemap
  (G5), KVKK paketi consents+privacy+ConsentBadge+emails (G1+G7+G8), boş/hata taraması
  (G9), 🔒 domain+Resend+davet regresyonu (G7 kod tarafı + G9 E2E; DNS/SMTP 🔒),
  güvenlik başlıkları doğrulaması (G9). BOŞLUK YOK.
- `support_sessions`/destek ekranı bilinçli v1.1 (G4 not) — §5.4 yalnız tasarım kısıtı.
- Veri dışa aktarma/silme bilinçli v1.1 (G8 not, §16 satır 2000 dayanak).
- Tip tutarlılığı: `SubscriptionInfo` G2'de tanımlı, G3 tüketiyor; `set_consent` G1→G8;
  FEATURE_KEYS G4; `assertRate` imzası Aşama 12'den mevcut.
