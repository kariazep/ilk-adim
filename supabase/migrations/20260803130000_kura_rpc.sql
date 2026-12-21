-- Aşama 12 Görev 6 — kuranın kalbi: lottery_lock_draw(p jsonb) returns jsonb.
-- Kaynak: teknik-mimari.md §7.2b ("drawn — kilitle ve çek TEK atomik adım" +
-- "Çekiliş algoritması") ve §6.4 (ÜÇ KAPI), Aşama 12 Görev 6 brief'i (kontrolör
-- mühürleri #1-7 — AŞAĞIDA VERBATİM). Bu mühürler DEĞİŞMEZ SÖZLEŞMEDİR: istemci
-- doğrulayıcı (/dogrula/:kod sayfası, Görev 9/12) AYNI formülleri BAĞIMSIZ
-- yeniden üretecek — burada TANIMLANAN biçimlerden TEK BİR karakter sapma
-- doğrulamayı kırar.
--
-- ════════════════════════════════════════════════════════════════════
-- KONTROLÖR MÜHÜRLERİ (kanonik biçimler — değişmez):
--
-- 1. Havuz kanonik sırası: dönemin uygun başvuruları (status='pending',
--    deleted_at is null) id::text ASC sıralanır.
-- 2. payload (snapshot jsonb): bu sırayla nesne dizisi:
--    {id, first_name, last_name, birth_date, priority_flags} (başka alan YOK).
--    (jsonb anahtar SIRASI Postgres'te garanti EDİLMEZ — bu önemsiz, çünkü
--    payload_hash jsonb'nin kendisinden DEĞİL, aşağıdaki ayrı kanonik METİN
--    biçiminden hesaplanır; tüketiciler alana isimle erişir.)
-- 3. payload_hash: satır-per-başvuru kanonik metin üzerinden sha256 HEX: her
--    satır `id|first_name|last_name|YYYY-MM-DD|k1=true,k2=false` (flag
--    anahtarları alfabetik; boş flags → boş segment), satırlar `\n` ile
--    birleşir (sonda \n YOK). digest(metin,'sha256') → encode(...,'hex').
-- 4. Katmanlama: criteria.tiers = string[][]. Sırayla: bir başvuru, TÜM
--    anahtarları priority_flags'ta true olan İLK katmana girer; [] (boş dizi)
--    katmanı "kalan herkes" demektir; hiçbir katmana girmeyen başvurular (boş
--    katman tanımlı değilse) örtük SON katmanı oluşturur. Her katman KENDİ
--    kanonik id-ASC sırasıyla ayrı lottery_shuffle(tier_ids, seed) çağrısıyla
--    karıştırılır (sayaç katman başına sıfırdan — Görev 5 fonksiyonunun doğal
--    davranışı, her çağrı kendi v_counter:=0 ile başlar).
-- 5. Sıralama/kova: katman çıktıları sırayla birleşir → global sıra; ilk
--    `quota` → placed (applications.status='placed'), sonraki `reserve_count`
--    → reserve (applications.status='waitlisted'), kalanlar →
--    applications.status='waitlisted' ama lottery_results'a reserve kovasıyla
--    GİRMEZ (rank'siz kalan = sonuç satırı YOK; yalnız ilk quota+reserve_count
--    kadar lottery_results satırı yazılır, rank 1..N sürekli).
-- 6. result_hash: `rank|application_id|outcome` satırları rank ASC, `\n`
--    birleşim, sha256 hex.
-- 7. seed/verify: v_seed:=gen_random_bytes(32); seed_hash:=encode(digest(
--    v_seed,'sha256'),'hex'); seed kolonuna encode(v_seed,'hex') yazılır
--    (text). verify_code:=encode(gen_random_bytes(8),'hex') (16 hex hane) —
--    unique_violation'da yeniden üret (max 5 deneme).
-- ════════════════════════════════════════════════════════════════════
--
-- Ek tasarım kararları (bu göreve özgü, mühürlerin dışında ama tutarlı):
--
-- - entity_type='lottery' (TEKİL) seçildi — brief "entity lotteries" derken
--   tablo adını değil kavramı kastediyor; codebase kuralı HER YERDE tekil
--   ('fee_plan','invoice','child' — bkz. 20260801100000_fee_rpc.sql,
--   20260730100000_children.sql). Tablo adı çoğul (lotteries) ama entity_type
--   AYRI bir sözlük, tekil disiplinini bozmuyoruz.
-- - Kapı 2 (abonelik_yok) `select ... into v_features ... if not found` YERİNE
--   sade `if not exists(...)` kullanıldı — bu YENİ bir fonksiyon (fee_rpc'nin
--   "create or replace, gövde aynı kalsın" kısıtı burada YOK), v_features
--   zaten Kapı 3'te effective_feature() ile okunduğundan (plans.features
--   DEĞİL) ayrı bir kullanılmayan değişkene gerek yok.
-- - Havuz sorgusu `for update` ile kilitli bir CTE üzerinden okunur (record_
--   payment/cancel_invoice'ın TEK SATIR FOR UPDATE deseninin ÇOK SATIRLI
--   yansıması): advisory lock yalnız AYNI (org,lottery) çiftindeki eşzamanlı
--   İKİNCİ çekim çağrısını engeller, başka bir yol (ör. başvuru düzenleme
--   RPC'si — bu görevin kapsamı dışında) aynı başvuru satırlarını eşzamanlı
--   değiştirebilir; FOR UPDATE bu satırları transaction sonuna kadar kilitler
--   — kilitli havuzun "itiraz kanıtı" vaadi (§7.2b) başvuru satırlarının
--   commit anında GERÇEKTEN donduğunu garanti eder.
-- - criteria.tiers biçimi bozuksa (jsonb array değilse/eleman array değilse)
--   HATA FIRLATILMAZ — o katman boş-anahtar (yani "kalan herkes") gibi
--   davranır. Bu RPC criteria'yı YAZMAZ (başka bir görevin/ekranın işi);
--   burada aşırı katı doğrulama "kilitle ve çek" töreninin ortasında sebepsiz
--   bir 500'e yol açardı. (criteria'nın kendisi bu RPC'nin p parametresinden
--   GELMEZ — lotteries satırından okunur, zaten kayıtlı veri.)
-- - `set search_path = public, extensions` — fee_rpc/effective_feature
--   emsalinden SAPMA: bu okulda pgcrypto (`digest`/`gen_random_bytes`)
--   `extensions` şemasında kurulu (Supabase'in standart yerleşimi, `public`
--   DEĞİL — canlı doğrulandı: `select extname,nspname from pg_extension`).
--   `public`'e sabitlemek `digest()` çağrılarını "function does not exist"
--   ile kırar (canlı denemede YAKALANDI); `extensions` eklenmesi hem bu
--   fonksiyonun KENDİ digest/gen_random_bytes çağrılarını hem de İÇERİDEN
--   çağırdığı `lottery_shuffle`'ın (kendi `set search_path`i YOK, çağıranın
--   GUC'unu miras alır) digest çağrısını çözer. `extensions` şeması yalnız
--   admin tarafından yazılabilir (Supabase platformu) — arama yolunu
--   genişletmek enjeksiyon yüzeyi AÇMAZ.
-- - Idempotency-Key (§8.10 "zorunlu liste") bu RPC'nin GÖVDESİNDE YOK —
--   idempotency_keys tablosuyla sarmalama İnce EF katmanının işi (§7.2b
--   "İnce EF → lottery_lock_draw RPC"); bu görev yalnız RPC'yi kapsıyor
--   (brief'in 13 adımlık sözleşmesinde idempotency adımı YOK). EF o katmanı
--   sonraki bir görevde ekleyecek.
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
-- Yetkiler: authenticated + service_role EXECUTE alır (fee RPC emsali —
-- RPC client'tan doğrudan PostgREST ile çağrılır, İÇİNDEKİ üç kapı korur).
-- ════════════════════════════════════════════════════════════════════

revoke execute on function public.lottery_lock_draw(jsonb) from public;
grant execute on function public.lottery_lock_draw(jsonb) to authenticated, service_role;
