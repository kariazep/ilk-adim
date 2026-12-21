# G37 — Destek Modülü (AP3) Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Okulun (owner+admin) platform sahibine sorun/istek/şikayet/soru iletebileceği çok
mesajlı, tek-görsel-ekli destek talebi (ticket) modülü: `support_tickets` +
`support_messages` tabloları, okul ve panel RPC katmanı, `manage-support` EF (ek
yükleme/görüntüleme), okul tarafı `/settings/support(/:id)` ekranları + zil sayacı,
panel tarafı `/admin/support(/:id)` kuyruk + detay + dashboard kartı.

**Architecture:** AP2 (G36) kalıpları AYNEN: okul RPC'leri `role_can(...,'org.settings')`
kapılı DEFINER (abonelik kapısı YOK), panel RPC'leri koşulsuz ilk-satır `is_platform_admin`
kapılı DEFINER, platform-admin EF ince katmanı (action yönlendirme + camelCase eşleme),
`platformAdminKeys.root()` kök-invalidate, AdminShell + lazy rota. Ek dosya G23 bülten
fotoğrafı kalıbı: private bucket + `request-upload`/`finalize`/`sign-view` EF üçlüsü +
service_role-only "finalize row" RPC'si; storage.objects'e istemci policy'si SIFIR.
Bildirim: `get_pending_counts` 4. genişleme (`destek_yaniti`) + zil satırı; panel tarafı
`okunmamis` bayrağı + dashboard `acik_destek`.

**Tech Stack:** React 19 + TanStack Query v5 + react-router v7 + Tailwind v4 token sistemi ·
Supabase (Postgres/RLS/DEFINER RPC/Storage/Edge Function Deno) · pgTAP + vitest.

**Spec:** docs/superpowers/specs/2026-08-25-platform-admin-panel-ap3-design.md (K1-K6
kararları + §3-§10 bağlayıcı; AP2 spec'i
docs/superpowers/specs/2026-08-25-platform-admin-panel-ap2-design.md bağlam).

## Global Constraints

- **Migration damgası:** dizindeki uç `20260828140000` — bu planın damgaları
  `20260828150000` (Task 1), `20260828160000` (Task 2), `20260828170000` (Task 3).
  Her migration'ın başına rollback SQL'i yorum olarak yazılır. Yeni pgTAP dosyası
  `supabase/tests/database/89_g37_destek.sql` (Task 1 açar, Task 2-3 genişletir;
  `plan(N)` her görevde elle güncellenir).
- **Bayrak kapısı (admin RPC'leri):** koşulsuz İLK satır, literal AYNEN:
  `if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then raise exception 'yetkisiz'; end if;`
- **Okul RPC kapı sırası (ticket-id alan RPC'lerde):** (1) ticket yok VEYA çağıran o
  org'a üye değil → `bulunamadi` (varlık sızıntısı yok); (2) üye ama
  `role_can(public.current_role(v_org),'org.settings')` false → `yetkisiz`; (3) durum
  → `gecersiz_durum`. `open_support_ticket`'ta: org null → `gecersiz_girdi`, rol →
  `yetkisiz`, girdi → `gecersiz_girdi`, 20 açık talep → `limit_asildi`. Abonelik
  (`abonelik_yok`) kapısı YOK — süresi bitmiş okul destek açabilir.
- **RLS/izolasyon sözleşmesi:** `support_tickets` SELECT policy'si
  `public.role_can(coalesce(public.current_role(organization_id), ''), 'org.settings')`;
  `support_messages` aynı ifade (kendi `organization_id`'si üzerinden — ticket ile aynı
  org, RPC'ler ikisini birlikte yazar). INSERT/UPDATE/DELETE grant'ı YOK; platform
  admin'in iki tabloya doğrudan SELECT'i YOK; `is_platform_admin` hiçbir policy'de
  geçmez. Yeni tablo değişmezi: RLS AÇIK + `revoke all ... from public, anon,
  authenticated` sonra `grant select ... to authenticated` + `mfa_aal2_kapisi`
  RESTRICTIVE policy (ELLE) + negatif izolasyon pgTAP'ı. `anon`'a HİÇBİR yetki.
- **Storage:** bucket `support-attachments` private, `file_size_limit` 2097152,
  `allowed_mime_types` `{image/png,image/jpeg}`; storage.objects'e istemci policy'si
  SIFIR; nesne yolu `{organization_id}/{ticket_id}.{png|jpg}`; tüm erişim
  `manage-support` EF'in service client'ından imzalı URL ile. Nesne silme yalnız EF
  `remove` ile (reddedilen finalize'da), SQL'den ASLA.
- **KVKK / veri minimizasyonu:** audit diff'lerine başlık, gövde, dosya yolu ASLA
  yazılmaz. Diff içerikleri sabit: `support_ticket.opened` → `category`,`priority` ·
  `support_ticket.replied` → `ticket_id`,`sender_side` · `support_ticket.closed` →
  `closed_by_side` · `support_ticket.priority_changed` → `eski`,`yeni` ·
  `support_ticket.attachment_uploaded` → `content_type`,`size`.
- **Katalog-önce disiplini:** yeni audit aksiyonu ÖNCE `packages/shared/src/audit-actions.ts`
  + `apps/web/src/features/privacy/audit-etiketleri.ts` (Record<AuditAction,string>
  exhaustive), SONRA migration. `apps/web/tests/shared/audit-actions.test.ts`
  migration'lardaki tüm `insert into audit_log` literallerini tarar.
- **Hata literalleri:** `yetkisiz` / `gecersiz_girdi` / `bulunamadi` / `cakisma` +
  bu planla yeni `gecersiz_durum` (kapalı talebe yazma/kapama/ek; EF haritası 409) ve
  `limit_asildi` (yalnız okul tarafı `open`, EF'e girmez). EF hata haritası:
  yetkisiz=401, gecersiz_girdi=400, bulunamadi=404, cakisma=409, gecersiz_durum=409.
- **returns-table alias dersi (G35):** `returns table` yazan HER fonksiyonda gövdedeki
  TÜM kolon referansları alias'lı (`t.id`, `o.name`); `update ... returning t.x into`.
  `public.current_role(...)` şema öneki ZORUNLU (ayrılmış kelime).
- **Üçlü revoke kalıbı:** her yeni RPC `revoke ... from public; revoke ... from anon;`
  + dar grant. Okul RPC'leri `to authenticated`; admin RPC'leri `to authenticated,
  service_role` (G36 kalıbı); `finalize_support_attachment_row` YALNIZ `service_role`
  (authenticated'tan da revoke). `role_can`/`mfa_dogrulanmis_faktor_var`'a DOKUNULMAZ.
- **Tasarım sistemi:** ham hex YASAK (yorumlarda bile — design-guard tarar); `dark:`
  öneki YASAK; ham `<button>`/`<input>`/`<textarea>`/`<select>` YASAK (yalnız
  components/ui); Badge YALNIZ durum (5 tone), kimlik/kategori etiketi accent pill
  (`bg-accent-purple-bg text-accent-purple` vb.); her CardTitle
  `className="font-display font-bold"`; tek h1 (PageHeader); tüm metinler messages.ts
  sözlüklerinden (ham string YASAK); her ekranda 4 durum (yükleniyor/boş/hata/yetkisiz);
  iki tema.
- **Invalidate:** panel mutasyonlarının onSuccess'i YALNIZ
  `queryClient.invalidateQueries({ queryKey: platformAdminKeys.root() })`; okul
  mutasyonları `supportKeys.root(orgId)` + zil anahtarı (`['pending-counts', ...]` —
  Task 6'da notification-bell'in anahtarı okunur ve AYNEN kullanılır).
- **Enum → etiket:** DB enum değerleri İngilizce kalır (`problem|request|complaint|question`,
  `low|normal|high`, `open|answered|closed`, `school|platform`), ekrana label map ile.
- **Süreç:** dal `dev`, görev başına tek commit (Türkçe gövde, Conventional Commits
  tipi `feat|fix|docs|test|refactor|chore`, trailer
  `Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>`), push YOK, feature dalı YOK.
- **Test komutları:** pgTAP → repo kökünde `npx supabase db reset; npx supabase test db`
  · vitest/lint/build → `apps/web` içinde `npm run test -- --run`, `npm run lint`,
  `npm run build`, `npm run check:bundle` (entry ≤ 260 KB; 228.77 — G37 kapanış).
- **Yerel DB port:** `supabase/config.toml`'daki mevcut port kullanılır; `.env` bayat
  G30 DB kararı (hafıza) — EF dumanı Task 10'da yerel `npx supabase functions serve`
  ile.

---

### Task 1: Audit kataloğu + `support_tickets`/`support_messages` şeması + bucket + pgTAP izolasyon

**Files:**
- Modify: `packages/shared/src/audit-actions.ts` (dizinin sonu, `subscription_request.resolved` satırından sonra)
- Modify: `apps/web/src/features/privacy/audit-etiketleri.ts` (`AUDIT_ETIKETLERI` +
  `AUDIT_KAYIT_TURU_ETIKETLERI`)
- Create: `supabase/migrations/20260828150000_g37_destek_sema.sql`
- Create: `supabase/tests/database/89_g37_destek.sql`

**Interfaces:**
- Consumes: `public.role_can(text,text)`, `public.current_role(uuid)`,
  `public.mfa_dogrulanmis_faktor_var()` (mevcut).
- Produces: tablolar `support_tickets` / `support_messages` (kolonlar aşağıda AYNEN),
  bucket `support-attachments`, audit aksiyonları `support_ticket.opened|replied|closed|
  priority_changed|attachment_uploaded`, entity_type'lar `support_ticket` /
  `support_message`. Task 2-3 RPC'leri, Task 4 EF'i bu adları AYNEN kullanır.

- [ ] **Step 1: Audit kataloğu (katalog-önce)**

`packages/shared/src/audit-actions.ts` — `'subscription_request.resolved',` satırından
SONRA, `] as const;` satırından ÖNCE ekle:

```ts
  // G37 Task 1 — destek modülü (docs/plans/37-destek-modulu.md; spec §3.5).
  // Yazıcılar: open_support_ticket / reply_support_ticket / close_support_ticket /
  // admin_reply_support_ticket / admin_close_support_ticket /
  // admin_set_support_priority (20260828160000 + 20260828170000) +
  // finalize_support_attachment_row (service_role-only, manage-support EF).
  // Diff'ler SABİT ve serbest metin TAŞIMAZ: opened → category+priority ·
  // replied → ticket_id+sender_side · closed → closed_by_side · priority_changed
  // → eski+yeni · attachment_uploaded → content_type+size (dosya YOLU yazılmaz).
  'support_ticket.opened',
  'support_ticket.replied',
  'support_ticket.closed',
  'support_ticket.priority_changed',
  'support_ticket.attachment_uploaded',
```

`apps/web/src/features/privacy/audit-etiketleri.ts` — `'plan.catalog_updated': 'Plan kataloğu güncellendi',`
satırından SONRA (Record kapanış `};`'den önce) ekle:

```ts
  // G37 Task 1 — destek modülü aksiyonları.
  'support_ticket.opened': 'Destek talebi açıldı',
  'support_ticket.replied': 'Destek talebine yanıt yazıldı',
  'support_ticket.closed': 'Destek talebi kapatıldı',
  'support_ticket.priority_changed': 'Destek talebi önceliği değiştirildi',
  'support_ticket.attachment_uploaded': 'Destek talebine görsel eklendi',
```

Aynı dosyada `AUDIT_KAYIT_TURU_ETIKETLERI` içine, `plan: 'Plan',` satırından SONRA ekle
(G36 borcu: `subscription_request` etiketi eksikti — "kayıt türü bilinmiyor" yedeğine
düşüyordu):

```ts
  // G36 borcu (G37 Task 1) — subscription_request entity_type etiketi eksikti.
  subscription_request: 'Abonelik talebi',
  // G37 Task 1 — destek modülü entity_type'ları.
  support_ticket: 'Destek talebi',
  support_message: 'Destek mesajı',
```

- [ ] **Step 2: Katalog testlerini koş**

Run (apps/web içinde): `npm run test -- --run tests/shared/audit-actions.test.ts tests/features/audit-etiketleri.test.ts`
Expected: PASS (henüz migration yok; etiket Record'u derlenir).

- [ ] **Step 3: pgTAP dosyasını yaz (RED)**

`supabase/tests/database/89_g37_destek.sql` (yeni dosya — Task 2/3 aynı dosyayı genişletir):

```sql
-- G37 Task 1 — support_tickets + support_messages şeması, RLS izolasyonu,
-- support-attachments bucket'ı. Task 2 (okul RPC'leri) ve Task 3 (admin RPC'leri)
-- bu dosyaya bölüm EKLER (plan sayısı o görevlerde artar).
-- Kalıp: 88_g36_talep_merkezi.sql (fikstür + rol-geçiş dersleri AYNEN).
begin;
create extension if not exists pgtap with schema extensions;
select plan(26);

-- Kurulum (superuser): Org A89 (owner + admin + teacher; 1 açık talep fikstürü,
-- 1 mesaj) · Org B89 (owner; talepsiz) · platform-admin89 (org üyeliği YOK).
insert into auth.users (instance_id, id, aud, role, email) values
  ('00000000-0000-0000-0000-000000000000','aaaaaa89-0000-0000-0000-000000000001','authenticated','authenticated','owner-a89@test.local'),
  ('00000000-0000-0000-0000-000000000000','bbbbbb89-0000-0000-0000-000000000001','authenticated','authenticated','admin-a89@test.local'),
  ('00000000-0000-0000-0000-000000000000','cccccc89-0000-0000-0000-000000000001','authenticated','authenticated','teacher-a89@test.local'),
  ('00000000-0000-0000-0000-000000000000','dddddd89-0000-0000-0000-000000000001','authenticated','authenticated','owner-b89@test.local'),
  ('00000000-0000-0000-0000-000000000000','eeeeee89-0000-0000-0000-000000000001','authenticated','authenticated','padmin-89@test.local');

update profiles set is_platform_admin = true where id = 'eeeeee89-0000-0000-0000-000000000001';

insert into organizations (id, name, slug) values
  ('89101010-1010-1010-1010-101010101011','Okul A89','okul-a89-test'),
  ('89101010-1010-1010-1010-101010101012','Okul B89','okul-b89-test');

insert into organization_members (organization_id, user_id, role, status) values
  ('89101010-1010-1010-1010-101010101011','aaaaaa89-0000-0000-0000-000000000001','owner','active'),
  ('89101010-1010-1010-1010-101010101011','bbbbbb89-0000-0000-0000-000000000001','admin','active'),
  ('89101010-1010-1010-1010-101010101011','cccccc89-0000-0000-0000-000000000001','teacher','active'),
  ('89101010-1010-1010-1010-101010101012','dddddd89-0000-0000-0000-000000000001','owner','active');

-- get_pending_counts ÜÇ KAPI (Task 2'nin destek_yaniti iddiası abonelik ister).
insert into subscriptions (organization_id, plan_code, status, current_period_end) values
  ('89101010-1010-1010-1010-101010101011','trial','trialing', now() + interval '14 days'),
  ('89101010-1010-1010-1010-101010101012','trial','trialing', now() + interval '14 days');

-- A89 fikstür talebi (izolasyon hedefi) + açılış mesajı.
insert into support_tickets (id, organization_id, opened_by, category, priority, title) values
  ('89202020-2020-2020-2020-202020202021','89101010-1010-1010-1010-101010101011',
   'aaaaaa89-0000-0000-0000-000000000001','problem','normal','A89 fikstur talebi');
insert into support_messages (id, organization_id, ticket_id, sender_user_id, sender_side, body) values
  ('89303030-3030-3030-3030-303030303031','89101010-1010-1010-1010-101010101011',
   '89202020-2020-2020-2020-202020202021','aaaaaa89-0000-0000-0000-000000000001','school','A89 fikstur acilis mesaji');

-- ════════ Task 1 — yapı (1-8) ════════
select has_table('public','support_tickets','support_tickets tablosu var');
select has_table('public','support_messages','support_messages tablosu var');
select ok(
  (select c.relrowsecurity from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname='public' and c.relname='support_tickets'),
  'support_tickets RLS acik');
select ok(
  (select c.relrowsecurity from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname='public' and c.relname='support_messages'),
  'support_messages RLS acik');
select ok(
  exists (select 1 from pg_policies where schemaname='public'
          and tablename='support_tickets' and policyname='mfa_aal2_kapisi'),
  'support_tickets mfa_aal2_kapisi policy var');
select ok(
  exists (select 1 from pg_policies where schemaname='public'
          and tablename='support_messages' and policyname='mfa_aal2_kapisi'),
  'support_messages mfa_aal2_kapisi policy var');
select ok(
  exists (select 1 from storage.buckets b where b.id = 'support-attachments'
          and b.public = false and b.file_size_limit = 2097152
          and b.allowed_mime_types = array['image/png','image/jpeg']),
  'support-attachments bucket: private + 2 MB + png/jpeg');
select is(
  (select count(*)::int from pg_policies where schemaname='storage' and tablename='objects'
   and (qual like '%support-attachments%' or with_check like '%support-attachments%')), 0,
  'storage.objects: support-attachments icin istemci policy YOK');

-- CHECK kısıtları (9-13) — superuser insert'leri 23514 ile düşer.
select throws_ok(
  $q$insert into support_tickets (organization_id, opened_by, category, title)
     values ('89101010-1010-1010-1010-101010101011','aaaaaa89-0000-0000-0000-000000000001','yanlis','x')$q$,
  '23514', null, 'category katalog disi reddedilir');
select throws_ok(
  $q$insert into support_tickets (organization_id, opened_by, category, priority, title)
     values ('89101010-1010-1010-1010-101010101011','aaaaaa89-0000-0000-0000-000000000001','problem','urgent','x')$q$,
  '23514', null, 'priority katalog disi reddedilir');
select throws_ok(
  $q$insert into support_tickets (organization_id, opened_by, category, title)
     values ('89101010-1010-1010-1010-101010101011','aaaaaa89-0000-0000-0000-000000000001','problem', repeat('x',121))$q$,
  '23514', null, '121 karakter baslik reddedilir');
select throws_ok(
  $q$insert into support_tickets (organization_id, opened_by, category, title, attachment_path)
     values ('89101010-1010-1010-1010-101010101011','aaaaaa89-0000-0000-0000-000000000001','problem','x','a/b.png')$q$,
  '23514', null, 'ek uclusu yarim (yalniz path) reddedilir');
select throws_ok(
  $q$insert into support_tickets (organization_id, opened_by, category, title, status)
     values ('89101010-1010-1010-1010-101010101011','aaaaaa89-0000-0000-0000-000000000001','problem','x','closed')$q$,
  '23514', null, 'closed durumu closed_* uclusu olmadan reddedilir');
select throws_ok(
  $q$insert into support_messages (organization_id, ticket_id, sender_user_id, sender_side, body)
     values ('89101010-1010-1010-1010-101010101011','89202020-2020-2020-2020-202020202021',
             'aaaaaa89-0000-0000-0000-000000000001','school','')$q$,
  '23514', null, 'bos mesaj govdesi reddedilir');

-- RLS SELECT (15-22): teacher 0/0, komşu owner 0/0, owner+admin A89 1/1,
-- doğrudan INSERT grant'i yok (42501).
set local role authenticated;
set local request.jwt.claims to '{"sub":"cccccc89-0000-0000-0000-000000000001","role":"authenticated"}';
select is((select count(*)::int from support_tickets), 0, 'teacher A89: talep goremez (rol)');
select is((select count(*)::int from support_messages), 0, 'teacher A89: mesaj goremez (rol)');
set local request.jwt.claims to '{"sub":"dddddd89-0000-0000-0000-000000000001","role":"authenticated"}';
select is((select count(*)::int from support_tickets), 0, 'owner B89: komsu org talebini goremez (izolasyon)');
select is((select count(*)::int from support_messages), 0, 'owner B89: komsu org mesajini goremez (izolasyon)');
select throws_ok(
  $q$insert into support_tickets (organization_id, opened_by, category, title)
     values ('89101010-1010-1010-1010-101010101012','dddddd89-0000-0000-0000-000000000001','problem','x')$q$,
  '42501', null, 'owner B89: support_tickets dogrudan INSERT grant yok');
select throws_ok(
  $q$insert into support_messages (organization_id, ticket_id, sender_user_id, sender_side, body)
     values ('89101010-1010-1010-1010-101010101011','89202020-2020-2020-2020-202020202021',
             'dddddd89-0000-0000-0000-000000000001','school','x')$q$,
  '42501', null, 'owner B89: support_messages dogrudan INSERT grant yok');
set local request.jwt.claims to '{"sub":"aaaaaa89-0000-0000-0000-000000000001","role":"authenticated"}';
select is((select count(*)::int from support_tickets), 1, 'owner A89: kendi talebini gorur');
set local request.jwt.claims to '{"sub":"bbbbbb89-0000-0000-0000-000000000001","role":"authenticated"}';
select is((select count(*)::int from support_messages), 1, 'admin A89: kendi org mesajini gorur (org.settings)');
select throws_ok(
  $q$update support_tickets set title = 'degisti' where id = '89202020-2020-2020-2020-202020202021'$q$,
  '42501', null, 'admin A89: dogrudan UPDATE grant yok');

-- Platform admin doğrudan SELECT (24-25): hiçbir org'a üye değil → 0.
set local request.jwt.claims to '{"sub":"eeeeee89-0000-0000-0000-000000000001","role":"authenticated"}';
select is((select count(*)::int from support_tickets), 0, 'platform admin: support_tickets dogrudan SELECT YOK');
select is((select count(*)::int from support_messages), 0, 'platform admin: support_messages dogrudan SELECT YOK');
reset role;

-- anon (26): tabloya hiçbir yetki yok.
set local role anon;
select throws_ok($q$select count(*) from support_tickets$q$, '42501', null, 'anon: support_tickets SELECT yok');
reset role;

select * from finish();
rollback;
```

- [ ] **Step 4: pgTAP'ı koş, RED olduğunu gör**

Run (repo kökü): `npx supabase db reset; npx supabase test db`
Expected: `89_g37_destek.sql` FAIL — `relation "support_tickets" does not exist`.

- [ ] **Step 5: Migration'ı yaz**

`supabase/migrations/20260828150000_g37_destek_sema.sql`:

```sql
-- G37 Task 1 (docs/plans/37-destek-modulu.md) — destek modülü şeması:
-- support_tickets + support_messages + support-attachments bucket'ı. Spec:
-- docs/superpowers/specs/2026-08-25-platform-admin-panel-ap3-design.md §3.
--
-- Yazma policy'si YOK — tüm yazma Task 2/3 DEFINER RPC'lerinden. Platform
-- admin'in iki tabloya DOĞRUDAN SELECT'i YOK (izolasyon sözleşmesi aynen);
-- panel okuma yolu Task 3'ün bayrak-kapılı DEFINER RPC'leri.
--
-- Açılış açıklaması ayrı kolon DEĞİL — ilk support_messages satırıdır (tek
-- gövde kaynağı, spec §3.1). Ek üçlüsü (path/content_type/size) ve kapanış
-- üçlüsü (closed_at/closed_by/closed_by_side) "hep null ya hep dolu" CHECK ile
-- zorlanır; status='closed' ⇔ closed_at dolu.
--
-- Bucket: 20260815120000:417-419 (insert) + 20260823110000 (MIME) kalıbı TEK
-- satırda — yeni kova kendi MIME listesini KENDİ migration'ında yazar.
-- storage.objects'e HİÇBİR istemci policy'si yazılmaz (SELECT dahil).
--
-- Rollback:
--   delete from storage.buckets where id = 'support-attachments';
--   drop table if exists public.support_messages;
--   drop table if exists public.support_tickets;

create table support_tickets (
  organization_id uuid not null references organizations(id) on delete cascade,
  id uuid primary key default gen_random_uuid(),
  opened_by uuid not null references auth.users(id),
  category text not null check (category in ('problem','request','complaint','question')),
  priority text not null default 'normal' check (priority in ('low','normal','high')),
  title text not null check (char_length(title) between 1 and 120),
  status text not null default 'open' check (status in ('open','answered','closed')),
  last_message_at timestamptz not null default now(),
  school_last_read_at timestamptz,
  platform_last_read_at timestamptz,
  closed_at timestamptz,
  closed_by uuid references auth.users(id),
  closed_by_side text check (closed_by_side in ('school','platform')),
  attachment_path text,
  attachment_content_type text check (attachment_content_type in ('image/png','image/jpeg')),
  attachment_size integer check (attachment_size between 1 and 2097152),
  created_at timestamptz not null default now(),
  -- Kapanış üçlüsü hep null ya hep dolu; status='closed' ⇔ closed_at dolu.
  constraint support_tickets_closed_check check (
    (closed_at is null and closed_by is null and closed_by_side is null)
    or (closed_at is not null and closed_by is not null and closed_by_side is not null)
  ),
  constraint support_tickets_status_closed_check check (
    (status = 'closed') = (closed_at is not null)
  ),
  -- Ek üçlüsü hep null ya hep dolu (K5: talep başına tek görsel).
  constraint support_tickets_attachment_check check (
    (attachment_path is null and attachment_content_type is null and attachment_size is null)
    or (attachment_path is not null and attachment_content_type is not null and attachment_size is not null)
  )
);

create index support_tickets_org_idx on support_tickets (organization_id, status, last_message_at desc);
-- Panel kuyruğu: durum + öncelik + en eski mesaj (Task 3 admin_list_support_tickets).
create index support_tickets_kuyruk_idx on support_tickets (status, priority, last_message_at);

create table support_messages (
  organization_id uuid not null references organizations(id) on delete cascade,
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references support_tickets(id) on delete cascade,
  sender_user_id uuid not null references auth.users(id),
  sender_side text not null check (sender_side in ('school','platform')),
  body text not null check (char_length(body) between 1 and 4000),
  created_at timestamptz not null default now()
);

create index support_messages_ticket_idx on support_messages (ticket_id, created_at);

alter table support_tickets enable row level security;
alter table support_messages enable row level security;

-- Okuma: yalnız kendi org'unun org.settings yetkilisi (owner + admin — K1).
-- Yazma policy'si YOK — tüm yazma DEFINER RPC'lerden.
create policy "support_tickets_select" on support_tickets
  for select using (
    public.role_can(coalesce(public.current_role(organization_id), ''), 'org.settings')
  );

-- Mesaj görünürlüğü = ticket görünürlüğü (aynı org, aynı izin anahtarı; RPC'ler
-- organization_id'yi ticket'tan kopyalar — ayrık org olamaz).
create policy "support_messages_select" on support_messages
  for select using (
    public.role_can(coalesce(public.current_role(organization_id), ''), 'org.settings')
  );

-- G25 zorunluluğu (20260817110000:26-31) — bekçi zorlar (subscription_requests emsali AYNEN).
create policy mfa_aal2_kapisi on public.support_tickets
  as restrictive to authenticated
  using (coalesce((select auth.jwt() ->> 'aal'), 'aal1') = 'aal2'
         or not (select public.mfa_dogrulanmis_faktor_var()));

create policy mfa_aal2_kapisi on public.support_messages
  as restrictive to authenticated
  using (coalesce((select auth.jwt() ->> 'aal'), 'aal1') = 'aal2'
         or not (select public.mfa_dogrulanmis_faktor_var()));

revoke all on table public.support_tickets from public, anon, authenticated;
grant select on table public.support_tickets to authenticated;

revoke all on table public.support_messages from public, anon, authenticated;
grant select on table public.support_messages to authenticated;

-- ════════════════════════════════════════════════════════════════════
-- support-attachments bucket (ÖZEL) — 2 MB + png/jpeg beyaz listesi storage
-- katmanının sert güvenlik ağı; EF (Task 4) aynı sınırları uygulama katmanında
-- TEKRAR uygular (magic-byte + gerçek boyut).
-- ════════════════════════════════════════════════════════════════════
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('support-attachments', 'support-attachments', false, 2097152, array['image/png', 'image/jpeg'])
on conflict (id) do nothing;
```

- [ ] **Step 6: pgTAP'ı koş, GREEN**

Run (repo kökü): `npx supabase db reset; npx supabase test db`
Expected: 89 dosyası 26/26 PASS; diğer 86 dosya yeşil (toplam dosya 87).

- [ ] **Step 7: vitest katalog testleri + tip denetimi**

Run (apps/web): `npm run test -- --run tests/shared/audit-actions.test.ts tests/features/audit-etiketleri.test.ts` ve `npx tsc --noEmit -p tsconfig.json`
Expected: PASS (5 yeni aksiyon migration'da henüz kullanılmıyor — tarayıcı test yalnız
migration literallerinin katalogda OLMASINI ister, tersini değil; doğrulanamıyorsa test
dosyasını oku ve raporda belirt).

- [ ] **Step 8: Commit**

```bash
git add packages/shared/src/audit-actions.ts apps/web/src/features/privacy/audit-etiketleri.ts supabase/migrations/20260828150000_g37_destek_sema.sql supabase/tests/database/89_g37_destek.sql
git commit -m "feat(destek): support_tickets + support_messages semasi, bucket ve audit katalogu (G37 Task 1)"
```

---

### Task 2: Okul RPC'leri (open/reply/close/mark_read) + `finalize_support_attachment_row` + `get_pending_counts` `destek_yaniti`

**Files:**
- Create: `supabase/migrations/20260828160000_g37_destek_okul_rpc.sql`
- Modify: `supabase/tests/database/89_g37_destek.sql` (bölüm ekle, `plan(26)` → `plan(62)`)

**Interfaces:**
- Consumes: Task 1 tabloları + audit aksiyonları.
- Produces (istemci Task 6-7 ve EF Task 4 bu imzaları AYNEN kullanır):
  - `open_support_ticket(p_organization_id uuid, p_category text, p_priority text, p_title text, p_body text) returns uuid`
  - `reply_support_ticket(p_ticket_id uuid, p_body text) returns uuid` (yeni mesaj id)
  - `close_support_ticket(p_ticket_id uuid) returns void`
  - `mark_support_ticket_read(p_ticket_id uuid) returns void`
  - `finalize_support_attachment_row(p_actor uuid, p_ticket_id uuid, p_path text, p_content_type text, p_size integer) returns void` — YALNIZ service_role
  - `get_pending_counts(...)` owner/admin dalı jsonb'sine `destek_yaniti` anahtarı.
  - Hata literalleri: `gecersiz_girdi` / `yetkisiz` / `bulunamadi` / `gecersiz_durum` / `limit_asildi`.

- [ ] **Step 1: pgTAP bölümünü ekle (RED)**

`89_g37_destek.sql`'de `select plan(26);` → `select plan(62);`. `select * from finish();`
satırından ÖNCE ekle:

```sql
-- ════════ Task 2 — okul RPC'leri (27-62) ════════
-- Yapı (27-31)
select has_function('public','open_support_ticket', array['uuid','text','text','text','text'], 'open_support_ticket var');
select has_function('public','reply_support_ticket', array['uuid','text'], 'reply_support_ticket var');
select has_function('public','close_support_ticket', array['uuid'], 'close_support_ticket var');
select has_function('public','mark_support_ticket_read', array['uuid'], 'mark_support_ticket_read var');
select has_function('public','finalize_support_attachment_row', array['uuid','uuid','text','text','int4'], 'finalize_support_attachment_row var');

-- open — kapılar (32-38)
set local role authenticated;
set local request.jwt.claims to '{"sub":"cccccc89-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok(
  $q$select open_support_ticket('89101010-1010-1010-1010-101010101011','problem','normal','Baslik','Govde')$q$,
  'P0001','yetkisiz','teacher: open yetkisiz (org.settings owner+admin)');
set local request.jwt.claims to '{"sub":"dddddd89-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok(
  $q$select open_support_ticket('89101010-1010-1010-1010-101010101011','problem','normal','Baslik','Govde')$q$,
  'P0001','yetkisiz','owner B89: komsu orga talep ACAMAZ (yazma izolasyonu)');
select throws_ok(
  $q$select open_support_ticket(null,'problem','normal','Baslik','Govde')$q$,
  'P0001','gecersiz_girdi','null org gecersiz_girdi (kapi sirasi)');
select throws_ok(
  $q$select open_support_ticket('89101010-1010-1010-1010-101010101012','yanlis','normal','Baslik','Govde')$q$,
  'P0001','gecersiz_girdi','kategori katalog disi reddedilir');
select throws_ok(
  $q$select open_support_ticket('89101010-1010-1010-1010-101010101012','problem','urgent','Baslik','Govde')$q$,
  'P0001','gecersiz_girdi','oncelik katalog disi reddedilir');
select throws_ok(
  $q$select open_support_ticket('89101010-1010-1010-1010-101010101012','problem','normal','   ','Govde')$q$,
  'P0001','gecersiz_girdi','bos baslik reddedilir');
select throws_ok(
  $q$select open_support_ticket('89101010-1010-1010-1010-101010101012','problem','normal','Baslik', repeat('x', 4001))$q$,
  'P0001','gecersiz_girdi','4001 karakter govde reddedilir');

-- open — davranış (39-42): B89 owner açar; admin A89 açar; ilk mesaj + audit.
select ok(
  open_support_ticket('89101010-1010-1010-1010-101010101012','request','high','B89 istek','B89 istek govdesi') is not null,
  'owner B89: talep olusur (uuid doner)');
set local request.jwt.claims to '{"sub":"bbbbbb89-0000-0000-0000-000000000001","role":"authenticated"}';
select ok(
  open_support_ticket('89101010-1010-1010-1010-101010101011','question','low','A89 admin sorusu','A89 admin govdesi') is not null,
  'admin A89: talep olusur (K1 owner+admin)');
reset role;
select is(
  (select count(*)::int from support_messages m
   join support_tickets t on t.id = m.ticket_id
   where t.title = 'B89 istek' and m.sender_side = 'school' and m.body = 'B89 istek govdesi'
     and m.sender_user_id = 'dddddd89-0000-0000-0000-000000000001'), 1,
  'open: ilk mesaj school tarafiyla olusur');
select is(
  (select count(*)::int from audit_log
   where action = 'support_ticket.opened'
     and organization_id = '89101010-1010-1010-1010-101010101012'
     and diff->>'category' = 'request' and diff->>'priority' = 'high'
     and (diff ? 'title') = false and (diff ? 'body') = false), 1,
  'audit: opened diff category+priority tasir, baslik/govde TASIMAZ');

-- open — limit (43): B89'a 19 talep daha (toplam 20) superuser'la basılır, 21. limit_asildi.
insert into support_tickets (organization_id, opened_by, category, title)
select '89101010-1010-1010-1010-101010101012','dddddd89-0000-0000-0000-000000000001','problem','B89 dolgu ' || g
from generate_series(1, 19) g;
set local role authenticated;
set local request.jwt.claims to '{"sub":"dddddd89-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok(
  $q$select open_support_ticket('89101010-1010-1010-1010-101010101012','problem','normal','21. talep','Govde')$q$,
  'P0001','limit_asildi','owner B89: 21. acik talep limit_asildi');

-- reply — kapılar + davranış (44-49)
select throws_ok(
  $q$select reply_support_ticket('89202020-2020-2020-2020-202020202021','B89 yaniti')$q$,
  'P0001','bulunamadi','owner B89: komsu org talebine yanit bulunamadi (varlik sizmaz)');
select throws_ok(
  $q$select reply_support_ticket('00000000-0000-0000-0000-000000000099','x')$q$,
  'P0001','bulunamadi','olmayan talep bulunamadi');
set local request.jwt.claims to '{"sub":"cccccc89-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok(
  $q$select reply_support_ticket('89202020-2020-2020-2020-202020202021','teacher yaniti')$q$,
  'P0001','yetkisiz','teacher A89: uye ama rol yetkisiz (kapi sirasi bulunamadi→yetkisiz)');
-- Fikstür talebi platform yanıtı almış gibi hazırlanır (answered + eski okuma damgası).
reset role;
update support_tickets set status = 'answered', last_message_at = now(), school_last_read_at = now() - interval '1 hour'
 where id = '89202020-2020-2020-2020-202020202021';
set local role authenticated;
set local request.jwt.claims to '{"sub":"aaaaaa89-0000-0000-0000-000000000001","role":"authenticated"}';
select is(
  (get_pending_counts('89101010-1010-1010-1010-101010101011')->>'destek_yaniti')::int, 1,
  'get_pending_counts: answered + okunmamis talep destek_yaniti=1');
select ok(
  reply_support_ticket('89202020-2020-2020-2020-202020202021','A89 owner yaniti') is not null,
  'owner A89: yanit mesaji olusur (uuid doner)');
reset role;
select ok(
  exists (select 1 from support_tickets t where t.id = '89202020-2020-2020-2020-202020202021'
          and t.status = 'open' and t.school_last_read_at >= t.last_message_at - interval '1 second'),
  'reply: durum answered→open, last_message_at + school_last_read_at ilerledi');

-- mark_read + zil sıfırlanması (50-51)
update support_tickets set status = 'answered', school_last_read_at = now() - interval '1 hour', last_message_at = now()
 where id = '89202020-2020-2020-2020-202020202021';
set local role authenticated;
set local request.jwt.claims to '{"sub":"aaaaaa89-0000-0000-0000-000000000001","role":"authenticated"}';
select lives_ok(
  $q$select mark_support_ticket_read('89202020-2020-2020-2020-202020202021')$q$,
  'owner A89: mark_read calisir');
select is(
  (get_pending_counts('89101010-1010-1010-1010-101010101011')->>'destek_yaniti')::int, 0,
  'get_pending_counts: okununca destek_yaniti=0');

-- close (52-55): okul kapatır, ikinci kapama + kapalıya yanıt gecersiz_durum.
select lives_ok(
  $q$select close_support_ticket('89202020-2020-2020-2020-202020202021')$q$,
  'owner A89: talebi kapatir');
select throws_ok(
  $q$select close_support_ticket('89202020-2020-2020-2020-202020202021')$q$,
  'P0001','gecersiz_durum','zaten kapali talep tekrar kapatilamaz');
select throws_ok(
  $q$select reply_support_ticket('89202020-2020-2020-2020-202020202021','kapaliya yanit')$q$,
  'P0001','gecersiz_durum','kapali talebe yanit gecersiz_durum');
reset role;
select ok(
  exists (select 1 from support_tickets t where t.id = '89202020-2020-2020-2020-202020202021'
          and t.status = 'closed' and t.closed_by_side = 'school'
          and t.closed_by = 'aaaaaa89-0000-0000-0000-000000000001' and t.closed_at is not null)
  and exists (select 1 from audit_log where action = 'support_ticket.closed'
              and entity_id = '89202020-2020-2020-2020-202020202021' and diff->>'closed_by_side' = 'school'),
  'close: closed_* uclusu + audit closed_by_side=school');

-- finalize_support_attachment_row (56-59): authenticated 42501; service_role başarı;
-- ikinci ek gecersiz_durum; audit yol TAŞIMAZ.
set local role authenticated;
set local request.jwt.claims to '{"sub":"aaaaaa89-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok(
  $q$select public.finalize_support_attachment_row('aaaaaa89-0000-0000-0000-000000000001',
       (select t.id from support_tickets t where t.title = 'A89 admin sorusu'),
       '89101010-1010-1010-1010-101010101011/x.png','image/png',1234)$q$,
  '42501','permission denied for function finalize_support_attachment_row',
  'authenticated: finalize_support_attachment_row EXECUTE yok');
reset role;
set local role service_role;
select lives_ok(
  $q$select public.finalize_support_attachment_row('bbbbbb89-0000-0000-0000-000000000001',
       (select t.id from support_tickets t where t.title = 'A89 admin sorusu'),
       '89101010-1010-1010-1010-101010101011/' || (select t.id from support_tickets t where t.title = 'A89 admin sorusu') || '.png',
       'image/png', 1234)$q$,
  'service_role: ek satiri yazilir');
select throws_ok(
  $q$select public.finalize_support_attachment_row('bbbbbb89-0000-0000-0000-000000000001',
       (select t.id from support_tickets t where t.title = 'A89 admin sorusu'),
       '89101010-1010-1010-1010-101010101011/' || (select t.id from support_tickets t where t.title = 'A89 admin sorusu') || '.jpg',
       'image/jpeg', 99)$q$,
  'P0001','gecersiz_durum','ikinci ek gecersiz_durum (talep basina tek ek)');
reset role;
select is(
  (select count(*)::int from audit_log
   where action = 'support_ticket.attachment_uploaded'
     and actor_id = 'bbbbbb89-0000-0000-0000-000000000001'
     and diff->>'content_type' = 'image/png' and (diff->>'size')::int = 1234
     and (diff ? 'path') = false), 1,
  'audit: attachment_uploaded content_type+size tasir, yol TASIMAZ');

-- Bekçiler (60-62): anon 42501 + function_privs_are + prosecdef/search_path.
set local role anon;
select throws_ok(
  $q$select public.open_support_ticket(gen_random_uuid(),'problem','normal','x','y')$q$,
  '42501','permission denied for function open_support_ticket',
  'anon rolune open_support_ticket icin EXECUTE yok');
reset role;
select function_privs_are('public','reply_support_ticket', array['uuid','text'],
  'authenticated', array['EXECUTE']::name[], 'authenticated rolune reply_support_ticket icin EXECUTE VAR');
select ok(
  (select bool_and(p.prosecdef and p.proconfig::text like '%search_path=public%')
   from pg_proc p where p.pronamespace = 'public'::regnamespace
     and p.proname in ('open_support_ticket','reply_support_ticket','close_support_ticket',
                       'mark_support_ticket_read','finalize_support_attachment_row')),
  'okul RPCleri + finalize: SECURITY DEFINER + search_path=public');
```

- [ ] **Step 2: pgTAP'ı koş, RED**

Run (repo kökü): `npx supabase db reset; npx supabase test db`
Expected: 89 dosyası FAIL (`function open_support_ticket(...) does not exist`).

- [ ] **Step 3: Migration'ı yaz**

`supabase/migrations/20260828160000_g37_destek_okul_rpc.sql`:

```sql
-- G37 Task 2 (docs/plans/37-destek-modulu.md) — okul tarafı destek RPC'leri +
-- service_role-only ek satırı RPC'si + get_pending_counts 4. genişlemesi
-- (destek_yaniti). Spec §4.1 + §4.3.
--
-- Kapı sırası (ticket-id alan RPC'ler): ticket yok VEYA çağıran org'a üye değil
-- → bulunamadi (varlık sızıntısı yok); üye ama rol org.settings değil →
-- yetkisiz; durum → gecersiz_durum. Abonelik kapısı YOK (süresi bitmiş okul
-- destek açabilir — create_subscription_request emsali).
--
-- Rollback:
--   drop function if exists public.open_support_ticket(uuid, text, text, text, text);
--   drop function if exists public.reply_support_ticket(uuid, text);
--   drop function if exists public.close_support_ticket(uuid);
--   drop function if exists public.mark_support_ticket_read(uuid);
--   drop function if exists public.finalize_support_attachment_row(uuid, uuid, text, text, integer);
--   -- get_pending_counts: 20260825170000_g30_on_kayit_sayaci.sql:20-238 gövdesini
--   -- AYNEN geri yükle (destek_yaniti ekinden ÖNCEki hâli) ve ACL bloğunu tekrar bas.

-- ════════════════════════════════════════════════════════════════════
-- 1. open_support_ticket — ticket + ilk mesaj aynı transaction. Org başına en
--    fazla 20 açık (status <> 'closed') talep; organizations satırı FOR UPDATE
--    ile kilitlenir ki eşzamanlı iki açılış sınırı aşamasın.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.open_support_ticket(
  p_organization_id uuid,
  p_category text,
  p_priority text,
  p_title text,
  p_body text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid := p_organization_id;
  v_title text := nullif(btrim(coalesce(p_title, '')), '');
  v_body text := nullif(btrim(coalesce(p_body, '')), '');
  v_acik int;
  v_id uuid;
begin
  if v_org is null then
    raise exception 'gecersiz_girdi';
  end if;

  if not public.role_can(coalesce(public.current_role(v_org), ''), 'org.settings') then
    raise exception 'yetkisiz';
  end if;

  if p_category is null or p_category not in ('problem','request','complaint','question') then
    raise exception 'gecersiz_girdi';
  end if;
  if p_priority is null or p_priority not in ('low','normal','high') then
    raise exception 'gecersiz_girdi';
  end if;
  if v_title is null or char_length(v_title) > 120 then
    raise exception 'gecersiz_girdi';
  end if;
  if v_body is null or char_length(v_body) > 4000 then
    raise exception 'gecersiz_girdi';
  end if;

  -- Org-seviyesi kilit: sınır sayımı + insert aynı kilit altında.
  perform 1 from organizations o where o.id = v_org for update;

  select count(*) into v_acik
  from support_tickets t
  where t.organization_id = v_org and t.status <> 'closed';
  if v_acik >= 20 then
    raise exception 'limit_asildi';
  end if;

  insert into support_tickets (organization_id, opened_by, category, priority, title)
  values (v_org, auth.uid(), p_category, p_priority, v_title)
  returning support_tickets.id into v_id;

  insert into support_messages (organization_id, ticket_id, sender_user_id, sender_side, body)
  values (v_org, v_id, auth.uid(), 'school', v_body);

  -- Diff'e başlık/gövde YAZILMAZ (Global Kısıtlar).
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'support_ticket.opened', 'support_ticket', v_id,
          jsonb_build_object('category', p_category, 'priority', p_priority));

  return v_id;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 2. reply_support_ticket — kapalıysa gecersiz_durum; status → open (platform
--    yeniden bakmalı), last_message_at + school_last_read_at = now().
-- ════════════════════════════════════════════════════════════════════

create or replace function public.reply_support_ticket(
  p_ticket_id uuid,
  p_body text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_status text;
  v_body text := nullif(btrim(coalesce(p_body, '')), '');
  v_msg_id uuid;
begin
  select t.organization_id, t.status into v_org, v_status
  from support_tickets t where t.id = p_ticket_id;

  if v_org is null or coalesce(public.current_role(v_org), '') = '' then
    raise exception 'bulunamadi';
  end if;
  if not public.role_can(public.current_role(v_org), 'org.settings') then
    raise exception 'yetkisiz';
  end if;
  if v_status = 'closed' then
    raise exception 'gecersiz_durum';
  end if;
  if v_body is null or char_length(v_body) > 4000 then
    raise exception 'gecersiz_girdi';
  end if;

  insert into support_messages (organization_id, ticket_id, sender_user_id, sender_side, body)
  values (v_org, p_ticket_id, auth.uid(), 'school', v_body)
  returning support_messages.id into v_msg_id;

  update support_tickets t
  set status = 'open', last_message_at = now(), school_last_read_at = now()
  where t.id = p_ticket_id;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'support_ticket.replied', 'support_message', v_msg_id,
          jsonb_build_object('ticket_id', p_ticket_id, 'sender_side', 'school'));

  return v_msg_id;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 3. close_support_ticket — closed_* üçlüsü, closed_by_side='school'.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.close_support_ticket(p_ticket_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_status text;
begin
  select t.organization_id, t.status into v_org, v_status
  from support_tickets t where t.id = p_ticket_id;

  if v_org is null or coalesce(public.current_role(v_org), '') = '' then
    raise exception 'bulunamadi';
  end if;
  if not public.role_can(public.current_role(v_org), 'org.settings') then
    raise exception 'yetkisiz';
  end if;
  if v_status = 'closed' then
    raise exception 'gecersiz_durum';
  end if;

  update support_tickets t
  set status = 'closed', closed_at = now(), closed_by = auth.uid(), closed_by_side = 'school'
  where t.id = p_ticket_id;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'support_ticket.closed', 'support_ticket', p_ticket_id,
          jsonb_build_object('closed_by_side', 'school'));
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 4. mark_support_ticket_read — okul okuma damgası; audit YOK.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.mark_support_ticket_read(p_ticket_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
begin
  select t.organization_id into v_org
  from support_tickets t where t.id = p_ticket_id;

  if v_org is null or coalesce(public.current_role(v_org), '') = '' then
    raise exception 'bulunamadi';
  end if;
  if not public.role_can(public.current_role(v_org), 'org.settings') then
    raise exception 'yetkisiz';
  end if;

  update support_tickets t set school_last_read_at = now() where t.id = p_ticket_id;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 5. finalize_support_attachment_row — YALNIZ service_role (manage-support EF
--    `finalize`). Kapı sorumluluğu EF'te (rol/açık/eksiz/magic-byte/boyut);
--    bu RPC yalnız ZATEN yetkilendirilmiş yazmayı atomikleştirir ve tutarlılık
--    kapılarını (kapalı/ikinci ek/yol şeması) TEKRAR uygular. p_actor = EF'in
--    JWT'den doğruladığı kullanıcı (finalize_bulletin_photo_row emsali).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.finalize_support_attachment_row(
  p_actor uuid,
  p_ticket_id uuid,
  p_path text,
  p_content_type text,
  p_size integer
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_status text;
  v_path text;
begin
  if p_actor is null or p_ticket_id is null then
    raise exception 'gecersiz_girdi';
  end if;
  if p_content_type is null or p_content_type not in ('image/png','image/jpeg') then
    raise exception 'gecersiz_girdi';
  end if;
  if p_size is null or p_size < 1 or p_size > 2097152 then
    raise exception 'gecersiz_girdi';
  end if;

  select t.organization_id, t.status, t.attachment_path into v_org, v_status, v_path
  from support_tickets t where t.id = p_ticket_id;

  if v_org is null then
    raise exception 'bulunamadi';
  end if;
  if v_status = 'closed' or v_path is not null then
    raise exception 'gecersiz_durum';
  end if;
  -- Yol şeması {organization_id}/{ticket_id}.{png|jpg} — EF ile aynı sözleşme.
  if p_path is null or p_path not in (v_org::text || '/' || p_ticket_id::text || '.png',
                                      v_org::text || '/' || p_ticket_id::text || '.jpg') then
    raise exception 'gecersiz_girdi';
  end if;

  update support_tickets t
  set attachment_path = p_path, attachment_content_type = p_content_type, attachment_size = p_size
  where t.id = p_ticket_id;

  -- Diff dosya YOLU TAŞIMAZ.
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, p_actor, 'support_ticket.attachment_uploaded', 'support_ticket', p_ticket_id,
          jsonb_build_object('content_type', p_content_type, 'size', p_size));
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- Yetkiler — üçlü revoke. Okul RPC'leri yalnız authenticated (hiçbir EF
-- çağırmaz); finalize_support_attachment_row YALNIZ service_role.
-- ════════════════════════════════════════════════════════════════════
revoke execute on function public.open_support_ticket(uuid, text, text, text, text) from public;
revoke execute on function public.open_support_ticket(uuid, text, text, text, text) from anon;
grant execute on function public.open_support_ticket(uuid, text, text, text, text) to authenticated;

revoke execute on function public.reply_support_ticket(uuid, text) from public;
revoke execute on function public.reply_support_ticket(uuid, text) from anon;
grant execute on function public.reply_support_ticket(uuid, text) to authenticated;

revoke execute on function public.close_support_ticket(uuid) from public;
revoke execute on function public.close_support_ticket(uuid) from anon;
grant execute on function public.close_support_ticket(uuid) to authenticated;

revoke execute on function public.mark_support_ticket_read(uuid) from public;
revoke execute on function public.mark_support_ticket_read(uuid) from anon;
grant execute on function public.mark_support_ticket_read(uuid) to authenticated;

revoke execute on function public.finalize_support_attachment_row(uuid, uuid, text, text, integer) from public;
revoke execute on function public.finalize_support_attachment_row(uuid, uuid, text, text, integer) from anon;
revoke execute on function public.finalize_support_attachment_row(uuid, uuid, text, text, integer) from authenticated;
grant  execute on function public.finalize_support_attachment_row(uuid, uuid, text, text, integer) to service_role;

-- ════════════════════════════════════════════════════════════════════
-- 6. get_pending_counts — 4. genişleme (G30 5/A→B→C zinciri): owner/admin
--    dalına destek_yaniti. İmza DEĞİŞMEZ. TABAN gövde
--    20260825170000_g30_on_kayit_sayaci.sql:20-231 BİREBİR kopyalanır; yalnız
--    aşağıdaki ÜÇ ekleme yapılır (teacher/accounting/parent dalları DEĞİŞMEZ):
--      (a) declare bloğuna `v_destek_yaniti int;`
--      (b) owner/admin dalında v_on_kayit hesabından SONRA:
--            select count(*) into v_destek_yaniti
--            from support_tickets t
--            where t.organization_id = p_org and t.status = 'answered'
--              and t.last_message_at > coalesce(t.school_last_read_at, '-infinity');
--      (c) owner/admin dalının jsonb_build_object'ine `'destek_yaniti', v_destek_yaniti`
--          ('on_kayit' anahtarından SONRA).
--    p_location süzgeci UYGULANMAZ (support_tickets'ta location_id yok — on_kayit
--    ile aynı ilke). ACL bloğu (satır 233-238) BİREBİR tekrar basılır.
-- ════════════════════════════════════════════════════════════════════
```

`get_pending_counts` gövdesi ŞU KOMUTLA kaynak dosyadan alınıp migration'ın sonuna eklenir
(yorum satırları YAZILMAZ; kopya `create or replace function public.get_pending_counts`
ile başlar, `$$;` ile biter):

```bash
sed -n 20,231p supabase/migrations/20260825170000_g30_on_kayit_sayaci.sql >> supabase/migrations/20260828160000_g37_destek_okul_rpc.sql
```

Ardından kopyada TAM OLARAK üç değişiklik yapılır:

(a) `  v_on_kayit int;` satırından SONRA yeni satır:
```sql
  v_destek_yaniti int;
```

(b) owner/admin dalında `where ps.organization_id = p_org and ps.status = 'yeni' and ps.deleted_at is null;`
satırından SONRA (boş satırla) ekle:
```sql

    -- destek_yaniti — G37 Task 2: platform yanıtlamış (answered) ve okul henüz
    -- okumamış talep sayısı. support_tickets'ta location_id YOK → p_location
    -- bu sayacı ASLA daraltmaz (on_kayit ile aynı ilke).
    select count(*) into v_destek_yaniti
    from support_tickets t
    where t.organization_id = p_org and t.status = 'answered'
      and t.last_message_at > coalesce(t.school_last_read_at, '-infinity');
```

(c) owner/admin dalının `jsonb_build_object`'inde `'dekont', v_dekont, 'on_kayit', v_on_kayit`
→ `'dekont', v_dekont, 'on_kayit', v_on_kayit, 'destek_yaniti', v_destek_yaniti`.

teacher/accounting/parent dalları ve imza DEĞİŞMEZ. Kopyanın ardından şu ACL bloğu AYNEN gelir:

```sql
revoke execute on function public.get_pending_counts(uuid, uuid) from public;
revoke execute on function public.get_pending_counts(uuid, uuid) from anon;
revoke execute on function public.get_pending_counts(uuid, uuid) from authenticated;
grant  execute on function public.get_pending_counts(uuid, uuid) to authenticated;
```

- [ ] **Step 4: pgTAP'ı koş, GREEN**

Run (repo kökü): `npx supabase db reset; npx supabase test db`
Expected: 89 dosyası 62/62 PASS; `get_pending_counts`'u test eden mevcut dosyalar
(grep `get_pending_counts` supabase/tests/database) yeşil kalır (owner/admin dalına
anahtar EKLENDİ, mevcut anahtarlar değişmedi).

- [ ] **Step 5: Audit tarayıcı testi**

Run (apps/web): `npm run test -- --run tests/shared/audit-actions.test.ts`
Expected: PASS (5 aksiyonun 4'ü bu migration'da geçer, hepsi katalogda).

- [ ] **Step 6: Commit**

```bash
git add supabase/migrations/20260828160000_g37_destek_okul_rpc.sql supabase/tests/database/89_g37_destek.sql
git commit -m "feat(destek): okul RPC'leri + ek satiri RPC'si + zil destek_yaniti sayaci (G37 Task 2)"
```

---

### Task 3: Panel RPC'leri (6) + `admin_dashboard_stats` `acik_destek` + `admin_list_org_audit` + AP2 borcu `cakisma`

**Files:**
- Create: `supabase/migrations/20260828170000_g37_destek_admin_rpc.sql`
- Modify: `supabase/tests/database/89_g37_destek.sql` (bölüm ekle, `plan(62)` → `plan(88)`)
- Modify: `supabase/tests/database/88_g36_talep_merkezi.sql:178-180` (resolve pending-değil → `cakisma`)
- Modify: `supabase/tests/database/87_g35_platform_panel.sql:74` (sonrasına `acik_destek` iddiası; `plan(44)` → `plan(45)`)

**Interfaces:**
- Consumes: Task 1 tabloları, Task 2 literalleri.
- Produces (EF Task 5 bu imzaları AYNEN çağırır):
  - `admin_list_support_tickets(p_status text default null) returns table (id uuid, organization_id uuid, organization_name text, category text, priority text, title text, status text, last_message_at timestamptz, created_at timestamptz, has_attachment boolean, okunmamis boolean)` — `p_status`: `null`=tümü · `'acik'`=open+answered · `'closed'`; sıra high→normal→low, sonra `last_message_at asc`; limit 200.
  - `admin_get_support_ticket(p_ticket_id uuid) returns jsonb` — anahtarlar: `id, organization_id, organization_name, category, priority, title, status, last_message_at, created_at, closed_at, closed_by_side, has_attachment, attachment_content_type, attachment_size, messages[]{id, sender_side, body, created_at}` (yol DÖNMEZ).
  - `admin_reply_support_ticket(p_ticket_id uuid, p_body text) returns uuid`
  - `admin_close_support_ticket(p_ticket_id uuid) returns void`
  - `admin_set_support_priority(p_ticket_id uuid, p_priority text) returns void`
  - `admin_mark_support_ticket_read(p_ticket_id uuid) returns void`
  - `admin_dashboard_stats()` jsonb'sine `acik_destek` (open+answered sayısı).
  - `admin_resolve_subscription_request`: pending olmayan satır → `cakisma` (AP2 borcu; eskiden `gecersiz_girdi`).

- [ ] **Step 1: pgTAP bölümlerini ekle (RED)**

`89_g37_destek.sql`: `select plan(62);` → `select plan(88);`. `select * from finish();`
öncesine ekle:

```sql
-- ════════ Task 3 — panel RPC'leri (63-88) ════════
-- Yapı (63-68)
select has_function('public','admin_list_support_tickets', array['text'], 'admin_list_support_tickets var');
select has_function('public','admin_get_support_ticket', array['uuid'], 'admin_get_support_ticket var');
select has_function('public','admin_reply_support_ticket', array['uuid','text'], 'admin_reply_support_ticket var');
select has_function('public','admin_close_support_ticket', array['uuid'], 'admin_close_support_ticket var');
select has_function('public','admin_set_support_priority', array['uuid','text'], 'admin_set_support_priority var');
select has_function('public','admin_mark_support_ticket_read', array['uuid'], 'admin_mark_support_ticket_read var');

-- Bayraksız negatifler (69-70)
set local role authenticated;
set local request.jwt.claims to '{"sub":"aaaaaa89-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok($q$select * from admin_list_support_tickets(null)$q$,
  'P0001','yetkisiz','list_tickets: bayraksiz yetkisiz');
select throws_ok(
  $q$select admin_reply_support_ticket('89202020-2020-2020-2020-202020202021','x')$q$,
  'P0001','yetkisiz','admin reply: bayraksiz yetkisiz');

-- Platform admin (71-86). Fikstür durumu: A89 fikstür talebi KAPALI (Task 2),
-- A89 "admin sorusu" açık+ekli (low), B89 "istek" açık (high) + 19 dolgu (normal).
set local request.jwt.claims to '{"sub":"eeeeee89-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok($q$select * from admin_list_support_tickets('yanlis')$q$,
  'P0001','gecersiz_girdi','list_tickets: katalog disi filtre reddedilir');
select is(
  (select r.title from admin_list_support_tickets('acik') r limit 1), 'B89 istek',
  'list_tickets: high oncelik en uste');
select is(
  (select r.title from admin_list_support_tickets('acik') r
   order by case r.priority when 'high' then 0 when 'normal' then 1 else 2 end desc limit 1),
  'A89 admin sorusu',
  'list_tickets: low oncelik en altta');
select ok(
  (select count(*)::int from admin_list_support_tickets('closed')) >= 1
  and exists (select 1 from admin_list_support_tickets('closed') r where r.title = 'A89 fikstur talebi'),
  'list_tickets: closed filtresi kapali fikstur talebini icerir');
select ok(
  exists (select 1 from admin_list_support_tickets('acik') r
          where r.title = 'A89 admin sorusu' and r.has_attachment = true and r.okunmamis = true
            and r.organization_name = 'Okul A89'),
  'list_tickets: has_attachment + okunmamis + okul adi');
select ok(
  (admin_get_support_ticket((select r.id from admin_list_support_tickets('acik') r where r.title = 'B89 istek'))
     ->'messages'->0->>'body') = 'B89 istek govdesi'
  and (admin_get_support_ticket((select r.id from admin_list_support_tickets('acik') r where r.title = 'A89 admin sorusu'))
     ? 'attachment_path') = false
  and (admin_get_support_ticket((select r.id from admin_list_support_tickets('acik') r where r.title = 'A89 admin sorusu'))
     ->>'has_attachment')::boolean = true,
  'get_ticket: mesajlar + has_attachment, yol DONMEZ');
select throws_ok(
  $q$select admin_get_support_ticket('00000000-0000-0000-0000-000000000099')$q$,
  'P0001','bulunamadi','get_ticket: olmayan id bulunamadi');

-- mark_read → okunmamis düşer (78)
select lives_ok(
  $q$select admin_mark_support_ticket_read((select r.id from admin_list_support_tickets('acik') r where r.title = 'A89 admin sorusu'))$q$,
  'admin mark_read calisir');
select is(
  (select r.okunmamis from admin_list_support_tickets('acik') r where r.title = 'A89 admin sorusu'), false,
  'list_tickets: okununca okunmamis=false');

-- reply → answered (80-81)
select ok(
  admin_reply_support_ticket((select r.id from admin_list_support_tickets('acik') r where r.title = 'B89 istek'), 'Platform yaniti') is not null,
  'admin reply: mesaj olusur');
select ok(
  exists (select 1 from admin_list_support_tickets('acik') r
          where r.title = 'B89 istek' and r.status = 'answered' and r.okunmamis = false),
  'admin reply: durum answered + platform okunmamis degil');

-- set_priority (82-84): aynı değer audit yazmaz, farklı değer audit eski/yeni.
select lives_ok(
  $q$select admin_set_support_priority((select r.id from admin_list_support_tickets('acik') r where r.title = 'B89 istek'), 'high')$q$,
  'set_priority: ayni deger no-op');
select lives_ok(
  $q$select admin_set_support_priority((select r.id from admin_list_support_tickets('acik') r where r.title = 'B89 istek'), 'normal')$q$,
  'set_priority: high→normal');
select throws_ok(
  $q$select admin_set_support_priority((select r.id from admin_list_support_tickets('acik') r where r.title = 'B89 istek'), 'urgent')$q$,
  'P0001','gecersiz_girdi','set_priority: katalog disi reddedilir');

-- close (85): platform kapatır; stats acik_destek (86)
select lives_ok(
  $q$select admin_close_support_ticket((select r.id from admin_list_support_tickets('acik') r where r.title = 'B89 istek'))$q$,
  'admin close: talep kapatilir');
select ok((admin_dashboard_stats()->>'acik_destek')::int >= 20, 'stats: acik_destek acik+answered sayisini doner');

-- Doğrulama superuser'la (87)
reset role;
select ok(
  (select count(*)::int from audit_log
   where action = 'support_ticket.priority_changed' and diff->>'eski' = 'high' and diff->>'yeni' = 'normal') = 1
  and exists (select 1 from audit_log where action = 'support_ticket.replied' and diff->>'sender_side' = 'platform')
  and exists (select 1 from audit_log where action = 'support_ticket.closed' and diff->>'closed_by_side' = 'platform')
  and exists (select 1 from support_tickets t where t.title = 'B89 istek' and t.status = 'closed'
              and t.closed_by = 'eeeeee89-0000-0000-0000-000000000001' and t.closed_by_side = 'platform'),
  'audit: priority_changed (tek, eski/yeni) + replied platform + closed platform');

-- Bekçiler (88): anon 42501 + prosecdef/search_path 6 admin fonksiyonu.
set local role anon;
select throws_ok(
  $q$select * from public.admin_list_support_tickets(null)$q$,
  '42501','permission denied for function admin_list_support_tickets',
  'anon rolune admin_list_support_tickets icin EXECUTE yok');
reset role;
```

Ayrıca `88_g36_talep_merkezi.sql` satır 178-180'i şöyle değiştir (AP2 borcu):

```sql
select throws_ok(
  $q$select admin_resolve_subscription_request('88202020-2020-2020-2020-202020202021','resolved',null)$q$,
  'P0001','cakisma','resolve: pending olmayan satir cakisma (zaten sonuclanmis)');
```

Ve `87_g35_platform_panel.sql`: `select plan(44);` → `select plan(45);`; satır 74'ten
(`bekleyen_talep` iddiası) sonra:

```sql
select ok((admin_dashboard_stats()->>'acik_destek')::int >= 0, 'stats: acik_destek alani doner');
```

- [ ] **Step 2: pgTAP'ı koş, RED**

Run (repo kökü): `npx supabase db reset; npx supabase test db`
Expected: 89 FAIL (`admin_list_support_tickets` yok), 88 FAIL (cakisma bekleniyor,
gecersiz_girdi geldi), 87 FAIL (plan sayısı / acik_destek null).

- [ ] **Step 3: Migration'ı yaz**

`supabase/migrations/20260828170000_g37_destek_admin_rpc.sql`:

```sql
-- G37 Task 3 (docs/plans/37-destek-modulu.md) — panel destek RPC'leri (6) +
-- admin_dashboard_stats acik_destek + admin_list_org_audit 5 yeni aksiyon +
-- AP2 borcu: admin_resolve_subscription_request pending-değil → cakisma.
-- Spec §4.2-§4.3, §9. Kalıp: 20260828130000 (koşulsuz ilk-satır bayrak kapısı).
--
-- Rollback:
--   drop function if exists public.admin_list_support_tickets(text);
--   drop function if exists public.admin_get_support_ticket(uuid);
--   drop function if exists public.admin_reply_support_ticket(uuid, text);
--   drop function if exists public.admin_close_support_ticket(uuid);
--   drop function if exists public.admin_set_support_priority(uuid, text);
--   drop function if exists public.admin_mark_support_ticket_read(uuid);
--   -- admin_dashboard_stats / admin_list_org_audit / admin_resolve_subscription_request:
--   -- 20260828130000_g36_talep_admin_rpc.sql'deki gövdeleri AYNEN geri yükle.

-- ════════════════════════════════════════════════════════════════════
-- 1. admin_list_support_tickets — kuyruk. p_status: null=tümü · 'acik'=open+
--    answered · 'closed'. Sıra: high→normal→low, sonra en eski last_message_at.
--    Limit 200 (AP2 "sayfalama" borcu üst sınırla karşılanır). okunmamis =
--    okul yazdı, platform okumadı. returns-table alias dersi: TÜM referanslar alias'lı.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.admin_list_support_tickets(p_status text default null)
returns table (
  id uuid,
  organization_id uuid,
  organization_name text,
  category text,
  priority text,
  title text,
  status text,
  last_message_at timestamptz,
  created_at timestamptz,
  has_attachment boolean,
  okunmamis boolean
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  if p_status is not null and p_status not in ('acik','closed') then
    raise exception 'gecersiz_girdi';
  end if;

  return query
  select t.id, t.organization_id, o.name, t.category, t.priority, t.title, t.status,
         t.last_message_at, t.created_at,
         (t.attachment_path is not null),
         (t.last_message_at > coalesce(t.platform_last_read_at, '-infinity'::timestamptz))
  from support_tickets t
  join organizations o on o.id = t.organization_id
  where p_status is null
     or (p_status = 'acik' and t.status in ('open','answered'))
     or (p_status = 'closed' and t.status = 'closed')
  order by case t.priority when 'high' then 0 when 'normal' then 1 else 2 end,
           t.last_message_at asc
  limit 200;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 2. admin_get_support_ticket — detay jsonb: meta + mesajlar. attachment_path
--    DÖNMEZ (imzalı URL yalnız manage-support EF sign-view'dan).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.admin_get_support_ticket(p_ticket_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sonuc jsonb;
begin
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  if p_ticket_id is null then
    raise exception 'gecersiz_girdi';
  end if;

  select jsonb_build_object(
    'id', t.id,
    'organization_id', t.organization_id,
    'organization_name', o.name,
    'category', t.category,
    'priority', t.priority,
    'title', t.title,
    'status', t.status,
    'last_message_at', t.last_message_at,
    'created_at', t.created_at,
    'closed_at', t.closed_at,
    'closed_by_side', t.closed_by_side,
    'has_attachment', (t.attachment_path is not null),
    'attachment_content_type', t.attachment_content_type,
    'attachment_size', t.attachment_size,
    'messages', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', m.id, 'sender_side', m.sender_side, 'body', m.body, 'created_at', m.created_at
      ) order by m.created_at asc)
      from support_messages m where m.ticket_id = t.id
    ), '[]'::jsonb)
  )
  into v_sonuc
  from support_tickets t
  join organizations o on o.id = t.organization_id
  where t.id = p_ticket_id;

  if v_sonuc is null then
    raise exception 'bulunamadi';
  end if;

  return v_sonuc;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 3. admin_reply_support_ticket — status → answered; platform_last_read_at =
--    last_message_at = now() (okunmamis=false).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.admin_reply_support_ticket(p_ticket_id uuid, p_body text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_status text;
  v_body text := nullif(btrim(coalesce(p_body, '')), '');
  v_msg_id uuid;
begin
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  if p_ticket_id is null or v_body is null or char_length(v_body) > 4000 then
    raise exception 'gecersiz_girdi';
  end if;

  select t.organization_id, t.status into v_org, v_status
  from support_tickets t where t.id = p_ticket_id;
  if v_org is null then
    raise exception 'bulunamadi';
  end if;
  if v_status = 'closed' then
    raise exception 'gecersiz_durum';
  end if;

  insert into support_messages (organization_id, ticket_id, sender_user_id, sender_side, body)
  values (v_org, p_ticket_id, auth.uid(), 'platform', v_body)
  returning support_messages.id into v_msg_id;

  update support_tickets t
  set status = 'answered', last_message_at = now(), platform_last_read_at = now()
  where t.id = p_ticket_id;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'support_ticket.replied', 'support_message', v_msg_id,
          jsonb_build_object('ticket_id', p_ticket_id, 'sender_side', 'platform'));

  return v_msg_id;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 4. admin_close_support_ticket — closed_by_side='platform'.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.admin_close_support_ticket(p_ticket_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_status text;
begin
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  select t.organization_id, t.status into v_org, v_status
  from support_tickets t where t.id = p_ticket_id;
  if v_org is null then
    raise exception 'bulunamadi';
  end if;
  if v_status = 'closed' then
    raise exception 'gecersiz_durum';
  end if;

  update support_tickets t
  set status = 'closed', closed_at = now(), closed_by = auth.uid(), closed_by_side = 'platform'
  where t.id = p_ticket_id;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'support_ticket.closed', 'support_ticket', p_ticket_id,
          jsonb_build_object('closed_by_side', 'platform'));
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 5. admin_set_support_priority — aynı değer no-op (audit yok).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.admin_set_support_priority(p_ticket_id uuid, p_priority text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_eski text;
begin
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  if p_ticket_id is null or p_priority is null or p_priority not in ('low','normal','high') then
    raise exception 'gecersiz_girdi';
  end if;

  select t.organization_id, t.priority into v_org, v_eski
  from support_tickets t where t.id = p_ticket_id;
  if v_org is null then
    raise exception 'bulunamadi';
  end if;
  if v_eski = p_priority then
    return;
  end if;

  update support_tickets t set priority = p_priority where t.id = p_ticket_id;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'support_ticket.priority_changed', 'support_ticket', p_ticket_id,
          jsonb_build_object('eski', v_eski, 'yeni', p_priority));
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 6. admin_mark_support_ticket_read — platform okuma damgası; audit YOK.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.admin_mark_support_ticket_read(p_ticket_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  update support_tickets t set platform_last_read_at = now() where t.id = p_ticket_id;
  if not found then
    raise exception 'bulunamadi';
  end if;
end;
$$;

-- Yetkiler — G36 kalıbı (authenticated + service_role; EF service client'la da çağırabilir).
revoke execute on function public.admin_list_support_tickets(text) from public;
revoke execute on function public.admin_list_support_tickets(text) from anon;
grant execute on function public.admin_list_support_tickets(text) to authenticated, service_role;

revoke execute on function public.admin_get_support_ticket(uuid) from public;
revoke execute on function public.admin_get_support_ticket(uuid) from anon;
grant execute on function public.admin_get_support_ticket(uuid) to authenticated, service_role;

revoke execute on function public.admin_reply_support_ticket(uuid, text) from public;
revoke execute on function public.admin_reply_support_ticket(uuid, text) from anon;
grant execute on function public.admin_reply_support_ticket(uuid, text) to authenticated, service_role;

revoke execute on function public.admin_close_support_ticket(uuid) from public;
revoke execute on function public.admin_close_support_ticket(uuid) from anon;
grant execute on function public.admin_close_support_ticket(uuid) to authenticated, service_role;

revoke execute on function public.admin_set_support_priority(uuid, text) from public;
revoke execute on function public.admin_set_support_priority(uuid, text) from anon;
grant execute on function public.admin_set_support_priority(uuid, text) to authenticated, service_role;

revoke execute on function public.admin_mark_support_ticket_read(uuid) from public;
revoke execute on function public.admin_mark_support_ticket_read(uuid) from anon;
grant execute on function public.admin_mark_support_ticket_read(uuid) to authenticated, service_role;

-- ════════════════════════════════════════════════════════════════════
-- 7. admin_dashboard_stats — 20260828130000:129-199 gövdesi BİREBİR, YALNIZ
--    'bekleyen_talep' anahtarından SONRA 'acik_destek' eklenir.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.admin_dashboard_stats()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sonuc jsonb;
begin
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  with guncel as (
    select o.id as organization_id, o.name as organization_name,
           s.plan_code, s.status as subscription_status, s.current_period_end
    from organizations o
    left join lateral (
      select sub.plan_code, sub.status, sub.current_period_end
      from subscriptions sub
      where sub.organization_id = o.id
      order by sub.created_at desc
      limit 1
    ) s on true
  )
  select jsonb_build_object(
    'okul_sayisi', (select count(*) from organizations),
    'aktif_abonelik', (select count(*) from guncel where subscription_status = 'active'),
    'mrr', coalesce((
      select sum(pl.price_monthly)
      from guncel g join plans pl on pl.code = g.plan_code
      where g.subscription_status = 'active'
    ), 0),
    'bekleyen_talep', (
      select count(*) from subscription_requests sr where sr.status = 'pending'
    ),
    'acik_destek', (
      select count(*) from support_tickets t where t.status in ('open','answered')
    ),
    'yeni_okul_30g', (select count(*) from organizations where created_at > now() - interval '30 days'),
    'durum_dagilimi', (
      select jsonb_build_object(
        'trialing',  count(*) filter (where subscription_status = 'trialing'),
        'active',    count(*) filter (where subscription_status = 'active'),
        'past_due',  count(*) filter (where subscription_status = 'past_due'),
        'cancelled', count(*) filter (where subscription_status = 'cancelled'),
        'yok',       count(*) filter (where subscription_status is null)
      ) from guncel
    ),
    'donusum', jsonb_build_object(
      'deneme_baslatan', (select count(distinct sub.organization_id) from subscriptions sub where sub.plan_code = 'trial'),
      'ucretliye_gecen', (select count(distinct sub.organization_id) from subscriptions sub where sub.plan_code <> 'trial')
    ),
    'yaklasan', coalesce((
      select jsonb_agg(jsonb_build_object(
        'organization_id', g.organization_id,
        'organization_name', g.organization_name,
        'plan_code', g.plan_code,
        'subscription_status', g.subscription_status,
        'current_period_end', g.current_period_end
      ) order by g.current_period_end asc)
      from guncel g
      where g.subscription_status in ('trialing','active','past_due')
        and g.current_period_end between now() and now() + interval '7 days'
    ), '[]'::jsonb)
  )
  into v_sonuc;

  return v_sonuc;
end;
$$;

revoke execute on function public.admin_dashboard_stats() from public;
grant execute on function public.admin_dashboard_stats() to authenticated, service_role;

-- ════════════════════════════════════════════════════════════════════
-- 8. admin_list_org_audit — 20260828130000:285-322 gövdesi BİREBİR, YALNIZ
--    aksiyon listesine 5 support_ticket.* eklenir.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.admin_list_org_audit(p_organization_id uuid, p_limit int default 50)
returns table (id bigint, action text, created_at timestamptz, diff jsonb, actor_email text)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_limit int := least(greatest(coalesce(p_limit, 50), 1), 200);
begin
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  if p_organization_id is null then
    raise exception 'gecersiz_girdi';
  end if;

  if not exists (select 1 from organizations o where o.id = p_organization_id) then
    raise exception 'bulunamadi';
  end if;

  return query
  select al.id, al.action, al.created_at, al.diff, u.email::text
  from audit_log al
  left join auth.users u on u.id = al.actor_id
  where al.organization_id = p_organization_id
    and al.action in ('subscription.extended','subscription.plan_changed','org.suspended',
                      'org.reactivated','feature.override_changed','subscription.upgrade_requested',
                      'subscription_request.created','subscription_request.resolved',
                      'support_ticket.opened','support_ticket.replied','support_ticket.closed',
                      'support_ticket.priority_changed','support_ticket.attachment_uploaded')
  order by al.created_at desc
  limit v_limit;
end;
$$;

revoke execute on function public.admin_list_org_audit(uuid, int) from public;
grant execute on function public.admin_list_org_audit(uuid, int) to authenticated, service_role;

-- ════════════════════════════════════════════════════════════════════
-- 9. admin_resolve_subscription_request — AP2 borcu (spec §9): satır var ama
--    pending değil → 'cakisma' (eskiden gecersiz_girdi; EF haritası 409, istemci
--    "zaten sonuçlanmış" der). 20260828130000:69-117 gövdesi BİREBİR, tek literal.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.admin_resolve_subscription_request(
  p_request_id uuid,
  p_status text,
  p_resolution_note text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_note text := nullif(btrim(coalesce(p_resolution_note, '')), '');
begin
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  if p_request_id is null or p_status is null or p_status not in ('resolved','rejected') then
    raise exception 'gecersiz_girdi';
  end if;

  if v_note is not null and char_length(v_note) > 500 then
    raise exception 'gecersiz_girdi';
  end if;

  update subscription_requests sr
  set status = p_status,
      resolution_note = v_note,
      resolved_by = auth.uid(),
      resolved_at = now()
  where sr.id = p_request_id and sr.status = 'pending'
  returning sr.organization_id into v_org;

  if v_org is null then
    if exists (select 1 from subscription_requests sr2 where sr2.id = p_request_id) then
      raise exception 'cakisma';  -- satır var ama pending değil (zaten sonuçlanmış)
    end if;
    raise exception 'bulunamadi';
  end if;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'subscription_request.resolved', 'subscription_request', p_request_id,
          jsonb_build_object('status', p_status));
end;
$$;

revoke execute on function public.admin_resolve_subscription_request(uuid, text, text) from public;
grant execute on function public.admin_resolve_subscription_request(uuid, text, text) to authenticated, service_role;
```

- [ ] **Step 4: pgTAP'ı koş, GREEN**

Run (repo kökü): `npx supabase db reset; npx supabase test db`
Expected: 89 88/88 · 88 45/45 · 87 45/45 · toplam 87 dosya yeşil.

- [ ] **Step 5: Audit tarayıcı + commit**

Run (apps/web): `npm run test -- --run tests/shared/audit-actions.test.ts` → PASS.

```bash
git add supabase/migrations/20260828170000_g37_destek_admin_rpc.sql supabase/tests/database/89_g37_destek.sql supabase/tests/database/88_g36_talep_merkezi.sql supabase/tests/database/87_g35_platform_panel.sql
git commit -m "feat(destek): panel destek RPC'leri + acik_destek sayaci + resolve cakisma literali (G37 Task 3)"
```

---

### Task 4: `manage-support` Edge Function (request-upload / finalize / sign-view)

**Files:**
- Create: `supabase/functions/manage-support/index.ts`
- Modify: `apps/web/tests/ef-cors-guard.test.ts:43-72` (`GECIS_TAMAMLANAN_EFLER` + EF sayısı 20 → 21)

**Interfaces:**
- Consumes: Task 1 bucket `support-attachments`, Task 2 `finalize_support_attachment_row(p_actor, p_ticket_id, p_path, p_content_type, p_size)`; `_shared/cors.ts` `corsUygula`, `_shared/magic-bytes.ts` `magicByteGecerli`, `_shared/roller.ts` `ROL_KUMELERI.adminler`, `_shared/sentry.ts` `reportError`.
- Produces (istemci Task 6/7/9 bu sözleşmeyi kullanır; hepsi `POST`, `Authorization: Bearer <JWT>`):
  - `{ action: 'request-upload', ticket_id, content_type: 'image/png'|'image/jpeg', size_bytes }` → `200 { path, token, upload_sig }`
  - `{ action: 'finalize', path, upload_sig }` → `200 { ok: true, content_type, size }`
  - `{ action: 'sign-view', ticket_id }` → `200 { url }` (okul üyesi org.settings VEYA platform admin)
  - Hatalar: `{ error: 'yetkisiz'|'gecersiz_girdi'|'bulunamadi'|'nesne_bulunamadi'|'gecersiz_durum'|'bilinmeyen' }` (401/400/404/404/409/500).

- [ ] **Step 1: ef-cors-guard bekçisini genişlet (RED)**

`apps/web/tests/ef-cors-guard.test.ts`: `GECIS_TAMAMLANAN_EFLER` dizisinde
`'manage-staff',` satırından SONRA `'manage-support',` ekle; `expect(Object.keys(ALL_EF_SOURCES).length).toBe(20);`
→ `toBe(21)`; aynı `it` başlığındaki "20 EF" metnini "21 EF" yap.

Run (apps/web): `npm run test -- --run tests/ef-cors-guard.test.ts`
Expected: FAIL — 20 EF bulundu, 21 bekleniyor.

- [ ] **Step 2: EF'i yaz**

`supabase/functions/manage-support/index.ts`:

```ts
// G37 Task 4 (docs/plans/37-destek-modulu.md; spec §5.1) — destek talebi görsel
// eki için imzalı yükleme/görüntüleme Edge Function'ı. `manage-bulletin-photos/
// index.ts` KLONU — CORS/json/hata-eşleme/HMAC upload_sig/kapı-tekrarı doktrini/
// magic-byte doğrulaması/"reddedilen finalize'da nesne silinir" BİREBİR aynı
// kalıp; istemciden `support-attachments` bucket'ına HİÇBİR storage policy
// AÇILMAZ, tüm erişim BU EF'in service_role client'ından geçer.
//
// KLON SAPMALARI (emsalden BİLEREK farklı olan HER şey):
//   1) YOL ŞEMASI `{organization_id}/{ticket_id}.{png|jpg}` — 2 segment, talep
//      başına TEK nesne (K5); rastgele uuid dosya adı YOK. finalize org/ticket
//      id'sini path'ten TÜRETİR (istemci beyanı kabul edilmez).
//   2) Rıza kapısı YOK — çocuk fotoğrafı değil, okulun kendi ekran görüntüsü.
//   3) Abonelik kapısı YOK — süresi bitmiş okul destek açabilir (spec §4.1,
//      open_support_ticket ile aynı duruş).
//   4) Rol kapısı `ROL_KUMELERI.adminler` (owner/admin = org.settings aynası);
//      teacher/accounting/parent ERİŞEMEZ. Ayrıca ticket satırı userClient ile
//      (RLS support_tickets_select) okunur — görünmeyen satır = bulunamadi.
//   5) `delete` action'ı YOK (K5: ek silme/değiştirme yok).
//   6) `sign-view` id-tabanlı, TEK ticket: okul üyesi (RLS'ten geçen satır) VEYA
//      `profiles.is_platform_admin = true` (service client'la satır okunur).
//   7) Atomik DB yazımı `finalize_support_attachment_row` (service_role-only,
//      20260828160000); p_actor = doğrulanmış kullanıcı. RPC'nin kendi kapıları
//      (kapalı/ikinci ek/yol şeması) EF kapılarının TEKRARIDIR — RPC hatası
//      errorResponse ile eşlenir ve nesne silinir.
//   8) İçerik tipi yalnız image/png | image/jpeg (webp YOK); MAX 2 MB = bucket
//      file_size_limit (20260828150000).
//   9) createSignedUploadUrl `{ upsert: true }` — yarım kalmış önceki denemenin
//      yetim nesnesi (aynı sabit yol) yeniden yüklemeyi ENGELLEMEZ.
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';
import { reportError } from '../_shared/sentry.ts';
import { magicByteGecerli } from '../_shared/magic-bytes.ts';
import { ROL_KUMELERI, rolGecerli } from '../_shared/roller.ts';
import { corsUygula } from '../_shared/cors.ts';

const corsHeaders = {
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function json(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

const ERROR_STATUS: Record<string, number> = {
  yetkisiz: 401,
  gecersiz_girdi: 400,
  bulunamadi: 404,
  nesne_bulunamadi: 404,
  gecersiz_durum: 409,
};

function err(code: string): Response {
  return json(ERROR_STATUS[code] ?? 500, { error: code });
}

// RPC exception mesajını (ör. 'gecersiz_durum') haritaya eşler (platform-admin emsali).
function errorResponse(error: { message: string }): Response {
  const code = Object.keys(ERROR_STATUS).find((k) => error.message.includes(k)) ?? 'bilinmeyen';
  return json(ERROR_STATUS[code] ?? 500, { error: code });
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const BUCKET = 'support-attachments';
const MAX_UPLOAD_BYTES = 2 * 1024 * 1024; // bucket file_size_limit ile AYNI (20260828150000)
const SIGN_VIEW_TTL_SECONDS = 3600;

const CONTENT_TYPE_MAP: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
};
const EXT_TO_CONTENT_TYPE: Record<string, string> = Object.fromEntries(
  Object.entries(CONTENT_TYPE_MAP).map(([mime, ext]) => [ext, mime]),
);

// ── upload_sig — manage-bulletin-photos:155-194 BİREBİR, domain öneki bu EF'e özgü ──
let cachedHmacKeyPromise: Promise<CryptoKey> | null = null;

function getHmacKey(): Promise<CryptoKey> {
  if (!cachedHmacKeyPromise) {
    cachedHmacKeyPromise = (async () => {
      const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
      const material = await crypto.subtle.digest(
        'SHA-256',
        new TextEncoder().encode(`manage-support:upload-sig:v1:${serviceKey}`),
      );
      return crypto.subtle.importKey('raw', material, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
    })();
  }
  return cachedHmacKeyPromise;
}

function bytesToHex(bytes: ArrayBuffer): string {
  return Array.from(new Uint8Array(bytes))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function signUploadPath(path: string, userId: string): Promise<string> {
  const key = await getHmacKey();
  const mac = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${path}:${userId}`));
  return bytesToHex(mac);
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function verifyUploadPath(path: string, userId: string, providedSig: unknown): Promise<boolean> {
  if (typeof providedSig !== 'string' || providedSig.length === 0) return false;
  const expected = await signUploadPath(path, userId);
  return timingSafeEqual(expected, providedSig);
}

function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_PATTERN.test(value);
}

// ── Yol ayrıştırma (sapma 1): `{organization_id}/{ticket_id}.{png|jpg}` ──
type ParsedPath = { organizationId: string; ticketId: string; contentType: string };

function parsePath(path: unknown): ParsedPath | null {
  if (typeof path !== 'string' || path.length === 0 || path.length > 128) return null;
  const parts = path.split('/');
  if (parts.length !== 2) return null;
  const [organizationId, filename] = parts;
  if (!isUuid(organizationId)) return null;
  const dot = filename.lastIndexOf('.');
  if (dot < 1) return null;
  const ticketId = filename.slice(0, dot);
  const ext = filename.slice(dot + 1).toLowerCase();
  const contentType = EXT_TO_CONTENT_TYPE[ext];
  if (!isUuid(ticketId) || !contentType) return null;
  return { organizationId, ticketId, contentType };
}

async function requireUser(userClient: SupabaseClient): Promise<{ id: string } | null> {
  const { data, error } = await userClient.auth.getUser();
  if (error || !data.user) return null;
  return data.user;
}

async function resolveRole(userClient: SupabaseClient, organizationId: string, userId: string): Promise<string | null> {
  const { data, error } = await userClient
    .from('organization_members')
    .select('role')
    .eq('organization_id', organizationId)
    .eq('user_id', userId)
    .eq('status', 'active')
    .maybeSingle();
  if (error) return null;
  return (data as { role: string } | null)?.role ?? null;
}

type TicketRow = { id: string; organization_id: string; status: string; attachment_path: string | null };

// userClient ile: support_tickets_select RLS'i (org.settings) örtük kapı —
// görünmeyen satır `null` döner (RLS "bulunamadı" ile "yetkisiz"i ayırt etmez,
// bilgi sızdırmaz). sign-view platform dalı serviceClient ile çağırır.
async function loadTicket(client: SupabaseClient, ticketId: string): Promise<TicketRow | null> {
  const { data, error } = await client
    .from('support_tickets')
    .select('id,organization_id,status,attachment_path')
    .eq('id', ticketId)
    .maybeSingle();
  if (error) return null;
  return data as TicketRow | null;
}

// platform-admin/index.ts:129-136 kalıbı — profiles_select `id = auth.uid()` dalı.
async function isPlatformAdmin(userClient: SupabaseClient, userId: string): Promise<boolean> {
  const { data, error } = await userClient
    .from('profiles')
    .select('is_platform_admin')
    .eq('id', userId)
    .maybeSingle();
  return !error && (data as { is_platform_admin?: boolean } | null)?.is_platform_admin === true;
}

async function removeObject(serviceClient: SupabaseClient, path: string): Promise<void> {
  const { error } = await serviceClient.storage.from(BUCKET).remove([path]);
  if (error) console.error('manage-support: storage.remove basarisiz (yetim nesne)', error);
}

async function handleRequestUpload(
  body: Record<string, unknown>,
  userClient: SupabaseClient,
  serviceClient: SupabaseClient,
): Promise<Response> {
  const ticketId = body.ticket_id;
  if (!isUuid(ticketId)) return err('gecersiz_girdi');

  const user = await requireUser(userClient);
  if (!user) return err('yetkisiz');

  // ── Kapı 1: satır (RLS) → rol (adminler) → durum ──
  const ticket = await loadTicket(userClient, ticketId);
  if (!ticket) return err('bulunamadi');
  const role = await resolveRole(userClient, ticket.organization_id, user.id);
  if (!rolGecerli(role, ROL_KUMELERI.adminler)) return err('yetkisiz');
  if (ticket.status === 'closed' || ticket.attachment_path !== null) return err('gecersiz_durum');

  // ── Kapı 2: girdi (content-type beyaz listesi + boyut) ──
  const contentTypeRaw = body.content_type;
  const sizeBytes = body.size_bytes;
  if (typeof contentTypeRaw !== 'string') return err('gecersiz_girdi');
  const ext = CONTENT_TYPE_MAP[contentTypeRaw];
  if (!ext) return err('gecersiz_girdi');
  if (typeof sizeBytes !== 'number' || !Number.isFinite(sizeBytes) || sizeBytes <= 0 || sizeBytes > MAX_UPLOAD_BYTES) {
    return err('gecersiz_girdi');
  }

  const path = `${ticket.organization_id}/${ticketId}.${ext}`;
  const { data: signed, error: signedError } = await serviceClient.storage
    .from(BUCKET)
    .createSignedUploadUrl(path, { upsert: true });
  if (signedError || !signed) throw signedError ?? new Error('createSignedUploadUrl bos sonuc dondu');

  const uploadSig = await signUploadPath(signed.path, user.id);
  return json(200, { path: signed.path, token: signed.token, upload_sig: uploadSig });
}

async function handleFinalize(
  body: Record<string, unknown>,
  userClient: SupabaseClient,
  serviceClient: SupabaseClient,
): Promise<Response> {
  const parsed = parsePath(body.path);
  if (!parsed) return err('gecersiz_girdi');
  const path = body.path as string;

  const user = await requireUser(userClient);
  if (!user) return err('yetkisiz');

  if (!(await verifyUploadPath(path, user.id, body.upload_sig))) return err('gecersiz_girdi');

  // ── Kapılar TEKRAR (kapı-tekrarı doktrini) ──
  const ticket = await loadTicket(userClient, parsed.ticketId);
  if (!ticket || ticket.organization_id !== parsed.organizationId) {
    await removeObject(serviceClient, path);
    return err('bulunamadi');
  }
  const role = await resolveRole(userClient, ticket.organization_id, user.id);
  if (!rolGecerli(role, ROL_KUMELERI.adminler)) {
    await removeObject(serviceClient, path);
    return err('yetkisiz');
  }
  if (ticket.status === 'closed' || ticket.attachment_path !== null) {
    await removeObject(serviceClient, path);
    return err('gecersiz_durum');
  }

  // Nesne gerçekten yüklendi mi? (list + search kalıbı)
  const lastSlash = path.lastIndexOf('/');
  const folder = path.slice(0, lastSlash);
  const filename = path.slice(lastSlash + 1);
  const { data: files, error: listError } = await serviceClient.storage.from(BUCKET).list(folder, { search: filename });
  if (listError) throw listError;
  const found = (files ?? []).find((f) => f.name === filename);
  if (!found) return err('nesne_bulunamadi');

  // GERÇEK boyut storage metadata'sından (istemci beyanı DEĞİL).
  const uploadedSize = (found.metadata as { size?: number } | null)?.size;
  if (typeof uploadedSize !== 'number' || uploadedSize <= 0 || uploadedSize > MAX_UPLOAD_BYTES) {
    await removeObject(serviceClient, path);
    return err('gecersiz_girdi');
  }

  // magic-byte imza kapısı — uyuşmazlıkta nesne SİLİNİR.
  if (!(await magicByteGecerli(serviceClient, BUCKET, path, parsed.contentType))) {
    await removeObject(serviceClient, path);
    return err('gecersiz_girdi');
  }

  // Atomik yazma — EF support_tickets'a DOĞRUDAN UPDATE ETMEZ, audit_log'a DOĞRUDAN YAZMAZ.
  const { error: rpcError } = await serviceClient.rpc('finalize_support_attachment_row', {
    p_actor: user.id,
    p_ticket_id: parsed.ticketId,
    p_path: path,
    p_content_type: parsed.contentType,
    p_size: uploadedSize,
  });
  if (rpcError) {
    await removeObject(serviceClient, path);
    return errorResponse(rpcError);
  }

  return json(200, { ok: true, content_type: parsed.contentType, size: uploadedSize });
}

// Görünürlük: okul üyesi için support_tickets SELECT RLS'i (org.settings);
// platform admin için profiles bayrağı + serviceClient okuması (sapma 6).
async function handleSignView(
  body: Record<string, unknown>,
  userClient: SupabaseClient,
  serviceClient: SupabaseClient,
): Promise<Response> {
  const ticketId = body.ticket_id;
  if (!isUuid(ticketId)) return err('gecersiz_girdi');

  const user = await requireUser(userClient);
  if (!user) return err('yetkisiz');

  let ticket = await loadTicket(userClient, ticketId);
  if (!ticket && (await isPlatformAdmin(userClient, user.id))) {
    ticket = await loadTicket(serviceClient, ticketId);
  }
  if (!ticket || !ticket.attachment_path) return err('bulunamadi');

  const { data: signed, error: signError } = await serviceClient.storage
    .from(BUCKET)
    .createSignedUrl(ticket.attachment_path, SIGN_VIEW_TTL_SECONDS);
  if (signError || !signed) throw signError ?? new Error('createSignedUrl bos sonuc dondu');

  return json(200, { url: signed.signedUrl });
}

async function handleRequest(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json(405, { error: 'bilinmeyen' });

  try {
    let body: Record<string, unknown>;
    try {
      body = await req.json();
    } catch {
      return json(400, { error: 'gecersiz_girdi' });
    }

    const authHeader = req.headers.get('Authorization');
    if (!authHeader) return json(401, { error: 'yetkisiz' });

    const { action } = body;
    if (action !== 'request-upload' && action !== 'finalize' && action !== 'sign-view') {
      return json(400, { error: 'gecersiz_girdi' });
    }

    const userClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: authHeader } } },
    );
    const serviceClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    );

    if (action === 'request-upload') return await handleRequestUpload(body, userClient, serviceClient);
    if (action === 'finalize') return await handleFinalize(body, userClient, serviceClient);
    return await handleSignView(body, userClient, serviceClient);
  } catch (e) {
    await reportError(e, { function: 'manage-support' });
    return json(500, { error: 'bilinmeyen' });
  }
}

// TEK ÇIKIŞ noktası corsUygula'dan geçer (G27 D3 Aşama 2 kalıbı).
Deno.serve(async (req) => corsUygula(await handleRequest(req), req));
```

`supabase/config.toml`'a `[functions.manage-support]` bloğu EKLENMEZ (varsayılan
`verify_jwt = true`; blok yalnız istisnalar için açılır).

- [ ] **Step 3: Bekçi + tip denetimi**

Run (apps/web): `npm run test -- --run tests/ef-cors-guard.test.ts` → PASS (21/21 EF, corsUygula sarmalayıcısı algılanır).
Run (repo kökü, deno kuruluysa): `deno check supabase/functions/manage-support/index.ts` → hatasız. Deno yoksa `npx supabase functions serve manage-support` ile ayağa kalktığını gör (Task 10 dumanı tam koşuyu yapar) ve raporda belirt.

- [ ] **Step 4: Commit**

```bash
git add supabase/functions/manage-support/index.ts apps/web/tests/ef-cors-guard.test.ts
git commit -m "feat(destek): manage-support EF — imzali ek yukleme/dogrulama/goruntuleme (G37 Task 4)"
```

---

### Task 5: `platform-admin` EF +6 action + panel api/messages katmanı + `@shared/support` tipleri + AP2 tip borcu

**Files:**
- Create: `packages/shared/src/support.ts`
- Modify: `supabase/functions/platform-admin/index.ts` (ERROR_STATUS, dashboard_stats eşlemesi, +6 action)
- Modify: `apps/web/src/features/platform-admin/api.ts` (anahtarlar, tipler, 6 fonksiyon, `DashboardStats.acikDestek`, `fetchAdminSubscriptionRequests` tip daraltma)
- Modify: `apps/web/src/features/platform-admin/messages.ts` (`hatalar.gecersiz_durum`, `kabuk.destek`, `dashboard.stat.acikDestek`, `detay.islemGecmisi.aksiyonEtiketi` +5, `destek` sözlüğü, `mapPlatformAdminError`)
- Modify: `apps/web/tests/features/platform-admin-messages.test.ts`
- Modify: `apps/web/tests/routes/admin-dashboard.test.tsx:24-44` (`stats()` fikstürüne `acikDestek: 1`)

**Interfaces:**
- Consumes: Task 3 RPC imzaları.
- Produces:
  - `@shared/support`: `SUPPORT_CATEGORIES`, `SUPPORT_PRIORITIES`, `SUPPORT_STATUSES`, `SUPPORT_SIDES` sabitleri + `SupportCategory`, `SupportPriority`, `SupportStatus`, `SupportSide` tipleri (okul Task 6 ve panel aynı kaynağı kullanır).
  - EF action'ları: `list_tickets {status}` · `get_ticket {ticketId}` · `reply_ticket {ticketId, message}` → `{data:{id}}` · `close_ticket {ticketId}` · `set_priority {ticketId, priority}` · `mark_ticket_read {ticketId}`; `dashboard_stats` yanıtına `acikDestek`.
  - api.ts: `AdminSupportFiltre = 'acik' | 'closed'`, `AdminSupportTicketRow`, `SupportMessageRow`, `AdminSupportTicketDetail`, `fetchAdminSupportTickets(filtre: AdminSupportFiltre | null)`, `fetchAdminSupportTicket(ticketId)`, `replyAdminSupportTicket({ticketId, message})`, `closeAdminSupportTicket(ticketId)`, `setAdminSupportPriority({ticketId, priority})`, `markAdminSupportTicketRead(ticketId)`, `platformAdminKeys.support(filtre: string)` / `.supportTicket(id)`.
  - messages.ts: `PLATFORM_ADMIN_METIN.destek.*` (Task 8/9 tüketir), `kabuk.destek`, `dashboard.stat.acikDestek`, `hatalar.gecersiz_durum`.

- [ ] **Step 1: Testleri yaz (RED)**

`apps/web/tests/features/platform-admin-messages.test.ts` — dosya sonuna ekle:

```ts
describe('PLATFORM_ADMIN_METIN — G37 destek modülü', () => {
  it("'gecersiz_durum' kapalı talep mesajına eşlenir (jenerik 'bilinmeyen'e DÜŞMEZ)", () => {
    expect(mapPlatformAdminError(new Error('gecersiz_durum'))).toBe(PLATFORM_ADMIN_METIN.hatalar.gecersiz_durum);
    expect(PLATFORM_ADMIN_METIN.hatalar.gecersiz_durum).not.toBe(PLATFORM_ADMIN_METIN.hatalar.bilinmeyen);
  });
  it('destek sözlüğü: kategori/öncelik/durum etiketleri kataloğu tam kapsar', () => {
    for (const k of ['problem', 'request', 'complaint', 'question'] as const) {
      expect(PLATFORM_ADMIN_METIN.destek.kategoriEtiketi[k]).toBeTruthy();
    }
    for (const p of ['low', 'normal', 'high'] as const) {
      expect(PLATFORM_ADMIN_METIN.destek.oncelikEtiketi[p]).toBeTruthy();
    }
    for (const s of ['open', 'answered', 'closed'] as const) {
      expect(PLATFORM_ADMIN_METIN.destek.durumEtiketi[s]).toBeTruthy();
    }
    expect(PLATFORM_ADMIN_METIN.kabuk.destek).toBeTruthy();
    expect(PLATFORM_ADMIN_METIN.dashboard.stat.acikDestek).toBeTruthy();
    // Dashboard'da iki farklı Stat linki AYNI erişilebilir ada sahip olamaz.
    expect(PLATFORM_ADMIN_METIN.destek.kartaGit).not.toBe(PLATFORM_ADMIN_METIN.talepler.kartaGit);
  });
  it('işlem geçmişi etiketleri 5 support_ticket.* aksiyonunu kapsar', () => {
    for (const aksiyon of [
      'support_ticket.opened', 'support_ticket.replied', 'support_ticket.closed',
      'support_ticket.priority_changed', 'support_ticket.attachment_uploaded',
    ]) {
      expect(PLATFORM_ADMIN_METIN.detay.islemGecmisi.aksiyonEtiketi[aksiyon]).toBeTruthy();
    }
  });
});
```

`apps/web/tests/routes/admin-dashboard.test.tsx` `stats()` fikstürüne `bekleyenTalep: 2,`
satırından sonra `acikDestek: 1,` ekle (tip `DashboardStats` genişleyince derleme zorunlu kılar).

Run (apps/web): `npm run test -- --run tests/features/platform-admin-messages.test.ts`
Expected: FAIL (`destek` tanımsız / `gecersiz_durum` tanımsız).

- [ ] **Step 2: `@shared/support`**

`packages/shared/src/support.ts`:

```ts
// G37 (destek modülü) — DB enum katalogları TEK kaynak (20260828150000
// CHECK kısıtlarıyla ELLE senkron). Etiket (Türkçe) burada YOK — her feature
// kendi messages.ts'inde label map tutar (§9.5).
export const SUPPORT_CATEGORIES = ['problem', 'request', 'complaint', 'question'] as const;
export type SupportCategory = (typeof SUPPORT_CATEGORIES)[number];

export const SUPPORT_PRIORITIES = ['low', 'normal', 'high'] as const;
export type SupportPriority = (typeof SUPPORT_PRIORITIES)[number];

export const SUPPORT_STATUSES = ['open', 'answered', 'closed'] as const;
export type SupportStatus = (typeof SUPPORT_STATUSES)[number];

export const SUPPORT_SIDES = ['school', 'platform'] as const;
export type SupportSide = (typeof SUPPORT_SIDES)[number];

// Ek sınırları — EF (manage-support) ve bucket (20260828150000) ile AYNI.
export const SUPPORT_ATTACHMENT_MAX_BYTES = 2 * 1024 * 1024;
export const SUPPORT_ATTACHMENT_TYPES = ['image/png', 'image/jpeg'] as const;
export const SUPPORT_TITLE_MAX = 120;
export const SUPPORT_BODY_MAX = 4000;
export const SUPPORT_OPEN_LIMIT = 20;
```

- [ ] **Step 3: `platform-admin` EF**

`supabase/functions/platform-admin/index.ts`:

(a) `ERROR_STATUS`'a `cakisma: 409,` satırından sonra `gecersiz_durum: 409,` ekle; dosya
başı yoruma bir satır: `// G37 (destek modülü, Task 5) — 6 yeni action (list_tickets/get_ticket/reply_ticket/close_ticket/set_priority/mark_ticket_read) + acikDestek; gecersiz_durum 409.`

(b) `dashboard_stats` bloğunda `bekleyenTalep: d.bekleyen_talep,` satırından sonra
`acikDestek: d.acik_destek,` ekle.

(c) `resolve_request` bloğundan SONRA, `return json(400, { error: 'gecersiz_girdi' });`
satırından ÖNCE ekle:

```ts
    if (action === 'list_tickets') {
      const { status } = body;
      if (status !== undefined && status !== null && typeof status !== 'string') {
        return json(400, { error: 'gecersiz_girdi' });
      }
      const { data, error } = await userClient.rpc('admin_list_support_tickets', {
        p_status: status ?? null,
      });
      if (error) return errorResponse(error);
      const rows = (data as Array<Record<string, unknown>>).map((r) => ({
        id: r.id,
        organizationId: r.organization_id,
        organizationName: r.organization_name,
        category: r.category,
        priority: r.priority,
        title: r.title,
        status: r.status,
        lastMessageAt: r.last_message_at,
        createdAt: r.created_at,
        hasAttachment: r.has_attachment,
        okunmamis: r.okunmamis,
      }));
      return json(200, { data: rows });
    }

    if (action === 'get_ticket') {
      const { ticketId } = body;
      if (typeof ticketId !== 'string') return json(400, { error: 'gecersiz_girdi' });
      const { data, error } = await userClient.rpc('admin_get_support_ticket', { p_ticket_id: ticketId });
      if (error) return errorResponse(error);
      const d = data as Record<string, unknown>;
      const messages = (d.messages as Array<Record<string, unknown>>).map((m) => ({
        id: m.id,
        senderSide: m.sender_side,
        body: m.body,
        createdAt: m.created_at,
      }));
      return json(200, {
        data: {
          id: d.id,
          organizationId: d.organization_id,
          organizationName: d.organization_name,
          category: d.category,
          priority: d.priority,
          title: d.title,
          status: d.status,
          lastMessageAt: d.last_message_at,
          createdAt: d.created_at,
          closedAt: d.closed_at,
          closedBySide: d.closed_by_side,
          hasAttachment: d.has_attachment,
          attachmentContentType: d.attachment_content_type,
          attachmentSize: d.attachment_size,
          messages,
        },
      });
    }

    if (action === 'reply_ticket') {
      const { ticketId, message } = body;
      if (typeof ticketId !== 'string' || typeof message !== 'string') {
        return json(400, { error: 'gecersiz_girdi' });
      }
      const { data, error } = await userClient.rpc('admin_reply_support_ticket', {
        p_ticket_id: ticketId,
        p_body: message,
      });
      if (error) return errorResponse(error);
      return json(200, { data: { id: data } });
    }

    if (action === 'close_ticket') {
      const { ticketId } = body;
      if (typeof ticketId !== 'string') return json(400, { error: 'gecersiz_girdi' });
      const { error } = await userClient.rpc('admin_close_support_ticket', { p_ticket_id: ticketId });
      if (error) return errorResponse(error);
      return json(200, { ok: true });
    }

    if (action === 'set_priority') {
      const { ticketId, priority } = body;
      if (typeof ticketId !== 'string' || typeof priority !== 'string') {
        return json(400, { error: 'gecersiz_girdi' });
      }
      const { error } = await userClient.rpc('admin_set_support_priority', {
        p_ticket_id: ticketId,
        p_priority: priority,
      });
      if (error) return errorResponse(error);
      return json(200, { ok: true });
    }

    if (action === 'mark_ticket_read') {
      const { ticketId } = body;
      if (typeof ticketId !== 'string') return json(400, { error: 'gecersiz_girdi' });
      const { error } = await userClient.rpc('admin_mark_support_ticket_read', { p_ticket_id: ticketId });
      if (error) return errorResponse(error);
      return json(200, { ok: true });
    }
```

- [ ] **Step 4: `features/platform-admin/api.ts`**

(a) Dosya başına `import type { SupportCategory, SupportPriority, SupportStatus, SupportSide } from '@shared/support';`
(b) `platformAdminKeys`'e `requests` satırından sonra:

```ts
  // G37 (destek modülü, Task 5) — filtreye göre ayrı anahtar (requests kalıbı);
  // detay anahtarı ticket id'li; kök invalidate ikisini de kapsar.
  support: (filtre: string) => ['platform-admin', 'support', filtre] as const,
  supportTicket: (id: string) => ['platform-admin', 'support-ticket', id] as const,
```

(c) `DashboardStats`'a `bekleyenTalep: number;` satırından sonra `acikDestek: number;`.

(d) AP2 borcu — `fetchAdminSubscriptionRequests` imzası:
`export async function fetchAdminSubscriptionRequests(status: AdminSubscriptionRequestRow['status'] | null)`.

(e) Dosya sonuna:

```ts
// ── G37 (destek modülü, docs/plans/37-destek-modulu.md) — panel destek yüzeyi
// (Task 8 kuyruk + Task 9 detay tüketir; burada yalnız EF katmanı) ──

export type AdminSupportFiltre = 'acik' | 'closed';

export interface AdminSupportTicketRow {
  id: string;
  organizationId: string;
  organizationName: string;
  category: SupportCategory;
  priority: SupportPriority;
  title: string;
  status: SupportStatus;
  lastMessageAt: string;
  createdAt: string;
  hasAttachment: boolean;
  okunmamis: boolean;
}

export interface SupportMessageRow {
  id: string;
  senderSide: SupportSide;
  body: string;
  createdAt: string;
}

export interface AdminSupportTicketDetail {
  id: string;
  organizationId: string;
  organizationName: string;
  category: SupportCategory;
  priority: SupportPriority;
  title: string;
  status: SupportStatus;
  lastMessageAt: string;
  createdAt: string;
  closedAt: string | null;
  closedBySide: SupportSide | null;
  hasAttachment: boolean;
  attachmentContentType: string | null;
  attachmentSize: number | null;
  messages: SupportMessageRow[];
}

export async function fetchAdminSupportTickets(filtre: AdminSupportFiltre | null): Promise<AdminSupportTicketRow[]> {
  const { data, error } = await supabase.functions.invoke('platform-admin', {
    body: { action: 'list_tickets', status: filtre },
  });
  if (error) throw new Error(await edgeErrorCode(error));
  return (data as { data: AdminSupportTicketRow[] }).data;
}

export async function fetchAdminSupportTicket(ticketId: string): Promise<AdminSupportTicketDetail> {
  const { data, error } = await supabase.functions.invoke('platform-admin', {
    body: { action: 'get_ticket', ticketId },
  });
  if (error) throw new Error(await edgeErrorCode(error));
  return (data as { data: AdminSupportTicketDetail }).data;
}

export interface ReplyAdminSupportTicketInput {
  ticketId: string;
  message: string;
}

export async function replyAdminSupportTicket(input: ReplyAdminSupportTicketInput): Promise<string> {
  const { data, error } = await supabase.functions.invoke('platform-admin', {
    body: { action: 'reply_ticket', ticketId: input.ticketId, message: input.message },
  });
  if (error) throw new Error(await edgeErrorCode(error));
  return (data as { data: { id: string } }).data.id;
}

export async function closeAdminSupportTicket(ticketId: string): Promise<void> {
  const { error } = await supabase.functions.invoke('platform-admin', {
    body: { action: 'close_ticket', ticketId },
  });
  if (error) throw new Error(await edgeErrorCode(error));
}

export interface SetAdminSupportPriorityInput {
  ticketId: string;
  priority: SupportPriority;
}

export async function setAdminSupportPriority(input: SetAdminSupportPriorityInput): Promise<void> {
  const { error } = await supabase.functions.invoke('platform-admin', {
    body: { action: 'set_priority', ticketId: input.ticketId, priority: input.priority },
  });
  if (error) throw new Error(await edgeErrorCode(error));
}

export async function markAdminSupportTicketRead(ticketId: string): Promise<void> {
  const { error } = await supabase.functions.invoke('platform-admin', {
    body: { action: 'mark_ticket_read', ticketId },
  });
  if (error) throw new Error(await edgeErrorCode(error));
}
```

- [ ] **Step 5: `features/platform-admin/messages.ts`**

(a) `hatalar`'a `cakisma` satırından sonra:
```ts
    // G37 (destek modülü) — kapalı talebe yanıt/kapama/ek: RPC 'gecersiz_durum' (EF 409).
    gecersiz_durum: 'Bu talep kapatılmış; artık değişiklik yapılamaz.',
```
(b) `kabuk`'a `talepler: 'Talepler',` satırından sonra `destek: 'Destek',` (yorum: G37 Task 8 nav 5. öğesi).
(c) `dashboard.stat`'a `bekleyenTalep` satırından sonra `acikDestek: 'Açık Destek Talebi',`.
(d) `detay.islemGecmisi.aksiyonEtiketi`'ne `'subscription_request.resolved'` satırından sonra:
```ts
        // G37 (destek modülü) — 5 support_ticket.* aksiyonu.
        'support_ticket.opened': 'Destek talebi açıldı',
        'support_ticket.replied': 'Destek talebine yanıt yazıldı',
        'support_ticket.closed': 'Destek talebi kapatıldı',
        'support_ticket.priority_changed': 'Destek talebi önceliği değişti',
        'support_ticket.attachment_uploaded': 'Destek talebine görsel eklendi',
```
(e) `talepler: { ... },` bloğundan SONRA, `} as const;`'tan ÖNCE:

```ts
  // G37 (destek modülü, docs/plans/37-destek-modulu.md) — Task 8 kuyruk + Task 9
  // detay bu sözlüğü tüketir; BURADA eklenir ki ekran görevleri salt ekran olsun.
  destek: {
    baslik: 'Destek',
    filtre: { acik: 'Açık', closed: 'Kapalı', tumu: 'Tümü' },
    kolonlar: {
      okul: 'Okul',
      baslik: 'Başlık',
      kategori: 'Kategori',
      oncelik: 'Öncelik',
      durum: 'Durum',
      sonMesaj: 'Son mesaj',
    },
    kategoriEtiketi: {
      problem: 'Sorun',
      request: 'İstek',
      complaint: 'Şikayet',
      question: 'Soru',
    } satisfies Record<SupportCategory, string>,
    oncelikEtiketi: {
      low: 'Düşük',
      normal: 'Normal',
      high: 'Yüksek',
    } satisfies Record<SupportPriority, string>,
    durumEtiketi: {
      open: 'Yanıt bekliyor',
      answered: 'Yanıtlandı',
      closed: 'Kapalı',
    } satisfies Record<SupportStatus, string>,
    okunmamis: 'Okunmamış mesaj var',
    ekVar: 'Görsel ekli',
    satirEtiketi: (baslik: string) => `${baslik} talebini aç`,
    bos: {
      acik: 'Açık destek talebi yok.',
      genel: 'Bu filtrede destek talebi yok.',
    },
    hata: {
      baslik: 'Destek talepleri yüklenemedi',
      aciklama: 'Bağlantıda bir sorun oldu.',
      tekrarDene: 'Tekrar dene',
    },
    kartaGit: 'Destek taleplerini gör',
    detay: {
      geriDon: 'Destek kuyruğuna dön',
      okul: 'Okul',
      acilis: 'Açılış',
      oncelik: 'Öncelik',
      kapat: 'Talebi kapat',
      kapatOnay: {
        baslik: 'Talebi kapat',
        aciklama: (okul: string) => `${okul} okulunun talebi kapatılacak; okul artık yanıt yazamaz. Emin misin?`,
        onayla: 'Kapat',
      },
      basariliKapatildi: 'Talep kapatıldı.',
      basariliOncelik: 'Öncelik güncellendi.',
      kapaliNot: (taraf: string) => `Bu talep ${taraf} tarafından kapatıldı.`,
      tarafEtiketi: { school: 'okul', platform: 'siz' } satisfies Record<SupportSide, string>,
      yazisma: {
        baslik: 'Yazışma',
        siz: 'Siz',
        okul: 'Okul',
      },
      yanit: {
        etiket: 'Yanıt',
        gonder: 'Yanıtla',
        basarili: 'Yanıt gönderildi.',
      },
      ek: {
        baslik: 'Ekli görsel',
        goruntule: 'Görseli yeni sekmede aç',
        yuklenemedi: 'Görsel yüklenemedi.',
      },
      hata: {
        baslik: 'Talep yüklenemedi',
        aciklama: 'Bağlantıda bir sorun oldu.',
        tekrarDene: 'Tekrar dene',
      },
    },
  },
```
Dosya başına `import type { SupportCategory, SupportPriority, SupportSide, SupportStatus } from '@shared/support';`.
(f) `mapPlatformAdminError` zincirine `cakisma` satırından sonra:
`if (error.message.includes('gecersiz_durum')) return PLATFORM_ADMIN_METIN.hatalar.gecersiz_durum;`

- [ ] **Step 6: Testler GREEN + tip**

Run (apps/web): `npm run test -- --run tests/features/platform-admin-messages.test.ts tests/routes/admin-dashboard.test.tsx tests/routes/admin-requests.test.tsx` → PASS; `npx tsc --noEmit -p tsconfig.json` → temiz.

- [ ] **Step 7: Commit**

```bash
git add packages/shared/src/support.ts supabase/functions/platform-admin/index.ts apps/web/src/features/platform-admin/api.ts apps/web/src/features/platform-admin/messages.ts apps/web/tests/features/platform-admin-messages.test.ts apps/web/tests/routes/admin-dashboard.test.tsx
git commit -m "feat(destek): platform-admin EF +6 action, panel api/messages katmani ve @shared/support (G37 Task 5)"
```

---

### Task 6: Okul tarafı — `features/support` katmanı + `/settings/support` listesi + yeni talep diyaloğu (ekli) + sekme/dizin/guard/router

**Files:**
- Create: `apps/web/src/features/support/api.ts`
- Create: `apps/web/src/features/support/attachment-api.ts`
- Create: `apps/web/src/features/support/zaman.ts`
- Create: `apps/web/src/features/support/messages.ts`
- Create: `apps/web/src/features/support/components/yeni-talep-dialog.tsx`
- Create: `apps/web/src/routes/settings/support.tsx`
- Modify: `apps/web/src/routes/guards.tsx:112-117,149` (muaf yol + önek)
- Modify: `apps/web/src/features/settings/components/settings-tabs.tsx` (sekme + `end` prop)
- Modify: `apps/web/src/features/settings/messages.ts` (`sekmeler.destek`)
- Modify: `apps/web/src/features/settings/ayar-dizini.ts` (`ayar-destek` kaydı, Abonelik kaydından ÖNCE)
- Modify: `apps/web/src/routes/router.tsx` (lazy import + `/settings/support` rotası, `/settings/prereg`'den sonra)
- Create: `apps/web/tests/routes/settings-support.test.tsx`
- Modify: `apps/web/tests/routes/guards.test.tsx` (muaf rota listeleri)

**Interfaces:**
- Consumes: Task 2 okul RPC'leri, Task 4 `manage-support` EF sözleşmesi, Task 5 `@shared/support`; `SettingsShell`, `UnauthorizedState`, `FileTrigger`, `usePermission().can`, `useOrganization()`.
- Produces (Task 7 ve Task 9 kullanır):
  - `features/support/api.ts`: `SupportFiltre = 'acik' | 'closed' | 'tumu'`, `SupportTicketRow`, `SupportMessageRow`, `SupportTicketDetail`, `supportKeys.root(orgId)/list(orgId, filtre)/detail(orgId, id)`, `fetchSupportTickets(orgId, filtre)`, `fetchSupportTicket(orgId, ticketId)`, `openSupportTicket(input): Promise<string>`, `replySupportTicket(ticketId, body): Promise<string>`, `closeSupportTicket(ticketId)`, `markSupportTicketRead(ticketId)`.
  - `features/support/attachment-api.ts`: `yukleDestekEki(ticketId: string, dosya: File): Promise<void>` (request-upload → uploadToSignedUrl → finalize), `fetchSupportAttachmentUrl(ticketId: string): Promise<string>` (sign-view).
  - `features/support/zaman.ts`: `formatDestekZamani(iso: string): string` → `"GG.AA.YYYY SS:DD"` (Europe/Istanbul).
  - `features/support/messages.ts`: `SUPPORT_METIN`, `mapSupportError(error): string`.
  - Rota `/settings/support` (liste); satır Link'i `/settings/support/${id}` (Task 7 hedefi).

- [ ] **Step 1: Testleri yaz (RED)**

`apps/web/tests/routes/settings-support.test.tsx`:

```tsx
// apps/web/tests/routes/settings-support.test.tsx — /settings/support (G37 Task 6).
// Kalıp: settings-subscription.test.tsx (useOrganization mock + feature api
// importOriginal kısmi mock + Select polyfill'i).
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import type { OrganizationContextValue, Membership } from '../../src/hooks/use-organization';
import type { SupportTicketRow } from '../../src/features/support/api';

if (!window.HTMLElement.prototype.hasPointerCapture) {
  window.HTMLElement.prototype.hasPointerCapture = () => false;
}
if (!window.HTMLElement.prototype.releasePointerCapture) {
  window.HTMLElement.prototype.releasePointerCapture = () => {};
}
if (!window.HTMLElement.prototype.setPointerCapture) {
  window.HTMLElement.prototype.setPointerCapture = () => {};
}
if (!window.HTMLElement.prototype.scrollIntoView) {
  window.HTMLElement.prototype.scrollIntoView = () => {};
}

vi.mock('../../src/hooks/use-organization', () => ({ useOrganization: vi.fn() }));
vi.mock('../../src/features/support/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/support/api')>();
  return { ...actual, fetchSupportTickets: vi.fn(), openSupportTicket: vi.fn() };
});
vi.mock('../../src/features/support/attachment-api', () => ({
  yukleDestekEki: vi.fn(),
  fetchSupportAttachmentUrl: vi.fn(),
}));

import { useOrganization } from '../../src/hooks/use-organization';
import { fetchSupportTickets, openSupportTicket } from '../../src/features/support/api';
import { yukleDestekEki } from '../../src/features/support/attachment-api';
import { createQueryClient } from '../../src/lib/query';
import { Toaster } from '../../src/components/ui/toast';
import { SUPPORT_METIN } from '../../src/features/support/messages';
import { SETTINGS_METIN } from '../../src/features/settings/messages';
import { AYAR_DIZINI } from '../../src/features/settings/ayar-dizini';
import SupportSettingsPage from '../../src/routes/settings/support';

const mockedUseOrganization = vi.mocked(useOrganization);
const mockedFetch = vi.mocked(fetchSupportTickets);
const mockedOpen = vi.mocked(openSupportTicket);
const mockedYukle = vi.mocked(yukleDestekEki);
const M = SUPPORT_METIN;

function membership(role: Membership['role']): Membership {
  return { organizationId: 'org-1', role, organization: { id: 'org-1', name: 'Yıldız Anaokulu', logoUrl: null } };
}

function orgValue(role: Membership['role'] = 'owner'): OrganizationContextValue {
  const uye = membership(role);
  return { status: 'ready', memberships: [uye], organization: uye, setActiveOrganization: vi.fn(), refetch: vi.fn() };
}

function ticket(overrides: Partial<SupportTicketRow> = {}): SupportTicketRow {
  return {
    id: 'tk-1',
    category: 'problem',
    priority: 'normal',
    title: 'Yoklama ekranı açılmıyor',
    status: 'answered',
    lastMessageAt: '2026-08-25T09:30:00Z',
    schoolLastReadAt: '2026-08-25T09:00:00Z',
    createdAt: '2026-08-25T09:00:00Z',
    hasAttachment: false,
    ...overrides,
  };
}

function renderPage() {
  const router = createMemoryRouter(
    [
      { path: '/settings/support', element: <SupportSettingsPage /> },
      { path: '/settings/support/:id', element: <div>Talep detayı</div> },
      { path: '/settings/subscription', element: <div>Abonelik</div> },
    ],
    { initialEntries: ['/settings/support'] },
  );
  return {
    router,
    ...render(
      <QueryClientProvider client={createQueryClient()}>
        <RouterProvider router={router} />
        <Toaster />
      </QueryClientProvider>,
    ),
  };
}

beforeEach(() => {
  vi.resetAllMocks();
  mockedUseOrganization.mockReturnValue(orgValue());
});

describe('SupportSettingsPage — yetki', () => {
  it('teacher: yetkisiz durumu, sorgu HİÇ atılmaz, Destek sekmesi YOK', () => {
    mockedUseOrganization.mockReturnValue(orgValue('teacher'));
    renderPage();
    expect(screen.getByText(M.yetkisiz.baslik)).toBeInTheDocument();
    expect(mockedFetch).not.toHaveBeenCalled();
    expect(screen.queryByRole('link', { name: SETTINGS_METIN.sekmeler.destek })).not.toBeInTheDocument();
  });

  it('admin: yetkili — Destek sekmesi görünür ve liste sorgusu atılır', async () => {
    mockedUseOrganization.mockReturnValue(orgValue('admin'));
    mockedFetch.mockResolvedValue([]);
    renderPage();
    expect(await screen.findByText(M.liste.bos)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: SETTINGS_METIN.sekmeler.destek })).toHaveAttribute('href', '/settings/support');
    expect(mockedFetch).toHaveBeenCalledWith('org-1', 'acik');
  });
});

describe('SupportSettingsPage — dört durum + liste', () => {
  it('yüklenirken iskelet', () => {
    mockedFetch.mockReturnValue(new Promise(() => {}));
    const { container } = renderPage();
    expect(container.querySelector('.animate-pulse')).toBeInTheDocument();
  });

  it('hata: Tekrar dene yeniden dener', async () => {
    mockedFetch.mockRejectedValueOnce(new Error('boom'));
    const user = userEvent.setup();
    renderPage();
    const tekrar = await screen.findByRole('button', { name: M.liste.tekrarDene }, { timeout: 3000 });
    mockedFetch.mockResolvedValue([ticket()]);
    await user.click(tekrar);
    expect(await screen.findByText('Yoklama ekranı açılmıyor')).toBeInTheDocument();
  });

  it('satır: detaya link, kategori/öncelik/durum etiketleri, okunmamış işareti (answered + okunmamış)', async () => {
    mockedFetch.mockResolvedValue([ticket({ hasAttachment: true })]);
    renderPage();
    const link = await screen.findByRole('link', { name: /Yoklama ekranı açılmıyor/ });
    expect(link).toHaveAttribute('href', '/settings/support/tk-1');
    expect(screen.getByText(M.kategoriEtiketi.problem)).toBeInTheDocument();
    expect(screen.getByText(M.oncelikEtiketi.normal)).toBeInTheDocument();
    expect(screen.getByText(M.durumEtiketi.answered)).toBeInTheDocument();
    expect(screen.getByText(M.okunmamis)).toBeInTheDocument();
    expect(screen.getByText(M.ekVar)).toBeInTheDocument();
  });

  it('okunmuş answered satırda okunmamış işareti YOK', async () => {
    mockedFetch.mockResolvedValue([ticket({ schoolLastReadAt: '2026-08-25T10:00:00Z' })]);
    renderPage();
    await screen.findByText('Yoklama ekranı açılmıyor');
    expect(screen.queryByText(M.okunmamis)).not.toBeInTheDocument();
  });

  it('Kapalı sekmesi closed ile çağırır; sekmeler var olan panele aria-controls taşır', async () => {
    mockedFetch.mockResolvedValue([]);
    const user = userEvent.setup();
    renderPage();
    await screen.findByText(M.liste.bos);
    const kapali = screen.getByRole('tab', { name: M.filtre.closed });
    expect(document.getElementById(kapali.getAttribute('aria-controls') as string)).toBeInTheDocument();
    await user.click(kapali);
    await waitFor(() => expect(mockedFetch).toHaveBeenCalledWith('org-1', 'closed'));
  });
});

describe('SupportSettingsPage — yeni talep', () => {
  it('kategori seçilip başlık+açıklama yazılınca openSupportTicket çağrılır ve detaya gidilir (eksiz)', async () => {
    mockedFetch.mockResolvedValue([]);
    mockedOpen.mockResolvedValue('tk-9');
    const user = userEvent.setup();
    const { router } = renderPage();
    await screen.findByText(M.liste.bos);
    await user.click(screen.getByRole('button', { name: M.yeniTalep }));

    const dialog = await screen.findByRole('dialog');
    const gonder = within(dialog).getByRole('button', { name: M.dialog.gonder });
    expect(gonder).toBeDisabled();

    await user.click(within(dialog).getByRole('combobox', { name: M.dialog.alanlar.kategori.etiket }));
    await user.click(await screen.findByRole('option', { name: M.kategoriEtiketi.request }));
    await user.type(within(dialog).getByLabelText(M.dialog.alanlar.baslik.etiket), 'Rapor ekranına filtre');
    await user.type(within(dialog).getByLabelText(M.dialog.alanlar.aciklama.etiket), 'Sınıfa göre süzmek istiyoruz.');
    expect(gonder).not.toBeDisabled();
    await user.click(gonder);

    await waitFor(() =>
      expect(mockedOpen).toHaveBeenCalledWith({
        organizationId: 'org-1',
        category: 'request',
        priority: 'normal',
        title: 'Rapor ekranına filtre',
        body: 'Sınıfa göre süzmek istiyoruz.',
      }),
    );
    expect(mockedYukle).not.toHaveBeenCalled();
    await waitFor(() => expect(router.state.location.pathname).toBe('/settings/support/tk-9'));
  });

  it('görsel seçilirse talep açıldıktan sonra yukleDestekEki çağrılır; ek düşerse uyarı + yine detaya gidilir', async () => {
    mockedFetch.mockResolvedValue([]);
    mockedOpen.mockResolvedValue('tk-9');
    mockedYukle.mockRejectedValue(new Error('gecersiz_girdi'));
    const user = userEvent.setup();
    const { router, container } = renderPage();
    await screen.findByText(M.liste.bos);
    await user.click(screen.getByRole('button', { name: M.yeniTalep }));
    const dialog = await screen.findByRole('dialog');

    await user.click(within(dialog).getByRole('combobox', { name: M.dialog.alanlar.kategori.etiket }));
    await user.click(await screen.findByRole('option', { name: M.kategoriEtiketi.problem }));
    await user.type(within(dialog).getByLabelText(M.dialog.alanlar.baslik.etiket), 'Ekran görüntüsü');
    await user.type(within(dialog).getByLabelText(M.dialog.alanlar.aciklama.etiket), 'Ekte.');

    const dosya = new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], 'hata.png', { type: 'image/png' });
    const girdi = container.querySelector('input[type="file"]') as HTMLInputElement;
    await user.upload(girdi, dosya);
    expect(within(dialog).getByText(M.dialog.alanlar.ek.secildi('hata.png'))).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: M.dialog.gonder }));
    await waitFor(() => expect(mockedYukle).toHaveBeenCalledWith('tk-9', dosya));
    await screen.findByText(M.dialog.ekYuklenemedi);
    await waitFor(() => expect(router.state.location.pathname).toBe('/settings/support/tk-9'));
  });

  it('2 MB üstü / PNG-JPG dışı dosya seçimi reddedilir (ek seçilmez)', async () => {
    mockedFetch.mockResolvedValue([]);
    const user = userEvent.setup();
    const { container } = renderPage();
    await screen.findByText(M.liste.bos);
    await user.click(screen.getByRole('button', { name: M.yeniTalep }));
    await screen.findByRole('dialog');
    const buyuk = new File([new Uint8Array(2 * 1024 * 1024 + 1)], 'buyuk.png', { type: 'image/png' });
    await user.upload(container.querySelector('input[type="file"]') as HTMLInputElement, buyuk);
    expect(screen.queryByText(M.dialog.alanlar.ek.secildi('buyuk.png'))).not.toBeInTheDocument();
    await screen.findByText(M.hatalar.gecersiz_girdi);
  });

  it('limit_asildi hatası özel mesajla gösterilir', async () => {
    mockedFetch.mockResolvedValue([]);
    mockedOpen.mockRejectedValue(new Error('limit_asildi'));
    const user = userEvent.setup();
    renderPage();
    await screen.findByText(M.liste.bos);
    await user.click(screen.getByRole('button', { name: M.yeniTalep }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('combobox', { name: M.dialog.alanlar.kategori.etiket }));
    await user.click(await screen.findByRole('option', { name: M.kategoriEtiketi.question }));
    await user.type(within(dialog).getByLabelText(M.dialog.alanlar.baslik.etiket), 'Soru');
    await user.type(within(dialog).getByLabelText(M.dialog.alanlar.aciklama.etiket), 'Bir sorum var.');
    await user.click(within(dialog).getByRole('button', { name: M.dialog.gonder }));
    await screen.findByText(M.hatalar.limit_asildi);
  });
});

describe('ayar-dizini — ayar-destek kaydı', () => {
  it('AYAR_DIZINI /settings/support rotasına org.settings izniyle bağlı bir kayıt içerir', () => {
    const kayit = AYAR_DIZINI.find((k) => k.cipa === 'ayar-destek');
    expect(kayit?.rota).toBe('/settings/support');
    expect(kayit?.izin).toBe('org.settings');
    expect(kayit?.sekme).toBe(SETTINGS_METIN.sekmeler.destek);
  });
});
```

`apps/web/tests/routes/guards.test.tsx` — `renderSubscriptionTree` rota listesine
`/settings/privacy` satırından sonra:
```tsx
          // G37 Task 6 — /settings/support(/:id): destek açmak abonelik
          // durumuna bağlanamaz (open_support_ticket ÜÇ KAPI'sız); :id dinamik
          // olduğundan guard tam-eşleşme yerine ÖNEK eşleşmesi kullanır.
          { path: '/settings/support', element: <p>destek ayarları</p> },
          { path: '/settings/support/:id', element: <p>destek talebi detayı</p> },
```
ve iki `it.each` listesine (ikisine de) şu iki satırı ekle:
```tsx
    ['/settings/support', 'destek ayarları'],
    ['/settings/support/abc-123', 'destek talebi detayı'],
```

Run (apps/web): `npm run test -- --run tests/routes/settings-support.test.tsx tests/routes/guards.test.tsx` → FAIL (modül yok; `/settings/support/abc-123` muaf değil).

- [ ] **Step 2: `features/support` katmanı**

`apps/web/src/features/support/zaman.ts`:

```ts
// features/support/zaman.ts — YAPRAK modül (react/query/messages import ETMEZ):
// okul (routes/settings/support*.tsx) ve panel (routes/admin/support/*.tsx)
// AYNI biçimleyiciyi kullanır; feature messages'ı çapraz ithal etmemek için
// burada yaşar. subscription/messages.ts:formatAbonelikBitisi kalıbı +
// saat:dakika. turkce-yerel bekçisi: 'en-GB' + formatToParts MUAF (`.format(`
// KULLANILMAZ), çıktı "GG.AA.YYYY SS:DD".
export function formatDestekZamani(iso: string): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Istanbul',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(new Date(iso));
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${get('day')}.${get('month')}.${get('year')} ${get('hour')}:${get('minute')}`;
}
```

`apps/web/src/features/support/api.ts`:

```ts
import type { SupportCategory, SupportPriority, SupportSide, SupportStatus } from '@shared/support';
import { supabase } from '../../lib/supabase';

// features/support/api.ts — G37 Task 6 (docs/plans/37-destek-modulu.md; spec
// §4.1, §6): okul tarafı destek katmanı. Okuma kendi org'una RLS-SELECT
// (support_tickets_select / support_messages_select — org.settings), yazma
// DEFINER RPC'lerle DOĞRUDAN `supabase.rpc` (createSubscriptionRequest emsali;
// abonelik kapısı YOK — süresi bitmiş okul da destek açabilir). Ek yükleme/
// görüntüleme AYRI dosyada (attachment-api.ts — EF katmanı).
//
// attachment_path istemciye DÖNMEZ (yalnız hasAttachment türetilir) — imzalı
// URL tek yol: manage-support sign-view.

export type SupportFiltre = 'acik' | 'closed' | 'tumu';

export interface SupportTicketRow {
  id: string;
  category: SupportCategory;
  priority: SupportPriority;
  title: string;
  status: SupportStatus;
  lastMessageAt: string;
  schoolLastReadAt: string | null;
  createdAt: string;
  hasAttachment: boolean;
}

export interface SupportMessageRow {
  id: string;
  senderSide: SupportSide;
  body: string;
  createdAt: string;
}

export interface SupportTicketDetail extends SupportTicketRow {
  closedAt: string | null;
  closedBySide: SupportSide | null;
  attachmentContentType: string | null;
  attachmentSize: number | null;
  messages: SupportMessageRow[];
}

export const supportKeys = {
  // Kök prefix — TanStack `exact:false` invalidate tüm alt anahtarları kapsar
  // (platformAdminKeys.root() kalıbı).
  root: (orgId: string) => ['support', orgId] as const,
  list: (orgId: string, filtre: SupportFiltre) => ['support', orgId, 'list', filtre] as const,
  detail: (orgId: string, ticketId: string) => ['support', orgId, 'detail', ticketId] as const,
};

interface TicketQueryRow {
  id: string;
  category: SupportCategory;
  priority: SupportPriority;
  title: string;
  status: SupportStatus;
  last_message_at: string;
  school_last_read_at: string | null;
  created_at: string;
  attachment_path: string | null;
  attachment_content_type: string | null;
  attachment_size: number | null;
  closed_at: string | null;
  closed_by_side: SupportSide | null;
}

const TICKET_SELECT =
  'id,category,priority,title,status,last_message_at,school_last_read_at,created_at,attachment_path,attachment_content_type,attachment_size,closed_at,closed_by_side';

function toRow(row: TicketQueryRow): SupportTicketRow {
  return {
    id: row.id,
    category: row.category,
    priority: row.priority,
    title: row.title,
    status: row.status,
    lastMessageAt: row.last_message_at,
    schoolLastReadAt: row.school_last_read_at,
    createdAt: row.created_at,
    hasAttachment: row.attachment_path !== null,
  };
}

// RLS zaten org daraltması taşır; istemci yine de organization_id ile
// filtreler (fetchSubscriptionRequests İLE AYNI savunma derinliği). En yeni
// mesaj önce — okul son hareketi görmek ister (panel kuyruğu RPC sırası FARKLI).
export async function fetchSupportTickets(orgId: string, filtre: SupportFiltre): Promise<SupportTicketRow[]> {
  let query = supabase.from('support_tickets').select(TICKET_SELECT).eq('organization_id', orgId);
  if (filtre === 'acik') query = query.in('status', ['open', 'answered']);
  if (filtre === 'closed') query = query.eq('status', 'closed');
  const { data, error } = await query.order('last_message_at', { ascending: false });
  if (error) throw new Error(error.message);
  return (data as TicketQueryRow[]).map(toRow);
}

interface MessageQueryRow {
  id: string;
  sender_side: SupportSide;
  body: string;
  created_at: string;
}

export async function fetchSupportTicket(orgId: string, ticketId: string): Promise<SupportTicketDetail> {
  const { data: ticket, error: ticketError } = await supabase
    .from('support_tickets')
    .select(TICKET_SELECT)
    .eq('organization_id', orgId)
    .eq('id', ticketId)
    .maybeSingle();
  if (ticketError) throw new Error(ticketError.message);
  if (!ticket) throw new Error('bulunamadi');
  const row = ticket as TicketQueryRow;

  const { data: messages, error: messagesError } = await supabase
    .from('support_messages')
    .select('id,sender_side,body,created_at')
    .eq('organization_id', orgId)
    .eq('ticket_id', ticketId)
    .order('created_at', { ascending: true });
  if (messagesError) throw new Error(messagesError.message);

  return {
    ...toRow(row),
    closedAt: row.closed_at,
    closedBySide: row.closed_by_side,
    attachmentContentType: row.attachment_content_type,
    attachmentSize: row.attachment_size,
    messages: (messages as MessageQueryRow[]).map((m) => ({
      id: m.id,
      senderSide: m.sender_side,
      body: m.body,
      createdAt: m.created_at,
    })),
  };
}

export interface OpenSupportTicketInput {
  organizationId: string;
  category: SupportCategory;
  priority: SupportPriority;
  title: string;
  body: string;
}

// open_support_ticket (20260828160000) — hata literalleri yetkisiz/gecersiz_girdi/
// limit_asildi (mapSupportError çevirir). Dönüş: yeni talep id'si (ek yükleme +
// detaya yönlendirme bunu kullanır).
export async function openSupportTicket(input: OpenSupportTicketInput): Promise<string> {
  const { data, error } = await supabase.rpc('open_support_ticket', {
    p_organization_id: input.organizationId,
    p_category: input.category,
    p_priority: input.priority,
    p_title: input.title,
    p_body: input.body,
  });
  if (error) throw new Error(error.message);
  return data as string;
}

export async function replySupportTicket(ticketId: string, body: string): Promise<string> {
  const { data, error } = await supabase.rpc('reply_support_ticket', { p_ticket_id: ticketId, p_body: body });
  if (error) throw new Error(error.message);
  return data as string;
}

export async function closeSupportTicket(ticketId: string): Promise<void> {
  const { error } = await supabase.rpc('close_support_ticket', { p_ticket_id: ticketId });
  if (error) throw new Error(error.message);
}

export async function markSupportTicketRead(ticketId: string): Promise<void> {
  const { error } = await supabase.rpc('mark_support_ticket_read', { p_ticket_id: ticketId });
  if (error) throw new Error(error.message);
}
```

`apps/web/src/features/support/attachment-api.ts`:

```ts
import { SUPPORT_ATTACHMENT_MAX_BYTES, SUPPORT_ATTACHMENT_TYPES } from '@shared/support';
import { supabase } from '../../lib/supabase';
import { edgeErrorCode } from '../shared/edge-error';

// features/support/attachment-api.ts — G37 Task 6: manage-support EF katmanı
// (Task 4 sözleşmesi). bulletins/api.ts:yukleBultenFotografi'nin 3 adımlı
// kalıbı: request-upload → uploadToSignedUrl → finalize. Okul (Task 6/7) ve
// panel (Task 9 — yalnız fetchSupportAttachmentUrl) ORTAK kullanır; yaprak
// modül (messages/react-query import etmez).
const BUCKET = 'support-attachments';

interface RequestUploadResponse {
  path: string;
  token: string;
  upload_sig: string;
}

export function destekEkiGecerliMi(dosya: File): boolean {
  return (SUPPORT_ATTACHMENT_TYPES as readonly string[]).includes(dosya.type) && dosya.size <= SUPPORT_ATTACHMENT_MAX_BYTES;
}

export async function yukleDestekEki(ticketId: string, dosya: File): Promise<void> {
  // İstemci ön-kontrolü — EF zaten AYNI beyaz listeyle reddeder; burada
  // bilinmeyen tür/aşırı boyut için hiç ağ turu atılmaz.
  if (!destekEkiGecerliMi(dosya)) throw new Error('gecersiz_girdi');

  const { data: reqData, error: reqError } = await supabase.functions.invoke('manage-support', {
    body: { action: 'request-upload', ticket_id: ticketId, content_type: dosya.type, size_bytes: dosya.size },
  });
  if (reqError) throw new Error(await edgeErrorCode(reqError));
  const { path, token, upload_sig: uploadSig } = reqData as RequestUploadResponse;

  // EF createSignedUploadUrl'i `upsert: true` ile üretir (yarım kalmış önceki
  // denemenin yetim nesnesi aynı sabit yolu tutabilir) — istemci de aynı
  // bayrağı taşır.
  const { error: uploadError } = await supabase.storage
    .from(BUCKET)
    .uploadToSignedUrl(path, token, dosya, { upsert: true });
  if (uploadError) throw new Error(uploadError.message || 'bilinmeyen');

  const { error: finError } = await supabase.functions.invoke('manage-support', {
    body: { action: 'finalize', path, upload_sig: uploadSig },
  });
  if (finError) throw new Error(await edgeErrorCode(finError));
}

export async function fetchSupportAttachmentUrl(ticketId: string): Promise<string> {
  const { data, error } = await supabase.functions.invoke('manage-support', {
    body: { action: 'sign-view', ticket_id: ticketId },
  });
  if (error) throw new Error(await edgeErrorCode(error));
  return (data as { url: string }).url;
}
```

`apps/web/src/features/support/messages.ts`:

```ts
// features/support/messages.ts — §10.7: destek modülünün okul tarafı
// metinleri (routes/settings/support.tsx + support-detail.tsx + components/
// yeni-talep-dialog.tsx). Panel tarafı features/platform-admin/messages.ts
// `destek` sözlüğünü kullanır — çapraz ithal YOK.
import type { SupportCategory, SupportPriority, SupportStatus } from '@shared/support';

export const SUPPORT_METIN = {
  baslik: 'Destek talepleri',
  aciklama: 'Sorun, istek, şikayet ya da soruların için bize buradan ulaş; yanıt gelince zilden haber alırsın.',
  yeniTalep: 'Yeni destek talebi',
  filtre: { acik: 'Açık', closed: 'Kapalı', tumu: 'Tümü' },
  kategoriEtiketi: {
    problem: 'Sorun',
    request: 'İstek',
    complaint: 'Şikayet',
    question: 'Soru',
  } satisfies Record<SupportCategory, string>,
  oncelikEtiketi: {
    low: 'Düşük',
    normal: 'Normal',
    high: 'Yüksek',
  } satisfies Record<SupportPriority, string>,
  durumEtiketi: {
    open: 'Açık',
    answered: 'Yanıt geldi',
    closed: 'Kapalı',
  } satisfies Record<SupportStatus, string>,
  okunmamis: 'Okunmamış yanıt',
  ekVar: 'Görsel ekli',
  liste: {
    bos: 'Henüz destek talebin yok — sorun, istek ya da şikayetini buradan ilet.',
    bosFiltre: 'Bu filtrede talep yok.',
    hata: 'Destek talepleri yüklenemedi.',
    tekrarDene: 'Tekrar dene',
  },
  yetkisiz: {
    baslik: 'Bu sayfayı görme yetkin yok',
    aciklama: 'Destek taleplerini yalnızca kurucu ve yöneticiler görüntüleyebilir.',
  },
  dialog: {
    baslik: 'Yeni destek talebi',
    aciklama: 'Talebin ekibimize iletilir; yanıt geldiğinde zilden haber alırsın.',
    alanlar: {
      kategori: { etiket: 'Konu türü' },
      oncelik: { etiket: 'Öncelik' },
      baslik: { etiket: 'Başlık' },
      aciklama: { etiket: 'Açıklama' },
      ek: {
        etiket: 'Görsel ekle (isteğe bağlı)',
        kural: 'PNG ya da JPG, en fazla 2 MB.',
        secildi: (ad: string) => `Seçilen görsel: ${ad}`,
        kaldir: 'Görseli kaldır',
      },
    },
    gonder: 'Talebi gönder',
    basarili: 'Talebin alındı.',
    ekYuklenemedi: 'Talep açıldı ama görsel yüklenemedi — talep detayından tekrar deneyebilirsin.',
  },
  detay: {
    geriDon: 'Destek taleplerine dön',
    acilis: 'Açılış',
    kapat: 'Talebi kapat',
    kapatOnay: {
      baslik: 'Talebi kapat',
      aciklama: 'Kapatılan talebe yeni mesaj yazılamaz; gerekirse yeni bir talep açabilirsin. Emin misin?',
      onayla: 'Kapat',
    },
    basariliKapatildi: 'Talep kapatıldı.',
    kapaliNot: 'Bu talep kapatıldı — gerekirse yeni bir talep açabilirsin.',
    yazisma: { baslik: 'Yazışma', siz: 'Siz', karsi: 'Destek ekibi' },
    yanit: { etiket: 'Yanıt', gonder: 'Gönder', basarili: 'Yanıtın gönderildi.' },
    ek: {
      baslik: 'Ekli görsel',
      goruntule: 'Görseli yeni sekmede aç',
      yuklenemedi: 'Görsel yüklenemedi.',
      yukle: 'Görsel ekle',
      yuklendi: 'Görsel eklendi.',
    },
    hata: { baslik: 'Talep yüklenemedi', aciklama: 'Bağlantıda bir sorun oldu.', tekrarDene: 'Tekrar dene' },
  },
  hatalar: {
    limit_asildi: 'En fazla 20 açık talebin olabilir; önce birini kapat.',
    gecersiz_durum: 'Bu talep kapatılmış; artık değişiklik yapılamaz.',
    yetkisiz: 'Bu işlem için yetkin yok.',
    gecersiz_girdi: 'Girdiğin bilgileri kontrol et — görsel PNG ya da JPG ve en fazla 2 MB olmalı.',
    bulunamadi: 'Talep bulunamadı.',
    genel: 'Bir şeyler ters gitti. Lütfen tekrar dene.',
  },
} as const;

// mapTalepError kalıbı (`includes`, tam eşleşme DEĞİL) — RPC + EF literalleri.
export function mapSupportError(error: unknown): string {
  if (error instanceof Error) {
    if (error.message.includes('limit_asildi')) return SUPPORT_METIN.hatalar.limit_asildi;
    if (error.message.includes('gecersiz_durum')) return SUPPORT_METIN.hatalar.gecersiz_durum;
    if (error.message.includes('yetkisiz')) return SUPPORT_METIN.hatalar.yetkisiz;
    if (error.message.includes('gecersiz_girdi')) return SUPPORT_METIN.hatalar.gecersiz_girdi;
    if (error.message.includes('bulunamadi')) return SUPPORT_METIN.hatalar.bulunamadi;
  }
  return SUPPORT_METIN.hatalar.genel;
}
```

- [ ] **Step 3: Yeni talep diyaloğu**

`apps/web/src/features/support/components/yeni-talep-dialog.tsx`:

```tsx
import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { SUPPORT_CATEGORIES, SUPPORT_PRIORITIES, SUPPORT_TITLE_MAX, SUPPORT_BODY_MAX, SUPPORT_ATTACHMENT_TYPES, type SupportCategory, type SupportPriority } from '@shared/support';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '../../../components/ui/dialog';
import { Label } from '../../../components/ui/label';
import { Input } from '../../../components/ui/input';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '../../../components/ui/select';
import { Textarea } from '../../../components/ui/textarea';
import { Button } from '../../../components/ui/button';
import { FileTrigger } from '../../../components/ui/file-trigger';
import { toast } from '../../../components/ui/toast';
import { supportKeys, openSupportTicket } from '../api';
import { yukleDestekEki, destekEkiGecerliMi } from '../attachment-api';
import { SUPPORT_METIN, mapSupportError } from '../messages';

// features/support/components/yeni-talep-dialog.tsx — G37 Task 6 (spec §6):
// talep-olustur-dialog.tsx kalıbı (düz useState, RHF yok). Ek akışı: talep
// ÖNCE açılır (open_support_ticket), ek SONRA yüklenir (request-upload →
// PUT → finalize); ek adımı düşerse talep AÇIK KALIR — kullanıcı uyarılır
// ve detaydan tekrar deneyebilir (spec §6: "talep açık kalır").

export interface YeniTalepDialogProps {
  open: boolean;
  orgId: string;
  onOpenChange: (open: boolean) => void;
  /** Talep oluşturuldu (ek yüklenmiş ya da yüklenememiş olabilir). */
  onOlusturuldu: (ticketId: string) => void;
}

export function YeniTalepDialog({ open, orgId, onOpenChange, onOlusturuldu }: YeniTalepDialogProps) {
  const queryClient = useQueryClient();
  const { dialog } = SUPPORT_METIN;

  const [kategori, setKategori] = useState<SupportCategory | undefined>(undefined);
  const [oncelik, setOncelik] = useState<SupportPriority>('normal');
  const [baslik, setBaslik] = useState('');
  const [aciklama, setAciklama] = useState('');
  const [dosya, setDosya] = useState<File | null>(null);

  const sifirla = () => {
    setKategori(undefined);
    setOncelik('normal');
    setBaslik('');
    setAciklama('');
    setDosya(null);
  };

  const mutation = useMutation({
    mutationFn: async (): Promise<{ id: string; ekHatasi: boolean }> => {
      const id = await openSupportTicket({
        organizationId: orgId,
        category: kategori as SupportCategory,
        priority: oncelik,
        title: baslik.trim(),
        body: aciklama.trim(),
      });
      if (!dosya) return { id, ekHatasi: false };
      try {
        await yukleDestekEki(id, dosya);
        return { id, ekHatasi: false };
      } catch {
        return { id, ekHatasi: true };
      }
    },
    onSuccess: ({ id, ekHatasi }) => {
      if (ekHatasi) toast.error(dialog.ekYuklenemedi);
      else toast.success(dialog.basarili);
      void queryClient.invalidateQueries({ queryKey: supportKeys.root(orgId) });
      sifirla();
      onOpenChange(false);
      onOlusturuldu(id);
    },
    onError: (error) => toast.error(mapSupportError(error)),
  });

  const dosyaSec = (secilen: File) => {
    if (!destekEkiGecerliMi(secilen)) {
      toast.error(SUPPORT_METIN.hatalar.gecersiz_girdi);
      return;
    }
    setDosya(secilen);
  };

  const gonderKapali = !kategori || !baslik.trim() || !aciklama.trim();

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          sifirla();
          onOpenChange(false);
        }
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{dialog.baslik}</DialogTitle>
          <DialogDescription>{dialog.aciklama}</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="destek-kategori">{dialog.alanlar.kategori.etiket}</Label>
            <Select value={kategori} onValueChange={(value) => setKategori(value as SupportCategory)}>
              <SelectTrigger id="destek-kategori">
                <SelectValue placeholder={dialog.alanlar.kategori.etiket} />
              </SelectTrigger>
              <SelectContent>
                {SUPPORT_CATEGORIES.map((k) => (
                  <SelectItem key={k} value={k}>
                    {SUPPORT_METIN.kategoriEtiketi[k]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="destek-oncelik">{dialog.alanlar.oncelik.etiket}</Label>
            <Select value={oncelik} onValueChange={(value) => setOncelik(value as SupportPriority)}>
              <SelectTrigger id="destek-oncelik">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {SUPPORT_PRIORITIES.map((p) => (
                  <SelectItem key={p} value={p}>
                    {SUPPORT_METIN.oncelikEtiketi[p]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="destek-baslik">{dialog.alanlar.baslik.etiket}</Label>
            <Input id="destek-baslik" maxLength={SUPPORT_TITLE_MAX} value={baslik} onChange={(e) => setBaslik(e.target.value)} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="destek-aciklama">{dialog.alanlar.aciklama.etiket}</Label>
            <Textarea
              id="destek-aciklama"
              maxLength={SUPPORT_BODY_MAX}
              value={aciklama}
              onChange={(e) => setAciklama(e.target.value)}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="text-caption font-semibold text-natural-text">{dialog.alanlar.ek.etiket}</span>
            <p className="text-caption text-natural-text-muted">{dialog.alanlar.ek.kural}</p>
            {dosya ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-caption text-natural-text-secondary">{dialog.alanlar.ek.secildi(dosya.name)}</span>
                <Button type="button" variant="ghost" size="sm" onClick={() => setDosya(null)}>
                  {dialog.alanlar.ek.kaldir}
                </Button>
              </div>
            ) : (
              <div>
                <FileTrigger variant="secondary" size="sm" accept={SUPPORT_ATTACHMENT_TYPES.join(',')} onFileSelect={dosyaSec}>
                  {dialog.alanlar.ek.etiket}
                </FileTrigger>
              </div>
            )}
          </div>
        </div>
        <DialogFooter>
          <Button type="button" disabled={gonderKapali} loading={mutation.isPending} onClick={() => mutation.mutate()}>
            {dialog.gonder}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
```

- [ ] **Step 4: Liste ekranı**

`apps/web/src/routes/settings/support.tsx`:

```tsx
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { Paperclip } from 'lucide-react';
import type { SupportStatus } from '@shared/support';
import { Badge, type BadgeTone } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import { Card, CardHeader, CardTitle, CardContent } from '../../components/ui/card';
import { EmptyState } from '../../components/ui/empty-state';
import { Skeleton } from '../../components/ui/skeleton';
import { Tabs, TabsList, TabsTrigger } from '../../components/ui/tabs';
import { UnauthorizedState } from '../../components/ui/unauthorized-state';
import { SettingsShell } from '../../features/settings/components/settings-shell';
import { YeniTalepDialog } from '../../features/support/components/yeni-talep-dialog';
import { supportKeys, fetchSupportTickets, type SupportFiltre, type SupportTicketRow } from '../../features/support/api';
import { SUPPORT_METIN } from '../../features/support/messages';
import { formatDestekZamani } from '../../features/support/zaman';
import { useOrganization } from '../../hooks/use-organization';
import { usePermission } from '../../hooks/use-permission';

// routes/settings/support.tsx — G37 Task 6 (docs/plans/37-destek-modulu.md,
// spec §6): destek talepleri listesi. settings/subscription.tsx kalıbı: yalnız
// org.settings (owner+admin — K1); yetkisizde sorgu HİÇ atılmaz; SettingsShell
// tek h1'i taşır (PageHeader BURADA KULLANILMAZ — h1-parite). guards.tsx'in
// SUBSCRIPTION_EXEMPT listesi bu rotayı RequireActiveSubscription DIŞINDA
// tutar (süresi bitmiş okul destek açabilir — open_support_ticket ÜÇ KAPI'sız).
//
// Okunmamış işareti: status='answered' VE last_message_at > school_last_read_at
// (get_pending_counts.destek_yaniti ile AYNI ifade — istemci aynası).
// Tabs aria-controls tek liste paneline bağlı (AP2 borcu kalıbı).

const DURUM_TONE: Record<SupportStatus, BadgeTone> = {
  open: 'info',
  answered: 'warning',
  closed: 'neutral',
};
const LISTE_ID = 'destek-liste';
const M = SUPPORT_METIN;

export function okunmamisMi(t: SupportTicketRow): boolean {
  if (t.status !== 'answered') return false;
  if (t.schoolLastReadAt === null) return true;
  return new Date(t.lastMessageAt).getTime() > new Date(t.schoolLastReadAt).getTime();
}

export default function SupportSettingsPage() {
  const { organization } = useOrganization();
  const { can } = usePermission();
  const navigate = useNavigate();
  const yetkili = can('org.settings');
  const orgId = organization?.organizationId;

  const [filtre, setFiltre] = useState<SupportFiltre>('acik');
  const [dialogAcik, setDialogAcik] = useState(false);

  const listQuery = useQuery({
    queryKey: supportKeys.list(orgId ?? 'yok', filtre),
    queryFn: () => fetchSupportTickets(orgId as string, filtre),
    enabled: yetkili && Boolean(orgId),
  });

  if (!yetkili) {
    return (
      <SettingsShell>
        <UnauthorizedState title={M.yetkisiz.baslik} description={M.yetkisiz.aciklama} />
      </SettingsShell>
    );
  }

  const liste = listQuery.data ?? [];

  return (
    <SettingsShell>
      <Card id="ayar-destek" className="scroll-mt-24">
        <CardHeader className="flex-row items-start justify-between gap-3">
          <div>
            <CardTitle className="font-display font-bold">{M.baslik}</CardTitle>
            <p className="mt-1 text-caption text-natural-text-muted">{M.aciklama}</p>
          </div>
          <Button onClick={() => setDialogAcik(true)}>{M.yeniTalep}</Button>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <Tabs value={filtre} onValueChange={(value) => setFiltre(value as SupportFiltre)}>
            <TabsList>
              <TabsTrigger value="acik" aria-controls={LISTE_ID}>{M.filtre.acik}</TabsTrigger>
              <TabsTrigger value="closed" aria-controls={LISTE_ID}>{M.filtre.closed}</TabsTrigger>
              <TabsTrigger value="tumu" aria-controls={LISTE_ID}>{M.filtre.tumu}</TabsTrigger>
            </TabsList>
          </Tabs>
          <div id={LISTE_ID} role="tabpanel">
            {listQuery.isPending ? (
              <div className="flex flex-col gap-2">
                <Skeleton className="h-16 w-full" />
                <Skeleton className="h-16 w-full" />
              </div>
            ) : listQuery.isError ? (
              <EmptyState
                title={M.liste.hata}
                action={<Button onClick={() => void listQuery.refetch()}>{M.liste.tekrarDene}</Button>}
              />
            ) : liste.length === 0 ? (
              <EmptyState title={filtre === 'acik' ? M.liste.bos : M.liste.bosFiltre} />
            ) : (
              <ul className="flex flex-col gap-2">
                {liste.map((t) => (
                  <li key={t.id}>
                    <Link
                      to={`/settings/support/${t.id}`}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-natural-border-subtle p-3 transition-colors hover:bg-natural-cream focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-natural-accent"
                    >
                      <div className="min-w-0">
                        <p className="flex items-center gap-2 text-body font-semibold text-natural-text">
                          {okunmamisMi(t) ? (
                            <>
                              <span aria-hidden className="inline-block size-2 shrink-0 rounded-full bg-semantic-warning" />
                              <span className="sr-only">{M.okunmamis}</span>
                            </>
                          ) : null}
                          <span>{t.title}</span>
                          {t.hasAttachment ? (
                            <>
                              <Paperclip aria-hidden className="size-4 shrink-0 text-natural-text-muted" />
                              <span className="sr-only">{M.ekVar}</span>
                            </>
                          ) : null}
                        </p>
                        <p className="mt-1 flex flex-wrap items-center gap-2 text-caption text-natural-text-muted">
                          <span className="rounded-full bg-accent-purple-bg px-2 py-0.5 font-semibold text-accent-purple">
                            {M.kategoriEtiketi[t.category]}
                          </span>
                          <span>{M.oncelikEtiketi[t.priority]}</span>
                          <span>{formatDestekZamani(t.lastMessageAt)}</span>
                        </p>
                      </div>
                      <Badge tone={DURUM_TONE[t.status]}>{M.durumEtiketi[t.status]}</Badge>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </CardContent>
      </Card>

      <YeniTalepDialog
        open={dialogAcik}
        orgId={orgId as string}
        onOpenChange={setDialogAcik}
        onOlusturuldu={(ticketId) => void navigate(`/settings/support/${ticketId}`)}
      />
    </SettingsShell>
  );
}
```

- [ ] **Step 5: guards / sekme / dizin / router**

`apps/web/src/routes/guards.tsx`: `SUBSCRIPTION_EXEMPT_PATHS` dizisine `'/settings/privacy',`
satırından sonra `'/settings/support',`; dizinin altına:
```ts
// G37 Task 6 — /settings/support/:id (destek talebi detayı): dinamik segment
// tam-eşleşme listesine giremez; ÖNEK eşleşmesi. Gerekçe /settings/support
// ile AYNI (open/reply RPC'leri ÜÇ KAPI'sız — süresi bitmiş okul destek yazabilir).
const SUBSCRIPTION_EXEMPT_PREFIXES = ['/settings/support/'];

function abonelikMuafMi(pathname: string): boolean {
  return SUBSCRIPTION_EXEMPT_PATHS.includes(pathname) || SUBSCRIPTION_EXEMPT_PREFIXES.some((onek) => pathname.startsWith(onek));
}
```
ve `if (SUBSCRIPTION_EXEMPT_PATHS.includes(location.pathname)) return <Outlet />;` →
`if (abonelikMuafMi(location.pathname)) return <Outlet />;`. Dosya başı yorumuna (satır 96-110 bloğu) bir cümle: `/settings/support(/:id)` G37 ile eklendi.

`apps/web/src/features/settings/messages.ts` `sekmeler`'e `devamsizlik` satırından sonra:
```ts
    // G37 Task 6 — Devamsızlık'tan SONRA, Ön Kayıt'tan ÖNCE (dört-dokunuş
    // senkron sırası: settings-tabs.tsx + ayar-dizini.ts + router.tsx).
    destek: 'Destek',
```

`apps/web/src/features/settings/components/settings-tabs.tsx`: `items` listesinde
`/settings/attendance-alerts` öğesinden SONRA, `/settings/prereg` öğesinden ÖNCE:
```tsx
    // G37 Task 6 — Devamsızlık'tan SONRA, Ön Kayıt'tan ÖNCE. İzin `org.settings`
    // (K1 owner+admin — "ölü sekme kalmaz"). `end: false`: /settings/support/:id
    // detayında da bu sekme aktif kalsın (NavLink varsayılanı `end`).
    ...(can('org.settings')
      ? [{ to: '/settings/support', label: SETTINGS_METIN.sekmeler.destek, end: false }]
      : []),
```
`items` tipine `end?: boolean` (dizi elemanı `{ to: string; label: string; end?: boolean }` — mevcut
öğeler değişmez) ve `NavLink`'te `end` → `end={item.end ?? true}`.

`apps/web/src/features/settings/ayar-dizini.ts`: `// 8 · Abonelik` yorumundan ÖNCE:
```ts
  // 7b · Destek (G37 Task 6) — Devamsızlık'tan sonra, Abonelik'ten önce.
  {
    cipa: 'ayar-destek',
    rota: '/settings/support',
    sekme: S.sekmeler.destek,
    izin: 'org.settings',
    ad: 'Destek talebi',
    // features/support/messages.ts SUPPORT_METIN.aciklama İLE elle senkron.
    aciklama: 'Sorun, istek, şikayet ya da soruların için bize buradan ulaş; yanıt gelince zilden haber alırsın.',
  },
```

`apps/web/src/routes/router.tsx`: `const PreregSettingsPage = lazy(...)` satırından sonra
`const SupportSettingsPage = lazy(() => import('./settings/support'));`; `/settings/prereg`
rotasından sonra:
```tsx
                              // G37 Task 6 — Ayarlar > Destek (org.settings), /settings/prereg'in
                              // HEMEN ARDINA; guards.tsx SUBSCRIPTION_EXEMPT listesinde (süresi
                              // bitmiş okul destek açabilir). /settings/support/:id Task 7'de.
                              { path: '/settings/support', element: suspended(<SupportSettingsPage />) },
```

- [ ] **Step 6: Testler GREEN + bekçiler**

Run (apps/web): `npm run test -- --run tests/routes/settings-support.test.tsx tests/routes/guards.test.tsx tests/routes/settings-bulletins.test.tsx tests/routes/settings-profile.test.tsx tests/features/kart-basligi-paritesi.test.ts tests/h1-parite-guard.test.ts tests/design-guard.test.ts tests/turkce-yerel-guard.test.ts` → PASS; `npx tsc --noEmit -p tsconfig.json` temiz.

- [ ] **Step 7: Commit**

```bash
git add apps/web/src/features/support apps/web/src/routes/settings/support.tsx apps/web/src/routes/guards.tsx apps/web/src/features/settings/components/settings-tabs.tsx apps/web/src/features/settings/messages.ts apps/web/src/features/settings/ayar-dizini.ts apps/web/src/routes/router.tsx apps/web/tests/routes/settings-support.test.tsx apps/web/tests/routes/guards.test.tsx
git commit -m "feat(destek): okul tarafi destek katmani, /settings/support listesi ve yeni talep diyalogu (G37 Task 6)"
```

---

### Task 7: Okul tarafı detay `/settings/support/:id` + paylaşılan yazışma/ek bileşenleri + zil `destek_yaniti`

**Files:**
- Create: `apps/web/src/features/support/components/yazisma-listesi.tsx`
- Create: `apps/web/src/features/support/components/ek-onizleme.tsx`
- Create: `apps/web/src/routes/settings/support-detail.tsx`
- Modify: `apps/web/src/routes/router.tsx` (lazy import + `/settings/support/:id`)
- Modify: `apps/web/src/features/notifications/api.ts` (`PendingCounts.destek_yaniti`, `notificationKeys.pendingRoot`)
- Modify: `apps/web/src/components/layout/messages.ts` (`bildirim.satir.destekYaniti`)
- Modify: `apps/web/src/components/layout/notification-bell.tsx` (owner/admin satırı)
- Modify: `apps/web/tests/features/kart-basligi-paritesi.test.ts:38-61` (glob'a `/src/features/support/components/*.tsx`)
- Create: `apps/web/tests/routes/settings-support-detail.test.tsx`
- Modify: `apps/web/tests/ui/kabuk-bildirim.test.tsx` (yeni satır testi)

**Interfaces:**
- Consumes: Task 6 katmanı (`fetchSupportTicket`, `replySupportTicket`, `closeSupportTicket`, `markSupportTicketRead`, `yukleDestekEki`, `fetchSupportAttachmentUrl`, `supportKeys`, `SUPPORT_METIN`, `mapSupportError`, `formatDestekZamani`).
- Produces (Task 9 AYNEN kullanır):
  - `YazismaListesi({ mesajlar, benimTarafim, etiketler: { siz, karsi } })`
  - `EkOnizleme({ ticketId, etiketler: { baslik, goruntule, yuklenemedi } })`
  - `notificationKeys.pendingRoot(orgId) = ['org', orgId, 'pending-counts']`
  - Zil satırı `destek_yaniti` → `/settings/support`; rota `/settings/support/:id`.

- [ ] **Step 1: Testler (RED)**

`apps/web/tests/routes/settings-support-detail.test.tsx`:

```tsx
// apps/web/tests/routes/settings-support-detail.test.tsx — /settings/support/:id (G37 Task 7).
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import type { OrganizationContextValue, Membership } from '../../src/hooks/use-organization';
import type { SupportTicketDetail } from '../../src/features/support/api';

vi.mock('../../src/hooks/use-organization', () => ({ useOrganization: vi.fn() }));
vi.mock('../../src/features/support/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/support/api')>();
  return {
    ...actual,
    fetchSupportTicket: vi.fn(),
    replySupportTicket: vi.fn(),
    closeSupportTicket: vi.fn(),
    markSupportTicketRead: vi.fn(),
  };
});
vi.mock('../../src/features/support/attachment-api', () => ({
  yukleDestekEki: vi.fn(),
  fetchSupportAttachmentUrl: vi.fn(),
  destekEkiGecerliMi: (dosya: File) => dosya.size <= 2 * 1024 * 1024,
}));

import { useOrganization } from '../../src/hooks/use-organization';
import {
  fetchSupportTicket,
  replySupportTicket,
  closeSupportTicket,
  markSupportTicketRead,
} from '../../src/features/support/api';
import { yukleDestekEki, fetchSupportAttachmentUrl } from '../../src/features/support/attachment-api';
import { createQueryClient } from '../../src/lib/query';
import { Toaster } from '../../src/components/ui/toast';
import { SUPPORT_METIN } from '../../src/features/support/messages';
import SupportDetailSettingsPage from '../../src/routes/settings/support-detail';

const mockedUseOrganization = vi.mocked(useOrganization);
const mockedFetch = vi.mocked(fetchSupportTicket);
const mockedReply = vi.mocked(replySupportTicket);
const mockedClose = vi.mocked(closeSupportTicket);
const mockedRead = vi.mocked(markSupportTicketRead);
const mockedYukle = vi.mocked(yukleDestekEki);
const mockedSign = vi.mocked(fetchSupportAttachmentUrl);
const D = SUPPORT_METIN.detay;

function membership(role: Membership['role']): Membership {
  return { organizationId: 'org-1', role, organization: { id: 'org-1', name: 'Yıldız Anaokulu', logoUrl: null } };
}
function orgValue(role: Membership['role'] = 'owner'): OrganizationContextValue {
  const uye = membership(role);
  return { status: 'ready', memberships: [uye], organization: uye, setActiveOrganization: vi.fn(), refetch: vi.fn() };
}

function detay(overrides: Partial<SupportTicketDetail> = {}): SupportTicketDetail {
  return {
    id: 'tk-1',
    category: 'problem',
    priority: 'normal',
    title: 'Yoklama ekranı açılmıyor',
    status: 'answered',
    lastMessageAt: '2026-08-25T09:30:00Z',
    schoolLastReadAt: null,
    createdAt: '2026-08-25T09:00:00Z',
    hasAttachment: false,
    closedAt: null,
    closedBySide: null,
    attachmentContentType: null,
    attachmentSize: null,
    messages: [
      { id: 'm-1', senderSide: 'school', body: 'Sabah 9 gibi yoklama sayfası boş kalıyor.', createdAt: '2026-08-25T09:00:00Z' },
      { id: 'm-2', senderSide: 'platform', body: 'İnceliyoruz, tarayıcı sürümünüzü paylaşır mısınız?', createdAt: '2026-08-25T09:30:00Z' },
    ],
    ...overrides,
  };
}

function renderPage() {
  const router = createMemoryRouter(
    [
      { path: '/settings/support/:id', element: <SupportDetailSettingsPage /> },
      { path: '/settings/support', element: <div>Liste</div> },
    ],
    { initialEntries: ['/settings/support/tk-1'] },
  );
  return {
    router,
    ...render(
      <QueryClientProvider client={createQueryClient()}>
        <RouterProvider router={router} />
        <Toaster />
      </QueryClientProvider>,
    ),
  };
}

beforeEach(() => {
  vi.resetAllMocks();
  mockedUseOrganization.mockReturnValue(orgValue());
  mockedRead.mockResolvedValue(undefined);
});

describe('SupportDetailSettingsPage', () => {
  it('teacher: yetkisiz, sorgu ve okundu çağrısı HİÇ atılmaz', () => {
    mockedUseOrganization.mockReturnValue(orgValue('teacher'));
    renderPage();
    expect(screen.getByText(SUPPORT_METIN.yetkisiz.baslik)).toBeInTheDocument();
    expect(mockedFetch).not.toHaveBeenCalled();
    expect(mockedRead).not.toHaveBeenCalled();
  });

  it('hata: Tekrar dene görünür (bulunamadi → özel mesaj)', async () => {
    mockedFetch.mockRejectedValueOnce(new Error('bulunamadi'));
    renderPage();
    expect(await screen.findByRole('button', { name: D.hata.tekrarDene }, { timeout: 3000 })).toBeInTheDocument();
    expect(screen.getByText(SUPPORT_METIN.hatalar.bulunamadi)).toBeInTheDocument();
  });

  it('içerik: başlık + iki mesaj + "Siz"/"Destek ekibi" etiketleri; mount\'ta okundu işaretlenir', async () => {
    mockedFetch.mockResolvedValue(detay());
    renderPage();
    expect(await screen.findByText('Yoklama ekranı açılmıyor')).toBeInTheDocument();
    expect(screen.getByText('Sabah 9 gibi yoklama sayfası boş kalıyor.')).toBeInTheDocument();
    expect(screen.getByText('İnceliyoruz, tarayıcı sürümünüzü paylaşır mısınız?')).toBeInTheDocument();
    expect(screen.getByText(new RegExp(`^${D.yazisma.siz} `))).toBeInTheDocument();
    expect(screen.getByText(new RegExp(`^${D.yazisma.karsi} `))).toBeInTheDocument();
    await waitFor(() => expect(mockedRead).toHaveBeenCalledWith('tk-1'));
  });

  it('yanıt: boşken Gönder disabled; yazıp gönderince replySupportTicket çağrılır', async () => {
    mockedFetch.mockResolvedValue(detay());
    mockedReply.mockResolvedValue('m-3');
    const user = userEvent.setup();
    renderPage();
    const gonder = await screen.findByRole('button', { name: D.yanit.gonder });
    expect(gonder).toBeDisabled();
    await user.type(screen.getByLabelText(D.yanit.etiket), 'Chrome 128 kullanıyoruz.');
    await user.click(gonder);
    await waitFor(() => expect(mockedReply).toHaveBeenCalledWith('tk-1', 'Chrome 128 kullanıyoruz.'));
    await screen.findByText(D.yanit.basarili);
  });

  it('kapalı: yanıt kutusu ve Kapat/Görsel ekle YOK, kapalı notu VAR', async () => {
    mockedFetch.mockResolvedValue(detay({ status: 'closed', closedAt: '2026-08-25T10:00:00Z', closedBySide: 'platform' }));
    renderPage();
    await screen.findByText('Yoklama ekranı açılmıyor');
    expect(screen.queryByLabelText(D.yanit.etiket)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: D.kapat })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: D.ek.yukle })).not.toBeInTheDocument();
    expect(screen.getByText(D.kapaliNot)).toBeInTheDocument();
  });

  it('Kapat → ConfirmDialog → onay closeSupportTicket çağırır', async () => {
    mockedFetch.mockResolvedValue(detay());
    mockedClose.mockResolvedValue(undefined);
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole('button', { name: D.kapat }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: D.kapatOnay.onayla }));
    await waitFor(() => expect(mockedClose).toHaveBeenCalledWith('tk-1'));
    await screen.findByText(D.basariliKapatildi);
  });

  it('eksiz açık talepte "Görsel ekle" görünür; dosya seçilince yukleDestekEki çağrılır', async () => {
    mockedFetch.mockResolvedValue(detay());
    mockedYukle.mockResolvedValue(undefined);
    const user = userEvent.setup();
    const { container } = renderPage();
    await screen.findByRole('button', { name: D.ek.yukle });
    const dosya = new File([new Uint8Array([0xff, 0xd8, 0xff])], 'ekran.jpg', { type: 'image/jpeg' });
    await user.upload(container.querySelector('input[type="file"]') as HTMLInputElement, dosya);
    await waitFor(() => expect(mockedYukle).toHaveBeenCalledWith('tk-1', dosya));
    await screen.findByText(D.ek.yuklendi);
  });

  it('ekli talepte imzalı URL alınır, görsel render edilir, "Görsel ekle" YOK', async () => {
    mockedFetch.mockResolvedValue(detay({ hasAttachment: true, attachmentContentType: 'image/png', attachmentSize: 1234 }));
    mockedSign.mockResolvedValue('https://example.test/signed.png');
    renderPage();
    const img = await screen.findByRole('img', { name: D.ek.baslik });
    expect(img).toHaveAttribute('src', 'https://example.test/signed.png');
    expect(mockedSign).toHaveBeenCalledWith('tk-1');
    expect(screen.queryByRole('button', { name: D.ek.yukle })).not.toBeInTheDocument();
  });
});
```

`apps/web/tests/ui/kabuk-bildirim.test.tsx` — `teacher: "uyari" satırı ...` testinden SONRA ekle:

```tsx
  // G37 Task 7 — get_pending_counts'un owner/admin dalına eklenen
  // `destek_yaniti` anahtarı (20260828160000) → /settings/support.
  it('owner: "destek_yaniti" satırı /settings/support\'a gider', async () => {
    mockedUseOrganization.mockReturnValue(orgValue('owner'));
    mockedFetchPendingCounts.mockResolvedValue({ destek_yaniti: 2 });
    const user = userEvent.setup();
    const { router } = kurRouterla(<NotificationBell />, [
      { path: '/settings/support', element: <div>Destek Sayfası</div> },
    ]);

    await user.click(await screen.findByRole('button', { name: 'Bildirimler' }));
    const menu = await screen.findByRole('menu');
    await user.click(within(menu).getByText(LAYOUT_METIN.bildirim.satir.destekYaniti));

    expect(router.state.location.pathname).toBe('/settings/support');
    expect(screen.getByText('Destek Sayfası')).toBeInTheDocument();
  });
```

`apps/web/tests/features/kart-basligi-paritesi.test.ts` glob listesine
`'/src/features/summaries/components/*.tsx',` satırından sonra `'/src/features/support/components/*.tsx',`.

Run (apps/web): `npm run test -- --run tests/routes/settings-support-detail.test.tsx tests/ui/kabuk-bildirim.test.tsx` → FAIL.

- [ ] **Step 2: Paylaşılan bileşenler**

`apps/web/src/features/support/components/yazisma-listesi.tsx`:

```tsx
import type { SupportSide } from '@shared/support';
import { cn } from '../../../lib/cn';
import { formatDestekZamani } from '../zaman';

// features/support/components/yazisma-listesi.tsx — G37 Task 7: okul ve panel
// detaylarının ORTAK yazışma listesi. Renk gönderen TARAFA bağlı (platform =
// accent-purple kimlik pili dili, okul = natural-cream), hizalama BAKIŞ AÇISINA
// (benimTarafim sağda). Etiketler prop'la gelir — feature messages'ı ithal ETMEZ.
export interface YazismaMesaji {
  id: string;
  senderSide: SupportSide;
  body: string;
  createdAt: string;
}

export interface YazismaListesiProps {
  mesajlar: YazismaMesaji[];
  benimTarafim: SupportSide;
  etiketler: { siz: string; karsi: string };
}

const TARAF_SINIFI: Record<SupportSide, string> = {
  school: 'bg-natural-cream text-natural-text',
  platform: 'bg-accent-purple-bg text-accent-purple',
};

export function YazismaListesi({ mesajlar, benimTarafim, etiketler }: YazismaListesiProps) {
  return (
    <ol className="flex flex-col gap-3">
      {mesajlar.map((m) => {
        const benim = m.senderSide === benimTarafim;
        return (
          <li key={m.id} className={cn('flex flex-col gap-1', benim ? 'items-end' : 'items-start')}>
            <div className={cn('max-w-xl rounded-xl px-3 py-2', TARAF_SINIFI[m.senderSide])}>
              <p className="whitespace-pre-wrap text-body">{m.body}</p>
            </div>
            <span className="text-caption text-natural-text-muted">
              {benim ? etiketler.siz : etiketler.karsi} · {formatDestekZamani(m.createdAt)}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
```

`apps/web/src/features/support/components/ek-onizleme.tsx`:

```tsx
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '../../../components/ui/card';
import { Skeleton } from '../../../components/ui/skeleton';
import { fetchSupportAttachmentUrl } from '../attachment-api';

// features/support/components/ek-onizleme.tsx — G37 Task 7: imzalı URL (1 saat)
// ile görsel önizleme; okul ve panel detayları ORTAK kullanır. Etiketler
// prop'la gelir. staleTime 50 dk — imza 60 dk geçerli, süresi dolmadan tazelenir.
export const supportAttachmentKeys = {
  url: (ticketId: string) => ['support-attachment', ticketId] as const,
};

export interface EkOnizlemeProps {
  ticketId: string;
  etiketler: { baslik: string; goruntule: string; yuklenemedi: string };
}

export function EkOnizleme({ ticketId, etiketler }: EkOnizlemeProps) {
  const urlQuery = useQuery({
    queryKey: supportAttachmentKeys.url(ticketId),
    queryFn: () => fetchSupportAttachmentUrl(ticketId),
    staleTime: 50 * 60 * 1000,
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-display font-bold">{etiketler.baslik}</CardTitle>
      </CardHeader>
      <CardContent>
        {urlQuery.isPending ? (
          <Skeleton className="h-40 w-full rounded-xl" />
        ) : urlQuery.isError ? (
          <p className="text-body text-natural-text-secondary">{etiketler.yuklenemedi}</p>
        ) : (
          <a
            href={urlQuery.data}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={etiketler.goruntule}
            className="inline-block rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-natural-accent"
          >
            <img src={urlQuery.data} alt={etiketler.baslik} className="max-h-64 max-w-full rounded-xl object-contain" loading="lazy" />
          </a>
        )}
      </CardContent>
    </Card>
  );
}
```

- [ ] **Step 3: Zil**

`apps/web/src/features/notifications/api.ts`: `PendingCounts`'a `on_kayit?: number;`
satırından sonra:
```ts
  // G37 Task 7 — 20260828160000_g37_destek_okul_rpc.sql'in YALNIZ owner/admin
  // dalına eklediği anahtar (answered + okunmamış destek talebi sayısı).
  destek_yaniti?: number;
```
`notificationKeys`'e:
```ts
  // G37 Task 7 — mutasyon sonrası kök invalidate (konum segmentinden bağımsız).
  pendingRoot: (orgId: string) => ['org', orgId, 'pending-counts'] as const,
```

`apps/web/src/components/layout/messages.ts` `bildirim.satir`'a `onKayit` satırından sonra:
```ts
      // G37 Task 7 — get_pending_counts'un owner/admin dalına eklenen 'destek_yaniti'.
      destekYaniti: 'Destek yanıtı geldi',
```

`apps/web/src/components/layout/notification-bell.tsx` owner/admin dizisinde `on_kayit`
satırından sonra:
```ts
      // G37 Task 7 — destek yanıtı (answered + okunmamış); hedef liste ekranı.
      { anahtar: 'destek_yaniti', etiket: s.destekYaniti, href: '/settings/support' },
```

- [ ] **Step 4: Detay ekranı**

`apps/web/src/routes/settings/support-detail.tsx`:

```tsx
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { SUPPORT_ATTACHMENT_TYPES, SUPPORT_BODY_MAX, type SupportStatus } from '@shared/support';
import { Badge, type BadgeTone } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { ConfirmDialog } from '../../components/ui/confirm-dialog';
import { EmptyState } from '../../components/ui/empty-state';
import { FileTrigger } from '../../components/ui/file-trigger';
import { Label } from '../../components/ui/label';
import { Skeleton } from '../../components/ui/skeleton';
import { Textarea } from '../../components/ui/textarea';
import { toast } from '../../components/ui/toast';
import { UnauthorizedState } from '../../components/ui/unauthorized-state';
import { SettingsShell } from '../../features/settings/components/settings-shell';
import { notificationKeys } from '../../features/notifications/api';
import {
  supportKeys,
  fetchSupportTicket,
  replySupportTicket,
  closeSupportTicket,
  markSupportTicketRead,
} from '../../features/support/api';
import { yukleDestekEki, destekEkiGecerliMi } from '../../features/support/attachment-api';
import { YazismaListesi } from '../../features/support/components/yazisma-listesi';
import { EkOnizleme } from '../../features/support/components/ek-onizleme';
import { SUPPORT_METIN, mapSupportError } from '../../features/support/messages';
import { formatDestekZamani } from '../../features/support/zaman';
import { useOrganization } from '../../hooks/use-organization';
import { usePermission } from '../../hooks/use-permission';

// routes/settings/support-detail.tsx — G37 Task 7 (spec §6): destek talebi
// detayı. support.tsx İLE AYNI yetki/kabuk kalıbı (org.settings; SettingsShell
// tek h1 — başlık CardTitle). Okundu damgası mount'ta (mark_support_ticket_read)
// + zil kökü invalidate (destek_yaniti düşsün). Sorgu 30 sn'de bir tazelenir
// (Realtime YOK — bilinçli). Kapalı talepte yanıt kutusu, Kapat ve Görsel ekle
// gizli; ek yalnız eksiz+açık talepte yüklenir (K5 tek ek, silme yok).

const DURUM_TONE: Record<SupportStatus, BadgeTone> = {
  open: 'info',
  answered: 'warning',
  closed: 'neutral',
};
const M = SUPPORT_METIN;
const D = SUPPORT_METIN.detay;

export default function SupportDetailSettingsPage() {
  const { id } = useParams();
  const ticketId = id as string;
  const { organization } = useOrganization();
  const { can } = usePermission();
  const queryClient = useQueryClient();
  const yetkili = can('org.settings');
  const orgId = organization?.organizationId;
  const hazir = yetkili && Boolean(orgId);

  const [yanit, setYanit] = useState('');
  const [kapatAcik, setKapatAcik] = useState(false);

  const detayQuery = useQuery({
    queryKey: supportKeys.detail(orgId ?? 'yok', ticketId),
    queryFn: () => fetchSupportTicket(orgId as string, ticketId),
    enabled: hazir,
    refetchInterval: 30_000,
  });

  const tazele = () => {
    void queryClient.invalidateQueries({ queryKey: supportKeys.root(orgId as string) });
    void queryClient.invalidateQueries({ queryKey: notificationKeys.pendingRoot(orgId as string) });
  };

  const okunduMutation = useMutation({
    mutationFn: () => markSupportTicketRead(ticketId),
    onSuccess: tazele,
  });
  const { mutate: okunduIsaretle } = okunduMutation;
  useEffect(() => {
    if (hazir) okunduIsaretle();
  }, [hazir, ticketId, okunduIsaretle]);

  const yanitMutation = useMutation({
    mutationFn: () => replySupportTicket(ticketId, yanit.trim()),
    onSuccess: () => {
      toast.success(D.yanit.basarili);
      setYanit('');
      tazele();
    },
    onError: (error) => toast.error(mapSupportError(error)),
  });

  const kapatMutation = useMutation({
    mutationFn: () => closeSupportTicket(ticketId),
    onSuccess: () => {
      toast.success(D.basariliKapatildi);
      setKapatAcik(false);
      tazele();
    },
    onError: (error) => {
      toast.error(mapSupportError(error));
      setKapatAcik(false);
    },
  });

  const ekMutation = useMutation({
    mutationFn: (dosya: File) => yukleDestekEki(ticketId, dosya),
    onSuccess: () => {
      toast.success(D.ek.yuklendi);
      tazele();
    },
    onError: (error) => toast.error(mapSupportError(error)),
  });

  if (!yetkili) {
    return (
      <SettingsShell>
        <UnauthorizedState title={M.yetkisiz.baslik} description={M.yetkisiz.aciklama} />
      </SettingsShell>
    );
  }

  if (detayQuery.isPending) {
    return (
      <SettingsShell>
        <div className="flex max-w-3xl flex-col gap-3">
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      </SettingsShell>
    );
  }

  if (detayQuery.isError) {
    return (
      <SettingsShell>
        <EmptyState
          title={D.hata.baslik}
          description={mapSupportError(detayQuery.error)}
          action={<Button onClick={() => void detayQuery.refetch()}>{D.hata.tekrarDene}</Button>}
        />
      </SettingsShell>
    );
  }

  const detay = detayQuery.data;
  const kapali = detay.status === 'closed';

  return (
    <SettingsShell>
      <div className="flex max-w-3xl flex-col gap-6">
        <Link
          to="/settings/support"
          className="inline-flex w-fit items-center gap-2 text-body text-natural-text-secondary hover:text-natural-text hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-natural-accent"
        >
          <ArrowLeft aria-hidden className="size-4" />
          {D.geriDon}
        </Link>

        <Card>
          <CardHeader className="flex-row items-start justify-between gap-3">
            <div className="min-w-0">
              <CardTitle className="font-display font-bold">{detay.title}</CardTitle>
              <p className="mt-2 flex flex-wrap items-center gap-2 text-caption text-natural-text-muted">
                <span className="rounded-full bg-accent-purple-bg px-2 py-0.5 font-semibold text-accent-purple">
                  {M.kategoriEtiketi[detay.category]}
                </span>
                <span>{M.oncelikEtiketi[detay.priority]}</span>
                <span>
                  {D.acilis}: {formatDestekZamani(detay.createdAt)}
                </span>
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Badge tone={DURUM_TONE[detay.status]}>{M.durumEtiketi[detay.status]}</Badge>
              {kapali ? null : (
                <Button variant="secondary" size="sm" onClick={() => setKapatAcik(true)}>
                  {D.kapat}
                </Button>
              )}
            </div>
          </CardHeader>
          {!detay.hasAttachment && !kapali ? (
            <CardContent>
              <FileTrigger
                variant="secondary"
                size="sm"
                accept={SUPPORT_ATTACHMENT_TYPES.join(',')}
                loading={ekMutation.isPending}
                onFileSelect={(dosya) => {
                  if (!destekEkiGecerliMi(dosya)) {
                    toast.error(M.hatalar.gecersiz_girdi);
                    return;
                  }
                  ekMutation.mutate(dosya);
                }}
              >
                {D.ek.yukle}
              </FileTrigger>
            </CardContent>
          ) : null}
        </Card>

        {detay.hasAttachment ? (
          <EkOnizleme ticketId={detay.id} etiketler={{ baslik: D.ek.baslik, goruntule: D.ek.goruntule, yuklenemedi: D.ek.yuklenemedi }} />
        ) : null}

        <Card>
          <CardHeader>
            <CardTitle className="font-display font-bold">{D.yazisma.baslik}</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <YazismaListesi
              mesajlar={detay.messages}
              benimTarafim="school"
              etiketler={{ siz: D.yazisma.siz, karsi: D.yazisma.karsi }}
            />
            {kapali ? (
              <p className="text-body text-natural-text-muted">{D.kapaliNot}</p>
            ) : (
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="destek-yanit">{D.yanit.etiket}</Label>
                <Textarea id="destek-yanit" maxLength={SUPPORT_BODY_MAX} value={yanit} onChange={(e) => setYanit(e.target.value)} />
                <div className="flex justify-end">
                  <Button type="button" disabled={!yanit.trim()} loading={yanitMutation.isPending} onClick={() => yanitMutation.mutate()}>
                    {D.yanit.gonder}
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <ConfirmDialog
          open={kapatAcik}
          onOpenChange={(open) => {
            if (!open) setKapatAcik(false);
          }}
          title={D.kapatOnay.baslik}
          description={D.kapatOnay.aciklama}
          confirmLabel={D.kapatOnay.onayla}
          tone="danger"
          loading={kapatMutation.isPending}
          onConfirm={() => kapatMutation.mutate()}
        />
      </div>
    </SettingsShell>
  );
}
```

`apps/web/src/routes/router.tsx`: `SupportSettingsPage` lazy satırından sonra
`const SupportDetailSettingsPage = lazy(() => import('./settings/support-detail'));`;
`/settings/support` rotasından sonra
`{ path: '/settings/support/:id', element: suspended(<SupportDetailSettingsPage />) },`.

- [ ] **Step 5: Testler GREEN + bekçiler**

Run (apps/web): `npm run test -- --run tests/routes/settings-support-detail.test.tsx tests/ui/kabuk-bildirim.test.tsx tests/features/dikkat-href-senkron.test.tsx tests/features/veli-rota-senkron.test.tsx tests/features/kart-basligi-paritesi.test.ts tests/h1-parite-guard.test.ts tests/design-guard.test.ts tests/turkce-yerel-guard.test.ts tests/routes/guards.test.tsx` → PASS; `npx tsc --noEmit -p tsconfig.json` temiz.

- [ ] **Step 6: Commit**

```bash
git add apps/web/src/features/support/components/yazisma-listesi.tsx apps/web/src/features/support/components/ek-onizleme.tsx apps/web/src/routes/settings/support-detail.tsx apps/web/src/routes/router.tsx apps/web/src/features/notifications/api.ts apps/web/src/components/layout/messages.ts apps/web/src/components/layout/notification-bell.tsx apps/web/tests/features/kart-basligi-paritesi.test.ts apps/web/tests/routes/settings-support-detail.test.tsx apps/web/tests/ui/kabuk-bildirim.test.tsx
git commit -m "feat(destek): /settings/support/:id detayi, paylasilan yazisma/ek bilesenleri ve zil destek_yaniti (G37 Task 7)"
```

---

### Task 8: Panel `/admin/support` kuyruğu + nav 5. öğe + dashboard kartı + Tabs `aria-controls` borcu

**Files:**
- Create: `apps/web/src/routes/admin/support/index.tsx`
- Modify: `apps/web/src/routes/router.tsx` (lazy import + YALNIZ `/admin/support` rotası; `/admin/support/:id` Task 9'da eklenir — satır Link'i o göreve kadar 404'e düşer, bilinçli)
- Modify: `apps/web/src/components/layout/admin-shell.tsx` (`NAV_OGELERI` 5. öğe, `LifeBuoy` ikonu)
- Modify: `apps/web/src/routes/admin/index.tsx` (5. Stat kartı + grid `lg:grid-cols-5` + 5 skeleton)
- Modify: `apps/web/src/routes/admin/requests.tsx` (AP2 borcu: `aria-controls` + `role="tabpanel"` sarmalayıcı)
- Create: `apps/web/tests/routes/admin-support.test.tsx`
- Modify: `apps/web/tests/components/admin-shell.test.tsx:49-50`, `apps/web/tests/routes/admin-dashboard.test.tsx` (yeni kart testi), `apps/web/tests/routes/admin-requests.test.tsx` (aria-controls iddiası)

**Interfaces:**
- Consumes: Task 5 `fetchAdminSupportTickets`, `platformAdminKeys.support`, `PLATFORM_ADMIN_METIN.destek/kabuk.destek/dashboard.stat.acikDestek`; Task 7'nin `features/support/zaman.ts` `formatDestekZamani(iso: string): string` ("GG.AA.YYYY SS:DD", Europe/Istanbul).
- Produces: rota `/admin/support`; satır Link'i `/admin/support/${id}` (Task 9 hedefi); `LISTE_ID = 'destek-liste'` aria-controls kalıbı.

- [ ] **Step 1: Testleri yaz (RED)**

`apps/web/tests/routes/admin-support.test.tsx`:

```tsx
// apps/web/tests/routes/admin-support.test.tsx — /admin/support kuyruğu (G37
// Task 8). admin-requests.test.tsx mock kalıbı: platform-admin/api.ts mock'lanır,
// dört durum + filtre + satır alanları + aria-controls (AP2 borcu) test edilir.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import type { AdminSupportTicketRow } from '../../src/features/platform-admin/api';

vi.mock('../../src/features/platform-admin/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/platform-admin/api')>();
  return { ...actual, fetchAdminSupportTickets: vi.fn() };
});

import { fetchAdminSupportTickets } from '../../src/features/platform-admin/api';
import { createQueryClient } from '../../src/lib/query';
import { PLATFORM_ADMIN_METIN } from '../../src/features/platform-admin/messages';
import AdminSupportPage from '../../src/routes/admin/support/index';

const mockedFetch = vi.mocked(fetchAdminSupportTickets);
const D = PLATFORM_ADMIN_METIN.destek;

function ticket(overrides: Partial<AdminSupportTicketRow> = {}): AdminSupportTicketRow {
  return {
    id: 'tk-1',
    organizationId: 'org-1',
    organizationName: 'Yıldız Anaokulu',
    category: 'problem',
    priority: 'high',
    title: 'Yoklama ekranı açılmıyor',
    status: 'open',
    lastMessageAt: '2026-08-25T09:30:00Z',
    createdAt: '2026-08-25T09:00:00Z',
    hasAttachment: true,
    okunmamis: true,
    ...overrides,
  };
}

function renderPage() {
  const router = createMemoryRouter(
    [
      { path: '/admin/support', element: <AdminSupportPage /> },
      { path: '/admin/support/:id', element: <div>Talep detayı</div> },
      { path: '/admin/organizations/:id', element: <div>Okul detayı</div> },
    ],
    { initialEntries: ['/admin/support'] },
  );
  return render(
    <QueryClientProvider client={createQueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.resetAllMocks();
});

describe('AdminSupportPage — dört durum', () => {
  it('yüklenirken iskelet, tablo YOK', () => {
    mockedFetch.mockReturnValue(new Promise(() => {}));
    const { container } = renderPage();
    expect(container.querySelector('.animate-pulse')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('hata: mesaj + Tekrar dene; tıklayınca yeniden dener', async () => {
    mockedFetch.mockRejectedValueOnce(new Error('boom'));
    const user = userEvent.setup();
    renderPage();
    const tekrar = await screen.findByRole('button', { name: D.hata.tekrarDene }, { timeout: 3000 });
    expect(screen.getByText(D.hata.baslik)).toBeInTheDocument();
    mockedFetch.mockResolvedValue([ticket()]);
    await user.click(tekrar);
    expect(await screen.findByText('Yoklama ekranı açılmıyor')).toBeInTheDocument();
  });

  it('boş (açık filtresi): "Açık destek talebi yok."', async () => {
    mockedFetch.mockResolvedValue([]);
    renderPage();
    expect(await screen.findByText(D.bos.acik)).toBeInTheDocument();
  });
});

describe('AdminSupportPage — içerik', () => {
  it('satır: başlık linki detaya, okul linki okula, kategori/öncelik/durum etiketleri, okunmamış + ek işaretleri', async () => {
    mockedFetch.mockResolvedValue([ticket()]);
    renderPage();
    const baslik = await screen.findByRole('link', { name: 'Yoklama ekranı açılmıyor' });
    expect(baslik).toHaveAttribute('href', '/admin/support/tk-1');
    expect(screen.getByRole('link', { name: 'Yıldız Anaokulu' })).toHaveAttribute('href', '/admin/organizations/org-1');
    expect(screen.getByText(D.kategoriEtiketi.problem)).toBeInTheDocument();
    expect(screen.getByText(D.oncelikEtiketi.high)).toBeInTheDocument();
    expect(screen.getByText(D.durumEtiketi.open)).toBeInTheDocument();
    expect(screen.getByText(D.okunmamis)).toBeInTheDocument();
    expect(screen.getByText(D.ekVar)).toBeInTheDocument();
  });

  it('okunmuş + eksiz satırda işaretler YOK', async () => {
    mockedFetch.mockResolvedValue([ticket({ okunmamis: false, hasAttachment: false })]);
    renderPage();
    await screen.findByText('Yoklama ekranı açılmıyor');
    expect(screen.queryByText(D.okunmamis)).not.toBeInTheDocument();
    expect(screen.queryByText(D.ekVar)).not.toBeInTheDocument();
  });

  it('varsayılan filtre "acik"; Tümü sekmesi null ile çağırır; sekmeler var olan panele aria-controls taşır', async () => {
    mockedFetch.mockResolvedValue([ticket()]);
    const user = userEvent.setup();
    renderPage();
    await screen.findByText('Yoklama ekranı açılmıyor');
    expect(mockedFetch).toHaveBeenCalledWith('acik');

    const tumu = screen.getByRole('tab', { name: D.filtre.tumu });
    const panelId = tumu.getAttribute('aria-controls');
    expect(panelId).toBe('destek-liste');
    expect(document.getElementById(panelId as string)).toBeInTheDocument();

    await user.click(tumu);
    await waitFor(() => expect(mockedFetch).toHaveBeenCalledWith(null));
  });
});
```

`apps/web/tests/components/admin-shell.test.tsx` — satır 49-50'deki yorumu "nav'ın 4. öğesi" →
"nav'ın 4. öğesi; G37 Destek 5. ve son öğe" yap ve hemen altına ekle:

```tsx
    expect(screen.getByRole('link', { name: PLATFORM_ADMIN_METIN.kabuk.destek })).toHaveAttribute('href', '/admin/support');
```

`apps/web/tests/routes/admin-dashboard.test.tsx` — `"Talepleri gör"` testinden sonra ekle:

```tsx
  // G37 Task 8 — "Açık Destek Talebi" kartı + /admin/support linki.
  it('"Destek taleplerini gör" linki /admin/support\'a işaret eder; kart değeri görünür', async () => {
    mockedStats.mockResolvedValue(stats({ acikDestek: 4 }));
    renderPage();
    const link = await screen.findByRole('link', { name: PLATFORM_ADMIN_METIN.destek.kartaGit });
    expect(link).toHaveAttribute('href', '/admin/support');
    expect(screen.getByText(PLATFORM_ADMIN_METIN.dashboard.stat.acikDestek)).toBeInTheDocument();
    expect(screen.getByText('4')).toBeInTheDocument();
  });
```

`apps/web/tests/routes/admin-requests.test.tsx` — `'filtre "Tümü"ye geçince ...'` testine, `user.click` satırından ÖNCE ekle:

```tsx
    // AP2 borcu (G37 Task 8) — aria-controls var olan bir panele işaret eder.
    const tumuSekmesi = screen.getByRole('tab', { name: PLATFORM_ADMIN_METIN.talepler.filtre.tumu });
    expect(document.getElementById(tumuSekmesi.getAttribute('aria-controls') as string)).toBeInTheDocument();
```

Run (apps/web): `npm run test -- --run tests/routes/admin-support.test.tsx tests/components/admin-shell.test.tsx tests/routes/admin-dashboard.test.tsx tests/routes/admin-requests.test.tsx`
Expected: FAIL (modül yok / link yok / aria-controls hedefi yok).

- [ ] **Step 2: Kuyruk ekranı**

`apps/web/src/routes/admin/support/index.tsx`:

```tsx
import { useState } from 'react';
import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { Paperclip } from 'lucide-react';
import type { SupportPriority, SupportStatus } from '@shared/support';
import { Badge, type BadgeTone } from '../../../components/ui/badge';
import { Button } from '../../../components/ui/button';
import { Card } from '../../../components/ui/card';
import { EmptyState } from '../../../components/ui/empty-state';
import { PageHeader } from '../../../components/ui/page-header';
import { Skeleton } from '../../../components/ui/skeleton';
import { Tabs, TabsList, TabsTrigger } from '../../../components/ui/tabs';
import {
  platformAdminKeys,
  fetchAdminSupportTickets,
  type AdminSupportFiltre,
} from '../../../features/platform-admin/api';
import { PLATFORM_ADMIN_METIN } from '../../../features/platform-admin/messages';
import { formatDestekZamani } from '../../../features/support/zaman';

// routes/admin/support/index.tsx — G37 Task 8 (docs/plans/37-destek-modulu.md,
// spec §7): /admin/support kuyruğu. requests.tsx'in dört-durum + controlled
// Tabs-filtre + tablo kalıbı AYNEN; sıra RPC'den (high→normal→low, sonra en
// eski last_message_at) — istemci YENİDEN SIRALAMAZ.
//
// aria-controls (AP2 borcu, spec §9): Radix TabsTrigger her tetikleyiciye
// var olmayan bir TabsContent id'si yazıyordu; burada üç tetikleyici de tek
// liste paneline (`LISTE_ID`, role="tabpanel") bağlanır — Radix prop spread'i
// iç aria-controls'tan SONRA geldiği için override çalışır.
//
// Öncelik pili: yalnız `high` accent-orange pil (dikkat çekici kategori);
// normal/low düz metin — §9.4 (öncelik durum DEĞİL, Badge KULLANILMAZ).
// Okunmamış nokta + ek ikonu görsel kanaldır; sr-only metin ikinci kanal.

type DestekFiltre = AdminSupportFiltre | 'tumu';

const DURUM_TONE: Record<SupportStatus, BadgeTone> = {
  open: 'warning',
  answered: 'info',
  closed: 'neutral',
};

const ONCELIK_SINIFI: Record<SupportPriority, string> = {
  high: 'rounded-full bg-accent-orange-bg px-2.5 py-0.5 text-caption font-semibold text-accent-orange',
  normal: 'text-caption text-natural-text-secondary',
  low: 'text-caption text-natural-text-muted',
};

const LISTE_ID = 'destek-liste';

export default function AdminSupportPage() {
  const [filtre, setFiltre] = useState<DestekFiltre>('acik');

  const ticketsQuery = useQuery({
    queryKey: platformAdminKeys.support(filtre),
    queryFn: () => fetchAdminSupportTickets(filtre === 'tumu' ? null : filtre),
  });
  const tickets = ticketsQuery.data ?? [];

  const { destek } = PLATFORM_ADMIN_METIN;

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 p-6">
      <PageHeader title={destek.baslik} />

      <Tabs value={filtre} onValueChange={(value) => setFiltre(value as DestekFiltre)}>
        <TabsList>
          <TabsTrigger value="acik" aria-controls={LISTE_ID}>{destek.filtre.acik}</TabsTrigger>
          <TabsTrigger value="closed" aria-controls={LISTE_ID}>{destek.filtre.closed}</TabsTrigger>
          <TabsTrigger value="tumu" aria-controls={LISTE_ID}>{destek.filtre.tumu}</TabsTrigger>
        </TabsList>
      </Tabs>

      <div id={LISTE_ID} role="tabpanel">
        {ticketsQuery.isPending ? (
          <div className="flex flex-col gap-3">
            <Skeleton className="h-11 w-full" />
            <Skeleton className="h-11 w-full" />
            <Skeleton className="h-11 w-full" />
          </div>
        ) : ticketsQuery.isError ? (
          <EmptyState
            title={destek.hata.baslik}
            description={destek.hata.aciklama}
            action={<Button onClick={() => void ticketsQuery.refetch()}>{destek.hata.tekrarDene}</Button>}
          />
        ) : tickets.length === 0 ? (
          <EmptyState title={filtre === 'acik' ? destek.bos.acik : destek.bos.genel} />
        ) : (
          <Card className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-natural-border-subtle bg-natural-cream text-caption font-semibold text-natural-text-muted">
                  <th className="px-4 py-3 font-semibold">{destek.kolonlar.okul}</th>
                  <th className="px-4 py-3 font-semibold">{destek.kolonlar.baslik}</th>
                  <th className="px-4 py-3 font-semibold">{destek.kolonlar.kategori}</th>
                  <th className="px-4 py-3 font-semibold">{destek.kolonlar.oncelik}</th>
                  <th className="px-4 py-3 font-semibold">{destek.kolonlar.durum}</th>
                  <th className="px-4 py-3 font-semibold">{destek.kolonlar.sonMesaj}</th>
                </tr>
              </thead>
              <tbody>
                {tickets.map((t) => (
                  <tr key={t.id} className="border-b border-natural-border-subtle last:border-b-0">
                    <td className="px-4 py-3">
                      <Link
                        to={`/admin/organizations/${t.organizationId}`}
                        className="text-body font-semibold text-natural-text hover:underline"
                      >
                        {t.organizationName}
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <span className="flex items-center gap-2">
                        {t.okunmamis ? (
                          <>
                            <span aria-hidden className="inline-block size-2 shrink-0 rounded-full bg-semantic-info" />
                            <span className="sr-only">{destek.okunmamis}</span>
                          </>
                        ) : null}
                        <Link to={`/admin/support/${t.id}`} className="text-body font-semibold text-natural-text hover:underline">
                          {t.title}
                        </Link>
                        {t.hasAttachment ? (
                          <>
                            <Paperclip aria-hidden className="size-4 shrink-0 text-natural-text-muted" />
                            <span className="sr-only">{destek.ekVar}</span>
                          </>
                        ) : null}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded-full bg-accent-purple-bg px-2.5 py-0.5 text-caption font-semibold text-accent-purple">
                        {destek.kategoriEtiketi[t.category]}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className={ONCELIK_SINIFI[t.priority]}>{destek.oncelikEtiketi[t.priority]}</span>
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={DURUM_TONE[t.status]}>{destek.durumEtiketi[t.status]}</Badge>
                    </td>
                    <td className="px-4 py-3 text-body text-natural-text">{formatDestekZamani(t.lastMessageAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        )}
      </div>
    </div>
  );
}
```

- [ ] **Step 3: router + nav + dashboard + requests borcu**

`apps/web/src/routes/router.tsx` — `const AdminRequestsPage = lazy(...)` satırından sonra:
```tsx
// G37 (destek modülü, Task 8/9) — /admin/support kuyruğu + /admin/support/:id detayı.
const AdminSupportPage = lazy(() => import('./admin/support/index'));
```
ve `{ path: '/admin/requests', ... }` satırından sonra:
```tsx
                  // G37 Task 8 — destek kuyruğu (nav'da "Destek", admin-shell.tsx).
                  { path: '/admin/support', element: suspended(<AdminSupportPage />) },
```

`apps/web/src/components/layout/admin-shell.tsx` — import'a `LifeBuoy` ekle
(`import { Inbox, LayoutDashboard, LifeBuoy, Menu, Package, School } from 'lucide-react';`);
`NAV_OGELERI` sonuna:
```tsx
  // G37 (destek modülü, Task 8) — nav'ın 5. ve son öğesi; rota router.tsx'te bağlı.
  { to: '/admin/support', label: PLATFORM_ADMIN_METIN.kabuk.destek, icon: LifeBuoy },
```
Dosya başı yorumundaki "artık listenin 4. (ve son) öğesi" cümlesine "G37 Destek'i 5. öğe olarak ekledi" ekle.

`apps/web/src/routes/admin/index.tsx` — iki `grid ... lg:grid-cols-4` sınıfını (skeleton + stat)
`lg:grid-cols-5` yap; skeleton bloğuna 5. `<Skeleton className="h-28 w-full" />`; `bekleyenTalep`
Stat'ından sonra:
```tsx
            <Stat
              label={M.stat.acikDestek}
              value={statsQuery.data.acikDestek}
              tone={statsQuery.data.acikDestek > 0 ? 'warning' : 'default'}
              // G37 Task 8 — /admin/support kuyruğuna aksiyon linki (bekleyenTalep kalıbı).
              action={
                <Link
                  to="/admin/support"
                  className="text-caption font-semibold text-natural-accent hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-natural-accent"
                >
                  {PLATFORM_ADMIN_METIN.destek.kartaGit}
                </Link>
              }
            />
```

`apps/web/src/routes/admin/requests.tsx` (AP2 borcu): `const TalepFiltre...` altına
`const LISTE_ID = 'talep-liste';`; dört `TabsTrigger`'a `aria-controls={LISTE_ID}`; Tabs'tan sonraki
dört-durum bloğunu `<div id={LISTE_ID} role="tabpanel"> ... </div>` ile sar (bloktaki içerik
değişmez; `ChangePlanDialog`/`ExtendSubscriptionDialog`/`TalepSonucDialog` sarmalayıcının DIŞINDA kalır).
Dosya başı yorumuna: `// G37 Task 8 (AP2 borcu) — TabsTrigger aria-controls tek liste paneline bağlandı.`

- [ ] **Step 4: Testler GREEN**

Run (apps/web): `npm run test -- --run tests/routes/admin-support.test.tsx tests/components/admin-shell.test.tsx tests/routes/admin-dashboard.test.tsx tests/routes/admin-requests.test.tsx tests/features/kart-basligi-paritesi.test.ts tests/h1-parite-guard.test.ts tests/design-guard.test.ts`
Expected: PASS. `npx tsc --noEmit -p tsconfig.json` temiz.

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/routes/admin/support/index.tsx apps/web/src/routes/router.tsx apps/web/src/components/layout/admin-shell.tsx apps/web/src/routes/admin/index.tsx apps/web/src/routes/admin/requests.tsx apps/web/tests/routes/admin-support.test.tsx apps/web/tests/components/admin-shell.test.tsx apps/web/tests/routes/admin-dashboard.test.tsx apps/web/tests/routes/admin-requests.test.tsx
git commit -m "feat(destek): /admin/support kuyrugu, nav ve dashboard karti + Tabs aria-controls borcu (G37 Task 8)"
```

---

### Task 9: Panel `/admin/support/:id` detayı (yazışma, yanıt, öncelik, kapat, ek)

**Files:**
- Create: `apps/web/src/routes/admin/support/detail.tsx`
- Modify: `apps/web/src/routes/router.tsx` (lazy import + `/admin/support/:id` rotası)
- Create: `apps/web/tests/routes/admin-support-detail.test.tsx`

**Interfaces:**
- Consumes: Task 5 `fetchAdminSupportTicket`, `replyAdminSupportTicket`, `closeAdminSupportTicket`, `setAdminSupportPriority`, `markAdminSupportTicketRead`, `platformAdminKeys.supportTicket/root`; `PLATFORM_ADMIN_METIN.destek.detay`; Task 7 paylaşılan bileşenler (imzalar Task 7'de tanımlı, AYNEN):
  - `features/support/components/yazisma-listesi.tsx` → `YazismaListesi({ mesajlar: Array<{ id: string; senderSide: SupportSide; body: string; createdAt: string }>; benimTarafim: SupportSide; etiketler: { siz: string; karsi: string } })`
  - `features/support/components/ek-onizleme.tsx` → `EkOnizleme({ ticketId: string; etiketler: { baslik: string; goruntule: string; yuklenemedi: string } })` (içinde `fetchSupportAttachmentUrl` sorgusu)
  - `features/support/zaman.ts` → `formatDestekZamani(iso)`
- Produces: rota `/admin/support/:id`.

- [ ] **Step 1: Test (RED)**

`apps/web/tests/routes/admin-support-detail.test.tsx`:

```tsx
// apps/web/tests/routes/admin-support-detail.test.tsx — /admin/support/:id (G37 Task 9).
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import type { AdminSupportTicketDetail } from '../../src/features/platform-admin/api';

if (!window.HTMLElement.prototype.hasPointerCapture) {
  window.HTMLElement.prototype.hasPointerCapture = () => false;
}
if (!window.HTMLElement.prototype.releasePointerCapture) {
  window.HTMLElement.prototype.releasePointerCapture = () => {};
}
if (!window.HTMLElement.prototype.setPointerCapture) {
  window.HTMLElement.prototype.setPointerCapture = () => {};
}
if (!window.HTMLElement.prototype.scrollIntoView) {
  window.HTMLElement.prototype.scrollIntoView = () => {};
}

vi.mock('../../src/features/platform-admin/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/platform-admin/api')>();
  return {
    ...actual,
    fetchAdminSupportTicket: vi.fn(),
    replyAdminSupportTicket: vi.fn(),
    closeAdminSupportTicket: vi.fn(),
    setAdminSupportPriority: vi.fn(),
    markAdminSupportTicketRead: vi.fn(),
  };
});
vi.mock('../../src/features/support/attachment-api', () => ({
  fetchSupportAttachmentUrl: vi.fn(),
}));

import {
  fetchAdminSupportTicket,
  replyAdminSupportTicket,
  closeAdminSupportTicket,
  setAdminSupportPriority,
  markAdminSupportTicketRead,
} from '../../src/features/platform-admin/api';
import { fetchSupportAttachmentUrl } from '../../src/features/support/attachment-api';
import { createQueryClient } from '../../src/lib/query';
import { PLATFORM_ADMIN_METIN } from '../../src/features/platform-admin/messages';
import AdminSupportDetailPage from '../../src/routes/admin/support/detail';
import { Toaster } from '../../src/components/ui/toast';

const mockedFetch = vi.mocked(fetchAdminSupportTicket);
const mockedReply = vi.mocked(replyAdminSupportTicket);
const mockedClose = vi.mocked(closeAdminSupportTicket);
const mockedPriority = vi.mocked(setAdminSupportPriority);
const mockedRead = vi.mocked(markAdminSupportTicketRead);
const mockedSign = vi.mocked(fetchSupportAttachmentUrl);
const D = PLATFORM_ADMIN_METIN.destek.detay;

function detay(overrides: Partial<AdminSupportTicketDetail> = {}): AdminSupportTicketDetail {
  return {
    id: 'tk-1',
    organizationId: 'org-1',
    organizationName: 'Yıldız Anaokulu',
    category: 'problem',
    priority: 'normal',
    title: 'Yoklama ekranı açılmıyor',
    status: 'open',
    lastMessageAt: '2026-08-25T09:30:00Z',
    createdAt: '2026-08-25T09:00:00Z',
    closedAt: null,
    closedBySide: null,
    hasAttachment: false,
    attachmentContentType: null,
    attachmentSize: null,
    messages: [
      { id: 'm-1', senderSide: 'school', body: 'Sabah 9 gibi yoklama sayfası boş kalıyor.', createdAt: '2026-08-25T09:00:00Z' },
      { id: 'm-2', senderSide: 'platform', body: 'İnceliyoruz, tarayıcı sürümünüzü paylaşır mısınız?', createdAt: '2026-08-25T09:30:00Z' },
    ],
    ...overrides,
  };
}

function renderPage() {
  const router = createMemoryRouter(
    [
      { path: '/admin/support/:id', element: <AdminSupportDetailPage /> },
      { path: '/admin/support', element: <div>Kuyruk</div> },
      { path: '/admin/organizations/:id', element: <div>Okul detayı</div> },
    ],
    { initialEntries: ['/admin/support/tk-1'] },
  );
  return render(
    <QueryClientProvider client={createQueryClient()}>
      <RouterProvider router={router} />
      <Toaster />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  mockedRead.mockResolvedValue(undefined);
});

describe('AdminSupportDetailPage', () => {
  it('yüklenirken iskelet; hata durumunda Tekrar dene', async () => {
    mockedFetch.mockRejectedValueOnce(new Error('boom'));
    renderPage();
    expect(await screen.findByRole('button', { name: D.hata.tekrarDene }, { timeout: 3000 })).toBeInTheDocument();
  });

  it('içerik: başlık, okul linki, iki mesaj gövdesi, mount\'ta okundu işaretlenir', async () => {
    mockedFetch.mockResolvedValue(detay());
    renderPage();
    expect(await screen.findByRole('heading', { level: 1, name: /Yoklama ekranı açılmıyor/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Yıldız Anaokulu' })).toHaveAttribute('href', '/admin/organizations/org-1');
    expect(screen.getByText('Sabah 9 gibi yoklama sayfası boş kalıyor.')).toBeInTheDocument();
    expect(screen.getByText('İnceliyoruz, tarayıcı sürümünüzü paylaşır mısınız?')).toBeInTheDocument();
    await waitFor(() => expect(mockedRead).toHaveBeenCalledWith('tk-1'));
  });

  it('yanıt: boşken düğme disabled; yazıp gönderince replyAdminSupportTicket çağrılır', async () => {
    mockedFetch.mockResolvedValue(detay());
    mockedReply.mockResolvedValue('m-3');
    const user = userEvent.setup();
    renderPage();
    const gonder = await screen.findByRole('button', { name: D.yanit.gonder });
    expect(gonder).toBeDisabled();
    await user.type(screen.getByLabelText(D.yanit.etiket), 'Sürüm bilgisi için teşekkürler.');
    expect(gonder).not.toBeDisabled();
    await user.click(gonder);
    await waitFor(() =>
      expect(mockedReply).toHaveBeenCalledWith({ ticketId: 'tk-1', message: 'Sürüm bilgisi için teşekkürler.' }),
    );
    await screen.findByText(D.yanit.basarili);
  });

  it('kapalı talep: yanıt kutusu ve Kapat düğmesi YOK, kapalı notu VAR', async () => {
    mockedFetch.mockResolvedValue(detay({ status: 'closed', closedAt: '2026-08-25T10:00:00Z', closedBySide: 'school' }));
    renderPage();
    await screen.findByRole('heading', { level: 1, name: /Yoklama ekranı açılmıyor/ });
    expect(screen.queryByLabelText(D.yanit.etiket)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: D.kapat })).not.toBeInTheDocument();
    expect(screen.getByText(D.kapaliNot(D.tarafEtiketi.school))).toBeInTheDocument();
  });

  it('Kapat → ConfirmDialog → onay closeAdminSupportTicket çağırır', async () => {
    mockedFetch.mockResolvedValue(detay());
    mockedClose.mockResolvedValue(undefined);
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole('button', { name: D.kapat }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: D.kapatOnay.onayla }));
    await waitFor(() => expect(mockedClose).toHaveBeenCalledWith('tk-1'));
    await screen.findByText(D.basariliKapatildi);
  });

  it('öncelik Select değişince setAdminSupportPriority çağrılır', async () => {
    mockedFetch.mockResolvedValue(detay());
    mockedPriority.mockResolvedValue(undefined);
    const user = userEvent.setup();
    renderPage();
    const combobox = await screen.findByRole('combobox', { name: D.oncelik });
    await user.click(combobox);
    await user.click(await screen.findByRole('option', { name: PLATFORM_ADMIN_METIN.destek.oncelikEtiketi.high }));
    await waitFor(() => expect(mockedPriority).toHaveBeenCalledWith({ ticketId: 'tk-1', priority: 'high' }));
  });

  it('ekli talep: imzalı URL alınır ve görsel render edilir', async () => {
    mockedFetch.mockResolvedValue(detay({ hasAttachment: true, attachmentContentType: 'image/png', attachmentSize: 1234 }));
    mockedSign.mockResolvedValue('https://example.test/signed.png');
    renderPage();
    const img = await screen.findByRole('img', { name: D.ek.baslik });
    expect(img).toHaveAttribute('src', 'https://example.test/signed.png');
    expect(mockedSign).toHaveBeenCalledWith('tk-1');
  });
});
```

Run (apps/web): `npm run test -- --run tests/routes/admin-support-detail.test.tsx` → FAIL (modül yok).

- [ ] **Step 2: Detay ekranı**

`apps/web/src/routes/admin/support/detail.tsx`:

```tsx
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { SUPPORT_PRIORITIES, SUPPORT_BODY_MAX, type SupportPriority, type SupportStatus } from '@shared/support';
import { Badge, type BadgeTone } from '../../../components/ui/badge';
import { Button } from '../../../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../../../components/ui/card';
import { ConfirmDialog } from '../../../components/ui/confirm-dialog';
import { EmptyState } from '../../../components/ui/empty-state';
import { Label } from '../../../components/ui/label';
import { PageHeader } from '../../../components/ui/page-header';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../../components/ui/select';
import { Skeleton } from '../../../components/ui/skeleton';
import { Textarea } from '../../../components/ui/textarea';
import { toast } from '../../../components/ui/toast';
import {
  platformAdminKeys,
  fetchAdminSupportTicket,
  replyAdminSupportTicket,
  closeAdminSupportTicket,
  setAdminSupportPriority,
  markAdminSupportTicketRead,
} from '../../../features/platform-admin/api';
import { PLATFORM_ADMIN_METIN, mapPlatformAdminError } from '../../../features/platform-admin/messages';
import { YazismaListesi } from '../../../features/support/components/yazisma-listesi';
import { EkOnizleme } from '../../../features/support/components/ek-onizleme';
import { formatDestekZamani } from '../../../features/support/zaman';

// routes/admin/support/detail.tsx — G37 Task 9 (docs/plans/37-destek-modulu.md,
// spec §7): destek talebi detayı. organizations/detail.tsx'in dört-durum +
// PageHeader(title ReactNode + actions) + ConfirmDialog kalıbı AYNEN.
// Yazışma ve ek bileşenleri okul ekranıyla PAYLAŞILIR (features/support/
// components — kod tekrarı yok; etiketler prop'la gelir, feature messages'ı
// çapraz ithal EDİLMEZ).
//
// Okundu damgası: mount'ta (ve ticket id değişince) BİR KEZ mark_ticket_read;
// başarıda kök invalidate (kuyruğun okunmamış noktası düşsün). Detay sorgusu
// 30 sn'de bir tazelenir (Realtime YOK — bilinçli, spec §6/§7).
//
// Öncelik Select controlled: value her zaman sunucudan (detay.priority);
// değişiklik anında mutasyon + toast, yerel state YOK (sunucu tek doğru kaynak).

const DURUM_TONE: Record<SupportStatus, BadgeTone> = {
  open: 'warning',
  answered: 'info',
  closed: 'neutral',
};
const M = PLATFORM_ADMIN_METIN.destek;
const D = PLATFORM_ADMIN_METIN.destek.detay;
const SAYFA = 'mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 p-6';

export default function AdminSupportDetailPage() {
  const { id } = useParams();
  const ticketId = id as string;
  const queryClient = useQueryClient();
  const [yanit, setYanit] = useState('');
  const [kapatAcik, setKapatAcik] = useState(false);

  const detayQuery = useQuery({
    queryKey: platformAdminKeys.supportTicket(ticketId),
    queryFn: () => fetchAdminSupportTicket(ticketId),
    refetchInterval: 30_000,
  });

  const kokuTazele = () => void queryClient.invalidateQueries({ queryKey: platformAdminKeys.root() });

  const okunduMutation = useMutation({
    mutationFn: () => markAdminSupportTicketRead(ticketId),
    onSuccess: kokuTazele,
  });
  const { mutate: okunduIsaretle } = okunduMutation;
  useEffect(() => {
    okunduIsaretle();
  }, [ticketId, okunduIsaretle]);

  const yanitMutation = useMutation({
    mutationFn: () => replyAdminSupportTicket({ ticketId, message: yanit.trim() }),
    onSuccess: () => {
      toast.success(D.yanit.basarili);
      setYanit('');
      kokuTazele();
    },
    onError: (error) => toast.error(mapPlatformAdminError(error)),
  });

  const oncelikMutation = useMutation({
    mutationFn: (priority: SupportPriority) => setAdminSupportPriority({ ticketId, priority }),
    onSuccess: () => {
      toast.success(D.basariliOncelik);
      kokuTazele();
    },
    onError: (error) => toast.error(mapPlatformAdminError(error)),
  });

  const kapatMutation = useMutation({
    mutationFn: () => closeAdminSupportTicket(ticketId),
    onSuccess: () => {
      toast.success(D.basariliKapatildi);
      setKapatAcik(false);
      kokuTazele();
    },
    onError: (error) => {
      toast.error(mapPlatformAdminError(error));
      setKapatAcik(false);
    },
  });

  if (detayQuery.isPending) {
    return (
      <div className={SAYFA}>
        <Skeleton className="h-6 w-40" />
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (detayQuery.isError) {
    return (
      <div className={SAYFA}>
        <EmptyState
          title={D.hata.baslik}
          description={mapPlatformAdminError(detayQuery.error)}
          action={<Button onClick={() => void detayQuery.refetch()}>{D.hata.tekrarDene}</Button>}
        />
      </div>
    );
  }

  const detay = detayQuery.data;
  const kapali = detay.status === 'closed';

  return (
    <div className={SAYFA}>
      <Link
        to="/admin/support"
        className="inline-flex w-fit items-center gap-2 text-body text-natural-text-secondary hover:text-natural-text hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-natural-accent"
      >
        <ArrowLeft aria-hidden className="size-4" />
        {D.geriDon}
      </Link>

      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-3">
            {detay.title}
            <Badge tone={DURUM_TONE[detay.status]}>{M.durumEtiketi[detay.status]}</Badge>
          </span>
        }
        actions={
          kapali ? null : (
            <Button variant="secondary" size="sm" onClick={() => setKapatAcik(true)}>
              {D.kapat}
            </Button>
          )
        }
      />

      <Card>
        <CardContent className="grid gap-4 pt-6 md:grid-cols-2 lg:grid-cols-4">
          <div className="flex flex-col gap-1">
            <span className="text-caption text-natural-text-secondary">{D.okul}</span>
            <Link to={`/admin/organizations/${detay.organizationId}`} className="text-body font-semibold text-natural-text hover:underline">
              {detay.organizationName}
            </Link>
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-caption text-natural-text-secondary">{M.kolonlar.kategori}</span>
            <span className="w-fit rounded-full bg-accent-purple-bg px-2.5 py-0.5 text-caption font-semibold text-accent-purple">
              {M.kategoriEtiketi[detay.category]}
            </span>
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-caption text-natural-text-secondary">{D.acilis}</span>
            <span className="text-body text-natural-text">{formatDestekZamani(detay.createdAt)}</span>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="destek-oncelik">{D.oncelik}</Label>
            <Select
              value={detay.priority}
              onValueChange={(value) => oncelikMutation.mutate(value as SupportPriority)}
              disabled={kapali || oncelikMutation.isPending}
            >
              <SelectTrigger id="destek-oncelik">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {SUPPORT_PRIORITIES.map((p) => (
                  <SelectItem key={p} value={p}>
                    {M.oncelikEtiketi[p]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {detay.hasAttachment ? (
        <EkOnizleme ticketId={detay.id} etiketler={{ baslik: D.ek.baslik, goruntule: D.ek.goruntule, yuklenemedi: D.ek.yuklenemedi }} />
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="font-display font-bold">{D.yazisma.baslik}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <YazismaListesi
            mesajlar={detay.messages}
            benimTarafim="platform"
            etiketler={{ siz: D.yazisma.siz, karsi: D.yazisma.okul }}
          />
          {kapali ? (
            <p className="text-body text-natural-text-muted">
              {D.kapaliNot(D.tarafEtiketi[detay.closedBySide ?? 'platform'])}
            </p>
          ) : (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="destek-yanit">{D.yanit.etiket}</Label>
              <Textarea
                id="destek-yanit"
                maxLength={SUPPORT_BODY_MAX}
                value={yanit}
                onChange={(e) => setYanit(e.target.value)}
              />
              <div className="flex justify-end">
                <Button
                  type="button"
                  disabled={!yanit.trim()}
                  loading={yanitMutation.isPending}
                  onClick={() => yanitMutation.mutate()}
                >
                  {D.yanit.gonder}
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={kapatAcik}
        onOpenChange={(open) => {
          if (!open) setKapatAcik(false);
        }}
        title={D.kapatOnay.baslik}
        description={D.kapatOnay.aciklama(detay.organizationName)}
        confirmLabel={D.kapatOnay.onayla}
        tone="danger"
        loading={kapatMutation.isPending}
        onConfirm={() => kapatMutation.mutate()}
      />
    </div>
  );
}
```

`SelectTrigger`'ın `Label htmlFor` ile erişilebilir ad alması: `select.tsx` `SelectTrigger`
Radix `button` render eder ve `id` prop'unu geçirir (ChangePlanDialog emsali
`id="plan-degistir-paket"` + `Label htmlFor`) — test `getByRole('combobox', { name: D.oncelik })` bu yolla bulur.

`apps/web/src/routes/router.tsx` — `AdminSupportPage` lazy satırından sonra
`const AdminSupportDetailPage = lazy(() => import('./admin/support/detail'));`; `/admin/support`
rotasından sonra `{ path: '/admin/support/:id', element: suspended(<AdminSupportDetailPage />) },`.

- [ ] **Step 3: Testler GREEN**

Run (apps/web): `npm run test -- --run tests/routes/admin-support-detail.test.tsx tests/features/kart-basligi-paritesi.test.ts tests/h1-parite-guard.test.ts tests/design-guard.test.ts` → PASS; `npx tsc --noEmit -p tsconfig.json` temiz.

- [ ] **Step 4: Commit**

```bash
git add apps/web/src/routes/admin/support/detail.tsx apps/web/src/routes/router.tsx apps/web/tests/routes/admin-support-detail.test.tsx
git commit -m "feat(destek): /admin/support/:id detayi — yazisma, yanit, oncelik, kapatma, ek (G37 Task 9)"
```

---

### Task 10: Dokümantasyon + tam koşu + EF dumanı + iki-tema canlı tur (kapanış)

**Files:**
- Modify: `teknik-mimari.md` (§5.1 satır 387 platform_admin hücresi; §5.4 altına "Destek modülü (G37)" alt bölümü; §6.2 sonuna destek notu; §7.2c'ye `support_ticket.*` 5 aksiyon + yeni `7.2o G37 — Destek tabloları`; §11.1 #23 satırı + yeni #23e `/admin/support` ve #23f `/admin/support/:id` + okul ekranı satırı `/settings/support(/:id)`; §11.2'ye G37 işaretçisi)
- Create: `docs/audit/37-destek-modulu.md` (kapanış raporu: §1 kapsam · §2 teslim · §3 test sayıları · §4 EF dumanı · §5 iki-tema tur · §6 kapsam dışı/devir)
- Modify: `docs/plans/37-destek-modulu.md` (bu dosya — Global Constraints'teki "bugün 228.38" sayısını gerçek bundle sonucuyla güncelle; başka değişiklik YOK)

**Interfaces:** Consumes Task 1-9'un tamamı. Produces: kapanış raporu (Fable'ın hafıza/push kararına girdi).

- [ ] **Step 1: Tam koşu**

Run (repo kökü): `npx supabase db reset; npx supabase test db` → 87 dosya yeşil (89: 88/88 · 88: 45/45 · 87: 45/45).
Run (apps/web): `npm run test -- --run` → tüm dosyalar yeşil (0 skip; toplam sayıyı rapora yaz) · `npm run lint` → 0 hata · `npm run build` → başarılı · `npm run check:bundle` → entry ≤ 260 KB (sayıyı rapora yaz; admin/support ve settings/support chunk'ları LAZY — entry'ye girmez).

- [ ] **Step 2: EF dumanı (yerel yığın, GERÇEK JWT)**

`docs/audit/35-platform-panel-duman.md` §1 tarifi AYNEN (`docs/audit/36-talep-merkezi.md` §4 emsali):
1. `npx supabase db reset` (repo kökü) — 20260828150000/160000/170000 zincirde uygulanır.
2. `npx supabase functions serve` (tüm fonksiyonlar; `--no-verify-jwt` KULLANILMAZ).
3. JWT: password-grant `demo-mudur@ornek.local` / `DemoOkul2026!` → `access_token` (owner, org `90000000-9999-0000-0000-000000000000`); negatif için `demo-ogretmen@ornek.local` token'ı.
4. Okul tarafı (owner JWT): `POST /rest/v1/rpc/open_support_ticket` `{"p_organization_id":"90000000-9999-0000-0000-000000000000","p_category":"problem","p_priority":"high","p_title":"G37 duman","p_body":"EF duman turu"}` → 200 uuid.
5. `manage-support` (owner JWT): `{"action":"request-upload","ticket_id":"<id>","content_type":"image/png","size_bytes":<n>}` → 200 `{path,token,upload_sig}`; `PUT` `${SUPABASE_URL}/storage/v1/object/upload/sign/support-attachments/<path>?token=<token>` (Content-Type image/png, gövde geçerli PNG) → 200; `{"action":"finalize","path":"<path>","upload_sig":"<sig>"}` → 200 `{ok:true,...}`; ikinci `request-upload` aynı ticket → **409** `{"error":"gecersiz_durum"}`; `{"action":"sign-view","ticket_id":"<id>"}` → 200 `{url}`; teacher JWT ile `sign-view` → **404** `{"error":"bulunamadi"}`; magic-byte negatifi: ikinci bir talep açıp `request-upload` sonrası PUT ile PNG beyanlı METİN gövdesi → `finalize` → **400** `gecersiz_girdi` (nesne silinir — `storage.objects`'te satır kalmadığı `docker exec supabase_db_anaokulu psql -U postgres -c "select count(*) from storage.objects where bucket_id='support-attachments'"` ile doğrulanır).
6. `platform-admin` (owner JWT, bayrak `docker exec … psql -U postgres -c "update profiles set is_platform_admin=true where id='90000000-0000-0000-0000-000000000001'"`): `list_tickets {status:"acik"}` → 200 (okunmamis=true, hasAttachment=true) · `get_ticket` → 200 (messages[0].body, attachment_path YOK) · `mark_ticket_read` → 200 · `reply_ticket {message:"Platform yaniti"}` → 200 `{data:{id}}` · `set_priority {priority:"normal"}` → 200 · `close_ticket` → 200 · `close_ticket` tekrar → **409** `gecersiz_durum` · bayrak `false` → `list_tickets` → **401**.
7. Okul tarafı zil: owner JWT `POST /rest/v1/rpc/get_pending_counts` `{"p_org":"9000…0000"}` → `destek_yaniti` alanı (reply'dan sonra, kapatmadan önce ölçülür: 1).
8. Temizlik: bayrak `false`; EF sunumu durdurulur.

Sonuçları `docs/audit/37-destek-modulu.md` §4'e madde madde (HTTP durumu + gövde özeti) yaz.

- [ ] **Step 3: İki-tema canlı tur (Playwright MCP, `npm run dev`)**

`docs/audit/36-talep-merkezi.md` §5 yöntemi: giriş `demo-mudur` → `/settings/support` (Destek sekmesi, boş durum, "Yeni destek talebi" diyaloğu: kategori/öncelik/başlık/açıklama + PNG ek seçimi → gönder → detaya yönlendirme, ek önizleme) → bayrak `true` → `/admin` ("Açık Destek Talebi" kartı + link) → `/admin/support` (okunmamış nokta + ek ikonu + öncelik pili) → `/admin/support/:id` (yanıt yaz, öncelik değiştir) → bayrak `false` → okul: zil "Destek yanıtı geldi" satırı → detay "Yanıt geldi" rozeti + platform mesajı mor → okul yanıtlar → panel kapatır → okulda "Kapalı" + yanıt kutusu gizli. Her ekran AÇIK + KOYU temada ekran görüntüsü (`NN-ad-light/dark.png`), `browser_console_messages` 0 G37 hatası. Sonuç §5'e.

- [ ] **Step 4: teknik-mimari.md güncellemeleri**

- §5.1 (satır 387) platform_admin hücresi: "G36: + Talepler kuyruğu" ifadesine "G37: + Destek kuyruğu `/admin/support` + detay" ekle; "12 cross-tenant DEFINER RPC (eski 5 + G35 AP1'in 5'i + G36'nın 2'si)" → "18 … + G37'nin 6'sı (`admin_list/get/reply/close_support_ticket`, `admin_set_support_priority`, `admin_mark_support_ticket_read`)"; okul tarafı `open/reply/close/mark_support_ticket_read` `org.settings` kapılı, sayaca GİRMEZ.
- §5.4'ün ALTINA yeni `### 5.5 Destek modülü (G37, 2026-08-28)`: K1-K6 özeti + "impersonation §5.4'te AYRI kalır (AP4)".
- §6.2 sonuna: "(YENİ, G37) Destek talepleri abonelik kapısından MUAF — `/settings/support(/:id)` `SUBSCRIPTION_EXEMPT` (önek eşleşmesi), RPC'ler ÜÇ KAPI'sız."
- §7.2c: audit kataloğuna 5 `support_ticket.*` satırı (diff içerikleri Global Constraints'teki gibi; yol/başlık/gövde YAZILMAZ); `admin_list_org_audit` aksiyon listesi 13'e çıktı.
- Yeni `### 7.2o G37 — Destek tabloları (YENİ, 2026-08-28)`: `support_tickets` / `support_messages` kolonları + CHECK'ler + RLS (org.settings; platform admin doğrudan SELECT YOK) + bucket `support-attachments` (2 MB, png/jpeg, storage.objects policy SIFIR, yol `{org}/{ticket}.{ext}`) + `get_pending_counts` 4. genişleme `destek_yaniti` + `manage-support` EF (3 action) + literaller `gecersiz_durum`/`limit_asildi`.
- §11.1: #23 satırına "G37'de 6.-7.si eklendi (#23e-#23f)"; yeni satırlar `| 23e | Platform admin — Destek kuyruğu (G37: Açık/Kapalı/Tümü, high→normal→low, okunmamış nokta, ek ikonu, AdminShell nav 5. öğe) | /admin/support | platform_admin | ✅ G37 |` ve `| 23f | Platform admin — Destek talebi detayı (yazışma, yanıt→answered, öncelik Select, Kapat, ek önizleme, 30 sn refetch) | /admin/support/:id | platform_admin | ✅ G37 |`; okul tarafı için `| 20a | Ayarlar — Destek (G37: liste + yeni talep diyaloğu [tek görsel ek] + detay [yazışma/yanıt/kapat/ek]; zil destek_yaniti; abonelik kapısından muaf) | /settings/support, /settings/support/:id | owner, admin (org.settings) | ✅ G37 |`.
- §11.2: destek ekranlarının veri ihtiyacı satırı (RLS-SELECT + 4 okul RPC + 6 admin RPC + manage-support EF).

- [ ] **Step 5: Kapanış raporu**

`docs/audit/37-destek-modulu.md` — bölümler: §1 Kapsam (spec/plan yolu, K1-K6) · §2 Teslim (3 migration, 11 RPC, 2 EF değişikliği, 7 yeni ekran/bileşen dosyası, commit listesi `git log --oneline <Task1-öncesi>..HEAD`) · §3 Test sayıları (pgTAP dosya/iddia, vitest dosya/test, lint, bundle entry KB) · §4 EF dumanı (Step 2 sonuçları) · §5 İki-tema tur (Step 3 sonuçları, ekran görüntüsü listesi) · §6 Kapsam dışı + devir (spec §10 + kalan AP2 borçları + turda görülen kozmetikler; `Select` uncontrolled→controlled uyarısı G36'dan devam ediyorsa not).

- [ ] **Step 6: Commit**

```bash
git add teknik-mimari.md docs/audit/37-destek-modulu.md docs/plans/37-destek-modulu.md
git commit -m "docs(destek): teknik-mimari G37 revizyonu + kapanis raporu (duman + iki-tema tur) (G37 Task 10)"
```

---

## Öz-inceleme notları (plan yazarı)

- Spec kapsama: §3 (Task 1) · §4.1 + §4.3 zil (Task 2) · §4.2 + §4.3 stats/audit + §9 resolve borcu (Task 3) · §5.1 (Task 4) · §5.2 + §9 tip borcu (Task 5) · §6 liste/diyalog/guard/sekme/dizin (Task 6) · §6 detay/zil + paylaşılan bileşenler (Task 7) · §7 kuyruk/nav/dashboard + §9 aria-controls (Task 8) · §7 detay (Task 9) · §8 test/duman/tur + doküman (Task 10). Okul detay ekranına destek sekmesi EKLENMEZ (spec §7/§10).
- Sayı tutarlılığı: pgTAP 89 plan 26 → 62 → 88; 88 plan 45 sabit; 87 plan 44 → 45; ef-cors-guard 20 → 21.
- İmza tutarlılığı: `finalize_support_attachment_row(p_actor, p_ticket_id, p_path, p_content_type, p_size)` (Task 2 SQL = Task 4 EF çağrısı); `admin_list_support_tickets` 11 kolon (Task 3 = Task 5 EF map = Task 5 `AdminSupportTicketRow`); `fetchSupportAttachmentUrl(ticketId)` (Task 6 attachment-api = Task 7 EkOnizleme = Task 9 mock); `YazismaListesi`/`EkOnizleme` prop imzaları (Task 7 tanım = Task 9 kullanım); `notificationKeys.pendingRoot` (Task 7 tanım+kullanım).
