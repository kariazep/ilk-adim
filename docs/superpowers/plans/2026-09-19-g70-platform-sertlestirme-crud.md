# G70 — Platform Paneli Sertleştirme + Operatör CRUD — Uygulama Planı

> **For agentic workers:** `fable-opus-sonnet` iş akışıyla dalga dalga koşulur (Opus böler → Sonnet-A ‖ Sonnet-B → Opus denetler). Fable kod yazmaz.
> Her Workflow çağrısından ÖNCE `cd "E:/Proje/Kayıt"` (Workflow cwd = depo kökü dersi).

**Hedef:** rapor 61 §5 / rapor 62 §5 kalan kalemlerden Paket 1 (destek oturumu soğuması, okul tarafı geçmiş oturumlar, paket L askı kilidi,
denetim aktör filtresi + gün gruplama) ve Paket 2 (plan ekle/yayından kaldır, panelden okul açma, dört toplu eylem) — tek migration, tek pgTAP
dosyası, mevcut ekranlara eklemeler, yeni rota yok.
**Spec:** `docs/superpowers/specs/2026-09-19-g70-platform-sertlestirme-crud-design.md` (K0-K7, §2 SQL, §3 ekranlar E1-E6, §4 test, §5 güvenlik,
§6 kapsam dışı). Spec Rev. 1: soğuma bitişi `admin_get_organization`'a DEĞİL, yeni `admin_get_support_cooldown` RPC'sine (EF `get_org` alan alan
eşler; K0 "EF'e dokunulmaz").

## Küresel kısıtlar

- Migration **`supabase/migrations/20260920100000_g70_platform_sertlestirme_crud.sql`** (dizin maksimumu `20260919100000`; damga ondan BÜYÜK).
  Dosya başında rollback yorumu. Her yeni ve `create or replace` edilen fonksiyon için üçlü `revoke all on function … from public, anon,
  authenticated;` + `grant execute … to authenticated;` (kapı fonksiyon içinde — mevcut admin RPC kalıbı, `20260913100000_g60_platform_ap5.sql`
  örneği). `service_role` grant YOK. `NOT IN (select …)` YASAK — İSTİSNASIZ (`tests/migration-not-in-guard.test.ts` 20260908100000 sonrası her migration'ı tarar;
  D-2 dersi: üyelik kapısı `not exists` ile). Yeni tablo YOK.
- Platform admin kapısı AYNEN kopyalanır (`20260913100000_g60_platform_ap5.sql:70-75`):
  `if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then raise exception 'yetkisiz'; end if;`
  aal2 kapısı (yazan RPC'lerde): `if coalesce((select auth.jwt() ->> 'aal'), 'aal1') <> 'aal2' then raise exception 'mfa_gerekli'; end if;`
  Salt-okuma RPC'lerinde (`admin_get_support_cooldown`, `admin_list_audit_actors`) aal2 kapısı YOK (`admin_list_audit` emsali — mevcut kapı
  neyse o korunur).
- Denetim yazımı mevcut `audit_logs` insert kalıbıyla (`20260914100000_g60b_platform_duyuru.sql` `admin_save_platform_announcement` içindeki
  insert satırı birebir: `organization_id, actor_id, action, entity_type, entity_id, diff`). Yeni anahtarlar `plan.created`, `plan.activated`,
  `plan.deactivated`, `org.created` — katalog DÖRT yerde aynı gün: `admin_audit_actions()`, `packages/shared/src/audit-actions.ts`
  (`AUDIT_ACTIONS` + `PLATFORM_AUDIT_ACTIONS`), `apps/web/src/features/audit/etiketler.ts`, `teknik-mimari.md` §7.2c tablosu
  (bekçiler: `apps/web/tests/shared/platform-audit-actions.test.ts`, `apps/web/tests/shared/audit-katalog-dokuman-paritesi.test.ts`).
- UI metni yalnız ilgili `messages.ts` (`features/platform-admin/messages.ts` → `PLATFORM_ADMIN_METIN`; `features/support-session/messages.ts`
  → `SUPPORT_SESSION_METIN`). Ham `<button>`/`<input>`/`<input type="checkbox">` YOK — `components/ui/{button,input,checkbox,select,dialog,
  confirm-dialog,badge,page-header,skeleton}`. `dark:` YOK, ham hex YOK, `w-[347px]` tipi ölçü YOK, Badge 5 tone. Enum değerleri değişmez,
  etiket label map ile. Tarih/saat Europe/Istanbul (`features/support/zaman.ts` `formatDestekZamani`/`formatDestekSaati`).
- Testler: pgTAP `supabase/tests/database/118_g70_platform_sertlestirme_crud.sql` (`plan(N)` GERÇEK sayı); vitest hedefli `npx vitest run
  <dosya>`; `npx tsc --noEmit`. Sonnet'ler `npm run build` KOŞMAZ, commit ATMAZ, rapor dosyası YAZMAZ; her iddia komut + çıktı özetiyle.
- Yerel Supabase pinli: `npx -y supabase@2.116.0 db reset` / `test db`. Docker kapalıysa Fable açar (Docker Desktop yolu hafızada).
- Opus kapısı her dalgada: `git diff --name-only` sahiplik, `npx tsc --noEmit`, ilgili vitest dosyaları, depo bekçileri (`design-guard`,
  `e2e-import-zinciri-bekcisi`, `token-showcase-paritesi`, `audit-katalog-dokuman-paritesi`, `platform-audit-actions`, `firebase-guard`).
  Kanıtsız beyan bulgudur.

---

## Dalga A — SQL + pgTAP + katalog (1 koşu · `G70-A`)

> **A KAPANDI 2026-09-19 — iki koşu.** İlk koşu `wf_8c1bce5d-193` (10 ajan, ≈ 1,87 M token, 86,5 dk) 3 ret → **yükseltildi**: K6 owner daveti
> `invitations_role_check` (K-G34-3) ile çelişti, K1 "expired" kapsamı G60 D2 a′ sözleşmesiyle çatıştı, eski test dosyaları (90/91/94 +
> `platform-audit-actions.test.ts`) sahipsizdi — üçü de Fable planlama hatası. Kullanıcı kararları → spec Rev. 2 (`9ac5fc10`). Düzeltme koşusu
> `wf_ff63943d-bc6` (4 ajan, ≈ 0,82 M, 33,8 dk, kabul tur 0). Commit `3eb91bfe`. Fable kapısı: build 974 ms, lint temiz, 16 revoke = 16 grant.

**Arayüz (A ↔ B, ÖNCEDEN sabit — spec §2):**

| Fonksiyon | İmza / dönüş | Hatalar (sırayla) |
|---|---|---|
| `current_guardian_child_ids()` / `current_teacher_class_ids()` / `current_teacher_child_ids()` | imza AYNI; `organizations.status = 'active'` join | — |
| `admin_start_support_session(...)` | imza AYNI | mevcut sıra; D2 a′ kapatmadan SONRA, `cakisma`'dan ÖNCE `sogum_suresi` — **Rev. 2 süzgeci: yalnız `ended_by in ('admin','school','incident') and ended_at > now() - interval '30 minutes'`; `expired` soğuma BAŞLATMAZ** |
| `admin_get_support_cooldown(p_organization_id uuid) returns timestamptz` | null = açılabilir; aynı Rev. 2 süzgeci (`max(ended_at) + 30 dk`, yalnız kasıtlı kapanışlar) | `yetkisiz` |
| `list_my_support_sessions(p_organization_id uuid) returns table(id uuid, started_at timestamptz, ended_at timestamptz, ended_by text, reason text, write_requested boolean, write_decision text, admin_email text)` | 90 gün, limit 50, desc; aktif oturum HARİÇ | `yetkisiz` (üyelik ∧ `role_can(current_role(p), 'org.settings')`) |
| `admin_list_audit(p jsonb)` | imza/dönüş AYNI; `p->>'aktor'` uuid filtresi | mevcut |
| `admin_list_audit_actors() returns table(id uuid, email text)` | son 90 gün, yalnız `is_platform_admin`, e-postaya göre | `yetkisiz` |
| `admin_create_plan(p jsonb) returns text` | dönüş = code | `yetkisiz` → `mfa_gerekli` → `gecersiz_girdi` → `cakisma` |
| `admin_set_plan_active(p_code text, p_active boolean) returns void` | no-op sessiz | `yetkisiz` → `mfa_gerekli` → `bulunamadi` → `gecersiz_durum` (trial pasif) |
| `admin_create_organization(p jsonb) returns jsonb` | `{organization_id, slug}` — **Rev. 2: davet yolu YOK, yalnız kayıtlı kurucu; `invitations`'a yazılmaz (K-G34-3)** | `yetkisiz` → `mfa_gerekli` → `gecersiz_girdi` → `bulunamadi` (kayıtsız e-posta) → `zaten_uye` |
| `admin_bulk_extend_subscription(p_ids uuid[], p_days int, p_note text) returns int` | işlenen sayı | `yetkisiz` → `mfa_gerekli` → `gecersiz_girdi` → `limit_asildi` → `'<kod>:<id>'` |
| `admin_bulk_set_org_status(p_ids uuid[], p_status text) returns int` | hedef durumdakiler atlanır | aynı |
| `admin_bulk_reject_subscription_requests(p_ids uuid[], p_note text) returns int` | yalnız `pending` | aynı; `gecersiz_durum:<id>` |
| `admin_bulk_close_support_tickets(p_ids uuid[]) returns int` | yalnız `open` | aynı; `gecersiz_durum:<id>` |
| RLS | `plans` tablosuna ek policy `plans_admin_select` (platform admin tüm planları okur) | — |

**Sonnet-A — migration.** Dosya: `supabase/migrations/20260920100000_g70_platform_sertlestirme_crud.sql` (YENİ, tek dosya).

1. Dosya başı rollback yorumu: 12 `drop function if exists …` (yeni fonksiyonlar + policy `drop policy if exists plans_admin_select on plans`);
   `create or replace` edilenlerin önceki gövdeleri: yardımcılar `20260805110000_veli_portali_rpc.sql:261-266` ve
   `20260727221226_domain_core.sql:109-118`; `admin_start_support_session` `20260913100000_g60_platform_ap5.sql:51`; `admin_list_audit`
   `20260828230000_g39_denetim_rpc.sql:106`; `admin_audit_actions` `20260914100000_g60b_platform_duyuru.sql`.
2. **K3 yardımcılar** (`create or replace`, `security definer stable set search_path = public`, `returns setof uuid`, `language sql`):

   ```sql
   create or replace function public.current_guardian_child_ids() returns setof uuid
   language sql stable security definer set search_path = public as $$
     select cg.child_id from child_guardians cg
     join guardians g on g.id = cg.guardian_id
     join children c on c.id = cg.child_id
     join organizations o on o.id = c.organization_id and o.status = 'active'
     where g.user_id = auth.uid() and g.deleted_at is null;
   $$;
   create or replace function public.current_teacher_class_ids() returns setof uuid
   language sql stable security definer set search_path = public as $$
     select ct.class_id from class_teachers ct
     join classes k on k.id = ct.class_id
     join organizations o on o.id = k.organization_id and o.status = 'active'
     where ct.user_id = auth.uid();
   $$;
   create or replace function public.current_teacher_child_ids() returns setof uuid
   language sql stable security definer set search_path = public as $$
     select c.id from children c
     join organizations o on o.id = c.organization_id and o.status = 'active'
     where c.class_id in (select ct.class_id from class_teachers ct where ct.user_id = auth.uid());
   $$;
   ```
   Mevcut ACL'ler bu üçünde neyse (grep `grant execute on function public.current_guardian_child_ids` / `revoke`) AYNEN tekrar yazılır.
3. **K1** `admin_start_support_session` gövdesi `20260913100000_g60_platform_ap5.sql:51-160`'tan kopyalanır; D2 a′ kapatma bloğundan
   SONRA, `cakisma` `if exists`'inden ÖNCE (Rev. 2 — yalnız kasıtlı kapanış; süresi dolan satır soğuma başlatmaz):
   ```sql
   if exists (select 1 from support_sessions s where s.organization_id = v_org
              and s.ended_by in ('admin', 'school', 'incident')
              and s.ended_at > now() - interval '30 minutes') then
     raise exception 'sogum_suresi';
   end if;
   ```
   Başka hiçbir satır değişmez (yorumla "G70 K1" işaretlenir).
4. **K1** `admin_get_support_cooldown(p_organization_id uuid) returns timestamptz` — DEFINER, platform admin kapısı (aal2 yok), gövde:
   `select nullif(greatest(max(s.ended_at) + interval '30 minutes', now()), now()) from support_sessions s where s.organization_id =
   p_organization_id and s.ended_by in ('admin','school','incident')`; okul yoksa/kasıtlı kapanış yoksa `null`.
5. **K2** `list_my_support_sessions(p_organization_id uuid)` — DEFINER; kapı:
   `if p_organization_id is null or not exists (select 1 from public.current_org_ids() c where c = p_organization_id) or not public.role_can(coalesce(public.current_role(p_organization_id), ''), 'org.settings') then raise exception 'yetkisiz'; end if;` (D-2 düzeltmesi: `not in (select` biçimi yeni-migration bekçisinde İSTİSNASIZ yasak)
   (`current_org_ids()` set döner, NULL üretmez — `not in` burada güvenli; yine de `coalesce` ile sarılır). Gövde:
   `select s.id, s.started_at, s.ended_at, s.ended_by, s.reason, s.write_requested, s.write_decision, u.email::text from support_sessions s
   join auth.users u on u.id = s.admin_id where s.organization_id = p_organization_id and s.started_at > now() - interval '90 days' and
   (s.ended_at is not null or s.expires_at <= now()) order by s.started_at desc limit 50`.
6. **K4** `admin_list_audit(p jsonb)` gövdesi `20260828230000_g39_denetim_rpc.sql:106`'dan kopyalanır; `v_aktor uuid := nullif(p->>'aktor','')::uuid;`
   (geçersiz uuid → `gecersiz_girdi`, mevcut `organization_id` cast kalıbıyla aynı `exception when invalid_text_representation`); `where`
   zincirine `and (v_aktor is null or al.actor_id = v_aktor)`. `admin_list_audit_actors()`: DEFINER, platform admin kapısı, gövde spec §2.4.
7. **K5** `create policy plans_admin_select on plans for select using (coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false));`
   `admin_create_plan(p jsonb)`: kapılar → `v_code := lower(trim(p->>'code'))`, `v_code !~ '^[a-z0-9_]{2,32}$'` → `gecersiz_girdi`; `name` 1-60;
   `price_monthly` ≥ 0 numeric; `max_children`/`max_staff` null ya da ≥ 1; `features` jsonb nesne (`jsonb_typeof = 'object'`); `ai_daily_limit`
   null ya da ≥ 0 (`admin_update_plan`'ın kontrolleriyle aynı sınırlar — `20260914100000_g60b_platform_duyuru.sql` §2.6'dan okunur); varsa
   `cakisma`; `insert into plans (code, name, price_monthly, max_children, max_staff, features, is_active, ai_daily_limit)`; audit
   `('plan', null, 'plan.created', diff {"code": v_code})` — `entity_id` NULL (`plan.catalog_updated` emsali). `admin_set_plan_active`: spec §2.5.
8. **K6** `admin_create_organization(p jsonb)`: kapılar; `v_name` ≥ 3, `v_city` ≠ '', `v_owner_email := lower(trim(p->>'owner_email'))`
   `~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'`; `v_plan := p->>'plan_code'` aktif plan (`select 1 from plans where code = v_plan and is_active`);
   `v_period_end`: `v_plan = 'trial'` → `now() + interval '14 days'`, status `trialing`; değilse `(p->>'period_end')::timestamptz` zorunlu ve
   `> now()`, status `active`. `v_slug := public.generate_org_slug(v_name)`; `insert organizations (name, slug, city, phone, address)` (G48
   onboarding satırı birebir); `perform public.upgrade_legal_texts_v3(v_org_id, auth.uid())`; `insert subscriptions (organization_id,
   plan_code, status, current_period_end)`. Kurucu (Rev. 2 — ÖNCE çözülür, okul satırı yazılmadan): `select id into v_user from auth.users where lower(email) = v_owner_email limit 1`;
   yoksa `raise exception 'bulunamadi'`; `if exists (select 1 from organization_members where user_id = v_user and status = 'active') then raise
   exception 'zaten_uye'`; sonra slug/organizations/legal/subscriptions ve `insert organization_members (organization_id, user_id, role, status,
   invited_by) values (v_org_id, v_user, 'owner', 'active', auth.uid())`. `invitations`'a YAZILMAZ (K-G34-3). Audit `(v_org_id, auth.uid(),
   'org.created', 'organization', v_org_id, jsonb_build_object('plan_code', v_plan))` — e-posta YOK. Dönüş `jsonb_build_object('organization_id',
   v_org_id, 'slug', v_slug)`.
9. **K7** dört toplu RPC — ortak iskelet (her birinde tekrar yazılır, yardımcı fonksiyon YOK):
   ```sql
   -- kapılar (yetkisiz, mfa_gerekli)
   if p_ids is null or coalesce(array_length(p_ids, 1), 0) = 0 then raise exception 'gecersiz_girdi'; end if;
   if array_length(p_ids, 1) > 50 then raise exception 'limit_asildi'; end if;
   for v_id in select distinct unnest(p_ids) loop
     begin
       perform public.admin_extend_subscription(v_id, greatest(v_period_end, now()) + make_interval(days => p_days), p_note); -- örnek
       v_sayi := v_sayi + 1;
     exception when others then
       raise exception '%:%', sqlerrm, v_id;
     end;
   end loop;
   return v_sayi;
   ```
   `admin_bulk_extend_subscription`: `p_days` 1..365 değilse `gecersiz_girdi`; `v_period_end` = okulun güncel `subscriptions.current_period_end`
   (en son satır — `admin_extend_subscription`'ın okuduğu kaynakla aynı sorgu). `admin_bulk_set_org_status`: `p_status not in
   ('active','suspended')` → `gecersiz_girdi`; satırın durumu zaten `p_status` ise `continue` (sayılmaz). `admin_bulk_reject_subscription_requests`:
   satır `status <> 'pending'` → `raise exception 'gecersiz_durum:%', v_id`; `admin_resolve_subscription_request(v_id, 'rejected', p_note)`.
   `admin_bulk_close_support_tickets`: `status <> 'open'` → `gecersiz_durum:<id>`; `admin_close_support_ticket(v_id)`.
   (`raise exception '%:%', sqlerrm, v_id` — iç RPC `mfa_gerekli`/`yetkisiz` fırlatırsa da id eklenir; istemci `:` öncesini kod sayar.)
10. `admin_audit_actions()` (`create or replace`, `immutable`): mevcut diziye `'plan.created','plan.activated','plan.deactivated','org.created'`.
11. Dosya sonu: tüm fonksiyonlar için revoke üçlüsü + `grant execute … to authenticated`.

Kabul (A): `npx -y supabase@2.116.0 db reset` temiz; `grep -c "revoke all on function" <migration>` = `grep -c "grant execute" <migration>` ≥ 14
(3 yardımcı + start_session + cooldown + list_my + list_audit + actors + create_plan + set_plan_active + create_org + 4 bulk + audit_actions = 15);
`grep -c "not in (select" <migration>` = 0 (D-2 düzeltmesi); `grep -n "sogum_suresi\|plans_admin_select\|org.created" <migration>`
üçü de var; `git diff --name-only` yalnız 1 dosya.

**Sonnet-B — pgTAP + katalog + eski test sözleşmeleri.** Dosyalar: `supabase/tests/database/118_g70_platform_sertlestirme_crud.sql` (YENİ),
`packages/shared/src/audit-actions.ts`, `apps/web/src/features/audit/etiketler.ts`, `teknik-mimari.md` (YALNIZ §7.2c tablosuna 4 satır — başka
bölüm YOK), **Rev. 2 eklemeleri (yükseltme sonrası kullanıcı onayı):** `supabase/tests/database/90_g38_destek_oturumu.sql` (kasıtlı kapanış
sonrası "hemen yeni oturum" bekleyen 6 test → önce `throws_ok 'sogum_suresi'`, ardından `update support_sessions set ended_at = now() -
interval '31 minutes'` ile başarı; test sayısı/`plan(N)` güncellenir), `91_g39_denetim_kullanim.sql` (satır 272-276: kardinalite 24 → 28, açıklama
metni G70 dört anahtarını sayar), `94_g43_oturum_kasasi.sql` (aynı 24 → 28 sabiti), `apps/web/tests/shared/platform-audit-actions.test.ts`
(`DENETIM_MIGRATION_EKI = '20260920100000_g70_platform_sertlestirme_crud.sql'`, 24 → 28, yorum satırı G70'i anlatır). `109_g60_platform_ap5.sql`
Rev. 2 süzgeciyle yeşil kalır — DOKUNULMAZ.

1. Fikstür (`110_g60b_operator_araclari.sql:27-60` kalıbı; id öneki `aaaaaa70-…`, org `70101010-…`): U1 platform admin (`a70@test.local`), U2
   owner org A, U3 teacher org A (`class_teachers` satırı), U4 veli org A (`guardians.user_id` + `child_guardians`), U5 üyeliksiz kayıtlı
   kullanıcı (`k70@test.local`), U6 platform admin #2 (`p70@test.local`). Org A (`active`), org B (`active`, owner U2 DEĞİL — ayrı sahte owner U7).
   Org A: 1 sınıf, 2 çocuk (biri U3'ün sınıfında), 1 veli; `support_sessions`: A'da 2 biten (U1, `ended_by 'admin'`, 100 gün önce; U6,
   `ended_by 'school'`, 3 gün önce, `write_requested true, write_decision 'approved'`), B'de 1 biten; `subscription_requests` A ve B'de
   `pending` ×2 + `rejected` ×1; `support_tickets` `open` ×2 + `closed` ×1; `audit_logs` A'da U1 ve U6 aktörlü 2'şer satır (`org.suspended`).
   `plans`: `trial` mevcut + fikstür `g70_test` aktif.
2. **Bölüm A (K3):** U4 aal1 → `current_guardian_child_ids()` 1 satır; org A `suspended` → 0; `set_own_consent` çağrısı `yetkisiz`/hata
   (`throws_ok`); `get_child_route_info` boş/hata; U3 → `current_teacher_class_ids()` 1 → 0, `current_teacher_child_ids()` 1 → 0; org A yeniden
   `active` → değerler eski hâline (`results_eq`). Sigorta: org B (aktif) yardımcıları etkilenmez (U3'ün B'de kaydı yok → 0 zaten; bunun için B'de
   ikinci teacher U8 eklenir ve 1 döner).
3. **Bölüm B (K1):** U1 aal2 → A'da `admin_start_support_session` (son bitiş 3 gün önce) başarılı → oturumu `end_support_session` ile kapat →
   hemen tekrar başlat → `throws_ok 'sogum_suresi'`; U6 (farklı admin) de `sogum_suresi`; `update support_sessions set ended_at = now() -
   interval '31 minutes'` → U1 tekrar başarılı; `admin_get_support_cooldown(A)` 29 dk senaryosunda `is(… > now(), true)`, 31 dk'da `null`;
   U2 (platform admin değil) → `yetkisiz`.
4. **Bölüm C (K2):** U2 aal1 → `list_my_support_sessions(A)` 1 satır (3 günlük; 100 günlük görünmez; açık oturum varsa görünmez), `admin_email
   = 'p70@test.local'`, `write_decision = 'approved'`, `ended_by = 'school'`; U3 → `yetkisiz`; U2 → `list_my_support_sessions(B)` → `yetkisiz`
   (üyelik ön kapısı; B'nin satırı SIZMAZ); `p_organization_id null` → `yetkisiz`.
5. **Bölüm D (K4):** U1 → `admin_list_audit('{"kapsam":"tumu","aktor":"<U6>"}')` yalnız U6 satırları; `aktor` boş → hepsi; `admin_list_audit_actors()`
   `{U1, U6}` döner, U2/U7 YOK (owner'ın audit satırı fikstürde var); U2 → `yetkisiz`.
6. **Bölüm E (K5):** U1 aal2 → `admin_create_plan('{"code":"Yeni-Kod"…}')` → `gecersiz_girdi`; geçerli `g70_yeni` → döner `'g70_yeni'`, `plans`
   satırı `is_active true`, audit `plan.created` diff `{"code":"g70_yeni"}`; aynı kod → `cakisma`; `admin_set_plan_active('g70_yeni', false)` →
   `is_active false` + audit `plan.deactivated`; tekrar `false` → audit sayısı DEĞİŞMEZ (no-op); `('trial', false)` → `gecersiz_durum`;
   `('yok', true)` → `bulunamadi`; U1 aal1 → `mfa_gerekli`; U2 → `yetkisiz`. RLS: U2 (authenticated) `select count(*) from plans where code =
   'g70_yeni'` = 0 (pasif gizli), U1 = 1 (`plans_admin_select`).
7. **Bölüm F (K6, Rev. 2 — davet yolu YOK):** U1 aal2 → `admin_create_organization('{"name":"G70 Yeni","city":"İzmir","plan_code":"trial",
   "owner_email":"K70@test.local"}')` → dönüş `organization_id` + `slug` dolu, `organization_members` (U5, owner, active), `subscriptions`
   `trialing` + `current_period_end` ≈ 14 gün, hukuki metin satırları > 0 (`upgrade_legal_texts_v3` yan etkisi), audit `org.created` diff
   `->>'plan_code' = 'trial'` ve `diff::text !~ 'test.local'`; aynı e-posta ikinci okul → `zaten_uye`; kayıtsız `owner_email 'yeni70@test.local'`
   → `bulunamadi` VE `organizations`/`invitations` satır sayıları DEĞİŞMEZ; U10 (kayıtlı, üyeliksiz, `m70@test.local`) + `plan_code 'g70_test'`
   + `period_end` 30 gün → `subscriptions.status = 'active'`, `current_period_end` ≈ 30 gün; `period_end` yok (g70_test) → `gecersiz_girdi`;
   `plan_code 'yok'` → `gecersiz_girdi`; `name 'ab'` → `gecersiz_girdi`; `owner_email 'bozuk'` → `gecersiz_girdi`; U1 aal1 → `mfa_gerekli`;
   U2 → `yetkisiz`. `invitations` tablosunda `role = 'owner'` satırı 0 (K-G34-3 sigortası).
8. **Bölüm G (K7):** U1 aal2 → `admin_bulk_extend_subscription(array[A,B], 30, 'g70')` → 2, her ikisinin `current_period_end` +30 gün, audit
   `subscription.extended` 2 satır; `array[A, '<olmayan uuid>']` → `throws_ok` mesajı `':<olmayan>'` ile biter VE A'nın `current_period_end`
   DEĞİŞMEDİ (hepsi-ya-hiç); `p_days 0` ve `366` → `gecersiz_girdi`; 51 elemanlı dizi (`array_fill`) → `limit_asildi`; `array[A, A]` → 1
   (yinelenen tek). `admin_bulk_set_org_status(array[A,B], 'suspended')` → 2, `admin_bulk_set_org_status(array[A], 'suspended')` → 0 (atlama);
   `'cancelled'` → `gecersiz_girdi`; geri `active`. `admin_bulk_reject_subscription_requests(array[pA, pB], 'g70')` → 2, statüler `rejected`;
   `array[rejectedId]` → `gecersiz_durum:<id>`. `admin_bulk_close_support_tickets(array[oA, oB])` → 2; `array[closedId]` → `gecersiz_durum:<id>`.
   U1 aal1 herhangi biri → `mfa_gerekli`; U2 → `yetkisiz`; boş dizi → `gecersiz_girdi`.
9. Katalog: `audit-actions.ts` `AUDIT_ACTIONS` (G67 yorum kalıbıyla 4 satır) + `PLATFORM_AUDIT_ACTIONS` (4 satır); `etiketler.ts`
   `AUDIT_ISLEM_ETIKETLERI`: `'plan.created': 'Yeni paket eklendi'`, `'plan.activated': 'Paket yayınlandı'`, `'plan.deactivated': 'Paket
   yayından kaldırıldı'`, `'org.created': 'Okul panelden açıldı'`; `teknik-mimari.md` §7.2c tablosuna 4 satır (komşu `plan.catalog_updated`
   satırının biçimiyle; entity/diff sütunları spec §2.5/§2.6).

Kabul (B): `npx -y supabase@2.116.0 test db` → TÜM dosyalar yeşil (118 plan ≥ 70; 90, 91, 94, 95, 66, 92, 109 dahil — A'nın migration'ı ile
birlikte, Opus tek koşuda ölçer); `npx vitest run tests/shared/platform-audit-actions.test.ts tests/shared/audit-katalog-dokuman-paritesi.test.ts`
yeşil; `npx tsc --noEmit` temiz; `git diff --name-only` yalnız 8 dosya (118 yeni + 3 katalog + 90/91/94 + vitest bekçisi); `grep -c
"org.created" teknik-mimari.md` ≥ 1; `grep -c "sogum_suresi" 90_g38_destek_oturumu.sql` ≥ 3.

**Opus kapısı (A):** `db reset` + `test db` TÜM dosyalar PASS; `grep -rn "sogum_suresi" supabase/migrations | wc -l` = 1; `pg_default_acl`
sızıntısı yok (95). Sonra Fable: `npm run build` + lint + commit `feat(g70): Dalga A …`.

---

## Dalga B1 — Paket 1 istemci (1 koşu · `G70-B1`; A commit'inden SONRA)

> **B1 KAPANDI 2026-09-19 — koşu `wf_e156cf12-309` (4 ajan, ≈ 0,76 M token, 31,7 dk, kabul tur 0). Commit `9d09978c`.** Fable kapısı: 7 dosya /
> 145 test, build 820 ms. Opus'un 4 küçük notu Dalga C'de kapandı (yazma izni "Karar verilmedi", ARIA grup, "listede yok" seçeneği, grep ölçütü).

**Arayüz (ÖNCEDEN sabit; Opus bölme adımında `keys.ts` ve iki `messages.ts`'e anahtar iskeletini EKLER, Sonnet'ler doldurmaz):**

```ts
// features/platform-admin/api/keys.ts
export interface AdminAuditFiltre { kapsam; organizationId; islem; baslangic; bitis; aktor: string | null } // + aktor
platformAdminKeys.sogum = (orgId: string) => ['platform-admin', 'veri', 'sogum', orgId] as const;
platformAdminKeys.auditActors = () => ['platform-admin', 'veri', 'audit-actors'] as const;
// features/platform-admin/api/oturumlar.ts
export async function fetchSupportCooldown(orgId: string): Promise<string | null>;   // rpc('admin_get_support_cooldown', { p_organization_id })
// features/platform-admin/api/audit.ts
export interface AdminAuditActor { id: string; email: string }
export async function fetchAuditActors(): Promise<AdminAuditActor[]>;                // rpc('admin_list_audit_actors')
// features/platform-admin/gun-gruplama.ts (saf, React'siz)
export function gunAnahtari(iso: string, simdi?: Date): string;                       // 'YYYY-MM-DD' Europe/Istanbul
export function gunBasligi(anahtar: string, simdi?: Date, m: { bugun: string; dun: string }): string; // 'Bugün' | 'Dün' | 'dd.MM.yyyy'
export function guneGoreGrupla<T>(satirlar: readonly T[], iso: (t: T) => string, simdi?: Date): Array<{ anahtar: string; satirlar: T[] }>;
// features/support-session/api.ts
export interface GecmisOturum { id; baslangic: string; bitis: string | null; bitisNedeni: 'admin'|'school'|'expired'|'incident'|null;
  gerekce: string; yazmaIstendi: boolean; yazmaKarari: 'approved'|'rejected'|null; yetkiliEmail: string }
export async function fetchGecmisOturumlar(orgId: string): Promise<GecmisOturum[]>;   // rpc('list_my_support_sessions', { p_organization_id })
supportSessionKeys.gecmis = (orgId: string) => ['org', orgId, 'support-session', 'gecmis'] as const; // mevcut `okul` anahtarının (['org', orgId, 'support-session']) altı
// Metin anahtarları (Opus ekler, metinler burada):
PLATFORM_ADMIN_METIN.detay.sogum = { acilabilir: (saat: string) => `Yeni destek oturumu ${saat}'de açılabilir` }
PLATFORM_ADMIN_METIN.denetim.aktor = { etiket: 'Yetkili', tumu: 'Tüm yetkililer' }
PLATFORM_ADMIN_METIN.denetim.gun = { bugun: 'Bugün', dun: 'Dün' }
SUPPORT_SESSION_METIN.hatalar.sogum_suresi = 'Bu okula 30 dakika içinde yeni destek oturumu açılamaz.'
SUPPORT_SESSION_METIN.gecmis = { baslik: 'Geçmiş destek oturumları', altBaslik: 'Son 90 gün', bos: 'Son 90 günde destek oturumu olmadı.',
  hata: 'Geçmiş oturumlar yüklenemedi.', tekrarDene: 'Tekrar dene', yetkili: 'Yetkili', gerekce: 'Gerekçe', yazma: 'Yazma izni',
  yazmaDurumu: { istenmedi: 'İstenmedi', approved: 'Verildi', rejected: 'Reddedildi' },
  bitisNedeni: { admin: 'Yetkili kapattı', school: 'Okul kapattı', expired: 'Süre doldu', incident: 'Kesildi' }, devam: 'Devam ediyor' }
```

**Sonnet-A — E1 + E3 (platform-admin).** Dosyalar: `features/platform-admin/api/{oturumlar.ts,audit.ts,keys.ts,index.ts}`,
`features/platform-admin/gun-gruplama.ts` (YENİ), `features/platform-admin/components/{okul-detay-eylemler.tsx,audit-listesi.tsx}`,
`features/platform-admin/use-excel-aktar.ts` (yalnız filtre tipi geçişi), `features/platform-admin/messages.ts` (yalnız yeni anahtarların
değeri), testler: `tests/features/platform-admin-gun-gruplama.test.ts` (YENİ), `tests/routes/admin-audit.test.tsx`, `tests/routes/admin-org-detail.test.tsx`,
`tests/features/platform-admin-api.test.ts` (varsa; yoksa `tests/features/platform-admin-audit-api.test.ts` YENİ).

1. `gun-gruplama.ts` önce testi: `gunAnahtari('2026-09-19T22:30:00Z')` → `'2026-09-20'` (İstanbul +03); `gunBasligi` bugün/dün/`19.09.2026`;
   `guneGoreGrupla` sıra korunur, gruplar giriş sırasında. Sonra uygulama (`Intl.DateTimeFormat('tr-TR', { timeZone: 'Europe/Istanbul', … })`).
2. `fetchSupportCooldown` + `fetchAuditActors` (api testleri: RPC adı + parametre kilidi, `supabase.rpc` mock).
3. `okul-detay-eylemler.tsx`: `useQuery({ queryKey: platformAdminKeys.sogum(orgId), queryFn: () => fetchSupportCooldown(orgId), refetchInterval:
   30_000, enabled: Boolean(kunye) })`; `sogumBitis` doluysa ve `> Date.now()` → oturum düğmesi `disabled`, altına `<p className="text-caption
   text-natural-text-muted">{M.sogum.acilabilir(formatDestekSaati(sogumBitis))}</p>`; oturum başlatma başarısında `platformAdminKeys.sogum(orgId)`
   invalidate. Hata eşlemesi: `support-session/messages.ts`'teki mapper `sogum_suresi` içeriyorsa ilgili metni döner (Sonnet-B'nin satırı;
   A yalnız kullanır).
4. `audit-listesi.tsx`: filtre çubuğuna `Select` "Yetkili" (`fetchAuditActors`, `platformAdminKeys.auditActors()`, `staleTime 60_000`; sentinel
   `SENTINEL_TUMU`); URL `?aktor=` (mevcut `kapsam/islem` eşleme kalıbı — hem `/admin/audit` hem okul kipinde yazılır); `AdminAuditFiltre.aktor`
   sorguya geçer; liste `guneGoreGrupla(satirlar, r => r.createdAt)` ile gün başlıkları (`<h3 className="text-caption font-medium
   text-natural-text-muted">` + `role="group"`/`aria-label`); mobil kartlar aynı gruplama. `use-excel-aktar` çağrısındaki filtre literaline `aktor`.
5. Testler: `admin-audit.test.tsx` — aktör seçimi `?aktor=` yazar ve `fetchAdminAuditList`'e `aktor` geçer; iki farklı güne ait fikstür 2 başlık
   üretir ("Bugün", `dd.MM.yyyy`); `admin-org-detail.test.tsx` — `fetchSupportCooldown` gelecek tarih → düğme disabled + caption; `null` → etkin.

Kabul (A): `npx tsc --noEmit`; `npx vitest run tests/features/platform-admin-gun-gruplama.test.ts tests/routes/admin-audit.test.tsx
tests/routes/admin-org-detail.test.tsx tests/design-guard.test.ts` yeşil; `grep -c "aktor" features/platform-admin/components/audit-listesi.tsx`
≥ 6; `grep -rn "Europe/Istanbul" features/platform-admin/gun-gruplama.ts` = 1; UI literal yok (`grep -nE ">[A-ZÇĞİÖŞÜ][a-zçğıöşü]+ " audit-listesi.tsx`
yalnız yorum satırlarında).

**Sonnet-B — E2 (support-session + ayarlar).** Dosyalar: `features/support-session/api.ts`, `features/support-session/messages.ts` (yalnız
`hatalar.sogum_suresi` + `gecmis.*` değerleri ve mapper satırı), `features/support-session/components/gecmis-oturumlar-karti.tsx` (YENİ),
`routes/settings/abonelik/destek.tsx`, testler: `tests/routes/settings-support.test.tsx`, `tests/features/support-session-api.test.ts` (varsa; yoksa YENİ),
`tests/features/gecmis-oturumlar-karti.test.tsx` (YENİ).

1. `fetchGecmisOturumlar` (RPC + satır eşleme; `ended_by` → `bitisNedeni`), api testi (RPC adı, `p_organization_id`, eşleme).
2. `GecmisOturumlarKarti({ orgId })`: `useQuery(supportSessionKeys.gecmis(orgId))`; 4 durum: `isPending` → `Skeleton` ×3; `isError` → metin +
   `Button` tekrar dene (`refetch`); boş → `gecmis.bos`; dolu → `<ul>` satırları: `formatDestekZamani(baslangic)` – `bitis ? formatDestekSaati(bitis)
   : gecmis.devam` · `Badge tone="neutral"` bitiş nedeni etiketi · yetkili e-postası · gerekçe · yazma izni etiketi (`approved` → `tone="success"`,
   `rejected` → `tone="danger"`, istenmedi → düz metin). Kart `Card/CardHeader/CardTitle` (`font-display font-bold`) + `CardContent`.
3. `destek.tsx`: `PlatformDestekKarti`'nin hemen altına `{orgId && yetkili ? <GecmisOturumlarKarti orgId={orgId} /> : null}` (`yetkili =
   can('org.settings')` zaten var).
4. Testler: kart 4 durum (mock `fetchGecmisOturumlar`); `settings-support.test.tsx` — owner'da kart başlığı görünür, `can('org.settings')` false
   (teacher) → başlık YOK; satır etiketleri label map'ten (`'school'` → "Okul kapattı"); e-posta görünür.

Kabul (B): `npx tsc --noEmit`; `npx vitest run tests/routes/settings-support.test.tsx tests/features/gecmis-oturumlar-karti.test.tsx
tests/features/support-session-api.test.ts tests/design-guard.test.ts tests/e2e-import-zinciri-bekcisi.test.ts` yeşil; `grep -c "list_my_support_sessions"
features/support-session/api.ts` = 1; kart dosyasında `<button`/`<input` ham etiketi 0; enum değerleri (`'admin'|'school'|'expired'|'incident'`)
yalnız tip + label map'te.

**Opus kapısı (B1):** `tsc`, yukarıdaki tüm vitest dosyaları + `tests/routes/admin-sessions.test.tsx` (regresyon), sahiplik. Fable: build + lint +
commit `feat(g70): Dalga B1 …`.

---

## Dalga B2 — Paket 2 istemci (1 koşu · `G70-B2`; B1 commit'inden SONRA)

> **B2 KAPANDI 2026-09-19 — üç deneme.** `wf_c9e1a43f-c19` oturum kapanınca bölme aşamasında yarım kaldı (dosya yazılmadı); `wf_e1dd6d99-cee`
> (10 ajan, ≈ 0,99 M, 18,2 dk) tetikleyici yüzünden **yükseltildi** — ajanlar kullanıcının son mesajını ("ilerleme ne aşamada") onay saymayıp sıfır
> dosya yazdı (ders: hafıza `workflow-onay-tetikleyici`); `wf_4540672c-5ae` (7 ajan, ≈ 1,36 M, 43,7 dk, kabul **tur 1** — `AdminPlanRow.isActive`
> zorunlu alanının fixture tüketicileri sahipsizdi). Commit `f6653639`. Fable kapısı: 15 dosya / 266 test, build 2,21 s, bundle 248,38 / 260 KB.

**Arayüz (ÖNCEDEN sabit; Opus `messages.ts`'e tüm `plan/okulAc/toplu` anahtarlarını ekler — B2'de `messages.ts`'e Sonnet DOKUNMAZ):**

```ts
// features/platform-admin/api/plans.ts
export interface AdminPlanRow { …; isActive: boolean }                       // fetchAdminPlans select'ine is_active eklenir
export interface CreatePlanInput { code: string; name: string; priceMonthly: number; maxChildren: number | null; maxStaff: number | null;
  features: Record<FeatureKey, boolean>; aiDailyLimit: number | null }
export async function createAdminPlan(input: CreatePlanInput): Promise<string>;  // rpc('admin_create_plan', { p })
export async function setAdminPlanActive(code: string, active: boolean): Promise<void>; // rpc('admin_set_plan_active', { p_code, p_active })
// features/platform-admin/components/plan-duzenle-dialog.tsx
export interface PlanDuzenleDialogProps { target: AdminPlanRow | null; kip: 'duzenle' | 'yeni'; onOpenChange: (open: boolean) => void }
// features/platform-admin/api/organizations.ts
export interface CreateOrganizationInput { name: string; city: string; phone: string | null; address: string | null; planCode: string;
  periodEnd: string | null; ownerEmail: string }
export interface CreateOrganizationSonuc { organizationId: string; slug: string }   // Rev. 2: davet yolu YOK
export async function createOrganizationByAdmin(input: CreateOrganizationInput): Promise<CreateOrganizationSonuc>; // rpc('admin_create_organization', { p })
// features/platform-admin/components/okul-ac-dialog.tsx
export function OkulAcDugmesi(): JSX.Element;   // Button + Dialog + sonuç adımı (davet linki) — kendi kendine yeterli; organizations/index.tsx PageHeader action'ına B mount eder
// features/platform-admin/api/toplu.ts (YENİ)
export async function bulkExtendSubscriptions(ids: string[], days: number, note: string): Promise<number>;
export async function bulkSetOrgStatus(ids: string[], status: 'active' | 'suspended'): Promise<number>;
export async function bulkRejectRequests(ids: string[], note: string): Promise<number>;
export async function bulkCloseTickets(ids: string[]): Promise<number>;
export function topluHataCoz(message: string): { kod: string; id: string | null };  // '<kod>:<id>' ayrıştırma
// features/platform-admin/use-satir-secimi.ts (YENİ)
export function useSatirSecimi(gorunenIdler: readonly string[], sifirlaAnahtari: string): { secili: ReadonlySet<string>; sec: (id: string, on: boolean) => void;
  tumunuSec: (on: boolean) => void; temizle: () => void; hepsiSecili: boolean }
// features/platform-admin/components/secim-cubugu.tsx (YENİ)
export function SecimCubugu(props: { sayi: number; tavan: number; eylemler: ReactNode; onTemizle: () => void }): JSX.Element | null; // sayi 0 → null
// Metinler (Opus ekler): PLATFORM_ADMIN_METIN.planlar.{yeniPaket:'Yeni paket', yayinda:'Yayında', yayindaDegil:'Yayında değil',
//   yayindanKaldir:'Yayından kaldır', yayinla:'Yayınla', kodEtiketi:'Paket kodu', kodYardim:'Küçük harf, rakam ve alt çizgi; 2-32 karakter',
//   yayinOnay:{baslik:(ad)=>…, aciklama:(ad)=>'Bu paket yeni seçimlere kapanır; mevcut aboneler etkilenmez.', onayla:'Yayından kaldır'},
//   yayinlaOnay:{…}, olusturuldu:'Paket eklendi', yayinDegisti:'Paket durumu güncellendi'}
// PLATFORM_ADMIN_METIN.okulAc.{dugme:'Okul aç', baslik:'Yeni okul aç', aciklama:'Okul kaydı ve kurucu bağlantısı platformdan oluşturulur.',
//   alanlar:{ad,sehir,telefon,adres,paket,donemBitis,kurucuEposta}, gonder:'Okulu aç', uyelikBaglandi:'Kurucu hesabı okula bağlandı',
//   davetBaslik:'Kurucu davet bağlantısı', davetAciklama:'Bağlantıyı kurucuya iletin; 7 gün geçerlidir.', kopyala:'Kopyala', kapat:'Kapat',
//   hatalar:{zaten_uye:'Bu e-posta zaten bir okulun üyesi.', gecersiz_girdi:'Bilgiler eksik ya da hatalı.', mfa_gerekli:'Bu işlem için iki
//   adımlı doğrulama gerekir.', cakisma:'Aynı adlı okul zaten var.'}}
// PLATFORM_ADMIN_METIN.toplu.{secildi:(n)=>`${n} kayıt seçildi`, tavan:(n)=>`En fazla ${n} kayıt seçilebilir`, temizle:'Seçimi temizle',
//   tumunuSec:'Tümünü seç', satirSec:(ad)=>`${ad} seç`, sureUzat:'Süreyi uzat', askiyaAl:'Askıya al', aktifEt:'Aktif et', reddet:'Reddet',
//   kapat:'Kapat', gun:'Gün', not:'Not', gerekce:'Gerekçe', etkilenen:'Etkilenecek kayıtlar', basari:(n)=>`${n} kayıt güncellendi`,
//   hata:(ad,kod)=>`${ad}: ${kod}` /* kod → PLATFORM_ADMIN_METIN.hatalar eşlemesi */}
```

**Sonnet-A — E4 + E5.** Dosyalar: `features/platform-admin/api/{plans.ts,organizations.ts,index.ts}`, `features/platform-admin/components/
{plan-duzenle-dialog.tsx,okul-ac-dialog.tsx(YENİ)}`, `routes/admin/plans.tsx`, testler `tests/routes/admin-plans.test.tsx`,
`tests/features/okul-ac-dialog.test.tsx` (YENİ), `tests/features/platform-admin-plans-api.test.ts` (varsa; yoksa YENİ).

1. `plans.ts`: select'e `is_active` (+ `isActive`), `createAdminPlan`, `setAdminPlanActive`; api testleri (RPC adı, `p` şekli).
2. `PlanDuzenleDialog` `kip`: `'yeni'`de `code` alanı (`Input`, zod `^[a-z0-9_]{2,32}$`, `kodYardim` caption), submit → `createAdminPlan`;
   `'duzenle'` mevcut davranış. `plans.tsx`: `PageHeader action={<Button onClick={…}>{M.yeniPaket}</Button>}`; satırda `Badge` yayın durumu;
   satır menüsü/düğmesi "Yayından kaldır"/"Yayınla" (`ConfirmDialog`; `code === 'trial'` → gizli); liste `isActive desc, name`.
3. `okul-ac-dialog.tsx`: `OkulAcDugmesi` — `Button` → `Dialog`; react-hook-form + zod (ad ≥ 3, şehir zorunlu, e-posta biçimi, paket `Select`
   aktif planlar (`fetchAdminPlans().filter(isActive)`), `periodEnd` `Input type="date"` yalnız `planCode !== 'trial'` iken görünür/zorunlu);
   submit → `createOrganizationByAdmin` → toast `okulAc.uyelikBaglandi` + `navigate('/admin/organizations/' + organizationId)` (Rev. 2: davet
   adımı YOK; diyalog açıklaması `okulAc.aciklama` kurucunun ÖNCE hesap açması gerektiğini söyler). Hatalar `okulAc.hatalar` eşlemesi
   (mesajda kod arama — `mapStaffError` kalıbı): `bulunamadi` → "Bu e-postayla kayıtlı hesap yok. Kurucu önce hesap açmalı; sonra yeniden
   deneyin." Başarıda `platformAdminKeys.veri()` invalidate.
4. Testler: `admin-plans.test.tsx` — "Yeni paket" → kod alanı görünür, geçersiz kod hata, geçerli → `createAdminPlan` çağrısı + toast; pasif satır
   Badge "Yayında değil"; `trial` satırında yayından kaldır YOK; yayından kaldır onayı → `setAdminPlanActive(code, false)`. `okul-ac-dialog.test.tsx`
   — trial seçili → tarih alanı yok; pro → zorunlu; başarı → toast + navigate; `bulunamadi` ve `zaten_uye` toast metinleri.

Kabul (A): `npx tsc --noEmit`; `npx vitest run tests/routes/admin-plans.test.tsx tests/features/okul-ac-dialog.test.tsx
tests/features/platform-admin-plans-api.test.ts tests/design-guard.test.ts` yeşil; `grep -c "admin_create_organization" api/organizations.ts` = 1;
`grep -c "'trial'" routes/admin/plans.tsx` ≤ 2; `okul-ac-dialog.tsx`'te `<input`/`<button` ham etiketi 0.

**Sonnet-B — E6 toplu seçim + showcase.** Dosyalar: `features/platform-admin/api/toplu.ts` (YENİ), `features/platform-admin/use-satir-secimi.ts`
(YENİ), `features/platform-admin/components/{secim-cubugu.tsx(YENİ),toplu-dialoglar.tsx(YENİ)}`, `routes/admin/organizations/index.tsx`
(+ `OkulAcDugmesi` mount), `routes/admin/requests.tsx`, `routes/admin/support/index.tsx`, `routes/dev/showcase/secim-cubugu-section.tsx` (YENİ) +
`routes/dev/showcase.tsx` (import + yerleştirme), testler `tests/features/use-satir-secimi.test.ts` (YENİ), `tests/features/secim-cubugu.test.tsx`
(YENİ), `tests/features/platform-admin-toplu-api.test.ts` (YENİ), `tests/routes/{admin-organizations,admin-requests,admin-support}.test.tsx`.

1. `toplu.ts`: 4 fonksiyon (`rpc(...)`, dönüş `number`), `topluHataCoz('gecersiz_durum:uuid')` → `{kod, id}`; testler.
2. `useSatirSecimi`: `Set` state; `sifirlaAnahtari` (filtre/arama/sayfa imzası) değişince `temizle`; `gorunenIdler` dışına düşen id'ler
   otomatik düşer; `hepsiSecili = gorunen.length > 0 && gorunen.every(secili)`. Test: seç/kaldır, tümünü seç, anahtar değişince sıfırlanır.
3. `SecimCubugu`: `sayi === 0` → `null`; `<div role="region" aria-label={M.toplu.secildi(sayi)} className="sticky top-0 z-10 flex flex-wrap items-center
   gap-2 rounded-md border border-natural-border bg-natural-surface px-3 py-2">` + sayı + eylemler + "Temizle"; `sayi > tavan` → eylemler
   `disabled` + caption `M.toplu.tavan(tavan)`. Test: 0 → yok; 3 → metin; tavan aşımı → düğmeler disabled.
4. `toplu-dialoglar.tsx`: `TopluSureUzatDialog`, `TopluDurumDialog`, `TopluReddetDialog`, `TopluKapatDialog` — ortak props `{ acik, hedefler:
   {id, ad}[], onOpenChange, onBasari(n) }`; `Dialog` + form (gün `Input type="number"` 1-365 + not; gerekçe `Input`), "Etkilenecek kayıtlar"
   `<ul>` ad listesi; `useMutation` → ilgili `bulk*`; başarı toast `toplu.basari(n)`; hata → `topluHataCoz` ile ad bul → toast `toplu.hata(ad, kodEtiketi)`.
5. Üç listeye entegrasyon: `AdminTablo` `kolonlar` dizisinin başına seçim kolonu — mevcut `AdminTabloKolon` şekli `{ anahtar: string; icerik:
   ReactNode; ariaSort? }` (`admin-tablo.tsx:23-27`): `{ anahtar: 'secim', icerik: <Checkbox aria-label={M.toplu.tumunuSec} checked={hepsiSecili}
   onCheckedChange={(on) => tumunuSec(on === true)} /> }`; her satırda ilk hücre `Checkbox` `aria-label={M.toplu.satirSec(ad)}`; mobil kartta sol üst.
   Liste üstünde `SecimCubugu`; eylemler: okullar → Süreyi uzat, Askıya al (seçilenlerde `active` olanlar), Aktif et (`suspended` olanlar);
   talepler → Reddet (yalnız `pending`); destek → Kapat (yalnız `open`). Uygun olmayan satırlar eylemin hedef listesine girmez (diyalog yalnız
   uygunları gösterir; hiç uygun yoksa düğme disabled). Başarıda ilgili kök anahtar invalidate (`platformAdminKeys.veri()`), `temizle()`.
   `organizations/index.tsx` `PageHeader action`: mevcut dışa aktar düğmesinin YANINA `<OkulAcDugmesi />` (flex gap-2) — düğme metni sözlükten,
   dışa aktar metni dosyada hâlâ tam 1 kez.
6. Showcase: `secim-cubugu-section.tsx` (`SecimCubugu` 3 seçili + tavan aşımı örneği; showcase dosya konvansiyonu gereği literal serbest) ve
   `showcase.tsx`'e import + bölüm.
7. Testler: `admin-organizations.test.tsx` — 2 satır seç → çubuk "2 kayıt seçildi"; "Süreyi uzat" → diyalog ad listesi → gönder →
   `bulkExtendSubscriptions([id1,id2], 30, 'not')`; askı karışık durumda yalnız aktifler; filtre değişince seçim sıfır; `OkulAcDugmesi` görünür.
   `admin-requests.test.tsx` — yalnız pending seçilebilir eylem; `bulkRejectRequests`. `admin-support.test.tsx` — `bulkCloseTickets`; hata
   `'gecersiz_durum:<id>'` → toast adla.

Kabul (B): `npx tsc --noEmit`; `npx vitest run tests/features/use-satir-secimi.test.ts tests/features/secim-cubugu.test.tsx
tests/features/platform-admin-toplu-api.test.ts tests/routes/admin-organizations.test.tsx tests/routes/admin-requests.test.tsx
tests/routes/admin-support.test.tsx tests/design-guard.test.ts tests/token-showcase-paritesi.test.ts` yeşil; `grep -c "disaAktar.dugme"
routes/admin/organizations/index.tsx` = 1 (ya da mevcut sayı — değişmez); `grep -rn "<input type=\"checkbox\"" src/features/platform-admin` = 0;
`grep -c "Checkbox" routes/admin/requests.tsx` ≥ 2.

**Opus kapısı (B2):** `tsc`, tüm B2 vitest dosyaları + `tests/routes/admin-org-detail.test.tsx` + `admin-audit.test.tsx` (regresyon), bekçiler,
sahiplik (`messages.ts` diff'i YALNIZ Opus'un ön eklemesi). Fable: build + lint + `check:bundle` (yeni sayfa yok — ilk yükleme bütçesi
değişmez) + commit `feat(g70): Dalga B2 …`.

---

## Dalga C — e2e (1 Sonnet · `G70-C`) + Fable görsel turu

> **C KAPANDI 2026-09-19 — koşu `wf_be751ac1-273` (4 ajan, ≈ 0,70 M token, 23,3 dk, kabul tur 0; Sonnet-B B1/B2'nin 4 notunu kapattı). Commit
> `393596b1`.** e2e 2/2 (10,4 s; `--config=e2e/playwright.config.ts` bayrağı şart). **Görsel tur** (preview 4173 + `functions serve`, fikstür SQL,
> demo-mudur + MFA sihirbazı, `.playwright-mcp/g70-*.png` 20 görüntü, iki tema, 375/1280): E1-E6 uçtan uca DB kanıtlı; 3 kusur → **D-1**
> `wf_ab2b3f95-203` (4 ajan, ≈ 0,42 M, 11,3 dk, kabul tur 0) commit `41ee32ed` (V-1 caption metni ek almayan kalıp, V-2 rozet `whitespace-nowrap`,
> V-4 caption `absolute`). Kapanış kapısında TAM vitest 3 kırmızı → **D-2** `wf_a12885be-f1a` (4 ajan, ≈ 0,38 M, 11,2 dk, kabul tur 0):
> katalog bekçisi CASE → `v_action` literal ataması, `not in (select` → `not exists` (bekçi istisnasız), toplu toast testi UUID fikstür; migration
> aynı dosyada düzeltildi (push edilmemişti). Son kapı: TAM vitest 373 / 6 790, pgTAP 123 / 5 985, build 878 ms, bundle 248,38 / 260 KB.

**Sonnet-A — e2e.** Dosyalar: `apps/web/e2e/destek-gecmis-aski.spec.ts` (YENİ), `apps/web/e2e/helpers/kurulum.ts` (YALNIZ EKLEME:
`destekOturumuEkle(okul, { adminEmail, bitisNedeni, gunOnce })` — service-role ile `auth.users` platform admin fikstürü + `profiles.is_platform_admin`
+ `support_sessions` satırı; `okulDurumuAyarla(okul, 'suspended' | 'active')`).

1. Senaryo 1 (K2): `yeniOkulKur` → `destekOturumuEkle(okul, { adminEmail: 'destek-e2e@test.local', bitisNedeni: 'school', gunOnce: 3 })` →
   `uiGirisYap(owner)` → `/settings/abonelik/destek` → `getByRole('heading', { name: SUPPORT_SESSION_METIN.gecmis.baslik })` görünür; satırda
   `destek-e2e@test.local` ve `gecmis.bitisNedeni.school` metni.
2. Senaryo 2 (K3, paket L): `cocukEkle` + veli hesabı — `apps/web/e2e/veli-portal.spec.ts`'in KENDİ veli fikstürü kalıbı (veli daveti token'ı
   `davetTokenGetir` + kabul; `aileGrubuKur` kura fikstürüdür, KULLANILMAZ) → veli girişi → `/portal/parent` çocuk kartı görünür →
   `okulDurumuAyarla(okul, 'suspended')` → sayfa yenile → `/organization-suspended`'a düşer; ayrıca API kanıtı: veli JWT'siyle
   `rest/v1/rpc/current_guardian_child_ids` 0 satır → `active`'e dönünce 1 satır.
3. e2e ithal zinciri: yalnız `SUPPORT_SESSION_METIN` (React'siz messages) — `tests/e2e-import-zinciri-bekcisi.test.ts` yeşil kalır.

Kabul (C): `npx playwright test e2e/destek-gecmis-aski.spec.ts` ART ARDA 3 koşu yeşil (üç süre raporda), tek koşu < 40 s; `npx vitest run
tests/e2e-import-zinciri-bekcisi.test.ts` yeşil; `git diff --name-only` yalnız 2 dosya.

**Fable — görsel tur (Playwright MCP, yerel yığın, iki tema, 375 + 1280):** E1 soğuma captionlı düğme · E2 geçmiş kart (dolu/boş) · E3 yetkili
Select + gün başlıkları · E4 yeni paket diyaloğu + pasif Badge · E5 okul aç iki adım (davet linki) · E6 seçim çubuğu + toplu diyalog + mobil
kart checkbox. Kusurlar `D-1` düzeltme koşusuna (fable-opus-sonnet, yalnız kusur listesi).

---

## Dalga D — Fable belge kapanışı

- `docs/audit/71-platform-sertlestirme-crud.md` (rapor: özet, commit tablosu, koşu istatistikleri, görsel tur, kapsam dışı devirler — rapor 61 §5'in
  kalan 8 kaleminden 7'si kapandı; Paket 3 ertelendi —, dersler, kapanış kapısı).
- `teknik-mimari.md`: §7.2z yeni bölüm (G70: K1-K7 + RPC sözleşmeleri + `plans_admin_select`), §4.3 "KAPSAM DIŞI (G43 Paket 1 I-1)" bloğuna
  "KAPANDI G70 K3" notu (yardımcılar org-durum kapılı), §7.2q soğuma satırı, §7.2c (Sonnet-B'nin 4 satırı zaten var — kontrol), §19 sürüm.
- `CLAUDE.md` damga satırı `20260920100000`; yol haritası planı (rapor 61 §5 durumu); hafıza `g70-platform-sertlestirme-crud.md` + MEMORY.md satırı.
- Commit `docs(g70): …`; push YOK (toplu push politikası).

---

## Öz-inceleme (Fable, plan yazımı)

- Spec kapsamı: K1 → A3/A4 + B1-A3 · K2 → A5 + B1-B · K3 → A2 + pgTAP A + e2e 2 · K4 → A6 + B1-A4 · K5 → A7 + B2-A2 · K6 → A8 + B2-A3 ·
  K7 → A9 + B2-B · katalog → A10 + B-9 · showcase → B2-B6 · görsel tur → C · docs → D. Boşluk yok.
- Tip tutarlılığı: `fetchSupportCooldown`/`platformAdminKeys.sogum`/`AdminAuditFiltre.aktor`/`GecmisOturum`/`CreateOrganizationSonuc.yol`/
  `topluHataCoz` adları dalgalar arasında aynı.
- Dosya çakışması: B1'de `messages.ts` (platform-admin) A'da, `support-session/messages.ts` B'de; B2'de `messages.ts` Opus ön eklemesi, Sonnet'ler
  dokunmaz; `organizations/index.tsx` yalnız B2-B'de (A'nın düğmesi `OkulAcDugmesi` ile B'nin dosyasına mount).
