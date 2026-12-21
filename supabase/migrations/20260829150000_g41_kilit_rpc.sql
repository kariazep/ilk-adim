-- G41 Görev 8 (docs/superpowers/specs/2026-08-27-kura-v2-design.md §3, §4.1,
-- §4.3, §4.6, §4.7, §5.2, §5.6) — KİLİT AİLESİ RPC'leri: lottery_validate
-- (dry-run doğrulama), lottery_lock (kilit — entries/secrets üretimi,
-- kanonik payload, rules_hash/payload_hash/seed_hash/beacon_round, olaylar,
-- audit), lottery_unlock (§5.6 — secrets siler, entries/snapshots korur),
-- lottery_reschedule (§3 — saat kapısı + round yeniden + stage reset),
-- lottery_set_stage (§3 — service_role, tören evre geçiş matrisi).
--
-- Motor (lottery_engine/g41_months/g41_canonical_json/g41_tier_seed/
-- g41_payload_text/g41_result_text/g41_assignment_text) ve v1 lottery_
-- lock_draw'a DOKUNULMAZ (Görev 4/5/2 kapsamı, DEĞİŞMEZ).
--
-- Beş yardımcı fonksiyon eklenir (G40 üçlü/dörtlü revoke — "yalnız başka
-- RPC'lerin içinden çağrılan yardımcı" kalıbı, motor yardımcıları AYNEN):
--   g41_actor_role(org, actor)      — current_role'ün actor_id-parametreli
--     ikizi (service_role RPC'lerin auth.uid()'i YOKTUR — §4.6: "service_role
--     RPC'leri actor_id üzerinden aynı kapıları işletir").
--   g41_actor_location_ids(org, actor) — current_location_ids'in AYNI ikizi.
--   g41_kilit_havuz(org, location, period, age_groups, ref_date) — SET
--     RETURNING: havuz+doğrudan başvurularının aile/tercih/yaş-grubu
--     çözümlemesi (validate VE lock'un ORTAK okuma katmanı — tablo OKUYAN
--     TEK yer, motor bundan MUAF kalır, E1 ilkesi korunur: motorun kendisi
--     hâlâ tablo okumaz, yalnız KİLİT ANI bu şekilde tablo okur).
--   g41_kilit_dogrula(org, lottery) — §5.2 md.2 TAM doğrulama listesi;
--     salt-okunur, RAISE ETMEZ; {gecerli, hatalar[], uyarilar[], gruplar[]}
--     döner. lottery_validate BUNU DOĞRUDAN döndürür; lottery_lock hatalar
--     doluysa `kilit_dogrulama` fırlatır.
--
-- KONTROLÖR EK KARARLARI (görev kartı, bağlayıcı — kod içinde işaretli):
--   (a) payload entries YALNIZ position havuz|dogrudan (g41_kilit_havuz
--       WHERE'i havuz_disi'yi zaten dışlar).
--   (b) rules_hash = sha256(g41_canonical_json(SAKLI criteria)) — ham
--       yeniden-doğrulama YOK; save_lottery'nin normalize ettiği jsonb
--       DOĞRUDAN kullanılır (TK-E, 20260829140000:82-88 ile AYNI ilke).
--   (c) reference_date doğrulaması BU GÖREVDE: yıl ≠ dönem ilk yılı → hata
--       `referans_tarihi_donem_disi`; gün-ay ≠ 09-30 → uyarı `referans_
--       gunu_uyari`.
--   (d) 96_g41_sema_b.sql'deki pg_temp PII kapısı KALICI hâle getirilir
--       (bu dosyada `public.g41_pii_ihlali_var_mi`) — allowlist artık
--       YALNIZ SKALER değeri muaf tutar (immediate key eşleşmesi; alt-ağaç
--       muafiyeti KAPALI — bkz. fonksiyon başlığı). 98_g41_akis_b.sql'deki
--       pgTAP bölümü GERÇEK lottery_events satırlarının TAMAMI üzerinde koşar.
--   (e) lokasyon süzgeci kanıtı (events/unmet/placement) — bu dosyanın
--       ürettiği GERÇEK satırlar üzerinden 98_g41_akis_b.sql'de 3 count
--       assert.
--   (f) mfa/aal: kilit ailesine EK aal2 kapısı YOK (üç kapı + lokasyon
--       yeter — tören operasyonu aal2'ye rehin kalmasın, spec bunu yalnız
--       get_entry_card'da ister).
--   (g) ceremony_stage matrisi lottery_set_stage'de (service_role); cekildi
--       YALNIZ lottery_draw yazar (Görev 9); geçersiz geçiş gecersiz_durum.
--   (h) E6 numara/nonce/erişim-kodu koruması lottery_lock'ta (aşağıda,
--       ENTRIES/SECRETS bölümü).
--
-- Idempotency: BU RPC'LERDE YOK — spec §4.6 tablosu "ZORUNLU; anahtar
-- {key}:{lock_no}" der ama bu, EF'in (manage-lottery, Görev 11) idempotency_
-- keys sarmasının işidir; RPC yalnız lock_no'yu DÖNER (EF anahtarı türetsin
-- diye) — kart TEK CÜMLEYLE bunu doğruluyor ("RPC'lerde yok (EF Görev 11)").
--
-- GERİ ALMA (ters sırada):
--   revoke execute on function public.lottery_set_stage(jsonb) from service_role;
--   drop function if exists public.lottery_set_stage(jsonb);
--   drop function if exists public.lottery_reschedule(jsonb);
--   drop function if exists public.lottery_unlock(jsonb);
--   drop function if exists public.lottery_lock(jsonb);
--   drop function if exists public.lottery_validate(jsonb);
--   drop function if exists public.g41_kilit_dogrula(uuid, lotteries);
--   drop function if exists public.g41_kilit_havuz(uuid, uuid, text, jsonb, date);
--   drop function if exists public.g41_actor_location_ids(uuid, uuid);
--   drop function if exists public.g41_actor_role(uuid, uuid);
--   drop function if exists public.g41_pii_ihlali_var_mi(jsonb);
--   alter table public.lotteries drop column if exists max_candidate_no;


-- ════════════════════════════════════════════════════════════════════
-- 0. `lotteries.max_candidate_no` — Düzeltme turu 1 (B7, kontrolör kararı).
--    Adayları numaralarken `max(candidate_no)` HER ZAMAN `lottery_entries`
--    tablosunun O ANKİ (silinmiş satırlar HARİÇ) satırlarına bakıyordu —
--    bu, EN YÜKSEK numaralı aday havuzdan ÇIKARSA (silinirse, E6 madde 3a)
--    "su seviyesi"nin GERİ DÜŞMESİNE ve BİR SONRAKİ yeni adayın SİLİNEN
--    numarayı YENİDEN KULLANMASINA yol açıyordu (E6'nın "aday numarası
--    ASLA yeniden kullanılmaz" ilkesini ihlal). `max_candidate_no` bu
--    kuranın TÜM zamanların en yüksek verilmiş numarasını taşıyan, YALNIZ
--    ARTAN (asla azalmayan) bir sayaçtır — `lottery_lock` numaralamayı
--    BURADAN devam ettirir ve BURAYI günceller; `lottery_entries`
--    satırlarının VAR OLUP OLMAMASINDAN bağımsızdır.
-- ════════════════════════════════════════════════════════════════════

alter table lotteries add column max_candidate_no int not null default 0;


-- ════════════════════════════════════════════════════════════════════
-- 1. g41_pii_ihlali_var_mi — 96_g41_sema_b.sql'in pg_temp fonksiyonunun
--    KALICI hâli (kontrolör kararı d). Payload ağacını (iç içe nesne/dizi
--    dahil) dolaşır; her yaprak STRING değerinde TCKN/telefon deseni arar.
--    Allowlist artık YALNIZ o değerin KENDİ (immediate) anahtarına bakar —
--    eski sürüm recursive CTE'de `key` sütununu HİÇ güncellemiyordu (üst
--    dalın anahtarı TÜM alt-ağaca miras kalıyordu); böylece örn. top-level
--    `old_ceremony_at` bir nesne OLSAYDI içindeki HERHANGİ bir alt-alan da
--    (adı ne olursa olsun) muaf sayılırdı — kapalı bir güvenlik deliği
--    (bugün hiçbir olay payload'ı böyle iç içe bir yapı üretmiyor, ama kapı
--    gelecekteki bir olay şemasına karşı da doğru olmalı). Artık nesne
--    girdilerinde ÖZ anahtar taşınır, dizi elemanlarının anahtarı YOKTUR
--    (`coalesce(key,'')` boş string → asla allowlist'te değil → HER ZAMAN
--    denetlenir, dizi içi değerler için muafiyet yoktur).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.g41_pii_ihlali_var_mi(p_payload jsonb)
returns boolean
language sql
immutable
set search_path = public, extensions
as $$
  with recursive walk(key, val) as (
    select e.key, e.value from jsonb_each(p_payload) e
    union all
    select y.key, y.value
    from walk w,
      lateral (
        select oe.key, oe.value
          from jsonb_each(case when jsonb_typeof(w.val) = 'object' then w.val else '{}'::jsonb end) oe
        union all
        select null::text, ae.value
          from jsonb_array_elements(case when jsonb_typeof(w.val) = 'array' then w.val else '[]'::jsonb end) ae
      ) as y(key, value)
  )
  select coalesce(bool_or(
    jsonb_typeof(val) = 'string'
    and coalesce(key, '') not in ('ceremony_at', 'old_ceremony_at', 'new_ceremony_at')
    and (val #>> '{}') !~ '^[0-9a-f]+$'
    and (val #>> '{}') ~ '(^|[^0-9a-f])[0-9]{11}([^0-9a-f]|$)'
  ), false)
  from walk;
$$;

revoke all on function public.g41_pii_ihlali_var_mi(jsonb) from public, anon, authenticated;
revoke execute on function public.g41_pii_ihlali_var_mi(jsonb) from service_role;


-- ════════════════════════════════════════════════════════════════════
-- 2. g41_actor_role / g41_actor_location_ids — current_role/current_
--    location_ids'in actor_id-parametreli ikizleri. auth.uid() YERİNE
--    p_actor_id kullanır (20260811100000_g20_lokasyon_temel.sql:165-182 +
--    20260828190000_g38_enjeksiyon.sql:58-80 ile AYNI mantık, BİREBİR).
--    YALNIZ service_role RPC'lerin (lottery_set_stage; Görev 9'un lottery_
--    draw'ı da BUNU kullanacak) içinden çağrılır.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.g41_actor_role(p_org uuid, p_actor_id uuid)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select m.role from organization_members m
      where m.user_id = p_actor_id and m.organization_id = p_org and m.status = 'active'
      limit 1),
    (select 'owner' from support_sessions s
      where s.admin_id = p_actor_id and s.organization_id = p_org
        and s.ended_at is null and s.expires_at > now()
        and (select p.is_platform_admin from profiles p where p.id = p_actor_id)
      limit 1));
$$;

revoke all on function public.g41_actor_role(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.g41_actor_role(uuid, uuid) from service_role;

create or replace function public.g41_actor_location_ids(p_org uuid, p_actor_id uuid)
returns setof uuid
language sql
stable
security definer
set search_path = public
as $$
  select l.id
  from locations l
  where l.organization_id = p_org
    and coalesce(public.g41_actor_role(p_org, p_actor_id), '') = 'owner'
  union
  select ul.location_id
  from user_locations ul
  where ul.user_id = p_actor_id
    and ul.organization_id = p_org
    and coalesce(public.g41_actor_role(p_org, p_actor_id), '') in ('admin', 'teacher', 'accounting');
$$;

revoke all on function public.g41_actor_location_ids(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.g41_actor_location_ids(uuid, uuid) from service_role;


-- ════════════════════════════════════════════════════════════════════
-- 3. g41_kilit_havuz — havuz (pending, lottery_position in
--    ('havuz','dogrudan'), aynı org+lokasyon+dönem, silinmemiş) TEK
--    SORGUDA çözümlenir: aile grubu (draw_together/class_preference),
--    tercih sınıfları, yaş (ay) ve yaş-grubu ataması (§5.1 AYNEN — `dogrudan`
--    + geçerli override varsa O grup; aksi hâlde ilk uyan aralık; hiçbiri
--    uymazsa/override geçersizse age_group_key = NULL, çağıran taraf bunu
--    `yas_grubu_yok` olarak işler).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.g41_kilit_havuz(
  p_org uuid,
  p_location_id uuid,
  p_period text,
  p_age_groups jsonb,
  p_reference_date date
)
returns table (
  application_id uuid,
  lottery_position text,
  family_group_id uuid,
  draw_together boolean,
  class_preference text,
  preferred_class_ids uuid[],
  gender text,
  child_first_name text,
  child_last_name text,
  birth_date date,
  age_months int,
  special_education boolean,
  priority_flags jsonb,
  age_group_key text
)
language sql
stable
set search_path = public, extensions
as $$
  select
    a.id,
    a.lottery_position,
    a.family_group_id,
    coalesce(fg.draw_together, false),
    coalesce(fg.class_preference, 'farketmez'),
    coalesce(a.preferred_class_ids, '{}'::uuid[]),
    -- Duzeltme turu 1 (Gozlem ii, kontrolor karari): applications.gender
    -- DB seviyesinde bir CHECK/enum TASIMAZ (yalniz save_application RPC'si
    -- 'female'/'male'/'unspecified' disini reddeder) -- dogrudan SQL/seed ile
    -- yazilmis bilinmeyen bir deger payload'a SIZARSA g41_payload_text'in
    -- gender-kod cevirisi (yalniz uc deger tanir) lottery_lock'u gec asamada
    -- 'gecersiz_payload' ile cokertirdi -- payload determinizmi icin BURADA
    -- (NULL DAHIL) 'unspecified'a normalize edilir.
    case when a.gender in ('female', 'male', 'unspecified') then a.gender else 'unspecified' end,
    a.child_first_name,
    a.child_last_name,
    a.birth_date,
    public.g41_months(a.birth_date, p_reference_date),
    a.special_education,
    coalesce(a.priority_flags, '{}'::jsonb),
    case
      when a.lottery_position = 'dogrudan' and a.age_group_key_override is not null then
        (select ag->>'key' from jsonb_array_elements(p_age_groups) ag
          where ag->>'key' = a.age_group_key_override limit 1)
      else
        (select ag->>'key'
          from jsonb_array_elements(p_age_groups) with ordinality as t(ag, ord)
          where public.g41_months(a.birth_date, p_reference_date)
                between (ag->>'min_months')::int and (ag->>'max_months')::int
          order by ord limit 1)
    end as age_group_key
  from applications a
  left join application_family_groups fg
    on fg.organization_id = a.organization_id and fg.id = a.family_group_id
  where a.organization_id = p_org
    and a.location_id = p_location_id
    and a.period = p_period
    and a.status = 'pending'
    and a.deleted_at is null
    and a.lottery_position in ('havuz', 'dogrudan');
$$;

revoke all on function public.g41_kilit_havuz(uuid, uuid, text, jsonb, date) from public, anon, authenticated;
revoke execute on function public.g41_kilit_havuz(uuid, uuid, text, jsonb, date) from service_role;


-- ════════════════════════════════════════════════════════════════════
-- 4. g41_kilit_dogrula — §5.2 md.2 TAM doğrulama listesi + §4.7 kapalı
--    kod listesi (20 kod: 16 hata + 4 uyarı — `*` işaretliler). Salt-okunur,
--    ASLA raise etmez (dry-run sözleşmesi — lottery_validate BUNU DOĞRUDAN
--    döner; lottery_lock hatalar[] doluysa KENDİSİ `kilit_dogrulama`
--    fırlatır). `family_no`/`candidate_ids` alanları HENÜZ atanmamış
--    (numaralama yalnız GERÇEK kilitte olur) — bu yüzden `family_no` alanı
--    `application_family_groups.id` (uuid), `candidate_ids` `applications.id`
--    listesi taşır (TASARIM KARARI — spec anahtar ADLARI AYNEN, DEĞERLERİ
--    henüz var olmayan aday numaraları yerine kararlı kimliklerdir).
--    Bazı kontroller (grup_sirasi_yas_azalan_degil, sinif_birden_cok_grupta,
--    ozel_kapasite_20'nin class_capacity_max kanadı) save_lottery'de ZATEN
--    yapısal olarak garanti edilir (Task 7) — burada YİNE DE savunma amaçlı
--    tekrarlanır (ucuz, tablo sorgusu gerektirmez ya da tek ek sorgu) — TAM
--    kapsama için (görev kartı: "details[] kodları §4.7 listesiyle TAM").
-- ════════════════════════════════════════════════════════════════════

create or replace function public.g41_kilit_dogrula(p_org uuid, p_lottery lotteries)
returns jsonb
language plpgsql
stable
set search_path = public, extensions
as $$
declare
  v_criteria jsonb := p_lottery.criteria;
  v_template text := v_criteria->>'template';
  v_ref_date date;
  v_age_groups jsonb := coalesce(v_criteria->'age_groups', '[]'::jsonb);
  v_inclusion_max int;
  v_class_cap_max int;

  v_hatalar jsonb := '[]'::jsonb;
  v_uyarilar jsonb := '[]'::jsonb;
  v_gruplar jsonb := '[]'::jsonb;

  v_period_first_year int;

  v_pool_count int;
  v_unmatched_ids uuid[];
  v_defer_ids uuid[];

  v_group jsonb;
  v_g_ord int;
  v_group_key text;
  v_quota int;
  v_prev_max_m int := null;
  v_max_m int;

  v_direct_count int;
  v_se_count int;
  v_pool_group_count int;

  v_class_ids jsonb;
  v_class_elem jsonb;
  v_c_ord int;
  v_class_id uuid;
  v_class_row classes%rowtype;
  v_raw_cap int;
  v_effective_cap int;
  v_effective_cap_sum int;
  v_class_count int;

  v_seen_class_ids jsonb := '{}'::jsonb;

  v_family_rec record;

  v_largest_key text;
  v_largest_quota int;
  v_largest_count int;
  v_any_smaller_quota_pos boolean := false;
  v_first_group boolean := true;
begin
  -- Düzeltme turu 1 (B10, kontrolör kararı): DECLARE'daki dört doğrudan
  -- cast (`::date`/`::int`) BEGIN/EXCEPTION'a taşındı — kaynak alanlar
  -- HALİHAZIRDA save_lottery'nin normalize ettiği güvenilir veri olsa da
  -- (TK-E ilkesi), olası gelecekteki bir veri bozulması HAM 22007/22P02
  -- yerine temiz `gecersiz_girdi` döndürmeli (cast-sarma dörtlüsü,
  -- CLAUDE.md). Kontrolör ÜÇ cast belirtti; tutarlılık için AYNI riskteki
  -- dördüncü cast (`class_capacity_max`) de aynı sargıya alındı.
  begin
    v_ref_date := (v_criteria->>'reference_date')::date;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  begin
    v_period_first_year := split_part(p_lottery.period, '-', 1)::int;
  exception when invalid_text_representation or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  begin
    v_inclusion_max := coalesce((v_criteria->>'inclusion_max_per_class')::int, 2);
  exception when invalid_text_representation or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  begin
    v_class_cap_max := coalesce((v_criteria->>'class_capacity_max')::int, 20);
  exception when invalid_text_representation or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  -- ── havuz boş mu ──────────────────────────────────────────────────
  select count(*) into v_pool_count
  from public.g41_kilit_havuz(p_org, p_lottery.location_id, p_lottery.period, v_age_groups, v_ref_date);

  if v_pool_count = 0 then
    v_hatalar := v_hatalar || jsonb_build_array(jsonb_build_object('code', 'havuz_bos'));
  end if;

  -- ── tören saati yakın mı ──────────────────────────────────────────
  if p_lottery.ceremony_at is null or p_lottery.ceremony_at <= now() + interval '10 minutes' then
    v_hatalar := v_hatalar || jsonb_build_array(jsonb_build_object('code', 'toren_saati_yakin'));
  end if;

  -- ── reference_date (§2 md.4 AYNEN) ───────────────────────────────
  if extract(year from v_ref_date)::int <> v_period_first_year then
    v_hatalar := v_hatalar || jsonb_build_array(jsonb_build_object('code', 'referans_tarihi_donem_disi'));
  end if;
  if to_char(v_ref_date, 'MM-DD') <> '09-30' then
    v_uyarilar := v_uyarilar || jsonb_build_array(jsonb_build_object('code', 'referans_gunu_uyari'));
  end if;

  -- ── grup sırası max_months AZALAN (E7) — savunma, save_lottery zaten garanti eder ──
  for v_group, v_g_ord in
    select g, ord from jsonb_array_elements(v_age_groups) with ordinality as t(g, ord)
  loop
    v_max_m := (v_group->>'max_months')::int;
    if v_prev_max_m is not null and v_max_m >= v_prev_max_m then
      v_hatalar := v_hatalar || jsonb_build_array(jsonb_build_object('code', 'grup_sirasi_yas_azalan_degil'));
    end if;
    v_prev_max_m := v_max_m;
  end loop;

  -- ── yas_grubu_yok ─────────────────────────────────────────────────
  select coalesce(array_agg(h.application_id order by h.application_id), '{}')
  into v_unmatched_ids
  from public.g41_kilit_havuz(p_org, p_lottery.location_id, p_lottery.period, v_age_groups, v_ref_date) h
  where h.age_group_key is null;

  if coalesce(array_length(v_unmatched_ids, 1), 0) > 0 then
    v_hatalar := v_hatalar || jsonb_build_array(jsonb_build_object(
      'code', 'yas_grubu_yok', 'candidate_ids', to_jsonb(v_unmatched_ids)));
  end if;

  -- ── ertelenmis_bayrak_yas_uyumsuz (§2 satır 61 — 69-71 ay dışı) ─────
  select coalesce(array_agg(h.application_id order by h.application_id), '{}')
  into v_defer_ids
  from public.g41_kilit_havuz(p_org, p_lottery.location_id, p_lottery.period, v_age_groups, v_ref_date) h
  where coalesce((h.priority_flags->>'deferred_first_grade')::boolean, false)
    and h.age_months not between 69 and 71;

  if coalesce(array_length(v_defer_ids, 1), 0) > 0 then
    v_hatalar := v_hatalar || jsonb_build_array(jsonb_build_object(
      'code', 'ertelenmis_bayrak_yas_uyumsuz', 'candidate_ids', to_jsonb(v_defer_ids)));
  end if;

  -- ── aile_uye_sayisi / aile_donem_farkli ─────────────────────────────
  for v_family_rec in
    select h.family_group_id as id, count(*) as uye_sayisi
    from public.g41_kilit_havuz(p_org, p_lottery.location_id, p_lottery.period, v_age_groups, v_ref_date) h
    where h.family_group_id is not null
    group by h.family_group_id
  loop
    if v_family_rec.uye_sayisi < 2 then
      v_hatalar := v_hatalar || jsonb_build_array(jsonb_build_object(
        'code', 'aile_uye_sayisi', 'family_no', v_family_rec.id));
    end if;
    if exists (
      select 1 from application_family_groups fg
      where fg.id = v_family_rec.id and fg.organization_id = p_org and fg.period <> p_lottery.period
    ) then
      v_hatalar := v_hatalar || jsonb_build_array(jsonb_build_object(
        'code', 'aile_donem_farkli', 'family_no', v_family_rec.id));
    end if;
  end loop;

  -- ── grup döngüsü: dogrudan/kapasite/sınıf/kaynaştırma/mevzuat uyarıları ──
  v_first_group := true;
  for v_group, v_g_ord in
    select g, ord from jsonb_array_elements(v_age_groups) with ordinality as t(g, ord)
  loop
    v_group_key := v_group->>'key';
    v_quota := (v_group->>'quota')::int;

    select count(*) filter (where h.lottery_position = 'dogrudan'),
           count(*) filter (where h.special_education),
           count(*)
    into v_direct_count, v_se_count, v_pool_group_count
    from public.g41_kilit_havuz(p_org, p_lottery.location_id, p_lottery.period, v_age_groups, v_ref_date) h
    where h.age_group_key = v_group_key;

    v_gruplar := v_gruplar || jsonb_build_array(jsonb_build_object(
      'key', v_group_key, 'count', v_pool_group_count,
      'direct', v_direct_count, 'se_count', v_se_count));

    if v_direct_count > v_quota then
      v_hatalar := v_hatalar || jsonb_build_array(jsonb_build_object(
        'code', 'dogrudan_kontenjan_asimi', 'group', v_group_key));
    end if;

    -- class_ids çözümlemesi (dönem/lokasyon/silinmemiş + E14 tekrar denetimi)
    v_class_ids := coalesce(v_group->'class_ids', '[]'::jsonb);
    v_effective_cap_sum := 0;
    v_class_count := 0;

    for v_class_elem, v_c_ord in
      select c, ord from jsonb_array_elements(v_class_ids) with ordinality as ct(c, ord)
    loop
      v_class_count := v_class_count + 1;
      begin
        v_class_id := (v_class_elem #>> '{}')::uuid;
      exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
        v_class_id := null;
      end;

      select * into v_class_row from classes
      where id = v_class_id and organization_id = p_org and deleted_at is null;

      if not found then
        v_hatalar := v_hatalar || jsonb_build_array(jsonb_build_object(
          'code', 'sinif_lokasyon_uyumsuz', 'class_id', coalesce(to_jsonb(v_class_id), v_class_elem)));
        continue;
      end if;

      if v_class_row.location_id is distinct from p_lottery.location_id then
        v_hatalar := v_hatalar || jsonb_build_array(jsonb_build_object(
          'code', 'sinif_lokasyon_uyumsuz', 'class_id', v_class_id));
      end if;

      if v_class_row.academic_year is distinct from p_lottery.period then
        v_hatalar := v_hatalar || jsonb_build_array(jsonb_build_object(
          'code', 'sinif_donem_uyumsuz', 'class_id', v_class_id));
      end if;

      if v_seen_class_ids ? v_class_id::text then
        v_hatalar := v_hatalar || jsonb_build_array(jsonb_build_object(
          'code', 'sinif_birden_cok_grupta', 'class_id', v_class_id));
      else
        v_seen_class_ids := jsonb_set(v_seen_class_ids, array[v_class_id::text], 'true'::jsonb, true);
      end if;

      -- `cap` burada HAM (coalesce(capacity, class_capacity_max)) değerdir,
      -- `effective_cap` (aşağıda, DAĞITIMDA kullanılan) DEĞİL — ikincisi
      -- `class_capacity_max`e göre AYRICA kırpıldığından ('ozel' şablonu
      -- save_lottery'de zaten class_capacity_max ≤ 20'ye sıkıştırılmıştır,
      -- 20260829140000:410 civarı), `effective_cap > 20` KOŞULU 'ozel'
      -- şablonda YAPISAL OLARAK asla doğru olamazdı (ölü kod olurdu).
      -- `classes.capacity` ise criteria'dan BAĞIMSIZ bir sütundur — okul
      -- burayı 20'nin üstüne AÇIKÇA ayarlayabilir; mevzuat ihlali BUDUR
      -- (dağıtımda fiilen 20'ye kırpılsa bile, TANIMLANMIŞ ham değer
      -- yasal sınırı aşıyor — tutanağa/uyarıya konu).
      v_raw_cap := coalesce(v_class_row.capacity, v_class_cap_max);
      v_effective_cap := least(v_raw_cap, v_class_cap_max);
      v_effective_cap_sum := v_effective_cap_sum + v_effective_cap;

      if v_template = 'ozel' and v_raw_cap > 20 then
        v_hatalar := v_hatalar || jsonb_build_array(jsonb_build_object(
          'code', 'ozel_kapasite_20', 'class_id', v_class_id));
      elsif v_template = 'resmi' and v_raw_cap > 20 then
        v_uyarilar := v_uyarilar || jsonb_build_array(jsonb_build_object(
          'code', 'kapasite_20_mevzuat_uyarisi', 'class_id', v_class_id));
      end if;
    end loop;

    if v_effective_cap_sum < v_quota then
      v_hatalar := v_hatalar || jsonb_build_array(jsonb_build_object(
        'code', 'kapasite_yetersiz', 'group', v_group_key));
    end if;

    if v_se_count > (v_class_count * v_inclusion_max) then
      v_hatalar := v_hatalar || jsonb_build_array(jsonb_build_object(
        'code', 'kaynastirma_sigmaz', 'group', v_group_key));
    end if;

    if v_first_group then
      v_largest_key := v_group_key;
      v_largest_quota := v_quota;
      v_largest_count := v_pool_group_count;
      v_first_group := false;
    elsif v_quota > 0 then
      v_any_smaller_quota_pos := true;
    end if;
  end loop; -- gruplar

  -- ── kucuk_grup_kontenjani_mevzuat_uyarisi (§2 satır 63 — yalnız resmi) ──
  if v_template = 'resmi' and v_largest_count > v_largest_quota and v_any_smaller_quota_pos then
    v_uyarilar := v_uyarilar || jsonb_build_array(jsonb_build_object(
      'code', 'kucuk_grup_kontenjani_mevzuat_uyarisi'));
  end if;

  -- ── aile_ayni_sinif_sigmaz / aile_ayni_gruplar_arasi (class_preference='ayni') ──
  for v_family_rec in
    select
      h.family_group_id as id,
      count(distinct h.age_group_key) as grup_sayisi,
      count(*) as uye_sayisi,
      (array_agg(distinct h.age_group_key))[1] as tek_grup
    from public.g41_kilit_havuz(p_org, p_lottery.location_id, p_lottery.period, v_age_groups, v_ref_date) h
    where h.family_group_id is not null and h.class_preference = 'ayni'
    group by h.family_group_id
  loop
    if v_family_rec.grup_sayisi > 1 then
      v_uyarilar := v_uyarilar || jsonb_build_array(jsonb_build_object(
        'code', 'aile_ayni_gruplar_arasi', 'family_no', v_family_rec.id));
    elsif v_family_rec.tek_grup is not null then
      select max(least(coalesce(c.capacity, v_class_cap_max), v_class_cap_max))
      into v_effective_cap
      from jsonb_array_elements_text(
        coalesce((select g->'class_ids' from jsonb_array_elements(v_age_groups) g
                   where g->>'key' = v_family_rec.tek_grup limit 1), '[]'::jsonb)
      ) cid
      join classes c on c.id = cid::uuid and c.organization_id = p_org and c.deleted_at is null;

      if v_effective_cap is not null and v_family_rec.uye_sayisi > v_effective_cap then
        v_hatalar := v_hatalar || jsonb_build_array(jsonb_build_object(
          'code', 'aile_ayni_sinif_sigmaz', 'family_no', v_family_rec.id));
      end if;
    end if;
  end loop;

  return jsonb_build_object(
    'gecerli', jsonb_array_length(v_hatalar) = 0,
    'hatalar', v_hatalar,
    'uyarilar', v_uyarilar,
    'gruplar', v_gruplar
  );
end;
$$;

revoke all on function public.g41_kilit_dogrula(uuid, lotteries) from public, anon, authenticated;
revoke execute on function public.g41_kilit_dogrula(uuid, lotteries) from service_role;


-- ════════════════════════════════════════════════════════════════════
-- 5. lottery_validate(p) — dry-run önizleme. Üç kapı + lokasyon; salt-okunur
--    (hiçbir tablo YAZMAZ); g41_kilit_dogrula'nın döndürdüğünü DOĞRUDAN
--    döner (hatalar varken de RAISE ETMEZ). v1 satırlar (criteria.version
--    ≠ 2) bu RPC ailesinin kapsamı DIŞI — save_lottery TK-B ile AYNI ilke:
--    gecersiz_durum (v2 doğrulama mantığı v1 şeklinde çalışamaz).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.lottery_validate(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_org uuid;
  v_lottery_id uuid;
  v_lottery lotteries%rowtype;
begin
  begin
    v_org := (p->>'organization_id')::uuid;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;
  if v_org is null then
    raise exception 'gecersiz_girdi';
  end if;

  if not public.role_can(coalesce(public.current_role(v_org), ''), 'lottery.manage') then
    raise exception 'yetkisiz';
  end if;

  if not exists (
    select 1 from subscriptions where organization_id = v_org and status in ('active','trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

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

  select * into v_lottery from lotteries where id = v_lottery_id and organization_id = v_org;
  if not found then
    raise exception 'kura_bulunamadi';
  end if;

  if v_lottery.location_id not in (select public.current_location_ids(v_org)) then
    raise exception 'yetkisiz';
  end if;

  if coalesce(v_lottery.criteria->>'version', '') <> '2' then
    raise exception 'gecersiz_durum';
  end if;

  return public.g41_kilit_dogrula(v_org, v_lottery);
end;
$$;

revoke execute on function public.lottery_validate(jsonb) from public;
revoke execute on function public.lottery_validate(jsonb) from anon;
revoke execute on function public.lottery_validate(jsonb) from authenticated;
-- Düzeltme turu 1 (Gözlem i, kontrolör kararı): spec §4.6 tablosu bu
-- dört RPC için grant='authenticated' der (service_role YOK — yalnız
-- lottery_draw/lottery_set_stage service_role'e özgü). Supabase'in
-- service_role'e varsayılan olarak tanıdığı EXECUTE (20260828260000
-- BÖLÜM A yorumu: "service_role BİLİNÇLİ OLARAK DIŞARIDA" — G40
-- default-priv revoke'u service_role'ü KAPSAMAZ) AÇIKÇA alınır — bu
-- motor yardımcılarının (g41_pii_ihlali_var_mi vb.) ZATEN kullandığı
-- AYNI dörtlü desen.
revoke execute on function public.lottery_validate(jsonb) from service_role;
grant execute on function public.lottery_validate(jsonb) to authenticated;


-- ════════════════════════════════════════════════════════════════════
-- 6. lottery_lock(p) — §5.2 KİLİT ADIMLARI 1-8 AYNEN.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.lottery_lock(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_org uuid;
  v_lottery_id uuid;
  v_lottery lotteries%rowtype;

  v_validation jsonb;
  v_hatalar jsonb;
  v_uyarilar jsonb;

  v_criteria jsonb;
  v_age_groups jsonb;
  v_ref_date date;
  v_template text;
  v_class_cap_max int;
  v_family_unit boolean;
  v_priority_tiers jsonb;
  v_total_priority_tiers int;

  v_old_max_no int;
  v_new_count int;
  v_new_max_no int;
  v_entry_count int;

  v_group_key text;
  v_n int;
  v_median_idx int;
  v_median_val int;
  v_median_by_group jsonb := '{}'::jsonb;

  v_tickets jsonb;
  v_ticket jsonb;
  v_tier_idx int;
  v_i int;
  v_tier_keys jsonb;

  v_rules_hash text;

  v_group jsonb;
  v_g_ord int;
  v_quota int;
  v_reserve_count int;
  v_g_direct int;
  v_g_se int;
  v_g_classes jsonb;
  v_groups_payload jsonb := '[]'::jsonb;
  v_entries_payload jsonb;
  v_requests_payload jsonb;
  v_payload jsonb;
  v_payload_text text;
  v_payload_hash text;

  v_lock_no int;

  v_seed bytea;
  v_seed_hash text;
  v_beacon_round bigint;

  v_verify_code text;
  v_verify_set boolean;
  v_attempt int;

  v_seq int;

  v_new_entry record;
  v_access_code text;
  v_charset text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  v_bayt int;
  v_i2 int;
  v_attempt2 int;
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

  -- ── lokasyon kapısı ───────────────────────────────────────────────
  if v_lottery.location_id not in (select public.current_location_ids(v_org)) then
    raise exception 'yetkisiz';
  end if;

  -- ── durum makinesi (§5.2 md.1 AYNEN) ─────────────────────────────
  if v_lottery.status = 'approved' then
    raise exception 'kura_onaylandi';
  elsif v_lottery.status <> 'draft' then
    raise exception 'gecersiz_durum';
  end if;

  if coalesce(v_lottery.criteria->>'version', '') <> '2' then
    raise exception 'gecersiz_durum';
  end if;

  -- ── §5.2 md.2: doğrulama listesi ───────────────────────────────────
  v_validation := public.g41_kilit_dogrula(v_org, v_lottery);
  v_hatalar := v_validation->'hatalar';
  v_uyarilar := coalesce(v_validation->'uyarilar', '[]'::jsonb);

  if jsonb_array_length(v_hatalar) > 0 then
    raise exception 'kilit_dogrulama' using detail = v_hatalar::text;
  end if;

  v_criteria := v_lottery.criteria;
  v_age_groups := coalesce(v_criteria->'age_groups', '[]'::jsonb);
  v_ref_date := (v_criteria->>'reference_date')::date;
  v_template := v_criteria->>'template';
  v_class_cap_max := coalesce((v_criteria->>'class_capacity_max')::int, 20);
  v_family_unit := coalesce((v_criteria->>'family_unit')::boolean, false);
  v_priority_tiers := coalesce(v_criteria->'priority_tiers', '[]'::jsonb);
  v_total_priority_tiers := jsonb_array_length(v_priority_tiers);

  -- ══════════════════ §5.2 md.3: entries + entry_secrets (E6) ═══════════
  -- 3a) havuzda ARTIK olmayan (silinmiş/havuz-dışına alınmış/çekilmiş)
  --     eski entries satırları SİLİNİR (cascade secrets'i de siler).
  delete from lottery_entries e
  where e.lottery_id = v_lottery_id
    and not exists (
      select 1 from public.g41_kilit_havuz(v_org, v_lottery.location_id, v_lottery.period, v_age_groups, v_ref_date) h
      where h.application_id = e.application_id
    );

  -- 3b) YENİ adaylara numara: "su seviyesi"nden (max+1), gen_random_bytes
  --     SIRALI (rastgele permütasyon — ilk kilitte v_old_max_no=0, TÜM
  --     havuz "yeni" sayılır). Düzeltme turu 1 (B7, kontrolör kararı):
  --     başlangıç noktası ARTIK `lottery_entries`in O ANKİ max()'i DEĞİL,
  --     `lotteries.max_candidate_no` (yalnız artan tarihsel su seviyesi) —
  --     en yüksek numaralı aday 3a'da silinmiş olsa bile numara YENİDEN
  --     KULLANILMAZ (bkz. section 0 başlığı).
  v_old_max_no := v_lottery.max_candidate_no;

  insert into lottery_entries (
    organization_id, lottery_id, application_id, candidate_no, age_group_key, position,
    tier_index, family_group_no, draw_together, class_preference, gender, age_months,
    age_bucket, preferred_class_ids, name_commitment, se_commitment, initials
  )
  select
    v_org, v_lottery_id, h.application_id,
    v_old_max_no + row_number() over (order by gen_random_bytes(8)),
    h.age_group_key, h.lottery_position,
    0, null, h.draw_together, h.class_preference, h.gender, h.age_months,
    'kucuk', '{}'::uuid[], '', '', '.'
  from public.g41_kilit_havuz(v_org, v_lottery.location_id, v_lottery.period, v_age_groups, v_ref_date) h
  where not exists (
    select 1 from lottery_entries e2 where e2.lottery_id = v_lottery_id and e2.application_id = h.application_id
  );
  get diagnostics v_new_count = row_count;
  v_new_max_no := v_old_max_no + v_new_count;

  -- 3c) KORUNAN (kalan) adayların temel alanları TAZELENİR (candidate_no/
  --     nonce/access_code KORUNUR — bu UPDATE onlara dokunmaz); yeni
  --     eklenenler için de aynı değerleri (zaten doğru) yeniden yazar —
  --     zararsız no-op.
  update lottery_entries e
  set age_group_key = h.age_group_key,
      position = h.lottery_position,
      draw_together = h.draw_together,
      class_preference = h.class_preference,
      gender = h.gender,
      age_months = h.age_months
  from public.g41_kilit_havuz(v_org, v_lottery.location_id, v_lottery.period, v_age_groups, v_ref_date) h
  where e.lottery_id = v_lottery_id and e.application_id = h.application_id;

  -- 3d) family_group_no — 1'den, candidate_no ASC ilk görülme sırası.
  update lottery_entries set family_group_no = null where lottery_id = v_lottery_id;

  with fam_first as (
    select a.family_group_id, min(e.candidate_no) as first_no
    from lottery_entries e
    join applications a on a.id = e.application_id
    where e.lottery_id = v_lottery_id and a.family_group_id is not null
    group by a.family_group_id
  ),
  fam_numbered as (
    select family_group_id, dense_rank() over (order by first_no asc) as fam_no
    from fam_first
  )
  update lottery_entries e
  set family_group_no = fn.fam_no
  from applications a
  join fam_numbered fn on fn.family_group_id = a.family_group_id
  where e.application_id = a.id and e.lottery_id = v_lottery_id;

  -- 3e) tier_index — §5.4-5c formülü, kader bağlaması HARİÇ (o töre anında).
  --     Bilet = aynı grup + aynı family_group_no + draw_together (family_
  --     unit açıkken); aksi hâlde tekil bilet. Bilet TÜM üyeleri bir
  --     priority_tiers[k]'nın TÜM anahtarlarını taşıyorsa (§5.4-5c "bilet
  --     üyelerinin TÜMÜ katman anahtarlarını taşıyorsa") ilk uyan k (+1
  --     kaydırma, index 0 sibling_placed'a ayrılmıştır — yalnız kader
  --     bağlamayla, ÇEKİLİŞTE atanır); yoksa rest indeksi. Düzeltme turu 1
  --     (B2, kontrolör kararı): `grp` CTE'sine `e.position='havuz'` eklendi
  --     — motorun KENDİ bilet-kurma CTE'si (20260829120000_g41_motor.sql
  --     "(b) Havuz → biletler") YALNIZ havuz adaylarını biletler, doğrudan
  --     HİÇ tier okumaz (bkz. o dosyanın "(a) Doğrudan" bloğu). Bu filtre
  --     OLMADAN aynı aile grubunda 1 doğrudan + 1 havuz kardeş varsa, ikisi
  --     AYNI bilete (family_group_no) karışıyor ve doğrudan kardeşin
  --     bayrakları havuz kardeşin tier'ını YANLIŞ etkileyebiliyordu (motorla
  --     TUTARSIZ). Doğrudan adaylar bu döngüden TAMAMEN dışlanır — payload
  --     şeması yine de HER adayda `tier` alanı ister (g41_payload_text),
  --     bu yüzden döngü SONRASI doğrudan adaylara sabit "rest" indeksi
  --     (`v_total_priority_tiers + 1`) yazılır (motor bu değeri asla
  --     OKUMAZ — yalnız payload biçim bütünlüğü için).
  for v_group_key in select distinct age_group_key from lottery_entries where lottery_id = v_lottery_id
  loop
    with grp as (
      select e.id, e.candidate_no, e.family_group_no, e.draw_together, a.priority_flags
      from lottery_entries e
      join applications a on a.id = e.application_id
      where e.lottery_id = v_lottery_id and e.age_group_key = v_group_key and e.position = 'havuz'
    ),
    keyed as (
      select
        case when v_family_unit and draw_together and family_group_no is not null
          then 'F:' || family_group_no::text else 'S:' || id::text end as ticket_key,
        id, priority_flags
      from grp
    ),
    per_ticket as (
      select ticket_key, jsonb_agg(id) as member_ids, jsonb_agg(priority_flags) as member_flags
      from keyed group by ticket_key
    )
    select coalesce(jsonb_agg(jsonb_build_object(
        'ticket_key', ticket_key, 'member_ids', member_ids, 'member_flags', member_flags
      )), '[]'::jsonb)
    into v_tickets
    from per_ticket;

    for v_ticket in select * from jsonb_array_elements(v_tickets)
    loop
      v_tier_idx := v_total_priority_tiers + 1; -- rest (varsayılan)
      for v_i in 0 .. v_total_priority_tiers - 1 loop
        v_tier_keys := v_priority_tiers -> v_i;
        if not exists (
          select 1
          from jsonb_array_elements(v_ticket->'member_flags') mf
          cross join jsonb_array_elements_text(v_tier_keys) k
          where coalesce((mf->>k)::boolean, false) = false
        ) then
          v_tier_idx := v_i + 1;
          exit;
        end if;
      end loop;

      update lottery_entries
      set tier_index = v_tier_idx
      where id in (select (m)::uuid from jsonb_array_elements_text(v_ticket->'member_ids') m);
    end loop;
  end loop;

  update lottery_entries
  set tier_index = v_total_priority_tiers + 1
  where lottery_id = v_lottery_id and position = 'dogrudan';

  -- 3f) age_bucket — grup içi medyan (age_months ASC, candidate_no ASC).
  for v_group_key in select distinct age_group_key from lottery_entries where lottery_id = v_lottery_id
  loop
    select count(*) into v_n from lottery_entries where lottery_id = v_lottery_id and age_group_key = v_group_key;
    v_median_idx := (v_n - 1) / 2;

    select age_months into v_median_val
    from lottery_entries
    where lottery_id = v_lottery_id and age_group_key = v_group_key
    order by age_months asc, candidate_no asc
    offset v_median_idx limit 1;

    v_median_by_group := jsonb_set(v_median_by_group, array[v_group_key], to_jsonb(v_median_val), true);

    update lottery_entries
    set age_bucket = case when age_months > v_median_val then 'buyuk' else 'kucuk' end
    where lottery_id = v_lottery_id and age_group_key = v_group_key;
  end loop;

  -- 3g) preferred_class_ids — grubun class_ids'iyle kesişim, class_ids sırasında.
  update lottery_entries e
  set preferred_class_ids = coalesce((
    select array_agg(t.cid_text::uuid order by t.ord)
    from jsonb_array_elements_text(
      coalesce((select g->'class_ids' from jsonb_array_elements(v_age_groups) g
                 where g->>'key' = e.age_group_key limit 1), '[]'::jsonb)
    ) with ordinality as t(cid_text, ord)
    where t.cid_text::uuid = any(a.preferred_class_ids)
  ), '{}'::uuid[])
  from applications a
  where e.application_id = a.id and e.lottery_id = v_lottery_id;

  -- 3h) entry_secrets — YENİ adaylara nonce (16 hex) + access_code (8
  --     karakter, ABCDEFGHJKMNPQRSTUVWXYZ23456789, rejection-sampling —
  --     20260825150000_g30_on_kayit_sema.sql:594-609 tracking_code kalıbı
  --     AYNEN); KORUNAN adaylar dokunulmaz (E6). Düzeltme turu 1 (B9,
  --     kontrolör kararı): 10 denemede tekil kod bulunamazsa döngü artık
  --     ÇARPIŞAN kodla SESSİZCE INSERT'e DÜŞMÜYOR (bu, unique index
  --     ihlaliyle HAM 23505 fırlatırdı) — `verify_code` üretecinin AYNI
  --     tükenme deseniyle `kod_uretilemedi` (temiz iş kuralı hatası) fırlatır.
  for v_new_entry in
    select e.id as entry_id, a.special_education
    from lottery_entries e
    join applications a on a.id = e.application_id
    where e.lottery_id = v_lottery_id
      and not exists (select 1 from lottery_entry_secrets s where s.entry_id = e.id)
  loop
    v_attempt2 := 0;
    loop
      v_access_code := '';
      for v_i2 in 1..8 loop
        loop
          v_bayt := get_byte(gen_random_bytes(1), 0);
          exit when v_bayt < (256 / length(v_charset))::int * length(v_charset);
        end loop;
        v_access_code := v_access_code || substr(v_charset, (v_bayt % length(v_charset)) + 1, 1);
      end loop;
      exit when not exists (
        select 1 from lottery_entry_secrets where organization_id = v_org and access_code = v_access_code
      );
      v_attempt2 := v_attempt2 + 1;
      if v_attempt2 > 10 then
        raise exception 'kod_uretilemedi';
      end if;
    end loop;

    insert into lottery_entry_secrets (organization_id, entry_id, nonce, access_code, special_education)
    values (v_org, v_new_entry.entry_id, encode(gen_random_bytes(8), 'hex'), v_access_code, v_new_entry.special_education);
  end loop;

  update lottery_entry_secrets s
  set special_education = a.special_education
  from lottery_entries e, applications a
  where s.entry_id = e.id and e.application_id = a.id and e.lottery_id = v_lottery_id;

  -- 3i) name_commitment/se_commitment/initials (§5.0) — nonce'a bağlı,
  --     bu yüzden entry_secrets'ten SONRA hesaplanır.
  update lottery_entries e
  set
    name_commitment = encode(digest(
      convert_to(s.nonce, 'UTF8') || convert_to('|', 'UTF8') || convert_to(a.child_first_name, 'UTF8') ||
      convert_to('|', 'UTF8') || convert_to(a.child_last_name, 'UTF8') || convert_to('|', 'UTF8') ||
      convert_to(to_char(a.birth_date, 'YYYY-MM-DD'), 'UTF8'), 'sha256'), 'hex'),
    se_commitment = encode(digest(
      convert_to(s.nonce, 'UTF8') || convert_to('|se=', 'UTF8') ||
      convert_to(case when a.special_education then '1' else '0' end, 'UTF8'), 'sha256'), 'hex'),
    -- Düzeltme turu 2 (madde 6, kontrolör kararı — TEK-isim formülü
    -- EKSİKTİ): initials AD+SOYAD'ın İKİ ilk grafemini de taşır (örn.
    -- "Irmak İnce" -> "I.İ." — yaygın "baş harfler" anlamı; §5.0'ın "ilk
    -- grafem" ifadesi TEK isim İÇİN AYNEN uygulanır, iki isme AYRI AYRI).
    -- Türkçe büyütme kuralı (ı->I noktasız, i->İ noktalı) HER İKİ parçaya
    -- da uygulanır — soyadı zaten büyük başlıyorsa (ör. "İnce") `upper()`
    -- onu DEĞİŞTİRMEZ (idempotent), ELSE dalı yeterli.
    initials = (case
      when left(a.child_first_name, 1) = 'i' then 'İ'
      when left(a.child_first_name, 1) = 'ı' then 'I'
      else upper(left(a.child_first_name, 1))
    end) || '.' || (case
      when left(a.child_last_name, 1) = 'i' then 'İ'
      when left(a.child_last_name, 1) = 'ı' then 'I'
      else upper(left(a.child_last_name, 1))
    end) || '.'
  from applications a, lottery_entry_secrets s
  where e.application_id = a.id and s.entry_id = e.id and e.lottery_id = v_lottery_id;

  select count(*) into v_entry_count from lottery_entries where lottery_id = v_lottery_id;

  -- ══════════════════ §5.2 md.4: rules_hash ═══════════════════════════
  v_rules_hash := encode(digest(public.g41_canonical_json(v_criteria), 'sha256'), 'hex');

  -- ══════════════════ §5.2 md.5: payload (kanonik) ═══════════════════
  for v_group, v_g_ord in
    select g, ord from jsonb_array_elements(v_age_groups) with ordinality as t(g, ord)
  loop
    v_group_key := v_group->>'key';
    v_quota := (v_group->>'quota')::int;
    v_reserve_count := (v_group->>'reserve_count')::int;

    select (gr->>'direct')::int, (gr->>'se_count')::int
    into v_g_direct, v_g_se
    from jsonb_array_elements(v_validation->'gruplar') gr
    where gr->>'key' = v_group_key;

    select coalesce(jsonb_agg(jsonb_build_object(
        'class_id', c.id, 'effective_cap', least(coalesce(c.capacity, v_class_cap_max), v_class_cap_max)
      ) order by t.ord), '[]'::jsonb)
    into v_g_classes
    from jsonb_array_elements_text(coalesce(v_group->'class_ids', '[]'::jsonb)) with ordinality as t(cid, ord)
    join classes c on c.id = t.cid::uuid and c.organization_id = v_org;

    v_groups_payload := v_groups_payload || jsonb_build_array(jsonb_build_object(
      'key', v_group_key, 'quota', v_quota, 'reserve_count', v_reserve_count,
      'direct_count', coalesce(v_g_direct, 0), 'se_count', coalesce(v_g_se, 0),
      'median', coalesce((v_median_by_group->>v_group_key)::int, 0), 'classes', v_g_classes));
  end loop;

  select coalesce(jsonb_agg(
      (jsonb_build_object(
        'no', e.candidate_no, 'group', e.age_group_key, 'position', e.position,
        'together', e.draw_together, 'class_pref', e.class_preference, 'tier', e.tier_index,
        'gender', e.gender, 'age_months', e.age_months, 'bucket', e.age_bucket,
        'pref_classes', to_jsonb(e.preferred_class_ids), 'name_c', e.name_commitment, 'se_c', e.se_commitment
      ) || case when e.family_group_no is not null
             then jsonb_build_object('family_no', e.family_group_no)
             else '{}'::jsonb end)
      order by e.candidate_no), '[]'::jsonb)
  into v_entries_payload
  from lottery_entries e
  where e.lottery_id = v_lottery_id;

  select coalesce(jsonb_agg(jsonb_build_object(
      'no', e1.candidate_no, 'other_no', e2.candidate_no, 'kind', cr.kind)), '[]'::jsonb)
  into v_requests_payload
  from application_class_requests cr
  join lottery_entries e1 on e1.lottery_id = v_lottery_id and e1.application_id = cr.application_id
  join lottery_entries e2 on e2.lottery_id = v_lottery_id and e2.application_id = cr.other_application_id
  where cr.organization_id = v_org and cr.period = v_lottery.period;

  v_payload := jsonb_build_object(
    'version', 2, 'rules', v_criteria, 'rules_hash', v_rules_hash,
    'groups', v_groups_payload, 'entries', v_entries_payload, 'requests', v_requests_payload
  );

  v_payload_text := public.g41_payload_text(v_payload);
  v_payload_hash := encode(digest(v_payload_text, 'sha256'), 'hex');

  -- lock_no artışı SNAPSHOT'TAN ÖNCE (global kısıtlar); ilk kilit=1.
  v_lock_no := v_lottery.lock_no + 1;

  insert into lottery_snapshots (organization_id, lottery_id, lock_no, payload, payload_hash)
  values (v_org, v_lottery_id, v_lock_no, v_payload, v_payload_hash);

  -- ══════════════════ §5.2 md.6: school_seed/seed_hash/beacon_round ═══
  v_seed := gen_random_bytes(32);
  v_seed_hash := encode(digest(v_seed, 'sha256'), 'hex');

  insert into lottery_secrets (organization_id, lottery_id, school_seed)
  values (v_org, v_lottery_id, v_seed)
  on conflict (lottery_id) do update set school_seed = excluded.school_seed;

  v_beacon_round := floor((extract(epoch from v_lottery.ceremony_at) - 1692803367) / 3)::bigint + 1;

  if v_lottery.verify_code is null then
    v_verify_set := false;
    for v_attempt in 1..5 loop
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
  else
    v_verify_code := v_lottery.verify_code;
  end if;

  -- NOT: `payload_hash` `lotteries`in KENDİ kolonu DEĞİLDİR (yalnız
  -- `lottery_snapshots.payload_hash` — Görev 2 şeması AYNEN, teyit
  -- edilmiş) — dönüş değerinde/olaylarda yerel `v_payload_hash`
  -- değişkeninden geçirilir, tabloya AYRICA yazılmaz. Düzeltme turu 1
  -- (B1, kontrolör kararı): `ceremony_stage`/`draw_failed_at` BURADA
  -- sıfırlanır — önceki (unlock edilmiş) kilit döngüsünde tören BAŞLAMIŞ
  -- ya da BAŞARISIZ olmuş olabilir (`lottery_set_stage`), `unlock` bu iki
  -- alana DOKUNMAZ (§5.6 kapsamı dışı) — TAZE bir kilit HER ZAMAN tören
  -- evresini `bekliyor`dan başlatmalı (tutarlılık: `lottery_reschedule`
  -- de AYNI şekilde `bekliyor`a döner).
  update lotteries set
    lock_no = v_lock_no,
    rules_hash = v_rules_hash,
    seed_hash = v_seed_hash,
    beacon_round = v_beacon_round,
    beacon_chain = 'quicknet',
    locked_at = now(),
    status = 'locked',
    ceremony_stage = 'bekliyor',
    draw_failed_at = null,
    max_candidate_no = v_new_max_no
  where id = v_lottery_id;

  -- ══════════════════ §5.2 md.7: olaylar ═══════════════════════════
  select coalesce(max(seq), 0) into v_seq from lottery_events where lottery_id = v_lottery_id;

  insert into lottery_events (organization_id, lottery_id, seq, kind, payload) values
    (v_org, v_lottery_id, v_seq + 1, 'locked', jsonb_build_object(
      'lock_no', v_lock_no, 'entry_count', v_entry_count, 'rules_hash', v_rules_hash,
      'payload_hash', v_payload_hash, 'seed_hash', v_seed_hash,
      'groups', v_validation->'gruplar')),
    (v_org, v_lottery_id, v_seq + 2, 'beacon_pinned', jsonb_build_object(
      'chain', 'quicknet', 'round', v_beacon_round, 'ceremony_at', v_lottery.ceremony_at));

  -- ══════════════════ §5.2 md.8: audit ═══════════════════════════
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'lottery.locked', 'lottery', v_lottery_id,
          jsonb_build_object('lock_no', v_lock_no, 'entry_count', v_entry_count));

  return jsonb_build_object(
    'lock_no', v_lock_no, 'entry_count', v_entry_count, 'payload_hash', v_payload_hash,
    'seed_hash', v_seed_hash, 'beacon_round', v_beacon_round, 'verify_code', v_verify_code,
    'uyarilar', v_uyarilar
  );
end;
$$;

revoke execute on function public.lottery_lock(jsonb) from public;
revoke execute on function public.lottery_lock(jsonb) from anon;
revoke execute on function public.lottery_lock(jsonb) from authenticated;
-- Düzeltme turu 1 (Gözlem i, kontrolör kararı): spec §4.6 tablosu bu
-- dört RPC için grant='authenticated' der (service_role YOK — yalnız
-- lottery_draw/lottery_set_stage service_role'e özgü). Supabase'in
-- service_role'e varsayılan olarak tanıdığı EXECUTE (20260828260000
-- BÖLÜM A yorumu: "service_role BİLİNÇLİ OLARAK DIŞARIDA" — G40
-- default-priv revoke'u service_role'ü KAPSAMAZ) AÇIKÇA alınır — bu
-- motor yardımcılarının (g41_pii_ihlali_var_mi vb.) ZATEN kullandığı
-- AYNI dörtlü desen.
revoke execute on function public.lottery_lock(jsonb) from service_role;
grant execute on function public.lottery_lock(jsonb) to authenticated;


-- ════════════════════════════════════════════════════════════════════
-- 7. lottery_unlock(p) — §5.6 AYNEN.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.lottery_unlock(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_org uuid;
  v_lottery_id uuid;
  v_lottery lotteries%rowtype;
  v_reason_code text;
  v_note text;
  v_new_unlock_count int;
  v_prev_payload_hash text;
begin
  begin
    v_org := (p->>'organization_id')::uuid;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;
  if v_org is null then
    raise exception 'gecersiz_girdi';
  end if;

  if not public.role_can(coalesce(public.current_role(v_org), ''), 'lottery.manage') then
    raise exception 'yetkisiz';
  end if;
  if not exists (
    select 1 from subscriptions where organization_id = v_org and status in ('active','trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;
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

  if v_lottery.location_id not in (select public.current_location_ids(v_org)) then
    raise exception 'yetkisiz';
  end if;

  if v_lottery.status = 'approved' then
    raise exception 'kura_onaylandi';
  elsif v_lottery.status <> 'locked' then
    raise exception 'gecersiz_durum';
  end if;

  if now() >= v_lottery.ceremony_at then
    raise exception 'toren_saati_gecti';
  end if;

  v_reason_code := p->>'unlock_reason_code';
  if v_reason_code is null or v_reason_code not in ('gec_basvuru', 'geri_cekme', 'veri_duzeltme', 'kural_duzeltme', 'diger') then
    raise exception 'gecersiz_girdi';
  end if;

  v_note := nullif(trim(coalesce(p->>'unlock_note', '')), '');
  if v_note is not null and length(v_note) > 500 then
    raise exception 'gecersiz_girdi';
  end if;

  -- SİLER: lottery_secrets (school_seed). KORUR: lottery_snapshots
  -- (tarihçe), lottery_entries + lottery_entry_secrets (E6).
  delete from lottery_secrets where lottery_id = v_lottery_id;

  -- withdrawn_after_lock=true başvurular status:='withdrawn' olur, bayrak
  -- sıfırlanır. Düzeltme turu 1 (B8, kontrolör kararı): `location_id`
  -- filtresi eklendi — AYNI org+dönemde BİRDEN ÇOK lokasyonun kendi
  -- kurası olabilir (çok-kampüslü okul); filtre yalnız period'a dayansaydı
  -- BAŞKA bir lokasyonun (bu kuranın kilidini açmayla İLGİSİZ) withdrawn_
  -- after_lock bayraklı başvuruları da yanlışlıkla etkilenirdi.
  update applications
  set status = 'withdrawn', withdrawn_after_lock = false
  where organization_id = v_org and period = v_lottery.period
    and location_id = v_lottery.location_id and withdrawn_after_lock = true;

  v_new_unlock_count := v_lottery.unlock_count + 1;

  -- `payload_hash` `lotteries`in kolonu DEĞİLDİR (yalnız `lottery_
  -- snapshots.payload_hash`, Görev 2 şeması) — önceki olay için o tabloda,
  -- BU kilidin (v_lottery.lock_no) snapshot satırından okunur.
  select ls.payload_hash into v_prev_payload_hash
  from lottery_snapshots ls
  where ls.lottery_id = v_lottery_id and ls.lock_no = v_lottery.lock_no;

  -- Düzeltme turu 2 (madde 2, kontrolör kararı): `ceremony_stage`/`draw_
  -- failed_at` de sıfırlanır — aksi hâlde evre ilerletilmiş (ör.
  -- `salon_girisi`) bir kilit açılınca `status='draft'` olmasına RAĞMEN
  -- kamuya açık tören ekranı hâlâ "salon girişi" gösterirdi (bir DRAFT
  -- kurada tören sahnede DEVAM ediyormuş YANILSAMASI). `lottery_lock`ın
  -- KENDİ reset'i (düzeltme turu 1, B1) bunu YENİDEN kilitte zaten
  -- yapıyordu — burada AYRICA yapılmasının nedeni: unlock SONRASI ama
  -- relock ÖNCESİ geçen sürede (kura draft'ta beklerken) evre bilgisi
  -- YANLIŞ kalmasın.
  update lotteries set
    seed_hash = null, rules_hash = null, beacon_round = null, locked_at = null,
    unlock_count = v_new_unlock_count,
    status = 'draft',
    ceremony_stage = 'bekliyor',
    draw_failed_at = null
  where id = v_lottery_id;

  insert into lottery_events (organization_id, lottery_id, seq, kind, payload)
  select v_org, v_lottery_id, coalesce(max(seq), 0) + 1, 'unlocked', jsonb_build_object(
    'reason_code', v_reason_code, 'unlock_count', v_new_unlock_count,
    'previous', jsonb_build_object(
      'rules_hash', v_lottery.rules_hash, 'payload_hash', v_prev_payload_hash,
      'seed_hash', v_lottery.seed_hash, 'beacon_round', v_lottery.beacon_round, 'lock_no', v_lottery.lock_no))
  from lottery_events where lottery_id = v_lottery_id;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'lottery.unlocked', 'lottery', v_lottery_id,
          jsonb_build_object('reason_code', v_reason_code, 'note', v_note, 'unlock_count', v_new_unlock_count));

  return jsonb_build_object('unlock_count', v_new_unlock_count);
end;
$$;

revoke execute on function public.lottery_unlock(jsonb) from public;
revoke execute on function public.lottery_unlock(jsonb) from anon;
revoke execute on function public.lottery_unlock(jsonb) from authenticated;
-- Düzeltme turu 1 (Gözlem i, kontrolör kararı): spec §4.6 tablosu bu
-- dört RPC için grant='authenticated' der (service_role YOK — yalnız
-- lottery_draw/lottery_set_stage service_role'e özgü). Supabase'in
-- service_role'e varsayılan olarak tanıdığı EXECUTE (20260828260000
-- BÖLÜM A yorumu: "service_role BİLİNÇLİ OLARAK DIŞARIDA" — G40
-- default-priv revoke'u service_role'ü KAPSAMAZ) AÇIKÇA alınır — bu
-- motor yardımcılarının (g41_pii_ihlali_var_mi vb.) ZATEN kullandığı
-- AYNI dörtlü desen.
revoke execute on function public.lottery_unlock(jsonb) from service_role;
grant execute on function public.lottery_unlock(jsonb) to authenticated;


-- ════════════════════════════════════════════════════════════════════
-- 8. lottery_reschedule(p) — §3 AYNEN.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.lottery_reschedule(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_org uuid;
  v_lottery_id uuid;
  v_lottery lotteries%rowtype;
  v_new_ceremony_at timestamptz;
  v_new_planned_date date;
  v_reason_code text;
  v_note text;
  v_old_round bigint;
  v_new_round bigint;
begin
  begin
    v_org := (p->>'organization_id')::uuid;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;
  if v_org is null then
    raise exception 'gecersiz_girdi';
  end if;

  if not public.role_can(coalesce(public.current_role(v_org), ''), 'lottery.manage') then
    raise exception 'yetkisiz';
  end if;
  if not exists (
    select 1 from subscriptions where organization_id = v_org and status in ('active','trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;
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

  if v_lottery.location_id not in (select public.current_location_ids(v_org)) then
    raise exception 'yetkisiz';
  end if;

  if v_lottery.status = 'approved' then
    raise exception 'kura_onaylandi';
  elsif v_lottery.status <> 'locked' then
    raise exception 'gecersiz_durum';
  end if;

  begin
    v_new_ceremony_at := (p->>'ceremony_at')::timestamptz;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;
  if v_new_ceremony_at is null then
    raise exception 'gecersiz_girdi';
  end if;

  if v_new_ceremony_at <= now() + interval '10 minutes' then
    raise exception 'erteleme_araligi';
  end if;

  v_reason_code := p->>'reschedule_reason_code';
  if v_reason_code is null or v_reason_code not in ('salon_gecikmesi', 'teknik_ariza', 'okul_karari', 'diger') then
    raise exception 'gecersiz_girdi';
  end if;

  v_note := nullif(trim(coalesce(p->>'reschedule_note', '')), '');
  if v_note is not null and length(v_note) > 500 then
    raise exception 'gecersiz_girdi';
  end if;

  v_old_round := v_lottery.beacon_round;
  v_new_round := floor((extract(epoch from v_new_ceremony_at) - 1692803367) / 3)::bigint + 1;
  v_new_planned_date := (v_new_ceremony_at at time zone 'Europe/Istanbul')::date;

  -- entries/tohum/hash'ler DEĞİŞMEZ; yalnız saat/round/stage.
  update lotteries set
    ceremony_at = v_new_ceremony_at,
    planned_date = v_new_planned_date,
    beacon_round = v_new_round,
    ceremony_stage = 'bekliyor'
  where id = v_lottery_id;

  insert into lottery_events (organization_id, lottery_id, seq, kind, payload)
  select v_org, v_lottery_id, coalesce(max(seq), 0) + 1, 'rescheduled', jsonb_build_object(
    'old_ceremony_at', v_lottery.ceremony_at, 'new_ceremony_at', v_new_ceremony_at,
    'old_round', v_old_round, 'new_round', v_new_round, 'reason_code', v_reason_code)
  from lottery_events where lottery_id = v_lottery_id;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'lottery.rescheduled', 'lottery', v_lottery_id,
          jsonb_build_object('reason_code', v_reason_code, 'note', v_note,
                              'old_ceremony_at', v_lottery.ceremony_at, 'new_ceremony_at', v_new_ceremony_at));

  return jsonb_build_object('ceremony_at', v_new_ceremony_at, 'beacon_round', v_new_round);
end;
$$;

revoke execute on function public.lottery_reschedule(jsonb) from public;
revoke execute on function public.lottery_reschedule(jsonb) from anon;
revoke execute on function public.lottery_reschedule(jsonb) from authenticated;
-- Düzeltme turu 1 (Gözlem i, kontrolör kararı): spec §4.6 tablosu bu
-- dört RPC için grant='authenticated' der (service_role YOK — yalnız
-- lottery_draw/lottery_set_stage service_role'e özgü). Supabase'in
-- service_role'e varsayılan olarak tanıdığı EXECUTE (20260828260000
-- BÖLÜM A yorumu: "service_role BİLİNÇLİ OLARAK DIŞARIDA" — G40
-- default-priv revoke'u service_role'ü KAPSAMAZ) AÇIKÇA alınır — bu
-- motor yardımcılarının (g41_pii_ihlali_var_mi vb.) ZATEN kullandığı
-- AYNI dörtlü desen.
revoke execute on function public.lottery_reschedule(jsonb) from service_role;
grant execute on function public.lottery_reschedule(jsonb) to authenticated;


-- ════════════════════════════════════════════════════════════════════
-- 9. lottery_set_stage(p) — §3 AYNEN; YALNIZ service_role (kontrolör g).
--    p = {organization_id, actor_id, lottery_id, stage?, failed?}. Kapılar
--    actor_id üzerinden g41_actor_role/g41_actor_location_ids ile işletilir
--    (auth.uid() service_role bağlamında YOKTUR — §4.6).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.lottery_set_stage(p jsonb)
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
  v_stage text;
  v_failed boolean;
begin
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

  if not public.role_can(coalesce(public.g41_actor_role(v_org, v_actor_id), ''), 'lottery.manage') then
    raise exception 'yetkisiz';
  end if;
  if not exists (
    select 1 from subscriptions where organization_id = v_org and status in ('active','trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;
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

  if v_lottery.location_id not in (select public.g41_actor_location_ids(v_org, v_actor_id)) then
    raise exception 'yetkisiz';
  end if;

  v_stage := p->>'stage';
  -- 'cekildi' YALNIZ lottery_draw yazar (Görev 9) — bu RPC'ye YASAK.
  if v_stage is not null and v_stage not in ('bekliyor', 'baslatildi', 'beacon_bekleniyor', 'salon_girisi') then
    raise exception 'gecersiz_girdi';
  end if;

  begin
    v_failed := (p->>'failed')::boolean;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;
  v_failed := coalesce(v_failed, false);

  if v_stage is null and not v_failed then
    raise exception 'gecersiz_girdi';
  end if;

  if v_lottery.status <> 'locked' then
    raise exception 'gecersiz_durum';
  end if;

  if v_stage is not null then
    -- Düzeltme turu 1 (B1, kontrolör kararı): iki YENİDEN-DENEME geçişi
    -- eklendi — `beacon_bekleniyor→baslatildi` ve `salon_girisi→baslatildi`
    -- (tören beacon/salon aşamasında TIKANIP başarısız olduysa, personel
    -- `lottery_lock`a hiç gitmeden — tam bir unlock/relock DÖNGÜSÜ
    -- olmadan — "Töreni Başlat"ı yeniden deneyebilir; EF'in K8 akışı bunu
    -- gerektirir). `cekildi` TERMİNAL kalır — bu RPC'ye zaten hiçbir
    -- geçiş YAZDIRILAMAZ (aşağıdaki `v_stage not in (...)` kapısı), bu
    -- yüzden `cekildi`den ÇIKAN bir geçiş de YOKTUR (matris genişlemesi
    -- yalnız `baslatildi`YA dönüşü kapsar).
    --
    -- Düzeltme turu 2 (B1 deliği, kontrolör kararı): geçiş denetimi artık
    -- İDEMPOTENT — `hedef = mevcut evre` HER ZAMAN no-op başarıdır (matris
    -- kontrolüne HİÇ girmez). EF'in draw akışı şöyle: `set_stage(
    -- 'baslatildi')` → relay çağrıları → `lottery_draw`. Draw BEKLENMEYEN
    -- bir hatayla düşerse (örn. ağ zaman aşımı, EF'in KENDİSİ çökerse)
    -- evre `baslatildi`DA TAKILI KALIR (ne `beacon_bekleniyor`e ne
    -- `salon_girisi`e hiç ulaşılmamış olabilir) — personelin YENİDEN
    -- DENEMESİ AYNI `set_stage('baslatildi')` çağrısını tekrar gönderir,
    -- eski matris bunu `baslatildi→baslatildi` olarak GEÇERSİZ sayıp
    -- `gecersiz_durum` fırlatıyordu (personel tören ekranında SIKIŞIP
    -- kalıyordu — unlock/relock'a MECBUR bırakan bir delik). Düzeltme turu
    -- 3 (kontrolör kararı — önceki yorum YANLIŞTI): `cekildi` hedefi bu
    -- idempotent dala HİÇ ULAŞAMAZ — `v_stage` üstteki allowlist kapısında
    -- (`v_stage not in ('bekliyor','baslatildi','beacon_bekleniyor',
    -- 'salon_girisi')` → `gecersiz_girdi`) DAHA ÖNCE reddedilir; yani
    -- `cekildi→cekildi` senaryosu "teorik ama zararsız" DEĞİL, YAPISAL
    -- OLARAK İMKANSIZDIR (bu satıra `v_stage='cekildi'` ile asla girilemez).
    if v_stage <> v_lottery.ceremony_stage then
      if not (
        (v_lottery.ceremony_stage = 'bekliyor' and v_stage = 'baslatildi')
        or (v_lottery.ceremony_stage = 'baslatildi' and v_stage in ('beacon_bekleniyor', 'salon_girisi'))
        or (v_lottery.ceremony_stage = 'beacon_bekleniyor' and v_stage in ('salon_girisi', 'baslatildi'))
        or (v_lottery.ceremony_stage = 'salon_girisi' and v_stage = 'baslatildi')
      ) then
        raise exception 'gecersiz_durum';
      end if;
      update lotteries set ceremony_stage = v_stage where id = v_lottery_id;
    end if;
  end if;

  if v_failed then
    update lotteries set draw_failed_at = now() where id = v_lottery_id;
  end if;

  return jsonb_build_object('ceremony_stage', coalesce(v_stage, v_lottery.ceremony_stage), 'failed', v_failed);
end;
$$;

revoke execute on function public.lottery_set_stage(jsonb) from public;
revoke execute on function public.lottery_set_stage(jsonb) from anon;
revoke execute on function public.lottery_set_stage(jsonb) from authenticated;
grant execute on function public.lottery_set_stage(jsonb) to service_role;
