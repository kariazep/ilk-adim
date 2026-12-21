-- G41 Görev 5 (docs/superpowers/specs/2026-08-27-kura-v2-design.md §5.4 md.6-9,
-- E3, E13) — kural motorunun DAĞITIM (sınıf atama) yarısı. `lottery_engine`
-- Görev 4'ün (20260829120000_g41_motor.sql) tanımını `create or replace` ile
-- GENİŞLETİR: ÇEKİLİŞ bölümü (a-e, sonuç/waitlisted/result_hash/tiers) BİREBİR
-- KOPYADIR (davranış/hash literalleri DEĞİŞMEDİ — kontrolör eki (a)); dosya
-- SONUNA dağıtım eklenir (p_secrets doluysa). Yeni yardımcı: `g41_assignment_
-- text(jsonb)` (§5.4 md.6 satırı: `<group>|<rank>|<no>|<class_id>`, yalnız
-- placed — g41_result_text kalıbı AYNEN, WITH ORDINALITY, ayrı fonksiyon).
--
-- ═══════════════════ p_secrets sözleşmesi (§5 girişi, kontrolör eki (e)) ═══
-- `p_secrets = {se: {"<candidate_no>": true|false, ...}}`.
--   • `p_secrets` NULL, YA DA `p_secrets ? 'se'` YANLIŞ, YA DA `p_secrets->'se'`
--     json `null` → dağıtım ATLANIR (çekiliş-yalnız mod, E13 tarayıcı ikizi
--     sözleşmesi) — dönüş ÇEKİLİŞ alanlarıyla Görev 4 literalleriyle BİT-BİT
--     AYNI (assigned/constraint_relaxed/unmet/unmet_summary/assignment_hash
--     alanları HİÇ YAZILMAZ, `results[]` öğelerine `class_id` de EKLENMEZ).
--   • `p_secrets->'se'` VAR ama nesne DEĞİLSE (string/array/number) →
--     `gecersiz_payload` (şekil ihlali; "yok" ile "bozuk sağlanmış" AYRI
--     şeylerdir — kontrolör eki (e) "sessiz false YOK" ilkesinin şekil
--     düzeyindeki uzantısı).
--   • `se` nesnesi VARSA: HER placed adayın (`results[].outcome='placed'`)
--     `se[candidate_no]` anahtarı OLMALI ve BOOLEAN olmalı — eksik/yanlış tip
--     → `gecersiz_payload` (sessiz `false` varsayımı YASAK, kontrolör eki (e)).
--     Yalnız placed adaylar denetlenir (reserve/waitlisted dağıtıma HİÇ
--     girmez, SE bilgisi gerekmez).
-- ═══════════════════════════════════════════════════════════════════════════
--
-- ═══════════════════ Dağıtım algoritması (§5.4 md.6 AYNEN + tasarım kararları) ═
-- BİRİMLER: bir grubun placed adayları arasında `class_pref='ayni' ∧
-- family_no IS NOT NULL` olanlar `family_no`'ya göre TEK birim (üyeler
-- `candidate_no` ASC); geri kalan HER placed aday (class_pref 'ayri'/
-- 'farketmez', ya da family_no null) kendi başına TEKİL birim. Kuyruk: AİLE
-- birimleri ÖNCE (üyelerinin EN KÜÇÜK `rank`'ine göre ASC), sonra TEKİLLER
-- (kendi `rank`'ine göre ASC) — spec AYNEN.
--
-- TEK SERT KISIT: `count_after ≤ effective_cap`. Birim kuyruktan sırayla
-- işlenir (WHILE + jsonb dizi kuyruk — `jsonb - 0` ile baş eleman çıkarılır,
-- gerekirse `yeni_dizi || kalan_kuyruk` ile BAŞA yeni birim eklenir — aşağıdaki
-- TASARIM KARARI 1). Her aday sınıfı için HARD kısıt (count_after≤cap)
-- SAĞLANMIYORSA o sınıf ELENİR (skorlanmaz); hiçbir sınıf sağlamıyorsa:
--   • Birim ÇOK-üyeliyse (aile) → BÖLÜNÜR: `constraint_relaxed
--     {rule:'kapasite_bolme', family_no}` + üye başına `unmet
--     {kind:'kapasite_bolme'}`, üyeler TEKİL birim olarak kuyruğun BAŞINA
--     (candidate_no ASC) eklenir, bu iterasyon birimi ATAMADAN devam eder
--     (TASARIM KARARI 1: "üyeler tekil sıraya devam" = kuyruğun HEMEN
--     BAŞINA, ana kuyruğun geri kalanından ÖNCE — spec'in kelimesi kesin bir
--     konum belirtmiyor, bu en basit deterministik yorumdur).
--   • Birim TEKİLSE (savunma; düzeltme turu 2 B8 grup-başına DEĞİŞMEZ
--     kapısıyla — Σ effective_cap ≥ o grupta placed sayısı — MOTORUN
--     KENDİSİ tarafından GERÇEKTEN ULAŞILMAZ kılınır, artık yalnız kilit-
--     zamanı varsayımına GÜVENMEZ) → `count_after`YOK SAYILARAK en az dolu
--     (mevcut `count` en küçük, eşitlikte `classes` sırası) sınıfa ZORLA atanır +
--     `constraint_relaxed {rule:'kapasite_asimi', candidate_no}`; bu daldan
--     unmet ÜRETİLMEZ (`lottery_unmet_requests.kind` CHECK listesinde
--     `kapasite_asimi` YOK — yalnız `constraint_relaxed` olayı) ve 5000/3000/
--     1000/300 son-karar olayları da ÜRETİLMEZ (savunma dalı skorlama
--     YAPMADAN atar — TASARIM KARARI 2).
--
-- SKOR (tamsayı, küçük iyi; eleman sırası `payload.groups[g].classes`):
--   5000×[se_after > inclusion_max_per_class] + 3000×[TEKİL birim, kendi
--   class_pref='ayri' ∧ family_no var, AYNI family_no'lu BAŞKA 'ayri' üye
--   BU sınıfa ZATEN atanmış] + 1000×Σ(üye başına: talep KARŞI tarafı AYNI
--   grupta ZATEN atanmışsa — `ayni`∧farklı sınıf ya da `ayri`∧aynı sınıf) +
--   500×|se_after−se_ideal| (se_ideal=ceil(group_se_placed/|classes|)) +
--   300×Σ(üye başına: pref_classes≠∅ ∧ aday sınıf∉pref) + 100×|f_after−
--   m_after| (yalnız balance.gender) + 10×|buyuk_after−kucuk_after| (yalnız
--   balance.age) + count_after. Eşitlik → `classes` dizi sırası (İLK minimum
--   KORUNUR, `<` katı karşılaştırma).
--
-- SEÇİLEN sınıf İÇİN (savunma dalı HARİÇ): 5000 tetiklenmişse
-- `constraint_relaxed{rule:'kaynastirma_tavani'}` + SE üyeleri için `unmet
-- {kind:'kaynastirma_tavani'}`; 3000 tetiklenmişse `constraint_relaxed
-- {rule:'aile_ayri'}` + `unmet{kind:'aile_ayri', other_candidate_no}`; 1000
-- ihlali → `unmet{kind:'ayni'|'ayri'}` (constraint_relaxed YOK — yalnız 5000/
-- 3000 "gevşetme" sayılır, spec §5.4 md.6 son cümle AYNEN); 300 ihlali →
-- `unmet{kind:'tercih_sinif'}`.
--
-- GRUPLAR ARASI: `kind='ayni'` talebin İKİ TARAFI DA placed ama FARKLI
-- gruptaysa (E14: bir sınıf tek gruba ait, karşılaştırma anlamsız) → HER ZAMAN
-- `unmet{kind:'aile_gruplar_arasi'}` (skor 0 — hiç sınıf-seçim döngüsüne
-- girmez, ayrı SON-geçiş, `no`'nun grubuna yazılır). `kind='ayri'` grup-dışı
-- talep OTOMATİK sağlanır (farklı grup ⇒ farklı sınıf, E14) — unmet YOK.
-- `aile_bolundu` (unmet kind listesinde var) BU MOTORDA HİÇ ÜRETİLMEZ — §5.8
-- `promote_reserve`e ait (Görev 5 kapsamı DIŞI, ayrı gelecekteki RPC).
--
-- TASARIM KARARLARI (bu görevin, spec'in "AYNEN" sınırları İÇİNDE, ama
-- spec'in düz metninin doğrudan belirtmediği uygulama seçimleri):
--   1) Bölünen aile birimi üyelerinin kuyruktaki KONUMU: kuyruğun BAŞINA
--      (candidate_no ASC) — ana kuyruğun geri kalanından ÖNCE, deterministik
--      ve basit; spec yalnız "tekil sıraya devam" der, kesin pozisyon
--      belirtmez.
--   2) Savunma dalı (`kapasite_asimi`) skorlama YAPMADAN, doğrudan en boş
--      sınıfa zorlar; 5000/3000/1000/300 son-karar olayları o dalda
--      üretilmez — bu dal düzeltme turu 2'nin (B8) grup-başına DEĞİŞMEZ
--      kapısı SAYESİNDE GERÇEKTEN ulaşılmaz (`Σ effective_cap < placed`
--      olan HER payload dağıtım BAŞLAMADAN `gecersiz_payload` fırlatır —
--      ÖNCEDEN yalnız "kilitte garanti edilir" VARSAYIMINA dayanıyordu,
--      motor bunu KENDİSİ denetlemiyordu; düzeltme turu 1 incelemesi
--      şekilce geçerli bir payload'la bu varsayımın İHLAL EDİLEBİLDİĞİNİ
--      KANITLADI), pgTAP V7 senaryosu 8 (ulaşılmazlık) + V7-15 (kapı
--      negatifi) bunu birlikte KANITLAR.
--   3) `1000`/`300` terimleri ÜYE BAŞINA toplanır (aile birimleri İÇİN
--      Σ üye) — spec'in "karşılanmayan talep"/"pref_classes" ifadeleri
--      TEKİL aday bağlamında yazılmış, birim-atomikliğine doğal genelleme.
--   4) `aile_gruplar_arasi` unmet olayı payload'daki `no` alanının grubuna
--      yazılır — SIRALAMADAN BAĞIMSIZ (kontrolör düzeltmesi, B3: ÖNCEKİ
--      gerekçe YANLIŞTI — `application_class_requests` CHECK'i
--      `application_id<other_application_id` UUID ÜZERİNDEDİR,
--      `candidate_no` ise kilitte `gen_random_bytes` ile RASTGELE atanır
--      [§5.2 md.3] — `no<other_no` GARANTİSİ YOKTUR, hangisinin küçük
--      olduğu tesadüfe bağlıdır). Seçim yalnız TUTARLI bir tek-taraf
--      kuralı olması gerektiğinden (simetrik bir olayın TEK bir grup
--      özetinde sayılması için) `no` alanı seçildi — davranış (`no`'nun
--      grubuna yaz) DEĞİŞMEDİ, yalnız YANLIŞ gerekçe düzeltildi.
--   5) `p_secrets.se` doğrulaması yalnız `results[].outcome='placed'`
--      adaylar İÇİN yapılır (reserve/waitlisted dağıtıma hiç girmez).
-- ═══════════════════════════════════════════════════════════════════════════
--
-- GERİ ALMA (bir önceki migration'daki `lottery_engine` gövdesi geçerli
-- kılınır — 20260829120000_g41_motor.sql'in ÇEKİLİŞ-YALNIZ tanımına dön):
--   drop function if exists public.g41_assignment_text(jsonb);
--   -- ardından 20260829120000_g41_motor.sql dosyasındaki
--   -- "create or replace function public.lottery_engine(...)" bloğunu
--   -- AYNEN yeniden çalıştır (bu dosyanın öncesindeki hâline dönüş).


-- ════════════════════════════════════════════════════════════════════
-- g41_assignment_text — §5.4 md.6 satırı AYNEN: `<group>|<rank>|<no>|
-- <class_id>`, YALNIZ placed (class_id alanı dolu olan satırlar — reserve
-- satırları class_id=null taşır, waitlisted zaten bu diziye HİÇ girmez).
-- g41_result_text kalıbı AYNEN (WITH ORDINALITY, dizi sırası korunur, YENİDEN
-- SIRALAMA yapılmaz — `lottery_engine` `results`i zaten grup+rank ASC
-- düzeninde üretir).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.g41_assignment_text(p_results jsonb)
returns text
language plpgsql
immutable
set search_path = public, extensions
as $$
declare
  v_lines text[] := '{}';
  v_row jsonb;
begin
  for v_row in
    select r from jsonb_array_elements(coalesce(p_results, '[]'::jsonb)) with ordinality as t(r, ord)
    order by ord
  loop
    -- B7 (kontrolör kararı): süzgeç `outcome='placed'` — `class_id is not
    -- null` DEĞİL. reserve satırları class_id=null taşıdığından pratikte
    -- ikisi AYNI kümeyi verirdi, ama outcome sözleşme AÇISINDAN otoriter
    -- alandır (class_id NULL'luğu bir YAN ETKİ, kaynak GERÇEK DEĞİL) — örn.
    -- gelecekte `class_id` başka bir nedenle null kalsa (bug) `outcome`
    -- süzgeci o satırı YİNE DE seçer; B3'ün (g41_payload_text) dersi AYNEN
    -- burada da geçerli — `||` NULL-yayılımı satırı SESSİZCE düşürmesin diye
    -- class_id AÇIKÇA null-denetlenir, aksi `gecersiz_payload`.
    if v_row->>'outcome' = 'placed' then
      if v_row->>'class_id' is null then
        raise exception 'gecersiz_payload'
          using detail = format('g41_assignment_text: placed aday no=%s icin class_id NULL (B7 sozlesme ihlali)',
            v_row->>'candidate_no');
      end if;
      v_lines := array_append(v_lines,
        (v_row->>'group') || '|' || (v_row->>'rank') || '|' || (v_row->>'candidate_no') || '|' || (v_row->>'class_id'));
    end if;
  end loop;

  return array_to_string(v_lines, E'\n');
end;
$$;

revoke all on function public.g41_assignment_text(jsonb) from public, anon, authenticated;
revoke execute on function public.g41_assignment_text(jsonb) from service_role;


-- ════════════════════════════════════════════════════════════════════
-- lottery_engine — ÇEKİLİŞ (a-e) BİREBİR KORUNUR (20260829120000'den KOPYA,
-- davranış/hash DEĞİŞMEDEN); DAĞITIM (yukarıdaki başlık bloğu) sona eklenir.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.lottery_engine(p_payload jsonb, p_secrets jsonb, p_mix_seed bytea)
returns jsonb
language plpgsql
immutable
set search_path = public, extensions
as $$
declare
  v_rules jsonb;
  v_family_unit boolean;
  v_total_tiers int;

  v_group jsonb;
  v_group_key text;
  v_quota int;
  v_reserve int;
  v_kalan_asil int;
  v_kalan_yedek int;
  v_rank int;
  v_no int;
  v_boyut int;

  v_group_total int;
  v_group_waitlisted_count int;
  v_group_result_count int;

  v_tickets jsonb;
  v_ticket jsonb;
  v_tmp_int_arr int[];

  v_tier_index int;
  v_tier_tickets jsonb;
  v_tier_tickets_ordered jsonb;
  v_tier_ids uuid[];
  v_shuffled uuid[];
  v_rep int;
  v_u uuid;

  v_grup_sirasi jsonb;
  v_yedek_kuyrugu jsonb;

  v_results jsonb := '[]'::jsonb;
  v_waitlisted int[] := '{}';
  v_tiers_report jsonb := '[]'::jsonb;

  -- B2: BİRİKİMLİ kader haritası, İKİ değişkenli DONDURULMUŞ-ANLIK-GÖRÜNTÜ
  -- kalıbı (B2 ilk uygulamasının kendi ÜRETTİĞİ regresyon düzeltmesi — bkz.
  -- yukarıki başlık notu (2) sonu): `v_prev_family_outcome` ÖNCEKİ TÜM
  -- grupların BİRİKMİŞ sonucudur ve bir grubun TÜM işlenmesi boyunca
  -- DEĞİŞMEZ (o grubun fate/effective_tier ARAMALARININ TEK kaynağı) —
  -- TEK bir canlı harita kullanıp AYNI anda hem okusaydık hem yazsaydık,
  -- bir grubun KENDİ İÇİNDEKİ erken bir yazma (ör. doğrudan→placed) o
  -- GRUBUN kendi geç bir biletine (ör. havuz→tier0) SIZAR, "ÖNCEKİ grup"
  -- şartını ("bu grup" DEĞİL) ihlal ederdi (ampirik: task-4-report.md
  -- düzeltme turu 1 bölümü). `v_this_family_outcome` grup BAŞINDA
  -- `v_prev_family_outcome`nin bir KOPYASIYLA başlar (BİRİKİM SÜRER — bir
  -- grup atlansa BİLE) ve bu grubun TÜM yazmalarını öncelik-korumalı
  -- toplar; grup SONUNDA `v_prev_family_outcome`ye TERFİ EDER (bir sonraki
  -- grubun donmuş anlık görüntüsü budur).
  v_prev_family_outcome jsonb := '{}'::jsonb;
  v_this_family_outcome jsonb;
  v_family_no text;
  v_new_outcome text;

  v_result_hash_text text;

  -- ── Dağıtım (Görev 5, §5.4 md.6) ─────────────────────────────────────
  v_secrets_se jsonb;
  v_do_distribution boolean := false;
  v_balance_gender boolean;
  v_balance_age boolean;
  v_inclusion_max int;
  v_entries_by_no jsonb;
  v_requests_by_no jsonb;
  v_assigned jsonb := '{}'::jsonb;

  v_assigned_event jsonb := '[]'::jsonb;
  v_constraint_relaxed jsonb := '[]'::jsonb;
  v_unmet jsonb := '[]'::jsonb;
  v_unmet_summary jsonb := '[]'::jsonb;

  v_g_ord bigint;
  v_d_group jsonb;
  v_d_group_key text;
  v_d_classes jsonb;
  v_d_num_classes int;
  v_d_class_count jsonb;
  v_d_class_se jsonb;
  v_d_class_f jsonb;
  v_d_class_m jsonb;
  v_d_class_buyuk jsonb;
  v_d_class_kucuk jsonb;
  v_d_group_se_placed int;
  v_d_se_ideal int;
  v_d_placed_rows jsonb;
  v_d_family_units jsonb;
  v_d_single_units jsonb;
  v_d_queue jsonb;
  v_d_unit jsonb;
  v_d_unit_members int[];
  v_d_unit_member_count int;
  v_d_unit_se_count int;
  v_d_unit_class_pref text;
  v_d_unit_family_no text;
  v_d_forced_kapasite_asimi boolean;

  v_d_cur_class jsonb;
  v_d_c_ord bigint;
  v_d_cur_class_id text;
  v_d_cur_cap int;
  v_d_count_after int;
  v_d_se_after int;
  v_d_term int;
  v_d_score bigint;
  v_d_best_class_id text;
  v_d_best_score bigint;
  v_d_any_eligible boolean;
  v_d_min_count int;

  v_d_split_units jsonb;
  v_d_member_no int;
  v_d_member_no_text text;
  v_d_member_entry jsonb;

  v_d_ayri_flag boolean;
  v_d_ayri_other_no text;

  v_d_req jsonb;
  v_d_req_list jsonb;
  v_d_other_no text;
  v_d_other_class text;
  v_d_req_kind text;

  v_d_f_after int;
  v_d_m_after int;
  v_d_buyuk_after int;
  v_d_kucuk_after int;

  v_d_classes_report jsonb;

  v_d_req_row jsonb;
  v_d_no_group text;
  v_d_other_group text;

  v_d_kind_ayni int;
  v_d_kind_ayri int;
  v_d_kind_aile_ayri int;
  v_d_kind_aile_gruplar_arasi int;
  v_d_kind_tercih_sinif int;
  v_d_kind_kaynastirma_tavani int;
  v_d_kind_kapasite_bolme int;

  v_assignment_hash_text text;
begin
  v_rules := coalesce(p_payload->'rules', '{}'::jsonb);
  v_family_unit := coalesce((v_rules->>'family_unit')::boolean, false);
  v_total_tiers := 1 + coalesce(jsonb_array_length(v_rules->'priority_tiers'), 0) + 1;

  for v_group in
    select g from jsonb_array_elements(coalesce(p_payload->'groups', '[]'::jsonb)) with ordinality as gt(g, g_ord)
    order by g_ord
  loop
    v_group_key := v_group->>'key';
    v_quota := (v_group->>'quota')::int;
    v_reserve := (v_group->>'reserve_count')::int;
    v_kalan_asil := v_quota;
    v_rank := 0;
    v_group_waitlisted_count := 0;
    v_this_family_outcome := v_prev_family_outcome;

    select count(*) into v_group_total
    from jsonb_array_elements(coalesce(p_payload->'entries', '[]'::jsonb)) as e
    where (e->>'group') = v_group_key;

    -- ── (a) Doğrudan ────────────────────────────────────────────────
    for v_ticket in
      select jsonb_build_object(
          'no', (e->>'no')::int,
          'family_no', e->>'family_no',
          'together', coalesce((e->>'together')::boolean, false))
      from jsonb_array_elements(coalesce(p_payload->'entries', '[]'::jsonb)) as e
      where (e->>'group') = v_group_key and (e->>'position') = 'dogrudan'
      order by (e->>'no')::int
    loop
      v_rank := v_rank + 1;
      v_kalan_asil := v_kalan_asil - 1;
      v_results := v_results || jsonb_build_array(jsonb_build_object(
        'group', v_group_key, 'rank', v_rank, 'candidate_no', (v_ticket->>'no')::int,
        'outcome', 'placed', 'kind', 'dogrudan'));
      if v_family_unit and (v_ticket->>'together')::boolean and (v_ticket->>'family_no') is not null then
        v_family_no := v_ticket->>'family_no';
        v_new_outcome := 'placed';
        if not (v_this_family_outcome ? v_family_no)
           or (case v_this_family_outcome->>v_family_no when 'placed' then 3 when 'reserve' then 2 when 'waitlisted' then 1 else 0 end)
              < (case v_new_outcome when 'placed' then 3 when 'reserve' then 2 when 'waitlisted' then 1 else 0 end)
        then
          v_this_family_outcome := jsonb_set(v_this_family_outcome, array[v_family_no], to_jsonb(v_new_outcome), true);
        end if;
      end if;
    end loop;

    -- ── (b) Havuz → biletler ────────────────────────────────────────
    with havuz as (
      select
        (e->>'no')::int as no,
        (e->>'tier')::int as tier,
        e->>'family_no' as family_no_txt,
        coalesce((e->>'together')::boolean, false) as together
      from jsonb_array_elements(coalesce(p_payload->'entries', '[]'::jsonb)) as e
      where (e->>'group') = v_group_key and (e->>'position') = 'havuz'
    ),
    keyed as (
      select
        case when v_family_unit and together and family_no_txt is not null
          then 'F:' || family_no_txt
          else 'S:' || no::text
        end as ticket_key,
        (v_family_unit and together and family_no_txt is not null) as linked,
        no, tier, family_no_txt
      from havuz
    ),
    grouped as (
      select
        min(no) as rep_no,
        jsonb_agg(no order by no) as members,
        min(tier) as tier_min,
        max(tier) as tier_max,
        max(family_no_txt) as family_no_txt,
        bool_and(linked) as linked
      from keyed
      group by ticket_key
    )
    select coalesce(jsonb_agg(jsonb_build_object(
        'rep_no', rep_no, 'members', members, 'tier', tier_min, 'tier_max', tier_max,
        'family_no', family_no_txt, 'linked', linked
      ) order by rep_no), '[]'::jsonb)
    into v_tickets
    from grouped;

    -- B8: aile bileti üyeleri FARKLI tier taşıyorsa hata (max ile SESSİZCE
    -- MASKELEME YASAK — payload'un kendisi bozuk demektir). Düzeltme turu 2
    -- (Y3): teşhis bağlamı `using detail` ile (mesaj literali AYNI kalır —
    -- pgTAP throws_ok mesaj eşleşmesi bozulmaz, detail AYRI alan).
    select t into v_ticket
    from jsonb_array_elements(v_tickets) as t
    where (t->'tier') is distinct from (t->'tier_max')
    order by (t->>'rep_no')::int
    limit 1;

    if v_ticket is not null then
      raise exception 'gecersiz_payload'
        using detail = format(
          'B8 (aile tier tutarsizligi): grup=%s family_no=%s temsilci_no=%s tier=%s tier_max=%s',
          v_group_key, v_ticket->>'family_no', v_ticket->>'rep_no', v_ticket->>'tier', v_ticket->>'tier_max');
    end if;

    -- ── (c) Kader bağlama: fate + effective_tier (BİRİKİMLİ harita) ──
    select coalesce(jsonb_agg(
        t || jsonb_build_object(
          'fate', case
            when (t->>'linked')::boolean and (t->>'family_no') is not null
                 and v_prev_family_outcome ? (t->>'family_no')
            then case v_prev_family_outcome->>(t->>'family_no')
              when 'placed' then 'normal'
              when 'reserve' then 'kader_reserve'
              when 'waitlisted' then 'kader_waitlisted'
              else 'normal'
            end
            else 'normal'
          end,
          'effective_tier', case
            when (t->>'linked')::boolean and (t->>'family_no') is not null
                 and v_prev_family_outcome ? (t->>'family_no')
                 and v_prev_family_outcome->>(t->>'family_no') = 'placed'
            then 0
            else (t->>'tier')::int
          end
        )
        order by (t->>'rep_no')::int
      ), '[]'::jsonb)
    into v_tickets
    from jsonb_array_elements(v_tickets) as t;

    -- B1: normal fate biletlerin effective_tier'i null/aralık-dışı OLAMAZ
    -- (aksi halde aday hiçbir katmana düşmeden SESSİZCE kaybolurdu). Düzeltme
    -- turu 2 (Y3): teşhis bağlamı.
    select t into v_ticket
    from jsonb_array_elements(v_tickets) as t
    where t->>'fate' = 'normal'
      and (
        jsonb_typeof(t->'effective_tier') is distinct from 'number'
        or (t->>'effective_tier')::int < 0
        or (t->>'effective_tier')::int > v_total_tiers - 1
      )
    order by (t->>'rep_no')::int
    limit 1;

    if v_ticket is not null then
      raise exception 'gecersiz_payload'
        using detail = format(
          'B1 (tier alani eksik/aralik disi): grup=%s temsilci_no=%s effective_tier=%s izin_verilen_aralik=0..%s',
          v_group_key, v_ticket->>'rep_no', coalesce(v_ticket->>'effective_tier', 'null'), v_total_tiers - 1);
    end if;

    for v_ticket in
      select t from jsonb_array_elements(v_tickets) with ordinality as tt(t, t_ord)
      where t->>'fate' = 'kader_waitlisted'
      order by t_ord
    loop
      select coalesce(array_agg((m)::int order by (m)::int), '{}')
      into v_tmp_int_arr
      from jsonb_array_elements_text(v_ticket->'members') as m;
      v_waitlisted := v_waitlisted || v_tmp_int_arr;
      v_group_waitlisted_count := v_group_waitlisted_count + coalesce(array_length(v_tmp_int_arr, 1), 0);

      v_family_no := v_ticket->>'family_no';
      v_new_outcome := 'waitlisted';
      if not (v_this_family_outcome ? v_family_no)
         or (case v_this_family_outcome->>v_family_no when 'placed' then 3 when 'reserve' then 2 when 'waitlisted' then 1 else 0 end)
            < (case v_new_outcome when 'placed' then 3 when 'reserve' then 2 when 'waitlisted' then 1 else 0 end)
      then
        v_this_family_outcome := jsonb_set(v_this_family_outcome, array[v_family_no], to_jsonb(v_new_outcome), true);
      end if;
    end loop;

    -- ── (d) Katmanlar: normal biletler tier sırasıyla shuffle edilir ─
    v_grup_sirasi := '[]'::jsonb;
    for v_tier_index in 0 .. v_total_tiers - 1 loop
      select coalesce(jsonb_agg(t order by (t->>'rep_no')::int), '[]'::jsonb)
      into v_tier_tickets
      from jsonb_array_elements(v_tickets) as t
      where t->>'fate' = 'normal' and (t->>'effective_tier')::int = v_tier_index;

      select coalesce(array_agg(
          ('00000000-0000-4000-8000-' || lpad(t->>'rep_no', 12, '0'))::uuid
          order by (t->>'rep_no')::int), '{}')
      into v_tier_ids
      from jsonb_array_elements(v_tier_tickets) as t;

      v_shuffled := public.lottery_shuffle(v_tier_ids, public.g41_tier_seed(p_mix_seed, v_group_key, v_tier_index));

      v_tier_tickets_ordered := '[]'::jsonb;
      foreach v_u in array v_shuffled loop
        v_rep := split_part(v_u::text, '-', 5)::int;
        select t into v_ticket from jsonb_array_elements(v_tier_tickets) as t where (t->>'rep_no')::int = v_rep;
        v_tier_tickets_ordered := v_tier_tickets_ordered || jsonb_build_array(v_ticket);
      end loop;

      v_grup_sirasi := v_grup_sirasi || v_tier_tickets_ordered;
      v_tiers_report := v_tiers_report || jsonb_build_array(jsonb_build_object(
        'group', v_group_key, 'index', v_tier_index,
        'tickets', (select coalesce(jsonb_agg(x->'members'), '[]'::jsonb)
                    from jsonb_array_elements(v_tier_tickets_ordered) as x)
      ));
    end loop;

    -- ── (e) Kova: tek geçiş, FIFO yedek kuyruğu ──────────────────────
    select coalesce(jsonb_agg(t order by (t->>'rep_no')::int), '[]'::jsonb)
    into v_yedek_kuyrugu
    from jsonb_array_elements(v_tickets) as t
    where t->>'fate' = 'kader_reserve';

    for v_ticket in
      select t from jsonb_array_elements(v_grup_sirasi) with ordinality as tt(t, t_ord)
      order by t_ord
    loop
      v_boyut := jsonb_array_length(v_ticket->'members');
      if v_boyut <= v_kalan_asil then
        for v_no in
          select (m)::int from jsonb_array_elements_text(v_ticket->'members') as m order by (m)::int
        loop
          v_rank := v_rank + 1;
          v_results := v_results || jsonb_build_array(jsonb_build_object(
            'group', v_group_key, 'rank', v_rank, 'candidate_no', v_no,
            'outcome', 'placed', 'kind', 'kura'));
        end loop;
        v_kalan_asil := v_kalan_asil - v_boyut;
        if (v_ticket->>'linked')::boolean then
          v_family_no := v_ticket->>'family_no';
          v_new_outcome := 'placed';
          if not (v_this_family_outcome ? v_family_no)
             or (case v_this_family_outcome->>v_family_no when 'placed' then 3 when 'reserve' then 2 when 'waitlisted' then 1 else 0 end)
                < (case v_new_outcome when 'placed' then 3 when 'reserve' then 2 when 'waitlisted' then 1 else 0 end)
          then
            v_this_family_outcome := jsonb_set(v_this_family_outcome, array[v_family_no], to_jsonb(v_new_outcome), true);
          end if;
        end if;
      else
        v_yedek_kuyrugu := v_yedek_kuyrugu || jsonb_build_array(v_ticket);
      end if;
    end loop;

    v_kalan_yedek := v_reserve;
    for v_ticket in
      select t from jsonb_array_elements(v_yedek_kuyrugu) with ordinality as tt(t, t_ord)
      order by t_ord
    loop
      v_boyut := jsonb_array_length(v_ticket->'members');
      if v_boyut <= v_kalan_yedek then
        for v_no in
          select (m)::int from jsonb_array_elements_text(v_ticket->'members') as m order by (m)::int
        loop
          v_rank := v_rank + 1;
          v_results := v_results || jsonb_build_array(jsonb_build_object(
            'group', v_group_key, 'rank', v_rank, 'candidate_no', v_no,
            'outcome', 'reserve', 'kind', 'kura'));
        end loop;
        v_kalan_yedek := v_kalan_yedek - v_boyut;
        if (v_ticket->>'linked')::boolean then
          v_family_no := v_ticket->>'family_no';
          v_new_outcome := 'reserve';
          if not (v_this_family_outcome ? v_family_no)
             or (case v_this_family_outcome->>v_family_no when 'placed' then 3 when 'reserve' then 2 when 'waitlisted' then 1 else 0 end)
                < (case v_new_outcome when 'placed' then 3 when 'reserve' then 2 when 'waitlisted' then 1 else 0 end)
          then
            v_this_family_outcome := jsonb_set(v_this_family_outcome, array[v_family_no], to_jsonb(v_new_outcome), true);
          end if;
        end if;
      else
        select coalesce(array_agg((m)::int order by (m)::int), '{}')
        into v_tmp_int_arr
        from jsonb_array_elements_text(v_ticket->'members') as m;
        v_waitlisted := v_waitlisted || v_tmp_int_arr;
        v_group_waitlisted_count := v_group_waitlisted_count + coalesce(array_length(v_tmp_int_arr, 1), 0);
        if (v_ticket->>'linked')::boolean then
          v_family_no := v_ticket->>'family_no';
          v_new_outcome := 'waitlisted';
          if not (v_this_family_outcome ? v_family_no)
             or (case v_this_family_outcome->>v_family_no when 'placed' then 3 when 'reserve' then 2 when 'waitlisted' then 1 else 0 end)
                < (case v_new_outcome when 'placed' then 3 when 'reserve' then 2 when 'waitlisted' then 1 else 0 end)
          then
            v_this_family_outcome := jsonb_set(v_this_family_outcome, array[v_family_no], to_jsonb(v_new_outcome), true);
          end if;
        end if;
      end if;
    end loop;

    -- B1 (2. katman): korunum denetimi — |results|+|waitlisted| (bu grupta)
    -- = |payload.entries bu grupta|; eşit DEĞİLSE bir aday sessizce kaybolmuş
    -- demektir. Düzeltme turu 2 (Y3): teşhis bağlamı.
    select count(*) into v_group_result_count
    from jsonb_array_elements(v_results) as r
    where r->>'group' = v_group_key;

    if v_group_result_count + v_group_waitlisted_count <> v_group_total then
      raise exception 'gecersiz_payload'
        using detail = format(
          'korunum (grup): grup=%s sonuc=%s waitlisted=%s toplam=%s beklenen(grup adaylari)=%s',
          v_group_key, v_group_result_count, v_group_waitlisted_count,
          v_group_result_count + v_group_waitlisted_count, v_group_total);
    end if;

    -- B2: bu grubun BİRİKMİŞ sonucu bir sonraki grubun donmuş anlık
    -- görüntüsüne TERFİ EDER.
    v_prev_family_outcome := v_this_family_outcome;
  end loop; -- gruplar (çekiliş)

  -- Düzeltme turu 2 (Y1) — GLOBAL korunum denetimi: bir aday `entries[].group`
  -- alanı `payload.groups`ta OLMAYAN bir anahtar taşırsa (yetim grup anahtarı,
  -- ör. "BILINMEYEN") HİÇBİR grup döngüsü onu HİÇ ele almaz — o adayın
  -- candidate_no'su hiçbir `v_group_key`'e eşleşmediğinden grup-yerel
  -- korunum denetimi (yukarıda) bunu YAKALAYAMAZ (aday o denetimin GÖRDÜĞÜ
  -- hiçbir kümede zaten YOK). Fonksiyon SONUNDA TÜM payload.entries'i TEK
  -- seferde sayan bu denetim, adayın HİÇBİR YERDE (ne results ne waitlisted)
  -- görünmediği durumu yakalar.
  if jsonb_array_length(v_results) + coalesce(array_length(v_waitlisted, 1), 0)
     <> coalesce(jsonb_array_length(p_payload->'entries'), 0)
  then
    raise exception 'gecersiz_payload'
      using detail = format(
        'korunum (global): toplam sonuc=%s waitlisted=%s toplam=%s beklenen(payload.entries)=%s (yetim grup anahtari olasi)',
        jsonb_array_length(v_results), coalesce(array_length(v_waitlisted, 1), 0),
        jsonb_array_length(v_results) + coalesce(array_length(v_waitlisted, 1), 0),
        coalesce(jsonb_array_length(p_payload->'entries'), 0));
  end if;

  -- ══════════════════════════════════════════════════════════════════
  -- DAĞITIM (Görev 5, §5.4 md.6) — çekiliş TAMAMLANDIKTAN sonra, AYRI bir
  -- geçiş. p_secrets kapı kontrolü yukarıdaki başlık bloğunda gerekçeli.
  -- ══════════════════════════════════════════════════════════════════

  if p_secrets is not null and (p_secrets ? 'se') and jsonb_typeof(p_secrets->'se') <> 'null' then
    if jsonb_typeof(p_secrets->'se') <> 'object' then
      raise exception 'gecersiz_payload'
        using detail = format('p_secrets.se nesne olmali (bulunan tip=%s)', jsonb_typeof(p_secrets->'se'));
    end if;
    v_secrets_se := p_secrets->'se';
    v_do_distribution := true;
  end if;

  if v_do_distribution then
    if v_rules->'balance'->>'gender' is null or v_rules->'balance'->>'age' is null then
      raise exception 'gecersiz_payload' using detail = 'dagitim: rules.balance.gender/age eksik';
    end if;
    v_balance_gender := (v_rules->'balance'->>'gender')::boolean;
    v_balance_age := (v_rules->'balance'->>'age')::boolean;

    if v_rules->>'inclusion_max_per_class' is null then
      raise exception 'gecersiz_payload' using detail = 'dagitim: rules.inclusion_max_per_class eksik';
    end if;
    v_inclusion_max := (v_rules->>'inclusion_max_per_class')::int;

    -- HER placed adayin secrets.se anahtari OLMALI VE boolean OLMALI
    -- (sessiz false yasak — kontrolör eki (e)).
    select r into v_ticket
    from jsonb_array_elements(v_results) as r
    where r->>'outcome' = 'placed'
      and (not (v_secrets_se ? (r->>'candidate_no'))
           or jsonb_typeof(v_secrets_se->(r->>'candidate_no')) <> 'boolean')
    limit 1;

    if v_ticket is not null then
      if not (v_secrets_se ? (v_ticket->>'candidate_no')) then
        raise exception 'gecersiz_payload'
          using detail = format('dagitim: p_secrets.se icinde aday no=%s icin anahtar YOK (sessiz false yasak)', v_ticket->>'candidate_no');
      else
        raise exception 'gecersiz_payload'
          using detail = format('dagitim: p_secrets.se[%s] boolean degil (tip=%s)', v_ticket->>'candidate_no',
            jsonb_typeof(v_secrets_se->(v_ticket->>'candidate_no')));
      end if;
    end if;

    select coalesce(jsonb_object_agg(e->>'no', e), '{}'::jsonb)
    into v_entries_by_no
    from jsonb_array_elements(coalesce(p_payload->'entries', '[]'::jsonb)) as e;

    select coalesce(jsonb_object_agg(no_text, reqs), '{}'::jsonb)
    into v_requests_by_no
    from (
      select no_text, jsonb_agg(req) as reqs
      from (
        select (req->>'no') as no_text, req from jsonb_array_elements(coalesce(p_payload->'requests', '[]'::jsonb)) as req
        union all
        select (req->>'other_no') as no_text, req from jsonb_array_elements(coalesce(p_payload->'requests', '[]'::jsonb)) as req
      ) x
      group by no_text
    ) y;

    -- B1 (kontrolör düzeltme turu 1): requests[]'teki no/other_no HER ZAMAN
    -- payload.entries'te bulunmalı — kilit zamanı `application_class_
    -- requests` bileşik FK'siyle GARANTİ EDİLMESİ gereken bir sözleşme, ama
    -- motor tablo OKUMADIĞINDAN bunu KENDİSİ doğrulamak zorunda; yetim bir
    -- referans (payload bozuk/elle kurulmuş) ÖNCEDEN sessizce yok
    -- sayılıyordu (v_entries_by_no->(yok) → jsonb null → `?` operatörü
    -- false, term_req/term_pref hiç tetiklenmez, aday HİÇBİR skor
    -- etkisi/unmet OLMADAN kaybolurdu — B3/Y1'in aynı "sessiz kayıp" sınıfı).
    select r into v_ticket
    from jsonb_array_elements(coalesce(p_payload->'requests', '[]'::jsonb)) as r
    where not (v_entries_by_no ? (r->>'no')) or not (v_entries_by_no ? (r->>'other_no'))
    limit 1;

    if v_ticket is not null then
      raise exception 'gecersiz_payload'
        using detail = format('dagitim: requests[] no=%s/other_no=%s icin payload.entries kaydi YOK (yetim referans)',
          v_ticket->>'no', v_ticket->>'other_no');
    end if;

    -- results icindeki HER satira class_id alani eklenir (placed olmayanlar
    -- null kalir; placed olanlar asagida GERCEK class_id ile guncellenir).
    select coalesce(jsonb_agg(r || jsonb_build_object('class_id', null::text) order by ord), '[]'::jsonb)
    into v_results
    from jsonb_array_elements(v_results) with ordinality as t(r, ord);

    for v_d_group, v_g_ord in
      select g, g_ord from jsonb_array_elements(coalesce(p_payload->'groups', '[]'::jsonb)) with ordinality as gt(g, g_ord)
      order by g_ord
    loop
      v_d_group_key := v_d_group->>'key';
      v_d_classes := coalesce(v_d_group->'classes', '[]'::jsonb);
      v_d_num_classes := jsonb_array_length(v_d_classes);

      select count(*) into v_group_result_count
      from jsonb_array_elements(v_results) as r
      where r->>'group' = v_d_group_key and r->>'outcome' = 'placed';

      if v_group_result_count > 0 and v_d_num_classes = 0 then
        raise exception 'gecersiz_payload'
          using detail = format('dagitim: grup=%s icin placed aday var ama classes bos', v_d_group_key);
      end if;

      if v_d_num_classes = 0 then
        v_assigned_event := v_assigned_event || jsonb_build_array(jsonb_build_object('group', v_d_group_key, 'classes', '[]'::jsonb));
        continue;
      end if;

      -- B5 (kontrolör düzeltme turu 1): AYNI grupta yinelenen class_id →
      -- gecersiz_payload. E14 kilitte zaten "bir sınıf yalnız BİR yaş
      -- grubunun class_ids'inde yer alabilir" kuralını zorluyor (dolayısıyla
      -- bir sınıf aynı GRUP İÇİNDE İKİ KEZ görünmemeli), ama motor tablo
      -- OKUMADIĞINDAN kilit-zamanı garantisine körü körüne GÜVENEMEZ — bu
      -- olmasa `jsonb_set` aynı anahtara İKİNCİ kez yazınca (aşağıdaki
      -- harita inşası) İLK class_id'nin sayaçları SESSİZCE üzerine yazılır/
      -- birleşirdi (motor sözleşme kapısı, savunma).
      if (select count(distinct c->>'class_id') from jsonb_array_elements(v_d_classes) as c) <> v_d_num_classes then
        raise exception 'gecersiz_payload'
          using detail = format('dagitim: grup=%s classes dizisinde yinelenen class_id (E14 kilitte yasak)', v_d_group_key);
      end if;

      v_d_class_count := '{}'::jsonb; v_d_class_se := '{}'::jsonb;
      v_d_class_f := '{}'::jsonb; v_d_class_m := '{}'::jsonb;
      v_d_class_buyuk := '{}'::jsonb; v_d_class_kucuk := '{}'::jsonb;
      for v_d_cur_class, v_d_c_ord in
        select c, ord from jsonb_array_elements(v_d_classes) with ordinality as ct(c, ord) order by ord
      loop
        if v_d_cur_class->>'class_id' is null or v_d_cur_class->>'effective_cap' is null then
          raise exception 'gecersiz_payload'
            using detail = format('dagitim: grup=%s sinif (sira=%s): class_id/effective_cap eksik', v_d_group_key, v_d_c_ord);
        end if;
        v_d_class_count := jsonb_set(v_d_class_count, array[v_d_cur_class->>'class_id'], '0'::jsonb, true);
        v_d_class_se := jsonb_set(v_d_class_se, array[v_d_cur_class->>'class_id'], '0'::jsonb, true);
        v_d_class_f := jsonb_set(v_d_class_f, array[v_d_cur_class->>'class_id'], '0'::jsonb, true);
        v_d_class_m := jsonb_set(v_d_class_m, array[v_d_cur_class->>'class_id'], '0'::jsonb, true);
        v_d_class_buyuk := jsonb_set(v_d_class_buyuk, array[v_d_cur_class->>'class_id'], '0'::jsonb, true);
        v_d_class_kucuk := jsonb_set(v_d_class_kucuk, array[v_d_cur_class->>'class_id'], '0'::jsonb, true);
      end loop;

      -- B8 (kontrolör düzeltme turu 2, seçenek a): grup başına DEĞİŞMEZ
      -- kapısı — `Σ effective_cap ≥ o grupta placed (kura+dogrudan) sayısı`.
      -- Motor tablo OKUMADIĞINDAN kilit-zamanı garantisine (spec §5.2 md.2:
      -- "Σ effective_cap ≥ quota") KÖRÜ KÖRÜNE güvenemez — düzeltme turu 1
      -- incelemesi bu değişmezin şekilce GEÇERLİ bir payload'la (motor
      -- kendisi denetlemediği için) ihlal edilebildiğini KANITLADI: Σcap <
      -- placed olduğunda tekil-birim savunma dalı (`kapasite_asimi`)
      -- SESSİZCE tetiklenir, bir/daha fazla aday HİÇBİR gevşetme olayı
      -- ÜRETİLMEDEN kapasiteyi AŞAN bir sınıfa zorlanır ve `unmet_summary`
      -- bunu HİÇ YANSITMAZ (`kapasite_asimi`nin unmet kind listesinde
      -- OLMAMASI TASARIM KARARI 2'de "beklenen" idi — ama YALNIZ savunma
      -- dalı gerçekten ULAŞILMAZ olduğu SÜRECE zararsızdı). Bu kapı
      -- SAYESİNDE savunma dalı ARTIK GERÇEKTEN ulaşılmaz (pgTAP V7-15).
      if (select coalesce(sum((c->>'effective_cap')::int), 0) from jsonb_array_elements(v_d_classes) as c) < v_group_result_count then
        raise exception 'gecersiz_payload'
          using detail = format('dagitim: grup=%s degismez ihlali - Sigma effective_cap=%s < placed(kura+dogrudan)=%s',
            v_d_group_key,
            (select coalesce(sum((c->>'effective_cap')::int), 0) from jsonb_array_elements(v_d_classes) as c),
            v_group_result_count);
      end if;

      select count(*) into v_d_group_se_placed
      from jsonb_array_elements(v_results) as r
      where r->>'group' = v_d_group_key and r->>'outcome' = 'placed'
        and (v_secrets_se->>(r->>'candidate_no'))::boolean = true;

      v_d_se_ideal := ceil(v_d_group_se_placed::numeric / v_d_num_classes)::int;

      -- B9 (kontrolör kararı): 'se' alanı ARTIK coalesce(...,false) ile
      -- SESSİZ false'A DÜŞMEZ. Üst kapı (yukarıda "HER placed adayin
      -- secrets.se anahtari OLMALI VE boolean OLMALI") bu grubun HER placed
      -- adayı İÇİN zaten GARANTİ veriyor — bu coalesce PRATİKTE hiç
      -- tetiklenmemeliydi, ama sessiz bir varsayılan taşıması SAVUNMA
      -- TUTARLILIĞINI bozuyordu (üst kapı gelecekte bir REFAKTORLA
      -- bypass edilirse burası FARK ETTİRMEDEN yanlış 'se:false' üretirdi).
      -- Aşağıdaki İKİNCİ KATMAN denetim (v_d_placed_rows inşasından hemen
      -- SONRA) üst kapının GERÇEKTEN çalıştığını doğrular.
      select coalesce(jsonb_agg(
          r || jsonb_build_object(
            'class_pref', coalesce(v_entries_by_no->(r->>'candidate_no')->>'class_pref', 'farketmez'),
            'family_no', v_entries_by_no->(r->>'candidate_no')->>'family_no',
            'pref_classes', coalesce(v_entries_by_no->(r->>'candidate_no')->'pref_classes', '[]'::jsonb),
            'se', (v_secrets_se->>(r->>'candidate_no'))::boolean
          ) order by (r->>'rank')::int
        ), '[]'::jsonb)
      into v_d_placed_rows
      from jsonb_array_elements(v_results) as r
      where r->>'group' = v_d_group_key and r->>'outcome' = 'placed';

      -- Düzeltme turu 2 (küçük temizlik): `p0->'se' is null` disjunktü
      -- ÖLÜ KODDU — kaldırıldı. `jsonb_build_object('se', <sql-null-cast>)`
      -- anahtarı HER ZAMAN yazar (bir jsonb NESNESİNDE "eksik alan" ile
      -- "JSON null değerli alan" AYRI kavramlardır); dolayısıyla `p0->'se'`
      -- ASLA SQL NULL dönmez — SQL NULL bir değerden (::boolean cast'i
      -- başarısız/eksik anahtar) `jsonb_build_object` ile üretilen jsonb
      -- HER ZAMAN JSON `null` LİTERALİ olur (`'null'::jsonb`, kendisi
      -- SQL-NULL DEĞİLDİR). Bu durumu yakalayan TEK doğru araç
      -- `jsonb_typeof(...) = 'null'` (`<> 'boolean'` ile zaten kapsanır) —
      -- `is null` hiçbir zaman true olamayacağından hep ölü daldı.
      if exists (select 1 from jsonb_array_elements(v_d_placed_rows) as p0 where jsonb_typeof(p0->'se') <> 'boolean') then
        raise exception 'gecersiz_payload'
          using detail = format('dagitim: ic tutarlilik hatasi - grup=%s bir adayin se alani boolean degil (ust kapi ihlali, motor kusuru)', v_d_group_key);
      end if;

      select coalesce(jsonb_agg(jsonb_build_object(
          'members', members, 'family_no', family_no, 'class_pref', 'ayni'
        ) order by min_rank), '[]'::jsonb)
      into v_d_family_units
      from (
        select
          jsonb_agg((p->>'candidate_no')::int order by (p->>'candidate_no')::int) as members,
          min((p->>'rank')::int) as min_rank,
          p->>'family_no' as family_no
        from jsonb_array_elements(v_d_placed_rows) as p
        where p->>'class_pref' = 'ayni' and p->>'family_no' is not null
        group by p->>'family_no'
      ) fu;

      select coalesce(jsonb_agg(jsonb_build_object(
          'members', jsonb_build_array((p->>'candidate_no')::int),
          'family_no', p->>'family_no',
          'class_pref', p->>'class_pref'
        ) order by (p->>'rank')::int), '[]'::jsonb)
      into v_d_single_units
      from jsonb_array_elements(v_d_placed_rows) as p
      where not (p->>'class_pref' = 'ayni' and p->>'family_no' is not null);

      v_d_queue := v_d_family_units || v_d_single_units;

      while jsonb_array_length(v_d_queue) > 0 loop
        v_d_unit := v_d_queue->0;
        v_d_queue := v_d_queue - 0;
        v_d_forced_kapasite_asimi := false;

        select array_agg((m)::int order by (m)::int) into v_d_unit_members
        from jsonb_array_elements_text(v_d_unit->'members') as m;
        v_d_unit_member_count := array_length(v_d_unit_members, 1);
        v_d_unit_class_pref := v_d_unit->>'class_pref';
        v_d_unit_family_no := v_d_unit->>'family_no';

        select count(*) into v_d_unit_se_count
        from unnest(v_d_unit_members) as no
        where (v_secrets_se->>(no::text))::boolean = true;

        if v_balance_gender and exists (
          select 1 from unnest(v_d_unit_members) as no
          where coalesce(v_entries_by_no->(no::text)->>'gender', '') not in ('female', 'male', 'unspecified')
        ) then
          raise exception 'gecersiz_payload'
            using detail = format('dagitim: grup=%s balance.gender acik ama bir adayin gender degeri gecersiz', v_d_group_key);
        end if;
        if v_balance_age and exists (
          select 1 from unnest(v_d_unit_members) as no
          where coalesce(v_entries_by_no->(no::text)->>'bucket', '') not in ('buyuk', 'kucuk')
        ) then
          raise exception 'gecersiz_payload'
            using detail = format('dagitim: grup=%s balance.age acik ama bir adayin bucket degeri gecersiz', v_d_group_key);
        end if;

        -- ── skorlama: uygun (count_after<=cap) siniflar arasinda MIN skor ──
        v_d_best_class_id := null; v_d_best_score := null; v_d_any_eligible := false;
        for v_d_cur_class, v_d_c_ord in
          select c, ord from jsonb_array_elements(v_d_classes) with ordinality as ct(c, ord) order by ord
        loop
          v_d_cur_class_id := v_d_cur_class->>'class_id';
          v_d_cur_cap := (v_d_cur_class->>'effective_cap')::int;
          v_d_count_after := coalesce((v_d_class_count->>v_d_cur_class_id)::int, 0) + v_d_unit_member_count;
          if v_d_count_after > v_d_cur_cap then
            continue;
          end if;
          v_d_any_eligible := true;

          v_d_se_after := coalesce((v_d_class_se->>v_d_cur_class_id)::int, 0) + v_d_unit_se_count;
          v_d_score := 0;
          if v_d_se_after > v_inclusion_max then
            v_d_score := v_d_score + 5000;
          end if;

          v_d_ayri_flag := false;
          if v_d_unit_member_count = 1 and v_d_unit_class_pref = 'ayri' and v_d_unit_family_no is not null then
            select exists(
              select 1 from jsonb_array_elements(v_d_placed_rows) as p2
              where p2->>'class_pref' = 'ayri' and p2->>'family_no' = v_d_unit_family_no
                and (p2->>'candidate_no')::int <> v_d_unit_members[1]
                and v_assigned->>(p2->>'candidate_no') = v_d_cur_class_id
            ) into v_d_ayri_flag;
          end if;
          if v_d_ayri_flag then
            v_d_score := v_d_score + 3000;
          end if;

          v_d_term := 0;
          for v_d_member_no in select unnest(v_d_unit_members) loop
            v_d_req_list := coalesce(v_requests_by_no->(v_d_member_no::text), '[]'::jsonb);
            for v_d_req in select * from jsonb_array_elements(v_d_req_list) loop
              v_d_other_no := case when (v_d_req->>'no')::int = v_d_member_no then v_d_req->>'other_no' else v_d_req->>'no' end;
              -- Yalniz AYNI gruptaki taraf sayilir (spec: "karsi taraf AYNI
              -- grupta ZATEN atanmissa") — v_assigned TUM gruplar boyunca
              -- GLOBAL bir haritadir, grup filtresi olmadan grup-disi bir
              -- talep de burada yakalanip YANLIŞLIKLA 'ayni'/'ayri' skoru/
              -- unmet uretirdi (dogru yer: asagidaki AYRI gruplar-arasi
              -- geçiş, kind='aile_gruplar_arasi').
              if v_assigned ? v_d_other_no
                 and v_entries_by_no->(v_d_other_no)->>'group' = v_d_group_key
              then
                v_d_other_class := v_assigned->>v_d_other_no;
                v_d_req_kind := v_d_req->>'kind';
                if v_d_req_kind = 'ayni' and v_d_other_class <> v_d_cur_class_id then
                  v_d_term := v_d_term + 1000;
                elsif v_d_req_kind = 'ayri' and v_d_other_class = v_d_cur_class_id then
                  v_d_term := v_d_term + 1000;
                end if;
              end if;
            end loop;
          end loop;
          v_d_score := v_d_score + v_d_term;

          v_d_score := v_d_score + 500 * abs(v_d_se_after - v_d_se_ideal);

          v_d_term := 0;
          for v_d_member_no in select unnest(v_d_unit_members) loop
            v_d_member_entry := v_entries_by_no->(v_d_member_no::text);
            if jsonb_array_length(coalesce(v_d_member_entry->'pref_classes', '[]'::jsonb)) > 0
               and not (v_d_member_entry->'pref_classes' @> to_jsonb(v_d_cur_class_id))
            then
              v_d_term := v_d_term + 300;
            end if;
          end loop;
          v_d_score := v_d_score + v_d_term;

          if v_balance_gender then
            select coalesce((v_d_class_f->>v_d_cur_class_id)::int, 0) + count(*) filter (where v_entries_by_no->(no::text)->>'gender' = 'female'),
                   coalesce((v_d_class_m->>v_d_cur_class_id)::int, 0) + count(*) filter (where v_entries_by_no->(no::text)->>'gender' = 'male')
            into v_d_f_after, v_d_m_after
            from unnest(v_d_unit_members) as no;
            v_d_score := v_d_score + 100 * abs(v_d_f_after - v_d_m_after);
          end if;

          if v_balance_age then
            select coalesce((v_d_class_buyuk->>v_d_cur_class_id)::int, 0) + count(*) filter (where v_entries_by_no->(no::text)->>'bucket' = 'buyuk'),
                   coalesce((v_d_class_kucuk->>v_d_cur_class_id)::int, 0) + count(*) filter (where v_entries_by_no->(no::text)->>'bucket' = 'kucuk')
            into v_d_buyuk_after, v_d_kucuk_after
            from unnest(v_d_unit_members) as no;
            v_d_score := v_d_score + 10 * abs(v_d_buyuk_after - v_d_kucuk_after);
          end if;

          v_d_score := v_d_score + v_d_count_after;

          if v_d_best_score is null or v_d_score < v_d_best_score then
            v_d_best_score := v_d_score;
            v_d_best_class_id := v_d_cur_class_id;
          end if;
        end loop; -- siniflar (skorlama)

        if not v_d_any_eligible then
          if v_d_unit_member_count > 1 then
            v_constraint_relaxed := v_constraint_relaxed || jsonb_build_array(jsonb_build_object(
              'group', v_d_group_key, 'rule', 'kapasite_bolme', 'family_no', v_d_unit_family_no));

            select coalesce(jsonb_agg(jsonb_build_object(
                'members', jsonb_build_array(no), 'family_no', v_d_unit_family_no, 'class_pref', v_d_unit_class_pref
              ) order by no), '[]'::jsonb)
            into v_d_split_units
            from unnest(v_d_unit_members) as no;

            for v_d_member_no in select unnest(v_d_unit_members) order by 1 loop
              v_unmet := v_unmet || jsonb_build_array(jsonb_build_object(
                'group', v_d_group_key, 'candidate_no', v_d_member_no, 'other_candidate_no', null, 'kind', 'kapasite_bolme'));
            end loop;

            v_d_queue := v_d_split_units || v_d_queue;
            continue; -- while (bu birim atanmadi; uyeleri hemen ardindan tekil islenir)
          else
            v_d_forced_kapasite_asimi := true;
            v_d_best_class_id := null; v_d_min_count := null;
            for v_d_cur_class, v_d_c_ord in
              select c, ord from jsonb_array_elements(v_d_classes) with ordinality as ct(c, ord) order by ord
            loop
              v_d_cur_class_id := v_d_cur_class->>'class_id';
              v_d_count_after := coalesce((v_d_class_count->>v_d_cur_class_id)::int, 0);
              if v_d_best_class_id is null or v_d_count_after < v_d_min_count then
                v_d_min_count := v_d_count_after; v_d_best_class_id := v_d_cur_class_id;
              end if;
            end loop;

            v_constraint_relaxed := v_constraint_relaxed || jsonb_build_array(jsonb_build_object(
              'group', v_d_group_key, 'rule', 'kapasite_asimi', 'candidate_no', v_d_unit_members[1]));
          end if;
        end if;

        -- ── atamayi isle: durum guncelle + v_results'a class_id yaz ──
        v_d_class_count := jsonb_set(v_d_class_count, array[v_d_best_class_id],
          to_jsonb(coalesce((v_d_class_count->>v_d_best_class_id)::int, 0) + v_d_unit_member_count));
        v_d_class_se := jsonb_set(v_d_class_se, array[v_d_best_class_id],
          to_jsonb(coalesce((v_d_class_se->>v_d_best_class_id)::int, 0) + v_d_unit_se_count));

        if v_balance_gender then
          select coalesce((v_d_class_f->>v_d_best_class_id)::int, 0) + count(*) filter (where v_entries_by_no->(no::text)->>'gender' = 'female'),
                 coalesce((v_d_class_m->>v_d_best_class_id)::int, 0) + count(*) filter (where v_entries_by_no->(no::text)->>'gender' = 'male')
          into v_d_f_after, v_d_m_after
          from unnest(v_d_unit_members) as no;
          v_d_class_f := jsonb_set(v_d_class_f, array[v_d_best_class_id], to_jsonb(v_d_f_after));
          v_d_class_m := jsonb_set(v_d_class_m, array[v_d_best_class_id], to_jsonb(v_d_m_after));
        end if;
        if v_balance_age then
          select coalesce((v_d_class_buyuk->>v_d_best_class_id)::int, 0) + count(*) filter (where v_entries_by_no->(no::text)->>'bucket' = 'buyuk'),
                 coalesce((v_d_class_kucuk->>v_d_best_class_id)::int, 0) + count(*) filter (where v_entries_by_no->(no::text)->>'bucket' = 'kucuk')
          into v_d_buyuk_after, v_d_kucuk_after
          from unnest(v_d_unit_members) as no;
          v_d_class_buyuk := jsonb_set(v_d_class_buyuk, array[v_d_best_class_id], to_jsonb(v_d_buyuk_after));
          v_d_class_kucuk := jsonb_set(v_d_class_kucuk, array[v_d_best_class_id], to_jsonb(v_d_kucuk_after));
        end if;

        for v_d_member_no in select unnest(v_d_unit_members) loop
          v_d_member_no_text := v_d_member_no::text;
          v_assigned := jsonb_set(v_assigned, array[v_d_member_no_text], to_jsonb(v_d_best_class_id), true);
        end loop;

        select coalesce(jsonb_agg(
            case when (r->>'group') = v_d_group_key and r->>'outcome' = 'placed'
                      and (r->>'candidate_no')::int = any(v_d_unit_members)
                 then r || jsonb_build_object('class_id', v_d_best_class_id)
                 else r end
            order by ord), '[]'::jsonb)
        into v_results
        from jsonb_array_elements(v_results) with ordinality as t(r, ord);

        if not v_d_forced_kapasite_asimi then
          v_d_se_after := coalesce((v_d_class_se->>v_d_best_class_id)::int, 0);
          if v_d_se_after > v_inclusion_max then
            v_constraint_relaxed := v_constraint_relaxed || jsonb_build_array(jsonb_build_object(
              'group', v_d_group_key, 'rule', 'kaynastirma_tavani', 'family_no', v_d_unit_family_no));
            for v_d_member_no in select unnest(v_d_unit_members) order by 1 loop
              if (v_secrets_se->>(v_d_member_no::text))::boolean then
                v_unmet := v_unmet || jsonb_build_array(jsonb_build_object(
                  'group', v_d_group_key, 'candidate_no', v_d_member_no, 'other_candidate_no', null, 'kind', 'kaynastirma_tavani'));
              end if;
            end loop;
          end if;

          if v_d_unit_member_count = 1 and v_d_unit_class_pref = 'ayri' and v_d_unit_family_no is not null then
            select p2->>'candidate_no' into v_d_ayri_other_no
            from jsonb_array_elements(v_d_placed_rows) as p2
            where p2->>'class_pref' = 'ayri' and p2->>'family_no' = v_d_unit_family_no
              and (p2->>'candidate_no')::int <> v_d_unit_members[1]
              and v_assigned->>(p2->>'candidate_no') = v_d_best_class_id
            order by (p2->>'candidate_no')::int
            limit 1;

            if v_d_ayri_other_no is not null then
              v_constraint_relaxed := v_constraint_relaxed || jsonb_build_array(jsonb_build_object(
                'group', v_d_group_key, 'rule', 'aile_ayri', 'family_no', v_d_unit_family_no));
              v_unmet := v_unmet || jsonb_build_array(jsonb_build_object(
                'group', v_d_group_key, 'candidate_no', v_d_unit_members[1],
                'other_candidate_no', v_d_ayri_other_no::int, 'kind', 'aile_ayri'));
            end if;
          end if;

          for v_d_member_no in select unnest(v_d_unit_members) order by 1 loop
            v_d_req_list := coalesce(v_requests_by_no->(v_d_member_no::text), '[]'::jsonb);
            for v_d_req in select * from jsonb_array_elements(v_d_req_list) loop
              v_d_other_no := case when (v_d_req->>'no')::int = v_d_member_no then v_d_req->>'other_no' else v_d_req->>'no' end;
              -- Yalniz AYNI grup (bkz. skorlama dongusundeki AYNI notu).
              if v_assigned ? v_d_other_no
                 and v_entries_by_no->(v_d_other_no)->>'group' = v_d_group_key
              then
                v_d_other_class := v_assigned->>v_d_other_no;
                v_d_req_kind := v_d_req->>'kind';
                if v_d_req_kind = 'ayni' and v_d_other_class <> v_d_best_class_id then
                  v_unmet := v_unmet || jsonb_build_array(jsonb_build_object(
                    'group', v_d_group_key, 'candidate_no', v_d_member_no, 'other_candidate_no', v_d_other_no::int, 'kind', 'ayni'));
                elsif v_d_req_kind = 'ayri' and v_d_other_class = v_d_best_class_id then
                  v_unmet := v_unmet || jsonb_build_array(jsonb_build_object(
                    'group', v_d_group_key, 'candidate_no', v_d_member_no, 'other_candidate_no', v_d_other_no::int, 'kind', 'ayri'));
                end if;
              end if;
            end loop;

            v_d_member_entry := v_entries_by_no->(v_d_member_no::text);
            if jsonb_array_length(coalesce(v_d_member_entry->'pref_classes', '[]'::jsonb)) > 0
               and not (v_d_member_entry->'pref_classes' @> to_jsonb(v_d_best_class_id))
            then
              v_unmet := v_unmet || jsonb_build_array(jsonb_build_object(
                'group', v_d_group_key, 'candidate_no', v_d_member_no, 'other_candidate_no', null, 'kind', 'tercih_sinif'));
            end if;
          end loop;
        end if; -- not forced
      end loop; -- while kuyruk

      select coalesce(jsonb_agg(jsonb_build_object(
          'class_id', c->>'class_id',
          'count', coalesce((v_d_class_count->>(c->>'class_id'))::int, 0),
          'se_count', coalesce((v_d_class_se->>(c->>'class_id'))::int, 0)
        ) order by ord), '[]'::jsonb)
      into v_d_classes_report
      from jsonb_array_elements(v_d_classes) with ordinality as ct(c, ord);

      v_assigned_event := v_assigned_event || jsonb_build_array(jsonb_build_object(
        'group', v_d_group_key, 'classes', v_d_classes_report));
    end loop; -- gruplar (dağıtım)

    -- ── gruplar arası 'ayni' talep: E14 nedeniyle hicbir sinif secimiyle
    -- karsilastirilamaz, HER ZAMAN unmet 'aile_gruplar_arasi' (yalniz iki
    -- taraf da placed ise; degilse talep zaten degerlendirme disi) ──
    for v_d_req_row in
      select r from jsonb_array_elements(coalesce(p_payload->'requests', '[]'::jsonb)) with ordinality as rt(r, ord)
      order by ord
    loop
      if v_d_req_row->>'kind' = 'ayni'
         and v_assigned ? (v_d_req_row->>'no') and v_assigned ? (v_d_req_row->>'other_no')
      then
        v_d_no_group := v_entries_by_no->(v_d_req_row->>'no')->>'group';
        v_d_other_group := v_entries_by_no->(v_d_req_row->>'other_no')->>'group';
        if v_d_no_group is distinct from v_d_other_group then
          v_unmet := v_unmet || jsonb_build_array(jsonb_build_object(
            'group', v_d_no_group, 'candidate_no', (v_d_req_row->>'no')::int,
            'other_candidate_no', (v_d_req_row->>'other_no')::int, 'kind', 'aile_gruplar_arasi'));
        end if;
      end if;
    end loop;

    -- ── unmet_summary: grup basina kind sayimlari (aile_bolundu HEP 0 —
    -- bu motorda hic uretilmez, §5.8 promote_reserve'e ait) ──
    for v_d_group, v_g_ord in
      select g, g_ord from jsonb_array_elements(coalesce(p_payload->'groups', '[]'::jsonb)) with ordinality as gt(g, g_ord)
      order by g_ord
    loop
      v_d_group_key := v_d_group->>'key';
      select
        count(*) filter (where u->>'kind' = 'ayni'),
        count(*) filter (where u->>'kind' = 'ayri'),
        count(*) filter (where u->>'kind' = 'aile_ayri'),
        count(*) filter (where u->>'kind' = 'aile_gruplar_arasi'),
        count(*) filter (where u->>'kind' = 'tercih_sinif'),
        count(*) filter (where u->>'kind' = 'kaynastirma_tavani'),
        count(*) filter (where u->>'kind' = 'kapasite_bolme')
      into v_d_kind_ayni, v_d_kind_ayri, v_d_kind_aile_ayri, v_d_kind_aile_gruplar_arasi,
           v_d_kind_tercih_sinif, v_d_kind_kaynastirma_tavani, v_d_kind_kapasite_bolme
      from jsonb_array_elements(v_unmet) as u
      where u->>'group' = v_d_group_key;

      v_unmet_summary := v_unmet_summary || jsonb_build_array(jsonb_build_object(
        'group', v_d_group_key,
        'ayni', coalesce(v_d_kind_ayni, 0), 'ayri', coalesce(v_d_kind_ayri, 0),
        'aile_ayri', coalesce(v_d_kind_aile_ayri, 0),
        'aile_gruplar_arasi', coalesce(v_d_kind_aile_gruplar_arasi, 0),
        'aile_bolundu', 0,
        'tercih_sinif', coalesce(v_d_kind_tercih_sinif, 0),
        'kaynastirma_tavani', coalesce(v_d_kind_kaynastirma_tavani, 0),
        'kapasite_bolme', coalesce(v_d_kind_kapasite_bolme, 0)
      ));
    end loop;

    if exists (
      select 1 from jsonb_array_elements(v_results) as r
      where r->>'outcome' = 'placed' and r->>'class_id' is null
    ) then
      raise exception 'gecersiz_payload'
        using detail = 'dagitim: ic tutarlilik hatasi - placed adaylardan biri sinif atamasi ALMADAN kaldi (motor kusuru)';
    end if;

    v_assignment_hash_text := public.g41_assignment_text(v_results);
  end if; -- v_do_distribution

  v_result_hash_text := public.g41_result_text(v_results);

  if v_do_distribution then
    return jsonb_build_object(
      'results', v_results,
      'waitlisted', (select coalesce(jsonb_agg(x order by x), '[]'::jsonb) from unnest(v_waitlisted) as x),
      'result_hash', encode(digest(v_result_hash_text, 'sha256'), 'hex'),
      'tiers', v_tiers_report,
      'assigned', v_assigned_event,
      'constraint_relaxed', v_constraint_relaxed,
      'unmet', v_unmet,
      'unmet_summary', v_unmet_summary,
      'assignment_hash', encode(digest(v_assignment_hash_text, 'sha256'), 'hex')
    );
  else
    return jsonb_build_object(
      'results', v_results,
      'waitlisted', (select coalesce(jsonb_agg(x order by x), '[]'::jsonb) from unnest(v_waitlisted) as x),
      'result_hash', encode(digest(v_result_hash_text, 'sha256'), 'hex'),
      'tiers', v_tiers_report
    );
  end if;
end;
$$;

revoke all on function public.lottery_engine(jsonb, jsonb, bytea) from public, anon, authenticated;
revoke execute on function public.lottery_engine(jsonb, jsonb, bytea) from service_role;
