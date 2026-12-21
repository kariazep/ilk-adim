-- G69 Dalga A — Veri dışa aktarma (okul veri paketi + personel veri paketi):
-- üç DEFINER RPC — `log_organization_export` / `export_organization_pii` /
-- `log_staff_export`. Kaynak: docs/superpowers/specs/2026-09-18-g69-veri-
-- disa-aktarma-design.md §1 (K2 Rev. 1) + §2 (BAĞLAYICI sözleşme). Plan:
-- docs/superpowers/plans/2026-09-18-g69-veri-disa-aktarma.md "Dalga A".
-- İskelet: 20260918100000_g68_veliler_rpc.sql (jsonb `p` alan DEFINER RPC
-- kalıbı — uuid cast'in `exception when invalid_text_representation`
-- sarmalı, başlık yorumu biçimi, üçlü revoke + tek grant), 20260821120000_
-- g26_haklar_export.sql (`log_data_export` — audit_log insert sütun sırası
-- + `data.exported` kalıbı), 20260803150000_rate_limit_fn.sql
-- (`rate_limit_hit` — yalnız `service_role`'a grant, DEFINER gövdesinden
-- çağrılır), 20260817110000_g25_mfa_aal_politika.sql (`mfa_dogrulanmis_
-- faktor_var()` + `coalesce(auth.jwt()->>'aal','aal1')` kalıbı),
-- 20260901100000_g43_askiya_alma.sql (`current_role(org)`),
-- 20260813120000_g21_sofor_rpc.sql (`pii.viewed` audit kalıbı).
--
-- K2 Rev. 1 (MFA fail-open, kullanıcı kararı 2026-09-18 "MFA zorunlu
-- olmasın" — G32 "MFA isteğe bağlı" ile aynı duruş): depodaki RLS
-- `mfa_aal2_kapisi` kalıbıyla AYNI mantık burada bir DEFINER RPC kapısına
-- taşınır — MFA KURMUŞ (doğrulanmış faktörü olan) bir kurucu `aal1`
-- oturumla çağırırsa `mfa_gerekli` ile reddedilir; MFA KURMAMIŞ bir kurucu
-- `aal1` oturumla GEÇER (fail-open — zorunluluk yok, yalnız MFA kurmuşsa
-- doğrulama ister). İfade: `coalesce(auth.jwt()->>'aal','aal1') <> 'aal2'
-- and public.mfa_dogrulanmis_faktor_var()` → yalnız bu ikisi BİRLİKTE
-- sağlanınca reddedilir.
--
-- KESİN KAPI SIRASI:
--   `log_organization_export` : (1) yetkisiz (2) mfa_gerekli
--                                (3) gecersiz_girdi (4) hiz_siniri (5) audit
--   `export_organization_pii` : (1) yetkisiz (2) mfa_gerekli
--                                (3) hiz_siniri (4) audit (okur + döner)
--   `log_staff_export`        : (1) bulunamadi (2) yetkisiz (3) hiz_siniri
--                                (4) audit — MFA KAPISI YOKTUR (yalnız okul
--                                paketi ve PII RPC'sinde var, spec §2).
--
-- Kapalı hata kodu kümesi (SQLSTATE P0001, mesaj = kodun kendisi, ek metin
-- YOK): `yetkisiz` · `mfa_gerekli` · `gecersiz_girdi` · `hiz_siniri` ·
-- `bulunamadi`.
--
-- ŞEMA GERÇEKLERİ (spec §0 keşif + bu migration'ın doğrulaması):
--   * `children` (20260727221226_domain_core.sql:38-56) `deleted_at` VAR
--     ama `national_id` SÜTUNU YOKTUR — yalnız `guardians.national_id` ve
--     `drivers.national_id` vardır. Bu yüzden `export_organization_pii`
--     dönüşünde `children` ANAHTARI DA YOKTUR (dönüş yalnız `guardians` +
--     `drivers`, `children` tablosu HİÇ SORGULANMAZ); ön kayıt
--     `prereg_submissions.child_national_id` bu RPC'nin KAPSAMI DIŞINDADIR —
--     istemci ön kayıt sayfasını RLS ile kendisi okur (spec §2b, Rev. 2).
--   * `guardians` (aynı dosya:62-75) `deleted_at` VAR, `national_id` VAR.
--   * `drivers` (20260813100000_g21_sofor_sema.sql:56-90) `deleted_at`
--     SÜTUNU YOKTUR — arşivli/pasif (`status <> 'active'`) şoförler de
--     pakete GİRER, süzgeç yalnız `organization_id`.
--   * `staff_members` (20260806130000_personel_sema.sql:43-63) `deleted_at`
--     SÜTUNU YOKTUR, `active boolean` VAR — `active = false` satır
--     `bulunamadi` SAYILMAZ (arşivli personelin de verisi verilir), süzgeç
--     yalnız `id + organization_id`.
--
-- Grant modeli KAPALI (CLAUDE.md G40, teknik-mimari §4.6): üç fonksiyon için
-- de üçlü `revoke all … from public, anon, authenticated` + tek `grant
-- execute … to authenticated`; `service_role`'a HİÇBİR grant YOK (G68
-- kalıbı — 20260918100000; G26'nın eski `to authenticated, service_role`
-- kalıbı KOPYALANMADI). `rate_limit_hit`'in kendi grant'ına (yalnız
-- `service_role`) DOKUNULMADI — DEFINER gövdesinden yapılan çağrı fonksiyon
-- SAHİBİ (`postgres`) yetkisiyle çalışır, çağıranın rolüyle DEĞİL.
--
-- GERİ ALMA (rollback):
--   drop function if exists public.log_staff_export(jsonb);
--   drop function if exists public.export_organization_pii(jsonb);
--   drop function if exists public.log_organization_export(jsonb);

-- ════════════════════════════════════════════════════════════════════
-- 1. log_organization_export(p jsonb) — DEFINER. Veri döndürmez.
--    p = {organization_id, paketler: text[], hassas: {tckn, saglik}}
-- ════════════════════════════════════════════════════════════════════

create or replace function public.log_organization_export(p jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_paketler text[];
  v_hassas jsonb;
  v_tckn_j jsonb;
  v_saglik_j jsonb;
  v_tckn boolean;
  v_saglik boolean;
begin
  begin
    v_org := nullif(p->>'organization_id', '')::uuid;
  exception when invalid_text_representation then
    raise exception 'gecersiz_girdi';
  end;

  if v_org is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- KAPI 1: yalnız owner (org.audit ile aynı rol kümesi, spec §1 K2).
  if public.current_role(v_org) is distinct from 'owner' then
    raise exception 'yetkisiz';
  end if;

  -- KAPI 2: mfa_gerekli — fail-open (K2 Rev. 1, dosya başı yorumu).
  if coalesce((select auth.jwt() ->> 'aal'), 'aal1') <> 'aal2'
     and public.mfa_dogrulanmis_faktor_var() then
    raise exception 'mfa_gerekli';
  end if;

  -- KAPI 3: gecersiz_girdi — üye olmayan çağırana girdi-şekli oracle'ı
  -- verilmemesi için `paketler`/`hassas` doğrulamasının TAMAMI KAPI 1/2'den
  -- SONRA yapılır. Kapalı küme (10 ad), `NOT IN (select …)` KULLANILMAZ
  -- (Aşama 7 NULL tuzağı dersi) — `<> all (array[...])` NULL içermeyen
  -- sabit bir dizi ile karşılaştırır.
  --
  -- `paketler`: (a) anahtar yok ya da dizi değil → gecersiz_girdi
  -- (`coalesce(jsonb_typeof(...), '')` — anahtar YOKSA `jsonb_typeof` SQL
  -- NULL döner ve çıplak `<>` de NULL olur, mevcut `if` sessizce geçerdi;
  -- `coalesce` bu deliği kapatır). (b) herhangi bir eleman dize değilse
  -- (ör. JSON `null`, sayı, nesne) → gecersiz_girdi (aksi halde
  -- `jsonb_array_elements_text` `null` elemanda SQL NULL üretir, `<> all`
  -- NULL'a düşer ve kapı sessizce açılırdı — `{"paketler":[null]}` bu
  -- yüzden eskiden GEÇİYORDU). (c) boş dizi → gecersiz_girdi. (d) katalog
  -- dışı ad (boş dize `''` dahil) → gecersiz_girdi.
  if coalesce(jsonb_typeof(p->'paketler'), '') <> 'array' then
    raise exception 'gecersiz_girdi';
  end if;

  if exists (
    select 1 from jsonb_array_elements(p->'paketler') e
    where jsonb_typeof(e) <> 'string'
  ) then
    raise exception 'gecersiz_girdi';
  end if;

  v_paketler := array(select jsonb_array_elements_text(p->'paketler'));

  if array_length(v_paketler, 1) is null then
    raise exception 'gecersiz_girdi';
  end if;

  if exists (
    select 1 from unnest(v_paketler) x(ad)
    where x.ad is null or x.ad <> all (array[
      'ogrenciler', 'veliler', 'siniflar', 'personel', 'yoklama', 'mali',
      'servis', 'kayit_kura', 'iletisim', 'kvkk'
    ])
  ) then
    raise exception 'gecersiz_girdi';
  end if;

  -- `hassas`: anahtar yok ya da JSON `null` → iki bayrak da `false`, HATA
  -- YOK. Nesne DEĞİLSE (dizi/dize/sayı/boolean) → gecersiz_girdi.
  -- `tckn`/`saglik` alanlarının HER BİRİ: yok ya da JSON `null` → `false`;
  -- `boolean` → değerin kendisi (tip doğrulandıktan SONRA cast edilir,
  -- 22P02 çağırana ASLA sızmaz); başka her tip (ör. `"evet"`, `1`) →
  -- gecersiz_girdi.
  v_hassas := p->'hassas';

  if v_hassas is null or jsonb_typeof(v_hassas) = 'null' then
    v_tckn := false;
    v_saglik := false;
  else
    if jsonb_typeof(v_hassas) <> 'object' then
      raise exception 'gecersiz_girdi';
    end if;

    v_tckn_j := v_hassas->'tckn';
    if v_tckn_j is null or jsonb_typeof(v_tckn_j) = 'null' then
      v_tckn := false;
    elsif jsonb_typeof(v_tckn_j) = 'boolean' then
      v_tckn := (v_hassas->>'tckn')::boolean;
    else
      raise exception 'gecersiz_girdi';
    end if;

    v_saglik_j := v_hassas->'saglik';
    if v_saglik_j is null or jsonb_typeof(v_saglik_j) = 'null' then
      v_saglik := false;
    elsif jsonb_typeof(v_saglik_j) = 'boolean' then
      v_saglik := (v_hassas->>'saglik')::boolean;
    else
      raise exception 'gecersiz_girdi';
    end if;
  end if;

  -- KAPI 4: hiz_siniri — saatlik pencere, eşik 20 (sayaç BAŞARILI
  -- çağrılarda da artar, kapı insert'ten önce değerlendirilir).
  if public.rate_limit_hit('export:' || v_org::text, date_trunc('hour', now())) > 20 then
    raise exception 'hiz_siniri';
  end if;

  -- KAPI 5: audit — SÖZLEŞME 4 (a). Serbest metin/PII diff'e YAZILMAZ.
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'data.exported', 'organization', v_org,
    jsonb_build_object(
      'paketler', to_jsonb(v_paketler),
      'hassas', jsonb_build_object('tckn', v_tckn, 'saglik', v_saglik)
    ));
end;
$$;

revoke all on function public.log_organization_export(jsonb) from public, anon, authenticated;
grant  execute on function public.log_organization_export(jsonb) to authenticated;

-- ════════════════════════════════════════════════════════════════════
-- 2. export_organization_pii(p jsonb) — DEFINER. TCKN toplu açığa çıkarma.
--    p = {organization_id}. `stable` İŞARETLENMEZ (audit_log'a YAZIYOR).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.export_organization_pii(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_guardians jsonb;
  v_drivers jsonb;
begin
  begin
    v_org := nullif(p->>'organization_id', '')::uuid;
  exception when invalid_text_representation then
    raise exception 'gecersiz_girdi';
  end;

  if v_org is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- KAPI 1 ve KAPI 2: log_organization_export'takiyle BİREBİR AYNI ifade.
  if public.current_role(v_org) is distinct from 'owner' then
    raise exception 'yetkisiz';
  end if;

  if coalesce((select auth.jwt() ->> 'aal'), 'aal1') <> 'aal2'
     and public.mfa_dogrulanmis_faktor_var() then
    raise exception 'mfa_gerekli';
  end if;

  -- KAPI 3: hiz_siniri — ayrı anahtar (export-pii), aynı 20/saat eşiği.
  if public.rate_limit_hit('export-pii:' || v_org::text, date_trunc('hour', now())) > 20 then
    raise exception 'hiz_siniri';
  end if;

  v_guardians := coalesce((
    select jsonb_agg(jsonb_build_object('id', id, 'national_id', national_id) order by id)
    from guardians
    where organization_id = v_org and deleted_at is null
  ), '[]'::jsonb);

  -- `drivers` tablosunda `deleted_at` SÜTUNU YOKTUR — süzgeç yalnız
  -- organization_id (arşivli/pasif şoför de pakete girer, dosya başı yorumu).
  v_drivers := coalesce((
    select jsonb_agg(jsonb_build_object('id', id, 'national_id', national_id) order by id)
    from drivers
    where organization_id = v_org
  ), '[]'::jsonb);

  -- KAPI 4: audit — SÖZLEŞME 4 (b). Tek satır, toplu görüntüleme.
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'pii.viewed', 'organization', v_org,
    jsonb_build_object(
      'kapsam', 'toplu',
      'guardians', jsonb_array_length(v_guardians),
      'drivers', jsonb_array_length(v_drivers)
    ));

  return jsonb_build_object('guardians', v_guardians, 'drivers', v_drivers);
end;
$$;

revoke all on function public.export_organization_pii(jsonb) from public, anon, authenticated;
grant  execute on function public.export_organization_pii(jsonb) to authenticated;

-- ════════════════════════════════════════════════════════════════════
-- 3. log_staff_export(p jsonb) — DEFINER. Veri döndürmez, MFA KAPISI YOK.
--    p = {organization_id, staff_id}
-- ════════════════════════════════════════════════════════════════════

create or replace function public.log_staff_export(p jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_staff uuid;
  v_user uuid;
  v_yol text;
begin
  begin
    v_org := nullif(p->>'organization_id', '')::uuid;
    v_staff := nullif(p->>'staff_id', '')::uuid;
  exception when invalid_text_representation then
    raise exception 'gecersiz_girdi';
  end;

  if v_org is null or v_staff is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- `staff_members`ta `deleted_at` YOKTUR ve `active = false` satır
  -- BULUNAMADI SAYILMAZ (arşivli personelin de verisi verilir) — süzgeç
  -- yalnız id + organization_id (dosya başı yorumu, Şema Gerçekleri).
  -- `bulunamadi` kapısının yetki kapısından ÖNCE olması BİLİNÇLİ karardır:
  -- bu sıra bir varlık oracle'ı yaratır ama `staff_id` tahmin edilemez bir
  -- uuid olduğu için kabul edilmiştir (spec §2 kapı sırası) — DEĞİŞMEZ.
  select user_id into v_user
  from staff_members
  where id = v_staff and organization_id = v_org;

  if not found then
    raise exception 'bulunamadi';
  end if;

  -- Yol A: personelin kendisi. Yol B: yönetici (owner/admin). İkisi de
  -- değilse yetkisiz.
  if v_user is not null and v_user = auth.uid() then
    v_yol := 'kendi';
  elsif public.current_role(v_org) in ('owner', 'admin') then
    v_yol := 'yonetici';
  else
    raise exception 'yetkisiz';
  end if;

  if public.rate_limit_hit('export-staff:' || v_org::text, date_trunc('hour', now())) > 20 then
    raise exception 'hiz_siniri';
  end if;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'data.exported', 'staff', v_staff,
    jsonb_build_object('yol', v_yol));
end;
$$;

revoke all on function public.log_staff_export(jsonb) from public, anon, authenticated;
grant  execute on function public.log_staff_export(jsonb) to authenticated;
