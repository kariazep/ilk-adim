-- G61 Dalga A — hesap sahibinin platform hukuki metin onayları.
-- Spec: docs/superpowers/specs/2026-09-16-g61-giris-deneyimi-design.md §2.4.
-- Geri alma (rollback):
--   drop trigger if exists destek_yazma_bekci on public.user_legal_acceptances;
--   drop policy if exists mfa_aal2_kapisi on public.user_legal_acceptances;
--   drop table if exists public.user_legal_acceptances;
--   create or replace function public.handle_new_user()
--   returns trigger language plpgsql security definer set search_path = public as $$
--   begin
--     insert into public.profiles (id, full_name)
--     values (new.id, coalesce(new.raw_user_meta_data->>'full_name', ''));
--     return new;
--   end; $$;
--
-- organization_id KOLONU YOK — hesap düzeyi tablo (`profiles`/`rate_limits`/
-- `mfa_recovery_codes` ailesi, teknik-mimari §7.2u); §4 "ilk kolon org_id"
-- kuralının bilinçli istisnası. Yazma YALNIZ handle_new_user tetikleyicisiyle
-- (DEFINER); istemcinin yazma/silme yolu YOK (RLS yazma politikası yok +
-- yalnız SELECT grant). Sürüm istemci beyanıdır; sunucu kapısı zaman damgası
-- (now()) + biçim CHECK'idir (spec §0 gerekçesi).

create table public.user_legal_acceptances (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  metin_turu text not null check (metin_turu in ('platform_aydinlatma','kullanim_kosullari')),
  surum text not null check (surum ~ '^v[0-9]+\.[0-9]+-[0-9]{4}-[0-9]{2}$' and char_length(surum) <= 40),
  kanal text not null check (kanal in ('register','invite')),
  accepted_at timestamptz not null default now(),
  constraint user_legal_acceptances_tekil unique (user_id, metin_turu, surum)
);
comment on table public.user_legal_acceptances is
  'G61 — hesap sahibinin platform hukuki metin onaylari (platform_aydinlatma okundu / kullanim_kosullari kabul). organization_id YOK: hesap duzeyi. Yazma yalniz handle_new_user tetikleyicisi; istemci yazamaz/silemez.';

alter table public.user_legal_acceptances enable row level security;
create policy "user_legal_acceptances_select_own" on public.user_legal_acceptances
  for select using (user_id = auth.uid());
-- yazma politikası BİLEREK YOK.
grant select on public.user_legal_acceptances to authenticated;  -- G40 kapalı model: açık grant

-- Kör-tarama bekçisi (66_mfa_aal_politika.sql assert #11): RLS açık HER public
-- tabloda mfa_aal2_kapisi RESTRICTIVE politikası aranır (20260914100000_g60b_
-- platform_duyuru.sql emsali). Test fikstüründeki hesapların doğrulanmış MFA
-- faktörü YOK — `mfa_dogrulanmis_faktor_var()` false döner, restrictive
-- politika koşulsuz geçer; gerçek kullanımda yalnız MFA'sı olan ama aal1
-- oturumdaki kullanıcı SELECT'te engellenir (opted-in kapı, erişim yolu
-- değişmez).
create policy mfa_aal2_kapisi on public.user_legal_acceptances as restrictive to authenticated
  using (
    coalesce((select auth.jwt() ->> 'aal'), 'aal1') = 'aal2'
    or not (select public.mfa_dogrulanmis_faktor_var())
  );

-- Kör-tarama bekçisi (90_g38_destek_oturumu.sql assert #53): public
-- şemasındaki HER r/p tablo destek_yazma_bekci trigger'ı taşır (istisna
-- listesi 4 log/oturum tablosuyla SINIRLI; bu tablo listede DEĞİL).
-- v_uid null ise (GoTrue'nun doğrudan auth.users INSERT'i / bu migrationʼın
-- kendi handle_new_user tetikleyicisi / bu dosyanın pgTAP fikstürü) sıfır
-- maliyetle geçer; istemcinin zaten yazma yolu YOK.
create trigger destek_yazma_bekci
  before insert or update or delete or truncate on public.user_legal_acceptances
  for each statement execute function public.destek_yazma_bekci();

-- handle_new_user genişler: profil satırından SONRA meta verideki onaylar.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_kanal text := new.raw_user_meta_data->>'legal_kanal';
  v_aydinlatma text := new.raw_user_meta_data->>'legal_aydinlatma_surum';
  v_kosullar text := new.raw_user_meta_data->>'legal_kosullar_surum';
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', ''));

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
-- G40 §4.2 md.8 — fonksiyon migration'ı üçlü revoke yazar (create or replace
-- ACL'yi korur; kural gereği yine açık yazılır). Trigger çağrısı EXECUTE
-- istemez (G40 sonrası signup çalışmaya devam etti — hafıza notu).
revoke all on function public.handle_new_user() from public, anon, authenticated;
