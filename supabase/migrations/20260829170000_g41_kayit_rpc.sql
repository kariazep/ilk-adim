-- G41 Görev 10 (docs/superpowers/specs/2026-08-27-kura-v2-design.md §3, §4.6,
-- §4.7, §5.7, §5.8, §5.9; .superpowers/sdd/2026-08-27-g41-kura-v2/
-- task-10-brief.md) — KAYIT/TERFİ RPC'leri: `enroll_application` v2, kilit
-- sonrası vazgeçme (`save_application` withdraw dalı genişlemesi),
-- `promote_reserve`. Faz C'nin SON görevi.
--
-- İçerik:
--   0. Yardımcı fonksiyonlar (dört tanesi, hepsi İÇSEL — hiçbir role GRANT
--      edilmez, yalnız G40 "kimse erişemez doğar" üçlüsü):
--      a) g41_atanan_sinif(org, application_id) — §5.9 coalesce zincirinin
--         SON İKİ halkası: son reserve_promoted.class_id → lottery_results.
--         class_id (outcome='placed'). `p.class_id` (istemcinin AÇIK
--         override'ı) bu fonksiyonun DIŞINDA, enroll_application'ın
--         KENDİSİNDE en başa eklenir (coalesce(p.class_id, ...)).
--      b) g41_sinif_bekleyen_atanmis(org, class_id, exclude?) — "sınıfa
--         kurada atanmış ya da terfiyle atanmış, kaydolmamış, vazgeçmemiş
--         placed" sayısı (§5.9 rezervli sayımın İKİNCİ terimi).
--      c) g41_sinif_kayitli_sayisi(org, class_id) — o sınıfa halihazırda
--         KAYITLI (children, status='active') çocuk sayısı (§5.9 birinci
--         terim, "enrolled").
--      d) g41_bosalma_tazele(org, lottery_id, actor, application_id?) —
--         Görev 9 devri: `withdrawn_after_lock=true` + `status='placed'`
--         (draw bu bayrağı BİLMEZ, çekiliş yine de yerleştirebilir) adaylar
--         için TEMBEL uzlaştırma — eksik `vacated` placement_event'i +
--         audit'i üretir, `applications.status:='withdrawn'` yazar.
--         `promote_reserve`nin boşalma sayacı VE `enroll_application`ın
--         durum denetimi bu YARDIMCIYI ÇAĞIRIR (paylaşılan tek gerçek
--         kaynak — iki ayrı kopya YOK).
--   1. `save_application` (create or replace; Görev 7 gövdesi TABAN) —
--      YALNIZ withdraw dalı genişler (§5.7): `locked`'da artık reddedilmez
--      (bayrak), `drawn/approved`'da YALNIZ `placed` muaf (vacated olayı +
--      gerekçe zorunlu), diğer durumlar (`pending`/`waitlisted`) HÂLÂ
--      `kura_kilitli` (§3 kapalı listesi — muafiyet YALNIZ placed).
--   2. `enroll_application` v2 (create or replace; G26 gövdesi TABAN — G22
--      veli bağı + G26 rıza taşıma + çocuk limiti + plan limiti AYNEN) —
--      sınıf kaynağı coalesce zinciri, sapma notu, rezervli kapasite
--      (v2-YALNIZ; v1 salt-okunur uyum: class_id zorunlu, kapasite atlanır),
--      withdrawn_after_lock+placed → DOĞRUDAN gecersiz_durum (Postgres
--      statement atomikliği yüzünden "önce yaz sonra hata fırlat" BU
--      ÇAĞRIDA kalıcılaşamaz — bkz. kontrolör-benzeri karar (f) aşağıda;
--      gerçek `vacated` kaydı yalnız `promote_reserve`nin BAŞARIYLA
--      tamamlanan taramasında oluşur).
--   3. `promote_reserve(p)` — YENİ. Yalnız `approved`; ortak boşalma
--      yardımcısı (0.d) + grup taraması (kanonik sıra = criteria.age_groups);
--      hedef = aynı grupta en küçük rank'lı henüz-terfi-etmemiş reserve
--      bileti (aile atomik — family_group_no + draw_together); bilet >
--      boşalma → yedek_bilet_sigmaz (aile_bolme_onayi ile gerekçeli böl);
--      sınıf = boşalanın sınıfı (§5.9 kapasitesiyle DENETLENİR, doluysa
--      sinif_dolu — "sıradaki uygun sınıfa" OTOMATİK KAYMA YOK, kasıtlı);
--      lottery_results/lottery_entries/lottery_snapshots/lotteries'e
--      DOKUNMAZ (§3 muafiyeti BUNDAN gelir, kendisi kura_onaylandi
--      KONTROLÜ YAPMAZ — yalnız `approved` ZORUNLULUĞU, `kura_onaysiz`).
--   4. audit-actions kataloğuna `lottery.reserve_promoted` (ayrı commit'te
--      DEĞİL, AYNI commit'te packages/shared/src/audit-actions.ts).
--
-- KONTROLÖR-BENZERİ KARARLAR (bu görevde tek-ajan bağlamında alınan, gerekçeli):
--   (a) promote_reserve grant='authenticated' YALNIZ (spec §4.6 tablosu) —
--       enroll_application'ın AKSİNE (bkz. (b)) service_role EKLENMEDİ:
--       promote_reserve YENİ bir fonksiyon, hiçbir mevcut pgTAP/EF onu
--       service_role'den beklemiyor.
--   (b) enroll_application'ın v1 ACL'i (`authenticated, service_role`)
--       AYNEN KORUNDU — spec §4.6 tablosu yalnız "authenticated" der, ama
--       58_vasi_rpc.sql:589-590 (KAPSAM DIŞI dosya, G22) service_role'ün
--       enroll_application'ı ÇAĞIRABİLDİĞİNİ pgTAP'la PİNLİYOR; o dosyaya
--       dokunmak kapsam ihlali olurdu — ACL BİLİNÇLİ OLARAK gevşek bırakıldı.
--   (c) "boşalma" GRUP bazlıdır, SINIF bazlı DEĞİL — bir `vacated` olayının
--       grubu `lottery_entries.age_group_key` (from_candidate_no üzerinden)
--       ile bulunur, `lottery_results.age_group_key` DEĞİL — ikincisi YALNIZ
--       outcome='placed' satırlar için doludur; bir aday DAHA ÖNCE
--       promote_reserve ile terfi etmiş (outcome hâlâ 'reserve') ve SONRA
--       tekrar vazgeçmişse (drawn/approved+placed dalı) onun grubu
--       lottery_results'tan OKUNAMAZ (outcome değişmez) — entries HER ZAMAN
--       doludur, tek güvenilir kaynak budur.
--   (d) "hangi grubun boşalması varsa o grup" — kanonik grup sırası
--       (`criteria->'age_groups'` dizi sırası) taranır; bir grupta
--       kullanılabilir boşalma (vacated − terfi) > 0 VE terfi etmemiş bir
--       reserve satırı VARSA o grup + o bilet HEDEFTİR (uygun/uygun-değil
--       fark etmez, DURULUR — başka bir gruba KAYILMAZ); boşalma>0 ama
--       reserve YOKSA sıradaki gruba geçilir; hiçbir grup eşleşmezse
--       `yedek_yok`.
--   (e) Aile bileti bölünürken (aile_bolme_onayi) promota edilecek üyeler
--       `candidate_no ASC` sırasının İLK `kullanılabilir-boşalma` tanesi
--       (motorun kendi "kapasite_bolme" bölme sırasıyla AYNI ilke, §5.4-6).
--       Tüketilen `vacated` olayları FIFO (`created_at` ASC) seçilir —
--       birden çok boşalma AYNI grupta AMA FARKLI sınıflarda olabilir; her
--       promota edilen üye BİRİ-BİRİNE karşılık gelen boşalan sınıfı alır.
--   (f) enroll_application'ın withdrawn_after_lock+placed dalı — AMPİRİK
--       DOĞRULAMA (bu görev sırasında, yerel Postgres'te): bir plpgsql
--       fonksiyonu içinde `perform baska_fonksiyon()` (yazar) SONRASINDA
--       AYNI çağrıda `raise exception` edilirse, o TEK statement'ın
--       YAPTIĞI HER ŞEY (iç içe çağrılar DAHİL — hatta yakalanıp yeniden
--       fırlatılan bir alt-blok bile) GERİ ALINIR; bu depoda autonomous
--       transaction (dblink/pg_background) YOK. Bu yüzden "önce
--       g41_bosalma_tazele'yi çağır, sonra gecersiz_durum fırlat" TASARIMI
--       (ilk taslak) YAZDIĞI `vacated` satırını SESSİZCE siler — kanıtlanan
--       bug, düzeltilmiş tasarım: enroll_application bu adayı DOĞRUDAN
--       `withdrawn_after_lock` bayrağına bakarak reddeder (yardımcıyı HİÇ
--       ÇAĞIRMAZ); gerçek uzlaştırma yalnız `promote_reserve`nin BAŞARIYLA
--       tamamlanan (raise ETMEYEN) çağrılarında kalıcılaşır — o da zaten
--       kendi boşalma sayacı için ayrıca gereklidir, tembel tespit YİNE TEK
--       yardımcıda yaşar (spec'in "tek gerçek kaynak" ilkesi bozulmadı,
--       yalnız TETİKLEYİCİ tek başlangıç noktasına — promote_reserve —
--       indirgendi).
--
-- ════════════════════════════════════════════════════════════════════
-- DÜZELTME TURU 1 (kontrolör incelemesi — Y1/Y2 YÜKSEK, O1/O2/item5/D1-D4
-- kararlı düzeltmeler; idempotency borcu Görev 11 kartına yazıldı):
--   Y1 — promote_reserve hedef + aile bilet sorgularına `applications`
--        JOIN'i (`withdrawn_after_lock=false and status='waitlisted'`):
--        önceden kilit sonrası vazgeçmiş (bayraklı) bir reserve aday HEDEF
--        olarak seçilebiliyordu ("ölü kilit" — o zaten g41_bosalma_tazele
--        tarafından hiç GÖRÜLMEZ, çünkü reserve outcome asla 'placed'e
--        dönüşmez) — artık ELENİR, terfi SIRADAKİ uygun aday/bilete geçer.
--   Y2 — g41_bosalma_tazele PERFORM'u üç hata-FIRLATMAYAN yola bağlandı:
--        `lottery_draw` sonu + `approve_lottery` sonu (bu ikisinin
--        GÖVDELERİ bu migration'da `create or replace` ile BİREBİR
--        kopyalandı, TEK eklenen satır — bkz. aşağıdaki 4./5. bölümler;
--        draw/approve gövdelerine "dokunma" yasağı YALNIZ bu kalem için
--        kaldırıldı) + `enroll_application`ın KENDİ başarılı dalı (kendi
--        adayı için DEĞİL — bkz. karar f — ama AYNI kuradaki BAŞKA
--        adaylar için). Artık `promote_reserve`yi hiç çağırmadan da (draw
--        veya approve gerçekleştiği anda) `vacated` kayıtları doğar.
--   O1 — promote_reserve'e opsiyonel `class_id` (+ farklıysa zorunlu
--        `deviation_note`) override'ı: `sinif_dolu` kilidini kırar (boşalanın
--        sınıfı yerine personelin seçtiği sınıfa terfi), audit diff
--        `{deviation:true}`.
--   O2 — enroll_application'ın sapma denetimi artık `v_atanan_class_id IS
--        NULL` iken de (bilinen bir varsayılan YOKKEN AÇIKÇA bir sınıf
--        seçilmişse) sapma SAYAR (gerekçe zorunlu + audit).
--   item5 — Aile `class_preference='ayni'` iken terfi AYRILIRSA (üyeler
--        farklı sınıflara düşerse — birden çok boşalan sınıf FIFO
--        tüketildiğinde olabilir) `lottery_unmet_requests(kind='ayni')`
--        yazılır.
--   D1 — `class_capacity_max` cast'lerine `coalesce(...,20)` (spec §4.5
--        varsayılanı): alan eksik/null olsaydı `least(x,null)=null` ile
--        kapasite denetimi SESSİZCE fail-open olurdu.
--   D2 — promote_reserve'in class-cap advisory kilitleri artık üye
--        döngüsünden ÖNCE, DISTINCT sınıflar üzerinde `class_id ASC`
--        sırayla, AYRI bir ön-döngüde alınır (üye sırası candidate_no
--        ASC'tir, sınıf kimliğiyle İLGİSİZ — kanonik kilit sırası olmadan
--        iki eş zamanlı çağrı TERS sırada kilitleyip deadlock üretebilirdi).
--   D3 — enroll_application'ın `kura_onaysiz` savunması `FOUND` global
--        değişkeni yerine kendi kendine yeten `v_lottery.id is null`
--        biçimine alındı (kırılgan örtük bağımlılık kapandı).
--   D4 — save_application'ın withdraw dalı: v1 kurada (`criteria.version`
--        yok) YENİ vacated/terfi altyapısı UYGULANMAZ — HER durum
--        (`placed` DAHİL) mevcut (Görev 10 ÖNCESİ) `kura_kilitli` davranışı
--        AYNEN korunur; yalnız v2 kurada placed muafiyeti işler.
-- ════════════════════════════════════════════════════════════════════
-- ────────────────────────────────────────────────────────────────────────
-- GERİ ALMA (ters sırada):
--   revoke execute on function public.approve_lottery(jsonb) from authenticated, service_role;
--   -- approve_lottery: 20260812140000_g20_lokasyon_yetki.sql:59-155
--   -- gövdesini (perform satırı OLMADAN) `create or replace` ile ÜZERİNE yaz.
--   revoke execute on function public.lottery_draw(jsonb) from service_role;
--   -- lottery_draw: 20260829160000_g41_cekim_rpc.sql:89-515 gövdesini
--   -- (perform satırı OLMADAN) `create or replace` ile ÜZERİNE yaz.
--   revoke execute on function public.promote_reserve(jsonb) from authenticated;
--   drop function if exists public.promote_reserve(jsonb);
--   -- save_application/enroll_application: Görev 7/G26 sürümlerine döner —
--   -- bu migration'ın 1./2. bölümlerini o dosyalardaki BİREBİR gövdeyle
--   -- (20260829140000_g41_tanim_rpc.sql:972-1419 / 20260819120000_g26_
--   -- basvuru_riza.sql:416-678) `create or replace` ile ÜZERİNE yaz.
--   drop function if exists public.g41_bosalma_tazele(uuid, uuid, uuid, uuid);
--   drop function if exists public.g41_sinif_kayitli_sayisi(uuid, uuid);
--   drop function if exists public.g41_sinif_bekleyen_atanmis(uuid, uuid, uuid);
--   drop function if exists public.g41_atanan_sinif(uuid, uuid);


-- ════════════════════════════════════════════════════════════════════
-- 0.a g41_atanan_sinif — §5.9 coalesce zincirinin son iki halkası.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.g41_atanan_sinif(p_org uuid, p_application_id uuid)
returns uuid
language sql
stable
set search_path = public
as $$
  select coalesce(
    (select pe.class_id
       from lottery_placement_events pe
       where pe.organization_id = p_org and pe.application_id = p_application_id and pe.kind = 'reserve_promoted'
       order by pe.created_at desc, pe.id desc
       limit 1),
    (select lr.class_id
       from lottery_results lr
       where lr.organization_id = p_org and lr.application_id = p_application_id and lr.outcome = 'placed'
       limit 1)
  );
$$;

revoke all on function public.g41_atanan_sinif(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.g41_atanan_sinif(uuid, uuid) from service_role;


-- ════════════════════════════════════════════════════════════════════
-- 0.b g41_sinif_bekleyen_atanmis — §5.9 rezervli sayımın "atanmış,
--     kaydolmamış, vazgeçmemiş placed" terimi. `p_exclude_application_id`
--     enroll_application'ın KENDİ başvurusunu çift saymaması içindir (o
--     başvuru zaten 'placed' durumda ve rezervli sayıma dahil OLURDU; +1
--     zaten AYRI eklenir).
--
--     Performans notu (bilinçli sınırlama): N=org'daki TÜM 'placed'
--     başvurular üzerinde satır-başına `g41_atanan_sinif` çağrısı YAPAR
--     (N+1 desen) — bu projenin ölçeğinde (anaokulu, onlarca-yüzlerce
--     başvuru) kabul edilebilir; büyük ölçekte indekslenmiş bir görünüm
--     gerekirdi (kapsam dışı, not edildi).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.g41_sinif_bekleyen_atanmis(p_org uuid, p_class_id uuid, p_exclude_application_id uuid default null)
returns int
language sql
stable
set search_path = public
as $$
  select count(*)::int
  from applications a
  where a.organization_id = p_org
    and a.status = 'placed'
    and (p_exclude_application_id is null or a.id <> p_exclude_application_id)
    and public.g41_atanan_sinif(p_org, a.id) = p_class_id;
$$;

revoke all on function public.g41_sinif_bekleyen_atanmis(uuid, uuid, uuid) from public, anon, authenticated;
revoke execute on function public.g41_sinif_bekleyen_atanmis(uuid, uuid, uuid) from service_role;


-- ════════════════════════════════════════════════════════════════════
-- 0.c g41_sinif_kayitli_sayisi — §5.9 rezervli sayımın "enrolled" terimi.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.g41_sinif_kayitli_sayisi(p_org uuid, p_class_id uuid)
returns int
language sql
stable
set search_path = public
as $$
  select count(*)::int
  from children c
  where c.organization_id = p_org and c.class_id = p_class_id
    and c.deleted_at is null and c.status = 'active';
$$;

revoke all on function public.g41_sinif_kayitli_sayisi(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.g41_sinif_kayitli_sayisi(uuid, uuid) from service_role;


-- ════════════════════════════════════════════════════════════════════
-- 0.d g41_bosalma_tazele — Görev 9 devri: withdrawn_after_lock=true VE
--     status='placed' (draw bu bayrağı BİLMEDEN yine de yerleştirmiş
--     olabilir) adaylar için TEMBEL uzlaştırma. `p_application_id` NULL ise
--     TÜM kura taranır (promote_reserve'in boşalma sayacı öncesi); DOLU ise
--     yalnız o başvuru (enroll_application'ın giriş denetimi).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.g41_bosalma_tazele(p_org uuid, p_lottery_id uuid, p_actor uuid, p_application_id uuid default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row record;
begin
  for v_row in
    select a.id as application_id, lr.candidate_no, lr.class_id
    from applications a
    join lottery_results lr
      on lr.lottery_id = p_lottery_id and lr.application_id = a.id and lr.outcome = 'placed'
    where a.organization_id = p_org
      and a.status = 'placed'
      and a.withdrawn_after_lock = true
      and (p_application_id is null or a.id = p_application_id)
      and not exists (
        select 1 from lottery_placement_events pe
        where pe.lottery_id = p_lottery_id and pe.kind = 'vacated' and pe.application_id = a.id
      )
  loop
    insert into lottery_placement_events (
      organization_id, lottery_id, kind, application_id, from_candidate_no, class_id, note, created_by
    ) values (
      p_org, p_lottery_id, 'vacated', v_row.application_id, v_row.candidate_no, v_row.class_id,
      'Otomatik: kilit sonrasi vazgecme bayragi tasiyan aday cekiliste asil cikti (G41 Gorev 9 devri).',
      p_actor
    );

    update applications set status = 'withdrawn' where id = v_row.application_id;

    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
    values (p_org, p_actor, 'application.updated', 'application', v_row.application_id,
            jsonb_build_object('action', 'vacated', 'auto', true, 'from_candidate_no', v_row.candidate_no));
  end loop;
end;
$$;

revoke all on function public.g41_bosalma_tazele(uuid, uuid, uuid, uuid) from public, anon, authenticated;
revoke execute on function public.g41_bosalma_tazele(uuid, uuid, uuid, uuid) from service_role;


-- ════════════════════════════════════════════════════════════════════
-- 1. save_application(p) v3 — TABAN 20260829140000_g41_tanim_rpc.sql:
--    972-1419 BİREBİR (ÜÇ KAPI, period kilidi, tüm v2 alanları, SE rıza
--    geri çekme otomasyonu — HİÇBİRİ değişmedi). DEĞİŞEN: yalnız `withdraw`
--    dalının GÖVDESİ (§5.7).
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
  v_location_id uuid;

  v_c_kvkk boolean;
  v_c_photo boolean;
  v_c_health boolean;
  v_c_channel text;
  v_c_any boolean;

  -- G41 Görev 7 — v2 alanları (§4.2).
  v_lottery_position text;
  v_position_reason_code text;
  v_position_note text;
  v_age_group_override text;
  v_se boolean;
  v_se_auto_withdrawn boolean := false;
  v_pref_in jsonb;
  v_pref_elem text;
  v_i int;
  v_preferred_class_ids uuid[];

  -- G41 Görev 10 — withdraw dalı (§5.7).
  v_period_lottery lotteries%rowtype;
  v_withdraw_note text;
  v_from_candidate_no int;
  v_from_class_id uuid;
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
  -- withdraw (§5.7 — G41 Görev 10)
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

    -- Dönem kurasının GÜNCEL evresi tek sorguda ("dönem başına tek kura"
    -- değişmezi — locked/drawn/approved üçlüsünden en fazla biri aktiftir).
    select * into v_period_lottery from lotteries
    where organization_id = v_org and period = v_application.period
      and status in ('locked','drawn','approved')
    limit 1;

    if found then
      if v_period_lottery.status = 'locked' then
        -- §5.7 md.1 — kilit sonrası vazgeçme ARTIK REDDEDİLMEZ: yalnız
        -- bayrak. status/payload DEĞİŞMEZ (draw bayrağı OKUYUP kendisi
        -- vacated'a çevirir — bkz. Görev 9 devri, g41_bosalma_tazele).
        if v_application.status <> 'pending' then
          raise exception 'gecersiz_durum';
        end if;

        update applications set withdrawn_after_lock = true where id = v_application_id;

        insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
        values (v_org, auth.uid(), 'application.updated', 'application', v_application_id,
                jsonb_build_object('action', 'withdraw_after_lock'));

        return v_application_id;
      end if;

      -- D4 (düzeltme turu 1, kontrolör kararı) — v1 kurada (criteria.version
      -- yok) YENİ vacated/terfi altyapısı (promote_reserve, §5.8/§5.9)
      -- UYGULANMAZ — v1 salt-okunur uyum İLKESİ withdraw'a da GENİŞLER:
      -- HER durum (placed DAHİL) mevcut (Görev 10 ÖNCESİ) davranışla AYNEN
      -- `kura_kilitli`. Yalnız v2 kurada aşağıdaki placed muafiyeti işler.
      if (v_period_lottery.criteria->>'version') is distinct from '2' then
        raise exception 'kura_kilitli';
      end if;

      -- drawn/approved — §3 kapalı listesinin muafiyeti YALNIZ `placed`
      -- için geçerlidir; pending/waitlisted/diğer HÂLÂ kura_kilitli (Görev 7
      -- davranışı AYNEN korunur, yalnız placed dalı BURADA ayrışır).
      if v_application.status <> 'placed' then
        raise exception 'kura_kilitli';
      end if;

      v_withdraw_note := nullif(trim(coalesce(p->>'withdraw_note', '')), '');
      if v_withdraw_note is null or length(v_withdraw_note) > 500 then
        raise exception 'gecersiz_girdi';
      end if;

      select candidate_no into v_from_candidate_no
      from lottery_entries
      where lottery_id = v_period_lottery.id and application_id = v_application_id;

      v_from_class_id := public.g41_atanan_sinif(v_org, v_application_id);

      insert into lottery_placement_events (
        organization_id, lottery_id, kind, application_id, from_candidate_no, class_id, note, created_by
      ) values (
        v_org, v_period_lottery.id, 'vacated', v_application_id, v_from_candidate_no, v_from_class_id,
        v_withdraw_note, auth.uid()
      );

      update applications set status = 'withdrawn' where id = v_application_id;

      insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
      values (v_org, auth.uid(), 'application.updated', 'application', v_application_id,
              jsonb_build_object('action', 'vacated', 'lottery_id', v_period_lottery.id));

      return v_application_id;
    end if;

    -- draft/hiç kura yok — kilit-öncesi davranış AYNEN (Görev 7 öncesi).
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
  if p ? 'family_group_id' then
    -- TK-F — bu alan YALNIZ save_family_group üzerinden değişir.
    raise exception 'gecersiz_girdi';
  end if;

  if not v_is_create then
    select * into v_application from applications
    where id = v_application_id and organization_id = v_org
    for update;

    if not found then
      raise exception 'basvuru_bulunamadi';
    end if;

    if exists (
      select 1 from lotteries
      where organization_id = v_org and period = v_application.period and status in ('locked','drawn','approved')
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
    if exists (
      select 1 from lotteries
      where organization_id = v_org and period = v_period and status in ('locked','drawn','approved')
    ) then
      raise exception 'kura_kilitli';
    end if;
  else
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

  begin
    v_location_id := nullif(p->>'location_id', '')::uuid;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  if v_location_id is not null
     and v_location_id not in (select public.current_location_ids(v_org)) then
    raise exception 'yetkisiz';
  end if;

  -- ══════════════════════════════════════════════════════════════════
  -- G41 Görev 7 — konum/gerekçe/tercih alanları (§4.2 CHECK'lerinin RPC
  -- ikizleri). UPDATE'te (v_is_create DEĞİLKEN) her v2 alanı "anahtar
  -- yoksa KORU" semantiğiyle ele alınır. CREATE'te anahtar yoksa v1 ile
  -- AYNI varsayılanlar (havuz/false/'{}'/null) kullanılır.
  -- ══════════════════════════════════════════════════════════════════
  if p ? 'lottery_position' then
    v_lottery_position := coalesce(nullif(trim(coalesce(p->>'lottery_position', '')), ''), 'havuz');
  else
    v_lottery_position := case when v_is_create then 'havuz' else v_application.lottery_position end;
  end if;
  if v_lottery_position not in ('havuz','dogrudan','havuz_disi') then
    raise exception 'gecersiz_girdi';
  end if;

  if p ? 'position_reason_code' then
    v_position_reason_code := nullif(trim(coalesce(p->>'position_reason_code', '')), '');
  else
    v_position_reason_code := case when v_is_create then null else v_application.position_reason_code end;
  end if;

  if p ? 'position_note' then
    v_position_note := nullif(trim(coalesce(p->>'position_note', '')), '');
  else
    v_position_note := case when v_is_create then null else v_application.position_note end;
  end if;
  if v_position_note is not null and length(v_position_note) > 500 then
    raise exception 'gecersiz_girdi';
  end if;

  if v_lottery_position = 'havuz' then
    if v_position_reason_code is not null then
      raise exception 'gecersiz_girdi';
    end if;
  elsif v_lottery_position = 'dogrudan' then
    if v_position_reason_code is null or v_position_reason_code not in
       ('sehit_gazi','ozel_egitim','personel_cocugu','koruma_altinda','milli_sporcu','okul_karari','diger') then
      raise exception 'gecersiz_girdi';
    end if;
  else -- havuz_disi
    if v_position_reason_code is null or v_position_reason_code not in
       ('yas_disi','belge_eksik','okul_karari','diger') then
      raise exception 'gecersiz_girdi';
    end if;
  end if;

  if v_position_reason_code in ('okul_karari','diger') and v_position_note is null then
    raise exception 'gecersiz_girdi';
  end if;

  if p ? 'age_group_key_override' then
    v_age_group_override := nullif(trim(coalesce(p->>'age_group_key_override', '')), '');
  else
    v_age_group_override := case when v_is_create then null else v_application.age_group_key_override end;
  end if;
  if v_age_group_override is not null then
    if v_lottery_position <> 'dogrudan' then
      raise exception 'gecersiz_girdi';
    end if;
    if v_age_group_override !~ '^[a-z0-9_]{1,20}$' then
      raise exception 'gecersiz_girdi';
    end if;
  end if;

  if p ? 'special_education' then
    begin
      v_se := coalesce((p->>'special_education')::boolean, false);
    exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
      raise exception 'gecersiz_girdi';
    end;
  else
    v_se := case when v_is_create then false else v_application.special_education end;
  end if;

  if p ? 'preferred_class_ids' then
    v_preferred_class_ids := '{}';
    v_pref_in := p->'preferred_class_ids';
    if jsonb_typeof(v_pref_in) is distinct from 'array' then
      raise exception 'gecersiz_girdi';
    end if;
    for v_i in 0 .. jsonb_array_length(v_pref_in) - 1 loop
      if jsonb_typeof(v_pref_in -> v_i) is distinct from 'string' then
        raise exception 'gecersiz_girdi';
      end if;
      v_pref_elem := v_pref_in ->> v_i;
      if v_pref_elem is null or v_pref_elem !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then
        raise exception 'gecersiz_girdi';
      end if;
      v_preferred_class_ids := array_append(v_preferred_class_ids, v_pref_elem::uuid);
    end loop;
  else
    v_preferred_class_ids := case when v_is_create then '{}'::uuid[] else v_application.preferred_class_ids end;
  end if;

  -- G26 Bölüm 4 Görev 3 (D6) — rıza alanları (alan doğrulamalarının SONUNDA,
  -- yalnız 'save' dalında — 'withdraw' erken döndüğü için buraya ulaşmaz).
  begin
    v_c_kvkk   := coalesce((p->>'consent_kvkk_aydinlatma')::boolean, false);
    v_c_photo  := coalesce((p->>'consent_photo')::boolean, false);
    v_c_health := coalesce((p->>'consent_health_data')::boolean, false);
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  v_c_channel := coalesce(nullif(trim(coalesce(p->>'consent_channel','')),''), 'panel');
  if v_c_channel not in ('panel','paper') then
    raise exception 'gecersiz_girdi';
  end if;

  v_c_any := v_c_kvkk or v_c_photo or v_c_health;

  -- G41 Görev 7 (TK-G) — SE rıza geri çekme (§4.2).
  if not v_is_create and v_application.special_education and not v_c_health then
    v_se := false;
    v_se_auto_withdrawn := true;
    if v_application.position_reason_code = 'ozel_egitim' then
      v_lottery_position := 'havuz';
      v_position_reason_code := null;
      v_age_group_override := null;
    end if;
  end if;

  -- §4.2 CHECK'lerinin RPC ikizi (son güvenlik ağı — ham 23514 sızdırmaz).
  if v_se and not v_c_health then
    raise exception 'gecersiz_girdi';
  end if;
  if v_position_reason_code = 'ozel_egitim' and not (v_se and v_c_health) then
    raise exception 'gecersiz_girdi';
  end if;

  if v_is_create then
    insert into applications (
      organization_id, period, child_first_name, child_last_name, birth_date, gender,
      guardian_name, guardian_phone, guardian_email, priority_flags, note, status, location_id,
      consent_kvkk_aydinlatma, consent_photo, consent_health_data, consent_channel, consent_at,
      lottery_position, position_reason_code, position_note, age_group_key_override,
      special_education, preferred_class_ids
    ) values (
      v_org, v_period, v_first, v_last, v_birth_date, v_gender,
      v_guardian_name, v_guardian_phone, v_guardian_email, v_priority_flags, v_note, 'pending', v_location_id,
      v_c_kvkk, v_c_photo, v_c_health, v_c_channel, case when v_c_any then now() else null end,
      v_lottery_position, v_position_reason_code, v_position_note, v_age_group_override,
      v_se, v_preferred_class_ids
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
      note = v_note,
      location_id = coalesce(v_location_id, location_id),
      consent_kvkk_aydinlatma = v_c_kvkk,
      consent_photo = v_c_photo,
      consent_health_data = v_c_health,
      consent_channel = v_c_channel,
      consent_at = case
        when not v_c_any then null
        when (v_c_kvkk, v_c_photo, v_c_health) is distinct from
             (v_application.consent_kvkk_aydinlatma, v_application.consent_photo,
              v_application.consent_health_data)
          then now()
        else v_application.consent_at
      end,
      lottery_position = v_lottery_position,
      position_reason_code = v_position_reason_code,
      position_note = v_position_note,
      age_group_key_override = v_age_group_override,
      special_education = v_se,
      preferred_class_ids = v_preferred_class_ids
    where id = v_application_id;

    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
    values (v_org, auth.uid(), 'application.updated', 'application', v_application_id,
            jsonb_build_object('child_first_name', v_first, 'child_last_name', v_last)
              || case when v_se_auto_withdrawn
                   then jsonb_build_object('se_auto_withdrawn', true)
                   else '{}'::jsonb end);
  end if;

  return v_application_id;
end;
$$;

revoke execute on function public.save_application(jsonb) from public;
revoke execute on function public.save_application(jsonb) from anon;
revoke execute on function public.save_application(jsonb) from authenticated;
grant execute on function public.save_application(jsonb) to authenticated, service_role;


-- ════════════════════════════════════════════════════════════════════
-- 2. enroll_application(p) v2 — TABAN 20260819120000_g26_basvuru_riza.sql:
--    416-678 BİREBİR (ÜÇ KAPI, G20 lokasyon kapısı, advisory lock, çocuk
--    limiti, G22 veli çözümleme + kardeş tekilleştirme, G26 rıza taşıma —
--    HİÇBİRİ değişmedi). DEĞİŞEN (§5.9): sınıf kaynağı artık coalesce
--    zinciri (`p.class_id` opsiyonel), sapma notu, rezervli kapasite (v2
--    YALNIZ), withdrawn_after_lock+placed → önce otomatik vacated.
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
  v_lottery lotteries%rowtype;
  v_lottery_status text;
  v_max_children int;
  v_child_count int;
  v_child_id uuid;
  v_guardian_phone_norm text;
  v_guardian_id uuid;

  -- G26 Bölüm 4 Görev 3 (D6) — onay taşıma döngüsünün yerel değişkenleri.
  v_text_version text;
  v_tip text;
  v_flag boolean;
  v_consent_id uuid;

  -- G41 Görev 10 (§5.9) — sınıf kaynağı + kapasite.
  v_is_v1 boolean;
  v_atanan_class_id uuid;
  v_effective_class_id uuid;
  v_deviation_note text;
  v_deviation boolean := false;
  v_class_capacity_max int;
  v_class_capacity int;
  v_effective_cap int;
  v_bekleyen int;
  v_kayitli int;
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
  -- G41 Görev 10: class_id ARTIK OPSİYONEL (§5.9 coalesce zinciri) —
  -- yalnız application_id zorunlu; class_id'nin ZORUNLULUĞU v1/v2 ayrımına
  -- göre AŞAĞIDA (lottery.criteria okunduktan sonra) denetlenir.
  begin
    v_application_id := (p->>'application_id')::uuid;
    v_class_id := nullif(p->>'class_id', '')::uuid;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  if v_application_id is null then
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

  -- ── Görev 9 devri (§5.7 son cümle) — withdrawn_after_lock=true VE HÂLÂ
  --    'placed' bir aday (çekiliş bu bayrağı BİLMEDEN yine de yerleştirmiş)
  --    enroll'a KAPALIDIR — `gecersiz_durum`. TASARIM KARARI (Postgres
  --    STATEMENT ATOMİKLİĞİ kısıtı — ampirik doğrulandı, bkz. rapor):
  --    "önce yaz, sonra AYNI çağrıda hata fırlat" burada ÇALIŞMAZ — bir
  --    plpgsql fonksiyonu istisna fırlattığında o TEK statement'ın YAPTIĞI
  --    HER ŞEY (iç içe `perform` çağrıları DAHİL, hatta yakalanıp yeniden
  --    fırlatılan bir alt-blok bile) GERİ ALINIR; `g41_bosalma_tazele`'yi
  --    burada çağırıp ardından `gecersiz_durum` fırlatmak yazdığı `vacated`
  --    satırını da SESSİZCE siler (autonomous transaction/dblink YOK, bu
  --    depoda hiç kullanılmıyor). Bu yüzden BURADA yardımcı ÇAĞRILMAZ —
  --    yalnız `promote_reserve` çağırır (BAŞARIYLA TAMAMLANDIĞINDA
  --    kalıcılaşır); bu adayın gerçek `vacated` kaydı ancak `promote_
  --    reserve` bir sonraki taramasında (bu lotteride herhangi bir terfi
  --    denemesinde) OLUŞUR — enroll o ana kadar HER ÇAĞRIDA aynı şekilde
  --    reddeder (idempotent, yan etkisiz).
  if v_application.withdrawn_after_lock then
    raise exception 'gecersiz_durum';
  end if;

  -- Kurası APPROVED mi: bu başvurunun `lottery_results` satırı üzerinden
  -- lotteries TAM SATIRI okunur (v2 criteria/lock_no için — §5.9).
  -- G41 Görev 10 düzeltmesi — `outcome='placed'` FİLTRESİ YOK: bir
  -- `promote_reserve` ile terfi eden adayın `lottery_results.outcome`u
  -- SONSUZA DEK 'reserve' kalır ("lottery_results DEĞİŞMEZ", §5.8) — bu
  -- filtre olsaydı HER terfi edilmiş adayın enroll'u yanlışlıkla
  -- `kura_onaysiz` verirdi (bir başvurunun `lottery_results` satırı, org
  -- başına EN FAZLA bir kurayla eşleşir — `unique(lottery_id,
  -- application_id)` + "dönem başına tek kura" değişmezi — filtresiz
  -- sorgu YİNE TEK doğru satırı bulur). NOT FOUND da fail-closed
  -- `kura_onaysiz`'e düşürülür (data-bütünlüğü savunması, G22/G26 AYNI
  -- ilke).
  select l.* into v_lottery
  from lottery_results lr
  join lotteries l on l.id = lr.lottery_id
  where lr.application_id = v_application_id
    and l.organization_id = v_org
  limit 1;

  -- D3 (düzeltme turu 1, kontrolör kararı) — `FOUND` global değişkenine
  -- güvenmek yerine (aradaki bir satır eklenirse SESSİZCE bozulabilir
  -- kırılgan bir bağımlılık) `v_lottery.id is null` ile DOĞRUDAN, kendi
  -- kendine yeten bir denetim.
  v_lottery_status := v_lottery.status;

  if v_lottery.id is null or v_lottery_status <> 'approved' then
    raise exception 'kura_onaysiz';
  end if;

  -- ── §5.9 sınıf kaynağı — v1/v2 ayrımı ────────────────────────────────
  -- "TK-B" idiomu (save_lottery'nin v1 salt-okunur denetimiyle AYNI ifade,
  -- 20260829140000_g41_tanim_rpc.sql:265): criteria.version <> '2' → v1.
  v_is_v1 := (v_lottery.criteria->>'version') is distinct from '2';

  if v_is_v1 then
    -- v1 salt-okunur uyum: class_id ZORUNLU (eski davranış AYNEN), rezervli
    -- kapasite denetimi ATLANIR (v1 lottery_results.class_id backfill'i
    -- NULL — §5.9 formülü v1 verisiyle ANLAMSIZ olurdu).
    if v_class_id is null then
      raise exception 'gecersiz_girdi';
    end if;
    v_effective_class_id := v_class_id;
  else
    v_atanan_class_id := public.g41_atanan_sinif(v_org, v_application_id);
    v_effective_class_id := coalesce(v_class_id, v_atanan_class_id);

    if v_effective_class_id is null then
      -- Savunmacı: approved+placed bir v2 başvurunun HİÇBİR atanmış sınıfı
      -- olmaması veri bütünlüğü ihlalidir (draw her placed için class_id
      -- garantiler, promote_reserve de garantiler).
      raise exception 'gecersiz_durum';
    end if;
  end if;

  -- Sınıf VARLIĞI, sapma notu ZORUNLULUĞUNDAN ÖNCE denetlenir (düzeltme —
  -- var olmayan bir sınıfa "neden sapıyorsun" diye gerekçe istemek anlamsız;
  -- 18_kura_islem.sql:309-314 bu SIRAYA göre yazılmıştı — v1'den kalan bu
  -- test v2'de de AYNI sırayla doğru sonucu (sinif_bulunamadi) vermeli).
  if not exists (
    select 1 from classes where id = v_effective_class_id and organization_id = v_org and deleted_at is null
  ) then
    raise exception 'sinif_bulunamadi';
  end if;

  -- O2 (düzeltme turu 1, kontrolör kararı) — `v_atanan_class_id IS NULL`
  -- (savunmacı: normalde ulaşılmaz ama v_effective_class_id yine de
  -- v_class_id'den dolu olabilir) İKEN de p.class_id verilmesi bir
  -- SAPMADIR — "eşit mi" karşılaştırması NULL ile ANLAMSIZ, ama "bilinen
  -- BİR varsayılan YOK, personel yine de AÇIKÇA bir sınıf seçti" durumu
  -- gerekçe+audit gerektirir (eskiden bu dal SESSİZCE sapma-sayılmıyordu).
  if not v_is_v1 and v_class_id is not null and (v_atanan_class_id is null or v_class_id <> v_atanan_class_id) then
    v_deviation_note := nullif(trim(coalesce(p->>'deviation_note', '')), '');
    if v_deviation_note is null or length(v_deviation_note) > 500 then
      raise exception 'gecersiz_girdi';
    end if;
    v_deviation := true;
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

  -- ── ÇOCUK LİMİTİ (upsert_child_with_guardians deseni AYNEN). ──────────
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

  -- ── §5.9 REZERVLİ KAPASİTE (v2 YALNIZ) — "classes.capacity ilk kez
  --    burada zorlanır" (spec). Sınıf-bazlı advisory lock: aynı sınıfa
  --    yarışan iki enroll_application/promote_reserve çağrısı arasında
  --    kapasite sayımını serileştirir. ─────────────────────────────────
  if not v_is_v1 then
    perform pg_advisory_xact_lock(hashtext(v_org::text || ':class-cap:' || v_effective_class_id::text));

    v_class_capacity_max := coalesce((v_lottery.criteria->>'class_capacity_max')::int, 20); -- D1: fail-open kapandi (kritik alan eksikse spec varsayilani)
    select capacity into v_class_capacity from classes
    where id = v_effective_class_id and organization_id = v_org;
    v_effective_cap := least(coalesce(v_class_capacity, v_class_capacity_max), v_class_capacity_max);

    v_bekleyen := public.g41_sinif_bekleyen_atanmis(v_org, v_effective_class_id, v_application_id);
    v_kayitli := public.g41_sinif_kayitli_sayisi(v_org, v_effective_class_id);

    if v_kayitli + v_bekleyen + 1 > v_effective_cap then
      raise exception 'sinif_dolu' using detail = jsonb_build_object('bekleyen_atanmis', v_bekleyen)::text;
    end if;
  end if;

  insert into children (
    organization_id, class_id, first_name, last_name, birth_date, gender,
    enrollment_date, status
  ) values (
    v_org, v_effective_class_id, v_application.child_first_name, v_application.child_last_name,
    v_application.birth_date, v_application.gender, current_date, 'active'
  )
  returning id into v_child_id;

  -- G22 Faz 2 — başvurudan veli çözümleme (AYNEN).
  if trim(coalesce(v_application.guardian_name, '')) <> ''
     and trim(coalesce(v_application.guardian_phone, '')) <> '' then
    v_guardian_phone_norm := regexp_replace(trim(v_application.guardian_phone), '\D', '', 'g');

    select id into v_guardian_id from guardians
    where organization_id = v_org and deleted_at is null
      and regexp_replace(phone, '\D', '', 'g') = v_guardian_phone_norm
    limit 1;

    if v_guardian_id is null then
      insert into guardians (organization_id, full_name, phone, email)
      values (
        v_org, trim(v_application.guardian_name), trim(v_application.guardian_phone),
        nullif(trim(coalesce(v_application.guardian_email, '')), '')
      )
      returning id into v_guardian_id;
    end if;

    insert into child_guardians (
      organization_id, child_id, guardian_id, relation, is_primary, is_legal_representative
    ) values (
      v_org, v_child_id, v_guardian_id, 'diger', true, true
    )
    on conflict (child_id, guardian_id) do nothing;
  end if;

  update applications set status = 'enrolled', child_id = v_child_id where id = v_application_id;

  -- G26 Bölüm 4 Görev 3 (D6) — başvuru anındaki onaylar `consents`e TAŞINIR
  -- (AYNEN — bkz. G26 orijinal yorumu, elle-senkron üçlü uyarısı korunur).
  foreach v_tip in array array['kvkk_aydinlatma','photo','health_data'] loop
    v_flag := case v_tip
                when 'kvkk_aydinlatma' then v_application.consent_kvkk_aydinlatma
                when 'photo'           then v_application.consent_photo
                else                        v_application.consent_health_data
              end;
    continue when not coalesce(v_flag, false);

    select lt.surum into v_text_version
    from legal_texts lt
    where lt.organization_id = v_org and lt.consent_type = v_tip
    order by lt.yayinlandi_at desc, lt.id desc
    limit 1;
    v_text_version := coalesce(v_text_version, 'v0-taslak');

    insert into consents (
      organization_id, subject_type, subject_id, consent_type, text_version,
      granted, granted_by, channel, granted_at, ip
    ) values (
      v_org, 'child', v_child_id, v_tip, v_text_version,
      true, auth.uid(), v_application.consent_channel,
      coalesce(v_application.consent_at, now()), null
    )
    returning id into v_consent_id;

    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
    values (v_org, auth.uid(), 'consent.granted', 'consent', v_consent_id,
            jsonb_build_object('consent_type', v_tip, 'text_version', v_text_version,
                               'kaynak', 'enroll_application'));

    if v_tip = 'photo' then
      update children set photo_consent = true
       where id = v_child_id and organization_id = v_org;
    end if;
  end loop;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'application.enrolled', 'application', v_application_id,
          jsonb_build_object('child_id', v_child_id, 'class_id', v_effective_class_id)
            || case when v_deviation
                 then jsonb_build_object('assigned_class_id', v_atanan_class_id, 'deviation', true)
                 else '{}'::jsonb end);

  -- Y2 (düzeltme turu 1, kontrolör kararı) — enroll BAŞARIYLA tamamlandığında
  -- (bu satıra ulaşıldıysa istisna yok demektir, v2 dalı — v1'de v_lottery
  -- criteria.version taşımaz ama lottery_id AYNIDIR, yardımcı zararsız
  -- no-op döner) AYNI kuradaki BAŞKA withdrawn_after_lock+placed adaylar da
  -- HEMEN uzlaştırılır — enroll'un KENDİ adayı için artık ÇAĞRILMAZ (bkz.
  -- karar f), ama bu BAŞARILI çağrı BAŞKA bir tembel-uzlaştırma fırsatıdır.
  perform public.g41_bosalma_tazele(v_org, v_lottery.id, auth.uid(), null);

  return v_child_id;
end;
$$;

revoke execute on function public.enroll_application(jsonb) from public;
revoke execute on function public.enroll_application(jsonb) from anon;
revoke execute on function public.enroll_application(jsonb) from authenticated;
grant  execute on function public.enroll_application(jsonb) to authenticated, service_role;


-- ════════════════════════════════════════════════════════════════════
-- 3. promote_reserve(p) — YENİ (§5.8). p = {organization_id, lottery_id,
--    aile_bolme_onayi?}. Yalnız `approved`; §3 muafiyeti çünkü YALNIZ
--    `applications`/`lottery_placement_events`/`lottery_events`/`audit_log`
--    yazar (lotteries/lottery_results/lottery_entries/lottery_snapshots'a
--    HİÇ DOKUNMAZ — kura_onaylandi bu dördünü değiştiren RPC'lere özgüdür,
--    bu fonksiyon o denetimi hiç ÇALIŞTIRMAZ, yalnız kendi ZORUNLULUĞUNU:
--    `approved` DEĞİLSE `kura_onaysiz`).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.promote_reserve(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_lottery_id uuid;
  v_lottery lotteries%rowtype;
  v_aile_onayi boolean;
  v_family_unit boolean;
  v_class_capacity_max int;

  v_grp jsonb;
  v_group_key text;
  v_available_count int;
  v_found_group boolean := false;

  v_target_result lottery_results%rowtype;
  v_target_family_no int;
  v_target_draw_together boolean;
  v_target_class_preference text;

  v_bilet_nos int[];
  v_bilet_apps uuid[];
  v_bilet_size int;

  v_vacated_ids uuid[];
  v_vacated_from_nos int[];
  v_vacated_class_ids uuid[];

  v_promote_count int;
  v_split boolean;

  -- F2 (düzeltme turu 2, kontrolör kararı, DÜŞÜK) — Y1 filtresi (locked'da
  -- vazgeçmiş üyeleri eler) bileti SESSİZCE küçültebilir; orijinal (Y1
  -- filtresiz, yalnız zaten-terfi-etmiş üyeleri hariç tutan) aile boyutuyla
  -- karşılaştırılıp İZ bırakılır.
  v_family_total_active int;
  v_family_shrunk boolean;

  -- O1 (düzeltme turu 1, kontrolör kararı) — opsiyonel personel override'ı:
  -- doluysa boşalanın sınıfı YERİNE TÜM promota edilen üyelere UYGULANIR
  -- (sinif_dolu kilidini çözer); atanandan (boşalanın sınıfı) FARKLIYSA
  -- sapma sayılır, gerekçe zorunlu.
  v_class_override uuid;
  v_deviation_note text;
  v_deviation boolean := false;
  v_target_classes uuid[];

  -- item 5 (düzeltme turu 1, kontrolör kararı) — aile 'ayni' tercihi
  -- terfide AYRILIRSA (üyeler farklı sınıflara düşerse) lottery_unmet_
  -- requests(kind='ayni') yazılır.
  v_used_classes uuid[] := '{}';

  v_i int;
  v_class uuid;
  v_class_capacity int;
  v_effective_cap int;
  v_bekleyen int;
  v_kayitli int;
  v_split_note text;
  v_lock_class uuid;

  v_seq int;
  v_promoted jsonb := '[]'::jsonb;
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

  begin
    v_aile_onayi := coalesce((p->>'aile_bolme_onayi')::boolean, false);
    v_class_override := nullif(p->>'class_id', '')::uuid;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  v_deviation_note := nullif(trim(coalesce(p->>'deviation_note', '')), '');
  if v_deviation_note is not null and length(v_deviation_note) > 500 then
    raise exception 'gecersiz_girdi';
  end if;

  -- F1 (düzeltme turu 2, kontrolör kararı, ÖNEMLİ) — class_id override'ı
  -- HİÇ DOĞRULANMIYORDU: çapraz-org bir sınıf (bileşik FK YOK burada — hedef
  -- sınıf p'den gelir, applications'ın organization_id'siyle DEĞİL) ham
  -- 23503 (foreign key violation) ile lottery_placement_events INSERT'inde
  -- PATLARDI; silinmiş bir sınıf ise `least(coalesce(capacity,...))`
  -- COALESCE'i ile kapasite kapısını SESSİZCE aşardı (capacity NULL →
  -- class_capacity_max'e düşer, "sınıf yok" durumu HİÇ yakalanmazdı). Diğer
  -- tüm sınıf-hedefli RPC'lerin (enroll_application) AYNI "var + org + silinmemiş"
  -- denetimi burada da EN ERKEN noktada (herhangi bir kilit/sorgu ÖNCESİNDE) uygulanır.
  if v_class_override is not null and not exists (
    select 1 from classes where id = v_class_override and organization_id = v_org and deleted_at is null
  ) then
    raise exception 'sinif_bulunamadi';
  end if;

  perform pg_advisory_xact_lock(hashtext(v_org::text || ':lottery:' || v_lottery_id::text)::bigint);

  select * into v_lottery from lotteries where id = v_lottery_id and organization_id = v_org for update;
  if not found then
    raise exception 'kura_bulunamadi';
  end if;

  if v_lottery.location_id not in (select public.current_location_ids(v_org)) then
    raise exception 'yetkisiz';
  end if;

  -- §5.8 — "Yalnız approved". draft/locked/drawn hepsi AYNI gövde altında
  -- `kura_onaysiz` (bu kura HENÜZ onaylanmadı) — enroll_application'ın
  -- KENDİ zorunluluğuyla AYNI, önceden kanıtlı hata kodu (§4.7 tablosunda
  -- promote_reserve için ayrı bir "henüz onaylanmadı" kodu YOK, en yakın
  -- aile budur).
  if v_lottery.status <> 'approved' then
    raise exception 'kura_onaysiz';
  end if;

  -- ── Görev 9 devri — tembel boşalma tazeleme (TÜM kura taranır; bu
  --    fonksiyonun kendi boşalma sayacı withdrawn_after_lock'lu placed
  --    adayları da saymalı). ──────────────────────────────────────────
  perform public.g41_bosalma_tazele(v_org, v_lottery_id, auth.uid(), null);

  v_family_unit := coalesce((v_lottery.criteria->>'family_unit')::boolean, false);
  v_class_capacity_max := coalesce((v_lottery.criteria->>'class_capacity_max')::int, 20); -- D1: fail-open kapandi (kritik alan eksikse spec varsayilani)

  -- ══════════════════ hedef grup + hedef bilet taraması (kararlar c/d) ══
  for v_grp in
    select g from jsonb_array_elements(coalesce(v_lottery.criteria->'age_groups', '[]'::jsonb))
      with ordinality as t(g, ord)
    order by ord
  loop
    v_group_key := v_grp->>'key';

    select count(*) into v_available_count
    from lottery_placement_events ve
    join lottery_entries le on le.lottery_id = v_lottery_id and le.candidate_no = ve.from_candidate_no
    where ve.lottery_id = v_lottery_id and ve.kind = 'vacated'
      and le.age_group_key = v_group_key
      and not exists (
        select 1 from lottery_placement_events pe2
        where pe2.lottery_id = v_lottery_id and pe2.kind = 'reserve_promoted'
          and pe2.from_candidate_no = ve.from_candidate_no
      );

    if v_available_count <= 0 then
      continue;
    end if;

    -- Y1 (düzeltme turu 1, kontrolör kararı — YÜKSEK) — `applications` JOIN'i
    -- ile kilit sonrası vazgeçmiş (withdrawn_after_lock=true) bir reserve
    -- aday HEDEF OLARAK SEÇİLMEZ (o zaten OTOMATİK uzlaştırma tarafından
    -- YAKALANMAZ — reserve outcome hiçbir zaman 'placed'e dönüşmediği için
    -- g41_bosalma_tazele onu GÖRMEZ; "ölü kilit"e düşmesin diye burada AÇIKÇA
    -- elenir). `status='waitlisted'` denetimi ikinci bir savunma katmanı
    -- (zaten terfi etmemiş/kaydolmamış bir reserve HER ZAMAN waitlisted'dır,
    -- ama açık yazım disiplini — cast-sarma dörtlüsü ailesiyle AYNI ilke).
    select lr.* into v_target_result
    from lottery_results lr
    join applications a on a.id = lr.application_id and a.withdrawn_after_lock = false and a.status = 'waitlisted'
    where lr.lottery_id = v_lottery_id and lr.outcome = 'reserve' and lr.age_group_key = v_group_key
      and not exists (
        select 1 from lottery_placement_events pe3
        where pe3.lottery_id = v_lottery_id and pe3.kind = 'reserve_promoted' and pe3.to_candidate_no = lr.candidate_no
      )
    order by lr.rank asc
    limit 1;

    if not found then
      continue;
    end if;

    v_found_group := true;
    exit;
  end loop;

  if not v_found_group then
    raise exception 'yedek_yok';
  end if;

  -- ══════════════════ bilet üyeleri (aile atomik) ═════════════════════
  select le.family_group_no, le.draw_together, le.class_preference
    into v_target_family_no, v_target_draw_together, v_target_class_preference
  from lottery_entries le
  where le.lottery_id = v_lottery_id and le.candidate_no = v_target_result.candidate_no;

  if v_family_unit and v_target_draw_together and v_target_family_no is not null then
    -- Y1 (devam) — bilet üyeleri sorgusuna da AYNI `applications` filtresi:
    -- kilit sonrası vazgeçmiş bir aile üyesi bilete DAHİL EDİLMEZ (bilet
    -- yalnız HÂLÂ aktif üyelerle küçülür — bkz. görev raporu, bilinçli
    -- tasarım: "ölü" üyenin terfi edilmesi ZORUNLU DEĞİL).
    select array_agg(x.candidate_no order by x.candidate_no asc), array_agg(x.application_id order by x.candidate_no asc)
    into v_bilet_nos, v_bilet_apps
    from (
      select lr.candidate_no, lr.application_id
      from lottery_results lr
      join lottery_entries le on le.lottery_id = lr.lottery_id and le.candidate_no = lr.candidate_no
      join applications a on a.id = lr.application_id and a.withdrawn_after_lock = false and a.status = 'waitlisted'
      where lr.lottery_id = v_lottery_id and lr.outcome = 'reserve' and lr.age_group_key = v_group_key
        and le.family_group_no = v_target_family_no and le.draw_together = true
        and not exists (
          select 1 from lottery_placement_events pe4
          where pe4.lottery_id = v_lottery_id and pe4.kind = 'reserve_promoted' and pe4.to_candidate_no = lr.candidate_no
        )
    ) x;

    -- F2 — AYNI aile, Y1'in `applications` filtresi OLMADAN (yalnız zaten-
    -- terfi-etmiş üyeler hariç) — "yapısal" bilet boyutu.
    select count(*) into v_family_total_active
    from lottery_results lr
    join lottery_entries le on le.lottery_id = lr.lottery_id and le.candidate_no = lr.candidate_no
    where lr.lottery_id = v_lottery_id and lr.outcome = 'reserve' and lr.age_group_key = v_group_key
      and le.family_group_no = v_target_family_no and le.draw_together = true
      and not exists (
        select 1 from lottery_placement_events pe4b
        where pe4b.lottery_id = v_lottery_id and pe4b.kind = 'reserve_promoted' and pe4b.to_candidate_no = lr.candidate_no
      );
  else
    v_bilet_nos := array[v_target_result.candidate_no];
    v_bilet_apps := array[v_target_result.application_id];
    v_family_total_active := 1;
  end if;

  v_bilet_size := coalesce(array_length(v_bilet_nos, 1), 0);

  -- F2 — Y1 filtresi bileti YAPISAL boyutundan KÜÇÜLTTÜYSE (kilit sonrası
  -- vazgeçen üye(ler) elendi) iz bırakılır (aşağıda not + unmet).
  v_family_shrunk := v_bilet_size < coalesce(v_family_total_active, v_bilet_size);

  -- ══════════════════ boyut ↔ boşalma karşılaştırması ══════════════════
  if v_bilet_size > v_available_count then
    if not v_aile_onayi then
      raise exception 'yedek_bilet_sigmaz' using detail = jsonb_build_object(
        'family_no', v_target_family_no, 'needed', v_bilet_size, 'available', v_available_count)::text;
    end if;
    v_split := true;
    v_promote_count := v_available_count;
  else
    v_split := false;
    v_promote_count := v_bilet_size;
  end if;

  if v_promote_count <= 0 then
    -- v_available_count zaten > 0 doğrulanmıştı (grup taraması) — bu dal
    -- SAVUNMA amaçlı, ulaşılamaz olması beklenir.
    raise exception 'yedek_yok';
  end if;

  -- Bölünüyorsa (aile_bolme_onayi) yalnız İLK v_promote_count üye
  -- (candidate_no ASC — motorun "kapasite_bolme" bölme ilkesiyle AYNI).
  v_bilet_nos := v_bilet_nos[1:v_promote_count];
  v_bilet_apps := v_bilet_apps[1:v_promote_count];

  -- Tüketilecek `vacated` olayları FIFO (created_at ASC) — karar (e).
  select array_agg(x.id order by x.created_at asc, x.id asc),
         array_agg(x.from_candidate_no order by x.created_at asc, x.id asc),
         array_agg(x.class_id order by x.created_at asc, x.id asc)
  into v_vacated_ids, v_vacated_from_nos, v_vacated_class_ids
  from (
    select ve.id, ve.created_at, ve.from_candidate_no, ve.class_id
    from lottery_placement_events ve
    join lottery_entries le on le.lottery_id = v_lottery_id and le.candidate_no = ve.from_candidate_no
    where ve.lottery_id = v_lottery_id and ve.kind = 'vacated'
      and le.age_group_key = v_group_key
      and not exists (
        select 1 from lottery_placement_events pe5
        where pe5.lottery_id = v_lottery_id and pe5.kind = 'reserve_promoted'
          and pe5.from_candidate_no = ve.from_candidate_no
      )
    order by ve.created_at asc, ve.id asc
    limit v_promote_count
  ) x;

  -- F2 (düzeltme turu 2, kontrolör kararı) — split VE family_shrunk BİRLİKTE
  -- olabilir (yetersiz boşalma AYRICA kilit-sonrası-vazgeçen üye elenmesi);
  -- her ikisi de İZ bırakır (note metninde birleşik, tek satır).
  if v_split and v_family_shrunk then
    v_split_note := 'Aile bileti kismi terfi: yetersiz bosalma VE kilit sonrasi vazgecen uye(ler) elendi (family_shrunk).';
  elsif v_split then
    v_split_note := 'Aile bileti bolunerek terfi edildi: personel onayiyla kismi terfi.';
  elsif v_family_shrunk then
    v_split_note := 'Aile bileti kucumesi: kilit sonrasi vazgecen uye(ler) elendi (family_shrunk).';
  else
    v_split_note := null;
  end if;

  -- ══════════ O1 (düzeltme turu 1, kontrolör kararı) — opsiyonel sınıf
  -- override'ı (§5.9 enroll'daki AYNI ilke). Doluysa TÜM promota edilen
  -- üyelere UYGULANIR (sinif_dolu kilidini çözer — varsayılan "boşalanın
  -- sınıfı" yerine geçer, boşalma TÜKETİMİ yine AYNI `vacated` olayınadır,
  -- yalnız hedef sınıf değişir). Atanan (boşalanın sınıfı) herhangi bir
  -- üye için FARKLIYSA sapma sayılır — gerekçe zorunlu, tek çağrı-düzeyi
  -- audit bayrağı. ══════════════════════════════════════════════════
  if v_class_override is not null then
    v_target_classes := array_fill(v_class_override, array[v_promote_count]);
    select bool_or(vc is distinct from v_class_override) into v_deviation
    from unnest(v_vacated_class_ids) as vc;
  else
    v_target_classes := v_vacated_class_ids;
    v_deviation := false;
  end if;

  if v_deviation and v_deviation_note is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- ══════════ D2 (düzeltme turu 1, kontrolör kararı) — class-cap advisory
  -- kilitleri ARTIK üye döngüsünden ÖNCE, AYRI bir ön-döngüde, DISTINCT
  -- sınıflar üzerinde class_id ASC sırayla alınır: üye döngüsünün kendi
  -- sırası (candidate_no ASC / FIFO) sınıf kimliğiyle İLGİSİZDİR — iki eş
  -- zamanlı çağrı (ör. iki farklı promote_reserve ya da promote_reserve +
  -- enroll_application) AYNI iki sınıfı TERS sırada kilitlemeye çalışırsa
  -- deadlock oluşurdu; kanonik (ASC) sıra bunu YAPISAL olarak imkânsız
  -- kılar. ══════════════════════════════════════════════════════════
  for v_lock_class in
    select distinct x from unnest(v_target_classes) as x order by x asc
  loop
    perform pg_advisory_xact_lock(hashtext(v_org::text || ':class-cap:' || v_lock_class::text));
  end loop;

  select coalesce(max(seq), 0) into v_seq from lottery_events where lottery_id = v_lottery_id;

  -- ══════════════════ terfi döngüsü (üye ↔ hedef sınıf birebir) ═══════
  for v_i in 1 .. v_promote_count loop
    v_class := v_target_classes[v_i];

    if v_class is null then
      -- Savunmacı: her placed adayın atanmış bir sınıfı OLMALIDIR (draw/
      -- önceki terfi garantisi) — veri bütünlüğü ihlali fail-closed durur.
      raise exception 'gecersiz_durum';
    end if;

    v_bekleyen := public.g41_sinif_bekleyen_atanmis(v_org, v_class, v_bilet_apps[v_i]);
    v_kayitli := public.g41_sinif_kayitli_sayisi(v_org, v_class);
    select capacity into v_class_capacity from classes where id = v_class and organization_id = v_org;
    v_effective_cap := least(coalesce(v_class_capacity, v_class_capacity_max), v_class_capacity_max);

    if v_kayitli + v_bekleyen + 1 > v_effective_cap then
      raise exception 'sinif_dolu' using detail = jsonb_build_object('bekleyen_atanmis', v_bekleyen)::text;
    end if;

    update applications set status = 'placed' where id = v_bilet_apps[v_i];

    insert into lottery_placement_events (
      organization_id, lottery_id, kind, application_id, from_candidate_no, to_candidate_no,
      class_id, split, note, created_by
    ) values (
      v_org, v_lottery_id, 'reserve_promoted', v_bilet_apps[v_i], v_vacated_from_nos[v_i], v_bilet_nos[v_i],
      v_class, v_split, v_split_note, auth.uid()
    );

    v_seq := v_seq + 1;
    insert into lottery_events (organization_id, lottery_id, seq, kind, payload)
    values (v_org, v_lottery_id, v_seq, 'reserve_called',
            jsonb_build_object('group', v_group_key, 'candidate_no', v_bilet_nos[v_i]));

    v_promoted := v_promoted || jsonb_build_object(
      'application_id', v_bilet_apps[v_i], 'candidate_no', v_bilet_nos[v_i], 'class_id', v_class);

    v_used_classes := array_append(v_used_classes, v_class);
  end loop;

  -- F2 — `aile_bolundu` izi split İÇİN OLDUĞU KADAR family_shrunk İÇİN de
  -- yazılır (aynı anlam: bilet TAM üyeleriyle terfi edemedi) — TEK satır,
  -- iki sebep de aynı kind'e düşer (ayrı bir kind YOK, spec'in kapalı
  -- listesinde bu ikisini ayıran bir kod tanımlı değil).
  if v_split or v_family_shrunk then
    insert into lottery_unmet_requests (organization_id, lottery_id, age_group_key, candidate_no, other_candidate_no, kind)
    values (v_org, v_lottery_id, v_group_key, v_target_result.candidate_no, null, 'aile_bolundu');
  end if;

  -- item 5 (düzeltme turu 1, kontrolör kararı) — aile 'ayni' tercih ettiği
  -- (application_family_groups.class_preference, lottery_entries'e kilitte
  -- kopyalanır) hâlde terfi edilen üyeler FARKLI sınıflara düştüyse (tekil
  -- bir üyede bu SORU anlamsız — `v_promote_count > 1` şartı) unmet kaydı.
  if v_target_class_preference = 'ayni' and v_promote_count > 1
     and (select count(distinct uc) from unnest(v_used_classes) as uc) > 1 then
    insert into lottery_unmet_requests (organization_id, lottery_id, age_group_key, candidate_no, other_candidate_no, kind)
    values (v_org, v_lottery_id, v_group_key, v_target_result.candidate_no, null, 'ayni');
  end if;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'lottery.reserve_promoted', 'lottery', v_lottery_id,
          jsonb_build_object('group', v_group_key, 'split', v_split, 'promoted', v_promoted)
            || case when v_deviation then jsonb_build_object('deviation', true) else '{}'::jsonb end);

  return jsonb_build_object('group', v_group_key, 'split', v_split, 'promoted', v_promoted, 'deviation', v_deviation);
end;
$$;

revoke execute on function public.promote_reserve(jsonb) from public;
revoke execute on function public.promote_reserve(jsonb) from anon;
revoke execute on function public.promote_reserve(jsonb) from authenticated;
revoke execute on function public.promote_reserve(jsonb) from service_role;
grant execute on function public.promote_reserve(jsonb) to authenticated;


-- ════════════════════════════════════════════════════════════════════
-- 4. lottery_draw(p) — create or replace (Y2, düzeltme turu 1, kontrolör
--    kararı). GÖVDE 20260829160000_g41_cekim_rpc.sql:89-515 İLE BİREBİR
--    AYNI (§5.4 md.1-10 — beacon/salon dalları, motor çağrısı, sonuç
--    yazımı, reveal, olaylar, audit HİÇBİRİ değişmedi) — TEK EKLENEN
--    SATIR: §5.4 md.10 audit'inden SONRA, dönüşten ÖNCE bir `perform
--    g41_bosalma_tazele(...)`. Draw gövdesine "dokunma" yasağı BU KALEM
--    İÇİN kaldırıldı (görev kartı düzeltme turu 1, Y2) — gövdenin geri
--    kalanı BİLİNÇLİ OLARAK bire bir kopyalandı, başka HİÇBİR satır
--    değişmedi.
--
--    Gerekçe: draw BAŞARIYLA tamamlandığında (bu satıra ulaşıldıysa istisna
--    yok demektir) withdrawn_after_lock=true VE bu çekilişte YİNE placed
--    çıkan adaylar (Görev 9 devri) artık approve/promote_reserve'i BEKLEMEDEN
--    HEMEN uzlaştırılır — tutanak/rapor drawn anından itibaren doğru
--    "çekildi" durumunu gösterir. `v_actor_id` zaten mevcut (service_role
--    bağlamında `auth.uid()` YOK, bu fonksiyonun KENDİ deseni).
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

  -- Y2 (düzeltme turu 1, kontrolör kararı) — TEK EKLENEN SATIR (bkz. bu
  -- bölümün başlığı): draw BAŞARIYLA tamamlandı, withdrawn_after_lock'lu
  -- placed adaylar HEMEN uzlaştırılır.
  perform public.g41_bosalma_tazele(v_org, v_lottery_id, v_actor_id, null);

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


-- ════════════════════════════════════════════════════════════════════
-- 5. approve_lottery(p) — create or replace (Y2, düzeltme turu 1, kontrolör
--    kararı). GÖVDE 20260812140000_g20_lokasyon_yetki.sql:59-155 TABAN —
--    İKİ FARK: (a) audit'ten SONRA, dönüşten ÖNCE bir `perform g41_
--    bosalma_tazele(...)`; (b) F0 (düzeltme turu 2, kontrolör kararı,
--    YÜKSEK/geri dönüşsüz delik) — durum dalına AÇIK bir `locked` reddi
--    eklendi. Kaynak gövde G41'DEN ÖNCEKİ (yalnız draft/drawn/approved) durum
--    kümesini varsayıyordu ("Buraya ulaşıldıysa status='drawn'" yorumu);
--    G41 `locked` durumunu ekleyince bu varsayım GEÇERSİZLEŞTİ — status=
--    'locked' bir kura draft/approved dallarının HİÇBİRİNE girmeden o
--    yoruma göre "drawn" davranışına düşüp YANLIŞLIKLA onaylanıyordu
--    (draw hiç yapılmadan approved — lottery_results/entries/snapshot YOK,
--    kalıcı, geri dönüşsüz bir "tuğla": unlock artık `approved`ı kapsamaz,
--    draw da `approved`da `kura_onaylandi` verir). Düzeltme turu 1'de
--    "gövdeyi bire bir kopyala" talimatı yüzünden BİLİNÇLİ OLARAK
--    ertelenmişti (raporda kapsam dışı bulgu); düzeltme turu 2'de ARTIK
--    bu migration'ın SAHİBİ olduğumuzdan doğrudan düzeltildi.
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
  elsif v_lottery.status = 'locked' then
    -- F0 (düzeltme turu 2, kontrolör kararı, YÜKSEK) — draw hiç
    -- yapılmamışken (lottery_results/entries/snapshot YOK) onaylanmayı
    -- ENGELLER; bunsuz `locked` bu if/elsif zincirinin HİÇBİR dalına
    -- girmeden aşağıdaki "drawn" varsayımına düşüp YANLIŞLIKLA
    -- onaylanırdı (geri dönüşsüz — unlock 'approved'ı kapsamaz).
    raise exception 'gecersiz_durum';
  elsif v_lottery.status = 'approved' then
    raise exception 'kura_onaylandi';
  end if;
  -- Buraya ulaşıldıysa status='drawn' (CHECK kısıtı draft/locked/approved'ı
  -- yukarıdaki üç dalda eledi; dördüncü değer başka yoktur).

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

  -- Y2 (düzeltme turu 1, kontrolör kararı) — TEK EKLENEN SATIR: approve
  -- BAŞARIYLA tamamlandı, withdrawn_after_lock'lu placed adaylar HEMEN
  -- uzlaştırılır.
  perform public.g41_bosalma_tazele(v_org, v_lottery_id, auth.uid(), null);

  return jsonb_build_object('status', 'approved', 'approved_at', v_now);
end;
$$;

revoke execute on function public.approve_lottery(jsonb) from public;
grant execute on function public.approve_lottery(jsonb) to authenticated, service_role;
