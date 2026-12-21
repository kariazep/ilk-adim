# Aşama 6 — Onboarding Sihirbazı + Okul Ayarları + Profil Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** teknik-mimari.md §14 Hafta-6 — okul kurulum sihirbazı (`/onboarding`, tek Edge Function/tek transaction), okul ayarları (`/settings/organization`, logo dahil), profil (`/settings/profile`); kabul ölçütü: "Sıfırdan okul açılıyor, trial başlıyor."

**Architecture:** Kuruluşun iş kuralı `create_organization_with_setup` SECURITY DEFINER SQL fonksiyonunda (tek transaction: organizations + organization_members(owner) + subscriptions(trial 14 gün) + classes + invitations; pgTAP'lı — accept_invitation kalıbının aynısı); `create-organization` Edge Function ince JWT-doğrulayan katman. Ayarlar/profil tek-tablo RLS'li yazmalar → §3.1 gereği doğrudan client→PostgREST. Logo: `org-logos` public bucket (migration'la) + storage policy'leri; yükleme YALNIZ ayarlar ekranında (onboarding'de org id henüz yokken storage yolu kurulamaz — §11.2 #5'e revizyon notu düşülür).

**Tech Stack:** Aşama 5 temeli (supabase-js, TanStack Query, RHF+zod, tasarım sistemi) — YENİ bağımlılık YOK.

## Global Constraints

- TypeScript `strict`; `any` YASAK. Ham hex/px/`dark:`/ham renk ailesi/`bg-white` YASAK (design-guard). Ekranda ham `<button>`/`<input>` YOK. `components/ui/` Supabase/Query/feature import ETMEZ.
- Metinler feature `messages.ts`'te (JSX'e gömülmez); Türkçe; tarih `dd.MM.yyyy`.
- Form standardı (§10.4): RHF + zod (`packages/shared`), submit loading+disabled, başarıda toast, hata Türkçe.
- Dört durum (§10.3) her ekranda; `/settings/organization` için YETKİSİZ durumu zorunlu (teacher/parent → "Bu sayfayı görme yetkin yok" — beyaz ekran değil).
- Trial: `plan_code='trial'`, `status='trialing'`, `current_period_end = now() + interval '14 days'` (§5.3/§6.1 — 14 gün).
- Sihirbaz yazması TEK transaction (§11.2 #5) — SQL fonksiyonu; yarıda kalırsa okulsuz kullanıcı/ownersız okul OLUŞMAZ.
- Storage (§8.5): `org-logos` PUBLIC bucket; yol `{organization_id}/...`; yazma yalnız o org'un owner/admin'i. Çocuk fotoğrafı bucket'larına DOKUNULMAZ.
- `service_role` yalnız EF'de; frontend'e sızmaz. `.env`'e dokunulmaz.
- Query key'ler: org'lu veriler `['org', orgId, ...]` (§10.2); profil `['user', userId, 'profile']` (mevcut `use-profile.ts` anahtarı — invalidation Topbar'ı günceller).
- Migration kendi grant bloğunu taşır (§7); throws_ok 4-argümanlı; pgTAP `supabase/tests/database/07_*.sql`.
- Commit: Türkçe Conventional + `Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>`. PUSH YOK (aşama kapanışına dek).
- Komutlar: `apps/web` içinde `npm run typecheck && npm run lint && npm test`; kökte `export PATH="/c/Users/omrko/AppData/Local/Programs/DockerDesktop/resources/bin:$PATH"` + `npx supabase db reset` / `npx supabase test db`. Baseline: **300 vitest + 68 pgTAP** yeşil kalmalı.
- Rol Türkçe karşılıkları AUTH_METIN.invite.rolEtiketi ile tutarlı (Öğretmen).

## Dosya Yapısı (eklenen/değişen)

```
supabase/migrations/20260729100000_onboarding.sql       # YENİ — SQL fn + bucket + storage policy + grant
supabase/tests/database/07_onboarding.sql               # YENİ — pgTAP
supabase/functions/create-organization/index.ts         # YENİ — ince EF (JWT zorunlu)
packages/shared/src/onboarding.ts                       # YENİ — zod: okul/sınıf/davet adımları
packages/shared/src/settings.ts                         # YENİ — zod: org ayarları + profil
apps/web/src/features/onboarding/api.ts                 # YENİ — createOrganization (EF invoke)
apps/web/src/features/onboarding/messages.ts            # YENİ
apps/web/src/features/onboarding/components/*.tsx       # YENİ — adım formları + stepper + özet
apps/web/src/features/settings/api.ts                   # YENİ — org get/update + logo upload + profil update
apps/web/src/features/settings/messages.ts              # YENİ
apps/web/src/routes/onboarding.tsx                      # YENİ — /onboarding (RequireAuth altında, RequireOrg DIŞINDA)
apps/web/src/routes/settings/organization.tsx           # YENİ — /settings/organization
apps/web/src/routes/settings/profile.tsx                # YENİ — /settings/profile
apps/web/src/routes/router.tsx                          # DEĞİŞİR — yeni rotalar
apps/web/src/routes/no-organization.tsx                 # DEĞİŞİR — "Okulunu Kur" birincil aksiyonu
apps/web/src/components/layout/sidebar.tsx              # DEĞİŞİR — Ayarlar aktif (end=false)
apps/web/src/components/layout/topbar.tsx               # DEĞİŞİR — Profil menü öğesi gerçek link
teknik-mimari.md                                        # DEĞİŞİR — §11.2 #5 logo revizyon notu (kontrolör)
```

---

### Görev 1: Migration — create_organization_with_setup + org-logos bucket + pgTAP

**Files:**
- Create: `supabase/migrations/20260729100000_onboarding.sql`
- Test: `supabase/tests/database/07_onboarding.sql`

**Interfaces (Produces):**
- RPC `public.create_organization_with_setup(p jsonb) returns jsonb`. Girdi sözleşmesi:

```json
{
  "name": "Güneş Anaokulu",            // zorunlu, trim sonrası ≥3
  "city": "İstanbul",                   // zorunlu
  "phone": "0212...",                   // opsiyonel
  "address": "...",                     // opsiyonel
  "academic_year": "2026-2027",         // zorunlu (sınıf açılacaksa)
  "classes": [ { "name": "Papatya", "age_group": "3-4 yaş", "capacity": 15 } ],   // 0..n
  "invitations": [ { "email": "ogr@okul.com" } ]                                   // 0..n, hepsi teacher
}
```

- Dönüş: `{ "organization_id": uuid, "slug": text, "invitations": [ { "email": text, "token": text } ] }`.
- Hatalar (makine-okunur, P0001): `yetkisiz` (auth.uid() yok) · `gecersiz_girdi` (ad/şehir eksik ya da sınıf var ama academic_year yok).
- Davranış: slug Türkçe karakter transliterasyonu + `lower` + tire; çakışmada `-2`, `-3`… soneki. Üyelik `owner/active`; abonelik `trial/trialing/now()+14 gün`; davet token'ı `replace(gen_random_uuid()::text,'-','')`, `expires_at now()+7 gün`, `role 'teacher'`, `invited_by` = çağıran. Aynı e-posta davetlerde tekrarlanırsa tekilleştirilir (ilki kalır).
- `org-logos` bucket'ı (public) + storage.objects policy'leri: SELECT herkese (public bucket); INSERT/UPDATE/DELETE yalnız yolun ilk klasörü (`(storage.foldername(name))[1]`) kullanıcının owner/admin olduğu org id'si ise.

- [ ] **Step 1: pgTAP testini yaz** — `supabase/tests/database/07_onboarding.sql`:

```sql
begin;
create extension if not exists pgtap with schema extensions;
select plan(15);

-- ── Kurulum ─────────────────────────────────────────────────────────
insert into auth.users (instance_id, id, aud, role, email) values
  ('00000000-0000-0000-0000-000000000000','aaaaaaa7-0000-0000-0000-000000000001','authenticated','authenticated','kurucu@test.local');

-- ── Yapı ────────────────────────────────────────────────────────────
select has_function('public','create_organization_with_setup', array['jsonb'], 'create_organization_with_setup var');
select results_eq($$select count(*)::int from storage.buckets where id='org-logos' and public$$,
  array[1], 'org-logos public bucket var');
select results_eq(
  $$select count(*)::int from pg_policies where schemaname='storage' and tablename='objects' and policyname like 'org_logos_%'$$,
  array[4], 'org-logos için 4 storage policy var (select/insert/update/delete)');

-- ── Anon reddedilir ─────────────────────────────────────────────────
set local role anon;
select throws_ok(
  $$select public.create_organization_with_setup('{"name":"X Okulu","city":"İzmir"}'::jsonb)$$,
  'P0001', 'yetkisiz', 'anon okul kuramaz');

-- ── Geçersiz girdi ──────────────────────────────────────────────────
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"aaaaaaa7-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.create_organization_with_setup('{"name":"  ","city":"İzmir"}'::jsonb)$$,
  'P0001', 'gecersiz_girdi', 'boş ad reddedilir');
select throws_ok(
  $$select public.create_organization_with_setup('{"name":"X Okulu","city":"İzmir","classes":[{"name":"A"}]}'::jsonb)$$,
  'P0001', 'gecersiz_girdi', 'sınıf var ama academic_year yok → reddedilir');

-- ── Tam kurulum: org + owner + trial + sınıf + davet ────────────────
create temporary table sonuc as
select public.create_organization_with_setup(
  '{"name":"Güneş Anaokulu","city":"İstanbul","phone":"0212 111 22 33","academic_year":"2026-2027",
    "classes":[{"name":"Papatya","age_group":"3-4 yaş","capacity":15},{"name":"Arı"}],
    "invitations":[{"email":"ogr1@test.local"},{"email":"OGR1@test.local"},{"email":"ogr2@test.local"}]}'::jsonb
) as r;

select results_eq($$select (r->>'slug') from sonuc$$, array['gunes-anaokulu'::text], 'slug transliterasyonlu üretildi');
select results_eq(
  $$select role || '|' || status from organization_members
    where organization_id = (select (r->>'organization_id')::uuid from sonuc)
      and user_id='aaaaaaa7-0000-0000-0000-000000000001'$$,
  array['owner|active'::text], 'çağıran owner/active üye oldu');
select results_eq(
  $$select plan_code || '|' || status from subscriptions
    where organization_id = (select (r->>'organization_id')::uuid from sonuc)$$,
  array['trial|trialing'::text], 'trial aboneliği açıldı');
select ok(
  (select current_period_end between now() + interval '13 days' and now() + interval '15 days'
   from subscriptions where organization_id = (select (r->>'organization_id')::uuid from sonuc)),
  'trial bitişi ~14 gün sonra');
select results_eq(
  $$select count(*)::int from classes
    where organization_id = (select (r->>'organization_id')::uuid from sonuc) and academic_year='2026-2027'$$,
  array[2], '2 sınıf açıldı (academic_year ortak)');
select results_eq(
  $$select count(*)::int from invitations
    where organization_id = (select (r->>'organization_id')::uuid from sonuc) and role='teacher'$$,
  array[2], 'davetler teacher rollü ve e-posta TEKİL (3 girdi → 2 davet)');
select results_eq(
  $$select jsonb_array_length(r->'invitations') from sonuc$$,
  array[2], 'dönüşte 2 davet token''ı var');

-- ── Slug çakışması: ikinci "Güneş Anaokulu" -2 soneki alır ──────────
select results_eq(
  $$select public.create_organization_with_setup('{"name":"Güneş Anaokulu","city":"Ankara"}'::jsonb)->>'slug'$$,
  array['gunes-anaokulu-2'::text], 'slug çakışmasında -2 soneki');

-- ── Davet token'ı accept_invitation ile uyumlu (uçtan uca) ──────────
select isnt_empty(
  $$select 1 from invitations i
    where i.token = (select (r->'invitations'->0->>'token') from sonuc)
      and i.expires_at > now() and i.accepted_at is null$$,
  'üretilen token davet tablosunda geçerli durumda');

select * from finish();
rollback;
```

- [ ] **Step 2: Düştüğünü gör** — `npx supabase test db` (01-06 yeşil kalır, 07 kırmızı).

- [ ] **Step 3: Migration'ı yaz** — `supabase/migrations/20260729100000_onboarding.sql`:

```sql
-- Okul kurulum sihirbazı (teknik-mimari.md §11.2 #5): TEK transaction —
-- org + owner üyeliği + trial aboneliği + ilk sınıflar + öğretmen davetleri.
-- İş kuralı burada (pgTAP'lı); create-organization EF'i ince katman.

-- Türkçe karakterleri sadeleştirip URL-güvenli slug üretir; çakışmada -2, -3…
create or replace function public.generate_org_slug(p_name text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_base text;
  v_slug text;
  v_i int := 1;
begin
  v_base := lower(translate(trim(p_name),
    'çÇğĞıİöÖşŞüÜâÂîÎûÛ',
    'cCgGiIoOsSuUaAiIuU'));
  v_base := regexp_replace(v_base, '[^a-z0-9]+', '-', 'g');
  v_base := trim(both '-' from v_base);
  if v_base = '' then v_base := 'okul'; end if;
  v_slug := v_base;
  while exists (select 1 from organizations where slug = v_slug) loop
    v_i := v_i + 1;
    v_slug := v_base || '-' || v_i;
  end loop;
  return v_slug;
end;
$$;

create or replace function public.create_organization_with_setup(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_name text := trim(coalesce(p->>'name', ''));
  v_city text := trim(coalesce(p->>'city', ''));
  v_year text := trim(coalesce(p->>'academic_year', ''));
  v_org_id uuid;
  v_slug text;
  v_cls jsonb;
  v_inv jsonb;
  v_email text;
  v_token text;
  v_out_inv jsonb := '[]'::jsonb;
  v_seen_emails text[] := '{}';
begin
  if v_user is null then
    raise exception 'yetkisiz';
  end if;
  if length(v_name) < 3 or v_city = '' then
    raise exception 'gecersiz_girdi';
  end if;
  if jsonb_array_length(coalesce(p->'classes', '[]'::jsonb)) > 0 and v_year = '' then
    raise exception 'gecersiz_girdi';
  end if;

  v_slug := public.generate_org_slug(v_name);

  insert into organizations (name, slug, city, phone, address)
  values (v_name, v_slug, v_city, nullif(trim(coalesce(p->>'phone','')), ''), nullif(trim(coalesce(p->>'address','')), ''))
  returning id into v_org_id;

  insert into organization_members (organization_id, user_id, role, status)
  values (v_org_id, v_user, 'owner', 'active');

  -- §5.3/§6.1 — 14 gün deneme, tüm özellikler
  insert into subscriptions (organization_id, plan_code, status, current_period_end)
  values (v_org_id, 'trial', 'trialing', now() + interval '14 days');

  for v_cls in select * from jsonb_array_elements(coalesce(p->'classes', '[]'::jsonb)) loop
    if trim(coalesce(v_cls->>'name','')) = '' then
      raise exception 'gecersiz_girdi';
    end if;
    insert into classes (organization_id, name, age_group, capacity, academic_year)
    values (
      v_org_id,
      trim(v_cls->>'name'),
      nullif(trim(coalesce(v_cls->>'age_group','')), ''),
      nullif(v_cls->>'capacity','')::int,
      v_year
    );
  end loop;

  for v_inv in select * from jsonb_array_elements(coalesce(p->'invitations', '[]'::jsonb)) loop
    v_email := lower(trim(coalesce(v_inv->>'email','')));
    if v_email = '' or v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
      raise exception 'gecersiz_girdi';
    end if;
    if v_email = any(v_seen_emails) then
      continue; -- aynı e-posta tekilleştirilir
    end if;
    v_seen_emails := v_seen_emails || v_email;
    v_token := replace(gen_random_uuid()::text, '-', '');
    insert into invitations (organization_id, email, role, token, invited_by, expires_at)
    values (v_org_id, v_email, 'teacher', v_token, v_user, now() + interval '7 days');
    v_out_inv := v_out_inv || jsonb_build_object('email', v_email, 'token', v_token);
  end loop;

  return jsonb_build_object('organization_id', v_org_id, 'slug', v_slug, 'invitations', v_out_inv);
end;
$$;

-- ═══════════════════════════════════════════════════════════════════
-- org-logos bucket'ı (§8.5 — TEK public bucket) + storage policy'leri.
-- Yol sözleşmesi: {organization_id}/... ; yazma yalnız o org'un owner/admin'i.
-- ═══════════════════════════════════════════════════════════════════
insert into storage.buckets (id, name, public)
values ('org-logos', 'org-logos', true)
on conflict (id) do nothing;

create policy "org_logos_select" on storage.objects
  for select using ( bucket_id = 'org-logos' );
create policy "org_logos_insert" on storage.objects
  for insert with check (
    bucket_id = 'org-logos'
    and (storage.foldername(name))[1]::uuid in (select public.current_org_ids())
    and public.current_role((storage.foldername(name))[1]::uuid) in ('owner','admin')
  );
create policy "org_logos_update" on storage.objects
  for update using (
    bucket_id = 'org-logos'
    and (storage.foldername(name))[1]::uuid in (select public.current_org_ids())
    and public.current_role((storage.foldername(name))[1]::uuid) in ('owner','admin')
  );
create policy "org_logos_delete" on storage.objects
  for delete using (
    bucket_id = 'org-logos'
    and (storage.foldername(name))[1]::uuid in (select public.current_org_ids())
    and public.current_role((storage.foldername(name))[1]::uuid) in ('owner','admin')
  );

-- ═══════════════════════════════════════════════════════════════════
-- Yetkiler (§7 kuralı)
-- ═══════════════════════════════════════════════════════════════════
revoke execute on function public.generate_org_slug(text) from public, anon, authenticated;
grant execute on function public.generate_org_slug(text) to service_role;

revoke execute on function public.create_organization_with_setup(jsonb) from public;
grant execute on function public.create_organization_with_setup(jsonb) to anon, authenticated, service_role;
-- NOT: anon'a EXECUTE, accept_invitation emsalidir — fonksiyon-içi auth.uid()
-- null kontrolü tekil 'yetkisiz' hatası verir (42501 yerine iş-kuralı hatası).
```

(NOT: `generate_org_slug` SECURITY DEFINER'dır çünkü `create_organization_with_setup` içinden slug ararken `organizations` tablosunu RLS'siz görmelidir; doğrudan client erişimi kapalıdır.)

- [ ] **Step 4: Uygula + tümü yeşil** — `npx supabase db reset && npx supabase test db` (7 dosya, 01-06 regresyonu dahil).
- [ ] **Step 5: Commit** — `feat(onboarding): okul kurulum SQL fonksiyonu + org-logos bucket + pgTAP` (+trailer)

---

### Görev 2: @shared şemaları — onboarding + settings

**Files:**
- Create: `packages/shared/src/onboarding.ts`, `packages/shared/src/settings.ts`
- Test: `apps/web/tests/shared/onboarding.test.ts`

**Interfaces (Produces):**

```ts
// @shared/onboarding
export const organizationStepSchema = z.object({
  name: z.string().trim().min(3, 'Okul adı en az 3 karakter olmalı'),
  city: z.string().trim().min(2, 'Şehir gerekli'),
  phone: z.string().trim().optional(),
  address: z.string().trim().optional(),
});
export const classItemSchema = z.object({
  name: z.string().trim().min(1, 'Sınıf adı gerekli'),
  ageGroup: z.string().trim().optional(),
  capacity: z.coerce.number().int().positive('Kapasite pozitif olmalı').optional(),
});
export const classesStepSchema = z.object({
  academicYear: z.string().regex(/^\d{4}-\d{4}$/, 'Eğitim yılı 2026-2027 biçiminde olmalı'),
  classes: z.array(classItemSchema),
}).refine((v) => v.classes.length === 0 || v.academicYear.length > 0, { path: ['academicYear'], message: 'Eğitim yılı gerekli' });
export const invitationsStepSchema = z.object({
  invitations: z.array(z.object({ email: /* auth.ts'teki e-posta kalıbı: trim+lowercase+z.email Türkçe mesaj */ })),
});
export type OrganizationStepInput / ClassesStepInput / InvitationsStepInput  // z.infer
export function defaultAcademicYear(today: Date): string  // ay ≥ 7 (Ağustos+) → "YYYY-(YYYY+1)", değilse "(YYYY-1)-YYYY"

// @shared/settings
export const organizationSettingsSchema = organizationStepSchema;  // aynı alanlar (yeniden export/türetme)
export const profileSchema = z.object({
  fullName: z.string().trim().min(3, 'Ad Soyad en az 3 karakter olmalı'),
  phone: z.string().trim().optional(),
});
export type OrganizationSettingsInput / ProfileInput
```

**Adımlar (TDD):** test yaz (geçerli/geçersiz örnekler + `defaultAcademicYear(new Date('2026-09-15'))==='2026-2027'` ve `('2026-03-15')==='2025-2026'` + e-posta normalize + capacity coerce) → düş → implement (e-posta kalıbını `auth.ts`'ten kopyalamak yerine `auth.ts`'ten export edilebilir ortak `emailSchema` çıkar — auth.ts'i de güncelle, mevcut testler yeşil kalmalı) → yeşil + tam kapı → commit `feat(onboarding): @shared sihirbaz + ayar şemaları` (+trailer).

---

### Görev 3: Onboarding feature katmanı — api + messages

**Files:**
- Create: `apps/web/src/features/onboarding/api.ts`, `apps/web/src/features/onboarding/messages.ts`
- Test: `apps/web/tests/features/onboarding-api.test.ts`

**Interfaces (Produces):**

```ts
// api.ts
export interface CreatedInvitation { email: string; token: string }
export interface CreateOrganizationResult { organizationId: string; slug: string; invitations: CreatedInvitation[] }
export interface CreateOrganizationPayload {
  organization: OrganizationStepInput;
  academicYear: string;
  classes: ClassItemInput[];
  invitations: { email: string }[];
}
export async function createOrganization(payload: CreateOrganizationPayload): Promise<CreateOrganizationResult>;
// supabase.functions.invoke('create-organization', { body: {...} }) — gövde anahtarları SQL sözleşmesi:
// { name, city, phone, address, academic_year, classes: [{name, age_group, capacity}], invitations: [{email}] }
// Hata: EF { error: '<kod>' } → Error(kod); kodlar: yetkisiz | gecersiz_girdi | bilinmeyen
export function inviteLink(token: string): string;   // `${window.location.origin}/invite/${token}`
```

- `messages.ts`: `ONBOARDING_METIN` — sihirbaz başlık/adım adları ("Okul Bilgileri" / "İlk Sınıflar" / "Öğretmen Davetleri"), alan etiket/description'ları, "Atla", "Geri", "Devam", "Okulu Kur", başarı ekranı ("Okulun hazır! 14 günlük deneme başladı."), davet linki bölümü ("Davet bağlantıları — e-posta gönderimi yakında; şimdilik bağlantıyı kopyalayıp öğretmenine ilet."), kopyalandı toast'ı, hata eşleme `mapOnboardingError(error)`: `gecersiz_girdi` → "Girdiğin bilgileri kontrol et."; `yetkisiz` → oturum mesajı; değilse genel.

**Adımlar (TDD):** invoke gövde eşlemesi (camelCase→snake_case) + hata kodu çıkarımı (invite-api.test kalıbındaki FunctionsHttpError context.json) + inviteLink testleri → düş → implement (hata-kodu çıkarıcıyı `features/auth/api.ts`'teki `inviteErrorCode`'u KOPYALAMADAN ortaklaştır: `features/shared/edge-error.ts` yeni küçük modül; auth/api.ts de ona geçirilir — mevcut testler yeşil kalmalı) → yeşil + tam kapı → commit `feat(onboarding): createOrganization api + metinler + ortak edge-error` (+trailer).

---

### Görev 4: Edge Function — create-organization

**Files:**
- Create: `supabase/functions/create-organization/index.ts`
- Modify: `supabase/config.toml` (bloğa gerek YOK — verify_jwt varsayılan true KALIR; yalnız accept-invite bloğunun altına yorum satırı eklenmez, dosyaya dokunulmaz. Bu satır bilinçli: bu EF yalnız oturumlu çağrılır.)

Kod (accept-invite kalıbı; CORS aynı):

```ts
// Okul kurulumu (teknik-mimari.md §11.2 #5) — iş kuralı
// create_organization_with_setup RPC'sinde (pgTAP'lı); burası ince katman.
// verify_jwt AÇIK (varsayılan): yalnız oturumlu kullanıcı; RPC içindeki
// auth.uid() ikinci emniyet.
import { createClient } from 'npm:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function json(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json(405, { error: 'bilinmeyen' });

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json(400, { error: 'gecersiz_girdi' });
  }

  const authHeader = req.headers.get('Authorization');
  if (!authHeader) return json(401, { error: 'yetkisiz' });

  const userClient = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_ANON_KEY') ?? '',
    { global: { headers: { Authorization: authHeader } } },
  );

  const { data, error } = await userClient.rpc('create_organization_with_setup', { p: body });
  if (error) {
    const known = ['yetkisiz', 'gecersiz_girdi'];
    const code = known.find((k) => error.message.includes(k)) ?? 'bilinmeyen';
    const status = code === 'yetkisiz' ? 401 : code === 'gecersiz_girdi' ? 400 : 500;
    return json(status, { error: code });
  }
  return json(200, {
    organizationId: (data as { organization_id: string }).organization_id,
    slug: (data as { slug: string }).slug,
    invitations: (data as { invitations: unknown[] }).invitations,
  });
});
```

**Adımlar:** EF dosyasını yaz → duman testi: `npx supabase functions serve create-organization` (arka plan) + curl — (1) Authorization'sız POST → 401 yetkisiz; (2) lokal bir test kullanıcısı JWT'siyle geçerli gövde → 200 + organizationId/slug/invitations (JWT: `curl http://127.0.0.1:54321/auth/v1/token?grant_type=password` ile signup/signin — anon key `npx supabase status`tan; süreç sonunda öldür, çıktıyı rapora yapıştır; oluşan test verisini `npx supabase db reset`… ETME — reset yerine service_role ile sil ya da veriyi bırakıp raporda belirt) → tam kapı (vitest etkilenmez ama koş) → commit `feat(onboarding): create-organization Edge Function` (+trailer).

---

### Görev 5: Sihirbaz — adım formları (1: okul, 2: sınıflar)

**Files:**
- Create: `apps/web/src/features/onboarding/components/stepper.tsx` (görsel adım göstergesi: 1-2-3, aria-current="step"), `organization-step.tsx`, `classes-step.tsx`
- Test: `apps/web/tests/features/onboarding-steps.test.tsx`

**Interfaces:**
- Her adım bileşeni kontrollü: `({ defaultValues, onNext(values), onBack? })`; kendi RHF formunu kurar (login.tsx kalıbı), "Devam" submit'i zod'dan geçince `onNext` çağırır.
- `classes-step`: `useFieldArray` ile dinamik sınıf listesi (satır: ad + yaş grubu + kapasite + "Kaldır"); "Sınıf Ekle" butonu; `academicYear` alanı `defaultAcademicYear(new Date())` ile önceden dolu; sınıf 0 iken de geçilebilir (adım atlanabilir değil ama liste boş olabilir).
- Ham `<button>/<input>` YOK — Button/Input/FormField.

**Testler:** (1) okul adımı: boş ad → Türkçe hata, `onNext` çağrılmaz; geçerli → değerlerle çağrılır. (2) sınıf adımı: satır ekle/kaldır çalışır; kapasiteye "abc" → coerce hatası; boş listeyle Devam → `onNext({classes: [], ...})`. (3) stepper: aktif adım `aria-current="step"`.

**Adımlar:** TDD → tam kapı → commit `feat(onboarding): sihirbaz adım formları (okul + sınıflar)` (+trailer).

---

### Görev 6: Sihirbaz — davet adımı + rota + gönderim + başarı ekranı

**Files:**
- Create: `apps/web/src/features/onboarding/components/invitations-step.tsx`, `success-step.tsx`
- Create: `apps/web/src/routes/onboarding.tsx`
- Modify: `apps/web/src/routes/router.tsx` (RequireAuth altında, RequireOrg DIŞINDA: `{ path: '/onboarding', element: <OnboardingPage /> }`)
- Test: `apps/web/tests/routes/onboarding.test.tsx`

**Davranış:**
- `onboarding.tsx`: tam-sayfa (`min-h-dvh bg-natural-surface`, ortalanmış `max-w-2xl` Card) — kendi başlığı + Stepper + adım durum makinesi (`useState<1|2|3|'done'>`), adım verileri state'te birikir; adım 3 "Atla" (davetsiz kur) veya e-posta listesi (`useFieldArray`).
- Gönderim: "Okulu Kur" → `createOrganization(...)` → başarıda: `queryClient.invalidateQueries({ queryKey: membershipKeys.all(userId) })` + `setActiveOrganization(result.organizationId)`… DİKKAT: memberships henüz fetch edilmemişken `setActiveOrganization` bilinmeyen id'yi YOK SAYAR (G5 sözleşmesi) — bu yüzden aktif org seçimi için localStorage anahtarına doğrudan yazmak YASAK değil ama kirli; DOĞRU YOL: başarı ekranında kal, invalidate et; kullanıcı "Panele Git" butonuna basınca `navigate('/', { replace: true })` — RequireOrg yeni üyeliği görür, tek org olduğundan otomatik aktif olur.
- `success-step`: kutlama başlığı + trial metni + davet linkleri listesi (`inviteLink(token)` — her satır: e-posta + tam link `text-caption` + "Kopyala" butonu → `navigator.clipboard.writeText` + toast) + "Panele Git" butonu. Davet yoksa liste bölümü gizli.
- Hata: toast `mapOnboardingError`; buton loading.
- Oturumlu ama ZATEN org'lu kullanıcı `/onboarding`'e girebilir (ikinci okul) — engel yok, bilgi kutusu da yok (YAGNI).

**Testler (api + hooks mock):** (1) üç adım ilerleyip davetsiz kur → `createOrganization` doğru gövdeyle (adım verileri birleşmiş; invitations boş); (2) başarı ekranında davet linki görünür + Kopyala `clipboard.writeText`'i linkle çağırır (navigator.clipboard'u `vi.stubGlobal`/`Object.defineProperty` ile mock'la — jsdom'da yok); (3) `gecersiz_girdi` hatasında Türkçe toast; (4) "Panele Git" → '/' navigasyonu (memory router).

**Adımlar:** TDD → tam kapı → commit `feat(onboarding): sihirbaz akışı + /onboarding rotası + başarı/davet linkleri` (+trailer).

---

### Görev 7: /no-organization → "Okulunu Kur" birincil aksiyonu

**Files:**
- Modify: `apps/web/src/routes/no-organization.tsx`, `apps/web/src/features/auth/messages.ts` (noOrganization sözlüğü: aciklama güncellenir + `okulKur: 'Okulunu Kur'` anahtarı), `apps/web/tests/routes/no-organization.test.tsx`

**Davranış:** EmptyState action'ı artık İKİ buton: birincil "Okulunu Kur" → `navigate('/onboarding')`; ikincil (mevcut) "Çıkış Yap". Açıklama metni güncellenir: "Yeni bir okul kurabilir ya da davet bağlantısıyla bir okula katılabilirsin." Mevcut 3 test korunur; yeni test: buton `/onboarding`'e götürür.

**Adımlar:** TDD → tam kapı → commit `feat(onboarding): /no-organization okul kurma aksiyonu` (+trailer).

---

### Görev 8: Settings feature katmanı + /settings/organization ekranı + Sidebar

**Files:**
- Create: `apps/web/src/features/settings/api.ts`, `apps/web/src/features/settings/messages.ts`
- Create: `apps/web/src/routes/settings/organization.tsx`
- Modify: `apps/web/src/routes/router.tsx` (RequireOrg>AppShell çocuklarına: `/settings/organization`, `/settings/profile` — profile Görev 9'da gerçek, bu görevde rota `<SettingsRouteBekleniyor/>` KOYMA; yalnız organization eklenir, profile rotası Görev 9'da eklenir)
- Modify: `apps/web/src/components/layout/sidebar.tsx` (Ayarlar: `disabled` kaldırılır, `to: '/settings/organization'`; NavLink'te bu öğe için `end` yerine path-önekli aktiflik — `NavItem`'a `end?: boolean` alanı ekle, Ayarlar `end:false`, diğerleri mevcut davranış)
- Test: `apps/web/tests/routes/settings-organization.test.tsx` + `tests/ui/layout.test.tsx` (Sidebar describe güncellemesi: Ayarlar artık gerçek link; onNavigate'in Ayarlar tıklamasında da çağrıldığı)

**Interfaces (Produces — api.ts):**

```ts
export const organizationKeys = {
  detail: (orgId: string) => ['org', orgId, 'organization'] as const,   // §10.2
};
export interface OrganizationDetails { id; name; slug; phone: string|null; address: string|null; city: string|null; logoUrl: string|null }
export async function fetchOrganization(orgId: string): Promise<OrganizationDetails>;   // from('organizations').select('id,name,slug,phone,address,city,logo_url').eq('id', orgId).single()
export async function updateOrganization(orgId: string, input: OrganizationSettingsInput): Promise<void>;  // .update({name,city,phone:input.phone||null,address:...}).eq('id', orgId) — RLS organizations_update (owner/admin)
export async function updateProfile(userId: string, input: ProfileInput): Promise<void>;  // Görev 9 kullanır
```

**Ekran davranışı (`/settings/organization`):**
- PageContainer (title "Okul Ayarları") içinde.
- **Yetkisiz** (§10.3): `usePermission().can('org.settings')` false (teacher/parent) → EmptyState "Bu sayfayı görme yetkin yok" — sorgu ATILMAZ.
- Yükleniyor: form iskeleti (3 satır Skeleton). Hata: mesaj + "Tekrar dene" (refetch).
- Form: name/city/phone/address (`organizationSettingsSchema`), TanStack `useQuery(organizationKeys.detail(orgId))` verisiyle `values`/reset; submit → `useMutation(updateOrganization)` → başarıda toast + `invalidateQueries(organizationKeys.detail)` + `invalidateQueries(membershipKeys.all(userId))` (Topbar'daki okul adı tazelensin).
- Logo bölümü bu görevde YOK (Görev 10).

**Testler:** (1) teacher rolünde yetkisiz durumu + fetch çağrılmaz; (2) owner: mevcut değerler forma gelir; (3) geçerli submit → updateOrganization doğru argümanlarla + toast; (4) boş ad → Türkçe hata, mutation yok; (5) Sidebar: Ayarlar gerçek link + onNavigate tetiklenir (mevcut Sheet testi bozulmadan).

**Adımlar:** TDD → tam kapı → commit `feat(ayarlar): okul ayarları ekranı + Sidebar Ayarlar aktif` (+trailer).

---

### Görev 9: /settings/profile ekranı + Topbar gerçek Profil linki

**Files:**
- Create: `apps/web/src/routes/settings/profile.tsx`
- Modify: `apps/web/src/routes/router.tsx` (`/settings/profile` rotası), `apps/web/src/components/layout/topbar.tsx` (DropdownMenuItem "Profil (Aşama 6'da)" disabled → gerçek: `AUTH_METIN.topbar.profil` = 'Profil', `onSelect={() => navigate('/settings/profile')}`), `apps/web/src/features/auth/messages.ts` (topbar.profilYakinda → profil)
- Test: `apps/web/tests/routes/settings-profile.test.tsx` + `tests/ui/layout.test.tsx` Topbar describe güncellemesi

**Davranış:**
- Tüm roller erişir (yetki kontrolü YOK — kendi profili). Kaynak: `useProfile()` değil — form için `useQuery(['user', userId, 'profile'])` AYNI anahtar (use-profile.ts'teki fetch'i yeniden kullan: `use-profile.ts`'ten `profileKeys` ve fetch fonksiyonunu export et; iki tüketici tek sorgu paylaşır).
- Form: fullName + phone (`profileSchema`); submit → `updateProfile` (`from('profiles').update({full_name, phone: ...||null}).eq('id', userId)` — RLS profiles_update_own) → toast + `invalidateQueries(['user', userId, 'profile'])` → Topbar'daki ad tazelenir.
- Dört durum: yükleniyor iskelet; hata + tekrar dene; (boş durum doğal yok — profil her zaman var, handle_new_user).
- E-posta salt-okunur gösterilir (session.user.email — değiştirme akışı MVP dışı).

**Testler:** (1) mevcut ad forma gelir; (2) geçerli submit → updateProfile + toast; (3) 2 karakter ad → Türkçe hata; (4) Topbar Profil öğesi `/settings/profile`'a götürür (artık disabled DEĞİL).

**Adımlar:** TDD → tam kapı → commit `feat(ayarlar): profil ekranı + Topbar Profil linki` (+trailer).

---

### Görev 10: Logo yükleme (/settings/organization)

**Files:**
- Modify: `apps/web/src/features/settings/api.ts` (+`uploadOrganizationLogo`), `apps/web/src/routes/settings/organization.tsx` (logo bölümü), `apps/web/src/features/settings/messages.ts`
- Test: `apps/web/tests/features/settings-logo.test.ts` (+ekran testi güncellemesi)

**Interfaces:**

```ts
export const LOGO_MAX_BYTES = 2 * 1024 * 1024;  // 2 MB
export const LOGO_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const;
export async function uploadOrganizationLogo(orgId: string, file: File): Promise<string> {
  // doğrulama: tip LOGO_TYPES içinde değilse Error('gecersiz_tip'); boyut aşarsa Error('boyut_asimi')
  // yol: `${orgId}/logo.<uzanti>`; storage.from('org-logos').upload(path, file, { upsert: true })
  // publicUrl: storage.from('org-logos').getPublicUrl(path).data.publicUrl
  // organizations.update({ logo_url: publicUrl + `?v=${Date.now()}` })  → cache-bust; dönen: url
}
```

**Ekran:** logo bölümü — mevcut logo (Avatar `src`, yoksa baş harf fallback) + dosya seçimi (ham `<input type=file>` YASAK değil — ui envanterinde dosya girdisi YOK; görünmez input + Button tetikleyici kalıbı kullan: `<input type="file" className="sr-only" ref>` + `Button onClick={() => ref.current?.click()}`; design-guard ham `<input>`'u ekran kodunda yasaklıyor — İSTİSNA gerekli: bu ekran için `components/ui/file-trigger.tsx` KÜÇÜK ui komponenti yaz (Button + gizli input sarmalayıcı, ui kurallarına uygun — supabase importu YOK) ve onu kullan) → seçimde anında yükle (buton loading) → başarıda toast + org detail invalidate.
- Hata eşleme: `gecersiz_tip` → "PNG, JPEG veya WebP seç."; `boyut_asimi` → "Logo en fazla 2 MB olabilir."; diğer → genel.

**Testler:** (1) uploadOrganizationLogo: tip/boyut reddi + upload→publicUrl→update zinciri (storage mock); (2) FileTrigger: buton tıklaması gizli input'u tetikler, seçim callback'e dosyayı verir; (3) ekran: seçim sonrası api çağrılır + toast.

**Adımlar:** TDD → tam kapı → commit `feat(ayarlar): okul logosu yükleme (org-logos bucket)` (+trailer).

---

### Görev 11: Aşama kapanış doğrulaması (KONTROLÖR — subagent'a verilmez)

- [ ] Tam kapı: `npm run typecheck && npm run lint && npm test && npm run build` + `npx supabase test db` — sayılar raporlanır.
- [ ] Uçtan uca duman (yerel): kayıtlı kullanıcıyla `/onboarding` sihirbazından okul kur (EF canlı) → `/`'e düş → `/settings/organization`'da adı değiştir → Topbar'da tazelendiğini gör. (Playwright script'i — scratchpad; rapora ekran görüntüsü.)
- [ ] Dört-durum taraması (onboarding/settings-org/profile) + 375px taşma kontrolü (overflow script'i).
- [ ] `teknik-mimari.md` §11.2 #5'e logo revizyon notu ("logo onboarding'de değil okul ayarlarından — org id'siz storage yolu kurulamaz; karar 2026-07-28") — ayrı commit.
- [ ] Ledger final + ertelenen minor triage; tüm-dal final incelemesi dispatch (BASE = dev'den ayrılma noktası `ea026b2`'nin EBEVEYNİ değil — BASE `e7b9356`; Pagination fix'i de bu dalın parçası, incelemeye girer).
- [ ] Temiz final → toplu push + PR (base dev).

## Self-Review Notları

- Hafta-6 kalemleri → görevler: sihirbaz (G1-G7), okul ayarları (G8+G10), profil (G9). "Sıfırdan okul açılıyor, trial başlıyor" → G1 pgTAP + G11 uçtan uca duman.
- Tip tutarlılığı: SQL jsonb sözleşmesi (G1) ↔ EF (G4) ↔ api.ts gövde eşlemesi (G3) ↔ sihirbaz gönderimi (G6) çapraz kontrol edildi; `membershipKeys`/`setActiveOrganization` G5-Aşama5 sözleşmesine uygun (bilinmeyen id yok sayılır — başarı ekranı akışı bu yüzden invalidate+Panele-Git).
- Bilinçli sınırlamalar: davet e-postası GÖNDERİLMEZ (SMTP Hafta-17) — kopyalanabilir link; logo onboarding'de değil (doc'a not); avatar yüklemesi YOK (§8.5'te bucket'ı yok); slug değiştirme YOK (MVP).
