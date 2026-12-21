-- G20 Faz 3b (Blok B) — 23 SECURITY DEFINER mutasyon RPC'sine hedef-satır
-- lokasyon yetki kapısı (S2). Bu RPC'ler RLS'i atladığı için bir lokasyona
-- atanmış personel, `id`'sini bildiği başka bir lokasyonun satırını
-- DEĞİŞTİREBİLİYOR/SİLEBİLİYORDU. Yeni parametre YOK — hedef satırın
-- (veya Katman B'de üst kayıttan türetilen) `location_id`'si çağıranın
-- `current_location_ids(org)` kümesinde DEĞİLSE `yetkisiz`.
--
-- K1 (kapı konumu): lokasyon kapısı mevcut TÜM kapılardan (rol→abonelik→
-- girdi) VE hedef satır okunduktan SONRA, mutasyondan HEMEN ÖNCE eklendi —
-- kapı sırası/hata kodları DEĞİŞMEDİ. Hata kodu YALNIZ `yetkisiz` — bazı
-- RPC'lerde mevcut bir "yetkisiz" org-korelasyon guard'ı DOĞRUDAN
-- genişletildi (aynı kod, tek koşul eklendi); mevcut `gecersiz_girdi`/
-- `gecersiz_durum`/`bulunamadi` kontrolleri HİÇBİRİ değiştirilmedi — yeni
-- lokasyon kapısı bunların YANINA ayrı bir `yetkisiz` kontrolü olarak
-- eklendi.
-- K2 (veli kilidi): TÜM 23 RPC'nin rol kapısı tarandı — `parent` HİÇBİRİNE
-- erişemiyor (rapora yazıldı), bu yüzden bu migration'da K2 cerrahi durumu
-- YOK (Faz 3b'nin tek K2 vakası `get_child_health_summary` Blok A'daydı).
-- K3 (gövde korunumu): her fonksiyon `create or replace` ile yeniden
-- yazıldı, gövdenin geri kalanı (yorumlar dahil) AYNEN korundu. `save_
-- development_report`/`publish_development_report`'un `if v_role <>
-- 'teacher'` literal kapısı DEĞİŞMEDİ.
--
-- Kaynak: G20 Faz 3b görev kartı (Opus) Blok B.
--
-- GERİ ALMA:
--   Her RPC için önceki (lokasyon kapısız) tanım aşağıdaki dosya:satırdadır
--   — oradan `create or replace function` ile geri yükle:
--     approve_lottery              20260808140000_merkez_rpc_kura.sql:828-919
--     lottery_lock_draw            20260808140000_merkez_rpc_kura.sql:39-384
--     enroll_application           20260808140000_merkez_rpc_kura.sql:921-1064
--     archive_staff_member         20260808150000_merkez_rpc_operasyon.sql:1377-1422
--     delete_expense               20260808150000_merkez_rpc_operasyon.sql:2012-2061
--     delete_service_route         20260808150000_merkez_rpc_operasyon.sql:1635-1682
--     resolve_absence_notice       20260808150000_merkez_rpc_operasyon.sql:868-998
--     cancel_invoice               20260808130000_merkez_rpc_uyelik.sql:872-952
--     save_development_report      20260805200000_gelisim_sema.sql:119-206
--     publish_development_report   20260805200000_gelisim_sema.sql:215-266
--     set_child_photo              20260808130000_merkez_rpc_uyelik.sql:527-554
--     soft_delete_child            20260808130000_merkez_rpc_uyelik.sql:556-576
--     set_consent                  20260808130000_merkez_rpc_uyelik.sql:958-1108
--     upsert_child_with_guardians  20260808130000_merkez_rpc_uyelik.sql:316-520
--     assign_child_route           20260808150000_merkez_rpc_operasyon.sql:1684-1745
--     save_health_profile          20260808150000_merkez_rpc_operasyon.sql:129-311
--     set_child_document           20260808150000_merkez_rpc_operasyon.sql:2067-2137
--     add_child_contact            20260808150000_merkez_rpc_operasyon.sql:594-669
--     resolve_child_contact        20260808150000_merkez_rpc_operasyon.sql:671-737
--     update_child_contact         20260808150000_merkez_rpc_operasyon.sql:739-814
--     delete_child_contact         20260808150000_merkez_rpc_operasyon.sql:816-860
--     create_staff_leave           20260808150000_merkez_rpc_operasyon.sql:1004-1082
--     resolve_staff_leave          20260808150000_merkez_rpc_operasyon.sql:1084-1152

-- ════════════════════════════════════════════════════════════════════
-- U-A — hedef satırı %rowtype'a okuyan 10 RPC. Kapı tek satır, mutasyondan
-- hemen önce.
-- ════════════════════════════════════════════════════════════════════

-- 1. approve_lottery — kaynak: 20260808140000_merkez_rpc_kura.sql:828.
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

  -- G20 Faz 3b (U-A) — lokasyon kapısı.
  if v_lottery.location_id not in (select public.current_location_ids(v_org)) then
    raise exception 'yetkisiz';
  end if;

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

-- 2. lottery_lock_draw — kaynak: 20260808140000_merkez_rpc_kura.sql:39.
create or replace function public.lottery_lock_draw(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_org uuid;
  v_lottery_id uuid;
  v_lottery lotteries%rowtype;

  v_pool_ids uuid[];
  v_pool_first_names text[];
  v_pool_last_names text[];
  v_pool_birth_dates date[];
  v_pool_flags jsonb[];
  v_total_pool int;

  v_payload jsonb;
  v_payload_text text;
  v_payload_hash text;

  v_seed bytea;
  v_seed_hex text;
  v_seed_hash text;
  v_now timestamptz := now();

  v_tiers jsonb;
  v_tier jsonb;
  v_tier_index int;
  v_tier_keys text[];
  v_tier_ids uuid[];
  v_assigned boolean[];
  v_shuffled uuid[];
  v_global_order uuid[] := '{}';
  v_i int;
  v_key text;
  v_matches boolean;

  v_quota int;
  v_reserve_count int;
  v_placed_count int;
  v_reserve_result_count int;
  v_waitlisted_count int;

  v_rank int;
  v_app_id uuid;
  v_outcome text;
  v_new_status text;

  v_result_hash_text text;
  v_result_hash text;

  v_verify_code text;
  v_verify_set boolean := false;
  v_attempt int;
begin
  -- Yalnız organization_id kapılardan ÖNCE ayrıştırılır (fee_rpc kalıbı
  -- AYNEN — kapıların KENDİSİ buna ihtiyaç duyar; lottery_id ve sonrası
  -- BİLEREK kapılardan SONRAYA taşındı, üye OLMAYAN çağıranın bozuk biçimli
  -- lottery_id ile `yetkisiz` yerine `gecersiz_girdi` alması engellenir).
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
    v_lottery_id := (p->>'lottery_id')::uuid;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  if v_lottery_id is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- Aşama 13 Görev 10 — advisory lock: aynı kuranın iki eşzamanlı draw
  -- çağrısını serileştirir (§7.2b) — ikinci bağlantı burada BİRİNCİ commit/
  -- rollback edene dek bloke olur, sonra aşağıdaki status kontrolünde
  -- kura_kilitli ile reddedilir (ikiz-bağlantı canlı deneyi: task-6-report.md).
  perform pg_advisory_xact_lock(hashtext(v_org::text || ':lottery:' || v_lottery_id::text)::bigint);

  -- ── Kura satırını kilitle-oku. id+organization_id TEK sorguda filtrelenir
  --    (record_payment/cancel_invoice deseni AYNEN) — yanlış org da "bulunamadı"
  --    ile aynı yola düşer, bilgi sızdırmaz (ayrı bir "org uyuşmazsa" dalı
  --    GEREKMEZ, sorgu zaten ikisini TEK koşulda birleştiriyor). ──────────
  select * into v_lottery from lotteries
  where id = v_lottery_id and organization_id = v_org
  for update;

  if not found then
    raise exception 'kura_bulunamadi';
  end if;

  if v_lottery.status = 'drawn' then
    raise exception 'kura_kilitli';
  elsif v_lottery.status = 'approved' then
    raise exception 'kura_onaylandi';
  end if;
  -- Buraya ulaşıldıysa status='draft' (CHECK kısıtı üçüncü değeri izin vermez).

  -- G20 Faz 3b (U-A) — lokasyon kapısı.
  if v_lottery.location_id not in (select public.current_location_ids(v_org)) then
    raise exception 'yetkisiz';
  end if;

  -- ── Havuz: dönemin uygun başvuruları, kanonik id::text ASC sırayla.
  --    FOR UPDATE (CTE içinde) — bu satırları transaction sonuna kadar
  --    kilitler; snapshot'ın "itiraz kanıtı" vaadi başvuru verisinin commit
  --    anında GERÇEKTEN donduğunu garanti eder (yukarıdaki başlık notu). ──
  -- Görev 7 devir düzeltmesi (kontrolör eki #2): `for update` öncesine
  -- `order by id` eklendi — satır kilitleri artık DETERMİNİSTİK id sırasıyla
  -- alınır. Gerekçe: bu CTE org+period+status filtresine uyan TÜM başvuru
  -- satırlarını kilitler; filtre farklı olsa da aynı havuza denk gelebilecek
  -- iki eşzamanlı transaction (ör. ileride eklenecek bir başvuru-düzenleme
  -- akışı çoklu satır güncellerse) kilitleri HER ZAMAN aynı (id ASC) sırayla
  -- isteyeceğinden klasik "ters sıralı çift kilit" deadlock deseni (A:1→2
  -- beklerken B:2→1 bekler) yapısal olarak imkansız hale gelir. Postgres'te
  -- FOR UPDATE, ORDER BY'dan SONRAKİ (sıralanmış) çıktı satırları üzerinde
  -- yürüdüğünden kilit isteme sırası bu ORDER BY'ı izler. Davranış/sonuç
  -- AYNI kalır (yalnız kilit alma SIRASI değişir) — 17_kura_rpc.sql'in tüm
  -- assertion'ları etkilenmez.
  with pool as (
    select id, child_first_name, child_last_name, birth_date, priority_flags
    from applications
    where organization_id = v_org
      and period = v_lottery.period
      and status = 'pending'
      and deleted_at is null
    order by id
    for update
  )
  select
    array_agg(id order by id::text asc),
    array_agg(child_first_name order by id::text asc),
    array_agg(child_last_name order by id::text asc),
    array_agg(birth_date order by id::text asc),
    array_agg(priority_flags order by id::text asc)
  into v_pool_ids, v_pool_first_names, v_pool_last_names, v_pool_birth_dates, v_pool_flags
  from pool;

  v_total_pool := coalesce(array_length(v_pool_ids, 1), 0);

  if v_total_pool = 0 then
    raise exception 'havuz_bos';
  end if;

  v_quota := v_lottery.quota;
  v_reserve_count := v_lottery.reserve_count;

  -- ── Kanonik JSON snapshot + payload_hash (mühür #2/#3) ───────────────
  select jsonb_agg(jsonb_build_object(
      'id', t.id, 'first_name', t.first_name, 'last_name', t.last_name,
      'birth_date', t.birth_date, 'priority_flags', t.priority_flags
    ) order by t.ord)
  into v_payload
  from unnest(v_pool_ids, v_pool_first_names, v_pool_last_names, v_pool_birth_dates, v_pool_flags)
    with ordinality as t(id, first_name, last_name, birth_date, priority_flags, ord);

  select string_agg(
      t.id::text || '|' || t.first_name || '|' || t.last_name || '|' ||
      to_char(t.birth_date, 'YYYY-MM-DD') || '|' ||
      coalesce((select string_agg(kv.key || '=' || kv.value, ',' order by kv.key)
                from jsonb_each_text(t.priority_flags) kv), ''),
      E'\n' order by t.ord
    )
  into v_payload_text
  from unnest(v_pool_ids, v_pool_first_names, v_pool_last_names, v_pool_birth_dates, v_pool_flags)
    with ordinality as t(id, first_name, last_name, birth_date, priority_flags, ord);

  v_payload_hash := encode(digest(v_payload_text, 'sha256'), 'hex');

  insert into lottery_snapshots (organization_id, lottery_id, payload, payload_hash)
  values (v_org, v_lottery_id, v_payload, v_payload_hash);

  -- ── COMMIT: seed üret, yalnız hash'ini yaz (seed KENDİSİ henüz açılmadı —
  --    mühür #7, reveal aşağıda) ──────────────────────────────────────────
  v_seed := gen_random_bytes(32);
  v_seed_hex := encode(v_seed, 'hex');
  v_seed_hash := encode(digest(v_seed, 'sha256'), 'hex');

  update lotteries set
    seed_hash = v_seed_hash,
    locked_at = v_now
  where id = v_lottery_id;

  -- ── Katmanlama (mühür #4): criteria.tiers sırayla işlenir; her katman
  --    kanonik id-ASC alt-kümesini kendi lottery_shuffle çağrısına verir. ──
  v_tiers := coalesce(v_lottery.criteria->'tiers', '[]'::jsonb);
  if jsonb_typeof(v_tiers) is distinct from 'array' then
    v_tiers := '[]'::jsonb;
  end if;

  v_assigned := array_fill(false, array[v_total_pool]);

  for v_tier_index in 0 .. jsonb_array_length(v_tiers) - 1 loop
    v_tier := v_tiers -> v_tier_index;

    if jsonb_typeof(v_tier) is distinct from 'array' then
      v_tier_keys := '{}';
    else
      select coalesce(array_agg(x), '{}') into v_tier_keys from jsonb_array_elements_text(v_tier) x;
    end if;

    v_tier_ids := '{}';

    for v_i in 1 .. v_total_pool loop
      if v_assigned[v_i] then
        continue;
      end if;

      -- Boş katman ([]) = "kalan herkes" — v_tier_keys boşsa koşulsuz eşleşir.
      v_matches := true;
      if array_length(v_tier_keys, 1) is not null then
        foreach v_key in array v_tier_keys loop
          if coalesce(v_pool_flags[v_i] ->> v_key, 'false') <> 'true' then
            v_matches := false;
            exit;
          end if;
        end loop;
      end if;

      if v_matches then
        v_tier_ids := array_append(v_tier_ids, v_pool_ids[v_i]);
        v_assigned[v_i] := true;
      end if;
    end loop;

    v_shuffled := public.lottery_shuffle(v_tier_ids, v_seed);
    v_global_order := v_global_order || v_shuffled;
  end loop;

  -- ── Örtük SON katman: hiçbir tanımlı katmana girmeyen kalanlar (yalnız
  --    tanımlı katmanların HİÇBİRİ boş [] DEĞİLSE elde kalan olur). ────────
  v_tier_ids := '{}';
  for v_i in 1 .. v_total_pool loop
    if not v_assigned[v_i] then
      v_tier_ids := array_append(v_tier_ids, v_pool_ids[v_i]);
      v_assigned[v_i] := true;
    end if;
  end loop;

  if array_length(v_tier_ids, 1) is not null then
    v_shuffled := public.lottery_shuffle(v_tier_ids, v_seed);
    v_global_order := v_global_order || v_shuffled;
  end if;

  -- ── Sıralama/kova (mühür #5): ilk quota=placed, sonraki reserve_count=
  --    reserve (rank sürekli), kalanlar rank'siz waitlisted. ────────────
  for v_rank in 1 .. v_total_pool loop
    v_app_id := v_global_order[v_rank];

    if v_rank <= v_quota then
      v_outcome := 'placed';
      v_new_status := 'placed';
    elsif v_rank <= v_quota + v_reserve_count then
      v_outcome := 'reserve';
      v_new_status := 'waitlisted';
    else
      v_outcome := null;
      v_new_status := 'waitlisted';
    end if;

    if v_outcome is not null then
      insert into lottery_results (organization_id, lottery_id, application_id, outcome, rank)
      values (v_org, v_lottery_id, v_app_id, v_outcome, v_rank);
    end if;

    update applications set status = v_new_status where id = v_app_id;
  end loop;

  -- Sayaçlar YAZILAN satırlardan türetilir (tek doğruluk kaynağı — least/
  -- greatest ile ÖNCEDEN hesaplamak yerine gerçek insert sonucunu say).
  select count(*) filter (where outcome = 'placed'), count(*) filter (where outcome = 'reserve')
  into v_placed_count, v_reserve_result_count
  from lottery_results where lottery_id = v_lottery_id;

  v_waitlisted_count := v_total_pool - v_placed_count - v_reserve_result_count;

  -- ── result_hash (mühür #6) ────────────────────────────────────────────
  select string_agg(rank::text || '|' || application_id::text || '|' || outcome, E'\n' order by rank asc)
  into v_result_hash_text
  from lottery_results
  where lottery_id = v_lottery_id;

  v_result_hash := encode(digest(v_result_hash_text, 'sha256'), 'hex');

  -- ── REVEAL: seed açık yazılır + result_hash + drawn_at + status='drawn' ─
  update lotteries set
    seed = v_seed_hex,
    result_hash = v_result_hash,
    drawn_at = v_now,
    status = 'drawn'
  where id = v_lottery_id;

  -- ── verify_code: 16 hex hane, unique_violation'da yeniden üret (mühür #7,
  --    max 5 deneme — 8 rastgele bayt = 64 bit uzayda çakışma pratikte
  --    imkansız, bu döngü yalnız savunma amaçlı). ───────────────────────
  for v_attempt in 1 .. 5 loop
    v_verify_code := encode(gen_random_bytes(8), 'hex');
    begin
      update lotteries set verify_code = v_verify_code where id = v_lottery_id;
      v_verify_set := true;
      exit;
    exception when unique_violation then
      v_verify_set := false;
    end;
  end loop;

  if not v_verify_set then
    raise exception 'kod_uretilemedi';
  end if;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'lottery.drawn', 'lottery', v_lottery_id,
          jsonb_build_object('placed', v_placed_count, 'reserve', v_reserve_result_count,
                              'waitlisted', v_waitlisted_count));

  return jsonb_build_object(
    'placed', v_placed_count,
    'reserve', v_reserve_result_count,
    'waitlisted', v_waitlisted_count,
    'verify_code', v_verify_code
  );
end;
$$;

-- 3. enroll_application — kaynak: 20260808140000_merkez_rpc_kura.sql:921.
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

  update applications set status = 'enrolled', child_id = v_child_id where id = v_application_id;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'application.enrolled', 'application', v_application_id,
          jsonb_build_object('child_id', v_child_id, 'class_id', v_class_id));

  return v_child_id;
end;
$$;

-- 4. archive_staff_member — kaynak: 20260808150000_merkez_rpc_operasyon.sql:1377.
create or replace function public.archive_staff_member(
  p_org uuid,
  p_staff uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_staff staff_members%rowtype;
begin
  if not public.role_can(v_role, 'staff.manage') then
    raise exception 'yetkisiz';
  end if;

  if not exists (
    select 1 from subscriptions s
    where s.organization_id = p_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- FOR UPDATE: satır kilidi (resolve_child_contact/resolve_absence_notice
  -- emsali AYNEN — kilit olmadan iki eşzamanlı arşivleme çağrısı ikisi de
  -- active=true görüp durum kontrolünü geçebilir).
  select * into v_staff from staff_members
   where id = p_staff and organization_id = p_org
   for update;
  if not found then
    raise exception 'gecersiz_girdi';
  end if;

  -- Durum-makinesi: zaten pasifse gecersiz_durum (çift-arşivleme reddedilir).
  if v_staff.active = false then
    raise exception 'gecersiz_durum';
  end if;

  -- G20 Faz 3b (U-A) — lokasyon kapısı.
  if v_staff.location_id not in (select public.current_location_ids(p_org)) then
    raise exception 'yetkisiz';
  end if;

  update staff_members set active = false where id = p_staff and organization_id = p_org;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'staff.deleted', 'staff_member', p_staff,
          jsonb_build_object('staff_id', p_staff));
end;
$$;

-- 5. delete_expense — kaynak: 20260808150000_merkez_rpc_operasyon.sql:2012.
create or replace function public.delete_expense(
  p_org uuid,
  p_expense uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_expense expenses%rowtype;
begin
  if not public.role_can(v_role, 'expense.manage') then
    raise exception 'yetkisiz';
  end if;

  if not exists (
    select 1 from subscriptions s
    where s.organization_id = p_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- FOR UPDATE: satır kilidi — DELETED_AT filtresi YOK (silik satırı da
  -- BULABİLMEK gerekir, aksi halde "zaten silik" durumunu ayırt edemeyiz —
  -- id/org yanlışsa gecersiz_girdi, id/org doğru ama zaten silikse
  -- gecersiz_durum, ikisi FARKLI hata kodu taşır, delete_child_contact/
  -- resolve_absence_notice kalıbı AYNEN).
  select * into v_expense from expenses
   where id = p_expense and organization_id = p_org
   for update;
  if not found then
    raise exception 'gecersiz_girdi';
  end if;

  if v_expense.deleted_at is not null then
    raise exception 'gecersiz_durum';
  end if;

  -- G20 Faz 3b (U-A) — lokasyon kapısı.
  if v_expense.location_id not in (select public.current_location_ids(p_org)) then
    raise exception 'yetkisiz';
  end if;

  update expenses set deleted_at = now() where id = p_expense and organization_id = p_org;

  -- Audit (TASARIM KARARI 4 — İSTİSNA, save_expense İLE AYNI gerekçe): diff
  -- amount+category (SİLİNMEDEN ÖNCEKİ değerler — v_expense zaten FOR UPDATE
  -- ile okundu) taşır.
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'expense.deleted', 'expense', p_expense,
          jsonb_build_object('expense_id', p_expense, 'amount', v_expense.amount, 'category', v_expense.category));
end;
$$;

-- 6. delete_service_route — kaynak: 20260808150000_merkez_rpc_operasyon.sql:1635.
create or replace function public.delete_service_route(
  p_org uuid,
  p_route uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_route service_routes%rowtype;
begin
  if not public.role_can(v_role, 'transport.manage') then
    raise exception 'yetkisiz';
  end if;

  if not exists (
    select 1 from subscriptions s
    where s.organization_id = p_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- FOR UPDATE: satır kilidi (save_service_route/resolve_* emsali AYNEN).
  select * into v_route from service_routes
   where id = p_route and organization_id = p_org
   for update;
  if not found then
    raise exception 'gecersiz_girdi';
  end if;

  -- G20 Faz 3b (U-A) — lokasyon kapısı.
  if v_route.location_id not in (select public.current_location_ids(p_org)) then
    raise exception 'yetkisiz';
  end if;

  -- BELGELİ İYİLEŞTİRME (İlkadım deleteRoute'u öğrencilerin serviceRouteId'
  -- sini TEMİZLEMEZDİ — ServiceSection.tsx başlık yorumu "bu bileşenin işi"
  -- diyordu, yani UI'ın sorumluluğuna bırakılmıştı, çağıran unutursa yetim
  -- kayıt riski vardı). Burada AYNI transaction'da atomik yapılır — çocuk
  -- bağı FK'nin `on delete set null`ı beklemeden, silme İLE BİRLİKTE temizlenir.
  update children set service_route_id = null
   where service_route_id = p_route and organization_id = p_org;

  delete from service_routes where id = p_route and organization_id = p_org;

  -- Audit (TASARIM KARARI 4): diff yalnız route_id (staff.deleted kalıbı AYNEN).
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'service_route.deleted', 'service_route', p_route,
          jsonb_build_object('route_id', p_route));
end;
$$;

-- 7. resolve_absence_notice — kaynak: 20260808150000_merkez_rpc_operasyon.sql:868.
create or replace function public.resolve_absence_notice(
  p_org uuid,
  p_notice uuid,
  p_approve boolean,
  p_note text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_notice absence_notices%rowtype;
  v_note text := trim(coalesce(p_note, ''));
  v_class_id uuid;
  v_day date;
  v_affected int;
  v_present_dates date[] := '{}';
  v_resolution_note text;
  v_new_status text;
begin
  -- KAPI 1: Rol — owner/admin (org geneli) veya teacher (rol-özel daraltma
  -- aşağıda, FOR UPDATE'ten SONRA — publish_development_report kalıbı AYNEN).
  if not public.role_can(v_role, 'absence.resolve') then
    raise exception 'yetkisiz';
  end if;

  -- KAPI 2: Abonelik (TASARIM KARARI 3 — resolve_kvkk_request emsalinden
  -- BİLİNÇLİ sapma, gerekçe dosya başı notunda).
  if not exists (
    select 1 from subscriptions s
    where s.organization_id = p_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- KAPI 3: Girdi — FOR UPDATE ile satır kilidi (resolve_kvkk_request/
  -- publish_development_report emsali: kilit olmadan iki eşzamanlı resolve
  -- çağrısı aynı 'pending' satırı görüp ikisi de status kontrolünü geçebilir).
  select * into v_notice from absence_notices
   where id = p_notice and organization_id = p_org
   for update;
  if not found then
    raise exception 'gecersiz_girdi';
  end if;

  -- Rol-özel daraltma: teacher yalnız KENDİ sınıfının çocuğunun talebini
  -- işleyebilir.
  if v_role = 'teacher' and v_notice.child_id not in (select public.current_teacher_child_ids()) then
    raise exception 'yetkisiz';
  end if;

  -- Durum-makinesi: yalnız 'pending' işlenebilir (resolve_kvkk_request/
  -- publish_development_report İLE AYNI ilke — brief AYNEN "pending değilse
  -- gecersiz_durum").
  if v_notice.status <> 'pending' then
    raise exception 'gecersiz_durum';
  end if;

  -- G20 Faz 3b (U-A) — lokasyon kapısı.
  if v_notice.location_id not in (select public.current_location_ids(p_org)) then
    raise exception 'yetkisiz';
  end if;

  -- REDDE not ZORUNLU (resolve_kvkk_request'in HER İKİ dalda zorunlu tuttuğu
  -- notundan FARKLI — brief burada yalnız redde zorunlu kılıyor, onayda
  -- opsiyonel: aşağıdaki present-gün çakışması otomatik eklenir).
  if not p_approve and v_note = '' then
    raise exception 'gecersiz_girdi';
  end if;

  if p_approve then
    select class_id into v_class_id from children
     where id = v_notice.child_id and organization_id = p_org and deleted_at is null;

    -- FİX TURU 1 (inceleme — Important): şubesi olmayan çocuk (sınıf soft-
    -- delete edilmiş — dosya başı FİX TURU 1 notu) attendance.class_id NOT
    -- NULL kısıtına ÇARPMADAN, kapalı hata sözlüğündeki 'sube_atanmadi' ile
    -- fail-closed reddedilir (send_message'ın AYNI anahtarı — semantik
    -- birebir). Bu kontrol OLMADAN owner/admin (teacher-daraltmasından muaf)
    -- ham bir 23502 ile karşılaşırdı.
    if v_class_id is null then
      raise exception 'sube_atanmadi';
    end if;

    -- TASARIM KARARI 4: hafta sonu/tatil filtresi YOK — aralıktaki HER gün.
    -- Not (G20 Faz 3b): attendance INSERT'i location_id KOLONU TAŞIMAZ (bu
    -- migration'da eklenmedi) — Faz 2'nin set_location_id_default() BEFORE
    -- INSERT trigger'ı child_id üzerinden children.location_id'yi otomatik
    -- türetir, damga ayrıca elle yazılmaya gerek duymaz.
    v_day := v_notice.date_from;
    while v_day <= v_notice.date_to loop
      insert into attendance (organization_id, child_id, class_id, date, status, note, recorded_by)
      values (p_org, v_notice.child_id, v_class_id, v_day, 'excused',
              'Mazeret onayı: ' || v_notice.id::text, auth.uid())
      on conflict (child_id, date) do update set
        status = 'excused',
        note = 'Mazeret onayı: ' || v_notice.id::text,
        recorded_by = auth.uid()
      where attendance.status is distinct from 'present';

      -- WHERE bloklanan (mevcut satır 'present') satırlarda ROW_COUNT=0 —
      -- ON CONFLICT DO UPDATE ... WHERE false ile aynı sonuç (Postgres
      -- belgeleri: koşul sağlanmayan satır "güncellenmemiş" sayılır).
      get diagnostics v_affected = row_count;
      if v_affected = 0 then
        v_present_dates := array_append(v_present_dates, v_day);
      end if;

      v_day := v_day + 1;
    end loop;

    v_resolution_note := v_note;
    if array_length(v_present_dates, 1) > 0 then
      v_resolution_note := trim(
        v_resolution_note ||
        case when v_resolution_note <> '' then ' ' else '' end ||
        '(Zaten mevcut, değişmedi: ' || array_to_string(v_present_dates, ', ') || ')'
      );
    end if;
    v_new_status := 'approved';
  else
    v_resolution_note := v_note;
    v_new_status := 'rejected';
  end if;

  update absence_notices
     set status = v_new_status,
         resolution_note = nullif(v_resolution_note, ''),
         resolved_by = auth.uid(),
         resolved_at = now()
   where id = p_notice and organization_id = p_org;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'absence_notice.resolved', 'absence_notice', p_notice,
          jsonb_build_object('status', v_new_status, 'resolution_note', nullif(v_resolution_note, ''),
                              'child_id', v_notice.child_id));
end;
$$;

-- 8. cancel_invoice — kaynak: 20260808130000_merkez_rpc_uyelik.sql:872.
create or replace function public.cancel_invoice(p jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_invoice_id uuid;
  v_invoice invoices%rowtype;
  v_features jsonb;
  v_has_payment boolean;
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
  if not public.role_can(coalesce(public.current_role(v_org), ''), 'org.admin') then
    raise exception 'yetkisiz';
  end if;

  -- ── Kapı 2: abonelik_yok ─────────────────────────────────────────────
  select pl.features into v_features
  from subscriptions s
  join plans pl on pl.code = s.plan_code
  where s.organization_id = v_org and s.status in ('active','trialing')
  limit 1;

  if not found then
    raise exception 'abonelik_yok';
  end if;

  -- ── Kapı 3: ozellik_yok ──────────────────────────────────────────────
  if not public.effective_feature(v_org, 'fees') then
    raise exception 'ozellik_yok';
  end if;

  -- ── Alan ayrıştırma (üç kapıdan SONRA) ──────────────────────────────
  begin
    v_invoice_id := (p->>'invoice_id')::uuid;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  if v_invoice_id is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- FOR UPDATE: AYNI TOCTOU sınıfı (bkz. record_payment'taki gerekçe) — kilit
  -- olmadan has_payment kontrolü ile aşağıdaki UPDATE arasında eşzamanlı bir
  -- record_payment çağrısı araya girip ödeme ekleyebilir; iptal o ödemeyi
  -- görmeden geçebilirdi. Kilit ikinci bağlantıyı BİRİNCİ COMMIT edene dek
  -- bekletir.
  select * into v_invoice from invoices
  where id = v_invoice_id and organization_id = v_org and deleted_at is null
  for update;

  if not found then
    raise exception 'fatura_bulunamadi';
  end if;

  v_has_payment := exists (select 1 from payments where invoice_id = v_invoice_id);

  if v_invoice.status <> 'pending' or v_has_payment then
    raise exception 'iptal_edilemez';
  end if;

  -- G20 Faz 3b (U-A) — lokasyon kapısı.
  if v_invoice.location_id not in (select public.current_location_ids(v_org)) then
    raise exception 'yetkisiz';
  end if;

  update invoices set status = 'cancelled' where id = v_invoice_id;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'invoice.cancelled', 'invoice', v_invoice_id,
          jsonb_build_object('previous_status', v_invoice.status));
end;
$$;

-- 9. save_development_report — kaynak: 20260805200000_gelisim_sema.sql:119.
--    Lokasyon kapısı YALNIZ UPDATE dalında (p_report doluysa) — CREATE dalı
--    Faz 2'nin S2 fill trigger'ı kapsamındaydı, dokunulmadı.
create or replace function public.save_development_report(
  p_org uuid,
  p_child uuid,
  p_period_start date,
  p_period_end date,
  p_body text,
  p_report uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_body text := trim(coalesce(p_body, ''));
  v_existing development_reports%rowtype;
  v_report_id uuid;
begin
  -- KAPI 1: Rol — yalnız teacher yazabilir (TASARIM KARARI 1). owner/admin
  -- DAHİL başka hiçbir rol bu kapıdan geçemez.
  if v_role <> 'teacher' then
    raise exception 'yetkisiz';
  end if;

  -- KAPI 2: Abonelik — send_message/save_health_profile'daki abonelik_yok
  -- bloğunun BİREBİR aynısı.
  if not exists (
    select 1 from subscriptions s
    where s.organization_id = p_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- KAPI 3: Girdi — dönem sırası (period_end >= period_start, tablo CHECK'inin
  -- RPC seviyesi aynası) + body ≤10000 (@shared/development gelisimRaporuSchema
  -- ile birebir).
  if p_period_start is null or p_period_end is null or p_period_end < p_period_start then
    raise exception 'gecersiz_girdi';
  end if;
  if length(v_body) > 10000 then
    raise exception 'gecersiz_girdi';
  end if;

  -- Guard: çocuk org'a ait + silinmemiş (send_message/save_health_profile'daki
  -- org-korelasyon deseni AYNEN — current_teacher_child_ids() org-agnostik
  -- olduğundan TEK BAŞINA yetmez).
  if not exists (
    select 1 from children where id = p_child and organization_id = p_org and deleted_at is null
  ) then
    raise exception 'yetkisiz';
  end if;

  -- Rol-özel daraltma: teacher yalnız KENDİ sınıfının çocuğu için yazabilir.
  if p_child not in (select public.current_teacher_child_ids()) then
    raise exception 'yetkisiz';
  end if;

  if p_report is null then
    insert into development_reports (organization_id, child_id, period_start, period_end, body, created_by)
    values (p_org, p_child, p_period_start, p_period_end, v_body, auth.uid())
    returning id into v_report_id;
  else
    -- FOR UPDATE: satır kilidi (resolve_kvkk_request/publish_development_report
    -- İLE AYNI TOCTOU sigortası).
    select * into v_existing from development_reports
     where id = p_report and organization_id = p_org and child_id = p_child
     for update;
    if not found then
      raise exception 'gecersiz_girdi';
    end if;

    if v_existing.status <> 'draft' then
      raise exception 'gecersiz_durum';
    end if;

    -- G20 Faz 3b (U-A) — lokasyon kapısı: YALNIZ UPDATE dalı.
    if v_existing.location_id not in (select public.current_location_ids(p_org)) then
      raise exception 'yetkisiz';
    end if;

    update development_reports
       set period_start = p_period_start,
           period_end = p_period_end,
           body = v_body
     where id = p_report;

    v_report_id := p_report;
  end if;

  return v_report_id;
end;
$$;

-- 10. publish_development_report — kaynak: 20260805200000_gelisim_sema.sql:215.
create or replace function public.publish_development_report(p_org uuid, p_report uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_report development_reports%rowtype;
begin
  -- KAPI 1: Rol.
  if v_role <> 'teacher' then
    raise exception 'yetkisiz';
  end if;

  -- KAPI 2: Abonelik (TASARIM KARARI 2).
  if not exists (
    select 1 from subscriptions s
    where s.organization_id = p_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- KAPI 3: Girdi — FOR UPDATE ile satır kilidi (resolve_kvkk_request emsali):
  -- kilit olmadan iki eşzamanlı publish çağrısı aynı 'draft' satırı görüp
  -- ikisi de status kontrolünü geçebilir.
  select * into v_report from development_reports
   where id = p_report and organization_id = p_org
   for update;
  if not found then
    raise exception 'gecersiz_girdi';
  end if;

  -- Rol-özel daraltma: teacher yalnız KENDİ sınıfının çocuğunun raporunu
  -- yayınlayabilir.
  if v_report.child_id not in (select public.current_teacher_child_ids()) then
    raise exception 'yetkisiz';
  end if;

  if v_report.status <> 'draft' then
    raise exception 'gecersiz_durum';
  end if;

  -- G20 Faz 3b (U-A) — lokasyon kapısı.
  if v_report.location_id not in (select public.current_location_ids(p_org)) then
    raise exception 'yetkisiz';
  end if;

  update development_reports
     set status = 'published', published_at = now()
   where id = p_report and organization_id = p_org;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'development_report.published', 'development_report', p_report,
          jsonb_build_object('child_id', v_report.child_id));
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- U-B — Katman A satırını mutasyona uğratan, rowtype OKUMAYAN 5 RPC. Mevcut
-- org-korelasyon sorgusuna location_id de çekilir.
-- ════════════════════════════════════════════════════════════════════

-- 11. set_child_photo — kaynak: 20260808130000_merkez_rpc_uyelik.sql:527.
create or replace function public.set_child_photo(p_child_id uuid, p_photo_url text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_consent boolean;
  v_location_id uuid;
begin
  select organization_id, photo_consent, location_id into v_org, v_consent, v_location_id
  from children where id = p_child_id;

  if not public.role_can(coalesce(public.current_role(v_org), ''), 'child.create') then
    raise exception 'yetkisiz';
  end if;

  if p_photo_url is not null and not coalesce(v_consent, false) then
    raise exception 'kvkk_onayi_yok';
  end if;

  -- G20 Faz 3b (U-B) — lokasyon kapısı: `select ... into v_org` çocuk yoksa
  -- v_org da NULL kalır ve `role_can(current_role(null),...)` zaten yukarıda
  -- 'yetkisiz' ile düşer — buraya yalnız GERÇEKTEN var olan bir çocuk için
  -- ulaşılır.
  if v_location_id not in (select public.current_location_ids(v_org)) then
    raise exception 'yetkisiz';
  end if;

  update children set photo_url = p_photo_url where id = p_child_id;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'child.photo_updated', 'child', p_child_id,
          jsonb_build_object('photo_url', p_photo_url));
end;
$$;

-- 12. soft_delete_child — kaynak: 20260808130000_merkez_rpc_uyelik.sql:556.
create or replace function public.soft_delete_child(p_child_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_location_id uuid;
begin
  select organization_id, location_id into v_org, v_location_id from children where id = p_child_id;

  if not public.role_can(coalesce(public.current_role(v_org), ''), 'child.create') then
    raise exception 'yetkisiz';
  end if;

  -- G20 Faz 3b (U-B) — lokasyon kapısı.
  if v_location_id not in (select public.current_location_ids(v_org)) then
    raise exception 'yetkisiz';
  end if;

  update children set deleted_at = now() where id = p_child_id;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'child.deleted', 'child', p_child_id, '{}'::jsonb);
end;
$$;

-- 13. set_consent — kaynak: 20260808130000_merkez_rpc_uyelik.sql:958.
--     Lokasyon kapısı YALNIZ subject_type='child' dalında; guardian dalında
--     lokasyon YOK, atlanır. Mevcut 'bulunamadi' kontrolü DEĞİŞMEDİ — yeni
--     kapı AYRI bir 'yetkisiz' kontrolü olarak eklendi (K1: hata kodu yalnız
--     yetkisiz).
create or replace function public.set_consent(
  p_organization_id uuid,
  p_subject_type text,
  p_subject_id uuid,
  p_consent_type text,
  p_text_version text,
  p_granted boolean
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid := p_organization_id;
  v_consent_id uuid;
  v_now timestamptz := now();
  v_is_duplicate boolean := false;
begin
  if v_org is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- ── Kapı: yetkisiz (ÜÇ KAPI'sız — yalnız rol kapısı) ─────────────────
  if not public.role_can(coalesce(public.current_role(v_org), ''), 'org.admin') then
    raise exception 'yetkisiz';
  end if;

  -- ── Alan doğrulama (kapıdan SONRA) ───────────────────────────────────
  if p_subject_id is null or p_consent_type is null or p_granted is null
     or p_text_version is null or trim(p_text_version) = ''
  then
    raise exception 'gecersiz_girdi';
  end if;

  if p_subject_type is null or p_subject_type not in ('child','guardian') then
    raise exception 'gecersiz_girdi';
  end if;

  -- ── Subject doğrulama: AYNI org'da var mı (yoksa bulunamadi — yanlış
  --    org'un id'siyle çağrı da AYNI yola düşer, bilgi sızdırmaz) ───────
  if p_subject_type = 'child' then
    if not exists (
      select 1 from children where id = p_subject_id and organization_id = v_org and deleted_at is null
    ) then
      raise exception 'bulunamadi';
    end if;

    -- G20 Faz 3b (U-B) — lokasyon kapısı: yalnız child dalı (guardian dalında
    -- lokasyon YOK).
    if not exists (
      select 1 from children where id = p_subject_id and organization_id = v_org
        and location_id in (select public.current_location_ids(v_org))
    ) then
      raise exception 'yetkisiz';
    end if;
  else
    if not exists (
      select 1 from guardians where id = p_subject_id and organization_id = v_org and deleted_at is null
    ) then
      raise exception 'bulunamadi';
    end if;
  end if;

  if p_granted then
    -- ══ GRANT: yeni satır — tarihçe korunur, mevcut açık satır(lar)
    --    KAPATILMAZ (§7.2c: "ne zaman rıza verildi" izi silinmez). AYNI
    --    dörtlü için zaten AÇIK bir satır varsa (consents_tek_acik_uq
    --    ihlali — çift tıklama/ağ tekrarı) İDEMPOTENT: yeni satır EKLENMEZ,
    --    audit YAZILMAZ, MEVCUT açık satırın id'si döner. ═════════════════
    begin
      insert into consents (
        organization_id, subject_type, subject_id, consent_type, text_version,
        granted, granted_by, channel, granted_at
      ) values (
        v_org, p_subject_type, p_subject_id, p_consent_type, p_text_version,
        true, auth.uid(), 'panel', v_now
      )
      returning id into v_consent_id;
    exception
      when check_violation then
        raise exception 'gecersiz_girdi';
      when unique_violation then
        -- TOCTOU sigortası (Aşama 11 unique-index dersi AYNEN): yukarıdaki
        -- INSERT ile bu SELECT arasında eşzamanlı ikinci bir grant araya
        -- girmiş olabilir; consents_tek_acik_uq gerçek sigorta, biz onu
        -- MEVCUT açık satırın id'sini döndürerek yutuyoruz.
        v_is_duplicate := true;
        select id into v_consent_id
        from consents
        where organization_id = v_org
          and subject_type = p_subject_type
          and subject_id = p_subject_id
          and consent_type = p_consent_type
          and granted = true
          and revoked_at is null;
    end;

    if v_consent_id is null then
      -- Savunmacı: unique_violation yakalandı ama açık satır artık yok
      -- (kuramsal — aynı transaction'da revoke ile yarışan bir ikinci grant
      -- gibi son derece nadir bir sıralama). Sessizce NULL dönmek yerine
      -- görünür bir hata.
      raise exception 'gecersiz_durum';
    end if;

    -- children.photo_consent AYNI transaction'da senkron (§7.2c: iki yazma
    -- yolu YOK — yalnız subject_type='child' + consent_type='photo').
    -- DEVİR NOTU 1 (Görev 8 incelemesi) — BİLİNÇLİ OLARAK `v_is_duplicate`
    -- KOŞULUNUN DIŞINA taşındı (audit insert'in AKSİNE): idempotent (çift
    -- tıklama/yarış) yolda da KOŞULSUZ çalışır — bu SADECE performans
    -- fazlalığı değil, SELF-HEALING'dir: consents'te AÇIK bir satır varken
    -- children.photo_consent bir şekilde (elle müdahale/veri tutarsızlığı)
    -- false'a düşmüşse, bir sonraki idempotent grant çağrısı bunu true'ya
    -- GERİ SENKRONLAR. Audit YAZIMI ise hâlâ `if not v_is_duplicate`
    -- içinde KALIR — idempotent çağrı denetim izinde TEKRAR görünmez.
    if p_subject_type = 'child' and p_consent_type = 'photo' then
      update children set photo_consent = true where id = p_subject_id and organization_id = v_org;
    end if;

    if not v_is_duplicate then
      insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
      values (v_org, auth.uid(), 'consent.granted', 'consent', v_consent_id,
              jsonb_build_object('consent_type', p_consent_type, 'text_version', p_text_version));
    end if;
  else
    -- ══ REVOKE: (organization_id, subject_type, subject_id, consent_type)
    --    dörtlüsü için AÇIK (granted=true, revoked_at is null) satır
    --    kapatılır — yeni granted=false satırı YAZILMAZ. `returning ...
    --    into v_consent_id` SKALER hedefe birden fazla satır dönerse
    --    PL/pgSQL P0003 fırlatır (DÜZELTME TURU 1 — CANLI doğrulandı); bu
    --    yüzden GÜVENLİ olması consents_tek_acik_uq'nun "en fazla TEK açık
    --    satır" değişmezine (yukarıda) DAYANIR — WHERE'e AYNI ANDA birden
    --    fazla satır asla uymaz. ═══════════════════════════════════════
    update consents
    set revoked_at = v_now
    where organization_id = v_org
      and subject_type = p_subject_type
      and subject_id = p_subject_id
      and consent_type = p_consent_type
      and granted = true
      and revoked_at is null
    returning id into v_consent_id;

    if not found then
      raise exception 'gecersiz_durum';
    end if;

    if p_subject_type = 'child' and p_consent_type = 'photo' then
      update children set photo_consent = false where id = p_subject_id and organization_id = v_org;
    end if;

    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
    values (v_org, auth.uid(), 'consent.revoked', 'consent', v_consent_id,
            jsonb_build_object('consent_type', p_consent_type, 'text_version', p_text_version));
  end if;

  return v_consent_id;
end;
$$;

-- 14. upsert_child_with_guardians — kaynak: 20260808130000_merkez_rpc_uyelik.sql:316.
--     Lokasyon kapısı YALNIZ UPDATE dalı (mevcut çocuğun lokasyonu); CREATE
--     dalına dokunulmadı (yeni satırın lokasyonu Faz 2'nin S2 fill
--     trigger'ından gelir).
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

-- 15. assign_child_route — kaynak: 20260808150000_merkez_rpc_operasyon.sql:1684.
--     İKİ kontrol: hem çocuğun hem rotanın lokasyonu.
create or replace function public.assign_child_route(
  p_org uuid,
  p_child uuid,
  p_route uuid default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_route service_routes%rowtype;
begin
  if not public.role_can(v_role, 'transport.manage') then
    raise exception 'yetkisiz';
  end if;

  if not exists (
    select 1 from subscriptions s
    where s.organization_id = p_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- Guard: çocuk org'a ait + silinmemiş (create_absence_notice/add_child_
  -- contact'taki org-korelasyon deseni AYNEN — TASARIM KARARI 5).
  -- G20 Faz 3b (U-B) — lokasyon kapısı 1/2: bu guard ZATEN 'yetkisiz'
  -- fırlatıyordu, lokasyon koşulu AYNI kontrole eklendi (yeni kod DEĞİL).
  if not exists (
    select 1 from children where id = p_child and organization_id = p_org and deleted_at is null
      and location_id in (select public.current_location_ids(p_org))
  ) then
    raise exception 'yetkisiz';
  end if;

  if p_route is not null then
    -- Rota org'a ait değilse/bulunamazsa gecersiz_girdi (TASARIM KARARI 5).
    select * into v_route from service_routes
     where id = p_route and organization_id = p_org;
    if not found then
      raise exception 'gecersiz_girdi';
    end if;

    -- PASİF rotaya atama gecersiz_durum (brief AYNEN) — kapasite kontrolü
    -- BİLEREK YOK (İlkadım birebir davranış, G7 UI'da amber uyarı verir).
    if v_route.active = false then
      raise exception 'gecersiz_durum';
    end if;

    -- G20 Faz 3b (U-B) — lokasyon kapısı 2/2: servis güzergahının lokasyonu
    -- da çağıranın kümesinde olmalı (çapraz-lokasyon servis ataması
    -- engellenir).
    if v_route.location_id not in (select public.current_location_ids(p_org)) then
      raise exception 'yetkisiz';
    end if;

    update children set service_route_id = p_route
     where id = p_child and organization_id = p_org;
  else
    -- null = çıkar.
    update children set service_route_id = null
     where id = p_child and organization_id = p_org;
  end if;

  -- Audit (brief AYNEN): diff YALNIZ child_id+route_id — ad/plaka GİRMEZ.
  -- p_route null olduğunda diff.route_id de null (çıkar olayının kaydı).
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'service_route.child_assigned', 'child', p_child,
          jsonb_build_object('child_id', p_child, 'route_id', p_route));
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- U-C — Katman B tablosuna yazan, lokasyon ÜST KAYITTAN türetilen 8 RPC.
-- ════════════════════════════════════════════════════════════════════

-- 16. save_health_profile — kaynak: 20260808150000_merkez_rpc_operasyon.sql:129.
--     Türetme: children.location_id (mevcut org-korelasyon guard'ı zaten
--     'yetkisiz' fırlatıyordu — lokasyon koşulu AYNI kontrole eklendi).
create or replace function public.save_health_profile(p_org uuid, p_child uuid, p_profile jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');

  v_allergies_raw jsonb;
  v_illnesses_raw jsonb;

  v_blood_type text;
  v_allergies text[];
  v_allergy_notes text;
  v_illnesses text[];
  v_diet_notes text;
  v_medication_notes text;
  v_emergency_notes text;
  v_special_condition text;

  v_profile_id uuid;
  v_touched_keys jsonb;
begin
  -- ÜÇ KAPI 1: Rol — yalnız owner/admin (org geneli) veya teacher (rol-özel
  -- daraltma aşağıda, org-korelasyondan SONRA) yazabilir; parent HİÇ YAZAMAZ.
  if not public.role_can(v_role, 'health.manage') then
    raise exception 'yetkisiz';
  end if;

  -- ÜÇ KAPI 2: Abonelik — send_message'daki abonelik_yok bloğunun BİREBİR aynısı.
  if not exists (
    select 1 from subscriptions s
    where s.organization_id = p_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- ÜÇ KAPI 3: Girdi — p_profile bir jsonb NESNESİ olmalı; bilinmeyen anahtar
  -- reddedilir (yalnız @shared/health saglikProfiliSchema'daki 8 anahtar).
  if p_profile is null or jsonb_typeof(p_profile) <> 'object' then
    raise exception 'gecersiz_girdi';
  end if;

  if exists (
    select 1 from jsonb_object_keys(p_profile) as k
    where k not in (
      'blood_type', 'allergies', 'allergy_notes', 'illnesses',
      'diet_notes', 'medication_notes', 'emergency_notes', 'special_condition'
    )
  ) then
    raise exception 'gecersiz_girdi';
  end if;

  -- Metin alanları: tip (string|null) + trim + ≤2000 (saglikMetniSchema ile
  -- AYNI sınır). Anahtar hiç yoksa (FULL-REPLACE kararı — yukarıda) NULL.
  if p_profile ? 'blood_type' and jsonb_typeof(p_profile->'blood_type') not in ('string', 'null') then
    raise exception 'gecersiz_girdi';
  end if;
  if p_profile ? 'allergy_notes' and jsonb_typeof(p_profile->'allergy_notes') not in ('string', 'null') then
    raise exception 'gecersiz_girdi';
  end if;
  if p_profile ? 'diet_notes' and jsonb_typeof(p_profile->'diet_notes') not in ('string', 'null') then
    raise exception 'gecersiz_girdi';
  end if;
  if p_profile ? 'medication_notes' and jsonb_typeof(p_profile->'medication_notes') not in ('string', 'null') then
    raise exception 'gecersiz_girdi';
  end if;
  if p_profile ? 'emergency_notes' and jsonb_typeof(p_profile->'emergency_notes') not in ('string', 'null') then
    raise exception 'gecersiz_girdi';
  end if;
  if p_profile ? 'special_condition' and jsonb_typeof(p_profile->'special_condition') not in ('string', 'null') then
    raise exception 'gecersiz_girdi';
  end if;

  v_blood_type := nullif(trim(p_profile->>'blood_type'), '');
  v_allergy_notes := nullif(trim(p_profile->>'allergy_notes'), '');
  v_diet_notes := nullif(trim(p_profile->>'diet_notes'), '');
  v_medication_notes := nullif(trim(p_profile->>'medication_notes'), '');
  v_emergency_notes := nullif(trim(p_profile->>'emergency_notes'), '');
  v_special_condition := nullif(trim(p_profile->>'special_condition'), '');

  if length(coalesce(v_blood_type, '')) > 2000
     or length(coalesce(v_allergy_notes, '')) > 2000
     or length(coalesce(v_diet_notes, '')) > 2000
     or length(coalesce(v_medication_notes, '')) > 2000
     or length(coalesce(v_emergency_notes, '')) > 2000
     or length(coalesce(v_special_condition, '')) > 2000
  then
    raise exception 'gecersiz_girdi';
  end if;

  -- Slug diziler: allergies/illnesses — child_health_profiles'ın CHECK
  -- kısıtlarındaki (20260805160000_saglik_sema.sql) sabit dizilerle BİREBİR
  -- (@shared/health HEALTH_ALLERGY_SLUGS/HEALTH_ILLNESS_SLUGS'ın SQL yansıması).
  v_allergies_raw := p_profile->'allergies';
  if v_allergies_raw is null or jsonb_typeof(v_allergies_raw) = 'null' then
    v_allergies := null;
  elsif jsonb_typeof(v_allergies_raw) = 'array' then
    select array_agg(value) into v_allergies from jsonb_array_elements_text(v_allergies_raw) as value;
    if v_allergies is not null and not (
      v_allergies <@ array['fistik','gluten','sut','yumurta','kakao','cilek','bal','deniz_urunleri']::text[]
    ) then
      raise exception 'gecersiz_girdi';
    end if;
  else
    raise exception 'gecersiz_girdi';
  end if;

  v_illnesses_raw := p_profile->'illnesses';
  if v_illnesses_raw is null or jsonb_typeof(v_illnesses_raw) = 'null' then
    v_illnesses := null;
  elsif jsonb_typeof(v_illnesses_raw) = 'array' then
    select array_agg(value) into v_illnesses from jsonb_array_elements_text(v_illnesses_raw) as value;
    if v_illnesses is not null and not (
      v_illnesses <@ array['astim','diyabet','epilepsi','kalp','g6pd','gelisim']::text[]
    ) then
      raise exception 'gecersiz_girdi';
    end if;
  else
    raise exception 'gecersiz_girdi';
  end if;

  -- Guard: çocuk org'a ait + silinmemiş (send_message'daki org-korelasyon
  -- deseni AYNEN — current_teacher_child_ids() org-agnostik olduğundan TEK
  -- BAŞINA yetmez; cross-org deneme burada 'yetkisiz' ile düşer).
  -- G20 Faz 3b (U-C) — lokasyon kapısı (children.location_id) AYNI kontrole
  -- eklendi.
  if not exists (
    select 1 from children where id = p_child and organization_id = p_org and deleted_at is null
      and location_id in (select public.current_location_ids(p_org))
  ) then
    raise exception 'yetkisiz';
  end if;

  -- Rol-özel daraltma: teacher yalnız KENDİ sınıfının çocuğu için yazabilir.
  if v_role = 'teacher' and p_child not in (select public.current_teacher_child_ids()) then
    raise exception 'yetkisiz';
  end if;

  -- ══ RIZA KAPISI (health_data — spec karar 4, fail-closed) ══════════════
  -- TASARIM KARARI 1 (yukarıdaki başlık yorumu): consents_tek_acik_uq
  -- değişmezine dayanan alt-sorgusuz ifade, manage-media precedent'iyle AYNI.
  if not exists (
    select 1 from consents c
    where c.organization_id = p_org
      and c.subject_type = 'child'
      and c.subject_id = p_child
      and c.consent_type = 'health_data'
      and c.granted
      and c.revoked_at is null
  ) then
    raise exception 'riza_yok';
  end if;

  -- Kaç alan gönderildiğini (İÇERİK değil, yalnız anahtar adları) audit'e
  -- taşımak için — TASARIM KARARI 3.
  select coalesce(jsonb_agg(k), '[]'::jsonb) into v_touched_keys
  from jsonb_object_keys(p_profile) as k;

  insert into child_health_profiles (
    organization_id, child_id, blood_type, allergies, allergy_notes, illnesses,
    diet_notes, medication_notes, emergency_notes, special_condition, updated_by
  ) values (
    p_org, p_child, v_blood_type, v_allergies, v_allergy_notes, v_illnesses,
    v_diet_notes, v_medication_notes, v_emergency_notes, v_special_condition, auth.uid()
  )
  on conflict (child_id) do update set
    blood_type = excluded.blood_type,
    allergies = excluded.allergies,
    allergy_notes = excluded.allergy_notes,
    illnesses = excluded.illnesses,
    diet_notes = excluded.diet_notes,
    medication_notes = excluded.medication_notes,
    emergency_notes = excluded.emergency_notes,
    special_condition = excluded.special_condition,
    updated_by = excluded.updated_by
    -- updated_at: set_updated_at trigger'ı (BEFORE UPDATE, Görev 1'de zaten
    -- tabloya bağlandı) otomatik now() yazar — burada elle SET edilmez.
  returning id into v_profile_id;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'health_profile.updated', 'child_health_profile', v_profile_id,
          jsonb_build_object('child_id', p_child, 'fields_updated', v_touched_keys));
end;
$$;

-- 17. set_child_document — kaynak: 20260808150000_merkez_rpc_operasyon.sql:2067.
create or replace function public.set_child_document(
  p_org uuid,
  p_child uuid,
  p_doc_type text,
  p_submitted boolean
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
begin
  -- ÜÇ KAPI 1: Rol — owner/admin (org geneli) veya teacher (rol-özel daraltma
  -- aşağıda, org-korelasyondan SONRA) yazabilir; parent HİÇ YAZAMAZ.
  if not public.role_can(v_role, 'documents.manage') then
    raise exception 'yetkisiz';
  end if;

  -- ÜÇ KAPI 2: Abonelik — send_message/save_health_profile'daki abonelik_yok
  -- bloğunun BİREBİR aynısı.
  if not exists (
    select 1 from subscriptions s
    where s.organization_id = p_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- ÜÇ KAPI 3: Girdi — p_doc_type tablo CHECK'iyle BİREBİR aynı 8 slug'dan
  -- biri olmalı (savunma derinliği: RPC seviyesinde 'gecersiz_girdi' ile
  -- erken reddeder, aksi halde tablo CHECK'i 23514 ile düşerdi). p_submitted
  -- zaten boolean parametre tipiyle güvence altında, ayrı doğrulama gerekmez.
  if p_doc_type is null or p_doc_type not in (
    'anne-foto', 'baba-foto', 'ucuncu-kisi-teslim', 'asi-karti',
    'veli-sozlesmesi', 'acil-durum-formu', 'ogrenci-bilgi-formu', 'kvkk-onayi'
  ) then
    raise exception 'gecersiz_girdi';
  end if;

  -- Guard: çocuk org'a ait + silinmemiş (send_message/save_health_profile'daki
  -- org-korelasyon deseni AYNEN — current_teacher_child_ids() org-agnostik
  -- olduğundan TEK BAŞINA yetmez).
  -- G20 Faz 3b (U-C) — lokasyon kapısı (children.location_id) AYNI kontrole
  -- eklendi.
  if not exists (
    select 1 from children where id = p_child and organization_id = p_org and deleted_at is null
      and location_id in (select public.current_location_ids(p_org))
  ) then
    raise exception 'yetkisiz';
  end if;

  -- Rol-özel daraltma: teacher yalnız KENDİ sınıfının çocuğu için yazabilir
  -- (save_health_profile'daki AYNI ifade).
  if v_role = 'teacher' and p_child not in (select public.current_teacher_child_ids()) then
    raise exception 'yetkisiz';
  end if;

  -- Upsert — TASARIM KARARI 3: file_path'e HİÇ dokunulmaz (ON CONFLICT DO
  -- UPDATE SET listesinde YOK), yalnız is_submitted + updated_by değişir
  -- (updated_at: set_updated_at trigger'ı otomatik now() yazar).
  insert into child_documents (organization_id, child_id, doc_type, is_submitted, updated_by)
  values (p_org, p_child, p_doc_type, p_submitted, auth.uid())
  on conflict (organization_id, child_id, doc_type) do update set
    is_submitted = excluded.is_submitted,
    updated_by = excluded.updated_by;

  -- Audit: diff İÇERİK taşımaz (TASARIM KARARI 4) — yalnız doc_type + yeni
  -- durum (dosya yolu/isim asla YAZILMAZ).
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'child_document.updated', 'child_document', p_child,
          jsonb_build_object('doc_type', p_doc_type, 'is_submitted', p_submitted));
end;
$$;

-- 18. add_child_contact — kaynak: 20260808150000_merkez_rpc_operasyon.sql:594.
create or replace function public.add_child_contact(
  p_org uuid,
  p_child uuid,
  p_name text,
  p_relationship text,
  p_phone text,
  p_can_pickup boolean
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_name text := trim(coalesce(p_name, ''));
  v_relationship text := trim(coalesce(p_relationship, ''));
  v_phone text := trim(coalesce(p_phone, ''));
  v_contact_id uuid;
begin
  -- ÜÇ KAPI 1: Rol — yalnız owner/admin doğrudan onaylı kişi ekleyebilir.
  if not public.role_can(v_role, 'contacts.approve') then
    raise exception 'yetkisiz';
  end if;

  -- ÜÇ KAPI 2: Abonelik — send_message/save_health_profile'daki abonelik_yok
  -- bloğunun BİREBİR aynısı.
  if not exists (
    select 1 from subscriptions s
    where s.organization_id = p_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- ÜÇ KAPI 3: Girdi — kisiOnerSchema sınırlarının SQL seviyesi aynası
  -- (tablo CHECK'leriyle BİREBİR — savunma derinliği, erken 'gecersiz_girdi').
  if v_name = '' or length(v_name) > 120 then
    raise exception 'gecersiz_girdi';
  end if;
  if v_relationship = '' or length(v_relationship) > 60 then
    raise exception 'gecersiz_girdi';
  end if;
  if v_phone !~ '^\+?[0-9 ]{10,17}$' then
    raise exception 'gecersiz_girdi';
  end if;
  if p_can_pickup is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- Guard: çocuk org'a ait + silinmemiş (send_message/save_health_profile'daki
  -- org-korelasyon deseni AYNEN).
  -- G20 Faz 3b (U-C) — lokasyon kapısı (children.location_id) AYNI kontrole
  -- eklendi.
  if not exists (
    select 1 from children where id = p_child and organization_id = p_org and deleted_at is null
      and location_id in (select public.current_location_ids(p_org))
  ) then
    raise exception 'yetkisiz';
  end if;

  insert into child_contacts (
    organization_id, child_id, name, relationship, phone, can_pickup, status, requested_by
  ) values (
    p_org, p_child, v_name, v_relationship, v_phone, p_can_pickup, 'approved', null
  )
  returning id into v_contact_id;

  -- Audit (TASARIM KARARI 3): request_child_contact İLE AYNI anahtar
  -- ('contact.requested') — diff'teki status='approved' iki yolu ayırt eder.
  -- Kişi ADI/TELEFONU audit'e YAZILMAZ; entity_id = p_child (child_document.
  -- updated kalıbı AYNEN).
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'contact.requested', 'child_contact', p_child,
          jsonb_build_object('contact_id', v_contact_id, 'relationship', v_relationship,
                              'can_pickup', p_can_pickup, 'status', 'approved'));

  return v_contact_id;
end;
$$;

-- 19. resolve_child_contact — kaynak: 20260808150000_merkez_rpc_operasyon.sql:671.
--     child_contacts Katman B'dir, lokasyon child_id → children.location_id
--     türetilir.
create or replace function public.resolve_child_contact(
  p_org uuid,
  p_contact uuid,
  p_approve boolean,
  p_note text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_contact child_contacts%rowtype;
  v_note text := trim(coalesce(p_note, ''));
  v_new_status text;
begin
  -- KAPI 1: Rol — yalnız owner/admin (teacher DAHİL başka rol resolve
  -- edemez — brief AYNEN "resolve_child_contact owner/admin").
  if not public.role_can(v_role, 'contacts.approve') then
    raise exception 'yetkisiz';
  end if;

  -- KAPI 2: Abonelik (TASARIM KARARI 2 — resolve dahil tüm yazmalarda ÜÇ KAPI).
  if not exists (
    select 1 from subscriptions s
    where s.organization_id = p_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- KAPI 3: Girdi — FOR UPDATE ile satır kilidi (resolve_kvkk_request/
  -- resolve_absence_notice emsali: kilit olmadan iki eşzamanlı resolve
  -- çağrısı aynı 'pending' satırı görüp ikisi de status kontrolünü geçebilir).
  select * into v_contact from child_contacts
   where id = p_contact and organization_id = p_org
   for update;
  if not found then
    raise exception 'gecersiz_girdi';
  end if;

  -- Durum-makinesi: yalnız 'pending' işlenebilir.
  if v_contact.status <> 'pending' then
    raise exception 'gecersiz_durum';
  end if;

  -- G20 Faz 3b (U-C) — lokasyon kapısı: child_contacts Katman B'dir, lokasyon
  -- children.location_id'den türetilir.
  if not exists (
    select 1 from children where id = v_contact.child_id
      and location_id in (select public.current_location_ids(p_org))
  ) then
    raise exception 'yetkisiz';
  end if;

  -- REDDE not ZORUNLU (resolve_absence_notice İLE AYNI ilke — onayda not
  -- opsiyonel, redde not zorunlu).
  if not p_approve and v_note = '' then
    raise exception 'gecersiz_girdi';
  end if;

  v_new_status := case when p_approve then 'approved' else 'rejected' end;

  update child_contacts
     set status = v_new_status,
         resolution_note = nullif(v_note, ''),
         resolved_by = auth.uid(),
         resolved_at = now()
   where id = p_contact and organization_id = p_org;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'contact.resolved', 'child_contact', v_contact.child_id,
          jsonb_build_object('contact_id', p_contact, 'status', v_new_status,
                              'resolution_note', nullif(v_note, '')));
end;
$$;

-- 20. update_child_contact — kaynak: 20260808150000_merkez_rpc_operasyon.sql:739.
create or replace function public.update_child_contact(
  p_org uuid,
  p_contact uuid,
  p_name text,
  p_relationship text,
  p_phone text,
  p_can_pickup boolean
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_contact child_contacts%rowtype;
  v_name text := trim(coalesce(p_name, ''));
  v_relationship text := trim(coalesce(p_relationship, ''));
  v_phone text := trim(coalesce(p_phone, ''));
begin
  if not public.role_can(v_role, 'contacts.approve') then
    raise exception 'yetkisiz';
  end if;

  if not exists (
    select 1 from subscriptions s
    where s.organization_id = p_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  if v_name = '' or length(v_name) > 120 then
    raise exception 'gecersiz_girdi';
  end if;
  if v_relationship = '' or length(v_relationship) > 60 then
    raise exception 'gecersiz_girdi';
  end if;
  if v_phone !~ '^\+?[0-9 ]{10,17}$' then
    raise exception 'gecersiz_girdi';
  end if;
  if p_can_pickup is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- FOR UPDATE: satır kilidi (resolve_child_contact İLE AYNI okuma-değiştirme
  -- güvence deseni).
  select * into v_contact from child_contacts
   where id = p_contact and organization_id = p_org
   for update;
  if not found then
    raise exception 'gecersiz_girdi';
  end if;

  -- YALNIZ approved üstünde (brief AYNEN) — pending/rejected kayıt
  -- düzenlenemez (önce resolve edilmeli).
  if v_contact.status <> 'approved' then
    raise exception 'gecersiz_durum';
  end if;

  -- G20 Faz 3b (U-C) — lokasyon kapısı: child_contacts Katman B'dir, lokasyon
  -- children.location_id'den türetilir.
  if not exists (
    select 1 from children where id = v_contact.child_id
      and location_id in (select public.current_location_ids(p_org))
  ) then
    raise exception 'yetkisiz';
  end if;

  update child_contacts
     set name = v_name,
         relationship = v_relationship,
         phone = v_phone,
         can_pickup = p_can_pickup
   where id = p_contact and organization_id = p_org;

  -- Audit (FİX TURU 1): teslim yetkisi (can_pickup) sessizce değişemez —
  -- diff YALNIZ contact_id + can_pickup (YENİ değer) taşır; ad/telefon/
  -- yakınlık İÇERİK olarak audit'e YAZILMAZ (health_profile.updated İLE AYNI
  -- veri-minimizasyonu ilkesi); entity_id = v_contact.child_id (contact.
  -- requested/resolved İLE AYNI kalıp).
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'contact.updated', 'child_contact', v_contact.child_id,
          jsonb_build_object('contact_id', p_contact, 'can_pickup', p_can_pickup));
end;
$$;

-- 21. delete_child_contact — kaynak: 20260808150000_merkez_rpc_operasyon.sql:816.
create or replace function public.delete_child_contact(
  p_org uuid,
  p_contact uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_contact child_contacts%rowtype;
begin
  if not public.role_can(v_role, 'contacts.approve') then
    raise exception 'yetkisiz';
  end if;

  if not exists (
    select 1 from subscriptions s
    where s.organization_id = p_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  select * into v_contact from child_contacts
   where id = p_contact and organization_id = p_org
   for update;
  if not found then
    raise exception 'gecersiz_girdi';
  end if;

  if v_contact.status <> 'approved' then
    raise exception 'gecersiz_durum';
  end if;

  -- G20 Faz 3b (U-C) — lokasyon kapısı: child_contacts Katman B'dir, lokasyon
  -- children.location_id'den türetilir.
  if not exists (
    select 1 from children where id = v_contact.child_id
      and location_id in (select public.current_location_ids(p_org))
  ) then
    raise exception 'yetkisiz';
  end if;

  delete from child_contacts where id = p_contact and organization_id = p_org;

  -- Audit (FİX TURU 1): onaylı kayıt hard-delete edilse bile iz kalır — diff
  -- YALNIZ contact_id + can_pickup (silinmeden ÖNCEKİ değer) taşır; ad/
  -- telefon/yakınlık YİNE HARİÇ (veri-minimizasyonu ilkesi AYNEN).
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'contact.deleted', 'child_contact', v_contact.child_id,
          jsonb_build_object('contact_id', p_contact, 'can_pickup', v_contact.can_pickup));
end;
$$;

-- 22. create_staff_leave — kaynak: 20260808150000_merkez_rpc_operasyon.sql:1004.
--     Türetme: staff_members.location_id (rowtype v_staff zaten okunuyor).
create or replace function public.create_staff_leave(
  p_org uuid,
  p_staff uuid,
  p_type text,
  p_from date,
  p_to date,
  p_note text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_note text := trim(coalesce(p_note, ''));
  v_staff staff_members%rowtype;
  v_leave_id uuid;
begin
  -- ÜÇ KAPI 1: Rol — owner/admin/teacher DIŞINDAKİ hiçbir rol (parent DAHİL)
  -- bu kapıdan geçemez.
  if not public.role_can(v_role, 'org.staff') then
    raise exception 'yetkisiz';
  end if;

  -- ÜÇ KAPI 2: Abonelik — send_message/save_health_profile'daki abonelik_yok
  -- bloğunun BİREBİR aynısı.
  if not exists (
    select 1 from subscriptions s
    where s.organization_id = p_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- ÜÇ KAPI 3: Girdi — izinTalepSchema (@shared/leave) sınırlarının SQL
  -- seviyesi aynası (tablo CHECK'leriyle BİREBİR — savunma derinliği).
  if p_type is null or p_type not in ('yillik', 'hastalik', 'mazeret', 'ucretsiz') then
    raise exception 'gecersiz_girdi';
  end if;
  if p_from is null or p_to is null or p_to < p_from then
    raise exception 'gecersiz_girdi';
  end if;
  if length(v_note) > 500 then
    raise exception 'gecersiz_girdi';
  end if;

  -- Guard: staff aktif + org'a ait (send_message/save_health_profile'daki
  -- org-korelasyon deseni AYNEN — pasif/arşivlenmiş personel için de yeni bir
  -- izin talebi açılamaz).
  select * into v_staff from staff_members
   where id = p_staff and organization_id = p_org and active = true;
  if not found then
    raise exception 'yetkisiz';
  end if;

  -- Rol-özel daraltma (TASARIM KARARI 3): teacher yalnız KENDİ köprülü
  -- kaydı için talep açabilir — köprü yoksa (hesapsız personel) veya başka
  -- bir personel için denerse yetkisiz. owner/admin bu daraltmadan MUAF.
  if v_role = 'teacher' and (v_staff.user_id is null or v_staff.user_id <> auth.uid()) then
    raise exception 'yetkisiz';
  end if;

  -- G20 Faz 3b (U-C) — lokasyon kapısı: staff_members.location_id (rowtype
  -- zaten okundu).
  if v_staff.location_id not in (select public.current_location_ids(p_org)) then
    raise exception 'yetkisiz';
  end if;

  insert into staff_leaves (
    organization_id, staff_id, type, start_date, end_date, note, status, requested_by
  ) values (
    p_org, p_staff, p_type, p_from, p_to, nullif(v_note, ''), 'pending', auth.uid()
  )
  returning id into v_leave_id;

  -- Audit (TASARIM KARARI 5): NOT (serbest metin, BEYAN) SIZMAZ — yalnız
  -- staff_id+type+tarihler.
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'staff_leave.created', 'staff_leave', v_leave_id,
          jsonb_build_object('staff_id', p_staff, 'type', p_type,
                              'start_date', p_from, 'end_date', p_to));

  return v_leave_id;
end;
$$;

-- 23. resolve_staff_leave — kaynak: 20260808150000_merkez_rpc_operasyon.sql:1084.
--     Türetme: staff_leaves.staff_id → staff_members.location_id.
create or replace function public.resolve_staff_leave(
  p_org uuid,
  p_leave uuid,
  p_approve boolean,
  p_note text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_leave staff_leaves%rowtype;
  v_note text := trim(coalesce(p_note, ''));
  v_new_status text;
begin
  -- KAPI 1: Rol — yalnız owner/admin (teacher DAHİL başka rol resolve
  -- edemez — kendi talebi olsa bile, resolve_child_contact kalıbı AYNEN).
  if not public.role_can(v_role, 'leave.manage') then
    raise exception 'yetkisiz';
  end if;

  -- KAPI 2: Abonelik (TASARIM KARARI 4 — resolve dahil tüm yazmalarda ÜÇ KAPI).
  if not exists (
    select 1 from subscriptions s
    where s.organization_id = p_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- KAPI 3: Girdi — FOR UPDATE ile satır kilidi (resolve_child_contact/
  -- resolve_absence_notice emsali: kilit olmadan iki eşzamanlı resolve
  -- çağrısı aynı 'pending' satırı görüp ikisi de status kontrolünü geçebilir).
  select * into v_leave from staff_leaves
   where id = p_leave and organization_id = p_org
   for update;
  if not found then
    raise exception 'gecersiz_girdi';
  end if;

  -- Durum-makinesi: yalnız 'pending' işlenebilir.
  if v_leave.status <> 'pending' then
    raise exception 'gecersiz_durum';
  end if;

  -- G20 Faz 3b (U-C) — lokasyon kapısı: staff_leaves Katman B'dir, lokasyon
  -- staff_id üzerinden staff_members.location_id'den türetilir.
  if not exists (
    select 1 from staff_members where id = v_leave.staff_id
      and location_id in (select public.current_location_ids(p_org))
  ) then
    raise exception 'yetkisiz';
  end if;

  -- REDDE not ZORUNLU (resolve_child_contact/resolve_absence_notice İLE AYNI
  -- ilke — onayda not opsiyonel, redde not zorunlu).
  if not p_approve and v_note = '' then
    raise exception 'gecersiz_girdi';
  end if;

  v_new_status := case when p_approve then 'approved' else 'rejected' end;

  -- Çekirdek alanlar (staff_id/type/start_date/end_date) DEĞİŞMEZ — yalnız
  -- durum-makinesi alanları güncellenir.
  update staff_leaves
     set status = v_new_status,
         resolution_note = nullif(v_note, ''),
         resolved_by = auth.uid(),
         resolved_at = now()
   where id = p_leave and organization_id = p_org;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'staff_leave.resolved', 'staff_leave', p_leave,
          jsonb_build_object('status', v_new_status, 'resolution_note', nullif(v_note, ''),
                              'staff_id', v_leave.staff_id));
end;
$$;
