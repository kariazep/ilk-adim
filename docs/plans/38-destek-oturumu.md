# G38 — Destek Oturumu (AP4-1) Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Platform admin'in bir okulu 2 saate kadar, varsayılan salt-okuma ve okul onayıyla
yazma modunda "Kurucu gözünden" görebildiği sunucu-taraflı destek oturumu (impersonation):
`support_sessions` tablosu, RLS fonksiyon enjeksiyonu, statement-trigger yazma bekçisi,
oturum RPC'leri, EF rol yardımcısı, okul ve panel kabuklarında kalıcı kırmızı şerit, okul
onay kartı + zil sayacı, panelde oturum başlatma diyaloğu.

**Architecture:** Okuma: `current_org_ids()`/`current_role()` gövdesine aktif oturum +
`is_platform_admin` dalı (policy metni değişmez; PostgREST/Realtime/Storage esner). Yazma:
tek `destek_yazma_bekci()` statement-trigger'ı (public şemasındaki her r/p tablo, 4 istisna,
9 kara liste) + storage 3 RESTRICTIVE + `organizations` kolon kilidi. Oturum RPC'leri doğrudan
PostgREST (`request_ip()` doğal; 20/gün kayan 24 saat tablo sayımı). EF: `_shared/rol.ts`
`resolveRole` → `ef_rol_baglami` RPC; salt-okumada allow-list dışı her org-kapsamlı aksiyon
`salt_okuma`. Frontend: `useDestekOturumu()` tek sahip hook + `use-organization` sanal üyelik
(memo kısa devre, `status` zinciri) + şerit iki kabukta + `MutationCache.onError` toast.

**Tech Stack:** React 19 + TanStack Query v5 + react-router v7 + Tailwind v4 token sistemi ·
Supabase (Postgres/RLS/DEFINER RPC/trigger/Storage/Edge Function Deno/pg_cron) · pgTAP + vitest.

**Spec:** docs/superpowers/specs/2026-08-26-platform-admin-panel-ap4-design.md (K1-K11 + §3-§6, §8.1, §9)

## Global Constraints

- **Migration damgaları (dizin ucu `20260828170000`):** Task 1 `20260828180000_g38_destek_oturumu_sema.sql` ·
  Task 2 `20260828190000_g38_enjeksiyon.sql` · Task 3 `20260828200000_g38_yazma_bekci.sql` ·
  Task 4 `20260828210000_g38_oturum_rpc.sql`. Her migration başına rollback SQL yorumu.
  pgTAP: `supabase/tests/database/90_g38_destek_oturumu.sql` (Task 1 açar; Task 2/3/4 bölüm
  EKLER, `plan(N)` her görevde güncellenir); Task 4 ayrıca `80_g30_bildirim_sayaclari.sql` ve
  `74_g26_erisim_logu.sql`'i günceller. `66_mfa_aal_politika.sql` ve `68_g26_erisim_grant.sql`
  DEĞİŞTİRİLMEZ (kör-tarama otomatik kapsar — migration policy/revoke'u yazmazsa kırmızı döner).
- **Platform kapısı (koşulsuz ilk satır, literal AYNEN):**
  `if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then raise exception 'yetkisiz'; end if;`
- **Gerçek-okul kapısı (enjeksiyon-bağışık, literal AYNEN):**
  `if not (exists (select 1 from organization_members m where m.user_id = auth.uid() and m.organization_id = v_org and m.status = 'active' and m.role in ('owner','admin')) and not coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false)) then raise exception 'yetkisiz'; end if;`
  — `current_role()` bu kapıda KULLANILMAZ.
- **Aktif oturum koşulu (her kullanımda aynı iki koşul, yardımcı fonksiyona ÇIKARILMAZ):**
  `s.ended_at is null and s.expires_at > now()`. Enjeksiyon dalında ek koşul:
  `and (select p.is_platform_admin from profiles p where p.id = auth.uid())`.
- **Salt-okuma = `write_decision is distinct from 'approved'`** (NULL-güvenli; karar bekleyen
  oturum salt-okumadır) — trigger, `destek_yazma_engelli`, `get_my_support_session.salt_okuma`,
  `ef_rol_baglami.salt_okuma` dördünde AYNI ifade.
- **Kara liste (trigger, her iki modda `destek_oturumu_yasak`):** `organization_members,
  invitations, subscriptions, subscription_requests, plans, user_locations, retention_policies,
  purge_queue, legal_texts`. **İstisna (trigger konmaz):** `audit_log, support_sessions,
  support_tickets, support_messages`.
- **Hata literalleri:** YENİ `salt_okuma`, `destek_oturumu_yasak` (trigger yolunda PostgREST
  400/P0001; EF yolunda 403). Yeni bağlamda `limit_asildi` (20/gün), `cakisma` (aktif oturum
  var), `gecersiz_durum`. Mevcut `yetkisiz`, `gecersiz_girdi`, `bulunamadi`.
- **Audit:** `support.session_started` (org=hedef, actor=admin, `ip = public.request_ip()`,
  diff `{write_requested, expires_at}`) · `support.session_ended` (diff `{ended_by,
  write_enabled}`) · YENİ `support.write_approved` / `support.write_rejected` (entity
  `support_session`, diff `{}`). `reason` ASLA diff'e girmez. Katalog-ÖNCE: `packages/shared/src/audit-actions.ts`
  + `apps/web/src/features/privacy/audit-etiketleri.ts` (Task 1), SONRA migration (Task 4).
  **`audit-actions.test.ts` yalnız `insert into audit_log (...) values (...)` kalıbını tanır** —
  G38'in YENİ yazdığı hiçbir audit satırı CTE/`insert … select` kalıbında OLMAZ (mevcut G26
  `purge_audit_log` gövdesi birebir kopyalandığı için o kalıbı taşır — tarayıcı onu bugün de
  sessizce atlar); çoklu satır için `for r in update … returning … loop insert … values (…,
  'support.session_ended', …) end loop`.
- **Üçlü revoke:** her yeni fonksiyon `revoke execute … from public; … from anon;` + dar grant
  (`to authenticated`); `expire_support_sessions` ve trigger fonksiyonu `authenticated`'tan da
  revoke (`expire` yalnız `service_role`). Yeni tablo: `revoke all on table … from public, anon,
  authenticated` + `grant select … to authenticated`; `service_role` grant YOK.
- **Yeni DEFINER fonksiyonlar `set search_path = public`; bekçi fonksiyonları
  (`destek_yazma_bekci`, `destek_yazma_engelli`) `set search_path = public, pg_temp`.**
- **`returns table` alias dersi (G35):** gövdedeki TÜM kolon referansları alias'lı;
  `public.current_role(...)` şema öneki ZORUNLU.
- **Frontend:** ham hex / `dark:` / ham form elemanı YASAK; tüm metinler sözlükten
  (`SUPPORT_SESSION_METIN` vb.); Badge yalnız DURUM (5 tone), kimlik etiketi accent pili
  (`ROZET_BICIM` + `bg-accent-purple-bg text-accent-purple`); her ekranda 4 durum; tek h1;
  `platformAdminKeys` EAGER dosyalardan (`use-organization`, `guards`, `providers`, `lib/query`)
  İTHAL EDİLMEZ (literal `['platform-admin']`); `lib/` `features/` ithal etmez; ConfirmDialog onay
  etiketleri 'Evet, kapat' / 'Evet, izin ver' / 'Evet, sonlandır' (dialog kapatma ikonu
  `aria-label="Kapat"` ile çakışma dersi); Radix Select `value={x ?? ''}`; vitest
  `mockRejectedValue` (Once'suz); Portal → `document.querySelector`.
- **Bundle:** entry ≤ 260 KB (bugün 228.77 → **230.92** G38 kapanışında, final düzeltme
  dalgası dahil — `docs/audit/38-destek-oturumu.md` §3); eager dokunuşlar (Task 7) ölçüldü
  ve raporlandı.
- **Commit:** Türkçe gövde, tip `feat|fix|test|docs|refactor|chore`, trailer
  `Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>`; yalnız yerel commit, `dev` dalı.

---

### Task 1: Audit kataloğu + `support_sessions` şeması + pgTAP bölüm A

**Files:**
- Modify: `packages/shared/src/audit-actions.ts` (dizinin sonu, `'support_ticket.attachment_uploaded',` satırından sonra)
- Modify: `apps/web/src/features/privacy/audit-etiketleri.ts` (`AUDIT_ISLEM_ETIKETLERI` +
  `AUDIT_KAYIT_TURU_ETIKETLERI`) — ⚠ dosyadaki gerçek export adı `AUDIT_ISLEM_ETIKETLERI`'dir
  (`audit-etiketleri.ts:17`); `AUDIT_ETIKETLERI` diye bir export YOKTUR.
- Create: `supabase/migrations/20260828180000_g38_destek_oturumu_sema.sql`
- Create: `supabase/tests/database/90_g38_destek_oturumu.sql`

**Interfaces:**
- Consumes: `public.role_can(text,text)`, `public.current_role(uuid)`, `public.current_org_ids()`,
  `public.mfa_dogrulanmis_faktor_var()` (mevcut, DEĞİŞTİRİLMEZ).
- Produces:
  - tablo `public.support_sessions` (kolon/CHECK/indeks adları spec §3.5 AYNEN:
    `support_sessions_sure`, `support_sessions_bitis`, `support_sessions_karar`,
    `support_sessions_aktif_admin_idx`, `support_sessions_aktif_org_idx`,
    `support_sessions_admin_baslangic_idx`), policy `support_sessions_select`,
    RESTRICTIVE policy `mfa_aal2_kapisi`.
  - audit anahtarları `support.write_approved`, `support.write_rejected`.
  - kayıt türü etiketi `AUDIT_KAYIT_TURU_ETIKETLERI.support_session = 'Destek oturumu'`.
  - pgTAP fikstürü: org A90 (`90101010-1010-1010-1010-101010101011`) + org B90
    (`90101010-1010-1010-1010-101010101012`); kullanıcılar owner A / admin A / teacher A /
    owner B / `padmin-90` / `padmin2-90` / `padmin3-90`; 4 `support_sessions` satırı
    (S1 aktif-A · S2 süresi dolmuş-açık-A · S3 bitmiş-A · S4 bitmiş-B; id'ler
    `…303001`-`…303004`) — Task 2/3/4 bu satırları AYNEN kullanır. Task 4 kendi D0
    fikstüründe **S5**'i (padmin3'ün SÜRESİ DOLMUŞ AÇIK satırı, id `…303005`) ekler;
    fikstür numaralandırması BOŞLUKSUZDUR (S1…S5).
- **Bu görevde eklenen arayüz (iskelette yoktu):** üçüncü platform admin `padmin3-90`
  (`ffffff90-0000-0000-0000-000000000002`) — Task 4'ün `limit_asildi` ve `gecersiz_girdi`/
  `bulunamadi` kapı testleri padmin/padmin2'nin oturum durumunu bozmadan koşsun diye.

- [ ] **Step 1: Audit kataloğunu genişlet (katalog-ÖNCE)**

`packages/shared/src/audit-actions.ts` — dizinin son satırı olan
`  'support_ticket.attachment_uploaded',` satırından SONRA, `] as const;` satırından ÖNCE ekle:

```ts
  // G38 Task 1 (docs/plans/38-destek-oturumu.md; spec §3.6) — destek oturumu
  // (impersonation) yazma kararı. Yazıcı: decide_support_write
  // (20260828210000_g38_oturum_rpc.sql). Aksiyon adı v_action değişkenine
  // CASE/WHEN ile atanır (admin_set_org_status emsali — audit-actions.test.ts'in
  // tarayıcısı bu kalıbı çözer). Diff BOŞ (`'{}'::jsonb`): oturum id entity_id'de,
  // `reason` ASLA diff'e girmez.
  'support.write_approved',
  'support.write_rejected',
```

- [ ] **Step 2: Etiket sözlüklerini genişlet**

`apps/web/src/features/privacy/audit-etiketleri.ts` — `AUDIT_ISLEM_ETIKETLERI` içinde
(`audit-etiketleri.ts:17`; çapa satırı `:129`)
`  'support_ticket.attachment_uploaded': 'Destek talebine görsel eklendi',` satırından SONRA ekle:

```ts
  // G38 Task 1 — destek oturumu yazma kararı (okul tarafı verir).
  'support.write_approved': 'Destek oturumuna yazma izni verildi',
  'support.write_rejected': 'Destek oturumuna yazma izni reddedildi',
```

Aynı dosyada `AUDIT_KAYIT_TURU_ETIKETLERI` içinde `  support_message: 'Destek mesajı',`
satırından SONRA (Record kapanış `};`'den önce) ekle:

```ts
  // G38 Task 1 — destek oturumu entity_type'ı (support.session_started/ended +
  // support.write_approved/rejected satırlarının tamamı bunu yazar).
  support_session: 'Destek oturumu',
```

- [ ] **Step 3: Katalog testlerini koş**

Run (apps/web içinde): `npm run test -- --run tests/shared/audit-actions.test.ts tests/features/audit-etiketleri.test.ts`
Expected: PASS (yeni iki aksiyon henüz hiçbir migration'da kullanılmıyor — tarayıcı test
yalnız migration literallerinin katalogda OLMASINI ister, tersini değil).

- [ ] **Step 4: pgTAP dosyasını yaz (RED)**

`supabase/tests/database/90_g38_destek_oturumu.sql` (yeni dosya — Task 2/3/4 aynı dosyaya
bölüm EKLER, `plan(N)` her görevde artar):

```sql
-- G38 Task 1 — support_sessions şeması, CHECK'ler, partial unique, RLS izolasyonu.
-- Task 2 (okuma enjeksiyonu), Task 3 (yazma bekçisi) ve Task 4 (oturum RPC'leri)
-- bu dosyaya BÖLÜM EKLER (plan sayısı o görevlerde artar).
-- Kalıp: 89_g37_destek.sql (fikstür + rol-geçiş dersleri AYNEN).
--
-- ⚠ FİKSTÜR KURALI (dosyanın tamamı için): superuser fikstür yazmalarından ÖNCE
--    `reset role;` + `select set_config('request.jwt.claims','',true);` yazılır.
--    Task 3'ün destek_yazma_bekci trigger'ı auth.uid()'e bakar; GUC temizlenmezse
--    superuser fikstürü de "aktif oturumdaki admin" sayılır ve salt_okuma /
--    destek_oturumu_yasak ile düşer.
begin;
create extension if not exists pgtap with schema extensions;
select plan(25);

-- ════════════════════════════════════════════════════════════════════
-- Kurulum (superuser). Org A90 (owner + admin + teacher, 1 lokasyon) ·
-- Org B90 (owner, 1 lokasyon) · padmin-90 (bayrak var, üyelik YOK) ·
-- padmin2-90 (bayrak var, üyelik YOK — Task 4'te A90'a owner olarak eklenir) ·
-- padmin3-90 (bayrak var, üyelik YOK — Task 4 limit/kapı testleri).
-- ════════════════════════════════════════════════════════════════════
insert into auth.users (instance_id, id, aud, role, email) values
  ('00000000-0000-0000-0000-000000000000','aaaaaa90-0000-0000-0000-000000000001','authenticated','authenticated','owner-a90@test.local'),
  ('00000000-0000-0000-0000-000000000000','bbbbbb90-0000-0000-0000-000000000001','authenticated','authenticated','admin-a90@test.local'),
  ('00000000-0000-0000-0000-000000000000','cccccc90-0000-0000-0000-000000000001','authenticated','authenticated','teacher-a90@test.local'),
  ('00000000-0000-0000-0000-000000000000','dddddd90-0000-0000-0000-000000000001','authenticated','authenticated','owner-b90@test.local'),
  ('00000000-0000-0000-0000-000000000000','eeeeee90-0000-0000-0000-000000000001','authenticated','authenticated','padmin-90@test.local'),
  ('00000000-0000-0000-0000-000000000000','ffffff90-0000-0000-0000-000000000001','authenticated','authenticated','padmin2-90@test.local'),
  ('00000000-0000-0000-0000-000000000000','ffffff90-0000-0000-0000-000000000002','authenticated','authenticated','padmin3-90@test.local');

update profiles set is_platform_admin = true
 where id in ('eeeeee90-0000-0000-0000-000000000001',
              'ffffff90-0000-0000-0000-000000000001',
              'ffffff90-0000-0000-0000-000000000002');

insert into organizations (id, name, slug) values
  ('90101010-1010-1010-1010-101010101011','Okul A90','okul-a90-test'),
  ('90101010-1010-1010-1010-101010101012','Okul B90','okul-b90-test');

insert into organization_members (organization_id, user_id, role, status) values
  ('90101010-1010-1010-1010-101010101011','aaaaaa90-0000-0000-0000-000000000001','owner','active'),
  ('90101010-1010-1010-1010-101010101011','bbbbbb90-0000-0000-0000-000000000001','admin','active'),
  ('90101010-1010-1010-1010-101010101011','cccccc90-0000-0000-0000-000000000001','teacher','active'),
  ('90101010-1010-1010-1010-101010101012','dddddd90-0000-0000-0000-000000000001','owner','active');

-- ÜÇ KAPI (get_pending_counts, Task 4) + çocuk limiti (upsert_child_with_guardians,
-- Task 3) abonelik satırı ister; plan 'trial' 20260727214711:220'de seed'lidir.
insert into subscriptions (organization_id, plan_code, status, current_period_end) values
  ('90101010-1010-1010-1010-101010101011','trial','trialing', now() + interval '14 days'),
  ('90101010-1010-1010-1010-101010101012','trial','trialing', now() + interval '14 days');

-- Tek aktif lokasyon: set_location_id_default() BEFORE INSERT trigger'ının 3. dalı
-- (org'un TEK aktif lokasyonu) classes/children yazmalarını NOT NULL'a düşmeden
-- tamamlar; Task 2 current_location_ids(A) owner dalını da bu satır besler.
insert into locations (organization_id, id, name) values
  ('90101010-1010-1010-1010-101010101011','90202020-2020-2020-2020-202020202011','Merkez A90'),
  ('90101010-1010-1010-1010-101010101012','90202020-2020-2020-2020-202020202012','Merkez B90');

-- Oturum fikstürü (Task 2/3/4 bu 4 satırı kullanır):
--   S1 = AKTİF, org A90, padmin, write_requested=true / write_decision=null
--        (karar bekleyen → salt-okuma; ÜÇ katman testinin kaynağı)
--   S2 = AÇIK ama SÜRESİ DOLMUŞ, org A90, padmin2 (partial unique padmin ile
--        çakışmasın diye ayrı admin) — Task 4'ün "kapatıp yeni açar" testi
--   S3 = BİTMİŞ, org A90, padmin
--   S4 = BİTMİŞ, org B90, padmin (Task 2'nin "başka org'un satırını görmez" negatifi)
insert into support_sessions
  (id, organization_id, admin_id, started_at, expires_at, ended_at, ended_by,
   write_requested, write_decision, write_decided_at, write_decided_by, reason) values
  ('90303030-3030-3030-3030-303030303001','90101010-1010-1010-1010-101010101011',
   'eeeeee90-0000-0000-0000-000000000001', now(), now() + interval '2 hours',
   null, null, true, null, null, null, 'A90 fikstur oturumu'),
  ('90303030-3030-3030-3030-303030303002','90101010-1010-1010-1010-101010101011',
   'ffffff90-0000-0000-0000-000000000001', now() - interval '3 hours', now() - interval '1 hour',
   null, null, false, null, null, null, 'A90 suresi dolmus oturum'),
  ('90303030-3030-3030-3030-303030303003','90101010-1010-1010-1010-101010101011',
   'eeeeee90-0000-0000-0000-000000000001', now() - interval '5 hours', now() - interval '3 hours',
   now() - interval '4 hours', 'admin', false, null, null, null, 'A90 bitmis oturum'),
  ('90303030-3030-3030-3030-303030303004','90101010-1010-1010-1010-101010101012',
   'eeeeee90-0000-0000-0000-000000000001', now() - interval '9 hours', now() - interval '7 hours',
   now() - interval '8 hours', 'school', false, null, null, null, 'B90 bitmis oturum');

-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM A — yapı (1-9).
-- ════════════════════════════════════════════════════════════════════
select has_table('public','support_sessions','support_sessions tablosu var');                        -- 1
select ok(
  (select c.relrowsecurity from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname='public' and c.relname='support_sessions'),
  'support_sessions RLS acik');                                                                      -- 2
select ok(
  exists (select 1 from pg_policies where schemaname='public'
          and tablename='support_sessions' and policyname='mfa_aal2_kapisi'
          and permissive='RESTRICTIVE'),
  'support_sessions mfa_aal2_kapisi RESTRICTIVE policy var');                                        -- 3
select ok(
  exists (select 1 from pg_policies where schemaname='public'
          and tablename='support_sessions' and policyname='support_sessions_select'),
  'support_sessions_select policy var');                                                             -- 4
-- ⚠ `has_index(...)` KULLANILMAZ: repoda 0 emsali var (`grep -rn "has_index("
--   supabase/tests/database/*.sql` → 0 isabet) ve 4 argümanlı aşırı yüklemesi son
--   argümanı "boşluk içeriyorsa açıklama, yoksa kolon adı" sezgisiyle ayırır.
--   Repoda kanıtlı yol pg_indexes taramasıdır (15_saglamlastirma.sql:62,
--   22_consents.sql:102-104).
select ok(
  exists (select 1 from pg_indexes where schemaname='public'
          and tablename='support_sessions'
          and indexname='support_sessions_aktif_admin_idx'),
  'support_sessions_aktif_admin_idx var (admin basina TEK acik satir)');                             -- 5
select ok(
  exists (select 1 from pg_indexes where schemaname='public'
          and tablename='support_sessions'
          and indexname='support_sessions_aktif_org_idx'),
  'support_sessions_aktif_org_idx var');                                                             -- 6
select ok(
  exists (select 1 from pg_indexes where schemaname='public'
          and tablename='support_sessions'
          and indexname='support_sessions_admin_baslangic_idx'),
  'support_sessions_admin_baslangic_idx var (20/gun sayimi + gecmis)');                              -- 7
select is(
  (select a.attnum from pg_attribute a
    where a.attrelid = 'public.support_sessions'::regclass and a.attname = 'organization_id'),
  1::smallint, 'organization_id ILK kolon (cok kiracililik konvansiyonu §4)');                       -- 8
select is(
  has_table_privilege('authenticated','public.support_sessions','TRUNCATE'), false,
  'authenticated support_sessions i TRUNCATE edemez (68 kor-taramasi ile ayni durus)');              -- 9

-- ════════════════════════════════════════════════════════════════════
-- CHECK kısıtları (10-17) — superuser insert'leri 23514 ile düşer.
-- ════════════════════════════════════════════════════════════════════
select throws_ok(
  $q$insert into support_sessions (organization_id, admin_id, started_at, expires_at, reason)
     values ('90101010-1010-1010-1010-101010101011','eeeeee90-0000-0000-0000-000000000001',
             now(), now() + interval '3 hours', 'sure tavani')$q$,
  '23514', null, 'support_sessions_sure: 2 saatten uzun oturum reddedilir');                         -- 10
select throws_ok(
  $q$insert into support_sessions (organization_id, admin_id, started_at, expires_at, reason)
     values ('90101010-1010-1010-1010-101010101011','eeeeee90-0000-0000-0000-000000000001',
             now(), now() - interval '1 minute', 'ters sure')$q$,
  '23514', null, 'support_sessions_sure: expires_at <= started_at reddedilir');                      -- 11
select throws_ok(
  $q$insert into support_sessions (organization_id, admin_id, expires_at, ended_at, reason)
     values ('90101010-1010-1010-1010-101010101011','eeeeee90-0000-0000-0000-000000000001',
             now() + interval '1 hour', now(), 'yarim bitis')$q$,
  '23514', null, 'support_sessions_bitis: ended_at dolu ended_by bos reddedilir');                   -- 12
select throws_ok(
  $q$insert into support_sessions (organization_id, admin_id, expires_at, ended_by, reason)
     values ('90101010-1010-1010-1010-101010101011','eeeeee90-0000-0000-0000-000000000001',
             now() + interval '1 hour', 'admin', 'yarim bitis 2')$q$,
  '23514', null, 'support_sessions_bitis: ended_by dolu ended_at bos reddedilir');                   -- 13
select throws_ok(
  $q$insert into support_sessions (organization_id, admin_id, expires_at, write_requested,
                                   write_decision, reason)
     values ('90101010-1010-1010-1010-101010101011','eeeeee90-0000-0000-0000-000000000001',
             now() + interval '1 hour', true, 'approved', 'yarim karar')$q$,
  '23514', null, 'support_sessions_karar: karar dolu ama decided_at/by bos reddedilir');             -- 14
select throws_ok(
  $q$insert into support_sessions (organization_id, admin_id, expires_at, write_requested,
                                   write_decision, write_decided_at, write_decided_by, reason)
     values ('90101010-1010-1010-1010-101010101011','eeeeee90-0000-0000-0000-000000000001',
             now() + interval '1 hour', false, 'approved', now(),
             'aaaaaa90-0000-0000-0000-000000000001', 'istenmemis karar')$q$,
  '23514', null, 'support_sessions_karar: write_requested=false iken karar reddedilir');             -- 15
select throws_ok(
  $q$insert into support_sessions (organization_id, admin_id, expires_at, reason)
     values ('90101010-1010-1010-1010-101010101011','eeeeee90-0000-0000-0000-000000000001',
             now() + interval '1 hour', '   ')$q$,
  '23514', null, 'reason: yalniz bosluk reddedilir (btrim >= 1)');                                   -- 16
select throws_ok(
  format($q$insert into support_sessions (organization_id, admin_id, expires_at, reason)
     values ('90101010-1010-1010-1010-101010101011','eeeeee90-0000-0000-0000-000000000001',
             now() + interval '1 hour', %L)$q$, repeat('x', 201)),
  '23514', null, 'reason: 201 karakter reddedilir');                                                 -- 17

-- Partial unique (18): padmin'in ZATEN açık S1 satırı var.
select throws_ok(
  $q$insert into support_sessions (organization_id, admin_id, expires_at, reason)
     values ('90101010-1010-1010-1010-101010101012','eeeeee90-0000-0000-0000-000000000001',
             now() + interval '1 hour', 'ikinci acik satir')$q$,
  '23505', null, 'support_sessions_aktif_admin_idx: admin basina IKINCI acik satir reddedilir');     -- 18

-- ════════════════════════════════════════════════════════════════════
-- RLS izolasyonu (19-25). NOT: Task 2'nin enjeksiyonu HENÜZ yok sayılmaz —
-- bu assert'ler enjeksiyondan SONRA da yeşil kalacak biçimde seçildi
-- (padmin2'nin tek satırı SÜRESİ DOLMUŞ S2, padmin'in oturumu A90'da).
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa90-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is((select count(*)::int from support_sessions), 3,
  'owner A90: kendi okulunun 3 oturum satirini gorur (S1+S2+S3)');                                   -- 19
select is(
  (select count(*)::int from support_sessions s
    where s.organization_id = '90101010-1010-1010-1010-101010101012'), 0,
  'IZOLASYON: owner A90 komsu org B90 satirini GOREMEZ');                                            -- 20
select throws_ok(
  $q$insert into support_sessions (organization_id, admin_id, expires_at, reason)
     values ('90101010-1010-1010-1010-101010101011','aaaaaa90-0000-0000-0000-000000000001',
             now() + interval '1 hour', 'owner yazamaz')$q$,
  '42501', null, 'owner A90: support_sessions dogrudan INSERT grant YOK (yazma yalniz DEFINER RPC)'); -- 21

select set_config('request.jwt.claims','{"sub":"cccccc90-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is((select count(*)::int from support_sessions), 0,
  'teacher A90: oturum satiri goremez (org.settings yetkisi yok)');                                  -- 22

select set_config('request.jwt.claims','{"sub":"dddddd90-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is((select count(*)::int from support_sessions), 1,
  'owner B90: yalniz KENDI okulunun satirini gorur (S4)');                                           -- 23

select set_config('request.jwt.claims','{"sub":"ffffff90-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is((select count(*)::int from support_sessions), 0,
  'AKTIF oturumu OLMAYAN platform admin (padmin2, S2 suresi dolmus): dogrudan SELECT 0 satir');      -- 24
reset role;
select set_config('request.jwt.claims','',true);

set local role anon;
select throws_ok($q$select count(*) from support_sessions$q$,
  '42501', null, 'anon: support_sessions SELECT yetkisi YOK');                                       -- 25
reset role;

select * from finish();
rollback;
```

`plan(N) = 25`

- [ ] **Step 5: pgTAP'ı koş, RED olduğunu gör**

Run (repo kökü): `npx supabase db reset; npx supabase test db`
Expected: `90_g38_destek_oturumu.sql` FAIL — `relation "support_sessions" does not exist`.

- [ ] **Step 6: Migration'ı yaz**

`supabase/migrations/20260828180000_g38_destek_oturumu_sema.sql`:

```sql
-- G38 Task 1 (docs/plans/38-destek-oturumu.md) — destek oturumu (impersonation)
-- şeması: support_sessions. Spec:
-- docs/superpowers/specs/2026-08-26-platform-admin-panel-ap4-design.md §3.5.
--
-- Yazma policy'si YOK — tüm yazma Task 4'ün DEFINER RPC'lerinden. Okuma policy'si
-- okulun KENDİ kartı içindir (owner + admin, org.settings). Platform admin'in
-- kendi oturumunu okuma yolu `get_my_support_session()` (Task 2) — bu tablodan
-- DOĞRUDAN okumaz (oturumsuzken current_org_ids() boş küme verir).
--
-- "Açık satır" (ended_at is null) ile "aktif oturum" (ended_at is null and
-- expires_at > now()) FARKLI kümelerdir; aradaki fark süresi dolmuş ama henüz
-- kapatılmamış satırdır. Partial unique index YALNIZ "açık" kümesini tekilleştirir;
-- admin_start_support_session (Task 4) süresi dolmuş açık satırları KENDİSİ kapatır,
-- böylece kullanıcıya ham 23505 sızmaz.
--
-- Etkin mod: yazma = write_decision = 'approved' (yalnız write_requested iken
-- mümkün — support_sessions_karar). `write_decision is distinct from 'approved'`
-- = salt-okuma; KARAR BEKLEYEN oturum da salt-okumadır (üç-değerli mantık tuzağı).
--
-- `reason` okula gösterilir; audit diff'ine ASLA girmez (§3.6).
--
-- Rollback:
--   drop table if exists public.support_sessions;
--   -- (mfa_aal2_kapisi ve support_sessions_select policy'leri tabloyla birlikte düşer)

create table support_sessions (
  organization_id uuid not null references organizations(id) on delete cascade,  -- İLK kolon
  id uuid primary key default gen_random_uuid(),
  admin_id uuid not null references auth.users(id),
  started_at timestamptz not null default now(),
  expires_at timestamptz not null,
  ended_at timestamptz,
  ended_by text check (ended_by in ('admin','school','expired','incident')),
  write_requested boolean not null default false,
  write_decision text check (write_decision in ('approved','rejected')),
  write_decided_at timestamptz,
  write_decided_by uuid references auth.users(id),
  reason text not null check (char_length(btrim(reason)) between 1 and 200),
  -- Süre tavanı SABİT 2 saat (parametre yok — spec §4). now() ile yazılır,
  -- clock_timestamp() DEĞİL: aynı ifadede started_at default'u da now() olduğu
  -- için `<=` sınırı tam sınırda geçer.
  constraint support_sessions_sure check (expires_at > started_at
                                          and expires_at <= started_at + interval '2 hours'),
  constraint support_sessions_bitis check ((ended_at is null) = (ended_by is null)),
  constraint support_sessions_karar check (
    (write_decision is null) = (write_decided_at is null)
    and (write_decision is null) = (write_decided_by is null)
    and (write_decision is null or write_requested))
);

-- Admin başına TEK açık satır (cakisma'nın DB seviyesindeki sigortası).
create unique index support_sessions_aktif_admin_idx
  on support_sessions (admin_id) where ended_at is null;
-- Okul kartının "bu okulda açık oturum var mı" bakışı.
create index support_sessions_aktif_org_idx
  on support_sessions (organization_id) where ended_at is null;
-- 20/gün kayan pencere sayımı + oturum geçmişi.
create index support_sessions_admin_baslangic_idx
  on support_sessions (admin_id, started_at desc);

alter table support_sessions enable row level security;

-- Okuma: yalnız kendi okulunun org.settings yetkilisi (owner + admin).
-- Yazma policy'si YOK — tüm yazma DEFINER RPC'lerden (Task 4).
create policy "support_sessions_select" on support_sessions
  for select using (
    organization_id in (select public.current_org_ids())
    and public.role_can(coalesce(public.current_role(organization_id), ''), 'org.settings')
  );

-- G25 zorunluluğu (20260817110000:26-31) — 66_mfa_aal_politika.sql'in kör-taraması
-- bu satır olmadan KIRMIZI döner (o dosya DEĞİŞTİRİLMEZ).
create policy mfa_aal2_kapisi on public.support_sessions
  as restrictive to authenticated
  using (coalesce((select auth.jwt() ->> 'aal'), 'aal1') = 'aal2'
         or not (select public.mfa_dogrulanmis_faktor_var()));

-- 68_g26_erisim_grant.sql TRUNCATE kör-taraması bu satırla yeşil kalır.
-- `service_role`a AÇIK grant YAZILMAZ (Supabase'in default privileges'ı zaten
-- verir — 89_g37_destek.sql:479-481 bunun kanıtı).
revoke all on table public.support_sessions from public, anon, authenticated;
grant select on table public.support_sessions to authenticated;
```

- [ ] **Step 7: pgTAP'ı koş, GREEN**

Run (repo kökü): `npx supabase db reset; npx supabase test db`
Expected: `90_g38_destek_oturumu.sql` 25/25 PASS; diğer 87 dosya yeşil (toplam dosya 88 —
ölçüm: `ls supabase/tests/database/*.sql | wc -l` bugün **87**; 23 ve 53 numaraları atlanmıştır,
G38 tek yeni dosya ekler);
özellikle `66_mfa_aal_politika.sql` ve `68_g26_erisim_grant.sql` kör-taramaları yeşil
(yeni tablo iki bekçiyi de karşılıyor).

- [ ] **Step 8: vitest katalog testleri + tip denetimi**

Run (apps/web): `npm run test -- --run tests/shared/audit-actions.test.ts tests/features/audit-etiketleri.test.ts`
ve `npx tsc --noEmit -p tsconfig.json`
Expected: PASS / hatasız.

- [ ] **Step 9: Commit**

```bash
git add packages/shared/src/audit-actions.ts apps/web/src/features/privacy/audit-etiketleri.ts supabase/migrations/20260828180000_g38_destek_oturumu_sema.sql supabase/tests/database/90_g38_destek_oturumu.sql
git commit -m "feat(destek-oturumu): support_sessions semasi ve audit katalogu (G38 Task 1)

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---

### Task 2: Okuma enjeksiyonu (`current_org_ids`/`current_role`) + `get_my_support_session` + `ef_rol_baglami` + pgTAP bölüm B

**Files:**
- Create: `supabase/migrations/20260828190000_g38_enjeksiyon.sql`
- Modify: `supabase/tests/database/90_g38_destek_oturumu.sql` (fikstüre 3 satır ekle; bölüm B
  ekle, `plan(25)` → `plan(52)`)

**Interfaces:**
- Consumes: Task 1'in `support_sessions` tablosu + fikstür oturumları (S1-S4);
  `profiles.is_platform_admin`; `organization_members`.
- Produces (imzalar AYNEN; Task 3/4 ve EF Task 5 bunları kullanır):
  - `public.current_org_ids() returns setof uuid` — gövde değişir, imza ve ACL DEĞİŞMEZ.
  - `public.current_role(org uuid) returns text` — gövde değişir, imza ve ACL DEĞİŞMEZ.
  - `public.get_my_support_session() returns jsonb` (null = aktif oturum yok).
  - `public.ef_rol_baglami(p_org uuid) returns jsonb` → `{role, kaynak, salt_okuma}`.
    Spec §4 tablosunun "Kapı: yok" satırından İKİ bilinçli sapma taşır (mimar kararı):
    `p_org is null` → `gecersiz_girdi` ve AÇIK aal2 kapısı (DEFINER gövde
    `mfa_aal2_kapisi`'ni bypass ettiği için koşul birebir tekrarlanır, sağlanmazsa
    `{role:null,…}` döner). İkisi de Task 11 Step 4'te §7.2p'ye kaydedilir.

- [ ] **Step 1: pgTAP fikstürüne sınıf + çocuk + audit satırı ekle (RED hazırlığı)**

`supabase/tests/database/90_g38_destek_oturumu.sql` — fikstürdeki `insert into locations …`
bloğundan SONRA, `-- Oturum fikstürü (Task 2/3/4 …` yorumundan ÖNCE ekle:

```sql
-- G38 Task 2 — enjeksiyonun "okulun verisini görür" kanıtı için A90'da 1 sınıf,
-- 1 çocuk ve 1 audit satırı. location_id set_location_id_default() ile dolar.
insert into classes (id, organization_id, name, academic_year) values
  ('90404040-4040-4040-4040-404040404011','90101010-1010-1010-1010-101010101011',
   'Papatya A90','2026-2027');

insert into children (id, organization_id, class_id, first_name, last_name, birth_date) values
  ('90505050-5050-5050-5050-505050505011','90101010-1010-1010-1010-101010101011',
   '90404040-4040-4040-4040-404040404011','Ada','A90','2022-05-05');

insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff) values
  ('90101010-1010-1010-1010-101010101011','aaaaaa90-0000-0000-0000-000000000001',
   'child.created','child','90505050-5050-5050-5050-505050505011','{}'::jsonb);
```

- [ ] **Step 2: pgTAP bölüm B'yi yaz (RED)**

Aynı dosyada `select plan(25);` satırını `select plan(52);` yap ve `select * from finish();`
satırından ÖNCE bölüm B'yi ekle:

```sql
-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM B (26-52) — G38 Task 2: okuma enjeksiyonu + get_my_support_session +
-- ef_rol_baglami. Aktiflik koşulu HER kullanım noktasında ayrı yazılır
-- (`ended_at is null and expires_at > now()`), enjeksiyon dalında ek olarak
-- is_platform_admin bayrağı ŞARTTIR — bu bölüm üçünü de ayrı doğrular.
-- ════════════════════════════════════════════════════════════════════

-- B1. AKTİF oturumdaki platform admin (padmin, S1 → org A90).
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"eeeeee90-0000-0000-0000-000000000001","role":"authenticated"}', true);

select is(public.current_role('90101010-1010-1010-1010-101010101011'::uuid), 'owner',
  'enjeksiyon: aktif oturumdaki padmin icin current_role(A90) = owner');                             -- 26
select is(
  (select count(*)::int from public.current_org_ids() x
    where x = '90101010-1010-1010-1010-101010101011'), 1,
  'enjeksiyon: current_org_ids() hedef okulu (A90) ICERIR');                                         -- 27
select is(
  (select count(*)::int from public.current_org_ids() x
    where x = '90101010-1010-1010-1010-101010101012'), 0,
  'IZOLASYON: current_org_ids() hedef OLMAYAN okulu (B90) icermez');                                 -- 28
select is((select count(*)::int from children), 1,
  'enjeksiyon: padmin A90 cocugunu gorur');                                                          -- 29
select is((select count(*)::int from classes), 1,
  'enjeksiyon: padmin A90 sinifini gorur');                                                          -- 30
select ok((select count(*) from audit_log) > 0,
  'enjeksiyon: padmin A90 audit_log satirini gorur');                                                -- 31
select is(
  (select count(*)::int from children ch
    where ch.organization_id = '90101010-1010-1010-1010-101010101012'), 0,
  'IZOLASYON: padmin B90 cocugunu GOREMEZ');                                                         -- 32
select is(
  (select count(*)::int from public.current_location_ids('90101010-1010-1010-1010-101010101011'::uuid)),
  1, 'enjeksiyon: current_location_ids(A90) owner dali (tum kampusler) calisir');                    -- 33
select is((select count(*)::int from support_sessions), 3,
  'enjeksiyon: padmin support_sessions ta A90 nin 3 satirini gorur');                                -- 34
select is(
  (select count(*)::int from support_sessions s
    where s.organization_id = '90101010-1010-1010-1010-101010101012'), 0,
  'IZOLASYON: oturumdaki padmin B90 oturum satirini (S4) GOREMEZ');                                  -- 35

-- B2. SÜRESİ DOLMUŞ açık oturum (padmin2, S2) — enjeksiyon KAPALI.
select set_config('request.jwt.claims','{"sub":"ffffff90-0000-0000-0000-000000000001","role":"authenticated"}', true);
-- ⚠ NULL cast'i ev-stilidir (26_ai_daily_limit.sql:36 `null::int`,
--   74_g26_erisim_logu.sql:999 `null::timestamptz`): `is()` polimorfiktir, cast
--   olmadan da çözülür ama repo kalıbı açık tip yazar.
select is(public.current_role('90101010-1010-1010-1010-101010101011'::uuid), null::text,
  'suresi dolmus oturum: current_role(A90) NULL (expires_at > now() kosulu)');                       -- 36
select is((select count(*)::int from children), 0,
  'suresi dolmus oturum: padmin2 hicbir cocugu goremez');                                            -- 37
reset role;
select set_config('request.jwt.claims','',true);

-- B3. BİTMİŞ oturum: S1 geçici olarak kapatılır (superuser), sonra geri açılır.
update support_sessions set ended_at = now(), ended_by = 'admin'
 where id = '90303030-3030-3030-3030-303030303001';
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"eeeeee90-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is((select count(*)::int from children), 0,
  'bitmis oturum: ended_at dolunca enjeksiyon KAPANIR (0 cocuk)');                                   -- 38
reset role;
select set_config('request.jwt.claims','',true);
update support_sessions set ended_at = null, ended_by = null
 where id = '90303030-3030-3030-3030-303030303001';

-- B4. BAYRAK geri alınınca enjeksiyon anında kapanır (ayrılan/ele geçirilen operatör).
update profiles set is_platform_admin = false where id = 'eeeeee90-0000-0000-0000-000000000001';
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"eeeeee90-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is((select count(*)::int from children), 0,
  'bayrak false: is_platform_admin geri alininca enjeksiyon KAPANIR (0 cocuk)');                     -- 39
reset role;
select set_config('request.jwt.claims','',true);
update profiles set is_platform_admin = true where id = 'eeeeee90-0000-0000-0000-000000000001';

-- B5. get_my_support_session (40-44).
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa90-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok($q$select public.get_my_support_session()$q$,
  'P0001','yetkisiz','get_my_support_session: bayraksiz kullanici (owner A90) yetkisiz');            -- 40

select set_config('request.jwt.claims','{"sub":"ffffff90-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is(public.get_my_support_session(), null::jsonb,
  'get_my_support_session: aktif oturumu olmayan platform admin (padmin2) NULL alir');               -- 41

select set_config('request.jwt.claims','{"sub":"eeeeee90-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is(public.get_my_support_session() ->> 'organization_id',
  '90101010-1010-1010-1010-101010101011',
  'get_my_support_session: organization_id hedef okul');                                             -- 42
select is(public.get_my_support_session() ->> 'okul_ad', 'Okul A90',
  'get_my_support_session: okul_ad organizations tan gelir');                                        -- 43
select is((public.get_my_support_session() ->> 'salt_okuma')::boolean, true,
  'get_my_support_session: KARAR BEKLEYEN oturum salt-okumadir (is distinct from approved)');        -- 44

-- B6. ef_rol_baglami üç dal + gecersiz_girdi (45-48).
--     ⚠ Gövdedeki AÇIK aal2 kapısı bu dört assert'i ETKİLEMEZ: fikstür JWT'sinde
--     'aal' anahtarı yoktur (coalesce → 'aal1') ama test kullanıcılarının
--     doğrulanmış MFA faktörü de yoktur → `not mfa_dogrulanmis_faktor_var()`
--     true olur ve kapı açılır (66_mfa_aal_politika.sql ile aynı mantık).
select set_config('request.jwt.claims','{"sub":"aaaaaa90-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is(public.ef_rol_baglami('90101010-1010-1010-1010-101010101011'::uuid),
  '{"role":"owner","kaynak":"uyelik","salt_okuma":false}'::jsonb,
  'ef_rol_baglami: UYELIK dali (owner A90)');                                                        -- 45

select set_config('request.jwt.claims','{"sub":"eeeeee90-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is(public.ef_rol_baglami('90101010-1010-1010-1010-101010101011'::uuid),
  '{"role":"owner","kaynak":"destek","salt_okuma":true}'::jsonb,
  'ef_rol_baglami: DESTEK dali (karar bekleyen oturum -> salt_okuma true)');                         -- 46

select set_config('request.jwt.claims','{"sub":"ffffff90-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is(public.ef_rol_baglami('90101010-1010-1010-1010-101010101011'::uuid),
  '{"role":null,"kaynak":null,"salt_okuma":false}'::jsonb,
  'ef_rol_baglami: BOS dal (uyelik yok, aktif oturum yok)');                                         -- 47
select throws_ok($q$select public.ef_rol_baglami(null)$q$,
  'P0001','gecersiz_girdi','ef_rol_baglami: p_org null -> gecersiz_girdi');                          -- 48
reset role;
select set_config('request.jwt.claims','',true);

-- B7. Yapısal + ACL (49-52).
select ok(
  (select bool_and(p.prosecdef and p.provolatile = 's' and p.proconfig::text like '%search_path=public%')
   from pg_proc p where p.pronamespace = 'public'::regnamespace
     and p.proname in ('current_org_ids','current_role')),
  'current_org_ids/current_role: SECURITY DEFINER + STABLE + search_path=public KORUNDU');           -- 49
select ok(
  (select bool_and(p.prosecdef and p.proconfig::text like '%search_path=public%')
   from pg_proc p where p.pronamespace = 'public'::regnamespace
     and p.proname in ('get_my_support_session','ef_rol_baglami')),
  'get_my_support_session/ef_rol_baglami: SECURITY DEFINER + search_path=public');                   -- 50
set local role anon;
select throws_ok($q$select public.get_my_support_session()$q$,
  '42501','permission denied for function get_my_support_session',
  'anon rolune get_my_support_session icin EXECUTE yok');                                            -- 51
reset role;
select function_privs_are('public','ef_rol_baglami', array['uuid'],
  'authenticated', array['EXECUTE']::name[],
  'authenticated rolune ef_rol_baglami icin EXECUTE VAR (EF _shared/rol.ts tek round-trip)');        -- 52
```

`plan(N) = 52`

- [ ] **Step 3: pgTAP'ı koş, RED olduğunu gör**

Run (repo kökü): `npx supabase db reset; npx supabase test db`
Expected: `90_g38_destek_oturumu.sql` FAIL — 26/27/29-35 (enjeksiyon yok: `current_role`
NULL, 0 satır) ve 40-52 (`function public.get_my_support_session() does not exist`).

- [ ] **Step 4: Migration'ı yaz**

`supabase/migrations/20260828190000_g38_enjeksiyon.sql`:

```sql
-- G38 Task 2 (docs/plans/38-destek-oturumu.md) — okuma enjeksiyonu + oturum
-- okuma yardımcıları. Spec §3.2 + §4 (get_my_support_session, ef_rol_baglami).
--
-- SİNYAL: aktif support_sessions satırı varken platform admin'in HER isteği o
-- okulun bağlamındadır. Enjeksiyon iki YARDIMCI fonksiyonun gövdesine yazılır;
-- 134 policy metninin TEK KARAKTERİ değişmez — PostgREST, Realtime ve Storage
-- aynı iki fonksiyondan geçtiği için üçü birden esner.
--
-- is_platform_admin koşulu ZORUNLUDUR: bayrağı geri alınan operatörün erişimi
-- o anda kesilir. Koşul `exists` yerine SKALER alt sorgu olarak yazılır —
-- planlayıcı InitPlan'a çıkarır; current_role'daki coalesce kısa devresi
-- sayesinde üyelikli okul kullanıcısında ikinci dal HİÇ değerlendirilmez.
--
-- Aktiflik koşulu (`ended_at is null and expires_at > now()`) ayrı yardımcı
-- fonksiyona ÇIKARILMAZ — her kullanım noktasında aynı iki koşul yazılır
-- (ayrı `stable` fonksiyon initplan zincirini gereksiz uzatır).
--
-- ⚠ İki fonksiyonun `revoke`/`grant` durumu DEĞİŞMEZ (varsayılan PUBLIC EXECUTE);
--   `create or replace` ACL'i korur, bu dosyada onlar için ACL satırı YAZILMAZ —
--   134 policy bu fonksiyonlara bağlıdır, dar grant politikayı çökertir
--   (role_can dersi, 20260817110000:69-74).
--
-- Rollback:
--   -- current_org_ids / current_role: 20260727214711_platform.sql:95-122
--   -- gövdelerini AYNEN geri yükle (union / coalesce dalları OLMADAN).
--   drop function if exists public.get_my_support_session();
--   drop function if exists public.ef_rol_baglami(uuid);

-- ════════════════════════════════════════════════════════════════════
-- 1. current_org_ids() — üyelik ∪ aktif destek oturumu (bayrak ŞART).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.current_org_ids()
returns setof uuid
language sql
stable
security definer
set search_path = public
as $$
  select organization_id
  from organization_members
  where user_id = auth.uid()
    and status = 'active'
  union
  select s.organization_id
  from support_sessions s
  where s.admin_id = auth.uid()
    and s.ended_at is null
    and s.expires_at > now()
    and (select p.is_platform_admin from profiles p where p.id = auth.uid());
$$;

-- ════════════════════════════════════════════════════════════════════
-- 2. current_role(org) — üyelik varsa o; yoksa aktif oturum (+bayrak) 'owner'.
--    coalesce KISA DEVRE: üyelikli kullanıcıda ikinci alt sorgu koşmaz.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.current_role(org uuid)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select role
       from organization_members
      where user_id = auth.uid()
        and organization_id = org
        and status = 'active'
      limit 1),
    (select 'owner'
       from support_sessions s
      where s.admin_id = auth.uid()
        and s.organization_id = org
        and s.ended_at is null
        and s.expires_at > now()
        and (select p.is_platform_admin from profiles p where p.id = auth.uid())
      limit 1));
$$;

-- ════════════════════════════════════════════════════════════════════
-- 3. get_my_support_session() — admin'in KENDİ aktif oturumu (şerit + panel).
--    Aktif oturum yoksa SQL NULL döner (hata DEĞİL). Platform kapısı koşulsuz
--    ilk satırdır: bayraksız çağıran 'yetkisiz' alır.
--    `salt_okuma` NULL-güvenli: karar bekleyen oturum SALT-OKUMADIR.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.get_my_support_session()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_sonuc jsonb;
begin
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  select jsonb_build_object(
           'id', s.id,
           'organization_id', s.organization_id,
           'okul_ad', o.name,
           'logo_url', o.logo_url,
           'started_at', s.started_at,
           'expires_at', s.expires_at,
           'salt_okuma', (s.write_decision is distinct from 'approved'),
           'write_requested', s.write_requested,
           'write_decision', s.write_decision,
           'reason', s.reason)
    into v_sonuc
  from support_sessions s
  join organizations o on o.id = s.organization_id
  where s.admin_id = auth.uid()
    and s.ended_at is null
    and s.expires_at > now()
  order by s.started_at desc
  limit 1;

  return v_sonuc;
end;
$$;

revoke execute on function public.get_my_support_session() from public;
revoke execute on function public.get_my_support_session() from anon;
revoke execute on function public.get_my_support_session() from authenticated;
grant  execute on function public.get_my_support_session() to authenticated;

-- ════════════════════════════════════════════════════════════════════
-- 4. ef_rol_baglami(p_org) — Edge Function'ların TEK round-trip'i (§5).
--    ROL KAPISI YOK: kimlik auth.uid()'dir, boş bağlam sızıntı değildir
--    ({role:null, kaynak:null, salt_okuma:false}). Üyelik dalı destek dalını
--    EZER (gerçek üye olan platform admin kendi rolüyle çalışır).
--
--    ⚠ SPEC SAPMASI (mimar kararı, G38 — spec §4 tablosu "Kapı: yok" der):
--    gövde İKİ ek davranış taşır ve ikisi de Task 11'de §7.2p'ye yazılır:
--      (a) `p_org is null` → `gecersiz_girdi` (çağıran EF'in hatası sessizce
--          "rol yok"a dönüşmesin — programlama hatası gürültülü olsun);
--      (b) AÇIK aal2 kapısı: DEFINER gövde `mfa_aal2_kapisi` RESTRICTIVE
--          politikasını BYPASS ettiği için, EF'lerin userClient+RLS yolundan
--          gelen DOLAYLI aal2 kapısı kaybolurdu; koşul burada birebir tekrarlanır
--          ve sağlanmazsa rol YOK döner (fail-closed).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.ef_rol_baglami(p_org uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_role text;
  v_salt boolean;
begin
  if p_org is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- MFA kapısı (mimar kararı, G38): bu fonksiyon DEFINER olduğu için
  -- mfa_aal2_kapisi RESTRICTIVE politikasına TABİ DEĞİLDİR; EF'ler eskiden rolü
  -- userClient'la RLS üzerinden okuduğundan aal1 + doğrulanmış-faktörlü kullanıcı
  -- "dolaylı" bir aal2 kapısına takılıyordu. Aynı koşul burada AÇIKÇA tekrarlanır
  -- (20260817110000_g25_mfa_aal_politika.sql:113-115 ile BİREBİR — `(select …)`
  -- initplan sarmalayıcısı dahil) — sağlanmazsa rol YOK döner (fail-closed;
  -- EF'ler mevcut yetkisiz dalına düşer).
  if not (coalesce((select auth.jwt() ->> 'aal'), 'aal1') = 'aal2'
          or not (select public.mfa_dogrulanmis_faktor_var())) then
    return jsonb_build_object('role', null, 'kaynak', null, 'salt_okuma', false);
  end if;

  select m.role into v_role
  from organization_members m
  where m.user_id = auth.uid()
    and m.organization_id = p_org
    and m.status = 'active'
  limit 1;

  if v_role is not null then
    return jsonb_build_object('role', v_role, 'kaynak', 'uyelik', 'salt_okuma', false);
  end if;

  select (s.write_decision is distinct from 'approved') into v_salt
  from support_sessions s
  where s.admin_id = auth.uid()
    and s.organization_id = p_org
    and s.ended_at is null
    and s.expires_at > now()
    and (select p.is_platform_admin from profiles p where p.id = auth.uid())
  limit 1;

  if found then
    -- coalesce savunma satırı: salt_okuma ASLA null dönmez.
    return jsonb_build_object('role', 'owner', 'kaynak', 'destek',
                              'salt_okuma', coalesce(v_salt, true));
  end if;

  return jsonb_build_object('role', null, 'kaynak', null, 'salt_okuma', false);
end;
$$;

revoke execute on function public.ef_rol_baglami(uuid) from public;
revoke execute on function public.ef_rol_baglami(uuid) from anon;
revoke execute on function public.ef_rol_baglami(uuid) from authenticated;
grant  execute on function public.ef_rol_baglami(uuid) to authenticated;
```

- [ ] **Step 5: pgTAP'ı koş, GREEN**

Run (repo kökü): `npx supabase db reset; npx supabase test db`
Expected: `90_g38_destek_oturumu.sql` 52/52 PASS; diğer 87 dosya yeşil (toplam dosya 88) — `current_org_ids`/
`current_role` gövdesi değiştiği için TÜM izolasyon dosyaları (20-89) yeşil kalmalı
(üyelikli kullanıcı davranışı BİREBİR aynı; ikinci dal yalnız bayraklı admin için koşar).

- [ ] **Step 6: Commit**

```bash
git add supabase/migrations/20260828190000_g38_enjeksiyon.sql supabase/tests/database/90_g38_destek_oturumu.sql
git commit -m "feat(destek-oturumu): okuma enjeksiyonu, get_my_support_session ve ef_rol_baglami (G38 Task 2)

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---

### Task 3: Yazma bekçisi trigger'ı + storage 3 RESTRICTIVE + `organizations` kolon kilidi + pgTAP bölüm C

**Files:**
- Create: `supabase/migrations/20260828200000_g38_yazma_bekci.sql`
- Modify: `supabase/tests/database/90_g38_destek_oturumu.sql` (bölüm C ekle,
  `plan(52)` → `plan(87)`)

**Interfaces:**
- Consumes: Task 1 `support_sessions`, Task 2 enjeksiyonu (`current_role` → 'owner'),
  mevcut `upsert_child_with_guardians(jsonb)`, `save_retention_policy(jsonb)`,
  `admin_change_plan(uuid, text, timestamptz, text)`.
- Produces:
  - `public.destek_yazma_bekci() returns trigger` — statement-level bekçi (üçlü revoke,
    `set search_path = public, pg_temp`).
  - Trigger adı `destek_yazma_bekci`, public şemasındaki HER `r`/`p` tabloda (4 istisna hariç).
  - `public.destek_yazma_engelli() returns boolean` — storage policy'lerinin yardımcısı
    (üçlü revoke + `grant execute to authenticated`).
  - `storage.objects` üzerinde 3 RESTRICTIVE policy: `destek_salt_okuma_insert`,
    `destek_salt_okuma_update`, `destek_salt_okuma_delete`.
  - `organizations` kolon kilidi: yazılabilir küme `name, phone, address, city, logo_url`
    (`authenticated`); `anon`'un tablo-geneli UPDATE yetkisi de geri alınır, ona dar
    grant VERİLMEZ.

**Seçilen DEFINER yazma RPC'si (kanıt):** repoda `save_class` YOKTUR
(`grep -rn "function public.save_class" supabase/migrations/*.sql` → 0 isabet). `authenticated`'a
grant'lı, owner'ın çağırabileceği en basit yazma RPC'si `public.upsert_child_with_guardians(p jsonb)`
(en güncel gövde `20260819110000_g26_riza_rpc.sql:338`, imza `(jsonb) returns uuid`); spec §8.1 de
bu RPC'yi adlandırır. Kapı sırası: `role_can(current_role(org),'child.create')` → class/child
doğrulaması → vasi kümesi → `subscriptions ⋈ plans` (fikstürde 'trial' planı var) → `insert into
children` — bekçi trigger'ı TAM BU INSERT ifadesinde ateşler.

- [ ] **Step 1: pgTAP bölüm C'yi yaz (RED)**

`supabase/tests/database/90_g38_destek_oturumu.sql` — `select plan(52);` → `select plan(87);`
ve `select * from finish();` satırından ÖNCE ekle:

```sql
-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM C (53-87) — G38 Task 3: yazma bekçisi (statement-level trigger),
-- storage RESTRICTIVE policy'leri, organizations kolon kilidi.
--
-- Kör-tarama tgtype bit maskesi (pg_trigger): ROW=1, BEFORE=2, INSERT=4,
-- DELETE=8, UPDATE=16, TRUNCATE=32. Statement-level BEFORE trigger:
--   'r' (normal tablo)      → 2+4+8+16+32 = 62
--   'p' (bolumlenmis tablo) → 2+4+8+16    = 30  (TRUNCATE trigger'i kabul etmez)
-- ════════════════════════════════════════════════════════════════════

-- C1. Kör-tarama + istisna süzgeci (53-55).
select is(
  (select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind in ('r','p')
      and c.relname not in ('audit_log','support_sessions','support_tickets','support_messages')
      and not exists (
        select 1 from pg_trigger tg
         where tg.tgrelid = c.oid
           and tg.tgname = 'destek_yazma_bekci'
           and not tg.tgisinternal
           and tg.tgtype = (case when c.relkind = 'r' then 62 else 30 end)::smallint)),
  0::bigint,
  'KOR-TARAMA: public semasindaki HER r/p tabloda destek_yazma_bekci trigger i var ve olay kumesi relkind e uygun (yeni tablo eklendiginde bu assert kirmizi doner)'); -- 53
select ok(
  (select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind in ('r','p')
      and c.relname not in ('audit_log','support_sessions','support_tickets','support_messages')) > 0,
  'kor-tarama sigortasi: taranan r/p tablo sayisi > 0 (53 bos kumeden gecmiyor)');                    -- 54
select is(
  (select count(*) from pg_trigger tg
    where tg.tgname = 'destek_yazma_bekci' and not tg.tgisinternal
      and tg.tgrelid in ('public.audit_log'::regclass,
                         'public.support_sessions'::regclass,
                         'public.support_tickets'::regclass,
                         'public.support_messages'::regclass)),
  0::bigint,
  'istisna suzgeci: 4 istisna tabloda destek_yazma_bekci trigger i YOK');                            -- 55

-- C2. Fonksiyonlar + ACL (56-62).
-- ⚠ has_function ev-stili: argüman dizisi HER ZAMAN yazılır; argümansız
--   fonksiyonda `array[]::name[]` kullanılır (22_consents.sql:100,
--   14_payments_overdue.sql:128). Üç argümanlı (schema, ad, açıklama) biçim
--   repoda EMSALSİZDİR.
select has_function('public','destek_yazma_bekci', array[]::name[],
  'destek_yazma_bekci var');                                                                         -- 56
select has_function('public','destek_yazma_engelli', array[]::name[],
  'destek_yazma_engelli var');                                                                       -- 57
select ok(
  (select bool_and(p.prosecdef and p.proconfig::text like '%search_path=public, pg_temp%')
   from pg_proc p where p.pronamespace = 'public'::regnamespace
     and p.proname in ('destek_yazma_bekci','destek_yazma_engelli')),
  'bekci fonksiyonlari: SECURITY DEFINER + search_path=public, pg_temp');                            -- 58
select is(
  (select count(*) from pg_policies p
    where p.schemaname = 'storage' and p.tablename = 'objects' and p.permissive = 'RESTRICTIVE'
      and p.policyname in ('destek_salt_okuma_insert','destek_salt_okuma_update','destek_salt_okuma_delete')),
  3::bigint, 'storage.objects: 3 RESTRICTIVE destek policy si var');                                 -- 59
select is(has_function_privilege('authenticated','public.destek_yazma_engelli()','execute'), true,
  'authenticated destek_yazma_engelli yi cagirabilir (policy den cagrilan fonksiyon — role_can dersi)'); -- 60
select is(has_function_privilege('authenticated','public.destek_yazma_bekci()','execute'), false,
  'authenticated destek_yazma_bekci yi cagiramaz (trigger fonksiyonu, uclu revoke)');                -- 61
select is(has_function_privilege('anon','public.destek_yazma_engelli()','execute'), false,
  'anon destek_yazma_engelli yi cagiramaz');                                                         -- 62

-- C3. SALT-OKUMA (padmin, S1 = write_requested true / karar NULL) — 63-72.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"eeeeee90-0000-0000-0000-000000000001","role":"authenticated"}', true);

select throws_ok(
  $q$insert into children (organization_id, first_name, last_name, birth_date)
     values ('90101010-1010-1010-1010-101010101011','Salt','Okuma','2022-01-01')$q$,
  'P0001','salt_okuma','salt-okuma: DOGRUDAN children INSERT -> salt_okuma');                        -- 63
select throws_ok(
  $q$select public.upsert_child_with_guardians(jsonb_build_object(
       'organization_id','90101010-1010-1010-1010-101010101011',
       'child', jsonb_build_object('first_name','Rpc','last_name','Cocuk','birth_date','2022-02-02'),
       'guardians', jsonb_build_array(jsonb_build_object(
          'full_name','Veli Bir','phone','05001112233','relation','anne',
          'is_primary', true, 'is_legal_representative', true))))$q$,
  'P0001','salt_okuma','salt-okuma: DEFINER yazma RPC si (upsert_child_with_guardians) -> salt_okuma (RLS atlanir, trigger ATLANMAZ)'); -- 64
-- `organizations` KARA LİSTEDE DEĞİLDİR: salt-okumadaki tek bekçisi trigger'ın
-- v_salt dalıdır ve bu yol başka hiçbir assert'te kanıtlanmıyordu. Kolon kilidi
-- burada devrede DEĞİL — `name` izinli kolondur, 42501 gelmez, hata P0001'dir.
select throws_ok(
  $q$update organizations set name = 'salt okuma denemesi'
      where id = '90101010-1010-1010-1010-101010101011'$q$,
  'P0001','salt_okuma',
  'salt-okuma: organizations.name (kara listede DEGIL) trigger ile kesilir');                        -- 65
select is(public.destek_yazma_engelli(), true,
  'salt-okuma: destek_yazma_engelli() true (2. katman — storage)');                                  -- 66
select is((public.ef_rol_baglami('90101010-1010-1010-1010-101010101011'::uuid) ->> 'salt_okuma')::boolean,
  true, 'salt-okuma: ef_rol_baglami.salt_okuma true (3. katman — EF)');                              -- 67

select throws_ok(
  $q$update subscriptions set status = 'active'
      where organization_id = '90101010-1010-1010-1010-101010101011'$q$,
  'P0001','destek_oturumu_yasak','KARA LISTE: subscriptions UPDATE -> destek_oturumu_yasak');        -- 68
select throws_ok(
  $q$insert into organization_members (organization_id, user_id, role, status)
     values ('90101010-1010-1010-1010-101010101011','ffffff90-0000-0000-0000-000000000002','admin','active')$q$,
  'P0001','destek_oturumu_yasak','KARA LISTE: organization_members INSERT -> destek_oturumu_yasak'); -- 69
select throws_ok(
  $q$select public.admin_change_plan('90101010-1010-1010-1010-101010101011','pro',
        now() + interval '30 days','oturumda plan degisikligi')$q$,
  'P0001','destek_oturumu_yasak','KARA LISTE: admin_change_plan -> destek_oturumu_yasak');           -- 70
select throws_ok(
  $q$select public.save_retention_policy(jsonb_build_object(
       'organization_id','90101010-1010-1010-1010-101010101011',
       'data_category','islem_kaydi','retention_months',12))$q$,
  'P0001','destek_oturumu_yasak','KARA LISTE: save_retention_policy -> destek_oturumu_yasak');       -- 71
-- ⚠ `owner` kolonu YAZILMAZ: repodaki storage.objects insert emsallerinin TAMAMI
--   yalnız (bucket_id, name) yazar (09_children.sql:385, 11_daily_reports.sql:556,
--   21_kura_tutanak.sql:44, 28_media_items.sql:223, 83_g30_dekont.sql:504).
--   `storage.objects.owner` supabase-storage'da deprecated'dır (yerini `owner_id
--   text` aldı); CLI imajı değişirse test, kanıtlamak istediği şeyle (RESTRICTIVE
--   policy) ilgisiz bir nedenle kırılır. İlgili permissive policy zaten yalnız
--   bucket_id + storage.foldername(name)[1] bakıyor (20260808120000:131-135).
select throws_ok(
  $q$insert into storage.objects (bucket_id, name)
     values ('child-photos','90101010-1010-1010-1010-101010101011/salt.png')$q$,
  '42501', null,
  'STORAGE (yalniz DOGRUDAN-YUKLEME yolu): salt-okumada child-photos INSERT RESTRICTIVE policy ile reddedilir'); -- 72
reset role;
select set_config('request.jwt.claims','',true);

-- C4. YAZMA MODU: S1 onaylanır (superuser), bölüm sonunda geri alınır — 73-79.
--     Spec §8.1'in kara liste kalemleri "HER İKİ MODDA" der; salt-okuma dalı
--     68-71'de, yazma dalı 76-79'da kanıtlanır (beşincisi
--     `admin_set_org_status` D bölümünde, assert 124).
update support_sessions
   set write_decision = 'approved', write_decided_at = now(),
       write_decided_by = 'aaaaaa90-0000-0000-0000-000000000001'
 where id = '90303030-3030-3030-3030-303030303001';

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"eeeeee90-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is(public.destek_yazma_engelli(), false,
  'yazma modu: destek_yazma_engelli() false');                                                       -- 73
select lives_ok(
  $q$insert into children (organization_id, first_name, last_name, birth_date)
     values ('90101010-1010-1010-1010-101010101011','Yazma','Modu','2022-03-03')$q$,
  'yazma modu: children INSERT GECER');                                                              -- 74
select lives_ok(
  $q$insert into storage.objects (bucket_id, name)
     values ('child-photos','90101010-1010-1010-1010-101010101011/yazma.png')$q$,
  'yazma modu: child-photos INSERT GECER');                                                          -- 75
select throws_ok(
  $q$update subscriptions set status = 'active'
      where organization_id = '90101010-1010-1010-1010-101010101011'$q$,
  'P0001','destek_oturumu_yasak','KARA LISTE yazma modunda DA gecerli: subscriptions UPDATE');       -- 76
select throws_ok(
  $q$insert into organization_members (organization_id, user_id, role, status)
     values ('90101010-1010-1010-1010-101010101011','ffffff90-0000-0000-0000-000000000002','admin','active')$q$,
  'P0001','destek_oturumu_yasak','KARA LISTE yazma modunda DA gecerli: organization_members INSERT'); -- 77
select throws_ok(
  $q$select public.admin_change_plan('90101010-1010-1010-1010-101010101011','pro',
        now() + interval '30 days','yazma modunda plan degisikligi')$q$,
  'P0001','destek_oturumu_yasak','KARA LISTE yazma modunda DA gecerli: admin_change_plan');          -- 78
select throws_ok(
  $q$select public.save_retention_policy(jsonb_build_object(
       'organization_id','90101010-1010-1010-1010-101010101011',
       'data_category','islem_kaydi','retention_months',12))$q$,
  'P0001','destek_oturumu_yasak','KARA LISTE yazma modunda DA gecerli: save_retention_policy');      -- 79

-- C5. organizations kolon kilidi (80-81) — oturumdaki admin YAZMA modunda.
select throws_ok(
  $q$update organizations set status = 'suspended'
      where id = '90101010-1010-1010-1010-101010101011'$q$,
  '42501', null,
  'kolon kilidi: oturumdaki admin YAZMA modunda organizations.status u YAZAMAZ');                    -- 80
select lives_ok(
  $q$update organizations set name = 'Okul A90 duzeltildi'
      where id = '90101010-1010-1010-1010-101010101011'$q$,
  'kolon kilidi: oturumdaki admin YAZMA modunda organizations.name i YAZABILIR (kunye duzeltmesi)'); -- 81
reset role;
select set_config('request.jwt.claims','',true);

-- S1 karar bekleyen hâline GERİ alınır (Task 4'ün decide_support_write testi
-- karar VERİLMEMİŞ oturum ister).
update support_sessions
   set write_decision = null, write_decided_at = null, write_decided_by = null
 where id = '90303030-3030-3030-3030-303030303001';

-- C6. Oturumu OLMAYAN yazarlar etkilenmez (82) + okul owner'ının kolon kilidi
--     (83-85) + kolon kilidinin anon ayağı (86) + service_role (87).
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa90-0000-0000-0000-000000000001","role":"authenticated"}', true);
select lives_ok(
  $q$insert into classes (organization_id, name, academic_year)
     values ('90101010-1010-1010-1010-101010101011','Lale A90','2026-2027')$q$,
  'oturumsuz okul kullanicisi (owner A90): classes INSERT ETKILENMEZ');                              -- 82
select throws_ok(
  $q$update organizations set status = 'suspended'
      where id = '90101010-1010-1010-1010-101010101011'$q$,
  '42501', null,
  'kolon kilidi: okul owner i da organizations.status u YAZAMAZ (askidaki okul kendini active yapamaz)'); -- 83
select throws_ok(
  $q$update organizations set slug = 'okul-a90-yeni'
      where id = '90101010-1010-1010-1010-101010101011'$q$,
  '42501', null,
  'kolon kilidi: okul owner i organizations.slug u YAZAMAZ (spec 8.1 slug negatifi)');               -- 84
select lives_ok(
  $q$update organizations set city = 'Ankara'
      where id = '90101010-1010-1010-1010-101010101011'$q$,
  'kolon kilidi: okul owner i izinli kolonu (city) YAZABILIR — regresyon yok');                      -- 85
reset role;
select set_config('request.jwt.claims','',true);

-- Kolon kilidinin ACL ayağı: 20260727214711_platform.sql:234'ün
-- `grant all on all tables in schema public to anon, authenticated, service_role`
-- satırı anon'a da tam UPDATE vermişti; migration onu da geri çeker. RLS anon'u
-- bugün zaten kesiyor (organizations_update) — bu, savunma katmanının TAM olması
-- içindir ve rol bağlamı gerektirmez (saf ACL sorgusu).
select is(has_column_privilege('anon','public.organizations','status','UPDATE'), false,
  'kolon kilidi: anon da organizations.status u YAZAMAZ (ACL katmani)');                             -- 86

set local role service_role;
select lives_ok(
  $q$insert into classes (organization_id, name, academic_year)
     values ('90101010-1010-1010-1010-101010101011','Menekse A90','2026-2027')$q$,
  'service_role: auth.uid() null -> bekci SIFIR maliyetle gecirir (cron/EF yollari)');                -- 87
reset role;
```

`plan(N) = 87`

- [ ] **Step 2: pgTAP'ı koş, RED olduğunu gör**

Run (repo kökü): `npx supabase db reset; npx supabase test db`
Expected: `90_g38_destek_oturumu.sql` FAIL — 53 (trigger'ı olmayan tablo sayısı > 0),
56/57 (`function destek_yazma_bekci does not exist`), 63-72 (hata beklenirken `lives`),
80/83/84 (kolon kilidi yok → UPDATE geçiyor), 86 (anon'un UPDATE yetkisi hâlâ var → true).

- [ ] **Step 3: Migration'ı yaz**

`supabase/migrations/20260828200000_g38_yazma_bekci.sql`:

```sql
-- G38 Task 3 (docs/plans/38-destek-oturumu.md) — yazma bekçisi: statement-level
-- trigger + storage RESTRICTIVE policy'leri + organizations kolon kilidi.
-- Spec §3.3 + §3.4.
--
-- NEDEN TRIGGER: DEFINER RPC'ler RLS'i ATLAR ama trigger'ı ATLAYAMAZ; auth.uid()
-- `request.jwt.claims` GUC'undan okunduğu için DEFINER gövdesinin içinde de doğru
-- değeri verir. Böylece 42 yazma policy'si + 97 DEFINER RPC'nin yazanları + 18
-- admin RPC TEK fonksiyondan kesilir.
--
-- STATEMENT düzeyi (row DEĞİL): bekçi org-agnostiktir — yazılan satırı görmez,
-- yalnız tabloyu görür. Maliyet: ifade başına bir çağrı; uid null → hemen döner;
-- aktif oturum yoksa tek partial-index bakışı.
--
-- KARA LİSTE ölçütü: "okulun kendi kararına ait / rol-abonelik / geri dönülemez /
-- oturumdan SONRA etkili". `organizations` kara listede DEĞİLDİR (künye düzeltmesi
-- tipik destek işi) — bedeli (a) bu dosyadaki kolon kilidi, (b) Task 4'te
-- admin_set_org_status'a konan açık-oturum kapısı.
--
-- İSTİSNA (trigger KONMAZ): audit_log (okuma yan-etkileri pii.viewed/health.viewed/
-- data.exported salt-okumada da yazılmalı — istenen), support_sessions (oturumun
-- kendisi), support_tickets + support_messages (platform destek kanalı, okulun
-- verisi değil). rate_limits/idempotency_keys İSTİSNA DEĞİL — yalnız service_role
-- yazar, uid-null dalı zaten geçirir.
--
-- KISIT (bilinçli): service_role-only RPC'ler (finalize_media_row,
-- finalize_support_attachment_row, …) ve EF'lerin serviceClient yazmaları
-- auth.uid() null olduğu için bu bekçiye GÖRÜNMEZ; o yolların tek bekçisi
-- Task 5/6'nın EF allow-list'idir.
--
-- Rollback (ters sırada):
--   revoke update on table public.organizations from authenticated;
--   grant  update on table public.organizations to authenticated;   -- tüm kolonlar
--   grant  update on table public.organizations to anon;            -- 20260727214711:233 hâli
--   drop policy if exists destek_salt_okuma_delete on storage.objects;
--   drop policy if exists destek_salt_okuma_update on storage.objects;
--   drop policy if exists destek_salt_okuma_insert on storage.objects;
--   do $r$ declare t record; begin
--     for t in select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
--               where n.nspname='public' and c.relkind in ('r','p') loop
--       execute format('drop trigger if exists destek_yazma_bekci on public.%I', t.relname);
--     end loop; end $r$;
--   drop function if exists public.destek_yazma_bekci();
--   drop function if exists public.destek_yazma_engelli();

-- ════════════════════════════════════════════════════════════════════
-- 1. destek_yazma_bekci() — statement-level trigger fonksiyonu.
--    `set search_path = public, pg_temp` (bekçi fonksiyonu sözleşmesi).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.destek_yazma_bekci()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare v_uid uuid := auth.uid(); v_salt boolean;
begin
  if v_uid is null then return null; end if;               -- service_role / cron: sıfır maliyet
  select (s.write_decision is distinct from 'approved') into v_salt   -- NULL-güvenli
    from support_sessions s
   where s.admin_id = v_uid and s.ended_at is null and s.expires_at > now()
   limit 1;
  if not found then return null; end if;                    -- aktif oturum yok
  v_salt := coalesce(v_salt, true);                         -- savunma satırı
  if tg_table_name in ('organization_members','invitations','subscriptions',
                       'subscription_requests','plans','user_locations',
                       'retention_policies','purge_queue','legal_texts') then
    raise exception 'destek_oturumu_yasak';                 -- kara liste: her iki modda
  end if;
  if v_salt then raise exception 'salt_okuma'; end if;
  return null;                                              -- yazma modu: geç
end $$;

-- Trigger fonksiyonu HİÇBİR istemci rolünden çağrılmaz (trigger ateşlemesi
-- EXECUTE yetkisi aramaz — yetki CREATE TRIGGER anında denetlenir).
revoke execute on function public.destek_yazma_bekci() from public;
revoke execute on function public.destek_yazma_bekci() from anon;
revoke execute on function public.destek_yazma_bekci() from authenticated;

-- ════════════════════════════════════════════════════════════════════
-- 2. Bağlama — DO döngüsü ZORUNLU (elle tablo listesi YASAK; prod şeması dal
--    ucundan geride olabilir, elle liste kaçınılmaz olarak eksik kalır — G25 K3).
--    Döngü `relkind in ('r','p')` ve RLS KOŞULU OLMADAN tarar (RLS'siz gelecek
--    tablo kör nokta olmasın). Bölümlenmiş tablo ('p') TRUNCATE trigger'ı KABUL
--    ETMEZ → döngü iki ayrı ifade üretir (bugün 'p' tablo yok; sigorta).
-- ════════════════════════════════════════════════════════════════════

do $$
declare
  t record;
  v_sayac int := 0;
begin
  for t in
    select c.relname, c.relkind
      from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public'
       and c.relkind in ('r','p')
       and c.relname not in ('audit_log','support_sessions','support_tickets','support_messages')
     order by c.relname
  loop
    execute format('drop trigger if exists destek_yazma_bekci on public.%I', t.relname);
    if t.relkind = 'r' then
      execute format($f$
        create trigger destek_yazma_bekci
          before insert or update or delete or truncate on public.%I
          for each statement execute function public.destek_yazma_bekci()
      $f$, t.relname);
    else
      execute format($f$
        create trigger destek_yazma_bekci
          before insert or update or delete on public.%I
          for each statement execute function public.destek_yazma_bekci()
      $f$, t.relname);
    end if;
    v_sayac := v_sayac + 1;
  end loop;
  raise notice 'G38: % tabloya destek_yazma_bekci trigger i baglandi', v_sayac;
  if v_sayac = 0 then
    raise exception 'G38: public semasinda r/p tablo BULUNAMADI -- kor-tarama, migration yanlis';
  end if;
end $$;

-- ════════════════════════════════════════════════════════════════════
-- 3. destek_yazma_engelli() — storage policy'lerinin boolean yardımcısı.
--    Trigger ile AYNI NULL-güvenli mantık; kara liste storage'da YOK.
--    policy'den ÇAĞRILDIĞI için `authenticated`a EXECUTE ZORUNLU (role_can
--    dersi, 20260817110000:69-74) — üçlü revoke sonrası dar grant verilir.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.destek_yazma_engelli()
returns boolean
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_salt boolean;
begin
  if v_uid is null then return false; end if;
  select (s.write_decision is distinct from 'approved') into v_salt
    from support_sessions s
   where s.admin_id = v_uid and s.ended_at is null and s.expires_at > now()
   limit 1;
  if not found then return false; end if;
  return coalesce(v_salt, true);
end $$;

revoke execute on function public.destek_yazma_engelli() from public;
revoke execute on function public.destek_yazma_engelli() from anon;
revoke execute on function public.destek_yazma_engelli() from authenticated;
grant  execute on function public.destek_yazma_engelli() to authenticated;

-- ════════════════════════════════════════════════════════════════════
-- 4. storage.objects — 3 RESTRICTIVE policy. Repoda storage.objects üzerindeki
--    İLK `as restrictive` policy'leridir (bugüne dek 13 restrictive policy'nin
--    tamamı public.* tablolarındaydı); yazım emsali 20260828150000:106-115.
--
--    KAPSAM DÜRÜSTÇE: bunlar YALNIZ tarayıcıdan kullanıcı JWT'siyle yapılan
--    doğrudan yüklemeleri keser (child-photos, report-photos, org-logos).
--    İmzalı URL + service_role ile yazılan 5 kova (documents, class-media,
--    bulletin-photos, payment-receipts, support-attachments) policy
--    değerlendirmesini ATLAR — onların tek bekçisi Task 5/6'nın EF allow-list'i.
--
--    `to authenticated`: anon ve service_role etkilenmez.
-- ════════════════════════════════════════════════════════════════════

create policy destek_salt_okuma_insert on storage.objects
  as restrictive for insert to authenticated
  with check (not public.destek_yazma_engelli());

create policy destek_salt_okuma_update on storage.objects
  as restrictive for update to authenticated
  using (not public.destek_yazma_engelli())
  with check (not public.destek_yazma_engelli());

create policy destek_salt_okuma_delete on storage.objects
  as restrictive for delete to authenticated
  using (not public.destek_yazma_engelli());

-- ════════════════════════════════════════════════════════════════════
-- 5. organizations kolon kilidi. Mekanik (20260818120000:29-35 idiomunun
--    UPDATE'e uyarlanmış hâli): `revoke update on <tablo> from authenticated`
--    TÜM kolonları kapatır; ardından `grant update (kolon-listesi)` YALNIZ
--    listelenenleri açar. Listelenmeyen kolon o rol için ham
--    `permission denied for table organizations` (42501) verir.
--
--    Yazılabilir küme = istemcinin BUGÜN yazdığı tek küme
--    (apps/web/src/features/settings/api.ts:60-63 `name, city, phone, address`
--    + :118 `logo_url`). Böylece status/slug/timezone istemciden — okulun KENDİ
--    owner'ı dahil — yazılamaz (yan kazanç: askıya alınmış okul kendini 'active'
--    yapamaz). status'u yazan tek DEFINER yol admin_set_org_status'tur; ona
--    açık-oturum kapısı Task 4'te konur.
--
--    ⚠ `anon` DA KAPATILIR: 20260727214711_platform.sql:234'ün
--    `grant all on all tables in schema public to anon, authenticated, service_role`
--    satırı anon'a da tam kolon UPDATE'i vermişti. Bugün RLS (`organizations_update`,
--    20260808110000:27-29) anon'u zaten kesiyor — yani sömürülebilir değil — ama
--    "kolon kilidi" savunma katmanı yarım kalmasın diye anon'dan da geri alınır.
--    anon'a KARŞILIK GELEN dar grant VERİLMEZ (anon zaten okul künyesi yazmaz).
-- ════════════════════════════════════════════════════════════════════

revoke update on table public.organizations from authenticated;
revoke update on table public.organizations from anon;
grant update (name, phone, address, city, logo_url) on table public.organizations to authenticated;
```

- [ ] **Step 4: pgTAP'ı koş, GREEN**

Run (repo kökü): `npx supabase db reset; npx supabase test db`
Expected: `90_g38_destek_oturumu.sql` 87/87 PASS; diğer 87 dosya yeşil (toplam dosya 88) —
bekçi yalnız aktif oturumu olan admin'e ateşler; mevcut testlerin hiçbirinde
`support_sessions` satırı yoktur, `auth.uid()` null ya da oturumsuzdur. `organizations`
kolon kilidi de regresyon üretmez: hiçbir mevcut pgTAP dosyası `update organizations`
yapmıyor (`grep -rn "update organizations" supabase/tests/database/` → 0 isabet).

- [ ] **Step 5: Commit**

```bash
git add supabase/migrations/20260828200000_g38_yazma_bekci.sql supabase/tests/database/90_g38_destek_oturumu.sql
git commit -m "feat(destek-oturumu): yazma bekcisi trigger, storage RESTRICTIVE ve organizations kolon kilidi (G38 Task 3)

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---

### Task 4: Oturum RPC'leri + mevcut fonksiyon genişlemeleri + cron + pgTAP bölüm D / 80 / 74

**Files:**
- Create: `supabase/migrations/20260828210000_g38_oturum_rpc.sql`
- Modify: `supabase/tests/database/90_g38_destek_oturumu.sql` (bölüm D, `plan(87)` → `plan(147)`)
- Modify: `supabase/tests/database/80_g30_bildirim_sayaclari.sql` (3 jsonb assert'i; `plan(26)` DEĞİŞMEZ)
- Modify: `supabase/tests/database/74_g26_erisim_logu.sql` (Z bloğu; `plan(115)` → `plan(121)`)

**Interfaces:**
- Consumes: Task 1 tablosu + fikstürü, Task 2 enjeksiyonu, Task 3 bekçisi;
  `public.request_ip()`, `public.role_can`, mevcut G37 okul RPC'leri,
  `admin_set_org_status(uuid, text)`, `get_pending_counts(uuid, uuid)`,
  `purge_audit_log()`, `get_retention_summary(uuid)`.
- Produces (imzalar AYNEN; frontend Task 7-10 ve EF Task 5-6 bunları kullanır):
  - `public.admin_start_support_session(p_org uuid, p_write_requested boolean, p_reason text) returns jsonb`
    → `{id, expires_at}`
  - `public.end_support_session(p_id uuid) returns void`
  - `public.decide_support_write(p_id uuid, p_approve boolean) returns void`
  - `public.admin_end_all_support_sessions() returns integer`
  - `public.expire_support_sessions() returns integer` (yalnız `service_role`) + cron işi
    `expire-support-sessions` (`*/5 * * * *`)
  - `get_pending_counts` owner/admin dalı 9 anahtar (`destek_yazma_onayi` eklendi)
  - `admin_set_org_status` + 4 G37 okul RPC'si: `destek_oturumu_yasak` kapısı
  - `purge_audit_log` + `get_retention_summary`: `support`/`support_ticket` önek muafiyeti

- [ ] **Step 1: pgTAP bölüm D'yi yaz (RED)**

`supabase/tests/database/90_g38_destek_oturumu.sql` — `select plan(87);` → `select plan(147);`
ve `select * from finish();` satırından ÖNCE ekle:

```sql
-- ════════════════════════════════════════════════════════════════════
-- BÖLÜM D (88-147) — G38 Task 4: oturum RPC'leri, mevcut fonksiyon
-- genişlemeleri, cron. Kapı sırası spec §4 tablosundan.
--
-- D0 fikstürü (superuser; GUC temizliği ZORUNLU — Task 3 bekçisi auth.uid()'e bakar):
--   · padmin2 → A90'a owner ÜYE (gerçek-okul kapısının negatifleri için;
--     org-agnostik bekçi asserti 111 de bu üyeliğe dayanır)
--   · A90'da 1 destek talebi + açılış mesajı (open/reply/admin_reply testleri)
--   · padmin3'e 20 BİTMİŞ oturum (started_at kayan 24 saat içinde) → limit_asildi
--   · S5: padmin3'ün SÜRESİ DOLMUŞ AÇIK satırı → expire_support_sessions
-- ════════════════════════════════════════════════════════════════════
reset role;
select set_config('request.jwt.claims','',true);

insert into organization_members (organization_id, user_id, role, status) values
  ('90101010-1010-1010-1010-101010101011','ffffff90-0000-0000-0000-000000000001','owner','active');

insert into support_tickets (id, organization_id, opened_by, category, priority, title) values
  ('90606060-6060-6060-6060-606060606011','90101010-1010-1010-1010-101010101011',
   'aaaaaa90-0000-0000-0000-000000000001','problem','normal','A90 fikstur talebi');
insert into support_messages (organization_id, ticket_id, sender_user_id, sender_side, body) values
  ('90101010-1010-1010-1010-101010101011','90606060-6060-6060-6060-606060606011',
   'aaaaaa90-0000-0000-0000-000000000001','school','A90 fikstur acilis mesaji');

insert into support_sessions
  (organization_id, admin_id, started_at, expires_at, ended_at, ended_by, reason)
select '90101010-1010-1010-1010-101010101012','ffffff90-0000-0000-0000-000000000002',
       now() - interval '20 hours' + (i * interval '1 minute'),
       now() - interval '19 hours' + (i * interval '1 minute'),
       now() - interval '19 hours' + (i * interval '1 minute'),
       'admin', 'limit fikstur ' || i
  from generate_series(1, 20) as i;

insert into support_sessions
  (id, organization_id, admin_id, started_at, expires_at, reason) values
  ('90303030-3030-3030-3030-303030303005','90101010-1010-1010-1010-101010101011',
   'ffffff90-0000-0000-0000-000000000002', now() - interval '3 hours',
   now() - interval '1 hour', 'expire turu fikstur');

-- D1. Yapısal + ACL + cron (88-97).
select has_function('public','admin_start_support_session', array['uuid','boolean','text'],
  'admin_start_support_session var');                                                                -- 88
select has_function('public','end_support_session', array['uuid'], 'end_support_session var');       -- 89
select has_function('public','decide_support_write', array['uuid','boolean'],
  'decide_support_write var');                                                                       -- 90
-- ⚠ Argümansız fonksiyonda da dizi YAZILIR (`array[]::name[]` — ev-stili,
--   22_consents.sql:100 / 14_payments_overdue.sql:128).
select has_function('public','admin_end_all_support_sessions', array[]::name[],
  'admin_end_all_support_sessions var');                                                             -- 91
select has_function('public','expire_support_sessions', array[]::name[],
  'expire_support_sessions var');                                                                    -- 92
select ok(
  (select bool_and(p.prosecdef and p.proconfig::text like '%search_path=public%')
   from pg_proc p where p.pronamespace = 'public'::regnamespace
     and p.proname in ('admin_start_support_session','end_support_session','decide_support_write',
                       'admin_end_all_support_sessions','expire_support_sessions')),
  'oturum RPCleri (5): SECURITY DEFINER + search_path=public');                                      -- 93
set local role anon;
select throws_ok(
  $q$select public.admin_start_support_session(null, false, 'x')$q$,
  '42501','permission denied for function admin_start_support_session',
  'anon rolune admin_start_support_session icin EXECUTE yok');                                       -- 94
reset role;
select is(has_function_privilege('authenticated','public.expire_support_sessions()','execute'), false,
  'authenticated expire_support_sessions i cagiramaz (uclu revoke)');                                -- 95
select is(has_function_privilege('service_role','public.expire_support_sessions()','execute'), true,
  'service_role expire_support_sessions i cagirabilir (cron yolu)');                                 -- 96
select is((select j.schedule from cron.job j where j.jobname = 'expire-support-sessions'),
  '*/5 * * * *', 'cron isi expire-support-sessions 5 dakikada bir kurulu');                          -- 97

-- D2. admin_start_support_session kapıları + başarı (98-110).
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa90-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $q$select public.admin_start_support_session('90101010-1010-1010-1010-101010101012', false, 'okul denemesi')$q$,
  'P0001','yetkisiz','PLATFORM NEGATIFI: bayraksiz okul kullanicisi oturum baslatamaz');             -- 98

select set_config('request.jwt.claims','{"sub":"ffffff90-0000-0000-0000-000000000002","role":"authenticated"}', true);
select throws_ok(
  $q$select public.admin_start_support_session(null, false, 'org yok')$q$,
  'P0001','gecersiz_girdi','admin_start: p_org null -> gecersiz_girdi');                             -- 99
select throws_ok(
  $q$select public.admin_start_support_session('90101010-1010-1010-1010-101010101012', false, '   ')$q$,
  'P0001','gecersiz_girdi','admin_start: bos reason -> gecersiz_girdi');                             -- 100
select throws_ok(
  format($q$select public.admin_start_support_session('90101010-1010-1010-1010-101010101012', false, %L)$q$,
         repeat('x', 201)),
  'P0001','gecersiz_girdi','admin_start: 201 karakterlik reason -> gecersiz_girdi');                 -- 101
select throws_ok(
  $q$select public.admin_start_support_session('90999999-9999-9999-9999-999999999999', false, 'yok okul')$q$,
  'P0001','bulunamadi','admin_start: olmayan okul -> bulunamadi');                                   -- 102

select set_config('request.jwt.claims','{"sub":"ffffff90-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $q$select public.admin_start_support_session('90101010-1010-1010-1010-101010101011', false, 'kendi okulum')$q$,
  'P0001','gecersiz_durum','admin_start: hedef okulda GERCEK uyelik varsa gecersiz_durum');          -- 103

select set_config('request.jwt.claims','{"sub":"eeeeee90-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $q$select public.admin_start_support_session('90101010-1010-1010-1010-101010101012', false, 'ikinci oturum')$q$,
  'P0001','cakisma','admin_start: aktif oturum varken ikinci oturum -> cakisma');                    -- 104

select set_config('request.jwt.claims','{"sub":"ffffff90-0000-0000-0000-000000000002","role":"authenticated"}', true);
select throws_ok(
  $q$select public.admin_start_support_session('90101010-1010-1010-1010-101010101012', false, '21 inci oturum')$q$,
  'P0001','limit_asildi','admin_start: kayan 24 saatte 20 acilis dolunca limit_asildi');             -- 105

-- Süresi dolmuş AÇIK satırı (S2) olan padmin2 B90'da oturum açar: RPC eski satırı
-- kendisi kapatır (ham 23505 sizmaz) ve TEK session_ended audit satırı yazar.
select set_config('request.headers','{"x-forwarded-for":"203.0.113.7"}', true);
select set_config('request.jwt.claims','{"sub":"ffffff90-0000-0000-0000-000000000001","role":"authenticated"}', true);
select lives_ok(
  $q$select public.admin_start_support_session('90101010-1010-1010-1010-101010101012', true, 'B90 destek turu')$q$,
  'admin_start: suresi dolmus ACIK satir varken baslatma BASARILI');                                 -- 106
reset role;
select set_config('request.jwt.claims','',true);

select is(
  (select s.ended_by from support_sessions s where s.id = '90303030-3030-3030-3030-303030303002'),
  'expired', 'admin_start: suresi dolmus eski satir ended_by=expired ile kapatildi');                -- 107
select is(
  (select count(*)::int from audit_log al
    where al.action = 'support.session_ended'
      and al.entity_id = '90303030-3030-3030-3030-303030303002'),
  1, 'admin_start: eski satir icin TEK session_ended audit satiri (cron yarisinda cift yazilmaz)');  -- 108

select set_config('pgtap.g38_b_session_id',
  (select s.id::text from support_sessions s
    where s.organization_id = '90101010-1010-1010-1010-101010101012' and s.ended_at is null), false);

select is(
  (select al.ip::text from audit_log al
    where al.action = 'support.session_started'
      and al.entity_id = current_setting('pgtap.g38_b_session_id')::uuid),
  '203.0.113.7', 'audit: support.session_started ip alani request_ip() ile doldu');                  -- 109
select ok(
  (select al.diff ?& array['write_requested','expires_at']
       and al.diff - 'write_requested' - 'expires_at' = '{}'::jsonb
     from audit_log al
    where al.action = 'support.session_started'
      and al.entity_id = current_setting('pgtap.g38_b_session_id')::uuid),
  'audit: session_started diff anahtar kumesi TAM OLARAK write_requested+expires_at (reason YOK)');  -- 110
select set_config('request.headers','',true);

-- D2b. KABUL EDİLEN KISIT — bekçi ORG-AGNOSTİKTİR (111).
--   padmin2'nin ARTIK iki bağı var: B90'da AKTİF destek oturumu (106'da açıldı,
--   yazma istendi ama karar YOK → salt-okuma) ve A90'da GERÇEK owner üyeliği (D0).
--   Statement-level trigger yazılan satırı GÖRMEZ, yalnız tabloyu görür — bu yüzden
--   oturum süresince KENDİ okulundaki yazmaları da kesilir. Davranış BİLİNÇLİ
--   sadeleştirmedir ve burada DONDURULUR: kural org-kapsamlı hâle daraltılırsa bu
--   assert kırmızı döner ve ürün kararı yeniden açılır (Task 11 Step 6 §6 devri).
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"ffffff90-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $q$insert into classes (organization_id, name, academic_year)
     values ('90101010-1010-1010-1010-101010101011','Kendi Okulum','2026-2027')$q$,
  'P0001','salt_okuma',
  'KISIT: oturumdaki admin GERCEK uyesi oldugu okulda da yazamaz (bekci org-agnostik)');             -- 111
reset role;
select set_config('request.jwt.claims','',true);

-- D3. get_pending_counts 9 anahtar (112-113) — S1 hâlâ KARAR BEKLİYOR.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa90-0000-0000-0000-000000000001","role":"authenticated"}', true);
select ok(
  (select public.get_pending_counts('90101010-1010-1010-1010-101010101011'::uuid, null)
          ?& array['mazeret','izin','uyari','geciken_fatura','bayat_riza','dekont','on_kayit',
                   'destek_yaniti','destek_yazma_onayi']),
  'get_pending_counts: owner/admin dali 9 anahtar (destek_yazma_onayi eklendi)');                    -- 112
select is(
  (public.get_pending_counts('90101010-1010-1010-1010-101010101011'::uuid, null) ->> 'destek_yazma_onayi')::int,
  1, 'get_pending_counts: karar bekleyen yazma istegi POZITIF sayilir (1)');                         -- 113

-- D4. decide_support_write (114-123).
select set_config('request.jwt.claims','{"sub":"eeeeee90-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $q$select public.decide_support_write('90303030-3030-3030-3030-303030303001', true)$q$,
  'P0001','yetkisiz','GERCEK-OKUL KAPISI: oturumdaki admin (enjekte owner) KENDI iznini onaylayamaz'); -- 114

select set_config('request.jwt.claims','{"sub":"ffffff90-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $q$select public.decide_support_write('90303030-3030-3030-3030-303030303001', true)$q$,
  'P0001','yetkisiz','GERCEK-OKUL KAPISI: hedef okulda GERCEK owner olan platform admin de onaylayamaz'); -- 115

select set_config('request.jwt.claims','{"sub":"cccccc90-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $q$select public.decide_support_write('90303030-3030-3030-3030-303030303001', true)$q$,
  'P0001','yetkisiz','decide: teacher rolu onaylayamaz (owner/admin)');                              -- 116

select set_config('request.jwt.claims','{"sub":"aaaaaa90-0000-0000-0000-000000000001","role":"authenticated"}', true);
select lives_ok(
  $q$select public.decide_support_write('90303030-3030-3030-3030-303030303001', true)$q$,
  'decide: okul owner i yazma iznini ONAYLAR');                                                      -- 117
select throws_ok(
  $q$select public.decide_support_write('90303030-3030-3030-3030-303030303001', true)$q$,
  'P0001','gecersiz_durum','decide: karar TEKRARI -> gecersiz_durum');                               -- 118
select throws_ok(
  $q$select public.decide_support_write('90999999-9999-9999-9999-999999999999', true)$q$,
  'P0001','bulunamadi','decide: olmayan oturum -> bulunamadi');                                      -- 119
reset role;
select set_config('request.jwt.claims','',true);

select is(
  (select s.write_decision from support_sessions s where s.id = '90303030-3030-3030-3030-303030303001'),
  'approved', 'decide: write_decision=approved yazildi');                                            -- 120
select is(
  (select s.write_decided_by from support_sessions s where s.id = '90303030-3030-3030-3030-303030303001'),
  'aaaaaa90-0000-0000-0000-000000000001'::uuid, 'decide: write_decided_by karari veren okul kullanicisi'); -- 121
select ok(
  exists (select 1 from audit_log al
           where al.action = 'support.write_approved'
             and al.entity_type = 'support_session'
             and al.entity_id = '90303030-3030-3030-3030-303030303001'
             and al.diff = '{}'::jsonb),
  'audit: support.write_approved satiri (entity_type=support_session, diff BOS)');                   -- 122

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"dddddd90-0000-0000-0000-000000000001","role":"authenticated"}', true);
select lives_ok(
  format($q$select public.decide_support_write(%L, false)$q$,
         current_setting('pgtap.g38_b_session_id')::uuid),
  'decide: B90 owner i yazma istegini REDDEDER (audit support.write_rejected)');                     -- 123
reset role;
select set_config('request.jwt.claims','',true);

-- D5. destek_oturumu_yasak RPC kapıları (124-129) — S1 artık YAZMA modunda;
--     kural HER İKİ MODDA geçerlidir. G37'nin DÖRT okul RPC'sinin dördü de
--     sınanır (open/reply/close/mark_read); admin_reply İSTİSNADIR.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"eeeeee90-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $q$select public.admin_set_org_status('90101010-1010-1010-1010-101010101012','suspended')$q$,
  'P0001','destek_oturumu_yasak','admin_set_org_status: aktif oturumdaki admin askiya alamaz');      -- 124
select throws_ok(
  $q$select public.open_support_ticket('90101010-1010-1010-1010-101010101011','problem','normal','Oturumdan','Govde')$q$,
  'P0001','destek_oturumu_yasak','open_support_ticket: oturumdaki admin okul adina talep ACAMAZ');   -- 125
select throws_ok(
  $q$select public.reply_support_ticket('90606060-6060-6060-6060-606060606011','oturumdan yanit')$q$,
  'P0001','destek_oturumu_yasak','reply_support_ticket: oturumdaki admin okul adina YANITLAYAMAZ');  -- 126
select throws_ok(
  $q$select public.close_support_ticket('90606060-6060-6060-6060-606060606011')$q$,
  'P0001','destek_oturumu_yasak','close_support_ticket: oturumdaki admin okul adina KAPATAMAZ');     -- 127
select throws_ok(
  $q$select public.mark_support_ticket_read('90606060-6060-6060-6060-606060606011')$q$,
  'P0001','destek_oturumu_yasak','mark_support_ticket_read: oturumdaki admin okulun okundu imzasini ATAMAZ'); -- 128
select lives_ok(
  $q$select public.admin_reply_support_ticket('90606060-6060-6060-6060-606060606011','platform yaniti')$q$,
  'admin_reply_support_ticket: oturumdayken CALISIR (istisna listesi + platform kanali)');           -- 129
reset role;
select set_config('request.jwt.claims','',true);

-- D6. end_support_session (130-137).
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa90-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $q$select public.end_support_session('90999999-9999-9999-9999-999999999999')$q$,
  'P0001','bulunamadi','end: olmayan oturum -> bulunamadi');                                         -- 130
select set_config('request.jwt.claims','{"sub":"dddddd90-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $q$select public.end_support_session('90303030-3030-3030-3030-303030303001')$q$,
  'P0001','yetkisiz','end: ilgisiz okulun owner i baska okulun oturumunu kapatamaz');                -- 131
select set_config('request.jwt.claims','{"sub":"aaaaaa90-0000-0000-0000-000000000001","role":"authenticated"}', true);
select lives_ok(
  $q$select public.end_support_session('90303030-3030-3030-3030-303030303001')$q$,
  'end: hedef okulun owner i oturumu kapatir (school dali)');                                        -- 132
select throws_ok(
  $q$select public.end_support_session('90303030-3030-3030-3030-303030303001')$q$,
  'P0001','gecersiz_durum','end: bitmis oturumu tekrar kapatmak -> gecersiz_durum');                 -- 133
reset role;
select set_config('request.jwt.claims','',true);
select is(
  (select s.ended_by from support_sessions s where s.id = '90303030-3030-3030-3030-303030303001'),
  'school', 'end: ended_by=school');                                                                 -- 134
select ok(
  (select al.diff = '{"ended_by": "school", "write_enabled": true}'::jsonb
     from audit_log al
    where al.action = 'support.session_ended'
      and al.entity_id = '90303030-3030-3030-3030-303030303001'),
  'audit: session_ended diff {ended_by, write_enabled} (yazma izni verilmisti -> true)');            -- 135

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"ffffff90-0000-0000-0000-000000000001","role":"authenticated"}', true);
select lives_ok(
  format($q$select public.end_support_session(%L)$q$, current_setting('pgtap.g38_b_session_id')::uuid),
  'end: admin KENDI oturumunu kapatir (admin dali)');                                                -- 136
reset role;
select set_config('request.jwt.claims','',true);
select is(
  (select s.ended_by from support_sessions s
    where s.id = current_setting('pgtap.g38_b_session_id')::uuid),
  'admin', 'end: ended_by=admin');                                                                   -- 137

-- D7. admin_end_all_support_sessions (138-141).
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"eeeeee90-0000-0000-0000-000000000001","role":"authenticated"}', true);
select lives_ok(
  $q$select public.admin_start_support_session('90101010-1010-1010-1010-101010101011', false, 'olay turu')$q$,
  'admin_end_all hazirligi: padmin yeni oturum acar');                                               -- 138
select set_config('request.jwt.claims','{"sub":"ffffff90-0000-0000-0000-000000000002","role":"authenticated"}', true);
select is(public.admin_end_all_support_sessions(), 1,
  'admin_end_all: tum aktif oturumlari kapatir ve sayiyi doner (legal/incident.md Adim 2)');         -- 139
select set_config('request.jwt.claims','{"sub":"aaaaaa90-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $q$select public.admin_end_all_support_sessions()$q$,
  'P0001','yetkisiz','PLATFORM NEGATIFI: okul kullanicisi admin_end_all cagiramaz');                 -- 140
reset role;
select set_config('request.jwt.claims','',true);
select is(
  (select count(*)::int from support_sessions s where s.ended_by = 'incident'), 1,
  'admin_end_all: kapatilan satir ended_by=incident');                                              -- 141

-- D8. expire_support_sessions (142-145) — S5 süresi dolmuş AÇIK satır.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa90-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $q$select public.expire_support_sessions()$q$,
  '42501','permission denied for function expire_support_sessions',
  'expire: authenticated rolu cagiramaz (yalniz service_role/cron)');                                -- 142
reset role;
select set_config('request.jwt.claims','',true);
set local role service_role;
select is(public.expire_support_sessions(), 1,
  'expire: suresi dolmus ACIK satir sayisini doner');                                                -- 143
reset role;
select is(
  (select s.ended_by from support_sessions s where s.id = '90303030-3030-3030-3030-303030303005'),
  'expired', 'expire: ended_by=expired');                                                            -- 144
select is(
  (select al.actor_id is null from audit_log al
    where al.action = 'support.session_ended'
      and al.entity_id = '90303030-3030-3030-3030-303030303005'),
  true, 'audit: expire yolunda actor_id NULL (cron, aktor yok)');                                    -- 145

-- D9. Audit kataloğu kapsaması (146-147).
select is(
  (select count(distinct al.action)::int from audit_log al
    where al.action in ('support.session_started','support.session_ended',
                        'support.write_approved','support.write_rejected')),
  4, 'audit: destek oturumunun DORT anahtari da yazildi');                                           -- 146
select ok(
  (select count(*) from audit_log al where al.entity_type = 'support_session') > 0,
  'audit: entity_type=support_session satirlari var (AUDIT_KAYIT_TURU_ETIKETLERI karsiligi)');       -- 147
```

`plan(N) = 147`

- [ ] **Step 2: `80_g30_bildirim_sayaclari.sql`'i 9 anahtara güncelle (RED)**

Üç jsonb eşitlik assert'i (satır 275-279, 284-288, 390-394 — üçü de repoda ölçüldü,
yorum satırı + 4 satırlık `select is(…)` bloğu). `plan(26)` DEĞİŞMEZ (satır 27).

Eski → yeni (1/3, satır 275-279):

```sql
-- G30 5/B: get_pending_counts'a 'dekont' anahtari eklendi (bu fikstürde bekleyen dekont YOK → 0); G30 5/C: 'on_kayit' anahtari eklendi (bu fikstürde bekleyen ön-kayıt YOK → 0); G37 Task 2: 'destek_yaniti' anahtari eklendi (bu fikstürde yanitlanmis-okunmamis talep YOK → 0); testin AMACI (tam anahtar kümesi) değişmedi.
select is(
  public.get_pending_counts('80101010-1010-1010-1010-101010101011'::uuid, null),
  '{"mazeret":2,"izin":1,"uyari":2,"geciken_fatura":2,"bayat_riza":1,"dekont":0,"on_kayit":0,"destek_yaniti":0}'::jsonb,
  'POZITIF owner: 8 anahtar, org A80 GERCEK sayilar (org B80 karismiyor)');                              -- 8
```

```sql
-- G30 5/B: get_pending_counts'a 'dekont' anahtari eklendi (bu fikstürde bekleyen dekont YOK → 0); G30 5/C: 'on_kayit' anahtari eklendi (bu fikstürde bekleyen ön-kayıt YOK → 0); G37 Task 2: 'destek_yaniti' anahtari eklendi (bu fikstürde yanitlanmis-okunmamis talep YOK → 0); G38 Task 4: 'destek_yazma_onayi' anahtari eklendi (bu fikstürde karar bekleyen destek oturumu YOK → 0); testin AMACI (tam anahtar kümesi) değişmedi.
select is(
  public.get_pending_counts('80101010-1010-1010-1010-101010101011'::uuid, null),
  '{"mazeret":2,"izin":1,"uyari":2,"geciken_fatura":2,"bayat_riza":1,"dekont":0,"on_kayit":0,"destek_yaniti":0,"destek_yazma_onayi":0}'::jsonb,
  'POZITIF owner: 9 anahtar, org A80 GERCEK sayilar (org B80 karismiyor)');                              -- 8
```

Eski → yeni (2/3, satır 284-288):

```sql
-- G30 5/B: get_pending_counts'a 'dekont' anahtari eklendi (bu fikstürde bekleyen dekont YOK → 0); G30 5/C: 'on_kayit' anahtari eklendi (bu fikstürde bekleyen ön-kayıt YOK → 0); G37 Task 2: 'destek_yaniti' anahtari eklendi (bu fikstürde yanitlanmis-okunmamis talep YOK → 0); testin AMACI (tam anahtar kümesi) değişmedi.
select is(
  public.get_pending_counts('80101010-1010-1010-1010-101010101011'::uuid, null),
  '{"mazeret":2,"izin":1,"uyari":2,"geciken_fatura":2,"bayat_riza":1,"dekont":0,"on_kayit":0,"destek_yaniti":0}'::jsonb,
  'POZITIF admin: owner ile AYNI 8 anahtar/sayilar (rol simetrisi, p_location=null KAPI4 uyelik kapisini tetiklemez)'); -- 9
```

```sql
-- G30 5/B: get_pending_counts'a 'dekont' anahtari eklendi (bu fikstürde bekleyen dekont YOK → 0); G30 5/C: 'on_kayit' anahtari eklendi (bu fikstürde bekleyen ön-kayıt YOK → 0); G37 Task 2: 'destek_yaniti' anahtari eklendi (bu fikstürde yanitlanmis-okunmamis talep YOK → 0); G38 Task 4: 'destek_yazma_onayi' anahtari eklendi (bu fikstürde karar bekleyen destek oturumu YOK → 0); testin AMACI (tam anahtar kümesi) değişmedi.
select is(
  public.get_pending_counts('80101010-1010-1010-1010-101010101011'::uuid, null),
  '{"mazeret":2,"izin":1,"uyari":2,"geciken_fatura":2,"bayat_riza":1,"dekont":0,"on_kayit":0,"destek_yaniti":0,"destek_yazma_onayi":0}'::jsonb,
  'POZITIF admin: owner ile AYNI 9 anahtar/sayilar (rol simetrisi, p_location=null KAPI4 uyelik kapisini tetiklemez)'); -- 9
```

Eski → yeni (3/3, satır 390-394):

```sql
-- G30 5/B: get_pending_counts'a 'dekont' anahtari eklendi (bu fikstürde bekleyen dekont YOK → 0); G30 5/C: 'on_kayit' anahtari eklendi (bu fikstürde bekleyen ön-kayıt YOK → 0); G37 Task 2: 'destek_yaniti' anahtari eklendi (bu fikstürde yanitlanmis-okunmamis talep YOK → 0); testin AMACI (tam anahtar kümesi) değişmedi.
select is(
  public.get_pending_counts('80101010-1010-1010-1010-101010101012'::uuid, null),
  '{"mazeret":1,"izin":0,"uyari":0,"geciken_fatura":0,"bayat_riza":0,"dekont":0,"on_kayit":0,"destek_yaniti":0}'::jsonb,
  'IZOLASYON: org B80 owner sadece KENDI 1 mazeret satirini gorur');                                     -- 23
```

```sql
-- G30 5/B: get_pending_counts'a 'dekont' anahtari eklendi (bu fikstürde bekleyen dekont YOK → 0); G30 5/C: 'on_kayit' anahtari eklendi (bu fikstürde bekleyen ön-kayıt YOK → 0); G37 Task 2: 'destek_yaniti' anahtari eklendi (bu fikstürde yanitlanmis-okunmamis talep YOK → 0); G38 Task 4: 'destek_yazma_onayi' anahtari eklendi (bu fikstürde karar bekleyen destek oturumu YOK → 0); testin AMACI (tam anahtar kümesi) değişmedi.
select is(
  public.get_pending_counts('80101010-1010-1010-1010-101010101012'::uuid, null),
  '{"mazeret":1,"izin":0,"uyari":0,"geciken_fatura":0,"bayat_riza":0,"dekont":0,"on_kayit":0,"destek_yaniti":0,"destek_yazma_onayi":0}'::jsonb,
  'IZOLASYON: org B80 owner sadece KENDI 1 mazeret satirini gorur');                                     -- 23
```

- [ ] **Step 3: `74_g26_erisim_logu.sql`'e purge muafiyeti bölümünü ekle (RED)**

Satır 3'teki `select plan(115);` → `select plan(121);` yap ve `-- ⚠ GUC temizliği (Görev 4
kuyruğu, dosyanın kalıcı kuralı).` yorumundan ÖNCE ekle:

```sql
-- ════════════════════════════════════════════════════════════════════
-- Z. G38 Task 4 — purge MUAFİYETİ: 'support' ve 'support_ticket' önekli audit
--    satırları okulun islem_kaydi politikasıyla SİLİNMEZ (ikisi de PLATFORMUN
--    kaydıdır — destek oturumu kanıtı + platform destek yazışması), 'child.created'
--    silinir. Org C74'ün islem_kaydi süresi T bloğunda 12 aya çekilmişti.
-- ════════════════════════════════════════════════════════════════════

reset role;
select set_config('request.jwt.claims','',true);

insert into audit_log (organization_id, actor_id, action, entity_type, diff, created_at) values
  ('74101010-1010-1010-1010-101010101013','99999974-0000-0000-0000-000000000001','support.session_started','g38_muafiyet','{}'::jsonb, now() - interval '400 days'),
  ('74101010-1010-1010-1010-101010101013','99999974-0000-0000-0000-000000000001','support_ticket.opened','g38_muafiyet','{}'::jsonb, now() - interval '400 days'),
  ('74101010-1010-1010-1010-101010101013','99999974-0000-0000-0000-000000000001','child.created','g38_muafiyet','{}'::jsonb, now() - interval '400 days');

select is(
  (select count(*)::int from audit_log where entity_type = 'g38_muafiyet'),
  3, 'Z sigorta: muafiyet fikstürü 3 satır (2 muaf önek + 1 muaf OLMAYAN)'); -- 116

set local role service_role;
select is(public.purge_audit_log(), 1,
  'Z: purge_audit_log() -> 1 (yalnız child.created satırı silindi)'); -- 117
reset role;

select is(
  (select count(*)::int from audit_log where entity_type = 'g38_muafiyet' and action = 'support.session_started'),
  1, 'Z: support.session_started DURDU (muaf önek)'); -- 118
select is(
  (select count(*)::int from audit_log where entity_type = 'g38_muafiyet' and action = 'support_ticket.opened'),
  1, 'Z: support_ticket.opened DURDU (muaf önek)'); -- 119
select is(
  (select count(*)::int from audit_log where entity_type = 'g38_muafiyet' and action = 'child.created'),
  0, 'Z: child.created GİTTİ (muaf değil)'); -- 120

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"99999974-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is(
  (select islem_kaydi_imha_bekleyen from public.get_retention_summary('74101010-1010-1010-1010-101010101013')),
  0, 'Z: purge sonrası islem_kaydi_imha_bekleyen = 0 (muaf satırlar eşikte SAYILMAZ — eşik ifadesi purge ile BİREBİR aynı)'); -- 121
reset role;
select set_config('request.jwt.claims','',true);
```

- [ ] **Step 4: pgTAP'ı koş, RED olduğunu gör**

Run (repo kökü): `npx supabase db reset; npx supabase test db`
Expected: üç dosya da FAIL — `90` (88-97 `function … does not exist`), `80` (8/9/23
`destek_yazma_onayi` anahtarı yok), `74` (**117 `purge_audit_log() -> 3`** çünkü muafiyet
yok → Z bloğunun üç backdate satırının ÜÇÜ de eşiği geçmiştir [hepsi `now() - interval
'400 days'`; C74'ün `islem_kaydi` süresi T bloğunda 12 aya çekilmişti — `74_g26_erisim_logu.sql:920-922`],
dolayısıyla üçü de silinir; 118/119 sıfır satır).
⚠ **121 RED'de DE YEŞİLDİR** — muafiyetsiz purge eşik üstünde satır bırakmaz, yani
`islem_kaydi_imha_bekleyen` zaten 0 döner. O assert'in GREEN'deki işi farklıdır: muafiyetin
`purge_audit_log()` yanında `get_retention_summary()` eşiğine de girdiğini (iki ifadenin
BİREBİR aynı kaldığını) kilitler. RED'de yeşil olması beklenen davranıştır, hata değildir.

- [ ] **Step 5: Migration'ı yaz**

`supabase/migrations/20260828210000_g38_oturum_rpc.sql`:

```sql
-- G38 Task 4 (docs/plans/38-destek-oturumu.md) — destek oturumu RPC katmanı +
-- mevcut fonksiyon genişlemeleri + pg_cron işi. Spec §4 + §3.6.
--
-- Platform kapısı = KOŞULSUZ İLK SATIR:
--   if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true
--     then raise exception 'yetkisiz'; end if;
--
-- GERÇEK-OKUL KAPISI (enjeksiyon-bağışık): `current_role()` KULLANILMAZ —
-- enjeksiyon oturumdaki admin'e 'owner' verir; onaylayan taraf okulun GERÇEK
-- üyesi olmalı VE platform admin OLMAMALIDIR (hedef okulda gerçek üye olsa bile).
--
-- Aktif oturum koşulu her kullanım noktasında AYNI iki koşulla yazılır:
--   s.ended_at is null and s.expires_at > now()
--
-- ⚠ AUDIT YAZIM KALIBI: audit-actions.test.ts'in tarayıcısı YALNIZ
--   `insert into audit_log (kolonlar) values (…)` biçimini tanır; `insert … select`
--   (CTE) biçimini SESSİZCE ATLAR ya da bir sonraki `values` tuple'ını yanlış okur
--   (ölçülmüş davranış). Bu yüzden çoklu satır kapanışları FOR-döngüsü + satır
--   başına `insert … values (…)` ile yazılır. Aksiyon adının CASE/WHEN ile
--   seçildiği yerde önce `v_action` değişkenine atanır (admin_set_org_status
--   emsali — tarayıcı bu kalıbı çözer).
--
-- Rollback (ters sırada):
--   select cron.unschedule('expire-support-sessions');
--   drop function if exists public.expire_support_sessions();
--   drop function if exists public.admin_end_all_support_sessions();
--   drop function if exists public.decide_support_write(uuid, boolean);
--   drop function if exists public.end_support_session(uuid);
--   drop function if exists public.admin_start_support_session(uuid, boolean, text);
--   -- admin_set_org_status: 20260804130000_platform_admin_rpc.sql:263-298 gövdesini
--   --   AYNEN geri yükle (destek_oturumu_yasak kapısından ÖNCEki hâli) + ACL.
--   -- open/reply/close/mark_read_support_ticket: 20260828160000_g37_destek_okul_rpc.sql
--   --   :25-205 gövdelerini AYNEN geri yükle + ACL bloğu (:272-286).
--   -- get_pending_counts: 20260828160000_g37_destek_okul_rpc.sql:310-530 gövdesini
--   --   AYNEN geri yükle (destek_yazma_onayi ekinden ÖNCEki hâli) + ACL (:532-535).
--   -- purge_audit_log / get_retention_summary: 20260822130000_g26_erisim_log_saklama.sql
--   --   :166-268 ve :279-338 gövdelerini AYNEN geri yükle (muafiyet koşulu OLMADAN) + ACL.

-- ════════════════════════════════════════════════════════════════════
-- 1. admin_start_support_session — oturum açar.
--    Kapı sırası: platform → gecersiz_girdi → bulunamadi → hedef okulda GERÇEK
--    üyelik (gecersiz_durum) → aktif oturum (cakisma) → 20/gün KAYAN 24 saat
--    (limit_asildi) → süresi dolmuş KENDİ açık satırlarını kapat → insert.
--
--    20/gün sayımı `rate_limits`in sabit-pencere semantiğinden BİLİNÇLİ sapmadır:
--    ölçülen şey süre tavanı değil AÇILIŞ SAYISIDIR; bitmiş satırlar DAHİL sayılır.
--
--    expires_at = now() + interval '2 hours' — `clock_timestamp()` DEĞİL:
--    started_at default'u da now()'dur, CHECK sınırı (`<= started_at + 2h`) tam
--    sınırda geçer.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.admin_start_support_session(
  p_org uuid,
  p_write_requested boolean,
  p_reason text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid := p_org;
  v_reason text := btrim(coalesce(p_reason, ''));
  v_write boolean := coalesce(p_write_requested, false);
  v_sayi int;
  v_id uuid;
  v_expires timestamptz;
  r record;
begin
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  if v_org is null or char_length(v_reason) < 1 or char_length(v_reason) > 200 then
    raise exception 'gecersiz_girdi';
  end if;

  if not exists (select 1 from organizations o where o.id = v_org) then
    raise exception 'bulunamadi';
  end if;

  -- Hedef okulda GERÇEK aktif üyelik varsa destek oturumu gereksizdir (ve
  -- denetim izini bulandırır): operatör kendi rolüyle girsin.
  if exists (
    select 1 from organization_members m
    where m.user_id = auth.uid() and m.organization_id = v_org and m.status = 'active'
  ) then
    raise exception 'gecersiz_durum';
  end if;

  if exists (
    select 1 from support_sessions s
    where s.admin_id = auth.uid() and s.ended_at is null and s.expires_at > now()
  ) then
    raise exception 'cakisma';
  end if;

  select count(*) into v_sayi
  from support_sessions s
  where s.admin_id = auth.uid()
    and s.started_at > now() - interval '24 hours';
  if v_sayi >= 20 then
    raise exception 'limit_asildi';
  end if;

  -- Süresi dolmuş KENDİ açık satırlarını kapat: partial unique index ham 23505
  -- üretmesin. cron ile yarışta çift `session_ended` yazılmaz — kapanan satır
  -- kümesi UPDATE'in RETURNING'inden gelir (niyet kümesinden DEĞİL).
  for r in
    update support_sessions s
       set ended_at = now(), ended_by = 'expired'
     where s.admin_id = auth.uid()
       and s.ended_at is null
       and s.expires_at <= now()
    returning s.id as sid, s.organization_id as org_id,
              (s.write_decision = 'approved') as write_enabled
  loop
    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
    values (r.org_id, auth.uid(), 'support.session_ended', 'support_session', r.sid,
            jsonb_build_object('ended_by', 'expired', 'write_enabled', coalesce(r.write_enabled, false)));
  end loop;

  v_expires := now() + interval '2 hours';

  begin
    insert into support_sessions (organization_id, admin_id, expires_at, write_requested, reason)
    values (v_org, auth.uid(), v_expires, v_write, v_reason)
    returning support_sessions.id into v_id;
  exception when unique_violation then
    raise exception 'cakisma';
  end;

  -- `reason` diff'e ASLA girmez (§3.6). ip PostgREST'ten doğal gelir.
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff, ip)
  values (v_org, auth.uid(), 'support.session_started', 'support_session', v_id,
          jsonb_build_object('write_requested', v_write, 'expires_at', v_expires),
          public.request_ip());

  return jsonb_build_object('id', v_id, 'expires_at', v_expires);
end;
$$;

revoke execute on function public.admin_start_support_session(uuid, boolean, text) from public;
revoke execute on function public.admin_start_support_session(uuid, boolean, text) from anon;
revoke execute on function public.admin_start_support_session(uuid, boolean, text) from authenticated;
grant  execute on function public.admin_start_support_session(uuid, boolean, text) to authenticated;

-- ════════════════════════════════════════════════════════════════════
-- 2. end_support_session — admin KENDİ oturumunu ('admin') ya da hedef okulun
--    GERÇEK owner/admin'i ('school') kapatır. Kapı sırası: bulunamadi → yetki
--    dalları → gecersiz_durum. `for update` satır kilidi (çift kapanış yarışı).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.end_support_session(p_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_admin uuid;
  v_ended timestamptz;
  v_write boolean;
  v_ended_by text;
begin
  select s.organization_id, s.admin_id, s.ended_at, (s.write_decision = 'approved')
    into v_org, v_admin, v_ended, v_write
  from support_sessions s where s.id = p_id for update;

  if v_org is null then
    raise exception 'bulunamadi';
  end if;

  if v_admin = auth.uid() then
    v_ended_by := 'admin';
  elsif exists (select 1 from organization_members m where m.user_id = auth.uid() and m.organization_id = v_org and m.status = 'active' and m.role in ('owner','admin')) and not coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) then
    v_ended_by := 'school';
  else
    raise exception 'yetkisiz';
  end if;

  if v_ended is not null then
    raise exception 'gecersiz_durum';
  end if;

  update support_sessions s
     set ended_at = now(), ended_by = v_ended_by
   where s.id = p_id;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'support.session_ended', 'support_session', p_id,
          jsonb_build_object('ended_by', v_ended_by, 'write_enabled', coalesce(v_write, false)));
end;
$$;

revoke execute on function public.end_support_session(uuid) from public;
revoke execute on function public.end_support_session(uuid) from anon;
revoke execute on function public.end_support_session(uuid) from authenticated;
grant  execute on function public.end_support_session(uuid) to authenticated;

-- ════════════════════════════════════════════════════════════════════
-- 3. decide_support_write — YAZMA iznini YALNIZ okulun GERÇEK owner/admin'i verir.
--    Aksiyon adı v_action'a CASE/WHEN ile atanır (katalog tarayıcısı bu kalıbı
--    çözer — admin_set_org_status emsali). diff BOŞ; oturum id entity_id'dedir.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.decide_support_write(p_id uuid, p_approve boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_requested boolean;
  v_decision text;
  v_ended timestamptz;
  v_expires timestamptz;
  v_karar text;
  v_action text;
begin
  select s.organization_id, s.write_requested, s.write_decision, s.ended_at, s.expires_at
    into v_org, v_requested, v_decision, v_ended, v_expires
  from support_sessions s where s.id = p_id for update;

  if v_org is null then
    raise exception 'bulunamadi';
  end if;

  if not (exists (select 1 from organization_members m where m.user_id = auth.uid() and m.organization_id = v_org and m.status = 'active' and m.role in ('owner','admin')) and not coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false)) then
    raise exception 'yetkisiz';
  end if;

  if p_approve is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- Bitmiş / süresi dolmuş / yazma istenmemiş / karar zaten verilmiş.
  if v_ended is not null or v_expires <= now() or not v_requested or v_decision is not null then
    raise exception 'gecersiz_durum';
  end if;

  v_karar := case when p_approve then 'approved' else 'rejected' end;
  v_action := case when p_approve then 'support.write_approved' else 'support.write_rejected' end;

  update support_sessions s
     set write_decision = v_karar, write_decided_at = now(), write_decided_by = auth.uid()
   where s.id = p_id;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), v_action, 'support_session', p_id, '{}'::jsonb);
end;
$$;

revoke execute on function public.decide_support_write(uuid, boolean) from public;
revoke execute on function public.decide_support_write(uuid, boolean) from anon;
revoke execute on function public.decide_support_write(uuid, boolean) from authenticated;
grant  execute on function public.decide_support_write(uuid, boolean) to authenticated;

-- ════════════════════════════════════════════════════════════════════
-- 4. admin_end_all_support_sessions — olay müdahalesi (legal/incident.md Adım 2).
--    Tüm AKTİF oturumları 'incident' ile kapatır, kapatılan sayıyı döner.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.admin_end_all_support_sessions()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sayi int := 0;
  r record;
begin
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  for r in
    update support_sessions s
       set ended_at = now(), ended_by = 'incident'
     where s.ended_at is null and s.expires_at > now()
    returning s.id as sid, s.organization_id as org_id,
              (s.write_decision = 'approved') as write_enabled
  loop
    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
    values (r.org_id, auth.uid(), 'support.session_ended', 'support_session', r.sid,
            jsonb_build_object('ended_by', 'incident', 'write_enabled', coalesce(r.write_enabled, false)));
    v_sayi := v_sayi + 1;
  end loop;

  return v_sayi;
end;
$$;

revoke execute on function public.admin_end_all_support_sessions() from public;
revoke execute on function public.admin_end_all_support_sessions() from anon;
revoke execute on function public.admin_end_all_support_sessions() from authenticated;
grant  execute on function public.admin_end_all_support_sessions() to authenticated;

-- ════════════════════════════════════════════════════════════════════
-- 5. expire_support_sessions — cron. actor_id NULL (aktör yok).
--    ⚠ AYRI satırlar. `authenticated`a ASLA verilmez — yalnız service_role/pg_cron.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.expire_support_sessions()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sayi int := 0;
  r record;
begin
  for r in
    update support_sessions s
       set ended_at = now(), ended_by = 'expired'
     where s.ended_at is null and s.expires_at <= now()
    returning s.id as sid, s.organization_id as org_id,
              (s.write_decision = 'approved') as write_enabled
  loop
    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
    values (r.org_id, null, 'support.session_ended', 'support_session', r.sid,
            jsonb_build_object('ended_by', 'expired', 'write_enabled', coalesce(r.write_enabled, false)));
    v_sayi := v_sayi + 1;
  end loop;

  return v_sayi;
end;
$$;

revoke execute on function public.expire_support_sessions() from public;
revoke execute on function public.expire_support_sessions() from anon;
revoke execute on function public.expire_support_sessions() from authenticated;
grant  execute on function public.expire_support_sessions() to service_role;

-- ════════════════════════════════════════════════════════════════════
-- 6. pg_cron — `*/5 * * * *` slot'u BOŞTUR (mevcut 8 iş saat-bazlı gündeliktir;
--    ölçüm: `grep -rn "cron.schedule(" supabase/migrations/*.sql` → 8. Spec §4
--    "mevcut 7 iş" der — o sayı BAYAT, 20260825160000 ile 8 oldu; plan ölçülen
--    sayıyı taşır).
--    Idempotent unschedule bloğu: 20260822130000:347-356 kalıbı AYNEN.
-- ════════════════════════════════════════════════════════════════════

create extension if not exists pg_cron;

do $$
begin
  if exists (select 1 from cron.job where jobname = 'expire-support-sessions') then
    perform cron.unschedule('expire-support-sessions');
  end if;
end;
$$;

select cron.schedule('expire-support-sessions', '*/5 * * * *',
                     $$select public.expire_support_sessions()$$);

-- ════════════════════════════════════════════════════════════════════
-- 7. admin_set_org_status — CREATE OR REPLACE. `organizations` kara listede
--    DEĞİLDİR (künye düzeltmesi tipik destek işi); `status`ü yazan TEK DEFINER
--    yol burasıdır, açık-oturum kapısı `bulunamadi`dan SONRA konur.
--    ⚠ Bu dosya ÜÇLÜ revoke KULLANMAZ (20260804130000:297-298 AYNEN tekrarlanır).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.admin_set_org_status(
  p_organization_id uuid,
  p_status text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid := p_organization_id;
  v_action text;
begin
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  if v_org is null or p_status is null or p_status not in ('active','suspended') then
    raise exception 'gecersiz_girdi';
  end if;

  if not exists (select 1 from organizations where id = v_org) then
    raise exception 'bulunamadi';
  end if;

  -- G38 Task 4 — destek oturumundayken abonelik/rol/askı işlemleri YASAK
  -- (§5.4 md.5). Oturum HANGİ okulda olursa olsun kapı kapalıdır.
  if exists (select 1 from support_sessions s where s.admin_id = auth.uid() and s.ended_at is null and s.expires_at > now()) then
    raise exception 'destek_oturumu_yasak';
  end if;

  update organizations set status = p_status where id = v_org;

  v_action := case when p_status = 'suspended' then 'org.suspended' else 'org.reactivated' end;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), v_action, 'organization', v_org, jsonb_build_object('status', p_status));
end;
$$;

revoke execute on function public.admin_set_org_status(uuid, text) from public;
grant execute on function public.admin_set_org_status(uuid, text) to authenticated, service_role;

-- ════════════════════════════════════════════════════════════════════
-- 8. G37 okul RPC'leri — CREATE OR REPLACE. Oturumdaki admin (enjekte owner)
--    okul ADINA talep açamaz/yanıtlayamaz/kapatamaz/okundu işaretleyemez:
--    support_tickets trigger İSTİSNASININ bedeli burada ödenir. Kapı
--    org-KAPSAMLIDIR (`s.organization_id = v_org`).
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

  -- G38 Task 4 — oturumdaki admin okul adına TALEP AÇAMAZ.
  if exists (select 1 from support_sessions s where s.admin_id = auth.uid() and s.organization_id = v_org and s.ended_at is null and s.expires_at > now()) then
    raise exception 'destek_oturumu_yasak';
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
  from support_tickets t where t.id = p_ticket_id for update;

  if v_org is null or coalesce(public.current_role(v_org), '') = '' then
    raise exception 'bulunamadi';
  end if;
  if not public.role_can(public.current_role(v_org), 'org.settings') then
    raise exception 'yetkisiz';
  end if;

  -- G38 Task 4 — oturumdaki admin okul adına YANITLAYAMAZ.
  if exists (select 1 from support_sessions s where s.admin_id = auth.uid() and s.organization_id = v_org and s.ended_at is null and s.expires_at > now()) then
    raise exception 'destek_oturumu_yasak';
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
  from support_tickets t where t.id = p_ticket_id for update;

  if v_org is null or coalesce(public.current_role(v_org), '') = '' then
    raise exception 'bulunamadi';
  end if;
  if not public.role_can(public.current_role(v_org), 'org.settings') then
    raise exception 'yetkisiz';
  end if;

  -- G38 Task 4 — oturumdaki admin okul adına KAPATAMAZ.
  if exists (select 1 from support_sessions s where s.admin_id = auth.uid() and s.organization_id = v_org and s.ended_at is null and s.expires_at > now()) then
    raise exception 'destek_oturumu_yasak';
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

  -- G38 Task 4 — oturumdaki admin okulun "okundu" imzasını ATAMAZ.
  if exists (select 1 from support_sessions s where s.admin_id = auth.uid() and s.organization_id = v_org and s.ended_at is null and s.expires_at > now()) then
    raise exception 'destek_oturumu_yasak';
  end if;

  update support_tickets t set school_last_read_at = now() where t.id = p_ticket_id;
end;
$$;

-- ACL — 20260828160000:272-286 AYNEN tekrar (create or replace ACL'i korur; bu
-- blok sözleşmenin açık yazımıdır).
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
```

Aynı dosyanın (`20260828210000_g38_oturum_rpc.sql`) devamı — 9. ve 10. bölümler:

```sql
-- ════════════════════════════════════════════════════════════════════
-- 9. get_pending_counts — 4. genişleme (spec §1 ve §4 tablosuyla aynı sayı;
--    G30 5/B dekont · G30 5/C on_kayit · G37 destek_yaniti · G38 destek_yazma_onayi):
--    owner/admin dalına destek_yazma_onayi
--    (8 → 9 anahtar). İmza DEĞİŞMEZ. TABAN gövde 20260828160000_g37_destek_okul_
--    rpc.sql:310-530 BİREBİR kopyalanır; yalnız ÜÇ ekleme yapılır (teacher/
--    accounting/parent dalları DEĞİŞMEZ):
--      (a) declare bloğuna `v_destek_yazma_onayi int;`
--      (b) owner/admin dalında v_destek_yaniti hesabından SONRA:
--            select count(*) into v_destek_yazma_onayi
--            from support_sessions s
--            where s.organization_id = p_org and s.write_requested
--              and s.write_decision is null and s.ended_at is null
--              and s.expires_at > now();
--      (c) owner/admin dalının jsonb_build_object'ine `'destek_yazma_onayi',
--          v_destek_yazma_onayi` ('destek_yaniti' anahtarından SONRA).
--    p_location süzgeci UYGULANMAZ (support_sessions'ta location_id yok —
--    on_kayit/destek_yaniti ile aynı ilke). ACL bloğu BİREBİR tekrar basılır.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.get_pending_counts(p_org uuid, p_location uuid default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_role text;
  v_mazeret int;
  v_izin int;
  v_uyari int;
  v_geciken_fatura int;
  v_bayat_riza int;
  v_okunmamis_mesaj int;
  v_okunmamis_bulten int;
  v_bekleyen_onay int;
  v_dekont int;
  v_on_kayit int;
  v_destek_yaniti int;
  v_destek_yazma_onayi int;
begin
  -- KAPI 1: biçim. Yalnız NULL kontrolü.
  if p_org is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- KAPI 2: rol.
  v_role := coalesce(public.current_role(p_org), '');
  if v_role = '' then
    raise exception 'yetkisiz';
  end if;

  -- KAPI 3: abonelik.
  if not exists (
    select 1 from subscriptions s
    where s.organization_id = p_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- KAPI 4: girdi — p_location doluysa bu org'a ait VE aktif olmalı, parent
  -- DIŞINDA current_location_ids(p_org) üyelik doğrulaması da eklenir.
  if p_location is not null then
    if not exists (
      select 1 from locations l
      where l.id = p_location and l.organization_id = p_org and l.is_active
    ) then
      raise exception 'gecersiz_girdi';
    end if;
    if v_role <> 'parent' and p_location not in (select public.current_location_ids(p_org)) then
      raise exception 'gecersiz_girdi';
    end if;
  end if;

  -- ══════════════════════════════════════════════════════════════════
  -- Rol dalları. `security definer` RLS'i ATLAR → HER sorguya
  -- organization_id = p_org ELLE eklenir.
  -- ══════════════════════════════════════════════════════════════════

  if v_role in ('owner', 'admin') then
    select count(*) into v_mazeret
    from absence_notices a
    where a.organization_id = p_org
      and a.status = 'pending'
      and (p_location is null or a.location_id = p_location);

    select count(*) into v_izin
    from staff_leaves s
    where s.organization_id = p_org
      and s.status = 'pending';

    select count(*) into v_uyari
    from attendance_alerts al
    where al.organization_id = p_org
      and al.durum = 'bekliyor';

    select count(*) into v_geciken_fatura
    from invoices i
    where i.organization_id = p_org
      and i.status = 'overdue'
      and i.deleted_at is null
      and (p_location is null or i.location_id = p_location);

    select count(*) into v_bayat_riza
    from consents c
    left join lateral (
      select lt.surum from legal_texts lt
      where lt.organization_id = c.organization_id and lt.consent_type = c.consent_type
      order by lt.yayinlandi_at desc, lt.id desc
      limit 1
    ) a on true
    where c.organization_id = p_org
      and c.granted = true
      and c.revoked_at is null
      and a.surum is not null
      and c.text_version is distinct from a.surum
      and (
        (c.subject_type = 'child'
          and exists (select 1 from children ch
                      where ch.id = c.subject_id and ch.organization_id = c.organization_id
                        and ch.deleted_at is null))
        or
        (c.subject_type = 'guardian'
          and exists (select 1 from guardians g
                      where g.id = c.subject_id and g.organization_id = c.organization_id
                        and g.deleted_at is null))
      );

    select count(*) into v_dekont
    from payment_receipts r
    where r.organization_id = p_org and r.status = 'bekliyor' and r.deleted_at is null
      and (p_location is null or r.location_id = p_location);

    -- on_kayit — G30 Faz 5/C: bekleyen (status='yeni') ön-kayıt başvurusu
    -- sayısı. prereg_submissions'ta location_id YOK (dosya başı yorumu) →
    -- p_location BU SAYACI ASLA daraltmaz.
    select count(*) into v_on_kayit
    from prereg_submissions ps
    where ps.organization_id = p_org and ps.status = 'yeni' and ps.deleted_at is null;

    -- destek_yaniti — G37 Task 2: platform yanıtlamış (answered) ve okul henüz
    -- okumamış talep sayısı. support_tickets'ta location_id YOK → p_location
    -- bu sayacı ASLA daraltmaz (on_kayit ile aynı ilke).
    select count(*) into v_destek_yaniti
    from support_tickets t
    where t.organization_id = p_org and t.status = 'answered'
      and t.last_message_at > coalesce(t.school_last_read_at, '-infinity');

    -- destek_yazma_onayi — G38 Task 4: bu okulda KARAR BEKLEYEN destek oturumu
    -- yazma isteği sayısı (write_requested and write_decision is null and AKTİF).
    -- support_sessions'ta location_id YOK → p_location bu sayacı daraltmaz.
    select count(*) into v_destek_yazma_onayi
    from support_sessions s
    where s.organization_id = p_org and s.write_requested
      and s.write_decision is null and s.ended_at is null
      and s.expires_at > now();

    return jsonb_build_object(
      'mazeret', v_mazeret, 'izin', v_izin, 'uyari', v_uyari,
      'geciken_fatura', v_geciken_fatura, 'bayat_riza', v_bayat_riza,
      'dekont', v_dekont, 'on_kayit', v_on_kayit, 'destek_yaniti', v_destek_yaniti,
      'destek_yazma_onayi', v_destek_yazma_onayi
    );

  elsif v_role = 'teacher' then
    select count(*) into v_mazeret
    from absence_notices a
    where a.organization_id = p_org
      and a.status = 'pending'
      and a.child_id in (select public.current_teacher_child_ids())
      and (p_location is null or a.location_id = p_location);

    select count(*) into v_uyari
    from attendance_alerts al
    where al.organization_id = p_org
      and al.durum = 'bekliyor'
      and al.child_id in (select public.current_teacher_child_ids());

    -- G30 5/C: on_kayit sayacı teacher dalına EKLENMEZ (kart AYNEN —
    -- lottery.manage owner/admin dışını hiç kapsamıyor).
    return jsonb_build_object('mazeret', v_mazeret, 'uyari', v_uyari);

  elsif v_role = 'accounting' then
    select count(*) into v_geciken_fatura
    from invoices i
    where i.organization_id = p_org
      and i.status = 'overdue'
      and i.deleted_at is null
      and (p_location is null or i.location_id = p_location);

    select count(*) into v_dekont
    from payment_receipts r
    where r.organization_id = p_org and r.status = 'bekliyor' and r.deleted_at is null
      and (p_location is null or r.location_id = p_location);

    -- G30 5/C: on_kayit sayacı accounting dalına EKLENMEZ (kart AYNEN).
    return jsonb_build_object('geciken_fatura', v_geciken_fatura, 'dekont', v_dekont);

  elsif v_role = 'parent' then
    select coalesce(sum(cnt), 0) into v_okunmamis_mesaj
    from (
      select count(m.id) filter (
        where m.sender_role = 'teacher'
          and m.created_at > coalesce(t.parent_last_read_at, '-infinity')
      ) as cnt
      from message_threads t
      join messages m on m.thread_id = t.id
      where t.organization_id = p_org
        and t.child_id in (select public.current_guardian_child_ids())
      group by t.id
    ) x;

    select count(*) into v_okunmamis_bulten
    from daily_bulletins b
    where b.organization_id = p_org
      and b.status = 'published'
      and public.guardian_sees_class_on(b.class_id, b.bulletin_date)
      and (p_location is null or b.location_id = p_location)
      and not exists (
        select 1 from bulletin_reads r
        where r.bulletin_id = b.id and r.guardian_user_id = auth.uid()
      );

    select count(*) into v_bekleyen_onay
    from children ch
    cross join (values ('photo'),('health_data'),('kvkk_aydinlatma')) as ct(consent_type)
    where ch.organization_id = p_org
      and ch.deleted_at is null
      and ch.id in (select public.current_guardian_child_ids())
      and not exists (
        select 1 from consents c
        where c.organization_id = p_org
          and c.subject_type = 'child'
          and c.subject_id = ch.id
          and c.consent_type = ct.consent_type
          and c.granted
          and c.revoked_at is null
      );

    -- G30 5/C: on_kayit sayacı parent dalına EKLENMEZ (veli kendi başvurusunu
    -- takip-kodu sorgulama yolu OLMADAN görmez — K-C3, ayrı bir konudur).
    return jsonb_build_object(
      'okunmamis_mesaj', v_okunmamis_mesaj,
      'okunmamis_bulten', v_okunmamis_bulten,
      'bekleyen_onay', v_bekleyen_onay
    );
  end if;

  return '{}'::jsonb;
end;
$$;

revoke execute on function public.get_pending_counts(uuid, uuid) from public;
revoke execute on function public.get_pending_counts(uuid, uuid) from anon;
revoke execute on function public.get_pending_counts(uuid, uuid) from authenticated;
grant  execute on function public.get_pending_counts(uuid, uuid) to authenticated;

-- ════════════════════════════════════════════════════════════════════
-- 10. G26 saklama muafiyeti (§3.6). purge_audit_log() ve
--     get_retention_summary()'nin islem_kaydi_imha_bekleyen alt sorgusuna AYNI
--     tek koşul girer:
--         and split_part(al.action, '.', 1) not in ('support', 'support_ticket')
--     Destek oturumu kanıtı (legal/incident.md Adım 2 dayanağı) VE platformun
--     kendi destek yazışma kaydı okulun `islem_kaydi` politikasıyla SİLİNMEZ —
--     ikisi de PLATFORMUN kaydıdır, okulun operasyonel verisi değil.
--     ⚠ 20260822130000'in kalıcı sözleşmesi: eşik ifadesi purge ile BİREBİR aynı
--     olmalı; sapma ekranda yalan sayı üretir.
--
--     get_retention_summary: kolon kümesi DEĞİŞMEDİĞİ için `create or replace`
--     yeterlidir (drop/ACL yeniden yazımı GEREKMEZ) — yine de ACL bloğu house-style
--     gereği açıkça tekrarlanır.
--
--     ⚠ GLOBAL KISIT İSTİSNASI (kayda geçirildi): Global Kısıtlar'daki
--     "`audit-actions.test.ts` yalnız `insert into audit_log (...) values (...)`
--     kalıbını tanır — CTE/`insert … select` KULLANILMAZ" kuralı G38'in YENİ
--     yazdığı audit satırları içindir. Aşağıdaki `purge_audit_log` gövdesi G26'nın
--     MEVCUT gövdesinin BİREBİR kopyasıdır (20260822130000:279-326) ve `with silinen
--     as (delete …)` + `insert … select` kalıbını korur; ölçüm, tarayıcının bu satırı
--     `values` bulamadığı için SESSİZCE ATLADIĞINI gösteriyor (test KIRMIZI DÖNMEZ).
--     Kısıtı sağlamak için gövde YENİDEN YAZILMAZ — bire-bir kopya ilkesi (regresyon
--     riski) ağır basar. G38'in kendi yeni audit satırlarının tamamı (bölüm 1-4,
--     7-8) FOR-döngüsü + satır başına `insert … values (…)` kalıbındadır.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.purge_audit_log()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_silinen_orgs uuid[];
  v_count int;
begin
  -- Yalnız `islem_kaydi` satırı DOLU (retention_months not null) olan org'lar
  -- işlenir. Prod'da hiçbir org satırı OLMAYACAĞI için bu yol İNERTTİR
  -- (süre 🔒 hukukçu onayından sonra kullanıcı girer). NULL süre = imha KAPALI.
  --
  -- ⚠ G26 Bölüm 7 Görev 1 çaprazı: audit_log'un BEFORE UPDATE trigger'ı
  -- (audit_log_degistirilemez) bu DELETE'i ENGELLEMEZ — DELETE trigger'ı
  -- BİLEREK konulmadı: imha MEŞRU SİLMEDİR, değiştirme değildir (D1/D6).
  --
  -- Silinen satır sayımı `returning`ten türer (NİYET kümesinden DEĞİL) —
  -- "silindi" yalanı yapısal olarak imkansız (20260820110000:180-190 dersi).
  with silinen as (
    delete from audit_log al
     using retention_policies rp
     where rp.organization_id = al.organization_id
       and rp.data_category = 'islem_kaydi'
       and rp.retention_months is not null
       and al.created_at < now() - (rp.retention_months * interval '1 month')
       and split_part(al.action, '.', 1) not in ('support', 'support_ticket')
     returning al.organization_id
  )
  select array_agg(organization_id) into v_silinen_orgs from silinen;

  v_count := coalesce(array_length(v_silinen_orgs, 1), 0);

  -- Audit — org başına TEK satır, DELETE'ten SONRA, GERÇEK silinen kümeden.
  -- diff YALNIZ SAYI + kategori taşır (PII YOK). actor_id null (cron),
  -- entity_id null. `action` katalogdan: 'data.deleted' (audit-actions.ts:52).
  -- entity_type = 'audit_log' — get_retention_summary'nin iki "son imha"
  -- kolonunu AYIRAN alan budur, DEĞİŞTİRME.
  if v_count > 0 then
    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
    select s.org_id, null, 'data.deleted', 'audit_log', null,
           jsonb_build_object('kategori', 'islem_kaydi', 'silinen', s.n)
      from (select org_id, count(*) as n from unnest(v_silinen_orgs) as org_id group by org_id) s;
  end if;

  return v_count;
end;
$$;

-- ⚠ AYRI satırlar. `authenticated`'a ASLA verilmez — yalnız service_role/pg_cron.
revoke execute on function public.purge_audit_log() from public;
revoke execute on function public.purge_audit_log() from anon;
revoke execute on function public.purge_audit_log() from authenticated;
grant  execute on function public.purge_audit_log() to service_role;

create or replace function public.get_retention_summary(p_organization_id uuid)
returns table (
  retention_months int,
  politika_guncellendi timestamptz,
  imha_bekleyen int,
  yaklasan int,
  ayrilmis_silinmemis int,
  kuyruk_bekleyen int,
  son_imha_at timestamptz,
  islem_kaydi_ay int,
  islem_kaydi_satir int,
  islem_kaydi_imha_bekleyen int,
  islem_kaydi_son_imha_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid := p_organization_id;
  v_bugun date := (now() at time zone 'Europe/Istanbul')::date;
  v_ay int;
  v_guncellendi timestamptz;
  v_islem_ay int;
begin
  if v_org is null then
    raise exception 'gecersiz_girdi';
  end if;
  if not public.role_can(coalesce(public.current_role(v_org), ''), 'org.privacy') then
    raise exception 'yetkisiz';
  end if;
  -- ÜÇ KAPI YOK — save_retention_policy İLE AYNI KVKK istisnası.

  select rp.retention_months, rp.updated_at into v_ay, v_guncellendi
    from retention_policies rp
   where rp.organization_id = v_org and rp.data_category = 'ayrilan_cocuk';

  -- G26 Bölüm 7 Görev 4 — ikinci politika okuması, 'islem_kaydi' kategorisi.
  select rp.retention_months into v_islem_ay
    from retention_policies rp
   where rp.organization_id = v_org and rp.data_category = 'islem_kaydi';

  return query
  select
    v_ay,
    v_guncellendi,
    -- imha_bekleyen: süresi DOLMUŞ, deleted_at is not null çocuk sayısı.
    -- Eşik `purge_departed_children()` (20260820110000:115,132-134) İLE BİREBİR
    -- AYNI ifade. `retention_months is null` İSE (imha KAPALI) 0 döner.
    case when v_ay is null then 0 else (
      select count(*)::int from children ch
       where ch.organization_id = v_org
         and ch.deleted_at is not null
         and (ch.deleted_at at time zone 'Europe/Istanbul')::date + (v_ay * interval '1 month') <= v_bugun
    ) end,
    -- yaklasan: deleted_at is not null AMA süresi HENÜZ dolmamış.
    case when v_ay is null then 0 else (
      select count(*)::int from children ch
       where ch.organization_id = v_org
         and ch.deleted_at is not null
         and (ch.deleted_at at time zone 'Europe/Istanbul')::date + (v_ay * interval '1 month') > v_bugun
    ) end,
    -- ayrilmis_silinmemis: status='left' VE deleted_at is null (bilgi).
    (select count(*)::int from children ch
      where ch.organization_id = v_org and ch.status = 'left' and ch.deleted_at is null),
    -- kuyruk_bekleyen: purge_queue processed_at is null satır sayısı.
    (select count(*)::int from purge_queue pq
      where pq.organization_id = v_org and pq.processed_at is null),
    -- son_imha_at: son ÇOCUK imhası (entity_type='children' DARALTMASI ZORUNLU).
    (select al.created_at from audit_log al
      where al.organization_id = v_org and al.action = 'data.deleted'
        and al.entity_type = 'children'
      order by al.created_at desc limit 1),
    v_islem_ay,
    -- islem_kaydi_satir: org'un TOPLAM audit_log satır sayısı (bilgi).
    (select count(*)::int from audit_log al where al.organization_id = v_org),
    -- islem_kaydi_imha_bekleyen: eşiği GEÇMİŞ satır sayısı. Eşik ifadesi
    -- `purge_audit_log()` İLE BİREBİR AYNI olmalı — G38 Task 4'ün
    -- 'support'/'support_ticket' MUAFİYETİ de bu yüzden buraya AYNEN girer.
    -- NULL süre → 0 ("bekleyen" kavramı yoktur).
    case when v_islem_ay is null then 0 else (
      select count(*)::int from audit_log al
       where al.organization_id = v_org
         and al.created_at < now() - (v_islem_ay * interval '1 month')
         and split_part(al.action, '.', 1) not in ('support', 'support_ticket')
    ) end,
    -- islem_kaydi_son_imha_at: son AUDIT imhası (entity_type='audit_log').
    (select al.created_at from audit_log al
      where al.organization_id = v_org and al.action = 'data.deleted'
        and al.entity_type = 'audit_log'
      order by al.created_at desc limit 1);
end;
$$;

revoke execute on function public.get_retention_summary(uuid) from public;
revoke execute on function public.get_retention_summary(uuid) from anon;
revoke execute on function public.get_retention_summary(uuid) from authenticated;
grant  execute on function public.get_retention_summary(uuid) to authenticated;
```

- [ ] **Step 6: pgTAP'ı koş, GREEN**

Run (repo kökü): `npx supabase db reset; npx supabase test db`
Expected: `90_g38_destek_oturumu.sql` 147/147 PASS · `80_g30_bildirim_sayaclari.sql` 26/26 PASS ·
`74_g26_erisim_logu.sql` 121/121 PASS; diğer **85** dosya yeşil (toplam dosya **88** —
bu görev üç dosya değiştiriyor: 90 + 80 + 74).

- [ ] **Step 7: Katalog testi + lint + build**

Run (apps/web): `npm run test -- --run tests/shared/audit-actions.test.ts`
Expected: PASS — migration'daki `support.write_approved` / `support.write_rejected`
literalleri `v_action := case when …` atamasından çözülür ve katalogda BULUNUR.

Run (apps/web): `npm run lint` ve `npm run build`
Expected: lint 0 hata; build OK (bu görevde frontend dosyası değişmedi — entry boyutu
DEĞİŞMEZ, 228.77 KB civarı).

- [ ] **Step 8: Commit**

```bash
git add supabase/migrations/20260828210000_g38_oturum_rpc.sql supabase/tests/database/90_g38_destek_oturumu.sql supabase/tests/database/80_g30_bildirim_sayaclari.sql supabase/tests/database/74_g26_erisim_logu.sql
git commit -m "feat(destek-oturumu): oturum RPC leri, cron ve mevcut fonksiyon genislemeleri (G38 Task 4)

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---


---

### Task 5: EF rol bağlamı (`_shared/rol.ts` + `_shared/rol-mantik.ts` + `_shared/hata-kodlari.ts`) + 8 belge/medya/destek/uyarı EF'i

**Files:**
- Create: `supabase/functions/_shared/rol-mantik.ts` (saf TS — import satırı SIFIR)
- Create: `supabase/functions/_shared/rol.ts` (Deno; `npm:` tip import'u taşır)
- Create: `supabase/functions/_shared/hata-kodlari.ts` (saf TS — import satırı SIFIR)
- Create: `apps/web/tests/functions/rol-mantik.test.ts`
  (SPEC SAPMASI, bilinçli: spec §8.1 `apps/web/tests/functions/_shared/rol.test.ts`
  diyor — Deno taşıyan `rol.ts` vitest'ten ithal EDİLEMEZ; saf karar mantığı
  `rol-mantik.ts`'e ayrıldığı için test dosyasının adı da onu izler.)
- Modify: `supabase/functions/_shared/roller.ts` (YALNIZ `rolGecerli`'nin dönüş
  tipi `boolean` → `rol is string` tip-koruyucusu; çalışma zamanı gövdesi
  DEĞİŞMEZ — `RolBaglami.role`'ün `Role | null` olması için gerekli, Step 6b)
- Modify: `supabase/functions/manage-child-documents/index.ts`
- Modify: `supabase/functions/manage-driver-documents/index.ts`
- Modify: `supabase/functions/manage-guardian-documents/index.ts`
- Modify: `supabase/functions/manage-media/index.ts`
- Modify: `supabase/functions/manage-bulletin-photos/index.ts`
- Modify: `supabase/functions/manage-payment-receipts/index.ts`
- Modify: `supabase/functions/manage-support/index.ts`
- Modify: `supabase/functions/manage-attendance-alerts/index.ts`

**Interfaces:**
- Consumes: Task 2'nin `public.ef_rol_baglami(p_org uuid) returns jsonb`
  (`{role, kaynak, salt_okuma}`; `p_org` null → `gecersiz_girdi`; grant `to authenticated`) ·
  Task 3'ün `destek_yazma_bekci` trigger'ı (P0001 `salt_okuma` / `destek_oturumu_yasak`
  mesajları bu EF'lerin RPC/DB yollarından istemciye taşınır) · mevcut
  `_shared/roller.ts` (`ROL_KUMELERI`, `rolGecerli`) · mevcut `_shared/cors.ts`
  (`corsUygula` — DEĞİŞMEZ, `ef-cors-guard.test.ts` bu satırı sabit tutar).
- Produces (Task 6 bu adları AYNEN kullanır):
```ts
// supabase/functions/_shared/rol-mantik.ts (saf)
export const ROLLER = ['owner', 'admin', 'teacher', 'accounting', 'parent'] as const;
export type Role = (typeof ROLLER)[number];
export type RolKaynak = 'uyelik' | 'destek' | null;
export interface RolBaglami { role: Role | null; kaynak: RolKaynak; saltOkuma: boolean }
export const DESTEK_OKUMA_AKSIYONLARI = ['sign-view', 'sign-letter-url'] as const;
export function rolNormalize(deger: unknown): Role | null;
export function destekKesmeKodu(baglam: RolBaglami, action: string | null): 'salt_okuma' | null;
export function abonelikKapisiAtlanirMi(baglam: RolBaglami): boolean;
// supabase/functions/_shared/rol.ts
export async function resolveRole(userClient: SupabaseClient, organizationId: string): Promise<RolBaglami>;
// supabase/functions/_shared/hata-kodlari.ts
export const DESTEK_HATA_KODLARI = { salt_okuma: 403, destek_oturumu_yasak: 403 } as const;
// supabase/functions/_shared/roller.ts — YALNIZ dönüş tipi değişir (gövde AYNI)
export function rolGecerli(rol: string | null | undefined, kume: readonly string[]): rol is string;
```

> **`Role` tipi (spec §5 sözleşmesi, mimar kararı):** spec §5 arayüzü
> `role: Role | null` diyor; `Role` birleşimi EF tarafında bugün HİÇBİR yerde
> tanımlı DEĞİL (`_shared/roller.ts` yalnız `ROL_KUMELERI` + `rolGecerli`
> taşır). Bu yüzden `Role` **`rol-mantik.ts` içinde yerel olarak** tanımlanır
> (`ROLLER` dizisinden türetilir ki çalışma zamanı doğrulaması `rolNormalize`
> ile AYNI kaynaktan gelsin) ve `string | null` kullanılmaz. Sonucu:
> `manage-bulletin-photos`'un üç `role as string` cast'i KALDIRILIR —
> `rolGecerli` bir tip-koruyucusuna (`rol is string`) çevrildiği için
> `if (!rolGecerli(baglam.role, …)) return err('yetkisiz');` satırından SONRA
> `baglam.role` derleyici gözünde `Role`'dür ve `assertBulletinAccess`'in
> `role: string` parametresine cast'siz geçer.
- Produces (EF-yerel imza değişiklikleri — iskelette YOKTU, burada tanımlanır):
```ts
// manage-child-documents / manage-driver-documents / manage-guardian-documents
async function authorize(userClient, organizationId, <entityId>, allowedRoles): Promise<RolBaglami | null>
//   (eski: (..., userId, allowedRoles) => Promise<boolean>; `userId` DÜŞER —
//    ef_rol_baglami kimliği auth.uid()'den alır. null = yetkisiz.)
// manage-attendance-alerts
async function commonGate(body, action: string, userClient, serviceClient):
  Promise<{ user: { id: string }; alert: AttendanceAlertRow } | Response>
//   (`action` YENİ 2. parametre — allow-list kesmesi commonGate'in İÇİNDE
//    yapılabilsin diye; dispatch'teki tek çağrı noktası güncellenir.)
```

**Kesme kuralı — yerleşim doktrini (bu görevde ve Task 6'da AYNEN uygulanır):**

1. Her org-kapsamlı handler'da, `baglam` çözüldüğü satırdan HEMEN SONRA
   `const kes = destekKesmeKodu(baglam, '<bu handler'ın aksiyon adı>');
   if (kes) return json(403, { error: kes });` yazılır. Aksiyon adı handler'ın
   KENDİ literalidir — böylece dispatch'teki adlandırılmamış fall-through
   (`delete`, `sign-letter-url`) da kapsanır.
2. `baglam` bugün ÇÖZÜLMEYEN handler'larda:
   - yazma sınıfı (`request-upload` / `finalize` / `delete`) → YENİ `resolveRole`
     çağrısı EKLENİR (fail-closed zorunluluğu; bu görevde yalnız
     `manage-payment-receipts`'te iki yeni çağrı doğar);
   - okuma sınıfı (`sign-view` / `sign-letter-url`) → allow-list zaten geçirdiği
     için YENİ çağrı EKLENMEZ, yalnız gerekçe yorumu yazılır.
3. `baglam` zaten çözülen OKUMA handler'larında kesme çağrısı yine YAZILIR
   (sonucu `null`'dur): allow-list kuralı kullanım yerinde belgelenir ve liste
   ileride daralırsa bu yol da kendiliğinden kesilir.
4. Kara liste sınıfı (`manage-support` okul dalı, Task 6'da `manage-mfa`
   `admin-reset`) `destekKesmeKodu`'nu KULLANMAZ — koşul `baglam.kaynak ===
   'destek'`tir ve HER İKİ modda `destek_oturumu_yasak` döner.
5. `ERROR_STATUS` haritasına eklenen iki literal kesme yolu İÇİN DEĞİLDİR
   (kesme doğrudan `json(403, …)` yazar); harita, DEFINER RPC'lerden gelen
   **trigger istisnasının** (`errorResponse`/`errorResult`) 500 yerine 403
   olarak taşınması içindir. **Ölçülmüş sınır (inceleme bulgusu):** bu işlev
   YALNIZ mesaj→kod eşlemesi taşıyan EF'lerde gerçekleşir —
   `grep -rn "Object.keys(ERROR_STATUS)" supabase/functions/` → 8 dosya
   (`manage-child`, `manage-fees`, `manage-lottery`, `manage-payment-receipts`,
   `manage-staff`, `manage-support`, `platform-admin`, `public-prereg`).
   Kalan 7 EF'te (`manage-child-documents`, `manage-driver-documents`,
   `manage-guardian-documents`, `manage-media`, `manage-bulletin-photos`,
   `manage-attendance-alerts`, `manage-mfa`) `ERROR_STATUS` yalnız literal
   kodlu `err()` çağrılarından okunur; yayılım orada **BİÇİMSELDİR ve bugün
   İNERTTİR** — yorumları bunu AÇIKÇA söyler (aşağıdaki adımlarda birebir
   metin). Yayılım yine de yazılır ki "ERROR_STATUS taşıyan her EF aynı iki
   literali tanır" kuralı istisnasız olsun ve ileride bir mesaj-eşlemesi
   eklendiğinde harita hazır bulunsun.

**Not — `resolveRole` hata davranışı DEĞİŞİR (bilinçli):** eski yerel gövde
sorgu hatasında `null` döndürüp fail-closed `yetkisiz` üretiyordu; yeni gövde
`throw error` yapar (skeleton sözleşmesi). Sonuç: gerçek bir RPC arızası artık
sessiz `401` değil, üst-düzey catch'ten `500 bilinmeyen` + Sentry raporudur.
Yetki açısından gevşeme YOKTUR (`role === null` yolu aynen `yetkisiz`e düşer).
`manage-support/index.ts:265`'teki "resolveRole hata durumunda null döner"
yorumu bu görevde güncellenir.
**İSTİSNA — `lottery-report` HARİÇ:** o EF'in `handleRequest`'inde sarmalayıcı
try/catch YOKTUR ve `reportError` hiç ithal edilmemiştir
(`supabase/functions/lottery-report/index.ts:632`:
`Deno.serve(async (req) => corsUygula(await handleRequest(req), req));` —
`handleRequest` fırlarsa `corsUygula` HİÇ koşmaz, yanıt CORS başlıksız ham 500
olur ve Sentry'ye de gitmez). Bu yüzden Task 6 Step 3'te `resolveRole` çağrısı
o dosyada AÇIKÇA try/catch ile sarılır; "hata fırlar, üst-düzey catch yakalar"
cümlesi diğer 10 EF için geçerlidir.

**Not — `manage-mfa` dolaylı aal2 kapısı (Task 6'ya devredilen risk):**
`ef_rol_baglami` DEFINER olduğundan `organization_members` okuması artık
`mfa_aal2_kapisi` restrictive politikasına TABİ DEĞİLDİR. `manage-mfa`
`admin-reset`'in dosya başında belgelenen "dolaylı aal2 kapısı" bu yüzden
Task 6'da AÇIK bir `decodeJwtAal(authHeader) !== 'aal2'` kapısıyla değiştirilir
(bu görevde `manage-mfa`'ya DOKUNULMAZ).

- [ ] **Step 1: Saf mantık testini yaz (RED)**

`apps/web/tests/functions/rol-mantik.test.ts` (yeni dosya):

```ts
import { describe, expect, it } from 'vitest';
// EF aynası — apps/web dışından relative import. `rol-mantik.ts` ve
// `hata-kodlari.ts` SAF TS'tir (import satırı SIFIR, Deno'ya özgü sözdizimi
// YOK), bu yüzden doğrudan import edilebilir; kalıp ve gerekçe:
// apps/web/tests/shared/roller-bekci.test.ts:1-9. Deno taşıyan kardeş modül
// `_shared/rol.ts` BU DOSYADAN import EDİLMEZ.
import {
  DESTEK_OKUMA_AKSIYONLARI,
  ROLLER,
  abonelikKapisiAtlanirMi,
  destekKesmeKodu,
  rolNormalize,
  type RolBaglami,
} from '../../../../supabase/functions/_shared/rol-mantik';
import { DESTEK_HATA_KODLARI } from '../../../../supabase/functions/_shared/hata-kodlari';

const uyelik: RolBaglami = { role: 'owner', kaynak: 'uyelik', saltOkuma: false };
const destekSaltOkuma: RolBaglami = { role: 'owner', kaynak: 'destek', saltOkuma: true };
const destekYazma: RolBaglami = { role: 'owner', kaynak: 'destek', saltOkuma: false };
const bos: RolBaglami = { role: null, kaynak: null, saltOkuma: false };

describe('DESTEK_OKUMA_AKSIYONLARI — allow-list', () => {
  it('yalnız iki imzalı-görüntüleme aksiyonunu içerir', () => {
    expect([...DESTEK_OKUMA_AKSIYONLARI]).toEqual(['sign-view', 'sign-letter-url']);
  });
});

describe('ROLLER / rolNormalize — Role birleşiminin çalışma zamanı kapısı', () => {
  it('beş rolü ve YALNIZ onları tanır', () => {
    expect([...ROLLER]).toEqual(['owner', 'admin', 'teacher', 'accounting', 'parent']);
    for (const rol of ROLLER) expect(rolNormalize(rol)).toBe(rol);
  });

  it('tanınmayan/boş değerde null döner (fail-closed)', () => {
    expect(rolNormalize('platform_admin')).toBeNull();
    expect(rolNormalize('OWNER')).toBeNull();
    expect(rolNormalize('')).toBeNull();
    expect(rolNormalize(null)).toBeNull();
    expect(rolNormalize(undefined)).toBeNull();
    expect(rolNormalize(42)).toBeNull();
  });
});

describe('destekKesmeKodu', () => {
  it('gerçek üyelikte hiçbir aksiyonu kesmez', () => {
    expect(destekKesmeKodu(uyelik, 'request-upload')).toBeNull();
    expect(destekKesmeKodu(uyelik, 'delete')).toBeNull();
  });

  it('rolsüz bağlamda kesmez (yetki kapısı ayrı çalışır)', () => {
    expect(destekKesmeKodu(bos, 'request-upload')).toBeNull();
  });

  it('salt-okuma oturumunda allow-list dışı aksiyonu keser', () => {
    expect(destekKesmeKodu(destekSaltOkuma, 'request-upload')).toBe('salt_okuma');
    expect(destekKesmeKodu(destekSaltOkuma, 'finalize')).toBe('salt_okuma');
    expect(destekKesmeKodu(destekSaltOkuma, 'delete')).toBe('salt_okuma');
    expect(destekKesmeKodu(destekSaltOkuma, 'generate-letter')).toBe('salt_okuma');
    expect(destekKesmeKodu(destekSaltOkuma, 'send-sms')).toBe('salt_okuma');
    expect(destekKesmeKodu(destekSaltOkuma, 'chat')).toBe('salt_okuma');
    expect(destekKesmeKodu(destekSaltOkuma, 'generate')).toBe('salt_okuma');
  });

  it('salt-okuma oturumunda allow-list içi aksiyonu geçirir', () => {
    expect(destekKesmeKodu(destekSaltOkuma, 'sign-view')).toBeNull();
    expect(destekKesmeKodu(destekSaltOkuma, 'sign-letter-url')).toBeNull();
  });

  it('tanınmayan/boş aksiyonu fail-closed keser', () => {
    expect(destekKesmeKodu(destekSaltOkuma, null)).toBe('salt_okuma');
    expect(destekKesmeKodu(destekSaltOkuma, '')).toBe('salt_okuma');
    expect(destekKesmeKodu(destekSaltOkuma, 'SIGN-VIEW')).toBe('salt_okuma');
    expect(destekKesmeKodu(destekSaltOkuma, 'sign-view-extra')).toBe('salt_okuma');
  });

  it('yazma modundaki destek oturumunda kesmez', () => {
    expect(destekKesmeKodu(destekYazma, 'request-upload')).toBeNull();
    expect(destekKesmeKodu(destekYazma, 'delete')).toBeNull();
  });
});

describe('abonelikKapisiAtlanirMi', () => {
  it('destek oturumunda her iki modda true', () => {
    expect(abonelikKapisiAtlanirMi(destekSaltOkuma)).toBe(true);
    expect(abonelikKapisiAtlanirMi(destekYazma)).toBe(true);
  });

  it('gerçek üyelikte ve boş bağlamda false', () => {
    expect(abonelikKapisiAtlanirMi(uyelik)).toBe(false);
    expect(abonelikKapisiAtlanirMi(bos)).toBe(false);
  });
});

describe('DESTEK_HATA_KODLARI', () => {
  it('iki literal de 403 ve başka anahtar YOK', () => {
    expect(DESTEK_HATA_KODLARI).toEqual({ salt_okuma: 403, destek_oturumu_yasak: 403 });
  });
});
```

- [ ] **Step 2: Testi koş, RED olduğunu gör**

Run (apps/web içinde): `npm run test -- --run tests/functions/rol-mantik.test.ts`
Expected: FAIL — `Failed to resolve import ".../supabase/functions/_shared/rol-mantik"`
(modül henüz yok).

- [ ] **Step 3: `_shared/rol-mantik.ts`'i yaz**

`supabase/functions/_shared/rol-mantik.ts` (yeni dosya):

```ts
// G38 Task 5 (docs/plans/38-destek-oturumu.md) — destek oturumu rol
// bağlamının SAF karar mantığı. Spec: docs/superpowers/specs/
// 2026-08-26-platform-admin-panel-ap4-design.md §5.
//
// BU DOSYADA İMPORT SATIRI YOKTUR ve olmamalıdır: `_shared/roller.ts` ile
// AYNI gerekçe (apps/web/tests/shared/roller-bekci.test.ts:3-5 yorumu) —
// Deno'ya özgü sözdizimi (npm: URL import'u, Deno.env, Deno.serve)
// taşımayan saf TS modülü vitest'ten DOĞRUDAN import edilebilir. Supabase
// istemcisi taşıyan yarısı kardeş modül `rol.ts`'tedir; o vitest'ten
// import EDİLMEZ (`?raw` metin taramasına da gerek kalmaz).

// Rol birleşimi (spec §5 `Role`). EF tarafında BAŞKA bir tanım YOKTUR —
// `_shared/roller.ts` yalnız rol KÜMELERİNİ (`ROL_KUMELERI`) taşır — bu yüzden
// tip burada, `organization_members.role` CHECK'iyle aynı beş değer üzerinde
// tanımlanır. Diziden türetilir ki çalışma zamanı doğrulaması (`rolNormalize`)
// ile derleme zamanı tipi TEK kaynaktan gelsin. `platform_admin` BU LİSTEDE
// DEĞİLDİR (rol değil, profiles bayrağı — CLAUDE.md "5+1").
export const ROLLER = ['owner', 'admin', 'teacher', 'accounting', 'parent'] as const;
export type Role = (typeof ROLLER)[number];

export type RolKaynak = 'uyelik' | 'destek' | null;

// role: org'daki etkin rol (`Role`); yoksa null (EF'lerin mevcut `yetkisiz`
//   dalı korunur).
// kaynak: 'uyelik' = gerçek organization_members satırı · 'destek' = aktif
//   destek oturumu enjeksiyonu · null = hiçbiri.
// saltOkuma: yalnız 'destek' kaynağında anlamlıdır — yazma izni HENÜZ
//   onaylanmamıştır (write_decision is distinct from 'approved').
export interface RolBaglami {
  role: Role | null;
  kaynak: RolKaynak;
  saltOkuma: boolean;
}

// `ef_rol_baglami`'nin döndürdüğü jsonb alanı `Role`'e daraltır. Tanınmayan
// değer (ör. şema ileride genişlerse) null'a düşer — fail-closed: EF'ler
// mevcut `yetkisiz` dalını kullanır. `rol.ts`'te `as Role` cast'i BU YÜZDEN
// gerekmez.
export function rolNormalize(deger: unknown): Role | null {
  const roller: readonly string[] = ROLLER;
  return typeof deger === 'string' && roller.includes(deger) ? (deger as Role) : null;
}

// Salt-okuma destek oturumunda GEÇEN aksiyonların ALLOW-LIST'i (fail-closed,
// spec §5): yalnız imzalı-görüntüleme yolları. Listede OLMAYAN her
// org-kapsamlı aksiyon — dispatch'te adlandırılmamış fall-through'lar
// (`delete`, `sign-letter-url`) dahil — kesilir.
export const DESTEK_OKUMA_AKSIYONLARI = ['sign-view', 'sign-letter-url'] as const;

// Kesme kararı. Dönüş 'salt_okuma' ise çağıran HEMEN 403 döner; null ise
// mevcut kapı zinciri DEĞİŞMEDEN devam eder.
export function destekKesmeKodu(baglam: RolBaglami, action: string | null): 'salt_okuma' | null {
  if (baglam.kaynak !== 'destek') return null;
  if (!baglam.saltOkuma) return null;
  const okuma: readonly string[] = DESTEK_OKUMA_AKSIYONLARI;
  if (typeof action === 'string' && okuma.includes(action)) return null;
  return 'salt_okuma';
}

// Abonelik kapısı muafiyeti (spec §5): destek oturumunda — HER İKİ modda —
// EF'lerin `hasActiveSubscription` kontrolü ATLANIR; süresi dolmuş bir
// okulda destek görüntüleme `abonelik_yok` almamalıdır. Okul RPC'lerinin
// ÜÇ KAPI'sı bu muafiyetten ETKİLENMEZ.
export function abonelikKapisiAtlanirMi(baglam: RolBaglami): boolean {
  return baglam.kaynak === 'destek';
}
```

- [ ] **Step 4: `_shared/hata-kodlari.ts`'i yaz**

`supabase/functions/_shared/hata-kodlari.ts` (yeni dosya):

```ts
// G38 Task 5 (docs/plans/38-destek-oturumu.md) — destek oturumu hata
// literallerinin TEK kaynağı. Spec §3.7: trigger/`raise exception` yolunda
// PostgREST 400 (P0001) döner; EF yolunda bu harita ile 403'e çevrilir.
//
// Kullanım: `ERROR_STATUS` haritası taşıyan her EF'te
// `const ERROR_STATUS: Record<string, number> = { …, ...DESTEK_HATA_KODLARI };`
// Bu satırın ASIL işlevi, DEFINER RPC'leri userClient ile çağıran EF'lerde
// (`errorResponse` / `errorResult` — `Object.keys(...).find(includes)`)
// trigger istisnasının 500 yerine 403 olarak taşınmasıdır. İki literal de
// mevcut hata kodlarıyla alt-dize çakışması TAŞIMAZ; haritaların SONUNA
// eklenir (manage-support'un `nesne_bulunamadi` → `bulunamadi` sırası
// BOZULMAZ — manage-support/index.ts:53-54 yorumu).
//
// BU DOSYADA İMPORT SATIRI YOKTUR (rol-mantik.ts ile aynı gerekçe).
export const DESTEK_HATA_KODLARI = { salt_okuma: 403, destek_oturumu_yasak: 403 } as const;
```

- [ ] **Step 5: Testi koş, GREEN**

Run (apps/web içinde): `npm run test -- --run tests/functions/rol-mantik.test.ts`
Expected: PASS — 1 dosya, 12 test.

- [ ] **Step 6: `_shared/rol.ts`'i yaz**

`supabase/functions/_shared/rol.ts` (yeni dosya):

```ts
// G38 Task 5 (docs/plans/38-destek-oturumu.md) — EF rol bağlamının TEK
// çözüm noktası. Ölçüm (`grep -rn "async function resolveRole"
// supabase/functions/` → 9; `await resolveRole(` → 17): 9 yerel `resolveRole`
// kopyası (17 çağrı noktası) + `ai-assistant`'ın `fetchActiveRole`'ü bu tek
// yardımcıya taşınır. (Spec §5'in "17" sayısı KOPYA değil ÇAĞRI sayısıdır.)
//
// `userId` parametresi YOKTUR: `ef_rol_baglami` kimliği `auth.uid()`ten
// alır (userClient'ın Authorization başlığı). Tek round-trip: üyelik dalı
// ve destek-oturumu dalı AYNI RPC'de çözülür.
//
// BU DOSYA Deno'ya özgüdür (npm: URL tip import'u) — vitest'ten import
// EDİLMEZ; saf karar mantığı kardeş modül `rol-mantik.ts`'tedir ve
// apps/web/tests/functions/rol-mantik.test.ts oradan import eder.
//
// `SupabaseClient` tip import'u repodaki TEK kalıptır
// (_shared/rate-limit.ts:9 AYNEN).
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';
import { rolNormalize, type RolBaglami } from './rol-mantik.ts';

// Hata davranışı BİLİNÇLİ olarak değişti (G38): eski yerel gövdeler sorgu
// hatasında `null` döndürüp sessizce `yetkisiz` üretiyordu. Gerçek bir RPC
// arızası artık FIRLAR — EF'lerin üst-düzey catch'i 500 `bilinmeyen` +
// Sentry raporu üretir. Yetki gevşemesi YOKTUR: `role === null` yolu
// (üyelik yok, oturum yok) aynen mevcut `yetkisiz` dalına düşer.
//
// TEK İSTİSNA — `lottery-report`: o EF'in `handleRequest`'inde sarmalayıcı
// try/catch YOKTUR (`Deno.serve(async (req) => corsUygula(await
// handleRequest(req), req));` — fırlarsa `corsUygula` HİÇ koşmaz, yanıt CORS
// başlıksız ham 500 olur) ve `reportError` ithal edilmemiştir; bu yüzden ORADA
// çağrı YEREL bir try/catch ile sarılır (Task 6 Step 3c).
export async function resolveRole(userClient: SupabaseClient, organizationId: string): Promise<RolBaglami> {
  const { data, error } = await userClient.rpc('ef_rol_baglami', { p_org: organizationId });
  if (error) throw error;

  const satir = data as { role?: string | null; kaynak?: string | null; salt_okuma?: boolean } | null;
  const kaynak = satir?.kaynak;
  return {
    role: rolNormalize(satir?.role),
    kaynak: kaynak === 'uyelik' || kaynak === 'destek' ? kaynak : null,
    saltOkuma: satir?.salt_okuma === true,
  };
}
```

- [ ] **Step 6b: `_shared/roller.ts` — `rolGecerli` tip-koruyucusuna çevrilir**

`RolBaglami.role` artık `Role | null` olduğundan, `rolGecerli` `boolean`
döndürdüğü sürece TypeScript `if (!rolGecerli(baglam.role, …)) return …;`
satırından SONRA `baglam.role`'ü daraltamaz ve `manage-bulletin-photos`'un
`assertBulletinAccess(…, role: string, …)` çağrısı cast İSTER. Dönüş tipini
tip-koruyucusuna çevirmek bunu çözer; **çalışma zamanı gövdesi HARFİYEN AYNI
kalır** (yalnız imza satırı değişir), bu yüzden 16 çağrı noktasının hiçbirinin
davranışı değişmez ve `apps/web/tests/shared/roller-bekci.test.ts` (yalnız
`ROL_KUMELERI`'ni ithal eder) etkilenmez.

eski:

```ts
export function rolGecerli(rol: string | null | undefined, kume: readonly string[]): boolean {
  return typeof rol === 'string' && kume.includes(rol);
}
```

yeni:

```ts
// G38 — dönüş tipi `rol is string` TİP KORUYUCUSUDUR (gövde DEĞİŞMEDİ):
// `RolBaglami.role` `Role | null` olduğundan, çağıranların reddi geçtikten
// SONRA `baglam.role`'ü `Role` olarak daraltabilmesi gerekir; aksi hâlde
// `role as string` cast'leri geri gelir (manage-bulletin-photos'un üç çağrısı).
export function rolGecerli(rol: string | null | undefined, kume: readonly string[]): rol is string {
  return typeof rol === 'string' && kume.includes(rol);
}
```

- [ ] **Step 7: `manage-child-documents/index.ts`**

7a. Import bloğu — satır 50 (`import { ROL_KUMELERI } from '../_shared/roller.ts';`)
ile satır 51 (`import { corsUygula } from '../_shared/cors.ts';`) ARASINA ekle:

```ts
import { resolveRole } from '../_shared/rol.ts';
import { abonelikKapisiAtlanirMi, destekKesmeKodu } from '../_shared/rol-mantik.ts';
import { DESTEK_HATA_KODLARI } from '../_shared/hata-kodlari.ts';
```

7b. `ERROR_STATUS` — eski:

```ts
const ERROR_STATUS: Record<string, number> = {
  yetkisiz: 401,
  gecersiz_girdi: 400,
  abonelik_yok: 402,
  nesne_bulunamadi: 404,
};
```

yeni:

```ts
const ERROR_STATUS: Record<string, number> = {
  yetkisiz: 401,
  gecersiz_girdi: 400,
  abonelik_yok: 402,
  nesne_bulunamadi: 404,
  // G38 — BİÇİMSEL tekdüzelik: bu EF'te DB hata mesajını koda çeviren bir yol
  // YOKTUR (`ERROR_STATUS` yalnız literal kodlu `err()` çağrılarından okunur),
  // yayılım bugün İNERTTİR; "ERROR_STATUS taşıyan her EF aynı iki literali
  // tanır" kuralı istisnasız olsun diye yazılır (_shared/hata-kodlari.ts).
  // Kesme zaten doğrudan `json(403, { error: kes })` ile yazılır.
  ...DESTEK_HATA_KODLARI,
};
```

7c. Yerel `resolveRole` (satır 223-233) TAMAMEN SİLİNİR — eski:

```ts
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
```

yeni: (blok kaldırılır; yerine hiçbir şey yazılmaz — `_shared/rol.ts` ithal edildi)

7d. `authorize` — eski:

```ts
async function authorize(
  userClient: SupabaseClient,
  organizationId: string,
  childId: string,
  userId: string,
  allowedRoles: readonly string[],
): Promise<boolean> {
  const role = await resolveRole(userClient, organizationId, userId);
  if (!role || !allowedRoles.includes(role)) return false;
  return canAccessChild(userClient, organizationId, childId);
}
```

yeni:

```ts
// G38 — dönüş tipi `RolBaglami | null` oldu (null = yetkisiz): çağıranların
// kesme/abonelik kararı için bağlama İHTİYACI var, ikinci bir round-trip
// açılmaz. `userId` parametresi DÜŞTÜ (ef_rol_baglami auth.uid() kullanır).
async function authorize(
  userClient: SupabaseClient,
  organizationId: string,
  childId: string,
  allowedRoles: readonly string[],
): Promise<RolBaglami | null> {
  const baglam = await resolveRole(userClient, organizationId);
  if (!baglam.role || !allowedRoles.includes(baglam.role)) return null;
  if (!(await canAccessChild(userClient, organizationId, childId))) return null;
  return baglam;
}
```

`RolBaglami` tipi için import bloğuna (7a'daki üç satırın ARDINA) ek satır:

```ts
import type { RolBaglami } from '../_shared/rol-mantik.ts';
```

7e. `handleRequestUpload` — eski:

```ts
  // ── Kapı 1a: rol (geniş, scope'a göre izinli küme) ─────────────────────
  const allowedRoles: readonly string[] = scope === 'child-document' ? ROL_KUMELERI.personel : ['parent'];
  const role = await resolveRole(userClient, organizationId, user.id);
  if (!role || !allowedRoles.includes(role)) return err('yetkisiz');

  // ── Kapı 2: abonelik ────────────────────────────────────────────────
  if (!(await hasActiveSubscription(userClient, organizationId))) return err('abonelik_yok');
```

yeni:

```ts
  // ── Kapı 1a: rol (geniş, scope'a göre izinli küme) ─────────────────────
  const allowedRoles: readonly string[] = scope === 'child-document' ? ROL_KUMELERI.personel : ['parent'];
  const baglam = await resolveRole(userClient, organizationId);
  if (!baglam.role || !allowedRoles.includes(baglam.role)) return err('yetkisiz');

  // ── Kapı 1b: destek oturumu salt-okuma kesmesi (G38 spec §5) ──────────
  const kes = destekKesmeKodu(baglam, 'request-upload');
  if (kes) return json(403, { error: kes });

  // ── Kapı 2: abonelik (destek oturumunda ATLANIR — süresi dolmuş okulda
  //    destek erişimi abonelik_yok almamalı) ───────────────────────────
  if (!abonelikKapisiAtlanirMi(baglam) && !(await hasActiveSubscription(userClient, organizationId))) {
    return err('abonelik_yok');
  }
```

7f. `handleFinalize` — eski:

```ts
  const allowedRoles: readonly string[] = parsed.scope === 'child-document' ? ROL_KUMELERI.personel : ['parent'];
  if (!(await authorize(userClient, parsed.organizationId, parsed.childId, user.id, allowedRoles))) {
    return err('yetkisiz');
  }
  if (!(await hasActiveSubscription(userClient, parsed.organizationId))) return err('abonelik_yok');
```

yeni:

```ts
  const allowedRoles: readonly string[] = parsed.scope === 'child-document' ? ROL_KUMELERI.personel : ['parent'];
  const baglam = await authorize(userClient, parsed.organizationId, parsed.childId, allowedRoles);
  if (!baglam) {
    return err('yetkisiz');
  }
  const kes = destekKesmeKodu(baglam, 'finalize');
  if (kes) return json(403, { error: kes });
  if (!abonelikKapisiAtlanirMi(baglam) && !(await hasActiveSubscription(userClient, parsed.organizationId))) {
    return err('abonelik_yok');
  }
```

7g. `handleSignView` — eski (satır 433-442):

```ts
  const user = await requireUser(userClient);
  if (!user) return err('yetkisiz');

  // children/… → yalnız personel (owner/admin/teacher-of-child). absence-
  // notices/… → personel + veli (dosya başı notu: bu EF'in veri modelinde
  // "yükleyen veli" ile "çocuğun herhangi bir velisi" AYRIŞTIRILAMAZ).
  const allowedRoles: readonly string[] = parsed.scope === 'child-document' ? ROL_KUMELERI.personel : [...ROL_KUMELERI.personel, 'parent'];
  if (!(await authorize(userClient, parsed.organizationId, parsed.childId, user.id, allowedRoles))) {
    return err('yetkisiz');
  }
```

yeni:

```ts
  // G38 — `user` değişkeni burada ARTIK kullanılmıyor (authorize userId
  // almıyor); kimlik kapısı aynen duruyor.
  if (!(await requireUser(userClient))) return err('yetkisiz');

  // children/… → yalnız personel (owner/admin/teacher-of-child). absence-
  // notices/… → personel + veli (dosya başı notu: bu EF'in veri modelinde
  // "yükleyen veli" ile "çocuğun herhangi bir velisi" AYRIŞTIRILAMAZ).
  const allowedRoles: readonly string[] = parsed.scope === 'child-document' ? ROL_KUMELERI.personel : [...ROL_KUMELERI.personel, 'parent'];
  const baglam = await authorize(userClient, parsed.organizationId, parsed.childId, allowedRoles);
  if (!baglam) {
    return err('yetkisiz');
  }
  // Allow-list: 'sign-view' salt-okuma oturumunda GEÇER — kural burada
  // YAZILI, DESTEK_OKUMA_AKSIYONLARI daralırsa bu yol da kendiliğinden kesilir.
  const kes = destekKesmeKodu(baglam, 'sign-view');
  if (kes) return json(403, { error: kes });
```

7h. `handleDelete` — eski:

```ts
  const allowedRoles: readonly string[] = parsed.scope === 'child-document' ? ROL_KUMELERI.personel : ROL_KUMELERI.adminler;
  if (!(await authorize(userClient, parsed.organizationId, parsed.childId, user.id, allowedRoles))) {
    return err('yetkisiz');
  }
  if (!(await hasActiveSubscription(userClient, parsed.organizationId))) return err('abonelik_yok');
```

yeni:

```ts
  const allowedRoles: readonly string[] = parsed.scope === 'child-document' ? ROL_KUMELERI.personel : ROL_KUMELERI.adminler;
  const baglam = await authorize(userClient, parsed.organizationId, parsed.childId, allowedRoles);
  if (!baglam) {
    return err('yetkisiz');
  }
  // Dispatch'te adlandırılmamış fall-through — kesme BURADA yazılır.
  const kes = destekKesmeKodu(baglam, 'delete');
  if (kes) return json(403, { error: kes });
  if (!abonelikKapisiAtlanirMi(baglam) && !(await hasActiveSubscription(userClient, parsed.organizationId))) {
    return err('abonelik_yok');
  }
```

- [ ] **Step 8: `manage-driver-documents/index.ts`**

8a. Import — satır 47 (`roller.ts`) ile 48 (`cors.ts`) ARASINA:

```ts
import { resolveRole } from '../_shared/rol.ts';
import { abonelikKapisiAtlanirMi, destekKesmeKodu } from '../_shared/rol-mantik.ts';
import type { RolBaglami } from '../_shared/rol-mantik.ts';
import { DESTEK_HATA_KODLARI } from '../_shared/hata-kodlari.ts';
```

8b. `ERROR_STATUS` (satır 64-69) — eski:

```ts
const ERROR_STATUS: Record<string, number> = {
  yetkisiz: 401,
  gecersiz_girdi: 400,
  abonelik_yok: 402,
  nesne_bulunamadi: 404,
};
```

yeni:

```ts
const ERROR_STATUS: Record<string, number> = {
  yetkisiz: 401,
  gecersiz_girdi: 400,
  abonelik_yok: 402,
  nesne_bulunamadi: 404,
  // G38 — BİÇİMSEL tekdüzelik: bu EF'te DB hata mesajını koda çeviren bir yol
  // YOKTUR (`ERROR_STATUS` yalnız literal kodlu `err()` çağrılarından okunur),
  // yayılım bugün İNERTTİR; "ERROR_STATUS taşıyan her EF aynı iki literali
  // tanır" kuralı istisnasız olsun diye yazılır (_shared/hata-kodlari.ts).
  ...DESTEK_HATA_KODLARI,
};
```

8c. Yerel `resolveRole` (satır 231-241, `manage-child-documents`'ınkiyle BİREBİR aynı
gövde) TAMAMEN SİLİNİR — eski:

```ts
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
```

yeni: (blok kaldırılır)

8d. `authorize` — eski:

```ts
async function authorize(
  userClient: SupabaseClient,
  organizationId: string,
  driverId: string,
  userId: string,
  allowedRoles: readonly string[],
): Promise<boolean> {
  const role = await resolveRole(userClient, organizationId, userId);
  if (!role || !allowedRoles.includes(role)) return false;
  return canAccessDriver(userClient, organizationId, driverId);
}
```

yeni:

```ts
// G38 — dönüş `RolBaglami | null` (null = yetkisiz); `userId` DÜŞTÜ.
async function authorize(
  userClient: SupabaseClient,
  organizationId: string,
  driverId: string,
  allowedRoles: readonly string[],
): Promise<RolBaglami | null> {
  const baglam = await resolveRole(userClient, organizationId);
  if (!baglam.role || !allowedRoles.includes(baglam.role)) return null;
  if (!(await canAccessDriver(userClient, organizationId, driverId))) return null;
  return baglam;
}
```

8e. `handleRequestUpload` (satır 305-310) — eski:

```ts
  const allowedRoles: readonly string[] = ROL_KUMELERI.adminler;
  const role = await resolveRole(userClient, organizationId, user.id);
  if (!role || !allowedRoles.includes(role)) return err('yetkisiz');

  // ── Kapı 2: abonelik ────────────────────────────────────────────────
  if (!(await hasActiveSubscription(userClient, organizationId))) return err('abonelik_yok');
```

yeni:

```ts
  const allowedRoles: readonly string[] = ROL_KUMELERI.adminler;
  const baglam = await resolveRole(userClient, organizationId);
  if (!baglam.role || !allowedRoles.includes(baglam.role)) return err('yetkisiz');

  // ── Kapı 1b: destek oturumu salt-okuma kesmesi (G38 spec §5) ──────────
  const kes = destekKesmeKodu(baglam, 'request-upload');
  if (kes) return json(403, { error: kes });

  // ── Kapı 2: abonelik (destek oturumunda ATLANIR) ─────────────────────
  if (!abonelikKapisiAtlanirMi(baglam) && !(await hasActiveSubscription(userClient, organizationId))) {
    return err('abonelik_yok');
  }
```

8f. `handleFinalize` (satır 364-367) — eski:

```ts
  if (!(await authorize(userClient, parsed.organizationId, parsed.driverId, user.id, ROL_KUMELERI.adminler))) {
    return err('yetkisiz');
  }
  if (!(await hasActiveSubscription(userClient, parsed.organizationId))) return err('abonelik_yok');
```

yeni:

```ts
  const baglam = await authorize(userClient, parsed.organizationId, parsed.driverId, ROL_KUMELERI.adminler);
  if (!baglam) {
    return err('yetkisiz');
  }
  const kes = destekKesmeKodu(baglam, 'finalize');
  if (kes) return json(403, { error: kes });
  if (!abonelikKapisiAtlanirMi(baglam) && !(await hasActiveSubscription(userClient, parsed.organizationId))) {
    return err('abonelik_yok');
  }
```

8g. `handleSignView` (satır 471-477) — eski (474'teki YETKİ MATRİSİ yorumu bu
dosyaya ÖZGÜDÜR; kardeş `manage-guardian-documents:447-452`'de YOKTUR —
birebir metin eşleşmesi için iki blokta da AYNEN taşınır):

```ts
  const user = await requireUser(userClient);
  if (!user) return err('yetkisiz');

  // Her iki scope de AYNI rol kümesi (dosya başı YETKİ MATRİSİ notu).
  if (!(await authorize(userClient, parsed.organizationId, parsed.driverId, user.id, ROL_KUMELERI.adminler))) {
    return err('yetkisiz');
  }
```

yeni:

```ts
  // G38 — `user` bu handler'da ARTIK kullanılmıyor; kimlik kapısı duruyor.
  if (!(await requireUser(userClient))) return err('yetkisiz');

  // Her iki scope de AYNI rol kümesi (dosya başı YETKİ MATRİSİ notu).
  const baglam = await authorize(userClient, parsed.organizationId, parsed.driverId, ROL_KUMELERI.adminler);
  if (!baglam) {
    return err('yetkisiz');
  }
  // Allow-list: 'sign-view' salt-okuma oturumunda GEÇER.
  const kes = destekKesmeKodu(baglam, 'sign-view');
  if (kes) return json(403, { error: kes });
```

8h. `handleDelete` (satır 498-501) — eski:

```ts
  if (!(await authorize(userClient, parsed.organizationId, parsed.driverId, user.id, ROL_KUMELERI.adminler))) {
    return err('yetkisiz');
  }
  if (!(await hasActiveSubscription(userClient, parsed.organizationId))) return err('abonelik_yok');
```

yeni:

```ts
  const baglam = await authorize(userClient, parsed.organizationId, parsed.driverId, ROL_KUMELERI.adminler);
  if (!baglam) {
    return err('yetkisiz');
  }
  // Dispatch'te adlandırılmamış fall-through — kesme BURADA yazılır.
  const kes = destekKesmeKodu(baglam, 'delete');
  if (kes) return json(403, { error: kes });
  if (!abonelikKapisiAtlanirMi(baglam) && !(await hasActiveSubscription(userClient, parsed.organizationId))) {
    return err('abonelik_yok');
  }
```

- [ ] **Step 9: `manage-guardian-documents/index.ts`**

9a. Import — satır 58 (`roller.ts`) ile 59 (`cors.ts`) ARASINA:

```ts
import { resolveRole } from '../_shared/rol.ts';
import { abonelikKapisiAtlanirMi, destekKesmeKodu } from '../_shared/rol-mantik.ts';
import type { RolBaglami } from '../_shared/rol-mantik.ts';
import { DESTEK_HATA_KODLARI } from '../_shared/hata-kodlari.ts';
```

9b. `ERROR_STATUS` (satır 76-81) — eski:

```ts
const ERROR_STATUS: Record<string, number> = {
  yetkisiz: 401,
  gecersiz_girdi: 400,
  abonelik_yok: 402,
  nesne_bulunamadi: 404,
};
```

yeni:

```ts
const ERROR_STATUS: Record<string, number> = {
  yetkisiz: 401,
  gecersiz_girdi: 400,
  abonelik_yok: 402,
  nesne_bulunamadi: 404,
  // G38 — BİÇİMSEL tekdüzelik: bu EF'te DB hata mesajını koda çeviren bir yol
  // YOKTUR (`ERROR_STATUS` yalnız literal kodlu `err()` çağrılarından okunur),
  // yayılım bugün İNERTTİR; "ERROR_STATUS taşıyan her EF aynı iki literali
  // tanır" kuralı istisnasız olsun diye yazılır (_shared/hata-kodlari.ts).
  ...DESTEK_HATA_KODLARI,
};
```

9c. Yerel `resolveRole` (satır 208-218) TAMAMEN SİLİNİR — eski:

```ts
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
```

yeni: (blok kaldırılır)

9d. `authorize` — eski:

```ts
async function authorize(
  userClient: SupabaseClient,
  organizationId: string,
  childGuardianId: string,
  userId: string,
  allowedRoles: readonly string[],
): Promise<boolean> {
  const role = await resolveRole(userClient, organizationId, userId);
  if (!role || !allowedRoles.includes(role)) return false;
  return canAccessChildGuardian(userClient, organizationId, childGuardianId);
}
```

yeni:

```ts
// G38 — dönüş `RolBaglami | null` (null = yetkisiz); `userId` DÜŞTÜ.
async function authorize(
  userClient: SupabaseClient,
  organizationId: string,
  childGuardianId: string,
  allowedRoles: readonly string[],
): Promise<RolBaglami | null> {
  const baglam = await resolveRole(userClient, organizationId);
  if (!baglam.role || !allowedRoles.includes(baglam.role)) return null;
  if (!(await canAccessChildGuardian(userClient, organizationId, childGuardianId))) return null;
  return baglam;
}
```

9e. `handleRequestUpload` (satır 291-296) — eski:

```ts
  const allowedRoles: readonly string[] = ROL_KUMELERI.adminler;
  const role = await resolveRole(userClient, organizationId, user.id);
  if (!role || !allowedRoles.includes(role)) return err('yetkisiz');

  // ── Kapı 2: abonelik ────────────────────────────────────────────────
  if (!(await hasActiveSubscription(userClient, organizationId))) return err('abonelik_yok');
```

yeni:

```ts
  const allowedRoles: readonly string[] = ROL_KUMELERI.adminler;
  const baglam = await resolveRole(userClient, organizationId);
  if (!baglam.role || !allowedRoles.includes(baglam.role)) return err('yetkisiz');

  // ── Kapı 1b: destek oturumu salt-okuma kesmesi (G38 spec §5) ──────────
  const kes = destekKesmeKodu(baglam, 'request-upload');
  if (kes) return json(403, { error: kes });

  // ── Kapı 2: abonelik (destek oturumunda ATLANIR) ─────────────────────
  if (!abonelikKapisiAtlanirMi(baglam) && !(await hasActiveSubscription(userClient, organizationId))) {
    return err('abonelik_yok');
  }
```

9f. `handleFinalize` (satır 342-345) — eski:

```ts
  if (!(await authorize(userClient, parsed.organizationId, parsed.childGuardianId, user.id, ROL_KUMELERI.adminler))) {
    return err('yetkisiz');
  }
  if (!(await hasActiveSubscription(userClient, parsed.organizationId))) return err('abonelik_yok');
```

yeni:

```ts
  const baglam = await authorize(userClient, parsed.organizationId, parsed.childGuardianId, ROL_KUMELERI.adminler);
  if (!baglam) {
    return err('yetkisiz');
  }
  const kes = destekKesmeKodu(baglam, 'finalize');
  if (kes) return json(403, { error: kes });
  if (!abonelikKapisiAtlanirMi(baglam) && !(await hasActiveSubscription(userClient, parsed.organizationId))) {
    return err('abonelik_yok');
  }
```

9g. `handleSignView` (satır 447-452) — eski:

```ts
  const user = await requireUser(userClient);
  if (!user) return err('yetkisiz');

  if (!(await authorize(userClient, parsed.organizationId, parsed.childGuardianId, user.id, ROL_KUMELERI.adminler))) {
    return err('yetkisiz');
  }
```

yeni:

```ts
  // G38 — `user` bu handler'da ARTIK kullanılmıyor; kimlik kapısı duruyor.
  if (!(await requireUser(userClient))) return err('yetkisiz');

  const baglam = await authorize(userClient, parsed.organizationId, parsed.childGuardianId, ROL_KUMELERI.adminler);
  if (!baglam) {
    return err('yetkisiz');
  }
  // Allow-list: 'sign-view' salt-okuma oturumunda GEÇER.
  const kes = destekKesmeKodu(baglam, 'sign-view');
  if (kes) return json(403, { error: kes });
```

9h. `handleDelete` (satır 473-476) — eski:

```ts
  if (!(await authorize(userClient, parsed.organizationId, parsed.childGuardianId, user.id, ROL_KUMELERI.adminler))) {
    return err('yetkisiz');
  }
  if (!(await hasActiveSubscription(userClient, parsed.organizationId))) return err('abonelik_yok');
```

yeni:

```ts
  const baglam = await authorize(userClient, parsed.organizationId, parsed.childGuardianId, ROL_KUMELERI.adminler);
  if (!baglam) {
    return err('yetkisiz');
  }
  // Dispatch'te adlandırılmamış fall-through — kesme BURADA yazılır.
  const kes = destekKesmeKodu(baglam, 'delete');
  if (kes) return json(403, { error: kes });
  if (!abonelikKapisiAtlanirMi(baglam) && !(await hasActiveSubscription(userClient, parsed.organizationId))) {
    return err('abonelik_yok');
  }
```

- [ ] **Step 10: `manage-media/index.ts`**

10a. Import — satır 46 (`roller.ts`) ile 47 (`cors.ts`) ARASINA:

```ts
import { resolveRole } from '../_shared/rol.ts';
import { abonelikKapisiAtlanirMi, destekKesmeKodu } from '../_shared/rol-mantik.ts';
import { DESTEK_HATA_KODLARI } from '../_shared/hata-kodlari.ts';
```

10b. `ERROR_STATUS` (satır 68-77) — eski:

```ts
const ERROR_STATUS: Record<string, number> = {
  yetkisiz: 401,
  gecersiz_girdi: 400,
  abonelik_yok: 402,
  riza_yok: 403,
  beyan_gerekli: 400,
  sinif_bulunamadi: 404,
  nesne_bulunamadi: 404,
  bulunamadi: 404,
};
```

yeni:

```ts
const ERROR_STATUS: Record<string, number> = {
  yetkisiz: 401,
  gecersiz_girdi: 400,
  abonelik_yok: 402,
  riza_yok: 403,
  beyan_gerekli: 400,
  sinif_bulunamadi: 404,
  nesne_bulunamadi: 404,
  bulunamadi: 404,
  // G38 — BİÇİMSEL tekdüzelik: bu EF'te DB hata mesajını koda çeviren bir yol
  // YOKTUR (`ERROR_STATUS` yalnız literal kodlu `err()` çağrılarından okunur),
  // yayılım bugün İNERTTİR; "ERROR_STATUS taşıyan her EF aynı iki literali
  // tanır" kuralı istisnasız olsun diye yazılır (_shared/hata-kodlari.ts).
  ...DESTEK_HATA_KODLARI,
};
```

10c. Yerel `resolveRole` (satır 191-201) TAMAMEN SİLİNİR — eski:

```ts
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
```

yeni: (blok kaldırılır)

10d. `handleRequestUpload` (satır 317-326) — eski:

```ts
  // ── Kapı 1: rol (teacher kendi sınıfı | owner | admin) ────────────────
  const role = await resolveRole(userClient, organizationId, user.id);
  if (!rolGecerli(role, ROL_KUMELERI.personel)) return err('yetkisiz');
  if (!(await classExistsInOrg(userClient, organizationId, classId))) return err('sinif_bulunamadi');
  if (role === 'teacher' && !(await teacherOwnsClass(userClient, organizationId, classId, user.id))) {
    return err('yetkisiz');
  }

  // ── Kapı 2: abonelik ────────────────────────────────────────────────
  if (!(await hasActiveSubscription(userClient, organizationId))) return err('abonelik_yok');
```

yeni:

```ts
  // ── Kapı 1: rol (teacher kendi sınıfı | owner | admin) ────────────────
  const baglam = await resolveRole(userClient, organizationId);
  if (!rolGecerli(baglam.role, ROL_KUMELERI.personel)) return err('yetkisiz');

  // ── Kapı 1b: destek oturumu salt-okuma kesmesi (G38 spec §5) ──────────
  const kes = destekKesmeKodu(baglam, 'request-upload');
  if (kes) return json(403, { error: kes });

  if (!(await classExistsInOrg(userClient, organizationId, classId))) return err('sinif_bulunamadi');
  if (baglam.role === 'teacher' && !(await teacherOwnsClass(userClient, organizationId, classId, user.id))) {
    return err('yetkisiz');
  }

  // ── Kapı 2: abonelik (destek oturumunda ATLANIR) ─────────────────────
  if (!abonelikKapisiAtlanirMi(baglam) && !(await hasActiveSubscription(userClient, organizationId))) {
    return err('abonelik_yok');
  }
```

10e. `handleFinalize` (satır 395-406) — eski:

```ts
  const role = await resolveRole(userClient, organizationId, user.id);
  if (!rolGecerli(role, ROL_KUMELERI.personel)) return err('yetkisiz');

  // Düzeltme turu 1, Important #1 — request-upload'daki AYNI sınıf-sahiplik
  // kapısı burada AÇIKÇA tekrarlanır (önceki taslak yalnız storage_path'in
  // org/class önekine ÖRTÜK güveniyordu).
  if (!(await classExistsInOrg(userClient, organizationId, classId))) return err('sinif_bulunamadi');
  if (role === 'teacher' && !(await teacherOwnsClass(userClient, organizationId, classId, user.id))) {
    return err('yetkisiz');
  }

  if (!(await hasActiveSubscription(userClient, organizationId))) return err('abonelik_yok');
```

yeni:

```ts
  const baglam = await resolveRole(userClient, organizationId);
  if (!rolGecerli(baglam.role, ROL_KUMELERI.personel)) return err('yetkisiz');

  // Kapı 1b: destek oturumu salt-okuma kesmesi (G38 spec §5).
  const kes = destekKesmeKodu(baglam, 'finalize');
  if (kes) return json(403, { error: kes });

  // Düzeltme turu 1, Important #1 — request-upload'daki AYNI sınıf-sahiplik
  // kapısı burada AÇIKÇA tekrarlanır (önceki taslak yalnız storage_path'in
  // org/class önekine ÖRTÜK güveniyordu).
  if (!(await classExistsInOrg(userClient, organizationId, classId))) return err('sinif_bulunamadi');
  if (baglam.role === 'teacher' && !(await teacherOwnsClass(userClient, organizationId, classId, user.id))) {
    return err('yetkisiz');
  }

  if (!abonelikKapisiAtlanirMi(baglam) && !(await hasActiveSubscription(userClient, organizationId))) {
    return err('abonelik_yok');
  }
```

10f. `handleDelete` (satır 513-516) — eski:

```ts
  const role = await resolveRole(userClient, organizationId, user.id);
  if (!rolGecerli(role, ROL_KUMELERI.personel)) return err('yetkisiz');

  if (!(await hasActiveSubscription(userClient, organizationId))) return err('abonelik_yok');
```

yeni:

```ts
  const baglam = await resolveRole(userClient, organizationId);
  if (!rolGecerli(baglam.role, ROL_KUMELERI.personel)) return err('yetkisiz');

  // Dispatch'te adlandırılmamış fall-through — kesme BURADA yazılır.
  const kes = destekKesmeKodu(baglam, 'delete');
  if (kes) return json(403, { error: kes });

  if (!abonelikKapisiAtlanirMi(baglam) && !(await hasActiveSubscription(userClient, organizationId))) {
    return err('abonelik_yok');
  }
```

10g. `handleSignView` (satır 464-478) — DEĞİŞMEZ. Bu handler bugün ne rol okur ne
abonelik kapısı taşır (yetki tamamen `media_items` RLS'indedir) ve `sign-view`
allow-list'tedir; kural gereği YENİ `resolveRole` çağrısı EKLENMEZ. Yalnız
`async function handleSignView(` satırının ÜSTÜNE açıklama yorumu eklenir:

```ts
// G38 — 'sign-view' DESTEK_OKUMA_AKSIYONLARI allow-list'indedir ve bu
// handler rol/abonelik kapısı TAŞIMAZ (yetki media_items RLS'indedir);
// destek oturumu için ayrı bir round-trip AÇILMAZ.
```

- [ ] **Step 11: `manage-bulletin-photos/index.ts`**

11a. Import — satır 87 (`roller.ts`) ile 88 (`cors.ts`) ARASINA:

```ts
import { resolveRole } from '../_shared/rol.ts';
import { abonelikKapisiAtlanirMi, destekKesmeKodu } from '../_shared/rol-mantik.ts';
import { DESTEK_HATA_KODLARI } from '../_shared/hata-kodlari.ts';
```

11b. `ERROR_STATUS` (satır 109-116) — eski:

```ts
const ERROR_STATUS: Record<string, number> = {
  yetkisiz: 401,
  gecersiz_girdi: 400,
  abonelik_yok: 402,
  riza_yok: 403,
  nesne_bulunamadi: 404,
  bulunamadi: 404,
};
```

yeni:

```ts
const ERROR_STATUS: Record<string, number> = {
  yetkisiz: 401,
  gecersiz_girdi: 400,
  abonelik_yok: 402,
  riza_yok: 403,
  nesne_bulunamadi: 404,
  bulunamadi: 404,
  // G38 — BİÇİMSEL tekdüzelik: bu EF'te DB hata mesajını koda çeviren bir yol
  // YOKTUR (`ERROR_STATUS` yalnız literal kodlu `err()` çağrılarından okunur),
  // yayılım bugün İNERTTİR; "ERROR_STATUS taşıyan her EF aynı iki literali
  // tanır" kuralı istisnasız olsun diye yazılır (_shared/hata-kodlari.ts).
  ...DESTEK_HATA_KODLARI,
};
```

11c. Yerel `resolveRole` (satır 237-247) TAMAMEN SİLİNİR — eski:

```ts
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
```

yeni: (blok kaldırılır)

11d. `handleRequestUpload` (satır 429-441) — eski:

```ts
  // ── Kapı 1: rol → sınıf-sahipliği (manage-media:315-341 sırası AYNEN) ──
  const role = await resolveRole(userClient, organizationId, user.id);
  if (!rolGecerli(role, ROL_KUMELERI.personel)) return err('yetkisiz');

  const bulletin = await loadBulletin(userClient, organizationId, bulletinId);
  if (!bulletin) return err('nesne_bulunamadi'); // sapma 3: satırsız yükleme anlamsız, token ÜRETİLMEZ.

  if (!(await assertBulletinAccess(userClient, organizationId, bulletin, role as string, user.id))) {
    return err('yetkisiz');
  }

  // ── Kapı 2: abonelik ────────────────────────────────────────────────
  if (!(await hasActiveSubscription(userClient, organizationId))) return err('abonelik_yok');
```

yeni:

```ts
  // ── Kapı 1: rol → sınıf-sahipliği (manage-media:315-341 sırası AYNEN) ──
  const baglam = await resolveRole(userClient, organizationId);
  if (!rolGecerli(baglam.role, ROL_KUMELERI.personel)) return err('yetkisiz');

  // ── Kapı 1b: destek oturumu salt-okuma kesmesi (G38 spec §5) ──────────
  const kes = destekKesmeKodu(baglam, 'request-upload');
  if (kes) return json(403, { error: kes });

  const bulletin = await loadBulletin(userClient, organizationId, bulletinId);
  if (!bulletin) return err('nesne_bulunamadi'); // sapma 3: satırsız yükleme anlamsız, token ÜRETİLMEZ.

  if (!(await assertBulletinAccess(userClient, organizationId, bulletin, baglam.role, user.id))) {
    return err('yetkisiz');
  }

  // ── Kapı 2: abonelik (destek oturumunda ATLANIR) ─────────────────────
  if (!abonelikKapisiAtlanirMi(baglam) && !(await hasActiveSubscription(userClient, organizationId))) {
    return err('abonelik_yok');
  }
```

> **`as string` cast'i DÜŞTÜ (11d/11e/11f'in üçünde de):** eski satır
> `assertBulletinAccess(…, role as string, …)` idi çünkü `role` `string | null`
> tipindeydi ve `rolGecerli` `boolean` döndürüyordu (daraltma yok). G38'den
> sonra `baglam.role` `Role | null`, `rolGecerli` ise tip-koruyucusudur
> (Step 6b) — reddi geçen satırdan SONRA `baglam.role` `Role`'dür ve
> `assertBulletinAccess`'in `role: string` parametresine cast'siz geçer.
> `assertBulletinAccess` imzası DEĞİŞMEZ.

11e. `handleFinalize` (satır 482-495) — eski:

```ts
  const role = await resolveRole(userClient, parsed.organizationId, user.id);
  if (!rolGecerli(role, ROL_KUMELERI.personel)) return err('yetkisiz');

  const bulletin = await loadBulletin(userClient, parsed.organizationId, parsed.bulletinId);
  if (!bulletin) {
    // Sapma 3: hedef bülten satırı GERÇEKTEN yok — nesne best-effort
    // silinir, `nesne_bulunamadi` döner, audit YAZILMAZ.
    await serviceClient.storage.from(BUCKET).remove([path]);
    return err('nesne_bulunamadi');
  }
  if (!(await assertBulletinAccess(userClient, parsed.organizationId, bulletin, role as string, user.id))) {
    return err('yetkisiz');
  }
  if (!(await hasActiveSubscription(userClient, parsed.organizationId))) return err('abonelik_yok');
```

yeni:

```ts
  const baglam = await resolveRole(userClient, parsed.organizationId);
  if (!rolGecerli(baglam.role, ROL_KUMELERI.personel)) return err('yetkisiz');

  // Kapı 1b: destek oturumu salt-okuma kesmesi (G38 spec §5). Nesne
  // temizliği YAPILMAZ — yetim nesne yolu mevcut dallarınkiyle aynı kalır.
  const kes = destekKesmeKodu(baglam, 'finalize');
  if (kes) return json(403, { error: kes });

  const bulletin = await loadBulletin(userClient, parsed.organizationId, parsed.bulletinId);
  if (!bulletin) {
    // Sapma 3: hedef bülten satırı GERÇEKTEN yok — nesne best-effort
    // silinir, `nesne_bulunamadi` döner, audit YAZILMAZ.
    await serviceClient.storage.from(BUCKET).remove([path]);
    return err('nesne_bulunamadi');
  }
  if (!(await assertBulletinAccess(userClient, parsed.organizationId, bulletin, baglam.role, user.id))) {
    return err('yetkisiz');
  }
  if (!abonelikKapisiAtlanirMi(baglam) && !(await hasActiveSubscription(userClient, parsed.organizationId))) {
    return err('abonelik_yok');
  }
```

11f. `handleDelete` (satır 609-633) — eski:

```ts
  const role = await resolveRole(userClient, organizationId, user.id);
  if (!rolGecerli(role, ROL_KUMELERI.personel)) return err('yetkisiz');
```

yeni:

```ts
  const baglam = await resolveRole(userClient, organizationId);
  if (!rolGecerli(baglam.role, ROL_KUMELERI.personel)) return err('yetkisiz');

  // Dispatch'te adlandırılmamış fall-through — kesme BURADA yazılır.
  const kes = destekKesmeKodu(baglam, 'delete');
  if (kes) return json(403, { error: kes });
```

Aynı handler'da — eski:

```ts
  if (!(await assertBulletinAccess(userClient, organizationId, bulletin, role as string, user.id))) {
    return err('yetkisiz');
  }

  if (!(await hasActiveSubscription(userClient, organizationId))) return err('abonelik_yok');
```

yeni:

```ts
  if (!(await assertBulletinAccess(userClient, organizationId, bulletin, baglam.role, user.id))) {
    return err('yetkisiz');
  }

  if (!abonelikKapisiAtlanirMi(baglam) && !(await hasActiveSubscription(userClient, organizationId))) {
    return err('abonelik_yok');
  }
```

11g. `handleSignView` (satır 550-) — DEĞİŞMEZ (rol/abonelik kapısı yok, allow-list'te).
`async function handleSignView(` satırının ÜSTÜNE açıklama yorumu:

```ts
// G38 — 'sign-view' DESTEK_OKUMA_AKSIYONLARI allow-list'indedir ve bu
// handler rol/abonelik kapısı TAŞIMAZ; destek oturumu için ayrı bir
// round-trip AÇILMAZ.
```

- [ ] **Step 12: `manage-payment-receipts/index.ts`**

12a. Import — satır 27 (`roller.ts`) satırının ARDINA:

```ts
import { resolveRole } from '../_shared/rol.ts';
import { destekKesmeKodu } from '../_shared/rol-mantik.ts';
import { DESTEK_HATA_KODLARI } from '../_shared/hata-kodlari.ts';
```

12b. `ERROR_STATUS` (satır 44-52) — eski:

```ts
const ERROR_STATUS: Record<string, number> = {
  yetkisiz: 401,
  gecersiz_girdi: 400,
  abonelik_yok: 402,
  ozellik_yok: 402,
  gecersiz_durum: 409,
  nesne_bulunamadi: 404,
  hiz_siniri: 429,
};
```

yeni:

```ts
const ERROR_STATUS: Record<string, number> = {
  yetkisiz: 401,
  gecersiz_girdi: 400,
  abonelik_yok: 402,
  ozellik_yok: 402,
  gecersiz_durum: 409,
  nesne_bulunamadi: 404,
  hiz_siniri: 429,
  // G38 — `errorResponse`'un (satır 377-380) trigger istisnasını 403 olarak
  // taşıması için (_shared/hata-kodlari.ts). Alt-dize çakışması YOK.
  ...DESTEK_HATA_KODLARI,
};
```

12c. Yerel `resolveRole` (satır 163-173) TAMAMEN SİLİNİR — eski:

```ts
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
```

yeni: (blok kaldırılır)

12d. `handleRequestUpload` — bu handler bugün rol OKUMAZ (yetki `invoices` RLS'inde) ve
abonelik kapısı TAŞIMAZ; yazma sınıfı olduğu için kesme kuralı gereği YENİ bir
`resolveRole` çağrısı eklenir. Eski (satır 184-191):

```ts
  const user = await requireUser(userClient);
  if (!user) return err('yetkisiz');

  // Oran sınırlama (_shared/rate-limit.ts, manage-staff/index.ts İLE AYNI
  // kalıp) — dekont yükleme/finalize AYNI paylaşımlı bütçeyi (kullanıcı
  // başına saatte 20 deneme) tüketir; imzalı-URL üretimi de storage/servis
  // kaynağı harcadığından finalize'dan AYRI, ama AYNI anahtarla sınırlanır.
  await assertRate(serviceClient, `receipt-upload:${user.id}`, 20, 3600);
```

yeni:

```ts
  const user = await requireUser(userClient);
  if (!user) return err('yetkisiz');

  // G38 — destek oturumu salt-okuma kesmesi (spec §5). Bu handler bugün rol
  // OKUMAZ (yetki invoices RLS'indedir); kesme fail-closed olduğundan bağlam
  // BURADA çözülür. Karar YETKİ kapısı DEĞİLDİR — `baglam.role` kullanılmaz.
  const baglam = await resolveRole(userClient, organizationId);
  const kes = destekKesmeKodu(baglam, 'request-upload');
  if (kes) return json(403, { error: kes });

  // Oran sınırlama (_shared/rate-limit.ts, manage-staff/index.ts İLE AYNI
  // kalıp) — dekont yükleme/finalize AYNI paylaşımlı bütçeyi (kullanıcı
  // başına saatte 20 deneme) tüketir; imzalı-URL üretimi de storage/servis
  // kaynağı harcadığından finalize'dan AYRI, ama AYNI anahtarla sınırlanır.
  await assertRate(serviceClient, `receipt-upload:${user.id}`, 20, 3600);
```

12e. `handleFinalize` — eski (satır 226-230):

```ts
  const user = await requireUser(userClient);
  if (!user) return err('yetkisiz');

  // Oran sınırlama — request-upload İLE AYNI paylaşımlı bütçe/anahtar.
  await assertRate(serviceClient, `receipt-upload:${user.id}`, 20, 3600);
```

yeni:

```ts
  const user = await requireUser(userClient);
  if (!user) return err('yetkisiz');

  // G38 — destek oturumu salt-okuma kesmesi (spec §5); org `parsed`'tan.
  const baglam = await resolveRole(userClient, parsed.organizationId);
  const kes = destekKesmeKodu(baglam, 'finalize');
  if (kes) return json(403, { error: kes });

  // Oran sınırlama — request-upload İLE AYNI paylaşımlı bütçe/anahtar.
  await assertRate(serviceClient, `receipt-upload:${user.id}`, 20, 3600);
```

> `parsed` alanı `parsePath(body.path)` dönüşüdür ve `organizationId` taşır
> (satır 222-223'te çözülür). Uygulayan, `parsed.organizationId` alan adını
> `parsePath` tanımından DOĞRULAR; farklıysa aynı anlamdaki alanı kullanır ve
> raporunda bildirir.

12f. `handleDelete` (satır 354-357) — eski:

```ts
  const role = await resolveRole(userClient, typedReceipt.organization_id, user.id);
  const isOwnerOrAdmin = rolGecerli(role, ROL_KUMELERI.adminler);
  const isUploader = typedReceipt.submitted_by === user.id;
  if (!isOwnerOrAdmin && !isUploader) return err('yetkisiz');
```

yeni:

```ts
  const baglam = await resolveRole(userClient, typedReceipt.organization_id);
  // Dispatch'te adlandırılmamış fall-through — kesme BURADA yazılır.
  const kes = destekKesmeKodu(baglam, 'delete');
  if (kes) return json(403, { error: kes });
  const isOwnerOrAdmin = rolGecerli(baglam.role, ROL_KUMELERI.adminler);
  const isUploader = typedReceipt.submitted_by === user.id;
  if (!isOwnerOrAdmin && !isUploader) return err('yetkisiz');
```

12g. `handleSignView` (satır 293-) — DEĞİŞMEZ (rol/abonelik kapısı yok, allow-list'te).
`async function handleSignView(` satırının ÜSTÜNE açıklama yorumu:

```ts
// G38 — 'sign-view' DESTEK_OKUMA_AKSIYONLARI allow-list'indedir ve bu
// handler rol/abonelik kapısı TAŞIMAZ; destek oturumu için ayrı bir
// round-trip AÇILMAZ.
```

- [ ] **Step 13: `manage-support/index.ts`** (okul dalı — kara liste sınıfı)

13a. Import — satır 36 (`roller.ts`) ile 37 (`cors.ts`) ARASINA:

```ts
import { resolveRole } from '../_shared/rol.ts';
import { DESTEK_HATA_KODLARI } from '../_shared/hata-kodlari.ts';
```

> `destekKesmeKodu` bu dosyada KULLANILMAZ: okul dalı kara liste sınıfıdır
> (her iki modda `destek_oturumu_yasak`), `sign-view` ise allow-list'tedir.

13b. `ERROR_STATUS` (satır 50-58) — eski:

```ts
const ERROR_STATUS: Record<string, number> = {
  yetkisiz: 401,
  gecersiz_girdi: 400,
  // nesne_bulunamadi, 'bulunamadi'nin ALT DİZESİDİR — errorResponse'daki find
  // ilk eşleşeni alır; bu yüzden nesne_bulunamadi 'bulunamadi'DAN ÖNCE tanımlı.
  nesne_bulunamadi: 404,
  bulunamadi: 404,
  gecersiz_durum: 409,
};
```

yeni:

```ts
const ERROR_STATUS: Record<string, number> = {
  yetkisiz: 401,
  gecersiz_girdi: 400,
  // nesne_bulunamadi, 'bulunamadi'nin ALT DİZESİDİR — errorResponse'daki find
  // ilk eşleşeni alır; bu yüzden nesne_bulunamadi 'bulunamadi'DAN ÖNCE tanımlı.
  nesne_bulunamadi: 404,
  bulunamadi: 404,
  gecersiz_durum: 409,
  // G38 — destek oturumu literalleri EN SONA eklenir: yukarıdaki
  // nesne_bulunamadi → bulunamadi sırası BOZULMAZ ve iki yeni literal
  // mevcutlarla alt-dize çakışması TAŞIMAZ (_shared/hata-kodlari.ts).
  ...DESTEK_HATA_KODLARI,
};
```

13c. Yerel `resolveRole` (satır 154-164) TAMAMEN SİLİNİR — eski:

```ts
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
```

yeni: (blok kaldırılır)

13d. `handleRequestUpload` (satır 214-218) — eski:

```ts
  // ── Kapı 1: satır (RLS) → rol (adminler) → durum ──
  const ticket = await loadTicket(userClient, ticketId);
  if (!ticket) return err('bulunamadi');
  const role = await resolveRole(userClient, ticket.organization_id, user.id);
  if (!rolGecerli(role, ROL_KUMELERI.adminler)) return err('yetkisiz');
```

yeni:

```ts
  // ── Kapı 1: satır (RLS) → rol (adminler) → durum ──
  const ticket = await loadTicket(userClient, ticketId);
  if (!ticket) return err('bulunamadi');
  const baglam = await resolveRole(userClient, ticket.organization_id);
  // G38 (spec §5, kara liste sınıfı) — oturumdaki platform admin okul adına
  // EK YÜKLEYEMEZ; HER İKİ modda (salt-okuma ve yazma) kesilir. §4'teki 4
  // okul RPC kapısıyla tutarlıdır (finalize_support_attachment_row
  // service_role olduğundan trigger bu yolu GÖRMEZ).
  if (baglam.kaynak === 'destek') return json(403, { error: 'destek_oturumu_yasak' });
  if (!rolGecerli(baglam.role, ROL_KUMELERI.adminler)) return err('yetkisiz');
```

13e. `handleFinalize` (satır 263-270) — eski:

```ts
  const role = await resolveRole(userClient, ticket.organization_id, user.id);
  if (!rolGecerli(role, ROL_KUMELERI.adminler)) {
    // idempotency kontrolünden ÖNCE çalışır — path ZATEN ticket'ın kayıtlı eki
    // olabilir (resolveRole hata durumunda null döner, bu dala düşülür); o
    // durumda canlı eki SİLME.
    if (ticket.attachment_path !== path) await removeObject(serviceClient, path);
    return err('yetkisiz');
  }
```

yeni:

```ts
  const baglam = await resolveRole(userClient, ticket.organization_id);
  // G38 (spec §5, kara liste sınıfı) — oturumdaki platform admin okul adına
  // ek YÜKLEYEMEZ; HER İKİ modda kesilir. `removeObject` yan etkisi BİLEREK
  // TEKRARLANMAZ: aşağıdaki rol-reddi dalı canlı eki korumak için yazılmıştır,
  // burada nesne oturumdaki admin'in KENDİ yüklediğidir ve `attachment_path`
  // HENÜZ yazılmamıştır (yetim nesne tek yola sınırlı, sonraki request-upload
  // `upsert: true` ile üzerine yazar — dosyanın fix 1 gerekçesi AYNEN).
  if (baglam.kaynak === 'destek') return json(403, { error: 'destek_oturumu_yasak' });
  if (!rolGecerli(baglam.role, ROL_KUMELERI.adminler)) {
    // idempotency kontrolünden ÖNCE çalışır — path ZATEN ticket'ın kayıtlı eki
    // olabilir (rol küme dışıysa bu dala düşülür); o durumda canlı eki SİLME.
    if (ticket.attachment_path !== path) await removeObject(serviceClient, path);
    return err('yetkisiz');
  }
```

> `resolveRole hata durumunda null döner` yorumu, yeni `throw` davranışı
> nedeniyle yukarıdaki gibi düzeltilir (Task 5 başındaki "hata davranışı" notu).

13f. `handleSignView` (satır 331-) — DEĞİŞMEZ. `async function handleSignView(`
satırının ÜSTÜNE açıklama yorumu:

```ts
// G38 — 'sign-view' DESTEK_OKUMA_AKSIYONLARI allow-list'indedir; bu
// handler'ın `isPlatformAdmin` dalı (satır 342) DEĞİŞMEZ — platform admin
// talebin ekini destek oturumu OLMADAN da görüntüleyebilir (mevcut
// davranış), oturumdayken de aynı yoldan görüntüler.
```

- [ ] **Step 14: `manage-attendance-alerts/index.ts`**

14a. Import — satır 75 (`roller.ts`) ile 76 (`rate-limit.ts`) ARASINA:

```ts
import { resolveRole } from '../_shared/rol.ts';
import { abonelikKapisiAtlanirMi, destekKesmeKodu } from '../_shared/rol-mantik.ts';
import { DESTEK_HATA_KODLARI } from '../_shared/hata-kodlari.ts';
```

14b. `ERROR_STATUS` (satır 102-110) — eski:

```ts
const ERROR_STATUS: Record<string, number> = {
  yetkisiz: 401,
  gecersiz_girdi: 400,
  abonelik_yok: 402,
  bulunamadi: 404,
  gecersiz_durum: 409,
  hiz_siniri: 429,
  saglayici_hatasi: 502,
};
```

yeni:

```ts
const ERROR_STATUS: Record<string, number> = {
  yetkisiz: 401,
  gecersiz_girdi: 400,
  abonelik_yok: 402,
  bulunamadi: 404,
  gecersiz_durum: 409,
  hiz_siniri: 429,
  saglayici_hatasi: 502,
  // G38 — BİÇİMSEL tekdüzelik: bu EF'te DB hata mesajını koda çeviren bir yol
  // YOKTUR (`ERROR_STATUS` yalnız literal kodlu `err()` çağrılarından okunur),
  // yayılım bugün İNERTTİR; "ERROR_STATUS taşıyan her EF aynı iki literali
  // tanır" kuralı istisnasız olsun diye yazılır (_shared/hata-kodlari.ts).
  ...DESTEK_HATA_KODLARI,
};
```

14c. Yerel `resolveRole` (satır 167-177) TAMAMEN SİLİNİR — eski:

```ts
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
```

yeni: (blok kaldırılır)

14d. `commonGate` imzası + kapı zinciri — eski (satır 195-211):

```ts
async function commonGate(
  body: Record<string, unknown>,
  userClient: SupabaseClient,
  serviceClient: SupabaseClient,
): Promise<{ user: { id: string }; alert: AttendanceAlertRow } | Response> {
  const organizationId = body.organization_id;
  const alertId = body.alert_id;
  if (typeof organizationId !== 'string' || !UUID_PATTERN.test(organizationId)) return err('gecersiz_girdi');
  if (typeof alertId !== 'string' || !UUID_PATTERN.test(alertId)) return err('gecersiz_girdi');

  const user = await requireUser(userClient);
  if (!user) return err('yetkisiz');

  const role = await resolveRole(userClient, organizationId, user.id);
  if (!rolGecerli(role, ROL_KUMELERI.adminler)) return err('yetkisiz');

  if (!(await hasActiveSubscription(userClient, organizationId))) return err('abonelik_yok');
```

yeni:

```ts
// G38 — `action` YENİ 2. parametredir: üç aksiyonun ikisi yazma sınıfı,
// biri (`sign-letter-url`) allow-list'tedir ve dispatch'te ADLANDIRILMAMIŞ
// fall-through'dur; kesme kararı bu yüzden commonGate'in İÇİNDE, aksiyon
// adı AÇIKÇA verilerek yapılır.
async function commonGate(
  body: Record<string, unknown>,
  action: string,
  userClient: SupabaseClient,
  serviceClient: SupabaseClient,
): Promise<{ user: { id: string }; alert: AttendanceAlertRow } | Response> {
  const organizationId = body.organization_id;
  const alertId = body.alert_id;
  if (typeof organizationId !== 'string' || !UUID_PATTERN.test(organizationId)) return err('gecersiz_girdi');
  if (typeof alertId !== 'string' || !UUID_PATTERN.test(alertId)) return err('gecersiz_girdi');

  const user = await requireUser(userClient);
  if (!user) return err('yetkisiz');

  const baglam = await resolveRole(userClient, organizationId);
  if (!rolGecerli(baglam.role, ROL_KUMELERI.adminler)) return err('yetkisiz');

  // Destek oturumu salt-okuma kesmesi (G38 spec §5): 'send-sms' ve
  // 'generate-letter' kesilir, 'sign-letter-url' allow-list'te GEÇER.
  const kes = destekKesmeKodu(baglam, action);
  if (kes) return json(403, { error: kes });

  // Abonelik kapısı destek oturumunda ATLANIR — süresi dolmuş bir okulda
  // 'sign-letter-url' bugün `abonelik_yok` alıyordu (spec §5 muafiyeti asıl
  // burada anlamlıdır: bu EF'in TEK kapı zinciri okuma yolunu da kapsıyor).
  if (!abonelikKapisiAtlanirMi(baglam) && !(await hasActiveSubscription(userClient, organizationId))) {
    return err('abonelik_yok');
  }
```

14e. Dispatch çağrı noktası (satır 1092) — eski:

```ts
    const gate = await commonGate(body, userClient, serviceClient);
```

yeni:

```ts
    const gate = await commonGate(body, action, userClient, serviceClient);
```

- [ ] **Step 15: Statik doğrulama — yerel kopyaların GERÇEKTEN gittiğini kanıtla**

Run (repo kökü):
`grep -rn "async function resolveRole" supabase/functions/`
Expected: TEK satır — `supabase/functions/manage-mfa/index.ts:111` (Task 6'da silinir).

Run (repo kökü): `grep -rn "resolveRole(userClient, .*, user.id)" supabase/functions/`
Expected: TEK satır — `supabase/functions/manage-mfa/index.ts:410` (Task 6'da düzelir).

Run (repo kökü): `grep -rln "_shared/rol.ts" supabase/functions/`
Expected: 8 dosya (bu görevin 8 EF'i).

- [ ] **Step 16: vitest + tip denetimi + lint**

Run (apps/web içinde): `npm run test -- --run tests/functions/rol-mantik.test.ts tests/ef-cors-guard.test.ts tests/shared/roller-bekci.test.ts`
Expected: PASS — `ef-cors-guard` "21 EF" iddiası korunur (yeni EF eklenmedi,
`corsUygula` import satırları DEĞİŞMEDİ) ve `roller-bekci` yeşil kalır
(Step 6b yalnız `rolGecerli`'nin DÖNÜŞ TİPİNE dokunur; o test dosyası yalnız
`ROL_KUMELERI`'ni ithal eder — `roller-bekci.test.ts:5`).

Run (apps/web içinde): `npm run lint`
Expected: 0 hata (yeni test dosyası ESLint kapsamındadır; `supabase/functions`
kapsam DIŞIDIR).

Run (apps/web içinde): `npm run build`
Expected: `tsc --noEmit` + `vite build` başarılı; `rol-mantik.ts` ve
`hata-kodlari.ts` test üzerinden tip denetiminden geçer (`_shared/rol.ts`
apps/web grafiğine GİRMEZ — Deno `npm:` import'u vitest/tsc tarafından
çözülmez ve çözülmesi DENENMEZ).

- [ ] **Step 17: Yerel duman — 8 EF'in kesme matrisi**

Ön hazırlık (repo kökü, `docs/audit/35-platform-panel-duman.md:19-40` kalıbı):

```bash
npx supabase db reset
npx supabase status   # anon key + service_role key buradan okunur
npx supabase functions serve   # argümansız (CLI 2.114 pozisyonel argüman dersi)
```

> **OLGU — seed'de TEK okul vardır.** `supabase/seed.sql:39` `organizations`'a
> yalnız bir satır ekler (`90000000-9999-0000-0000-000000000000`, "Demo
> Anaokulu") ve repoda başka `insert into organizations` YOKTUR; "seed'deki
> ikinci okul" diye bir şey yok. Ayrıca bayrağı **`demo-mudur`'a VERMEK
> YANLIŞTIR**: o kullanıcı seed org'un owner'ıdır, `admin_start_support_session`
> hedef okulda GERÇEK üyelik gördüğü an `gecersiz_durum` döndürür (Task 2'nin
> kapısı). Bu yüzden ön hazırlık **org'suz bir platform admin kullanıcısı**
> kurar ve **hedef okul olarak SEED ORG'u** (`90000000-9999-0000-0000-000000000000`)
> kullanır: `padmin-duman` orada üye DEĞİLDİR (oturum açılır), okulun GERÇEK
> owner'ı (`demo-mudur`) `open_support_ticket`/`decide_support_write`/
> `end_support_session` için hazırdır ve — asıl önemlisi — okulda GERÇEK
> çocuk/vasi/fatura satırları vardır. Bu son madde zorunludur: aşağıdaki
> `delete` probları bazı EF'lerde kesmeye ULAŞMADAN önce varlık kapısından
> geçer (`manage-child-documents:467`, `manage-driver-documents:498`,
> `manage-guardian-documents:473` `authorize` içinde `canAccess*` çağırır),
> yani BOŞ bir okul kurulsaydı bu üç prob 403 yerine 401 dönerdi. Ayrıca
> `subscriptions` satırı da seed'den hazır gelir (adım 11'in muafiyet
> denemesi onu `past_due` yapıp geri alır).

Ayrı bir kabukta — `padmin-duman@ornek.local` (org'suz platform admin) +
fikstür id'leri + JWT'ler. Konteyner adı `supabase_db_anaokulu`'dur
(`supabase/config.toml:5` `project_id = "anaokulu"`;
`docs/audit/35-platform-panel-duman.md:141` teyitli):

```bash
docker exec -i supabase_db_anaokulu psql -U postgres -d postgres <<'SQL'
-- 1) Org'suz platform admin kullanıcısı (seed.sql:7-28 kalıbı AYNEN: GoTrue
--    NULL token kolonlarında 500 döner, tüm string kolonlar '' ve identities
--    satırı ZORUNLU). profiles satırını on_auth_user_created trigger'ı üretir.
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  created_at, updated_at, confirmation_token, recovery_token, email_change,
  email_change_token_new, email_change_token_current,
  raw_app_meta_data, raw_user_meta_data
) values
  ('00000000-0000-0000-0000-000000000000','90000000-0000-0000-0000-0000000000d1',
   'authenticated','authenticated','padmin-duman@ornek.local',
   extensions.crypt('DemoOkul2026!', extensions.gen_salt('bf')), now(), now(), now(),
   '', '', '', '', '',
   '{"provider":"email","providers":["email"]}'::jsonb, '{"full_name":"Duman Platform Admin"}'::jsonb)
on conflict (id) do nothing;

insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select u.id::text, u.id,
       jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
       'email', now(), now(), now()
from auth.users u
where u.id = '90000000-0000-0000-0000-0000000000d1'
on conflict (provider_id, provider) do nothing;

-- 2) Bayrak YALNIZ bu kullanıcıda (demo-mudur bayrak ALMAZ — o, hedef okulun
--    GERÇEK owner'ı olarak kalır ve oturumu onaylayıp sonlandırır).
update profiles set is_platform_admin = true
where id = '90000000-0000-0000-0000-0000000000d1';
SQL
```

Prob gövdelerinde kullanılacak GERÇEK fikstür id'leri okunur (seed'den gelir):

```bash
docker exec -i supabase_db_anaokulu psql -U postgres -d postgres -c "select 'CHILD', id from children where organization_id='90000000-9999-0000-0000-000000000000' limit 1; select 'CHILD_GUARDIAN', id from child_guardians where organization_id='90000000-9999-0000-0000-000000000000' limit 1; select 'INVOICE', id from invoices where organization_id='90000000-9999-0000-0000-000000000000' limit 1;"
```

Sonra iki JWT alınır:

```bash
curl -s -X POST "http://127.0.0.1:54321/auth/v1/token?grant_type=password" -H "apikey: <yerel anon key>" -H "Content-Type: application/json" -d '{"email":"padmin-duman@ornek.local","password":"DemoOkul2026!"}'
# → PADMIN_JWT (access_token)
curl -s -X POST "http://127.0.0.1:54321/auth/v1/token?grant_type=password" -H "apikey: <yerel anon key>" -H "Content-Type: application/json" -d '{"email":"demo-mudur@ornek.local","password":"DemoOkul2026!"}'
# → OWNER_JWT (hedef okulun owner'ı)
```

> `<HEDEF_ORG>` = `90000000-9999-0000-0000-000000000000` (seed org).
> `<CHILD>`, `<CHILD_GUARDIAN>`, `<INVOICE>` yukarıdaki sorgudan gelir.
> Platform admin'in hedef okulda ÜYELİĞİ YOKTUR
> (`admin_start_support_session` aksi hâlde `gecersiz_durum` döner) — ön
> hazırlığın TEK sebebi budur.
>
> **Fikstürü OLMAYAN üç yol (dürüst beklenti):** seed'de `drivers`,
> `bulletin_photos`/`media_items` ve `payment_receipts` satırı YOKTUR.
> `manage-media` ve `manage-bulletin-photos` `delete` yolları rolü
> DOĞRUDAN çözer (`index.ts:513` / `:609` — satır okuması kesmeden SONRA),
> bu yüzden uydurma id ile de **403** verirler. `manage-driver-documents`
> `delete` ve `manage-payment-receipts` `delete` ise varlık kapısını ÖNCE
> geçer: uydurma id'de **401 `yetkisiz`** dönerler — bu iki yolun kesmesi
> `request-upload` probuyla kanıtlanır ve duman raporuna "fikstür yok, kod
> incelemesiyle kapandı" diye yazılır.

> ⚠ **Bekçi org-agnostiktir (kabul edilen kısıt, Task 3):**
> `destek_yazma_bekci` yalnız `auth.uid()`e bakar, hangi org'a yazıldığına
> BAKMAZ. Yani aktif oturumdaki bir platform admin, GERÇEK üyesi olduğu BAŞKA
> bir okulda da yazamaz. Duman turunda bayrak bu yüzden **org'suz**
> `padmin-duman`'a verilir; bayrağı `demo-mudur`'a verseydiniz oturum açıkken
> KENDİ okulunda da `salt_okuma` alırdınız — bu bir hata DEĞİL, dondurulmuş
> davranıştır (pgTAP asserti + Task 11 §6 devir maddesi).

1. **Oturum başlat (salt-okuma)** — `PADMIN_JWT`:
```bash
curl -s -X POST "http://127.0.0.1:54321/rest/v1/rpc/admin_start_support_session" -H "apikey: <yerel anon key>" -H "Authorization: Bearer $PADMIN_JWT" -H "Content-Type: application/json" -d '{"p_org":"<HEDEF_ORG>","p_write_requested":true,"p_reason":"G38 duman turu"}'
```
Expected: **200**, `{"id":"…","expires_at":"…"}`.

2. **Okuma geçer** — `manage-child-documents` `sign-view`, GERÇEK çocuk +
var olmayan dosya:
```bash
curl -s -X POST "http://127.0.0.1:54321/functions/v1/manage-child-documents" -H "Authorization: Bearer $PADMIN_JWT" -H "Content-Type: application/json" -d '{"action":"sign-view","path":"<HEDEF_ORG>/children/<CHILD>/kimlik/yok.png"}'
```
Expected: **403 DEĞİL** — allow-list yolu kesilmedi. Nesne olmadığı için
imzalı URL üretimi başarısız olur ve EF kendi hata dalını döner
(`nesne_bulunamadi` 404); kanıtlanan şey `salt_okuma` DÖNMEMESİDİR. Gerçek
bir nesne yüklenmiş olsaydı **200** dönerdi.

3. **Yazma kesilir** — aynı EF, `request-upload`:
```bash
curl -s -X POST "http://127.0.0.1:54321/functions/v1/manage-child-documents" -H "Authorization: Bearer $PADMIN_JWT" -H "Content-Type: application/json" -d '{"action":"request-upload","organization_id":"<HEDEF_ORG>","child_id":"<CHILD>","scope":"child-document","doc_type":"kimlik","content_type":"image/png","file_name":"x.png"}'
```
Expected: **403** `{"error":"salt_okuma"}` — kesme rol kapısının HEMEN
ardındadır (7e), abonelik/girdi kapılarına HİÇ gelinmez.

4. **Fall-through `delete` kesilir** — aynı EF, GERÇEK çocuk:
```bash
curl -s -X POST "http://127.0.0.1:54321/functions/v1/manage-child-documents" -H "Authorization: Bearer $PADMIN_JWT" -H "Content-Type: application/json" -d '{"action":"delete","path":"<HEDEF_ORG>/children/<CHILD>/kimlik/yok.png"}'
```
Expected: **403** `{"error":"salt_okuma"}`.
> Çocuk id'si GERÇEK olmalıdır: bu handler kesmeyi `authorize()`'dan SONRA
> yazar (7h) ve `authorize` `canAccessChild`'ı çağırır — uydurma bir çocukla
> yanıt 403 değil **401 `yetkisiz`** olurdu ve kesme KANITLANMAZDI.

5. **3, 4 adımlarını diğer EF'lerde tekrarla** (beklenen **403 `salt_okuma`**;
tablo, o EF'in gövdesindeki ek alanları ve fikstür gereksinimini verir):

| EF | `request-upload` ek alanları | `delete` gövdesi | Beklenti |
|---|---|---|---|
| `manage-guardian-documents` | `child_guardian_id: <CHILD_GUARDIAN>` | `path: <HEDEF_ORG>/guardians/<CHILD_GUARDIAN>/…` | ikisi de **403** (fikstür seed'de var) |
| `manage-media` | `class_id`, `size_bytes` | `organization_id` + `id` (uydurma UUID) | ikisi de **403** — `delete` rolü DOĞRUDAN çözer (`index.ts:513`), satır okuması kesmeden SONRA |
| `manage-bulletin-photos` | `bulletin_id`, `size_bytes` | `organization_id` + `id` (uydurma UUID) | ikisi de **403** (aynı gerekçe, `index.ts:609`) |
| `manage-driver-documents` | `scope:"driver-document"`, `driver_id` (uydurma) | — | `request-upload` **403**; `delete` fikstürsüz **401** (varlık kapısı önce, `index.ts:498`) |

> `manage-driver-documents` `request-upload`'ın uydurma `driver_id` ile de 403
> vermesinin nedeni: o handler `authorize`'ı KULLANMAZ — rolü doğrudan çözüp
> kesmeyi hemen yazar (8e), sürücü varlığına daha SONRA bakılır.

`manage-payment-receipts`'in gövdeleri kardeşlerinden FARKLIDIR (ölçüm:
`index.ts:180-182` ve `parsePath` `index.ts:132-153`) — bu EF `file_name`
alanını HİÇ okumaz ve `delete` `receipt_id` DEĞİL `path` alır
(`{org}/{invoice}/{receipt}.{ext}`):

```bash
curl -s -X POST "http://127.0.0.1:54321/functions/v1/manage-payment-receipts" -H "Authorization: Bearer $PADMIN_JWT" -H "Content-Type: application/json" -d '{"action":"request-upload","organization_id":"<HEDEF_ORG>","invoice_id":"<INVOICE>","content_type":"image/png"}'
```
Expected: **403** `{"error":"salt_okuma"}` — kesme `assertRate`'ten ve
`invoices` RLS okumasından ÖNCE çalışır (12d).
`delete` yolu SINANMAZ: kesme `payment_receipts` satır okumasından SONRA
yazılıdır (12f) ve seed'de dekont satırı YOKTUR — uydurma bir path
**401 `yetkisiz`** verir. Bu iki yol (`manage-driver-documents` `delete` +
`manage-payment-receipts` `delete`) duman raporuna "fikstür yok, kesme kod
incelemesiyle kapandı" diye yazılır.

6. **`manage-attendance-alerts`** — üç aksiyon:
```bash
curl -s -X POST "http://127.0.0.1:54321/functions/v1/manage-attendance-alerts" -H "Authorization: Bearer $PADMIN_JWT" -H "Content-Type: application/json" -d '{"action":"send-sms","organization_id":"<HEDEF_ORG>","alert_id":"00000000-0000-0000-0000-000000000001"}'
curl -s -X POST "http://127.0.0.1:54321/functions/v1/manage-attendance-alerts" -H "Authorization: Bearer $PADMIN_JWT" -H "Content-Type: application/json" -d '{"action":"sign-letter-url","organization_id":"<HEDEF_ORG>","alert_id":"00000000-0000-0000-0000-000000000001"}'
```
Expected: `send-sms` → **403 `salt_okuma`**; `sign-letter-url` → **404
`bulunamadi`** (kayıt yok — kesilmedi, `abonelik_yok` da DEĞİL).

7. **`manage-support` okul dalı — HER İKİ modda yasak**:
```bash
curl -s -X POST "http://127.0.0.1:54321/functions/v1/manage-support" -H "Authorization: Bearer $PADMIN_JWT" -H "Content-Type: application/json" -d '{"action":"request-upload","ticket_id":"<HEDEF_ORG_TICKET>","content_type":"image/png","size_bytes":1024}'
```
Expected: **403** `{"error":"destek_oturumu_yasak"}`.
(`<HEDEF_ORG_TICKET>` = hedef okulda açık bir destek talebinin id'si; yoksa
`OWNER_JWT` ile `rpc/open_support_ticket` çağrılarak üretilir.)

8. **Yazma iznini onayla** — `OWNER_JWT` (hedef okulun owner'ı):
```bash
curl -s -X POST "http://127.0.0.1:54321/rest/v1/rpc/decide_support_write" -H "apikey: <yerel anon key>" -H "Authorization: Bearer $OWNER_JWT" -H "Content-Type: application/json" -d '{"p_id":"<OTURUM_ID>","p_approve":true}'
```
Expected: **204/200** (void).

9. **Yazma modunda kesme KALKAR** — 3. adımı tekrarla.
Expected: **403 `salt_okuma` DEĞİL** — akış kendi kapılarına ilerler
(`gecersiz_girdi` / `yetkisiz` / **200**). Kanıtlanan: kesme yalnız
salt-okumada çalışıyor.

10. **`manage-support` yazma modunda DA yasak** — 7. adımı tekrarla.
Expected: **403** `{"error":"destek_oturumu_yasak"}` (kara liste sınıfı).

11. **Abonelik muafiyeti** — hedef okulun aboneliğini süresi geçmiş yap:
```bash
docker exec -i supabase_db_anaokulu psql -U postgres -d postgres -c "update subscriptions set status = 'past_due' where organization_id = '<HEDEF_ORG>';"
```
sonra 6. adımın `sign-letter-url` çağrısını tekrarla.
Expected: **`abonelik_yok` (402) DÖNMEZ** — `bulunamadi` (404) döner.
Ardından abonelik geri alınır (`status = 'trialing'`).

12. **Oturumu kapat**:
```bash
curl -s -X POST "http://127.0.0.1:54321/rest/v1/rpc/end_support_session" -H "apikey: <yerel anon key>" -H "Authorization: Bearer $PADMIN_JWT" -H "Content-Type: application/json" -d '{"p_id":"<OTURUM_ID>"}'
```
Expected: **204/200**; ardından 3. adım tekrarlandığında **401 `yetkisiz`**
(enjeksiyon bitti, platform admin hedef okulda üye değil).

> Kapanış: `npx supabase functions serve` süreci Ctrl+C ile durdurulur; CLI
> öldükten sonra da yanıt veren Docker konteyneri ELLE temizlenir
> (`docs/audit/35-platform-panel-duman.md:131-147` bulgusu).

- [ ] **Step 18: Commit**

```bash
git add supabase/functions/_shared/rol.ts supabase/functions/_shared/rol-mantik.ts supabase/functions/_shared/hata-kodlari.ts supabase/functions/_shared/roller.ts apps/web/tests/functions/rol-mantik.test.ts supabase/functions/manage-child-documents/index.ts supabase/functions/manage-driver-documents/index.ts supabase/functions/manage-guardian-documents/index.ts supabase/functions/manage-media/index.ts supabase/functions/manage-bulletin-photos/index.ts supabase/functions/manage-payment-receipts/index.ts supabase/functions/manage-support/index.ts supabase/functions/manage-attendance-alerts/index.ts
git commit -m "feat(destek-oturumu): EF rol baglami yardimcisi ve 8 EF'te salt-okuma kesmesi (G38 Task 5)

_shared/rol-mantik.ts (saf mantik + allow-list + Role birlesimi), _shared/rol.ts
(ef_rol_baglami tek round-trip) ve _shared/hata-kodlari.ts eklendi; 8 EF'teki
yerel resolveRole kopyalari silinip ortak yardimciya baglandi. _shared/roller.ts
rolGecerli tip koruyucusuna cevrildi (govde ve davranis AYNI). Salt-okuma destek oturumunda
allow-list disi her org-kapsamli aksiyon 403 salt_okuma; manage-support okul
dali her iki modda 403 destek_oturumu_yasak; abonelik kapisi destek
oturumunda atlanir.

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---

### Task 6: Kalan EF'ler — `ai-assistant` · `manage-mfa` · `lottery-report` + `ERROR_STATUS` yayılımı (7 EF) + `accept-invite`/`create-organization` `known` dizileri

**Files:**
- Modify: `supabase/functions/ai-assistant/index.ts`
- Modify: `supabase/functions/manage-mfa/index.ts`
- Modify: `supabase/functions/lottery-report/index.ts`
- Modify: `supabase/functions/manage-child/index.ts`
- Modify: `supabase/functions/manage-fees/index.ts`
- Modify: `supabase/functions/manage-staff/index.ts`
- Modify: `supabase/functions/platform-admin/index.ts`
- Modify: `supabase/functions/manage-lottery/index.ts`
- Modify: `supabase/functions/public-prereg/index.ts`
- Modify: `supabase/functions/accept-invite/index.ts`
- Modify: `supabase/functions/create-organization/index.ts`

**Interfaces:**
- Consumes: Task 5'in `_shared/rol.ts` (`resolveRole`), `_shared/rol-mantik.ts`
  (`destekKesmeKodu`), `_shared/hata-kodlari.ts` (`DESTEK_HATA_KODLARI`) ·
  Task 2'nin `ef_rol_baglami` · Task 3'ün trigger'ı.
- Produces (EF-yerel imza değişikliği — iskelette YOKTU, burada tanımlanır):
```ts
// manage-mfa
async function handleAdminReset(body, userClient, serviceClient, authHeader: string): Promise<Response>
//   (`authHeader` YENİ 4. parametre — AÇIK aal2 kapısı için; dispatch
//    handleRecoveryPurge/handleRecoveryRegenerate ile AYNI kalıp.)
```

**`ERROR_STATUS` envanteri (brief §6.1 olgusu — spec §5'in "16 dosya" iddiası
YANLIŞTIR):** gerçek dağılım **15 `const ERROR_STATUS` haritası** + **2 `known`
dizisi** (`accept-invite`, `create-organization`) + **2 haritasız EF**
(`ai-assistant`, `lottery-report`). Task 5 haritalı 8'ini kapattı; bu görev
kalan **7**'sini (`manage-child`, `manage-fees`, `manage-lottery`, `manage-mfa`,
`manage-staff`, `platform-admin`, `public-prereg`) + 2 `known` dizisini +
2 haritasız EF'i kapatır.

- [ ] **Step 1: `ai-assistant/index.ts` — `fetchActiveRole` → `resolveRole` (4 çağrı)**

> **OLGU (brief §9):** spec §5 "3 çağrı" der; koddaki gerçek **4**'tür
> (`grep -n "fetchActiveRole"` → tanım 427, çağrılar **472, 526, 671, 863**).
> Toplam dokunuş envanteri de 21 değil **22**'dir. Plan bu sayıyı esas alır.

1a. Import — satır 103 (`import { ROL_KUMELERI, rolGecerli } from '../_shared/roller.ts';`)
ile satır 104 (`import { corsUygula } from '../_shared/cors.ts';`) ARASINA:

```ts
import { resolveRole } from '../_shared/rol.ts';
import { destekKesmeKodu } from '../_shared/rol-mantik.ts';
```

> Bu EF'te `ERROR_STATUS` haritası YOKTUR (brief §4.7 doğrulaması) — kesme
> doğrudan `json(403, { error: kes })` yazar, `_shared/hata-kodlari.ts` ithal
> EDİLMEZ.

1b. `fetchActiveRole` (satır 424-444) TAMAMEN SİLİNİR — eski:

```ts
// Kapı 1'in ortak parçası (organization_members'tan aktif rol) — chat
// (owner/admin) ve development-report (yalnız teacher) FARKLI rol
// kümeleri istediğinden karar burada DEĞİL, çağıranda verilir.
async function fetchActiveRole(
  userClient: SupabaseClient,
  organizationId: string,
  userId: string,
): Promise<string | null> {
  const { data: member, error: memberError } = await userClient
    .from('organization_members')
    .select('role')
    .eq('organization_id', organizationId)
    .eq('user_id', userId)
    .eq('status', 'active')
    .maybeSingle();

  // Sorgu hatası da fail-closed "rol yok" sayılır (platform-admin/index.ts'teki
  // profil kontrolü İLE AYNI savunmacı kalıp — belirsiz durumda erişim REDDİ).
  if (memberError) return null;
  return (member as { role: string } | null)?.role ?? null;
}
```

yeni:

```ts
// G38 — Kapı 1'in ortak parçası `_shared/rol.ts`'in `resolveRole`'üne taşındı
// (organization_members okuması + destek oturumu enjeksiyonu TEK round-trip).
// Karar hâlâ çağıranda verilir: chat (owner/admin), development-report
// (yalnız teacher), finance-reminder (adminlerVeMuhasebe), official-letter
// (personel) FARKLI rol kümeleri ister. `yetkisiz` 401 sözleşmesi KORUNUR.
```

1c. `handleChat` (satır 471-475) — eski:

```ts
  // ── Kapı 1: yetkisiz (owner/admin — organization_members'tan rol) ────
  const role = await fetchActiveRole(userClient, organizationId, userId);
  if (!rolGecerli(role, ROL_KUMELERI.adminler)) {
    return json(401, { error: 'yetkisiz' });
  }
```

yeni:

```ts
  // ── Kapı 1: yetkisiz (owner/admin — ef_rol_baglami'ndan rol) ─────────
  const baglam = await resolveRole(userClient, organizationId);
  if (!rolGecerli(baglam.role, ROL_KUMELERI.adminler)) {
    return json(401, { error: 'yetkisiz' });
  }

  // ── Kapı 1b: destek oturumu salt-okuma kesmesi (G38 spec §5) — Gemini
  //    çağrısından ve Kapı 3'ün sayaç artışından ÖNCE: okulun assistant:{org}
  //    günlük kotası destek turunda YANMAZ. ──────────────────────────────
  const kes = destekKesmeKodu(baglam, 'chat');
  if (kes) return json(403, { error: kes });
```

1d. `handleDevelopmentReport` (satır 526-527) — eski:

```ts
  const role = await fetchActiveRole(userClient, organizationId, userId);
  if (role !== 'teacher') return json(401, { error: 'yetkisiz' });
```

yeni:

```ts
  // G38 — bu dal SERT eşitliktir (`role !== 'teacher'`). Destek oturumunda
  // enjekte rol 'owner' olduğundan aksiyon oturumda ZATEN 401 verir; kesme
  // yine de YAZILIR (sözleşme tek yerde okunsun; rol kümesi ileride
  // genişlerse kesme kendiliğinden devreye girer).
  const baglam = await resolveRole(userClient, organizationId);
  if (baglam.role !== 'teacher') return json(401, { error: 'yetkisiz' });

  const kes = destekKesmeKodu(baglam, 'development-report');
  if (kes) return json(403, { error: kes });
```

1e. `handleFinanceReminder` (satır 671-674) — eski:

```ts
  const role = await fetchActiveRole(userClient, organizationId, userId);
  if (!rolGecerli(role, ROL_KUMELERI.adminlerVeMuhasebe)) {
    return json(401, { error: 'yetkisiz' });
  }
```

yeni:

```ts
  const baglam = await resolveRole(userClient, organizationId);
  if (!rolGecerli(baglam.role, ROL_KUMELERI.adminlerVeMuhasebe)) {
    return json(401, { error: 'yetkisiz' });
  }

  // G38 — üretim aksiyonu: Gemini çağrısından ve kota sayacından ÖNCE kesilir.
  const kes = destekKesmeKodu(baglam, 'finance-reminder');
  if (kes) return json(403, { error: kes });
```

1f. `handleOfficialLetter` (satır 863-866) — eski:

```ts
  const role = await fetchActiveRole(userClient, organizationId, userId);
  if (!rolGecerli(role, ROL_KUMELERI.personel)) {
    return json(401, { error: 'yetkisiz' });
  }
```

yeni:

```ts
  const baglam = await resolveRole(userClient, organizationId);
  if (!rolGecerli(baglam.role, ROL_KUMELERI.personel)) {
    return json(401, { error: 'yetkisiz' });
  }

  // G38 — üretim aksiyonu: Gemini çağrısından ve kota sayacından ÖNCE kesilir.
  const kes = destekKesmeKodu(baglam, 'official-letter');
  if (kes) return json(403, { error: kes });
```

1g. **Dört handler'ın imzasından `userId: string` parametresi DÜŞER.**

Ölçüm — `grep -n "userId" supabase/functions/ai-assistant/index.ts` çıktısının
TAMAMI on satırdır: `430` + `436` (silinen `fetchActiveRole`'ün kendi imzası ve
gövdesi), `469`/`519`/`666`/`859` (dört handler'ın imza satırı) ve
`472`/`526`/`671`/`863` (dört `fetchActiveRole(...)` çağrısı — 1c-1f bunları
`resolveRole`'e çeviriyor). Yani `userId`'nin dört handler'daki TEK kullanımı
silinen çağrıdır; parametre bırakılırsa ÖLÜ kalır ve `deno lint`
(`noUnusedParameters`) işaretler (repo CI'ı `supabase/functions`'ı ESLint
kapsamına almadığı için sessizce commit'e girerdi). Bu yüzden hem imzalar hem
dispatch güncellenir.

İmza — dört handler'da AYNI iki satır silinir (`handleChat` satır 469,
`handleDevelopmentReport` 519, `handleFinanceReminder` 666,
`handleOfficialLetter` 859); eski (örnek `handleChat`, satır 464-470):

```ts
async function handleChat(
  body: Record<string, unknown>,
  userClient: SupabaseClient,
  serviceClient: SupabaseClient,
  organizationId: string,
  userId: string,
): Promise<Response> {
```

yeni:

```ts
async function handleChat(
  body: Record<string, unknown>,
  userClient: SupabaseClient,
  serviceClient: SupabaseClient,
  organizationId: string,
): Promise<Response> {
```

(`handleDevelopmentReport` · `handleFinanceReminder` · `handleOfficialLetter`
için de AYNI dokunuş: yalnız `  userId: string,` satırı silinir, kalan
parametreler ve `): Promise<Response> {` satırı DEĞİŞMEZ.)

Dispatch (satır 989-998) — eski:

```ts
    if (action === 'development-report') {
      return await handleDevelopmentReport(body, userClient, serviceClient, organizationId, userData.user.id);
    }
    if (action === 'finance-reminder') {
      return await handleFinanceReminder(body, userClient, serviceClient, organizationId, userData.user.id);
    }
    if (action === 'official-letter') {
      return await handleOfficialLetter(body, userClient, serviceClient, organizationId, userData.user.id);
    }
    return await handleChat(body, userClient, serviceClient, organizationId, userData.user.id);
```

yeni:

```ts
    // G38 — `userData.user.id` argümanı DÜŞTÜ: dört handler'ın `userId`
    // parametresinin TEK kullanımı silinen `fetchActiveRole` çağrısıydı;
    // kimliği artık DEFINER `ef_rol_baglami` `auth.uid()`ten alıyor.
    if (action === 'development-report') {
      return await handleDevelopmentReport(body, userClient, serviceClient, organizationId);
    }
    if (action === 'finance-reminder') {
      return await handleFinanceReminder(body, userClient, serviceClient, organizationId);
    }
    if (action === 'official-letter') {
      return await handleOfficialLetter(body, userClient, serviceClient, organizationId);
    }
    return await handleChat(body, userClient, serviceClient, organizationId);
```

> `userData` dispatch kapsamında BAŞKA yerlerde de kullanılır (kimlik kapısı) —
> silinmez; yalnız bu dört argüman düşer. Uygulayan, dokunuştan sonra
> `grep -n "userId" supabase/functions/ai-assistant/index.ts` çıktısının BOŞ
> olduğunu doğrular.

- [ ] **Step 2: `manage-mfa/index.ts` — kara liste kesmesi + AÇIK aal2 kapısı**

> **Güvenlik gerekçesi (Task 5 başındaki nottan devir):** `admin-reset`'in
> dosya başında (satır 25-32) belgelenen "dolaylı aal2 kapısı", `resolveRole`'ün
> `organization_members`'ı **userClient ile, RLS'e tabi** okumasına dayanıyordu.
> `ef_rol_baglami` **DEFINER**'dır ve `mfa_aal2_kapisi` restrictive politikasını
> BYPASS eder — yani dolaylı kapı bu görevle KAYBOLUR. (Hemen ardından gelen
> `targetRow` sorgusu hâlâ userClient'tadır ve aal1'de `bulunamadi` verir, yani
> sıfırlama GERÇEKLEŞMEZ; ama kapı artık "404 tesadüfü"ne dayanır.) Bu yüzden
> aal2 kapısı, `recovery-regenerate`/`recovery-purge` ile AYNI mekanizmayla
> (`decodeJwtAal`) AÇIKÇA yazılır.

2a. Import — satır 68 (`roller.ts`) ile 69 (`rate-limit.ts`) ARASINA:

```ts
import { resolveRole } from '../_shared/rol.ts';
import { DESTEK_HATA_KODLARI } from '../_shared/hata-kodlari.ts';
```

> `destekKesmeKodu` KULLANILMAZ: `admin-reset` kara liste sınıfıdır (her iki
> modda `destek_oturumu_yasak`).

2b. `ERROR_STATUS` (satır 87-94) — eski:

```ts
const ERROR_STATUS: Record<string, number> = {
  yetkisiz: 401,
  gecersiz_girdi: 400,
  bulunamadi: 404,
  gecersiz_durum: 409,
  hiz_siniri: 429,
  saglayici_hatasi: 502,
};
```

yeni:

```ts
const ERROR_STATUS: Record<string, number> = {
  yetkisiz: 401,
  gecersiz_girdi: 400,
  bulunamadi: 404,
  gecersiz_durum: 409,
  hiz_siniri: 429,
  saglayici_hatasi: 502,
  // G38 — BİÇİMSEL tekdüzelik: bu EF'te DB hata mesajını koda çeviren bir yol
  // YOKTUR (`ERROR_STATUS` yalnız literal kodlu `err()` çağrılarından okunur),
  // yayılım bugün İNERTTİR; "ERROR_STATUS taşıyan her EF aynı iki literali
  // tanır" kuralı istisnasız olsun diye yazılır (_shared/hata-kodlari.ts).
  // `admin-reset` kesmesi zaten doğrudan `json(403, …)` ile yazılır.
  ...DESTEK_HATA_KODLARI,
};
```

2c. Yerel `resolveRole` (satır 111-121) TAMAMEN SİLİNİR — eski:

```ts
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
```

yeni: (blok kaldırılır)

2d. Dosya başı yorumu — eski (satır 24-32):

```ts
// `admin-reset` ve `recovery-regenerate`/`recovery-purge` aal2 gerektirir —
// ama İKİ FARKLI mekanizmayla: `admin-reset`'in `resolveRole` çağrısı
// `organization_members` tablosunu **BİLEREK userClient** ile okur — bu,
// aal1'deki bir yöneticinin bu tabloyu HİÇ GÖREMEMESİ (yukarıdaki aynı
// restrictive politika) sayesinde KENDİLİĞİNDEN bir aal2 kapısı işlevi görür
// (ayrı bir JWT-decode kontrolüne GEREK YOK): parolası çalınan bir yönetici,
// aal1 oturumla organization_members'ı okuyamadığı için `resolveRole` `null`
// döner, `rolGecerli` false olur, çağrı `401 yetkisiz` ile reddedilir — kendi
// 2FA'sını sıfırlayıp KAÇAMAZ. `recovery-regenerate` ve `recovery-purge` ise
```

yeni:

```ts
// `admin-reset` ve `recovery-regenerate`/`recovery-purge` aal2 gerektirir —
// ve G38'den itibaren ÜÇÜ DE AYNI mekanizmayla: bearer JWT'nin `aal` claim'i
// `decodeJwtAal` ile çözülüp kontrol edilir. (G38 ÖNCESİ `admin-reset` bunu
// DOLAYLI yapıyordu: yerel `resolveRole` `organization_members`'ı userClient
// ile okuduğundan aal1 kullanıcı restrictive politika yüzünden `null` alıp
// 401'e düşüyordu. `_shared/rol.ts` bu okumayı DEFINER `ef_rol_baglami`
// RPC'sine taşıdı — RPC RLS'i bypass eder, dolayısıyla dolaylı kapı
// ÇALIŞMAZ ve AÇIK kapı ZORUNLU oldu.) `recovery-regenerate` ve
// `recovery-purge` ise
```

2e. `handleAdminReset` imzası + kapı zinciri — eski (satır 388-411):

```ts
// ════════════════════════════════════════════════════════════════════
// action: 'admin-reset' — `resolveRole`'ün `organization_members` okuması
// BİLEREK userClient'ta (dosya başı gerekçesi — dolaylı aal2 kapısı).
// ════════════════════════════════════════════════════════════════════
async function handleAdminReset(
  body: Record<string, unknown>,
  userClient: SupabaseClient,
  serviceClient: SupabaseClient,
): Promise<Response> {
  const organizationId = body.organizationId;
  const targetUserId = body.targetUserId;
  if (typeof organizationId !== 'string' || !UUID_PATTERN.test(organizationId)) return err('gecersiz_girdi');
  if (typeof targetUserId !== 'string' || !UUID_PATTERN.test(targetUserId)) return err('gecersiz_girdi');

  const user = await requireUser(userClient);
  if (!user) return err('yetkisiz');

  // Savunma derinliği — asıl engel RLS'tir (dosya başı gerekçesi): aal1'deki
  // bir kullanıcı zaten resolveRole'de yetkisiz düşer, ama kendi kendine
  // sıfırlama denemesi bu satırla en erken noktada engellenir.
  if (targetUserId === user.id) return err('gecersiz_girdi');

  const role = await resolveRole(userClient, organizationId, user.id);
  if (!rolGecerli(role, ROL_KUMELERI.adminler)) return err('yetkisiz');
```

yeni:

```ts
// ════════════════════════════════════════════════════════════════════
// action: 'admin-reset' — aal2 kapısı G38'den itibaren AÇIK
// (`decodeJwtAal`, dosya başı gerekçesi); rol `_shared/rol.ts`'ten.
// ════════════════════════════════════════════════════════════════════
async function handleAdminReset(
  body: Record<string, unknown>,
  userClient: SupabaseClient,
  serviceClient: SupabaseClient,
  authHeader: string,
): Promise<Response> {
  const organizationId = body.organizationId;
  const targetUserId = body.targetUserId;
  if (typeof organizationId !== 'string' || !UUID_PATTERN.test(organizationId)) return err('gecersiz_girdi');
  if (typeof targetUserId !== 'string' || !UUID_PATTERN.test(targetUserId)) return err('gecersiz_girdi');

  const user = await requireUser(userClient);
  if (!user) return err('yetkisiz');

  // G38 — AÇIK aal2 kapısı (handleRecoveryPurge:378 İLE AYNI satır): DEFINER
  // ef_rol_baglami RLS'i bypass ettiğinden eski dolaylı kapı ÇALIŞMAZ.
  if (decodeJwtAal(authHeader) !== 'aal2') return err('yetkisiz');

  // Savunma derinliği: kendi kendine sıfırlama denemesi en erken noktada
  // engellenir.
  if (targetUserId === user.id) return err('gecersiz_girdi');

  const baglam = await resolveRole(userClient, organizationId);
  // G38 (spec §5, kara liste sınıfı) — okul kurucusunun 2FA'sını kaldırmak
  // hesap güvenliği kontrolüdür; destek oturumundaki admin bunu HER İKİ modda
  // yapamaz (replace_mfa_recovery_codes service_role olduğundan trigger bu
  // yolu GÖRMEZ — kesme uygulama katmanında ZORUNLU).
  if (baglam.kaynak === 'destek') return json(403, { error: 'destek_oturumu_yasak' });
  if (!rolGecerli(baglam.role, ROL_KUMELERI.adminler)) return err('yetkisiz');
```

2f. Dispatch (satır 502) — eski:

```ts
    return await handleAdminReset(body, userClient, serviceClient);
```

yeni:

```ts
    return await handleAdminReset(body, userClient, serviceClient, authHeader);
```

- [ ] **Step 3: `lottery-report/index.ts` — YENİ oturum farkındalığı çağrısı**

3a. Import — satır 58 (`inter-base64.ts`) ile 59 (`cors.ts`) ARASINA:

```ts
import { resolveRole } from '../_shared/rol.ts';
import { destekKesmeKodu, type RolBaglami } from '../_shared/rol-mantik.ts';
```

> `RolBaglami` tip import'u 3c'nin try/catch'i için ZORUNLUDUR (`let baglam:
> RolBaglami;` bloktan ÖNCE bildirilir).

3b. Dosya başı hata sözleşmesi beyanı (satır 95-100) — eski:

```ts
// tüketilir): yetkisiz (401, Authorization eksik), gecersiz_girdi (400),
// kura_bulunamadi (404, RLS satır dönmedi), gecersiz_durum (409, draft),
// bilinmeyen (500). Manage-lottery/manage-child'ın AKSİNE burada bir RPC
// hatası SARILMADIĞINDAN (bu EF hiçbir RPC çağırmaz) paylaşılan bir
// ERROR_STATUS haritası + errorResult yardımcısı YOK — her yanıt aşağıda
// doğrudan `json(status, {error})` ile yazılır.
```

yeni:

```ts
// tüketilir): yetkisiz (401, Authorization eksik), gecersiz_girdi (400),
// kura_bulunamadi (404, RLS satır dönmedi), gecersiz_durum (409, draft),
// salt_okuma (403, G38 — salt-okuma destek oturumunda tutanak ÜRETİLMEZ),
// bilinmeyen (500). Manage-lottery/manage-child'ın AKSİNE burada bir RPC
// hatası SARILMADIĞINDAN paylaşılan bir ERROR_STATUS haritası + errorResult
// yardımcısı YOK — her yanıt aşağıda doğrudan `json(status, {error})` ile
// yazılır. (G38: bu EF artık TEK bir RPC çağırır — `ef_rol_baglami`,
// `_shared/rol.ts` üzerinden. O çağrının hatası ÜST KATMANA BIRAKILAMAZ:
// bu dosyanın handleRequest'inde sarmalayıcı try/catch YOKTUR ve
// `Deno.serve(async (req) => corsUygula(await handleRequest(req), req));`
// fırlatma hâlinde `corsUygula`'yı HİÇ çağıramaz — yanıt CORS başlıksız ham
// 500 olurdu. Bu yüzden çağrı AŞAĞIDA yerel bir try/catch ile SARILIR ve
// mevcut `console.error` + `json(500, {error:'bilinmeyen'})` kalıbına düşer;
// paylaşılan harita yine GEREKMEZ.)
```

3c. Org/kura çözümünden ÖNCE, `userClient` oluşturulduktan HEMEN SONRA
(satır 551-557 arası) — eski:

```ts
  const userClient = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_ANON_KEY') ?? '',
    { global: { headers: { Authorization: authHeader } } },
  );

  const { data: lottery, error: lotteryError } = await userClient
```

yeni:

```ts
  const userClient = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_ANON_KEY') ?? '',
    { global: { headers: { Authorization: authHeader } } },
  );

  // G38 (spec §5) — YENİ çağrı: bu EF bugün rol OKUMAZ ("Kalıp B": tek kapı
  // userClient + RLS'tir). Bu satır bir YETKİ KAPISI DEĞİLDİR ve RLS kapısını
  // DEĞİŞTİRMEZ — yalnız destek oturumu farkındalığıdır: salt-okuma turunda
  // PDF tutanak ÜRETİLMEZ (storage'a yazma yapılır, spec'in yazma sınıfı).
  //
  // Çağrı BURADA try/catch ile SARILIR: bu EF'in handleRequest'inde ÜST-DÜZEY
  // catch YOKTUR (dosyada `reportError` de ithal edilmez) ve `Deno.serve`
  // sarmalayıcısı (satır 632) `corsUygula`'yı ancak handleRequest DÖNERSE
  // çağırır — sarılmazsa `resolveRole`'ün fırlattığı RPC hatası CORS
  // başlıksız ham 500'e dönüşürdü. Kalıp, buildReportPdf'in satır 602-614'teki
  // console.error + json(500) kalıbının AYNISIDIR.
  let baglam: RolBaglami;
  try {
    baglam = await resolveRole(userClient, orgId);
  } catch (e) {
    console.error('lottery-report: ef_rol_baglami', e instanceof Error ? (e.stack ?? e.message) : String(e));
    return json(500, { error: 'bilinmeyen' });
  }
  const kes = destekKesmeKodu(baglam, 'generate');
  if (kes) return json(403, { error: kes });

  const { data: lottery, error: lotteryError } = await userClient
```

- [ ] **Step 4: `ERROR_STATUS` yayılımı — kalan 7 EF**

Yedisinde de aynı iki adım: import satırı + harita sonuna spread.

4a. `manage-child/index.ts` — import: satır 9 (`import { corsUygula } from '../_shared/cors.ts';`)
satırından ÖNCE ekle:

```ts
import { DESTEK_HATA_KODLARI } from '../_shared/hata-kodlari.ts';
```

`ERROR_STATUS` (satır 40-46) — eski:

```ts
const ERROR_STATUS: Record<string, number> = {
  yetkisiz: 401,
  gecersiz_girdi: 400,
  abonelik_yok: 402,
  cocuk_limiti: 402,
  kvkk_onayi_yok: 409,
  gecersiz_durum: 409,
};
```

yeni:

```ts
const ERROR_STATUS: Record<string, number> = {
  yetkisiz: 401,
  gecersiz_girdi: 400,
  abonelik_yok: 402,
  cocuk_limiti: 402,
  kvkk_onayi_yok: 409,
  gecersiz_durum: 409,
  // G38 — DEFINER RPC'yi userClient ile çağıran bu EF, destek oturumu
  // yazma bekçisinin (trigger) P0001 istisnasını istemciye TAŞIR; harita
  // olmadan 500 'bilinmeyen' dönerdi (_shared/hata-kodlari.ts).
  ...DESTEK_HATA_KODLARI,
};
```

4b. `manage-fees/index.ts` — import: satır 13 (`cors.ts`) satırından ÖNCE ekle:

```ts
import { DESTEK_HATA_KODLARI } from '../_shared/hata-kodlari.ts';
```

`ERROR_STATUS` (satır 30-38) — eski:

```ts
const ERROR_STATUS: Record<string, number> = {
  yetkisiz: 401,
  gecersiz_girdi: 400,
  abonelik_yok: 402,
  ozellik_yok: 402,
  plan_bulunamadi: 404,
  fatura_bulunamadi: 404,
  tutar_asimi: 409,
  iptal_edilemez: 409,
};
```

yeni:

```ts
const ERROR_STATUS: Record<string, number> = {
  yetkisiz: 401,
  gecersiz_girdi: 400,
  abonelik_yok: 402,
  ozellik_yok: 402,
  plan_bulunamadi: 404,
  fatura_bulunamadi: 404,
  tutar_asimi: 409,
  iptal_edilemez: 409,
  // G38 — trigger istisnasının 403 taşınması (_shared/hata-kodlari.ts).
  ...DESTEK_HATA_KODLARI,
};
```

4c. `manage-staff/index.ts` — import: satır 9 (`cors.ts`) satırından ÖNCE ekle:

```ts
import { DESTEK_HATA_KODLARI } from '../_shared/hata-kodlari.ts';
```

`ERROR_STATUS` (satır 30-43) — eski:

```ts
const ERROR_STATUS: Record<string, number> = {
  yetkisiz: 401,
  gecersiz_girdi: 400,
  zaten_uye: 409,
  davet_zaten_var: 409,
  davet_kullanilmis: 409,
  kendi_rolu: 409,
  kendi_durumu: 409,
  son_owner: 409,
  personel_limiti: 402,
  abonelik_yok: 402,
  davet_bulunamadi: 404,
  uye_bulunamadi: 404,
  hiz_siniri: 429,
};
```

yeni:

```ts
const ERROR_STATUS: Record<string, number> = {
  yetkisiz: 401,
  gecersiz_girdi: 400,
  zaten_uye: 409,
  davet_zaten_var: 409,
  davet_kullanilmis: 409,
  kendi_rolu: 409,
  kendi_durumu: 409,
  son_owner: 409,
  personel_limiti: 402,
  abonelik_yok: 402,
  davet_bulunamadi: 404,
  uye_bulunamadi: 404,
  hiz_siniri: 429,
  // G38 — `organization_members`/`invitations` KARA LİSTEDEDİR: destek
  // oturumundaki bir çağrı trigger'dan `destek_oturumu_yasak` alır ve bu
  // harita onu 403 olarak taşır (_shared/hata-kodlari.ts).
  ...DESTEK_HATA_KODLARI,
};
```

4d. `platform-admin/index.ts` — import: satır 29 (`cors.ts`) satırından ÖNCE ekle:

```ts
import { DESTEK_HATA_KODLARI } from '../_shared/hata-kodlari.ts';
```

`ERROR_STATUS` (satır 53-59) — eski:

```ts
const ERROR_STATUS: Record<string, number> = {
  yetkisiz: 401,
  gecersiz_girdi: 400,
  bulunamadi: 404,
  cakisma: 409,
  gecersiz_durum: 409,
};
```

yeni:

```ts
const ERROR_STATUS: Record<string, number> = {
  yetkisiz: 401,
  gecersiz_girdi: 400,
  bulunamadi: 404,
  cakisma: 409,
  gecersiz_durum: 409,
  // G38 — `admin_set_org_status` aktif destek oturumunda
  // `destek_oturumu_yasak` FIRLATIR (Task 4); bu harita onu 403 olarak taşır.
  ...DESTEK_HATA_KODLARI,
};
```

4e. `manage-lottery/index.ts` — import: satır 21 (`cors.ts`) satırından ÖNCE ekle:

```ts
import { DESTEK_HATA_KODLARI } from '../_shared/hata-kodlari.ts';
```

`ERROR_STATUS` (satır 40-58) — eski:

```ts
const ERROR_STATUS: Record<string, number> = {
  yetkisiz: 401,
  gecersiz_girdi: 400,
  gecersiz_idempotency_key: 400,
  idempotency_gerekli: 400,
  abonelik_yok: 402,
  ozellik_yok: 402,
  limit_asildi: 402,
  kura_bulunamadi: 404,
  basvuru_bulunamadi: 404,
  sinif_bulunamadi: 404,
  kura_kilitli: 409,
  kura_onaylandi: 409,
  kura_onaysiz: 409,
  gecersiz_durum: 409,
  zaten_kayitli: 409,
  donem_kurasi_var: 409,
  havuz_bos: 409,
};
```

yeni:

```ts
const ERROR_STATUS: Record<string, number> = {
  yetkisiz: 401,
  gecersiz_girdi: 400,
  gecersiz_idempotency_key: 400,
  idempotency_gerekli: 400,
  abonelik_yok: 402,
  ozellik_yok: 402,
  limit_asildi: 402,
  kura_bulunamadi: 404,
  basvuru_bulunamadi: 404,
  sinif_bulunamadi: 404,
  kura_kilitli: 409,
  kura_onaylandi: 409,
  kura_onaysiz: 409,
  gecersiz_durum: 409,
  zaten_kayitli: 409,
  donem_kurasi_var: 409,
  havuz_bos: 409,
  // G38 — `errorResult` (satır 60-64) BU haritadan türer: iki literal
  // eklendiği anda trigger istisnası 500 yerine 403 döner; AYRI bir
  // değişiklik GEREKMEZ (_shared/hata-kodlari.ts).
  ...DESTEK_HATA_KODLARI,
};
```

4f. `manage-staff` ile aynı kalıpta — `public-prereg/index.ts` — import: satır 25
(`cors.ts`) satırından ÖNCE ekle:

```ts
import { DESTEK_HATA_KODLARI } from '../_shared/hata-kodlari.ts';
```

`ERROR_STATUS` (satır 43-50) — eski:

```ts
const ERROR_STATUS: Record<string, number> = {
  gecersiz_girdi: 400,
  abonelik_yok: 402,
  ozellik_yok: 402,
  gecersiz_durum: 409,
  erisim_engellendi: 403,
  hiz_siniri: 429,
};
```

yeni:

```ts
const ERROR_STATUS: Record<string, number> = {
  gecersiz_girdi: 400,
  abonelik_yok: 402,
  ozellik_yok: 402,
  gecersiz_durum: 409,
  erisim_engellendi: 403,
  hiz_siniri: 429,
  // G38 — BİÇİMSEL tekdüzelik: bu EF kimliksizdir (anon), destek oturumu
  // trigger'ı anon çağrılarda TETİKLENMEZ; satır yine de yazılır ki
  // "ERROR_STATUS taşıyan her EF" kuralı istisnasız olsun
  // (_shared/hata-kodlari.ts).
  ...DESTEK_HATA_KODLARI,
};
```

4g. `manage-mfa/index.ts` haritası bu görevin **Step 2b**'sinde zaten güncellendi
(7'nin yedincisi) — burada TEKRAR DOKUNULMAZ.

- [ ] **Step 5: `known` dizisi taşıyan iki EF**

5a. `accept-invite/index.ts` (satır 80-83) — eski:

```ts
      const known = ['davet_bulunamadi', 'davet_kullanilmis', 'davet_suresi_dolmus', 'eposta_eslesmiyor', 'yetkisiz'];
      const code = known.find((k) => error.message.includes(k)) ?? 'bilinmeyen';
      const status = code === 'yetkisiz' ? 401 : code === 'davet_bulunamadi' ? 404 : code === 'bilinmeyen' ? 500 : 409;
      return json(status, { error: code });
```

yeni:

```ts
      // G38 — bu EF `ERROR_STATUS` haritası TAŞIMAZ (yerel `known` dizisi +
      // ternary zinciri). `accept_invitation` `organization_members`'a YAZAR
      // ve o tablo destek oturumu KARA LİSTESİNDEDİR: trigger istisnası
      // buradan 403 olarak taşınır (_shared/hata-kodlari.ts anahtarlarıyla
      // AYNI iki literal).
      const known = ['davet_bulunamadi', 'davet_kullanilmis', 'davet_suresi_dolmus', 'eposta_eslesmiyor', 'yetkisiz', 'salt_okuma', 'destek_oturumu_yasak'];
      const code = known.find((k) => error.message.includes(k)) ?? 'bilinmeyen';
      const status =
        code === 'yetkisiz'
          ? 401
          : code === 'davet_bulunamadi'
            ? 404
            : code === 'bilinmeyen'
              ? 500
              : code === 'salt_okuma' || code === 'destek_oturumu_yasak'
                ? 403
                : 409;
      return json(status, { error: code });
```

5b. `create-organization/index.ts` (satır 58-61) — eski:

```ts
      const known = ['yetkisiz', 'gecersiz_girdi'];
      const code = known.find((k) => error.message.includes(k)) ?? 'bilinmeyen';
      const status = code === 'yetkisiz' ? 401 : code === 'gecersiz_girdi' ? 400 : 500;
      return { status, body: { error: code } };
```

yeni:

```ts
      // G38 — `ERROR_STATUS` haritası YOK (yerel `known` dizisi).
      // `create_organization_with_setup` `organization_members` +
      // `subscriptions`'a YAZAR (ikisi de destek oturumu KARA LİSTESİNDE):
      // trigger istisnası buradan 403 olarak taşınır.
      const known = ['yetkisiz', 'gecersiz_girdi', 'salt_okuma', 'destek_oturumu_yasak'];
      const code = known.find((k) => error.message.includes(k)) ?? 'bilinmeyen';
      const status =
        code === 'yetkisiz'
          ? 401
          : code === 'gecersiz_girdi'
            ? 400
            : code === 'salt_okuma' || code === 'destek_oturumu_yasak'
              ? 403
              : 500;
      return { status, body: { error: code } };
```

- [ ] **Step 6: Statik doğrulama — kopya kalmadı, yayılım tam**

Run (repo kökü): `grep -rn "async function resolveRole\|async function fetchActiveRole" supabase/functions/`
Expected: ÇIKTI YOK (9 yerel kopya — 17 çağrı noktası — + `fetchActiveRole`
tamamen gitti; ölçüm Task 5 `_shared/rol.ts` başlığında).

Run (repo kökü): `grep -rn "userId" supabase/functions/ai-assistant/index.ts`
Expected: ÇIKTI YOK (Step 1b silmesi + 1g imza/dispatch dokunuşu).

Run (repo kökü): `grep -rln "DESTEK_HATA_KODLARI" supabase/functions/`
Expected: **16 dosya** — `_shared/hata-kodlari.ts` + `ERROR_STATUS` haritası
taşıyan 15 EF. (Bu 15'in 7'sinde yayılım BİÇİMSEL/İNERTTİR — Task 5'in
"Kesme kuralı" doktrini md.5; sayı bilerek 16'dır, düşürülmez.)

Run (repo kökü): `grep -rn "destek_oturumu_yasak\|salt_okuma" supabase/functions/accept-invite/index.ts supabase/functions/create-organization/index.ts`
Expected: her iki dosyada `known` dizisi + ternary dalı satırları görünür.

Run (repo kökü): `grep -rln "_shared/rol.ts" supabase/functions/`
Expected: **11 dosya** — Task 5'in 8'i + `ai-assistant`, `manage-mfa`,
`lottery-report`.

- [ ] **Step 7: vitest + lint + build**

Run (apps/web içinde): `npm run test -- --run tests/functions/rol-mantik.test.ts tests/ef-cors-guard.test.ts tests/sentry-ctx-guard.test.ts tests/ai-prompt-guard.test.ts`
Expected: PASS — `ef-cors-guard` 21 EF iddiası ve `ai-prompt-guard`
(`ai-assistant/index.ts` metin taraması) korunur.

Run (apps/web içinde): `npm run test`
Expected: tüm paket yeşil; yeni dosya dışında test sayısı DEĞİŞMEZ.

Run (apps/web içinde): `npm run lint`
Expected: 0 hata.

Run (apps/web içinde): `npm run build`
Expected: `tsc --noEmit` + `vite build` başarılı; entry bundle DEĞİŞMEZ
(bu görev yalnız `supabase/functions` altına dokunur — frontend grafiğine
hiçbir modül girmez).

- [ ] **Step 8: Yerel duman — kalan 3 EF + trigger taşıma**

Ön hazırlık ve oturum başlatma **Task 5 Step 17'nin ön hazırlığı + 1. adımıyla
AYNIDIR** (`npx supabase db reset` → `npx supabase functions serve` → org'suz
`padmin-duman@ornek.local` kullanıcısı + bayrak → `PADMIN_JWT` / `OWNER_JWT` →
`admin_start_support_session` ile salt-okuma oturumu). `<HEDEF_ORG>` yine seed
org'dur (`90000000-9999-0000-0000-000000000000`), `<CHILD>` oradan okunur,
`<HEDEF_OKUL_OWNER_ID>` = `demo-mudur` (`90000000-0000-0000-0000-000000000001`).

1. **`ai-assistant` — üretim kesilir:**
```bash
curl -s -X POST "http://127.0.0.1:54321/functions/v1/ai-assistant" -H "Authorization: Bearer $PADMIN_JWT" -H "Content-Type: application/json" -d '{"action":"chat","organization_id":"<HEDEF_ORG>","messages":[{"role":"user","content":"merhaba"}]}'
```
Expected: **403** `{"error":"salt_okuma"}`.
Doğrulama (kota yanmadı): `docker exec -i supabase_db_anaokulu psql -U postgres -d postgres -c "select key, count from rate_limits where key like 'assistant:%';"`
Expected: `assistant:<HEDEF_ORG>` satırı YOK ya da sayacı ARTMAMIŞ.

2. **`ai-assistant` `official-letter` — kesilir:**
```bash
curl -s -X POST "http://127.0.0.1:54321/functions/v1/ai-assistant" -H "Authorization: Bearer $PADMIN_JWT" -H "Content-Type: application/json" -d '{"action":"official-letter","organization_id":"<HEDEF_ORG>","child_id":"00000000-0000-0000-0000-000000000001","konu":"deneme"}'
```
Expected: **403** `{"error":"salt_okuma"}`.

3. **`manage-mfa` `admin-reset` — SALT-OKUMA modunda yasak:**
```bash
curl -s -X POST "http://127.0.0.1:54321/functions/v1/manage-mfa" -H "Authorization: Bearer $PADMIN_JWT" -H "Content-Type: application/json" -d '{"action":"admin-reset","organizationId":"<HEDEF_ORG>","targetUserId":"<HEDEF_OKUL_OWNER_ID>"}'
```
Expected: **401 `yetkisiz`** (AÇIK aal2 kapısı; `PADMIN_JWT` aal1'dir) —
2FA kurulu bir admin JWT'siyle tekrarlandığında **403
`destek_oturumu_yasak`**. Duman raporunda hangi kapının döndüğü AÇIKÇA yazılır.

4. **`lottery-report` — kesilir:**
```bash
curl -s -X POST "http://127.0.0.1:54321/functions/v1/lottery-report" -H "Authorization: Bearer $PADMIN_JWT" -H "Content-Type: application/json" -d '{"organization_id":"<HEDEF_ORG>","lottery_id":"00000000-0000-0000-0000-000000000001"}'
```
Expected: **403** `{"error":"salt_okuma"}` (`kura_bulunamadi` DEĞİL — kesme
RLS sorgusundan ÖNCE).

5. **Trigger taşıma — `manage-child` (salt-okuma yolu):**
```bash
curl -s -X POST "http://127.0.0.1:54321/functions/v1/manage-child" -H "Authorization: Bearer $PADMIN_JWT" -H "Content-Type: application/json" -d '{"action":"create","p":{"organization_id":"<HEDEF_ORG>","first_name":"Duman","last_name":"Test"}}'
```
Expected: **403** `{"error":"salt_okuma"}` — **500 `bilinmeyen` DEĞİL**
(P0001 istisnası `ERROR_STATUS` ile taşındı). İstek gövdesi bu EF'in gerçek
sözleşmesine göre uyarlanır; kanıtlanan şey **kodun 403 dönmesidir**.

6. **Trigger taşıma — `manage-staff` (kara liste):** oturumu yazma moduna al
(Task 5 Step 17 adım 8: `decide_support_write` `p_approve:true`), sonra:
```bash
curl -s -X POST "http://127.0.0.1:54321/functions/v1/manage-staff" -H "Authorization: Bearer $PADMIN_JWT" -H "Content-Type: application/json" -d '{"action":"invite","p":{"organization_id":"<HEDEF_ORG>","email":"duman@ornek.local","role":"teacher"}}'
```
Expected: **403** `{"error":"destek_oturumu_yasak"}` — `invitations` kara
listededir, yazma modu bunu AÇMAZ.

7. **Trigger taşıma — `accept-invite`:** yazma modundaki oturumda, hedef
okula ait geçerli bir davet token'ıyla:
```bash
curl -s -X POST "http://127.0.0.1:54321/functions/v1/accept-invite" -H "Authorization: Bearer $PADMIN_JWT" -H "Content-Type: application/json" -d '{"action":"accept","token":"<GECERLI_TOKEN>"}'
```
Expected: **403** `{"error":"destek_oturumu_yasak"}` (`organization_members`
kara listede) — **500 DEĞİL**.

8. **`platform-admin` oturumda ÇALIŞIR** (kesme yok — panel yolu):
```bash
curl -s -o /dev/null -w "%{http_code}\n" -X POST "http://127.0.0.1:54321/functions/v1/platform-admin" -H "Authorization: Bearer $PADMIN_JWT" -H "Content-Type: application/json" -d '{"action":"reply-support-ticket","p":{"ticket_id":"<HEDEF_ORG_TICKET>","body":"G38 duman yaniti"}}'
```
Expected: **200** (aksiyon adı/gövdesi bu EF'in gerçek sözleşmesine göre
uyarlanır; kanıtlanan şey oturumun panel yolunu ENGELLEMEDİĞİDİR).

9. **Oturumu kapat** (Task 5 Step 17 adım 12) ve `functions serve` sürecini
Ctrl+C ile durdur; askıda kalan Docker konteynerini ELLE temizle.

- [ ] **Step 9: Commit**

```bash
git add supabase/functions/ai-assistant/index.ts supabase/functions/manage-mfa/index.ts supabase/functions/lottery-report/index.ts supabase/functions/manage-child/index.ts supabase/functions/manage-fees/index.ts supabase/functions/manage-staff/index.ts supabase/functions/platform-admin/index.ts supabase/functions/manage-lottery/index.ts supabase/functions/public-prereg/index.ts supabase/functions/accept-invite/index.ts supabase/functions/create-organization/index.ts
git commit -m "feat(destek-oturumu): ai-assistant/manage-mfa/lottery-report kesmeleri ve hata kodu yayilimi (G38 Task 6)

ai-assistant'in fetchActiveRole yardimcisi _shared/rol.ts'e tasindi (4 cagri);
dort uretim aksiyonu Gemini cagrisindan ve kota sayacindan ONCE salt_okuma ile
kesilir. manage-mfa admin-reset her iki modda destek_oturumu_yasak dondurur ve
DEFINER RPC ile kaybolan dolayli aal2 kapisi decodeJwtAal ile ACIK yazildi.
lottery-report oturum farkindaligi kazandi (yetki kapisi degil). 15 ERROR_STATUS
haritasinin kalan 7'sine ve iki known dizisine destek oturumu literalleri
eklendi — trigger istisnasi artik 500 degil 403 tasiniyor.

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```


---


---

### Task 7: Frontend çekirdek — `features/support-session` + `use-platform-admin-self` + sanal üyelik + guards + MutationCache

**Files:**
- Create: `apps/web/src/features/support-session/api.ts`
- Create: `apps/web/src/features/support-session/messages.ts`
- Create: `apps/web/src/features/support-session/use-destek-oturumu.ts`
- Create: `apps/web/src/hooks/use-platform-admin-self.ts`
- Create: `apps/web/tests/features/support-session-messages.test.ts`
- Create: `apps/web/tests/hooks/use-platform-admin-self.test.tsx`
- Create: `apps/web/tests/features/use-destek-oturumu.test.tsx`
- Modify: `apps/web/src/hooks/use-organization.tsx` (sanal üyelik + `status` zinciri)
- Modify: `apps/web/src/routes/guards.tsx` (anahtar+fetcher taşıması + `RequireActiveSubscription` destek dalı)
- Modify: `apps/web/src/providers.tsx` (`createDestekMutationCache`)
- Modify: `apps/web/src/lib/query.ts` (`opts.mutationCache`)
- Modify: `apps/web/src/features/support/zaman.ts` (+`formatDestekSaati`)
- Modify: `apps/web/tests/hooks/use-organization.test.tsx`
- Modify: `apps/web/tests/routes/guards.test.tsx`

**Interfaces:**
- Consumes (Task 2 ve Task 4 migration'larından, imzalar AYNEN):
  `public.get_my_support_session() returns jsonb` ·
  `public.admin_start_support_session(p_org uuid, p_write_requested boolean, p_reason text) returns jsonb` ·
  `public.end_support_session(p_id uuid) returns void` ·
  `public.decide_support_write(p_id uuid, p_approve boolean) returns void` ·
  `public.admin_end_all_support_sessions() returns integer` ·
  tablo `public.support_sessions` (SELECT policy `support_sessions_select`).
  Mevcut frontend yüzeyi: `lib/supabase`, `hooks/use-session`, `components/ui/toast`
  (`toast` sonner yeniden-export'u), `@tanstack/react-query`.
- Produces (Task 8/9/10 bu adları AYNEN kullanır):
  - `features/support-session/api.ts`: `DestekOturumu`, `OkulDestekOturumu`,
    `supportSessionKeys`, `DESTEK_OTURUMU_ISARETI`, `fetchMySupportSession`,
    `startSupportSession`, `endSupportSession`, `decideSupportWrite`,
    `endAllSupportSessions`, `fetchOkulSupportSessions`
  - `features/support-session/messages.ts`: `SUPPORT_SESSION_METIN`,
    `mapSupportSessionError`, **`destekToastKodu`** (iskelete EK — aşağıda gerekçeli)
  - `features/support-session/use-destek-oturumu.ts`: `useDestekOturumu`
  - `hooks/use-platform-admin-self.ts`: `platformAdminSelfKey`, `fetchIsPlatformAdmin`,
    `usePlatformAdminSelf`
  - `hooks/use-organization.tsx`: `Membership.destekOturumu?: DestekOturumu`
  - `features/support/zaman.ts`: `formatDestekSaati(iso: string): string`
  - `lib/query.ts`: `createQueryClient(opts?: { mutationCache?: MutationCache })`
  - `providers.tsx`: **`createDestekMutationCache(): MutationCache`** (iskelete EK)

**İskelete eklenen arayüzler (gerekçe):**
1. `destekToastKodu(error: unknown): 'destek_oturumu_yasak' | 'salt_okuma' | null` —
   iskelet `MutationCache.onError`'ın "mesaj `destek_oturumu_yasak`/`salt_okuma`
   içeriyorsa" kuralını tarif eder ama bu kararı veren SAF fonksiyona ad vermez.
   `mapSupportSessionError` bu iş için kullanılamaz: o HER hatayı bir metne çevirir
   (`bilinmeyen` dahil) — onError'ın "bu benim hatam değil, sus" dalını üretemez.
2. `createDestekMutationCache(): MutationCache` — `providers.tsx`'te kurulan
   `onError`'ın vitest'ten (spec §8.1 "providers MutationCache toast") tam ağaç
   render etmeden çağrılabilmesi için adlandırılmış fabrika. `Providers` bunu kendi
   içinde çağırır; davranış iskeletteki tarifle birebir aynıdır.
3. `SUPPORT_SESSION_METIN.panel.paneldenKapat` — iskelet toast eylem etiketini
   `paneldenKapat` diye anar, spec §6.7 envanterinde bu anahtar YOK. `panel` grubuna
   eklendi (metin: `'Panelden kapat'`).
4. `SUPPORT_SESSION_METIN.kart.izinOnay.aciklama` ve
   `SUPPORT_SESSION_METIN.kart.sonlandirOnay.aciklama` — `ConfirmDialogProps.description`
   ZORUNLU proptur (`components/ui/confirm-dialog.tsx:22`); spec §6.7 bu iki onay
   bloğunda yalnız `baslik` + `onayla` sayıyor. Task 10 derlenebilsin diye eklendi.
5. `SUPPORT_SESSION_METIN.panel.destekOturumu` — `/admin/organizations/:id` başlığındaki
   **5. düğmenin** etiketi (spec §6.5 metni "Destek oturumu"); spec §6.7 envanteri bu
   anahtarı saymamıştı. Ekranda ham string YASAK olduğu için `panel` grubuna eklendi
   (metin: `'Destek oturumu'`). **Task 9 bu anahtarı YALNIZ TÜKETİR** — sözlüğü BU görev
   yazar; Task 9'un Files listesinde `features/support-session/messages.ts` YOKTUR.
6. `SUPPORT_SESSION_METIN.dialog.baslik` **FONKSİYONDUR** (mimar kararı):
   `(okulAd: string) => string`, gövde `` `${okulAd} için destek oturumu başlat` ``.
   Spec §6.7 envanteri ve iskelet parametresiz bir string sayıyordu; Task 9'un bileşeni
   (`<DialogTitle>{dialog.baslik(okulAd)}</DialogTitle>`) ve testi
   (`M.dialog.baslik('Yıldız Anaokulu')`) onu ÇAĞIRIYOR — `as const` bir string
   çağrılabilir olmadığı için üç kaynak (bu sözlük · Task 9 bileşeni · Task 9 testi)
   AYNI imzada birleştirildi. Okul adı diyaloğun BAŞLIĞINDA görünür; `DialogDescription`
   gizlilik uyarısına ayrılmıştır (Task 9 Step 3 gerekçesi).

---

- [ ] **Step 1: Sözlük + saat biçimleyici testini yaz (RED)**

`apps/web/tests/features/support-session-messages.test.ts` (yeni dosya):

```ts
// apps/web/tests/features/support-session-messages.test.ts
// G38 Task 7 — destek oturumu sözlüğü + hata eşlemesi + şerit saat biçimi.
// Kalıp: tests/features/messages.test.ts (sözlük bütünlüğü + mapError sırası)
// — `.includes` sırası spec §6.7'de SABİTLENMİŞTİR, bu dosya onu kilitler.
import { describe, it, expect } from 'vitest';
import {
  SUPPORT_SESSION_METIN,
  mapSupportSessionError,
  destekToastKodu,
} from '../../src/features/support-session/messages';
import { formatDestekSaati } from '../../src/features/support/zaman';

describe('SUPPORT_SESSION_METIN — sözlük bütünlüğü', () => {
  it('hata sözlüğü spec §6.7\'deki 9 anahtarın TAMAMINI taşır', () => {
    expect(Object.keys(SUPPORT_SESSION_METIN.hatalar).sort()).toEqual(
      [
        'bilinmeyen',
        'bulunamadi',
        'cakisma',
        'destek_oturumu_yasak',
        'gecersiz_durum',
        'gecersiz_girdi',
        'limit_asildi',
        'salt_okuma',
        'yetkisiz',
      ].sort(),
    );
  });

  it('şerit modu 4 hâlin tamamını taşır ve metinler boş değildir', () => {
    const mod = SUPPORT_SESSION_METIN.serit.mod;
    expect(Object.keys(mod).sort()).toEqual(
      ['onayBekleniyor', 'reddedildi', 'saltOkuma', 'yazmaAcik'].sort(),
    );
    for (const deger of Object.values(mod)) expect(deger.length).toBeGreaterThan(0);
  });

  it('ConfirmDialog onay etiketleri G37 dersine göre sabittir', () => {
    expect(SUPPORT_SESSION_METIN.kapatOnay.onayla).toBe('Evet, kapat');
    expect(SUPPORT_SESSION_METIN.kart.izinOnay.onayla).toBe('Evet, izin ver');
    expect(SUPPORT_SESSION_METIN.kart.sonlandirOnay.onayla).toBe('Evet, sonlandır');
  });

  it('şablon metinler parametreleri gövdeye yazar', () => {
    expect(SUPPORT_SESSION_METIN.serit.okul('Papatya Anaokulu')).toContain('Papatya Anaokulu');
    expect(SUPPORT_SESSION_METIN.serit.bitis('14:30', 45)).toContain('14:30');
    expect(SUPPORT_SESSION_METIN.serit.bitis('14:30', 45)).toContain('45');
    expect(SUPPORT_SESSION_METIN.dialog.gerekceSayac(12, 200)).toBe('12/200');
    // `dialog.baslik` FONKSİYONDUR (mimar kararı): Task 9'un bileşeni ve testi
    // onu `dialog.baslik(okulAd)` biçiminde ÇAĞIRIR — imza burada kilitlenir.
    expect(SUPPORT_SESSION_METIN.dialog.baslik('Yıldız Anaokulu')).toContain('Yıldız Anaokulu');
  });

  // Task 9 (panel 5. düğmesi) ve providers.tsx (MutationCache toast eylemi) bu
  // iki anahtarı AYNEN tüketir; sözlüğü BU görev yazar (Task 9 messages.ts'e
  // DOKUNMAZ), bu yüzden metinler burada birebir kilitlenir.
  it('panel etiketleri Task 9 + MutationCache sözleşmesiyle birebir aynıdır', () => {
    expect(SUPPORT_SESSION_METIN.panel.destekOturumu).toBe('Destek oturumu');
    expect(SUPPORT_SESSION_METIN.panel.paneldenKapat).toBe('Panelden kapat');
  });
});

describe('mapSupportSessionError', () => {
  it('destek_oturumu_yasak salt_okuma\'dan ÖNCE eşleşir (spec §6.7 sırası)', () => {
    const hata = new Error('destek_oturumu_yasak (salt_okuma bagimli metin)');
    expect(mapSupportSessionError(hata)).toBe(SUPPORT_SESSION_METIN.hatalar.destek_oturumu_yasak);
  });

  it('her literal kendi metnine eşlenir', () => {
    const ciftler: [string, string][] = [
      ['salt_okuma', SUPPORT_SESSION_METIN.hatalar.salt_okuma],
      ['limit_asildi', SUPPORT_SESSION_METIN.hatalar.limit_asildi],
      ['cakisma', SUPPORT_SESSION_METIN.hatalar.cakisma],
      ['gecersiz_durum', SUPPORT_SESSION_METIN.hatalar.gecersiz_durum],
      ['bulunamadi', SUPPORT_SESSION_METIN.hatalar.bulunamadi],
      ['gecersiz_girdi', SUPPORT_SESSION_METIN.hatalar.gecersiz_girdi],
      ['yetkisiz', SUPPORT_SESSION_METIN.hatalar.yetkisiz],
    ];
    for (const [literal, metin] of ciftler) {
      expect(mapSupportSessionError(new Error(`PostgREST: ${literal}`))).toBe(metin);
    }
  });

  it('tanınmayan hata ve Error olmayan girdi bilinmeyen metnine düşer', () => {
    expect(mapSupportSessionError(new Error('boom'))).toBe(SUPPORT_SESSION_METIN.hatalar.bilinmeyen);
    expect(mapSupportSessionError('salt_okuma')).toBe(SUPPORT_SESSION_METIN.hatalar.bilinmeyen);
  });
});

describe('destekToastKodu', () => {
  it('yalnız iki destek literalini tanır, sırası mapSupportSessionError ile aynıdır', () => {
    expect(destekToastKodu(new Error('destek_oturumu_yasak'))).toBe('destek_oturumu_yasak');
    expect(destekToastKodu(new Error('salt_okuma'))).toBe('salt_okuma');
    expect(destekToastKodu(new Error('destek_oturumu_yasak + salt_okuma'))).toBe(
      'destek_oturumu_yasak',
    );
  });

  it('ilgisiz hatada null döner (feature toast\'ları bastırılmaz)', () => {
    expect(destekToastKodu(new Error('gecersiz_girdi'))).toBeNull();
    expect(destekToastKodu('salt_okuma')).toBeNull();
    expect(destekToastKodu(null)).toBeNull();
  });
});

describe('formatDestekSaati', () => {
  it('İstanbul saatiyle "SS:DD" döner', () => {
    // 2026-08-26T09:05:00Z → Europe/Istanbul (+03) → 12:05
    expect(formatDestekSaati('2026-08-26T09:05:00Z')).toBe('12:05');
  });

  it('gece yarısını 00:xx olarak yazar (12 saatlik biçim YOK)', () => {
    // 2026-08-25T21:07:00Z → +03 → 00:07 (ertesi gün)
    expect(formatDestekSaati('2026-08-25T21:07:00Z')).toBe('00:07');
  });
});
```

- [ ] **Step 2: Testi koş, RED olduğunu gör**

Run (apps/web içinde): `npm run test -- --run tests/features/support-session-messages.test.ts`
Expected: FAIL — `Failed to resolve import "../../src/features/support-session/messages"`.

- [ ] **Step 3: Sözlüğü yaz**

`apps/web/src/features/support-session/messages.ts` (yeni dosya):

```ts
// features/support-session/messages.ts — G38 Task 7 (docs/plans/38-destek-oturumu.md;
// spec §6.7). Destek oturumunun TÜM ekran metinleri burada; şerit (components/
// layout/destek-oturumu-seridi.tsx), panel diyaloğu, okul kartı ve
// providers.tsx'teki MutationCache toast'ı AYNI sözlüğü tüketir.
//
// YAPRAK modül: yalnız saf sabitler + saf fonksiyonlar (react/query/supabase
// İTHAL EDİLMEZ) — `providers.tsx` ve `use-organization.tsx` EAGER paketten
// bu dosyaya dokunur, feature yüzeyi giriş chunk'ına sızmamalıdır.
export const SUPPORT_SESSION_METIN = {
  serit: {
    baslik: 'Destek oturumu',
    okul: (ad: string) => `Okul: ${ad}`,
    mod: {
      saltOkuma: 'Salt-okuma',
      yazmaAcik: 'Düzenleme açık',
      onayBekleniyor: 'Düzenleme onayı bekleniyor',
      reddedildi: 'Düzenleme reddedildi',
    },
    bitis: (saat: string, kalanDk: number) => `Bitiş ${saat} (${kalanDk} dk)`,
    saltOkumaNotu: 'Kayıt değiştirilemez; tüm kayıtlar görüntülenebilir.',
    kapat: 'Oturumu kapat',
    paneleDon: 'Panele dön',
    okulaGit: 'Okula git',
    hata: 'Destek oturumu durumu alınamadı',
    yenile: 'Yenile',
  },
  kapatOnay: {
    baslik: 'Destek oturumu kapatılsın mı?',
    aciklama: 'Bu okulun kayıtlarına erişimin hemen sona erer ve platform paneline dönersin.',
    onayla: 'Evet, kapat',
  },
  pil: {
    platformDestegi: 'Platform Desteği',
  },
  dialog: {
    // İskelete EK (#6, mimar kararı): FONKSİYON — Task 9'un bileşeni
    // (`<DialogTitle>{dialog.baslik(okulAd)}</DialogTitle>`) ve testi bunu
    // ÇAĞIRIR; `as const` bir string çağrılabilir olmadığı için imza burada
    // fonksiyona çevrildi. Okul adı BAŞLIKTA; DialogDescription gizlilik
    // uyarısına ayrıldı (spec §6.5'in en ağır bilgi satırı).
    baslik: (okulAd: string) => `${okulAd} için destek oturumu başlat`,
    gerekce: 'Gerekçe',
    gerekceSayac: (uzunluk: number, sinir: number) => `${uzunluk}/${sinir}`,
    yazmaIste: 'Düzenleme izni isteyeceğim (okul onaylamalı)',
    bilgi: {
      sure: 'Süre: 2 saat',
      mod: 'Salt-okuma',
      okulGorur: 'Okul oturumu görür ve kapatabilir',
      gizlilik:
        'Bu oturumda platform ekibi okulun tüm kayıtlarını — gizli bilgiler ve dışa aktarma dahil — görüntüleyebilir; işlem kaydına yazılır.',
    },
    baslat: 'Oturumu başlat',
    iptal: 'Vazgeç',
  },
  panel: {
    // İskelete EK (#5): /admin/organizations/:id başlığındaki 5. düğmenin
    // etiketi (spec §6.5 "Destek oturumu"); §6.7 envanteri bu anahtarı
    // saymamıştı. Task 9 YALNIZ TÜKETİR — sözlük tek kaynak burasıdır.
    destekOturumu: 'Destek oturumu',
    onceKapat: 'Önce açık destek oturumunu kapat',
    okulaGit: 'Okula git',
    // İskelete EK (plan Task 7 "İskelete eklenen arayüzler" #3): MutationCache
    // toast'ının eylem etiketi. Spec §6.1 metni "Panelden kapat"; §6.7 envanteri
    // bu anahtarı saymamıştı.
    paneldenKapat: 'Panelden kapat',
  },
  kart: {
    baslik: 'Platform desteği okulunuzu görüntülüyor',
    baslangic: 'Başlangıç',
    bitis: 'Bitiş',
    gerekce: 'Gerekçe',
    gizlilikNotu: 'Salt-okumada da tüm kayıtlar görüntülenebilir.',
    izinVer: 'Düzenleme izni ver',
    reddet: 'Reddet',
    sonlandir: 'Oturumu sonlandır',
    izinOnay: {
      baslik: 'Düzenleme izni verilsin mi?',
      // İskelete EK (#4) — ConfirmDialog.description ZORUNLU prop.
      aciklama:
        'Platform desteği bu oturum boyunca okulunuzun kayıtlarını değiştirebilir. İzni istediğin an oturumu sonlandırarak geri alabilirsin.',
      onayla: 'Evet, izin ver',
    },
    sonlandirOnay: {
      baslik: 'Destek oturumu sonlandırılsın mı?',
      // İskelete EK (#4) — ConfirmDialog.description ZORUNLU prop.
      aciklama: 'Platform desteğinin okulunuza erişimi hemen sona erer.',
      onayla: 'Evet, sonlandır',
    },
    hata: 'Destek oturumu bilgisi alınamadı',
    tekrarDene: 'Tekrar dene',
  },
  hatalar: {
    salt_okuma: 'Bu destek oturumu salt-okuma; kayıt değiştirilemez.',
    destek_oturumu_yasak: 'Bu işlem destek oturumunda yapılamaz.',
    limit_asildi: 'Günlük destek oturumu sınırına ulaştın (20). Yarın tekrar dene.',
    cakisma: 'Zaten açık bir destek oturumun var; önce onu kapat.',
    gecersiz_durum: 'Bu destek oturumu artık geçerli değil.',
    bulunamadi: 'Destek oturumu bulunamadı.',
    gecersiz_girdi: 'Girdiğin bilgileri kontrol et — gerekçe zorunlu ve en fazla 200 karakter.',
    yetkisiz: 'Bu işlem için yetkin yok.',
    bilinmeyen: 'Bir şeyler ters gitti. Lütfen tekrar dene.',
  },
} as const;

// mapSupportError (features/support/messages.ts:92) kalıbı — `includes`, tam
// eşleşme DEĞİL (PostgREST hata gövdesi literali sarmalar). SIRA spec §6.7'de
// SABİT: `destek_oturumu_yasak` `salt_okuma`'dan ÖNCE gelir (iki literal aynı
// mesajda geçebilir; "yasak" daha dar ve daha bilgilendiricidir).
export function mapSupportSessionError(error: unknown): string {
  if (error instanceof Error) {
    const m = error.message;
    if (m.includes('destek_oturumu_yasak')) return SUPPORT_SESSION_METIN.hatalar.destek_oturumu_yasak;
    if (m.includes('salt_okuma')) return SUPPORT_SESSION_METIN.hatalar.salt_okuma;
    if (m.includes('limit_asildi')) return SUPPORT_SESSION_METIN.hatalar.limit_asildi;
    if (m.includes('cakisma')) return SUPPORT_SESSION_METIN.hatalar.cakisma;
    if (m.includes('gecersiz_durum')) return SUPPORT_SESSION_METIN.hatalar.gecersiz_durum;
    if (m.includes('bulunamadi')) return SUPPORT_SESSION_METIN.hatalar.bulunamadi;
    if (m.includes('gecersiz_girdi')) return SUPPORT_SESSION_METIN.hatalar.gecersiz_girdi;
    if (m.includes('yetkisiz')) return SUPPORT_SESSION_METIN.hatalar.yetkisiz;
  }
  return SUPPORT_SESSION_METIN.hatalar.bilinmeyen;
}

// providers.tsx'teki MutationCache.onError'ın karar fonksiyonu: BU İKİ literal
// dışındaki hiçbir hatada toast BASILMAZ (feature'ların kendi onError'ları
// bastırılmaz — spec §6.1 "küçük çift-toast kabul" kaydı yalnız bu ikisi için).
export function destekToastKodu(error: unknown): 'destek_oturumu_yasak' | 'salt_okuma' | null {
  if (!(error instanceof Error)) return null;
  if (error.message.includes('destek_oturumu_yasak')) return 'destek_oturumu_yasak';
  if (error.message.includes('salt_okuma')) return 'salt_okuma';
  return null;
}
```

- [ ] **Step 4: `formatDestekSaati`'ni ekle**

`apps/web/src/features/support/zaman.ts` — dosyanın SONUNA (mevcut
`formatDestekZamani` gövdesi DEĞİŞMEZ) ekle:

```ts

// G38 Task 7 (spec §6.3) — destek oturumu şeridi yalnız "SS:DD" gösterir
// (tarih şeritte gürültü; oturum en fazla 2 saat sürer). Üçüncü bir kopya
// AÇILMAZ: yukarıdaki `formatDestekZamani` İLE AYNI 'en-GB' + formatToParts
// kalıbı (turkce-yerel bekçisi `.format(` kullanımını arar, formatToParts muaf).
export function formatDestekSaati(iso: string): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Istanbul',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(new Date(iso));
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${get('hour')}:${get('minute')}`;
}
```

- [ ] **Step 5: Testi koş, GREEN**

Run (apps/web içinde): `npm run test -- --run tests/features/support-session-messages.test.ts`
Expected: PASS (12 test).

- [ ] **Step 6: `use-platform-admin-self` testini yaz (RED)**

`apps/web/tests/hooks/use-platform-admin-self.test.tsx` (yeni dosya):

```tsx
// apps/web/tests/hooks/use-platform-admin-self.test.tsx
// G38 Task 7 (spec §6.1) — `platformAdminSelfKey` + `fetchIsPlatformAdmin`
// guards.tsx'ten YAPRAK modüle taşındı; `use-organization` bu ÖNBELLEK
// GİRDİSİNİ okuyup destek oturumu sorgusunu açar. Bu dosya anahtarın
// ['platform-admin','self',userId] literaliyle BİREBİR aynı kaldığını kilitler.
// Kalıp: tests/hooks/use-organization.test.tsx (supabase zincir mock'u + Probe).
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClientProvider, QueryClient } from '@tanstack/react-query';

vi.mock('../../src/lib/supabase', () => ({
  supabase: { from: vi.fn() },
}));

import { supabase } from '../../src/lib/supabase';
import {
  platformAdminSelfKey,
  fetchIsPlatformAdmin,
  usePlatformAdminSelf,
} from '../../src/hooks/use-platform-admin-self';

const mockedFrom = vi.mocked(supabase.from);

function mockProfilesQuery(result: { data: unknown; error: unknown }) {
  const maybeSingle = vi.fn().mockResolvedValue(result);
  const eq = vi.fn(() => ({ maybeSingle }));
  const select = vi.fn(() => ({ eq }));
  mockedFrom.mockReturnValue({ select } as unknown as ReturnType<typeof supabase.from>);
  return { select, eq, maybeSingle };
}

function Probe({ userId }: { userId: string | null }) {
  const { isPlatformAdmin, isPending, isError } = usePlatformAdminSelf(userId);
  return (
    <div>
      <p>bayrak: {isPlatformAdmin === undefined ? 'yok' : String(isPlatformAdmin)}</p>
      <p>pending: {isPending ? 'evet' : 'hayır'}</p>
      <p>hata: {isError ? 'evet' : 'hayır'}</p>
    </div>
  );
}

function renderProbe(userId: string | null) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const view = render(
    <QueryClientProvider client={queryClient}>
      <Probe userId={userId} />
    </QueryClientProvider>,
  );
  return { ...view, queryClient };
}

describe('usePlatformAdminSelf', () => {
  beforeEach(() => vi.clearAllMocks());

  it('anahtar guards.tsx\'in tükettiği literalle birebir aynıdır', () => {
    expect(platformAdminSelfKey('u1')).toEqual(['platform-admin', 'self', 'u1']);
  });

  it('userId null iken sorgu ATILMAZ', () => {
    renderProbe(null);
    expect(mockedFrom).not.toHaveBeenCalled();
    expect(screen.getByText('bayrak: yok')).toBeInTheDocument();
  });

  it('bayrak true ise önbelleğe `true` yazılır (use-organization bu girdiyi okur)', async () => {
    const q = mockProfilesQuery({ data: { is_platform_admin: true }, error: null });
    const { queryClient } = renderProbe('u1');
    await waitFor(() => expect(screen.getByText('bayrak: true')).toBeInTheDocument());
    expect(q.eq).toHaveBeenCalledWith('id', 'u1');
    expect(queryClient.getQueryData(platformAdminSelfKey('u1'))).toBe(true);
  });

  it('bayrak yoksa false döner', async () => {
    mockProfilesQuery({ data: { is_platform_admin: false }, error: null });
    renderProbe('u1');
    await waitFor(() => expect(screen.getByText('bayrak: false')).toBeInTheDocument());
  });

  it('satır bulunamazsa false döner (maybeSingle null)', async () => {
    mockProfilesQuery({ data: null, error: null });
    renderProbe('u1');
    await waitFor(() => expect(screen.getByText('bayrak: false')).toBeInTheDocument());
  });

  it('sorgu hatası isError üretir', async () => {
    mockProfilesQuery({ data: null, error: { message: 'boom' } });
    renderProbe('u1');
    await waitFor(() => expect(screen.getByText('hata: evet')).toBeInTheDocument());
  });

  it('fetchIsPlatformAdmin hata gövdesini `bilinmeyen`e normalize eder', async () => {
    mockProfilesQuery({ data: null, error: { message: 'boom' } });
    await expect(fetchIsPlatformAdmin('u1')).rejects.toThrow('bilinmeyen');
  });
});
```

- [ ] **Step 7: Testi koş, RED olduğunu gör**

Run (apps/web içinde): `npm run test -- --run tests/hooks/use-platform-admin-self.test.tsx`
Expected: FAIL — `Failed to resolve import "../../src/hooks/use-platform-admin-self"`.

- [ ] **Step 8: Yaprak modülü yaz**

`apps/web/src/hooks/use-platform-admin-self.ts` (yeni dosya):

```ts
import { useQuery } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';

// hooks/use-platform-admin-self.ts — G38 Task 7 (spec §6.1). `platformAdminSelfKey`
// + `fetchIsPlatformAdmin` buraya TAŞINDI (kaynak: routes/guards.tsx:184-194);
// guards.tsx artık buradan tüketir. Taşımanın gerekçesi: `hooks/use-organization.tsx`
// destek oturumu sorgusunu açarken AYNI önbellek girdisini okur
// (`queryClient.getQueryData(platformAdminSelfKey(userId)) === true`) — anahtarı
// guards.tsx'ten ithal etseydi guards ↔ use-organization arasında döngüsel import
// oluşurdu (guards zaten use-organization'ı ithal ediyor).
//
// Bundle: bu dosya YAPRAK — yalnız `lib/supabase` + react-query. Sorgu BİLEREK
// `features/platform-admin/api.ts`'ten İTHAL EDİLMEZ (guards.tsx:177-183'teki
// bütçe kararı AYNEN korunur): o dosya yalnız LAZY `/admin/*` rotalarından
// tüketilir, buraya sızarsa giriş chunk'ına tüm panel yüzeyi girer.
export const platformAdminSelfKey = (userId: string) => ['platform-admin', 'self', userId] as const;

export async function fetchIsPlatformAdmin(userId: string): Promise<boolean> {
  const { data, error } = await supabase
    .from('profiles')
    .select('is_platform_admin')
    .eq('id', userId)
    .maybeSingle();
  if (error) throw new Error('bilinmeyen');
  return data?.is_platform_admin === true;
}

export function usePlatformAdminSelf(userId: string | null): {
  isPlatformAdmin: boolean | undefined;
  isPending: boolean;
  isError: boolean;
} {
  const query = useQuery({
    queryKey: platformAdminSelfKey(userId ?? 'yok'),
    queryFn: () => fetchIsPlatformAdmin(userId as string),
    enabled: Boolean(userId),
  });
  return { isPlatformAdmin: query.data, isPending: query.isPending, isError: query.isError };
}
```

- [ ] **Step 9: Testi koş, GREEN**

Run (apps/web içinde): `npm run test -- --run tests/hooks/use-platform-admin-self.test.tsx`
Expected: PASS (7 test).

- [ ] **Step 10: `guards.test.tsx`'e destek oturumu muafiyet testlerini ekle (RED)**

`apps/web/tests/routes/guards.test.tsx` — satır 69 (`const UYELIK = …`) satırından
SONRA ekle:

```tsx
// G38 Task 7 (spec §6.2) — destek oturumundaki sanal üyelik: abonelik kapısı
// UYGULANMAZ (süresi dolmuş okula da destek verilebilmeli). `destekOturumu`
// alan adları features/support-session/api.ts'teki `DestekOturumu` ile birebir.
const DESTEK_UYELIK = {
  organizationId: 'org-1',
  role: 'owner',
  organization: { id: 'org-1', name: 'Okul', logoUrl: null },
  destekOturumu: {
    id: 'ses-1',
    organizationId: 'org-1',
    okulAd: 'Okul',
    logoUrl: null,
    baslangic: '2026-08-26T09:00:00Z',
    bitis: '2999-01-01T00:00:00Z',
    saltOkuma: true,
    yazmaIstendi: false,
    yazmaKarari: null,
    gerekce: 'Fatura sorunu incelemesi',
  },
} as Membership;
```

Aynı dosyada `describe('RequireActiveSubscription', …)` bloğunun SONUNA (bloğun
kapanış `});`'inden ÖNCE) iki test ekle:

```tsx
  // G38 Task 7 (spec §6.2) — destek oturumu abonelik kapısını AŞAR.
  it('destek oturumunda süresi geçmiş abonelikte bile korunan içerik render edilir', async () => {
    mockedOrg.mockReturnValue(orgValue({ memberships: [DESTEK_UYELIK], organization: DESTEK_UYELIK }));
    mockedFetchSubscription.mockResolvedValue(subscriptionInfo({ status: 'cancelled' }));
    renderSubscriptionTree('/panel-rota');
    expect(await screen.findByText('korunan içerik')).toBeInTheDocument();
  });

  it('destek oturumunda abonelik sorgusunun çözülmesi BEKLENMEZ (iskelet yok)', () => {
    mockedOrg.mockReturnValue(orgValue({ memberships: [DESTEK_UYELIK], organization: DESTEK_UYELIK }));
    mockedFetchSubscription.mockReturnValue(new Promise(() => {})); // hiç çözülmez
    renderSubscriptionTree('/panel-rota');
    expect(screen.getByText('korunan içerik')).toBeInTheDocument();
    expect(screen.queryByRole('status', { name: 'Yükleniyor' })).not.toBeInTheDocument();
  });
```

- [ ] **Step 11: Testi koş, RED olduğunu gör**

Run (apps/web içinde): `npm run test -- --run tests/routes/guards.test.tsx`
Expected: FAIL — iki yeni test düşer (biri "abonelik bitti sayfası" yönlendirmesi,
diğeri `role="status"` iskeleti bulur).

- [ ] **Step 12: `guards.tsx`'i düzenle**

`apps/web/src/routes/guards.tsx` — üç nokta:

(a) İmport bloğu (satır 1–12) — `useQuery` KALIR (`RequireActiveSubscription` hâlâ
kullanır), yeni yaprak modül eklenir:

eski (satır 6–8):
```tsx
import { useSession } from '../hooks/use-session';
import { useOrganization } from '../hooks/use-organization';
import { supabase } from '../lib/supabase';
```

yeni:
```tsx
import { useSession } from '../hooks/use-session';
import { useOrganization } from '../hooks/use-organization';
// G38 Task 7 (spec §6.1) — anahtar + fetcher artık hooks/use-platform-admin-self.ts
// YAPRAK modülünde; `use-organization` da AYNI önbellek girdisini okuduğu için
// buradan ithal edilseydi döngüsel import oluşurdu.
import { usePlatformAdminSelf } from '../hooks/use-platform-admin-self';
```

> `supabase` importu SİLİNİR — bu dosyada tek tüketicisi taşınan `fetchIsPlatformAdmin`'di
> (`npm run lint` kullanılmayan importta kırmızı döner).

(b) `RequireActiveSubscription` gövdesi (satır 163–164) — girinti **2 boşluktur**
(dosyada `cat -A` ile doğrulandı); dört boşlukla yazılırsa metin eşleşmez ve
`npm run lint` prettier ihlaliyle kırmızı döner:

eski:
```tsx
  if (abonelikMuafMi(location.pathname)) return <Outlet />;
  if (!orgId || query.isPending) return <FullPageLoading />;
```

yeni:
```tsx
  if (abonelikMuafMi(location.pathname)) return <Outlet />;
  // G38 Task 7 (spec §6.2) — destek oturumu: sanal üyelikte abonelik kapısı
  // UYGULANMAZ. Gerekçe G37'nin "abonelik-muaf destek" kararıyla AYNI: süresi
  // dolmuş bir okula da destek verilebilmelidir. Kontrol sorgu DURUMUNDAN
  // ÖNCE gelir — aksi halde abonelik sorgusu pending'de tam-sayfa iskelet
  // basar ve destek oturumu boyunca ekran kilitlenirdi.
  if (organization?.destekOturumu) return <Outlet />;
  if (!orgId || query.isPending) return <FullPageLoading />;
```

(c) `platformAdminSelfKey` / `fetchIsPlatformAdmin` / `RequirePlatformAdmin`
(satır 172–208) — anahtar + fetcher TAŞINDIĞI için buradan kaldırılır (silme değil,
`hooks/use-platform-admin-self.ts`'e taşıma; Step 8'de yazıldı), guard yeni hook'u
tüketir:

eski (satır 172–208, TAM):
```tsx
// Aşama 13 Görev 4 — platform admin (`/admin/organizations`, §11.1 #23):
// `profiles.is_platform_admin` bayrağını sorgular, değilse `/`'e yönlendirir
// (brief AYNEN). RequireOrg'un DIŞINDA mount edilir (router.tsx) — bu yüzden
// useOrganization'a BAĞIMLI DEĞİL, yalnız useSession.
//
// NOT (bundle bütçesi kararı — bkz. features/platform-admin/api.ts başlığı):
// bu sorgu BİLEREK features/platform-admin/api.ts'ten İTHAL EDİLMEZ — o dosya
// yalnız LAZY `/admin/organizations` rotasından tüketilir; guards.tsx router.tsx'te
// EAGER olduğundan (§10.4b, ~3.5KB marjlı bütçe) burada KENDİ küçük/yerel
// sorgusunu taşır (aşağıda) — `supabase` client zaten bu dosyanın diğer
// guard'larınca (dolaylı olarak use-session/use-organization üzerinden) eager
// pakette mevcut, bu yüzden EK bir bağımlılık YOK.
const platformAdminSelfKey = (userId: string) => ['platform-admin', 'self', userId] as const;

async function fetchIsPlatformAdmin(userId: string): Promise<boolean> {
  const { data, error } = await supabase
    .from('profiles')
    .select('is_platform_admin')
    .eq('id', userId)
    .maybeSingle();
  if (error) throw new Error('bilinmeyen');
  return data?.is_platform_admin === true;
}

export function RequirePlatformAdmin() {
  const { status, session } = useSession();
  const userId = session?.user.id;
  const query = useQuery({
    queryKey: platformAdminSelfKey(userId ?? 'yok'),
    queryFn: () => fetchIsPlatformAdmin(userId as string),
    enabled: Boolean(userId),
  });

  if (status === 'loading' || (Boolean(userId) && query.isPending)) return <FullPageLoading />;
  if (!userId || query.isError || query.data !== true) return <Navigate to="/" replace />;
  return <Outlet />;
}
```

yeni:
```tsx
// Aşama 13 Görev 4 — platform admin (`/admin/organizations`, §11.1 #23):
// `profiles.is_platform_admin` bayrağını sorgular, değilse `/`'e yönlendirir
// (brief AYNEN). RequireOrg'un DIŞINDA mount edilir (router.tsx) — bu yüzden
// useOrganization'a BAĞIMLI DEĞİL, yalnız useSession.
//
// G38 Task 7 (spec §6.1) — anahtar + fetcher `hooks/use-platform-admin-self.ts`
// YAPRAK modülüne TAŞINDI (davranış DEĞİŞMEDİ: aynı queryKey, aynı sorgu, aynı
// `enabled`). Bundle bütçesi kararı da o dosyanın başlığına taşındı: sorgu hâlâ
// `features/platform-admin/api.ts`'ten İTHAL EDİLMEZ. Taşımanın sebebi
// `hooks/use-organization.tsx`'in AYNI önbellek girdisini okuması — anahtar
// burada kalsaydı guards ↔ use-organization döngüsü oluşurdu.
export function RequirePlatformAdmin() {
  const { status, session } = useSession();
  const userId = session?.user.id;
  const { isPlatformAdmin, isPending, isError } = usePlatformAdminSelf(userId ?? null);

  if (status === 'loading' || (Boolean(userId) && isPending)) return <FullPageLoading />;
  if (!userId || isError || isPlatformAdmin !== true) return <Navigate to="/" replace />;
  return <Outlet />;
}
```

- [ ] **Step 13: Guard testlerini koş, GREEN**

Run (apps/web içinde): `npm run test -- --run tests/routes/guards.test.tsx tests/hooks/use-platform-admin-self.test.tsx`
Expected: PASS — `guards.test.tsx` içindeki mevcut `RequirePlatformAdmin` testleri
DAHİL (mock `supabase.from` zinciri taşınan fetcher tarafından aynen kullanılır).

- [ ] **Step 14: `useDestekOturumu` + api testini yaz (RED)**

`apps/web/tests/features/use-destek-oturumu.test.tsx` (yeni dosya):

```tsx
// apps/web/tests/features/use-destek-oturumu.test.tsx
// G38 Task 7 — destek oturumu api'si (RPC eşlemesi + `yetkisiz` sessizliği),
// tek-sahip hook'un `enabled` sözleşmesi ve providers.tsx'teki MutationCache
// toast'ı. Kalıp: tests/hooks/use-organization.test.tsx (supabase mock + Probe).
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider, useMutation } from '@tanstack/react-query';
import type { SessionContextValue } from '../../src/hooks/use-session';

vi.mock('../../src/lib/supabase', () => ({
  supabase: { rpc: vi.fn(), from: vi.fn() },
}));
vi.mock('../../src/hooks/use-session', () => ({ useSession: vi.fn() }));
vi.mock('../../src/components/ui/toast', () => ({
  toast: { error: vi.fn(), success: vi.fn() },
}));

import { supabase } from '../../src/lib/supabase';
import { useSession } from '../../src/hooks/use-session';
import { toast } from '../../src/components/ui/toast';
import {
  fetchMySupportSession,
  startSupportSession,
  endSupportSession,
  decideSupportWrite,
  endAllSupportSessions,
  fetchOkulSupportSessions,
  supportSessionKeys,
  DESTEK_OTURUMU_ISARETI,
} from '../../src/features/support-session/api';
import { useDestekOturumu } from '../../src/features/support-session/use-destek-oturumu';
import { SUPPORT_SESSION_METIN } from '../../src/features/support-session/messages';
import { createQueryClient } from '../../src/lib/query';
import { createDestekMutationCache } from '../../src/providers';

const mockedRpc = vi.mocked(supabase.rpc);
const mockedFrom = vi.mocked(supabase.from);
const mockedUseSession = vi.mocked(useSession);
const mockedToastError = vi.mocked(toast.error);

const RPC_SATIRI = {
  id: 'ses-1',
  organization_id: 'org-9',
  okul_ad: 'Papatya Anaokulu',
  logo_url: null,
  started_at: '2026-08-26T09:00:00Z',
  expires_at: '2026-08-26T11:00:00Z',
  salt_okuma: true,
  write_requested: true,
  write_decision: null,
  reason: 'Fatura sorunu incelemesi',
};

function authenticated(userId = 'u1'): SessionContextValue {
  return { status: 'authenticated', session: { user: { id: userId } } as SessionContextValue['session'] };
}

function Probe({ enabled }: { enabled: boolean }) {
  const { oturum, isPending, isError } = useDestekOturumu({ enabled });
  return (
    <div>
      <p>oturum: {oturum ? `${oturum.okulAd}/${oturum.saltOkuma ? 'salt' : 'yazma'}` : 'yok'}</p>
      <p>pending: {isPending ? 'evet' : 'hayır'}</p>
      <p>hata: {isError ? 'evet' : 'hayır'}</p>
    </div>
  );
}

function renderProbe(enabled: boolean) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const view = render(
    <QueryClientProvider client={queryClient}>
      <Probe enabled={enabled} />
    </QueryClientProvider>,
  );
  return { ...view, queryClient };
}

beforeEach(() => {
  vi.clearAllMocks();
  mockedUseSession.mockReturnValue(authenticated());
});

describe('features/support-session/api', () => {
  it('DESTEK_OTURUMU_ISARETI localStorage anahtarı sabittir', () => {
    expect(DESTEK_OTURUMU_ISARETI).toBe('anaokulu.destek-oturumu');
  });

  it('supportSessionKeys spec §6.1/§6.6 anahtarlarını üretir', () => {
    expect(supportSessionKeys.self('u1')).toEqual(['platform-admin', 'self-session', 'u1']);
    expect(supportSessionKeys.okul('org-9')).toEqual(['org', 'org-9', 'support-session']);
  });

  it('fetchMySupportSession jsonb satırını camelCase modele çevirir', async () => {
    mockedRpc.mockResolvedValue({ data: RPC_SATIRI, error: null } as never);
    await expect(fetchMySupportSession()).resolves.toEqual({
      id: 'ses-1',
      organizationId: 'org-9',
      okulAd: 'Papatya Anaokulu',
      logoUrl: null,
      baslangic: '2026-08-26T09:00:00Z',
      bitis: '2026-08-26T11:00:00Z',
      saltOkuma: true,
      yazmaIstendi: true,
      yazmaKarari: null,
      gerekce: 'Fatura sorunu incelemesi',
    });
    expect(mockedRpc).toHaveBeenCalledWith('get_my_support_session');
  });

  it('fetchMySupportSession: `yetkisiz` hatası SESSİZCE null döner', async () => {
    mockedRpc.mockResolvedValue({ data: null, error: { message: 'yetkisiz' } } as never);
    await expect(fetchMySupportSession()).resolves.toBeNull();
  });

  it('fetchMySupportSession: başka hata fırlatılır', async () => {
    mockedRpc.mockResolvedValue({ data: null, error: { message: 'boom' } } as never);
    await expect(fetchMySupportSession()).rejects.toThrow('boom');
  });

  it('fetchMySupportSession: aktif oturum yoksa (SQL null) null döner', async () => {
    mockedRpc.mockResolvedValue({ data: null, error: null } as never);
    await expect(fetchMySupportSession()).resolves.toBeNull();
  });

  it('startSupportSession RPC parametrelerini ve dönüşü eşler', async () => {
    mockedRpc.mockResolvedValue({ data: { id: 'ses-2', expires_at: '2026-08-26T13:00:00Z' }, error: null } as never);
    await expect(
      startSupportSession({ organizationId: 'org-9', yazmaIste: true, gerekce: 'gerekçe' }),
    ).resolves.toEqual({ id: 'ses-2', bitis: '2026-08-26T13:00:00Z' });
    expect(mockedRpc).toHaveBeenCalledWith('admin_start_support_session', {
      p_org: 'org-9',
      p_write_requested: true,
      p_reason: 'gerekçe',
    });
  });

  it('end/decide/endAll RPC imzalarını AYNEN çağırır', async () => {
    mockedRpc.mockResolvedValue({ data: null, error: null } as never);
    await endSupportSession('ses-1');
    expect(mockedRpc).toHaveBeenCalledWith('end_support_session', { p_id: 'ses-1' });

    await decideSupportWrite('ses-1', true);
    expect(mockedRpc).toHaveBeenCalledWith('decide_support_write', { p_id: 'ses-1', p_approve: true });

    mockedRpc.mockResolvedValue({ data: 3, error: null } as never);
    await expect(endAllSupportSessions()).resolves.toBe(3);
    expect(mockedRpc).toHaveBeenCalledWith('admin_end_all_support_sessions');
  });

  it('fetchOkulSupportSessions süresi dolmuş satırı istemcide süzer', async () => {
    const gelecek = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    const gecmis = new Date(Date.now() - 60 * 1000).toISOString();
    const is_ = vi.fn().mockResolvedValue({
      data: [
        { id: 's1', organization_id: 'org-9', started_at: gecmis, expires_at: gelecek, write_requested: false, write_decision: null, reason: 'a' },
        { id: 's2', organization_id: 'org-9', started_at: gecmis, expires_at: gecmis, write_requested: false, write_decision: null, reason: 'b' },
      ],
      error: null,
    });
    const eq = vi.fn(() => ({ is: is_ }));
    const select = vi.fn(() => ({ eq }));
    mockedFrom.mockReturnValue({ select } as unknown as ReturnType<typeof supabase.from>);

    const sonuc = await fetchOkulSupportSessions('org-9');
    expect(sonuc).toHaveLength(1);
    expect(sonuc[0].id).toBe('s1');
    // Kolon listesi SABİT (spec §6.6): admin_id istemciye İNMEZ.
    expect(select).toHaveBeenCalledWith(
      'id, organization_id, started_at, expires_at, write_requested, write_decision, reason',
    );
    expect(is_).toHaveBeenCalledWith('ended_at', null);
  });
});

describe('useDestekOturumu', () => {
  it('enabled false iken RPC HİÇ çağrılmaz ve oturum null döner', () => {
    renderProbe(false);
    expect(mockedRpc).not.toHaveBeenCalled();
    expect(screen.getByText('oturum: yok')).toBeInTheDocument();
  });

  it('enabled false iken ÖNBELLEKTEKİ eski veri de dönmez (donmuş şerit yok)', async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    queryClient.setQueryData(supportSessionKeys.self('u1'), {
      id: 'ses-1', organizationId: 'org-9', okulAd: 'Papatya Anaokulu', logoUrl: null,
      baslangic: '2026-08-26T09:00:00Z', bitis: '2026-08-26T11:00:00Z',
      saltOkuma: true, yazmaIstendi: false, yazmaKarari: null, gerekce: 'x',
    });
    render(
      <QueryClientProvider client={queryClient}>
        <Probe enabled={false} />
      </QueryClientProvider>,
    );
    expect(screen.getByText('oturum: yok')).toBeInTheDocument();
  });

  it('enabled true iken RPC çağrılır ve oturum modeli döner', async () => {
    mockedRpc.mockResolvedValue({ data: RPC_SATIRI, error: null } as never);
    renderProbe(true);
    await waitFor(() =>
      expect(screen.getByText('oturum: Papatya Anaokulu/salt')).toBeInTheDocument(),
    );
    expect(mockedRpc).toHaveBeenCalledTimes(1);
  });

  it('`yetkisiz` cevabında hata durumu ÜRETİLMEZ (bayraksız kullanıcı sessiz)', async () => {
    mockedRpc.mockResolvedValue({ data: null, error: { message: 'yetkisiz' } } as never);
    renderProbe(true);
    await waitFor(() => expect(screen.getByText('pending: hayır')).toBeInTheDocument());
    expect(screen.getByText('hata: hayır')).toBeInTheDocument();
    expect(screen.getByText('oturum: yok')).toBeInTheDocument();
  });

  it('gerçek hata isError üretir', async () => {
    mockedRpc.mockResolvedValue({ data: null, error: { message: 'boom' } } as never);
    renderProbe(true);
    await waitFor(() => expect(screen.getByText('hata: evet')).toBeInTheDocument());
  });
});

describe('providers — MutationCache destek toast\'ı', () => {
  function MutasyonProbe({ hata }: { hata: string }) {
    const m = useMutation({
      mutationFn: async () => {
        throw new Error(hata);
      },
    });
    return <button onClick={() => m.mutate()}>çalıştır</button>;
  }

  async function calistir(hata: string) {
    const queryClient = createQueryClient({ mutationCache: createDestekMutationCache() });
    render(
      <QueryClientProvider client={queryClient}>
        <MutasyonProbe hata={hata} />
      </QueryClientProvider>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'çalıştır' }));
  }

  it('salt_okuma hatasında "Panelden kapat" eylemli toast basar', async () => {
    await calistir('salt_okuma');
    await waitFor(() => expect(mockedToastError).toHaveBeenCalledTimes(1));
    expect(mockedToastError).toHaveBeenCalledWith(
      SUPPORT_SESSION_METIN.hatalar.salt_okuma,
      expect.objectContaining({
        action: expect.objectContaining({ label: SUPPORT_SESSION_METIN.panel.paneldenKapat }),
      }),
    );
  });

  it('destek_oturumu_yasak hatasında kendi metnini basar', async () => {
    await calistir('destek_oturumu_yasak');
    await waitFor(() => expect(mockedToastError).toHaveBeenCalledTimes(1));
    expect(mockedToastError.mock.calls[0][0]).toBe(
      SUPPORT_SESSION_METIN.hatalar.destek_oturumu_yasak,
    );
  });

  it('ilgisiz hatada toast BASILMAZ (feature onError\'ları bastırılmaz)', async () => {
    await calistir('gecersiz_girdi');
    await waitFor(() => expect(screen.getByRole('button', { name: 'çalıştır' })).toBeInTheDocument());
    expect(mockedToastError).not.toHaveBeenCalled();
  });
});
```

- [ ] **Step 15: Testi koş, RED olduğunu gör**

Run (apps/web içinde): `npm run test -- --run tests/features/use-destek-oturumu.test.tsx`
Expected: FAIL — `Failed to resolve import "../../src/features/support-session/api"`
ve `createDestekMutationCache is not exported`.

- [ ] **Step 16: `features/support-session/api.ts`'i yaz**

`apps/web/src/features/support-session/api.ts` (yeni dosya):

```ts
import { supabase } from '../../lib/supabase';

// features/support-session/api.ts — G38 Task 7 (docs/plans/38-destek-oturumu.md;
// spec §6.1/§6.5/§6.6). Destek oturumunun TEK veri kapısı: 5 RPC + okul
// tarafındaki `support_sessions` SELECT'i.
//
// YAPRAK modül: yalnız `lib/supabase` (react / react-query / messages İTHAL
// EDİLMEZ) — `hooks/use-organization.tsx` ve `providers.tsx` EAGER pakettedir;
// hook `use-destek-oturumu.ts`'te AYRI dosyada yaşar ki bu dosyayı ithal eden
// yaprak tüketiciler (ör. şeridin kapatma çağrısı) react-query'yi çekmesin.
// (features/notifications/api.ts ve features/support/zaman.ts ile AYNI disiplin.)
//
// SPEC SAPMASI (bilinçli, §6.1): spec "`okulAd` ayrıca TAŞINMAZ —
// `organization.name` tek kaynak" der; `DestekOturumu` yine de `okulAd` +
// `logoUrl` taşır. Gerekçe: şerit AdminShell'de de çizilir ve orada org bağlamı
// YOKTUR (spec §6.3 "AdminShell org-bağımlı parça taşımaz"); `useOrganization`
// tüketilemediği için okul adının TEK kaynağı `get_my_support_session()`'ın
// `okul_ad`/`logo_url` alanlarıdır. Sanal üyeliği de bu iki alan besler
// (`organizations` satırına AYRI bir sorgu ATILMAZ).

export interface DestekOturumu {
  id: string;
  organizationId: string;
  okulAd: string;
  logoUrl: string | null;
  baslangic: string;
  bitis: string;
  saltOkuma: boolean;
  yazmaIstendi: boolean;
  yazmaKarari: 'approved' | 'rejected' | null;
  gerekce: string;
}

// `get_my_support_session()` jsonb sözleşmesi (Task 2 migration'ı) — anahtarlar
// snake_case; `salt_okuma` sunucuda `write_decision is distinct from 'approved'`
// olarak hesaplanır (istemci bu kararı TEKRAR ÜRETMEZ).
interface DestekOturumuSatiri {
  id: string;
  organization_id: string;
  okul_ad: string;
  logo_url: string | null;
  started_at: string;
  expires_at: string;
  salt_okuma: boolean;
  write_requested: boolean;
  write_decision: 'approved' | 'rejected' | null;
  reason: string;
}

// §10.2 istisnası (use-organization.tsx başlığındaki AYNI gerekçe): `self`
// anahtarı org'u ÇÖZEN sorgunun anahtarıdır — kullanıcıyla başlar. `okul`
// anahtarı ise org'ludur (['org', orgId, ...] kalıbı).
export const supportSessionKeys = {
  self: (userId: string) => ['platform-admin', 'self-session', userId] as const,
  okul: (orgId: string) => ['org', orgId, 'support-session'] as const,
};

// Oturum başlatma diyaloğunda (Task 9) yazılır, oturum bitişinde (Task 8 şeridi)
// silinir: `use-organization`'ın oturum sorgusunu açan üç koşuldan biri.
export const DESTEK_OTURUMU_ISARETI = 'anaokulu.destek-oturumu';

export async function fetchMySupportSession(): Promise<DestekOturumu | null> {
  const { data, error } = await supabase.rpc('get_my_support_session');
  if (error) {
    // Platform admin OLMAYAN kullanıcı `yetkisiz` alır — bu bir arıza değil,
    // "senin oturumun yok" cevabıdır (spec §6.1): sessizce null, şerit ÇİZİLMEZ.
    if (error.message.includes('yetkisiz')) return null;
    throw new Error(error.message);
  }
  if (!data) return null;
  const satir = data as unknown as DestekOturumuSatiri;
  return {
    id: satir.id,
    organizationId: satir.organization_id,
    okulAd: satir.okul_ad,
    logoUrl: satir.logo_url,
    baslangic: satir.started_at,
    bitis: satir.expires_at,
    saltOkuma: satir.salt_okuma,
    yazmaIstendi: satir.write_requested,
    yazmaKarari: satir.write_decision,
    gerekce: satir.reason,
  };
}

export async function startSupportSession(input: {
  organizationId: string;
  yazmaIste: boolean;
  gerekce: string;
}): Promise<{ id: string; bitis: string }> {
  const { data, error } = await supabase.rpc('admin_start_support_session', {
    p_org: input.organizationId,
    p_write_requested: input.yazmaIste,
    p_reason: input.gerekce,
  });
  if (error) throw new Error(error.message);
  const satir = data as unknown as { id: string; expires_at: string };
  return { id: satir.id, bitis: satir.expires_at };
}

export async function endSupportSession(id: string): Promise<void> {
  const { error } = await supabase.rpc('end_support_session', { p_id: id });
  if (error) throw new Error(error.message);
}

export async function decideSupportWrite(id: string, onay: boolean): Promise<void> {
  const { error } = await supabase.rpc('decide_support_write', { p_id: id, p_approve: onay });
  if (error) throw new Error(error.message);
}

export async function endAllSupportSessions(): Promise<number> {
  const { data, error } = await supabase.rpc('admin_end_all_support_sessions');
  if (error) throw new Error(error.message);
  return (data as unknown as number | null) ?? 0;
}

// ═══════════ Okul tarafı (spec §6.6 — PlatformDestekKarti, Task 10) ═══════════

export interface OkulDestekOturumu {
  id: string;
  organizationId: string;
  baslangic: string;
  bitis: string;
  yazmaIstendi: boolean;
  yazmaKarari: 'approved' | 'rejected' | null;
  gerekce: string;
}

interface OkulDestekOturumuSatiri {
  id: string;
  organization_id: string;
  started_at: string;
  expires_at: string;
  write_requested: boolean;
  write_decision: 'approved' | 'rejected' | null;
  reason: string;
}

// Kolon listesi SABİT (spec §6.6): `admin_id` istemciye İNMEZ — okul için
// "Platform desteği" yeterli, destek personelinin kimliği sızdırılmaz.
// `ended_at is null` sunucu süzgeci + `expires_at > now` İSTEMCİ süzgeci:
// cron 5 dakikada bir koştuğu için süresi dolmuş satır kısa süre açık kalabilir,
// kart o pencerede "hayalet oturum" göstermemelidir.
const OKUL_KOLONLARI =
  'id, organization_id, started_at, expires_at, write_requested, write_decision, reason';

export async function fetchOkulSupportSessions(orgId: string): Promise<OkulDestekOturumu[]> {
  const { data, error } = await supabase
    .from('support_sessions')
    .select(OKUL_KOLONLARI)
    .eq('organization_id', orgId)
    .is('ended_at', null);
  if (error) throw new Error(error.message);
  const simdi = Date.now();
  return (data as unknown as OkulDestekOturumuSatiri[])
    .filter((row) => new Date(row.expires_at).getTime() > simdi)
    .map((row) => ({
      id: row.id,
      organizationId: row.organization_id,
      baslangic: row.started_at,
      bitis: row.expires_at,
      yazmaIstendi: row.write_requested,
      yazmaKarari: row.write_decision,
      gerekce: row.reason,
    }));
}
```

- [ ] **Step 17: Tek sahip hook'u yaz**

`apps/web/src/features/support-session/use-destek-oturumu.ts` (yeni dosya):

```ts
import { useQuery } from '@tanstack/react-query';
import { useSession } from '../../hooks/use-session';
import { fetchMySupportSession, supportSessionKeys, type DestekOturumu } from './api';

// features/support-session/use-destek-oturumu.ts — G38 Task 7 (spec §6.1).
// Destek oturumunun TEK SAHİBİ: queryKey/queryFn/poll aralığı YALNIZ burada
// tanımlıdır; `hooks/use-organization.tsx` (sanal üyelik), `app-shell`/
// `admin-shell` şeridi ve `/admin/organizations/:id` düğmeleri AYNI hook'u
// tüketir → tek sorgu, tek önbellek girdisi.
//
// `enabled` BİLEREK parametredir (hook kendi karar vermez): kapı üyelik
// sorgusunun çözülmesine bağlıdır ve o bilgi yalnız `use-organization`'da
// vardır. AdminShell `RequirePlatformAdmin` altında olduğundan orada `enabled`
// her zaman true'dur.
//
// `enabled` false iken `data` DÖNDÜRÜLMEZ (`null`): oturum bittikten sonra
// önbellekte kalan eski satır "donmuş şerit" üretmesin (spec §6.1).
export function useDestekOturumu(opts: { enabled: boolean }): {
  oturum: DestekOturumu | null;
  isPending: boolean;
  isError: boolean;
  refetch: () => void;
} {
  const { session } = useSession();
  const userId = session?.user.id;
  const etkin = opts.enabled && Boolean(userId);

  const query = useQuery({
    queryKey: supportSessionKeys.self(userId ?? 'yok'),
    queryFn: fetchMySupportSession,
    enabled: etkin,
    // Çoklu sekme: her sekme kendi 30 sn poll'unu taşır; bir sekmede kapatma
    // diğerinde ≤ 30 sn gecikir (spec §6.1 kabulü — `storage` olayı dinlenmez).
    refetchInterval: 30_000,
  });

  return {
    oturum: etkin ? (query.data ?? null) : null,
    isPending: query.isPending,
    isError: query.isError,
    refetch: () => void query.refetch(),
  };
}
```

- [ ] **Step 18: `lib/query.ts`'i genişlet**

`apps/web/src/lib/query.ts` — TAM yeni içerik:

eski (16 satır):
```ts
import { QueryClient } from '@tanstack/react-query';

// teknik-mimari.md §10.2 — tüm okuma TanStack Query. Varsayılanlar:
// retry 1 (auth/RLS hatasında üç kez denemek anlamsız), staleTime 30 sn,
// odak değişiminde otomatik refetch kapalı (tablet kullanımında gürültü).
export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: 1,
        staleTime: 30_000,
        refetchOnWindowFocus: false,
      },
    },
  });
}
```

yeni:
```ts
import { QueryClient, type MutationCache } from '@tanstack/react-query';

// teknik-mimari.md §10.2 — tüm okuma TanStack Query. Varsayılanlar:
// retry 1 (auth/RLS hatasında üç kez denemek anlamsız), staleTime 30 sn,
// odak değişiminde otomatik refetch kapalı (tablet kullanımında gürültü).
//
// G38 Task 7 (spec §6.1) — `mutationCache` DIŞARIDAN verilir: destek oturumu
// toast'ı `providers.tsx`'te kurulur, bu dosya YAPRAK kalır (`features/` ASLA
// ithal etmez). Parametre verilmezse davranış eskisiyle birebir aynıdır
// (QueryClient kendi varsayılan MutationCache'ini üretir).
export function createQueryClient(opts?: { mutationCache?: MutationCache }): QueryClient {
  return new QueryClient({
    mutationCache: opts?.mutationCache,
    defaultOptions: {
      queries: {
        retry: 1,
        staleTime: 30_000,
        refetchOnWindowFocus: false,
      },
    },
  });
}
```

- [ ] **Step 19: `providers.tsx`'e MutationCache'i ekle**

`apps/web/src/providers.tsx` — TAM yeni içerik:

eski (21 satır):
```tsx
import { useState, type ReactNode } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { createQueryClient } from './lib/query';
import { SessionProvider } from './hooks/use-session';
import { OrganizationProvider } from './hooks/use-organization';
import { LocationProvider } from './hooks/use-locations';

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(createQueryClient);
  return (
    <QueryClientProvider client={queryClient}>
      <SessionProvider>
        {/* G20 Faz 4A — LocationProvider OrganizationProvider'ın İÇİNDE
            mount edilir: aktif org'a bağımlı (locations sorgusu orgId ister). */}
        <OrganizationProvider>
          <LocationProvider>{children}</LocationProvider>
        </OrganizationProvider>
      </SessionProvider>
    </QueryClientProvider>
  );
}
```

yeni:
```tsx
import { useState, type ReactNode } from 'react';
import { QueryClientProvider, MutationCache } from '@tanstack/react-query';
import { createQueryClient } from './lib/query';
import { SessionProvider } from './hooks/use-session';
import { OrganizationProvider } from './hooks/use-organization';
import { LocationProvider } from './hooks/use-locations';
import { toast } from './components/ui/toast';
import { SUPPORT_SESSION_METIN, destekToastKodu } from './features/support-session/messages';

// G38 Task 7 (spec §6.1) — destek oturumu yazma reddi TEK yerde toast'a
// çevrilir. Salt-okumada bir yazma denemesi DB'den `salt_okuma` (statement
// trigger) ya da `destek_oturumu_yasak` (kara liste) ile döner; ekranlar bu
// literalleri TEK TEK tanımak zorunda kalmasın diye global MutationCache
// dinler. `usePermission` DOKUNULMAZ (§6.1) — düğmeler gizlenmez, kullanıcı
// denemesini yapar ve dürüst bir hata görür.
//
// Feature'ların KENDİ `onError` toast'ları bastırılmaz (küçük çift-toast spec
// kaydıyla KABUL); `destekToastKodu` bu iki literal dışında null döndüğü için
// diğer hatalarda buradan HİÇBİR toast çıkmaz.
//
// Eylem "Panelden kapat": şerit görünmeyen kabul edilen boşlukta (işaretsiz
// yeni tarayıcıda okul kabuğunu açan üyelikli platform admin) kullanıcıyı
// /admin'e götürür — AdminShell şeridi her zaman çalışır. `window.location.
// assign` BİLİNÇLİ: Providers router ağacının DIŞINDADIR, `useNavigate` burada
// çağrılamaz (main.tsx:22-27).
export function createDestekMutationCache(): MutationCache {
  return new MutationCache({
    onError: (error) => {
      const kod = destekToastKodu(error);
      if (!kod) return;
      toast.error(SUPPORT_SESSION_METIN.hatalar[kod], {
        action: {
          label: SUPPORT_SESSION_METIN.panel.paneldenKapat,
          onClick: () => window.location.assign('/admin'),
        },
      });
    },
  });
}

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(() =>
    createQueryClient({ mutationCache: createDestekMutationCache() }),
  );
  return (
    <QueryClientProvider client={queryClient}>
      <SessionProvider>
        {/* G20 Faz 4A — LocationProvider OrganizationProvider'ın İÇİNDE
            mount edilir: aktif org'a bağımlı (locations sorgusu orgId ister). */}
        <OrganizationProvider>
          <LocationProvider>{children}</LocationProvider>
        </OrganizationProvider>
      </SessionProvider>
    </QueryClientProvider>
  );
}
```

- [ ] **Step 19b: Mesajı normalize eden YAZMA yollarını tara (spec §6.1)**

Spec §6.1'in son cümlesi planı açıkça görevlendirir: global toast'ın çalışması,
feature api'lerinin `throw new Error(error.message)` kalıbına bağlıdır. Bir MUTASYON
yolu hata gövdesini `'bilinmeyen'` gibi sabit bir metne normalize ederse `salt_okuma` /
`destek_oturumu_yasak` literali kaybolur, `destekToastKodu` `null` döner ve
`createDestekMutationCache` SESSİZCE hiçbir şey basmaz.

Run (apps/web içinde):
`grep -rn "throw new Error('bilinmeyen')" src/features src/hooks src/routes`

Expected: yalnız **OKUMA (query)** yolları çıkar — bugünkü ölçüm dört isabet:
`src/features/auth/api.ts:94`, `src/features/platform-admin/api.ts:259`,
`src/hooks/use-organization.tsx:46` (`fetchMemberships`) ve Task 7'de guards.tsx'ten
TAŞINAN `src/hooks/use-platform-admin-self.ts` (`fetchIsPlatformAdmin`). Dördü de
`useQuery` besler, hiçbiri `useMutation` gövdesi değildir → tarama TEMİZ.

Bir MUTASYON yolu çıkarsa: o çağrı `throw new Error(error.message)` biçimine
çevrilir (mesaj KORUNUR), değişiklik aynı commit'e girer ve kapanış raporunun
§6'sına yazılır. Çıkmazsa rapora "spec §6.1 taraması temiz — 4 isabetin dördü de
okuma yolu" satırı düşülür.

- [ ] **Step 20: Testi koş, GREEN**

Run (apps/web içinde): `npm run test -- --run tests/features/use-destek-oturumu.test.tsx`
Expected: PASS (17 test).

- [ ] **Step 21: `use-organization` testini genişlet (RED)**

`apps/web/tests/hooks/use-organization.test.tsx` — üç blok değişir.

(a) supabase mock'u (satır 7–9):

eski:
```tsx
vi.mock('../../src/lib/supabase', () => ({
  supabase: { from: vi.fn() },
}));
```

yeni:
```tsx
// G38 Task 7 — provider artık `get_my_support_session` RPC'sini de tüketebiliyor
// (destek oturumu sanal üyeliği); mock `rpc` OLMADAN kalırsa hook TypeError
// atardı. `rpc` çağrı SAYACI aynı zamanda spec §6.1'in "üyelikli kullanıcıda
// ek istek SIFIR" ölçütünün kanıtıdır.
vi.mock('../../src/lib/supabase', () => ({
  supabase: { from: vi.fn(), rpc: vi.fn() },
}));
```

(b) `mockedFrom` tanımından (satır 21) SONRA ekle:

```tsx
const mockedRpc = vi.mocked(supabase.rpc);

// G38 Task 7 — `get_my_support_session()` jsonb sözleşmesi (Task 2 migration'ı).
const OTURUM_SATIRI = {
  id: 'ses-1',
  organization_id: 'org-9',
  okul_ad: 'Destek Okulu',
  logo_url: null,
  started_at: '2026-08-26T09:00:00Z',
  expires_at: '2999-01-01T00:00:00Z',
  salt_okuma: true,
  write_requested: false,
  write_decision: null,
  reason: 'Fatura sorunu incelemesi',
};
```

(c) `Probe` (satır 40–52) — destek satırı eklenir:

eski:
```tsx
function Probe() {
  const { status, organization, memberships, setActiveOrganization } = useOrganization();
  const { can } = usePermission();
  return (
    <div>
      <p>durum: {status}</p>
      <p>aktif: {organization ? `${organization.organization.name} (${organization.role})` : 'yok'}</p>
      <p>üyelik: {memberships.length}</p>
      <p>çocuk-ekleme: {can('child.create') ? 'evet' : 'hayır'}</p>
      <button onClick={() => setActiveOrganization('org-2')}>org-2 seç</button>
    </div>
  );
}
```

yeni:
```tsx
function Probe() {
  const { status, organization, memberships, setActiveOrganization } = useOrganization();
  const { can } = usePermission();
  return (
    <div>
      <p>durum: {status}</p>
      <p>aktif: {organization ? `${organization.organization.name} (${organization.role})` : 'yok'}</p>
      <p>üyelik: {memberships.length}</p>
      <p>çocuk-ekleme: {can('child.create') ? 'evet' : 'hayır'}</p>
      {/* G38 Task 7 — sanal üyelik göstergesi (destek oturumu). */}
      <p>destek: {organization?.destekOturumu ? organization.destekOturumu.id : 'yok'}</p>
      <p>ilk: {memberships[0] ? memberships[0].organizationId : 'yok'}</p>
      <button onClick={() => setActiveOrganization('org-2')}>org-2 seç</button>
    </div>
  );
}
```

(d) Dosyanın SONUNA yeni describe ekle (mevcut `describe('useOrganization + usePermission', …)`
bloğunun kapanışından SONRA):

```tsx
// ═══════════════ G38 Task 7 — destek oturumu sanal üyeliği ═══════════════
// spec §6.1: oturum sorgusu ÜYELİK SORGUSU ÇÖZÜLDÜKTEN SONRA ve yalnız üç
// koşuldan biri sağlanınca açılır; sanal üyelik memo'da find'dan ÖNCE kısa
// devre eder; setActiveOrganization oturumda no-op; `status` zinciri oturum
// sorgusunu kapsar (RequireOrg F5'te /no-organization'a düşmez).
describe('useOrganization — destek oturumu (G38)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
  });

  it('üyelikli kullanıcıda oturum RPC\'si HİÇ çağrılmaz (pending penceresi dahil)', async () => {
    mockedUseSession.mockReturnValue(authenticated());
    mockMembershipQuery({ data: ROWS, error: null });
    renderProbe();
    // (i) pending penceresi — üyelik henüz çözülmedi.
    expect(mockedRpc).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.getByText('durum: ready')).toBeInTheDocument());
    // (ii) çözüldükten sonra da: memberships.length > 0, işaret yok, önbellekte
    // platform admin bayrağı yok → kapı KAPALI.
    expect(mockedRpc).not.toHaveBeenCalled();
    expect(screen.getByText('destek: yok')).toBeInTheDocument();
  });

  it('üyeliksiz kullanıcıda oturum sorgusu açılır ve sanal üyelik aktif olur', async () => {
    mockedUseSession.mockReturnValue(authenticated());
    mockMembershipQuery({ data: [], error: null });
    mockedRpc.mockResolvedValue({ data: OTURUM_SATIRI, error: null } as never);
    renderProbe();
    await waitFor(() => expect(screen.getByText('destek: ses-1')).toBeInTheDocument());
    expect(mockedRpc).toHaveBeenCalledWith('get_my_support_session');
    expect(screen.getByText('aktif: Destek Okulu (owner)')).toBeInTheDocument();
    expect(screen.getByText('üyelik: 1')).toBeInTheDocument();
    expect(screen.getByText('durum: ready')).toBeInTheDocument();
  });

  it('işaret varken sanal üyelik listenin BAŞINA gelir ve bayat localStorage kazanamaz', async () => {
    window.localStorage.setItem('anaokulu.destek-oturumu', '1');
    window.localStorage.setItem('anaokulu.aktif-org-id', 'org-2');
    mockedUseSession.mockReturnValue(authenticated());
    mockMembershipQuery({ data: ROWS, error: null });
    mockedRpc.mockResolvedValue({ data: OTURUM_SATIRI, error: null } as never);
    renderProbe();
    await waitFor(() => expect(screen.getByText('destek: ses-1')).toBeInTheDocument());
    // Kısa devre: bayat `org-2` (gerçek üyelik) SEÇİLMEZ.
    expect(screen.getByText('aktif: Destek Okulu (owner)')).toBeInTheDocument();
    expect(screen.getByText('ilk: org-9')).toBeInTheDocument();
    expect(screen.getByText('üyelik: 3')).toBeInTheDocument();
  });

  it('destek oturumunda setActiveOrganization NO-OP (localStorage yazılmaz)', async () => {
    window.localStorage.setItem('anaokulu.destek-oturumu', '1');
    mockedUseSession.mockReturnValue(authenticated());
    mockMembershipQuery({ data: ROWS, error: null });
    mockedRpc.mockResolvedValue({ data: OTURUM_SATIRI, error: null } as never);
    renderProbe();
    await waitFor(() => expect(screen.getByText('destek: ses-1')).toBeInTheDocument());

    await userEvent.click(screen.getByRole('button', { name: 'org-2 seç' }));

    expect(screen.getByText('aktif: Destek Okulu (owner)')).toBeInTheDocument();
    expect(window.localStorage.getItem('anaokulu.aktif-org-id')).toBeNull();
  });

  it('oturum sorgusu pending iken status `loading` kalır (RequireOrg /no-organization\'a DÜŞMEZ)', async () => {
    mockedUseSession.mockReturnValue(authenticated());
    mockMembershipQuery({ data: [], error: null });
    mockedRpc.mockReturnValue(new Promise(() => {}) as never); // hiç çözülmez
    renderProbe();
    await waitFor(() => expect(mockedRpc).toHaveBeenCalled());
    expect(screen.getByText('durum: loading')).toBeInTheDocument();
    expect(screen.getByText('üyelik: 0')).toBeInTheDocument();
  });

  it('oturum yoksa (RPC null) üyeliksiz kullanıcı ready + boş listeye düşer', async () => {
    mockedUseSession.mockReturnValue(authenticated());
    mockMembershipQuery({ data: [], error: null });
    mockedRpc.mockResolvedValue({ data: null, error: null } as never);
    renderProbe();
    await waitFor(() => expect(screen.getByText('durum: ready')).toBeInTheDocument());
    expect(screen.getByText('üyelik: 0')).toBeInTheDocument();
    expect(screen.getByText('destek: yok')).toBeInTheDocument();
  });
});
```

- [ ] **Step 22: Testi koş, RED olduğunu gör**

Run (apps/web içinde): `npm run test -- --run tests/hooks/use-organization.test.tsx`
Expected: FAIL — yeni describe'ın 5 testi düşer (`destek: yok` beklenirken düğüm yok /
`üyeliksiz` senaryoda RPC hiç çağrılmaz). Mevcut 5 test PASS kalır.

- [ ] **Step 23: `use-organization.tsx`'i yaz**

`apps/web/src/hooks/use-organization.tsx` — TAM yeni içerik (114 → aşağıdaki gövde):

```tsx
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { Role } from '@shared/roles';
import { supabase } from '../lib/supabase';
import { useSession } from './use-session';
import { platformAdminSelfKey } from './use-platform-admin-self';
import { useDestekOturumu } from '../features/support-session/use-destek-oturumu';
import { DESTEK_OTURUMU_ISARETI, type DestekOturumu } from '../features/support-session/api';

// G16 (07 raporu S1 kararı) — `organizations.slug` SELECT'ten ve tipten
// çıkarıldı: hiçbir ekran/rota tüketmiyordu, iki sorguda boşuna taşınıyordu.
// Kolon DB'de durur (ileride "okul.alanadi" fikri kapanmasın diye).
//
// G38 Task 7 (spec §6.1) — `destekOturumu`: yalnız SANAL üyelikte doludur.
// Gerçek üyeliklerde HİÇ set edilmez; ekranlar "destek oturumundayım" sorusunu
// tek bir yerden (`organization?.destekOturumu`) sorar.
export interface Membership {
  organizationId: string;
  role: Role;
  organization: { id: string; name: string; logoUrl: string | null };
  destekOturumu?: DestekOturumu;
}

export interface OrganizationContextValue {
  status: 'loading' | 'ready' | 'error';
  memberships: Membership[];
  organization: Membership | null;
  setActiveOrganization: (organizationId: string) => void;
  refetch: () => void;
}

interface MembershipRow {
  organization_id: string;
  role: Role;
  organizations: { id: string; name: string; logo_url: string | null };
}

const ACTIVE_ORG_KEY = 'anaokulu.aktif-org-id';

// §10.2 istisnası (plan Global Constraints): bu sorgu org'u ÇÖZEN sorgudur —
// key kullanıcıyla başlar. Org'lu tüm sonraki sorgular ['org', orgId, ...].
export const membershipKeys = {
  all: (userId: string) => ['user', userId, 'memberships'] as const,
};

async function fetchMemberships(userId: string): Promise<Membership[]> {
  // RLS zaten kendi org'larına daraltır; user_id/status filtresi istemci
  // sözleşmesidir (org'daki DİĞER üyelerin satırları da SELECT'e açık).
  const { data, error } = await supabase
    .from('organization_members')
    .select('organization_id, role, organizations(id, name, logo_url)')
    .eq('user_id', userId)
    .eq('status', 'active');
  if (error) throw new Error('bilinmeyen');
  return (data as unknown as MembershipRow[]).map((row) => ({
    organizationId: row.organization_id,
    role: row.role,
    organization: {
      id: row.organizations.id,
      name: row.organizations.name,
      logoUrl: row.organizations.logo_url,
    },
  }));
}

const OrganizationContext = createContext<OrganizationContextValue | null>(null);

export function OrganizationProvider({ children }: { children: ReactNode }) {
  const { status: sessionStatus, session } = useSession();
  const userId = session?.user.id;
  const queryClient = useQueryClient();
  const [storedOrgId, setStoredOrgId] = useState<string | null>(() =>
    window.localStorage.getItem(ACTIVE_ORG_KEY),
  );

  const query = useQuery({
    queryKey: membershipKeys.all(userId ?? 'anonim'),
    queryFn: () => fetchMemberships(userId as string),
    enabled: sessionStatus === 'authenticated' && Boolean(userId),
  });

  const gercekUyelikler = useMemo(() => query.data ?? [], [query.data]);

  // G38 Task 7 (spec §6.1) — destek oturumu sorgusunun KAPISI. Üyelik sorgusu
  // ÇÖZÜLDÜKTEN SONRA değerlendirilir:
  //  (i)  pending penceresinde `gercekUyelikler` [] olduğundan `isSuccess`
  //       kapısı erken tetiklenmeyi engeller — her kullanıcıya +1 RPC ve
  //       açılış gecikmesi OLMAZ (vitest: mock çağrı sayacı 0);
  //  (ii) işaret oturum başlatma diyaloğunda yazılır, bitişte silinir; sahte
  //       bir işaret yalnız TEK `yetkisiz` RPC'ye mal olur;
  //  (iii) `RequirePlatformAdmin`'in ısıttığı önbellek girdisi işaretsiz
  //       durumda da /admin'den gelen admin'i yakalar.
  // Anahtar `hooks/use-platform-admin-self.ts` YAPRAK modülünden gelir —
  // `features/platform-admin/api.ts`'in `platformAdminKeys`'i BURAYA
  // İTHAL EDİLMEZ (bundle bütçesi; guards.tsx'teki AYNI karar).
  const oturumSorgusuEtkin =
    query.isSuccess &&
    (gercekUyelikler.length === 0 ||
      window.localStorage.getItem(DESTEK_OTURUMU_ISARETI) === '1' ||
      queryClient.getQueryData(platformAdminSelfKey(userId ?? 'yok')) === true);

  const { oturum, isPending: oturumPending } = useDestekOturumu({ enabled: oturumSorgusuEtkin });

  // Sanal üyelik: rol 'owner' (sunucu tarafında `current_role()` da 'owner'
  // döndürür — §3.2 enjeksiyonu), okul adı/logosu oturumun kendisinden gelir
  // (`organizations` satırına ayrı bir sorgu ATILMAZ).
  const sanalUyelik = useMemo<Membership | null>(() => {
    if (!oturum) return null;
    return {
      organizationId: oturum.organizationId,
      role: 'owner' as Role,
      organization: { id: oturum.organizationId, name: oturum.okulAd, logoUrl: oturum.logoUrl },
      destekOturumu: oturum,
    };
  }, [oturum]);

  const memberships = useMemo(
    () => (sanalUyelik ? [sanalUyelik, ...gercekUyelikler] : gercekUyelikler),
    [sanalUyelik, gercekUyelikler],
  );

  const organization = useMemo(() => {
    // KISA DEVRE (spec §6.1): oturum varken find'a HİÇ inilmez — bayat
    // localStorage'daki admin'in KENDİ okulu destek oturumunu ezemez.
    if (sanalUyelik) return sanalUyelik;
    if (memberships.length === 0) return null;
    return memberships.find((m) => m.organizationId === storedOrgId) ?? memberships[0];
  }, [sanalUyelik, memberships, storedOrgId]);

  const setActiveOrganization = useCallback(
    (organizationId: string) => {
      // Destek oturumunda NO-OP: aktif org oturumun hedefidir, kullanıcı
      // seçemez; localStorage'a da yazılmaz (oturum bitince temizlenecek
      // bayat bir anahtar bırakmamak için — şerit zaten siliyor).
      if (sanalUyelik) return;
      if (!memberships.some((m) => m.organizationId === organizationId)) return;
      window.localStorage.setItem(ACTIVE_ORG_KEY, organizationId);
      setStoredOrgId(organizationId);
    },
    [memberships, sanalUyelik],
  );

  // `status` zinciri oturum sorgusunu KAPSAR — aksi halde üyeliksiz platform
  // admin F5'te bir an `ready` + `memberships: []` görünür ve `RequireOrg`
  // onu `/no-organization`'a yollardı. `oturumSorgusuEtkin` false iken
  // (üyelikli sıradan kullanıcı) zincire HİÇ girilmez, gecikme olmaz.
  const status: OrganizationContextValue['status'] =
    sessionStatus === 'loading' ||
    (sessionStatus === 'authenticated' &&
      (query.isPending || (oturumSorgusuEtkin && oturumPending)))
      ? 'loading'
      : query.isError
        ? 'error'
        : 'ready';

  const value = useMemo<OrganizationContextValue>(
    () => ({
      status,
      memberships,
      organization,
      setActiveOrganization,
      refetch: () => void query.refetch(),
    }),
    [status, memberships, organization, setActiveOrganization, query],
  );

  return <OrganizationContext.Provider value={value}>{children}</OrganizationContext.Provider>;
}

export function useOrganization(): OrganizationContextValue {
  const ctx = useContext(OrganizationContext);
  if (!ctx) throw new Error('useOrganization yalnız <OrganizationProvider> içinde kullanılabilir');
  return ctx;
}
```

- [ ] **Step 24: Testi koş, GREEN**

Run (apps/web içinde): `npm run test -- --run tests/hooks/use-organization.test.tsx`
Expected: PASS (5 mevcut + 6 yeni test).

- [ ] **Step 25: Task 7 dokunuşlarının komşularını koş**

Run (apps/web içinde): `npm run test -- --run tests/hooks tests/routes/guards.test.tsx tests/features/support-session-messages.test.ts tests/features/use-destek-oturumu.test.tsx tests/ui/layout.test.tsx tests/ui/sidebar.test.tsx`
Expected: PASS — `layout.test.tsx`/`sidebar.test.tsx` bu görevde DEĞİŞMEDİ ama
`use-organization`/`guards` mock sözleşmesini tüketiyorlar; kırmızı dönerse `Membership`
tipine eklenen OPSİYONEL alan bir yerde zorunlu sanılmıştır — düzelt.

- [ ] **Step 26: Tip denetimi + lint + build (bundle ölçümü)**

Run (apps/web içinde): `npx tsc --noEmit -p tsconfig.json` ve `npm run lint` ve `npm run build`
Expected: 0 hata; build çıktısındaki giriş (entry) chunk boyutu ≤ 260 KB.
**Rapora yaz:** bugünkü taban 228.77 KB → Task 7 sonrası ölçülen değer (eager dokunuşlar:
`use-organization` + `guards` + `providers` + `lib/query` + yeni iki yaprak modül).

- [ ] **Step 27: Commit**

```bash
git add apps/web/src/features/support-session apps/web/src/hooks/use-platform-admin-self.ts apps/web/src/hooks/use-organization.tsx apps/web/src/routes/guards.tsx apps/web/src/providers.tsx apps/web/src/lib/query.ts apps/web/src/features/support/zaman.ts apps/web/tests/features/support-session-messages.test.ts apps/web/tests/features/use-destek-oturumu.test.tsx apps/web/tests/hooks/use-platform-admin-self.test.tsx apps/web/tests/hooks/use-organization.test.tsx apps/web/tests/routes/guards.test.tsx
git commit -m "feat(destek-oturumu): sanal uyelik, tek sahip oturum hook'u, guard muafiyeti ve MutationCache toast'i (G38 Task 7)

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---

### Task 8: Şerit + iki kabuk + sidebar pili + topbar çıkış kancası + zil satırı

**Files:**
- Create: `apps/web/src/components/layout/destek-oturumu-seridi.tsx`
- Create: `apps/web/tests/components/destek-oturumu-seridi.test.tsx`
- Modify: `apps/web/src/components/layout/app-shell.tsx`
- Modify: `apps/web/src/components/layout/admin-shell.tsx`
- Modify: `apps/web/src/components/layout/sidebar.tsx`
- Modify: `apps/web/src/components/layout/topbar.tsx`
- Modify: `apps/web/src/components/layout/notification-bell.tsx`
- Modify: `apps/web/src/components/layout/messages.ts`
- Modify: `apps/web/src/features/notifications/api.ts`
- Modify: `apps/web/tests/components/admin-shell.test.tsx`
- Modify: `apps/web/tests/ui/kabuk-bildirim.test.tsx`
- Modify: `apps/web/tests/ui/sidebar.test.tsx`
- Modify: `apps/web/tests/ui/layout.test.tsx` (Topbar çıkış kancası testi — iskeletteki
  "(varsa) sidebar/topbar testleri" kalemi; Topbar'ın çıkış akışı BU dosyada test edilir)

**Interfaces:**
- Consumes: Task 7'nin TAMAMI (`useDestekOturumu`, `endSupportSession`,
  `supportSessionKeys`, `DESTEK_OTURUMU_ISARETI`, `SUPPORT_SESSION_METIN`,
  `mapSupportSessionError`, `Membership.destekOturumu`), `features/support/zaman.ts`
  `formatDestekSaati`, mevcut `components/ui/{button,confirm-dialog,badge}`,
  `components/ui/toast` (`toast`).
- Produces:
  - `components/layout/destek-oturumu-seridi.tsx`:
    `export function DestekOturumuSeridi({ kabuk }: { kabuk: 'okul' | 'admin' })`
  - `features/notifications/api.ts`: `PendingCounts.destek_yazma_onayi?: number`
  - `components/layout/messages.ts`: `LAYOUT_METIN.bildirim.satir.destekYazmaOnayi`

---

- [ ] **Step 1: Şerit testini yaz (RED)**

`apps/web/tests/components/destek-oturumu-seridi.test.tsx` (yeni dosya):

```tsx
// apps/web/tests/components/destek-oturumu-seridi.test.tsx
// G38 Task 8 (spec §6.3) — kalıcı kırmızı destek oturumu şeridi: 4 mod, hata
// durumu (fail-visible), kabuk-özel ikinci düğme, "Oturumu kapat" akışı
// (navigate ÖNCE, localStorage/invalidate SONRA) ve `bitis` geçince kapanış.
//
// Hook MOCK'LANMAZ: `fetchMySupportSession` mock'lanır ve durum geçişleri
// GERÇEK önbellek üzerinden sürülür — "vardı → yok" effect'i ancak böyle
// sınanabilir (mock'lanan hook iki render arasında değer değiştiremez).
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import type { SessionContextValue } from '../../src/hooks/use-session';
import type { OrganizationContextValue, Membership } from '../../src/hooks/use-organization';

vi.mock('../../src/lib/supabase', () => ({
  supabase: { rpc: vi.fn(), from: vi.fn() },
}));
vi.mock('../../src/hooks/use-session', () => ({ useSession: vi.fn() }));
vi.mock('../../src/hooks/use-organization', () => ({ useOrganization: vi.fn() }));
vi.mock('../../src/components/ui/toast', () => ({
  toast: { error: vi.fn(), success: vi.fn() },
  Toaster: () => null,
}));
vi.mock('../../src/features/support-session/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/support-session/api')>();
  return { ...actual, fetchMySupportSession: vi.fn(), endSupportSession: vi.fn() };
});

import { useSession } from '../../src/hooks/use-session';
import { useOrganization } from '../../src/hooks/use-organization';
import { toast } from '../../src/components/ui/toast';
import {
  fetchMySupportSession,
  endSupportSession,
  supportSessionKeys,
  type DestekOturumu,
} from '../../src/features/support-session/api';
import { SUPPORT_SESSION_METIN } from '../../src/features/support-session/messages';
import { DestekOturumuSeridi } from '../../src/components/layout/destek-oturumu-seridi';

const mockedUseSession = vi.mocked(useSession);
const mockedUseOrganization = vi.mocked(useOrganization);
const mockedFetch = vi.mocked(fetchMySupportSession);
const mockedEnd = vi.mocked(endSupportSession);
const mockedToastError = vi.mocked(toast.error);

function oturum(partial: Partial<DestekOturumu> = {}): DestekOturumu {
  return {
    id: 'ses-1',
    organizationId: 'org-9',
    okulAd: 'Papatya Anaokulu',
    logoUrl: null,
    baslangic: new Date(Date.now() - 10 * 60 * 1000).toISOString(),
    bitis: new Date(Date.now() + 45 * 60 * 1000).toISOString(),
    saltOkuma: true,
    yazmaIstendi: false,
    yazmaKarari: null,
    gerekce: 'Fatura sorunu incelemesi',
    ...partial,
  };
}

function uyelik(destekOturumu?: DestekOturumu): Membership {
  return {
    organizationId: 'org-9',
    role: 'owner',
    organization: { id: 'org-9', name: 'Papatya Anaokulu', logoUrl: null },
    ...(destekOturumu ? { destekOturumu } : {}),
  };
}

function orgValue(partial: Partial<OrganizationContextValue> = {}): OrganizationContextValue {
  return {
    status: 'ready',
    memberships: [],
    organization: null,
    setActiveOrganization: vi.fn(),
    refetch: vi.fn(),
    ...partial,
  };
}

function kur(kabuk: 'okul' | 'admin') {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter(
    [
      { path: '/', element: <DestekOturumuSeridi kabuk={kabuk} /> },
      { path: '/admin', element: <p>panel ana sayfa</p> },
      { path: '/admin/organizations/:id', element: <p>okul detayı</p> },
    ],
    { initialEntries: ['/'] },
  );
  const view = render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return { ...view, queryClient, router };
}

beforeEach(() => {
  vi.clearAllMocks();
  window.localStorage.clear();
  mockedUseSession.mockReturnValue({
    status: 'authenticated',
    session: { user: { id: 'u1' } } as SessionContextValue['session'],
  });
  mockedUseOrganization.mockReturnValue(orgValue());
});

describe('DestekOturumuSeridi — görünürlük ve modlar', () => {
  it('aktif oturum yoksa hiçbir şey çizilmez', async () => {
    mockedFetch.mockResolvedValue(null);
    const { container } = kur('admin');
    await waitFor(() => expect(mockedFetch).toHaveBeenCalled());
    expect(container.querySelector('[role="status"]')).toBeNull();
  });

  it('okul kabuğunda üyelikte destekOturumu YOKSA sorgu HİÇ açılmaz', async () => {
    mockedUseOrganization.mockReturnValue(orgValue({ memberships: [uyelik()], organization: uyelik() }));
    kur('okul');
    await waitFor(() => expect(screen.queryByText(SUPPORT_SESSION_METIN.serit.baslik)).toBeNull());
    expect(mockedFetch).not.toHaveBeenCalled();
  });

  it('salt-okuma modu: başlık, okul adı, mod, bitiş+kalan dk ve not gösterilir', async () => {
    mockedFetch.mockResolvedValue(oturum());
    kur('admin');
    const serit = await screen.findByRole('status');
    expect(serit).toHaveTextContent(SUPPORT_SESSION_METIN.serit.baslik);
    expect(serit).toHaveTextContent(SUPPORT_SESSION_METIN.serit.okul('Papatya Anaokulu'));
    expect(serit).toHaveTextContent(SUPPORT_SESSION_METIN.serit.mod.saltOkuma);
    expect(serit).toHaveTextContent(SUPPORT_SESSION_METIN.serit.saltOkumaNotu);
    expect(serit).toHaveTextContent('45 dk');
  });

  it('yazma açık modu: "Düzenleme açık" ve salt-okuma notu YOK', async () => {
    mockedFetch.mockResolvedValue(oturum({ saltOkuma: false, yazmaIstendi: true, yazmaKarari: 'approved' }));
    kur('admin');
    const serit = await screen.findByRole('status');
    expect(serit).toHaveTextContent(SUPPORT_SESSION_METIN.serit.mod.yazmaAcik);
    expect(serit).not.toHaveTextContent(SUPPORT_SESSION_METIN.serit.saltOkumaNotu);
  });

  it('onay bekleniyor modu', async () => {
    mockedFetch.mockResolvedValue(oturum({ yazmaIstendi: true, yazmaKarari: null }));
    kur('admin');
    expect(await screen.findByText(SUPPORT_SESSION_METIN.serit.mod.onayBekleniyor)).toBeInTheDocument();
  });

  it('reddedildi modu', async () => {
    mockedFetch.mockResolvedValue(oturum({ yazmaIstendi: true, yazmaKarari: 'rejected' }));
    kur('admin');
    expect(await screen.findByText(SUPPORT_SESSION_METIN.serit.mod.reddedildi)).toBeInTheDocument();
  });

  it('sorgu HATASINDA şerit yine çizilir (fail-visible) ve Yenile yeniden dener', async () => {
    mockedFetch.mockRejectedValue(new Error('boom'));
    kur('admin');
    expect(await screen.findByText(SUPPORT_SESSION_METIN.serit.hata)).toBeInTheDocument();
    mockedFetch.mockResolvedValue(oturum());
    await userEvent.click(screen.getByRole('button', { name: SUPPORT_SESSION_METIN.serit.yenile }));
    expect(await screen.findByText(SUPPORT_SESSION_METIN.serit.okul('Papatya Anaokulu'))).toBeInTheDocument();
  });
});

describe('DestekOturumuSeridi — kabuk farkları', () => {
  it('admin kabuğunda "Okula git" düğmesi `/`e götürür', async () => {
    mockedFetch.mockResolvedValue(oturum());
    const { router } = kur('admin');
    await userEvent.click(await screen.findByRole('button', { name: SUPPORT_SESSION_METIN.serit.okulaGit }));
    expect(router.state.location.pathname).toBe('/');
    expect(screen.queryByRole('button', { name: SUPPORT_SESSION_METIN.serit.paneleDon })).toBeNull();
  });

  it('okul kabuğunda "Panele dön" düğmesi `/admin`e götürür', async () => {
    const aktif = oturum();
    mockedUseOrganization.mockReturnValue(
      orgValue({ memberships: [uyelik(aktif)], organization: uyelik(aktif) }),
    );
    mockedFetch.mockResolvedValue(aktif);
    const { router } = kur('okul');
    await userEvent.click(await screen.findByRole('button', { name: SUPPORT_SESSION_METIN.serit.paneleDon }));
    expect(router.state.location.pathname).toBe('/admin');
  });
});

describe('DestekOturumuSeridi — kapanış', () => {
  it('"Oturumu kapat" → onay → RPC → ÖNCE yönlendirme, SONRA localStorage temizliği', async () => {
    window.localStorage.setItem('anaokulu.aktif-org-id', 'org-9');
    window.localStorage.setItem('active_location:org-9', 'loc-1');
    window.localStorage.setItem('anaokulu.destek-oturumu', '1');
    mockedFetch.mockResolvedValue(oturum());
    mockedEnd.mockResolvedValue(undefined);
    const { router } = kur('admin');

    await userEvent.click(await screen.findByRole('button', { name: SUPPORT_SESSION_METIN.serit.kapat }));
    await userEvent.click(await screen.findByRole('button', { name: SUPPORT_SESSION_METIN.kapatOnay.onayla }));

    await waitFor(() => expect(mockedEnd).toHaveBeenCalledWith('ses-1'));
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/organizations/org-9'));
    expect(window.localStorage.getItem('anaokulu.aktif-org-id')).toBeNull();
    expect(window.localStorage.getItem('active_location:org-9')).toBeNull();
    expect(window.localStorage.getItem('anaokulu.destek-oturumu')).toBeNull();
  });

  it('RPC hatasında toast basılır ve yönlendirme YAPILMAZ', async () => {
    mockedFetch.mockResolvedValue(oturum());
    mockedEnd.mockRejectedValue(new Error('gecersiz_durum'));
    const { router } = kur('admin');

    await userEvent.click(await screen.findByRole('button', { name: SUPPORT_SESSION_METIN.serit.kapat }));
    await userEvent.click(await screen.findByRole('button', { name: SUPPORT_SESSION_METIN.kapatOnay.onayla }));

    await waitFor(() =>
      expect(mockedToastError).toHaveBeenCalledWith(SUPPORT_SESSION_METIN.hatalar.gecersiz_durum),
    );
    expect(router.state.location.pathname).toBe('/');
  });

  it('`bitis` geçince şerit kaybolur ve kapanış yan etkileri çalışır', async () => {
    window.localStorage.setItem('anaokulu.aktif-org-id', 'org-9');
    mockedFetch.mockResolvedValue(oturum());
    const { router, queryClient } = kur('admin');
    await screen.findByRole('status');

    act(() => {
      queryClient.setQueryData(
        supportSessionKeys.self('u1'),
        oturum({ bitis: new Date(Date.now() - 1000).toISOString() }),
      );
    });

    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/organizations/org-9'));
    expect(screen.queryByRole('status')).toBeNull();
    expect(window.localStorage.getItem('anaokulu.aktif-org-id')).toBeNull();
  });

  it('okul kapatınca (poll null döner) da aynı kapanış akışı çalışır', async () => {
    mockedFetch.mockResolvedValue(oturum());
    const { router, queryClient } = kur('admin');
    await screen.findByRole('status');

    act(() => {
      queryClient.setQueryData(supportSessionKeys.self('u1'), null);
    });

    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/organizations/org-9'));
  });
});
```

- [ ] **Step 2: Testi koş, RED olduğunu gör**

Run (apps/web içinde): `npm run test -- --run tests/components/destek-oturumu-seridi.test.tsx`
Expected: FAIL — `Failed to resolve import "../../src/components/layout/destek-oturumu-seridi"`.

- [ ] **Step 3: Şerit bileşenini yaz**

`apps/web/src/components/layout/destek-oturumu-seridi.tsx` (yeni dosya):

```tsx
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import { Button } from '../ui/button';
import { ConfirmDialog } from '../ui/confirm-dialog';
import { toast } from '../ui/toast';
import { useSession } from '../../hooks/use-session';
import { useOrganization } from '../../hooks/use-organization';
import { useDestekOturumu } from '../../features/support-session/use-destek-oturumu';
import {
  DESTEK_OTURUMU_ISARETI,
  endSupportSession,
  supportSessionKeys,
} from '../../features/support-session/api';
import {
  SUPPORT_SESSION_METIN,
  mapSupportSessionError,
} from '../../features/support-session/messages';
import { formatDestekSaati } from '../../features/support/zaman';

// components/layout/destek-oturumu-seridi.tsx — G38 Task 8 (spec §6.3).
// Destek oturumu boyunca İKİ kabukta da (AppShell + AdminShell) tepede duran
// KALICI kırmızı şerit. Yeni `ui/` primitifi AÇILMAZ: `TrialBanner`
// (app-shell.tsx:40-61) kalıbı — `role="status"`, `data-print-hidden`, tam
// genişlik, `flex flex-wrap` (375 px'te okul adı `truncate`, düğmeler alt
// satıra sarar).
//
// TrialBanner'ın "sessiz null" kalıbı burada KULLANILMAZ: sorgu hata verirse
// şerit YİNE çizilir (fail-visible) — kullanıcı "acaba oturum kapandı mı?"
// belirsizliğinde bırakılamaz.
//
// Oturum bitişinin YAN ETKİLERİ burada yaşar (spec §6.1): OrganizationProvider
// router ağacının DIŞINDADIR (main.tsx:22-27), orada `useNavigate` çağrılamaz.
// Tek `useEffect` ÜÇ yolu birden kapsar: "Oturumu kapat", okulun kapatması /
// süre dolumu (poll null döner) ve istemci saatine göre `bitis`in geçmesi.

const SERIT_SINIF =
  'flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-semantic-danger/30 ' +
  'bg-semantic-danger-bg px-4 py-2 text-caption text-semantic-danger';

// hooks/use-locations.tsx'teki `activeLocationStorageKey` dışa açık DEĞİL
// (yalnız `LocationContext` export edilir) — biçim BİREBİR kopyalanır.
function aktifKampusAnahtari(orgId: string): string {
  return `active_location:${orgId}`;
}

export function DestekOturumuSeridi({ kabuk }: { kabuk: 'okul' | 'admin' }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { session } = useSession();
  const userId = session?.user.id;
  // AdminShell'de org bağımlılığı EKLENMEZ (spec §6.3): `organization` YALNIZ
  // okul kabuğunun `enabled` kapısında okunur. Hook koşulsuz çağrılır (React
  // kuralı) — OrganizationProvider zaten uygulama geneli mount'tur (providers.tsx).
  const { organization } = useOrganization();
  const enabled = kabuk === 'admin' ? true : Boolean(organization?.destekOturumu);

  const { oturum, isError, refetch } = useDestekOturumu({ enabled });

  const [onayAcik, setOnayAcik] = useState(false);
  const [kapatiliyor, setKapatiliyor] = useState(false);
  // Kalan süre istemci saatinden hesaplanır; 30 sn'de bir tazelenir.
  const [simdi, setSimdi] = useState(() => Date.now());
  const oncekiRef = useRef<{ id: string; organizationId: string } | null>(null);

  useEffect(() => {
    const zamanlayici = window.setInterval(() => setSimdi(Date.now()), 30_000);
    return () => window.clearInterval(zamanlayici);
  }, []);

  const aktifOturum = oturum && new Date(oturum.bitis).getTime() > simdi ? oturum : null;

  useEffect(() => {
    if (aktifOturum) {
      oncekiRef.current = {
        id: aktifOturum.id,
        organizationId: aktifOturum.organizationId,
      };
      return;
    }
    const onceki = oncekiRef.current;
    if (!onceki) return;
    oncekiRef.current = null;

    // SIRA ÖNEMLİ (spec §6.1): ÖNCE yönlendirme — okul rotaları düşer,
    // Realtime kanalları unmount'la kapanır; SONRA depo temizliği + invalidate.
    navigate(`/admin/organizations/${onceki.organizationId}`, { replace: true });
    window.localStorage.removeItem('anaokulu.aktif-org-id');
    window.localStorage.removeItem(aktifKampusAnahtari(onceki.organizationId));
    window.localStorage.removeItem(DESTEK_OTURUMU_ISARETI);
    void queryClient.invalidateQueries({ queryKey: ['org', onceki.organizationId] });
    void queryClient.invalidateQueries({ queryKey: ['support', onceki.organizationId] });
    void queryClient.invalidateQueries({ queryKey: ['user', userId ?? 'yok', 'memberships'] });
    // Literal (`platformAdminKeys` EAGER tarafa ithal edilmez — plan Global Constraints).
    void queryClient.invalidateQueries({ queryKey: ['platform-admin'] });
  }, [aktifOturum, navigate, queryClient, userId]);

  if (isError) {
    return (
      <div role="status" data-print-hidden className={SERIT_SINIF}>
        <span className="min-w-0 flex-1">{SUPPORT_SESSION_METIN.serit.hata}</span>
        <Button variant="secondary" size="sm" onClick={() => refetch()}>
          {SUPPORT_SESSION_METIN.serit.yenile}
        </Button>
      </div>
    );
  }

  if (!aktifOturum) return null;

  const mod =
    aktifOturum.yazmaKarari === 'approved'
      ? SUPPORT_SESSION_METIN.serit.mod.yazmaAcik
      : aktifOturum.yazmaKarari === 'rejected'
        ? SUPPORT_SESSION_METIN.serit.mod.reddedildi
        : aktifOturum.yazmaIstendi
          ? SUPPORT_SESSION_METIN.serit.mod.onayBekleniyor
          : SUPPORT_SESSION_METIN.serit.mod.saltOkuma;

  const kalanDk = Math.max(
    0,
    Math.ceil((new Date(aktifOturum.bitis).getTime() - simdi) / 60_000),
  );

  const kapat = async () => {
    setKapatiliyor(true);
    try {
      await endSupportSession(aktifOturum.id);
      setOnayAcik(false);
      // Poll'u beklemeden kapanış effect'ini tetikle (30 sn gecikme yaşanmasın).
      queryClient.setQueryData(supportSessionKeys.self(userId ?? 'yok'), null);
    } catch (hata) {
      toast.error(mapSupportSessionError(hata));
    } finally {
      setKapatiliyor(false);
    }
  };

  return (
    <div role="status" data-print-hidden className={SERIT_SINIF}>
      <span className="font-semibold">{SUPPORT_SESSION_METIN.serit.baslik}</span>
      <span className="min-w-0 max-w-full truncate">
        {SUPPORT_SESSION_METIN.serit.okul(aktifOturum.okulAd)}
      </span>
      <span>{mod}</span>
      <span>{SUPPORT_SESSION_METIN.serit.bitis(formatDestekSaati(aktifOturum.bitis), kalanDk)}</span>
      {aktifOturum.saltOkuma ? <span>{SUPPORT_SESSION_METIN.serit.saltOkumaNotu}</span> : null}
      <span className="ml-auto flex items-center gap-2">
        <Button
          variant="secondary"
          size="sm"
          onClick={() => navigate(kabuk === 'okul' ? '/admin' : '/')}
        >
          {kabuk === 'okul'
            ? SUPPORT_SESSION_METIN.serit.paneleDon
            : SUPPORT_SESSION_METIN.serit.okulaGit}
        </Button>
        <ConfirmDialog
          open={onayAcik}
          onOpenChange={setOnayAcik}
          title={SUPPORT_SESSION_METIN.kapatOnay.baslik}
          description={SUPPORT_SESSION_METIN.kapatOnay.aciklama}
          confirmLabel={SUPPORT_SESSION_METIN.kapatOnay.onayla}
          tone="danger"
          loading={kapatiliyor}
          onConfirm={() => void kapat()}
          trigger={
            <Button variant="secondary" size="sm">
              {SUPPORT_SESSION_METIN.serit.kapat}
            </Button>
          }
        />
      </span>
    </div>
  );
}
```

- [ ] **Step 4: Şerit testini koş, GREEN**

Run (apps/web içinde): `npm run test -- --run tests/components/destek-oturumu-seridi.test.tsx`
Expected: PASS (12 test).

- [ ] **Step 5: `AppShell`'e şeridi mount et**

`apps/web/src/components/layout/app-shell.tsx` — iki nokta.

(a) İmport bloğu — satır 13'ten SONRA ekle:

eski (satır 12–13):
```tsx
import { subscriptionQueryOptions, isTrialEndingSoon } from '../../features/subscription/api';
import { SUBSCRIPTION_METIN, formatAbonelikBitisi } from '../../features/subscription/messages';
```

yeni:
```tsx
import { subscriptionQueryOptions, isTrialEndingSoon } from '../../features/subscription/api';
import { SUBSCRIPTION_METIN, formatAbonelikBitisi } from '../../features/subscription/messages';
// G38 Task 8 (spec §6.3) — destek oturumu şeridi TrialBanner'ın ÜSTÜNDE durur.
import { DestekOturumuSeridi } from './destek-oturumu-seridi';
```

(b) Gövde (satır 99–101):

eski:
```tsx
          <div className="flex min-w-0 flex-1 flex-col">
            <TrialBanner />
            <Topbar gizli={gizli} degistir={degistir} />
```

yeni:
```tsx
          <div className="flex min-w-0 flex-1 flex-col">
            {/* G38 Task 8 (spec §6.3) — destek oturumu şeridi TrialBanner'ın
                ÜSTÜNDE: iki şerit birlikte görünebilir, kırmızı (erişim
                gerçeği) sarının (bilgi) üstünde durur. */}
            <DestekOturumuSeridi kabuk="okul" />
            <TrialBanner />
            <Topbar gizli={gizli} degistir={degistir} />
```

- [ ] **Step 6: `AdminShell`'e şeridi + çıkış kancasını ekle**

`apps/web/src/components/layout/admin-shell.tsx` — üç nokta.

(a) İmport bloğu — satır 13'ten SONRA ekle:

eski (satır 12–13):
```tsx
import { signOut } from '../../features/auth/api';
import { PLATFORM_ADMIN_METIN } from '../../features/platform-admin/messages';
```

yeni:
```tsx
import { signOut } from '../../features/auth/api';
import { PLATFORM_ADMIN_METIN } from '../../features/platform-admin/messages';
// G38 Task 8 (spec §6.3/§6.1) — şerit + çıkışta best-effort oturum kapatma.
// AdminShell'in "org-bağımlı parça YOK" beyanı TEK istisnayla revize edildi:
// şerit `useOrganization` DEĞİL `useDestekOturumu()` tüketir (org bağımlılığı
// EKLENMEZ; platform admin hâlâ org'suz olabilir).
import { DestekOturumuSeridi } from './destek-oturumu-seridi';
import { useDestekOturumu } from '../../features/support-session/use-destek-oturumu';
import { endSupportSession } from '../../features/support-session/api';
```

(b) `cikisYap` (satır 140–155):

eski:
```tsx
export function AdminShell() {
  const navigate = useNavigate();
  const [signingOut, setSigningOut] = useState(false);
  const [mobilMenuAcik, setMobilMenuAcik] = useState(false);

  const cikisYap = async () => {
    setSigningOut(true);
    try {
      await signOut();
      navigate('/login', { replace: true });
    } catch {
      toast.error(PLATFORM_ADMIN_METIN.hatalar.bilinmeyen);
    } finally {
      setSigningOut(false);
    }
  };
```

yeni:
```tsx
export function AdminShell() {
  const navigate = useNavigate();
  const [signingOut, setSigningOut] = useState(false);
  const [mobilMenuAcik, setMobilMenuAcik] = useState(false);
  // AdminShell RequirePlatformAdmin altındadır → `enabled` her zaman true.
  // Şeritle AYNI queryKey → ikinci bir istek DOĞMAZ (react-query dedup).
  const { oturum } = useDestekOturumu({ enabled: true });

  const cikisYap = async () => {
    setSigningOut(true);
    try {
      // G38 Task 8 (spec §6.1) — çıkıştan ÖNCE best-effort oturum kapatma:
      // başarısız olsa da çıkış SÜRER (cron 2 saatte kapatır), bu yüzden
      // hatası yutulur ve dış catch'e SIZDIRILMAZ.
      if (oturum) {
        try {
          await endSupportSession(oturum.id);
        } catch {
          /* best-effort — çıkışı engellemez */
        }
      }
      await signOut();
      navigate('/login', { replace: true });
    } catch {
      toast.error(PLATFORM_ADMIN_METIN.hatalar.bilinmeyen);
    } finally {
      setSigningOut(false);
    }
  };
```

(c) Yapı (satır 212–213) — girinti **10 boşluktur** (dosyadan birebir kopya):

eski:
```tsx
          </header>
          <main className="flex-1">
```

yeni:
```tsx
          </header>
          {/* G38 Task 8 (spec §6.3) — şerit <header> ile <main> arasında. */}
          <DestekOturumuSeridi kabuk="admin" />
          <main className="flex-1">
```

- [ ] **Step 7: `admin-shell.test.tsx`'i güncelle (mock'lar + şerit + çıkış kancası)**

`apps/web/tests/components/admin-shell.test.tsx` — mock bloğu genişler ve iki test eklenir.

eski (satır 10–20):
```tsx
vi.mock('../../src/features/auth/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/auth/api')>();
  return { ...actual, signOut: vi.fn() };
});

import { signOut } from '../../src/features/auth/api';
import { createQueryClient } from '../../src/lib/query';
import { PLATFORM_ADMIN_METIN } from '../../src/features/platform-admin/messages';
import { AdminShell } from '../../src/components/layout/admin-shell';

const mockedSignOut = vi.mocked(signOut);
```

yeni:
```tsx
vi.mock('../../src/features/auth/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/auth/api')>();
  return { ...actual, signOut: vi.fn() };
});
// G38 Task 8 — AdminShell artık DestekOturumuSeridi'ni mount ediyor ve çıkışta
// best-effort `endSupportSession` çağırıyor. Şerit `useSession`/`useOrganization`
// tüketir (gerçek Provider'lar bu dosyada YOK) ve `fetchMySupportSession`
// RPC'sini çalıştırır — üçü de mock'lanır (layout.test.tsx'teki AYNI kalıp).
vi.mock('../../src/lib/supabase', () => ({ supabase: { rpc: vi.fn(), from: vi.fn() } }));
vi.mock('../../src/hooks/use-session', () => ({ useSession: vi.fn() }));
vi.mock('../../src/hooks/use-organization', () => ({ useOrganization: vi.fn() }));
vi.mock('../../src/features/support-session/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/support-session/api')>();
  return { ...actual, fetchMySupportSession: vi.fn(), endSupportSession: vi.fn() };
});

import { signOut } from '../../src/features/auth/api';
import { useSession } from '../../src/hooks/use-session';
import type { SessionContextValue } from '../../src/hooks/use-session';
import { useOrganization } from '../../src/hooks/use-organization';
import type { OrganizationContextValue } from '../../src/hooks/use-organization';
import {
  fetchMySupportSession,
  endSupportSession,
  type DestekOturumu,
} from '../../src/features/support-session/api';
import { SUPPORT_SESSION_METIN } from '../../src/features/support-session/messages';
import { createQueryClient } from '../../src/lib/query';
import { PLATFORM_ADMIN_METIN } from '../../src/features/platform-admin/messages';
import { AdminShell } from '../../src/components/layout/admin-shell';

const mockedSignOut = vi.mocked(signOut);
const mockedUseSession = vi.mocked(useSession);
const mockedUseOrganization = vi.mocked(useOrganization);
const mockedFetchSession = vi.mocked(fetchMySupportSession);
const mockedEndSession = vi.mocked(endSupportSession);

const OTURUM: DestekOturumu = {
  id: 'ses-1',
  organizationId: 'org-9',
  okulAd: 'Papatya Anaokulu',
  logoUrl: null,
  baslangic: '2026-08-26T09:00:00Z',
  bitis: '2999-01-01T00:00:00Z',
  saltOkuma: true,
  yazmaIstendi: false,
  yazmaKarari: null,
  gerekce: 'Fatura sorunu incelemesi',
};
```

Aynı dosyada `beforeEach` (satır 40–42):

eski:
```tsx
beforeEach(() => {
  vi.resetAllMocks();
});
```

yeni:
```tsx
beforeEach(() => {
  vi.resetAllMocks();
  mockedUseSession.mockReturnValue({
    status: 'authenticated',
    session: { user: { id: 'u1' } } as SessionContextValue['session'],
  });
  mockedUseOrganization.mockReturnValue({
    status: 'ready',
    memberships: [],
    organization: null,
    setActiveOrganization: vi.fn(),
    refetch: vi.fn(),
  } as OrganizationContextValue);
  mockedFetchSession.mockResolvedValue(null);
});
```

Ve `describe('AdminShell', …)` bloğunun SONUNA iki test ekle:

```tsx
  // G38 Task 8 (spec §6.3) — şerit <header> ile <main> arasında mount edilir.
  it('aktif destek oturumunda kırmızı şerit gösterilir', async () => {
    mockedFetchSession.mockResolvedValue(OTURUM);
    renderShell();
    expect(await screen.findByText(SUPPORT_SESSION_METIN.serit.okul('Papatya Anaokulu'))).toBeInTheDocument();
  });

  // G38 Task 8 (spec §6.1) — çıkış: aktif oturum varsa signOut'tan ÖNCE
  // best-effort end_support_session.
  it('çıkış: aktif oturumda önce endSupportSession, sonra signOut çağrılır', async () => {
    mockedFetchSession.mockResolvedValue(OTURUM);
    mockedEndSession.mockResolvedValue(undefined);
    mockedSignOut.mockResolvedValue(undefined as never);
    renderShell();
    await screen.findByText(SUPPORT_SESSION_METIN.serit.okul('Papatya Anaokulu'));

    await userEvent.click(screen.getByRole('button', { name: PLATFORM_ADMIN_METIN.cikisYap }));

    await waitFor(() => expect(mockedSignOut).toHaveBeenCalledTimes(1));
    expect(mockedEndSession).toHaveBeenCalledWith('ses-1');
    expect(mockedEndSession.mock.invocationCallOrder[0]).toBeLessThan(
      mockedSignOut.mock.invocationCallOrder[0],
    );
  });
```

- [ ] **Step 8: Kabuk testlerini koş, GREEN**

Run (apps/web içinde): `npm run test -- --run tests/components/admin-shell.test.tsx tests/ui/layout.test.tsx`
Expected: PASS — `layout.test.tsx` (AppShell) DEĞİŞMEDEN yeşil kalır: okul
kabuğunda `organization.destekOturumu` yok → şerit sorgusu `enabled:false`,
şerit `null` döner, ek mock GEREKMEZ.

- [ ] **Step 9: Topbar çıkış kancası testini yaz (RED)**

`apps/web/tests/ui/layout.test.tsx` — iki nokta.

(a) Mock bloğunun SONUNA (satır 78–81'deki `features/notifications/api` mock'undan
SONRA) ekle:

```tsx
// G38 Task 8 (spec §6.1) — Topbar çıkışı aktif destek oturumunda signOut'tan
// ÖNCE best-effort `endSupportSession` çağırır.
vi.mock('../../src/features/support-session/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/support-session/api')>();
  return { ...actual, endSupportSession: vi.fn() };
});
```

(b) İmport bloğuna (satır 91'deki `fetchPendingCounts` importundan SONRA) ekle:

```tsx
import { endSupportSession, type DestekOturumu } from '../../src/features/support-session/api';
```

ve `const mockedFetchPendingCounts = …` (satır 111) satırından SONRA:

```tsx
const mockedEndSupportSession = vi.mocked(endSupportSession);

const DESTEK_OTURUMU: DestekOturumu = {
  id: 'ses-1',
  organizationId: 'org-1',
  okulAd: 'Yıldız Anaokulu',
  logoUrl: null,
  baslangic: '2026-08-26T09:00:00Z',
  bitis: '2999-01-01T00:00:00Z',
  saltOkuma: true,
  yazmaIstendi: false,
  yazmaKarari: null,
  gerekce: 'Fatura sorunu incelemesi',
};
```

(c) `describe('Topbar — organizasyon ve profil (Görev 13)', …)` bloğunun SONUNA ekle:

```tsx
  // G38 Task 8 (spec §6.1) — destek oturumundaki admin çıkış yaparsa oturum
  // ARDA KALMAZ: signOut'tan önce best-effort end_support_session.
  it('destek oturumunda "Çıkış Yap" önce endSupportSession sonra signOut çağırır', async () => {
    const destekUyelik: Membership = { ...UYELIK, destekOturumu: DESTEK_OTURUMU };
    mockedUseOrganization.mockReturnValue(
      orgValue({ memberships: [destekUyelik], organization: destekUyelik }),
    );
    mockedEndSupportSession.mockResolvedValue(undefined);
    mockedSignOut.mockResolvedValue(undefined);
    const user = userEvent.setup();
    renderShell();

    await user.click(screen.getByRole('button', { name: /Ayşe Yılmaz/ }));
    await user.click(await screen.findByRole('menuitem', { name: 'Çıkış Yap' }));

    await waitFor(() => expect(mockedSignOut).toHaveBeenCalledTimes(1));
    expect(mockedEndSupportSession).toHaveBeenCalledWith('ses-1');
    expect(mockedEndSupportSession.mock.invocationCallOrder[0]).toBeLessThan(
      mockedSignOut.mock.invocationCallOrder[0],
    );
  });

  it('destek oturumu YOKKEN çıkışta endSupportSession ÇAĞRILMAZ', async () => {
    mockedSignOut.mockResolvedValue(undefined);
    const user = userEvent.setup();
    renderShell();

    await user.click(screen.getByRole('button', { name: /Ayşe Yılmaz/ }));
    await user.click(await screen.findByRole('menuitem', { name: 'Çıkış Yap' }));

    await waitFor(() => expect(mockedSignOut).toHaveBeenCalledTimes(1));
    expect(mockedEndSupportSession).not.toHaveBeenCalled();
  });
```

- [ ] **Step 10: Testi koş, RED olduğunu gör**

Run (apps/web içinde): `npm run test -- --run tests/ui/layout.test.tsx`
Expected: FAIL — "destek oturumunda …" testi düşer (`endSupportSession` hiç çağrılmaz).

- [ ] **Step 11: `topbar.tsx` çıkış kancasını yaz**

`apps/web/src/components/layout/topbar.tsx` — iki nokta.

(a) İmport bloğu — satır 28'den SONRA ekle:

eski (satır 28–30):
```tsx
import { signOut } from '../../features/auth/api';
import { AUTH_METIN } from '../../features/auth/messages';
import { toast } from '../ui/toast';
```

yeni:
```tsx
import { signOut } from '../../features/auth/api';
import { AUTH_METIN } from '../../features/auth/messages';
// G38 Task 8 (spec §6.1) — çıkışta best-effort destek oturumu kapatma.
// YAPRAK modül (`features/support-session/api`) — react-query TAŞIMAZ.
import { endSupportSession } from '../../features/support-session/api';
import { toast } from '../ui/toast';
```

(b) `cikisYap` handler'ı (satır 124–131):

eski:
```tsx
    const cikisYap = async () => {
      try {
        await signOut();
        navigate('/login', { replace: true });
      } catch {
        toast.error(AUTH_METIN.hata.genel);
      }
    };
```

yeni:
```tsx
    const cikisYap = async () => {
      try {
        // G38 Task 8 (spec §6.1) — destek oturumundaki admin çıkarken oturum
        // ARDA KALMASIN. Best-effort: başarısız olsa da çıkış SÜRER (cron 2
        // saatte kapatır), bu yüzden hata BURADA yutulur.
        const destekOturumu = organization?.destekOturumu;
        if (destekOturumu) {
          try {
            await endSupportSession(destekOturumu.id);
          } catch {
            /* best-effort — çıkışı engellemez */
          }
        }
        await signOut();
        navigate('/login', { replace: true });
      } catch {
        toast.error(AUTH_METIN.hata.genel);
      }
    };
```

- [ ] **Step 12: Testi koş, GREEN**

Run (apps/web içinde): `npm run test -- --run tests/ui/layout.test.tsx`
Expected: PASS (iki yeni test dahil).

- [ ] **Step 13: Sidebar kimlik pili testini yaz (RED)**

`apps/web/tests/ui/sidebar.test.tsx` — iki nokta.

(a) İmport bloğuna (satır 12, `createQueryClient` importundan SONRA) ekle:

```tsx
import { SUPPORT_SESSION_METIN } from '../../src/features/support-session/messages';
import type { DestekOturumu } from '../../src/features/support-session/api';
```

(b) `describe('Sidebar — İlkadım dizaynı', …)` bloğunun SONUNA ekle:

```tsx
  // G38 Task 8 (spec §6.4) — destek oturumunda footer profil kartındaki
  // rol rozeti yerine "Platform Desteği" accent pili gelir (kimlik etiketi
  // semantic tone ALMAZ — §9.4; Kurucu rozetiyle AYNI renk ailesi, ayrım metinden).
  it('destek oturumunda RoleBadge yerine "Platform Desteği" accent pili gösterilir', () => {
    const destekOturumu: DestekOturumu = {
      id: 'ses-1',
      organizationId: 'org-1',
      okulAd: 'Papatya Anaokulu',
      logoUrl: null,
      baslangic: '2026-08-26T09:00:00Z',
      bitis: '2999-01-01T00:00:00Z',
      saltOkuma: true,
      yazmaIstendi: false,
      yazmaKarari: null,
      gerekce: 'Fatura sorunu incelemesi',
    };
    const destekUyelik: Membership = { ...SAHIP_UYELIK, destekOturumu };
    mockedUseOrganization.mockReturnValue(
      orgValue({ memberships: [destekUyelik], organization: destekUyelik }),
    );
    kur();
    const pil = screen.getByText(SUPPORT_SESSION_METIN.pil.platformDestegi);
    expect(pil).toBeInTheDocument();
    expect(pil.className).toContain('bg-accent-purple-bg');
    expect(screen.queryByText('Kurucu')).not.toBeInTheDocument();
  });

  it('destek oturumu yokken rol rozeti korunur', () => {
    kur();
    expect(screen.getByText('Kurucu')).toBeInTheDocument();
    expect(screen.queryByText(SUPPORT_SESSION_METIN.pil.platformDestegi)).toBeNull();
  });
```

- [ ] **Step 14: Testi koş, RED olduğunu gör**

Run (apps/web içinde): `npm run test -- --run tests/ui/sidebar.test.tsx`
Expected: FAIL — "Platform Desteği" metni bulunamaz.

- [ ] **Step 15: `sidebar.tsx` kimlik pilini yaz**

`apps/web/src/components/layout/sidebar.tsx` — iki nokta.

(a) İmport bloğu — satır 7'den SONRA `ROZET_BICIM`, satır 19'dan SONRA sözlük:

eski (satır 6–7):
```tsx
import { Avatar } from '../ui/avatar';
import { RoleBadge } from '../ui/role-badge';
```

yeni:
```tsx
import { Avatar } from '../ui/avatar';
import { RoleBadge } from '../ui/role-badge';
// G38 Task 8 (spec §6.4) — destek oturumu kimlik pili RoleBadge ile AYNI
// biçim dizesini paylaşır (badge.tsx tek kaynak, üçüncü kopya açılmaz).
import { ROZET_BICIM } from '../ui/badge';
```

eski (satır 19):
```tsx
import { messageKeys, fetchUnreadSummary } from '../../features/messages/unread';
```

yeni:
```tsx
import { messageKeys, fetchUnreadSummary } from '../../features/messages/unread';
// G38 Task 8 (spec §6.4) — YAPRAK sözlük modülü (react/query TAŞIMAZ);
// features/support-session/api ya da use-destek-oturumu BURAYA İTHAL EDİLMEZ
// (sidebar AppShell chunk'ının parçası, ek yüzey taşımaz).
import { SUPPORT_SESSION_METIN } from '../../features/support-session/messages';
```

(b) Footer profil kartı (satır 455) — girinti **14 boşluktur** (dosyadan birebir kopya):

eski:
```tsx
              {rol ? <RoleBadge role={rol} className="mt-1" /> : null}
```

yeni:
```tsx
              {/* G38 Task 8 (spec §6.4) — destek oturumunda rol rozeti
                  yerine "Platform Desteği" accent pili: kimlik etiketi
                  semantic tone ALMAZ (§9.4); Kurucu rozetiyle AYNI renk
                  ailesi (accent-purple) — ayrım METİNDEN gelir. */}
              {organization?.destekOturumu ? (
                <span className={cn(ROZET_BICIM, 'mt-1 bg-accent-purple-bg text-accent-purple')}>
                  {SUPPORT_SESSION_METIN.pil.platformDestegi}
                </span>
              ) : rol ? (
                <RoleBadge role={rol} className="mt-1" />
              ) : null}
```

- [ ] **Step 16: Testi koş, GREEN**

Run (apps/web içinde): `npm run test -- --run tests/ui/sidebar.test.tsx`
Expected: PASS (iki yeni test dahil).

- [ ] **Step 17: Zil satırı testlerini yaz (RED)**

`apps/web/tests/ui/kabuk-bildirim.test.tsx` — iki nokta.

(a) İmport bloğuna (satır 18, `createQueryClient` importundan SONRA) ekle:

```tsx
import type { DestekOturumu } from '../../src/features/support-session/api';
```

ve `orgValue` yardımcısından (satır 40–43) SONRA ekle:

```tsx
// G38 Task 8 (spec §6.4) — oturumdaki platform admin KENDİ yazma isteğini
// zilde görmemelidir; okul kullanıcısı görür.
const DESTEK_OTURUMU: DestekOturumu = {
  id: 'ses-1',
  organizationId: 'org-1',
  okulAd: 'Test Okulu',
  logoUrl: null,
  baslangic: '2026-08-26T09:00:00Z',
  bitis: '2999-01-01T00:00:00Z',
  saltOkuma: true,
  yazmaIstendi: true,
  yazmaKarari: null,
  gerekce: 'Fatura sorunu incelemesi',
};

function orgValueDestekli(role: Membership['role']): OrganizationContextValue {
  const uye: Membership = { ...uyelik(role), destekOturumu: DESTEK_OTURUMU };
  return { status: 'ready', memberships: [uye], organization: uye, setActiveOrganization: vi.fn(), refetch: vi.fn() };
}
```

(b) `describe('NotificationBell', …)` bloğunun SONUNA iki test ekle:

```tsx
  // G38 Task 8 (spec §6.6) — get_pending_counts'un owner/admin dalına eklenen
  // 9. anahtar `destek_yazma_onayi` → /settings/support (okul kartındaki
  // "Düzenleme izni ver" düğmesi orada).
  it('owner: "destek_yazma_onayi" satırı /settings/support\'a gider', async () => {
    mockedUseOrganization.mockReturnValue(orgValue('owner'));
    mockedFetchPendingCounts.mockResolvedValue({ destek_yazma_onayi: 1 });
    const user = userEvent.setup();
    const { router } = kurRouterla(<NotificationBell />, [
      { path: '/settings/support', element: <div>Destek Sayfası</div> },
    ]);

    await user.click(await screen.findByRole('button', { name: 'Bildirimler' }));
    const menu = await screen.findByRole('menu');
    await user.click(within(menu).getByText(LAYOUT_METIN.bildirim.satir.destekYazmaOnayi));

    expect(router.state.location.pathname).toBe('/settings/support');
  });

  // G38 Task 8 (spec §6.4) — destek oturumundaki admin okul kabuğunda zili
  // açtığında KENDİ isteğini görmez (satır tümüyle gizlenir, sayı da toplama
  // girmez).
  it('destek oturumunda "destek_yazma_onayi" satırı GİZLENİR', async () => {
    mockedUseOrganization.mockReturnValue(orgValueDestekli('owner'));
    mockedFetchPendingCounts.mockResolvedValue({ destek_yazma_onayi: 1, mazeret: 2 });
    const user = userEvent.setup();
    kur(<NotificationBell />);

    const tetikleyici = await screen.findByRole('button', { name: 'Bildirimler' });
    expect(await within(tetikleyici).findByText('2')).toBeInTheDocument(); // 1 sayılmaz

    await user.click(tetikleyici);
    const menu = await screen.findByRole('menu');
    expect(within(menu).queryByText(LAYOUT_METIN.bildirim.satir.destekYazmaOnayi)).toBeNull();
    expect(within(menu).getByText(LAYOUT_METIN.bildirim.satir.mazeret)).toBeInTheDocument();
  });
```

- [ ] **Step 18: Testi koş, RED olduğunu gör**

Run (apps/web içinde): `npm run test -- --run tests/ui/kabuk-bildirim.test.tsx`
Expected: FAIL — `LAYOUT_METIN.bildirim.satir.destekYazmaOnayi` `undefined`
(tip hatası) ve satır render edilmez.

- [ ] **Step 19: Sözlük + sayaç tipini genişlet**

`apps/web/src/components/layout/messages.ts` — satır 54'ten SONRA ekle:

eski (satır 53–55):
```ts
      // G37 Task 7 — get_pending_counts'un owner/admin dalına eklenen 'destek_yaniti'.
      destekYaniti: 'Destek yanıtı geldi',
      okunmamisMesaj: 'Okunmamış mesajlar',
```

yeni:
```ts
      // G37 Task 7 — get_pending_counts'un owner/admin dalına eklenen 'destek_yaniti'.
      destekYaniti: 'Destek yanıtı geldi',
      // G38 Task 8 — get_pending_counts'un owner/admin dalına eklenen
      // 'destek_yazma_onayi' (20260828210000): platform desteği düzenleme
      // izni istedi, karar bekliyor.
      destekYazmaOnayi: 'Platform desteği düzenleme izni istiyor',
      okunmamisMesaj: 'Okunmamış mesajlar',
```

`apps/web/src/features/notifications/api.ts` — satır 31'den SONRA ekle:

eski (satır 29–32):
```ts
  // G37 Task 7 — 20260828160000_g37_destek_okul_rpc.sql'in YALNIZ owner/admin
  // dalına eklediği anahtar (answered + okunmamış destek talebi sayısı).
  destek_yaniti?: number;
  okunmamis_mesaj?: number;
```

yeni:
```ts
  // G37 Task 7 — 20260828160000_g37_destek_okul_rpc.sql'in YALNIZ owner/admin
  // dalına eklediği anahtar (answered + okunmamış destek talebi sayısı).
  destek_yaniti?: number;
  // G38 Task 4 — 20260828210000_g38_oturum_rpc.sql'in YALNIZ owner/admin
  // dalına eklediği anahtar (write_requested + karar bekleyen AÇIK oturum).
  destek_yazma_onayi?: number;
  okunmamis_mesaj?: number;
```

- [ ] **Step 20: `notification-bell.tsx`'i düzenle**

`apps/web/src/components/layout/notification-bell.tsx` — iki nokta.

(a) `satirTanimlariniOlustur` owner/admin dalı (satır 68–70) — girinti **6 boşluktur**
(dosyadan birebir kopya):

eski:
```tsx
      // G37 Task 7 — destek yanıtı (answered + okunmamış); hedef liste ekranı.
      { anahtar: 'destek_yaniti', etiket: s.destekYaniti, href: '/settings/support' },
    ];
```

yeni:
```tsx
      // G37 Task 7 — destek yanıtı (answered + okunmamış); hedef liste ekranı.
      { anahtar: 'destek_yaniti', etiket: s.destekYaniti, href: '/settings/support' },
      // G38 Task 8 (spec §6.6) — platform desteği düzenleme izni istedi;
      // karar düğmeleri /settings/support'taki PlatformDestekKarti'nda.
      { anahtar: 'destek_yazma_onayi', etiket: s.destekYazmaOnayi, href: '/settings/support' },
    ];
```

(b) Bileşen gövdesi (satır 100–121):

eski:
```tsx
  const { organization } = useOrganization();
  const { activeLocationId } = useLocations();
  const orgId = organization?.organizationId;
  const rol = organization?.role;
```

yeni:
```tsx
  const { organization } = useOrganization();
  const { activeLocationId } = useLocations();
  const orgId = organization?.organizationId;
  const rol = organization?.role;
  // G38 Task 8 (spec §6.4) — destek oturumundaki platform admin KENDİ yazma
  // isteğini görmemeli: satır gizlenir (sayısı toplama da girmez).
  const destekOturumundaMi = Boolean(organization?.destekOturumu);
```

eski:
```tsx
  const satirlar = useMemo(() => {
    const tanimlar = satirTanimlariniOlustur(rol);
    const veri = query.data ?? {};
    return tanimlar
      .map((t) => ({ ...t, sayi: veri[t.anahtar] ?? 0 }))
      .filter((satir) => satir.sayi > 0);
  }, [query.data, rol]);
```

yeni:
```tsx
  const satirlar = useMemo(() => {
    const tanimlar = satirTanimlariniOlustur(rol).filter(
      (t) => !(destekOturumundaMi && t.anahtar === 'destek_yazma_onayi'),
    );
    const veri = query.data ?? {};
    return tanimlar
      .map((t) => ({ ...t, sayi: veri[t.anahtar] ?? 0 }))
      .filter((satir) => satir.sayi > 0);
  }, [query.data, rol, destekOturumundaMi]);
```

- [ ] **Step 21: Zil testlerini koş, GREEN**

Run (apps/web içinde): `npm run test -- --run tests/ui/kabuk-bildirim.test.tsx tests/features/veli-rota-senkron.test.tsx`
Expected: PASS — `veli-rota-senkron.test.tsx` `satirTanimlariniOlustur`'un
'parent' dalını okur (owner dalına eklenen satırdan ETKİLENMEZ); kırmızı dönerse
testin owner dalına dair bir sayım iddiası vardır, sayıyı 9'a güncelle.

- [ ] **Step 22: Task 8 dokunuşlarının tüm komşularını koş**

Run (apps/web içinde): `npm run test -- --run tests/components tests/ui`
Expected: PASS (yeni `destek-oturumu-seridi.test.tsx` dahil).

- [ ] **Step 23: Kalıcı bekçileri + tip denetimi + lint + build koş**

Beş bekçinin DÖRDÜ `tests/` **kökündedir**, yalnız `odak-halkasi-guard`
`tests/features/` altındadır (repoda `ls apps/web/tests/**/*guard*` ile doğrulandı);
vitest eşleşmeyen desende "No test files found" ile çıkar, bu yüzden yollar birebir
yazılır:

Run (apps/web içinde): `npm run test -- --run tests/design-guard.test.ts tests/appshell-lazy-guard.test.ts tests/h1-parite-guard.test.ts tests/features/odak-halkasi-guard.test.ts tests/turkce-yerel-guard.test.ts`
Expected: PASS — şerit ham hex / `dark:` / ham `<button>` kullanmaz, h1 açmaz,
`formatDestekSaati` `formatToParts` kullandığı için `turkce-yerel` muafiyetine girer.

Run (apps/web içinde): `npx tsc --noEmit -p tsconfig.json` ve `npm run lint` ve `npm run build`
Expected: 0 hata; giriş chunk'ı ≤ 260 KB. **Rapora yaz:** Task 7 ölçümüne göre
Task 8 sonrası değer (Task 8'in eager dokunuşu YOK — iki kabuk da lazy; şerit
AppShell/AdminShell chunk'larına girer, giriş chunk'ı Task 7 değerinde kalmalı).

- [ ] **Step 24: Commit**

```bash
git add apps/web/src/components/layout apps/web/src/features/notifications/api.ts apps/web/tests/components/destek-oturumu-seridi.test.tsx apps/web/tests/components/admin-shell.test.tsx apps/web/tests/ui/kabuk-bildirim.test.tsx apps/web/tests/ui/sidebar.test.tsx apps/web/tests/ui/layout.test.tsx
git commit -m "feat(destek-oturumu): kalici kirmizi serit, iki kabuk mount'u, sidebar kimlik pili ve zil yazma-onayi satiri (G38 Task 8)

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---


---

### Task 9: Panel — `OturumBaslatDialog` + detay 5. düğme + 4 düğme devre dışı + `PageHeader` `flex-wrap`

**Files:**
- Create: `apps/web/src/features/support-session/components/oturum-baslat-dialog.tsx`
- Create: `apps/web/tests/features/oturum-baslat-dialog.test.tsx`
- Modify: `apps/web/src/routes/admin/organizations/detail.tsx` (import satırları 2 ve 34,
  bileşen başı 136–138, state 164, türetilen 241, `PageHeader.actions` 262–277, diyalog
  yığınının sonu 503–507)
- Modify: `apps/web/src/components/ui/page-header.tsx:34` (eylem kapsayıcısına `flex-wrap`)
- Modify: `apps/web/tests/routes/admin-org-detail.test.tsx` (yeni mock'lar + `renderPage`
  rota listesi + yeni `describe` bloğu)
- Modify: `apps/web/tests/features/kart-basligi-paritesi.test.ts` (glob + öz-test eşiği)

**Interfaces:**
- Consumes (Task 7 ve Task 8 çıktıları — AYNEN, yeniden tanımlanmaz):
  - `features/support-session/api.ts`: `startSupportSession(input: { organizationId: string; yazmaIste: boolean; gerekce: string }): Promise<{ id: string; bitis: string }>`,
    `supportSessionKeys.self(userId: string)`, `DESTEK_OTURUMU_ISARETI` (`'anaokulu.destek-oturumu'`),
    `DestekOturumu` (alanlar: `id, organizationId, okulAd, logoUrl, baslangic, bitis, saltOkuma,
    yazmaIstendi, yazmaKarari, gerekce`).
  - `features/support-session/messages.ts`: `SUPPORT_SESSION_METIN`, `mapSupportSessionError(e: unknown): string`.
  - `features/support-session/use-destek-oturumu.ts`: `useDestekOturumu({ enabled }): { oturum: DestekOturumu | null; isPending: boolean; isError: boolean; refetch: () => void }`.
  - `components/ui/{dialog,button,checkbox,label,textarea,toast,page-header}.tsx`,
    `hooks/use-session.tsx` (`useSession()`), `features/platform-admin/messages.ts`
    (`PLATFORM_ADMIN_METIN.islem.*`).
- Produces (bu görevde SABİTLENEN arayüzler — iskelette imzası yoktu; Task 7'nin sözlüğü
  bu alt-imzalara UYAR):
  ```ts
  // features/support-session/components/oturum-baslat-dialog.tsx
  export interface OturumBaslatDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    organizationId: string;
    okulAd: string;
    /** RPC başarıyla döndü — işaret/invalidate/yönlendirme çağıran ekranda. */
    onBaslatildi: () => void;
  }
  export function OturumBaslatDialog(props: OturumBaslatDialogProps): JSX.Element
  // SUPPORT_SESSION_METIN alt-imzaları — HEPSİ Task 7 Step 3'te TANIMLIDIR,
  // bu görev YALNIZ TÜKETİR (Files listesinde `messages.ts` YOKTUR):
  //   dialog.baslik: (okulAd: string) => string   ← FONKSİYON (Task 7 #6, mimar
  //       kararı): `${okulAd} için destek oturumu başlat`. Spec §6.7 envanteri
  //       parametresiz bir string sayıyordu; bileşen ve test onu ÇAĞIRDIĞI için
  //       imza sözlükte fonksiyona çevrildi.
  //   dialog.gerekce: string
  //   dialog.gerekceSayac: (uzunluk: number, tavan: number) => string
  //   dialog.yazmaIste: string
  //   dialog.bilgi: { sure: string; mod: string; okulGorur: string; gizlilik: string }
  //   dialog.baslat: string
  //   dialog.iptal: string
  //   panel: { destekOturumu: string; onceKapat: string; okulaGit: string; paneldenKapat: string }
  //     ← `panel.destekOturumu` spec §6.7 listesinde YOKTU; 5. düğmenin etiketi
  //       (spec §6.5 "Destek oturumu") ham string olamayacağı için Task 7 Step 3'ün
  //       `panel` grubuna eklendi (Task 7 "İskelete eklenen arayüzler" #5) ve
  //       Task 7 Step 1 testinde `'Destek oturumu'` metniyle kilitlendi.
  ```

- [ ] **Step 1: `oturum-baslat-dialog` testini yaz (RED)**

`apps/web/tests/features/oturum-baslat-dialog.test.tsx` (yeni dosya):

```tsx
// apps/web/tests/features/oturum-baslat-dialog.test.tsx — OturumBaslatDialog
// (G38 Task 9; spec §6.5). Kalıp: tests/features/nakil-dialog.test.tsx —
// router GEREKMEZ (bileşen navigasyon YAPMAZ, yan etkiler çağıranda), yalnız
// QueryClientProvider + yerel <Toaster/>; api modülü importOriginal ile kısmi
// mock (sözlük ve mapSupportSessionError GERÇEK kalır — hata eşlemesi
// gerçekten egzersiz edilsin).
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';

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

vi.mock('../../src/features/support-session/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/support-session/api')>();
  return { ...actual, startSupportSession: vi.fn() };
});

import { startSupportSession } from '../../src/features/support-session/api';
import { createQueryClient } from '../../src/lib/query';
import { Toaster } from '../../src/components/ui/toast';
import { SUPPORT_SESSION_METIN } from '../../src/features/support-session/messages';
import { OturumBaslatDialog } from '../../src/features/support-session/components/oturum-baslat-dialog';

const mockedStart = vi.mocked(startSupportSession);
const M = SUPPORT_SESSION_METIN;

function renderDialog() {
  const onOpenChange = vi.fn();
  const onBaslatildi = vi.fn();
  const utils = render(
    <QueryClientProvider client={createQueryClient()}>
      <Toaster />
      <OturumBaslatDialog
        open
        onOpenChange={onOpenChange}
        organizationId="org-1"
        okulAd="Yıldız Anaokulu"
        onBaslatildi={onBaslatildi}
      />
    </QueryClientProvider>,
  );
  return { onOpenChange, onBaslatildi, ...utils };
}

beforeEach(() => {
  vi.resetAllMocks();
});

describe('OturumBaslatDialog — içerik ve bilgilendirme', () => {
  it('başlık okul adını taşır; dört bilgi satırının TAMAMI görünür', () => {
    renderDialog();
    expect(screen.getByText(M.dialog.baslik('Yıldız Anaokulu'))).toBeInTheDocument();
    // Gizlilik uyarısı DialogDescription'da (diyalog açılır açılmaz duyulur).
    expect(screen.getByText(M.dialog.bilgi.gizlilik)).toBeInTheDocument();
    expect(screen.getByText(M.dialog.bilgi.sure)).toBeInTheDocument();
    expect(screen.getByText(M.dialog.bilgi.mod)).toBeInTheDocument();
    expect(screen.getByText(M.dialog.bilgi.okulGorur)).toBeInTheDocument();
  });

  it('gerekçe boşken Başlat devre dışı; yazınca açılır ve sayaç güncellenir', async () => {
    const user = userEvent.setup();
    renderDialog();
    const baslat = screen.getByRole('button', { name: M.dialog.baslat });
    expect(baslat).toBeDisabled();
    expect(screen.getByText(M.dialog.gerekceSayac(0, 200))).toBeInTheDocument();
    await user.type(screen.getByRole('textbox'), 'Veli sikayeti incelemesi');
    expect(baslat).toBeEnabled();
    expect(screen.getByText(M.dialog.gerekceSayac(24, 200))).toBeInTheDocument();
  });

  it('gerekçe alanı 200 karakterle sınırlı (DB CHECK aynası)', () => {
    renderDialog();
    expect(screen.getByRole('textbox')).toHaveAttribute('maxlength', '200');
  });
});

describe('OturumBaslatDialog — gönderim', () => {
  it('varsayılan: yazma isteği KAPALI gönderilir, dialog kapanır, onBaslatildi tetiklenir', async () => {
    mockedStart.mockResolvedValue({ id: 'ses-1', bitis: '2026-08-26T12:00:00Z' });
    const user = userEvent.setup();
    const { onOpenChange, onBaslatildi } = renderDialog();
    await user.type(screen.getByRole('textbox'), '  Yoklama hatasi incelemesi  ');
    await user.click(screen.getByRole('button', { name: M.dialog.baslat }));
    await waitFor(() =>
      expect(mockedStart).toHaveBeenCalledWith({
        organizationId: 'org-1',
        yazmaIste: false,
        gerekce: 'Yoklama hatasi incelemesi',
      }),
    );
    await waitFor(() => expect(onBaslatildi).toHaveBeenCalledTimes(1));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('kutu işaretlenince yazmaIste true gider', async () => {
    mockedStart.mockResolvedValue({ id: 'ses-1', bitis: '2026-08-26T12:00:00Z' });
    const user = userEvent.setup();
    renderDialog();
    await user.type(screen.getByRole('textbox'), 'Fatura duzeltmesi');
    await user.click(screen.getByLabelText(M.dialog.yazmaIste));
    await user.click(screen.getByRole('button', { name: M.dialog.baslat }));
    await waitFor(() =>
      expect(mockedStart).toHaveBeenCalledWith({
        organizationId: 'org-1',
        yazmaIste: true,
        gerekce: 'Fatura duzeltmesi',
      }),
    );
  });

  it('gönderim sürerken Başlat devre dışı (çift gönderim kapısı)', async () => {
    mockedStart.mockReturnValue(new Promise(() => {}));
    const user = userEvent.setup();
    renderDialog();
    await user.type(screen.getByRole('textbox'), 'Inceleme');
    const baslat = screen.getByRole('button', { name: M.dialog.baslat });
    await user.click(baslat);
    await waitFor(() => expect(baslat).toBeDisabled());
  });
});

describe('OturumBaslatDialog — hata eşlemeleri', () => {
  it('cakisma: sözlükteki mesaj toast edilir, onBaslatildi TETİKLENMEZ', async () => {
    mockedStart.mockRejectedValue(new Error('cakisma'));
    const user = userEvent.setup();
    const { onBaslatildi } = renderDialog();
    await user.type(screen.getByRole('textbox'), 'Inceleme');
    await user.click(screen.getByRole('button', { name: M.dialog.baslat }));
    expect(await screen.findByText(M.hatalar.cakisma)).toBeInTheDocument();
    expect(onBaslatildi).not.toHaveBeenCalled();
  });

  it('limit_asildi: sözlükteki mesaj toast edilir', async () => {
    mockedStart.mockRejectedValue(new Error('limit_asildi'));
    const user = userEvent.setup();
    renderDialog();
    await user.type(screen.getByRole('textbox'), 'Inceleme');
    await user.click(screen.getByRole('button', { name: M.dialog.baslat }));
    expect(await screen.findByText(M.hatalar.limit_asildi)).toBeInTheDocument();
  });

  it('gecersiz_durum (hedef okulda gerçek üyelik): sözlükteki mesaj toast edilir', async () => {
    mockedStart.mockRejectedValue(new Error('gecersiz_durum'));
    const user = userEvent.setup();
    renderDialog();
    await user.type(screen.getByRole('textbox'), 'Inceleme');
    await user.click(screen.getByRole('button', { name: M.dialog.baslat }));
    expect(await screen.findByText(M.hatalar.gecersiz_durum)).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Testi koş, RED olduğunu gör**

Run (apps/web): `npm run test -- --run tests/features/oturum-baslat-dialog.test.tsx`
Expected: FAIL — `Failed to resolve import ".../features/support-session/components/oturum-baslat-dialog"`
(bileşen dosyası henüz yok).

- [ ] **Step 3: `OturumBaslatDialog` bileşenini yaz**

`apps/web/src/features/support-session/components/oturum-baslat-dialog.tsx` (yeni dosya):

```tsx
import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '../../../components/ui/dialog';
import { Button } from '../../../components/ui/button';
import { Checkbox } from '../../../components/ui/checkbox';
import { Label } from '../../../components/ui/label';
import { Textarea } from '../../../components/ui/textarea';
import { toast } from '../../../components/ui/toast';
import { startSupportSession } from '../api';
import { SUPPORT_SESSION_METIN, mapSupportSessionError } from '../messages';

// features/support-session/components/oturum-baslat-dialog.tsx — G38 Task 9
// (docs/plans/38-destek-oturumu.md; spec §6.5). Kalıp: features/support/
// components/yeni-talep-dialog.tsx AYNEN — düz `useState` (RHF YOK),
// `useMutation`, hata toast'ı `map*Error` üzerinden, kapanışta alanlar sıfırlanır.
//
// Yan etkiler (localStorage işareti, oturum sorgusunun invalidate'i, `/`'e
// yönlendirme) BİLEREK burada DEĞİL: bu bileşen yalnız RPC'yi çağırır ve
// `onBaslatildi`yi tetikler. Gerekçe — dialog `/admin/organizations/:id`
// dışından da (ileride) açılabilir; yönlendirme hedefi çağıranın bilgisidir.
//
// Gerekçe tavanı DB CHECK'iyle (support_sessions reason sınırı, migration
// 20260828180000) AYNI: 200 karakter. Sayaç metni sözlükten gelir
// (`dialog.gerekceSayac(uzunluk, tavan)`) — ham string YAZILMAZ.
const GEREKCE_MAX = 200;

export interface OturumBaslatDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  organizationId: string;
  okulAd: string;
  /** RPC başarıyla döndü — işaret/invalidate/yönlendirme çağıran ekranda. */
  onBaslatildi: () => void;
}

export function OturumBaslatDialog({
  open,
  onOpenChange,
  organizationId,
  okulAd,
  onBaslatildi,
}: OturumBaslatDialogProps) {
  const { dialog } = SUPPORT_SESSION_METIN;

  const [gerekce, setGerekce] = useState('');
  const [yazmaIste, setYazmaIste] = useState(false);

  const sifirla = () => {
    setGerekce('');
    setYazmaIste(false);
  };

  const mutation = useMutation({
    mutationFn: () => startSupportSession({ organizationId, yazmaIste, gerekce: gerekce.trim() }),
    onSuccess: () => {
      sifirla();
      onOpenChange(false);
      onBaslatildi();
    },
    onError: (error) => toast.error(mapSupportSessionError(error)),
  });

  const gonderKapali = gerekce.trim().length === 0;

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
          <DialogTitle>{dialog.baslik(okulAd)}</DialogTitle>
          {/* Gizlilik uyarısı BİLEREK DialogDescription'da: (1) Radix Content'in
              erişilebilir açıklaması zorunlu (confirm-dialog.tsx başlık
              yorumundaki AYNI gerekçe — açıklamasız Content konsola uyarı
              basar), (2) spec §6.5'in dört bilgi satırının EN AĞIRI budur ve
              ekran okuyucu diyaloğu açar açmaz duymalıdır. Diğer üç satır
              aşağıdaki listede. */}
          <DialogDescription>{dialog.bilgi.gizlilik}</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="destek-oturum-gerekce" required>
              {dialog.gerekce}
            </Label>
            <Textarea
              id="destek-oturum-gerekce"
              maxLength={GEREKCE_MAX}
              value={gerekce}
              onChange={(e) => setGerekce(e.target.value)}
            />
            <p className="text-caption text-natural-text-muted">
              {dialog.gerekceSayac(gerekce.length, GEREKCE_MAX)}
            </p>
          </div>
          {/* guardians-form.tsx:268-272 kalıbı — Checkbox + htmlFor'lu Label
              yan yana; ham <input type="checkbox"> YASAK (§9). */}
          <div className="flex items-center gap-2">
            <Checkbox
              id="destek-oturum-yazma"
              checked={yazmaIste}
              onCheckedChange={(durum) => setYazmaIste(durum === true)}
            />
            <Label htmlFor="destek-oturum-yazma">{dialog.yazmaIste}</Label>
          </div>
          <ul className="flex flex-col gap-1 text-caption text-natural-text-secondary">
            <li>{dialog.bilgi.sure}</li>
            <li>{dialog.bilgi.mod}</li>
            <li>{dialog.bilgi.okulGorur}</li>
          </ul>
        </div>
        <DialogFooter>
          <Button
            type="button"
            variant="secondary"
            onClick={() => {
              sifirla();
              onOpenChange(false);
            }}
          >
            {dialog.iptal}
          </Button>
          <Button
            type="button"
            disabled={gonderKapali}
            loading={mutation.isPending}
            onClick={() => mutation.mutate()}
          >
            {dialog.baslat}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
```

- [ ] **Step 4: Testi koş, GREEN**

Run (apps/web): `npm run test -- --run tests/features/oturum-baslat-dialog.test.tsx`
Expected: 9/9 PASS.

- [ ] **Step 5: `admin-org-detail` testine destek oturumu bölümünü ekle (RED)**

`apps/web/tests/routes/admin-org-detail.test.tsx` — beş noktada değişir.

**(a) Mock bloğu — satır 45–59'daki `vi.mock('.../platform-admin/api', …)` çağrısından SONRA ekle:**

```tsx
// G38 Task 9 — detail.tsx artık `useDestekOturumu` (30 sn poll) ve `useSession`
// (yalnız invalidate anahtarındaki userId için) kullanıyor. İkisi de mock'lanır:
// SessionProvider bu dosyada mount EDİLMEZ (useSession sağlayıcısız fırlatır),
// oturum hook'u da ağ istemez. `startSupportSession` diyaloğun gönderimi için.
vi.mock('../../src/features/support-session/use-destek-oturumu', () => ({
  useDestekOturumu: vi.fn(),
}));
vi.mock('../../src/hooks/use-session', () => ({ useSession: vi.fn() }));
vi.mock('../../src/features/support-session/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/support-session/api')>();
  return { ...actual, startSupportSession: vi.fn() };
});
```

**(b) İmport bloğu — satır 73'teki `import AdminOrgDetailPage …` satırından SONRA ekle:**

```tsx
import { useDestekOturumu } from '../../src/features/support-session/use-destek-oturumu';
import { useSession } from '../../src/hooks/use-session';
import { startSupportSession, DESTEK_OTURUMU_ISARETI } from '../../src/features/support-session/api';
import type { DestekOturumu } from '../../src/features/support-session/api';
import { SUPPORT_SESSION_METIN } from '../../src/features/support-session/messages';
```

ve `const M = PLATFORM_ADMIN_METIN.detay;` (satır 84) satırından SONRA ekle:

```tsx
const mockedUseDestekOturumu = vi.mocked(useDestekOturumu);
const mockedUseSession = vi.mocked(useSession);
const mockedStart = vi.mocked(startSupportSession);
const S = SUPPORT_SESSION_METIN;

function oturumFixture(overrides: Partial<DestekOturumu> = {}): DestekOturumu {
  return {
    id: 'ses-1',
    organizationId: 'org-1',
    okulAd: 'Yıldız Anaokulu',
    logoUrl: null,
    baslangic: '2026-08-26T09:00:00Z',
    bitis: '2026-08-26T11:00:00Z',
    saltOkuma: true,
    yazmaIstendi: false,
    yazmaKarari: null,
    gerekce: 'Veli sikayeti incelemesi',
    ...overrides,
  };
}

function oturumYok() {
  return { oturum: null, isPending: false, isError: false, refetch: vi.fn() };
}

// Dört sorgunun mutlu-yol fikstürlerini tek yerde kuran yardımcı — yeni
// describe'ın beş testi de AYNI zemini istiyor (mevcut testlerin satır satır
// kurulum kalıbı DEĞİŞTİRİLMEZ, yalnız yeni blok bunu kullanır).
function mutluYol() {
  mockedDetail.mockResolvedValue(detayFixture());
  mockedStaff.mockResolvedValue(staffFixture());
  mockedAudit.mockResolvedValue(auditFixture());
  mockedList.mockResolvedValue([org()]);
  mockedPlans.mockResolvedValue([plan()]);
}
```

**(c) `renderPage` — "eski → yeni"** (okul kabuğuna yönlendirmenin gerçekleştiği metinle
doğrulanabilmesi için `/` rotası eklenir; helper'ın dönüş biçimi DEĞİŞMEZ):

eski:
```tsx
function renderPage(orgId = 'org-1', queryClient: QueryClient = createQueryClient()) {
  const router = createMemoryRouter(
    [
      { path: '/admin/organizations/:id', element: <AdminOrgDetailPage /> },
      { path: '/admin/organizations', element: <div>Okul listesi</div> },
    ],
    { initialEntries: [`/admin/organizations/${orgId}`] },
  );
```
yeni:
```tsx
function renderPage(orgId = 'org-1', queryClient: QueryClient = createQueryClient()) {
  const router = createMemoryRouter(
    [
      { path: '/admin/organizations/:id', element: <AdminOrgDetailPage /> },
      { path: '/admin/organizations', element: <div>Okul listesi</div> },
      // G38 Task 9 — oturum başlatma / "Okula git" okul kabuğuna geçer.
      { path: '/', element: <div>Okul anasayfasi</div> },
    ],
    { initialEntries: [`/admin/organizations/${orgId}`] },
  );
```

**(d) `beforeEach` — "eski → yeni"** (varsayılan: oturum YOK, oturumu açık bir kullanıcı var):

eski:
```tsx
beforeEach(() => {
  vi.resetAllMocks();
  mockedList.mockResolvedValue([]);
  mockedPlans.mockResolvedValue([]);
```
yeni:
```tsx
beforeEach(() => {
  vi.resetAllMocks();
  // G38 Task 9 — varsayılan: aktif destek oturumu YOK; oturum sahibi userId
  // yalnız supportSessionKeys.self(...) invalidate'inde kullanılır.
  mockedUseDestekOturumu.mockReturnValue(oturumYok());
  mockedUseSession.mockReturnValue({
    status: 'authenticated',
    session: { user: { id: 'padmin-1' } } as unknown as NonNullable<
      ReturnType<typeof useSession>['session']
    >,
  });
  window.localStorage.clear();
  mockedList.mockResolvedValue([]);
  mockedPlans.mockResolvedValue([]);
```

**(e) Dosyanın SONUNA yeni `describe` bloğu ekle:**

```tsx
describe('AdminOrgDetailPage — destek oturumu (G38 Task 9)', () => {
  it('PageHeader eylem kapsayıcısı flex-wrap taşır (375 px taşma kapısı)', async () => {
    mutluYol();
    renderPage();
    const uzat = await screen.findByRole('button', { name: PLATFORM_ADMIN_METIN.islem.uzat });
    expect(uzat.parentElement).toHaveClass('flex-wrap');
  });

  it('oturum yok: "Destek oturumu" düğmesi aktif, uyarı metni YOK, 4 düğme açık', async () => {
    mutluYol();
    renderPage();
    expect(await screen.findByRole('button', { name: S.panel.destekOturumu })).toBeEnabled();
    expect(screen.queryByText(S.panel.onceKapat)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: PLATFORM_ADMIN_METIN.islem.uzat })).toBeEnabled();
    expect(screen.getByRole('button', { name: PLATFORM_ADMIN_METIN.islem.paketDegistir })).toBeEnabled();
    expect(screen.getByRole('button', { name: PLATFORM_ADMIN_METIN.islem.ozellikler })).toBeEnabled();
    expect(screen.getByRole('button', { name: PLATFORM_ADMIN_METIN.islem.askiyaAl })).toBeEnabled();
  });

  it('bu okulda aktif oturum: "Okula git" `/`ye götürür; 4 düğme devre dışı + uyarı metni', async () => {
    mockedUseDestekOturumu.mockReturnValue({
      oturum: oturumFixture(),
      isPending: false,
      isError: false,
      refetch: vi.fn(),
    });
    mutluYol();
    const user = userEvent.setup();
    renderPage();
    const okulaGit = await screen.findByRole('button', { name: S.panel.okulaGit });
    expect(screen.queryByRole('button', { name: S.panel.destekOturumu })).not.toBeInTheDocument();
    expect(screen.getByText(S.panel.onceKapat)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: PLATFORM_ADMIN_METIN.islem.uzat })).toBeDisabled();
    expect(screen.getByRole('button', { name: PLATFORM_ADMIN_METIN.islem.paketDegistir })).toBeDisabled();
    expect(screen.getByRole('button', { name: PLATFORM_ADMIN_METIN.islem.ozellikler })).toBeDisabled();
    expect(screen.getByRole('button', { name: PLATFORM_ADMIN_METIN.islem.askiyaAl })).toBeDisabled();
    await user.click(okulaGit);
    expect(await screen.findByText('Okul anasayfasi')).toBeInTheDocument();
  });

  it('başka okulda aktif oturum: "Destek oturumu" devre dışı + uyarı metni', async () => {
    mockedUseDestekOturumu.mockReturnValue({
      oturum: oturumFixture({ organizationId: 'org-9', okulAd: 'Papatya Anaokulu' }),
      isPending: false,
      isError: false,
      refetch: vi.fn(),
    });
    mutluYol();
    renderPage();
    expect(await screen.findByRole('button', { name: S.panel.destekOturumu })).toBeDisabled();
    expect(screen.getByText(S.panel.onceKapat)).toBeInTheDocument();
  });

  it('başarı: işaret yazılır, self anahtarı invalidate edilir, `/`ye geçilir', async () => {
    mutluYol();
    mockedStart.mockResolvedValue({ id: 'ses-1', bitis: '2026-08-26T11:00:00Z' });
    const queryClient = createQueryClient();
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    const user = userEvent.setup();
    renderPage('org-1', queryClient);
    await user.click(await screen.findByRole('button', { name: S.panel.destekOturumu }));
    await user.type(screen.getByRole('textbox'), 'Veli sikayeti incelemesi');
    await user.click(screen.getByRole('button', { name: S.dialog.baslat }));
    await waitFor(() =>
      expect(mockedStart).toHaveBeenCalledWith({
        organizationId: 'org-1',
        yazmaIste: false,
        gerekce: 'Veli sikayeti incelemesi',
      }),
    );
    await waitFor(() => expect(window.localStorage.getItem(DESTEK_OTURUMU_ISARETI)).toBe('1'));
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: ['platform-admin', 'self-session', 'padmin-1'],
    });
    expect(await screen.findByText('Okul anasayfasi')).toBeInTheDocument();
  });
});
```

- [ ] **Step 6: Testi koş, RED olduğunu gör**

Run (apps/web): `npm run test -- --run tests/routes/admin-org-detail.test.tsx`
Expected: FAIL — önce `Failed to resolve import ".../features/support-session/use-destek-oturumu"`;
o modül gelse bile yeni 5 test düşer (`S.panel.destekOturumu` adlı düğme YOK,
`uzat.parentElement` `flex-wrap` TAŞIMIYOR). Mevcut testlerin tamamı YEŞİL kalır.

- [ ] **Step 7: `PageHeader` eylem kapsayıcısına `flex-wrap`**

`apps/web/src/components/ui/page-header.tsx:34` — "eski → yeni":

eski:
```tsx
      {actions ? <div className="flex items-center gap-3">{actions}</div> : null}
```
yeni:
```tsx
      {/* G38 Task 9 (spec §6.5) — `flex-wrap`: /admin/organizations/:id başlığı
          artık BEŞ düğme + bir uyarı metni taşıyor; 375 px'te tek satıra
          sığmayıp yatay taşma üretiyordu. Sarmalayıcının kendisi (satır 27)
          zaten `flex-wrap`; taşan yalnız bu iç eylem kutusuydu. Başka hiçbir
          kullanım ETKİLENMEZ (tek satıra sığan eylemler zaten sarmaz). */}
      {actions ? <div className="flex flex-wrap items-center gap-3">{actions}</div> : null}
```

- [ ] **Step 8: `detail.tsx` — 5. düğme, 4 düğme devre dışı, diyalog**

`apps/web/src/routes/admin/organizations/detail.tsx` — yedi noktada "eski → yeni".

**(a) satır 2 (router import'u):**

eski:
```tsx
import { Link, useParams } from 'react-router';
```
yeni:
```tsx
import { Link, useNavigate, useParams } from 'react-router';
```

**(b) satır 34 (import bloğunun sonu):**

eski:
```tsx
import { formatAbonelikBitisi } from '../../../features/subscription/messages';
```
yeni:
```tsx
import { formatAbonelikBitisi } from '../../../features/subscription/messages';
// G38 Task 9 (docs/plans/38-destek-oturumu.md; spec §6.5) — destek oturumu
// katmanı. `useSession` YALNIZ `supportSessionKeys.self(userId)` invalidate'i
// için (bu ekran RequirePlatformAdmin altında, oturum zaten çözülmüş).
import { useSession } from '../../../hooks/use-session';
import { useDestekOturumu } from '../../../features/support-session/use-destek-oturumu';
import { supportSessionKeys, DESTEK_OTURUMU_ISARETI } from '../../../features/support-session/api';
import { SUPPORT_SESSION_METIN } from '../../../features/support-session/messages';
import { OturumBaslatDialog } from '../../../features/support-session/components/oturum-baslat-dialog';
```

**(c) satır 136–138 (bileşen başı):**

eski:
```tsx
  const { id } = useParams<{ id: string }>();
  const orgId = id ?? '';
  const queryClient = useQueryClient();
```
yeni:
```tsx
  const { id } = useParams<{ id: string }>();
  const orgId = id ?? '';
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { session } = useSession();
  const userId = session?.user.id ?? '';
  // G38 Task 9 — `enabled: true`: bu ekran RequirePlatformAdmin altındadır
  // (router.tsx:537) ve AdminShell şeridi ZATEN aynı queryKey'i tutar; hook
  // tek sahiptir, EK ağ isteği doğmaz (30 sn poll paylaşılır).
  const { oturum: destekOturumu } = useDestekOturumu({ enabled: true });
```

**(d) satır 164 (state):**

eski:
```tsx
  const [durumOnayAcik, setDurumOnayAcik] = useState(false);
```
yeni:
```tsx
  const [durumOnayAcik, setDurumOnayAcik] = useState(false);
  const [oturumAcik, setOturumAcik] = useState(false);
```

**(e) satır 241 (türetilenler):**

eski:
```tsx
  const aksiyonlarKapali = listeSatiri === null || listQuery.isError;
```
yeni:
```tsx
  const aksiyonlarKapali = listeSatiri === null || listQuery.isError;
  // G38 Task 9 (spec §6.5 + §3.1 kara listesi) — aktif destek oturumu varken
  // panelin okul-yazma işlemleri KAPALIDIR: `admin_set_org_status`/
  // `admin_change_plan`/`save_retention_policy` DB'de de `destek_oturumu_yasak`
  // fırlatır (migration 20260828210000); UI aynı kuralı ÖNCEDEN görünür kılar.
  // Tooltip devre dışı düğmede TETİKLENMEDİĞİ için gerekçe GÖRÜNÜR metin
  // (`panel.onceKapat`) olarak eylem kutusunun başına yazılır — tek kopya,
  // beş düğmenin ortak açıklaması.
  const buOkuldaOturum = destekOturumu !== null && destekOturumu.organizationId === orgId;
  const baskaOkuldaOturum = destekOturumu !== null && destekOturumu.organizationId !== orgId;
```

**(f) satır 262–277 (`PageHeader.actions`)** — `actions={` satırı **8 boşluk**
girintilidir (dosyadan birebir kopya; +2 kaydırma metin eşleşmesini bozar):

eski:
```tsx
        actions={
          <>
            <Button variant="secondary" size="sm" disabled={aksiyonlarKapali} onClick={() => setExtendAcik(true)}>
              {PLATFORM_ADMIN_METIN.islem.uzat}
            </Button>
            <Button variant="secondary" size="sm" disabled={aksiyonlarKapali} onClick={() => setPlanAcik(true)}>
              {PLATFORM_ADMIN_METIN.islem.paketDegistir}
            </Button>
            <Button variant="secondary" size="sm" disabled={aksiyonlarKapali} onClick={() => setOverrideAcik(true)}>
              {PLATFORM_ADMIN_METIN.islem.ozellikler}
            </Button>
            <Button variant="secondary" size="sm" onClick={() => setDurumOnayAcik(true)}>
              {detay.kunye.status === 'active' ? PLATFORM_ADMIN_METIN.islem.askiyaAl : PLATFORM_ADMIN_METIN.islem.aktifEt}
            </Button>
          </>
        }
```
yeni:
```tsx
        actions={
          <>
            {destekOturumu !== null ? (
              <span className="text-caption text-natural-text-muted">{SUPPORT_SESSION_METIN.panel.onceKapat}</span>
            ) : null}
            <Button variant="secondary" size="sm" disabled={aksiyonlarKapali || destekOturumu !== null} onClick={() => setExtendAcik(true)}>
              {PLATFORM_ADMIN_METIN.islem.uzat}
            </Button>
            <Button variant="secondary" size="sm" disabled={aksiyonlarKapali || destekOturumu !== null} onClick={() => setPlanAcik(true)}>
              {PLATFORM_ADMIN_METIN.islem.paketDegistir}
            </Button>
            <Button variant="secondary" size="sm" disabled={aksiyonlarKapali || destekOturumu !== null} onClick={() => setOverrideAcik(true)}>
              {PLATFORM_ADMIN_METIN.islem.ozellikler}
            </Button>
            <Button variant="secondary" size="sm" disabled={destekOturumu !== null} onClick={() => setDurumOnayAcik(true)}>
              {detay.kunye.status === 'active' ? PLATFORM_ADMIN_METIN.islem.askiyaAl : PLATFORM_ADMIN_METIN.islem.aktifEt}
            </Button>
            {/* 5. düğme (spec §6.5): bu okulda aktif oturum → okul kabuğuna
                geçiş; başka okulda aktif → devre dışı (tek-oturum kuralı,
                DB'de `cakisma`); oturum yok → başlatma diyaloğu. */}
            {buOkuldaOturum ? (
              <Button variant="secondary" size="sm" onClick={() => navigate('/')}>
                {SUPPORT_SESSION_METIN.panel.okulaGit}
              </Button>
            ) : (
              <Button variant="secondary" size="sm" disabled={baskaOkuldaOturum} onClick={() => setOturumAcik(true)}>
                {SUPPORT_SESSION_METIN.panel.destekOturumu}
              </Button>
            )}
          </>
        }
```

**(g) satır 503–507 (diyalog yığınının sonu)** — `onConfirm` satırı **8 boşluk**,
kapanış `}` **sütun 0**'dadır (dosyadan birebir kopya):

eski:
```tsx
        onConfirm={() => statusMutation.mutate()}
      />
    </div>
  );
}
```
yeni:
```tsx
        onConfirm={() => statusMutation.mutate()}
      />
      <OturumBaslatDialog
        open={oturumAcik}
        onOpenChange={setOturumAcik}
        organizationId={orgId}
        okulAd={detay.kunye.name}
        onBaslatildi={() => {
          // Sıra spec §6.5: (1) localStorage işareti — `use-organization`
          // sanal üyeliği yeni sekmede/F5'te bu işaretle uyanır; (2) oturum
          // sorgusunu tazele (şerit ve sanal üyelik AYNI anahtarı okur);
          // (3) okul kabuğuna geç. `platformAdminKeys` KULLANILMAZ —
          // anahtar literal (eager guards.tsx ile AYNI sözleşme).
          window.localStorage.setItem(DESTEK_OTURUMU_ISARETI, '1');
          void queryClient.invalidateQueries({ queryKey: supportSessionKeys.self(userId) });
          navigate('/');
        }}
      />
    </div>
  );
}
```

- [ ] **Step 9: Testleri koş, GREEN**

Run (apps/web): `npm run test -- --run tests/routes/admin-org-detail.test.tsx tests/features/oturum-baslat-dialog.test.tsx`
Expected: iki dosya da PASS; `admin-org-detail`'in mevcut testleri dahil hepsi yeşil.

- [ ] **Step 10: `kart-basligi-paritesi` glob'unu genişlet (geçici 9999 eşiğiyle ÖLÇ)**

`apps/web/tests/features/kart-basligi-paritesi.test.ts` — iki noktada "eski → yeni".

**(a) glob dizisi (satır 59–60):**

eski:
```ts
    '/src/features/support/components/*.tsx',
  ],
```
yeni:
```ts
    '/src/features/support/components/*.tsx',
    // G38 Task 9 — destek oturumu bileşenleri (oturum-baslat-dialog.tsx +
    // Task 10'un platform-destek-karti.tsx'i). Kart başlığı kuralı bu
    // dizinde de zorlanır.
    '/src/features/support-session/components/*.tsx',
  ],
```

**(b) öz-test (satır 89–90) — ÖNCE geçici üst sınırla ÖLÇ:**

eski:
```ts
  it('öz-test: glob en az 60 dosya buluyor (boş-glob sahte-yeşili yok)', () => {
    expect(KART_FILES.length).toBeGreaterThanOrEqual(60);
```
geçici (YALNIZ ölçüm için):
```ts
  it('öz-test: glob en az 60 dosya buluyor (boş-glob sahte-yeşili yok)', () => {
    expect(KART_FILES.length).toBeGreaterThanOrEqual(9999);
```

Run (apps/web): `npm run test -- --run tests/features/kart-basligi-paritesi.test.ts`
Expected: FAIL — AssertionError satırı `expected NN to be greater than or equal to 9999`
biçiminde GERÇEK dosya sayısını (NN) verir. NN'yi not al (beklenen 61 — bugünkü 60 + yeni
`oturum-baslat-dialog.tsx`; sayı farklıysa ÖLÇÜLEN değer kullanılır, tahmin EDİLMEZ).

- [ ] **Step 11: Ölçülen eşiği yaz**

> ⚠ `NN` bir **YER TUTUCUDUR** — Step 10'da AssertionError satırından okunan RAKAM
> (beklenen 61) hem `it(...)` başlığına hem `toBeGreaterThanOrEqual(...)` argümanına
> **rakam olarak** yazılır. `NN` dizesi koda ASLA girmez; commit'ten önce
> `grep -n "NN" apps/web/tests/features/kart-basligi-paritesi.test.ts` çıktısı BOŞ olmalıdır.

`apps/web/tests/features/kart-basligi-paritesi.test.ts` — "eski → yeni" (NN = Step 10'da
okunan sayı; başlıktaki sayı ile `toBeGreaterThanOrEqual` argümanı AYNI olur):

eski:
```ts
  it('öz-test: glob en az 60 dosya buluyor (boş-glob sahte-yeşili yok)', () => {
    expect(KART_FILES.length).toBeGreaterThanOrEqual(9999);
```
yeni:
```ts
  // G38 Task 9 — `/src/features/support-session/components/*.tsx` eklendi;
  // eşik G37 Task 7 fix 1'in yöntemiyle ÖLÇÜLDÜ (sahte üst sınır 9999 →
  // AssertionError'ın "expected NN to be..." satırı), tahmin EDİLMEDİ: 60 → NN.
  it('öz-test: glob en az NN dosya buluyor (boş-glob sahte-yeşili yok)', () => {
    expect(KART_FILES.length).toBeGreaterThanOrEqual(NN);
```

ve aynı `it` gövdesindeki dosya-adı iddialarının SONUNA (satır 99'daki
`veli-ozet-etkilesim.tsx` iddiasından SONRA) ekle:

```ts
    expect(KART_FILES.some((f) => f.endsWith('oturum-baslat-dialog.tsx'))).toBe(true);
```

Run (apps/web): `npm run test -- --run tests/features/kart-basligi-paritesi.test.ts`
Expected: PASS (öz-test + `CardTitle font-display` kapısı; `oturum-baslat-dialog.tsx`
hiç `<CardTitle>` içermediğinden ihlal listesi boş kalır).

- [ ] **Step 12: Tam koşu + lint + build + bundle**

Run (apps/web): `npm run test`
Expected: tüm paket yeşil. Dosya sayısı: G37 kapanışındaki **231** + Task 5'in
`tests/functions/rol-mantik.test.ts`'i (1) + Task 7'nin üç dosyası
(`support-session-messages`, `use-platform-admin-self`, `use-destek-oturumu`) +
Task 8'in `destek-oturumu-seridi.test.tsx`'i (1) + bu görevin
`oturum-baslat-dialog.test.tsx`'i (1) = **237**. Toplam test sayısı 4099'un ÜSTÜNDE —
ölçülen sayılar rapora yazılır.

Run (apps/web): `npm run lint`
Expected: 0 hata / 0 uyarı.

Run (apps/web): `npm run build`
Expected: `tsc --noEmit` temiz + vite build başarılı.

Run (apps/web): `npm run check:bundle`
Expected: entry ≤ 260 KB. Bu görev YALNIZ lazy dosyalara dokunur
(`routes/admin/organizations/detail.tsx`, `features/support-session/components/*`) —
tek eager dosya `components/ui/page-header.tsx` ve değişiklik tek bir CSS sınıfı; ölçülen
değer G37 kapanışındaki 228.77 KB'den anlamlı sapmamalı. Sapma varsa rapora yazılır.

- [ ] **Step 13: Commit**

```bash
git add apps/web/src/features/support-session/components/oturum-baslat-dialog.tsx apps/web/src/routes/admin/organizations/detail.tsx apps/web/src/components/ui/page-header.tsx apps/web/tests/features/oturum-baslat-dialog.test.tsx apps/web/tests/routes/admin-org-detail.test.tsx apps/web/tests/features/kart-basligi-paritesi.test.ts
git commit -m "feat(destek-oturumu): panel oturum baslatma diyalogu ve okul detayi dugme kurali (G38 Task 9)

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---

### Task 10: Okul — `PlatformDestekKarti` + `/settings/support` düğme kuralı

**Files:**
- Create: `apps/web/src/features/support-session/components/platform-destek-karti.tsx`
- Create: `apps/web/tests/features/platform-destek-karti.test.tsx`
- Modify: `apps/web/src/routes/settings/support.tsx` (import satırı 14, bileşen gövdesi
  50–54, dönüş kökü 73, `CardHeader` 75–81)
- Modify: `apps/web/tests/routes/settings-support.test.tsx` (mock bloğu + fikstürler +
  `orgValue` helper'ı + `beforeEach` + yeni `describe`)

**Interfaces:**
- Consumes (Task 7 çıktıları — AYNEN):
  - `features/support-session/api.ts`: `OkulDestekOturumu` (`id, organizationId, baslangic,
    bitis, yazmaIstendi, yazmaKarari, gerekce`), `fetchOkulSupportSessions(orgId): Promise<OkulDestekOturumu[]>`,
    `decideSupportWrite(id: string, onay: boolean): Promise<void>`,
    `endSupportSession(id: string): Promise<void>`, `supportSessionKeys.okul(orgId)`
    (`['org', orgId, 'support-session']`), `DestekOturumu`.
  - `features/support-session/messages.ts`: `SUPPORT_SESSION_METIN`, `mapSupportSessionError`.
  - `hooks/use-organization.tsx`: `useOrganization()` → `organization?.destekOturumu`
    (Task 7'nin `Membership` genişlemesi).
  - `features/notifications/api.ts`: `notificationKeys.pendingRoot(orgId)` (mevcut).
  - `features/support/zaman.ts`: `formatDestekZamani(iso)` (mevcut).
  - `components/ui/{card,badge,button,confirm-dialog,skeleton,toast}.tsx`.
- Produces (bu görevde SABİTLENEN arayüzler):
  ```ts
  // features/support-session/components/platform-destek-karti.tsx
  export function PlatformDestekKarti({ orgId }: { orgId: string }): JSX.Element | null
  // SUPPORT_SESSION_METIN alt-imzaları (Task 7 sözlüğünde bu tiplerle yaşar):
  //   kart: { baslik: string; baslangic: string; bitis: string; gerekce: string;
  //           gizlilikNotu: string; izinVer: string; reddet: string; sonlandir: string;
  //           izinOnay: { baslik: string; aciklama: string; onayla: string };
  //           sonlandirOnay: { baslik: string; aciklama: string; onayla: string };
  //           hata: string; tekrarDene: string }
  //     ← `izinOnay.aciklama` / `sonlandirOnay.aciklama` spec §6.7 listesinde
  //       YOKTU; `ConfirmDialogProps.description` ZORUNLU prop olduğu için eklendi.
  //   serit.mod: { saltOkuma: string; yazmaAcik: string; onayBekleniyor: string; reddedildi: string }
  //   panel.onceKapat: string
  ```

- [ ] **Step 1: `platform-destek-karti` testini yaz (RED)**

`apps/web/tests/features/platform-destek-karti.test.tsx` (yeni dosya):

```tsx
// apps/web/tests/features/platform-destek-karti.test.tsx — PlatformDestekKarti
// (G38 Task 10; spec §6.6). Kalıp: tests/features/nakil-dialog.test.tsx
// (router GEREKMEZ; QueryClientProvider + yerel <Toaster/>; useOrganization
// tam mock, support-session api importOriginal ile kısmi mock — sözlük ve
// mapSupportSessionError GERÇEK kalır).
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import type { OrganizationContextValue, Membership } from '../../src/hooks/use-organization';
import type { DestekOturumu, OkulDestekOturumu } from '../../src/features/support-session/api';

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
vi.mock('../../src/features/support-session/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/support-session/api')>();
  return {
    ...actual,
    fetchOkulSupportSessions: vi.fn(),
    decideSupportWrite: vi.fn(),
    endSupportSession: vi.fn(),
  };
});

import { useOrganization } from '../../src/hooks/use-organization';
import {
  fetchOkulSupportSessions,
  decideSupportWrite,
  endSupportSession,
} from '../../src/features/support-session/api';
import { createQueryClient } from '../../src/lib/query';
import { Toaster } from '../../src/components/ui/toast';
import { SUPPORT_SESSION_METIN } from '../../src/features/support-session/messages';
import { formatDestekZamani } from '../../src/features/support/zaman';
import { PlatformDestekKarti } from '../../src/features/support-session/components/platform-destek-karti';

const mockedUseOrganization = vi.mocked(useOrganization);
const mockedFetch = vi.mocked(fetchOkulSupportSessions);
const mockedDecide = vi.mocked(decideSupportWrite);
const mockedEnd = vi.mocked(endSupportSession);
const M = SUPPORT_SESSION_METIN;

function oturum(overrides: Partial<OkulDestekOturumu> = {}): OkulDestekOturumu {
  return {
    id: 'ses-1',
    organizationId: 'org-1',
    baslangic: '2026-08-26T09:00:00Z',
    bitis: '2026-08-26T11:00:00Z',
    yazmaIstendi: false,
    yazmaKarari: null,
    gerekce: 'Veli sikayeti incelemesi',
    ...overrides,
  };
}

function adminOturumu(): DestekOturumu {
  return {
    id: 'ses-1',
    organizationId: 'org-1',
    okulAd: 'Yıldız Anaokulu',
    logoUrl: null,
    baslangic: '2026-08-26T09:00:00Z',
    bitis: '2026-08-26T11:00:00Z',
    saltOkuma: true,
    yazmaIstendi: false,
    yazmaKarari: null,
    gerekce: 'Veli sikayeti incelemesi',
  };
}

function orgValue(destekOturumu?: DestekOturumu): OrganizationContextValue {
  const uye: Membership = {
    organizationId: 'org-1',
    role: 'owner',
    organization: { id: 'org-1', name: 'Yıldız Anaokulu', logoUrl: null },
    destekOturumu,
  };
  return {
    status: 'ready',
    memberships: [uye],
    organization: uye,
    setActiveOrganization: vi.fn(),
    refetch: vi.fn(),
  };
}

function renderKart(queryClient = createQueryClient()) {
  return render(
    <QueryClientProvider client={queryClient}>
      <Toaster />
      <PlatformDestekKarti orgId="org-1" />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  mockedUseOrganization.mockReturnValue(orgValue());
});

describe('PlatformDestekKarti — dört durum', () => {
  it('yükleniyor: kart başlığı + iskelet', () => {
    mockedFetch.mockReturnValue(new Promise(() => {}));
    const { container } = renderKart();
    expect(screen.getByText(M.kart.baslik)).toBeInTheDocument();
    expect(container.querySelector('.animate-pulse')).toBeInTheDocument();
  });

  it('hata: kart KAYBOLMAZ, "Tekrar dene" yeniden dener', async () => {
    mockedFetch.mockRejectedValue(new Error('boom'));
    const user = userEvent.setup();
    renderKart();
    const tekrar = await screen.findByRole('button', { name: M.kart.tekrarDene }, { timeout: 3000 });
    expect(screen.getByText(M.kart.hata)).toBeInTheDocument();
    mockedFetch.mockResolvedValue([oturum()]);
    await user.click(tekrar);
    expect(await screen.findByText('Veli sikayeti incelemesi')).toBeInTheDocument();
  });

  it('aktif oturum yok: kart HİÇ render edilmez', async () => {
    mockedFetch.mockResolvedValue([]);
    const { container } = renderKart();
    await waitFor(() => expect(mockedFetch).toHaveBeenCalled());
    await waitFor(() => expect(screen.queryByText(M.kart.baslik)).not.toBeInTheDocument());
    expect(container).toBeEmptyDOMElement();
  });

  it('aktif oturum: başlangıç/bitiş/gerekçe/gizlilik notu ve salt-okuma rozeti', async () => {
    mockedFetch.mockResolvedValue([oturum()]);
    renderKart();
    expect(await screen.findByText(M.kart.baslik)).toBeInTheDocument();
    expect(screen.getByText(M.serit.mod.saltOkuma)).toBeInTheDocument();
    expect(screen.getByText(formatDestekZamani('2026-08-26T09:00:00Z'))).toBeInTheDocument();
    expect(screen.getByText(formatDestekZamani('2026-08-26T11:00:00Z'))).toBeInTheDocument();
    expect(screen.getByText('Veli sikayeti incelemesi')).toBeInTheDocument();
    expect(screen.getByText(M.kart.gizlilikNotu)).toBeInTheDocument();
    // Destek personelinin kimliği GÖSTERİLMEZ (spec §6.6) — sorgu `admin_id`
    // alanını hiç istemez; kartta e-posta biçiminde hiçbir metin geçmez.
    expect(screen.queryByText(/@/)).not.toBeInTheDocument();
  });

  it('yazma açık oturumda mod rozeti "düzenleme açık"', async () => {
    mockedFetch.mockResolvedValue([oturum({ yazmaIstendi: true, yazmaKarari: 'approved' })]);
    renderKart();
    expect(await screen.findByText(M.serit.mod.yazmaAcik)).toBeInTheDocument();
  });

  it('reddedilmiş istekte mod rozeti "reddedildi"', async () => {
    mockedFetch.mockResolvedValue([oturum({ yazmaIstendi: true, yazmaKarari: 'rejected' })]);
    renderKart();
    expect(await screen.findByText(M.serit.mod.reddedildi)).toBeInTheDocument();
  });
});

describe('PlatformDestekKarti — kararlar ve sonlandırma', () => {
  it('karar bekleyen: rozet "onay bekleniyor"; izin ver → ConfirmDialog → decideSupportWrite(id, true)', async () => {
    mockedFetch.mockResolvedValue([oturum({ yazmaIstendi: true })]);
    mockedDecide.mockResolvedValue(undefined);
    const user = userEvent.setup();
    renderKart();
    expect(await screen.findByText(M.serit.mod.onayBekleniyor)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: M.kart.izinVer }));
    expect(await screen.findByText(M.kart.izinOnay.baslik)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: M.kart.izinOnay.onayla }));
    await waitFor(() => expect(mockedDecide).toHaveBeenCalledWith('ses-1', true));
  });

  it('Reddet: onay diyaloğu OLMADAN decideSupportWrite(id, false)', async () => {
    mockedFetch.mockResolvedValue([oturum({ yazmaIstendi: true })]);
    mockedDecide.mockResolvedValue(undefined);
    const user = userEvent.setup();
    renderKart();
    await user.click(await screen.findByRole('button', { name: M.kart.reddet }));
    await waitFor(() => expect(mockedDecide).toHaveBeenCalledWith('ses-1', false));
  });

  it('Oturumu sonlandır → ConfirmDialog "Evet, sonlandır" → endSupportSession(id)', async () => {
    mockedFetch.mockResolvedValue([oturum()]);
    mockedEnd.mockResolvedValue(undefined);
    const user = userEvent.setup();
    renderKart();
    await user.click(await screen.findByRole('button', { name: M.kart.sonlandir }));
    expect(await screen.findByText(M.kart.sonlandirOnay.baslik)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: M.kart.sonlandirOnay.onayla }));
    await waitFor(() => expect(mockedEnd).toHaveBeenCalledWith('ses-1'));
  });

  it('karar hatası (yetkisiz) sözlükten toast basar', async () => {
    mockedFetch.mockResolvedValue([oturum({ yazmaIstendi: true })]);
    mockedDecide.mockRejectedValue(new Error('yetkisiz'));
    const user = userEvent.setup();
    renderKart();
    await user.click(await screen.findByRole('button', { name: M.kart.reddet }));
    expect(await screen.findByText(M.hatalar.yetkisiz)).toBeInTheDocument();
  });

  it('oturumdaki admin görünümü: izin ver/reddet GİZLİ, sonlandır görünür', async () => {
    mockedUseOrganization.mockReturnValue(orgValue(adminOturumu()));
    mockedFetch.mockResolvedValue([oturum({ yazmaIstendi: true })]);
    renderKart();
    expect(await screen.findByRole('button', { name: M.kart.sonlandir })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: M.kart.izinVer })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: M.kart.reddet })).not.toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Testi koş, RED olduğunu gör**

Run (apps/web): `npm run test -- --run tests/features/platform-destek-karti.test.tsx`
Expected: FAIL — `Failed to resolve import ".../features/support-session/components/platform-destek-karti"`.

- [ ] **Step 3: `PlatformDestekKarti` bileşenini yaz**

`apps/web/src/features/support-session/components/platform-destek-karti.tsx` (yeni dosya):

```tsx
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Badge, type BadgeTone } from '../../../components/ui/badge';
import { Button } from '../../../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../../../components/ui/card';
import { ConfirmDialog } from '../../../components/ui/confirm-dialog';
import { Skeleton } from '../../../components/ui/skeleton';
import { toast } from '../../../components/ui/toast';
import { useOrganization } from '../../../hooks/use-organization';
import { notificationKeys } from '../../notifications/api';
import { formatDestekZamani } from '../../support/zaman';
import {
  supportSessionKeys,
  fetchOkulSupportSessions,
  decideSupportWrite,
  endSupportSession,
  type OkulDestekOturumu,
} from '../api';
import { SUPPORT_SESSION_METIN, mapSupportSessionError } from '../messages';

// features/support-session/components/platform-destek-karti.tsx — G38 Task 10
// (docs/plans/38-destek-oturumu.md; spec §6.6). Okulun (owner/admin) üstünde
// açık bir platform destek oturumu varken /settings/support sayfasının EN
// ÜSTÜNDE görünen şeffaflık kartı.
//
// Sorgu: RLS'li doğrudan SELECT (`support_sessions_select`) + istemci süzgeci
// `expires_at > now` (api.ts) — süresi dolmuş ama cron henüz kapatmamış satır
// (≤5 dk) HAYALET KART göstermez. Kolon listesi SABİT: `admin_id` istemciye
// İNMEZ (destek personelinin kimliği okula gösterilmez — spec §6.6).
//
// 4 durum (spec §6.6): pending → iskelet; hata → kart KAYBOLMAZ ("Tekrar dene";
// şeffaflık kararı K7 — TrialBanner'ın sessiz `null` kalıbı burada
// KULLANILMAZ); aktif satır yok → `null`; aktif → içerik.
const M = SUPPORT_SESSION_METIN;

// Mod = yazma kararının okul-tarafı okuması. `yazmaKarari === 'approved'`
// DIŞINDAKİ her hâl salt-okumadır (DB'deki `write_decision is distinct from
// 'approved'` ifadesinin istemci aynası — spec §3.7). Badge burada DURUM
// bildirir (kimlik DEĞİL), bu yüzden semantic tone meşrudur (§9.4).
function modRozeti(oturum: OkulDestekOturumu): { etiket: string; tone: BadgeTone } {
  if (oturum.yazmaKarari === 'approved') return { etiket: M.serit.mod.yazmaAcik, tone: 'danger' };
  if (oturum.yazmaKarari === 'rejected') return { etiket: M.serit.mod.reddedildi, tone: 'warning' };
  if (oturum.yazmaIstendi) return { etiket: M.serit.mod.onayBekleniyor, tone: 'warning' };
  return { etiket: M.serit.mod.saltOkuma, tone: 'warning' };
}

export function PlatformDestekKarti({ orgId }: { orgId: string }) {
  const queryClient = useQueryClient();
  const { organization } = useOrganization();
  // Kartı GÖREN kullanıcı oturumdaki platform admin'in kendisiyse (sanal
  // üyelik — spec §6.1) onay/ret düğmeleri GİZLENİR: admin kendi yazma
  // isteğini onaylayamaz. DB'de de `decide_support_write`'ın gerçek-okul
  // kapısı `yetkisiz` fırlatır; UI aynı kuralı görünür kılar.
  const adminGorunumu = Boolean(organization?.destekOturumu);

  const [izinOnayAcik, setIzinOnayAcik] = useState(false);
  const [sonlandirOnayAcik, setSonlandirOnayAcik] = useState(false);

  const query = useQuery({
    queryKey: supportSessionKeys.okul(orgId),
    queryFn: () => fetchOkulSupportSessions(orgId),
    refetchInterval: 30_000,
  });

  // Karar/sonlandırma sonrası: kartın kendi sorgusu + zil sayacı
  // (`destek_yazma_onayi`, get_pending_counts 9. anahtarı) tazelenir.
  const tazele = () => {
    void queryClient.invalidateQueries({ queryKey: supportSessionKeys.okul(orgId) });
    void queryClient.invalidateQueries({ queryKey: notificationKeys.pendingRoot(orgId) });
  };

  const kararMutation = useMutation({
    mutationFn: ({ id, onay }: { id: string; onay: boolean }) => decideSupportWrite(id, onay),
    onSuccess: () => {
      // Başarı toast'ı YOK: kartın mod rozeti anında değişerek geri bildirimi
      // KENDİSİ veriyor (sözlükte ayrıca bir başarı anahtarı AÇILMADI).
      tazele();
      setIzinOnayAcik(false);
    },
    onError: (error) => {
      toast.error(mapSupportSessionError(error));
      setIzinOnayAcik(false);
    },
  });

  const sonlandirMutation = useMutation({
    mutationFn: (id: string) => endSupportSession(id),
    onSuccess: () => {
      tazele();
      setSonlandirOnayAcik(false);
    },
    onError: (error) => {
      toast.error(mapSupportSessionError(error));
      setSonlandirOnayAcik(false);
    },
  });

  if (query.isPending) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="font-display font-bold">{M.kart.baslik}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-4 w-1/2" />
        </CardContent>
      </Card>
    );
  }

  if (query.isError) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="font-display font-bold">{M.kart.baslik}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-3">
          <p className="text-body text-natural-text-secondary">{M.kart.hata}</p>
          <Button variant="secondary" size="sm" onClick={() => void query.refetch()}>
            {M.kart.tekrarDene}
          </Button>
        </CardContent>
      </Card>
    );
  }

  const oturum = query.data[0] ?? null;
  if (oturum === null) return null;

  const mod = modRozeti(oturum);
  const kararBekliyor = oturum.yazmaIstendi && oturum.yazmaKarari === null;

  return (
    <>
      <Card>
        <CardHeader className="flex-row items-start justify-between gap-3">
          <CardTitle className="font-display font-bold">{M.kart.baslik}</CardTitle>
          <Badge tone={mod.tone}>{mod.etiket}</Badge>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <dl className="flex flex-col gap-1 text-caption text-natural-text-secondary">
            <div className="flex flex-wrap gap-2">
              <dt className="font-semibold">{M.kart.baslangic}</dt>
              <dd className="tabular-mono">{formatDestekZamani(oturum.baslangic)}</dd>
            </div>
            <div className="flex flex-wrap gap-2">
              <dt className="font-semibold">{M.kart.bitis}</dt>
              <dd className="tabular-mono">{formatDestekZamani(oturum.bitis)}</dd>
            </div>
            <div className="flex flex-wrap gap-2">
              <dt className="font-semibold">{M.kart.gerekce}</dt>
              <dd className="min-w-0">{oturum.gerekce}</dd>
            </div>
          </dl>
          <p className="text-caption text-natural-text-muted">{M.kart.gizlilikNotu}</p>
          <div className="flex flex-wrap items-center gap-2">
            {kararBekliyor && !adminGorunumu ? (
              <>
                <Button size="sm" onClick={() => setIzinOnayAcik(true)}>
                  {M.kart.izinVer}
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  loading={kararMutation.isPending}
                  onClick={() => kararMutation.mutate({ id: oturum.id, onay: false })}
                >
                  {M.kart.reddet}
                </Button>
              </>
            ) : null}
            <Button variant="danger" size="sm" onClick={() => setSonlandirOnayAcik(true)}>
              {M.kart.sonlandir}
            </Button>
          </div>
        </CardContent>
      </Card>

      <ConfirmDialog
        open={izinOnayAcik}
        onOpenChange={(open) => {
          if (!open) setIzinOnayAcik(false);
        }}
        title={M.kart.izinOnay.baslik}
        description={M.kart.izinOnay.aciklama}
        confirmLabel={M.kart.izinOnay.onayla}
        loading={kararMutation.isPending}
        onConfirm={() => kararMutation.mutate({ id: oturum.id, onay: true })}
      />
      <ConfirmDialog
        open={sonlandirOnayAcik}
        onOpenChange={(open) => {
          if (!open) setSonlandirOnayAcik(false);
        }}
        title={M.kart.sonlandirOnay.baslik}
        description={M.kart.sonlandirOnay.aciklama}
        confirmLabel={M.kart.sonlandirOnay.onayla}
        tone="danger"
        loading={sonlandirMutation.isPending}
        onConfirm={() => sonlandirMutation.mutate(oturum.id)}
      />
    </>
  );
}
```

- [ ] **Step 4: Testi koş, GREEN**

Run (apps/web): `npm run test -- --run tests/features/platform-destek-karti.test.tsx`
Expected: 11/11 PASS.

- [ ] **Step 5: `settings-support` testine kart + düğme kuralını ekle (RED)**

`apps/web/tests/routes/settings-support.test.tsx` — beş noktada değişir.

**(a) Mock bloğu — satır 34–37'deki `attachment-api` mock'undan SONRA ekle:**

```tsx
// G38 Task 10 — sayfanın üstünde artık PlatformDestekKarti var (kendi RLS'li
// sorgusunu atar); testler ağ istemesin diye api kısmi mock'lanır (sözlük ve
// mapSupportSessionError GERÇEK kalır).
vi.mock('../../src/features/support-session/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/support-session/api')>();
  return {
    ...actual,
    fetchOkulSupportSessions: vi.fn(),
    decideSupportWrite: vi.fn(),
    endSupportSession: vi.fn(),
  };
});
```

**(b) İmport bloğu — satır 47'deki `import SupportSettingsPage …` satırından ÖNCE ekle:**

```tsx
import { fetchOkulSupportSessions } from '../../src/features/support-session/api';
import type { DestekOturumu, OkulDestekOturumu } from '../../src/features/support-session/api';
import { SUPPORT_SESSION_METIN } from '../../src/features/support-session/messages';
```

ve `const M = SUPPORT_METIN;` (satır 53) satırından SONRA ekle:

```tsx
const mockedOkulOturumlari = vi.mocked(fetchOkulSupportSessions);
const S = SUPPORT_SESSION_METIN;

function destekOturumuFixture(): DestekOturumu {
  return {
    id: 'ses-1',
    organizationId: 'org-1',
    okulAd: 'Yıldız Anaokulu',
    logoUrl: null,
    baslangic: '2026-08-26T09:00:00Z',
    bitis: '2026-08-26T11:00:00Z',
    saltOkuma: true,
    yazmaIstendi: false,
    yazmaKarari: null,
    gerekce: 'Veli sikayeti incelemesi',
  };
}

function okulOturumuFixture(): OkulDestekOturumu {
  return {
    id: 'ses-1',
    organizationId: 'org-1',
    baslangic: '2026-08-26T09:00:00Z',
    bitis: '2026-08-26T11:00:00Z',
    yazmaIstendi: false,
    yazmaKarari: null,
    gerekce: 'Veli sikayeti incelemesi',
  };
}
```

**(c) `orgValue` helper'ı — "eski → yeni"** (sanal üyeliğin `destekOturumu` alanı):

eski:
```tsx
function orgValue(role: Membership['role'] = 'owner'): OrganizationContextValue {
  const uye = membership(role);
  return { status: 'ready', memberships: [uye], organization: uye, setActiveOrganization: vi.fn(), refetch: vi.fn() };
}
```
yeni:
```tsx
function orgValue(
  role: Membership['role'] = 'owner',
  destekOturumu?: DestekOturumu,
): OrganizationContextValue {
  // G38 Task 10 — `destekOturumu` verilirse kullanıcı, okulu destek
  // oturumundan gören platform admin'dir (sanal üyelik, spec §6.1).
  const uye: Membership = { ...membership(role), destekOturumu };
  return { status: 'ready', memberships: [uye], organization: uye, setActiveOrganization: vi.fn(), refetch: vi.fn() };
}
```

**(d) `beforeEach` — "eski → yeni":**

eski:
```tsx
beforeEach(() => {
  vi.resetAllMocks();
  mockedUseOrganization.mockReturnValue(orgValue());
});
```
yeni:
```tsx
beforeEach(() => {
  vi.resetAllMocks();
  mockedUseOrganization.mockReturnValue(orgValue());
  // Varsayılan: açık destek oturumu YOK → PlatformDestekKarti `null` döner.
  mockedOkulOturumlari.mockResolvedValue([]);
});
```

**(e) Dosyanın SONUNA yeni `describe` bloğu ekle:**

```tsx
describe('SupportSettingsPage — platform destek oturumu (G38 Task 10)', () => {
  it('oturum yok: kart render edilmez, "Yeni talep" aktif, uyarı metni YOK', async () => {
    mockedFetch.mockResolvedValue([]);
    renderPage();
    expect(await screen.findByText(M.liste.bos)).toBeInTheDocument();
    expect(screen.queryByText(S.kart.baslik)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: M.yeniTalep })).toBeEnabled();
    expect(screen.queryByText(S.panel.onceKapat)).not.toBeInTheDocument();
  });

  it('okul kullanıcısı, açık oturum var: kart talep listesinin ÜSTÜNDE görünür', async () => {
    mockedFetch.mockResolvedValue([]);
    mockedOkulOturumlari.mockResolvedValue([okulOturumuFixture()]);
    renderPage();
    const kartBaslik = await screen.findByText(S.kart.baslik);
    const listeBaslik = screen.getByText(M.baslik);
    // DOM sırası: şeffaflık kartı, destek talepleri kartından ÖNCE gelir.
    expect(
      kartBaslik.compareDocumentPosition(listeBaslik) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    // Okul kullanıcısında (sanal üyelik YOK) "Yeni talep" AÇIK kalır.
    expect(screen.getByRole('button', { name: M.yeniTalep })).toBeEnabled();
  });

  it('oturumdaki platform admin: "Yeni talep" devre dışı + görünür uyarı metni', async () => {
    mockedUseOrganization.mockReturnValue(orgValue('owner', destekOturumuFixture()));
    mockedFetch.mockResolvedValue([]);
    mockedOkulOturumlari.mockResolvedValue([okulOturumuFixture()]);
    renderPage();
    await screen.findByText(S.kart.baslik);
    expect(screen.getByRole('button', { name: M.yeniTalep })).toBeDisabled();
    expect(screen.getByText(S.panel.onceKapat)).toBeInTheDocument();
  });

  it('yetkisiz (teacher): kart sorgusu da HİÇ atılmaz', () => {
    mockedUseOrganization.mockReturnValue(orgValue('teacher'));
    renderPage();
    expect(screen.getByText(M.yetkisiz.baslik)).toBeInTheDocument();
    expect(mockedOkulOturumlari).not.toHaveBeenCalled();
  });
});
```

- [ ] **Step 6: Testi koş, RED olduğunu gör**

Run (apps/web): `npm run test -- --run tests/routes/settings-support.test.tsx`
Expected: FAIL — yeni 4 testin 3'ü düşer (`S.kart.baslik` sayfada YOK; "Yeni talep" her
durumda etkin; `S.panel.onceKapat` YOK). Mevcut testler YEŞİL kalır.

- [ ] **Step 7: `/settings/support` sayfasını güncelle**

`apps/web/src/routes/settings/support.tsx` — üç noktada "eski → yeni".

**(a) satır 14 (import bloğu):**

eski:
```tsx
import { YeniTalepDialog } from '../../features/support/components/yeni-talep-dialog';
```
yeni:
```tsx
import { YeniTalepDialog } from '../../features/support/components/yeni-talep-dialog';
// G38 Task 10 (docs/plans/38-destek-oturumu.md; spec §6.6) — platform destek
// oturumu şeffaflık kartı + oturum sırasında kilitlenen okul yazma düğmesi.
import { PlatformDestekKarti } from '../../features/support-session/components/platform-destek-karti';
import { SUPPORT_SESSION_METIN } from '../../features/support-session/messages';
```

**(b) satır 50–54 (bileşen gövdesi başı):**

eski:
```tsx
  const yetkili = can('org.settings');
  const orgId = organization?.organizationId;

  const [filtre, setFiltre] = useState<SupportFiltre>('acik');
  const [dialogAcik, setDialogAcik] = useState(false);
```
yeni:
```tsx
  const yetkili = can('org.settings');
  const orgId = organization?.organizationId;
  // G38 Task 10 — okulu destek oturumundan gören platform admin (sanal üyelik,
  // spec §6.1) okul adına destek TALEBİ AÇAMAZ: `open_support_ticket` DB'de
  // `destek_oturumu_yasak` fırlatır (migration 20260828210000). Düğme aynı
  // kuralı ÖNCEDEN görünür kılar (tooltip devre dışı düğmede TETİKLENMEZ —
  // gerekçe görünür metin olarak yazılır).
  const destekOturumu = organization?.destekOturumu;

  const [filtre, setFiltre] = useState<SupportFiltre>('acik');
  const [dialogAcik, setDialogAcik] = useState(false);
```

**(c) satır 73–81 (`SettingsShell` açılışı + `CardHeader`):**

eski:
```tsx
    <SettingsShell>
      <Card id="ayar-destek" className="scroll-mt-24">
        <CardHeader className="flex-row items-start justify-between gap-3">
          <div>
            <CardTitle className="font-display font-bold">{M.baslik}</CardTitle>
            <p className="mt-1 text-caption text-natural-text-muted">{M.aciklama}</p>
          </div>
          <Button onClick={() => setDialogAcik(true)}>{M.yeniTalep}</Button>
        </CardHeader>
```
yeni:
```tsx
    <SettingsShell>
      {/* Şeffaflık kartı sayfanın EN ÜSTÜNDE (spec §6.6): okul, üzerinde açık
          bir platform oturumu olduğunu talep listesinden ÖNCE görür. Aktif
          oturum yoksa bileşen `null` döner — boşluk BIRAKMAZ. */}
      {orgId ? <PlatformDestekKarti orgId={orgId} /> : null}
      <Card id="ayar-destek" className="scroll-mt-24">
        <CardHeader className="flex-row items-start justify-between gap-3">
          <div>
            <CardTitle className="font-display font-bold">{M.baslik}</CardTitle>
            <p className="mt-1 text-caption text-natural-text-muted">{M.aciklama}</p>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2">
            {destekOturumu ? (
              <span className="text-caption text-natural-text-muted">{SUPPORT_SESSION_METIN.panel.onceKapat}</span>
            ) : null}
            <Button disabled={Boolean(destekOturumu)} onClick={() => setDialogAcik(true)}>
              {M.yeniTalep}
            </Button>
          </div>
        </CardHeader>
```

- [ ] **Step 8: Testleri koş, GREEN**

Run (apps/web): `npm run test -- --run tests/routes/settings-support.test.tsx tests/features/platform-destek-karti.test.tsx`
Expected: iki dosya da PASS.

- [ ] **Step 9: Kart başlığı kapısı + tam koşu + lint + build + bundle**

Run (apps/web): `npm run test -- --run tests/features/kart-basligi-paritesi.test.ts`
Expected: PASS — `platform-destek-karti.tsx`, Task 9'da glob'a eklenen
`/src/features/support-session/components/*.tsx` deseniyle OTOMATİK kapsamdadır; üç
`<CardTitle>` açılışının üçü de `font-display font-bold` taşır, ihlal listesi boş.
(Öz-test eşiği `toBeGreaterThanOrEqual` olduğundan yeni dosya eşiği DÜŞÜRMEZ.)

Run (apps/web): `npm run test`
Expected: tüm paket yeşil (Task 9 sonrası 237 dosya + bu görevin
`platform-destek-karti.test.tsx`'i = **238**; ölçülen toplam test sayısı rapora yazılır).

Run (apps/web): `npm run lint`
Expected: 0 hata / 0 uyarı.

Run (apps/web): `npm run build`
Expected: `tsc --noEmit` temiz + vite build başarılı.

Run (apps/web): `npm run check:bundle`
Expected: entry ≤ 260 KB. Bu görevin dokunduğu iki kaynak dosya da LAZY yolda
(`routes/settings/support.tsx` router.tsx:96'da `lazy()`; `features/support-session/
components/*` yalnız oradan ve `detail.tsx`'ten ithal edilir) — entry değeri Task 9
ölçümüyle AYNI kalmalı; sapma varsa rapora yazılır.

- [ ] **Step 10: Commit**

```bash
git add apps/web/src/features/support-session/components/platform-destek-karti.tsx apps/web/src/routes/settings/support.tsx apps/web/tests/features/platform-destek-karti.test.tsx apps/web/tests/routes/settings-support.test.tsx
git commit -m "feat(destek-oturumu): okul seffaflik karti ve yeni talep dugmesi kilidi (G38 Task 10)

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---


---

### Task 11: Doğrulama (tam koşu + EF dumanı + iki-tema canlı tur) + dokümantasyon (kapanış)

**Files:**
- Modify: `teknik-mimari.md` (§4.2 + §7.1 `organizations` kolon kilidi kaydı; §5.1 platform_admin hücresi + RPC sayacı; §5.4 uygulama revizyonu; §7.2c katalog +2 + purge muafiyeti; yeni `### 7.2p G38 — Destek oturumu`; §8.9 `support_session:{admin}` satırı + `assertRate` imzası; §11.1 #38 satırı; §11.2 işaretçi)
- Modify: `legal/incident.md` (Adım 2: aksiyon adları `support.session_started/ended` + "v1.1 no-op" notu → `admin_end_all_support_sessions()`)
- Modify: `CLAUDE.md` (migration damga notu: "bugün: `20260828210000`'den sonra")
- Create: `docs/audit/38-destek-oturumu.md` (kapanış raporu)
- Modify: `docs/plans/38-destek-oturumu.md` (bu dosya — Global Constraints'teki bundle sayısını gerçek sonuçla güncelle; başka değişiklik YOK)

**Interfaces:** Consumes Task 1-10'un tamamı. Produces: kapanış raporu (Fable'ın hafıza/push kararına girdi) + G39 planının başlangıç noktası (§7.2p).

- [ ] **Step 1: Tam koşu**

Run (repo kökü): `npx supabase db reset; npx supabase test db` → **88 dosyanın tamamı**
yeşil (G38 öncesi taban 87 dosya + yeni `90_g38_destek_oturumu.sql`; numaralar 89'a kadar
gider ama 23 ve 53 atlanmıştır — `ls supabase/tests/database/*.sql | wc -l` ile doğrulanır).
Ayrıntı: `90` → Task 4'ün plan(N) son değeri · `80` ve `74` güncel (74'ün plan'ı
115 → 121) · `66`/`68` kör-taramaları yeni tabloyu kapsıyor, ikisi de DEĞİŞTİRİLMEDEN yeşil.
Run (apps/web): `npm run test -- --run` → tüm dosyalar yeşil (0 skip; toplam sayıyı rapora yaz) · `npm run lint` → 0 hata · `npm run build` → başarılı · `npm run check:bundle` → entry ≤ 260 KB (sayıyı rapora yaz; Task 7'nin eager dokunuşları — `use-organization`, `use-platform-admin-self`, `providers`, `lib/query`, `guards` — entry'ye girer; AppShell/AdminShell şeridi LAZY).

- [ ] **Step 2: EF dumanı (yerel yığın, GERÇEK JWT)**

`docs/audit/37-destek-modulu.md` §4 tarifi AYNEN: `npx supabase db reset` →
`npx supabase functions serve` → password-grant JWT'ler.

**Ön hazırlık — ZORUNLU (seed'de TEK okul vardır).** `supabase/seed.sql:39` yalnız
`90000000-9999-0000-0000-000000000000` ("Demo Anaokulu") satırını yazar; `demo-mudur`
o okulun owner'ıdır, dolayısıyla bayrağı ONA vermek işe YARAMAZ:
`admin_start_support_session` hedef okulda GERÇEK üyelik gördüğü an `gecersiz_durum`
döner (Task 2 kapısı). Bu yüzden duman turundan ÖNCE **org'suz bir platform admin +
ikinci bir okul** psql ile ELLE kurulur. `demo-mudur` bayrak ALMAZ.

Konteyner adı `supabase_db_anaokulu`'dur (`supabase/config.toml:5` → `project_id = "anaokulu"`).
Aşağıdaki blok repo kökünden TEK seferde koşturulur (`seed.sql`'in kalıbı AYNEN:
tüm string kolonlar `''`, `auth.identities` satırı ZORUNLU — aksi halde GoTrue 500 döner):

```bash
docker exec -i supabase_db_anaokulu psql -U postgres -d postgres <<'SQL'
-- 1) Org'suz platform admin kullanıcısı (parola: DemoOkul2026!)
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  created_at, updated_at, confirmation_token, recovery_token, email_change,
  email_change_token_new, email_change_token_current,
  raw_app_meta_data, raw_user_meta_data
) values
  ('00000000-0000-0000-0000-000000000000','90000000-0000-0000-0000-0000000000f1',
   'authenticated','authenticated','padmin-duman@ornek.local',
   extensions.crypt('DemoOkul2026!', extensions.gen_salt('bf')), now(), now(), now(),
   '', '', '', '', '',
   '{"provider":"email","providers":["email"]}'::jsonb, '{"full_name":"Duman Platform Admin"}'::jsonb)
on conflict (id) do nothing;

insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select u.id::text, u.id,
       jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
       'email', now(), now(), now()
from auth.users u
where u.id = '90000000-0000-0000-0000-0000000000f1'
on conflict (provider_id, provider) do nothing;

-- profiles satırını on_auth_user_created trigger'ı açar; bayrak yalnız servis
-- rolleriyle yazılabilir (protect_platform_admin_flag) — psql `postgres` ile koşar.
update public.profiles set is_platform_admin = true
where id = '90000000-0000-0000-0000-0000000000f1';

-- 2) HEDEF okul (destek oturumunun açılacağı ikinci okul) + aktif abonelik.
--    padmin-duman bu okula ÜYE DEĞİLDİR — kapı bu yüzden geçilir.
insert into organizations (id, name, slug, city) values
  ('90000000-9999-0000-0000-0000000000f2','Duman Anaokulu','duman-anaokulu','İstanbul')
on conflict (id) do nothing;

insert into organization_members (organization_id, user_id, role) values
  ('90000000-9999-0000-0000-0000000000f2','90000000-0000-0000-0000-000000000001','owner')
on conflict (organization_id, user_id) do nothing;

insert into subscriptions (organization_id, plan_code, status, current_period_end)
select '90000000-9999-0000-0000-0000000000f2','trial','trialing', now() + interval '14 days'
where not exists (select 1 from subscriptions where organization_id='90000000-9999-0000-0000-0000000000f2');
SQL
```

Böylece: `<HEDEF_ORG>` = `90000000-9999-0000-0000-0000000000f2`; **padmin JWT** =
`padmin-duman@ornek.local` / `DemoOkul2026!`; **owner JWT** = `demo-mudur@ornek.local` /
`DemoOkul2026!` (hedef okulun da owner'ıdır → `decide_support_write` / `end_support_session`
gerçek-okul kapısını geçer); teacher denemeleri için `demo-ogretmen@ornek.local`.
Temizlik Adım 4'te yapılır. Aşağıdaki maddelerde `<org>` = `<HEDEF_ORG>`.

> ⚠ **Org-agnostik bekçi uyarısı (kabul edilen kısıt, Task 3).** `destek_yazma_bekci()`
> yalnız `auth.uid()`'e bakar, yazılan satırın org'unu GÖRMEZ (statement-level trigger
> satırı göremez). Bu yüzden bayrağı üyeliği OLAN bir kullanıcıya verirsen (ör.
> `demo-mudur`), oturum açıkken o kullanıcı KENDİ okulunda da `salt_okuma` alır ve
> duman turu "hata" sanılır. Ön hazırlığın org'suz `padmin-duman` kullanmasının ikinci
> sebebi budur. Davranış pgTAP'ta dondurulmuştur (Task 4 bölüm D) ve Step 6 §6'da
> devir maddesi olarak kayıtlıdır.

1. **Oturum yaşam döngüsü (padmin JWT, PostgREST):** `POST /rest/v1/rpc/admin_start_support_session` `{"p_org":"<org>","p_write_requested":true,"p_reason":"G38 duman"}` → 200 `{id, expires_at}`; tekrar → **400** `cakisma`; `get_my_support_session` → 200 (`salt_okuma: true`, `write_decision: null`); `GET /rest/v1/children?organization_id=eq.<org>` (padmin JWT) → 200 satırlar (enjeksiyon); `POST /rest/v1/rpc/upsert_child_with_guardians` (ya da Task 3'te seçilen yazma RPC'si) → **400** `salt_okuma`; `PATCH /rest/v1/organizations?id=eq.<org>` `{"status":"suspended"}` → **403** (kolon kilidi 42501 üretir, PostgREST 42501'i 403'e eşler; 401 YALNIZ kimliksiz istekte gelir — 401 görülürse JWT gönderilmemiştir, bulgu değildir); owner JWT `get_pending_counts` → `destek_yazma_onayi: 1`; owner JWT `decide_support_write {p_id, p_approve:true}` → 200; padmin JWT `get_my_support_session` → `salt_okuma: false`; padmin yazma RPC'si → 200 (yazma modu); padmin `admin_change_plan`/`admin_set_org_status` → **400** `destek_oturumu_yasak`; padmin `open_support_ticket` (bu org) → **400** `destek_oturumu_yasak`; padmin `admin_reply_support_ticket` (mevcut bir ticket) → 200; owner JWT `end_support_session {p_id}` → 200; padmin `get_my_support_session` → null; audit: `psql -c "select action, diff, ip from audit_log where action like 'support.%' order by id"` → 4 satır (`session_started` ip dolu, `write_approved`, `session_ended` ended_by school).
2. **EF matrisi (padmin JWT, yeni salt-okuma oturumu — `p_write_requested:false`):** `manage-child-documents` `sign-view` (mevcut belge) → 200 · `request-upload` → **403** `salt_okuma` · `{"action":"x","path":"…"}` (tanınmayan → delete fall-through) → **403** `salt_okuma` · `manage-media` `sign-view` 200 / `finalize` 403 · `manage-bulletin-photos`, `manage-driver-documents`, `manage-guardian-documents`, `manage-payment-receipts` aynı çift · `manage-attendance-alerts` `sign-letter-url` 200 / `generate-letter` 403 · `manage-support` okul dalı `request-upload` → **403** `destek_oturumu_yasak` · `ai-assistant` `development-report` → **403** `salt_okuma` (Gemini çağrısı yok — sunucu logunda istek görünmez) · `manage-mfa` `admin-reset` → **403** `destek_oturumu_yasak` · `lottery-report` → **403** `salt_okuma` · `manage-child` (userClient RPC yolu) çocuk kaydet → **403** `salt_okuma` (500 DEĞİL) · `manage-fees` `record_payment` → **403**; süresi dolmuş abonelikli okul dumanı: `psql -c "update subscriptions set status='past_due' where organization_id='<org>'"` → padmin `sign-view` → 200 (abonelik kapısı atlandı) → geri al. Oturum kapat.
3. **Expire + kill-switch:** `psql -c "update support_sessions set expires_at = now() - interval '1 minute' where ended_at is null"` → `psql -c "select public.expire_support_sessions()"` (service_role bağlamı: psql postgres) → 1 + audit `session_ended` `ended_by: expired`; yeni oturum aç → padmin `admin_end_all_support_sessions` → 1.
4. Temizlik: EF sunumu durdurulur. Duman fikstürleri kalıcı değildir — bir sonraki
   `npx supabase db reset` hepsini siler; yine de aynı yığında devam edilecekse:

```bash
docker exec -i supabase_db_anaokulu psql -U postgres -d postgres <<'SQL'
update public.profiles set is_platform_admin = false
where id = '90000000-0000-0000-0000-0000000000f1';
delete from public.support_sessions where organization_id = '90000000-9999-0000-0000-0000000000f2';
delete from public.subscriptions where organization_id = '90000000-9999-0000-0000-0000000000f2';
delete from public.organization_members where organization_id = '90000000-9999-0000-0000-0000000000f2';
delete from public.organizations where id = '90000000-9999-0000-0000-0000000000f2';
delete from auth.users where id = '90000000-0000-0000-0000-0000000000f1';
SQL
```

Sonuçları `docs/audit/38-destek-oturumu.md` §4'e madde madde (HTTP durumu + gövde özeti) yaz.

- [ ] **Step 3: İki-tema canlı tur (Playwright MCP, `npm run dev`)**

Ön koşul: Step 2'nin **ön hazırlık bloğu** koşulmuş olmalı (org'suz `padmin-duman@ornek.local`
+ hedef okul `Duman Anaokulu`); Step 2 Adım 4'ün temizliği koşulduysa blok TEKRAR koşturulur.

`docs/audit/37-destek-modulu.md` §5 yöntemi: `padmin-duman@ornek.local` / `DemoOkul2026!`
girişi → `/admin/organizations/<HEDEF_ORG>` ("Destek oturumu" düğmesi → diyalog: gerekçe + "Düzenleme izni isteyeceğim" + bilgi satırları → başlat → `/`'a yönlendirme) → okul kabuğu: **kırmızı şerit** ("Destek oturumu · Okul: … · Düzenleme onayı bekleniyor · Bitiş SS:DD (kalan dk)"), sidebar "Platform Desteği" pili, `/children` listesi görünür, bir çocuk düzenleme denemesi → `salt_okuma` toast ("Panelden kapat" eylemi) → "Panele dön" → AdminShell'de şerit + detayda "Okula git" ve 4 düğme devre dışı + "Önce açık destek oturumunu kapat" uyarı metni (sözlükteki BİREBİR metin) → ikinci tarayıcı/oturumda `demo-mudur` → `/settings/support` "Platform desteği" kartı (mod rozeti, gerekçe, gizlilik notu, "Düzenleme izni ver" → ConfirmDialog 'Evet, izin ver') + zil "Platform desteği düzenleme izni istiyor" satırı → padmin şeridi 30 sn içinde "Düzenleme açık" → okul "Oturumu sonlandır" ('Evet, sonlandır') → padmin ≤30 sn içinde `/admin/organizations/<id>`'ye döner, şerit kaybolur → **oturum
kapandıktan SONRA F5 ile `/children`**: org'suz platform admin `/no-organization` GÖRÜR
— bu BEKLENEN davranıştır (`RequireOrg`; sanal üyelik oturumla birlikte düştü, gerçek
üyelik yok). PASS ölçütü budur; ekran görüntüsü alınır ve kapanış raporunun §5'ine
"kabul edilen davranış" olarak kaydedilir (`/admin`'e otomatik yönlendirme BEKLENMEZ).
Her ekran AÇIK + KOYU temada, 375/1024/1440 (`NN-ad-light/dark.png` — `NN` sıra numarası
yerine geçen YER TUTUCUDUR, dosya adlarına rakam yazılır), `browser_console_messages`
0 G38 hatası. Sonuç §5'e.

- [ ] **Step 4: teknik-mimari.md güncellemeleri**

- **§5.4** (satır 541-557): başlığa "— UYGULANDI G38 (2026-08-28)" eki; 5 maddenin altına "Uygulama (G38)" paragrafı: etkin rol `owner` + arayüz kimliği "Platform Desteği"; sinyal oturum-boyu (Realtime/Storage esner); enjeksiyon `current_org_ids`/`current_role` (+`is_platform_admin` koşulu); `destek_yazma_bekci()` statement trigger (kara liste 9 tablo, istisna 4 tablo, `or truncate`, relkind r/p) + storage 3 RESTRICTIVE (yalnız doğrudan yükleme) + `organizations` kolon kilidi; "anında düşür" gerçek sınırı (bir SQL ifadesi / 30 sn poll / imzalı URL 1 saat); oturum RPC'leri doğrudan PostgREST + `request_ip()`; 20/gün kayan 24 saat tablo sayımı; okul görür/bitirir/onaylar (`decide_support_write` gerçek-okul kapısı — platform admin üye olsa bile onaylayamaz); EF `_shared/rol.ts` allow-list; rota = dialog + AppShell; **md.1 "ek audit" hükmü** → doğal RPC satırı + G39 korelasyon dalı; **md.3 `read_only`** → `write_requested`/`write_enabled`.
- **§4.2 + §7.1 (`organizations`)** — spec §9'un AP4-1 doküman revizyon listesindeki
  kolon kilidi kaydı: "REVİZYON 2026-08-28 — G38: `organizations` üzerinde istemcinin
  (`authenticated`) UPDATE yetkisi KOLON DÜZEYİNDE daraltıldı —
  `revoke update on table public.organizations from authenticated, anon;` +
  `grant update (name, phone, address, city, logo_url) on table public.organizations to authenticated;`.
  `status` / `slug` / `timezone` istemciden YAZILAMAZ (okulun KENDİ owner'ı dahil);
  `status` yalnız `admin_set_org_status` DEFINER yolundan değişir. RLS'in üstüne binen
  ikinci katman: destek oturumundaki platform admin `organizations` satırını
  `current_org_ids()` enjeksiyonuyla görse de künye dışı kolonlara dokunamaz. İhlal
  denemesi 42501 (PostgREST 403) döner."
- **§5.1** (satır ~387) platform_admin hücresi: "G38: + destek oturumu (impersonation)"; cross-tenant DEFINER RPC sayacı +4 (`admin_start_support_session`, `admin_end_all_support_sessions`, `get_my_support_session`, `ef_rol_baglami`); `expire_support_sessions` service_role-only sayaca girmez.
- **§7.2c**: katalog dizesine `support.write_approved · support.write_rejected` (satır ~1331 listesi); paragraf: "REVİZYON 2026-08-28 — G38: `admin_start_support_session`/`end_support_session`/`expire_support_sessions`/`admin_end_all_support_sessions`'ın ürettiği `support.session_started` (diff `write_requested`,`expires_at`; `ip` request_ip) / `support.session_ended` (diff `ended_by`,`write_enabled`) ve `decide_support_write`'ın `support.write_approved`/`support.write_rejected` (diff `{}`; `reason` ASLA); `purge_audit_log` + `get_retention_summary` `split_part(action,'.',1) not in ('support','support_ticket')` muafiyeti (platform kaydı okulun politikasıyla silinmez)".
- Yeni **`### 7.2p G38 — Destek oturumu (YENİ, 2026-08-28)`** (7.2o'dan sonra): `support_sessions` kolonları + 3 CHECK + 3 indeks + RLS (`org.settings`; platform admin doğrudan SELECT YOK — `get_my_support_session`) + enjeksiyon gövdeleri + trigger/storage/kolon kilidi + 7 RPC imzası + 4 G37 RPC kapısı + `admin_set_org_status` kapısı + `get_pending_counts` 4. genişleme `destek_yazma_onayi` (9 anahtar) + cron `expire-support-sessions */5` + EF `_shared/rol.ts`/`rol-mantik.ts`/`hata-kodlari.ts` + literaller `salt_okuma`/`destek_oturumu_yasak` (PostgREST 400 / EF 403) + frontend: `useDestekOturumu` `enabled` kuralı, sanal üyelik, şerit iki kabuk, `MutationCache` toast, işaret `anaokulu.destek-oturumu`.
  Bu bölüme **`ef_rol_baglami`'nin iki spec-dışı davranışı** da AÇIKÇA yazılır (spec §4
  tablosu "Kapı: yok" diyor, mimar kararıyla genişletildi): (1) **AÇIK aal2 kapısı** —
  fonksiyon DEFINER olduğu için `mfa_aal2_kapisi` RESTRICTIVE politikasına TABİ DEĞİLDİR;
  EF'ler rolü eskiden `userClient` ile RLS üzerinden okuduğundan aal1 + doğrulanmış
  faktörlü kullanıcı DOLAYLI bir aal2 kapısına takılıyordu, bu kapı kaybolmasın diye
  `20260817110000_g25_mfa_aal_politika.sql:113-115` ifadesi gövdeye BİREBİR kopyalandı
  (`or not (select public.mfa_dogrulanmis_faktor_var())` — `(select …)` sarmalayıcısı
  DAHİL); sağlanmazsa rol YOK döner (fail-closed, EF'ler mevcut yetkisiz dalına düşer).
  (2) **`p_org is null` → `gecersiz_girdi`** (boş girdi sessizce "rol yok"a düşmez).
- **§8.9** tablo satırı `support_session:{admin}` → "**TAMAMLANDI G38** — uygulama: `support_sessions` kayan 24 saat sayımı (`rate_limits`'e girmez; sabit-pencere semantiğinden bilinçli sapma)"; satır 3081 `assertRate(key, limit, windowSeconds)` → `assertRate(service, key, limit, windowSec)`.
- **§11.1** #38 satırı: `| 38 | Destek oturumu (impersonation) — G38: diyalog `/admin/organizations/:id` üzerinde, oturum okul AppShell'inde (kırmızı şerit iki kabukta), okul kartı `/settings/support`, zil `destek_yazma_onayi` | (rota yok — dialog + AppShell) | platform_admin (başlat/kapat) · owner, admin (gör/onayla/sonlandır) | ✅ G38 |`; #20a satırına "G38: + Platform desteği kartı".
- **§11.2**: G38 işaretçisi (RLS-enjeksiyon + 7 RPC + `ef_rol_baglami`).

- [ ] **Step 5: `legal/incident.md` + `CLAUDE.md`**

- `legal/incident.md` satır 34-40: "`support_session_started` ve henüz `support_session_ended` olmayan" → "`support.session_started` ve henüz `support.session_ended` olmayan"; "MVP'de bu özellik henüz yok, adım bu yüzden bugün no-op" → "G38 ile gerçek: `/admin/audit` sayfasındaki "Tüm destek oturumlarını kapat" düğmesi (G39) ya da `select public.admin_end_all_support_sessions()` (platform admin JWT'si ile PostgREST / psql) — tüm açık oturumlar `ended_by='incident'` ile kapanır ve her biri için `support.session_ended` yazılır".
- `CLAUDE.md` "Kod" bölümü damga notu: "(bugün: `20260826100000`'den sonra)" → "(bugün: `20260828210000`'den sonra)".

- [ ] **Step 6: Kapanış raporu**

`docs/audit/38-destek-oturumu.md` — bölümler: §1 Kapsam (spec/plan yolu, K1-K11) · §2 Teslim (4 migration, 7 yeni RPC + 7 CREATE OR REPLACE, 2 enjeksiyon fonksiyonu, trigger + 69+ tablo, 3 storage policy, kolon kilidi, 3 `_shared` modülü + 11 EF + ERROR_STATUS yayılımı, 6 yeni frontend dosyası + 12 değişen, commit listesi `git log --oneline <Task1-öncesi>..HEAD`) · §3 Test sayıları (pgTAP **88 dosya** + toplam iddia — `90_g38_destek_oturumu.sql`'in plan(N) son değeri ayrıca yazılır; vitest **238 dosya** + ölçülen toplam test; lint; bundle entry KB + G37 tabanı 228.77 KB'ye göre eager fark) · §4 EF dumanı (Step 2 sonuçları) · §5 İki-tema tur (Step 3 sonuçları, ekran görüntüsü listesi) · §6 Kararlar/devir.

**§6'nın taşıması ZORUNLU maddeler** (spec §10 + turda görülen kozmetikler + G39'a
devreden korelasyon dalı, `admin_list_org_audit` DROP, etiket modülü taşıma, "Tüm
oturumları kapat" düğmesi, `organizations` kolon kilidinin okul-tarafı ayarlar formuna
etkisi gözlemi — bunlara EK olarak aşağıdaki üçü madde madde yazılır):

1. **Bekçi org-agnostiktir (kabul edilen kısıt).** `destek_yazma_bekci()` yalnız
   `auth.uid()`'e bakar; statement-level trigger yazılan satırı GÖREMEZ, yalnız tabloyu
   görür. Sonuç: aktif oturum süresince platform admin'in GERÇEK üyesi olduğu KENDİ
   okulundaki yazmaları da kesilir; ayrıca yazma modunda bile
   `create_organization_with_setup` ve `accept_invitation` (kara listedeki
   `organization_members` / `subscriptions` üzerinden) `destek_oturumu_yasak` verir.
   Bilinçli sadeleştirmedir; davranış Task 4 bölüm D'de pgTAP assert'iyle DONDURULMUŞTUR
   (kural daraltılırsa assert kırmızı döner ve karar yeniden açılır). Ürün kararı
   gerekiyorsa **AP5'e devredilir**.
2. **`/settings/support/:id` "Yanıtla" / "Kapat" düğmelerinin oturumdaki admin için
   UI-öncesi kilidi.** DB kapısı `destek_oturumu_yasak` ile isteği zaten REDDEDİYOR;
   eksik olan yalnız düğmelerin devre dışı bırakılması + uyarı metni. **Bilinçli borç**
   (güvenlik açığı DEĞİL, tek eksik dürüst geri bildirim) — G39/AP5'e devredilir.
3. **`ef_rol_baglami`'nin AÇIK aal2 kapısı.** DEFINER fonksiyon `mfa_aal2_kapisi`
   RESTRICTIVE politikasını bypass ettiği için MFA koşulu gövdeye elle kopyalandı;
   `20260817110000_g25_mfa_aal_politika.sql:113-115` değişirse bu kopya da güncellenmelidir
   (metin-kayma bekçisi YOK — bilinçli, §7.2p'ye kayıt düşüldü).

- [ ] **Step 7: Commit**

```bash
git add teknik-mimari.md legal/incident.md CLAUDE.md docs/audit/38-destek-oturumu.md docs/plans/38-destek-oturumu.md
git commit -m "docs(destek-oturumu): teknik-mimari G38 revizyonu + incident.md + kapanis raporu (duman + iki-tema tur) (G38 Task 11)

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---

## Öz-inceleme notları (plan yazarı)

- **Spec kapsama:** §3.5 şema + §3.6 katalog (Task 1) · §3.2 enjeksiyon + §4 `get_my_support_session`/`ef_rol_baglami` (Task 2) · §3.3 bekçi + §3.4 storage + §3.3(a) kolon kilidi (Task 3) · §4 oturum RPC'leri + `admin_set_org_status`/4 okul RPC/`get_pending_counts`/purge muafiyeti + cron (Task 4) · §5 EF yardımcısı + 8 EF (Task 5) · §5 kalan 3 EF + ERROR_STATUS yayılımı (Task 6) · §6.1/§6.2 org bağlamı + guards + MutationCache + §6.7 sözlük (Task 7) · §6.3/§6.4 şerit + kabuklar + sidebar + zil (Task 8) · §6.5 panel dialog + düğmeler (Task 9) · §6.6 okul kartı (Task 10) · §8.1 doğrulama + §9 doküman (Task 11). AP4-2 (§7, §8.2) BU PLANDA YOK — G39.
- **Sayı tutarlılığı:** pgTAP 90 plan 25 → 52 → 87 → 147; 74 plan 115 → 121; 80 plan(26) sabit; toplam pgTAP dosyası 88 (taban 87). vitest 231 → 238 (Task 5:1 + Task 7:3 + Task 8:1 + Task 9:1 + Task 10:1). Migration damgaları 20260828180000/190000/200000/210000. EF dokunuş: 9 yerel `resolveRole` (17 çağrı) + `fetchActiveRole` 4 + `lottery-report` 1 + `manage-payment-receipts` 2 = 24; `ERROR_STATUS` 15 harita + 2 `known` dizisi + `_shared` = 18 dosyada literal, `grep -rln DESTEK_HATA_KODLARI` → 16 (bkz. Task 6 Step 6).
- **İmza tutarlılığı:** `ef_rol_baglami(p_org)` (Task 2 SQL = Task 5 `_shared/rol.ts` çağrısı); `get_my_support_session()` jsonb alanları (Task 2) = `fetchMySupportSession` eşlemesi (Task 7 api.ts) = `DestekOturumu` tüketimi (Task 8 şerit, Task 9 detail); `admin_start_support_session(p_org, p_write_requested, p_reason)` (Task 4 = Task 7 `startSupportSession`); `end_support_session(p_id)` / `decide_support_write(p_id, p_approve)` (Task 4 = Task 7 = Task 8/10); `supportSessionKeys.self/okul` (Task 7 tanım; Task 8/9/10 kullanım); `useDestekOturumu({ enabled })` (Task 7 tanım; Task 8 şerit + Task 9 detail); `SUPPORT_SESSION_METIN` anahtarları (Task 7 tanım — `dialog.baslik(okulAd)` fonksiyon, `panel.destekOturumu`, `kart.*Onay.aciklama` dahil; Task 8/9/10 tüketim); `RolBaglami.role: Role | null` (Task 5 `rol-mantik.ts`; Task 6 tüketim); `platformAdminSelfKey` (Task 7 yaprak modül; guards + use-organization).
- **İnceleme turları:** 3 mercek (kapsam+tutarlılık · repo olgu · SQL/pgTAP/EF) → 4 Critical (2 tekrar) / 14 Important / 36 Minor işlendi; mimar kararları: `dialog.baslik` fonksiyon, `Role | null`, org-agnostik bekçi kısıtı pgTAP'ta dondurulur + devir, `lottery-report` çağrı yerinde sarılır, `ai-assistant` `userId` düşer, inert `ERROR_STATUS` yayılımı dürüst yorumla kalır, duman hazırlığı org'suz `padmin-duman` + ikinci okul (psql).
- **Bilinçli reddedilen inceleme bulguları:**
### g38-plan-part-db.md
Aşağıdaki iki bulgu bilinçli olarak REDDEDİLDİ; ikisi de "planın satır numarası yanlış"
iddiasıydı ve **ölçüm planın haklı olduğunu gösterdi** (raporlar bayat/yanlış saymış).
Üçüncü kalem kapsam devri, dördüncüsü bilgi kaydıdır.

- **B-M9 — `20260817110000_g25_mfa_aal_politika.sql` "role_can dersi" referansı.**
  Rapor B, planın `:69-74` referansını `:71-74` (revoke 75 / grant 76) diye düzeltmek
  istiyor. Repo ölçümü (`grep -n "role_can DERSİ" -A 6`): ders yorumu **69-72**,
  `revoke` **73**, `grant` **74**. Yani planın `:69-74` aralığı dersin TAMAMINI
  (yorum + revoke + grant) doğru kapsıyor; rapordaki numaralar iki satır ileridedir.
  Task 2 ve Task 3'teki iki geçiş de AYNEN bırakıldı.

- **C-M7 — `80_g30_bildirim_sayaclari.sql` üç jsonb assert'inin satır numaraları.**
  Rapor C, planın `275-279 / 284-288 / 390-394` referanslarını `274-278 / 283-287 /
  388-392` diye düzeltmek istiyor. Repo ölçümü (`sed -n '270,292p'` ve `sed -n
  '385,395p'`): yorum satırı **275**, `select is(` **276**, blok sonu **279**; ikinci
  blok **284-288**; üçüncü blok **390-394**. Plan üçünde de DOĞRU. Referanslar aynen
  bırakıldı, yalnız "üçü de repoda ölçüldü" ibaresi eklendi.

- **C-I4 maddeleri 2 ve 3 (kapsam devri, bu dosyada uygulanmadı).** Org-agnostik
  bekçinin pgTAP asserti bu dosyada uygulandı (bölüm D, assert 111). Bulgunun diğer iki
  maddesi başka plan parçalarına aittir ve oralarda işlenir: madde 2 (Task 11 Step 6 §6
  "Kararlar/devir" listesine kısıt maddesi) `g38-plan-part-task11.md`'de, madde 3
  (Task 5 Step 17 duman hazırlığına "kendi okulunda da yazamazsınız" uyarısı)
  `g38-plan-part-ef.md`'dedir.

- **A-M6 — Global Kısıtlar'daki CTE cümlesinin daraltılması (kapsam devri).** Cümlenin
  kendisi `g38-plan-assembled.md`'nin Global Constraints bölümündedir; bu dosyada
  değiştirilemez. Mimar kararı gereği burada YALNIZ gerekçe notu düşüldü: Task 4
  migration'ının 10. bölüm başlığına, `purge_audit_log`'un `insert … select` kalıbının
  G26 gövdesinin BİREBİR kopyası olduğu, tarayıcı tarafından sessizce atlandığı (test
  kırmızı DÖNMEZ) ve G38'in YENİ yazdığı hiçbir audit satırının bu kalıpta olmadığı
  açıkça yazıldı.

- **B-M12 — "doğrulanan olgular" kaydı (bulgu değil).** Değişiklik gerektirmedi; bu
  turdaki düzeltmelerin kanıt tabanı olarak kullanıldı (fikstür id'leri, `has_function`
  ev-stili, `storage.objects` insert emsalleri, `20260727214711_platform.sql:234`
  `grant all` satırı, `features/settings/api.ts:60-63` + `:118` kolon kümesi).
### g38-plan-part-ef.md
Aşağıdakiler bilinçli olarak UYGULANMADI ya da daraltılarak uygulandı; her biri
repo ölçümüne dayanır.

1. **B-M5 satır tablosunun `manage-mfa handleAdminReset 388-411 → 388-410`
   satırı.** Repo ölçümü planı DOĞRULUYOR: `supabase/functions/manage-mfa/index.ts`
   388 = bölüm başlığı `// ═══`, 392 = `async function handleAdminReset(`,
   410 = `const role = await resolveRole(userClient, organizationId, user.id);`,
   **411 = `if (!rolGecerli(role, ROL_KUMELERI.adminler)) return err('yetkisiz');`**
   — planın alıntıladığı "eski" blok tam olarak 388-411'dir. Raporun bu tek
   satırı hatalıdır; plandaki değer AYNEN bırakıldı. (Aynı raporun diğer 15
   satır düzeltmesi uygulandı.)

2. **B-M11'in `manage-payment-receipts` `delete` gövdesi önerisi
   (`{receipt_id}`).** Bu EF'in `handleDelete`'i `parsePath(body.path)` ile
   çalışır (`index.ts:328`; `parsePath` `index.ts:139-153`,
   `{org}/{invoice}/{receipt}.{ext}`) — `receipt_id` diye bir GÖVDE ALANI
   YOKTUR (`receipt_id` yalnız `request-upload` YANITINDA geçer,
   `index.ts:290`). Plana doğru gövde (`path`) yazıldı. Aynı raporun
   `request-upload` düzeltmesi uygulandı, ancak `file_name` alanı ÇIKARILDI:
   bu EF `file_name`'i HİÇ okumaz (`grep -n "file_name"` → 0 isabet); gerçek
   zorunlu alanlar `organization_id`, `invoice_id`, `content_type`'tır
   (`index.ts:180-182`, `:193-196`).

3. **Mimar kararı 7'nin "hedef okul … `organizations` + `subscriptions` insert
   satırları" kısmı DARALTILDI.** Kararın özü (org'suz `padmin-duman@ornek.local`
   kullanıcısı ELLE kurulur, **`demo-mudur` bayrak ALMAZ**, konteyner adı
   `supabase_db_anaokulu`) AYNEN uygulandı; ancak hedef okul olarak YENİ bir
   boş okul kurulmadı, **seed org** (`90000000-9999-0000-0000-000000000000`)
   kullanıldı. Gerekçe ölçülmüştür: boş bir okulda duman turunun `delete`
   probları kesmeye ULAŞAMAZ — `manage-child-documents:467`,
   `manage-driver-documents:498` ve `manage-guardian-documents:473`
   `authorize()` içinde `canAccess*` çağırır ve uydurma bir varlık kimliğinde
   403 yerine **401 `yetkisiz`** döner; yani tur, kanıtlamak istediği şeyi
   kanıtlayamazdı. Seed org bu üç prob için gerçek `children` / `child_guardians`
   satırlarını, adım 7-8-12 için gerçek bir okul owner'ını (`demo-mudur`) ve
   adım 11 için hazır bir `subscriptions` satırını verir; `padmin-duman` orada
   üye DEĞİLDİR — `admin_start_support_session`'ın tek gereksinimi budur.
   Fikstürü olmayan iki yol (`manage-driver-documents` `delete`,
   `manage-payment-receipts` `delete`) plana AÇIK "401 beklenir, kesme kod
   incelemesiyle kapanır" notuyla yazıldı.

4. **C-I3'ün (a) seçeneği** (yayılımı yedi EF'te hiç yazmamak; beklenti
   `16 → 9`) reddedildi — mimar kararı 5 gereği (b) seçeneği uygulandı:
   yayılım KALIR, beklenti **16 dosya** KALIR, ama yorum yedi dosyada da
   "BİÇİMSEL tekdüzelik … yayılım bugün İNERTTİR" metnini taşır ve Task 5'in
   "Kesme kuralı" doktrini md.5 ölçümü (8 mesaj-eşlemeli EF ↔ 7 inert EF)
   açıkça yazar.

5. **A-I6'nın "ya spec'e uy ya sapma notu yaz" alternatifinden sapma notu
   seçeneği** reddedildi (mimar kararı 2: `Role | null`). Kararın "`as string`
   cast'ları kaldırılır" hükmü tek başına UYGULANAMAZDI: cast'ler
   `rolGecerli`'ye değil, `manage-bulletin-photos`'un `assertBulletinAccess(…,
   role: string, …)` çağrılarına aittir (`index.ts:436/492/629`) ve `rolGecerli`
   `boolean` döndürdüğü için TypeScript reddi geçen dalda `baglam.role`'ü
   daraltmaz. Bu yüzden karar, `_shared/roller.ts`'te **tip-only** bir imza
   değişikliğiyle (Step 6b: `: boolean` → `: rol is string`, gövde AYNEN)
   uygulanabilir kılındı; dosya Task 5 **Files** listesine eklendi. Alternatif
   (cast'i `as Role`'e çevirmek) kararı harfiyen karşılamayacağı için seçilmedi.
