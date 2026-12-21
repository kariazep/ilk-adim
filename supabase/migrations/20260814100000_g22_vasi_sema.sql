-- G22 Faz 1 — vasi/veli mevzuat şeması: `child_guardians`'a 4 ek kolon
-- (yasal temsilci/bildirim/acil sıra/not) + YENİ tablo `guardian_court_orders`
-- (vasi mahkeme kaydı, Katman B) + `child_contacts`'a bileşik FK için ön koşul
-- UNIQUE + `attendance`'a `picked_up_by_contact` köprüsü. Kaynak: G22 Faz 1
-- görev kartı (Opus). İskelet: 20260727221226_domain_core.sql (child_guardians/
-- set_updated_at kalıbı), 20260813100000_g21_sofor_sema.sql (organization_id
-- İLK kolon + dar grant + set_updated_at, Katman B gerekçesi), 20260806160000_
-- servis_sema.sql (Katman B tablo iskeleti + yalnız-SELECT grant kalıbı),
-- 20260811100000_g20_lokasyon_temel.sql (GERİ ALMA yorum biçimi),
-- 20260812100000_g20_lokasyon_kolonlar.sql:47-52 (Katman B tanımı — guardians/
-- child_guardians/child_contacts location_id ALMAZ), 20260813150000_g21_sofor_
-- staff_bilesik_fk.sql (bileşik FK ön-uçuş assert'i + "on delete davranışsız"
-- kararı AYNEN — iki kolonlu FK'de `on delete set null` organization_id NOT
-- NULL olduğundan patlar).
--
-- Bu migration `children` tablosuna DOKUNMAZ; `child_guardians`'ın mevcut
-- kolon/kısıtlarına DOKUNMAZ; `location_id` HİÇBİR yeni/genişleyen tabloya
-- EKLENMEZ (guardians/child_guardians/child_contacts Katman B). RPC
-- tanımlarına (upsert_child_with_guardians vb.) bu fazda DOKUNULMAZ — yazma
-- yolları SONRAKİ fazın işi.
--
-- GERİ ALMA (ters sırada):
--   alter table public.attendance drop constraint attendance_picked_up_by_exclusive_check;
--   alter table public.attendance drop constraint attendance_organization_id_picked_up_by_contact_fkey;
--   drop index if exists public.attendance_org_picked_up_by_contact_idx;
--   alter table public.attendance drop column picked_up_by_contact;
--   alter table public.child_contacts drop constraint child_contacts_organization_id_id_key;
--   drop table if exists public.guardian_court_orders;
--   alter table public.child_guardians drop constraint child_guardians_org_id_unique;
--   alter table public.child_guardians drop constraint child_guardians_notes_check;
--   alter table public.child_guardians drop constraint child_guardians_emergency_priority_check;
--   alter table public.child_guardians drop column notes;
--   alter table public.child_guardians drop column emergency_priority;
--   alter table public.child_guardians drop column receives_notifications;
--   alter table public.child_guardians drop column is_legal_representative;

-- ════════════════════════════════════════════════════════════════════
-- 1. child_guardians — 4 ek kolon (mevcut kolon/kısıtlara DOKUNULMADI).
--    created_at/updated_at BİLİNÇLİ eklenmiyor (bağ tablosu emsali:
--    20260813100000_g21_sofor_sema.sql:143-146 — driver_route_assignments'ın
--    "kapat+ekle" ilkesiyle AYNI, değiştirme değil anlık durum).
-- ════════════════════════════════════════════════════════════════════

alter table child_guardians
  add column is_legal_representative boolean not null default false,
  add column receives_notifications boolean not null default true,
  add column emergency_priority integer,
  add column notes text,
  add constraint child_guardians_emergency_priority_check check (emergency_priority > 0),
  add constraint child_guardians_notes_check check (char_length(notes) <= 500);

-- (organization_id, id) UNIQUE — aşağıdaki guardian_court_orders'ın bileşik
-- FK'sinin (org-korelasyonu DB düzeyinde garanti eden) referans alabilmesi
-- için ZORUNLU; id zaten PK olduğundan trivially sağlanır, ön-uçuş assert'ine
-- gerek YOK (G21 emsali AYNEN: 20260813150000_g21_sofor_staff_bilesik_fk.sql
-- — staff_members_organization_id_id_key).
alter table child_guardians add constraint child_guardians_org_id_unique
  unique (organization_id, id);

-- ════════════════════════════════════════════════════════════════════
-- 2. guardian_court_orders — YENİ tablo (Katman B: location_id YOK, bağlam
--    child_guardian_id üzerinden miras alınır). Yazma policy'si HİÇ YOK —
--    bu fazda hiçbir RPC/EF de yok (Faz 3'ün işi); satırlar bu fazda
--    yalnız postgres/service_role ile (seed/backfill/pgTAP fikstürü)
--    yazılabilir — client'a INSERT/UPDATE/DELETE hiç açılmadı.
--
--    DÜZELTME TURU 2 (kontrolör ruling'i — org-korelasyon sertleştirmesi):
--    `child_guardian_id` artık YALNIZ basit bir FK değil, BİLEŞİK bir FK ile
--    `child_guardians (organization_id, id)`'ye bağlanır — `drivers.staff_id`
--    kalıbı AYNEN (20260813150000_g21_sofor_staff_bilesik_fk.sql): bir org'un
--    mahkeme kaydı SADECE KENDİ org'unun bir child_guardians satırına
--    bağlanabilir, DB düzeyinde garanti edilir (yalnız RPC girdi kapısına
--    güvenilmez — Faz 2'nin RPC'leri henüz yok, bu satır bugün için de
--    postgres/service_role'ün yanlışlıkla çapraz-org satır yazmasını
--    engeller). `unique (child_guardian_id)` (tek-kolonlu, "bir bağın en
--    fazla bir mahkeme kaydı olur" değişmezini taşır) KORUNDU — bileşik
--    FK'nin `(organization_id, child_guardian_id)` bileşimi bunun YERİNE
--    geçmez (user_locations/drivers.staff_id kalıbı AYNEN: iki kısıt
--    TAMAMLAYICI, biri diğerinin yerine geçmez).
-- ════════════════════════════════════════════════════════════════════

create table guardian_court_orders (
  organization_id uuid not null references organizations(id) on delete cascade,
  id uuid primary key default gen_random_uuid(),
  child_guardian_id uuid not null unique,
  court_decision_date date not null,
  court_decision_no text not null,
  court_name text not null,
  document_path text,                      -- yalnız EF finalize yazacak (Faz 3)
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint guardian_court_orders_court_decision_no_check check (char_length(court_decision_no) <= 60),
  constraint guardian_court_orders_court_name_check check (char_length(court_name) <= 120),
  constraint guardian_court_orders_organization_id_child_guardian_id_fkey
    foreign key (organization_id, child_guardian_id)
    references child_guardians (organization_id, id) on delete cascade
);
create index guardian_court_orders_org_idx on guardian_court_orders (organization_id);

create trigger set_updated_at before update on public.guardian_court_orders
  for each row execute function public.set_updated_at();

alter table guardian_court_orders enable row level security;

-- TEK dal — teacher/parent policy'si YOK (mahkeme kaydı hassas/hukuki veri,
-- yalnız org.admin — consents_select kalıbı AYNEN, 20260808120000_merkez_
-- policyler_b.sql:170-175).
create policy "guardian_court_orders_select" on guardian_court_orders
  for select using (
    organization_id in (select public.current_org_ids())
    and public.role_can(public.current_role(organization_id), 'org.admin')
  );

-- Grant duruşu (G09 dersi — anon'a açılan yazma yolu RLS'i atlamıştı):
-- revoke ile başla, sonra dar grant. authenticated yalnız SELECT alır;
-- yazma yalnız service_role'e (Faz 3 EF'i document_path finalize edecek).
revoke all on table public.guardian_court_orders from public, anon;
grant select on table public.guardian_court_orders to authenticated;
grant all on table public.guardian_court_orders to service_role;

-- ════════════════════════════════════════════════════════════════════
-- 3. child_contacts (organization_id, id) UNIQUE — aşağıdaki attendance
--    bileşik FK'sinin referans alabilmesi için ZORUNLU (Postgres bileşik
--    FK, hedef tarafta kolon kombinasyonunun UNIQUE/PK olmasını ister,
--    20260813150000_g21_sofor_staff_bilesik_fk.sql:13-16 AYNI gerekçe).
--    Ön-uçuş assert'i emsal BİÇİMİ korur — id zaten PRIMARY KEY olduğundan
--    (organization_id, id) çifti YAPISAL OLARAK asla tekrar edemez, assert
--    SIFIR bulmalı (yine de doğrulanır — sessiz varsayım YOK).
-- ════════════════════════════════════════════════════════════════════

do $$
declare
  v_bozuk int;
begin
  select count(*) into v_bozuk
  from (
    select organization_id, id from child_contacts
    group by organization_id, id having count(*) > 1
  ) t;

  if v_bozuk > 0 then
    raise exception 'G22 on-ucusu: % adet (organization_id, id) cift satiri var - id PK oldugundan beklenmiyordu', v_bozuk;
  end if;
end $$;

alter table child_contacts add constraint child_contacts_organization_id_id_key
  unique (organization_id, id);

-- ════════════════════════════════════════════════════════════════════
-- 4. attendance.picked_up_by_contact — mevcut `picked_up_by` (guardians FK)
--    ile KARŞILIKLI DIŞLAMALI ikinci bir "kim teslim aldı" köprüsü
--    (child_contacts — acil kişi/teslim yetkisi kaydı da teslim alabilir).
--    BİLEŞİK FK TUZAĞI (G21 aynısına düştü, AYNEN çözüldü —
--    20260813150000:73-77): iki kolonlu FK'de `on delete set null` HER
--    İKİ kolonu (organization_id + picked_up_by_contact) null'lamaya
--    çalışır — organization_id NOT NULL olduğundan bu HAM 23502 ile
--    PATLAR. Çözüm: bileşik FK ON DELETE DAVRANIŞSIZ (NO ACTION, Postgres
--    varsayılanı — açıkça yazılmaz).
--
--    DÜZELTME (G22 Faz 2.5 mini-görev — geç inceleme): bu bloğun ÖNCEKİ
--    yorumu "contact zaten hard-delete edilemiyor (silme yolu YOK)"
--    diyordu — bu YANLIŞTI: `delete_child_contact` (kaynak 20260806120000_
--    kisiler_sema.sql:446, güncel tanım 20260812140000_g20_lokasyon_
--    yetki.sql:2265-2318) onaylı bir contact'ı GERÇEKTEN hard-delete
--    ediyor. Bir attendance kaydı bu contact'a `picked_up_by_contact` ile
--    referans veriyorsa, doğrudan silme NO ACTION kısıtına çarpıp ham
--    23503 ile PATLARDI (mapped-error sözleşmesini kırardı). Gerçek koruma
--    artık RPC katmanında: `delete_child_contact`
--    (20260814140000_g22_contact_silme_korumasi.sql) silmeden ÖNCE
--    referans veren bir attendance satırı olup olmadığını denetler, varsa
--    temiz `gecersiz_durum` ile reddeder (kayıt bütünlüğü — onaylı/
--    reddedilmiş/pasif kalabilir, hard-delete edilemez). FK yine de NO
--    ACTION kalır (SET NULL DEĞİL) — bileşik SET NULL, organization_id
--    NOT NULL kolonunu null'lamaya çalışıp HAM 23502 üretirdi (yukarıdaki
--    gerekçe AYNEN geçerli); NO ACTION artık RPC katmanının ARKASINDAKİ
--    son savunma hattı (doğrudan SQL/service_role yazma yolları için).
-- ════════════════════════════════════════════════════════════════════

alter table attendance
  add column picked_up_by_contact uuid;

alter table attendance
  add constraint attendance_picked_up_by_exclusive_check
  check (picked_up_by is null or picked_up_by_contact is null);

alter table attendance
  add constraint attendance_organization_id_picked_up_by_contact_fkey
  foreign key (organization_id, picked_up_by_contact)
  references child_contacts (organization_id, id);

create index attendance_org_picked_up_by_contact_idx
  on attendance (organization_id, picked_up_by_contact)
  where picked_up_by_contact is not null;
