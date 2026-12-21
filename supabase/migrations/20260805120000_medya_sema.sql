-- Dalga 2 (iletişim) Görev 7 — medya galerisi omurgası: `media_items` tablosu +
-- `class-media` (ÖZEL) bucket. Kaynak: docs/superpowers/specs/2026-08-05-
-- dalga-2-iletisim-design.md §3, .superpowers/sdd/2026-08-05-dalga-2-iletisim/
-- gorev-7-brief.md Adım 1 (AYNEN).
--
-- YAZMA YOLU: yalnız `manage-media` EF'inin service_role client'ı —
-- authenticated'e INSERT/UPDATE/DELETE grant'ı HİÇ verilmez. message_threads/
-- messages'ın (20260805103000_mesajlasma_sema.sql) dar-grant kalıbı AYNEN:
-- yalnız `grant select ... to authenticated`; INSERT denemesi RLS'e hiç
-- ulaşmadan GRANT seviyesinde reddedilir ("permission denied for table
-- media_items"). `service_role` İSE RLS'i bypass eder (BYPASSRLS) AMA
-- tablo-seviyesi GRANT'tan MUAF DEĞİLDİR — bu, yerel `functions serve`
-- dumanında CANLI yakalandı ("permission denied for table media_items",
-- Postgres'in kendi ipucu: "GRANT ... TO service_role"). idempotency_keys/
-- rate_limits/consents'in AYNI ihtiyacı `saglamlastirma.sql`/`consents.sql`
-- kapanışındaki dar grant bloğuyla karşıladığı EMSAL burada da (tablo
-- tanımından SONRA, aşağıda) izlenir.
--
-- GÖRÜNÜRLÜK RLS'İ: message_threads'in AYNI üç-daraltmalı kalıbı (owner/admin
-- org-tümü · teacher current_teacher_class_ids() · parent current_guardian_
-- child_ids()) + medyaya özgü DÖRDÜNCÜ boyut: `target_child_id` (null =
-- sınıf-geneli, dolu = tek-öğrenci-özel) — veli yalnız KENDİ çocuğuna özel
-- medyayı görür, sınıf arkadaşına özel olanı GÖRMEZ (spec §3: "İlkadım
-- görünürlük kuralı DB'ye iner"). Öğretmen/owner/admin için target_child_id
-- AYRIM YARATMAZ (sınıflarının/org'un TÜM medyasını görürler) — brief Adım 1
-- AYNEN, yalnız parent policy'sinde ek AND koşulu var.

create table media_items (
  organization_id uuid not null references organizations(id) on delete cascade,
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references classes(id),
  uploaded_by uuid not null references auth.users(id),
  -- messages.body kalıbıyla AYNI (trim + 1..N aralığı) — boş/yalnızca-boşluk
  -- başlık reddedilir; üst sınır brief AYNEN 120.
  title text not null check (length(trim(title)) between 1 and 120),
  description text,
  -- null = sınıf-geneli paylaşım; dolu = tek-öğrenci-özel (rıza kapılı, EF'te).
  target_child_id uuid references children(id) on delete cascade,
  -- unique — bir storage nesnesinin en fazla TEK meta satırı olabilir
  -- (finalize'in mükerrer çağrısı/ağ tekrarı ikinci bir hayalet satır
  -- YARATAMAZ; unique-index sigortası, Aşama 11 dersiyle AYNI ilke).
  storage_path text not null unique,
  -- İlkadım'ın kalıcı-alan eksiğinin düzeltmesi (spec §3) — ham mime DEĞİL,
  -- EF'in normalize ettiği iki değer.
  content_type text not null check (content_type in ('image','video')),
  kvkk_masked boolean not null default false,
  created_at timestamptz not null default now()
);
create index on media_items (organization_id, class_id, created_at desc);
alter table media_items enable row level security;

create policy media_items_staff_select on media_items for select
  using (coalesce(public.current_role(organization_id), '') in ('owner','admin'));

create policy media_items_teacher_select on media_items for select
  using (coalesce(public.current_role(organization_id), '') = 'teacher'
         and class_id in (select public.current_teacher_class_ids()));

create policy media_items_guardian_select on media_items for select
  using (
    class_id in (select class_id from children where id in (select public.current_guardian_child_ids()))
    and (target_child_id is null or target_child_id in (select public.current_guardian_child_ids()))
  );

-- INSERT/UPDATE/DELETE policy YOK (brief AYNEN) — bkz. başlık notu.
grant select on media_items to authenticated;
-- service_role: EF'in tek yazma/okuma yolu (finalize INSERT, delete
-- SELECT+DELETE) — RLS'i bypass eder ama GRANT'tan muaf DEĞİLDİR (başlık
-- notu). UPDATE aksiyonu YOK, bu yüzden grant listesine EKLENMEDİ.
grant select, insert, delete on table public.media_items to service_role;

-- ════════════════════════════════════════════════════════════════════
-- `class-media` bucket (ÖZEL) — yol sözleşmesi
-- `{organization_id}/{class_id}/{uuid}.{ext}` (manage-media EF'inde üretilir).
-- documents/kura-tutanağı emsali (20260804100000_kura_tutanak_bucket.sql)
-- BİR ADIM DAHA İLERİ götürülür: orada en azından owner/admin için bir SELECT
-- policy'si vardı, burada storage.objects'e HİÇBİR istemci policy'si
-- yazılmaz — SELECT DAHİL (brief AYNEN: "SELECT policy'si bile eklenmez").
-- Gerekçe: `target_child_id` gizliliği (veli sınıf arkadaşının özel medyasını
-- göremesin) yalnızca `storage.foldername`'in görebildiği org/class önekiyle
-- İFADE EDİLEMEZ (path bu ayrımı taşımıyor) — bu yüzden görüntüleme kararı
-- her zaman `media_items` meta-RLS'inden geçmiş bir id listesine karşı EF'te
-- (`sign-view`) üretilir, storage seviyesinde ASLA. Yükleme de aynı nedenle
-- yalnız `request-upload`'ın ürettiği tek-kullanımlık signed-upload
-- token'ıyla olur — authenticated hiçbir rol (owner dahil) doğrudan
-- INSERT/SELECT edemez (28_media_items.sql'de throws_ok + boş-sonuç ile
-- kanıtlanır).
--
-- DÜZELTME TURU 1 (görev incelemesi, Minor #4): `file_size_limit` — EF'in
-- `MAX_UPLOAD_BYTES` (10 MB) sınırının storage KATMANINDA da sert bir
-- güvenlik ağı — EF'teki uygulama-seviyesi kontrolü herhangi bir nedenle
-- (kod hatası/gelecekteki bir refactor) atlanırsa bile Storage bu boyutun
-- ÜZERİNDEKİ bir `PUT`i doğrudan reddeder.
-- ════════════════════════════════════════════════════════════════════

insert into storage.buckets (id, name, public, file_size_limit)
values ('class-media', 'class-media', false, 10485760)
on conflict (id) do nothing;
