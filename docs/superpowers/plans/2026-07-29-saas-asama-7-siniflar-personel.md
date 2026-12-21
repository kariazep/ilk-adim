# Aşama 7 — Sınıflar + Personel Listesi + Davet Akışı Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** teknik-mimari.md §14 Hafta-7 — sınıf CRUD + öğretmen atama (`/classes`, `/classes/:id`), personel listesi + davet akışı (`/settings/members`); kabul ölçütü: **"Davetli öğretmen yalnız kendi sınıfını görüyor"** (RLS + uçtan uca kanıt).

**Architecture:** Personel işlemleri (davet gönder/iptal/yeniden, rol değiştir, askıya al) §11.2 #18 gereği Edge Function'da — yerleşik kalıp: iş kuralı SECURITY DEFINER SQL fonksiyonlarında (pgTAP'lı, audit_log yazan), `manage-staff` EF ince JWT katmanı. Sınıf CRUD ve öğretmen ataması tek-tablo RLS'li yazmalar (politikalar Aşama 0-2'den mevcut: owner/admin) → doğrudan client→PostgREST (§3.1, organizations-update emsali). Kabul ölçütü için `classes_select` RLS'i daraltılır: teacher yalnız atandığı sınıfları görür (mevcut `current_teacher_class_ids()` yardımcıyla). Ayar sayfaları ortak sekme navigasyonu (Okul/Personel/Profil) kazanır.

**Tech Stack:** Aşama 5-6 temeli — YENİ bağımlılık YOK.

## Global Constraints

- TypeScript `strict`; `any` YASAK. Ham hex/px/`dark:`/ham renk ailesi YASAK (design-guard). Ham `<button>`/`<input>` YOK. `components/ui/` Supabase/Query/feature import ETMEZ.
- Metinler feature `messages.ts`'te; Türkçe. Form: RHF + zod (`@shared`), submit loading, başarıda toast. Dört durum (§10.3) her ekranda; `/classes` ve `/settings/members` için YETKİSİZ durumu (parent; members için teacher da) zorunlu.
- Rol etiketleri Türkçe: owner→Kurucu, admin→Yönetici, teacher→Öğretmen, parent→Veli (role-badge/AUTH_METIN ile tutarlı). Kategori/kimlik = accent (ClassBadge/RoleBadge); durum = semantic Badge.
- Personel limiti (§6.3): aktif owner+admin+teacher üyeleri + bekleyen staff davetleri ≥ plan `max_staff` → red. Limit kontrolü SQL fonksiyonunda (Edge zinciri), frontend'de yalnız UX.
- Son owner düşürülemez/askıya alınamaz; kullanıcı kendi rolünü/durumunu değiştiremez; admin owner'a DOKUNAMAZ (rol/durum); owner'a yükseltmeyi yalnız owner yapar (§5.1-5.2, #18).
- Rol değişimi + davet + askıya alma `audit_log`'a yazılır (SECURITY DEFINER fonksiyon yazar — client'a insert kapalı kalır).
- Davet e-postası GÖNDERİLMEZ (SMTP Hafta-17) — kopyalanabilir link (`${origin}/invite/${token}`; kabul akışı Aşama 5'ten hazır). Davet: yalnız `admin`/`teacher` rolü; ZATEN AKTİF ÜYE e-postaya davet REDDİ (`zaten_uye` — Aşama 5/6 devir bulgusu burada kapanır); bekleyen davet varken tekrar davet REDDİ (`davet_zaten_var`); token uuid-hex, 7 gün.
- Query key'ler (§10.2): `['org', orgId, 'classes']` · `['org', orgId, 'classes', 'detail', id]` · `['org', orgId, 'members']` · `['org', orgId, 'staff-invitations']`. Her mutation ilgili key'leri invalidate eder ve **invalidation spy-testiyle KİLİTLENİR** (Aşama 6 dersi — onboarding/settings test kalıbı).
- Test kalıpları (Aşama 6 dersleri): kalıcı mock + `beforeEach vi.resetAllMocks()`; TanStack retry:1 + Once-mock kuyruk sızıntısına dikkat; boş sayı input'u `''`→`undefined` form katmanında; clipboard testinde önce `userEvent.setup()` sonra override.
- Migration kendi grant bloğunu taşır (§7); throws_ok 4-argümanlı; pgTAP `08_staff_classes.sql`. Baseline: **396 vitest + 83 pgTAP** yeşil kalmalı.
- Commit: Türkçe Conventional + `Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>`. PUSH YOK (kapanışa dek). Komutlar: apps/web'de npm; kökte `export PATH="/c/Users/omrko/AppData/Local/Programs/DockerDesktop/resources/bin:$PATH"` + `npx supabase …`.

## Dosya Yapısı (eklenen/değişen)

```
supabase/migrations/20260729200000_staff_classes.sql   # YENİ — classes_select daraltma + 5 staff fn + grant
supabase/tests/database/08_staff_classes.sql           # YENİ — pgTAP (~22 assert)
supabase/functions/manage-staff/index.ts               # YENİ — ince EF (5 aksiyon)
packages/shared/src/staff.ts                           # YENİ — davet/rol zod şemaları
packages/shared/src/classes.ts                         # YENİ — sınıf form şeması (onboarding classItemSchema'yı yeniden kullanır)
apps/web/src/features/classes/{api.ts,messages.ts}     # YENİ
apps/web/src/features/classes/components/class-form-dialog.tsx  # YENİ — oluştur/düzenle ortak Dialog
apps/web/src/features/staff/{api.ts,messages.ts}       # YENİ
apps/web/src/features/settings/components/settings-tabs.tsx     # YENİ — Okul/Personel/Profil sekmeleri
apps/web/src/routes/classes/index.tsx                  # YENİ — /classes
apps/web/src/routes/classes/detail.tsx                 # YENİ — /classes/:id
apps/web/src/routes/settings/members.tsx               # YENİ — /settings/members
apps/web/src/routes/settings/{organization,profile}.tsx # DEĞİŞİR — SettingsTabs sarmalı
apps/web/src/routes/router.tsx                         # DEĞİŞİR — 3 yeni rota
apps/web/src/components/layout/sidebar.tsx             # DEĞİŞİR — Sınıflar aktif (end:false)
```

---

### Görev 1: Migration — classes_select daraltma + personel SQL fonksiyonları + pgTAP

**Files:**
- Create: `supabase/migrations/20260729200000_staff_classes.sql`
- Test: `supabase/tests/database/08_staff_classes.sql`

**Interfaces (Produces):**

1. `classes_select` politikası DEĞİŞİR (drop + create): owner/admin org-genelini görür; **teacher yalnız `current_teacher_class_ids()` içindeki sınıfları**; parent hiçbirini (MVP — çocuk-sınıf gösterimi Hafta 8-9'da değerlendirilir):

```sql
drop policy "classes_select" on classes;
create policy "classes_select" on classes
  for select using (
    organization_id in (select public.current_org_ids())
    and (
      public.current_role(organization_id) in ('owner','admin')
      or id in (select public.current_teacher_class_ids())
    )
  );
```

2. Beş SECURITY DEFINER fonksiyon (hepsi `set search_path = public`, `auth.uid()` tabanlı; makine-okunur P0001 hataları):

```sql
-- Ortak yardımcı (fonksiyon içi): çağıranın p_org'daki rolü owner/admin değilse
-- raise exception 'yetkisiz'.

create or replace function public.create_staff_invitation(p_org uuid, p_email text, p_role text)
returns jsonb ...
-- Kurallar: rol in ('admin','teacher') değilse 'gecersiz_girdi'; e-posta lower/trim +
-- biçim regex (accept emsali) yoksa 'gecersiz_girdi'; e-posta p_org'da AKTİF üyeyse
-- (organization_members join auth.users on email) 'zaten_uye'; aynı e-postaya bekleyen
-- (accepted_at null AND expires_at > now()) davet varsa 'davet_zaten_var';
-- personel limiti: (aktif owner/admin/teacher üye sayısı + bekleyen admin/teacher davet
-- sayısı) >= plans.max_staff (aktif/trialing abonelik üzerinden; max_staff null=sınırsız)
-- ise 'personel_limiti'; token replace(gen_random_uuid()::text,'-',''), expires 7 gün,
-- invited_by=auth.uid(); audit_log insert (action 'member.invited', entity_type
-- 'invitation', entity_id, diff {email, role}); dönen jsonb {invitation_id, token, email, role}.

create or replace function public.cancel_staff_invitation(p_invitation_id uuid)
returns void ...
-- Davetin org'unda owner/admin değilse 'yetkisiz'; yoksa 'davet_bulunamadi';
-- accepted_at dolu ise 'davet_kullanilmis'; DELETE satır; audit 'invitation.cancelled'.

create or replace function public.resend_staff_invitation(p_invitation_id uuid)
returns jsonb ...
-- Aynı korumalar; token YENİLENİR + expires_at now()+7 gün; audit 'invitation.resent';
-- dönen {token}.

create or replace function public.change_member_role(p_member_id uuid, p_new_role text)
returns void ...
-- Üyelik yoksa 'uye_bulunamadi'; çağıran o org'da owner/admin değilse 'yetkisiz';
-- p_new_role in ('owner','admin','teacher') değilse 'gecersiz_girdi'; hedef üyelik
-- parent ise 'gecersiz_girdi'; hedef = çağıranın kendi üyeliği ise 'kendi_rolu';
-- hedef owner VE çağıran admin ise 'yetkisiz' (admin owner'a dokunamaz);
-- p_new_role='owner' VE çağıran owner değilse 'yetkisiz';
-- hedef owner VE org'daki AKTİF owner sayısı = 1 VE yeni rol owner değilse 'son_owner';
-- update role; audit 'member.role_changed' diff {old, new}.

create or replace function public.set_member_status(p_member_id uuid, p_status text)
returns void ...
-- p_status in ('active','suspended') değilse 'gecersiz_girdi'; 'uye_bulunamadi'/'yetkisiz'
-- aynı; kendi üyeliği ise 'kendi_durumu'; hedef owner VE çağıran admin ise 'yetkisiz';
-- hedef SON AKTİF owner VE p_status='suspended' ise 'son_owner';
-- update status; audit 'member.suspended' | 'member.reactivated'.
```

3. Grant bloğu: beş fonksiyon `authenticated, service_role`'a EXECUTE (anon'a YOK — bu işlemler oturum ister; public'ten revoke).

- [ ] **Step 1: pgTAP testini yaz** — `supabase/tests/database/08_staff_classes.sql`. Kurulum: 1 org (trial plan — max_staff 5), owner A, admin B, teacher C (aktif üyeler), teacher C'ye atanmış sınıf S1 + atanmamış sınıf S2, parent P üyeliği. `plan(22)` hedefi; asgari assert seti:
  1. has_function ×5.
  2. **KABUL ÖLÇÜTÜ (RLS):** teacher C jwt'siyle `select count(*) from classes` → YALNIZ 1 (S1); owner A → 2. (İzolasyonun iki yönü.)
  3. parent P → 0 sınıf.
  4. owner A davet oluşturur → jsonb'de token var; invitations satırı role/expires doğru; audit_log'da 'member.invited' satırı.
  5. teacher C davet oluşturamaz → 'yetkisiz'.
  6. Aynı e-postaya ikinci davet → 'davet_zaten_var'.
  7. Aktif üyenin (B'nin) e-postasına davet → 'zaten_uye'.
  8. parent rolüyle davet → 'gecersiz_girdi'.
  9. Personel limiti: org'u max_staff'a dek doldur (üye+bekleyen davet) → sıradaki davet 'personel_limiti'.
  10. resend: token DEĞİŞİR (eski ≠ yeni), expires uzar.
  11. cancel: satır silinir; kullanılmış davet iptali 'davet_kullanilmis'.
  12. change_member_role: admin B teacher'ı admin yapar (audit'te diff old/new); B kendi rolünü değiştiremez 'kendi_rolu'; B owner A'yı düşüremez 'yetkisiz'; A tek owner'ken kendini... (kendi_rolu zaten engeller) → ikinci owner ekleyip düşür, sonra SON owner düşürme 'son_owner'; admin'in owner'a yükseltmesi 'yetkisiz', owner'ın yükseltmesi geçer.
  13. set_member_status: askıya alınan teacher'ın `current_org_ids()` kapsamı DÜŞER (askıdaki üye sınıf göremez — status='active' şartı); son owner askıya 'son_owner'; kendi 'kendi_durumu'.
  throws_ok DAİMA 4-argümanlı.
- [ ] **Step 2: Düş** — `npx supabase test db` (01-07 yeşil kalır).
- [ ] **Step 3: Migration'ı yaz** (yukarıdaki sözleşme AYNEN; fonksiyon gövdelerini eksiksiz yaz — brief'teki kurallar satır satır if/raise zinciri).
- [ ] **Step 4:** `npx supabase db reset && npx supabase test db` — 8 dosya tamamı yeşil.
- [ ] **Step 5: Commit** — `feat(personel): staff SQL fonksiyonları + classes_select öğretmen daraltması + pgTAP` (+trailer)

---

### Görev 2: manage-staff Edge Function

**Files:**
- Create: `supabase/functions/manage-staff/index.ts`

Kalıp `create-organization` EF'siyle aynı (CORS + json + Authorization zorunlu + kullanıcı JWT'li anon client + verify_jwt VARSAYILAN true — config.toml'a dokunulmaz). Body: `{ action: 'invite'|'cancel'|'resend'|'change-role'|'set-status', ... }`:

- invite: `{ organizationId, email, role }` → rpc `create_staff_invitation` → 200 `{ invitationId, token, email, role }` (jsonb'den camelCase).
- cancel: `{ invitationId }` → rpc → 200 `{ ok: true }`.
- resend: `{ invitationId }` → rpc → 200 `{ token }`.
- change-role: `{ memberId, newRole }` → rpc → 200 `{ ok: true }`.
- set-status: `{ memberId, status }` → rpc → 200 `{ ok: true }`.
- Hata eşleme: `yetkisiz`→401 · `gecersiz_girdi`→400 · `zaten_uye`/`davet_zaten_var`/`davet_kullanilmis`/`kendi_rolu`/`kendi_durumu`/`son_owner`→409 · `personel_limiti`→402 (§6.3 emsali) · `davet_bulunamadi`/`uye_bulunamadi`→404 · diğer→500 `bilinmeyen`.

**Adımlar:** EF yaz → duman testi (serve + curl: Authorization'sız 401; owner JWT + geçersiz rol 400; owner JWT + geçerli invite 200 token'lı — test verisini service ile temizle, çıktı rapora) → tam kapı → commit `feat(personel): manage-staff Edge Function` (+trailer).

---

### Görev 3: @shared şemaları — staff + classes

**Files:**
- Create: `packages/shared/src/staff.ts`, `packages/shared/src/classes.ts`
- Test: `apps/web/tests/shared/staff-classes.test.ts`

```ts
// @shared/staff
import { emailSchema } from './auth';
export const STAFF_ROLES = ['admin', 'teacher'] as const;          // davet edilebilir roller
export type StaffRole = (typeof STAFF_ROLES)[number];
export const staffInviteSchema = z.object({
  email: emailSchema,
  role: z.enum(STAFF_ROLES, 'Rol seç'),
});
export type StaffInviteInput = z.infer<typeof staffInviteSchema>;

// @shared/classes — onboarding classItemSchema alanlarıyla tutarlı, tam form:
export const classFormSchema = z.object({
  name: z.string().trim().min(1, 'Sınıf adı gerekli'),
  ageGroup: z.string().trim().optional(),
  capacity: z.coerce.number().int().positive('Kapasite pozitif olmalı').optional(),
  academicYear: z.string().regex(/^\d{4}-\d{4}$/, 'Eğitim yılı 2026-2027 biçiminde olmalı'),
});
export type ClassFormInput = z.infer<typeof classFormSchema>;
```

**Adımlar (TDD):** test (geçerli/geçersiz + rol enum Türkçe mesajı + e-posta normalize + capacity coerce) → düş → implement → yeşil + tam kapı → commit `feat(personel): @shared staff + sınıf şemaları` (+trailer).

---

### Görev 4: features/classes — api + messages

**Files:**
- Create: `apps/web/src/features/classes/api.ts`, `messages.ts`
- Test: `apps/web/tests/features/classes-api.test.ts`

**Interfaces (Produces):**

```ts
export const classKeys = {
  list: (orgId: string) => ['org', orgId, 'classes'] as const,
  detail: (orgId: string, classId: string) => ['org', orgId, 'classes', 'detail', classId] as const,
};
export interface ClassSummary {
  id: string; name: string; ageGroup: string | null; capacity: number | null;
  academicYear: string; colorIndex: ClassColorIndex;        // color kolonundan; boşsa 1
  childCount: number; teachers: { userId: string; fullName: string }[];
}
export async function fetchClasses(orgId: string): Promise<ClassSummary[]>;
// from('classes').select('id,name,age_group,capacity,academic_year,color,
//   children(count), class_teachers(user_id, profiles(full_name))')
//   .eq('organization_id', orgId).is('deleted_at', null).order('name')
// NOT: class_teachers→profiles gömme yolu PostgREST'te class_teachers.user_id→profiles FK'sı
// üzerinden İKİNCİL sorgu gerektirebilir — implementer gerçek zinciri kurar; gömme
// çalışmazsa iki sorgu (class_teachers ayrı) + istemci birleşimi KABUL (raporda belgele).
export async function fetchClassDetail(orgId: string, classId: string): Promise<ClassSummary>;
export async function createClass(orgId: string, input: ClassFormInput, colorIndex: number): Promise<string>;
export async function updateClass(orgId: string, classId: string, input: ClassFormInput): Promise<void>;
export async function deleteClass(orgId: string, classId: string): Promise<void>;
export async function assignTeacher(orgId: string, classId: string, userId: string): Promise<void>;   // class_teachers insert
export async function removeTeacher(orgId: string, classId: string, userId: string): Promise<void>;   // delete eq class_id+user_id
export async function fetchTeacherOptions(orgId: string): Promise<{ userId: string; fullName: string }[]>;
// organization_members role='teacher' status='active' + profiles(full_name)
```

- `color` yazımı: `class-${colorIndex}` biçiminde token adı (DDL yorumu "token adı"); okuma: `class-N` → N, geçersiz/boş → 1.
- messages: CLASSES_METIN (liste başlık/boş durum "Henüz sınıf yok"+"Sınıf Ekle", form etiketleri, silme onayı metinleri, doluluk "X / Y", kapasite aşımı uyarısı §11.2 #11 "uyarır ama engellemez": doluluk > kapasite ise warning Badge).

**Adımlar (TDD):** api birim testleri (zincir mock'ları; color eşlemesi iki yön; boş phone benzeri null'lama yok — alanlar) → düş → implement → yeşil + tam kapı → commit `feat(siniflar): classes api + metinler` (+trailer).

---

### Görev 5: /classes listesi + Yeni Sınıf dialog'u + Sidebar

**Files:**
- Create: `apps/web/src/routes/classes/index.tsx`, `apps/web/src/features/classes/components/class-form-dialog.tsx`
- Modify: `apps/web/src/routes/router.tsx` (RequireOrg>AppShell: `/classes`), `apps/web/src/components/layout/sidebar.tsx` (Sınıflar: disabled kaldır, end:false)
- Test: `apps/web/tests/routes/classes-list.test.tsx` (+layout.test Sidebar güncellemesi)

**Davranış:**
- PageContainer "Sınıflar". Kart grid (`grid gap-4 sm:grid-cols-2 lg:grid-cols-3`): her kart → Card içinde ClassBadge(colorIndex, name) + yaş grubu + doluluk "childCount / capacity" (kapasite yoksa yalnız sayı; doluluk>kapasite → warning Badge "Kapasite aşıldı") + öğretmen adları (yoksa "Öğretmen atanmadı" muted) + karta tıkla → `/classes/:id`.
- owner/admin (`can('class.manage')`): sağ üstte "Yeni Sınıf" → `ClassFormDialog` (classFormSchema; academicYear `defaultAcademicYear` ön-dolu; başarıda toast + `classKeys.list` invalidate — SPY-KİLİTLİ). colorIndex: mevcut sınıf sayısı % 6 + 1.
- teacher: buton YOK; RLS zaten daraltıyor (ekstra istemci filtresi YOK — kanıt RLS'te).
- Dört durum: iskelet kartlar / boş EmptyState("Henüz sınıf yok" + owner-admin'de "Sınıf Ekle") / hata+Tekrar dene / parent → yetkisiz EmptyState (can('child.view') parent'ta true ama sınıf listesi §11.1 #10 rolleri owner-admin-teacher — `can('class.manage') || rolün teacher olması` yerine: `role === 'parent'` ise yetkisiz göster).
- Sidebar "Sınıflar" gerçek NavLink (end:false — detay rotasında da aktif); onNavigate bağı korunur.

**Testler:** (1) kartlar render (mock data: ad/doluluk/öğretmen); (2) parent yetkisiz + fetch çağrılmaz; (3) teacher'da "Yeni Sınıf" yok, owner'da var; (4) dialog geçerli submit → createClass + invalidation spy; (5) boş durum; (6) kapasite aşımı uyarı rozeti; (7) Sidebar Sınıflar linki (+eski disabled assert güncellemesi).

**Adımlar:** TDD → tam kapı → commit `feat(siniflar): sınıf listesi + oluşturma dialogu + Sidebar` (+trailer).

---

### Görev 6: /classes/:id detay — bilgi/düzenle/öğretmen ata-kaldır/sil

**Files:**
- Create: `apps/web/src/routes/classes/detail.tsx`
- Modify: `apps/web/src/routes/router.tsx` (`/classes/:classId`)
- Test: `apps/web/tests/routes/classes-detail.test.tsx`

**Davranış:**
- Üst: PageHeader(sınıf adı + ClassBadge) + owner/admin işlem butonları: "Düzenle" (aynı ClassFormDialog, defaultValues dolu; başarıda detail+list invalidate — SPY) · "Sınıfı Sil" (ConfirmDialog — metin CLASSES_METIN.sil.aciklama'dan İTHAL edilir (G4'te düzeltildi: "Sınıf arşivlenir ve listelerde görünmez."), literal yeniden YAZILMAZ → deleteClass → toast + navigate('/classes') + list invalidate).
- Bilgi kartları: yaş grubu · eğitim yılı · doluluk/kapasite (+aşım uyarısı).
- Öğretmenler bölümü: atanmış liste (ad + owner/admin'de "Kaldır") + owner/admin'de atama satırı: `Select` (fetchTeacherOptions'tan atanmamışlar) + "Ata" → assignTeacher → detail invalidate (SPY). Öğretmen yoksa Select boş-durum metni ("Önce personel davet et" + /settings/members linki).
- Çocuk ekle/çıkar: YOK — bilgi notu satırı ("Çocuk yönetimi Hafta 8-9'da" DEĞİL; kullanıcıya dönük metin: "Sınıfa çocuk ekleme yakında" muted — messages'ta).
- teacher görünümü: salt-okunur (butonlar yok); parent: yetkisiz.
- Dört durum tam.

**Testler:** (1) detay render (bilgi+öğretmenler); (2) teacher salt-okunur (buton yok); (3) ata akışı → assignTeacher + invalidate spy; (4) kaldır → removeTeacher; (5) sil onay akışı → deleteClass + '/classes' navigasyonu; (6) düzenle dialog'u mevcut değerlerle açılır → updateClass.

**Adımlar:** TDD → tam kapı → commit `feat(siniflar): sınıf detayı — öğretmen atama + düzenle/sil` (+trailer).

---

### Görev 7: features/staff — api + messages

**Files:**
- Create: `apps/web/src/features/staff/api.ts`, `messages.ts`
- Test: `apps/web/tests/features/staff-api.test.ts`

**Interfaces (Produces):**

```ts
export const staffKeys = {
  members: (orgId: string) => ['org', orgId, 'members'] as const,
  invitations: (orgId: string) => ['org', orgId, 'staff-invitations'] as const,
};
export interface MemberRow { memberId: string; userId: string; fullName: string; role: Role; status: 'active'|'suspended'; }
export interface StaffInvitationRow { id: string; email: string; role: Role; expiresAt: string; expired: boolean; }
export async function fetchMembers(orgId: string): Promise<MemberRow[]>;
// organization_members(id,user_id,role,status) + profiles(full_name), org filtreli, role != 'parent' HARİÇ DEĞİL — tüm üyeler listelenir (parent üyelikler Hafta 8-9'da gelecek; bugün listede görünmeleri zararsız)
export async function fetchStaffInvitations(orgId: string): Promise<StaffInvitationRow[]>;
// invitations: accepted_at null, org filtreli, order created_at desc; expired = expires_at < now (istemci hesabı)
// (invitations_select RLS'i zaten owner/admin'e kısıtlı — teacher sorgu atarsa boş görür)
export async function inviteStaff(orgId: string, input: StaffInviteInput): Promise<{ token: string; email: string }>;
export async function cancelInvitation(invitationId: string): Promise<void>;
export async function resendInvitation(invitationId: string): Promise<{ token: string }>;
export async function changeMemberRole(memberId: string, newRole: Exclude<Role,'parent'>): Promise<void>;
export async function setMemberStatus(memberId: string, status: 'active'|'suspended'): Promise<void>;
// Son beşi manage-staff EF invoke (edgeErrorCode ortak modülü) — Error(kod) sözleşmesi.
export function staffInviteLink(token: string): string;   // features/onboarding inviteLink'i YENİDEN KULLAN (import + re-export) — kopyalama
```

- messages: STAFF_METIN — bölüm başlıkları, tablo kolonları, işlem etiketleri, onay diyalogu metinleri (askıya alma/iptal), hata eşleme `mapStaffError`: zaten_uye→"Bu e-posta zaten okulda üye.", davet_zaten_var→"Bu e-postaya bekleyen bir davet var.", personel_limiti→"Personel limitine ulaştın — paketini yükselt.", son_owner→"Okulun son kurucusu düşürülemez.", kendi_rolu/kendi_durumu→"Kendi üyeliğini değiştiremezsin.", davet_kullanilmis→..., yetkisiz→..., değilse genel.

**Adımlar (TDD):** api birim testleri (EF gövde eşlemeleri aksiyon aksiyon; hata kodu; sorgu zincirleri) → düş → implement → yeşil + tam kapı → commit `feat(personel): staff api + metinler` (+trailer).

---

### Görev 8: SettingsTabs + /settings/members ekranı (üyeler bölümü)

**Files:**
- Create: `apps/web/src/features/settings/components/settings-tabs.tsx`, `apps/web/src/routes/settings/members.tsx`
- Modify: `apps/web/src/routes/settings/organization.tsx`, `profile.tsx` (Tabs sarmalı), `router.tsx` (`/settings/members`)
- Test: `apps/web/tests/routes/settings-members.test.tsx` (+mevcut settings testlerinin Tabs uyumu)

**SettingsTabs:** `components/ui/tabs.tsx` DEĞİL — rota-bazlı sekme: 3 `NavLink` (Okul→/settings/organization · Personel→/settings/members · Profil→/settings/profile) yatay şerit (aria-current, aktif alt-çizgi/`bg-natural-cream` stili; ham buton yok — NavLink). Personel sekmesi yalnız `can('member.invite')` true ise görünür (teacher/parent görmez). Üç settings sayfası da PageContainer başlığı altında SettingsTabs render eder.

**Members ekranı — üyeler bölümü:**
- Yetkisiz: `can('member.invite')` false → EmptyState (sorgu atılmaz).
- Üyeler tablosu (DataTable DEĞİL — basit tablo yeterli; DataTable da SERBEST, implementer seçer): Ad · Rol (RoleBadge) · Durum (Badge: active→success "Aktif", suspended→neutral "Askıda") · İşlemler (kendi satırında İŞLEM YOK — "Sen" etiketi): Rol Select (owner/admin/teacher; değişince ConfirmDialog → changeMemberRole → members invalidate SPY + toast; owner hedefinde admin çağıran için Select disabled) · "Askıya Al"/"Aktifleştir" (ConfirmDialog → setMemberStatus → invalidate + toast).
- Hata eşleme mapStaffError toast'ları (son_owner vb. sunucu kararları — istemci ÖN-ENGEL yalnız kendi-satırı ve admin→owner disabled).
- Dört durum tam.

**Testler:** (1) teacher'da yetkisiz + sorgu yok; (2) üyeler render + kendi satırında işlem yok; (3) rol değişimi onay akışı → changeMemberRole + invalidate spy + toast; (4) askıya alma akışı → setMemberStatus; (5) son_owner hatası → Türkçe toast; (6) SettingsTabs: 3 sekme görünür (owner), teacher'da Personel sekmesi yok; organization/profile sayfalarında Tabs render (mevcut testler güncel).

**Adımlar:** TDD → tam kapı → commit `feat(personel): SettingsTabs + üye listesi ve rol/durum yönetimi` (+trailer).

---

### Görev 9: /settings/members — davetler bölümü + davet gönder formu

**Files:**
- Modify: `apps/web/src/routes/settings/members.tsx` (davetler bölümü)
- Test: Modify `apps/web/tests/routes/settings-members.test.tsx`

**Davranış:**
- "Davet Gönder" formu: e-posta + rol Select (Yönetici/Öğretmen; staffInviteSchema) → inviteStaff → başarıda: toast + davet listesi invalidate (SPY) + **link diyaloğu**: Dialog içinde `staffInviteLink(token)` + "Kopyala" (clipboard + toast "Bağlantı kopyalandı") + "E-posta gönderimi yakında; bağlantıyı kendin ilet." bilgi satırı.
- Bekleyen davetler tablosu: E-posta · Rol (RoleBadge) · Son geçerlilik (dd.MM.yyyy — date-fns format) · süresi geçmişse neutral Badge "Süresi doldu" · İşlemler: "Bağlantıyı Kopyala" (mevcut token'ı listede TUTMUYORUZ — token yalnız oluşturma/yenileme yanıtında döner (invitations select'inde token kolonu VAR aslında; RLS owner/admin'e açık — listeden kopyalama SERBEST: fetchStaffInvitations token'ı da seçer, satırdan doğrudan kopyalanır; ekstra diyalog gerekmez) · "Yeniden Gönder" (resendInvitation → yeni token + invalidate + link diyaloğu) · "İptal" (ConfirmDialog → cancelInvitation → invalidate).
- Hatalar: zaten_uye/davet_zaten_var/personel_limiti → mapStaffError toast'ları.

**Testler:** (1) davet gönder → inviteStaff + link diyaloğu içinde doğru URL + kopyala clipboard; (2) zaten_uye hatası Türkçe toast; (3) bekleyen liste render + süresi-dolmuş rozeti; (4) iptal onayı → cancelInvitation + invalidate spy; (5) yeniden gönder → resendInvitation.

**Adımlar:** TDD → tam kapı → commit `feat(personel): davet gönderme + bekleyen davet yönetimi` (+trailer).

---

### Görev 10: Aşama kapanış doğrulaması (KONTROLÖR — subagent'a verilmez)

- [ ] Tam kapı: typecheck/lint/test/build + `npx supabase test db`; bundle sızıntı taraması.
- [ ] **KABUL ÖLÇÜTÜ uçtan uca (Playwright + gerçek EF/SQL):** owner girişi → 2 sınıf kur → /settings/members'tan öğretmen davet et → linki al → (temiz bağlamda) davet kabul akışı (Aşama 5 invite sayfası) → owner öğretmeni SINIF-1'e atar → öğretmen girişiyle /classes → YALNIZ Sınıf-1 görünür (Sınıf-2 görünmez) + "Yeni Sınıf" butonu yok. Ekran görüntüleri + rapora.
- [ ] 375px taşma kontrolü (/classes, /classes/:id, /settings/members).
- [ ] Dört-durum + doc senkron kontrolü (çelişki varsa doc commit'i).
- [ ] Ledger final + minor triage; final tüm-dal incelemesi (BASE = feat/asama-6 ucu 2995ce1); temiz → push + PR (base dev — #71 istifi notuyla).

## Self-Review Notları

- Hafta-7 kalemleri → G1 (RLS+fonksiyonlar), G2 (EF), G4-G6 (sınıflar), G7-G9 (personel+davet); kabul ölçütü G1 pgTAP (DB katmanı) + G10 E2E (UI katmanı) çifte kanıt.
- Devir bulguları kapanıyor: zaten-üye davet engeli (G1 'zaten_uye'), davet akışının gerçek tüketicisi (Aşama 5 invite sayfası E2E'de). CORS daraltma/rate-limit yine ertelendi (Hafta-17 domain kurulumuyla — gerçek origin o zaman belli olur; ledger'a taşı).
- Tip tutarlılığı: SQL hata kodları ↔ EF eşlemesi ↔ mapStaffError ↔ testler; classKeys/staffKeys ↔ invalidation'lar çapraz kontrol edildi.
- Bilinçli sınırlamalar: davet e-postası yok (link elle iletilir); sınıf-çocuk yönetimi Hafta 8-9; parent üyelik satırları listede pasif görünür; audit_log EKRANI yok (tablo dolar, ekran v1.1+).
