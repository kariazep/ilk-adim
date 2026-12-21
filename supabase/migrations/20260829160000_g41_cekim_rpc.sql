-- G41 Görev 9 (docs/superpowers/specs/2026-08-27-kura-v2-design.md §3, §4.1,
-- §4.6, §4.7, §5.0, §5.4) — TÖREN RPC'si `lottery_draw` + eski v1 çekiliş
-- yolunun (`lottery_lock_draw`) SÖKÜMÜ.
--
-- `lottery_draw(p)` — service_role-ONLY (EF `manage-lottery` `draw` aksiyonu
-- çağırır, Görev 11); p = {actor_id, organization_id, lottery_id,
-- beacon_signature?, relays?, salon_entropy?, salon_entropy_method?}. Adımlar
-- §5.4 1-10 AYNEN: aktör kapıları (g41_actor_role/g41_actor_location_ids —
-- Görev 8'in yardımcıları, service_role bağlamında auth.uid() YOKTUR) →
-- advisory lock → status kapıları → saat kapısı → beacon/salon dalları →
-- mix_seed (§5.0 HAM bayt) → snapshot payload + secrets → `lottery_engine`
-- çağrısı (motora DOKUNULMAZ — Görev 4/5 GÖVDESİ değişmez) → sonuç yazımı →
-- reveal → olaylar → audit.
--
-- KONTROLÖR EK KARARLARI (görev kartı, bağlayıcı — kod içinde işaretli):
--   (a) Task6-B1 devri (`v_requests_by_no` jsonb_agg sırası) — DOĞRULANDI:
--       vektör pgTAP 97_g41_motor.sql BÖLÜM M (assert 108, "V7-16") VE
--       apps/web/tests/shared/lottery-engine.test.ts (describe "çok-talepli
--       aday sıra vektörü (V7-16, pgTAP BÖLÜM M)") İKİSİNDE DE bugünkü
--       `jsonb_agg(req)` (açık `order by` YOK) davranışını PİNLİYOR — motor
--       migration'larına (20260829120000/130000) DOKUNULMADI, PİNLİ,
--       DEĞİŞİKLİK YOK (rapora aynen taşınır).
--   (b) Olay seq: `lottery_lock` 1-2 yazdı (locked, beacon_pinned); draw
--       `coalesce(max(seq),0)+1`den devam eder (unique(lottery_id,seq)).
--   (c) Grant: YALNIZ service_role — `revoke execute ... from public, anon,
--       authenticated` üçlüsü + `grant execute ... to service_role`
--       (lottery_set_stage'in AYNI kalıbı, 20260829150000:1680-1683) — ayrı
--       bir "revoke from service_role" adımı YOK (istenen grantee zaten
--       service_role; Supabase'in service_role'e verdiği varsayılan EXECUTE
--       BURADA doğru taraf, Görev 8'in `lottery_lock` vb. dörtlü revokesüyle
--       KARIŞTIRILMAZ — o RPC'ler authenticated-only, service_role'ü BİLİNÇLİ
--       DIŞLAR; bu RPC service_role-only, authenticated'ı BİLİNÇLİ DIŞLAR).
--   (d) Motor `gecersiz_payload` fırlatırsa bu RPC onu YUTMAZ — `lottery_
--       engine` çağrısı herhangi bir BEGIN/EXCEPTION sarmalı OLMADAN yapılır,
--       plpgsql'in doğal exception-propagation'ı hatayı ÇAĞIRANA (EF, Görev
--       11'de eşler) AYNEN taşır.
--   (e) BEACON_MODE/test imza üretimi BU RPC'DE YOK — yalnız `p.beacon_
--       signature` biçimsel regex (`^[0-9a-f]{96}$`, lotteries CHECK'iyle
--       AYNI desen, 20260829110000:174-176) + dallanma; kriptografik BLS
--       doğrulama YAPILMAZ (tarayıcıya bırakılır, §5.5). Malformed-ama-
--       DOLU bir imza `gecersiz_girdi` (cast-sarma dörtlüsünün format-
--       ihlali ailesi — §4.7 tablosunda BEACON imza biçimi için ayrı bir kod
--       YOK, en yakın aile budur).
--   (f) SÖKÜM: `lottery_lock_draw` (v1 uyumluluk yaması, Görev 6'da eklendi)
--       DROP edilir. Bağımlı pgTAP taşıması (17/18/49 dosyaları — 96_g41_
--       sema_b.sql'deki tek referans YALNIZ YORUM, gerçek çağrı YOK, 05_
--       lottery.sql'de fonksiyon varlık assert'i HİÇ YOK, 58_vasi_rpc.sql/
--       71_g26_dortlu_bekci.sql `lottery_lock_draw` HİÇ ÇAĞIRMIYOR — ground-
--       truth grep, görev kartındaki 58/71 notu bu iki dosyada gerçek bir
--       çağrı bulunmadığından UYGULANAMAZ, raporda işaretlendi) her dosyanın
--       KENDİ commit'inde/bu migration'ın YANINDA ayrı ayrı güncellenir.
--       `manage-lottery`/`lottery-report`/`lottery-verify` EF'lerine
--       DOKUNULMAZ (Görev 11 kapsamı — EF geçici KIRIK kalır, bilinen).
--   (g) Dönüş: `{placed, reserve, waitlisted, verify_code, result_hash,
--       assignment_hash, beacon_mode}` (eski v1 RPC'nin `{placed, reserve,
--       waitlisted, verify_code}` sözleşmesi + yeni hash/mode alanları).
--
-- Olay şeması notu: `assigned`/`constraint_relaxed`/`unmet_summary` motorun
-- KENDİ döndürdüğü dizilerin (`v_engine_result->'assigned'` vb.) elemanları
-- HİÇBİR DÖNÜŞÜM OLMADAN birer `lottery_events` satırı olur — motor bu üç
-- dizinin elemanlarını ZATEN spec'in event-payload alan adlarıyla üretiyor
-- (`group`/`classes`, `group`/`rule`/…, `group`/`ayni`/…). Yalnız `group_
-- drawn` (motorun döndürmediği bir ÖZET) bu RPC'de payload.groups + engine
-- results/waitlisted/tiers'tan gruplanarak İNŞA edilir.
--
-- GERİ ALMA (ters sırada):
--   revoke execute on function public.lottery_draw(jsonb) from service_role;
--   drop function if exists public.lottery_draw(jsonb);
--   -- `lottery_lock_draw` v1 uyumluluk yaması geri getirilir: 20260829110000_
--   -- g41_kura_sema.sql dosyasındaki "-- 8. `lottery_lock_draw` uyumluluk
--   -- yaması" başlığı altındaki `create or replace function public.
--   -- lottery_lock_draw(p jsonb) ... $$;` bloğunu (satır 526-889) VE ardından
--   -- gelen iki `revoke`/`grant` satırını (891-892) AYNEN yeniden çalıştır.
--   -- (Düzeltme turu 1, B9: önceki yorum "526-892" diyordu — 891-892'yle
--   -- ÇAKIŞIYORDU; fonksiyon gövdesi asıl 889'da `$$;` ile kapanıyor.)


-- ════════════════════════════════════════════════════════════════════
-- SÖKÜM — lottery_lock_draw (v1 uyumluluk yaması, 20260829110000:526-892).
-- ════════════════════════════════════════════════════════════════════

drop function if exists public.lottery_lock_draw(jsonb);


-- ════════════════════════════════════════════════════════════════════
-- lottery_draw(p) — §5.4 AYNEN.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.lottery_draw(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_org uuid;
  v_actor_id uuid;
  v_lottery_id uuid;
  v_lottery lotteries%rowtype;
  v_now timestamptz := now();

  -- ── beacon/salon ────────────────────────────────────────────────────
  v_sig text;
  v_entropy text;
  v_entropy_method text;
  v_relays jsonb;
  v_beacon_error text;
  v_beacon_mode text;
  v_randomness_bytes bytea;
  v_beacon_randomness text;
  v_salon_bytes bytea;

  -- ── mix_seed (§5.0) ─────────────────────────────────────────────────
  v_school_seed bytea;
  v_mix_seed_bytes bytea;
  v_mix_seed_hex text;

  -- ── motor girdi/çıktı ───────────────────────────────────────────────
  v_payload jsonb;
  v_secrets jsonb;
  v_engine_result jsonb;

  v_placed_count int;
  v_reserve_count int;
  v_waitlisted_count int;

  -- ── olaylar ─────────────────────────────────────────────────────────
  v_seq int;
  v_grp jsonb;
  v_group_key text;
  v_direct_g int;
  v_placed_g int;
  v_reserve_g int;
  v_waitlisted_g int;
  v_tiers_g jsonb;
  v_ev_item jsonb;

  -- ── B2 (düzeltme turu 1 + 2, kontrolör kararı) — payload↔entries/results
  --    bütünlük denetimi ────────────────────────────────────────────────
  v_entries_missing int[];
  v_entries_extra int[];
  v_results_expected int;
  v_results_inserted int;
begin
  -- ── organization_id / actor_id (kapılardan ÖNCE — g41_actor_role/
  --    g41_actor_location_ids ikisini de ister; lottery_set_stage kalıbı
  --    AYNEN, 20260829150000:1560-1576). ────────────────────────────────
  begin
    v_org := (p->>'organization_id')::uuid;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;
  if v_org is null then
    raise exception 'gecersiz_girdi';
  end if;

  begin
    v_actor_id := (p->>'actor_id')::uuid;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;
  if v_actor_id is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- ── Kapı 1: yetkisiz ────────────────────────────────────────────────
  if not public.role_can(coalesce(public.g41_actor_role(v_org, v_actor_id), ''), 'lottery.manage') then
    raise exception 'yetkisiz';
  end if;

  -- ── Kapı 2: abonelik_yok ─────────────────────────────────────────────
  if not exists (
    select 1 from subscriptions where organization_id = v_org and status in ('active','trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- ── Kapı 3: ozellik_yok ──────────────────────────────────────────────
  if not public.effective_feature(v_org, 'lottery') then
    raise exception 'ozellik_yok';
  end if;

  begin
    v_lottery_id := (p->>'lottery_id')::uuid;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;
  if v_lottery_id is null then
    raise exception 'gecersiz_girdi';
  end if;

  perform pg_advisory_xact_lock(hashtext(v_org::text || ':lottery:' || v_lottery_id::text)::bigint);

  select * into v_lottery from lotteries where id = v_lottery_id and organization_id = v_org for update;
  if not found then
    raise exception 'kura_bulunamadi';
  end if;

  -- ── lokasyon kapısı (actor_id-parametreli ikiz) ──────────────────────
  if v_lottery.location_id not in (select public.g41_actor_location_ids(v_org, v_actor_id)) then
    raise exception 'yetkisiz';
  end if;

  -- ── §5.4 md.1: durum makinesi ─────────────────────────────────────
  if v_lottery.status = 'drawn' then
    raise exception 'kura_kilitli';
  elsif v_lottery.status = 'approved' then
    raise exception 'kura_onaylandi';
  elsif v_lottery.status <> 'locked' then
    raise exception 'gecersiz_durum';
  end if;

  -- ── §5.4 md.2: saat kapısı ────────────────────────────────────────
  if v_now < v_lottery.ceremony_at then
    raise exception 'toren_saati_gelmedi';
  end if;

  -- ══════════════════ §5.4 md.3: beacon/salon dalları ═══════════════
  v_sig := nullif(lower(btrim(coalesce(p->>'beacon_signature', ''))), '');
  v_entropy := nullif(btrim(coalesce(p->>'salon_entropy', '')), '');
  v_entropy_method := p->>'salon_entropy_method';
  v_relays := coalesce(p->'relays', '[]'::jsonb);
  -- B5 (düzeltme turu 1, kontrolör kararı) — beacon_fallback olayına
  -- teşhis amaçlı, PII'siz, opsiyonel bir `error` alanı (EF'in relay
  -- denemesinden yakaladığı ham hata metni, ör. "timeout"/"ECONNREFUSED");
  -- spec §5.3 md.3-4'teki `p` listesine `beacon_error?` eklendi.
  v_beacon_error := nullif(btrim(coalesce(p->>'beacon_error', '')), '');
  if v_beacon_error is not null and length(v_beacon_error) > 200 then
    raise exception 'gecersiz_girdi';
  end if;

  -- salon_entropy biçimi/yöntemi VARSA denetlenir — mod (drand/salon)
  -- ne olursa olsun: drand başarısında BİLE entropi "ek girdi" olarak
  -- geçebilir (§5.3 md.2 "entropi verilmişse yalnız ek girdi olarak
  -- geçer"; §5.0 mix_seed formülü salon_entropy'yi MODDAN BAĞIMSIZ
  -- taşır — yoksa 0 B).
  if v_entropy is not null then
    if v_entropy !~ '^[0-9]{6}$' then
      raise exception 'gecersiz_girdi';
    end if;
    if v_entropy_method is null or v_entropy_method not in ('veli_secimi', 'zar', 'diger') then
      raise exception 'gecersiz_girdi';
    end if;
  end if;

  -- B4 (düzeltme turu 1, kontrolör kararı) — `salon_entropy_method` entropi
  -- OLMADAN tek başına gönderilirse (ör. drand modunda unutulmuş bir alan,
  -- ya da girdi hatası) `lotteries.salon_entropy_method` sütunu daha sonra
  -- (reveal UPDATE'inde) DOLU ama `salon_entropy` NULL yazılırdı — anlamsız
  -- bir kombinasyon, HAM bir CHECK ihlaline güvenmek yerine BURADA açıkça
  -- reddedilir (cast-sarma dörtlüsünün format-ihlali ailesi AYNEN).
  if v_entropy is null and v_entropy_method is not null then
    raise exception 'gecersiz_girdi';
  end if;

  if v_sig is not null then
    if v_sig !~ '^[0-9a-f]{96}$' then
      raise exception 'gecersiz_girdi';
    end if;
    v_beacon_mode := 'drand';
    v_randomness_bytes := digest(decode(v_sig, 'hex'), 'sha256');
    v_beacon_randomness := encode(v_randomness_bytes, 'hex');
  else
    if v_now < v_lottery.ceremony_at + interval '10 minutes' then
      raise exception 'beacon_suresi_dolmadi';
    end if;
    if v_entropy is null then
      raise exception 'salon_gerekli';
    end if;
    v_beacon_mode := 'salon';
    v_randomness_bytes := ''::bytea;
    v_beacon_randomness := null;
  end if;

  v_salon_bytes := case when v_entropy is not null then convert_to(v_entropy, 'UTF8') else ''::bytea end;

  -- ══════════════════ §5.4 md.4: mix_seed + payload + secrets ════════
  select school_seed into v_school_seed from lottery_secrets where lottery_id = v_lottery_id;
  if v_school_seed is null then
    raise exception 'gecersiz_durum';
  end if;

  v_mix_seed_bytes := digest(v_school_seed || v_randomness_bytes || v_salon_bytes, 'sha256');
  v_mix_seed_hex := encode(v_mix_seed_bytes, 'hex');

  select payload into v_payload from lottery_snapshots where lottery_id = v_lottery_id and lock_no = v_lottery.lock_no;
  if v_payload is null then
    raise exception 'gecersiz_durum';
  end if;

  select jsonb_build_object('se', coalesce(jsonb_object_agg(e.candidate_no::text, s.special_education), '{}'::jsonb))
  into v_secrets
  from lottery_entries e
  join lottery_entry_secrets s on s.entry_id = e.id
  where e.lottery_id = v_lottery_id;

  -- B2 (düzeltme turu 1 + 2, kontrolör kararı — fail-open savunması): payload
  -- `lottery_snapshots`ten dondurulmuş bir ANLIK GÖRÜNTÜ, `lottery_entries`
  -- ise CANLI tablo — ikisi arasında bir kayma (ör. superuser/elle bir
  -- entry satırı silinmiş/kimliği değiştirilmiş, tablo bozulmuş) motoru
  -- YANLIŞ (eksik/fazla/KİMLİĞİ FARKLI) bir havuzla sessizce çalıştırıp
  -- GEÇERLİ görünen ama YANLIŞ bir çekiliş üretebilirdi — motor tablo
  -- OKUMADIĞINDAN (E1) bunu KENDİSİ fark edemez. Düzeltme turu 2 (kontrolör
  -- kararı, B2 üçüncü ayrışma sınıfı): SAYI eşit ama KİMLİK (candidate_no
  -- kümesi) farklıysa (ör. bir entry'nin candidate_no'su superuser'la
  -- değiştirilmiş, toplam satır sayısı SABİT kalmış) önceki count-tabanlı
  -- denetim bunu YAKALAMIYORDU — özellikle kayıp aday YALNIZ waitlisted
  -- ise (lottery_results'a hiç yazılmadığından B2'nin İKİNCİ, INSERT-
  -- sonrası satır-sayısı denetimi de sessiz kalabilirdi). Motor
  -- çağrısından ÖNCE artık KÜME eşitliği (çift yönlü `except`) denetlenir.
  select coalesce(array_agg(x order by x), '{}') into v_entries_missing
  from (
    select (e->>'no')::int as x from jsonb_array_elements(coalesce(v_payload->'entries', '[]'::jsonb)) e
    except
    select candidate_no from lottery_entries where lottery_id = v_lottery_id
  ) d;
  select coalesce(array_agg(x order by x), '{}') into v_entries_extra
  from (
    select candidate_no as x from lottery_entries where lottery_id = v_lottery_id
    except
    select (e->>'no')::int from jsonb_array_elements(coalesce(v_payload->'entries', '[]'::jsonb)) e
  ) d;
  if array_length(v_entries_missing, 1) is not null or array_length(v_entries_extra, 1) is not null then
    raise exception 'gecersiz_durum'
      using detail = format(
        'payload/entries kimlik kaymasi: payload''da olup lottery_entries''te OLMAYAN no''lar=%s, '
        'lottery_entries''te olup payload''da OLMAYAN no''lar=%s (lottery_id=%s)',
        v_entries_missing, v_entries_extra, v_lottery_id);
  end if;

  -- ══════════════════ §5.4 md.5-6: motor (çekiliş + dağıtım) ═════════
  -- Motor `gecersiz_payload` fırlatırsa BEGIN/EXCEPTION YOKTUR — plpgsql'in
  -- doğal yayılımıyla ÇAĞIRANA AYNEN taşınır (kontrolör (d)).
  v_engine_result := public.lottery_engine(v_payload, v_secrets, v_mix_seed_bytes);

  -- ══════════════════ §5.4 md.7: sonuç yazımı ════════════════════════
  insert into lottery_results (
    organization_id, lottery_id, application_id, outcome, rank, age_group_key, candidate_no, placement_kind, class_id
  )
  select
    v_org, v_lottery_id, e.application_id,
    r->>'outcome', (r->>'rank')::int, r->>'group', (r->>'candidate_no')::int, r->>'kind',
    (r->>'class_id')::uuid
  from jsonb_array_elements(v_engine_result->'results') r
  join lottery_entries e on e.lottery_id = v_lottery_id and e.candidate_no = (r->>'candidate_no')::int;

  -- B2 (devam) — INSERT'in YAZDIĞI satır sayısı motorun `results[]`
  -- uzunluğuyla eşleşmeli; eşleşmezse `lottery_entries` JOIN'i sessizce
  -- satır düşürmüş demektir (yukarıdaki sayaç denetimi bunu YAKALAMALIYDI,
  -- bu ikinci kapı SAVUNMA KATMANI — iki bağımsız kontrol noktası).
  get diagnostics v_results_inserted = row_count;
  v_results_expected := jsonb_array_length(coalesce(v_engine_result->'results', '[]'::jsonb));
  if v_results_inserted <> v_results_expected then
    raise exception 'gecersiz_durum'
      using detail = format(
        'sonuc yazim kaymasi: lottery_results INSERT=%s satir, motor results[]=%s eleman (lottery_id=%s)',
        v_results_inserted, v_results_expected, v_lottery_id);
  end if;

  update applications a set status = 'placed'
  from lottery_entries e
  where e.lottery_id = v_lottery_id and e.application_id = a.id
    and e.candidate_no in (
      select (r->>'candidate_no')::int from jsonb_array_elements(v_engine_result->'results') r
      where r->>'outcome' = 'placed'
    );

  update applications a set status = 'waitlisted'
  from lottery_entries e
  where e.lottery_id = v_lottery_id and e.application_id = a.id
    and e.candidate_no in (
      select (r->>'candidate_no')::int from jsonb_array_elements(v_engine_result->'results') r
      where r->>'outcome' = 'reserve'
      union
      select (w)::int from jsonb_array_elements_text(coalesce(v_engine_result->'waitlisted', '[]'::jsonb)) w
    );

  insert into lottery_unmet_requests (organization_id, lottery_id, age_group_key, candidate_no, other_candidate_no, kind)
  select v_org, v_lottery_id, u->>'group', (u->>'candidate_no')::int, (u->>'other_candidate_no')::int, u->>'kind'
  from jsonb_array_elements(coalesce(v_engine_result->'unmet', '[]'::jsonb)) u;

  select
    count(*) filter (where r->>'outcome' = 'placed'),
    count(*) filter (where r->>'outcome' = 'reserve')
  into v_placed_count, v_reserve_count
  from jsonb_array_elements(v_engine_result->'results') r;
  v_waitlisted_count := coalesce(jsonb_array_length(v_engine_result->'waitlisted'), 0);

  -- ══════════════════ §5.4 md.8: reveal ═══════════════════════════════
  update lotteries set
    seed = encode(v_school_seed, 'hex'),
    beacon_signature = v_sig,
    beacon_randomness = v_beacon_randomness,
    beacon_mode = v_beacon_mode,
    salon_entropy = v_entropy,
    salon_entropy_method = v_entropy_method,
    mix_seed = v_mix_seed_hex,
    result_hash = v_engine_result->>'result_hash',
    assignment_hash = v_engine_result->>'assignment_hash',
    drawn_at = v_now,
    status = 'drawn',
    ceremony_stage = 'cekildi',
    public_until = v_now + interval '12 months',
    -- B8 (düzeltme turu 1, kontrolör kararı): önceki başarısız/yarım tören
    -- denemesinin (`lottery_set_stage {failed:true}`) bıraktığı `draw_
    -- failed_at` damgası, BAŞARILI bir çekilişte artık ANLAMSIZ (`lottery_
    -- lock`ın KENDİ reset'iyle AYNI ilke — yeni bir durum GEÇMİŞ bir
    -- başarısızlığın izini TAŞIMAMALI).
    draw_failed_at = null
  where id = v_lottery_id;

  -- ══════════════════ §5.4 md.9: olaylar ═══════════════════════════════
  select coalesce(max(seq), 0) into v_seq from lottery_events where lottery_id = v_lottery_id;

  v_seq := v_seq + 1;
  insert into lottery_events (organization_id, lottery_id, seq, kind, payload)
  values (v_org, v_lottery_id, v_seq, 'ceremony_started', '{}'::jsonb);

  v_seq := v_seq + 1;
  if v_beacon_mode = 'drand' then
    insert into lottery_events (organization_id, lottery_id, seq, kind, payload)
    values (v_org, v_lottery_id, v_seq, 'beacon_fetched', jsonb_build_object(
      'round', v_lottery.beacon_round, 'signature', v_sig, 'relays', v_relays));
  else
    insert into lottery_events (organization_id, lottery_id, seq, kind, payload)
    values (v_org, v_lottery_id, v_seq, 'beacon_fallback', jsonb_build_object(
      'method', v_entropy_method, 'relays_tried', v_relays, 'error', v_beacon_error));
  end if;

  v_seq := v_seq + 1;
  insert into lottery_events (organization_id, lottery_id, seq, kind, payload)
  values (v_org, v_lottery_id, v_seq, 'seed_revealed', jsonb_build_object('seed', encode(v_school_seed, 'hex')));

  -- grup başına group_drawn — motor bu ÖZETİ döndürmez, payload.groups +
  -- engine results/waitlisted/tiers'tan İNŞA edilir (üst başlık notu).
  for v_grp in
    select g from jsonb_array_elements(coalesce(v_payload->'groups', '[]'::jsonb)) with ordinality as t(g, ord)
    order by ord
  loop
    v_group_key := v_grp->>'key';

    select
      count(*) filter (where r->>'kind' = 'dogrudan'),
      count(*) filter (where r->>'outcome' = 'placed'),
      count(*) filter (where r->>'outcome' = 'reserve')
    into v_direct_g, v_placed_g, v_reserve_g
    from jsonb_array_elements(v_engine_result->'results') r
    where r->>'group' = v_group_key;

    select count(*) into v_waitlisted_g
    from jsonb_array_elements_text(coalesce(v_engine_result->'waitlisted', '[]'::jsonb)) wno
    join jsonb_array_elements(v_payload->'entries') e on (e->>'no') = wno
    where (e->>'group') = v_group_key;

    select coalesce(jsonb_agg(
        jsonb_build_object('index', (t->>'index')::int, 'tickets', t->'tickets')
        order by (t->>'index')::int), '[]'::jsonb)
    into v_tiers_g
    from jsonb_array_elements(coalesce(v_engine_result->'tiers', '[]'::jsonb)) t
    where t->>'group' = v_group_key;

    v_seq := v_seq + 1;
    insert into lottery_events (organization_id, lottery_id, seq, kind, payload)
    values (v_org, v_lottery_id, v_seq, 'group_drawn', jsonb_build_object(
      'key', v_group_key, 'direct', coalesce(v_direct_g, 0), 'placed', coalesce(v_placed_g, 0),
      'reserve', coalesce(v_reserve_g, 0), 'waitlisted', coalesce(v_waitlisted_g, 0), 'tiers', v_tiers_g));
  end loop;

  -- assigned/constraint_relaxed/unmet_summary — motorun KENDİ elemanları,
  -- dönüşümsüz (üst başlık notu).
  for v_ev_item in
    select e from jsonb_array_elements(coalesce(v_engine_result->'assigned', '[]'::jsonb)) with ordinality as t(e, ord)
    order by ord
  loop
    v_seq := v_seq + 1;
    insert into lottery_events (organization_id, lottery_id, seq, kind, payload)
    values (v_org, v_lottery_id, v_seq, 'assigned', v_ev_item);
  end loop;

  for v_ev_item in
    select e from jsonb_array_elements(coalesce(v_engine_result->'constraint_relaxed', '[]'::jsonb)) with ordinality as t(e, ord)
    order by ord
  loop
    v_seq := v_seq + 1;
    insert into lottery_events (organization_id, lottery_id, seq, kind, payload)
    values (v_org, v_lottery_id, v_seq, 'constraint_relaxed', v_ev_item);
  end loop;

  for v_ev_item in
    select e from jsonb_array_elements(coalesce(v_engine_result->'unmet_summary', '[]'::jsonb)) with ordinality as t(e, ord)
    order by ord
  loop
    v_seq := v_seq + 1;
    insert into lottery_events (organization_id, lottery_id, seq, kind, payload)
    values (v_org, v_lottery_id, v_seq, 'unmet_summary', v_ev_item);
  end loop;

  v_seq := v_seq + 1;
  insert into lottery_events (organization_id, lottery_id, seq, kind, payload)
  values (v_org, v_lottery_id, v_seq, 'drawn', jsonb_build_object(
    'result_hash', v_engine_result->>'result_hash', 'assignment_hash', v_engine_result->>'assignment_hash'));

  -- ══════════════════ §5.4 md.10: audit ═══════════════════════════════
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, v_actor_id, 'lottery.drawn', 'lottery', v_lottery_id,
          jsonb_build_object('placed', v_placed_count, 'reserve', v_reserve_count,
                              'waitlisted', v_waitlisted_count, 'beacon_mode', v_beacon_mode));

  return jsonb_build_object(
    'placed', v_placed_count, 'reserve', v_reserve_count, 'waitlisted', v_waitlisted_count,
    'verify_code', v_lottery.verify_code, 'result_hash', v_engine_result->>'result_hash',
    'assignment_hash', v_engine_result->>'assignment_hash', 'beacon_mode', v_beacon_mode
  );
end;
$$;

revoke execute on function public.lottery_draw(jsonb) from public;
revoke execute on function public.lottery_draw(jsonb) from anon;
revoke execute on function public.lottery_draw(jsonb) from authenticated;
grant execute on function public.lottery_draw(jsonb) to service_role;
