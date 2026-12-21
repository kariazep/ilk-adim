-- Aşama 13 Görev 10 — kalite borç turu (Aşama 12 devirleri + bu aşamada
-- biriken SQL borçları, task-10-brief.md maddeleri (2)(3)(4) + görev
-- talimatı ekleri). Kaynak: teknik-mimari.md §5.2 (çocuk limiti), §6.3
-- (limit fail-closed dersi), §7.2b (kura), §6.2 (subscriptions RLS/grant).
--
-- Bu dosyada ÜÇ bağımsız düzeltme:
--   1) upsert_child_with_guardians + enroll_application: çocuk-limiti
--      kontrolüne pg_advisory_xact_lock — iki eşzamanlı kayıt limiti
--      BİRLİKTE aşamaz (yarış penceresi sigortası).
--   2) approve_lottery: minutes_url doğrulamasına `..` (path traversal)
--      reddi — mevcut org-önek kontrolüyle BİRLİKTE.
--   3) subscriptions: kolon-seviyesi grant daraltması (G9 Important devri,
--      task-9-report.md) — note/seats HİÇBİR istemci rolüne (owner dahil)
--      açılmaz.
--
-- Fonksiyon gövdeleri canlı DB'den (`pg_get_functiondef`) DOĞRULANARAK
-- kaynak migration'larla (20260730100000_children.sql §2,
-- 20260803140000_kura_islem_rpc.sql §3/§4) BİREBİR karşılaştırıldı —
-- aradaki hiçbir migration bu üç fonksiyonu yeniden tanımlamamış, bu yüzden
-- burada kopyalanan gövdeler o dosyalardakiyle AYNI (yalnız işaretli
-- eklemeler DIŞINDA). DEFINER yeniden-bildirim kalıbı (20260803105000_
-- effective_features.sql §2 emsali AYNEN): `create or replace function`,
-- argüman listesi AYNI kaldığından mevcut ACL (authenticated+service_role
-- EXECUTE) KORUNUR — grant bloğu YOK, gerek yok.

-- ════════════════════════════════════════════════════════════════════
-- 1. upsert_child_with_guardians (20260730100000_children.sql §2 AYNEN,
--    yalnız CREATE dalına advisory lock eklendi).
--
-- YARIŞ PENCERESİ: CREATE modunda "aktif çocuk SAYISINI oku → limitle
-- KARŞILAŞTIR → INSERT et" sırası satır KİLİDİYLE (`for update`) KORUNAMAZ —
-- henüz var OLMAYAN bir satır kilitlenemez (record_payment/generate_
-- invoices'ın TOCTOU sigortasından FARKLI — onlarda kilitlenecek bir satır
-- ZATEN vardı). İki eşzamanlı çağrı aynı (henüz commit edilmemiş) v_child_
-- count'u görüp İKİSİ de limiti geçebilirdi. Çözüm: pg_advisory_xact_lock —
-- AYNI org için TÜM eşzamanlı create çağrılarını SERİLEŞTİRİR (transaction
-- COMMIT/ROLLBACK edildiğinde OTOMATİK bırakılır); anahtar `hashtext(org||
-- ':child-limit')` — org başına AYRI kilit uzayı, çapraz-org çağrılar
-- birbirini BLOKLAMAZ. enroll_application (aşağıda §2) AYNI anahtarı
-- kullanır — İKİ fonksiyon da `children` tablosuna active+silinmemiş satır
-- ekleyip AYNI sayaca yazdığından, ortak anahtar bunları BİRBİRİNE karşı da
-- serileştirir (bir org'da eşzamanlı bir create + bir enroll de limiti
-- birlikte aşamaz).
--
-- DAVRANIŞ DİFF'İ YALNIZ yarış penceresinde: iki eşzamanlı istek artık
-- limiti BİRLİKTE aşamaz (ikinci istek birincinin commit/rollback'ini
-- bekler — genelde milisaniyeler). Tek istekli normal akışta gözlemlenebilir
-- hiçbir fark YOK (kilit anında alınır/anında serbest kalır).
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
  v_blood_type text := nullif(trim(coalesce(v_child->>'blood_type', '')), '');
  v_allergies text := nullif(trim(coalesce(v_child->>'allergies', '')), '');
  v_medical_notes text := nullif(trim(coalesce(v_child->>'medical_notes', '')), '');
  v_special_notes text := nullif(trim(coalesce(v_child->>'special_notes', '')), '');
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

  -- ── CREATE modu: §6.3 limiti + insert ──────────────────────────────
  --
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
      organization_id, class_id, first_name, last_name, birth_date, gender,
      blood_type, allergies, medical_notes, special_notes, status, photo_consent
    ) values (
      v_org, v_class_id, v_first, v_last, v_birth_date, v_gender,
      v_blood_type, v_allergies, v_medical_notes, v_special_notes, v_status, v_photo_consent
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
      blood_type = v_blood_type,
      allergies = v_allergies,
      medical_notes = v_medical_notes,
      special_notes = v_special_notes,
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
      -- guardian_id doluysa AYNI ORG'daki mevcut (silinmemiş) veli olmalı.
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

-- ════════════════════════════════════════════════════════════════════
-- 2. enroll_application (20260803140000_kura_islem_rpc.sql §4 AYNEN,
--    yalnız çocuk-limiti bloğundan HEMEN ÖNCE AYNI advisory lock eklendi
--    — gerekçe/anahtar §1'deki İLE BİREBİR, bkz. yukarıdaki yorum).
-- ════════════════════════════════════════════════════════════════════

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
  if coalesce(public.current_role(v_org), '') not in ('owner','admin') then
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

  update applications set status = 'enrolled', child_id = v_child_id where id = v_application_id;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'application.enrolled', 'application', v_application_id,
          jsonb_build_object('child_id', v_child_id, 'class_id', v_class_id));

  return v_child_id;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 3. approve_lottery (20260803140000_kura_islem_rpc.sql §3 AYNEN, yalnız
--    minutes_url doğrulamasına `..` reddi eklendi).
--
-- Mevcut kontrol (`starts_with(v_minutes_url, org||'/')`) yalnız ÖNEKİ
-- doğruluyordu — bir çağıran `{org}/../{other_org}/tutanak.pdf` gibi bir
-- yol göndererek öneki GEÇERKEN aslında BAŞKA bir org'un depolama alanına
-- işaret eden bir yol yazdırabilirdi (storage.objects RLS'i bu tabloda
-- YOK — minutes_url düz bir metin sütunu, herhangi bir dizeyi kabul eder;
-- gerçek path-traversal koruması yalnız RPC seviyesinde). `position('..' in
-- ...) > 0` — dizenin HERHANGİ bir yerinde `..` alt-dizesi varsa reddeder
-- (daily_reports.sql'in photo_urls yol-enjeksiyonu reddi deseninin
-- SIKILAŞTIRILMIŞ hali).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.approve_lottery(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_lottery_id uuid;
  v_lottery lotteries%rowtype;
  v_minutes_url text;
  v_now timestamptz := now();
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
  if coalesce(public.current_role(v_org), '') not in ('owner','admin') then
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
    v_lottery_id := (p->>'lottery_id')::uuid;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  if v_lottery_id is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- kura_bulunamadi: id+org TEK sorguda (lottery_lock_draw deseni AYNEN) —
  -- yanlış org da "bulunamadı" ile aynı yola düşer, bilgi sızdırmaz.
  select * into v_lottery from lotteries
  where id = v_lottery_id and organization_id = v_org
  for update;

  if not found then
    raise exception 'kura_bulunamadi';
  end if;

  if v_lottery.status = 'draft' then
    raise exception 'gecersiz_durum';
  elsif v_lottery.status = 'approved' then
    raise exception 'kura_onaylandi';
  end if;
  -- Buraya ulaşıldıysa status='drawn' (CHECK kısıtı üçüncü değeri izin vermez).

  -- Aşama 13 Görev 10 — org-önek kontrolüNE EK olarak `..` alt-dizesi de
  -- reddedilir (yukarıdaki bölüm başlığı gerekçesi).
  v_minutes_url := nullif(trim(coalesce(p->>'minutes_url', '')), '');
  if v_minutes_url is not null and (
       not starts_with(v_minutes_url, v_org::text || '/')
       or position('..' in v_minutes_url) > 0
     ) then
    raise exception 'gecersiz_girdi';
  end if;

  update lotteries set
    status = 'approved',
    approved_at = v_now,
    minutes_url = coalesce(v_minutes_url, minutes_url)
  where id = v_lottery_id;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'lottery.approved', 'lottery', v_lottery_id,
          jsonb_build_object('minutes_url', v_minutes_url));

  return jsonb_build_object('status', 'approved', 'approved_at', v_now);
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 4. subscriptions — kolon-seviyesi grant daraltması (G9 Important devri,
--    task-9-report.md; 20260804140000_subscriptions_select_genisletme.sql'in
--    RLS satır-erişimini TÜM org üyelerine (teacher/parent dahil) açmasının
--    SERT devamı).
--
-- KÖK DURUM: subscriptions üzerindeki tablo-seviyesi grant hâlâ platform.sql'
-- deki geniş `grant all on all tables in schema public to anon, authenticated,
-- service_role` — bu TÜM kolonları (note/seats DAHİL) kapsıyordu. RLS satır
-- erişimini genişleten önceki migration bunu KASITLI kabul etmişti ("note
-- hassasiyeti DÜŞÜK... risk KIYASLANAMAYACAK KADAR küçük") ama BURADA daha
-- ucuz/daha kesin bir çözüm var: kolon-seviyesi grant'la note/seats'i
-- BAŞTAN client'a hiç göndermemek — UI zaten bu iki kolonu OKUMUYOR
-- (fetchSubscription: status,current_period_end,plans(...); fetchOrgFeatures:
-- plans(features),feature_overrides — apps/web'de subscriptions üzerinde
-- select('*') veya note/seats seçen TEK satır kod YOK, grep'le doğrulandı),
-- platform-admin panelinin YAZMA yolu HİÇ doğrudan subscriptions'a gitmiyor
-- (features/platform-admin/api.ts: "HİÇ doğrudan organizations/subscriptions
-- tablosuna gitmez, hep platform-admin EF'ine" — DEFINER RPC'ler service_role
-- ile çalışır, bu revoke'tan ETKİLENMEZ).
--
-- Postgres kolon-seviyesi SELECT grant'ı: `revoke select` TÜM kolonları
-- kapatır, ardından `grant select (kolon-listesi)` yalnız o kolonları AÇAR —
-- listelenmeyen kolonlar (`note`, `seats`) authenticated için erişilemez
-- kalır (ham `permission denied for table subscriptions`, 42501). owner DAHİL
-- — UI hiçbir rolde bu iki kolonu KULLANMADIĞINDAN davranış regresyonu YOK.
-- service_role bu revoke'un dışında (yalnız `authenticated`'tan alınıyor) —
-- tam erişimi KORUR.
-- ════════════════════════════════════════════════════════════════════

revoke select on subscriptions from authenticated;
grant select (
  id, organization_id, plan_code, status, current_period_end,
  feature_overrides, created_at, updated_at
) on subscriptions to authenticated;
