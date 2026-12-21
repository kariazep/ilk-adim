-- G38 final fix dalgası (I2) — okul kartı (PlatformDestekKarti, spec §6.6)
-- yalnız BİR oturumu görüyordu; indeks admin-başına tekildi, org-başına
-- DEĞİLDİ (spec boşluğu). Mimar kararı: org-başına da TEK aktif oturum —
-- Task 1'in `support_sessions_aktif_org_idx`'i (20260828180000:55-56,
-- NON-UNIQUE partial index; yalnız "bu okulda açık oturum var mı" bakışını
-- hızlandırıyordu) YERİNE partial UNIQUE index. Eskiden AYNI okulda AYNI ANDA
-- iki farklı platform admin oturum açabiliyordu — okul kartı `data[0]`'ı
-- gösterip ikincisini SESSİZCE GİZLİYORDU (spec'in "org-başına tek aktif
-- oturum" niyetini kart seviyesinde DELEN bir durum).
--
-- `admin_start_support_session` (20260828210000:126-133) INSERT'i zaten TEK
-- bir `exception when unique_violation then raise exception 'cakisma'`
-- bloğuyla sarmalı — bu ihlal artık ADMIN (support_sessions_aktif_admin_idx)
-- VEYA ORG (bu migration'ın uidx'i) index'inden gelebilir; RPC GÖVDESİNE
-- dokunmaya GEREK YOK (ikisi de AYNI `cakisma` hata koduna düşer, çağıran
-- taraf ayrım YAPMAZ — spec §4 tablosunda zaten tek bir `cakisma` satırı var).
--
-- Bedel (kabul edilir — kart "org-başına tek oturum" sözleşmesini korur):
-- iki farklı platform admin AYNI okula AYNI ANDA giremez; ikinci admin
-- `cakisma` alır (başka bir okulda destek vermeye devam edebilir).
--
-- Rollback:
--   drop index if exists public.support_sessions_aktif_org_uidx;
--   create index support_sessions_aktif_org_idx
--     on public.support_sessions (organization_id) where ended_at is null;

drop index if exists public.support_sessions_aktif_org_idx;

create unique index support_sessions_aktif_org_uidx
  on public.support_sessions (organization_id) where ended_at is null;
