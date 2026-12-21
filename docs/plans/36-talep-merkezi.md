# G36 — Abonelik Talep Merkezi (AP2) Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Okulun abonelik taleplerini (upgrade/extend/downgrade/cancel) gerçek bir
`subscription_requests` tablosuna bağlamak; okul tarafında talep oluşturma + durum/geçmiş,
panel tarafında `/admin/requests` kuyruğu + uygula-ve-sonuçlandır akışı; audit-türevi
geçici modelin (talep_30g / upgrade_requested rozeti) gerçek pending verisine dönmesi;
`request_subscription_upgrade` RPC'sinin emekliliği. Açılış görevi: K5 (okul detayına
Askıya Al / Aktif Et).

**Architecture:** AP1 kalıpları AYNEN: bayrak-kapılı SECURITY DEFINER RPC (koşulsuz
ilk-satır `is_platform_admin` kapısı), platform-admin EF ince katmanı (action yönlendirme
+ camelCase eşleme), `platformAdminKeys.root()` kök-invalidate, AdminShell + lazy rota.
Okul tarafı RPC'yi DOĞRUDAN `supabase.rpc` ile çağırır (requestUpgrade emsali), okuma
kendi org'una RLS-SELECT. Tek yeni tablo; org başına tek pending kısmi unique index'le
DB seviyesinde.

**Tech Stack:** React 19 + TanStack Query + react-router v7 + Tailwind v4 token sistemi ·
Supabase (Postgres/RLS/DEFINER RPC/Edge Function) · pgTAP + vitest.

**Spec:** docs/superpowers/specs/2026-08-25-platform-admin-panel-ap2-design.md
(K1-K5 kararları bağlayıcı; AP1 spec'i docs/superpowers/specs/2026-08-24-platform-admin-panel-ap1-design.md bağlam).

## Global Constraints

- **Migration damgası:** dizindeki uç `20260828110000` — bu planın damgaları
  `20260828120000` (Task 2), `20260828130000` (Task 3), `20260828140000` (Task 5).
  Her migration'ın başına rollback SQL'i yorum olarak yazılır.
- **Bayrak kapısı (admin RPC'leri):** koşulsuz İLK satır, literal AYNEN:
  `if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then raise exception 'yetkisiz'; end if;`
- **Okul RPC kapısı:** `if not public.role_can(coalesce(public.current_role(v_org), ''), 'org.subscription') then raise exception 'yetkisiz'; end if;`
  (org null kontrolü BUNDAN ÖNCE — current_role org'a bağımlı). Abonelik_yok/ozellik_yok
  kapısı YOK (süresi bitmiş org talep açabilir — mevcut bilinçli karar).
- **RLS/izolasyon sözleşmesi:** platform admin'in `subscription_requests`'e doğrudan
  SELECT'i YOK; `is_platform_admin` hiçbir policy'de referanslanmaz. Yeni tablo
  değişmezi: RLS AÇIK + `revoke all ... from public, anon, authenticated` sonra dar
  grant + `mfa_aal2_kapisi` RESTRICTIVE policy + negatif izolasyon pgTAP'ı. `anon`'a
  HİÇBİR yetki verilmez.
- **KVKK / veri minimizasyonu:** audit diff'lerine okul notu (`note`) ve yanıt notu
  (`resolution_note`) ASLA yazılmaz. Talep içeriği (tür/hedef paket/okul adı) kişisel
  veri değildir, panel RPC'si döndürebilir.
- **Katalog-önce disiplini:** yeni audit aksiyonu ÖNCE `packages/shared/src/audit-actions.ts`
  + `apps/web/src/features/privacy/audit-etiketleri.ts` (Record<AuditAction,string>
  exhaustive — eksik anahtar TS derleme hatası), SONRA migration.
- **Hata literalleri:** `yetkisiz` / `gecersiz_girdi` / `bulunamadi` / `cakisma` +
  bu planla yeni `zaten_var` (yalnız okul tarafı, EF'e girmez — okul RPC'si doğrudan
  çağrılır). EF hata haritası: yetkisiz=401, gecersiz_girdi=400, bulunamadi=404, cakisma=409.
- **returns-table alias dersi (G35):** OUT kolon adı ↔ tablo kolon adı çakışması
  "column reference is ambiguous" üretir — return query içindeki HER kolon referansı
  tablo alias'ıyla yazılır (`sr.id`, `o.name`...).
- **Tasarım sistemi:** ham hex YASAK (yorumlarda bile — design-guard tarar); `dark:`
  öneki YASAK; ham `<button>`/`<input>` YASAK (yalnız components/ui); Badge YALNIZ
  durum (5 tone), kimlik/kategori etiketi accent pill; her CardTitle açılışı
  `className="font-display font-bold"` (kart-basligi-paritesi bekçisi); tek h1
  (PageHeader); tüm metinler messages.ts sözlüklerinden; her ekranda 4 durum
  (yükleniyor/boş/hata/yetkisiz).
- **Invalidate:** panel mutasyonlarının onSuccess'i YALNIZ
  `queryClient.invalidateQueries({ queryKey: platformAdminKeys.root() })`.
- **Enum → etiket:** DB enum değerleri İngilizce kalır, ekrana label map ile çıkar.
- **Süreç:** dal `dev`, görev başına tek commit (Türkçe gövde, Conventional Commits,
  trailer `Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>`), push YOK.
- **Test komutları:** pgTAP → repo kökünde `npx supabase db reset; npx supabase test db`
  · vitest/lint/build → `apps/web` içinde `npm run test -- --run`, `npm run lint`,
  `npm run build`, `npm run check:bundle`.
- **Dosya silme yetkisi:** Task 5'teki `supabase/tests/database/23_upgrade_request.sql`
  silme işlemi bu planın kullanıcı onayıyla yetkilendirilmiştir (plan onayı = silme onayı).

---

### Task 1: Okul detayına Askıya Al / Aktif Et (K5)

**Files:**
- Modify: `apps/web/src/routes/admin/organizations/detail.tsx`
- Test: `apps/web/tests/routes/admin-org-detail.test.tsx`

**Interfaces:**
- Consumes: `setOrgStatus({ organizationId, status })` + `platformAdminKeys.root()`
  (features/platform-admin/api.ts, AP1'den mevcut); `ConfirmDialog`
  (components/ui/confirm-dialog.tsx); `PLATFORM_ADMIN_METIN.durumOnay` + `islem.askiyaAl/aktifEt`
  (messages.ts'te ZATEN VAR — yeni metin anahtarı GEREKMEZ).
- Produces: detay ekranı başlık aksiyonlarında 4. buton. Başka görev tüketmez.

Kalıp `routes/admin/organizations/index.tsx:76-104` (statusMutation) +
`:243-270` (ConfirmDialog) — okul detayında liste satırı YERİNE `detay.kunye`
kullanılır: `setOrgStatus({ organizationId: orgId, status: detay.kunye.status === 'active' ? 'suspended' : 'active' })`.
Bu buton `listeSatiri`'na BAĞIMLI DEĞİLDİR (`aksiyonlarKapali` uygulanmaz —
detay yüklendiyse çalışır; diğer üç buton diyalogları liste satırı istediği için
kapalı kalabilir, bu buton kalamaz).

- [ ] **Step 1: Kırmızı test** — `admin-org-detail.test.tsx`'e yeni describe bloğu.
  Mevcut dosyanın mock/render kalıbını AYNEN izle (api modülü `vi.mock`'lu). İddialar:

```tsx
// 1) aktif okulda "Askıya Al" butonu görünür, tıklanınca ConfirmDialog açılır
//    (başlık: 'Okulu askıya al'), onaylanınca setOrgStatus şu parametreyle çağrılır:
//    { organizationId: 'org-1', status: 'suspended' }
// 2) kunye.status='suspended' fikstüründe buton etiketi 'Aktif Et' olur ve onay
//    sonrası { organizationId: 'org-1', status: 'active' } gönderilir
// 3) mutation başarısında toast.success çağrılır (durumOnay.basariliAskiyaAl)
```

- [ ] **Step 2: Testi koş, KIRMIZI gör** — `npm run test -- --run tests/routes/admin-org-detail.test.tsx`
- [ ] **Step 3: Uygulama** — detail.tsx'e:
  - import: `useMutation, useQueryClient` + `setOrgStatus` + `ConfirmDialog` + `toast`
  - state: `const [durumOnayAcik, setDurumOnayAcik] = useState(false);`
  - mutation (organizations/index.tsx:76-104 birebir uyarlaması; onSuccess'te
    `platformAdminKeys.root()` invalidate + `setDurumOnayAcik(false)`; onError'da
    `toast.error(mapPlatformAdminError(error))` + kapat)
  - PageHeader `actions`'a 4. buton (diğer üçüyle aynı `variant="secondary" size="sm"`,
    `disabled` YOK): etiket `detay.kunye.status === 'active' ? islem.askiyaAl : islem.aktifEt`,
    onClick `setDurumOnayAcik(true)`
  - JSX sonuna ConfirmDialog (organizations/index.tsx:243-270 kalıbı; `statusTarget`
    yerine `detay.kunye` + `detay.kunye.name`; `tone` aktifken 'danger')
- [ ] **Step 4: Testi koş, YEŞİL gör** + `npm run lint`
- [ ] **Step 5: Commit**

```bash
git add apps/web/src/routes/admin/organizations/detail.tsx apps/web/tests/routes/admin-org-detail.test.tsx
git commit -m "feat(admin): okul detayina askiya al / aktif et eklendi (G36 K5)"
```

---

### Task 2: `subscription_requests` şeması + `create_subscription_request` RPC + audit kataloğu

**Files:**
- Modify: `packages/shared/src/audit-actions.ts` (2 anahtar)
- Modify: `apps/web/src/features/privacy/audit-etiketleri.ts` (2 etiket)
- Create: `supabase/migrations/20260828120000_g36_talep_sema.sql`
- Create: `supabase/tests/database/88_g36_talep_merkezi.sql`

**Interfaces:**
- Consumes: `public.role_can(text,text)` + `public.current_role(uuid)` (G34 matrisi,
  `org.subscription` = ['owner']); `public.mfa_dogrulanmis_faktor_var()`;
  `plans(code, is_active)`; `organizations(id)`; `auth.users(id)`.
- Produces: tablo `subscription_requests` (kolonlar aşağıda); RPC
  `create_subscription_request(p_organization_id uuid, p_type text, p_target_plan_code text default null, p_note text default null) returns uuid`;
  hata literalleri `gecersiz_girdi|yetkisiz|zaten_var`; audit aksiyonları
  `subscription_request.created` + `subscription_request.resolved` (resolved'ı Task 3
  üretir — katalog-önce burada eklenir). Task 3/4/6 bu sözleşmeleri tüketir.

- [ ] **Step 1: Katalog** — `audit-actions.ts` sonuna (plan.catalog_updated'dan sonra):

```ts
  // G36 Task 2 — create_subscription_request (20260828120000_g36_talep_sema.sql)
  // + Task 3'ün admin_resolve_subscription_request'i (20260828130000). created:
  // diff yalnız type + target_plan_code taşır — okul notu (serbest metin) ASLA
  // yazılmaz (receipt.resolved İLE AYNI veri-minimizasyonu ilkesi). resolved:
  // diff yalnız status taşır — yanıt notu (resolution_note) YAZILMAZ.
  // 'subscription.upgrade_requested' katalogda KALIR (tarihî satırlar okunur kalmalı);
  // Task 5 eski RPC'yi DROP eder, aksiyonu değil.
  'subscription_request.created',
  'subscription_request.resolved',
```

`audit-etiketleri.ts`'e (subscription.upgrade_requested satırının yanına):

```ts
  'subscription_request.created': 'Abonelik talebi oluşturuldu',
  'subscription_request.resolved': 'Abonelik talebi sonuçlandırıldı',
```

- [ ] **Step 2: Migration** — `20260828120000_g36_talep_sema.sql`:

```sql
-- G36 Task 2 (docs/plans/36-talep-merkezi.md) — abonelik talep merkezi şeması:
-- subscription_requests tablosu + create_subscription_request RPC'si. Spec:
-- docs/superpowers/specs/2026-08-25-platform-admin-panel-ap2-design.md §3-4.
--
-- K4 (DB seviyesinde tek pending): kısmi unique index (organization_id)
-- where status='pending' — subscriptions'ın kanıtlanmış kalıbı
-- (20260727214711_platform.sql:88). Yarışta unique_violation → 'zaten_var'
-- (admin_change_plan'ın 'cakisma' sarmalamasıyla AYNI teknik, farklı literal —
-- bu, kullanıcıya "bekleyen talebin zaten var" diye çevrilecek bir İŞ kuralı,
-- eşzamanlılık kazası değil).
--
-- ÜÇ KAPI'SIZ TASARIM (request_subscription_upgrade emsali AYNEN,
-- 20260804120000 başlık yorumu): abonelik_yok/ozellik_yok kapısı YOK — süresi
-- bitmiş org da talep açabilir (bu ekranın var olma sebebi). Rol kapısı G34
-- matris anahtarı role_can(...,'org.subscription') (20260827140000 emsali).
--
-- Platform admin'in bu tabloya DOĞRUDAN SELECT'i YOK (izolasyon sözleşmesi
-- aynen) — panel okuma yolu Task 3'ün bayrak-kapılı DEFINER RPC'si.
--
-- Rollback:
--   drop function if exists public.create_subscription_request(uuid, text, text, text);
--   drop table if exists public.subscription_requests;

create table subscription_requests (
  organization_id uuid not null references organizations(id) on delete cascade,
  id uuid primary key default gen_random_uuid(),
  requested_by uuid not null references auth.users(id),
  type text not null check (type in ('upgrade','extend','downgrade','cancel')),
  target_plan_code text references plans(code),
  note text check (note is null or char_length(note) <= 500),
  status text not null default 'pending' check (status in ('pending','resolved','rejected')),
  resolution_note text check (resolution_note is null or char_length(resolution_note) <= 500),
  resolved_by uuid references auth.users(id),
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  -- K2: hedef paket YALNIZ ve ZORUNLU olarak upgrade/downgrade'de (iki yönlü
  -- eşitlik: upgrade/downgrade ⇒ dolu, extend/cancel ⇒ null).
  constraint subscription_requests_target_check check (
    (type in ('upgrade','downgrade')) = (target_plan_code is not null)
  )
);

-- K4 — org başına en fazla BİR pending talep.
create unique index subscription_requests_tek_pending
  on subscription_requests (organization_id) where status = 'pending';

create index subscription_requests_org_idx on subscription_requests (organization_id, created_at);

alter table subscription_requests enable row level security;

-- Okuma: yalnız kendi org'unun abonelik yetkilisi (bugün owner —
-- role_can('org.subscription')). Yazma policy'si YOK — tüm yazma DEFINER RPC'lerden.
create policy "subscription_requests_select" on subscription_requests
  for select using (
    public.role_can(coalesce(public.current_role(organization_id), ''), 'org.subscription')
  );

-- G25 zorunluluğu (20260817110000:26-31) — bekçi zorlar (prereg emsali AYNEN).
create policy mfa_aal2_kapisi on public.subscription_requests
  as restrictive to authenticated
  using (coalesce((select auth.jwt() ->> 'aal'), 'aal1') = 'aal2'
         or not (select public.mfa_dogrulanmis_faktor_var()));

revoke all on table public.subscription_requests from public, anon, authenticated;
grant select on table public.subscription_requests to authenticated;

-- ════════════════════════════════════════════════════════════════════
-- create_subscription_request — okul tarafı talep oluşturma. Dönüş: yeni
-- satırın id'si (istemci bugün kullanmaz, davranış kanıtı + gelecek kullanım).
-- Kapı sırası: org null (current_role bağımlılığı) → rol → girdi → insert.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.create_subscription_request(
  p_organization_id uuid,
  p_type text,
  p_target_plan_code text default null,
  p_note text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid := p_organization_id;
  v_type text := p_type;
  v_target text := nullif(btrim(coalesce(p_target_plan_code, '')), '');
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
  v_id uuid;
begin
  if v_org is null then
    raise exception 'gecersiz_girdi';
  end if;

  if not public.role_can(coalesce(public.current_role(v_org), ''), 'org.subscription') then
    raise exception 'yetkisiz';
  end if;

  if v_type is null or v_type not in ('upgrade','extend','downgrade','cancel') then
    raise exception 'gecersiz_girdi';
  end if;

  if v_type in ('upgrade','downgrade') then
    if v_target is null or not exists (select 1 from plans where code = v_target and is_active) then
      raise exception 'gecersiz_girdi';
    end if;
  elsif v_target is not null then
    raise exception 'gecersiz_girdi';
  end if;

  if v_note is not null and char_length(v_note) > 500 then
    raise exception 'gecersiz_girdi';
  end if;

  -- K4 — kısmi unique index'e çarpan insert 'zaten_var' olur (yarışta da
  -- aynı sonuç; admin_change_plan'ın unique_violation sarmalaması emsali).
  begin
    insert into subscription_requests (organization_id, requested_by, type, target_plan_code, note)
    values (v_org, auth.uid(), v_type, v_target, v_note)
    returning subscription_requests.id into v_id;
  exception
    when unique_violation then
      raise exception 'zaten_var';
  end;

  -- Diff'e not YAZILMAZ (veri minimizasyonu — Global Kısıtlar).
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'subscription_request.created', 'subscription_request', v_id,
          jsonb_build_object('type', v_type, 'target_plan_code', v_target));

  return v_id;
end;
$$;

revoke execute on function public.create_subscription_request(uuid, text, text, text) from public;
revoke execute on function public.create_subscription_request(uuid, text, text, text) from anon;
grant execute on function public.create_subscription_request(uuid, text, text, text) to authenticated, service_role;
```

- [ ] **Step 3: pgTAP** — `88_g36_talep_merkezi.sql` (kalıp: 87_g35 — rol-geçiş
  `set local role authenticated` + jwt claims, doğrulama `reset role`; throws_ok
  hep 4 argümanlı):

```sql
-- G36 Task 2 — subscription_requests + create_subscription_request pgTAP'ı.
-- Task 3 bu dosyaya admin RPC bölümünü EKLER (plan sayısı o görevde artar).
-- Kalıp: 87_g35_platform_panel.sql (fikstür + rol-geçiş dersleri AYNEN).
begin;
create extension if not exists pgtap with schema extensions;
select plan(21);

-- Kurulum (superuser): Org A88 (owner+teacher; PENDING talep fikstürü) ·
-- Org B88 (owner; talepsiz başlar) · platform-admin88 (Task 3 bölümü kullanır).
insert into auth.users (instance_id, id, aud, role, email) values
  ('00000000-0000-0000-0000-000000000000','aaaaaa88-0000-0000-0000-000000000001','authenticated','authenticated','owner-a88@test.local'),
  ('00000000-0000-0000-0000-000000000000','bbbbbb88-0000-0000-0000-000000000001','authenticated','authenticated','teacher-a88@test.local'),
  ('00000000-0000-0000-0000-000000000000','cccccc88-0000-0000-0000-000000000001','authenticated','authenticated','owner-b88@test.local'),
  ('00000000-0000-0000-0000-000000000000','eeeeee88-0000-0000-0000-000000000001','authenticated','authenticated','padmin-88@test.local');

update profiles set is_platform_admin = true where id = 'eeeeee88-0000-0000-0000-000000000001';

insert into organizations (id, name, slug) values
  ('88101010-1010-1010-1010-101010101011','Okul A88','okul-a88-test'),
  ('88101010-1010-1010-1010-101010101012','Okul B88','okul-b88-test');

insert into organization_members (organization_id, user_id, role, status) values
  ('88101010-1010-1010-1010-101010101011','aaaaaa88-0000-0000-0000-000000000001','owner','active'),
  ('88101010-1010-1010-1010-101010101011','bbbbbb88-0000-0000-0000-000000000001','teacher','active'),
  ('88101010-1010-1010-1010-101010101012','cccccc88-0000-0000-0000-000000000001','owner','active');

-- A88'in bekleyen talebi (K4 pozitif fikstürü + izolasyon hedefi).
insert into subscription_requests (id, organization_id, requested_by, type, note) values
  ('88202020-2020-2020-2020-202020202021','88101010-1010-1010-1010-101010101011',
   'aaaaaa88-0000-0000-0000-000000000001','extend','A88 sure uzatma notu');

-- Yapı (1-4)
select has_table('public','subscription_requests','subscription_requests tablosu var');
select ok(
  (select c.relrowsecurity from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname='public' and c.relname='subscription_requests'),
  'subscription_requests RLS acik');
select ok(
  exists (select 1 from pg_policies where schemaname='public'
          and tablename='subscription_requests' and policyname='mfa_aal2_kapisi'),
  'mfa_aal2_kapisi policy var');
select has_function('public','create_subscription_request', array['uuid','text','text','text'],
  'create_subscription_request var');

-- RLS SELECT (5-8): teacher goremez, komsu owner goremez, kendi owner gorur,
-- dogrudan INSERT grant'i yok (42501).
set local role authenticated;
set local request.jwt.claims to '{"sub":"bbbbbb88-0000-0000-0000-000000000001","role":"authenticated"}';
select is((select count(*)::int from subscription_requests), 0, 'teacher A88: hicbir talep goremez (rol)');
set local request.jwt.claims to '{"sub":"cccccc88-0000-0000-0000-000000000001","role":"authenticated"}';
select is((select count(*)::int from subscription_requests), 0, 'owner B88: komsu org talebini goremez (izolasyon)');
select throws_ok(
  $q$insert into subscription_requests (organization_id, requested_by, type)
     values ('88101010-1010-1010-1010-101010101012','cccccc88-0000-0000-0000-000000000001','extend')$q$,
  '42501', null, 'owner B88: dogrudan INSERT grant yok');
set local request.jwt.claims to '{"sub":"aaaaaa88-0000-0000-0000-000000000001","role":"authenticated"}';
select is((select count(*)::int from subscription_requests), 1, 'owner A88: kendi talebini gorur');

-- create_subscription_request davranışı (9-18)
set local request.jwt.claims to '{"sub":"bbbbbb88-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok(
  $q$select create_subscription_request('88101010-1010-1010-1010-101010101011','extend')$q$,
  'P0001','yetkisiz','teacher: create yetkisiz (org.subscription yalniz owner)');

set local request.jwt.claims to '{"sub":"cccccc88-0000-0000-0000-000000000001","role":"authenticated"}';
select ok(
  create_subscription_request('88101010-1010-1010-1010-101010101012','upgrade','pro','B88 yukseltme notu') is not null,
  'owner B88: upgrade talebi olusur (uuid doner)');
select throws_ok(
  $q$select create_subscription_request('88101010-1010-1010-1010-101010101012','extend')$q$,
  'P0001','zaten_var','owner B88: pending varken ikinci talep zaten_var');
select throws_ok(
  $q$select create_subscription_request('88101010-1010-1010-1010-101010101012','yanlis_tur')$q$,
  'P0001','gecersiz_girdi','tur katalog disi reddedilir');
select throws_ok(
  $q$select create_subscription_request('88101010-1010-1010-1010-101010101012','upgrade')$q$,
  'P0001','gecersiz_girdi','upgrade hedef paketsiz reddedilir');
select throws_ok(
  $q$select create_subscription_request('88101010-1010-1010-1010-101010101012','extend','pro')$q$,
  'P0001','gecersiz_girdi','extend hedef paketle reddedilir');
select throws_ok(
  $q$select create_subscription_request('88101010-1010-1010-1010-101010101012','upgrade','olmayan-plan')$q$,
  'P0001','gecersiz_girdi','katalog disi hedef paket reddedilir');
select throws_ok(
  $q$select create_subscription_request('88101010-1010-1010-1010-101010101012','extend', null, repeat('x', 501))$q$,
  'P0001','gecersiz_girdi','501 karakter not reddedilir');

set local request.jwt.claims to '{"sub":"aaaaaa88-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok(
  $q$select create_subscription_request('88101010-1010-1010-1010-101010101011','cancel')$q$,
  'P0001','zaten_var','owner A88: fikstur pending varken zaten_var');

reset role;
select is(
  (select count(*)::int from audit_log
   where action = 'subscription_request.created'
     and organization_id = '88101010-1010-1010-1010-101010101012'
     and diff->>'type' = 'upgrade' and diff->>'target_plan_code' = 'pro'
     and (diff ? 'note') = false), 1,
  'audit: created satiri diff type+target tasir, not TASIMAZ');

-- Kısmi unique kanıtı (19): A88 talebi resolved olunca YENİ pending açılabilir.
update subscription_requests set status='resolved', resolved_at=now()
 where id = '88202020-2020-2020-2020-202020202021';
set local role authenticated;
set local request.jwt.claims to '{"sub":"aaaaaa88-0000-0000-0000-000000000001","role":"authenticated"}';
select lives_ok(
  $q$select create_subscription_request('88101010-1010-1010-1010-101010101011','cancel')$q$,
  'resolved sonrasi yeni pending acilabilir (unique yalniz pending)');
reset role;

-- Bekçiler (20-21) — 87_g35 final dalgası kalıbı.
select ok(
  (select p.prosecdef from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname='public' and p.proname='create_subscription_request'),
  'create_subscription_request SECURITY DEFINER');
select ok(
  exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
          where n.nspname='public' and p.proname='create_subscription_request'
            and p.proconfig::text like '%search_path=public%'),
  'create_subscription_request search_path=public sabit');

select * from finish();
rollback;
```

  Not: 87_g35'teki bekçi bloğunun (satır 148+) GERÇEK kalıbını dosyadan oku ve
  prosecdef/search_path iddialarını o kalıba birebir uyarla (yukarıdaki iki iddia
  taslak — depodaki emsal biçim esastır). İddia eklersen/çıkarırsan `plan(21)`'i güncelle.

- [ ] **Step 4: Koş** — repo kökünde `npx supabase db reset; npx supabase test db`.
  88 dosyası YEŞİL, diğer 87 dosya YEŞİL kalmalı. `apps/web` içinde
  `npm run test -- --run tests/shared tests/features/audit-etiketleri.test.ts`
  (katalog + etiket bekçileri).
- [ ] **Step 5: Commit**

```bash
git add packages/shared/src/audit-actions.ts apps/web/src/features/privacy/audit-etiketleri.ts supabase/migrations/20260828120000_g36_talep_sema.sql supabase/tests/database/88_g36_talep_merkezi.sql
git commit -m "feat(talep): subscription_requests semasi + create_subscription_request RPC (G36)"
```

---

### Task 3: Admin talep RPC'leri + dashboard/liste gerçek pending verisine geçiş

**Files:**
- Create: `supabase/migrations/20260828130000_g36_talep_admin_rpc.sql`
- Modify: `supabase/tests/database/88_g36_talep_merkezi.sql` (admin bölümü eklenir)
- Modify: `supabase/tests/database/87_g35_platform_panel.sql` (talep_30g iddiası uyumu)
- Modify: `supabase/tests/database/24_platform_admin.sql` (upgrade_requested fikstür uyumu)

**Interfaces:**
- Consumes: Task 2'nin tablosu + `subscription_request.resolved` katalog anahtarı;
  mevcut `admin_dashboard_stats()` / `admin_list_organizations()` gövdeleri
  (20260828100000 / 20260804130000 — CREATE OR REPLACE ile değişir, imza AYNI).
- Produces:
  - `admin_list_subscription_requests(p_status text default null) returns table (id uuid, organization_id uuid, organization_name text, type text, target_plan_code text, target_plan_name text, note text, status text, resolution_note text, created_at timestamptz, resolved_at timestamptz)` — `order by created_at asc` (kuyruk FIFO).
  - `admin_resolve_subscription_request(p_request_id uuid, p_status text, p_resolution_note text default null) returns void`.
  - `admin_dashboard_stats()` jsonb'sinde `talep_30g` KALKAR → `bekleyen_talep` (gerçek pending count) GELİR.
  - `admin_list_organizations().upgrade_requested` → pending-var bayrağı (ad/tip korunur — istemci sözleşmesi kırılmaz).
  - `admin_list_org_audit` kapalı kataloğuna `subscription_request.created` + `subscription_request.resolved` eklenir (Ruling: `upgrade_requested`'ın "okulun talep geçmişi platform bağlamıdır" gerekçesi yeni aksiyonlar için de birebir geçerli).

- [ ] **Step 1: Migration** — `20260828130000_g36_talep_admin_rpc.sql`:

```sql
-- G36 Task 3 (docs/plans/36-talep-merkezi.md) — panel talep RPC'leri + AP1
-- okuma katmanının gerçek pending verisine geçişi. Spec §4 madde 2-3-5-6.
-- Kalıp: 20260804130000 (koşulsuz ilk-satır bayrak kapısı, ÜÇ KAPI'sız).
--
-- Rollback:
--   drop function if exists public.admin_list_subscription_requests(text);
--   drop function if exists public.admin_resolve_subscription_request(uuid, text, text);
--   -- admin_dashboard_stats: 20260828100000_g35_platform_panel_okuma_rpc.sql'deki
--   -- gövdeyi AYNEN geri yükle (talep_30g'li sürüm).
--   -- admin_list_organizations: 20260804130000_platform_admin_rpc.sql'deki
--   -- gövdeyi AYNEN geri yükle (audit-türevi upgrade_requested'lı sürüm).
--   -- admin_list_org_audit: 20260828100000'deki gövdeyi AYNEN geri yükle.

-- ════════════════════════════════════════════════════════════════════
-- 1. admin_list_subscription_requests — kuyruk listesi. p_status null = tümü.
--    order by created_at ASC (kuyruk FIFO — en eski talep önce işlenir).
--    Talep içeriği (okul adı/tür/hedef paket/okul notu) kişisel veri değil.
--    returns-table alias dersi (G35): TÜM kolon referansları alias'lı.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.admin_list_subscription_requests(p_status text default null)
returns table (
  id uuid,
  organization_id uuid,
  organization_name text,
  type text,
  target_plan_code text,
  target_plan_name text,
  note text,
  status text,
  resolution_note text,
  created_at timestamptz,
  resolved_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  if p_status is not null and p_status not in ('pending','resolved','rejected') then
    raise exception 'gecersiz_girdi';
  end if;

  return query
  select sr.id, sr.organization_id, o.name, sr.type, sr.target_plan_code, pl.name,
         sr.note, sr.status, sr.resolution_note, sr.created_at, sr.resolved_at
  from subscription_requests sr
  join organizations o on o.id = sr.organization_id
  left join plans pl on pl.code = sr.target_plan_code
  where p_status is null or sr.status = p_status
  order by sr.created_at asc;
end;
$$;

revoke execute on function public.admin_list_subscription_requests(text) from public;
grant execute on function public.admin_list_subscription_requests(text) to authenticated, service_role;

-- ════════════════════════════════════════════════════════════════════
-- 2. admin_resolve_subscription_request — yalnız pending satır
--    resolved|rejected yapılabilir. Tek-atımlık UPDATE ... RETURNING pending
--    kontrolü yarışta da güvenlidir (eşzamanlı iki resolve: ikincisi 0 satır
--    etkiler → gecersiz_girdi). Diff'e resolution_note YAZILMAZ.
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
      raise exception 'gecersiz_girdi';  -- satır var ama pending değil (zaten sonuçlanmış)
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

  Ardından AYNI dosyada üç CREATE OR REPLACE:
  1. **admin_dashboard_stats** — `20260828100000_g35_platform_panel_okuma_rpc.sql:30-99`
     gövdesini BİREBİR kopyala, YALNIZ şu satırı değiştir:

```sql
    -- ESKİ (çıkar):
    'talep_30g', (
      select count(*) from audit_log al
      where al.action = 'subscription.upgrade_requested'
        and al.created_at > now() - interval '30 days'
    ),
    -- YENİ (gir) — artık gerçek bekleyen kuyruk (spec §4 md.5; AP1'in "audit
    -- türevi geçici model" ipucu bu satırla emekli olur):
    'bekleyen_talep', (
      select count(*) from subscription_requests sr where sr.status = 'pending'
    ),
```

  2. **admin_list_organizations** — `20260804130000_platform_admin_rpc.sql:45-112`
     gövdesini BİREBİR kopyala, YALNIZ `ur` lateral'ini değiştir (dönüş kolonu adı
     `upgrade_requested` KORUNUR — istemci sözleşmesi):

```sql
  left join lateral (
    select exists (
      select 1 from subscription_requests sr
      where sr.organization_id = o.id and sr.status = 'pending'
    ) as upgrade_requested
  ) ur on true
```

  3. **admin_list_org_audit** — `20260828100000:232-268` gövdesini BİREBİR kopyala,
     kapalı aksiyon listesine iki anahtar ekle:

```sql
    and al.action in ('subscription.extended','subscription.plan_changed','org.suspended',
                      'org.reactivated','feature.override_changed','subscription.upgrade_requested',
                      'subscription_request.created','subscription_request.resolved')
```

  Her üç kopyada fonksiyon başındaki revoke/grant satırları da AYNEN tekrarlanır.

- [ ] **Step 2: pgTAP — 88'e admin bölümü** (dosya sonundaki `finish()` bloğundan
  önce; `plan(21)` gerçek toplam iddia sayısına yükselir — aşağıdaki ~15 iddia +
  2 yeni fonksiyonun prosecdef/search_path bekçileri ≈ plan(38); koşu sonucu esastır):

```sql
-- ════════ Task 3 — admin talep RPC'leri (22-36) ════════
-- Yapı (22-23)
select has_function('public','admin_list_subscription_requests', array['text'],
  'admin_list_subscription_requests var');
select has_function('public','admin_resolve_subscription_request', array['uuid','text','text'],
  'admin_resolve_subscription_request var');

-- Bayraksız negatifler (24-25)
set local role authenticated;
set local request.jwt.claims to '{"sub":"aaaaaa88-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok($q$select * from admin_list_subscription_requests(null)$q$,
  'P0001','yetkisiz','list_requests: bayraksiz yetkisiz');
select throws_ok(
  $q$select admin_resolve_subscription_request('88202020-2020-2020-2020-202020202021','resolved',null)$q$,
  'P0001','yetkisiz','resolve: bayraksiz yetkisiz');

-- Platform admin (26-31)
set local request.jwt.claims to '{"sub":"eeeeee88-0000-0000-0000-000000000001","role":"authenticated"}';
select ok(
  (select count(*)::int from admin_list_subscription_requests(null)) >= 3,
  'list_requests: tum fikstur talepleri doner (A88 resolved+cancel, B88 upgrade)');
select ok(
  exists (select 1 from admin_list_subscription_requests('pending')
          where organization_name = 'Okul B88' and type = 'upgrade' and target_plan_name is not null),
  'list_requests: pending filtresi + okul adi + hedef plan adi');
select throws_ok($q$select * from admin_list_subscription_requests('yanlis')$q$,
  'P0001','gecersiz_girdi','list_requests: katalog disi filtre reddedilir');

select lives_ok(
  $q$select admin_resolve_subscription_request(
       (select sr.id from subscription_requests sr
        where sr.organization_id='88101010-1010-1010-1010-101010101012' and sr.status='pending'),
       'rejected', 'Talep yanit notu 88')$q$,
  'resolve: B88 pending talebi rejected yapilir');
select throws_ok(
  $q$select admin_resolve_subscription_request('88202020-2020-2020-2020-202020202021','resolved',null)$q$,
  'P0001','gecersiz_girdi','resolve: pending olmayan satir reddedilir');
select throws_ok(
  $q$select admin_resolve_subscription_request('00000000-0000-0000-0000-000000000099','resolved',null)$q$,
  'P0001','bulunamadi','resolve: olmayan id bulunamadi');

-- Doğrulama superuser'la (32-34)
reset role;
select ok(
  exists (select 1 from subscription_requests sr
          where sr.organization_id='88101010-1010-1010-1010-101010101012'
            and sr.status='rejected' and sr.resolution_note='Talep yanit notu 88'
            and sr.resolved_by='eeeeee88-0000-0000-0000-000000000001' and sr.resolved_at is not null),
  'resolve: durum + yanit notu + damgalar yazildi');
select is(
  (select count(*)::int from audit_log
   where action='subscription_request.resolved'
     and organization_id='88101010-1010-1010-1010-101010101012'
     and diff->>'status'='rejected' and (diff ? 'resolution_note') = false), 1,
  'audit: resolved satiri diff status tasir, yanit notu TASIMAZ');

set local role authenticated;
set local request.jwt.claims to '{"sub":"eeeeee88-0000-0000-0000-000000000001","role":"authenticated"}';
select ok(
  (admin_dashboard_stats()->>'bekleyen_talep')::int >= 1,
  'stats: bekleyen_talep A88 cancel talebini kapsar');

-- upgrade_requested bayrağı (35): A88'de pending (cancel) VAR → true;
-- B88'in tek talebi rejected oldu → false.
select is(
  (select t.upgrade_requested from admin_list_organizations() t
   where t.organization_id='88101010-1010-1010-1010-101010101011'), true,
  'list_organizations: pending talepli org upgrade_requested=true');
select is(
  (select t.upgrade_requested from admin_list_organizations() t
   where t.organization_id='88101010-1010-1010-1010-101010101012'), false,
  'list_organizations: talebi sonuclanan org upgrade_requested=false');
```

  Yeni iki fonksiyon için prosecdef/search_path bekçilerini de Task 2'deki kalıpla
  ekle ve `plan()` sayısını gerçek iddia sayısına eşitle (yukarıdaki numaralandırma
  taslak — koşu sonucu esastır).

- [ ] **Step 3: 87 + 24 uyumu**
  - `87_g35_platform_panel.sql:74` — `talep_30g` iddiasını değiştir:

```sql
select ok((admin_dashboard_stats()->>'bekleyen_talep')::int >= 0, 'stats: bekleyen_talep alani doner');
```

  - `24_platform_admin.sql` — fikstüre (superuser bölümü, audit insert'inin yanına)
    A24 org'u için pending talep ekle; satır 173-177'deki iki iddia AYNEN kalır
    (A24 true / B24 false — artık pending-türevi), yorum metinlerini
    "pending subscription_requests satırı" diye güncelle:

```sql
insert into subscription_requests (organization_id, requested_by, type) values
  ('24101010-1010-1010-1010-101010101011','aaaaaa24-0000-0000-0000-000000000001','extend');
```

    (`aaaaaa24-...` id'sini dosyadaki GERÇEK owner fikstür id'siyle doğrula — farklıysa onu kullan.)
- [ ] **Step 4: Koş** — `npx supabase db reset; npx supabase test db` → 88 dosyanın
  TAMAMI yeşil (özellikle 23/24/86/87/88).
- [ ] **Step 5: Commit**

```bash
git add supabase/migrations/20260828130000_g36_talep_admin_rpc.sql supabase/tests/database/88_g36_talep_merkezi.sql supabase/tests/database/87_g35_platform_panel.sql supabase/tests/database/24_platform_admin.sql
git commit -m "feat(talep): admin talep RPC'leri + dashboard/liste gercek pending verisi (G36)"
```

---

### Task 4: Okul tarafı — `/settings/subscription` yeni talep akışı

**Files:**
- Modify: `apps/web/src/features/subscription/api.ts`
- Modify: `apps/web/src/features/subscription/messages.ts`
- Modify: `apps/web/src/routes/settings/subscription.tsx`
- Create: `apps/web/src/features/subscription/components/talep-olustur-dialog.tsx`
- Create: `apps/web/src/features/subscription/components/talep-karti.tsx`
- Modify: `apps/web/src/features/settings/ayar-dizini.ts` (kartAciklama senkronu — dosyayı oku, abonelik kartının arama metni değiştiyse eşitle)
- Test: `apps/web/tests/features/subscription-api.test.ts`, `apps/web/tests/routes/settings-subscription.test.tsx`

**Interfaces:**
- Consumes: Task 2'nin `create_subscription_request` RPC'si + `subscription_requests`
  RLS-SELECT'i; mevcut `fetchPlans` (hedef paket seçenekleri) + `subscriptionQueryOptions`.
- Produces (subscription/api.ts):

```ts
export type SubscriptionRequestType = 'upgrade' | 'extend' | 'downgrade' | 'cancel';
export type SubscriptionRequestStatus = 'pending' | 'resolved' | 'rejected';
export interface SubscriptionRequestRow {
  id: string; type: SubscriptionRequestType; targetPlanCode: string | null;
  note: string | null; status: SubscriptionRequestStatus; resolutionNote: string | null;
  createdAt: string; resolvedAt: string | null;
}
export interface CreateSubscriptionRequestInput {
  organizationId: string; type: SubscriptionRequestType;
  targetPlanCode?: string | null; note?: string | null;
}
export async function createSubscriptionRequest(input: CreateSubscriptionRequestInput): Promise<void>;
export async function fetchSubscriptionRequests(orgId: string): Promise<SubscriptionRequestRow[]>;
// subscriptionKeys'e eklenir: requests: (orgId: string) => ['subscription', orgId, 'requests'] as const
```

  `requestUpgrade` ve localStorage 24-saat kilidi (UPGRADE_STORAGE_PREFIX /
  readLastRequestedAt / talepBekliyor) TAMAMEN SÖKÜLÜR — tekrar-engeli artık DB'de (K4).

- [ ] **Step 1: api katmanı + kırmızı api testleri** —
  `createSubscriptionRequest`: `supabase.rpc('create_subscription_request', { p_organization_id, p_type, p_target_plan_code: input.targetPlanCode ?? null, p_note: input.note ?? null })`;
  hata `throw new Error(error.message)`.
  `fetchSubscriptionRequests`: `.from('subscription_requests').select('id,type,target_plan_code,note,status,resolution_note,created_at,resolved_at').eq('organization_id', orgId).order('created_at', { ascending: false })`
  + snake→camel eşleme (geçmiş listesi en yeni önce — panel kuyruğunun FIFO'sundan
  farklı, bilinçli).
  `subscription-api.test.ts`: `requestUpgrade` describe'ı SİLİNİR; yerine
  createSubscriptionRequest (rpc doğru parametrelerle çağrılır + hata fırlatma) ve
  fetchSubscriptionRequests (filtre/order/eşleme) testleri — dosyadaki mevcut rpc/from
  mock kalıbı AYNEN.
- [ ] **Step 2: messages** — `SUBSCRIPTION_EKRAN_METIN`'de:
  - `yukselt` grubu → `talep` grubuna evrilir (eski `yukselt.*` ve `tekrarBeklemeli` silinir):

```ts
  talep: {
    aksiyon: 'Abonelik talebi oluştur',
    dialogBaslik: 'Abonelik talebi oluştur',
    dialogAciklama: 'Talebin ekibimize iletilir; sonucu bu sayfadan takip edebilirsin.',
    alanlar: {
      tur: { etiket: 'Talep türü' },
      hedefPaket: { etiket: 'Hedef paket' },
      not: { etiket: 'Not (opsiyonel)' },
    },
    turEtiketi: {
      upgrade: 'Paket yükseltme',
      extend: 'Süre uzatma',
      downgrade: 'Paket düşürme',
      cancel: 'İptal talebi',
    } satisfies Record<SubscriptionRequestType, string>,
    durumEtiketi: {
      pending: 'Bekliyor',
      resolved: 'Sonuçlandı',
      rejected: 'Reddedildi',
    } satisfies Record<SubscriptionRequestStatus, string>,
    gonder: 'Talebi Gönder',
    basarili: 'Talebin alındı — sonucu bu sayfadan takip edebilirsin.',
    bekleyenVar: 'Bekleyen bir talebin var. Sonuçlanmadan yeni talep oluşturulamaz.',
    kart: {
      baslik: 'Talepler',
      bos: 'Henüz bir talebin yok.',
      yanit: 'Yanıt',
      hata: 'Talepler yüklenemedi.',
    },
    hatalar: {
      zatenVar: 'Bekleyen bir talebin zaten var. Sonuçlanmadan yenisini oluşturamazsın.',
      yetkisiz: 'Bu işlem için yetkin yok. Yalnızca okulun kurucusu abonelik talebi oluşturabilir.',
    },
  },
```

  - `mapUpgradeError` → `mapTalepError`'a evrilir: `zaten_var` → `talep.hatalar.zatenVar`,
    `yetkisiz` → `talep.hatalar.yetkisiz`, `gecersiz_girdi`/diğer → `hata.genel`.
  - `kartAciklama` yeni akışa güncellenir:
    `"Planını değiştirmek ya da süre uzatmak için 'Abonelik talebi oluştur' ile talep bırak; yanıt bu sayfada görünür."`
    → `ayar-dizini.ts`'te bu metni arayan kayıt varsa AYNEN eşitle.
  - Tipler için `SubscriptionRequestType/Status` import'u type-only.
- [ ] **Step 3: TalepOlusturDialog** — `talep-olustur-dialog.tsx`
  (manage-org-dialogs.tsx kalıbı: düz useState, RHF YOK):
  - Props: `{ open: boolean; orgId: string; mevcutPlanCode: string | null; onOpenChange: (open: boolean) => void }`
  - State: `tur` (Select, 4 seçenek `talep.turEtiketi`'nden), `hedefPaket` (Select —
    YALNIZ tur upgrade/downgrade iken render; `useQuery({ queryKey: ['plans'], queryFn: fetchPlans, enabled: open })`,
    `mevcutPlanCode`'a eşit plan listeden çıkarılır), `not` (`Textarea`, `maxLength={500}`).
  - Tur değişince hedefPaket sıfırlanır (`setHedefPaket(undefined)`).
  - Kaydet disabled: `!tur || ((tur === 'upgrade' || tur === 'downgrade') && !hedefPaket)`.
  - mutation: `createSubscriptionRequest({ organizationId: orgId, type: tur, targetPlanCode: hedefPaket ?? null, note: not.trim() || null })`;
    onSuccess: `toast.success(talep.basarili)` + `queryClient.invalidateQueries({ queryKey: subscriptionKeys.requests(orgId) })` + alanları sıfırla + kapat;
    onError: `toast.error(mapTalepError(error))`.
- [ ] **Step 4: TalepKarti** — `talep-karti.tsx`:
  - Props: `{ requests: SubscriptionRequestRow[] | undefined; isPending: boolean; isError: boolean; planAdi: (code: string | null) => string }`
    (planAdi: sayfadaki fetchPlans verisinden code→name; bulunamazsa kodu döndür).
  - Card (`CardTitle className="font-display font-bold"` — bekçi) başlık `talep.kart.baslik`;
    isPending → Skeleton, isError → `talep.kart.hata` satırı, boş → `talep.kart.bos`.
  - Bekleyen satır (varsa) üstte vurgulu: `talep.bekleyenVar` + tür etiketi + tarih
    (`formatAbonelikBitisi(createdAt)`) + Badge tone `warning`.
  - Geçmiş listesi: her satırda tür etiketi + (hedef paket adı varsa) + tarih + durum
    Badge (`pending: 'warning', resolved: 'success', rejected: 'danger'` —
    `Record<SubscriptionRequestStatus, BadgeTone>`) + yanıt notu varsa
    `talep.kart.yanit: resolutionNote` alt satırı (K3 — okula görünür).
- [ ] **Step 5: Sayfa** — `routes/settings/subscription.tsx`:
  - localStorage bloğu (satır 44-59 + 78-82 + ilgili state) SÖKÜLÜR.
  - `requestsQuery = useQuery({ queryKey: subscriptionKeys.requests(orgId ?? 'yok'), queryFn: () => fetchSubscriptionRequests(orgId as string), enabled: yetkili && Boolean(orgId) })`
    — ana gate'e (isPending/isError) DAHİL EDİLMEZ (kart kendi durumunu gösterir;
    PlanComparison'ın ayrık-sorgu ilkesiyle aynı ruh).
  - `bekleyenTalep = (requestsQuery.data ?? []).find((r) => r.status === 'pending')`.
  - Buton: `talep.aksiyon`, `disabled={Boolean(bekleyenTalep) || requestsQuery.isPending}`,
    onClick diyalog açar; altında bekleyen varsa `talep.bekleyenVar` caption'ı
    (eski `tekrarBeklemeli` kalıbının yerine).
  - Abonelik kartının altına `<TalepKarti ... />`, sayfa sonuna `<TalepOlusturDialog ... />`
    (`mevcutPlanCode={info.planCode}`).
- [ ] **Step 6: Rota testleri** — `settings-subscription.test.tsx` güncelle:
  requestUpgrade mock'ları yerine `createSubscriptionRequest`/`fetchSubscriptionRequests`.
  İddialar: (1) diyalog açılır, tür=extend seçilip gönderilince doğru input'la çağrı +
  başarı toast'ı; (2) tür=upgrade iken hedef paket seçilmeden Gönder disabled;
  (3) pending'li fikstürde buton disabled + `bekleyenVar` metni + kartta talep satırı;
  (4) `zaten_var` hatasında `hatalar.zatenVar` toast'ı; (5) rejected+resolutionNote'lu
  fikstürde yanıt notu ekranda.
- [ ] **Step 7: Koş** — `npm run test -- --run` (tam takım — kart-basligi-paritesi /
  design-guard / i18n bekçileri dahil), `npm run lint`, `npm run build`.
- [ ] **Step 8: Commit**

```bash
git add apps/web/src/features/subscription apps/web/src/routes/settings/subscription.tsx apps/web/src/features/settings/ayar-dizini.ts apps/web/tests/features/subscription-api.test.ts apps/web/tests/routes/settings-subscription.test.tsx
git commit -m "feat(talep): /settings/subscription yeni abonelik talep akisi (G36)"
```

---

### Task 5: `request_subscription_upgrade` emekliliği

**Files:**
- Create: `supabase/migrations/20260828140000_g36_upgrade_emeklilik.sql`
- Delete: `supabase/tests/database/23_upgrade_request.sql` (plan onayıyla yetkili — Global Constraints)
- Modify: `supabase/tests/database/86_g34_roller.sql` (D1 iddiaları 13-15)

**Interfaces:**
- Consumes: Task 4 (UI artık eski RPC'yi çağırmıyor — DROP güvenli) + Task 2'nin
  `create_subscription_request`'i (86'nın D1 iddiaları ona taşınır).
- Produces: `request_subscription_upgrade` fonksiyonu DB'den kalkar. Katalogdaki
  `subscription.upgrade_requested` anahtarı ve tarihî audit satırları KALIR.

- [ ] **Step 1: Migration** — `20260828140000_g36_upgrade_emeklilik.sql`:

```sql
-- G36 Task 5 (docs/plans/36-talep-merkezi.md) — request_subscription_upgrade
-- emekliliği (spec §4 md.4): tek tüketicisi /settings/subscription UI'siydi,
-- Task 4'te create_subscription_request'e geçti. 'subscription.upgrade_requested'
-- audit aksiyonu KATALOGDA KALIR (tarihî satırlar okunabilir kalmalı;
-- admin_list_org_audit da listelemeye devam eder).
--
-- Rollback: 20260827140000_g34_upgrade_matrise_baglandi.sql'deki
-- create or replace function + revoke/grant bloğunu AYNEN çalıştır.

drop function if exists public.request_subscription_upgrade(uuid);
```

- [ ] **Step 2: 23 dosyasını sil** — `git rm supabase/tests/database/23_upgrade_request.sql`
  (test ettiği fonksiyon artık yok; davranış mirası 88'de yaşıyor).
- [ ] **Step 3: 86_g34_roller.sql D1 uyumu** — satır 277-320 bölgesindeki üç iddia
  (13-15) `create_subscription_request`'e uyarlanır (davranış-eşitliği korunur:
  kapı hâlâ `role_can(...,'org.subscription')`):
  - (13) admin: `create_subscription_request('86...11','extend')` → throws_ok yetkisiz.
  - (14) owner: `create_subscription_request('86...11','extend')` → lives_ok.
  - (15) audit: `subscription_request.created` satırı actor=owner ile yazıldı → ok(exists...).
  - Temizlik bloğu genişler: A4 emsalindeki audit delete'ine EK olarak
    `delete from subscription_requests where organization_id='86101010-1010-1010-1010-101010101011';`
    (org 86'nın pending'i sonraki iddiaları kirletmesin). Dosyayı TAM oku:
    request_subscription_upgrade'e dokunan BAŞKA iddia/sayaç varsa (role_can tüketici
    sayacı gibi) koşu sonucuna göre güncelle; `plan()` sayısı üç iddia bire bir
    taşındığı için değişmemeli.
- [ ] **Step 4: Koş** — `npx supabase db reset; npx supabase test db` (86 + 88 dahil
  TÜM dosyalar yeşil; 23 artık listede yok). `apps/web` içinde hızlı doğrulama:
  `Grep request_subscription_upgrade` → src/ altında çağrı KALMAMALI (yorum/doc
  tarihî bağlam olarak kalabilir, dokunma).
- [ ] **Step 5: Commit**

```bash
git add supabase/migrations/20260828140000_g36_upgrade_emeklilik.sql supabase/tests/database/86_g34_roller.sql
git rm supabase/tests/database/23_upgrade_request.sql
git commit -m "refactor(talep): request_subscription_upgrade emekliligi (G36)"
```

---

### Task 6: Platform-admin EF + panel api/messages katmanı

**Files:**
- Modify: `supabase/functions/platform-admin/index.ts`
- Modify: `apps/web/src/features/platform-admin/api.ts`
- Modify: `apps/web/src/features/platform-admin/messages.ts`
- Modify: `apps/web/src/routes/admin/index.tsx` (talep30g → bekleyenTalep kartı)
- Test: `apps/web/tests/routes/admin-dashboard.test.tsx` (mock + iddia uyumu)

**Interfaces:**
- Consumes: Task 3'ün `admin_list_subscription_requests` / `admin_resolve_subscription_request`
  RPC'leri + stats'in `bekleyen_talep` alanı.
- Produces (Task 7 tüketir):

```ts
// api.ts
export interface AdminSubscriptionRequestRow {
  id: string; organizationId: string; organizationName: string;
  type: 'upgrade' | 'extend' | 'downgrade' | 'cancel';
  targetPlanCode: string | null; targetPlanName: string | null;
  note: string | null; status: 'pending' | 'resolved' | 'rejected';
  resolutionNote: string | null; createdAt: string; resolvedAt: string | null;
}
export async function fetchAdminSubscriptionRequests(status: string | null): Promise<AdminSubscriptionRequestRow[]>;
export interface ResolveSubscriptionRequestInput {
  requestId: string; status: 'resolved' | 'rejected'; resolutionNote?: string | null;
}
export async function resolveSubscriptionRequest(input: ResolveSubscriptionRequestInput): Promise<void>;
// platformAdminKeys'e eklenir: requests: (filtre: string) => ['platform-admin', 'requests', filtre] as const
// DashboardStats: talep30g KALKAR → bekleyenTalep: number
```

- [ ] **Step 1: EF** — `platform-admin/index.ts`:
  - `dashboard_stats` eşlemesinde `talep30g: d.talep_30g` → `bekleyenTalep: d.bekleyen_talep`.
  - İki yeni action (update_plan bloğundan sonra, aynı doğrulama disipliniyle):

```ts
    if (action === 'list_requests') {
      const { status } = body;
      if (status !== undefined && status !== null && typeof status !== 'string') {
        return json(400, { error: 'gecersiz_girdi' });
      }
      const { data, error } = await userClient.rpc('admin_list_subscription_requests', {
        p_status: status ?? null,
      });
      if (error) return errorResponse(error);
      const rows = (data as Array<Record<string, unknown>>).map((r) => ({
        id: r.id,
        organizationId: r.organization_id,
        organizationName: r.organization_name,
        type: r.type,
        targetPlanCode: r.target_plan_code,
        targetPlanName: r.target_plan_name,
        note: r.note,
        status: r.status,
        resolutionNote: r.resolution_note,
        createdAt: r.created_at,
        resolvedAt: r.resolved_at,
      }));
      return json(200, { data: rows });
    }

    if (action === 'resolve_request') {
      const { requestId, status, resolutionNote } = body;
      if (
        typeof requestId !== 'string' ||
        typeof status !== 'string' ||
        (resolutionNote !== null && resolutionNote !== undefined && typeof resolutionNote !== 'string')
      ) {
        return json(400, { error: 'gecersiz_girdi' });
      }
      const { error } = await userClient.rpc('admin_resolve_subscription_request', {
        p_request_id: requestId,
        p_status: status,
        p_resolution_note: resolutionNote ?? null,
      });
      if (error) return errorResponse(error);
      return json(200, { ok: true });
    }
```

- [ ] **Step 2: api.ts** — Interfaces bloğundaki tipler/fonksiyonlar; EF çağrıları
  mevcut kalıpla (`supabase.functions.invoke('platform-admin', { body: { action: 'list_requests', status } })`
  + `edgeErrorCode`). `DashboardStats.talep30g` → `bekleyenTalep` (tip + tüketiciler).
- [ ] **Step 3: messages.ts** —
  - `dashboard.stat.talep30g` → `bekleyenTalep: 'Bekleyen Talep'`; `talepIpucu` SİLİNİR
    (artık gerçek kuyruk — spec §4 md.5).
  - `yukseltmeRozeti: 'Yükseltme talebi var'` → `'Bekleyen talebi var'` (genel talep).
  - `kabuk.talepler: 'Talepler'` (Task 7 nav'ı).
  - `detay.islemGecmisi.aksiyonEtiketi`'ne iki satır:
    `'subscription_request.created': 'Abonelik talebi geldi'`,
    `'subscription_request.resolved': 'Abonelik talebi sonuçlandırıldı'`.
  - `talepler` sözlüğü (Task 7 ekranı — burada eklenir ki Task 7 salt ekran olsun):

```ts
  talepler: {
    baslik: 'Talepler',
    filtre: {
      pending: 'Bekleyen',
      resolved: 'Sonuçlanan',
      rejected: 'Reddedilen',
      tumu: 'Tümü',
    },
    kolonlar: {
      okul: 'Okul',
      tur: 'Tür',
      hedefPaket: 'Hedef Paket',
      not: 'Okul Notu',
      tarih: 'Tarih',
      durum: 'Durum',
      islemler: 'İşlemler',
    },
    turEtiketi: {
      upgrade: 'Yükseltme',
      extend: 'Süre Uzatma',
      downgrade: 'Düşürme',
      cancel: 'İptal',
    },
    durumEtiketi: {
      pending: 'Bekliyor',
      resolved: 'Sonuçlandı',
      rejected: 'Reddedildi',
    },
    islem: {
      uygula: 'Uygula',
      uzat: 'Uzat',
      sonuclandir: 'Sonuçlandır',
      reddet: 'Reddet',
    },
    sonucDialog: {
      sonuclandirBaslik: 'Talebi sonuçlandır',
      reddetBaslik: 'Talebi reddet',
      aciklama: (okul: string) => `Yanıt notu ${okul} okuluna abonelik sayfasında görünür.`,
      notEtiket: 'Yanıt notu',
      notEtiketOpsiyonel: 'Yanıt notu (opsiyonel)',
      sonuclandirOnay: 'Sonuçlandır',
      reddetOnay: 'Reddet',
      basariliSonuclandi: 'Talep sonuçlandırıldı.',
      basariliReddedildi: 'Talep reddedildi.',
    },
    uygulamaSonrasi: 'İşlem tamamlandı — şimdi talebi sonuçlandır.',
    notYok: '—',
    bos: {
      pending: 'Bekleyen talep yok.',
      genel: 'Bu filtrede talep yok.',
    },
    hata: {
      baslik: 'Talepler yüklenemedi',
      aciklama: 'Bağlantıda bir sorun oldu.',
      tekrarDene: 'Tekrar dene',
    },
    kartaGit: 'Talepleri gör',
  },
```

- [ ] **Step 4: Dashboard kartı** — `routes/admin/index.tsx`: `talep30g` Stat'ı:

```tsx
            <Stat
              label={M.stat.bekleyenTalep}
              value={statsQuery.data.bekleyenTalep}
              tone={statsQuery.data.bekleyenTalep > 0 ? 'warning' : 'default'}
            />
```

  (`hint`/`talepIpucu` kalkar; `/admin/requests` bağlantısı Task 7'de eklenir —
  ölü link yasağı: rota henüz yok.)
- [ ] **Step 5: Test uyumu** — `admin-dashboard.test.tsx`: mock `talep30g: 2` →
  `bekleyenTalep: 2`; kart etiketi/ipucu iddiaları yeni metne. Organizations rozet
  metni iddiası varsa (`tests/routes/` altında grep `Yükseltme talebi var`) yeni
  metne güncelle.
- [ ] **Step 6: Koş** — `npm run test -- --run`, `npm run lint`, `npm run build`.
  EF için ayrıca `npx supabase functions serve platform-admin` gerektirmez — EF
  değişikliği Task 8'in canlı turunda doğrulanır.
- [ ] **Step 7: Commit**

```bash
git add supabase/functions/platform-admin/index.ts apps/web/src/features/platform-admin/api.ts apps/web/src/features/platform-admin/messages.ts apps/web/src/routes/admin/index.tsx apps/web/tests/routes/admin-dashboard.test.tsx
git commit -m "feat(talep): platform-admin EF list/resolve action'lari + bekleyen talep sayaci (G36)"
```

---

### Task 7: `/admin/requests` kuyruk ekranı + uygula-ve-sonuçlandır akışı

**Files:**
- Create: `apps/web/src/routes/admin/requests.tsx`
- Create: `apps/web/src/features/platform-admin/components/talep-sonuc-dialog.tsx`
- Modify: `apps/web/src/features/platform-admin/components/manage-org-dialogs.tsx`
  (ChangePlanDialog `initialPlanCode` + iki diyaloğa `onSuccess`)
- Modify: `apps/web/src/components/layout/admin-shell.tsx` (nav 4. öğe)
- Modify: `apps/web/src/routes/router.tsx` (lazy import + rota)
- Modify: `apps/web/src/routes/admin/index.tsx` (bekleyen-talep kartına `action` linki)
- Test: `apps/web/tests/routes/admin-requests.test.tsx` (yeni),
  `apps/web/tests/components/admin-shell.test.tsx` (nav uyumu),
  `apps/web/tests/routes/admin-dashboard.test.tsx` (link iddiası)

**Interfaces:**
- Consumes: Task 6'nın `fetchAdminSubscriptionRequests` / `resolveSubscriptionRequest` /
  `platformAdminKeys.requests(filtre)` / `PLATFORM_ADMIN_METIN.talepler`;
  `fetchAdminOrganizations` (diyalog target adaptörü — dashboard'daki AYNI kalıp);
  `ExtendSubscriptionDialog` / `ChangePlanDialog`.
- Produces: rota `/admin/requests`; diyalog genişletmeleri:
  `ChangePlanDialog: TargetDialogProps & { initialPlanCode?: string | null; onSuccess?: () => void }`,
  `ExtendSubscriptionDialog: TargetDialogProps & { onSuccess?: () => void }` —
  mevcut kullanımlar (prop vermeyen) DAVRANIŞ DEĞİŞMEDEN çalışır.

- [ ] **Step 1: Diyalog genişletmeleri** — `manage-org-dialogs.tsx`:
  - `ExtendSubscriptionDialog({ target, onOpenChange, onSuccess })`: mutation
    onSuccess'inde `sifirla()` sonrasına `onSuccess?.();` eklenir. Başka değişiklik yok.
  - `ChangePlanDialog({ target, onOpenChange, initialPlanCode, onSuccess })`:
    - `const etkinPlanCode = planCode ?? initialPlanCode ?? undefined;` — Select
      `value={etkinPlanCode}`, Kaydet `disabled={!etkinPlanCode || !periodEnd}`,
      mutationFn `planCode: etkinPlanCode as string`. (State başlatma yerine türetme —
      target değişse de doğru; kapanışta `sifirla` planCode'u undefined'a döndürür,
      bir SONRAKİ açılış yeni initialPlanCode'u alır.)
    - mutation onSuccess'ine `onSuccess?.();`.
- [ ] **Step 2: TalepSonucDialog** — `talep-sonuc-dialog.tsx`:
  - Props: `{ request: AdminSubscriptionRequestRow | null; mode: 'resolved' | 'rejected'; onOpenChange: (open: boolean) => void }`
  - Dialog (manage-org-dialogs kalıbı): başlık mode'a göre
    `sonucDialog.sonuclandirBaslik/reddetBaslik`; açıklama `sonucDialog.aciklama(request.organizationName)`;
    `Textarea` (`maxLength={500}`) etiketi mode==='rejected' ? `notEtiket` : `notEtiketOpsiyonel`.
  - Kaydet disabled: `mode === 'rejected' && !not.trim()` (reddet notu ZORUNLU — okula
    gerekçesiz ret gösterilmez; sonuçlandırmada opsiyonel).
  - mutation: `resolveSubscriptionRequest({ requestId: request.id, status: mode, resolutionNote: not.trim() || null })`;
    onSuccess: toast (mode'a göre `basariliSonuclandi/basariliReddedildi`) +
    `platformAdminKeys.root()` invalidate + sıfırla/kapat; onError `mapPlatformAdminError`.
- [ ] **Step 3: Ekran** — `routes/admin/requests.tsx`:
  - Sorgular: `requestsQuery = useQuery({ queryKey: platformAdminKeys.requests(filtre), queryFn: () => fetchAdminSubscriptionRequests(filtre === 'tumu' ? null : filtre) })`
    + `listQuery` (fetchAdminOrganizations — diyalog target adaptörü).
  - Filtre state: `useState<'pending' | 'resolved' | 'rejected' | 'tumu'>('pending')` —
    Radix `Tabs` controlled (`value={filtre}` / `onValueChange`), TabsList 4 trigger
    (`talepler.filtre.*`), içerik TEK tablo (TabsContent yerine listenin kendisi —
    Tabs yalnız filtre segmenti olarak kullanılır).
  - 4 durum: isPending → Skeleton satırları; isError → EmptyState + Tekrar dene;
    boş → `talepler.bos.pending` (filtre pending) / `talepler.bos.genel`; içerik →
    Card tablo (organizations/index.tsx tablo kalıbı AYNEN: thead sınıfları,
    border-natural-border-subtle, bg-natural-cream).
  - Satır kolonları: okul adı (`Link to={'/admin/organizations/' + r.organizationId}`) ·
    tür (kimlik etiketi — accent pill, Badge DEĞİL:
    `<span className="rounded-full bg-accent-purple-bg px-2.5 py-0.5 text-caption font-semibold text-accent-purple">{talepler.turEtiketi[r.type]}</span>`) ·
    hedef paket (`r.targetPlanName ?? talepler.notYok`) · okul notu (`r.note ?? talepler.notYok`) ·
    tarih (`formatAbonelikBitisi(r.createdAt)`) · durum Badge
    (`pending: 'warning', resolved: 'success', rejected: 'danger'`) · işlemler.
  - İşlemler (YALNIZ `status==='pending'` satırlarda; hepsi `variant="secondary" size="sm"`):
    - `upgrade`/`downgrade` → `talepler.islem.uygula` → `ChangePlanDialog`
      (`target`: listQuery'den org satırı; `initialPlanCode={r.targetPlanCode}`;
      `onSuccess: () => setSonuc({ request: r, mode: 'resolved' })` — spec'in
      "işlem başarısında sonuçlandırma diyaloğu OTOMATİK açılır" akışı; toast olarak
      ayrıca `toast.info(talepler.uygulamaSonrasi)` GEREKMEZ, diyalog açılması yeterli).
    - `extend` → `talepler.islem.uzat` → `ExtendSubscriptionDialog` (aynı onSuccess zinciri).
    - `cancel` → işlem düğmesi YOK (elle yönetilir — spec).
    - Her pending satırda ayrıca `sonuclandir` (sonuç diyaloğu mode='resolved') ve
      `reddet` (mode='rejected').
    - Uygula/Uzat düğmeleri `disabled={listQuery.isError || !orgSatiri}` (dashboard'daki
      ölü-buton dersi — G35 Görev 6 düzeltmesi AYNEN).
  - İki işlem = iki ayrı audit satırı (plan_changed/extended + request.resolved) —
    ekran ek bir şey yapmaz, doğal sonuç.
- [ ] **Step 4: Nav + rota + dashboard linki**
  - `admin-shell.tsx` NAV_OGELERI sonuna: `{ to: '/admin/requests', label: PLATFORM_ADMIN_METIN.kabuk.talepler, icon: Inbox }`
    (lucide `Inbox` import'u eklenir).
  - `router.tsx`: `const AdminRequestsPage = lazy(() => import('./admin/requests'));`
    + `/admin/plans` satırından sonra `{ path: '/admin/requests', element: suspended(<AdminRequestsPage />) }`.
  - `routes/admin/index.tsx` bekleyen-talep Stat'ına `action` yuvası (Stat'ın G28
    action prop'u — kartı Link'le sarmadan):

```tsx
              action={
                <Link
                  to="/admin/requests"
                  className="text-caption font-semibold text-natural-accent hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-natural-accent"
                >
                  {PLATFORM_ADMIN_METIN.talepler.kartaGit}
                </Link>
              }
```

- [ ] **Step 5: Testler**
  - `admin-requests.test.tsx` (yeni; admin-dashboard.test.tsx'in mock kalıbı):
    (1) pending fikstürü render — okul adı link + tür etiketi + durum Badge;
    (2) filtre 'Tümü'ye geçince fetch `null` statüyle çağrılır;
    (3) upgrade satırında Uygula → ChangePlanDialog açılır ve paket Select'i hedef
    paketle önseçili; (4) changePlan mutation'ı başarılı olunca sonuç diyaloğu açılır;
    Kaydet → resolveSubscriptionRequest `{ requestId, status: 'resolved', ... }`;
    (5) Reddet diyaloğunda not boşken onay disabled, dolunca `status: 'rejected'` +
    not ile çağrı; (6) hata durumu EmptyState + Tekrar dene; (7) boş pending listesi
    `bos.pending` metni; (8) cancel satırında Uygula/Uzat YOK, Sonuçlandır/Reddet VAR.
  - `admin-shell.test.tsx`: nav öğe listesi iddiasına 'Talepler' eklenir.
  - `admin-dashboard.test.tsx`: 'Talepleri gör' linkinin `/admin/requests`'e işaret
    ettiği iddiası.
- [ ] **Step 6: Koş** — `npm run test -- --run`, `npm run lint`, `npm run build`,
  `npm run check:bundle` (entry bütçe 260 — AdminShell/requests lazy, giriş paketine
  sızmamalı).
- [ ] **Step 7: Commit**

```bash
git add apps/web/src/routes/admin/requests.tsx apps/web/src/features/platform-admin/components apps/web/src/components/layout/admin-shell.tsx apps/web/src/routes/router.tsx apps/web/src/routes/admin/index.tsx apps/web/tests
git commit -m "feat(talep): /admin/requests kuyrugu + uygula-ve-sonuclandir akisi (G36)"
```

---

### Task 8: Dokümantasyon + tam koşu (kapanış)

**Files:**
- Modify: `teknik-mimari.md` (§5.1, §6.2, §7.2c, §11.1 #23)
- Create: `docs/audit/36-talep-merkezi.md` (kapanış raporu iskeleti — canlı tur bulguları orkestratör turundan sonra doldurulur)

**Interfaces:** — (yalnız doküman; kod yok)

- [ ] **Step 1: teknik-mimari revizyonu** — ilgili bölümleri OKU, sonra:
  - §5.1 (DEFINER RPC listesi): `request_subscription_upgrade` satırı "EMEKLİ
    (G36, 20260828140000)" notuyla işaretlenir; `create_subscription_request`,
    `admin_list_subscription_requests`, `admin_resolve_subscription_request` eklenir
    (bayrak-kapılı sayısı 10→12).
  - §6.2 (abonelik süreci): "yükseltme talebi audit satırından ibarettir" anlatımı →
    `subscription_requests` yaşam döngüsü (pending→resolved/rejected, org başına tek
    pending, yanıt notu okula görünür).
  - §7.2c (audit kataloğu): `subscription_request.created` + `subscription_request.resolved`
    listeye; `subscription.upgrade_requested` "tarihî — üreticisi emekli" notu.
  - §11.1 #23: talep merkezi alt maddesi (#23d): `/admin/requests` + dashboard
    "Bekleyen Talep" + rozetin gerçek pending kaynağı.
- [ ] **Step 2: Kapanış raporu iskeleti** — `docs/audit/36-talep-merkezi.md`:
  kapsam özeti, görev/commit listesi, test sayıları, "İki-tema canlı tur" bölümü
  (orkestratör doldurur), kapsam-dışı liste (spec §8 AYNEN).
- [ ] **Step 3: Tam koşu** — repo kökünde `npx supabase db reset; npx supabase test db`;
  `apps/web` içinde `npm run test -- --run`, `npm run lint`, `npm run build`,
  `npm run check:bundle`. Sayıları rapora işle.
- [ ] **Step 4: Commit**

```bash
git add teknik-mimari.md docs/audit/36-talep-merkezi.md
git commit -m "docs(talep): teknik-mimari G36 revizyonu + kapanis raporu iskeleti (G36)"
```

**Plan-dışı kapanış ölçütleri (orkestratör yürütür, görev değil):**
- İki-tema canlı tur (Playwright): `/settings/subscription` (talep oluştur → pending →
  panelde çöz → yanıt okulda görünür), `/admin/requests` (4 filtre + uygula-ve-sonuçlandır +
  reddet), dashboard "Bekleyen Talep" kartı + rozet, detay Askıya Al/Aktif Et —
  açık/koyu ekran görüntüleri rapora.
- EF dumanı: `list_requests` + `resolve_request` action'larına yetkili canlı çağrı
  (G35 duman kalıbı — docs/audit/35-platform-panel-duman.md).
- Push YOK — AP2 kapanışında toplu push kararı kullanıcıya sorulur.
