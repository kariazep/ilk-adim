-- G22 Faz 2 — vasi/veli mevzuat: üç yazma RPC'sinin Faz 1 modeline bağlanması.
-- Kaynak: G22 Faz 2 görev kartı (Opus).
--
-- KIRMIZI ÖNCELİK (Faz 1 incelemesinden devreden — Opus Kritik 1): taban
-- `upsert_child_with_guardians` gövdesi (20260812140000_g20_lokasyon_yetki.
-- sql:1456-1669) `is_legal_representative` HİÇ YAZMIYORDU — Faz 1'in deferred
-- `check_guardian_invariants_trg`'i (20260814120000_g22_vasi_kurallar.sql)
-- bu yüzden ÜRÜNDEKİ TÜM ÇOCUK OLUŞTURMAYI commit anında `gecersiz_durum` ile
-- kırıyordu (ampirik kanıtlı — rollback-sarmalı pgTAP bunu HİÇ görmüyordu,
-- deferred trigger yalnız COMMIT'te veya `set constraints ... immediate`
-- ile tetiklenir). Bu migration'daki yeni `upsert_child_with_guardians`
-- tanımı artık PAYLOAD'da ≥1 `is_legal_representative` olmasını YAZMADAN
-- ÖNCE zorunlu kılar (girdi kapısı) VE bu alanı gerçekten yazar — kırığı
-- kapatır. NOT: EF/UI bu fazın kapsamı DIŞINDA (Faz 3/4) — istemci bu yeni
-- alanı göndermeye başlayana kadar mevcut ekran akışı `gecersiz_girdi` alır
-- (öncesindeki opak commit-anı çökmesinden daha İYİ, ama kullanıcı gözünde
-- akış hâlâ tamamlanmaz; rapora not).
--
-- GERİ ALMA (ters sırada) — Her RPC için önceki tanım aşağıdaki dosya:
-- satırdadır, oradan `create or replace function` ile geri yükle:
--   save_attendance               20260808150000_merkez_rpc_operasyon.sql:2150-2273
--   enroll_application            20260812140000_g20_lokasyon_yetki.sql:510-660
--   upsert_child_with_guardians   20260812140000_g20_lokasyon_yetki.sql:1456-1669
--
-- UYARI (final denetim Item C — geri-alma GÜVENLİĞİ): bu dosya, 20260814120000_
-- g22_vasi_kurallar.sql'in deferred `check_guardian_invariants_trg`i AYAKTA
-- DURURKEN TEK BAŞINA geri alınamaz. `upsert_child_with_guardians`in ESKİ
-- gövdesi (20260812140000:1456-1669) `is_legal_representative`i HİÇ YAZMIYOR —
-- bu satırın kendi başlığındaki KIRMIZI ÖNCELİK notunun TERSİ: eski gövdeyi
-- geri yüklemek, trigger dururken yeni bir çocuk oluşturmanın HER SEFERİNDE
-- COMMIT anında `gecersiz_durum` ile patlamasına yol açar (rollback-sarmalı
-- pgTAP bunu göstermez — deferred trigger yalnız COMMIT'te veya `set
-- constraints ... immediate` ile tetiklenir, bu yüzden yereldeki hızlı bir
-- geri-alma denemesi "yeşil" görünüp PROD'da ilk çocuk kaydında patlayabilir).
-- Güvenli geri alma sırası: ÖNCE 20260814120000'i geri al (trigger'ı/index'i
-- kaldır), SONRA bu dosyayı geri al — ya da hiç geri almadan ileri bir
-- düzeltme migration'ı yaz (tercih edilen yol, teknik-mimari.md GERİ ALMA
-- disiplini AYNEN).

-- ════════════════════════════════════════════════════════════════════
-- 1. upsert_child_with_guardians — taban gövde AYNEN (20260812140000_g20_
--    lokasyon_yetki.sql:1456-1669: rol kapısı 1495-1497, lokasyon kapısı
--    1515-1522, "tam 1 birincil" sayacı 1534-1541, relation beyaz-listesi
--    1547, advisory lock 1566, veli döngüsü 1615-1658, kardeş tekilleştirme
--    1632-1644, gönderilmeyen bağların silinmesi 1660-1665, dönüş sözleşmesi
--    — HİÇBİRİ değişmedi). Eklenenler (G22 Faz 2 görev kartı a-i):
--    a) relation beyaz-listesine 'babaanne'.
--    b) guardian öğesinde 4 yeni opsiyonel alan (is_legal_representative/
--       receives_notifications/emergency_priority/notes) + guardian-seviyeli
--       'address'.
--    c) relation='vasi' öğede mahkeme üçlüsü (court_decision_date/no/name)
--       ZORUNLU.
--    d) küme doğrulaması: "tam 1 birincil" + YENİ "en az 1 yasal temsilci".
--    e) İKİ GEÇİŞ yazma sırası (UPDATE modunda önce TÜM bağlar is_primary=
--       false'a çekilir, sonra payload'daki tek birincil kurulur) — tek-
--       birincil unique index'i (IMMEDIATE) anlık ihlalden korur.
--    f) guardian INSERT kolon listesine 'address' eklendi.
--    g) child_guardians bağ upsert'ine 4 yeni kolon.
--    h) mahkeme üçlüsü guardian_court_orders'a yazılır/silinir (document_path
--       upsert'le EZİLMEZ).
--    i) revoke/grant bloğu G09 dersiyle (public/anon/authenticated ayrı ayrı
--       revoke, sonra dar grant) tekrarlanır.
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
-- sofor_rpc.sql:561-580 kalıbı AYNEN).
revoke execute on function public.upsert_child_with_guardians(jsonb) from public;
revoke execute on function public.upsert_child_with_guardians(jsonb) from anon;
revoke execute on function public.upsert_child_with_guardians(jsonb) from authenticated;
grant  execute on function public.upsert_child_with_guardians(jsonb) to authenticated, service_role;

-- ════════════════════════════════════════════════════════════════════
-- 2. enroll_application — taban gövde AYNEN (20260812140000_g20_lokasyon_
--    yetki.sql:510-660: ÜÇ KAPI 536-552, lokasyon kapısı 607-611, advisory
--    lock 617, çocuk limiti 619-641, children INSERT 643-650 — HİÇBİRİ
--    değişmedi). Eklenen: children INSERT'inden SONRA, `applications.
--    guardian_name/guardian_phone` doluysa (upsert_child_with_guardians'ın
--    kardeş-tekilleştirme kalıbı AYNEN) bir veli çözülür/oluşturulur ve
--    relation='diger', is_primary=true, is_legal_representative=true ile
--    bağlanır. guardian_name/guardian_phone boşsa bağ KURULMAZ (çocuk bağsız
--    doğar — deferred trigger bu satırı hiç görmediğinden engellemez,
--    bilinçli tasarım kararı — rapora not). Mevcut dönüş sözleşmesi/audit
--    DEĞİŞMEDİ.
create or replace function public.enroll_application(p jsonb)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_application_id uuid;
  v_class_id uuid;
  v_application applications%rowtype;
  v_lottery_status text;
  v_max_children int;
  v_child_count int;
  v_child_id uuid;
  v_guardian_phone_norm text;
  v_guardian_id uuid;
begin
  begin
    v_org := (p->>'organization_id')::uuid;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  if v_org is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- ── Kapı 1: yetkisiz ────────────────────────────────────────────────
  if not public.role_can(coalesce(public.current_role(v_org), ''), 'lottery.manage') then
    raise exception 'yetkisiz';
  end if;

  -- ── Kapı 2: abonelik_yok ─────────────────────────────────────────────
  if not exists (
    select 1 from subscriptions
    where organization_id = v_org and status in ('active','trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- ── Kapı 3: ozellik_yok ──────────────────────────────────────────────
  if not public.effective_feature(v_org, 'lottery') then
    raise exception 'ozellik_yok';
  end if;

  -- ── Alan ayrıştırma (üç kapıdan SONRA) ──────────────────────────────
  begin
    v_application_id := (p->>'application_id')::uuid;
    v_class_id := (p->>'class_id')::uuid;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  if v_application_id is null or v_class_id is null then
    raise exception 'gecersiz_girdi';
  end if;

  select * into v_application from applications
  where id = v_application_id and organization_id = v_org
  for update;

  if not found then
    raise exception 'basvuru_bulunamadi';
  end if;

  if v_application.status <> 'placed' then
    if v_application.status = 'enrolled' then
      raise exception 'zaten_kayitli';
    else
      raise exception 'gecersiz_durum';
    end if;
  end if;

  -- Kurası APPROVED mi: bu başvurunun outcome='placed' olduğu turun
  -- lottery_results satırı üzerinden lotteries.status okunur (§7.2b "kayda
  -- dönüştürme" yalnız onaylı kuradan sonra meşru). applications.status
  -- yalnız lottery_lock_draw içinde 'placed'e taşındığından ve o çağrı AYNI
  -- transaction'da lottery_results satırını da yazdığından bu satır HER
  -- ZAMAN mevcuttur (data-bütünlüğü garantisi) — yine de savunmacı olarak
  -- NOT FOUND da fail-closed `kura_onaysiz`'e düşürülür.
  select l.status into v_lottery_status
  from lottery_results lr
  join lotteries l on l.id = lr.lottery_id
  where lr.application_id = v_application_id
    and lr.outcome = 'placed'
    and l.organization_id = v_org
  limit 1;

  if not found or v_lottery_status <> 'approved' then
    raise exception 'kura_onaysiz';
  end if;

  if not exists (
    select 1 from classes where id = v_class_id and organization_id = v_org and deleted_at is null
  ) then
    raise exception 'sinif_bulunamadi';
  end if;

  -- G20 Faz 3b (U-A) — lokasyon kapısı: başvurunun lokasyonu çağıranın
  -- kümesinde olmalı (yeni çocuk bu lokasyona kaydedilecek).
  if v_application.location_id not in (select public.current_location_ids(v_org)) then
    raise exception 'yetkisiz';
  end if;

  -- Aşama 13 Görev 10 — advisory lock (§1'deki İLE AYNI anahtar/gerekçe):
  -- limit kontrolünden ÖNCE alınır, upsert_child_with_guardians'ın CREATE
  -- dalıyla AYNI kilit uzayını paylaşır (ortak anahtar iki fonksiyonu da
  -- birbirine karşı serileştirir).
  perform pg_advisory_xact_lock(hashtext(v_org::text || ':child-limit'));

  -- ── ÇOCUK LİMİTİ (upsert_child_with_guardians deseni AYNEN — FOUND ile
  --    "abonelik satırı hiç yok" ile "max_children NULL=sınırsız" ayrıştırılır;
  --    Kapı 2 zaten aktif/trialing varlığını doğruladığından buradaki
  --    "not found" dalı pratikte ulaşılmaz ama AYNI savunmacı desen korunur). ──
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
      raise exception 'limit_asildi';
    end if;
  end if;

  insert into children (
    organization_id, class_id, first_name, last_name, birth_date, gender,
    enrollment_date, status
  ) values (
    v_org, v_class_id, v_application.child_first_name, v_application.child_last_name,
    v_application.birth_date, v_application.gender, current_date, 'active'
  )
  returning id into v_child_id;

  -- G22 Faz 2 — başvurudan veli çözümleme: guardian_name/guardian_phone
  -- doluysa (applications NOT NULL kolon ama boş string olabilir) kardeş
  -- tekilleştirme (upsert_child_with_guardians'ın 1632-1644 kalıbı AYNEN) +
  -- bağ kurulumu. guardian_name/guardian_phone boşsa bağ KURULMAZ (çocuk
  -- bağsız doğar — check_guardian_invariants_trg bu child_id için hiçbir
  -- child_guardians DML'i görmediğinden tetiklenmez, engellemez; bilinçli
  -- tasarım kararı — rapora not).
  if trim(coalesce(v_application.guardian_name, '')) <> ''
     and trim(coalesce(v_application.guardian_phone, '')) <> '' then
    v_guardian_phone_norm := regexp_replace(trim(v_application.guardian_phone), '\D', '', 'g');

    select id into v_guardian_id from guardians
    where organization_id = v_org and deleted_at is null
      and regexp_replace(phone, '\D', '', 'g') = v_guardian_phone_norm
    limit 1;

    if v_guardian_id is null then
      insert into guardians (organization_id, full_name, phone, email)
      values (
        v_org, trim(v_application.guardian_name), trim(v_application.guardian_phone),
        nullif(trim(coalesce(v_application.guardian_email, '')), '')
      )
      returning id into v_guardian_id;
    end if;

    insert into child_guardians (
      organization_id, child_id, guardian_id, relation, is_primary, is_legal_representative
    ) values (
      v_org, v_child_id, v_guardian_id, 'diger', true, true
    )
    on conflict (child_id, guardian_id) do nothing;
  end if;

  update applications set status = 'enrolled', child_id = v_child_id where id = v_application_id;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'application.enrolled', 'application', v_application_id,
          jsonb_build_object('child_id', v_child_id, 'class_id', v_class_id));

  return v_child_id;
end;
$$;

revoke execute on function public.enroll_application(jsonb) from public;
revoke execute on function public.enroll_application(jsonb) from anon;
revoke execute on function public.enroll_application(jsonb) from authenticated;
grant  execute on function public.enroll_application(jsonb) to authenticated, service_role;

-- ════════════════════════════════════════════════════════════════════
-- 3. save_attendance — taban gövde AYNEN (20260808150000_merkez_rpc_
--    operasyon.sql:2150-2273: SECURITY INVOKER + 2147-2149 gerekçe yorumu
--    KORUNDU, rol kapısı, sınıf-görünürlük kapısı, döngü içi doğrulama,
--    "ham hata sızmaz" sözleşmesi — HİÇBİRİ değişmedi). Eklenen: entry'de
--    yeni opsiyonel `picked_up_by_contact` anahtarı (mevcut `picked_up_by`
--    İLE AYNI snake_case konvansiyonu, attendance.picked_up_by_contact
--    kolonuyla aynı ad). Guard: contact verilmişse child_contacts'ta
--    organization_id eşleşen + status='approved' + can_pickup=true + AYNI
--    çocuğa ait satır aranır (INVOKER altında — RLS bu sorguyu zaten
--    daraltır, child_contacts_teacher_select/staff_select kalıbı). Hem
--    guardian hem contact verilmişse gecersiz_girdi. Upsert'in on-conflict
--    listesi picked_up_by VE picked_up_by_contact'ı HER ZAMAN BİRLİKTE yazar
--    (aksi halde eski değer kalır, attendance_picked_up_by_exclusive_check
--    ham 23514 sızdırır — sözleşme 2169-2171'i kırardı). Contact anahtarı
--    yokken davranış BİREBİR eski.
--
-- SECURITY INVOKER (bilerek): RLS erişim kontrolü olarak DEVREDE — teacher yalnız
-- kendi sınıfına yazabilir (03_operations politikaları). Bu fonksiyon İŞ KURALI
-- katmanıdır: doğrulama + tutarlılık + toplu upsert tek transaction (§4 işbölümü).
create or replace function public.save_attendance(p jsonb)
returns integer
language plpgsql
set search_path = public
as $$
declare
  v_org uuid;
  v_class uuid;
  v_date date;
  v_role text;
  v_entry jsonb;
  v_child uuid;
  v_status text;
  v_picked_up uuid;
  v_picked_up_contact uuid;
  v_check_in timestamptz;
  v_check_out timestamptz;
  v_seen_children uuid[] := '{}';
  v_count integer := 0;
begin
  -- Bozuk biçimli uuid/tarih (22P02/22007/22008) ham hata olarak sızmasın —
  -- iş kuralı sözleşmesi (Global Kısıtlar: SQL raise exception '<literal>')
  -- her zaman üstündür; hakemlik düzeltmesi (bkz. rapor Görev 2 EK).
  begin
    v_org := (p->>'organization_id')::uuid;
    v_class := (p->>'class_id')::uuid;
    v_date := (p->>'date')::date;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow then
    raise exception 'gecersiz_girdi';
  end;

  if v_org is null or v_class is null or v_date is null then
    raise exception 'gecersiz_girdi';
  end if;
  -- +1 gün tolerans: İstanbul (UTC+3) gece 00-03 arasında current_date (UTC) geride kalır.
  if v_date > current_date + 1 then
    raise exception 'gecersiz_girdi';
  end if;
  if jsonb_typeof(p->'entries') is distinct from 'array'
     or jsonb_array_length(p->'entries') = 0 then
    raise exception 'gecersiz_girdi';
  end if;

  -- v1.1 G3 — açık rol kapısı (derinlemesine savunma, D2-14b takip görevi):
  -- RLS görünürlük kontrolü AŞAĞIDA AYNEN durur; bu kapı rol-dışı çağıranı
  -- (parent/suspended) RLS'ten ÖNCE aynı 'yetkisiz' literal'ine düşürür.
  v_role := coalesce(public.current_role(v_org), '');
  if not public.role_can(v_role, 'attendance.take') then
    raise exception 'yetkisiz';
  end if;

  -- Sınıf çağırana RLS altında görünür olmalı: cross-tenant, atanmamış-teacher,
  -- parent, suspended → satır görünmez → yetkisiz (bilgi sızdırmayan doğal literal).
  if not exists (
    select 1 from classes
    where id = v_class and organization_id = v_org and deleted_at is null
  ) then
    raise exception 'yetkisiz';
  end if;

  for v_entry in select * from jsonb_array_elements(p->'entries') loop
    -- Bozuk biçimli child_id/picked_up_by/picked_up_by_contact/check_in_at/
    -- check_out_at → gecersiz_girdi (sınıf kontrolünden SONRAKİ yol da dahil
    -- — hakemlik düzeltmesi).
    begin
      v_child := (v_entry->>'child_id')::uuid;
      v_status := v_entry->>'status';
      v_picked_up := (v_entry->>'picked_up_by')::uuid;
      v_picked_up_contact := (v_entry->>'picked_up_by_contact')::uuid;
      v_check_in := (v_entry->>'check_in_at')::timestamptz;
      v_check_out := (v_entry->>'check_out_at')::timestamptz;
    exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow then
      raise exception 'gecersiz_girdi';
    end;

    if v_child is null or v_status is null
       or v_status not in ('present','absent','late','excused') then
      raise exception 'gecersiz_girdi';
    end if;

    -- Mükerrer child_id: iyi biçimli bir yoklama listesinde çocuk tekildir —
    -- aksi halde dönüş değeri ("yazılan satır sayısı" sözleşmesi) yanlış
    -- sayılır (upsert aynı satırı ikinci kez "yazar" gibi sayardı; hakemlik
    -- düzeltmesi).
    if v_child = any(v_seen_children) then
      raise exception 'gecersiz_girdi';
    end if;
    v_seen_children := array_append(v_seen_children, v_child);

    if not exists (
      select 1 from children
      where id = v_child and organization_id = v_org
        and class_id = v_class and deleted_at is null
    ) then
      raise exception 'gecersiz_girdi';
    end if;

    -- G22 Faz 2 — karşılıklı dışlama: hem guardian hem contact verilmişse
    -- reddedilir (attendance_picked_up_by_exclusive_check'in RPC girdi
    -- kapısındaki erken yansıması).
    if v_picked_up is not null and v_picked_up_contact is not null then
      raise exception 'gecersiz_girdi';
    end if;

    if v_picked_up is not null and not exists (
      select 1 from child_guardians
      where child_id = v_child and guardian_id = v_picked_up
        and organization_id = v_org and can_pickup = true
    ) then
      raise exception 'gecersiz_girdi';
    end if;

    -- G22 Faz 2 — contact guard: INVOKER altında (RLS zaten daraltır),
    -- onaylı + teslim yetkili + AYNI çocuğa ait satır aranır.
    if v_picked_up_contact is not null and not exists (
      select 1 from child_contacts
      where id = v_picked_up_contact and child_id = v_child
        and organization_id = v_org and status = 'approved' and can_pickup = true
    ) then
      raise exception 'gecersiz_girdi';
    end if;

    -- G22 Faz 2 — picked_up_by VE picked_up_by_contact HER ZAMAN BİRLİKTE
    -- yazılır (biri değer, diğeri NULL) — aksi halde eski değer kalır ve
    -- attendance_picked_up_by_exclusive_check ham 23514 sızdırır.
    insert into attendance (organization_id, child_id, class_id, date, status,
                            check_in_at, check_out_at, picked_up_by, picked_up_by_contact, note, recorded_by)
    values (v_org, v_child, v_class, v_date, v_status,
            v_check_in, v_check_out,
            v_picked_up, v_picked_up_contact,
            nullif(trim(coalesce(v_entry->>'note','')), ''),
            auth.uid())
    on conflict (child_id, date) do update set
      status = excluded.status,
      class_id = excluded.class_id,
      check_in_at = excluded.check_in_at,
      check_out_at = excluded.check_out_at,
      picked_up_by = excluded.picked_up_by,
      picked_up_by_contact = excluded.picked_up_by_contact,
      note = excluded.note,
      recorded_by = excluded.recorded_by;

    v_count := v_count + 1;
  end loop;

  return v_count;
end;
$$;

revoke execute on function public.save_attendance(jsonb) from public;
revoke execute on function public.save_attendance(jsonb) from anon;
revoke execute on function public.save_attendance(jsonb) from authenticated;
grant  execute on function public.save_attendance(jsonb) to authenticated, service_role;
