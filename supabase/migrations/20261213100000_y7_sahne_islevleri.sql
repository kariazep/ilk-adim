-- 20261213100000_y7_sahne_islevleri.sql — Y7-4: Sahne Modu'nun iki okuma işlevi, halka açık iki işlevin sökümü
--
-- ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- GERİ ALMA (rollback) — önce yeni iki işlev düşer, sonra eski ikisi geri gelir. Veri değişmez.
--    drop function public.lottery_sahne_durum(uuid);
--    drop function public.lottery_sahne_yuk(uuid);
--    Ardından 20260829180000_g41_public_rpc.sql içindeki iki tanım bloğu hak satırlarıyla birlikte koşulur
--    ("1. lottery_public_status(p_kod)" ve "2. lottery_public_payload(p_kod)" başlıkları). Eski işlevlerin hakları:
--    revoke all on function public.lottery_public_status(text) from public, anon, authenticated;
--    grant execute on function public.lottery_public_status(text) to service_role;
--    revoke all on function public.lottery_public_payload(text) from public, anon, authenticated;
--    grant execute on function public.lottery_public_payload(text) to service_role;
-- ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
--
-- Amaç: kura töreni uygulamanın kendi penceresinde oynar; "kodu bilen herkes okur" kuralıyla çalışan iki işlev düşer,
-- yerlerine aynı gövdeyi taşıyan, kura kimliğiyle çağrılan ve yetki soran iki işlev gelir (Y7-4 kartı A1, G1, G2).
-- YÖNTEM: gövdeler koşu başındaki gömülü katalogdan (pg_get_functiondef, taban HEAD 95f342a5) alındı; YALNIZ dört
-- fark var: (1) kura verify_code yerine id ile bulunur (boş kod kapısı da kalkar: NULL kimlik satır bulmaz),
-- (2) kura bulunur bulunmaz lottery.manage kapısı (ifade lottery_lock gövdesinden), (3) lottery_public_payload
-- içindeki public_until kapısı kalkar, (4) hata adı kod_bulunamadi yerine kura_bulunamadi. Dönen JSON'un anahtar
-- kümesi aynıdır.

-- ════════════════════════════════════════════════════════════════════
-- 1. lottery_sahne_durum(p_lottery_id) — eski lottery_public_status
-- ════════════════════════════════════════════════════════════════════
create function public.lottery_sahne_durum(p_lottery_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_lottery lotteries%rowtype;
  v_event_count int;
begin
  select * into v_lottery from lotteries where id = p_lottery_id;
  if not found then
    raise exception 'kura_bulunamadi';
  end if;

  if not public.role_can(coalesce(public.current_role(v_lottery.organization_id), ''), 'lottery.manage') then
    raise exception 'yetkisiz';
  end if;

  if v_lottery.status = 'draft' and v_lottery.unlock_count = 0 then
    raise exception 'kura_bulunamadi';
  end if;

  select count(*) into v_event_count from lottery_events where lottery_id = v_lottery.id;

  if v_lottery.status = 'draft' then
    -- Faz 0 (draft ∧ unlock_count>0) — aday listesi/taahhüt burada YOK,
    -- yalnız "yeniden hazırlanıyor" ilerleme bilgisi.
    return jsonb_build_object(
      'status', v_lottery.status,
      'lock_no', v_lottery.lock_no,
      'unlock_count', v_lottery.unlock_count,
      'event_count', v_event_count,
      'server_now', now()
    );
  end if;

  return jsonb_build_object(
    'status', v_lottery.status,
    'ceremony_stage', v_lottery.ceremony_stage,
    'ceremony_at', v_lottery.ceremony_at,
    'server_now', now(),
    'drawn_at', v_lottery.drawn_at,
    'approved_at', v_lottery.approved_at,
    'lock_no', v_lottery.lock_no,
    'unlock_count', v_lottery.unlock_count,
    'event_count', v_event_count,
    'public_until', v_lottery.public_until
  );
end;
$$;

revoke all on function public.lottery_sahne_durum(uuid) from public, anon, authenticated;
revoke all on function public.lottery_sahne_durum(uuid) from service_role;
grant execute on function public.lottery_sahne_durum(uuid) to authenticated;

-- ════════════════════════════════════════════════════════════════════
-- 2. lottery_sahne_yuk(p_lottery_id) — eski lottery_public_payload
-- ════════════════════════════════════════════════════════════════════
create function public.lottery_sahne_yuk(p_lottery_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_lottery lotteries%rowtype;
  v_is_v2 boolean;
  v_org_name text;
  v_snapshot_payload jsonb;
  v_snapshot_hash text;
  v_show_initials boolean;
  v_base jsonb;
  v_entries jsonb;
  v_events jsonb;
  v_results jsonb;
  v_placement jsonb;
begin
  select * into v_lottery from lotteries where id = p_lottery_id;
  if not found then
    raise exception 'kura_bulunamadi';
  end if;

  if not public.role_can(coalesce(public.current_role(v_lottery.organization_id), ''), 'lottery.manage') then
    raise exception 'yetkisiz';
  end if;

  if v_lottery.status = 'draft' and v_lottery.unlock_count = 0 then
    raise exception 'kura_bulunamadi';
  end if;

  v_is_v2 := coalesce(v_lottery.criteria->>'version', '') = '2';

  if v_lottery.status in ('drawn', 'approved') and not v_is_v2 then
    -- ── v1 uyum modu (§4.4) — eski `lottery-verify` `verify` dalının SETİ
    --    AYNEN + `engine` işareti. B7 (kontrolör eki a): birden çok snapshot
    --    satırı OLABİLİR (bu migration öncesi tek satır garantisiydi, artık
    --    değil) — `order by lock_no desc limit 1` en SON kilidin hash'ini
    --    alır (v1'de tek kilit döngüsü olduğundan pratikte tek satır, YİNE
    --    DE savunma).
    select o.name into v_org_name from organizations o where o.id = v_lottery.organization_id;

    select ls.payload_hash into v_snapshot_hash
    from lottery_snapshots ls
    where ls.lottery_id = v_lottery.id
    order by ls.lock_no desc
    limit 1;

    return jsonb_build_object(
      'engine', 'v1',
      'okul_adi', coalesce(v_org_name, ''),
      'kura_basligi', v_lottery.title,
      'donem', v_lottery.period,
      'kontenjan', v_lottery.quota,
      'yedek_sayisi', v_lottery.reserve_count,
      'payload_hash', v_snapshot_hash,
      'seed_hash', v_lottery.seed_hash,
      'seed', v_lottery.seed,
      'result_hash', v_lottery.result_hash,
      'locked_at', v_lottery.locked_at,
      'drawn_at', v_lottery.drawn_at,
      'status', v_lottery.status
    );
  end if;

  -- ── v2 — lotteries kamu kolonları (her zaman; Faz 0'da rules_hash/
  --    seed_hash/beacon_round ZATEN null — unlock'un kendi reset'i, üst
  --    başlık notu). `payload_hash` `lotteries`in kolonu DEĞİL (Görev 2
  --    şeması) — yalnız status<>'draft' iken lottery_snapshots'tan okunur
  --    (Faz 0'da bilinçli olarak HİÇ sorgulanmaz — üst başlık "sızıntı
  --    kapısı" notu).
  if v_lottery.status <> 'draft' then
    select ls.payload, ls.payload_hash into v_snapshot_payload, v_snapshot_hash
    from lottery_snapshots ls
    where ls.lottery_id = v_lottery.id and ls.lock_no = v_lottery.lock_no;
  end if;

  v_base := jsonb_build_object(
    'title', v_lottery.title, 'period', v_lottery.period, 'status', v_lottery.status,
    'ceremony_stage', v_lottery.ceremony_stage, 'ceremony_at', v_lottery.ceremony_at,
    'locked_at', v_lottery.locked_at, 'drawn_at', v_lottery.drawn_at, 'approved_at', v_lottery.approved_at,
    'lock_no', v_lottery.lock_no, 'unlock_count', v_lottery.unlock_count,
    'rules_hash', v_lottery.rules_hash, 'payload_hash', v_snapshot_hash,
    'seed_hash', v_lottery.seed_hash, 'beacon_chain', v_lottery.beacon_chain,
    'beacon_round', v_lottery.beacon_round, 'public_until', v_lottery.public_until,
    'commission_members', to_jsonb(v_lottery.commission_members)
  );

  if v_lottery.status = 'draft' then
    -- Faz 0 (B2, düzeltme turu 1, kontrolör kararı) — taahhüt/aday listesi
    -- (payload/entries/results/placement_events/reveal-seti) YİNE gizli,
    -- AMA `events` DÖNER (spec §6.2 Faz 0: "zaman çizelgesi — kilit → kilit
    -- açıldı: gerekçe kodu" — bu çizelge TAM OLARAK `unlocked` olayının
    -- kendisi; olay payload'ları PII'siz olacak şekilde TASARLANMIŞTIR
    -- [g41_pii_ihlali_var_mi kapısı, 20260829150000], `unlocked.previous`
    -- alanı da yalnız HASH'ler taşır — isim/nonce/access_code YOK).
    select coalesce(jsonb_agg(
        jsonb_build_object('seq', ev.seq, 'kind', ev.kind, 'payload', ev.payload, 'created_at', ev.created_at)
        order by ev.seq), '[]'::jsonb)
      into v_events
    from lottery_events ev
    where ev.lottery_id = v_lottery.id;

    return v_base || jsonb_build_object('events', v_events);
  end if;

  -- ── locked/drawn/approved — payload/entries/events (Faz A'dan itibaren
  --    kamuya açık). `entries` burada `payload.entries`DEN FARKLI, sade bir
  --    GÖRÜNTÜLEME listesidir (`payload.entries` motor doğrulaması için ham
  --    alanları — gender/age_months/tier/family_no/name_c/se_c — taşır;
  --    burası yalnız aday no + grup + [ayar açıksa] baş harf).
  -- B9 (düzeltme turu 1, kontrolör kararı) — `show_initials` CANLI
  -- `lotteries.criteria`den DEĞİL, BU kilidin DONMUŞ `v_snapshot_payload.
  -- rules.show_initials`ından okunur: gösterilen `entries` listesi HER
  -- ZAMAN "hangi kilit"e aitse (payload.rules) o kilidin ayarıyla tutarlı
  -- olmalı — criteria kilit SONRASI teorik olarak değişse bile (bugün
  -- save_lottery locked/drawn/approved'da show_initials'a dokunmuyor,
  -- yine de gösterim kaynağı KAVRAMSAL OLARAK snapshot olmalı, canlı sütun
  -- DEĞİL).
  v_show_initials := coalesce((v_snapshot_payload->'rules'->>'show_initials')::boolean, false);

  select coalesce(jsonb_agg(
      jsonb_build_object('candidate_no', e.candidate_no, 'group', e.age_group_key)
        || case when v_show_initials then jsonb_build_object('initials', e.initials) else '{}'::jsonb end
      order by e.candidate_no), '[]'::jsonb)
    into v_entries
  from lottery_entries e
  where e.lottery_id = v_lottery.id;

  select coalesce(jsonb_agg(
      jsonb_build_object('seq', ev.seq, 'kind', ev.kind, 'payload', ev.payload, 'created_at', ev.created_at)
      order by ev.seq), '[]'::jsonb)
    into v_events
  from lottery_events ev
  where ev.lottery_id = v_lottery.id;

  v_base := v_base || jsonb_build_object(
    'payload', v_snapshot_payload, 'entries', v_entries, 'events', v_events);

  if v_lottery.status in ('drawn', 'approved') then
    -- ── results/placement_events/reveal-seti — yalnız çekildikten sonra.
    --    `placement_events` kamu alt kümesi (§6.2): kind + from/to_
    --    candidate_no + class_name — İSİM YOK, note YOK, application_id
    --    YOK, class_id (ham uuid) da YOK (yalnız `results`de var, orada
    --    spec class_id'yi AÇIKÇA ister).
    select coalesce(jsonb_agg(
        jsonb_build_object(
          'group', r.age_group_key, 'rank', r.rank, 'candidate_no', r.candidate_no,
          'outcome', r.outcome, 'kind', r.placement_kind, 'class_id', r.class_id, 'class_name', c.name)
        order by r.rank), '[]'::jsonb)
      into v_results
    from lottery_results r
    left join classes c on c.id = r.class_id
    where r.lottery_id = v_lottery.id;

    select coalesce(jsonb_agg(
        jsonb_build_object(
          'kind', pe.kind, 'from_candidate_no', pe.from_candidate_no,
          'to_candidate_no', pe.to_candidate_no, 'class_name', c.name)
        order by pe.created_at), '[]'::jsonb)
      into v_placement
    from lottery_placement_events pe
    left join classes c on c.id = pe.class_id
    where pe.lottery_id = v_lottery.id;

    v_base := v_base || jsonb_build_object(
      'results', v_results, 'placement_events', v_placement,
      'seed', v_lottery.seed, 'beacon_signature', v_lottery.beacon_signature,
      'beacon_randomness', v_lottery.beacon_randomness, 'beacon_mode', v_lottery.beacon_mode,
      'salon_entropy', v_lottery.salon_entropy, 'salon_entropy_method', v_lottery.salon_entropy_method,
      'mix_seed', v_lottery.mix_seed, 'result_hash', v_lottery.result_hash,
      'assignment_hash', v_lottery.assignment_hash
    );
  end if;

  return v_base;
end;
$$;

revoke all on function public.lottery_sahne_yuk(uuid) from public, anon, authenticated;
revoke all on function public.lottery_sahne_yuk(uuid) from service_role;
grant execute on function public.lottery_sahne_yuk(uuid) to authenticated;

-- ════════════════════════════════════════════════════════════════════
-- 3. Halka açık iki işlev düşer
-- ════════════════════════════════════════════════════════════════════
drop function public.lottery_public_status(text);
drop function public.lottery_public_payload(text);
