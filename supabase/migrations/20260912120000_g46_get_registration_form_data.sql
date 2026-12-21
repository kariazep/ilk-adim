-- 20260912120000_g46_get_registration_form_data.sql — G46 Dalga A Görev A1 (spec §4.3; E1 Rev. 1,
-- E2, E3, E9, E10, E13). Üç kayıt belgesinin (EK-1 · Öğrenci Bilgi Formu · EK-2 sözleşme) render'dan
-- bağımsız veri katmanı. SECURITY DEFINER + açık kapılar — get_document_compliance
-- (20260903140000_g45_uyum_duzeltme.sql:55-92) kalıbı: biçim → rol → abonelik → roster (org +
-- deleted_at + lokasyon + teacher daraltması) → `bulunamadi` (fail-closed, sessiz düşürme YOK).
-- Neden invoker DEĞİL: consents SELECT yalnız org.admin (20260808120000:171-175), fee_plans/invoices
-- yalnız fees.manage (20260812110000:214-225) — invoker'da teacher'ın ÖBF'si rıza satırını göremezdi.
-- Sağlık kapısı EF saglikRizasiDurumu (manage-child-documents/index.ts:309-356) ile BİREBİR:
-- rıza satırı yok → 'yok'; text_version ≠ aktif legal_texts(health_data).surum → 'bayat'; okul hiç
-- metin yayımlamamışsa → 'gecerli'. 'gecerli' dışında sağlık alanları NULL.
-- TCKN (guardians.national_id) yalnız form='veli-sozlesmesi' çıktısında (E4); ücret yalnız sözleşmede.
--
-- ROLLBACK:
--   drop function if exists public.get_registration_form_data(jsonb);

create function public.get_registration_form_data(p jsonb)
returns jsonb
language plpgsql
security definer
stable
set search_path = public
as $$
declare
  v_org       uuid;
  v_form      text := nullif(btrim(p->>'form'), '');
  v_ids_raw   jsonb := p->'child_ids';
  v_ids       uuid[];
  v_role      text;
  v_yil       text := public.aktif_egitim_yili();
  v_yil_bas   date;
  v_yil_son   date;
  v_sozlesme  boolean;
  v_saglik    boolean;
  v_aktif_saglik_surum text;
  v_okul      jsonb;
  v_ozel      jsonb;
  v_cocuklar  jsonb;
begin
  -- KAPI 1: biçim
  if v_ids_raw is null or jsonb_typeof(v_ids_raw) <> 'array'
     or jsonb_array_length(v_ids_raw) < 1 or jsonb_array_length(v_ids_raw) > 100 then
    raise exception 'gecersiz_girdi';
  end if;
  begin
    v_org := nullif(p->>'organization_id', '')::uuid;
    select array_agg(distinct e.value::uuid) into v_ids
    from jsonb_array_elements_text(v_ids_raw) e;
  exception when invalid_text_representation then
    raise exception 'gecersiz_girdi';
  end;
  if v_org is null or v_form is null
     or v_form not in ('acil-durum-formu', 'ogrenci-bilgi-formu', 'veli-sozlesmesi') then
    raise exception 'gecersiz_girdi';
  end if;
  v_sozlesme := (v_form = 'veli-sozlesmesi');
  v_saglik   := (v_form = 'ogrenci-bilgi-formu');

  -- KAPI 2: rol (E3) — sözleşme owner/admin, diğer ikisi documents.manage.
  v_role := coalesce(public.current_role(v_org), '');
  if v_sozlesme then
    if not public.role_can(v_role, 'org.admin') then
      raise exception 'yetkisiz';
    end if;
  else
    if not public.role_can(v_role, 'documents.manage') then
      raise exception 'yetkisiz';
    end if;
  end if;

  -- KAPI 3: abonelik
  if not exists (
    select 1 from subscriptions s
    where s.organization_id = v_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- KAPI 4: roster — istenen HER çocuk çağıranın görebildiği kümede olmalı (E9, fail-closed).
  if exists (
    select 1 from unnest(v_ids) as istenen(id)
    where not exists (
      select 1 from children c
      where c.id = istenen.id
        and c.organization_id = v_org
        and c.deleted_at is null
        and c.location_id in (select public.current_location_ids(v_org))
        and (v_role <> 'teacher' or c.id in (select public.current_teacher_child_ids()))
    )
  ) then
    raise exception 'bulunamadi';
  end if;

  -- Eğitim yılı penceresi: aktif_egitim_yili() Ağustos eşiğiyle aynı (1 Ağu – 31 Tem).
  v_yil_bas := make_date(split_part(v_yil, '-', 1)::int, 8, 1);
  v_yil_son := make_date(split_part(v_yil, '-', 2)::int, 7, 31);

  -- Aktif sağlık rıza metni sürümü (EF index.ts:338-346 ile aynı sıralama).
  select lt.surum into v_aktif_saglik_surum
  from legal_texts lt
  where lt.organization_id = v_org and lt.consent_type = 'health_data'
  order by lt.yayinlandi_at desc, lt.id desc
  limit 1;

  select jsonb_build_object(
           'ad', o.name, 'telefon', o.phone, 'adres', o.address, 'sehir', o.city, 'logo_url', o.logo_url)
  into v_okul
  from organizations o where o.id = v_org;

  if v_sozlesme then
    select jsonb_build_object('surum', ct.surum, 'icerik', ct.icerik, 'yayinlandi_at', ct.yayinlandi_at)
    into v_ozel
    from contract_terms ct
    where ct.organization_id = v_org
    order by ct.yayinlandi_at desc, ct.id desc
    limit 1;
  end if;

  select coalesce(jsonb_agg(x.cocuk order by x.soyad, x.ad), '[]'::jsonb)
  into v_cocuklar
  from (
    select c.last_name as soyad, c.first_name as ad,
      jsonb_build_object(
        'id', c.id,
        'ad', c.first_name,
        'soyad', c.last_name,
        'dogum_tarihi', c.birth_date,
        'cinsiyet', c.gender,
        'sinif', k.name,
        'kayit_tarihi', c.enrollment_date,
        'gelis_donus', case when c.service_route_id is not null then 'servis' else 'aile' end,
        'servis_guzergahi', sr.name,
        'ozel_egitim', c.special_education,
        'veliler', (
          select coalesce(jsonb_agg(
            jsonb_build_object(
              'id', g.id,
              'ad_soyad', g.full_name,
              'yakinlik', cg.relation,
              'birincil', cg.is_primary,
              'yasal_temsilci', cg.is_legal_representative,
              'acil_sira', case when cg.is_emergency_contact then cg.emergency_priority else null end,
              'telefon', g.phone,
              'eposta', g.email,
              'adres', g.address,
              'meslek', g.occupation)
            || case when v_sozlesme then jsonb_build_object('tckn', g.national_id) else '{}'::jsonb end
            order by cg.is_primary desc, cg.emergency_priority nulls last, g.full_name), '[]'::jsonb)
          from child_guardians cg
          join guardians g on g.id = cg.guardian_id and g.deleted_at is null
          where cg.child_id = c.id and cg.organization_id = v_org
        ),
        'teslim_yetkilileri', (
          select coalesce(jsonb_agg(
            jsonb_build_object('ad', cc.name, 'yakinlik', cc.relationship, 'telefon', cc.phone)
            order by cc.can_pickup desc, cc.created_at), '[]'::jsonb)
          from child_contacts cc
          where cc.child_id = c.id and cc.organization_id = v_org and cc.status = 'approved'
        ),
        'kardesler', (
          select coalesce(jsonb_agg(
            jsonb_build_object('ad', k2.first_name || ' ' || k2.last_name,
                               'dogum_yili', extract(year from k2.birth_date)::int)
            order by k2.birth_date), '[]'::jsonb)
          from children k2
          where k2.organization_id = v_org and k2.deleted_at is null and k2.status = 'active'
            and k2.id <> c.id
            and exists (
              select 1
              from child_guardians a
              join child_guardians b on b.guardian_id = a.guardian_id
              where a.child_id = c.id and b.child_id = k2.id
                and a.organization_id = v_org and b.organization_id = v_org)
        )
      )
      || saglik.j
      || case
           when not v_sozlesme then '{}'::jsonb
           when fat.adet = 0 and pl.id is null then jsonb_build_object('ucret', null)
           else jsonb_build_object('ucret', jsonb_build_object(
             'plan', case when pl.id is null then null
                          else jsonb_build_object('ad', pl.name, 'tutar', pl.amount,
                                                  'para_birimi', pl.currency, 'donem', pl.period) end,
             'aylik', case when pl.period = 'monthly' then pl.amount else null end,
             'taksitler', fat.taksitler,
             'toplam', fat.toplam))
         end as cocuk
    from children c
    left join classes k on k.id = c.class_id and k.deleted_at is null
    left join service_routes sr on sr.id = c.service_route_id
    -- Sağlık bloğu (E2): yalnız ÖBF; durum yok/bayat/gecerli; 'gecerli' dışında alanlar NULL.
    cross join lateral (
      select case when not v_saglik then '{}'::jsonb else coalesce(
        (select case
                  when v_aktif_saglik_surum is not null and cs.text_version <> v_aktif_saglik_surum
                    then jsonb_build_object('saglik_riza_durumu', 'bayat', 'saglik', null)
                  else jsonb_build_object('saglik_riza_durumu', 'gecerli', 'saglik',
                    (select jsonb_build_object(
                       'kan_grubu', hp.blood_type,
                       'alerjiler', coalesce(to_jsonb(hp.allergies), '[]'::jsonb),
                       'alerji_notu', hp.allergy_notes,
                       'hastaliklar', coalesce(to_jsonb(hp.illnesses), '[]'::jsonb),
                       'diyet_notu', hp.diet_notes,
                       'ilac_notu', hp.medication_notes,
                       'acil_notu', hp.emergency_notes,
                       'ozel_durum', hp.special_condition)
                     from child_health_profiles hp
                     where hp.child_id = c.id and hp.organization_id = v_org))
                end
           from consents cs
          where cs.organization_id = v_org and cs.subject_type = 'child' and cs.subject_id = c.id
            and cs.consent_type = 'health_data' and cs.revoked_at is null
          order by cs.granted_at desc
          limit 1),
        jsonb_build_object('saglik_riza_durumu', 'yok', 'saglik', null)) end as j
    ) saglik
    -- Ücret planı (E10): eğitim yılı penceresindeki faturaların en çok bağlandığı plan.
    left join lateral (
      select fp.id, fp.name, fp.amount, fp.currency, fp.period
      from fee_plans fp
      where fp.id = (
        select i2.fee_plan_id
        from invoices i2
        where i2.child_id = c.id and i2.organization_id = v_org and i2.deleted_at is null
          and i2.status <> 'cancelled' and i2.due_date between v_yil_bas and v_yil_son
          and i2.fee_plan_id is not null
        group by i2.fee_plan_id
        order by count(*) desc, i2.fee_plan_id
        limit 1)
    ) pl on v_sozlesme
    -- Taksitler (E10): GROUP BY YOK → fatura yoksa da tek satır (adet 0) döner.
    cross join lateral (
      select count(i.id)::int as adet,
             coalesce(jsonb_agg(
               jsonb_build_object('vade', i.due_date, 'tutar', i.amount, 'durum', i.status)
               order by i.due_date), '[]'::jsonb) as taksitler,
             coalesce(sum(i.amount), 0) as toplam
      from invoices i
      where v_sozlesme and i.child_id = c.id and i.organization_id = v_org and i.deleted_at is null
        and i.status <> 'cancelled' and i.due_date between v_yil_bas and v_yil_son
    ) fat
    where c.id = any(v_ids) and c.organization_id = v_org and c.deleted_at is null
  ) x;

  return jsonb_build_object(
           'form', v_form,
           'uretim_tarihi', (now() at time zone 'Europe/Istanbul')::date,
           'egitim_yili', v_yil,
           'okul', v_okul,
           'cocuklar', v_cocuklar)
         || case when v_sozlesme then jsonb_build_object('sozlesme_ozel_hususlar', v_ozel)
                 else '{}'::jsonb end;
end;
$$;

revoke all on function public.get_registration_form_data(jsonb) from public, anon, authenticated;
grant execute on function public.get_registration_form_data(jsonb) to authenticated, service_role;
