-- G69 Dalga F-1 — rapor 70 §5 açık kalemleri #1 (ön kayıt TCKN'si) + #3
-- (log_staff_export üyelik ön kapısı) kapanışı. Spec: docs/superpowers/
-- specs/2026-09-18-g69-veri-disa-aktarma-design.md (Rev. 3). Plan: docs/
-- superpowers/plans/2026-09-18-g69-veri-disa-aktarma.md "Dalga F" → "F-1".
-- Kullanıcı kararları (2026-09-19): #1 ön kayıt TCKN'si pakete GİRER · #3
-- üyelik ön kapısı EKLENİR. Taban: 20260918110000_g69_veri_disa_aktarma.sql
-- §2 (export_organization_pii, satır 212-278) ve §3 (log_staff_export,
-- satır 283-335) — gövdeler BİREBİR kopyalanıp yalnız açıklanan iki yerde
-- genişletildi; KAPI 1/2/3 ifadeleri, MFA fail-open mantığı, hız sınırı
-- anahtarları ve denetim eylem kataloğu (`data.exported` / `pii.viewed`)
-- DEĞİŞMEDİ.
--
-- (1) export_organization_pii — dönüşe üçüncü bir anahtar eklendi: `prereg`
--     (`prereg_submissions.id` + `child_national_id`, `organization_id = org
--     and deleted_at is null` ile süzülür — `guardians` gibi silinmiş satır
--     süzülür, `drivers`'ın aksine). Audit diff'ine `prereg` sayısı eklendi.
--     `children` anahtarı YİNE YOK (children.national_id sütunu yok).
--
-- (2) log_staff_export — `gecersiz_girdi` kapılarından SONRA, `staff_members`
--     select'inden ÖNCE yeni bir üyelik ön kapısı: çağıran org'un ÜYESİ
--     değilse (`current_role(org) is null`) `yetkisiz` alır — eskiden
--     `staff_id` var/yok farkını (varlık oracle'ı) org dışı bir çağıranın da
--     görebilmesi kabul edilmişti (spec §2 Rev. 1/2), Rev. 3 bu kapıyı
--     kapatır. Org ÜYESİ olan çağıran (zaten personel listesini görebilen)
--     olmayan bir staff_id için `bulunamadi` almaya DEVAM eder — bu davranış
--     DEĞİŞMEDİ.
--
-- Grant modeli KAPALI (CLAUDE.md G40, teknik-mimari §4.6): her iki fonksiyon
-- için de üçlü `revoke all … from public, anon, authenticated` + tek `grant
-- execute … to authenticated`; `service_role`'a HİÇBİR grant YOK (20260918110000
-- kalıbı AYNEN). Yeni tablo YOK, denetim eylem kataloğu DEĞİŞMEDİ.
--
-- GERİ ALMA (rollback): aşağıdaki iki `create or replace function`'ı
-- 20260918110000_g69_veri_disa_aktarma.sql §2 (satır 212-278) ve §3 (satır
-- 283-335) gövdeleriyle AYNEN (bu dosyanın eklediği `v_prereg`/`prereg`
-- anahtarı ve üyelik ön kapısı OLMADAN) yeniden `create or replace` et — bu
-- iki fonksiyonun ACL'i (üçlü revoke + tek grant) `create or replace` ile
-- KORUNUR, tekrar basılması GEREKMEZ.

-- ════════════════════════════════════════════════════════════════════
-- 1. export_organization_pii(p jsonb) — DEFINER. Dönüşe `prereg` eklendi.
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
  v_prereg jsonb;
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

  -- G69-F-1 (rapor 70 §5 #1, kullanıcı kararı 2026-09-19) — ön kayıt TCKN'si
  -- pakete GİRER. `prereg_submissions`ta `deleted_at` SÜTUNU VARDIR,
  -- `guardians` gibi süzülür (`drivers`'ın aksine — dosya başı ayrımı).
  v_prereg := coalesce((
    select jsonb_agg(jsonb_build_object('id', id, 'child_national_id', child_national_id) order by id)
    from prereg_submissions
    where organization_id = v_org and deleted_at is null
  ), '[]'::jsonb);

  -- KAPI 4: audit — SÖZLEŞME 4 (b). Tek satır, toplu görüntüleme.
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'pii.viewed', 'organization', v_org,
    jsonb_build_object(
      'kapsam', 'toplu',
      'guardians', jsonb_array_length(v_guardians),
      'drivers', jsonb_array_length(v_drivers),
      'prereg', jsonb_array_length(v_prereg)
    ));

  return jsonb_build_object('guardians', v_guardians, 'drivers', v_drivers, 'prereg', v_prereg);
end;
$$;

revoke all on function public.export_organization_pii(jsonb) from public, anon, authenticated;
grant  execute on function public.export_organization_pii(jsonb) to authenticated;

-- ════════════════════════════════════════════════════════════════════
-- 2. log_staff_export(p jsonb) — DEFINER. Üyelik ön kapısı eklendi.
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

  -- G69-F-1 (rapor 70 §5 #3, kullanıcı kararı 2026-09-19) — üyelik ön kapısı:
  -- org dışı çağıran için varlık oracle'ı KAPANDI (üyeliği olmayan çağıran
  -- artık `bulunamadi` DEĞİL `yetkisiz` alır); org ÜYESİ olan çağıran
  -- (zaten personel listesini görebilen) olmayan bir id için `bulunamadi`
  -- almaya DEVAM eder.
  if public.current_role(v_org) is null then
    raise exception 'yetkisiz';
  end if;

  -- `staff_members`ta `deleted_at` YOKTUR ve `active = false` satır
  -- BULUNAMADI SAYILMAZ (arşivli personelin de verisi verilir) — süzgeç
  -- yalnız id + organization_id (dosya başı yorumu, Şema Gerçekleri).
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
