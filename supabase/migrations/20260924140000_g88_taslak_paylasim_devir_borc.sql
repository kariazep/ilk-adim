-- G88 Dalga C — şube dağıtımı taslağının öğretmenlerle paylaşımı (K6/K7) +
-- akademik yıl devri rosterine açık borç göstergesi (K9).
-- Spec: docs/superpowers/specs/2026-09-23-g88-orta-kalemler-design.md §0
-- K6/K7/K9, §1.2, §1.3, §2.2. Plan: docs/superpowers/plans/2026-09-23-g88-
-- orta-kalemler.md "Dalga C". Kullanıcı onayı 2026-09-23.
--
-- GERİ ALMA (rollback):
--   alter table public.distributions drop column shared_at;
--   drop function if exists public.share_distribution(uuid, uuid, boolean);
--   drop function if exists public.get_shared_distributions(uuid);
--   public.get_rollover_roster(jsonb) ← ÖNCEKİ tanım AYNEN `create or
--     replace` ile yeniden çalıştırılır (DROP YOK, mevcut migration dosyaları
--     DÜZENLENMEZ):
--     supabase/migrations/20260924130000_g88_ice_aktarma_servis_aidat.sql:675-768
--     (üçlü revoke/grant dahil, satır 762-766).
--
-- ════════════════════════════════════════════════════════════════════════
-- BÖLÜM 1 — public.distributions.shared_at: taslağın öğretmenlerle
-- paylaşılıp paylaşılmadığı (NULL = paylaşılmamış). Yeni TABLO/SEQUENCE/
-- FONKSİYON DEĞİL, yalnız kolon — G40 grant modeli (kimse erişemez doğar,
-- açıkça grant edilir) SADECE public şemasındaki YENİ tablo/sequence'lar
-- için geçerlidir; mevcut bir tabloya kolon eklemek `95_g40_grant_paritesi.
-- sql`i DEĞİŞTİRMEZ ve yeni kolon tablo düzeyindeki MEVCUT haklara devreder
-- (`distributions` için kolon-listeli bir grant depoda YOK — `grep -rn "on
-- distributions" supabase/migrations/*.sql | grep -i grant` sıfır döner).
-- `distributions` RLS/policy'lerine (distributions_select — lottery.manage)
-- DOKUNULMAZ; okuma yalnız aşağıdaki iki DEFINER RPC üzerinden, RLS'yi
-- kendi kapı sırasıyla atlayarak yapılır (K5 roster RPC'leriyle AYNI kalıp).
-- ════════════════════════════════════════════════════════════════════════

alter table public.distributions add column shared_at timestamptz;

-- ════════════════════════════════════════════════════════════════════════
-- BÖLÜM 2 — public.share_distribution(uuid, uuid, boolean): K6 taslağı
-- öğretmenlerle paylaş/paylaşımı kaldır (toggle). YENİ fonksiyon.
-- ════════════════════════════════════════════════════════════════════════
-- Kapı sırası: (1) argüman null → gecersiz_girdi; (2) lottery.manage yok
-- (owner/admin dışı — teacher/parent dahil) → yetkisiz; (3) taslak org'a ait
-- DEĞİL ya da status <> 'draft' (applied taslak PAYLAŞILAMAZ/kaldırılamaz)
-- → gecersiz_girdi — org süzgeci WHERE'de olduğundan başka org'un taslağı da
-- bu dala düşer, bilgi SIZDIRMAZ (Aşama 8 dersi). Denetim satırı YAZILMAZ
-- (G66 kararı — taslak paylaşımı kayıt-dışı iç iletişim, apply_distribution/
-- save_distribution'ın aksine).

create or replace function public.share_distribution(p_org uuid, p_id uuid, p_paylas boolean)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_status text;
  v_shared timestamptz;
begin
  if p_org is null or p_id is null or p_paylas is null then
    raise exception 'gecersiz_girdi';
  end if;
  if not public.role_can(coalesce(public.current_role(p_org), ''), 'lottery.manage') then
    raise exception 'yetkisiz';
  end if;

  select status into v_status from public.distributions
  where id = p_id and organization_id = p_org;

  if not found or v_status <> 'draft' then
    raise exception 'gecersiz_girdi';
  end if;

  update public.distributions
  set shared_at = case when p_paylas then now() else null end,
      updated_at = now()
  where id = p_id and organization_id = p_org
  returning shared_at into v_shared;

  return jsonb_build_object('id', p_id, 'shared_at', v_shared);
end;
$$;

revoke execute on function public.share_distribution(uuid, uuid, boolean) from public;
revoke execute on function public.share_distribution(uuid, uuid, boolean) from anon;
revoke execute on function public.share_distribution(uuid, uuid, boolean) from authenticated;
grant  execute on function public.share_distribution(uuid, uuid, boolean) to authenticated;

-- ════════════════════════════════════════════════════════════════════════
-- BÖLÜM 3 — public.get_shared_distributions(uuid): K7 öğretmen portalının
-- "Şube Taslakları" sekmesi. YENİ fonksiyon.
-- ════════════════════════════════════════════════════════════════════════
-- Kapı sırası: (1) p_org null → gecersiz_girdi; (2) rol teacher/owner/admin
-- DIŞINDA (parent dahil) → yetkisiz. Gövde: yalnız `shared_at is not null
-- and status = 'draft'` (K6'nın toggle-false'u ve apply_distribution'ın
-- draft→applied geçişi burada otomatik ELENİR — applied bir taslakta
-- shared_at teorik olarak dolu kalsa bile status süzgeci onu YİNE DIŞLAR),
-- `shared_at desc`, en çok 10. `siniflar`/`cocuklar` taslağın `result.
-- yerlesen` (snake_case — `features/distribution/api.ts:180-186` kanıtı) +
-- `criteria.class_ids` üzerinden `classes`/`children` ile INNER JOIN
-- edilir: silinmiş/yabancı-org çocuk/sınıf SESSİZCE atlanır (K6, `get_
-- distribution_roster`in "erişilemeyen kampüs sızdırmaz" dersinin devamı).
-- Şekil kontrolleri `coalesce(jsonb_typeof(...), '')` fail-closed kalıbı
-- (Aşama 7 dersi). `benim_siniflarim` `class_teachers` ∩ taslak sınıfları —
-- Yalnız pozitif `in (select` biçimi kullanılır; NOT IN alt-sorgu deseni YOK.

create or replace function public.get_shared_distributions(p_org uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_role text;
begin
  if p_org is null then
    raise exception 'gecersiz_girdi';
  end if;
  v_role := coalesce(public.current_role(p_org), '');
  if v_role not in ('teacher', 'owner', 'admin') then
    raise exception 'yetkisiz';
  end if;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', d.id,
      'title', d.title,
      'period', d.period,
      'updated_at', d.updated_at,
      'shared_at', d.shared_at,
      'siniflar', case
        when coalesce(jsonb_typeof(d.criteria->'class_ids'), '') <> 'array' then '[]'::jsonb
        else coalesce((
          select jsonb_agg(jsonb_build_object(
            'class_id', c.id,
            'name', c.name,
            'capacity', c.capacity,
            'yerlesen', (
              select count(*)::int
              from jsonb_array_elements(coalesce(d.result->'yerlesen', '[]'::jsonb)) el
              where el->>'class_id' = c.id::text)
          ) order by c.name)
          from jsonb_array_elements_text(d.criteria->'class_ids') cid
          join public.classes c
            on c.id = cid::uuid
           and c.organization_id = p_org
           and c.deleted_at is null
        ), '[]'::jsonb)
      end,
      'cocuklar', coalesce((
        select jsonb_agg(jsonb_build_object(
          'child_id', ch.id,
          'ad', ch.first_name || ' ' || ch.last_name,
          'class_id', el->>'class_id'
        ) order by ch.last_name, ch.first_name)
        from jsonb_array_elements(coalesce(d.result->'yerlesen', '[]'::jsonb)) el
        join public.children ch
          on ch.id = (el->>'child_id')::uuid
         and ch.organization_id = p_org
         and ch.deleted_at is null
      ), '[]'::jsonb),
      'benim_siniflarim', coalesce((
        select jsonb_agg(ct.class_id)
        from public.class_teachers ct
        where ct.organization_id = p_org
          and ct.user_id = auth.uid()
          and ct.class_id::text in (
            select jsonb_array_elements_text(coalesce(d.criteria->'class_ids', '[]'::jsonb)))
      ), '[]'::jsonb)
    ) order by d.shared_at desc)
    from (
      select *
      from public.distributions
      where organization_id = p_org
        and shared_at is not null
        and status = 'draft'
      order by shared_at desc
      limit 10
    ) d
  ), '[]'::jsonb);
end;
$$;

revoke execute on function public.get_shared_distributions(uuid) from public;
revoke execute on function public.get_shared_distributions(uuid) from anon;
revoke execute on function public.get_shared_distributions(uuid) from authenticated;
grant  execute on function public.get_shared_distributions(uuid) to authenticated;

-- ════════════════════════════════════════════════════════════════════════
-- BÖLÜM 4 — public.get_rollover_roster(jsonb): K9 açık borç göstergesi.
-- `create or replace` — Dalga A'nın `guardian_ids`li SON hali (20260924130000
-- :675-768) BİREBİR + çocuk satırına iki yeni alan.
-- ════════════════════════════════════════════════════════════════════════
-- `acik_fatura_sayi`/`acik_fatura_tutar`: `invoices.status in ('pending',
-- 'partial','overdue')` + `deleted_at is null` (paid/cancelled/silinmiş HİÇ
-- sayılmaz). Tutar = `amount` − o faturanın ödemeleri toplamı (`payments.
-- invoice_id`), negatifse `greatest(...,0)` ile 0'a sabitlenir (partial'da
-- kalan borç); sayı = bu filtrede kaç fatura olduğu (ödeme durumundan
-- BAĞIMSIZ — partial da 1 fatura olarak sayılır).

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
