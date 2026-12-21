-- G67-A/2 — akademik yıl devri: `academic_year_rollovers` tablosu + dört
-- DEFINER fonksiyon (`cari_egitim_yili` yardımcısı + `get_rollover_roster` /
-- `save_academic_year_rollover` / `apply_academic_year_rollover` RPC'leri).
-- Spec: docs/superpowers/specs/2026-09-17-g67-akademik-yil-devri-design.md §3.2.
-- Plan: docs/superpowers/plans/2026-09-17-g67-akademik-yil-devri.md "Dalga A".
--
-- Bu migration `20260917140000_g67_organization_settings.sql`nin (Sonnet-A)
-- yarattığı `organization_settings` tablosuna YALNIZ upsert yazar — kolon
-- adları/tipleri O migration'da SABİTLENDİ, burada DEĞİŞTİRİLMEZ (görev kartı
-- arayüz sözleşmesi).
--
-- Öneri istemcide üretilir (packages/shared/src/yil-devri.ts, saf modül —
-- Dalga B); burada YALNIZ okuma (roster), taslak yazma (save) ve kesin
-- uygulama (apply) var — G66 apply_distribution/save_distribution/
-- get_distribution_roster (20260917120000_g66_sube_dagitimi.sql) İLE AYNI
-- üçlü kalıp: kapı sırası, jsonb şekil denetimi (coalesce(jsonb_typeof(...),
-- '') <> ... fail-closed), `pg_advisory_xact_lock`, `not in (select` YASAK
-- (yalnız pozitif `in (select` + fail-closed `not exists`).
--
-- Yaş grubu deseni TEK literal — G66'nın apply_distribution'ındaki
-- (20260917120000:417) `E'^\\s*(\\d{1,2})\\s*-\\s*(\\d{1,2})\\s*[yY][aA][şŞsS]\\s*$'`
-- ile BİREBİR AYNI (parite testi: apps/web/tests/yas-grubu-sql-paritesi.test.ts
-- yalnız dosya adında 'g66_sube_dagitimi' geçen migration'ı tarar — bu dosyayı
-- GÖRMEZ, yeni bir literal İSE de eklenmez).
--
-- `destek_yazma_bekci` — G38 Task 3 kör-tarama bekçisi (90_g38_destek_
-- oturumu.sql assert 53) `public` şemasındaki HER r/p tabloda (4 istisna
-- HARİÇ) bu statement-level trigger'ı zorunlu kılar; `organization_settings`
-- (Sonnet-A) da AYNI trigger'ı bağladı — burada da bağlanır.
--
-- ⚠ Cari yıl türetimi TEK yerde yazılır:
-- `public.cari_egitim_yili(p_org uuid, p_bugun date default null)`. İkinci
-- parametre YALNIZ test edilebilirlik içindir (pgTAP sabit bir tarihle
-- gerçek fonksiyonu çağırabilsin, `now()`ye bağlı kalmasın) — üç RPC (roster/
-- save/apply) ve istemci TEK argümanla çağırır (`p_bugun` varsayılan `null`
-- -> davranış DEĞİŞMEZ). `save_organization_settings` (Sonnet-A) BU
-- yardımcıya bağımlı DEĞİL — yalnız istemcinin gönderdiği değeri doğrular/
-- yazar. Üç RPC (roster/save/apply) cari yılı YALNIZ bu yardımcıdan alır,
-- ikinci bir türetim YAZILMAZ. Eşik AĞUSTOS'tur (ay >= 8) — `@shared/
-- onboarding` `defaultAcademicYear` (0-tabanlı ay indeksi >= 7 = Ağustos)
-- İLE AYNI kural (G67-D1 B9 düzeltmesi). `20260816100000_g24_uyari_sema.sql`
-- teki `egitim_yili(date)` AYRI, kapsam DIŞI bir fonksiyondur — o hâlâ ay >= 9
-- kullanır (rapor `engeller`, bu migration'ın dosyaları arasında değil).
--
-- GERİ ALMA (rollback):
--   drop function if exists public.apply_academic_year_rollover(jsonb);
--   drop function if exists public.save_academic_year_rollover(jsonb);
--   drop function if exists public.get_rollover_roster(jsonb);
--   drop function if exists public.cari_egitim_yili(uuid, date);
--   drop table if exists public.academic_year_rollovers;

-- ════════════════════════════════════════════════════════════════════
-- 0. academic_year_rollovers — devir taslağı/uygulanmış kaydı.
-- ════════════════════════════════════════════════════════════════════

create table public.academic_year_rollovers (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  id uuid primary key default gen_random_uuid(),
  from_year text not null,
  to_year text not null,
  status text not null default 'draft' check (status in ('draft','applied')),
  criteria jsonb not null,
  result jsonb not null,
  result_hash text not null,
  seed text not null,
  created_by uuid references auth.users(id),
  applied_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint academic_year_rollovers_years_check check (
    from_year ~ '^\d{4}-\d{4}$' and to_year ~ '^\d{4}-\d{4}$'
    and split_part(to_year, '-', 1)::int = split_part(from_year, '-', 1)::int + 1
  )
);

-- Okul başına aynı `from_year` için en fazla BİR uygulanmış devir (F5).
create unique index academic_year_rollovers_applied_once
  on public.academic_year_rollovers (organization_id, from_year)
  where status = 'applied';
create index on public.academic_year_rollovers (organization_id);

create trigger set_updated_at before update on public.academic_year_rollovers
  for each row execute function public.set_updated_at();

alter table public.academic_year_rollovers enable row level security;

-- Yalnız `org.settings` (owner/admin) okur — devir kararları/plan içeriği
-- hassas bir yönetim aracı, `organization_settings`in tüm-üye select'inden
-- BİLİNÇLİ olarak FARKLI (spec §3.2).
create policy "academic_year_rollovers_yonetici_select" on public.academic_year_rollovers
  for select using (
    public.role_can(coalesce(public.current_role(organization_id), ''), 'org.settings')
  );

-- ⚠ G25 ZORUNLULUĞU (20260817110000:26-31) — bekçi 66 zorlar.
create policy mfa_aal2_kapisi on public.academic_year_rollovers
  as restrictive to authenticated
  using (coalesce((select auth.jwt() ->> 'aal'), 'aal1') = 'aal2'
         or not (select public.mfa_dogrulanmis_faktor_var()));

-- G38 destek yazma bekçisi (90_g38_destek_oturumu.sql kör-taraması ZORUNLU
-- kılar — bkz. dosya başı yorumu).
create trigger destek_yazma_bekci
  before insert or update or delete or truncate on public.academic_year_rollovers
  for each statement execute function public.destek_yazma_bekci();

-- Yazma policy'si YOK (yalnız RPC). anon HİÇBİR hak ALMAZ.
revoke all on table public.academic_year_rollovers from public, anon, authenticated;
grant select on table public.academic_year_rollovers to authenticated;
grant all on table public.academic_year_rollovers to service_role;

-- ════════════════════════════════════════════════════════════════════
-- 1. cari_egitim_yili(p_org uuid, p_bugun date default null) — STABLE
--    DEFINER. Tek türetim kaynağı. `p_bugun` YALNIZ test edilebilirlik
--    içindir (pgTAP sabit bir tarihle gerçek fonksiyonu çağırabilsin, `now()`
--    ye bağlı kalmasın) — istemci/diğer RPC'ler TEK argümanla çağırır
--    (varsayılan `null` -> bugünün tarihi, davranış DEĞİŞMEZ).
--    Yetki kapısı: ROL KISITI YOK — org bazında akademik yıl etiketi hassas
--    veri DEĞİLDİR (class-form-dialog/use-dagitim/kura dönemi varsayılanı
--    gibi TÜM roller için istemci doğrudan çağırır) — ama ÜYELİK ŞART (G67-B
--    A1 düzeltmesi): `current_role(p_org) is null` ⇔ çağıran bu org'un üyesi
--    DEĞİL, bu durumda org'un cari yılı sızdırılmaz.
-- ════════════════════════════════════════════════════════════════════

-- İmza değişti (`(uuid)` -> `(uuid, date)`) — `create or replace` farklı
-- imzalı bir fonksiyonu DEĞİŞTİRMEZ, YENİ bir fonksiyon yaratır ve eskisi
-- veritabanında ACL'siz/artık olarak kalırdı (95_g40_grant_paritesi.sql
-- bunu yakalar) — bu yüzden eski imza AÇIKÇA düşürülür.
drop function if exists public.cari_egitim_yili(uuid);

create or replace function public.cari_egitim_yili(p_org uuid, p_bugun date default null)
returns text
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_year text;
  v_bugun date;
  v_yil int;
begin
  if public.current_role(p_org) is null then
    raise exception 'yetkisiz';
  end if;

  select current_academic_year into v_year
  from public.organization_settings
  where organization_id = p_org;

  if v_year is not null then
    return v_year;
  end if;

  -- Satır yoksa bugünün tarihinden türet (İstanbul saati; `p_bugun` verilmişse
  -- ONU kullan — yalnız testler için): ay >= 8 (Ağustos) ise YYYY-(YYYY+1),
  -- değilse (YYYY-1)-YYYY — `@shared/onboarding` `defaultAcademicYear`in
  -- (0-tabanlı ay indeksi >= 7 = Ağustos) TEK SQL karşılığı (G67-D1 B9
  -- düzeltmesi, dosya başı yorumuna bkz.).
  v_bugun := coalesce(p_bugun, (timezone('Europe/Istanbul', now()))::date);
  v_yil := extract(year from v_bugun)::int;
  if extract(month from v_bugun)::int >= 8 then
    return v_yil::text || '-' || (v_yil + 1)::text;
  else
    return (v_yil - 1)::text || '-' || v_yil::text;
  end if;
end;
$$;

revoke execute on function public.cari_egitim_yili(uuid, date) from public;
revoke execute on function public.cari_egitim_yili(uuid, date) from anon;
revoke execute on function public.cari_egitim_yili(uuid, date) from authenticated;
grant  execute on function public.cari_egitim_yili(uuid, date) to authenticated;

-- ════════════════════════════════════════════════════════════════════
-- 2. get_rollover_roster(p jsonb) — STABLE DEFINER. p = {organization_id}.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.get_rollover_roster(p jsonb)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_cari_yil text;
  v_to_year text;
begin
  begin
    v_org := nullif(p->>'organization_id', '')::uuid;
  exception when invalid_text_representation then
    raise exception 'gecersiz_girdi';
  end;

  if v_org is null then
    raise exception 'gecersiz_girdi';
  end if;
  if not public.role_can(coalesce(public.current_role(v_org), ''), 'org.settings') then
    raise exception 'yetkisiz';
  end if;

  v_cari_yil := public.cari_egitim_yili(v_org);
  v_to_year := (split_part(v_cari_yil, '-', 1)::int + 1)::text
    || '-' || (split_part(v_cari_yil, '-', 1)::int + 2)::text;

  return jsonb_build_object(
    'cari_yil', v_cari_yil,
    'to_year', v_to_year,
    'cocuklar', coalesce((
      select jsonb_agg(jsonb_build_object(
        'child_id', ch.id,
        'first_name', ch.first_name,
        'last_name', ch.last_name,
        'birth_date', ch.birth_date,
        'gender', ch.gender,
        'special_education', ch.special_education,
        'status', ch.status,
        'class_id', ch.class_id,
        'family_key', (
          -- PostgreSQL'de min(uuid) YOK (G64 dersi) → sıralı array'in ilki.
          select (array_agg(cg.guardian_id order by cg.guardian_id))[1]
          from child_guardians cg
          where cg.child_id = ch.id)
      ) order by ch.last_name, ch.first_name)
      from children ch
      where ch.organization_id = v_org
        and ch.status in ('active', 'on_leave')
        and ch.deleted_at is null
        and ch.location_id in (select public.current_location_ids(v_org))
    ), '[]'::jsonb),
    'siniflar', coalesce((
      select jsonb_agg(jsonb_build_object(
        'class_id', c.id,
        'name', c.name,
        'capacity', c.capacity,
        'age_group', c.age_group,
        'academic_year', c.academic_year,
        'location_id', c.location_id,
        'shift', c.shift,
        'color', c.color,
        'ogretmen_sayisi', (
          select count(*) from class_teachers ct where ct.class_id = c.id),
        'cocuk_sayisi', (
          select count(*) from children c2
          where c2.class_id = c.id and c2.status in ('active', 'on_leave') and c2.deleted_at is null)
      ) order by c.name)
      from classes c
      where c.organization_id = v_org
        and c.deleted_at is null
        and c.academic_year = v_cari_yil
        and c.location_id in (select public.current_location_ids(v_org))
    ), '[]'::jsonb),
    'uygulanmis_devir_var', exists (
      select 1 from public.academic_year_rollovers
      where organization_id = v_org and from_year = v_cari_yil and status = 'applied'
    )
  );
end;
$$;

revoke execute on function public.get_rollover_roster(jsonb) from public;
revoke execute on function public.get_rollover_roster(jsonb) from anon;
revoke execute on function public.get_rollover_roster(jsonb) from authenticated;
grant  execute on function public.get_rollover_roster(jsonb) to authenticated;

-- ════════════════════════════════════════════════════════════════════
-- 3. save_academic_year_rollover(p jsonb) — DEFINER (taslak oluştur/güncelle).
--    p = {organization_id, id?, criteria, result, result_hash}
-- ════════════════════════════════════════════════════════════════════

create or replace function public.save_academic_year_rollover(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_id uuid;
  v_criteria jsonb := p->'criteria';
  v_result jsonb := p->'result';
  v_hash text := coalesce(p->>'result_hash', '');
  v_seed text;
  v_plan jsonb;
  v_kararlar jsonb;
  v_entry jsonb;
  v_kentry jsonb;
  v_keys text[];
  v_child_ids text[];
  v_from_year text;
  v_to_year text;
  v_row_org uuid;
  v_row_status text;
begin
  begin
    v_org := nullif(p->>'organization_id', '')::uuid;
    v_id := nullif(p->>'id', '')::uuid;
  exception when invalid_text_representation then
    raise exception 'gecersiz_girdi';
  end;

  if v_org is null then
    raise exception 'gecersiz_girdi';
  end if;
  if not public.role_can(coalesce(public.current_role(v_org), ''), 'org.settings') then
    raise exception 'yetkisiz';
  end if;

  -- ── criteria şekli (fail-closed coalesce(jsonb_typeof(...), '') <> ...,
  --    G66 save_distribution İLE AYNI kalıp) ───────────────────────────
  if coalesce(jsonb_typeof(v_criteria), '') <> 'object'
     or coalesce(jsonb_typeof(v_criteria->'plan'), '') <> 'array'
     or coalesce(jsonb_typeof(v_criteria->'kurallar'), '') <> 'object'
  then
    raise exception 'gecersiz_girdi';
  end if;
  if coalesce(jsonb_typeof(v_criteria->'referans_tarihi'), '') <> 'string'
     or (v_criteria->>'referans_tarihi') !~ '^\d{4}-\d{2}-\d{2}$'
  then
    raise exception 'gecersiz_girdi';
  end if;
  v_seed := v_criteria->>'seed';
  if coalesce(jsonb_typeof(v_criteria->'seed'), '') <> 'string' or v_seed !~ '^[0-9a-f]{64}$' then
    raise exception 'gecersiz_girdi';
  end if;

  v_plan := v_criteria->'plan';

  -- key benzersizliği (plan boşsa v_keys NULL — array_agg boş kümede NULL
  -- döner, aşağıdaki karşılaştırma bu yüzden NULL koruması ile sarılı).
  select array_agg(elem->>'key') into v_keys from jsonb_array_elements(v_plan) elem;
  if v_keys is not null
     and (select count(distinct k) from unnest(v_keys) k) <> array_length(v_keys, 1)
  then
    raise exception 'gecersiz_girdi';
  end if;

  -- plan satır şekli — key/name/capacity/age_group/location_id/shift/color/
  -- source_class_id (görev kartı §3.2 listesi BİREBİR).
  for v_entry in select * from jsonb_array_elements(v_plan) loop
    if coalesce(jsonb_typeof(v_entry->'key'), '') <> 'string'
       or btrim(coalesce(v_entry->>'key', '')) = ''
    then
      raise exception 'gecersiz_girdi';
    end if;
    if coalesce(jsonb_typeof(v_entry->'name'), '') <> 'string'
       or char_length(btrim(coalesce(v_entry->>'name', ''))) < 1
       or char_length(btrim(coalesce(v_entry->>'name', ''))) > 60
    then
      raise exception 'gecersiz_girdi';
    end if;
    if coalesce(jsonb_typeof(v_entry->'capacity'), 'null') not in ('null', 'number') then
      raise exception 'gecersiz_girdi';
    end if;
    if jsonb_typeof(v_entry->'capacity') = 'number'
       and ((v_entry->>'capacity')::numeric <> floor((v_entry->>'capacity')::numeric)
            or (v_entry->>'capacity')::numeric < 0 or (v_entry->>'capacity')::numeric > 200)
    then
      raise exception 'gecersiz_girdi';
    end if;
    -- age_group: null ya da YAŞ GRUBU DESENİNE uyan metin (serbest metin —
    -- ör. 'karışık' — burada REDDEDİLİR; apply_distribution'daki classes.
    -- age_group kısıt-yok okuması İLE KARIŞTIRILMAZ, bu ayrı bir alan).
    if coalesce(jsonb_typeof(v_entry->'age_group'), 'null') not in ('null', 'string') then
      raise exception 'gecersiz_girdi';
    end if;
    if jsonb_typeof(v_entry->'age_group') = 'string'
       and (v_entry->>'age_group') !~ E'^\\s*(\\d{1,2})\\s*-\\s*(\\d{1,2})\\s*[yY][aA][şŞsS]\\s*$'
    then
      raise exception 'gecersiz_girdi';
    end if;
    if coalesce(jsonb_typeof(v_entry->'location_id'), 'null') not in ('null', 'string') then
      raise exception 'gecersiz_girdi';
    end if;
    if jsonb_typeof(v_entry->'location_id') = 'string' then
      begin
        perform (v_entry->>'location_id')::uuid;
      exception when invalid_text_representation then
        raise exception 'gecersiz_girdi';
      end;
    end if;
    if coalesce(jsonb_typeof(v_entry->'shift'), 'null') not in ('null', 'string') then
      raise exception 'gecersiz_girdi';
    end if;
    if jsonb_typeof(v_entry->'shift') = 'string' and (v_entry->>'shift') not in ('sabah', 'ogle') then
      raise exception 'gecersiz_girdi';
    end if;
    if coalesce(jsonb_typeof(v_entry->'color'), 'null') not in ('null', 'string') then
      raise exception 'gecersiz_girdi';
    end if;
    if coalesce(jsonb_typeof(v_entry->'source_class_id'), 'null') not in ('null', 'string') then
      raise exception 'gecersiz_girdi';
    end if;
    if jsonb_typeof(v_entry->'source_class_id') = 'string' then
      begin
        perform (v_entry->>'source_class_id')::uuid;
      exception when invalid_text_representation then
        raise exception 'gecersiz_girdi';
      end;
    end if;
  end loop;

  -- ── result şekli ─────────────────────────────────────────────────────
  if coalesce(jsonb_typeof(v_result), '') <> 'object'
     or coalesce(jsonb_typeof(v_result->'kararlar'), '') <> 'array'
     or coalesce(jsonb_typeof(v_result->'ozet'), '') <> 'object'
  then
    raise exception 'gecersiz_girdi';
  end if;
  if v_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'gecersiz_girdi';
  end if;

  v_kararlar := v_result->'kararlar';

  -- Mükerrer child_id kontrolü — AYRI değişken `v_child_ids` (G67-B A1
  -- düzeltmesi). `v_keys` plan key benzersizliği İÇİN doldurulmuş bir
  -- değişkendir (üstte); burada ÜZERİNE yazmak yanlıştır — aşağıdaki
  -- `class_key` doğrulaması (terfi kararlarının class_key'i planda var mı)
  -- `v_plan`ı DOĞRUDAN sorgular, `v_keys`i okumaz, bu yüzden eski kodun
  -- "v_keys şimdi child_id için yeniden kullanılır" davranışı bugüne kadar
  -- gözle görülür bir hataya YOL AÇMADI — ama aynı değişkeni iki farklı
  -- anlamla (plan key listesi / child_id listesi) taşımak kırılgandır; ayrı
  -- isim bu belirsizliği kalıcı olarak kaldırır.
  select array_agg(k->>'child_id') into v_child_ids from jsonb_array_elements(v_kararlar) k;
  if v_child_ids is not null
     and (select count(distinct c) from unnest(v_child_ids) c) <> array_length(v_child_ids, 1)
  then
    raise exception 'gecersiz_girdi';
  end if;

  -- class_key doğrulaması `v_plan`ı doğrudan sorgular (aşağıda) — `v_keys`
  -- burada OKUNMAZ, yalnız plan key benzersizliği için (üstte) kullanıldı.
  for v_kentry in select * from jsonb_array_elements(v_kararlar) loop
    if coalesce(jsonb_typeof(v_kentry->'child_id'), '') <> 'string' then
      raise exception 'gecersiz_girdi';
    end if;
    begin
      perform (v_kentry->>'child_id')::uuid;
    exception when invalid_text_representation then
      raise exception 'gecersiz_girdi';
    end;
    if coalesce(v_kentry->>'karar', '') not in ('terfi', 'sinifsiz', 'mezun', 'ayrildi') then
      raise exception 'gecersiz_girdi';
    end if;
    if v_kentry->>'karar' = 'terfi' then
      if coalesce(jsonb_typeof(v_kentry->'class_key'), '') <> 'string'
         or not exists (
           select 1 from jsonb_array_elements(v_plan) pe
           where pe->>'key' = v_kentry->>'class_key'
         )
      then
        raise exception 'gecersiz_girdi';
      end if;
    end if;
  end loop;

  v_from_year := public.cari_egitim_yili(v_org);
  v_to_year := (split_part(v_from_year, '-', 1)::int + 1)::text
    || '-' || (split_part(v_from_year, '-', 1)::int + 2)::text;

  if v_id is not null then
    select organization_id, status into v_row_org, v_row_status
    from public.academic_year_rollovers where id = v_id;

    if v_row_org is null or v_row_org <> v_org then
      raise exception 'gecersiz_girdi';
    end if;
    if v_row_status = 'applied' then
      raise exception 'gecersiz_durum';
    end if;

    update public.academic_year_rollovers set
      from_year = v_from_year,
      to_year = v_to_year,
      criteria = v_criteria,
      result = v_result,
      result_hash = v_hash,
      seed = v_seed
    where id = v_id;
  else
    insert into public.academic_year_rollovers (
      organization_id, from_year, to_year, status, criteria, result, result_hash, seed, created_by
    ) values (
      v_org, v_from_year, v_to_year, 'draft', v_criteria, v_result, v_hash, v_seed, auth.uid()
    )
    returning id into v_id;
  end if;

  return jsonb_build_object('id', v_id);
end;
$$;

revoke execute on function public.save_academic_year_rollover(jsonb) from public;
revoke execute on function public.save_academic_year_rollover(jsonb) from anon;
revoke execute on function public.save_academic_year_rollover(jsonb) from authenticated;
grant  execute on function public.save_academic_year_rollover(jsonb) to authenticated;

-- ════════════════════════════════════════════════════════════════════
-- 4. apply_academic_year_rollover(p jsonb) — DEFINER (kesin uygulama).
--    p = {organization_id, id}
-- ════════════════════════════════════════════════════════════════════

create or replace function public.apply_academic_year_rollover(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_id uuid;
  v_row_id uuid;
  v_from_year text;
  v_to_year text;
  v_status text;
  v_criteria jsonb;
  v_result jsonb;
  v_plan jsonb;
  v_kararlar jsonb;
  v_entry jsonb;
  v_kentry jsonb;
  v_referans date;
  v_bounds text[];
  v_min_age int;
  v_max_age int;
  v_child_birth date;
  v_child_age int;
  v_child_id uuid;
  v_new_class_id uuid;
  v_old_class_id uuid;
  v_old_status text;
  v_new_status text;
  v_key_to_class jsonb := '{}'::jsonb;
  v_yeni_sinif int := 0;
  v_terfi int := 0;
  v_sinifsiz int := 0;
  v_mezun int := 0;
  v_ayrildi int := 0;
begin
  begin
    v_org := nullif(p->>'organization_id', '')::uuid;
    v_id := nullif(p->>'id', '')::uuid;
  exception when invalid_text_representation then
    raise exception 'gecersiz_girdi';
  end;

  if v_org is null then
    raise exception 'gecersiz_girdi';
  end if;
  if not public.role_can(coalesce(public.current_role(v_org), ''), 'org.settings') then
    raise exception 'yetkisiz';
  end if;
  if v_id is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- Aynı org için eşzamanlı uygulama koşusu kilitlenir.
  perform pg_advisory_xact_lock(hashtext(v_org::text));

  select id, from_year, to_year, status, criteria, result
    into v_row_id, v_from_year, v_to_year, v_status, v_criteria, v_result
  from public.academic_year_rollovers
  where id = v_id and organization_id = v_org;

  if v_row_id is null then
    raise exception 'gecersiz_girdi';
  end if;
  if v_status <> 'draft' then
    raise exception 'gecersiz_durum';
  end if;
  if v_from_year <> public.cari_egitim_yili(v_org) then
    raise exception 'yil_uyumsuz';
  end if;
  if exists (
    select 1 from public.academic_year_rollovers
    where organization_id = v_org and from_year = v_from_year and status = 'applied'
  ) then
    raise exception 'zaten_devredildi';
  end if;

  v_plan := v_criteria->'plan';
  v_kararlar := v_result->'kararlar';

  -- ── Ad çakışması: mevcut to_year sınıfları + plan İÇİNDE (büyük/küçük
  --    harf ve boşluk duyarsız) ──────────────────────────────────────────
  if exists (
    select 1 from jsonb_array_elements(v_plan) e
    where exists (
      select 1 from classes c
      where c.organization_id = v_org and c.academic_year = v_to_year and c.deleted_at is null
        and lower(btrim(c.name)) = lower(btrim(e->>'name'))
    )
  ) then
    raise exception 'sinif_adi_cakisiyor';
  end if;
  if (select count(distinct lower(btrim(e->>'name'))) from jsonb_array_elements(v_plan) e)
     <> jsonb_array_length(v_plan)
  then
    raise exception 'sinif_adi_cakisiyor';
  end if;

  -- ── Kampüs: her plan satırının DOLU location_id'si erişilebilir olmalı;
  --    null GEÇERLİDİR YALNIZ org'un aktif kampüs sayısı TAM 1 İSE (G67-D1
  --    B1 düzeltmesi — save'de zaten null kabul ediliyordu, apply burada da
  --    AYNI kuralı uygular). `classes.location_id` NOT NULL kolon olsa da bu
  --    durumda null geçen plan satırı reddedilmez: aşağıdaki (a) yazma
  --    döngüsündeki `insert into classes` BEFORE INSERT `set_location_
  --    default` trigger'ını (20260812100000_g20_lokasyon_kolonlar.sql:143)
  --    tetikler — org'un TEK aktif kampüsü varsa o otomatik atanır. Org ÇOK
  --    kampüslüyse (aktif kampüs sayısı <> 1) trigger null'ı DOLDURAMAZ —
  --    eskiden bu durumda NOT NULL kısıtı ham bir Postgres hatasıyla
  --    sızardı, artık SIZMAZ: aşağıdaki (dolu location_id doğrulamalarından
  --    SONRAKİ) açık kontrol böyle bir satırı YAZMADAN ÖNCE kontrollü
  --    `gecersiz_girdi` ile reddeder ve kampüs seçimini zorunlu kılar
  --    (G67-D2 düzeltmesi; pgTAP 42/43 tek-kampüslü org5 pozitifinin,
  --    78 çok-kampüslü org negatifidir — K4 kuralı). ─────────────────────
  -- Önden TOPLU biçim denetimi (G67-B A1 düzeltmesi) — ucuz erken eleme;
  -- GEREKLİ ama TEK BAŞINA YETERLİ DEĞİL: 36 karakter uzunluğunda, yalnız
  -- onaltılık basamak ve tireden oluşan AMA geçerli bir uuid OLMAYAN bir
  -- metin (ör. 36 tire, ya da tire konumları kaymış bir dizi) bu regex'i
  -- geçebilir (G67-B A1 düzeltme turu 2 bulgusu). Asıl güvenlik altındaki
  -- gerçek doğrulama sorgusundadır (begin/exception ile sarılı) — bu regex
  -- yalnız onun ÜZERİNE erken/ucuz bir katman, YERİNE GEÇMEZ.
  if exists (
    select 1 from jsonb_array_elements(v_plan) e
    where e->>'location_id' is not null and (e->>'location_id') !~* '^[0-9a-f-]{36}$'
  ) then
    raise exception 'gecersiz_girdi';
  end if;
  -- Gerçek doğrulama: regex'i geçen ama geçerli uuid OLMAYAN bir metin
  -- burada `(e->>'location_id')::uuid` cast'i sırasında ham
  -- `invalid_text_representation` (22P02) fırlatır — begin/exception bunu
  -- yakalayıp `gecersiz_girdi`ye çevirir (kontrolsüz Postgres hatası dışarı
  -- SIZMAZ). Bu alan (`v_plan`ın DOLU location_id'si) BAŞKA HİÇBİR yerde
  -- YENİDEN doğrulanmaz — aşağıdaki (a) yazma döngüsündeki AYNI alanın
  -- cast'i (`insert into classes ... (v_entry->>'location_id')::uuid`) bu
  -- ön denetimin (artık BAŞARILI CAST garantili, yalnız biçim değil)
  -- ARDINDAN çalıştığı için TRANSİTİF olarak korunur: `is not null and`
  -- kısa-devresi sayesinde EXISTS yalnız DOLU location_id'leri cast eder —
  -- null satırlar hiç cast edilmez (zaten geçerlidir, bkz. üstteki kampüs
  -- yorumu). EXISTS burada ancak HER dolu satırın cast'i başarıyla
  -- tamamlanıp eşleşme bulunduğunda `false` döner (eşleşmeyen ilk dolu
  -- satırda kısa devre `true`ya düşer AMA o zaten 'gecersiz_girdi' fırlatır)
  -- — yani IF'in ötesine geçildiyse tüm DOLU location_id'ler geçerli
  -- biçimde cast edilmiştir.
  begin
    if exists (
      select 1 from jsonb_array_elements(v_plan) e
      where e->>'location_id' is not null
        and not exists (
          select 1 from public.current_location_ids(v_org) x where x = (e->>'location_id')::uuid
        )
    ) then
      raise exception 'gecersiz_girdi';
    end if;
  exception when invalid_text_representation then
    raise exception 'gecersiz_girdi';
  end;

  -- Çok kampüslü org'da location_id null plan satırı kampüs seçimini
  -- ZORUNLU kılar (gerekçe: yukarıdaki "── Kampüs:" yorumu) — bilerek
  -- BURADA duruyor: dolu location_id doğrulamalarından SONRA, ama
  -- (a)/(b) yazma döngülerinden ÖNCE — bu noktaya kadar HİÇBİR YAZMA
  -- YAPILMADI.
  if exists (select 1 from jsonb_array_elements(v_plan) e where e->>'location_id' is null)
     and (select count(*)::int from public.locations where organization_id = v_org and is_active) <> 1
  then
    raise exception 'gecersiz_girdi';
  end if;

  -- ── Çocuk geçerliliği: kararlardaki her child_id org'a ait + erişilebilir
  --    kampüste aktif/izinli olmalı ─────────────────────────────────────
  -- Önden TOPLU biçim denetimi (G67-B A1 düzeltmesi, aynı gerekçe/aynı
  -- sınırlama — yukarıdaki location_id yorumuna bkz.).
  if exists (
    select 1 from jsonb_array_elements(v_kararlar) k
    where (k->>'child_id') !~* '^[0-9a-f-]{36}$'
  ) then
    raise exception 'gecersiz_girdi';
  end if;
  -- Gerçek doğrulama, begin/exception ile sarılı (G67-B A1 düzeltme turu 2
  -- bulgusu). Bu alan (`v_kararlar`ın `child_id`'si) aşağıdaki yaş grubu
  -- döngüsünde (~line "select birth_date...") ve (b) yazma döngüsündeki
  -- `v_child_id := (v_kentry->>'child_id')::uuid` atamasında YENİDEN
  -- kullanılır — EXISTS'in `false` dönmesi (yani IF'in ötesine geçilmesi)
  -- HER child_id'nin başarıyla cast edildiğini garanti ettiği için (bkz.
  -- yukarıdaki location_id yorumundaki kısa-devre analizi) ikisi de bu ön
  -- denetimin ARDINDAN çalıştığı için TRANSİTİF olarak korunur.
  begin
    if exists (
      select 1 from jsonb_array_elements(v_kararlar) k
      where not exists (
        select 1 from children ch
        where ch.id = (k->>'child_id')::uuid
          and ch.organization_id = v_org
          and ch.status in ('active', 'on_leave')
          and ch.deleted_at is null
          and ch.location_id in (select public.current_location_ids(v_org))
      )
    ) then
      raise exception 'gecersiz_girdi';
    end if;
  exception when invalid_text_representation then
    raise exception 'gecersiz_girdi';
  end;

  -- ── Kapasite: hedef sınıf başına terfi eden sayısı ────────────────────
  for v_entry in select * from jsonb_array_elements(v_plan) loop
    if v_entry->>'capacity' is not null then
      if (
        select count(*) from jsonb_array_elements(v_kararlar) k
        where k->>'karar' = 'terfi' and k->>'class_key' = v_entry->>'key'
      ) > (v_entry->>'capacity')::int then
        raise exception 'kapasite_asimi';
      end if;
    end if;
  end loop;

  -- ── Yaş grubu (K2 sert kural; F2 deseni AYNEN — TEK literal) ─────────
  v_referans := to_date(split_part(v_to_year, '-', 1) || '-09-01', 'YYYY-MM-DD');

  for v_entry in select * from jsonb_array_elements(v_plan) loop
    select regexp_match(v_entry->>'age_group', E'^\\s*(\\d{1,2})\\s*-\\s*(\\d{1,2})\\s*[yY][aA][şŞsS]\\s*$')
      into v_bounds;
    if v_bounds is not null then
      v_min_age := v_bounds[1]::int;
      v_max_age := v_bounds[2]::int;
      for v_kentry in select * from jsonb_array_elements(v_kararlar) loop
        if v_kentry->>'karar' = 'terfi' and v_kentry->>'class_key' = v_entry->>'key' then
          select birth_date into v_child_birth from children where id = (v_kentry->>'child_id')::uuid;
          v_child_age := extract(year from age(v_referans, v_child_birth))::int;
          if v_child_age < v_min_age or v_child_age > v_max_age then
            raise exception 'yas_grubu_uyumsuz';
          end if;
        end if;
      end loop;
    end if;
    -- age_group null (ya da desenle eşleşmiyorsa) YAŞ KISITI YOK — save
    -- zaten desen-dışı serbest metni reddettiği için burada yalnız null
    -- kalır (spec F2).
  end loop;

  -- ════════════════════════════════════════════════════════════════════
  -- BU NOKTAYA KADAR HİÇBİR YAZMA YAPILMADI. Yazma bölümü:
  -- ════════════════════════════════════════════════════════════════════

  -- (a) plan satırlarını classes'a yaz + key ↔ yeni class_id eşlemesi +
  --     kaynak sınıfı olan satırlarda class_teachers kopyası (F4).
  for v_entry in select * from jsonb_array_elements(v_plan) loop
    insert into classes (organization_id, name, academic_year, capacity, age_group, location_id, shift, color)
    values (
      v_org,
      v_entry->>'name',
      v_to_year,
      (v_entry->>'capacity')::int,
      v_entry->>'age_group',
      (v_entry->>'location_id')::uuid,
      v_entry->>'shift',
      v_entry->>'color'
    )
    returning id into v_new_class_id;

    v_key_to_class := v_key_to_class || jsonb_build_object(v_entry->>'key', v_new_class_id::text);
    v_yeni_sinif := v_yeni_sinif + 1;

    if coalesce(v_entry->>'source_class_id', '') <> '' then
      -- `source_class_id` başka hiçbir yerde biçim doğrulanmadı (save'de
      -- doğrulanır AMA apply criteria'yı KENDİ okuduğu satırdan alır — bkz.
      -- dosya başı yorumu; doğrudan insert eden pgTAP fikstürleri save'i
      -- ATLAYABİLİR) — G67-B A1 düzeltmesi: tek satırlık cast, begin/
      -- exception ile korunur.
      begin
        insert into class_teachers (organization_id, class_id, user_id, is_lead)
        select v_org, v_new_class_id, ct.user_id, ct.is_lead
        from class_teachers ct
        where ct.class_id = (v_entry->>'source_class_id')::uuid and ct.organization_id = v_org;
      exception when invalid_text_representation then
        raise exception 'gecersiz_girdi';
      end;
    end if;
  end loop;

  -- (b) çocuk kararları — class_id/status güncellemesi + çocuk başına
  --     denetim kaydı (ad/soyad HİÇBİR diff'e YAZILMAZ).
  for v_kentry in select * from jsonb_array_elements(v_kararlar) loop
    v_child_id := (v_kentry->>'child_id')::uuid;

    if v_kentry->>'karar' in ('terfi', 'sinifsiz') then
      select class_id into v_old_class_id from children where id = v_child_id;
      if v_kentry->>'karar' = 'terfi' then
        -- `v_key_to_class`ın değerleri BİZİM (a) döngüsünde yazdığımız
        -- gerçek `v_new_class_id::text`lerdir (kullanıcı girdisi DEĞİL) —
        -- normal koşulda asla bozuk olmaz; yine de G67-B A1 düzeltmesi
        -- gereği tutarlılık için begin/exception ile korunur.
        begin
          v_new_class_id := (v_key_to_class ->> (v_kentry->>'class_key'))::uuid;
        exception when invalid_text_representation then
          raise exception 'gecersiz_girdi';
        end;
        v_terfi := v_terfi + 1;
      else
        v_new_class_id := null;
        v_sinifsiz := v_sinifsiz + 1;
      end if;
      update children set class_id = v_new_class_id where id = v_child_id;

      insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
      values (v_org, auth.uid(), 'child.class_assigned', 'child', v_child_id,
        jsonb_build_object('rollover_id', v_id, 'class_id_eski', v_old_class_id, 'class_id_yeni', v_new_class_id));

    elsif v_kentry->>'karar' in ('mezun', 'ayrildi') then
      select status into v_old_status from children where id = v_child_id;
      if v_kentry->>'karar' = 'mezun' then
        v_new_status := 'graduated';
        v_mezun := v_mezun + 1;
      else
        v_new_status := 'left';
        v_ayrildi := v_ayrildi + 1;
      end if;
      -- class_id KORUNUR (F6) — yalnız status değişir.
      update children set status = v_new_status where id = v_child_id;

      insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
      values (v_org, auth.uid(), 'child.status_changed', 'child', v_child_id,
        jsonb_build_object('rollover_id', v_id, 'status_eski', v_old_status, 'status_yeni', v_new_status));
    end if;
  end loop;

  -- (c) org-düzeyi cari yıl otoritesi → to_year (arayüz sözleşmesi BİREBİR —
  --     Sonnet-A'nın organization_settings tablosuna upsert).
  insert into public.organization_settings (organization_id, current_academic_year, updated_by)
  values (v_org, v_to_year, auth.uid())
  on conflict (organization_id) do update set
    current_academic_year = excluded.current_academic_year,
    updated_by = excluded.updated_by,
    updated_at = now();

  -- (d) devir satırı uygulanmış işaretlenir.
  update public.academic_year_rollovers
  set status = 'applied', applied_at = now()
  where id = v_id;

  -- (d2) bayat kardeş taslaklar silinir (G67-D1 B6 düzeltmesi) — aynı org +
  -- aynı from_year için kalan 'draft' satırlar artık UYGULANAMAZ (org'un
  -- cari yılı yukarıdaki (c) adımıyla to_year'a ilerledi; bu satırların
  -- `from_year <> cari_egitim_yili(v_org)` hâline gelmesi bir sonraki apply
  -- denemesinde 'yil_uyumsuz' fırlatır) — ölü veridir, kalıcı devir
  -- geçmişini KİRLETMEMEK için silinir. `id <> v_id` uygulanan satırı
  -- (zaten 'applied') dışlar. Silme İÇİN ayrı bir denetim kaydı ÜRETİLMEZ —
  -- aşağıdaki (e) özet kaydı yeterlidir.
  delete from public.academic_year_rollovers
  where organization_id = v_org and from_year = v_from_year and status = 'draft' and id <> v_id;

  -- (e) özet denetim kaydı — sayılar; ad/soyad/PII YOK (veri minimizasyonu).
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'academic_year.rolled_over', 'academic_year_rollover', v_id,
    jsonb_build_object(
      'from_year', v_from_year, 'to_year', v_to_year,
      'yeni_sinif', v_yeni_sinif, 'terfi', v_terfi, 'sinifsiz', v_sinifsiz,
      'mezun', v_mezun, 'ayrildi', v_ayrildi));

  return jsonb_build_object(
    'yeni_sinif', v_yeni_sinif, 'terfi', v_terfi, 'sinifsiz', v_sinifsiz,
    'mezun', v_mezun, 'ayrildi', v_ayrildi);
end;
$$;

revoke execute on function public.apply_academic_year_rollover(jsonb) from public;
revoke execute on function public.apply_academic_year_rollover(jsonb) from anon;
revoke execute on function public.apply_academic_year_rollover(jsonb) from authenticated;
grant  execute on function public.apply_academic_year_rollover(jsonb) to authenticated;
