-- G03 Faz 1 Görev 5 — RPC merkezileştirme B: kura (lottery) RPC'lerinin
-- literal rol-listesi ('owner','admin') kapıları public.role_can() çağrısına
-- taşınır. Fonksiyon gövdeleri kaynaktan AYNEN kopyalandı — YALNIZ kapı
-- satırı (R2 kalıbı) değişti. İmzalar DEĞİŞMEDİ; `create or replace` mevcut
-- grant'ları SIFIRLAMAZ, bu yüzden grant/revoke blokları burada
-- TEKRARLANMADI (Görev 4 emsaliyle AYNI gerekçe).
--
-- SAPMA NOTU (brief Step 1 — "daha geç override varsa ONU temel al"):
-- approve_lottery ve enroll_application için brief'in işaret ettiği
-- 20260803140000_kura_islem_rpc.sql (:575, :678) CANLI tanım DEĞİL —
-- 20260804150000_borc_turu.sql bu ikisini SONRADAN override ediyor
-- (approve_lottery: minutes_url `..` reddi eklendi; enroll_application:
-- çocuk-limiti advisory lock eklendi). `grep -rn "function public.<ad>"
-- supabase/migrations/` ile doğrulandı — borc_turu.sql'den SONRA bu iki
-- fonksiyonu override eden başka bir migration YOK. Bu yüzden bu migration'da
-- temel alınan kaynaklar: lottery_lock_draw/save_application/save_lottery
-- kura_rpc.sql / kura_islem_rpc.sql'den, approve_lottery/enroll_application
-- İSE borc_turu.sql'deki (SON/canlı) tanımlarından — beşi de kopyalanırken
-- YALNIZ kapı satırı değişti, borc_turu.sql'in eklediği advisory-lock/
-- path-traversal-reddi mantığı AYNEN KORUNDU.
--
-- GERİ ALMA: her fonksiyon için önceki tanım aşağıdaki kaynak dosya/satırdaki
-- gövdedir — oradan `create or replace function` ile AYNEN geri yüklenir:
--   lottery_lock_draw   ← 20260803130000_kura_rpc.sql:88-432 (:160 kapı)
--   save_application    ← 20260803140000_kura_islem_rpc.sql:82-317 (:119 kapı)
--   save_lottery        ← 20260803140000_kura_islem_rpc.sql:346-534 (:380 kapı)
--   approve_lottery     ← 20260804150000_borc_turu.sql:437-528 (SON tanım; :461 kapı)
--   enroll_application  ← 20260804150000_borc_turu.sql:276-420 (SON tanım; :303 kapı)
-- Örnek (lottery_lock_draw):
--   if coalesce(public.current_role(v_org), '') not in ('owner','admin') then
--     raise exception 'yetkisiz';
--   end if;

-- ════════════════════════════════════════════════════════════════════
-- 20260803130000_kura_rpc.sql — lottery_lock_draw (override edilmedi —
-- burası SON/canlı tanımı).
-- ════════════════════════════════════════════════════════════════════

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

  -- ── Kapı 3: ozellik_yok (org-özel override'ı hesaba katan tek kaynak) ──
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

  -- ── Aynı (org,lottery) çiftine eşzamanlı ikinci kilitle-çek çağrısını
  --    beklemeye al (§7.2b) — ikinci bağlantı burada BİRİNCİ commit/rollback
  --    edene dek bloke olur, sonra aşağıdaki status kontrolünde kura_kilitli
  --    ile reddedilir (ikiz-bağlantı canlı deneyi: task-6-report.md).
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

-- ════════════════════════════════════════════════════════════════════
-- 20260803140000_kura_islem_rpc.sql — save_application/save_lottery
-- (override edilmedi — burası SON/canlı tanımları; approve_lottery ve
-- enroll_application İSE bu dosyada DEĞİL, borc_turu.sql'de override
-- edilmiş — aşağıda ayrı bölümde, SAPMA NOTU'na bkz.).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.save_application(p jsonb)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_action text;
  v_application_id uuid;
  v_application applications%rowtype;
  v_is_create boolean;
  v_today date := (now() at time zone 'Europe/Istanbul')::date;

  v_period text;
  v_first text;
  v_last text;
  v_birth_date_text text;
  v_birth_date date;
  v_gender text;
  v_guardian_name text;
  v_guardian_phone text;
  v_guardian_email text;
  v_priority_flags jsonb;
  v_note text;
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
  v_action := coalesce(nullif(trim(coalesce(p->>'action', '')), ''), 'save');
  if v_action not in ('save','withdraw') then
    raise exception 'gecersiz_girdi';
  end if;

  begin
    v_application_id := nullif(p->>'application_id', '')::uuid;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  v_is_create := v_application_id is null;

  -- ══════════════════════════════════════════════════════════════════
  -- withdraw
  -- ══════════════════════════════════════════════════════════════════
  if v_action = 'withdraw' then
    if v_application_id is null then
      raise exception 'gecersiz_girdi';
    end if;

    select * into v_application from applications
    where id = v_application_id and organization_id = v_org
    for update;

    if not found then
      raise exception 'basvuru_bulunamadi';
    end if;

    if exists (
      select 1 from lotteries
      where organization_id = v_org and period = v_application.period and status in ('drawn','approved')
    ) then
      raise exception 'kura_kilitli';
    end if;

    if v_application.status <> 'pending' then
      raise exception 'gecersiz_durum';
    end if;

    update applications set status = 'withdrawn' where id = v_application_id;

    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
    values (v_org, auth.uid(), 'application.updated', 'application', v_application_id,
            jsonb_build_object('action', 'withdraw'));

    return v_application_id;
  end if;

  -- ══════════════════════════════════════════════════════════════════
  -- save (create / update) — action='save'
  -- ══════════════════════════════════════════════════════════════════
  if not v_is_create then
    select * into v_application from applications
    where id = v_application_id and organization_id = v_org
    for update;

    if not found then
      raise exception 'basvuru_bulunamadi';
    end if;

    if exists (
      select 1 from lotteries
      where organization_id = v_org and period = v_application.period and status in ('drawn','approved')
    ) then
      raise exception 'kura_kilitli';
    end if;

    if v_application.status <> 'pending' then
      raise exception 'gecersiz_durum';
    end if;
  end if;

  v_period := p->>'period';
  if v_period is null or v_period !~ '^\d{4}-\d{4}$' then
    raise exception 'gecersiz_girdi';
  end if;
  if (substring(v_period from 6 for 4))::int <> (substring(v_period from 1 for 4))::int + 1 then
    raise exception 'gecersiz_girdi';
  end if;

  if v_is_create then
    -- CREATE'te de kura kilidi: dönemin lottery'si zaten drawn/approved ise
    -- yeni başvuru eklenemez (§7.2b AYNEN).
    if exists (
      select 1 from lotteries
      where organization_id = v_org and period = v_period and status in ('drawn','approved')
    ) then
      raise exception 'kura_kilitli';
    end if;
  else
    -- period DEĞİŞTİRİLEMEZ — kura bağı (lottery_results.application_id →
    -- applications.period) sonradan tutarsız hale gelmesin.
    if v_period <> v_application.period then
      raise exception 'gecersiz_girdi';
    end if;
  end if;

  v_first := trim(coalesce(p->>'child_first_name', ''));
  v_last := trim(coalesce(p->>'child_last_name', ''));
  if v_first = '' or length(v_first) > 80 or v_last = '' or length(v_last) > 80 then
    raise exception 'gecersiz_girdi';
  end if;

  v_birth_date_text := p->>'birth_date';
  begin
    v_birth_date := v_birth_date_text::date;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;
  if v_birth_date is null then
    raise exception 'gecersiz_girdi';
  end if;
  if v_birth_date > v_today or v_birth_date <= (v_today - interval '10 years')::date then
    raise exception 'gecersiz_girdi';
  end if;

  v_gender := nullif(trim(coalesce(p->>'gender', '')), '');
  if v_gender is not null and v_gender not in ('female','male','unspecified') then
    raise exception 'gecersiz_girdi';
  end if;

  v_guardian_name := trim(coalesce(p->>'guardian_name', ''));
  if v_guardian_name = '' or length(v_guardian_name) > 120 then
    raise exception 'gecersiz_girdi';
  end if;

  v_guardian_phone := trim(coalesce(p->>'guardian_phone', ''));
  if length(v_guardian_phone) < 5 or length(v_guardian_phone) > 20 then
    raise exception 'gecersiz_girdi';
  end if;

  v_guardian_email := nullif(trim(coalesce(p->>'guardian_email', '')), '');
  if v_guardian_email is not null and v_guardian_email !~ '^[^@\s]+@[^@\s]+$' then
    raise exception 'gecersiz_girdi';
  end if;

  v_priority_flags := coalesce(p->'priority_flags', '{}'::jsonb);
  if jsonb_typeof(v_priority_flags) is distinct from 'object' then
    raise exception 'gecersiz_girdi';
  end if;

  v_note := nullif(trim(coalesce(p->>'note', '')), '');
  if v_note is not null and length(v_note) > 500 then
    raise exception 'gecersiz_girdi';
  end if;

  if v_is_create then
    insert into applications (
      organization_id, period, child_first_name, child_last_name, birth_date, gender,
      guardian_name, guardian_phone, guardian_email, priority_flags, note, status
    ) values (
      v_org, v_period, v_first, v_last, v_birth_date, v_gender,
      v_guardian_name, v_guardian_phone, v_guardian_email, v_priority_flags, v_note, 'pending'
    )
    returning id into v_application_id;

    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
    values (v_org, auth.uid(), 'application.created', 'application', v_application_id,
            jsonb_build_object('child_first_name', v_first, 'child_last_name', v_last, 'period', v_period));
  else
    update applications set
      child_first_name = v_first,
      child_last_name = v_last,
      birth_date = v_birth_date,
      gender = v_gender,
      guardian_name = v_guardian_name,
      guardian_phone = v_guardian_phone,
      guardian_email = v_guardian_email,
      priority_flags = v_priority_flags,
      note = v_note
    where id = v_application_id;

    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
    values (v_org, auth.uid(), 'application.updated', 'application', v_application_id,
            jsonb_build_object('child_first_name', v_first, 'child_last_name', v_last));
  end if;

  return v_application_id;
end;
$$;

create or replace function public.save_lottery(p jsonb)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_lottery_id uuid;
  v_lottery lotteries%rowtype;
  v_is_create boolean;

  v_title text;
  v_period text;
  v_quota int;
  v_reserve_count int;
  v_criteria jsonb;
  v_tiers jsonb;
  v_tier jsonb;
  v_tier_index int;
  v_key_elem jsonb;
  v_tier_key text;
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
    v_lottery_id := nullif(p->>'lottery_id', '')::uuid;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  v_is_create := v_lottery_id is null;

  v_title := trim(coalesce(p->>'title', ''));
  if v_title = '' or length(v_title) > 120 then
    raise exception 'gecersiz_girdi';
  end if;

  v_period := p->>'period';
  if v_period is null or v_period !~ '^\d{4}-\d{4}$' then
    raise exception 'gecersiz_girdi';
  end if;
  if (substring(v_period from 6 for 4))::int <> (substring(v_period from 1 for 4))::int + 1 then
    raise exception 'gecersiz_girdi';
  end if;

  begin
    v_quota := (p->>'quota')::int;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;
  if v_quota is null or v_quota < 1 or v_quota > 500 then
    raise exception 'gecersiz_girdi';
  end if;

  begin
    v_reserve_count := (p->>'reserve_count')::int;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;
  if v_reserve_count is null or v_reserve_count < 0 or v_reserve_count > 500 then
    raise exception 'gecersiz_girdi';
  end if;

  v_criteria := coalesce(p->'criteria', '{}'::jsonb);
  if jsonb_typeof(v_criteria) is distinct from 'object' then
    raise exception 'gecersiz_girdi';
  end if;

  if v_criteria ? 'tiers' then
    v_tiers := v_criteria -> 'tiers';
    if jsonb_typeof(v_tiers) is distinct from 'array' or jsonb_array_length(v_tiers) > 5 then
      raise exception 'gecersiz_girdi';
    end if;

    for v_tier_index in 0 .. jsonb_array_length(v_tiers) - 1 loop
      v_tier := v_tiers -> v_tier_index;
      if jsonb_typeof(v_tier) is distinct from 'array' then
        raise exception 'gecersiz_girdi';
      end if;

      for v_key_elem in select * from jsonb_array_elements(v_tier) loop
        if jsonb_typeof(v_key_elem) is distinct from 'string' then
          raise exception 'gecersiz_girdi';
        end if;
        v_tier_key := v_key_elem #>> '{}';
        if v_tier_key is null or length(v_tier_key) = 0 or length(v_tier_key) > 40 then
          raise exception 'gecersiz_girdi';
        end if;
      end loop;
    end loop;
  end if;

  -- ── CREATE / UPDATE ──────────────────────────────────────────────────
  if v_is_create then
    -- İş kuralı (Final düzeltme turu — Aşama 12 dal-geneli inceleme F1,
    -- teknik-mimari.md §7.2b + §19 2026-08-03): aynı (org,period) için
    -- status draft/drawn/approved başka bir kura VARSA reddedilir — dönem
    -- başına TEK aktif/onaylı kura. Önceki "approved engellemez, tarihçe"
    -- kuralı KALDIRILDI: approved dönemde save_application zaten
    -- kura_kilitli fırlatıyor ve hiçbir yol başvuruyu pending'e
    -- döndürmüyor — bu yüzden ikinci bir draft HER ZAMAN havuz_bos'la
    -- ölü uca giderdi (canlı kanıtlandı). "İkinci tur/tarihçe" yeteneği
    -- v-sonrasına ERTELENDİ.
    if exists (
      select 1 from lotteries
      where organization_id = v_org and period = v_period and status in ('draft','drawn','approved')
    ) then
      raise exception 'donem_kurasi_var';
    end if;

    begin
      insert into lotteries (organization_id, period, title, quota, reserve_count, criteria, status, created_by)
      values (v_org, v_period, v_title, v_quota, v_reserve_count, v_criteria, 'draft', auth.uid())
      returning id into v_lottery_id;
    exception when unique_violation then
      -- TOCTOU sigortası: yukarıdaki exists() ön-kontrolüyle INSERT arasında
      -- eşzamanlı ikinci bir create aynı (org,period) için araya girmiş olabilir
      -- (kısmi unique index #0 gerçek sigorta — generate_invoices deseni AYNEN).
      raise exception 'donem_kurasi_var';
    end;

    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
    values (v_org, auth.uid(), 'lottery.created', 'lottery', v_lottery_id,
            jsonb_build_object('title', v_title, 'period', v_period, 'quota', v_quota, 'reserve_count', v_reserve_count));
  else
    select * into v_lottery from lotteries
    where id = v_lottery_id and organization_id = v_org
    for update;

    if not found then
      raise exception 'kura_bulunamadi';
    end if;

    if v_lottery.status <> 'draft' then
      raise exception 'kura_kilitli';
    end if;

    begin
      update lotteries set
        title = v_title,
        period = v_period,
        quota = v_quota,
        reserve_count = v_reserve_count,
        criteria = v_criteria
      where id = v_lottery_id;
    exception when unique_violation then
      -- Aynı sigorta UPDATE yolunda da geçerli: period değişikliği başka bir
      -- draft/drawn kurayla çakışırsa (aynı örtük kural, "create sırasında"
      -- ifadesinin ötesinde DB seviyesinde de korunur — Türkçe literal
      -- tutarlılığı için burada da yakalanır, ham unique_violation SIZMAZ).
      raise exception 'donem_kurasi_var';
    end;

    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
    values (v_org, auth.uid(), 'lottery.updated', 'lottery', v_lottery_id,
            jsonb_build_object('title', v_title, 'period', v_period, 'quota', v_quota, 'reserve_count', v_reserve_count));
  end if;

  return v_lottery_id;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- 20260804150000_borc_turu.sql — approve_lottery/enroll_application'ın
-- SON/canlı tanımı (20260803140000_kura_islem_rpc.sql'deki ilk tanımlarını
-- override eder, bkz. SAPMA NOTU yukarıda). borc_turu.sql'in eklediği
-- davranış (approve_lottery: minutes_url `..` reddi; enroll_application:
-- çocuk-limiti advisory lock) AYNEN korunur — bu migration'da YALNIZ kapı
-- satırı değişti.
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
