-- G41 Görev 7 (docs/superpowers/specs/2026-08-27-kura-v2-design.md §3, §4.2,
-- §4.5, §4.6, §4.7, E12) — tanım/başvuru RPC'leri v2: `save_lottery` (v2
-- criteria doğrulaması + durum-bazlı allowlist), `save_application` (v2
-- konum/aile/SE/tercih alanları), `save_family_group`, `save_class_request`,
-- `get_entry_card`, `promote_prereg_submission` (E12 rıza aktarımı).
--
-- Bu migration lottery_engine/g41_* motor fonksiyonlarına DOKUNMAZ (Görev
-- 4/5 kapsamı, DEĞİŞMEZ). Yeni RPC'lerin HİÇBİRİ tablo okuyan bir motor
-- çağırmaz — save_lottery yalnız `lotteries` satırının TANIM alanlarını
-- yazar (kilit/çekim Görev 9'un kapsamı).
--
-- GERİ ALMA (ters sırada):
--   create or replace function public.promote_prereg_submission(uuid, uuid, jsonb) ...
--     -- 20260825150000_g30_on_kayit_sema.sql:828-920 gövdesini AYNEN geri yükle.
--   drop function if exists public.get_entry_card(jsonb);
--   drop function if exists public.save_class_request(jsonb);
--   drop function if exists public.save_family_group(jsonb);
--   create or replace function public.save_application(p jsonb) ...
--     -- 20260819140000_g26_riza_ui_rpc.sql:145-454 gövdesini AYNEN geri yükle.
--   create or replace function public.save_lottery(p jsonb) ...
--     -- 20260825190000_g30_kura_planlanan_tarih.sql:72-328 gövdesini AYNEN geri yükle.
--
-- DÜZELTME TURU 1 (kontrolör incelemesi, B1-B15) — bu migration'a AŞAĞIDAKİ
-- kalemler eklendi/düzeltildi (kod içinde "Düzeltme turu 1" yorumlarıyla
-- işaretli): B1 SE geri çekmede age_group_key_override da null'lanır; B2
-- approved'da allowlist-dışı dokunuş `kura_onaylandi` (locked/drawn hâlâ
-- `gecersiz_durum`); B3 get_entry_card AÇIK aal2 kapısı; B4 save_application
-- UPDATE'te v2 alanları "anahtar yoksa KORU"; B5 `ceremony_at` geçmişse
-- `gecersiz_girdi`; B10 lokasyon kapısı yorumu; B11 lottery.updated diff'i
-- `{fields:[...]}`; B12 class_request.saved entity_id iki dalda da talep
-- id'si; B13 save_application revoke üçlüsü; B14 save_class_request source
-- varsayılanı 'veli'. (B6-B9/B15 yalnız pgTAP/vitest ekleri — bu dosyada
-- kod değişikliği YOK.)
--
-- DÜZELTME TURU 2 (kontrolör incelemesi, Y1) — B5'in geçmiş-tarih kapısı
-- YANLIŞ KONUMDAYDI: no-op karşılaştırmasından ÖNCE çalışıyordu, bu yüzden
-- (a) töreni geçmiş bir locked kurada DEĞİŞMEMİŞ ceremony_at'i tam-form
-- yeniden gönderen no-op bir çağrı yanlışlıkla `gecersiz_girdi` alıyordu;
-- (b) approved'da ceremony_at'e FARKLI bir değer denemesi `kura_onaylandi`
-- koduna HİÇ ULAŞAMIYORDU (bu kapı ondan önce patlıyordu). Düzeltme: kapı
-- artık locked/approved'ın kendi no-op/mismatch kapılarından SONRA VE
-- YALNIZ `v_status = 'draft'` iken çalışır (kod içinde "Düzeltme turu 2
-- (Y1...)" yorumuyla işaretli).
--
-- TASARIM KARARLARI (bağlayıcı, bu migration boyunca geçerli):
--
-- TK-A (save_lottery v2 — "dokunuş" sözleşmesi): draft durumunda "temel"
--   alanlar (title/period/ceremony_at/criteria) HER ÇAĞRIDA ZORUNLU (v1'in
--   "her save tam formu yeniden gönderir" alışkanlığı AYNEN). locked/approved
--   durumunda BU alanlar OPSİYONELDİR — anahtar hiç yoksa dokunulmaz (mevcut
--   değer korunur); anahtar VARSA yeniden doğrulanır VE mevcut değerle
--   AYNI olmalıdır (no-op), farklıysa hata (v1 TK3'ün planned_date için
--   kurduğu "anahtar-var + aynı-değer → no-op" idiomunun genellemesi) —
--   Düzeltme turu 1 (B2): hata kodu duruma göre AYRIŞIR, `locked` →
--   `gecersiz_durum`, `approved` → `kura_onaylandi` (kura ONAYLANMIŞ,
--   §3 kapalı listesi — spec'in genel "onaylı kurada değiştirme girişimi"
--   ilkesiyle hizalanır). `drawn` durumunda HİÇBİR alana dokunulamaz (ilk
--   kapı, koşulsuz `gecersiz_durum`).
--
-- TK-B (v1 satır salt-okunur): `criteria->>'version'` 2 DEĞİLSE (v1 satırı,
--   Görev 2'nin backfill'i veya pre-v2 draft) save_lottery ÜZERİNDEN UPDATE
--   HER ZAMAN `gecersiz_durum` — status ne olursa olsun (v1 lotteries hâlâ
--   `lottery_lock_draw` ile işlenir, bu RPC'nin kapsamı DIŞI). CREATE'te
--   `criteria.version` 2 DEĞİLSE (veya criteria hiç gönderilmediyse) AYNI
--   şekilde `gecersiz_girdi` — yeni kura yalnız v2 (kontrolör eki).
--
-- TK-C (approved allowlist DAR): approved durumda YALNIZ `ceremony_notes.
--   onaylayan_unvan` VE `public_until` (yalnız KISALTMA) değişebilir —
--   `commission_members` DAHİL başka HİÇBİR alan (kontrolör eki, spec §3'ün
--   "yukarıdaki iki alan" ifadesinden DAHA DAR — commission_members kilit
--   anında donmuş sayılır, onay sonrası komisyon listesi GERİYE DÖNÜK
--   değişmez).
--
-- TK-D (public_until yalnız approved'ta işlenir): draft/locked durumunda
--   `public_until` alanı save_lottery'nin HİÇ dokunmadığı bir sütun (kolon
--   `lottery_draw`/`approve_lottery`nin işi, Görev 9 kapsamı) — client bu
--   alanı draft/locked'ta gönderse bile SESSİZCE YOK SAYILIR (validasyon/
--   karşılaştırma YAPILMAZ) — draft/locked'ta zaten NULL olduğundan
--   pratikte hiçbir zarar yok, ama "tüm alanlar" ifadesinin public_until'ı
--   KAPSAMADIĞI açıkça bu yorumla belgelenir.
--
-- TK-E (rules_hash/criteria hash'e ham girdi asla girmez — Görev 5/7
--   kontrolör eki): save_lottery criteria'yı DOĞRULAMA-SONRASI (trim'li,
--   varsayılanlar uygulanmış, normalize edilmiş) hâliyle `lotteries.criteria`
--   sütununa yazar. `rules_hash`in KENDİSİ bu görevde HESAPLANMAZ (Görev 9'un
--   `lottery_lock`'ının işi) — ama saklanan `criteria` zaten normalize
--   olduğundan Görev 9 canonicalJson(criteria) çağırdığında ham girdi asla
--   hash'e girmeyecek.
--
-- TK-F (save_application family_group_id RED): `family_group_id` alanı
--   YALNIZ `save_family_group` RPC'si üzerinden değişir — `save_application`
--   payload'ında bu anahtar VARSA (create/update dalı) `gecersiz_girdi`
--   (spec §4.6 tablosu: "family_group_id [yalnız RPC üzerinden değil]").
--
-- TK-G (SE rıza geri çekme — kura_kilitli istisnası BU GÖREVDE DEĞİL):
--   §4.2'nin "kura kilitliyse payload zaten donuk, değişiklik yalnız
--   sonraki kilide etki eder" notu bir VELİ-taraflı kendi-kendine rıza geri
--   çekme akışına (henüz yazılmadı) işaret eder; bu görevin `save_application`
--   RPC'si personel taraflı (`lottery.manage`) olduğundan, SE geri çekme
--   otomasyonu NORMAL kura_kilitli kapısına TABİDİR (locked/drawn/approved
--   dönemde HER save_application çağrısı zaten en baştan kura_kilitli ile
--   reddedilir — bu otomasyon yalnız kilitsiz dönemde devreye girer).
--
-- TK-H (save_family_group/save_class_request hata kodları — spec §4.7
--   tablosunda YOK, kod tabanı emsaliyle AYNI üslupta yeni Türkçe kodlar):
--   `aile_grubu_bulunamadi`, `talep_bulunamadi`, `zaten_grupta` — kod
--   tabanının `kura_bulunamadi`/`basvuru_bulunamadi`/`sinif_bulunamadi`
--   emsaliyle AYNI "varlık-bulunamadı" deseni.
--
-- TK-I (get_entry_card "boş sonuç"): entries yoksa RPC hata FIRLATMAZ —
--   `{"entries": []}` döner (gerçek PII göstermediği için audit de
--   YAZILMAZ — `health.viewed`in "rıza-yok → satır yazılmaz" ilkesi AYNEN).
--   Task 7 tarihinde `lottery_entries` HER ZAMAN boştur (Görev 9 henüz
--   `lottery_lock` yazmadı) — RPC yine de TAM sorgu mantığıyla yazılır (pgTAP
--   superuser fikstürüyle "dolu" dalı ayrıca sınanır).

-- ════════════════════════════════════════════════════════════════════
-- 0. Görev 1 migration yorumu düzeltmesi (kontrolör eki) — "Görev 2'nin
--    save_family_group" ifadesi "Görev 7" olarak düzeltilir (yalnız yorum,
--    davranış değişmez). ALTER COMMENT ile — dosyanın kendisi (20260829100000)
--    DEĞİŞTİRİLMEZ (migration'lar ek-yalnız); COMMENT ON FUNCTION/TABLE bir
--    canlı DB nesnesi özelliğidir, dosya metnini değiştirmez ama pg_catalog'da
--    doğru bilgiyi taşır. Asıl kaynak düzeltme bu dosyanın KENDİSİNDE, aşağıda
--    save_family_group'un başlık yorumunda "Görev 7" AÇIKÇA yazılıdır.
-- ════════════════════════════════════════════════════════════════════


-- ════════════════════════════════════════════════════════════════════
-- 1. save_lottery(p) v2 — TAM YENİDEN YAZIM (v1 gövdesi KORUNMAZ; v1
--    satırlar UPDATE'te TK-B ile reddedilir, `lottery_lock_draw` v1 akışını
--    işlemeye devam eder).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.save_lottery(p jsonb)
returns uuid
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_org uuid;
  v_lottery_id uuid;
  v_lottery lotteries%rowtype;
  v_is_create boolean;
  v_status text;                       -- draft/locked/approved (drawn erken elenir)

  v_location_id uuid;

  v_title text;
  v_period text;
  v_ceremony_at timestamptz;
  v_planned_date date;

  v_criteria_in jsonb;
  v_criteria jsonb;
  v_quota int;
  v_reserve_count int;

  v_commission_in jsonb;
  v_commission_members text[];
  v_cm_elem text;

  v_notes_in jsonb;
  v_notes_normalized jsonb;
  v_ceremony_notes jsonb;
  v_notes_field text;
  v_itiraz_gun int;
  v_onaylayan text;
  v_final_onaylayan text;

  v_public_until timestamptz;

  -- criteria v2 doğrulama çalışma değişkenleri
  v_template text;
  v_ref_date text;
  v_show_initials boolean;
  v_age_groups jsonb;
  v_age_group jsonb;
  v_age_groups_norm jsonb;
  v_n int;
  v_i int;
  v_j int;
  v_key text;
  v_label text;
  v_min_m int;
  v_max_m int;
  v_quota_g int;
  v_reserve_g int;
  v_quota_sum int;
  v_reserve_sum int;
  v_min_arr int[];
  v_max_arr int[];
  v_class_ids jsonb;
  v_class_id text;
  v_group_class_ids text[];
  v_seen_class_group jsonb;
  v_tiers jsonb;
  v_tiers_norm jsonb;
  v_tier jsonb;
  v_tier_elem text;
  v_tier_keys_arr text[];
  v_family_unit boolean;
  v_balance jsonb;
  v_inclusion_max int;
  v_class_cap_max int;
  v_tie_note text;

  -- Düzeltme turu 1 (B11) — UPDATE audit diff'i artık değer DEĞİL, DOKUNULAN
  -- alan adlarını taşır (`{fields:[...]}`) — draft'ta tüm alanlar zaten
  -- zorunlu olduğundan orada TÜMÜ dolar; locked/approved'ta yalnız
  -- GERÇEKTEN gönderilen anahtarlar (allowlist ihlali zaten önceki adımda
  -- fırlatılmış olur, buraya yalnız İZİNLİ dokunuşlar ulaşır).
  v_touched_fields text[] := '{}';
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

  -- ── lottery_id ────────────────────────────────────────────────────────
  begin
    v_lottery_id := nullif(p->>'lottery_id', '')::uuid;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;
  v_is_create := v_lottery_id is null;

  if v_is_create then
    v_status := 'draft';
  else
    select * into v_lottery from lotteries
    where id = v_lottery_id and organization_id = v_org
    for update;

    if not found then
      raise exception 'kura_bulunamadi';
    end if;

    -- TK-B — v1 satır salt-okunur.
    if (v_lottery.criteria->>'version') is distinct from '2' then
      raise exception 'gecersiz_durum';
    end if;

    if v_lottery.status = 'drawn' then
      raise exception 'gecersiz_durum';
    end if;

    v_status := v_lottery.status; -- draft | locked | approved
  end if;

  -- ══════════════════════════════════════════════════════════════════
  -- location_id — v1 emsali AYNEN (opsiyonel; draft'ta serbest, locked/
  -- approved'ta dokunuş + farklı değer → gecersiz_durum).
  -- ══════════════════════════════════════════════════════════════════
  if p ? 'location_id' then
    v_touched_fields := array_append(v_touched_fields, 'location_id');
    begin
      v_location_id := nullif(p->>'location_id', '')::uuid;
    exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
      raise exception 'gecersiz_girdi';
    end;
    if v_location_id is not null and v_location_id not in (select public.current_location_ids(v_org)) then
      raise exception 'yetkisiz';
    end if;
    -- Düzeltme turu 1 (B2, kontrolör kararı): allowlist DIŞI dokunuşun hata
    -- kodu duruma göre AYRIŞIR — `locked` (kural/tören alanları henüz kilit
    -- SONRASI serbestleşmemiş) → `gecersiz_durum`; `approved` (kura ONAYLI,
    -- §3 kapalı listesi) → `kura_onaylandi`. `drawn` zaten yukarıda erken
    -- elendi (koşulsuz `gecersiz_durum`).
    if v_status = 'locked' and v_location_id is distinct from v_lottery.location_id then
      raise exception 'gecersiz_durum';
    end if;
    if v_status = 'approved' and v_location_id is distinct from v_lottery.location_id then
      raise exception 'kura_onaylandi';
    end if;
  else
    v_location_id := case when v_is_create then null else v_lottery.location_id end;
  end if;

  -- ══════════════════════════════════════════════════════════════════
  -- title (TK-A)
  -- ══════════════════════════════════════════════════════════════════
  if p ? 'title' then
    v_touched_fields := array_append(v_touched_fields, 'title');
    v_title := trim(coalesce(p->>'title', ''));
    if v_title = '' or length(v_title) > 120 then
      raise exception 'gecersiz_girdi';
    end if;
    if v_status = 'locked' and v_title is distinct from v_lottery.title then
      raise exception 'gecersiz_durum';
    end if;
    if v_status = 'approved' and v_title is distinct from v_lottery.title then
      raise exception 'kura_onaylandi';
    end if;
  else
    if v_status = 'draft' then
      raise exception 'gecersiz_girdi';
    end if;
    v_title := v_lottery.title;
  end if;

  -- ══════════════════════════════════════════════════════════════════
  -- period (TK-A)
  -- ══════════════════════════════════════════════════════════════════
  if p ? 'period' then
    v_touched_fields := array_append(v_touched_fields, 'period');
    v_period := p->>'period';
    if v_period is null or v_period !~ '^\d{4}-\d{4}$' then
      raise exception 'gecersiz_girdi';
    end if;
    if (substring(v_period from 6 for 4))::int <> (substring(v_period from 1 for 4))::int + 1 then
      raise exception 'gecersiz_girdi';
    end if;
    if v_status = 'locked' and v_period is distinct from v_lottery.period then
      raise exception 'gecersiz_durum';
    end if;
    if v_status = 'approved' and v_period is distinct from v_lottery.period then
      raise exception 'kura_onaylandi';
    end if;
  else
    if v_status = 'draft' then
      raise exception 'gecersiz_girdi';
    end if;
    v_period := v_lottery.period;
  end if;

  -- ══════════════════════════════════════════════════════════════════
  -- ceremony_at → planned_date türetimi (§4.1). İstemci `planned_date`
  -- ASLA gönderemez.
  -- ══════════════════════════════════════════════════════════════════
  if p ? 'planned_date' then
    raise exception 'gecersiz_girdi';
  end if;

  if p ? 'ceremony_at' then
    v_touched_fields := array_append(v_touched_fields, 'ceremony_at');
    begin
      v_ceremony_at := (p->>'ceremony_at')::timestamptz;
    exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
      raise exception 'gecersiz_girdi';
    end;
    if v_ceremony_at is null then
      raise exception 'gecersiz_girdi';
    end if;
    if v_status = 'locked' and v_ceremony_at is distinct from v_lottery.ceremony_at then
      raise exception 'gecersiz_durum';
    end if;
    if v_status = 'approved' and v_ceremony_at is distinct from v_lottery.ceremony_at then
      raise exception 'kura_onaylandi';
    end if;
    -- Düzeltme turu 2 (Y1, ÖNEMLİ — kontrolör düzeltmesi): geçmiş-tarih
    -- kapısı YALNIZ `draft`ta (YENİ niyet — CREATE veya draft-UPDATE, alan
    -- HER ÇAĞRIDA zorunlu/serbest) uygulanır. locked/approved'ta bu satıra
    -- ancak değer MEVCUT satırla AYNIYSA (yukarıdaki iki kapı zaten FARKLI
    -- değeri elemiş durumda) ulaşılır — yani zaten geçmişe düşmüş bir
    -- törenin AYNI (dokunulmamış) saatini tam-form yeniden gönderen no-op
    -- bir çağrı (ör. yalnız commission_members değiştiren locked güncelleme)
    -- yanlışlıkla gecersiz_girdi ALMAMALI; ayrıca approved'da FARKLI bir
    -- değer denemesi bu kapı ÖNCE çalıştığı için `kura_onaylandi`ye HİÇ
    -- ULAŞAMIYORDU — kapı draft'a daraltılınca her iki gölgeleme de biter.
    if v_status = 'draft' and v_ceremony_at <= now() then
      raise exception 'gecersiz_girdi';
    end if;
  else
    if v_status = 'draft' then
      raise exception 'gecersiz_girdi';
    end if;
    v_ceremony_at := v_lottery.ceremony_at;
  end if;

  v_planned_date := (v_ceremony_at at time zone 'Europe/Istanbul')::date;

  -- ══════════════════════════════════════════════════════════════════
  -- criteria v2 (§4.5 — zod ikizi). Doğrulama SONRASI normalize edilmiş
  -- hâl saklanır (TK-E) — ham girdi asla yazılmaz.
  -- ══════════════════════════════════════════════════════════════════
  if p ? 'criteria' then
    v_touched_fields := array_append(v_touched_fields, 'criteria');
    v_criteria_in := p->'criteria';
    if jsonb_typeof(v_criteria_in) is distinct from 'object' then
      raise exception 'gecersiz_girdi';
    end if;

    if exists (
      select 1 from jsonb_object_keys(v_criteria_in) k
      where k not in ('version','template','reference_date','show_initials','age_groups',
                      'priority_tiers','family_unit','balance','inclusion_max_per_class',
                      'class_capacity_max','tie_note')
    ) then
      raise exception 'gecersiz_girdi';
    end if;

    if v_criteria_in->'version' is distinct from to_jsonb(2) then
      raise exception 'gecersiz_girdi';
    end if;

    v_template := v_criteria_in->>'template';
    if v_template is null or v_template not in ('ozel','resmi') then
      raise exception 'gecersiz_girdi';
    end if;

    if jsonb_typeof(v_criteria_in->'reference_date') is distinct from 'string' then
      raise exception 'gecersiz_girdi';
    end if;
    v_ref_date := v_criteria_in->>'reference_date';
    if v_ref_date is null or v_ref_date !~ '^\d{4}-\d{2}-\d{2}$' then
      raise exception 'gecersiz_girdi';
    end if;
    begin
      perform v_ref_date::date;
    exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
      raise exception 'gecersiz_girdi';
    end;

    if v_criteria_in ? 'show_initials' then
      if jsonb_typeof(v_criteria_in->'show_initials') is distinct from 'boolean' then
        raise exception 'gecersiz_girdi';
      end if;
      v_show_initials := (v_criteria_in->>'show_initials')::boolean;
    else
      v_show_initials := false;
    end if;

    -- ── age_groups ──────────────────────────────────────────────────
    v_age_groups := v_criteria_in->'age_groups';
    if jsonb_typeof(v_age_groups) is distinct from 'array' then
      raise exception 'gecersiz_girdi';
    end if;
    v_n := jsonb_array_length(v_age_groups);
    if v_n < 1 or v_n > 6 then
      raise exception 'gecersiz_girdi';
    end if;

    v_age_groups_norm := '[]'::jsonb;
    v_min_arr := '{}';
    v_max_arr := '{}';
    v_seen_class_group := '{}'::jsonb;
    v_quota_sum := 0;
    v_reserve_sum := 0;

    for v_i in 0 .. v_n - 1 loop
      v_age_group := v_age_groups -> v_i;
      if jsonb_typeof(v_age_group) is distinct from 'object' then
        raise exception 'gecersiz_girdi';
      end if;

      if exists (
        select 1 from jsonb_object_keys(v_age_group) k
        where k not in ('key','label','min_months','max_months','quota','reserve_count','class_ids')
      ) then
        raise exception 'gecersiz_girdi';
      end if;

      if jsonb_typeof(v_age_group->'key') is distinct from 'string' then
        raise exception 'gecersiz_girdi';
      end if;
      v_key := v_age_group->>'key';
      if v_key is null or v_key !~ '^[a-z0-9_]{1,20}$' then
        raise exception 'gecersiz_girdi';
      end if;

      if jsonb_typeof(v_age_group->'label') is distinct from 'string' then
        raise exception 'gecersiz_girdi';
      end if;
      v_label := trim(coalesce(v_age_group->>'label', ''));
      if v_label = '' or length(v_label) > 40 then
        raise exception 'gecersiz_girdi';
      end if;

      if jsonb_typeof(v_age_group->'min_months') is distinct from 'number' then
        raise exception 'gecersiz_girdi';
      end if;
      begin
        v_min_m := (v_age_group->>'min_months')::int;
      exception when invalid_text_representation or numeric_value_out_of_range then
        raise exception 'gecersiz_girdi';
      end;
      if v_min_m is null or v_min_m < 0 or v_min_m > 120 then
        raise exception 'gecersiz_girdi';
      end if;

      if jsonb_typeof(v_age_group->'max_months') is distinct from 'number' then
        raise exception 'gecersiz_girdi';
      end if;
      begin
        v_max_m := (v_age_group->>'max_months')::int;
      exception when invalid_text_representation or numeric_value_out_of_range then
        raise exception 'gecersiz_girdi';
      end;
      if v_max_m is null or v_max_m < 0 or v_max_m > 120 then
        raise exception 'gecersiz_girdi';
      end if;

      if v_min_m > v_max_m then
        raise exception 'gecersiz_girdi';
      end if;

      if jsonb_typeof(v_age_group->'quota') is distinct from 'number' then
        raise exception 'gecersiz_girdi';
      end if;
      begin
        v_quota_g := (v_age_group->>'quota')::int;
      exception when invalid_text_representation or numeric_value_out_of_range then
        raise exception 'gecersiz_girdi';
      end;
      if v_quota_g is null or v_quota_g < 1 or v_quota_g > 500 then
        raise exception 'gecersiz_girdi';
      end if;

      if jsonb_typeof(v_age_group->'reserve_count') is distinct from 'number' then
        raise exception 'gecersiz_girdi';
      end if;
      begin
        v_reserve_g := (v_age_group->>'reserve_count')::int;
      exception when invalid_text_representation or numeric_value_out_of_range then
        raise exception 'gecersiz_girdi';
      end;
      if v_reserve_g is null or v_reserve_g < 0 or v_reserve_g > 500 then
        raise exception 'gecersiz_girdi';
      end if;

      v_class_ids := v_age_group->'class_ids';
      if jsonb_typeof(v_class_ids) is distinct from 'array' or jsonb_array_length(v_class_ids) < 1 then
        raise exception 'gecersiz_girdi';
      end if;

      v_group_class_ids := '{}';
      for v_j in 0 .. jsonb_array_length(v_class_ids) - 1 loop
        if jsonb_typeof(v_class_ids -> v_j) is distinct from 'string' then
          raise exception 'gecersiz_girdi';
        end if;
        v_class_id := v_class_ids ->> v_j;
        if v_class_id is null or v_class_id !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then
          raise exception 'gecersiz_girdi';
        end if;
        v_group_class_ids := array_append(v_group_class_ids, lower(v_class_id));
      end loop;

      -- (c0) grup İÇİNDE tekrarsızlık.
      if (select count(distinct x) from unnest(v_group_class_ids) x) <> array_length(v_group_class_ids, 1) then
        raise exception 'gecersiz_girdi';
      end if;

      -- (c) gruplar ARASI ayrıklık (E14).
      foreach v_class_id in array v_group_class_ids loop
        if v_seen_class_group ? v_class_id then
          raise exception 'gecersiz_girdi';
        end if;
        v_seen_class_group := v_seen_class_group || jsonb_build_object(v_class_id, v_i);
      end loop;

      v_min_arr := array_append(v_min_arr, v_min_m);
      v_max_arr := array_append(v_max_arr, v_max_m);
      v_quota_sum := v_quota_sum + v_quota_g;
      v_reserve_sum := v_reserve_sum + v_reserve_g;

      v_age_groups_norm := v_age_groups_norm || jsonb_build_array(jsonb_build_object(
        'key', v_key, 'label', v_label, 'min_months', v_min_m, 'max_months', v_max_m,
        'quota', v_quota_g, 'reserve_count', v_reserve_g,
        'class_ids', to_jsonb(v_group_class_ids)
      ));
    end loop;

    -- (a) max_months KESİN AZALAN (E7).
    for v_i in 2 .. v_n loop
      if v_max_arr[v_i] >= v_max_arr[v_i-1] then
        raise exception 'gecersiz_girdi';
      end if;
    end loop;

    -- (b) aralıklar kesişmez (ikili, sıradan bağımsız).
    for v_i in 1 .. v_n loop
      for v_j in v_i+1 .. v_n loop
        if greatest(v_min_arr[v_i], v_min_arr[v_j]) <= least(v_max_arr[v_i], v_max_arr[v_j]) then
          raise exception 'gecersiz_girdi';
        end if;
      end loop;
    end loop;

    -- ── priority_tiers ──────────────────────────────────────────────
    v_tiers := v_criteria_in->'priority_tiers';
    if jsonb_typeof(v_tiers) is distinct from 'array' or jsonb_array_length(v_tiers) > 5 then
      raise exception 'gecersiz_girdi';
    end if;

    v_tiers_norm := '[]'::jsonb;
    for v_i in 0 .. jsonb_array_length(v_tiers) - 1 loop
      v_tier := v_tiers -> v_i;
      if jsonb_typeof(v_tier) is distinct from 'array' or jsonb_array_length(v_tier) < 1 then
        raise exception 'gecersiz_girdi';
      end if;

      v_tier_keys_arr := '{}';
      for v_j in 0 .. jsonb_array_length(v_tier) - 1 loop
        if jsonb_typeof(v_tier -> v_j) is distinct from 'string' then
          raise exception 'gecersiz_girdi';
        end if;
        v_tier_elem := v_tier ->> v_j;
        if v_tier_elem is null or v_tier_elem not in ('deferred_first_grade','in_catchment','sibling','staff_child') then
          raise exception 'gecersiz_girdi';
        end if;
        v_tier_keys_arr := array_append(v_tier_keys_arr, v_tier_elem);
      end loop;

      if (select count(distinct x) from unnest(v_tier_keys_arr) x) <> array_length(v_tier_keys_arr, 1) then
        raise exception 'gecersiz_girdi';
      end if;

      v_tiers_norm := v_tiers_norm || jsonb_build_array(to_jsonb(v_tier_keys_arr));
    end loop;

    -- ── family_unit / balance / inclusion_max_per_class / class_capacity_max / tie_note ──
    if jsonb_typeof(v_criteria_in->'family_unit') is distinct from 'boolean' then
      raise exception 'gecersiz_girdi';
    end if;
    v_family_unit := (v_criteria_in->>'family_unit')::boolean;

    v_balance := v_criteria_in->'balance';
    if jsonb_typeof(v_balance) is distinct from 'object' then
      raise exception 'gecersiz_girdi';
    end if;
    if exists (select 1 from jsonb_object_keys(v_balance) k where k not in ('gender','age')) then
      raise exception 'gecersiz_girdi';
    end if;
    if jsonb_typeof(v_balance->'gender') is distinct from 'boolean'
       or jsonb_typeof(v_balance->'age') is distinct from 'boolean' then
      raise exception 'gecersiz_girdi';
    end if;

    if v_criteria_in ? 'inclusion_max_per_class' then
      if jsonb_typeof(v_criteria_in->'inclusion_max_per_class') is distinct from 'number' then
        raise exception 'gecersiz_girdi';
      end if;
      begin
        v_inclusion_max := (v_criteria_in->>'inclusion_max_per_class')::int;
      exception when invalid_text_representation or numeric_value_out_of_range then
        raise exception 'gecersiz_girdi';
      end;
      if v_inclusion_max is null or v_inclusion_max < 0 or v_inclusion_max > 10 then
        raise exception 'gecersiz_girdi';
      end if;
    else
      v_inclusion_max := 2;
    end if;

    if v_criteria_in ? 'class_capacity_max' then
      if jsonb_typeof(v_criteria_in->'class_capacity_max') is distinct from 'number' then
        raise exception 'gecersiz_girdi';
      end if;
      begin
        v_class_cap_max := (v_criteria_in->>'class_capacity_max')::int;
      exception when invalid_text_representation or numeric_value_out_of_range then
        raise exception 'gecersiz_girdi';
      end;
      if v_class_cap_max is null or v_class_cap_max < 1 or v_class_cap_max > 40 then
        raise exception 'gecersiz_girdi';
      end if;
    else
      v_class_cap_max := 20;
    end if;

    -- (d) 'ozel' şablonu → sınıf kapasitesi 20'yi AŞAMAZ (ÖÖKY 48(1)).
    if v_template = 'ozel' and v_class_cap_max > 20 then
      raise exception 'gecersiz_girdi';
    end if;

    if v_criteria_in ? 'tie_note' then
      if jsonb_typeof(v_criteria_in->'tie_note') is distinct from 'string' then
        raise exception 'gecersiz_girdi';
      end if;
      v_tie_note := trim(v_criteria_in->>'tie_note');
      if length(v_tie_note) > 200 then
        raise exception 'gecersiz_girdi';
      end if;
      if v_tie_note = '' then
        v_tie_note := null;
      end if;
    else
      v_tie_note := null;
    end if;

    v_criteria := jsonb_build_object(
      'version', 2, 'template', v_template, 'reference_date', v_ref_date,
      'show_initials', v_show_initials, 'age_groups', v_age_groups_norm,
      'priority_tiers', v_tiers_norm, 'family_unit', v_family_unit,
      'balance', jsonb_build_object('gender', (v_balance->>'gender')::boolean, 'age', (v_balance->>'age')::boolean),
      'inclusion_max_per_class', v_inclusion_max, 'class_capacity_max', v_class_cap_max
    ) || case when v_tie_note is not null then jsonb_build_object('tie_note', v_tie_note) else '{}'::jsonb end;

    v_quota := v_quota_sum;
    v_reserve_count := v_reserve_sum;

    if v_status = 'locked' and v_criteria is distinct from v_lottery.criteria then
      raise exception 'gecersiz_durum';
    end if;
    if v_status = 'approved' and v_criteria is distinct from v_lottery.criteria then
      raise exception 'kura_onaylandi';
    end if;
  else
    if v_status = 'draft' then
      raise exception 'gecersiz_girdi';
    end if;
    v_criteria := v_lottery.criteria;
    v_quota := v_lottery.quota;
    v_reserve_count := v_lottery.reserve_count;
  end if;

  -- ══════════════════════════════════════════════════════════════════
  -- commission_members — draft/locked'ta serbest (≤5 üye × ≤80 karakter),
  -- approved'ta DOKUNULAMAZ (TK-C).
  -- ══════════════════════════════════════════════════════════════════
  if p ? 'commission_members' then
    v_touched_fields := array_append(v_touched_fields, 'commission_members');
    v_commission_in := p->'commission_members';
    if jsonb_typeof(v_commission_in) is distinct from 'array' or jsonb_array_length(v_commission_in) > 5 then
      raise exception 'gecersiz_girdi';
    end if;
    v_commission_members := '{}';
    for v_i in 0 .. jsonb_array_length(v_commission_in) - 1 loop
      if jsonb_typeof(v_commission_in -> v_i) is distinct from 'string' then
        raise exception 'gecersiz_girdi';
      end if;
      v_cm_elem := v_commission_in ->> v_i;
      if v_cm_elem is null or length(trim(v_cm_elem)) = 0 or length(v_cm_elem) > 80 then
        raise exception 'gecersiz_girdi';
      end if;
      v_commission_members := array_append(v_commission_members, v_cm_elem);
    end loop;

    if v_status = 'approved' and v_commission_members is distinct from v_lottery.commission_members then
      raise exception 'kura_onaylandi';
    end if;
  else
    v_commission_members := case when v_is_create then null else v_lottery.commission_members end;
  end if;

  -- ══════════════════════════════════════════════════════════════════
  -- ceremony_notes — draft/locked'ta TAM serbest, approved'ta YALNIZ
  -- onaylayan_unvan (TK-C).
  -- ══════════════════════════════════════════════════════════════════
  if p ? 'ceremony_notes' then
    v_touched_fields := array_append(v_touched_fields, 'ceremony_notes');
    v_notes_in := p->'ceremony_notes';
    if jsonb_typeof(v_notes_in) is distinct from 'object' then
      raise exception 'gecersiz_girdi';
    end if;
    if exists (
      select 1 from jsonb_object_keys(v_notes_in) k
      where k not in ('kesin_kayit_baslangic','kesin_kayit_bitis','yedek_cagirma_bitis',
                      'itiraz_suresi_gun','onaylayan_unvan')
    ) then
      raise exception 'gecersiz_girdi';
    end if;

    v_notes_normalized := '{}'::jsonb;

    if v_notes_in ? 'kesin_kayit_baslangic' then
      if jsonb_typeof(v_notes_in->'kesin_kayit_baslangic') is distinct from 'string' then
        raise exception 'gecersiz_girdi';
      end if;
      v_notes_field := v_notes_in->>'kesin_kayit_baslangic';
      if v_notes_field !~ '^\d{4}-\d{2}-\d{2}$' then
        raise exception 'gecersiz_girdi';
      end if;
      begin
        perform v_notes_field::date;
      exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
        raise exception 'gecersiz_girdi';
      end;
      v_notes_normalized := v_notes_normalized || jsonb_build_object('kesin_kayit_baslangic', v_notes_field);
    end if;

    if v_notes_in ? 'kesin_kayit_bitis' then
      if jsonb_typeof(v_notes_in->'kesin_kayit_bitis') is distinct from 'string' then
        raise exception 'gecersiz_girdi';
      end if;
      v_notes_field := v_notes_in->>'kesin_kayit_bitis';
      if v_notes_field !~ '^\d{4}-\d{2}-\d{2}$' then
        raise exception 'gecersiz_girdi';
      end if;
      begin
        perform v_notes_field::date;
      exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
        raise exception 'gecersiz_girdi';
      end;
      v_notes_normalized := v_notes_normalized || jsonb_build_object('kesin_kayit_bitis', v_notes_field);
    end if;

    if v_notes_in ? 'yedek_cagirma_bitis' then
      if jsonb_typeof(v_notes_in->'yedek_cagirma_bitis') is distinct from 'string' then
        raise exception 'gecersiz_girdi';
      end if;
      v_notes_field := v_notes_in->>'yedek_cagirma_bitis';
      if v_notes_field !~ '^\d{4}-\d{2}-\d{2}$' then
        raise exception 'gecersiz_girdi';
      end if;
      begin
        perform v_notes_field::date;
      exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
        raise exception 'gecersiz_girdi';
      end;
      v_notes_normalized := v_notes_normalized || jsonb_build_object('yedek_cagirma_bitis', v_notes_field);
    end if;

    if v_notes_in ? 'itiraz_suresi_gun' then
      if jsonb_typeof(v_notes_in->'itiraz_suresi_gun') is distinct from 'number' then
        raise exception 'gecersiz_girdi';
      end if;
      begin
        v_itiraz_gun := (v_notes_in->>'itiraz_suresi_gun')::int;
      exception when invalid_text_representation or numeric_value_out_of_range then
        raise exception 'gecersiz_girdi';
      end;
      if v_itiraz_gun is null or v_itiraz_gun < 0 or v_itiraz_gun > 365 then
        raise exception 'gecersiz_girdi';
      end if;
      v_notes_normalized := v_notes_normalized || jsonb_build_object('itiraz_suresi_gun', v_itiraz_gun);
    end if;

    if v_notes_in ? 'onaylayan_unvan' then
      if jsonb_typeof(v_notes_in->'onaylayan_unvan') is distinct from 'string' then
        raise exception 'gecersiz_girdi';
      end if;
      v_onaylayan := trim(v_notes_in->>'onaylayan_unvan');
      if v_onaylayan = '' or length(v_onaylayan) > 120 then
        raise exception 'gecersiz_girdi';
      end if;
      v_notes_normalized := v_notes_normalized || jsonb_build_object('onaylayan_unvan', v_onaylayan);
    end if;

    if v_status = 'approved' then
      -- Yalnız onaylayan_unvan değişebilir — istemcinin DOKUNDUĞU diğer
      -- alt-alanlar (varsa) mevcut değerle AYNI olmalı (TK-C). Yalnız
      -- v_notes_normalized'İN KENDİ anahtarları (= v_notes_in'in dokunduğu
      -- anahtarlar) denetlenir — istemci HİÇ dokunmadığı bir alt-alanı
      -- (ör. itiraz_suresi_gun) STORED tarafında görmediği için bu kapıya
      -- yanlışlıkla takılmaz (ampirik düzeltme — ilk hâl TÜM stored
      -- anahtarlarını karşılaştırıyordu, dokunulmayan alanları da
      -- reddediyordu).
      if exists (
        select 1 from jsonb_each(v_notes_normalized - 'onaylayan_unvan') kv
        where (coalesce(v_lottery.ceremony_notes, '{}'::jsonb) -> kv.key) is distinct from kv.value
      ) then
        raise exception 'kura_onaylandi';
      end if;
      v_final_onaylayan := coalesce(v_notes_normalized->>'onaylayan_unvan', v_lottery.ceremony_notes->>'onaylayan_unvan');
      v_ceremony_notes := (coalesce(v_lottery.ceremony_notes, '{}'::jsonb) - 'onaylayan_unvan')
        || case when v_final_onaylayan is not null then jsonb_build_object('onaylayan_unvan', v_final_onaylayan) else '{}'::jsonb end;
    else
      v_ceremony_notes := v_notes_normalized;
    end if;
  else
    v_ceremony_notes := case when v_is_create then null else v_lottery.ceremony_notes end;
  end if;

  -- ══════════════════════════════════════════════════════════════════
  -- public_until — YALNIZ approved'ta, YALNIZ KISALTMA (TK-D).
  -- ══════════════════════════════════════════════════════════════════
  if v_status = 'approved' and p ? 'public_until' then
    v_touched_fields := array_append(v_touched_fields, 'public_until');
    begin
      v_public_until := (p->>'public_until')::timestamptz;
    exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
      raise exception 'gecersiz_girdi';
    end;
    if v_public_until is null then
      raise exception 'gecersiz_girdi';
    end if;
    if v_lottery.public_until is null or v_public_until > v_lottery.public_until then
      raise exception 'gecersiz_durum';
    end if;
  else
    v_public_until := case when v_is_create then null else v_lottery.public_until end;
  end if;

  -- ══════════════════════════════════════════════════════════════════
  -- CREATE / UPDATE
  -- ══════════════════════════════════════════════════════════════════
  if v_is_create then
    if exists (
      select 1 from lotteries
      where organization_id = v_org and period = v_period and status in ('draft','locked','drawn','approved')
    ) then
      raise exception 'donem_kurasi_var';
    end if;

    begin
      insert into lotteries (
        organization_id, period, title, quota, reserve_count, criteria, status, created_by, location_id,
        ceremony_at, planned_date, commission_members, ceremony_notes
      ) values (
        v_org, v_period, v_title, v_quota, v_reserve_count, v_criteria, 'draft', auth.uid(), v_location_id,
        v_ceremony_at, v_planned_date, v_commission_members, v_ceremony_notes
      )
      returning id into v_lottery_id;
    exception when unique_violation then
      raise exception 'donem_kurasi_var';
    end;

    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
    values (v_org, auth.uid(), 'lottery.created', 'lottery', v_lottery_id,
            jsonb_build_object('title', v_title, 'period', v_period, 'quota', v_quota, 'reserve_count', v_reserve_count));
  else
    begin
      update lotteries set
        title = v_title,
        period = v_period,
        quota = v_quota,
        reserve_count = v_reserve_count,
        criteria = v_criteria,
        location_id = coalesce(v_location_id, location_id),
        ceremony_at = v_ceremony_at,
        planned_date = v_planned_date,
        commission_members = v_commission_members,
        ceremony_notes = v_ceremony_notes,
        public_until = v_public_until
      where id = v_lottery_id;
    exception when unique_violation then
      raise exception 'donem_kurasi_var';
    end;

    -- Düzeltme turu 1 (B11) — diff artık DEĞER değil DOKUNULAN ALAN
    -- LİSTESİ taşır: draft'ta tüm temel alanlar zorunlu olduğundan `fields`
    -- pratikte hep dolu; locked/approved'ta yalnız o çağrının GERÇEKTEN
    -- gönderdiği (ve allowlist'i geçen) anahtarlar görünür.
    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
    values (v_org, auth.uid(), 'lottery.updated', 'lottery', v_lottery_id,
            jsonb_build_object('fields', to_jsonb(v_touched_fields)));
  end if;

  return v_lottery_id;
end;
$$;

revoke execute on function public.save_lottery(jsonb) from public;
revoke execute on function public.save_lottery(jsonb) from anon;
revoke execute on function public.save_lottery(jsonb) from authenticated;
grant execute on function public.save_lottery(jsonb) to authenticated, service_role;


-- ════════════════════════════════════════════════════════════════════
-- 2. save_application(p) v2 — TABAN 20260819140000_g26_riza_ui_rpc.sql:
--    145-454 BİREBİR (ÜÇ KAPI, withdraw dalı, period kilidi, rıza alanları,
--    consent_at "yalnız değişince yenile" kuralı — HİÇBİRİ değişmedi).
--    EKLENEN: TK-F (family_group_id red), konum/gerekçe/SE/tercih alanları
--    (§4.2), SE rıza geri çekme otomasyonu (TK-G), kura_kilitli genişlemesi
--    (locked dahil, ÜÇ dal: create/update/withdraw).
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

    -- G41 Görev 7 — kura_kilitli genişlemesi: locked dahil (§3). Locked'da
    -- withdraw'un kendi istisnası (§5.7) Görev 10'un kapsamı — bu görevde
    -- locked = kura_kilitli (drawn/approved İLE AYNI davranış).
    if exists (
      select 1 from lotteries
      where organization_id = v_org and period = v_application.period and status in ('locked','drawn','approved')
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
  -- ikizleri). Düzeltme turu 1 (B4, kontrolör kararı): UPDATE'te (v_is_create
  -- DEĞİLKEN) her v2 alanı "anahtar yoksa KORU" semantiğiyle ele alınır —
  -- v1'in ZORUNLU-her-çağrı alanlarının (child_first_name vb., DEĞİŞMEDİ)
  -- AKSİNE, istemci yalnız DEĞİŞTİRMEK istediği v2 alanını gönderir;
  -- göndermediği alan MEVCUT satır değerinde KALIR. CREATE'te anahtar yoksa
  -- v1 ile AYNI varsayılanlar (havuz/false/'{}'/null) kullanılır. SE/rıza
  -- AŞAĞIDA, consent_health_data hesaplandıktan SONRA (otomasyon consent'e
  -- bağlı, TK-G).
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

  -- G41 Görev 7 (TK-G) — SE rıza geri çekme (§4.2): consent_health_data
  -- false yapılırken (v_c_health), mevcut satırda special_education ZATEN
  -- true idiyse → otomatik special_education:=false; ozel_egitim gerekçesi
  -- de mevcut idiyse → lottery_position:='havuz', position_reason_code:=null
  -- (istemcinin bu alanlarda GÖNDERDİĞİ değer YOK SAYILIR).
  if not v_is_create and v_application.special_education and not v_c_health then
    v_se := false;
    v_se_auto_withdrawn := true;
    if v_application.position_reason_code = 'ozel_egitim' then
      v_lottery_position := 'havuz';
      v_position_reason_code := null;
      -- Düzeltme turu 1 (B1, YÜKSEK) — konum 'havuz'a düşünce
      -- age_group_key_override da null'lanmalı: aksi halde CHECK
      -- (`applications_age_group_override_check`: yalnız 'dogrudan'da
      -- dolabilir) ham 23514 ile patlardı (mevcut satırda override
      -- doluyken, istemci onu AÇIKÇA temizlemeden yalnız consent_health_data
      -- false gönderdiği senaryo).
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
-- 3. save_family_group(p) — YENİ (Görev 7; Görev 1'in "Görev 2" yorumu
--    burada düzeltilir — grup + İLK ÜYE BAĞLAMA AYNI transaction'da,
--    kontrolör eki (i)). Aksiyonlar: create/join/leave/update/delete.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.save_family_group(p jsonb)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_action text;
  v_group_id uuid;
  v_group application_family_groups%rowtype;
  v_application_id uuid;
  v_application applications%rowtype;
  v_draw_together boolean;
  v_class_preference text;
  v_note text;
  v_period text;
  v_member_count int;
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

  v_action := coalesce(nullif(trim(coalesce(p->>'action', '')), ''), 'create');
  if v_action not in ('create','join','leave','update','delete') then
    raise exception 'gecersiz_girdi';
  end if;

  v_note := nullif(trim(coalesce(p->>'note', '')), '');
  if v_note is not null and length(v_note) > 500 then
    raise exception 'gecersiz_girdi';
  end if;

  v_draw_together := coalesce((p->>'draw_together')::boolean, true);
  v_class_preference := coalesce(nullif(trim(coalesce(p->>'class_preference', '')), ''), 'ayni');
  if v_class_preference not in ('ayni','ayri','farketmez') then
    raise exception 'gecersiz_girdi';
  end if;

  if v_action in ('create','join','leave') then
    begin
      v_application_id := nullif(p->>'application_id', '')::uuid;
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

    if v_application.location_id is not null
       and v_application.location_id not in (select public.current_location_ids(v_org)) then
      raise exception 'yetkisiz';
    end if;

    v_period := v_application.period;

    if exists (
      select 1 from lotteries
      where organization_id = v_org and period = v_period and status in ('locked','drawn','approved')
    ) then
      raise exception 'kura_kilitli';
    end if;
  end if;

  if v_action in ('update','delete') then
    begin
      v_group_id := nullif(p->>'family_group_id', '')::uuid;
    exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
      raise exception 'gecersiz_girdi';
    end;
    if v_group_id is null then
      raise exception 'gecersiz_girdi';
    end if;

    select * into v_group from application_family_groups
    where id = v_group_id and organization_id = v_org
    for update;
    if not found then
      raise exception 'aile_grubu_bulunamadi';
    end if;

    -- Düzeltme turu 1 (B10, kontrolör kararı — yalnız yorum, davranış
    -- AYNI): update/delete tek bir application_id taşımaz (bütün grubu
    -- hedefler) — bu yüzden lokasyon kapısı "grubun EN AZ BİR üyesi
    -- çağıranın lokasyon kapsamında mı" sorusunu sorar (RLS SELECT
    -- policy'sinin — 20260829100000:210-219 — `exists` deseniyle AYNI
    -- ilke: görebildiğin bir grubu yönetebilmelisin). Bilinçli seçim:
    -- "TÜM üyeler kapsamda olmalı" gibi DAHA SIKI bir kural, aynı gruptaki
    -- farklı lokasyonlu üyeleri olan (nadir ama K4'ün "birlikte" vaadiyle
    -- teorik olarak mümkün) bir grubu HİÇBİR admin'in yönetememesine yol
    -- açardı — tek-lokasyonlu okullarda (ürünün MVP çoğunluğu) bu ayrım
    -- pratikte GÖRÜNMEZ.
    if not exists (
      select 1 from applications a
      where a.organization_id = v_org and a.family_group_id = v_group.id
        and (a.location_id is null or a.location_id in (select public.current_location_ids(v_org)))
    ) then
      raise exception 'yetkisiz';
    end if;

    if exists (
      select 1 from lotteries
      where organization_id = v_org and period = v_group.period and status in ('locked','drawn','approved')
    ) then
      raise exception 'kura_kilitli';
    end if;
  end if;

  if v_action = 'create' then
    if v_application.status <> 'pending' then
      raise exception 'gecersiz_durum';
    end if;
    if v_application.family_group_id is not null then
      raise exception 'zaten_grupta';
    end if;

    insert into application_family_groups (organization_id, period, draw_together, class_preference, note, created_by)
    values (v_org, v_period, v_draw_together, v_class_preference, v_note, auth.uid())
    returning id into v_group_id;

    update applications set family_group_id = v_group_id where id = v_application_id;

    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
    values (v_org, auth.uid(), 'family_group.saved', 'application_family_group', v_group_id,
            jsonb_build_object('action', 'create', 'application_id', v_application_id));

    return v_group_id;
  end if;

  if v_action = 'join' then
    begin
      v_group_id := nullif(p->>'family_group_id', '')::uuid;
    exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
      raise exception 'gecersiz_girdi';
    end;
    if v_group_id is null then
      raise exception 'gecersiz_girdi';
    end if;

    select * into v_group from application_family_groups
    where id = v_group_id and organization_id = v_org
    for update;
    if not found then
      raise exception 'aile_grubu_bulunamadi';
    end if;

    if v_group.period <> v_period then
      raise exception 'gecersiz_girdi';
    end if;

    if v_application.status <> 'pending' then
      raise exception 'gecersiz_durum';
    end if;
    if v_application.family_group_id is not null then
      raise exception 'zaten_grupta';
    end if;

    update applications set family_group_id = v_group_id where id = v_application_id;

    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
    values (v_org, auth.uid(), 'family_group.saved', 'application_family_group', v_group_id,
            jsonb_build_object('action', 'join', 'application_id', v_application_id));

    return v_group_id;
  end if;

  if v_action = 'leave' then
    if v_application.family_group_id is null then
      raise exception 'gecersiz_durum';
    end if;
    v_group_id := v_application.family_group_id;

    update applications set family_group_id = null where id = v_application_id;

    select count(*) into v_member_count from applications
    where organization_id = v_org and family_group_id = v_group_id;

    if v_member_count = 0 then
      delete from application_family_groups where id = v_group_id and organization_id = v_org;
    end if;

    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
    values (v_org, auth.uid(), 'family_group.saved', 'application_family_group', v_group_id,
            jsonb_build_object('action', 'leave', 'application_id', v_application_id, 'group_deleted', v_member_count = 0));

    return v_group_id;
  end if;

  if v_action = 'update' then
    update application_family_groups set
      draw_together = v_draw_together,
      class_preference = v_class_preference,
      note = v_note
    where id = v_group_id and organization_id = v_org;

    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
    values (v_org, auth.uid(), 'family_group.saved', 'application_family_group', v_group_id,
            jsonb_build_object('action', 'update'));

    return v_group_id;
  end if;

  -- delete
  update applications set family_group_id = null where organization_id = v_org and family_group_id = v_group_id;
  delete from application_family_groups where id = v_group_id and organization_id = v_org;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'family_group.saved', 'application_family_group', v_group_id,
          jsonb_build_object('action', 'delete'));

  return v_group_id;
end;
$$;

revoke execute on function public.save_family_group(jsonb) from public;
revoke execute on function public.save_family_group(jsonb) from anon;
revoke execute on function public.save_family_group(jsonb) from authenticated;
grant execute on function public.save_family_group(jsonb) to authenticated, service_role;


-- ════════════════════════════════════════════════════════════════════
-- 4. save_class_request(p) — YENİ. Aksiyonlar: upsert/delete. Kanonik çift
--    sıralama RPC'de (application_id < other_application_id).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.save_class_request(p jsonb)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_action text;
  v_app_a uuid;
  v_app_b uuid;
  v_lo uuid;
  v_hi uuid;
  v_kind text;
  v_source text;
  v_note text;
  v_a applications%rowtype;
  v_b applications%rowtype;
  v_id uuid;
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

  v_action := coalesce(nullif(trim(coalesce(p->>'action', '')), ''), 'upsert');
  if v_action not in ('upsert','delete') then
    raise exception 'gecersiz_girdi';
  end if;

  begin
    v_app_a := (p->>'application_id')::uuid;
    v_app_b := (p->>'other_application_id')::uuid;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;
  if v_app_a is null or v_app_b is null or v_app_a = v_app_b then
    raise exception 'gecersiz_girdi';
  end if;

  -- Kanonik sıra — RPC'de (spec §4.3 CHECK'inin kabul edeceği hâlde).
  if v_app_a < v_app_b then
    v_lo := v_app_a; v_hi := v_app_b;
  else
    v_lo := v_app_b; v_hi := v_app_a;
  end if;

  select * into v_a from applications where id = v_lo and organization_id = v_org for update;
  if not found then
    raise exception 'basvuru_bulunamadi';
  end if;
  select * into v_b from applications where id = v_hi and organization_id = v_org for update;
  if not found then
    raise exception 'basvuru_bulunamadi';
  end if;

  if v_a.period <> v_b.period then
    raise exception 'gecersiz_girdi';
  end if;

  if (v_a.location_id is not null and v_a.location_id not in (select public.current_location_ids(v_org)))
     or (v_b.location_id is not null and v_b.location_id not in (select public.current_location_ids(v_org))) then
    raise exception 'yetkisiz';
  end if;

  if exists (
    select 1 from lotteries
    where organization_id = v_org and period = v_a.period and status in ('locked','drawn','approved')
  ) then
    raise exception 'kura_kilitli';
  end if;

  if v_action = 'delete' then
    -- Düzeltme turu 1 (B12) — entity_id İKİ dalda da TALEBİN KENDİ id'si
    -- olmalı (upsert dalıyla TUTARLI); `returning id into` satır yoksa
    -- (idempotent no-op) v_id'yi NULL bırakır — audit yine de "silme
    -- denendi" izini taşır (davranış AYNI kaldı, yalnız entity_id düzeldi).
    delete from application_class_requests
    where organization_id = v_org and application_id = v_lo and other_application_id = v_hi
    returning id into v_id;

    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
    values (v_org, auth.uid(), 'class_request.saved', 'application_class_request', v_id,
            jsonb_build_object('action', 'delete', 'application_id', v_lo, 'other_application_id', v_hi));

    return v_lo;
  end if;

  v_kind := p->>'kind';
  if v_kind is null or v_kind not in ('ayni','ayri') then
    raise exception 'gecersiz_girdi';
  end if;

  -- Düzeltme turu 1 (B14, kontrolör kararı) — RPC varsayılanı DDL'in kendi
  -- kolon varsayılanıyla (`application_class_requests.source default
  -- 'veli'`, 20260829100000:189) HİZALANIR; istemci personel-taraflı bir
  -- talep girerken `source:'okul'`u AÇIKÇA göndermelidir.
  v_source := coalesce(nullif(trim(coalesce(p->>'source', '')), ''), 'veli');
  if v_source not in ('veli','okul') then
    raise exception 'gecersiz_girdi';
  end if;

  v_note := nullif(trim(coalesce(p->>'note', '')), '');
  if v_note is not null and length(v_note) > 500 then
    raise exception 'gecersiz_girdi';
  end if;

  insert into application_class_requests (organization_id, period, application_id, other_application_id, kind, source, note, created_by)
  values (v_org, v_a.period, v_lo, v_hi, v_kind, v_source, v_note, auth.uid())
  on conflict (application_id, other_application_id) do update
    set kind = excluded.kind, source = excluded.source, note = excluded.note
  returning id into v_id;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'class_request.saved', 'application_class_request', v_id,
          jsonb_build_object('action', 'upsert', 'application_id', v_lo, 'other_application_id', v_hi, 'kind', v_kind));

  return v_id;
end;
$$;

revoke execute on function public.save_class_request(jsonb) from public;
revoke execute on function public.save_class_request(jsonb) from anon;
revoke execute on function public.save_class_request(jsonb) from authenticated;
grant execute on function public.save_class_request(jsonb) to authenticated, service_role;


-- ════════════════════════════════════════════════════════════════════
-- 5. get_entry_card(p) — YENİ. Tekil (application_id) / toplu (lottery_id)
--    mod. Entries yoksa TK-I ("boş sonuç", hata YOK).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.get_entry_card(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_application_id uuid;
  v_lottery_id uuid;
  v_application applications%rowtype;
  v_lottery lotteries%rowtype;
  v_entries jsonb;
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

  -- Düzeltme turu 1 (B3, kontrolör kararı) — AÇIK aal2 kapısı. Bu fonksiyon
  -- DEFINER olduğundan `lottery_entry_secrets`in `mfa_aal2_kapisi`
  -- RESTRICTIVE politikasına (20260829110000:403-406) TABİ DEĞİLDİR —
  -- `ef_rol_baglami` emsali AYNEN (20260828190000_g38_enjeksiyon.sql:
  -- 163-172): koşul burada birebir tekrarlanır, sağlanmazsa `yetkisiz`
  -- (fail-closed; nonce+erişim kodu gibi gizli alanlar aal1 bağlamına
  -- ASLA sızmaz).
  if not (coalesce((select auth.jwt() ->> 'aal'), 'aal1') = 'aal2'
          or not (select public.mfa_dogrulanmis_faktor_var())) then
    raise exception 'yetkisiz';
  end if;

  begin
    v_application_id := nullif(p->>'application_id', '')::uuid;
    v_lottery_id := nullif(p->>'lottery_id', '')::uuid;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  if (v_application_id is null) = (v_lottery_id is null) then
    -- ikisi de null VEYA ikisi de dolu -> tam olarak biri gerekli.
    raise exception 'gecersiz_girdi';
  end if;

  if v_application_id is not null then
    select * into v_application from applications
    where id = v_application_id and organization_id = v_org;
    if not found then
      raise exception 'basvuru_bulunamadi';
    end if;
    if v_application.location_id is not null
       and v_application.location_id not in (select public.current_location_ids(v_org)) then
      raise exception 'yetkisiz';
    end if;

    select coalesce(jsonb_agg(jsonb_build_object(
        'application_id', e.application_id, 'candidate_no', e.candidate_no,
        'age_group_key', e.age_group_key, 'position', e.position,
        'nonce', s.nonce, 'access_code', s.access_code
      ) order by e.candidate_no), '[]'::jsonb)
    into v_entries
    from lottery_entries e
    join lottery_entry_secrets s on s.entry_id = e.id
    where e.organization_id = v_org and e.application_id = v_application_id;

    if jsonb_array_length(v_entries) > 0 then
      insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
      values (v_org, auth.uid(), 'pii.viewed', 'application', v_application_id,
              jsonb_build_object('field', 'entry_card'));
    end if;

    return jsonb_build_object('entries', v_entries);
  end if;

  select * into v_lottery from lotteries where id = v_lottery_id and organization_id = v_org;
  if not found then
    raise exception 'kura_bulunamadi';
  end if;
  if v_lottery.location_id not in (select public.current_location_ids(v_org)) then
    raise exception 'yetkisiz';
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
      'application_id', e.application_id, 'candidate_no', e.candidate_no,
      'age_group_key', e.age_group_key, 'position', e.position,
      'nonce', s.nonce, 'access_code', s.access_code
    ) order by e.candidate_no), '[]'::jsonb)
  into v_entries
  from lottery_entries e
  join lottery_entry_secrets s on s.entry_id = e.id
  where e.organization_id = v_org and e.lottery_id = v_lottery_id;

  if jsonb_array_length(v_entries) > 0 then
    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
    values (v_org, auth.uid(), 'pii.viewed', 'lottery', v_lottery_id,
            jsonb_build_object('field', 'entry_card'));
  end if;

  return jsonb_build_object('entries', v_entries);
end;
$$;

revoke execute on function public.get_entry_card(jsonb) from public;
revoke execute on function public.get_entry_card(jsonb) from anon;
revoke execute on function public.get_entry_card(jsonb) from authenticated;
grant execute on function public.get_entry_card(jsonb) to authenticated, service_role;


-- ════════════════════════════════════════════════════════════════════
-- 6. promote_prereg_submission — E12 (rıza aktarımı) + kura_kilitli
--    genişlemesi (locked dahil). TABAN: 20260825150000_g30_on_kayit_sema.sql:
--    828-920 BİREBİR (altı kapı sırası, priority_flags TK7, location_id
--    kapısı — HİÇBİRİ değişmedi).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.promote_prereg_submission(p_org uuid, p_submission uuid, p jsonb)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_sub prereg_submissions%rowtype;
  v_priority_flags jsonb;
  v_location_id uuid;
  v_application_id uuid;
  v_consent_at timestamptz;
begin
  -- Kapı 1: yetkisiz.
  if not public.role_can(v_role, 'lottery.manage') then
    raise exception 'yetkisiz';
  end if;

  -- Kapı 2: abonelik_yok.
  if not exists (
    select 1 from subscriptions s where s.organization_id = p_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- Kapı 3: ozellik_yok.
  if not public.effective_feature(p_org, 'lottery') then
    raise exception 'ozellik_yok';
  end if;

  -- Kapı 4: girdi — başvuru org-korelasyonlu VAR mı.
  select * into v_sub from prereg_submissions
  where id = p_submission and organization_id = p_org and deleted_at is null
  for update;
  if not found then
    raise exception 'gecersiz_girdi';
  end if;

  -- Kapı 5: durum — yalnız 'yeni'.
  if v_sub.status <> 'yeni' then
    raise exception 'gecersiz_durum';
  end if;

  -- Kapı 6: kura_kilitli — G41 Görev 7: locked dahil (§3 genişlemesi).
  if exists (
    select 1 from lotteries
    where organization_id = p_org and period = v_sub.period and status in ('locked', 'drawn', 'approved')
  ) then
    raise exception 'kura_kilitli';
  end if;

  -- TK7 — priority_flags YALNIZ p'den.
  v_priority_flags := coalesce(p->'priority_flags', '{}'::jsonb);
  if jsonb_typeof(v_priority_flags) is distinct from 'object' then
    raise exception 'gecersiz_girdi';
  end if;

  begin
    v_location_id := nullif(p->>'location_id', '')::uuid;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;
  if v_location_id is not null and v_location_id not in (select public.current_location_ids(p_org)) then
    raise exception 'yetkisiz';
  end if;

  -- G41 Görev 7 (E12) — veli rıza bayrakları başvuruya taşınır.
  v_consent_at := coalesce(v_sub.consent_sensitive_at, v_sub.consent_kvkk_at);

  insert into applications (
    organization_id, period, child_first_name, child_last_name, birth_date, gender,
    guardian_name, guardian_phone, guardian_email, priority_flags, note, status, location_id,
    consent_kvkk_aydinlatma, consent_health_data, consent_channel, consent_at
  ) values (
    p_org, v_sub.period, v_sub.child_first_name, v_sub.child_last_name, v_sub.birth_date, v_sub.gender,
    v_sub.guardian_name, v_sub.guardian_phone, v_sub.guardian_email, v_priority_flags, v_sub.note, 'pending', v_location_id,
    v_sub.consent_kvkk, v_sub.consent_sensitive, 'panel', v_consent_at
  )
  returning id into v_application_id;

  update prereg_submissions
  set status = 'kabul', application_id = v_application_id, resolved_by = auth.uid(), resolved_at = now()
  where id = p_submission and organization_id = p_org;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'prereg.promoted', 'prereg_submission', p_submission,
          jsonb_build_object('submission_id', p_submission, 'application_id', v_application_id, 'period', v_sub.period));

  return v_application_id;
end;
$$;

revoke execute on function public.promote_prereg_submission(uuid, uuid, jsonb) from public;
revoke execute on function public.promote_prereg_submission(uuid, uuid, jsonb) from anon;
revoke execute on function public.promote_prereg_submission(uuid, uuid, jsonb) from authenticated;
grant  execute on function public.promote_prereg_submission(uuid, uuid, jsonb) to authenticated, service_role;
