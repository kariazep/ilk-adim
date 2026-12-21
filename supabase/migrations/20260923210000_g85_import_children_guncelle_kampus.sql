-- G85 Dalga A — öğrenci toplu içe aktarma genişletmeleri (Envanter Rev. 2 C6
-- alt kümesi): K1 mevcut kaydı güncelleme + K4 çok kampüslü okulda sınıfsız
-- satır için kampüs seçimi.
-- Spec: docs/superpowers/specs/2026-09-16-g64-ogrenci-toplu-ice-aktarma-design.md §8.
-- Plan: docs/superpowers/plans/2026-09-22-g85-ice-aktarma-genisletme.md §0 K1/K4.
--
-- GERİ ALMA (rollback): iki fonksiyon da bu migration'da `create or replace`
-- edilir (DROP YOK, mevcut migration dosyaları DÜZENLENMEZ) — geri almak için:
--   supabase/migrations/20260917100000_g64_import_children.sql:18-234 gövdesini
--   (public.import_children, üçlü revoke/grant dahil) AYNEN `create or replace`
--   ile yeniden çalıştır;
--   supabase/migrations/20260909110000_g57_upsert_class_id_koruma.sql:37-579
--   gövdesini (public.upsert_child_with_guardians, üçlü revoke/grant dahil)
--   AYNEN `create or replace` ile yeniden çalıştır.
--
-- ════════════════════════════════════════════════════════════════════════
-- BÖLÜM 1 — public.upsert_child_with_guardians(jsonb): K4 location_id desteği
-- ════════════════════════════════════════════════════════════════════════
-- Kaynak (BİREBİR kopya, ÜÇ değişen nokta işaretli — G85 yorumlarıyla):
--   supabase/migrations/20260909110000_g57_upsert_class_id_koruma.sql:37-579.
-- Değişen ÜÇ nokta: (1) declare bloğuna `v_location_id` eklendi; (2) class_id
-- kapısının yanına location_id için AYNI şekilde org+aktif doğrulama kapısı
-- eklendi; (3) YALNIZ CREATE dalındaki `insert into children` kolon listesine
-- `location_id` eklendi (UPDATE dalı, guardian blokları, silme bloğu, rıza
-- kapıları DOKUNULMADI). Anahtar hiç gönderilmezse `v_location_id` NULL kalır
-- ve mevcut `set_location_id_default` trigger'ı (20260812100000:104-137)
-- AYNEN devreye girer — davranış DEĞİŞMEZ (import_children K1 'yeni' dalı
-- sınıfı çözülen satırlarda location_id GÖNDERMEZ, tam bu yüzden).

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
  -- G85 K4 — sınıfsız satırlar için kampüs seçimi (yalnız CREATE dalında
  -- kullanılır; import_children (K4) tarafından beslenir).
  v_location_id uuid := nullif(v_child->>'location_id', '')::uuid;
  v_status text := nullif(trim(coalesce(v_child->>'status', '')), '');
  v_photo_consent boolean := coalesce((v_child->>'photo_consent')::boolean, false);
  -- G45 Görev 7 (E6): çocuk formunda düzenlenebilir RAM-koşul kaynağı.
  v_special_education boolean := coalesce((v_child->>'special_education')::boolean, false);
  -- G45 Faz 3 Görev 3 düzeltme turu 2 (K-G45-13) — rıza kapısının GEÇİŞ
  -- hesabı için: UPDATE dalında `children.special_education`'ın YAZMADAN
  -- ÖNCEKİ değeri (aşağıda select into ile doldurulur, CREATE dalında hiç
  -- kullanılmaz — NULL kalır).
  v_current_special_education boolean;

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

  -- G85 K4 — location_id verildiyse aynı org'a ait VE aktif olmalı (fail-
  -- closed; import_children'ın K4 kapısıyla AYNI şekli doğrulama — burada
  -- İKİNCİ katman, RPC doğrudan çağrılırsa da korunur).
  if v_location_id is not null and not exists (
    select 1 from locations where id = v_location_id and organization_id = v_org and is_active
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

    -- ══════════════════════════════════════════════════════════════════
    -- G45 Faz 3 Görev 3 düzeltme turu 2 (K-G45-13, Critical #1 düzeltmesi) —
    -- CREATE dalında bu anahtar true gönderilirse KOŞULSUZ reddedilir: rıza
    -- bir children.id'ye bağlıdır (consents.subject_id) ve bu satır HENÜZ
    -- VAR OLMADIĞINDAN (aşağıdaki INSERT'ten ÖNCEYİZ) rıza asla bulunamaz —
    -- bu yüzden burada bir `exists` sorgusuna GEREK YOK, kapı her zaman
    -- kapalı. Doğru akış: çocuğu KAYDET (bu anahtar hiç gönderilmeden veya
    -- false ile) → veli sağlık verisi onayını VERSİN → SONRA işaretle
    -- (UPDATE dalı, aşağıda). Migration başlığındaki "KAPININ TAM TANIMI"
    -- ile AYNI.
    -- ══════════════════════════════════════════════════════════════════
    if v_child ? 'special_education' and v_special_education then
      raise exception 'riza_yok';
    end if;

    insert into children (
      organization_id, class_id, first_name, last_name, birth_date, gender, status, photo_consent,
      special_education, location_id
    ) values (
      v_org, v_class_id, v_first, v_last, v_birth_date, v_gender, v_status, v_photo_consent,
      v_special_education, v_location_id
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
    -- (Not — Faz 3 Görev 3 düzeltme turu 2: bu C1 iddiası hâlâ geçerli,
    -- coalesce(...,false) davranışı AYNEN duruyor; INSERT dalına yalnız
    -- BUNUN ÜZERİNE, AYRI bir riza_yok ön koşulu eklendi — yukarıdaki
    -- "Critical #1 düzeltmesi" bloğuna bakınız.)
    -- ══════════════════════════════════════════════════════════════════

    -- ══════════════════════════════════════════════════════════════════
    -- G45 Faz 3 Görev 3 düzeltme turu 2 (K-G45-13, KONTROLÖR KARARI —
    -- Critical #1 + Important #2 düzeltmesi) — RIZA KAPISI artık YAZMAYA
    -- değil GEÇİŞE bağlı: yukarıdaki C1 dalının "yaz" seçeneğinin (anahtar
    -- GÖNDERİLDİ) ÖNÜNE, yalnız GERÇEK bir false/yok→true GEÇİŞİNDE devreye
    -- giren bir ön koşul eklenir. Mevcut değer BURADA (UPDATE'ten ÖNCE)
    -- okunur — `not coalesce(v_current_special_education,false)` mevcut
    -- değerin false/NULL olduğunu doğrular; zaten true İSE (değişmeyen bir
    -- yazma) rıza ARANMAZ — aksi hâlde enroll_application'ın rızasız
    -- taşıdığı (20260903180000:613-621) bir çocuğun kaydı, istemcinin
    -- anahtarı HER ZAMAN göndermesi yüzünden HERHANGİ bir alan
    -- düzenlemesinde `riza_yok`a kilitlenirdi (Important #2(a) — düzeltildi).
    -- saglik_rpc.sql'in riza kapısıyla (20260805170000:192-204) AYNI fail-
    -- closed desen (`revoked_at is null` ile TEK kaynaktan okuma, `granted`
    -- kolonuna BAKILMAZ — gerekçe bu migration'ın başlık yorumunda). `false`
    -- yazmak VE anahtarı hiç göndermemek (C1 dalı, yukarıda) kapıdan MUAF
    -- kalır — geri alma her zaman serbesttir, "anahtar yoksa KORU" davranışı
    -- BOZULMAZ (bu `if` yalnız `v_child ? 'special_education' and
    -- v_special_education` iken gövdeye girer, C1'in koru/yaz seçimini
    -- DEĞİŞTİRMEZ).
    -- ══════════════════════════════════════════════════════════════════
    select special_education into v_current_special_education
    from children where id = v_child_id;

    if v_child ? 'special_education' and v_special_education
       and not coalesce(v_current_special_education, false)
       and not exists (
      select 1 from consents c
      where c.organization_id = v_org
        and c.subject_type = 'child'
        and c.subject_id = v_child_id
        and c.consent_type = 'health_data'
        and c.revoked_at is null
    ) then
      raise exception 'riza_yok';
    end if;

    update children set
      class_id = case
        when v_child ? 'class_id' then v_class_id
        else children.class_id
      end,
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

-- Üçlü revoke + grant — kaynak (20260905110000:620-623) AYNEN (G40 —
-- teknik-mimari.md §4.6, GENİŞLETİLMEDİ).
revoke execute on function public.upsert_child_with_guardians(jsonb) from public;
revoke execute on function public.upsert_child_with_guardians(jsonb) from anon;
revoke execute on function public.upsert_child_with_guardians(jsonb) from authenticated;
grant  execute on function public.upsert_child_with_guardians(jsonb) to authenticated, service_role;

-- ════════════════════════════════════════════════════════════════════════
-- BÖLÜM 2 — public.import_children(jsonb): K1 (mevcut kaydı güncelleme) +
-- K4 (çok kampüslü okulda sınıfsız satır kampüs seçimi)
-- ════════════════════════════════════════════════════════════════════════
-- Kaynak (BİREBİR kopya + G85 yorumlarıyla işaretli değişiklikler):
--   supabase/migrations/20260917100000_g64_import_children.sql:18-234.
-- K1 — `p.guncelle` (varsayılan false) `zaten_kayitli` durumundaki satırı,
-- YALNIZ mevcut çocuk ERİŞİLEBİLİR bir kampüstteyse, `guncellenecek`e çevirir;
-- yazma dalı bu satırları `upsert_child_with_guardians` İLE DEĞİL doğrudan
-- güncelleriz (o RPC'nin UPDATE dalı status/photo_consent'i ezer ve
-- gönderilmeyen veli bağlarını SİLER — içe aktarmanın niyeti bu DEĞİL):
-- yalnız `class_id` (çözüldüyse) + `gender` (verildiyse) güncellenir,
-- eksik veli bağı `is_primary=false` ile `on conflict do nothing` eklenir.
-- K4 — `p.location_id` (varsayılan null) çok kampüslü okulda sınıfsız
-- satırlara uygulanır (yeni çocuk INSERT'inde `location_id`); erişilemeyen/
-- başka orga ait location → `gecersiz_girdi`; tek kampüslü okulda YOK SAYILIR.
-- `guncelle`/`location_id` hiç gönderilmezse davranış 20260917100000 ile
-- AYNEN aynıdır. Satır tavanı 500 AYNEN. Kapı sırası DEĞİŞMEDİ: yetki →
-- şekil/tavan → K4 kampüs doğrulaması (YENİ, satır döngüsünden ÖNCE) →
-- satır çözümleri → kota → yazma. Fail-closed: coalesce(current_role)
-- (Aşama 7 dersi); `not in (select` YOK.

create or replace function public.import_children(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid := nullif(p->>'organization_id', '')::uuid;
  v_dry boolean := coalesce((p->>'dry_run')::boolean, true);
  v_rows jsonb := p->'rows';
  -- G85 K1 — mevcut kaydı güncelleme anahtarı (varsayılan false: davranış
  -- 20260917100000 ile AYNEN aynı).
  v_guncelle boolean := coalesce((p->>'guncelle')::boolean, false);
  -- G85 K4 — sınıfsız satırlar için kampüs seçimi (yalnız çok kampüslü
  -- okulda uygulanır — aşağıda doğrulamadan sonra normalize edilir).
  v_loc uuid := nullif(p->>'location_id', '')::uuid;
  v_n int;
  v_row jsonb;
  v_idx int;
  v_first text; v_last text; v_birth_text text; v_birth date; v_gender text; v_class_ref text;
  v_ref_name text; v_ref_year text; v_ref_match text[];
  v_class_id uuid; v_class_count int;
  v_guardians jsonb; v_g jsonb;
  v_g_count int; v_primary_count int; v_legal_count int;
  v_phone_norm text; v_gname text;
  v_durum text; v_kod text; v_uyari text; v_mevcut_ad text;
  -- G85 K1 — güncelle dalında hedef children.id (satır başına; NULL öğe de
  -- eklenir ki dizi uzunluğu = satır sayısı kalsın) + veli eşleştirme.
  v_mevcut_id uuid; v_g_id uuid;
  v_cok_kampuslu boolean;
  v_sonuc jsonb[] := '{}';
  v_durumlar text[] := '{}';
  v_class_ids uuid[] := '{}';
  v_mevcut_ids uuid[] := '{}';
  v_keys text[] := '{}';
  v_yeni int := 0; v_atlanan int := 0; v_hatali int := 0; v_eklenen int := 0;
  v_guncellenecek int := 0; v_guncellenen int := 0;
  v_limit int; v_aktif int; v_kalan int;
begin
  if v_org is null then raise exception 'gecersiz_girdi'; end if;
  if not public.role_can(coalesce(public.current_role(v_org), ''), 'child.create') then
    raise exception 'yetkisiz';
  end if;
  if v_rows is null or jsonb_typeof(v_rows) <> 'array' then raise exception 'gecersiz_girdi'; end if;
  v_n := jsonb_array_length(v_rows);
  if v_n < 1 or v_n > 500 then raise exception 'gecersiz_girdi'; end if;

  select count(*) > 1 into v_cok_kampuslu
  from locations where organization_id = v_org and is_active;

  -- G85 K4 — sınıfsız satırlar için kampüs seçimi: v_loc doğrulaması
  -- v_cok_kampuslu hesaplandıktan hemen SONRA, satır döngüsünden ÖNCE
  -- (döngü v_loc'u okur). Fail-closed: hem org'a ait+aktif hem ERİŞİLEBİLİR
  -- (current_location_ids) olmalı — aksi hâlde erişilemeyen kampüs
  -- sınıfsız satırlara SIZDIRILMAZ (import_children'ın (b) sınıf
  -- çözümündeki AYNI current_location_ids kısıtıyla tutarlı). Doğrulamadan
  -- SONRA tek kampüslü okulda YOK SAYILIR (K4 kararı — sessiz normalize).
  if v_loc is not null and (
    not exists (select 1 from locations where id = v_loc and organization_id = v_org and is_active)
    or not exists (select 1 from public.current_location_ids(v_org) as l(id) where l.id = v_loc)
  ) then
    raise exception 'gecersiz_girdi';
  end if;
  if not v_cok_kampuslu then
    v_loc := null;
  end if;

  -- ── Satır çözümleri (yazma YOK) ─────────────────────────────────────
  for v_row, v_idx in select value, ordinality from jsonb_array_elements(v_rows) with ordinality loop
    v_durum := 'yeni'; v_kod := null; v_uyari := null; v_mevcut_ad := null; v_class_id := null; v_birth := null; v_mevcut_id := null;
    if coalesce(jsonb_typeof(v_row->'child'), '') <> 'object' or coalesce(jsonb_typeof(v_row->'guardians'), '') <> 'array' then
      raise exception 'gecersiz_girdi';   -- coalesce: anahtar yoksa jsonb_typeof NULL döner, NULL <> … NULL'a çöker (fail-closed)
    end if;
    v_first := trim(coalesce(v_row->'child'->>'first_name', ''));
    v_last := trim(coalesce(v_row->'child'->>'last_name', ''));
    v_birth_text := nullif(trim(coalesce(v_row->'child'->>'birth_date', '')), '');
    v_gender := nullif(trim(coalesce(v_row->'child'->>'gender', '')), '');
    v_class_ref := nullif(regexp_replace(trim(coalesce(v_row->'child'->>'class_ref', '')), '\s+', ' ', 'g'), '');
    v_guardians := v_row->'guardians';

    -- (a) alan biçimleri — iç RPC kapılarının erken aynası; tarih 22007/22008 sızdırmaz (G21 üslubu)
    if v_birth_text is not null then
      begin
        v_birth := v_birth_text::date;
      exception when invalid_datetime_format or datetime_field_overflow or invalid_text_representation then
        v_birth := null;
      end;
    end if;
    select count(*),
           count(*) filter (where coalesce((g->>'is_primary')::boolean, false)),
           count(*) filter (where coalesce((g->>'is_legal_representative')::boolean, false))
      into v_g_count, v_primary_count, v_legal_count
      from jsonb_array_elements(v_guardians) as g;
    if length(v_first) < 2 or length(v_last) < 2 or v_birth is null or v_birth > current_date
       or (v_gender is not null and v_gender not in ('female', 'male', 'unspecified'))
       or v_g_count < 1 or v_g_count > 2 or v_primary_count <> 1 or v_legal_count < 1
       or exists (
         select 1 from jsonb_array_elements(v_guardians) as g
         where length(trim(coalesce(g->>'full_name', ''))) < 3
            or length(regexp_replace(coalesce(g->>'phone', ''), '\D', '', 'g')) < 10
            or coalesce(g->>'relation', '') not in ('anne', 'baba', 'anneanne', 'babaanne', 'dede', 'diger'))
       or (v_g_count = 2 and regexp_replace(coalesce(v_guardians->0->>'phone', ''), '\D', '', 'g')
                           = regexp_replace(coalesce(v_guardians->1->>'phone', ''), '\D', '', 'g'))
    then
      v_durum := 'hata'; v_kod := 'gecersiz_girdi';
    end if;

    -- (b) sınıf çözümü: 'Ad' ya da 'Ad [yıl]'; erişilebilir kampüs (current_location_ids) — aksi "yok"
    if v_durum <> 'hata' and v_class_ref is not null then
      v_ref_match := regexp_match(v_class_ref, '^(.+) \[([^\]]+)\]$');
      if v_ref_match is null then
        v_ref_name := lower(v_class_ref); v_ref_year := null;
      else
        v_ref_name := lower(v_ref_match[1]); v_ref_year := v_ref_match[2];
      end if;
      select count(*), (array_agg(c.id))[1] into v_class_count, v_class_id
      from classes c
      where c.organization_id = v_org and c.deleted_at is null
        and lower(regexp_replace(trim(c.name), '\s+', ' ', 'g')) = v_ref_name
        and (v_ref_year is null or c.academic_year = v_ref_year)
        and c.location_id in (select public.current_location_ids(v_org));
      if v_class_count = 0 then
        v_durum := 'hata'; v_kod := 'sinif_bulunamadi'; v_class_id := null;
      elsif v_class_count > 1 then
        v_durum := 'hata'; v_kod := 'sinif_belirsiz'; v_class_id := null;
      end if;
    end if;

    -- (c) çok kampüslü okulda sınıfsız satır: kampüs sınıftan TÜRER ya da
    -- G85 K4 — v_loc ile VERİLİR (children.location_id NOT NULL). v_loc
    -- yalnız çok kampüslü okulda dolu kalır (yukarıdaki normalize).
    if v_durum <> 'hata' and v_class_id is null and v_cok_kampuslu and v_loc is null then
      v_durum := 'hata'; v_kod := 'kampus_gerekli';
    end if;

    -- (d) zaten kayıtlı (K2) / G85 K1 mevcut kaydı güncelleme: ad + soyad +
    -- doğum tarihi, harf duyarsız, silinmemiş — İLK eşleşen satır
    -- (created_at, id sırasıyla tekil; min(uuid) Postgres'te TANIMLI DEĞİL).
    if v_durum <> 'hata' then
      select c.id into v_mevcut_id from children c
      where c.organization_id = v_org and c.deleted_at is null
        and lower(trim(c.first_name)) = lower(v_first)
        and lower(trim(c.last_name)) = lower(v_last)
        and c.birth_date = v_birth
      order by c.created_at, c.id
      limit 1;

      if v_mevcut_id is not null then
        -- G85 K1 — erişilemeyen kampüsteki çocuk ASLA güncellenmez: aksi
        -- hâlde upsert_child_with_guardians'ın kendi lokasyon kapısı
        -- 'yetkisiz' fırlatıp hepsi-ya-hiç yazmanın TAMAMINI düşürür — bu
        -- yüzden erişilemeyen kampüsteki mevcut kayıt sessizce
        -- 'zaten_kayitli'ya düşer (K1 istenmese de etkisi YOK; K1 istense
        -- bile erişim kontrolü satırı ATLAR, hata FIRLATMAZ).
        if v_guncelle and exists (
          select 1 from children c2
          where c2.id = v_mevcut_id
            and c2.location_id in (select public.current_location_ids(v_org))
        ) then
          v_durum := 'guncellenecek';
        else
          v_durum := 'zaten_kayitli';
        end if;
      end if;
    end if;

    -- (f) veli uyarısı: aynı normalize telefon, farklı ad → mevcut kayıt kullanılacak (kardeş tekilleştirme)
    if v_durum <> 'hata' then
      for v_g in select * from jsonb_array_elements(v_guardians) loop
        v_phone_norm := regexp_replace(coalesce(v_g->>'phone', ''), '\D', '', 'g');
        v_gname := null;
        select full_name into v_gname from guardians
        where organization_id = v_org and deleted_at is null
          and regexp_replace(phone, '\D', '', 'g') = v_phone_norm
        limit 1;
        if v_gname is not null and lower(trim(v_gname)) <> lower(trim(coalesce(v_g->>'full_name', ''))) then
          v_uyari := 'veli_adi_farkli';
          v_mevcut_ad := case when v_mevcut_ad is null then v_gname else v_mevcut_ad || ' / ' || v_gname end;
        end if;
      end loop;
    end if;

    if v_durum = 'yeni' then v_yeni := v_yeni + 1;
    elsif v_durum = 'zaten_kayitli' then v_atlanan := v_atlanan + 1;
    elsif v_durum = 'guncellenecek' then v_guncellenecek := v_guncellenecek + 1;
    else v_hatali := v_hatali + 1;
    end if;
    v_durumlar := v_durumlar || v_durum;
    v_class_ids := v_class_ids || v_class_id;   -- NULL öğe de eklenir; dizi uzunluğu = satır sayısı
    v_mevcut_ids := v_mevcut_ids || v_mevcut_id;   -- G85 K1 — NULL öğe de eklenir; dizi uzunluğu = satır sayısı
    v_keys := v_keys || (case when v_durum = 'hata' then null
      else lower(v_first) || '|' || lower(v_last) || '|' || v_birth::text end);
    v_sonuc := v_sonuc || jsonb_strip_nulls(jsonb_build_object(
      'index', case when (v_row->>'index') ~ '^[0-9]+$' then (v_row->>'index')::int else v_idx end,
      'durum', v_durum, 'kod', v_kod, 'class_id', v_class_id,
      'uyari', v_uyari, 'mevcut_veli_adi', v_mevcut_ad));
  end loop;

  -- (e) payload içi mükerrer — parse edilmiş tarihle, tüm satırlar çözüldükten sonra (Dalga A düşük bulgu c)
  for v_idx in 1..v_n loop
    if v_keys[v_idx] is not null and (select count(*) from unnest(v_keys) as k where k = v_keys[v_idx]) > 1 then
      if v_durumlar[v_idx] = 'yeni' then v_yeni := v_yeni - 1;
      elsif v_durumlar[v_idx] = 'guncellenecek' then v_guncellenecek := v_guncellenecek - 1;
      else v_atlanan := v_atlanan - 1;
      end if;
      v_hatali := v_hatali + 1;
      v_durumlar[v_idx] := 'hata';
      v_sonuc[v_idx] := v_sonuc[v_idx] || jsonb_build_object('durum', 'hata', 'kod', 'gecersiz_girdi');
    end if;
  end loop;

  -- ── Kota (FOUND ile fail-closed; iç RPC'nin kalıbı) ────────────────
  select pl.max_children into v_limit
  from subscriptions s join plans pl on pl.code = s.plan_code
  where s.organization_id = v_org and s.status in ('active', 'trialing')
  limit 1;
  if not found then raise exception 'abonelik_yok'; end if;
  select count(*) into v_aktif from children
  where organization_id = v_org and deleted_at is null and status = 'active';
  v_kalan := case when v_limit is null then null else greatest(v_limit - v_aktif, 0) end;

  if v_dry then
    return jsonb_build_object(
      'dry_run', true, 'yeni', v_yeni, 'guncellenecek', v_guncellenecek, 'atlanan', v_atlanan, 'hatali', v_hatali,
      'kota', jsonb_build_object('limit', v_limit, 'aktif', v_aktif, 'kalan', v_kalan),
      'cok_kampuslu', v_cok_kampuslu, 'satirlar', to_jsonb(v_sonuc));
  end if;

  -- ── Yazma (hepsi ya hiç) ───────────────────────────────────────────
  if v_hatali > 0 or (v_yeni = 0 and v_guncellenecek = 0) then raise exception 'gecersiz_girdi'; end if;
  if v_kalan is not null and v_yeni > v_kalan then raise exception 'cocuk_limiti'; end if;   -- güncellenen kota TÜKETMEZ

  for v_row, v_idx in select value, ordinality from jsonb_array_elements(v_rows) with ordinality loop
    if v_durumlar[v_idx] = 'yeni' then
      perform public.upsert_child_with_guardians(jsonb_build_object(
        'organization_id', v_org,
        'child', jsonb_build_object(
          'first_name', trim(v_row->'child'->>'first_name'),
          'last_name', trim(v_row->'child'->>'last_name'),
          'birth_date', trim(v_row->'child'->>'birth_date'),
          'gender', nullif(trim(coalesce(v_row->'child'->>'gender', '')), ''),
          'class_id', v_class_ids[v_idx],
          -- G85 K4 — sınıfı çözülmemiş satırda (v_class_ids[v_idx] NULL)
          -- kampüs v_loc'tan; sınıfı çözülmüşse GÖNDERİLMEZ (kampüs
          -- sınıftan türer — upsert_child_with_guardians'ın CREATE dalı
          -- kuralı, burada EZİLMEZ).
          'location_id', case when v_class_ids[v_idx] is null then v_loc else null end,
          'status', 'active',
          'photo_consent', false),
        'guardians', (
          select jsonb_agg(jsonb_build_object(
            'full_name', trim(g->>'full_name'),
            'phone', trim(g->>'phone'),
            'email', nullif(trim(coalesce(g->>'email', '')), ''),
            'relation', g->>'relation',
            'is_primary', coalesce((g->>'is_primary')::boolean, false),
            'is_legal_representative', coalesce((g->>'is_legal_representative')::boolean, false),
            'can_pickup', true,
            'is_emergency_contact', false,
            'receives_notifications', true))
          from jsonb_array_elements(v_row->'guardians') as g)));
      v_eklenen := v_eklenen + 1;
    elsif v_durumlar[v_idx] = 'guncellenecek' then
      -- G85 K1 — mevcut çocuğu upsert_child_with_guardians İLE DEĞİL
      -- doğrudan güncelleriz: o RPC'nin UPDATE dalı status/photo_consent'i
      -- KOŞULSUZ ezer ve gönderilmeyen veli bağlarını SİLER
      -- (20260909110000:357-372, :564-568) — içe aktarmanın "güncelle"
      -- niyeti YALNIZ sınıf + cinsiyet + eksik veli bağı; first_name/
      -- last_name/birth_date/status/photo_consent/special_education'a
      -- DOKUNULMAZ.
      update children set
        class_id = coalesce(v_class_ids[v_idx], class_id),
        gender = coalesce(nullif(nullif(trim(coalesce(v_row->'child'->>'gender', '')), ''), 'unspecified'), gender)
      where id = v_mevcut_ids[v_idx] and organization_id = v_org;

      for v_g in select * from jsonb_array_elements(v_row->'guardians') loop
        v_phone_norm := regexp_replace(coalesce(v_g->>'phone', ''), '\D', '', 'g');
        v_g_id := null;
        select id into v_g_id from guardians
        where organization_id = v_org and deleted_at is null
          and regexp_replace(phone, '\D', '', 'g') = v_phone_norm
        limit 1;
        if v_g_id is null then
          insert into guardians (organization_id, full_name, phone, email)
          values (v_org, trim(v_g->>'full_name'), trim(v_g->>'phone'), nullif(trim(coalesce(v_g->>'email', '')), ''))
          returning id into v_g_id;
        end if;
        -- is_primary MUTLAKA false: child_guardians_tek_birincil_idx
        -- tek-birincil unique index'i — mevcut birincil KORUNUR; mevcut
        -- bağlar SİLİNMEZ (on conflict do nothing: eksik bağ EKLENİR, var
        -- olan bağ DEĞİŞTİRİLMEZ).
        insert into child_guardians (
          organization_id, child_id, guardian_id, relation, is_primary, can_pickup,
          is_emergency_contact, is_legal_representative, receives_notifications
        ) values (
          v_org, v_mevcut_ids[v_idx], v_g_id, v_g->>'relation', false, true,
          false, coalesce((v_g->>'is_legal_representative')::boolean, false), true
        )
        on conflict (child_id, guardian_id) do nothing;
      end loop;

      v_guncellenen := v_guncellenen + 1;
    end if;
  end loop;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'child.imported', 'organization', v_org,
          jsonb_build_object('eklenen', v_eklenen, 'guncellenen', v_guncellenen, 'atlanan', v_atlanan, 'satir', v_n));

  return jsonb_build_object('dry_run', false, 'eklenen', v_eklenen, 'guncellenen', v_guncellenen, 'atlanan', v_atlanan);
end;
$$;

-- G40 üçlü revoke + grant (teknik-mimari §4.6; 95_g40_grant_paritesi.sql ölçer).
revoke execute on function public.import_children(jsonb) from public;
revoke execute on function public.import_children(jsonb) from anon;
revoke execute on function public.import_children(jsonb) from authenticated;
grant  execute on function public.import_children(jsonb) to authenticated, service_role;
