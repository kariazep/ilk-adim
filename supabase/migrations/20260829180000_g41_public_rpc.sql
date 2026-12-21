-- G41 Görev 12 (docs/superpowers/specs/2026-08-27-kura-v2-design.md §4.6,
-- §4.7, §6.2, §6.3, E4, E10, E11; .superpowers/sdd/2026-08-27-g41-kura-v2/
-- task-12-brief.md) — kamu API'sinin ÜÇ service_role-only DEFINER RPC'si:
-- `lottery_public_status` (yaşam-döngüsü nabzı, Faz 0 alt kümesi),
-- `lottery_public_payload` (Faz A/B/C tam yükü + v1 uyum modu + 410 kapısı),
-- `lottery_public_takip` (kişisel takip — erişim kodu / ön-kayıt takip kodu).
--
-- KİMLİKSİZ YÜZEY — PII DİSİPLİNİ MUTLAK: bu üçü `verify_code`/`access_code`/
-- `tracking_code`nin BİLİNMESİNİ yetki sayar (§4.6: "public üçlüsü
-- kapısızdır") — abonelik/özellik/rol kapıları YOK (get_prereg_form/
-- lottery-verify'ın `verify` dalıyla AYNI ilke). ASLA: isim, doğum tarihi,
-- TCKN, telefon, ham öncelik bayrağı, nonce/access_code (BAŞKASININ),
-- application_id, created_by, minutes_url, `locked`ta seed.
--
-- İKİ TABLO OKUMASI (lottery_entry_secrets, lottery_secrets) BİLEREK bu
-- fonksiyonların İÇİNDEDİR — o tablolar dört rolden (public/anon/
-- authenticated/service_role) revoke edilmiştir (20260829110000:457-458);
-- SECURITY DEFINER `postgres` sahipliğiyle çalışır, tablo SAHİBİ ACL'den
-- MUAFTIR (RLS de aynı gerekçeyle sahip için uygulanmaz — `lottery_lock`ın
-- KENDİSİ zaten bu iki tabloya bu şekilde yazıyor, AYNI ilke burada okumak
-- için kullanılıyor).
--
-- FAZ 0 SIZINTI KAPISI (kritik tasarım kararı — bu migration'ın kalbi):
-- `lotteries.lock_no` UNLOCK'TA SIFIRLANMAZ (yalnız BİR SONRAKİ kilitte
-- artar) — `lottery_snapshots`/`lottery_entries`/`lottery_events` ise
-- unlock'ta SİLİNMEZ (tarihçe/E6 kalıcılığı). Bu ikisinin BİRLEŞİMİ demek:
-- eğer `lottery_public_payload` `status='draft'` iken KOŞULSUZCA payload/
-- entries/events dönseydi, ÖNCEKİ (artık VOİD) kilidin aday listesini
-- sızdırırdı (spec §6.2 Faz 0: "Aday listesi/taahhüt gizli"). Bu yüzden
-- `payload`/`entries`/`events`/`results`/`placement_events`/reveal-seti
-- yalnız `status <> 'draft'` iken SORGULANIR (hiç SELECT edilmez, boş/null
-- değil — savunma derinliği: sorgu hiç çalışmazsa yanlışlıkla sızacak veri
-- de yoktur). `rules_hash`/`payload_hash`/`seed_hash`/`beacon_round` zaten
-- `lottery_unlock`ın KENDİSİ tarafından null'lanmıştır (20260829150000:
-- 1367-1373) — bu üç alan için EK bir gizleme adımı GEREKMEZ, doğal null.
--
-- KONTROLÖR EKLERİ (görev kartı, bağlayıcı — kod içinde işaretli):
--   (a) Görev 2 devri B7 — bu migration'ın KENDİSİ SQL tarafında
--       `lottery_snapshots`ı HER ZAMAN `lock_no` ile (v2: `= lotteries.
--       lock_no`, v1: `order by lock_no desc limit 1`) sorgular — PGRST116
--       bombası PostgREST/`supabase-js` katmanına ÖZGÜDÜR, PL/pgSQL `select
--       into` zaten en fazla bir satır döner; asıl B7 düzeltmesi lottery-
--       verify/index.ts'in ESKİ `verify` dalındadır (bkz. o dosya).
--   (b) lottery-verify'daki bayat `lottery_lock_draw` yorumları o dosyada
--       temizlenir (bu migration'ın kapsamı DEĞİL — DB tarafı).
--   (c) Şablon EF kopyası DEĞERLENDİRİLDİ, GEREKMİYOR (YAGNI) — aşağıdaki
--       not.
--
-- ŞABLON EF KOPYASI KARARI (görev kartı madde c): `packages/shared/src/
-- lottery-templates.ts` YALNIZ save_lottery'nin "şablon seç → age_groups/
-- quota/vs. ÖN-DOLDUR" UI akışında kullanılır (bir YAZMA/oluşturma
-- yardımcısı). Kamu API'si HİÇBİR ZAMAN bir kura OLUŞTURMAZ/düzenlemez —
-- yalnız `criteria` (=payload.rules) sütununu, `lottery_lock`ın KİLİT
-- ANINDA zaten TAM ÇÖZÜMLENMİŞ (age_groups/quota/reserve_count/class_ids
-- somut değerleriyle) hâliyle olduğu gibi geri döner (`payload.rules`,
-- aşağıda). Şablon SABİTİNE (TIER_KEY_PHRASES, açıklama metinleri vb.)
-- bu üç RPC'nin HİÇBİRİNDE ihtiyaç YOK — `supabase/functions/lottery-
-- verify/templates.ts` AÇILMADI, `apps/web/tests/shared/lottery-templates-
-- parite.test.ts` YAZILMADI (görev kartının açık YAGNI istisnası).
--
-- POSITION_REASON_CLASS EŞLEMESİ (§6.3, KVKK gerekçeli tasarım kararı):
-- `applications.position_reason_code` `dogrudan` konumunda ÖZEL/KORUNAN
-- kategoriler taşır (`sehit_gazi`, `ozel_egitim` [ÖZEL NİTELİKLİ VERİ],
-- `personel_cocugu`, `koruma_altinda`, `milli_sporcu`) — bunlar HAM
-- kod olarak DA, kaba bir sınıf olarak DA kamuya asla çıkmaz (null).
-- Yalnız `havuz_disi`/`dogrudan` ORTAK üç kod (`yas_disi`→'yas',
-- `belge_eksik`→'belge', `okul_karari`→'okul') genel/hassas-olmayan bir
-- sınıfa eşlenir — istemci bunu i18n ile Türkçeleştirir (EF Türkçe metin
-- DÖNDÜRMEZ, §6.2 ilkesi).
--
-- DÜZELTME TURU 1 (kontrolör incelemesi, bağlayıcı — kod içinde işaretli):
--   B1 (YÜKSEK) — takip kaba-kuvvet koruması artık GERÇEK: yeni salt-okur
--     `rate_limit_peek` RPC'si (rate_limits'ten OKUR, ARTIRMAZ) + EF'in
--     `lottery-verify/sozlesme.ts`teki yeni akışı (peek→deneme-tavanı→kod
--     biçim kapıları→RPC-ya-da-atla→fail'de hit). Başarılı kod-bazlı
--     600/dk sayacı KALKTI (genel deneme tavanı zaten kapsıyor).
--   B2 — `lottery_public_payload` Faz 0 dalı artık `events`i DÖNER
--     (unlocked olayının `previous` hash'leri dâhil — şeffaflık kaydı,
--     spec §6.2 Faz 0 "zaman çizelgesi" ifadesiyle TUTARLI); payload/
--     entries/results/placement_events/reveal-seti YİNE gizli.
--   B6 — `lottery_public_takip`in "entry yok, yalnız havuz_disi kabul"
--     dalına `a.period = v_lottery.period and a.location_id = v_lottery.
--     location_id` EKLENDİ — önceki hâli yalnız organization_id + id
--     eşleşmesiyle YETİNİYORDU, bu da AYNI orgda BAŞKA bir dönem/lokasyonun
--     havuz_disi başvurusunu bu kuranın ON- takip yanıtına SIZDIRABİLİRDİ
--     (çapraz kura deliği — B6 test #131'e yeni bir vaka eklendi).
--   B9 — `show_initials` artık CANLI `lotteries.criteria`den DEĞİL, o
--     kilidin DONMUŞ `payload.rules.show_initials`ından okunur (görüntülenen
--     entries listesi ile "hangi kilit" tutarlı olsun diye).
--
-- G41 GÖREV 19 DÜZELTME TURU 1 (kontrolör incelemesi, bağlayıcı):
--   B5 — `lottery_public_takip` de artık `public_until`e TABİ: kura kamu
--     sayfası kapandıktan (`public_until` geçtikten) sonra kişisel takip de
--     `kod_suresi_doldu` (410) fırlatır — önceden yalnız `lottery_public_
--     payload` bu denetimi yapıyordu, takip SÜRESİZ açık kalıyordu (§7
--     "Saklama: public_until" ilkesiyle tutarsız). Detay JSON'u (hash
--     kartı) EKLENMEDİ — o yalnız `public` ucunun Faz C gösterimi içindir.
--
-- GERİ ALMA (ters sırada):
--   revoke execute on function public.lottery_public_takip(text, text) from service_role;
--   drop function if exists public.lottery_public_takip(text, text);
--   revoke execute on function public.lottery_public_payload(text) from service_role;
--   drop function if exists public.lottery_public_payload(text);
--   revoke execute on function public.lottery_public_status(text) from service_role;
--   drop function if exists public.lottery_public_status(text);
--   revoke execute on function public.rate_limit_peek(text, timestamptz) from service_role;
--   drop function if exists public.rate_limit_peek(text, timestamptz);


-- ════════════════════════════════════════════════════════════════════
-- 0. rate_limit_peek(p_key, p_window_start) — B1 (kontrolör kararı). Salt-
--    okur ikizi: `rate_limit_hit` (20260803150000_rate_limit_fn.sql) AYNI
--    pencere anahtarını ARTIRIR, bu yalnız MEVCUT sayacı okur (satır yoksa
--    0). EF bunu takip akışının EN BAŞINDA (RPC'ye/artışa GİTMEDEN)
--    "zaten kara listede miyim" sorusuna kullanır — böylece tekrarlanan
--    başarısız denemeler rate_limits'e YAZMADAN reddedilebilir.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.rate_limit_peek(p_key text, p_window_start timestamptz)
returns int
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select count from rate_limits where key = p_key and window_start = p_window_start),
    0
  );
$$;

revoke all on function public.rate_limit_peek(text, timestamptz) from public, anon, authenticated;
revoke execute on function public.rate_limit_peek(text, timestamptz) from service_role;
grant execute on function public.rate_limit_peek(text, timestamptz) to service_role;


-- ════════════════════════════════════════════════════════════════════
-- 1. lottery_public_status(p_kod) — §6.2 "status" ucu. Kural: kura yok ya
--    da (draft ∧ unlock_count=0) → kod_bulunamadi; (draft ∧ unlock_count>0,
--    yani Faz 0) → yalnız beş alanlık alt küme; aksi hâlde tam küme.
--    NOT (rapora taşınacak): `public_until` BİLEREK denetlenmez — spec
--    §6.2 "410 yalnız public" der; bu uç süreden BAĞIMSIZ çalışır, istemci
--    `public_until`ı KENDİSİ yönetir (geri sayım/uyarı), 410'a düşmez.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.lottery_public_status(p_kod text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_kod text := nullif(trim(coalesce(p_kod, '')), '');
  v_lottery lotteries%rowtype;
  v_event_count int;
begin
  if v_kod is null then
    raise exception 'kod_bulunamadi';
  end if;

  select * into v_lottery from lotteries where verify_code = v_kod;
  if not found then
    raise exception 'kod_bulunamadi';
  end if;

  if v_lottery.status = 'draft' and v_lottery.unlock_count = 0 then
    raise exception 'kod_bulunamadi';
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

revoke all on function public.lottery_public_status(text) from public, anon, authenticated;
-- G40 dersi (Görev 8) — service_role varsayılan EXECUTE alsa da AÇIKÇA yazılır.
revoke execute on function public.lottery_public_status(text) from service_role;
grant execute on function public.lottery_public_status(text) to service_role;


-- ════════════════════════════════════════════════════════════════════
-- 2. lottery_public_payload(p_kod) — §6.2 "public" ucu. Allowlist AYNEN:
--    lotteries kamu kolonları (her zaman) + payload/entries/events (locked/
--    drawn/approved) + results/placement_events/reveal-seti (yalnız drawn/
--    approved). v1 (`criteria.version ≠ 2`, drawn/approved) → `{engine:'v1',
--    ...eski verify seti}` (§4.4 geçiş kuralı). `public_until` geçmişse
--    (drawn/approved, v2 VEYA v1 — v1'de her zaman NULL kaldığından bu dal
--    v1'i asla tetiklemez) 410 + detail'de hash gövdesi.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.lottery_public_payload(p_kod text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_kod text := nullif(trim(coalesce(p_kod, '')), '');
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
  if v_kod is null then
    raise exception 'kod_bulunamadi';
  end if;

  select * into v_lottery from lotteries where verify_code = v_kod;
  if not found then
    raise exception 'kod_bulunamadi';
  end if;

  if v_lottery.status = 'draft' and v_lottery.unlock_count = 0 then
    raise exception 'kod_bulunamadi';
  end if;

  -- E10 — 410 yalnız BURADA (status/takip ucu bunu uygulamaz). `public_until`
  -- v2'de yalnız draw'dan SONRA dolar, v1'de HİÇ dolmaz (backfill/lottery_
  -- lock_draw hiç yazmaz) — bu koşul v1 dalını asla tetiklemez, sıralama
  -- güvenli.
  if v_lottery.public_until is not null and v_lottery.public_until < now() then
    raise exception 'kod_suresi_doldu' using detail = jsonb_build_object(
      'rules_hash', v_lottery.rules_hash,
      'payload_hash', (
        select ls.payload_hash from lottery_snapshots ls
        where ls.lottery_id = v_lottery.id
        order by ls.lock_no desc
        limit 1
      ),
      'seed_hash', v_lottery.seed_hash,
      'beacon_round', v_lottery.beacon_round,
      'result_hash', v_lottery.result_hash,
      'assignment_hash', v_lottery.assignment_hash,
      'drawn_at', v_lottery.drawn_at
    )::text;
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

revoke all on function public.lottery_public_payload(text) from public, anon, authenticated;
revoke execute on function public.lottery_public_payload(text) from service_role;
grant execute on function public.lottery_public_payload(text) to service_role;


-- ════════════════════════════════════════════════════════════════════
-- 3. lottery_public_takip(p_kod, p_code) — §6.3 kişisel takip. `p_kod`
--    (verify_code) hedef kurayı çözer; `p_code` önekle ayrışır: `ON-…` →
--    `prereg_submissions.tracking_code` (org = hedef kuranın org'u),
--    aksi → `lottery_entry_secrets.access_code` (org + KOD → entry, entry
--    HEDEF kurayla eşleşmezse ÇAPRAZ KURA reddi — kod_bulunamadi, tek
--    gövde, numaralandırma sızdırmaz). `havuz_disi` prereg-kökenli aday
--    (entry YOK) → `candidate_no:null` (E11).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.lottery_public_takip(p_kod text, p_code text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_kod text := nullif(trim(coalesce(p_kod, '')), '');
  v_code text := nullif(trim(coalesce(p_code, '')), '');
  v_lottery lotteries%rowtype;

  v_app_id uuid;
  v_entry_id uuid;
  v_entry_lottery_id uuid;
  v_candidate_no int;
  v_group text;
  v_position text;
  v_nonce text;

  v_reason_code text;
  v_reason_class text;

  v_result jsonb;
  v_placement jsonb;
begin
  if v_kod is null or v_code is null then
    raise exception 'kod_bulunamadi';
  end if;

  select * into v_lottery from lotteries where verify_code = v_kod;
  if not found then
    raise exception 'kod_bulunamadi';
  end if;

  -- G41 Görev 19 düzeltme turu 1 (B5, kontrolör kararı) — takip de
  -- `public_until`e TABİ: kamu sayfası (`public` ucu) kapandıktan sonra
  -- kişisel takip de AYNI gerekçeyle (§7 "Saklama: public_until") kapanır.
  -- `public` ucunun 410'unun AKSİNE burada `using detail` EKLENMEZ —
  -- kişisel takibin kendi hash kartı YOK (§6.3), EF'in genel `mapRpcError`i
  -- bu yüzden düz `{error:'kod_suresi_doldu'}` gövdesine düşer (`details`
  -- olmadığından `hashes` alanı hiç eklenmez — sozlesme.ts#mapRpcError).
  if v_lottery.public_until is not null and v_lottery.public_until < now() then
    raise exception 'kod_suresi_doldu';
  end if;

  if starts_with(v_code, 'ON-') then
    -- ── ön-kayıt takip yolu ───────────────────────────────────────────
    select ps.application_id into v_app_id
    from prereg_submissions ps
    where ps.organization_id = v_lottery.organization_id and ps.tracking_code = v_code;

    if v_app_id is null then
      raise exception 'kod_bulunamadi';
    end if;
  else
    -- ── erişim kodu yolu (havuz/doğrudan) — org+kod TEK sorguda; entry'nin
    --    HEDEF kurayla eşleşmesi AYRICA denetlenir (çapraz kura reddi). ──
    select s.entry_id, e.lottery_id, e.application_id
      into v_entry_id, v_entry_lottery_id, v_app_id
    from lottery_entry_secrets s
    join lottery_entries e on e.id = s.entry_id
    where s.organization_id = v_lottery.organization_id and s.access_code = v_code;

    if v_entry_id is null or v_entry_lottery_id is distinct from v_lottery.id then
      raise exception 'kod_bulunamadi';
    end if;
  end if;

  -- `v_entry_id` erişim-kodu yolunda ZATEN doğrulanmış (yukarıda); ön-kayıt
  -- yolunda henüz çözülmemiş — HEDEF kurayla eşleşen entry aranır.
  if v_entry_id is null then
    select e.id into v_entry_id
    from lottery_entries e
    where e.lottery_id = v_lottery.id and e.application_id = v_app_id;
  end if;

  if v_entry_id is not null then
    select e.candidate_no, e.age_group_key, e.position, s.nonce
      into v_candidate_no, v_group, v_position, v_nonce
    from lottery_entries e
    join lottery_entry_secrets s on s.entry_id = e.id
    where e.id = v_entry_id;
  else
    -- Entry yok — YALNIZ açıkça `havuz_disi` (E11) kabul edilir; başka her
    -- durum (başka dönem/loto, henüz kilitlenmemiş vb.) tek gövdeli
    -- kod_bulunamadi'ye düşer (numaralandırma sızdırmaz). B6 (düzeltme
    -- turu 1, kontrolör kararı) — `period`/`location_id` eşleşmesi AÇIKÇA
    -- eklendi: önceki hâli yalnız organization_id + id eşleştiriyordu, bu
    -- da AYNI orgda BAŞKA bir dönem/lokasyonun havuz_disi başvurusunu BU
    -- kuranın ON- takip yanıtına SIZDIRABİLİRDİ (çapraz kura deliği).
    select a.lottery_position into v_position
    from applications a
    where a.id = v_app_id and a.organization_id = v_lottery.organization_id
      and a.period = v_lottery.period and a.location_id = v_lottery.location_id;

    if v_position is distinct from 'havuz_disi' then
      raise exception 'kod_bulunamadi';
    end if;
  end if;

  select a.position_reason_code into v_reason_code
  from applications a
  where a.id = v_app_id and a.organization_id = v_lottery.organization_id;

  -- Üst başlığın "POSITION_REASON_CLASS EŞLEMESİ" notu — yalnız üç
  -- hassas-olmayan/ortak kod sınıflanır, geri kalanı (dogrudan'ın korunan
  -- kategorileri dâhil) null.
  v_reason_class := case v_reason_code
    when 'yas_disi' then 'yas'
    when 'belge_eksik' then 'belge'
    when 'okul_karari' then 'okul'
    else null
  end;

  if v_entry_id is not null then
    select jsonb_build_object('outcome', r.outcome, 'rank', r.rank, 'class_name', c.name)
      into v_result
    from lottery_results r
    left join classes c on c.id = r.class_id
    where r.lottery_id = v_lottery.id and r.application_id = v_app_id;

    select jsonb_build_object('kind', pe.kind, 'class_name', c.name)
      into v_placement
    from lottery_placement_events pe
    left join classes c on c.id = pe.class_id
    where pe.lottery_id = v_lottery.id and pe.application_id = v_app_id
    order by pe.created_at desc
    limit 1;
  end if;

  return jsonb_build_object(
    'candidate_no', v_candidate_no,
    'nonce', v_nonce,
    'group', v_group,
    'position', v_position,
    'position_reason_class', v_reason_class,
    'status', v_lottery.status,
    'result', v_result,
    'placement', v_placement
  );
end;
$$;

revoke all on function public.lottery_public_takip(text, text) from public, anon, authenticated;
revoke execute on function public.lottery_public_takip(text, text) from service_role;
grant execute on function public.lottery_public_takip(text, text) to service_role;
