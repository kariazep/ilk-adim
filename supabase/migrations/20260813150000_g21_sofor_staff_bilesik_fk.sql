-- G21 Devir kapanışı A — `drivers.staff_id` için ORG-SINIRLI bileşik FK.
-- Kaynak: G21 Devir kapanışı A görev kartı (Opus) ADIM 1. Kullanıcı G21'in
-- açık devir maddelerinin kapatılmasını onayladı — ALTER artık serbest (G16
-- devir-kapanışı emsali).
--
-- BUGÜNE KADAR: `drivers.staff_id` yalnız BASİT bir FK taşıyordu
-- (`staff_id references staff_members(id) on delete set null`,
-- 20260813100000_g21_sofor_sema.sql:60) — org sınırını YALNIZ `save_driver`
-- RPC'sinin girdi kapısı (staffId org-korelasyon kontrolü) koruyordu, DB
-- düzeyinde bir org A şoförünün org B'nin personeline bağlanmasını
-- ENGELLEYEN hiçbir kısıt YOKTU (G21 Faz 6 §8(b) devir maddesi).
--
-- ÇÖZÜM — `user_locations` emsali (`temel.sql:68` basit + `:77` bileşik,
-- İKİSİ BİRDEN VAR): `staff_members`e `(organization_id, id)` UNIQUE
-- eklenir (bileşik FK'nin referans alabilmesi için ZORUNLU — Postgres
-- bileşik FK, hedef tarafta o kolon kombinasyonunun UNIQUE/PK olmasını
-- ister), sonra `drivers`e `(organization_id, staff_id) references
-- staff_members(organization_id, id)` bileşik FK eklenir. MEVCUT basit FK
-- KALIR — bileşik olan YALNIZ org sınırını EKLER, basit FK'nin `on delete
-- set null` davranışını DEĞİŞTİRMEZ/TEKRARLAMAZ.
--
-- ⚠ İKİ KASITLI TASARIM KARARI (ikisi de hata kaynağı olabilirdi):
-- 1. Bileşik FK'ye `on delete` YAZILMAZ. `on delete set null` iki kolonu
--    (organization_id + staff_id) BİRDEN null'lamaya çalışırdı —
--    `organization_id` NOT NULL olduğundan personel silme (`archive_staff_
--    member`'ın DEĞİL, hipotetik bir hard-delete'in) HAM 23502 ile
--    PATLARDI. Mevcut basit FK `staff_id`'yi ZATEN null'lıyor
--    (`on delete set null`); bileşik FK'nin kısıt-uygulaması Postgres'in
--    MATCH SIMPLE varsayılanı gereği bir kolon (`staff_id`) null olunca
--    OTOMATİK devre dışı kalır — basit FK önce çalışıp `staff_id`'yi
--    null'lar, bileşik FK o noktada zaten "bir kolon null" durumunda
--    olduğundan sorunsuz geçer (personel hard-delete YOLU zaten YOK —
--    `archive_staff_member` yalnız `active=false` yazar — ama bu kısıt
--    gelecekte biri hard-delete eklerse fail-closed davranmalı).
-- 2. Basit FK KALDIRILMAZ. `user_locations`'ın İKİ FK'yi BİRDEN taşıması
--    (`temel.sql:68` + `:77`) emsali AYNEN: basit FK "bu staff_id GERÇEKTEN
--    var mı" garantisini taşımaya devam eder, bileşik FK yalnız "VE aynı
--    org'a mı ait" garantisini EKLER — ikisi TAMAMLAYICI, birbirinin
--    yerine geçmez.
-- Ayrıca: `save_driver`'ın `staffId` org-korelasyon kapısı (girdi kapısında
-- `exists (select 1 from staff_members where id=v_staff_id and
-- organization_id=p_org)`) KALDIRILMAZ — derinlemesine savunma (RPC kapısı
-- İLK hat, DB kısıtı İKİNCİ/son hat; ikisi AYNI kuralı iki katmanda
-- doğrular).
--
-- GERİ ALMA (ters sırada — önce drivers FK, sonra staff_members unique):
--   alter table public.drivers drop constraint drivers_organization_id_staff_id_fkey;
--   alter table public.staff_members drop constraint staff_members_organization_id_id_key;

-- ════════════════════════════════════════════════════════════════════
-- Ön-uçuş assert'i — veri bozuksa migration deploy'da HAM bir 23503 ile
-- PATLAMAK yerine ÖNCE anlaşılır bir hata versin (mevcut prod/dev verisinde
-- çapraz-org şoför-personel bağı olup olmadığı bilinmiyor; G21 Faz 1'in
-- backfill'i AYNI org içi eşleştirdiğinden teorik olarak sıfır olmalı, ama
-- bu migration'ın kendi güvenliği için doğrulanır).
-- ════════════════════════════════════════════════════════════════════

do $$
declare v_bozuk int;
begin
  select count(*) into v_bozuk from drivers d
   join staff_members s on s.id = d.staff_id
   where d.staff_id is not null and s.organization_id <> d.organization_id;
  if v_bozuk > 0 then
    raise exception 'G21 bilesik FK: % adet capraz-org sofor-personel bagi var — once veri duzeltilmeli', v_bozuk;
  end if;
end $$;

-- ════════════════════════════════════════════════════════════════════
-- Kısıtlar.
-- ════════════════════════════════════════════════════════════════════

alter table staff_members add constraint staff_members_organization_id_id_key
  unique (organization_id, id);

alter table drivers add constraint drivers_organization_id_staff_id_fkey
  foreign key (organization_id, staff_id) references staff_members (organization_id, id);
