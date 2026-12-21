-- 20261013100000_g108_hukuki_onay_oturum.sql
-- G108 Koşu A — giriş sonrası hukuki onay kapısının sunucu tarafı.
-- Kaynak: docs/superpowers/specs/2026-10-13-g108-google-ile-giris-design.md §5.2 (Migration ve RPC);
-- docs/superpowers/plans/2026-10-14-g108-google-ile-giris.md §3, T1 (Migration).
--
-- GEREKÇE: Google ile giriş yapan ve güncel platform metin sürümünü henüz onaylamamış her hesap
-- sahibi, girişin ARDINDAN bir kapıdan sürümleri bir kez onaylar. Kayıt (register) ve davet
-- (invite) kanalları hesap AÇILIRKEN meta veriyle yazılır; bu kapı oturum AÇIKKEN yazar, bu
-- yüzden üçüncü bir kanala ihtiyaç vardır: 'oturum'. Bu dosya üç şey yapar:
--   1. user_legal_acceptances.kanal CHECK'i 'oturum' ile genişler. Kısıt adı DEĞİŞMEZ: G61'deki
--      satır içi isimsiz CHECK'in otomatik adıdır (emsal: 20260822130000_g26_erisim_log_saklama.sql,
--      retention_policies_data_category_check).
--   2. public.hukuki_onay_ver(text, text): hesap sahibinin KENDİ onayını yazan SECURITY DEFINER RPC.
--      G57 C2 emsali (20260909150000_g57_set_own_consent_aal2.sql, "1b. MFA aal2 kapısı" bloğu):
--      mfa_aal2_kapisi RESTRICTIVE politikası DEFINER işlevlere işlemez; faktörlü hesap aal1
--      oturumunda yazamaz, faktörsüz hesap muaftır. Kullanıcı başına tavan 20 satırdır (sınırsız
--      büyümeyi keser). Sürüm biçiminin TEK kaynağı tablo CHECK'idir, kopya regex YOK: bozuk sürüm
--      check_violation olur ve 'gecersiz_surum' diye çevrilir. Sürüm istemci beyanıdır (G61 K2);
--      aynı sürümle tekrar çağrı hatasız ve satırsızdır (on conflict do nothing).
--   3. public.handle_new_user(): profil adı full_name yoksa Google'ın verdiği name alanına düşer.
--      Gövdenin geri kalanı G61 ile birebirdir: meta veri anahtarları ve 'register' / 'invite'
--      dalı DEĞİŞMEZ, 'oturum' kanalı yalnız hukuki_onay_ver ile yazılır.
--
-- DİĞER: hukuki_onay_ver okul verisi yazmaz ve üyelik ile abonelikten bağımsızdır; bu yüzden
-- abonelik kapısı taşımaz. supabase/tests/database/139_g105_abonelik_suresi.sql I grubu istisna
-- listesine (4) olarak gerekçesiyle yazılır (CLAUDE.md G105 kuralı (b)). Yeni platform yönetim
-- (admin önekli) işlevi eklenmez: G91 aal2 sayımı (45) değişmez. destek_yazma_bekci bu tabloyu kara
-- listede tutmaz: salt-okuma destek oturumunda 'salt_okuma', yazma onaylı oturumda geçer; bakım
-- duyurusunda 'bakim_modu'. İşlev G40 gereği üçlü revoke ile kurulur ve yalnız authenticated
-- rolüne açılır (service_role satırı G40 varsayılanıdır, ayrıca yazılmaz).
--
-- GERİ ALMA (rollback) — BU SIRAYLA (sıra zorunludur):
--
--   (1) İşlevi kaldır:
--   drop function if exists public.hukuki_onay_ver(text, text);
--
--   (2) ⚠ VERİ KAYBI: giriş sonrası kapıdan verilen onaylar (kanal = 'oturum' olan satırlar)
--       SİLİNİR. Eski CHECK bu satırlar duruyorken kurulamaz; bu yüzden (2) mutlaka (4)'ten ÖNCE
--       gelir:
--   delete from public.user_legal_acceptances where kanal = 'oturum';
--
--   (3) handle_new_user'ı G61 tanımına döndür (20260916100000_g61_hukuki_onay.sql'deki tanımın
--       TAMAMI; profil adı yalnız full_name) ve üçlü revoke'u yeniden yaz:
--   create or replace function public.handle_new_user()
--   returns trigger language plpgsql security definer set search_path = public as $$
--   declare
--     v_kanal text := new.raw_user_meta_data->>'legal_kanal';
--     v_aydinlatma text := new.raw_user_meta_data->>'legal_aydinlatma_surum';
--     v_kosullar text := new.raw_user_meta_data->>'legal_kosullar_surum';
--   begin
--     insert into public.profiles (id, full_name)
--     values (new.id, coalesce(new.raw_user_meta_data->>'full_name', ''));
--
--     -- G61 — kanal geçerli VE sürüm desene uyuyorsa satır; aksi hâlde o tür
--     -- ATLANIR (hesap yine açılır — kapı arayüzdedir, sunucu kaydeder). HİÇBİR
--     -- koşulda raise YOK (GoTrue signup 500'e düşmesin).
--     if v_kanal in ('register','invite') then
--       if v_aydinlatma ~ '^v[0-9]+\.[0-9]+-[0-9]{4}-[0-9]{2}$' and char_length(v_aydinlatma) <= 40 then
--         insert into public.user_legal_acceptances (user_id, metin_turu, surum, kanal)
--         values (new.id, 'platform_aydinlatma', v_aydinlatma, v_kanal);
--       end if;
--       if v_kosullar ~ '^v[0-9]+\.[0-9]+-[0-9]{4}-[0-9]{2}$' and char_length(v_kosullar) <= 40 then
--         insert into public.user_legal_acceptances (user_id, metin_turu, surum, kanal)
--         values (new.id, 'kullanim_kosullari', v_kosullar, v_kanal);
--       end if;
--     end if;
--     return new;
--   end; $$;
--   revoke all on function public.handle_new_user() from public, anon, authenticated;
--
--   (4) Eski CHECK'i geri kur:
--   alter table public.user_legal_acceptances drop constraint user_legal_acceptances_kanal_check, add constraint user_legal_acceptances_kanal_check check (kanal in ('register','invite'));

-- 1. kanal CHECK'i: 'oturum' eklenir (kısıt adı değişmez).
alter table public.user_legal_acceptances drop constraint user_legal_acceptances_kanal_check, add constraint user_legal_acceptances_kanal_check check (kanal in ('register','invite','oturum'));

-- 2. İşlev: spec §5.2 gövdesi birebir. STRICT değil (null → 'gecersiz_surum'), VOLATILE; EXECUTE
-- yalnız authenticated rolünde (anon ve PUBLIC yok). Tek regex kaynağı tablo CHECK'idir.
create function public.hukuki_onay_ver(p_aydinlatma_surum text, p_kosullar_surum text)
returns void
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'yetkisiz'; end if;
  -- G57 C2 emsali (K5 asimetrisi): mfa_aal2_kapisi bu DEFINER islevi kapsamaz;
  -- faktorlu hesap aal1'de yazamaz, faktorsuz hesap muaftir.
  if not (coalesce((select auth.jwt() ->> 'aal'), 'aal1') = 'aal2'
          or not (select public.mfa_dogrulanmis_faktor_var())) then
    raise exception 'yetkisiz';
  end if;
  if p_aydinlatma_surum is null or p_kosullar_surum is null then raise exception 'gecersiz_surum'; end if;
  if (select count(*) from public.user_legal_acceptances where user_id = v_uid) >= 20 then
    raise exception 'limit_asildi';
  end if;
  begin
    insert into public.user_legal_acceptances (user_id, metin_turu, surum, kanal)
    values (v_uid, 'platform_aydinlatma', p_aydinlatma_surum, 'oturum'),
           (v_uid, 'kullanim_kosullari', p_kosullar_surum, 'oturum')
    on conflict on constraint user_legal_acceptances_tekil do nothing;
  exception when check_violation then
    raise exception 'gecersiz_surum';
  end;
end; $$;
comment on function public.hukuki_onay_ver(text, text) is 'G108 — giris sonrasi hukuki onay kapisi: hesap sahibi guncel platform metin surumlerini onaylar (kanal=oturum). Hesap duzeyi; organizasyon ve abonelikten bagimsiz (139 I grubu istisnasi). Surum istemci beyanidir; bicim tablo CHECK i, tavan 20 satir.';
revoke all on function public.hukuki_onay_ver(text, text) from public, anon, authenticated;
grant execute on function public.hukuki_onay_ver(text, text) to authenticated;

-- 3. handle_new_user: G61 gövdesi AYNEN; tek fark profil satırı (full_name yoksa name, o da yoksa
-- boş dize). Meta veri anahtarları, 'register' / 'invite' dalı ve sürüm deseni değişmez.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_kanal text := new.raw_user_meta_data->>'legal_kanal';
  v_aydinlatma text := new.raw_user_meta_data->>'legal_aydinlatma_surum';
  v_kosullar text := new.raw_user_meta_data->>'legal_kosullar_surum';
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', ''));

  -- G61 — kanal geçerli VE sürüm desene uyuyorsa satır; aksi hâlde o tür
  -- ATLANIR (hesap yine açılır — kapı arayüzdedir, sunucu kaydeder). HİÇBİR
  -- koşulda raise YOK (GoTrue signup 500'e düşmesin).
  if v_kanal in ('register','invite') then
    if v_aydinlatma ~ '^v[0-9]+\.[0-9]+-[0-9]{4}-[0-9]{2}$' and char_length(v_aydinlatma) <= 40 then
      insert into public.user_legal_acceptances (user_id, metin_turu, surum, kanal)
      values (new.id, 'platform_aydinlatma', v_aydinlatma, v_kanal);
    end if;
    if v_kosullar ~ '^v[0-9]+\.[0-9]+-[0-9]{4}-[0-9]{2}$' and char_length(v_kosullar) <= 40 then
      insert into public.user_legal_acceptances (user_id, metin_turu, surum, kanal)
      values (new.id, 'kullanim_kosullari', v_kosullar, v_kanal);
    end if;
  end if;
  return new;
end; $$;
-- G40: create or replace ACL'yi korur; kural gereği üçlü revoke yine açık yazılır.
revoke all on function public.handle_new_user() from public, anon, authenticated;
