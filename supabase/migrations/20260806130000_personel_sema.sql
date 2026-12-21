-- Dalga 4 (operasyon) Görev 1 — staff_members (İlkadım klonu, gerçek personel
-- rostersı) şeması + SELECT RLS. Kaynak: .superpowers/sdd/2026-08-06-dalga-4-
-- operasyon/gorev-1-brief.md (Görev 1 Adım 2) + docs/superpowers/specs/
-- 2026-08-06-dalga-4-operasyon-design.md ("D4 kapsamı — yedi yapı taşı" §1).
-- Kolonlar git show 4ff0a4c:src/types.ts:315-333 (StaffRole/ShiftValue/
-- WeeklyShifts/StaffMember) İLE BİREBİR — sayım DOĞRULANDI (6 rol / 4 vardiya,
-- kaynakla UYUMLU, fark YOK; @shared/staff-members.ts'teki AYNI doğrulama).
--
-- TASARIM KARARI 1 (@shared modül adı çakışması — bkz. packages/shared/src/
-- staff-members.ts başlık yorumu): `@shared/staff` ZATEN Aşama 7'den beri VAR
-- (organization_members davet rolleri, admin|teacher — TAMAMEN farklı kavram).
-- Bu görevin sabitleri/şeması YENİ `@shared/staff-members` modülünde
-- (STAFF_MEMBER_ROLES/SHIFT_VALUES/personelSchema) — D4'ün KALAN görevleri
-- (G2 RPC'leri, G3 ekranı) BU ADLARA bağlanır, `@shared/staff` DEĞİL.
--
-- TASARIM KARARI 2 (yazma yolu — child_contacts/absence_notices İLE AYNI
-- kalıp): bu görev YALNIZ tablo + SELECT RLS kurar. save_staff_member/
-- archive_staff_member/import_teachers_to_staff RPC'leri (owner/admin, ÜÇ
-- KAPI, audit staff.saved/staff.deleted) G2'nin kapsamı — burada yazma
-- policy'si HİÇ YOK, yalnız `grant select` verilir (aşağıdaki "değişmezlik"
-- pgTAP testleri 37_staff_members.sql'de doğrulanır).
--
-- TASARIM KARARI 3 (RLS SELECT — İlkadım rules niyeti, design spec §1 AYNEN):
-- child_contacts/absence_notices'teki "teacher YALNIZ kendi sınıfı" daraltması
-- BURADA YOK — personel vardiya çizelgesi ORG-GENELİ bir görünürlük ihtiyacı
-- (öğretmen kimin hangi vardiyada olduğunu görebilmeli), İlkadım kaynağında da
-- StaffSection tüm tenant'ı listeliyordu. Veli (guardian) SELECT policy'si HİÇ
-- YOK — şoför adı/telefonu veliye YALNIZ service_routes RPC/RLS'i üzerinden
-- gider (yapı taşı 3, G6).
--
-- TASARIM KARARI 4 (CHECK kapsamı — brief Adım 2 harfiyen): yalnız role/
-- default_shift enum-benzeri kolonlar CHECK alır (Global Kısıtlar: "enum-
-- benzeri text kolonlarda CHECK"). name/phone/email uzunluk-biçim doğrulaması
-- @shared/staff-members personelSchema'da (istemci kapısı) + G2 RPC'sinin
-- girdi kapısında (SQL kapısı) yapılacak — child_contacts'ın name/phone tablo
-- CHECK'leri BURADA YOK (brief bu görev için yalnız iki CHECK istedi, kaynak
-- sayımı gibi ekstra CHECK icat edilmedi).

-- ════════════════════════════════════════════════════════════════════
-- 1. staff_members tablosu — organization_id İLK kolon.
-- ════════════════════════════════════════════════════════════════════

create table staff_members (
  organization_id uuid not null references organizations(id) on delete cascade,
  id uuid primary key default gen_random_uuid(),
  name text not null,
  role text not null check (role in ('ogretmen', 'yardimci', 'asci', 'temizlik', 'servis', 'idari')),
  phone text,
  email text,
  default_shift text not null check (default_shift in ('sabah', 'ogle', 'tam-gun', 'kapali')),
  -- Yalnız varsayılandan FARKLI günler ("1".."5"=Pazartesi..Cuma) — İlkadım
  -- handleSaveShift optimizasyonu AYNEN (@shared/staff-members weeklyShiftsSchema).
  weekly_shifts jsonb not null default '{}',
  -- profiles(id) köprüsü — hesabı olan personel (öğretmen vb.); hesapsız
  -- personel (aşçı/temizlik/şoför/idari) NULL kalır. Hesap silinirse köprü
  -- NULL'a düşer, personel kaydı KALIR (izin/rota geçmişi bozulmaz).
  user_id uuid references profiles(id) on delete set null,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on staff_members (organization_id);
-- G3 "Bugün İzinli" + personel listesi aktif/pasif filtresi için (brief Adım 2 AYNEN).
create index staff_members_org_active_idx on staff_members (organization_id, active);

create trigger set_updated_at before update on public.staff_members
  for each row execute function public.set_updated_at();

-- ════════════════════════════════════════════════════════════════════
-- 2. RLS — SELECT: owner/admin (org geneli) + teacher (org geneli, TASARIM
--    KARARI 3). Yazma policy'si HİÇ YOK — G2'nin SECURITY DEFINER RPC'leri.
-- ════════════════════════════════════════════════════════════════════

alter table staff_members enable row level security;

create policy "staff_members_admin_select" on staff_members
  for select using ( coalesce(public.current_role(organization_id), '') in ('owner', 'admin') );

create policy "staff_members_teacher_select" on staff_members
  for select using ( coalesce(public.current_role(organization_id), '') = 'teacher' );

-- Yalnız SELECT grant'ı — child_contacts/absence_notices İLE AYNI kalıp:
-- INSERT/UPDATE/DELETE authenticated'e HİÇ açılmaz, yazma yalnız G2'nin
-- SECURITY DEFINER RPC'lerinden geçer (fonksiyon sahibi olarak RLS'i atlar).
grant select on staff_members to authenticated, service_role;
