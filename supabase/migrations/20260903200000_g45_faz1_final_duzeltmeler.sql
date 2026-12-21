-- G45 Faz 1 — final bütün-dal incelemesi düzeltmeleri (Ruling R14, tek
-- düzeltme dalgası). Bu migration YALNIZ C1 (Critical) ve I1 (Important)
-- bulgularının SQL tarafını taşır; geçmiş migration'lar (20260903150000,
-- 20260903180000) DÜZENLENMEDİ — CLAUDE.md kuralı gereği yeni `create or
-- replace` burada yazılır. Damga dizindeki en büyük damgadan (20260903190000)
-- büyük.
--
-- GERİ ALMA (ters sırada, ikisi de ÖNCEKİ tanımlarına dönüş):
--   1) upsert_child_with_guardians: 20260903180000_g45_sayac_ve_kayit.sql:
--      718-1183 gövdesini AYNEN yeniden çalıştır (UPDATE dalında
--      special_education = coalesce((v_child->>'special_education')::boolean,
--      false) — anahtar yokluğu false'a ÇEKER, C1 hatası GERİ GELİR).
--   2) get_guardian_documents: 20260903150000_g45_veli_okuma_rpc.sql:25-125
--      gövdesini AYNEN yeniden çalıştır (children SELECT'inde
--      `c.status in ('active','on_leave')` filtresi YOK, I1 hatası GERİ GELİR).
--
-- ════════════════════════════════════════════════════════════════════
-- C1 (CRITICAL) — upsert_child_with_guardians UPDATE dalı, çocuk formunu
-- ikinci kez kaydetmek (istemci `special_education` anahtarını HİÇ
-- göndermez — apps/web/src/features/children/api.ts:483-490) her seferinde
-- special_education'ı SESSİZCE false'a çekiyordu (coalesce(NULL,false)).
-- Sonuç: RAM raporu zorunluluğu kalıcı kayboluyordu, geri açacak arayüz yok.
-- Düzeltme: anahtar YOKLUĞU "değiştirme" olarak yorumlanır — `v_child ?
-- 'special_education'` (jsonb anahtar-varlık operatörü) anahtar GÖNDERİLDİYSE
-- yeni değeri yazar, GÖNDERİLMEDİYSE mevcut children.special_education'ı
-- KORUR. INSERT dalı DEĞİŞMEDİ (yeni çocukta coalesce(...,false) doğru
-- varsayılan — anahtar yokluğu "özel eğitim yok" demektir, "koru" değil,
-- çünkü korunacak eski bir satır YOK).
-- Gövde AYNEN 20260903180000'den kopyalandı — TEK satır değişti (aşağıda
-- işaretli).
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
  -- G45 Görev 7 (E6): çocuk formunda düzenlenebilir RAM-koşul kaynağı.
  v_special_education boolean := coalesce((v_child->>'special_education')::boolean, false);

  v_guardian_count int;
  v_primary_count int;
  v_legal_count int;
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
  v_g_is_legal boolean;
  v_g_receives_notifications boolean;
  v_g_emergency_priority int;
  v_g_notes text;
  v_g_address text;
  v_g_court_date date;
  v_g_court_no text;
  v_g_court_name text;
  v_child_guardian_id uuid;
  v_seen_guardian_ids uuid[] := '{}';

  -- G26 Bölüm 4 Görev 2 — çift-kaynak kapatma bloğunun yerel değişkenleri
  -- (bkz. gövde içindeki blok, ELLE SENKRON İKİLİ: public.set_consent).
  v_text_version text;
  v_ip inet;
  v_acik_id uuid;
  v_acik_surum text;
  v_yeni_consent_id uuid;
begin
  if not public.role_can(coalesce(public.current_role(v_org), ''), 'child.create') then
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

  -- G20 Faz 3b (U-B) — lokasyon kapısı: YALNIZ UPDATE dalı (mevcut çocuğun
  -- lokasyonu); CREATE dalına dokunulmadı.
  if not v_is_create and not exists (
    select 1 from children where id = v_child_id and organization_id = v_org
      and location_id in (select public.current_location_ids(v_org))
  ) then
    raise exception 'yetkisiz';
  end if;

  if v_first = '' or v_last = '' or coalesce(v_birth_date_text, '') = '' then
    raise exception 'gecersiz_girdi';
  end if;
  v_birth_date := v_birth_date_text::date;

  v_status := coalesce(v_status, 'active');
  if v_status not in ('active','on_leave','graduated','left') then
    raise exception 'gecersiz_girdi';
  end if;

  -- G22 Faz 2 (d) — küme doğrulaması genişledi: mevcut "tam 1 birincil" +
  -- YENİ "en az 1 yasal temsilci". check_guardian_invariants_trg'in commit
  -- anında ZATEN zorunlu kılacağı kuralın RPC girdi kapısındaki ERKEN
  -- yansıması — yazmadan ÖNCE reddeder, deferred trigger'a bel bağlamaz
  -- (KIRMIZI ÖNCELİK, bkz. migration başlığı).
  select count(*),
         count(*) filter (where coalesce((g->>'is_primary')::boolean, false)),
         count(*) filter (where coalesce((g->>'is_legal_representative')::boolean, false))
  into v_guardian_count, v_primary_count, v_legal_count
  from jsonb_array_elements(v_guardians) as g;

  if v_guardian_count = 0 or v_primary_count <> 1 or v_legal_count = 0 then
    raise exception 'gecersiz_girdi';
  end if;

  -- G22 Faz 2 fix turu 1 (Opus Minor 3 — kontrolör: KIRMIZI ÖNCELİK'i
  -- yeniden açma riski): payload içinde AYNI guardian_id VEYA AYNI
  -- normalize telefonla iki öğe varsa, aşağıdaki yazma döngüsü ikinciyi
  -- BİRİNCİNİN ÜZERİNE yazar (`on conflict (child_id, guardian_id)`) —
  -- yukarıdaki öğe-sayısı kapısı bunu YAKALAYAMAZ (2 "farklı" öğe sanıp
  -- primary/legal saymışken, gerçekte yazılan satır sayısı daha AZ olabilir;
  -- döngüde SON işlenen öğe kazanır, ilk öğenin primary/legal biti
  -- kaybolabilir — tam da KIRMIZI ÖNCELİK'in commit-anı çökme türü). Yazmadan
  -- ÖNCE, iki ayrı mükerrer sınaması (guardian_id / normalize telefon).
  if exists (
    select 1 from (
      select nullif(g->>'guardian_id', '')::uuid as gid
      from jsonb_array_elements(v_guardians) as g
      where nullif(g->>'guardian_id', '') is not null
      group by nullif(g->>'guardian_id', '')::uuid
      having count(*) > 1
    ) dup
  ) then
    raise exception 'gecersiz_girdi';
  end if;

  if exists (
    select 1 from (
      select regexp_replace(trim(coalesce(g->>'phone', '')), '\D', '', 'g') as norm_phone
      from jsonb_array_elements(v_guardians) as g
      group by regexp_replace(trim(coalesce(g->>'phone', '')), '\D', '', 'g')
      having count(*) > 1
    ) dup
  ) then
    raise exception 'gecersiz_girdi';
  end if;

  -- G22 Faz 2 (a) — relation beyaz-listesine 'babaanne' eklendi.
  if exists (
    select 1 from jsonb_array_elements(v_guardians) as g
    where trim(coalesce(g->>'full_name', '')) = ''
       or trim(coalesce(g->>'phone', '')) = ''
       or coalesce(g->>'relation', '') not in ('anne','baba','anneanne','babaanne','dede','vasi','diger')
  ) then
    raise exception 'gecersiz_girdi';
  end if;

  -- G22 Faz 2 (b+c) — yeni alan doğrulaması, YAZMADAN ÖNCE (ÜÇ KAPI/save_
  -- driver girdi-doğrulama üslubu AYNEN — 20260813120000_g21_sofor_rpc.sql:
  -- 266-323: tarih HAM 22007/22008 sızdırmadan begin/exception ile yakalanır).
  for v_g in select * from jsonb_array_elements(v_guardians) loop
    if v_g->>'emergency_priority' is not null and trim(v_g->>'emergency_priority') <> '' then
      begin
        v_g_emergency_priority := trim(v_g->>'emergency_priority')::int;
      exception when invalid_text_representation or numeric_value_out_of_range then
        raise exception 'gecersiz_girdi';
      end;
      if v_g_emergency_priority <= 0 then
        raise exception 'gecersiz_girdi';
      end if;
    end if;

    if v_g->>'notes' is not null and length(v_g->>'notes') > 500 then
      raise exception 'gecersiz_girdi';
    end if;

    if v_g->>'address' is not null and length(v_g->>'address') > 300 then
      raise exception 'gecersiz_girdi';
    end if;

    -- (c) Vasi kapısı: relation='vasi' olan öğede mahkeme üçlüsü ZORUNLU.
    if coalesce(v_g->>'relation', '') = 'vasi' then
      v_g_court_no := nullif(trim(coalesce(v_g->>'court_decision_no', '')), '');
      v_g_court_name := nullif(trim(coalesce(v_g->>'court_name', '')), '');
      if nullif(trim(coalesce(v_g->>'court_decision_date', '')), '') is null
         or v_g_court_no is null or v_g_court_name is null then
        raise exception 'gecersiz_girdi';
      end if;
      if length(v_g_court_no) > 60 or length(v_g_court_name) > 120 then
        raise exception 'gecersiz_girdi';
      end if;
      begin
        v_g_court_date := (v_g->>'court_decision_date')::date;
      exception when invalid_datetime_format or datetime_field_overflow or invalid_text_representation then
        raise exception 'gecersiz_girdi';
      end;
    end if;
  end loop;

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
    where s.organization_id = v_org and s.status in ('active', 'trialing')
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
      organization_id, class_id, first_name, last_name, birth_date, gender, status, photo_consent,
      special_education
    ) values (
      v_org, v_class_id, v_first, v_last, v_birth_date, v_gender, v_status, v_photo_consent,
      v_special_education
    )
    returning id into v_child_id;

    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
    values (v_org, auth.uid(), 'child.created', 'child', v_child_id,
            jsonb_build_object('first_name', v_first, 'last_name', v_last));
  else
    -- ══════════════════════════════════════════════════════════════════
    -- C1 DÜZELTMESİ (final bütün-dal incelemesi, Ruling R14) — TEK DEĞİŞEN
    -- SATIR: istemci `special_education` anahtarını hiç göndermediğinde
    -- (bugünkü tüm çağrılar — apps/web/src/features/children/api.ts child
    -- nesnesi bu anahtarı hiç taşımıyor) `coalesce(v_special_education,
    -- false)` mevcut bayrağı SESSİZCE false'a çekiyordu. `v_child ?
    -- 'special_education'` (jsonb anahtar-varlık operatörü) anahtar
    -- GÖNDERİLMEDİYSE mevcut children.special_education'ı KORUR;
    -- GÖNDERİLDİYSE (Faz 2'de bir düzenleme arayüzü eklendiğinde)
    -- v_special_education'ı YAZAR. INSERT dalı DEĞİŞMEDİ (yukarıda) —
    -- yeni çocukta korunacak eski satır yok, coalesce(...,false) doğru.
    -- ══════════════════════════════════════════════════════════════════
    update children set
      class_id = v_class_id,
      first_name = v_first,
      last_name = v_last,
      birth_date = v_birth_date,
      gender = v_gender,
      status = v_status,
      photo_consent = v_photo_consent,
      special_education = case
        when v_child ? 'special_education' then v_special_education
        else children.special_education
      end
    where id = v_child_id;

    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
    values (v_org, auth.uid(), 'child.updated', 'child', v_child_id,
            jsonb_build_object('first_name', v_first, 'last_name', v_last));
  end if;

  -- ══════════════════════════════════════════════════════════════════════
  -- G26 Bölüm 4 Görev 2 — ÇİFT KAYNAK KAPANDI. Bu noktaya kadar
  -- children.photo_consent yazıldı (senkron KOPYA — kanonik kaynak DEĞİL).
  -- Kanonik kaynak `consents`; buradan sonra o da yazılır.
  -- ⚠ ELLE SENKRON İKİLİ: ikizi public.set_consent'tedir (AYNI migration).
  --    Biri değişirse DİĞERİ DE değişmelidir; pgTAP 22_consents.sql iki
  --    yolun ürettiği satır şeklinin AYNI olduğunu doğrular.
  -- ⚠ set_consent RPC'si ÇAĞRILMAZ — gerekçe migration başlığındaki iki
  --    madde (lokasyon kapısı + no-op güvenli revoke gereksinimi).
  -- ══════════════════════════════════════════════════════════════════════
  begin
    v_ip := nullif(btrim(split_part(
              (current_setting('request.headers', true)::jsonb ->> 'x-forwarded-for'),
              ',', 1)), '')::inet;
  exception
    when others then
      v_ip := null;
  end;

  select lt.surum into v_text_version
  from legal_texts lt
  where lt.organization_id = v_org
    and lt.consent_type = 'photo'
  order by lt.yayinlandi_at desc, lt.id desc
  limit 1;

  v_text_version := coalesce(v_text_version, 'v0-taslak');

  select c.id, c.text_version into v_acik_id, v_acik_surum
  from consents c
  where c.organization_id = v_org and c.subject_type = 'child'
    and c.subject_id = v_child_id and c.consent_type = 'photo'
    and c.granted = true and c.revoked_at is null;

  if v_photo_consent then
    -- Sürüm değiştiyse: ÖNCE kapat, SONRA aç (consents_tek_acik_uq IMMEDIATE).
    if v_acik_id is not null and v_acik_surum is distinct from v_text_version then
      update consents set revoked_at = now() where id = v_acik_id;
      insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
      values (v_org, auth.uid(), 'consent.revoked', 'consent', v_acik_id,
              jsonb_build_object('consent_type','photo','text_version',v_acik_surum,
                                 'sebep','surum_degisikligi'));
      v_acik_id := null;
    end if;

    if v_acik_id is null then
      insert into consents (organization_id, subject_type, subject_id, consent_type,
                            text_version, granted, granted_by, channel, granted_at, ip)
      values (v_org,'child',v_child_id,'photo',v_text_version,true,auth.uid(),'panel',now(),v_ip)
      returning id into v_yeni_consent_id;

      insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
      values (v_org, auth.uid(), 'consent.granted', 'consent', v_yeni_consent_id,
              jsonb_build_object('consent_type','photo','text_version',v_text_version,
                                 'kaynak','upsert_child'));
    end if;
    -- v_acik_id doluysa (aynı sürüm, zaten açık): İDEMPOTENT — satır/audit YAZILMAZ.
  else
    -- ⚠ NO-OP GÜVENLİ REVOKE: açık satır yoksa HATA YOK (set_consent'in
    --    'gecersiz_durum' sözleşmesinden BİLİNÇLİ FARK — çocuk oluşturma
    --    photo_consent=false ile normal ve sık bir durumdur).
    if v_acik_id is not null then
      update consents set revoked_at = now() where id = v_acik_id;
      insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
      values (v_org, auth.uid(), 'consent.revoked', 'consent', v_acik_id,
              jsonb_build_object('consent_type','photo','text_version',v_acik_surum,
                                 'kaynak','upsert_child'));
    end if;
  end if;

  -- G22 Faz 2 (e) — İKİ GEÇİŞ yazma sırası: UPDATE modunda bağ upsert
  -- döngüsünden ÖNCE TÜM mevcut bağlar is_primary=false'a çekilir —
  -- child_guardians_tek_birincil_idx IMMEDIATE (deferred DEĞİL) olduğundan,
  -- "eski birincili kapat, yeni birincili aç" ara adımlarında iki true satır
  -- ASLA aynı anda var olmaz (aşağıdaki döngü payload'daki TEK birincili
  -- kurar — yukarıdaki v_primary_count=1 doğrulaması bunu garantiler).
  -- G22 Faz 2 fix turu 1 (Opus Minor 6): `and is_primary` eklendi — zaten
  -- false olan satırları gereksiz yere UPDATE etmemek için (aksi halde her
  -- çağrıda TÜM bağlar için gereksiz yeni satır sürümü + trigger olayı
  -- üretilirdi; davranış AYNI, yalnız verimlilik).
  if not v_is_create then
    update child_guardians set is_primary = false where child_id = v_child_id and is_primary;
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
    v_g_is_legal := coalesce((v_g->>'is_legal_representative')::boolean, false);
    v_g_receives_notifications := coalesce((v_g->>'receives_notifications')::boolean, true);
    v_g_emergency_priority := nullif(trim(coalesce(v_g->>'emergency_priority', '')), '')::int;
    v_g_notes := nullif(trim(coalesce(v_g->>'notes', '')), '');
    v_g_address := nullif(trim(coalesce(v_g->>'address', '')), '');
    v_g_phone_norm := regexp_replace(v_g_phone, '\D', '', 'g');

    if v_g_id is not null then
      if not exists (
        select 1 from guardians where id = v_g_id and organization_id = v_org and deleted_at is null
      ) then
        raise exception 'gecersiz_girdi';
      end if;
      -- G22 Faz 2 fix turu 1 (Opus Kritik/Important 1 — kontrolör ruling'i):
      -- guardians PAYLAŞILAN kişi kaydıdır (kardeşler arası aynı veli aynı
      -- satırı kullanır) — öğe 'address' ANAHTARINI TAŞIYORSA güncellenir
      -- (anahtar YOKSA mevcut değer KORUNUR, kısmi patch semantiği — tam-
      -- değiştirme DEĞİL; bir kardeşin formunda adres alanı hiç gönderilmezse
      -- diğer kardeşin girdiği adresi SESSİZCE SİLMEZ).
      if v_g ? 'address' then
        update guardians set address = v_g_address where id = v_g_id;
      end if;
    else
      -- Kardeş tekilleştirme: normalize telefonla ara, varsa YENİDEN KULLAN.
      select id into v_g_id from guardians
      where organization_id = v_org and deleted_at is null
        and regexp_replace(phone, '\D', '', 'g') = v_g_phone_norm
      limit 1;

      if v_g_id is null then
        insert into guardians (organization_id, full_name, phone, email, address)
        values (v_org, v_g_full_name, v_g_phone, v_g_email, v_g_address)
        returning id into v_g_id;
      elsif v_g ? 'address' then
        -- Telefonla YENİDEN KULLANILAN guardian için de AYNI kısmi-patch
        -- kuralı (yukarıdaki dal İLE AYNI gerekçe).
        update guardians set address = v_g_address where id = v_g_id;
      end if;
    end if;

    v_seen_guardian_ids := v_seen_guardian_ids || v_g_id;

    insert into child_guardians (
      organization_id, child_id, guardian_id, relation, is_primary, can_pickup, is_emergency_contact,
      is_legal_representative, receives_notifications, emergency_priority, notes
    ) values (
      v_org, v_child_id, v_g_id, v_g_relation, v_g_is_primary, v_g_can_pickup, v_g_is_emergency,
      v_g_is_legal, v_g_receives_notifications, v_g_emergency_priority, v_g_notes
    )
    on conflict (child_id, guardian_id) do update set
      relation = excluded.relation,
      is_primary = excluded.is_primary,
      can_pickup = excluded.can_pickup,
      is_emergency_contact = excluded.is_emergency_contact,
      is_legal_representative = excluded.is_legal_representative,
      receives_notifications = excluded.receives_notifications,
      emergency_priority = excluded.emergency_priority,
      notes = excluded.notes
    returning id into v_child_guardian_id;

    -- G22 Faz 2 (h) — mahkeme üçlüsü: vasi öğede yazılır/güncellenir
    -- (document_path do-update listesine ALINMAZ — EF'in Faz 3'te finalize
    -- ettiği dosya yolu upsert'le EZİLMEZ); relation vasi DEĞİLSE ve bağın
    -- ESKİ bir court_orders satırı varsa SİLİNİR (tek kaynak tutarlılık —
    -- bir bağ vasi olmaktan çıkınca mahkeme kaydı YETİM KALMAZ).
    if v_g_relation = 'vasi' then
      v_g_court_date := (v_g->>'court_decision_date')::date;
      v_g_court_no := trim(v_g->>'court_decision_no');
      v_g_court_name := trim(v_g->>'court_name');

      insert into guardian_court_orders (
        organization_id, child_guardian_id, court_decision_date, court_decision_no, court_name
      ) values (
        v_org, v_child_guardian_id, v_g_court_date, v_g_court_no, v_g_court_name
      )
      on conflict (child_guardian_id) do update set
        court_decision_date = excluded.court_decision_date,
        court_decision_no = excluded.court_decision_no,
        court_name = excluded.court_name;
    else
      -- G22 Faz 2 fix turu 1 (Opus Minor 7): organization_id yüklemi
      -- komşu ifadelerle (INSERT/upsert'in v_org kullanımı) TUTARLILIK
      -- için eklendi (child_guardian_id zaten PK-tekil olduğundan pratik
      -- davranışı DEĞİŞTİRMEZ, savunmacı netlik).
      delete from guardian_court_orders where child_guardian_id = v_child_guardian_id and organization_id = v_org;
    end if;
  end loop;

  -- UPDATE modunda: gönderilmeyen mevcut bağlar silinir (veli kaydı SİLİNMEZ).
  -- guardian_court_orders'ın bileşik FK'si `on delete cascade` olduğundan
  -- silinen bağın mahkeme kaydı da otomatik gider (Faz 1 şeması).
  if not v_is_create then
    delete from child_guardians
    where child_id = v_child_id
      and guardian_id <> all (v_seen_guardian_ids);
  end if;

  return v_child_id;
end;
$$;

-- G22 Faz 2 (i) — G09 dersi: PUBLIC ile anon/authenticated AYRI grantee'dir,
-- biri revoke edilince diğeri silinmez — üçü de açıkça revoke edilir, sonra
-- yalnız authenticated/service_role'e grant edilir (20260813120000_g21_
-- sofor_rpc.sql:561-580 kalıbı AYNEN). Yeniden tanım grant'ları düşürmez
-- ama house-style açık yazımdır — mevcut satırlar AYNEN kopyalanır.
revoke execute on function public.upsert_child_with_guardians(jsonb) from public;
revoke execute on function public.upsert_child_with_guardians(jsonb) from anon;
revoke execute on function public.upsert_child_with_guardians(jsonb) from authenticated;
grant  execute on function public.upsert_child_with_guardians(jsonb) to authenticated, service_role;

-- ════════════════════════════════════════════════════════════════════
-- I1 (IMPORTANT) — get_guardian_documents roster ön koşulu personel
-- tarafından (get_document_compliance, get_pending_counts) SAPIYORDU:
-- ikisi de `c.status in ('active','on_leave')` süzer, veli RPC'si süzmüyordu.
-- Sonuç: mezun (graduated) bir çocuk için personel yüzeyi çocuğu roster'a
-- hiç ALMIYOR, zil sayacı 0 diyor, ama veli yüzeyi hâlâ TAM katalog listesini
-- ("eksik") üretiyordu — üç yüzey üç cevap.
-- Düzeltme: children SELECT'ine AYNI status filtresi eklendi. Davranış
-- seçimi (tutarlılık gerekçesiyle personel tarafıyla AYNI): personel
-- roster'ında mezun çocuk hiç YOK — veli RPC'si de aynı ilkeyle "bu çocuk
-- artık bu sorgunun kapsamında değil" der; mevcut `if not found then raise
-- exception 'yetkisiz'` YOLU zaten buradaydı, filtre eklenince mezun çocuk
-- da doğal olarak bu yola düşer (ayrı bir dal/mesaj EKLENMEDİ — en az kod
-- değişikliğiyle en tutarlı davranış).
-- Gövde AYNEN 20260903150000'den kopyalandı — TEK satır eklendi (aşağıda
-- işaretli).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.get_guardian_documents(p jsonb)
returns jsonb
language plpgsql
security definer
stable
set search_path = public
as $$
declare
  v_org   uuid;
  v_child uuid;
  v_bugun date := (now() at time zone 'Europe/Istanbul')::date;
  v_yil   text := public.aktif_egitim_yili();
  v_cocuk record;
  v_sonuc jsonb;
begin
  begin
    v_org   := nullif(p->>'organization_id','')::uuid;
    v_child := nullif(p->>'child_id','')::uuid;
  exception when invalid_text_representation then
    raise exception 'gecersiz_girdi';
  end;
  if v_org is null or v_child is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- YALNIZ veli rolü: personelin kendi RPC'si var (get_document_compliance).
  if coalesce(public.current_role(v_org), '') <> 'parent' then
    raise exception 'yetkisiz';
  end if;

  -- Veli yalnız KENDİ çocuğunu görür (current_guardian_child_ids() org-
  -- agnostiktir — org eşleşmesi hemen aşağıdaki children SELECT'inde ayrıca
  -- doğrulanır, 20260805110000_veli_portali_rpc.sql kalıbı).
  if v_child not in (select public.current_guardian_child_ids()) then
    raise exception 'yetkisiz';
  end if;

  -- I1 DÜZELTMESİ (final bütün-dal incelemesi, Ruling R14) — TEK EKLENEN
  -- SATIR: `c.status in ('active','on_leave')`. get_document_compliance'ın
  -- roster CTE'siyle (20260903140000_g45_uyum_duzeltme.sql:89) BİREBİR AYNI
  -- filtre — mezun/ayrılmış bir çocuk artık ne personel roster'ında ne de
  -- veli yüzeyinde görünür (tutarlılık).
  select c.first_name, c.last_name, c.enrollment_date, c.special_education
  into v_cocuk
  from children c
  where c.id = v_child and c.organization_id = v_org and c.deleted_at is null
    and c.status in ('active','on_leave');
  if not found then
    raise exception 'yetkisiz';
  end if;

  -- Görev 4'ün uyum CTE'si, tek çocuğa daraltılmış hâli (KK6 kopyası).
  with hesap as (
    select
      dc.doc_type, dc.etiket, dc.kisa_etiket, dc.aciklama, dc.zorunluluk,
      dc.yenileme, dc.sira,
      (dc.zorunluluk = 'zorunlu'
       or (dc.zorunluluk = 'kosullu' and dc.kosul = 'ozel_egitim' and v_cocuk.special_education)
      ) as gerekli,
      coalesce(cd.durum, 'bekleniyor') as durum,
      cd.teslim_tarihi,
      cd.file_path is not null as dosya_var,
      (dc.yenileme = 'yillik' and cd.donem is not null and cd.donem < v_yil) as yenilenmeli,
      coalesce(cd.son_tarih, v_cocuk.enrollment_date + dc.son_tarih_gun) as son_tarih
    from document_catalog dc
    left join child_documents cd
      on cd.organization_id = v_org and cd.child_id = v_child and cd.doc_type = dc.doc_type
    where dc.organization_id = v_org and dc.aktif
  ),
  hesap2 as (
    select h.*,
      (h.gerekli and (h.durum not in ('teslim_edildi','onaylandi') or h.yenilenmeli)) as eksik
    from hesap h
  ),
  hesap3 as (
    select h.*, (h.eksik and h.son_tarih < v_bugun) as geciken from hesap2 h
  )
  select jsonb_build_object(
    'cocuk', jsonb_build_object('ad', v_cocuk.first_name, 'soyad', v_cocuk.last_name),
    'ozet', jsonb_build_object(
      'gerekli', count(*) filter (where gerekli),
      'tamam',   count(*) filter (where gerekli and not eksik),
      'eksik',   count(*) filter (where eksik),
      'geciken', count(*) filter (where geciken),
      'oran',    case when count(*) filter (where gerekli) = 0 then 1
                      else round(count(*) filter (where gerekli and not eksik)::numeric
                                 / count(*) filter (where gerekli)::numeric, 4) end
    ),
    -- Yalnız GEREKLİ belgeler veliye gösterilir: isteğe bağlı türler ve
    -- koşulu sağlanmayan RAM raporu listede HİÇ görünmez (spec §6.4).
    'belgeler', coalesce(jsonb_agg(jsonb_build_object(
      'doc_type', doc_type, 'etiket', etiket, 'kisa_etiket', kisa_etiket,
      'aciklama', aciklama, 'durum', durum, 'eksik', eksik, 'geciken', geciken,
      'yenilenmeli', yenilenmeli, 'son_tarih', son_tarih,
      'teslim_tarihi', teslim_tarihi, 'dosya_var', dosya_var
    ) order by sira) filter (where gerekli), '[]'::jsonb)
  )
  into v_sonuc
  from hesap3;

  return v_sonuc;
end;
$$;

revoke all on function public.get_guardian_documents(jsonb) from public, anon, authenticated;
grant execute on function public.get_guardian_documents(jsonb) to authenticated;
