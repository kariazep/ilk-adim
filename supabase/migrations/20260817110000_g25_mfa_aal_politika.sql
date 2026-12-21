-- G25 Faz 2 — iki aşamalı doğrulama (TOTP 2FA): tüm RLS'li public tablolara
-- opted-in **aal2 restrictive** politikası. Kaynak: docs/plans/25-iki-asamali-
-- dogrulama.md Faz 2 + M1 katman-2 ("Veritabanı kapısı": Supabase dokümanındaki
-- "opted-in" restrictive RLS deseni — verified faktörü olan kullanıcı aal1
-- JWT ile HİÇBİR veriye erişemez; faktörü olmayan kullanıcı — ör. veli —
-- etkilenmez).
--
-- ⚠ Supabase dokümanındaki "opted-in" şablonundan İKİ ZORUNLU SAPMA (Opus
-- ön-uçuş ölçümü, prod DB üzerinde doğrulandı):
--
-- (1) `coalesce(...,'aal1')` — `array[null]::text[] <@ array['aal1','aal2']`
-- Postgres'te **FALSE** döner (NULL değil). Şablon aynen kullanılsaydı `aal`
-- claim'i taşımayan HER JWT reddedilirdi; mevcut 64 pgTAP dosyası
-- `request.jwt.claims`'e `aal` KOYMUYOR (`02_domain_core.sql:43-44`) ⇒ toptan
-- kırılırdı. `coalesce` Supabase'in kendi cümlesiyle birebir aynı semantiktir
-- ("JWTs without an `aal` claim are at the `aal1` level") ve güvenlik açığı
-- yaratmaz (faktörü olan kullanıcı sağ tarafın `array['aal2']` dalına düşer).
--
-- (2) `security definer` yardımcı fonksiyon — `has_table_privilege
-- ('authenticated','auth.mfa_factors','select')` = **false**; policy'ler
-- çağıran rolün yetkisiyle değerlendirildiğinden dokümanın doğrudan `from
-- auth.mfa_factors` alt-sorgusu `42501 permission denied` ile çökerdi.
-- `postgres` rolü SELECT yetkisine ve `rolbypassrls`'e sahip (`auth.
-- mfa_factors`'ta RLS AÇIK) ⇒ definer fonksiyon doğru yol.
--
-- GELECEK TABLOLARIN OTOMATİK POLİTİKA ALMAYACAĞI AÇIKÇA: bu migration
-- çalıştığı anda RLS açık olan public tablolara politika ekler; bu
-- migration'dan SONRA oluşturulan yeni tablolar bu politikayı OTOMATİK
-- ALMAZ — her yeni migration'ın kendi `mfa_aal2_kapisi` politikasını
-- eklemesi GEREKİR. Sigorta pgTAP bekçi assert'idir (S4 kartı, "her RLS'li
-- tablonun aal2 restrictive politikası var mı").
--
-- İskelet emsali: 20260816100000_g24_uyari_sema.sql:1-62 (başlık/GERİ ALMA
-- biçimi), 20260815100000_g23_sinif_uyelik.sql:87-89 (`(select public.
-- current_teacher_class_ids())` alt-sorgu sarmalaması kalıbı).
--
-- GERİ ALMA:
--   do $$
--   declare t record;
--   begin
--     for t in
--       select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
--        where n.nspname = 'public' and c.relkind = 'r' and c.relrowsecurity
--     loop
--       execute format('drop policy if exists mfa_aal2_kapisi on public.%I', t.relname);
--     end loop;
--   end $$;
--   drop function if exists public.mfa_dogrulanmis_faktor_var();

-- ════════════════════════════════════════════════════════════════════
-- 1. mfa_dogrulanmis_faktor_var() — security definer yardımcı fonksiyon.
--    `authenticated` rolünün `auth.mfa_factors`'ta SELECT yetkisi olmadığı
--    için (K2 yukarıda) doğrudan alt-sorgu yerine bu fonksiyon kullanılır.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.mfa_dogrulanmis_faktor_var()
returns boolean
language sql
stable
security definer
set search_path = auth, public
as $$
  select exists (
    select 1 from auth.mfa_factors
     where user_id = (select auth.uid()) and status = 'verified'
  );
$$;

-- ⚠ role_can DERSİ (20260816100000_g24_uyari_sema.sql başlığı): policy'den
-- ÇAĞRILAN fonksiyona `authenticated` EXECUTE verilmezse politika
-- değerlendirmesi `permission denied` ile ÇÖKER. Bu yüzden ÜÇLÜ revoke
-- UYGULANMAZ — yalnız public/anon'dan çekilir.
revoke execute on function public.mfa_dogrulanmis_faktor_var() from public, anon;
grant execute on function public.mfa_dogrulanmis_faktor_var() to authenticated, service_role;

-- ════════════════════════════════════════════════════════════════════
-- 2. mfa_aal2_kapisi — tüm RLS'li public tablolara restrictive politika.
--    DO döngüsü ZORUNLU (elle tablo listesi YASAK, K3: prod şeması dal
--    ucundan geride, elle liste kaçınılmaz olarak eksik olur).
--
--    Politika adı SABİT `mfa_aal2_kapisi` — S4'ün bekçi assert'i bu ada
--    dayanır.
--
--    `(select public.mfa_dogrulanmis_faktor_var())` sarmalaması BİLEREK:
--    RLS'te alt-sorgu sarmalaması ifadeyi satır-başına değil ifade-başına
--    değerlendirtir (deponun `in (select public.current_teacher_class_ids())`
--    kalıbı, `20260815100000:87-89`).
--
--    `with check` YAZILMAZ: `create policy` komut belirtmediğinde `for all`
--    'dur ve `with check` verilmediğinde Postgres `using` ifadesini
--    INSERT/UPDATE için de uygular — istenen davranış budur.
--
--    `to authenticated`: `anon` ve `service_role` etkilenmez (service_role
--    zaten RLS bypass eder).
-- ════════════════════════════════════════════════════════════════════

do $$
declare
  t record;
  v_sayac int := 0;
begin
  for t in
    select c.relname
      from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relkind = 'r' and c.relrowsecurity
     order by c.relname
  loop
    execute format('drop policy if exists mfa_aal2_kapisi on public.%I', t.relname);
    execute format($f$
      create policy mfa_aal2_kapisi on public.%I
        as restrictive
        to authenticated
        using (
          coalesce((select auth.jwt() ->> 'aal'), 'aal1') = 'aal2'
          or not (select public.mfa_dogrulanmis_faktor_var())
        )
    $f$, t.relname);
    v_sayac := v_sayac + 1;
  end loop;
  raise notice 'G25: % tabloya mfa_aal2_kapisi restrictive politikasi eklendi', v_sayac;
  if v_sayac = 0 then
    raise exception 'G25: RLS acik public tablo BULUNAMADI -- kor-tarama, migration yanlis';
  end if;
end $$;
