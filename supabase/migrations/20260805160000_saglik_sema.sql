-- Dalga 3 (sağlık & kayıt) Görev 1 — child_health_profiles şeması: sağlık
-- verisinin `children`'dan AYRI, rıza-kapılı (G2) bir tabloya taşınmasının
-- temeli. Kaynak: .superpowers/sdd/2026-08-05-dalga-3-saglik-kayit/
-- gorev-1-brief.md (Global Kısıtlar + Görev 1 Adım 2), teknik-mimari.md §7.2c
-- (health_data rıza kapısı), @shared/health (HEALTH_ALLERGIES/HEALTH_ILLNESSES
-- — CHECK'ler burada AYNI slug listeleriyle birebir tutulmalı).
--
-- Bu görevde RPC YOK (save_health_profile/log_medication G2'nin işi) —
-- yalnız tablo + RLS (SELECT: owner/admin + teacher; veli policy'si YOK;
-- YAZMA policy'si HİÇ YOK — yalnız G2'nin SECURITY DEFINER RPC'si) + eski
-- `children` sağlık kolonlarının göçü + `upsert_child_with_guardians`'ın bu
-- 4 alandan arındırılması.

-- ════════════════════════════════════════════════════════════════════
-- 1. child_health_profiles tablosu (brief Adım 2(a) AYNEN — organization_id
--    İLK kolon; child_id UNIQUE (1 çocuk = 1 profil); allergies/illnesses
--    CHECK'leri @shared/health'teki HEALTH_ALLERGY_SLUGS/HEALTH_ILLNESS_
--    SLUGS'la birebir. `id`/`created_at`: brief'in domain-kolon listesinde
--    YOK ama bu şemadaki HER tabloda var — evrensel iskele kolonları (PK +
--    oluşturma zaman damgası), "birebir" kısıtı yalnız sağlık alanlarının
--    kendisi için geçerli.
-- ════════════════════════════════════════════════════════════════════

create table child_health_profiles (
  organization_id uuid not null references organizations(id) on delete cascade,
  id uuid primary key default gen_random_uuid(),
  child_id uuid not null references children(id) on delete cascade,
  blood_type text,
  allergies text[],
  allergy_notes text,
  illnesses text[],
  diet_notes text,
  medication_notes text,
  emergency_notes text,
  special_condition text,
  -- G2'nin save_health_profile RPC'si auth.uid() ile doldurur — bu görevde
  -- yazma yolu olmadığından (yalnız göç/seed doğrudan tabloya yazıyor)
  -- NOT NULL DEĞİL (göç satırlarının gerçek bir "kim güncelledi" bağlamı yok).
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (child_id),
  -- NULL <@ herhangi bir dizi NULL döner ve CHECK'te NULL=geçer (yalnız FALSE
  -- reddedilir) — allergies/illnesses NULL bırakılabilir (brief: "tüm alanlar
  -- opsiyonel/nullable"), dolduğunda yalnız kaynak slug listesinden olabilir.
  constraint child_health_profiles_allergies_check
    check (allergies <@ array['fistik','gluten','sut','yumurta','kakao','cilek','bal','deniz_urunleri']::text[]),
  constraint child_health_profiles_illnesses_check
    check (illnesses <@ array['astim','diyabet','epilepsi','kalp','g6pd','gelisim']::text[])
);
create index on child_health_profiles (organization_id);

create trigger set_updated_at before update on public.child_health_profiles
  for each row execute function public.set_updated_at();

-- ════════════════════════════════════════════════════════════════════
-- 2. RLS (brief Adım 2(b) AYNEN): SELECT owner/admin (org) + teacher (yalnız
--    current_teacher_child_ids()'teki çocuklar); VELİ POLİCY'Sİ YOK (health_
--    data rıza-kapılı G2 RPC'si dışında veliye HİÇ açılmaz — künye kartındaki
--    özet rozetin AKSİNE, bu tablo ham sağlık verisi taşır); INSERT/UPDATE/
--    DELETE policy'si YOK (yazma yalnız G2'nin SECURITY DEFINER RPC'si —
--    fonksiyon sahibi olarak RLS'i zaten atlar, client'a policy AÇILMAZ).
--    mesajlasma_sema.sql'deki "ayrı-policy-OR'lanır" kalıbı AYNEN (bkz. brief
--    "ÜÇ KAPI RPC emsali" işaretçisi).
-- ════════════════════════════════════════════════════════════════════

alter table child_health_profiles enable row level security;

create policy "child_health_profiles_staff_select" on child_health_profiles
  for select using ( coalesce(public.current_role(organization_id), '') in ('owner','admin') );

create policy "child_health_profiles_teacher_select" on child_health_profiles
  for select using (
    coalesce(public.current_role(organization_id), '') = 'teacher'
    and child_id in (select public.current_teacher_child_ids())
  );

-- Yalnız SELECT grant'ı — messages/message_threads (20260805103000_mesajlasma_
-- sema.sql) İLE AYNI kalıp: INSERT/UPDATE/DELETE için authenticated'e HİÇ
-- grant verilmez, bu yüzden doğrudan yazma denemesi RLS politikasına bile
-- ulaşmadan GRANT seviyesinde "permission denied for table" (42501) ile
-- reddedilir. G2'nin RPC'si SECURITY DEFINER olarak fonksiyon SAHİBİNİN
-- (postgres) yetkisiyle çalışacağından bu grant'a ihtiyaç duymaz.
grant select on child_health_profiles to authenticated, service_role;

-- ════════════════════════════════════════════════════════════════════
-- 3. Göç (brief Adım 2(c) AYNEN): eski children.blood_type/allergies/
--    medical_notes/special_notes → yeni tabloya. Göç ÖNCESİ/SONRASI sayım
--    `raise notice` ile (kanıt `supabase db reset` çıktısında görünür,
--    görev raporuna da satır sayısı BİREBİR aktarılacak).
--
--    Alan eşlemesi (brief'te AYNEN verildi, karışık gibi görünse de KASITLI):
--    eski `allergies` (serbest metin) → yeni `allergy_notes` (serbest metin
--    alanı, YENİ slug-enum `allergies` kolonuna DEĞİL — o alan G2'de veli/
--    personelin yeniden seçeceği yapılandırılmış veridir); eski `medical_
--    notes` → yeni `emergency_notes`; eski `special_notes` → yeni `special_
--    condition`. Yeni `allergies`/`illnesses` (slug dizisi) göçte HİÇ
--    doldurulmaz (eski serbest metinden slug'a otomatik eşleme YOK — brief
--    bunu istemedi, G2/G3 kullanıcı yeniden seçer).
-- ════════════════════════════════════════════════════════════════════

do $$
declare
  v_before int;
  v_after int;
begin
  select count(*) into v_before from children
  where deleted_at is null
    and (blood_type is not null or allergies is not null or medical_notes is not null or special_notes is not null);
  raise notice 'saglik gocu ONCESI aday children satir sayisi: %', v_before;

  -- on conflict gerekmez — tablo bu migration'da yeni, kaynak children.id
  -- PK, tek seferlik blok (aynı child_id ikinci kez insert edilemez).
  insert into child_health_profiles (organization_id, child_id, blood_type, allergy_notes, emergency_notes, special_condition)
  select organization_id, id, blood_type, allergies, medical_notes, special_notes
  from children
  where deleted_at is null
    and (blood_type is not null or allergies is not null or medical_notes is not null or special_notes is not null);

  select count(*) into v_after from child_health_profiles;
  raise notice 'saglik gocu SONRASI child_health_profiles satir sayisi: %', v_after;
end $$;

-- Eski sağlık kolonları kaldırılır — children artık sağlık verisi TAŞIMAZ.
alter table children
  drop column blood_type,
  drop column allergies,
  drop column medical_notes,
  drop column special_notes;

-- ════════════════════════════════════════════════════════════════════
-- 4. upsert_child_with_guardians — 4 sağlık parametresi gövdeden ÇIKARILDI
--    (brief Adım 2(c) son cümlesi: "RPC gövdesinden bu 4 alanı çıkaran
--    create or replace AYNI migration'a konur, davranış değişikliği
--    raporlanır"). Kaynak: 20260804150000_borc_turu.sql (bu fonksiyonun EN
--    SON create-or-replace'i — 20260730100000_children.sql'deki ilk
--    tanımdan SONRA yalnız borc_turu.sql onu yeniden tanımlamıştı, advisory
--    lock ekleyerek). Gövde ORADAN BİREBİR kopyalandı, YALNIZ v_blood_type/
--    v_allergies/v_medical_notes/v_special_notes değişkenleri + bunların
--    INSERT/UPDATE'teki kullanımları ÇIKARILDI — advisory lock/limit/veli
--    mantığı DOKUNULMADI. İmza (p jsonb → uuid) DEĞİŞMEDİ, ACL KORUNUR
--    (grant bloğu gerekmez, 20260803105000_effective_features.sql §2
--    emsaliyle AYNI).
--
--    DAVRANIŞ DEĞİŞİKLİĞİ (rapora taşınacak): manage-child EF'i/apps/web
--    üzerinden gönderilen blood_type/allergies/medical_notes/special_notes
--    alanları artık SESSİZCE YOK SAYILIR (ne okunur ne yazılır) — çocuk
--    formu bu görevde bu 4 alanı ZATEN kaldırdı (apps/web tarafı, ayrı not).
--    Sağlık verisi düzenleme G2'nin save_health_profile RPC'sine taşınacak.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.upsert_child_with_guardians(p jsonb)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid := (p->>'organization_id')::uuid;
  v_child_id uuid := nullif(p->>'child_id', '')::uuid;
  v_child jsonb := coalesce(p->'child', '{}'::jsonb);
  v_guardians jsonb := coalesce(p->'guardians', '[]'::jsonb);
  v_is_create boolean;

  v_first text := trim(coalesce(v_child->>'first_name', ''));
  v_last text := trim(coalesce(v_child->>'last_name', ''));
  v_birth_date_text text := v_child->>'birth_date';
  v_birth_date date;
  v_gender text := nullif(trim(coalesce(v_child->>'gender', '')), '');
  v_class_id uuid := nullif(v_child->>'class_id', '')::uuid;
  v_status text := nullif(trim(coalesce(v_child->>'status', '')), '');
  v_photo_consent boolean := coalesce((v_child->>'photo_consent')::boolean, false);

  v_guardian_count int;
  v_primary_count int;
  v_max_children int;
  v_child_count int;

  v_g jsonb;
  v_g_id uuid;
  v_g_full_name text;
  v_g_phone text;
  v_g_phone_norm text;
  v_g_email text;
  v_g_relation text;
  v_g_is_primary boolean;
  v_g_can_pickup boolean;
  v_g_is_emergency boolean;
  v_seen_guardian_ids uuid[] := '{}';
begin
  if coalesce(public.current_role(v_org), '') not in ('owner','admin') then
    raise exception 'yetkisiz';
  end if;

  v_is_create := v_child_id is null;

  -- (a) class_id verildiyse aynı org'a ait olmalı.
  if v_class_id is not null and not exists (
    select 1 from classes where id = v_class_id and organization_id = v_org
  ) then
    raise exception 'gecersiz_girdi';
  end if;

  -- (b) UPDATE modunda hedef çocuk GERÇEKTEN bu org'a ait olmalı.
  if not v_is_create and not exists (
    select 1 from children where id = v_child_id and organization_id = v_org
  ) then
    raise exception 'gecersiz_girdi';
  end if;

  if v_first = '' or v_last = '' or coalesce(v_birth_date_text, '') = '' then
    raise exception 'gecersiz_girdi';
  end if;
  v_birth_date := v_birth_date_text::date;

  v_status := coalesce(v_status, 'active');
  if v_status not in ('active','on_leave','graduated','left') then
    raise exception 'gecersiz_girdi';
  end if;

  select count(*),
         count(*) filter (where coalesce((g->>'is_primary')::boolean, false))
  into v_guardian_count, v_primary_count
  from jsonb_array_elements(v_guardians) as g;

  if v_guardian_count = 0 or v_primary_count <> 1 then
    raise exception 'gecersiz_girdi';
  end if;

  if exists (
    select 1 from jsonb_array_elements(v_guardians) as g
    where trim(coalesce(g->>'full_name', '')) = ''
       or trim(coalesce(g->>'phone', '')) = ''
       or coalesce(g->>'relation', '') not in ('anne','baba','anneanne','dede','vasi','diger')
  ) then
    raise exception 'gecersiz_girdi';
  end if;

  -- NOT (hakemlik düzeltmesi — bkz. rapor): aktif/trialing abonelik satırı
  -- HİÇ YOKSA (cancelled/past_due/hiç abonelik) sorgu 0 satır döndürür ve
  -- v_max_children NULL kalırdı — bu, "gerçek plan.max_children değeri
  -- NULL (enterprise=sınırsız)" durumuyla AYNI görünüyordu, yani limit
  -- kontrolü tamamen ATLANIYORDU (fail-open, teknik-mimari §6.3'ün "aktif
  -- abonelik var mı? (yok→402)" adımıyla ve kalıcı fail-closed dersiyle
  -- çelişiyordu). Düzeltme: PL/pgSQL'in FOUND özel değişkeni ile "satır
  -- hiç bulunamadı" ile "satır bulundu ama max_children sütunu NULL"
  -- ayrıştırılıyor — yalnız İKİNCİSİ sınırsız sayılıyor.
  if v_is_create then
    -- Aşama 13 Görev 10 — advisory lock (yarış penceresi sigortası, bkz.
    -- migration başlığındaki gerekçe). Limit kontrolünden VE abonelik
    -- sorgusundan ÖNCE alınır: her ikisi de aynı serileştirilmiş bölgenin
    -- parçası (abonelik satırı da teorik olarak eşzamanlı değişebilir).
    perform pg_advisory_xact_lock(hashtext(v_org::text || ':child-limit'));

    select pl.max_children into v_max_children
    from subscriptions s
    join plans pl on pl.code = s.plan_code
    where s.organization_id = v_org and s.status in ('active','trialing')
    limit 1;

    if not found then
      raise exception 'abonelik_yok';
    end if;

    if v_max_children is not null then
      select count(*) into v_child_count
      from children
      where organization_id = v_org and deleted_at is null and status = 'active';

      if v_child_count >= v_max_children then
        raise exception 'cocuk_limiti';
      end if;
    end if;

    insert into children (
      organization_id, class_id, first_name, last_name, birth_date, gender, status, photo_consent
    ) values (
      v_org, v_class_id, v_first, v_last, v_birth_date, v_gender, v_status, v_photo_consent
    )
    returning id into v_child_id;

    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
    values (v_org, auth.uid(), 'child.created', 'child', v_child_id,
            jsonb_build_object('first_name', v_first, 'last_name', v_last));
  else
    update children set
      class_id = v_class_id,
      first_name = v_first,
      last_name = v_last,
      birth_date = v_birth_date,
      gender = v_gender,
      status = v_status,
      photo_consent = v_photo_consent
    where id = v_child_id;

    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
    values (v_org, auth.uid(), 'child.updated', 'child', v_child_id,
            jsonb_build_object('first_name', v_first, 'last_name', v_last));
  end if;

  -- ── Veliler: çözüm + bağ upsert ─────────────────────────────────────
  for v_g in select * from jsonb_array_elements(v_guardians) loop
    v_g_id := nullif(v_g->>'guardian_id', '')::uuid;
    v_g_full_name := trim(coalesce(v_g->>'full_name', ''));
    v_g_phone := trim(coalesce(v_g->>'phone', ''));
    v_g_email := nullif(trim(coalesce(v_g->>'email', '')), '');
    v_g_relation := v_g->>'relation';
    v_g_is_primary := coalesce((v_g->>'is_primary')::boolean, false);
    v_g_can_pickup := coalesce((v_g->>'can_pickup')::boolean, true);
    v_g_is_emergency := coalesce((v_g->>'is_emergency_contact')::boolean, false);
    v_g_phone_norm := regexp_replace(v_g_phone, '\D', '', 'g');

    if v_g_id is not null then
      if not exists (
        select 1 from guardians where id = v_g_id and organization_id = v_org and deleted_at is null
      ) then
        raise exception 'gecersiz_girdi';
      end if;
    else
      -- Kardeş tekilleştirme: normalize telefonla ara, varsa YENİDEN KULLAN.
      select id into v_g_id from guardians
      where organization_id = v_org and deleted_at is null
        and regexp_replace(phone, '\D', '', 'g') = v_g_phone_norm
      limit 1;

      if v_g_id is null then
        insert into guardians (organization_id, full_name, phone, email)
        values (v_org, v_g_full_name, v_g_phone, v_g_email)
        returning id into v_g_id;
      end if;
    end if;

    v_seen_guardian_ids := v_seen_guardian_ids || v_g_id;

    insert into child_guardians (
      organization_id, child_id, guardian_id, relation, is_primary, can_pickup, is_emergency_contact
    ) values (
      v_org, v_child_id, v_g_id, v_g_relation, v_g_is_primary, v_g_can_pickup, v_g_is_emergency
    )
    on conflict (child_id, guardian_id) do update set
      relation = excluded.relation,
      is_primary = excluded.is_primary,
      can_pickup = excluded.can_pickup,
      is_emergency_contact = excluded.is_emergency_contact;
  end loop;

  -- UPDATE modunda: gönderilmeyen mevcut bağlar silinir (veli kaydı SİLİNMEZ).
  if not v_is_create then
    delete from child_guardians
    where child_id = v_child_id
      and guardian_id <> all (v_seen_guardian_ids);
  end if;

  return v_child_id;
end;
$$;
