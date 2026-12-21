-- 20261123100000_y4_sinif_ogretmen_personel.sql — Y4-7: sınıfın öğretmeni personel kaydından atanır; paylaşım ve
-- öğretmen aktarma işlevleri düşer
--
-- Amaç: yerel Windows geçişinde (K-Y4-7) sınıfın öğretmeni artık bir kullanıcı HESABI değil, bir PERSONEL KAYDIDIR.
--   (1) F1 — class_teachers.staff_member_id (boş olabilir) gelir: bileşik yabancı anahtar
--       (organization_id, staff_member_id) → staff_members (organization_id, id) on delete cascade (başka okulun
--       personeli bağlanamaz), tekil (class_id, staff_member_id), dizin. user_id NOT NULL kısıtı kalkar; yeni CHECK:
--       user_id ile staff_member_id'den en az biri dolu (bir satırda ikisi birlikte dolu olabilir). Tablo düzeyi
--       hak (authenticated SELECT / INSERT / DELETE) yeni kolonu kapsar — ek grant YAZILMAZ.
--   (2) F2 — class_teachers_insert politikası hedefli değişir (alter policy; rol listesi korunur): class.manage +
--       sınıf aynı okulda + (user_id boş YA DA eski kampüs erişim koşulu). Hesap dalı aynen durur (Y5'e dek).
--       Silme ve okuma politikaları değişmez.
--   (3) F4 — get_rollover_roster: ogretmen_sayisi yalnız staff_member_id dolu satırları sayar;
--       apply_academic_year_rollover: class_teachers kopyası user_id, staff_member_id, is_lead ile birebir.
--   (4) F5 — get_shared_distributions(uuid), share_distribution(uuid, uuid, boolean),
--       import_teachers_to_staff(uuid) ve distributions.shared_at DÜŞER (kullanıcı ön kararı; arayüz tüketicileri
--       aynı koşuda sökülür). Başka hiçbir işlev, görünüm ya da politika onları anmaz (katalog son-gövde taraması 0).
-- class_teachers.user_id kolonu, (class_id, user_id) tekil kısıtı, current_teacher_class_ids,
-- current_teacher_child_ids, send_message ve profiles_select bu koşuda DEĞİŞMEZ (Y4-10 / Y5).
-- Kaynak: docs/superpowers/plans/y4-kartlar/y4-7-sinif-ogretmen-atamasi.md (P1; lider kararları F1, F2, F4, F5).
--
-- YÖNTEM: iki işlevin gövdesi koşu başındaki yerel katalogdan (pg_get_functiondef) alındı; yalnız F4 satırları
-- değişti. İmza, dönüş tipi, oynaklık, SECURITY DEFINER, search_path, sahiplik ve ACL değişmez (create or replace
-- mevcut ACL'yi korur; grant / revoke YAZILMAZ). Yeni işlev ya da tablo yoktur.
--
-- ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- GERİ ALMA (rollback) — sırasıyla çalıştırılır:
--   -- F5 (kolon önce, işlevler onu okur):
--   alter table public.distributions add column shared_at timestamptz;
--   -- Üç işlev aşağıdaki "önceki katalog gövdesi" bloklarından (yorum işaretleri kaldırılıp, sonuna `;` eklenerek)
--   -- yeniden yaratılır. Son tanımları: get_shared_distributions →
--   -- 20260924140000_g88_taslak_paylasim_devir_borc.sql; share_distribution →
--   -- 20261006110000_g105_kapisiz_islevler.sql; import_teachers_to_staff → 20260812120000_g20_lokasyon_rpc_damga.sql.
--   -- G40 kuralı gereği ACL'leri yeniden kurulur (önceki katalog ACL'si, üçü için de postgres, service_role ve
--   -- authenticated EXECUTE):
--   revoke all on function public.get_shared_distributions(uuid) from public, anon, authenticated;
--   grant execute on function public.get_shared_distributions(uuid) to authenticated;
--   revoke all on function public.share_distribution(uuid, uuid, boolean) from public, anon, authenticated;
--   grant execute on function public.share_distribution(uuid, uuid, boolean) to authenticated;
--   revoke all on function public.import_teachers_to_staff(uuid) from public, anon, authenticated;
--   grant execute on function public.import_teachers_to_staff(uuid) to authenticated;
--   -- F4: iki işlev bu dosyadaki gövdeyle create or replace edilir, yalnız şu iki değişiklik geri alınarak:
--   --   get_rollover_roster:      `where ct.class_id = c.id and ct.staff_member_id is not null),`
--   --                             → `where ct.class_id = c.id),`
--   --   apply_academic_year_rollover: `(organization_id, class_id, user_id, staff_member_id, is_lead)` /
--   --                             `ct.user_id, ct.staff_member_id, ct.is_lead`
--   --                             → `(organization_id, class_id, user_id, is_lead)` / `ct.user_id, ct.is_lead`
--   -- F2:
--   alter policy class_teachers_insert on public.class_teachers with check (
--     public.role_can(public.current_role(organization_id), 'class.manage')
--     and exists (
--       select 1 from public.classes c
--       where c.id = class_teachers.class_id
--         and c.organization_id = class_teachers.organization_id
--         and public.user_can_access_location(class_teachers.user_id, class_teachers.organization_id, c.location_id)
--     )
--   );
--   -- F1 (yalnız personel satırları silindikten sonra NOT NULL geri gelebilir):
--   delete from public.class_teachers where user_id is null;
--   alter table public.class_teachers drop constraint class_teachers_user_or_staff_check;
--   drop index public.class_teachers_staff_member_id_idx;
--   alter table public.class_teachers drop constraint class_teachers_class_id_staff_member_id_key;
--   alter table public.class_teachers drop constraint class_teachers_staff_member_fkey;
--   alter table public.class_teachers drop column staff_member_id;
--   alter table public.class_teachers alter column user_id set not null;
-- ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
--
-- ── get_shared_distributions (önceki katalog gövdesi) ──
-- CREATE OR REPLACE FUNCTION public.get_shared_distributions(p_org uuid)
--  RETURNS jsonb
--  LANGUAGE plpgsql
--  STABLE SECURITY DEFINER
--  SET search_path TO 'public'
-- AS $function$
-- declare
--   v_role text;
-- begin
--   if p_org is null then
--     raise exception 'gecersiz_girdi';
--   end if;
--   v_role := coalesce(public.current_role(p_org), '');
--   if v_role not in ('teacher', 'owner', 'admin') then
--     raise exception 'yetkisiz';
--   end if;
--
--   return coalesce((
--     select jsonb_agg(jsonb_build_object(
--       'id', d.id,
--       'title', d.title,
--       'period', d.period,
--       'updated_at', d.updated_at,
--       'shared_at', d.shared_at,
--       'siniflar', case
--         when coalesce(jsonb_typeof(d.criteria->'class_ids'), '') <> 'array' then '[]'::jsonb
--         else coalesce((
--           select jsonb_agg(jsonb_build_object(
--             'class_id', c.id,
--             'name', c.name,
--             'capacity', c.capacity,
--             'yerlesen', (
--               select count(*)::int
--               from jsonb_array_elements(coalesce(d.result->'yerlesen', '[]'::jsonb)) el
--               where el->>'class_id' = c.id::text)
--           ) order by c.name)
--           from jsonb_array_elements_text(d.criteria->'class_ids') cid
--           join public.classes c
--             on c.id = cid::uuid
--            and c.organization_id = p_org
--            and c.deleted_at is null
--         ), '[]'::jsonb)
--       end,
--       'cocuklar', coalesce((
--         select jsonb_agg(jsonb_build_object(
--           'child_id', ch.id,
--           'ad', ch.first_name || ' ' || ch.last_name,
--           'class_id', el->>'class_id'
--         ) order by ch.last_name, ch.first_name)
--         from jsonb_array_elements(coalesce(d.result->'yerlesen', '[]'::jsonb)) el
--         join public.children ch
--           on ch.id = (el->>'child_id')::uuid
--          and ch.organization_id = p_org
--          and ch.deleted_at is null
--       ), '[]'::jsonb),
--       'benim_siniflarim', coalesce((
--         select jsonb_agg(ct.class_id)
--         from public.class_teachers ct
--         where ct.organization_id = p_org
--           and ct.user_id = auth.uid()
--           and ct.class_id::text in (
--             select jsonb_array_elements_text(coalesce(d.criteria->'class_ids', '[]'::jsonb)))
--       ), '[]'::jsonb)
--     ) order by d.shared_at desc)
--     from (
--       select *
--       from public.distributions
--       where organization_id = p_org
--         and shared_at is not null
--         and status = 'draft'
--       order by shared_at desc
--       limit 10
--     ) d
--   ), '[]'::jsonb);
-- end;
-- $function$
--
-- ── share_distribution (önceki katalog gövdesi) ──
-- CREATE OR REPLACE FUNCTION public.share_distribution(p_org uuid, p_id uuid, p_paylas boolean)
--  RETURNS jsonb
--  LANGUAGE plpgsql
--  SECURITY DEFINER
--  SET search_path TO 'public'
-- AS $function$
-- declare
--   v_status text;
--   v_shared timestamptz;
-- begin
--   if p_org is null or p_id is null or p_paylas is null then
--     raise exception 'gecersiz_girdi';
--   end if;
--   if not public.role_can(coalesce(public.current_role(p_org), ''), 'lottery.manage') then
--     raise exception 'yetkisiz';
--   end if;
--   select status into v_status from public.distributions
--   where id = p_id and organization_id = p_org;
--
--   if not found or v_status <> 'draft' then
--     raise exception 'gecersiz_girdi';
--   end if;
--
--   update public.distributions
--   set shared_at = case when p_paylas then now() else null end,
--       updated_at = now()
--   where id = p_id and organization_id = p_org
--   returning shared_at into v_shared;
--
--   return jsonb_build_object('id', p_id, 'shared_at', v_shared);
-- end;
-- $function$
--
-- ── import_teachers_to_staff (önceki katalog gövdesi) ──
-- CREATE OR REPLACE FUNCTION public.import_teachers_to_staff(p_org uuid)
--  RETURNS integer
--  LANGUAGE plpgsql
--  SECURITY DEFINER
--  SET search_path TO 'public'
-- AS $function$
-- declare
--   v_role text := coalesce(public.current_role(p_org), '');
--   v_member record;
--   v_shift_source text;
--   v_default_shift text;
--   v_teacher_location uuid;
--   v_staff_id uuid;
--   v_count int := 0;
-- begin
--   if not public.role_can(v_role, 'staff.manage') then
--     raise exception 'yetkisiz';
--   end if;
--
--   for v_member in
--     select om.user_id, p.full_name
--       from organization_members om
--       join profiles p on p.id = om.user_id
--      where om.organization_id = p_org and om.role = 'teacher' and om.status = 'active'
--   loop
--     -- İDEMPOTENT: user_id-köprülü kayıt ZATEN varsa atla (brief AYNEN).
--     if exists (
--       select 1 from staff_members where organization_id = p_org and user_id = v_member.user_id
--     ) then
--       continue;
--     end if;
--
--     -- TASARIM KARARI 5: class_teachers → classes.shift, is_lead ÖNCE, soft-
--     -- delete edilmiş sınıflar hariç, eşitlikte fiziksel/insert sırası (ctid).
--     select c.shift into v_shift_source
--       from class_teachers ct
--       join classes c on c.id = ct.class_id
--      where ct.organization_id = p_org and ct.user_id = v_member.user_id and c.deleted_at is null
--      order by ct.is_lead desc, ct.ctid
--      limit 1;
--
--     v_default_shift := case
--       when v_shift_source in ('sabah', 'ogle') then v_shift_source
--       else 'tam-gun'
--     end;
--
--     -- G20 Faz 3a (S3) — lokasyon damgası öğretmenin KENDİ user_locations
--     -- atamasından türetilir. `min(uuid)` KULLANILMADI (Faz 1 dersi) —
--     -- `order by created_at, location_id limit 1`. Bulunamazsa null kalır;
--     -- `set_location_id_default()` BEFORE INSERT trigger'ı devreye girer
--     -- (tek lokasyonlu okulda org'un tek aktif lokasyonuna düşer, çok
--     -- lokasyonluda NOT NULL fail-closed reddeder).
--     select ul.location_id into v_teacher_location
--     from user_locations ul
--     where ul.organization_id = p_org and ul.user_id = v_member.user_id
--     order by ul.created_at, ul.location_id
--     limit 1;
--
--     insert into staff_members (organization_id, name, role, default_shift, user_id, active, location_id)
--     values (p_org, v_member.full_name, 'ogretmen', v_default_shift, v_member.user_id, true, v_teacher_location)
--     returning id into v_staff_id;
--
--     v_count := v_count + 1;
--
--     -- Audit (TASARIM KARARI 3): save_staff_member İLE AYNI anahtar/diff biçimi.
--     insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
--     values (p_org, auth.uid(), 'staff.saved', 'staff_member', v_staff_id,
--             jsonb_build_object('staff_id', v_staff_id, 'role', 'ogretmen', 'active', true));
--   end loop;
--
--   return v_count;
-- end;
-- $function$

-- ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- BÖLÜM 1 — F1: class_teachers.staff_member_id
-- ════════════════════════════════════════════════════════════════════════════════════════════════════════════════

alter table public.class_teachers alter column user_id drop not null;

alter table public.class_teachers add column staff_member_id uuid;

alter table public.class_teachers
  add constraint class_teachers_staff_member_fkey
  foreign key (organization_id, staff_member_id)
  references public.staff_members (organization_id, id)
  on delete cascade;

alter table public.class_teachers
  add constraint class_teachers_class_id_staff_member_id_key unique (class_id, staff_member_id);

create index class_teachers_staff_member_id_idx on public.class_teachers (staff_member_id);

alter table public.class_teachers
  add constraint class_teachers_user_or_staff_check
  check (user_id is not null or staff_member_id is not null);

-- ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- BÖLÜM 2 — F2: class_teachers_insert — personel satırında (user_id boş) hesap kampüs koşulu aranmaz
-- ════════════════════════════════════════════════════════════════════════════════════════════════════════════════

alter policy class_teachers_insert on public.class_teachers with check (
  public.role_can(public.current_role(organization_id), 'class.manage')
  and exists (
    select 1 from public.classes c
    where c.id = class_teachers.class_id
      and c.organization_id = class_teachers.organization_id
      and (
        class_teachers.user_id is null
        or public.user_can_access_location(class_teachers.user_id, class_teachers.organization_id, c.location_id)
      )
  )
);

-- ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- BÖLÜM 3 — F4: yıl devri (gövdeler katalogdan; yalnız F4 satırları değişti)
-- ════════════════════════════════════════════════════════════════════════════════════════════════════════════════

CREATE OR REPLACE FUNCTION public.get_rollover_roster(p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
          where cg.child_id = ch.id),
        -- G88 K5 — zincir kardeş: family_key'in dayandığı TÜM veli id'leri
        -- (sıralı) — family_key GERİYE UYUM için AYNEN kalır, türetilmiş.
        'guardian_ids', coalesce((
          select array_agg(cg2.guardian_id order by cg2.guardian_id)
          from child_guardians cg2
          where cg2.child_id = ch.id), array[]::uuid[]),
        -- G88 K9 — açık borç göstergesi (devir sihirbazı özet ekranı).
        'acik_fatura_sayi', (
          select count(*)::int from public.invoices i
          where i.child_id = ch.id and i.deleted_at is null
            and i.status in ('pending', 'partial', 'overdue')),
        'acik_fatura_tutar', coalesce((
          select sum(greatest(i.amount - coalesce((
            select sum(pm.amount) from public.payments pm where pm.invoice_id = i.id
          ), 0), 0))
          from public.invoices i
          where i.child_id = ch.id and i.deleted_at is null
            and i.status in ('pending', 'partial', 'overdue')
        ), 0)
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
          select count(*) from class_teachers ct where ct.class_id = c.id and ct.staff_member_id is not null),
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
$function$;

CREATE OR REPLACE FUNCTION public.apply_academic_year_rollover(p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
        insert into class_teachers (organization_id, class_id, user_id, staff_member_id, is_lead)
        select v_org, v_new_class_id, ct.user_id, ct.staff_member_id, ct.is_lead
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
$function$;

-- ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- BÖLÜM 4 — F5: paylaşım ve öğretmen aktarma izleri düşer
-- ════════════════════════════════════════════════════════════════════════════════════════════════════════════════

drop function public.get_shared_distributions(uuid);
drop function public.share_distribution(uuid, uuid, boolean);
drop function public.import_teachers_to_staff(uuid);

alter table public.distributions drop column shared_at;
