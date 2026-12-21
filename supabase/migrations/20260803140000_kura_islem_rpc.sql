-- Aşama 12 Görev 7 — başvuru/kura kayda dönüştürme yolu:
-- save_application + save_lottery + approve_lottery + enroll_application
-- SECURITY DEFINER RPC'leri. Kaynak: teknik-mimari.md §7.2b (durum makinesi +
-- kayda dönüştürme), Aşama 12 Görev 7 brief'i + kontrolör ekleri #1/#3/#4 +
-- Düzeltme Turu 1 (save_application — brief'in kendi maddesi, kontrolör
-- eklerinin brief'i GENİŞLETTİĞİ, DARALTMADIĞI netleştirmesiyle eklendi).
-- Kapı/cast/audit üslubu 20260803130000_kura_rpc.sql'den (lottery_lock_draw),
-- çocuk-limiti deseni 20260730100000_children.sql'deki
-- upsert_child_with_guardians'tan AYNEN alındı.
--
-- ÜÇ KAPI (üçünde AYNI SIRA, ozellik_yok anahtarı: `lottery` — §7.2b "Erişim"):
-- 1) yetkisiz: coalesce(current_role(org),'') not in ('owner','admin').
-- 2) abonelik_yok: aktif/trialing abonelik satırı yoksa (lottery_lock_draw'ın
--    sade `if not exists(...)` biçimi — v_features ayrı bir değişkende
--    TUTULMUYOR çünkü Kapı 3 zaten effective_feature() ile kendi sorgusunu
--    yapıyor, fee_rpc'nin "select...into v_features...if not found" deseni
--    burada gereksiz).
-- 3) ozellik_yok: public.effective_feature(v_org,'lottery') false ise (org-özel
--    override'ı hesaba katan TEK kaynak — 20260803105000_effective_features.sql).
-- Alan ayrıştırma (organization_id HARİÇ — o kapılardan ÖNCE gerekir) ÜÇ
-- KAPIDAN SONRA yapılır (fee_rpc/lottery_lock_draw deseni AYNEN — üye
-- OLMAYAN bir çağıranın bozuk biçimli id'yle `yetkisiz` yerine `gecersiz_girdi`
-- alması engellenir, bilgi sızdırmaz).

-- ════════════════════════════════════════════════════════════════════
-- 0. Kısmi unique index — (organization_id, period) çiftinde status
--    draft/drawn olan İKİ kura DB SEVİYESİNDE imkansız. approved DAHİL
--    DEĞİL çünkü yeni INSERT'ler HER ZAMAN 'draft' statüsüyle başlar —
--    onaylı bir kurayla YARIŞAN bir create yoktur, onu save_lottery'nin
--    kendi exists() ön-kontrolü (aşağıda, draft/drawn/approved'ın
--    TAMAMINI kapsar) senkron olarak engeller (Final düzeltme turu —
--    Aşama 12 dal-geneli inceleme F1: dönem başına TEK aktif/onaylı
--    kura, "ikinci tur" yeteneği MVP'de YOK — teknik-mimari.md §7.2b +
--    §19 2026-08-03). generate_invoices'ın invoices_child_plan_due_active_uq
--    deseni AYNEN: fonksiyon içindeki exists() ön-kontrolü TEK BAŞINA
--    eşzamanlılığa karşı yetersiz (TOCTOU — iki eşzamanlı save_lottery
--    create çağrısı ikisi de exists()'i "yok" görebilir, ikisi de draft
--    olarak insert etmeye çalışır); bu index gerçek sigorta. save_lottery
--    hem INSERT hem UPDATE yolunda unique_violation'ı yakalayıp
--    `donem_kurasi_var`'a çevirir (aşağıda).
-- ════════════════════════════════════════════════════════════════════

create unique index if not exists lotteries_org_period_active_uq
  on lotteries (organization_id, period)
  where status in ('draft', 'drawn');

-- ════════════════════════════════════════════════════════════════════
-- 1. save_application(p jsonb) returns uuid  (Düzeltme Turu 1 — brief'in
--    kendi maddesi; kontrolör ekleri brief'i GENİŞLETİR, kapsamdan ÇIKARMAZ).
--
-- Tek RPC, `p.action` ile üç davranış: 'save' (varsayılan, create/update) |
-- 'withdraw'. ÜÇ KAPI (lottery anahtarı) diğer üç RPC'yle AYNI.
--
-- KURA KİLİDİ (§7.2b AYNEN — "Çekimi yapılmış (drawn/approved) kuranın
-- dönemine başvuru ekleme/değiştirme kura_kilitli ile reddedilir"): bu kural
-- BAŞVURUNUN KENDİ status'ünden BAĞIMSIZDIR — dönemin lottery'si drawn/approved
-- ise HENÜZ pending kalmış bir başvuru bile eklenemez/değiştirilemez/geri
-- çekilemez (dönem donmuştur, snapshot'ın "itiraz kanıtı" vaadi bunu gerektirir).
-- Bu yüzden HER ÜÇ eylemde de kura-kilidi kontrolü, kendi durum-makinesi
-- kontrolünden (gecersiz_durum) ÖNCE gelir — aksi halde status='placed' gibi
-- bir başvuruda (ki bu HER ZAMAN drawn/approved bir kuranın parçasıdır)
-- kullanıcı yanlışlıkla `gecersiz_durum` görüp asıl nedeni (dönem kilitli)
-- kaçırırdı.
--
-- save/create (application_id yok): period (^\d{4}-\d{4}$ + ikinci yıl=ilk+1),
-- child_first_name/child_last_name 1..80, birth_date (gelecekte DEĞİL VE
-- bugünden 10 yıldan eski DEĞİL — makul yaş penceresi), gender null|female|
-- male|unspecified, guardian_name 1..120, guardian_phone 5..20, guardian_email
-- null|basit @ kontrolü, priority_flags jsonb NESNE (değer tipleri SERBEST —
-- okuma tarafı toleranslı, Görev 6 (d) hükmü), note null|≤500. status='pending'
-- ile insert; audit application.created (katalogda VAR).
--
-- save/update (application_id var): `for update`+org (`basvuru_bulunamadi`) →
-- kura kilidi → status≠'pending' → `gecersiz_durum` → AYNI alan doğrulamaları
-- (period GÖNDERİLMESİ ZORUNLU ve mevcutla AYNI olmalı — DEĞİŞTİRİLEMEZ, farklıysa
-- `gecersiz_girdi`, kura bağı korunur) → update; audit application.updated.
--
-- withdraw: `for update`+org → kura kilidi → yalnız 'pending' → 'withdrawn'
-- (değilse `gecersiz_durum`); audit application.updated (diff.action='withdraw').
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

-- ════════════════════════════════════════════════════════════════════
-- 2. save_lottery(p jsonb) returns uuid
--
-- create (lottery_id yok) / update (lottery_id var, YALNIZ status='draft' —
-- değilse `kura_kilitli`, drawn/approved kuranın alanları artık değişmez,
-- §7.2b "drawn/approved sonrası hiçbir alan değişemez" ile tutarlı).
-- Taslak CRUD'u da fee_plan.created/updated emsaliyle audit'lenir
-- (lottery.created/lottery.updated — katalog + doküman bu görevde eklendi).
--
-- Alan doğrulaması (brief kontrolör eki #1 — derin doğrulama zod'da Görev 9,
-- burada yalnız YAPISAL minimum):
--   title: trim edilmiş, 1..120 karakter.
--   period: ^\d{4}-\d{4}$ deseni VE mantık (ikinci yıl = ilk+1) — ikisi de
--     gecersiz_girdi.
--   quota: 1..500 (tablo CHECK'i yalnız >0 ister; RPC daha dar iş kuralı
--     uygular — 500 üstü kontenjan MVP'de anlamsız/muhtemelen veri hatası).
--   reserve_count: 0..500.
--   criteria: jsonb NESNE olmalı; `tiers` anahtarı VARSA string[][] ≤5 katman,
--     her katman kendisi bir dizi, her anahtar ≤40 karakter (jsonb_typeof
--     kontrolü — daily_reports.sql'in photo_urls elemanı kalıbı AYNEN: her
--     eleman jsonb_array_elements + jsonb_typeof='string' ile doğrulanır,
--     jsonb_array_elements_text KULLANILMAZ çünkü o iç içe obje/dizi
--     elemanlarını sessizce metne çevirebilir). `tiers` YOKSA (yalnız '{}')
--     kabul edilir — lottery_lock_draw zaten "tiers yoksa/bozuksa → örtük
--     tek katman" davranışına sahip.
-- ════════════════════════════════════════════════════════════════════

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
-- 3. approve_lottery(p jsonb) returns jsonb
--
-- Yalnız status='drawn' onaylanabilir: draft ise `gecersiz_durum` (henüz
-- çekilmemiş kura onaylanamaz), approved ise `kura_onaylandi` (durum
-- makinesi geri dönüşsüz — CHECK kısıtı zaten üçüncü bir değere izin
-- vermez, bu yüzden `elsif` ile draft/approved ikisi ayrıştırılır ve
-- buraya ulaşan HER şey 'drawn'dır).
--
-- minutes_url OPSİYONEL: verilirse `{organization_id}/` ÖNEKİYLE başlamalı
-- (daily_reports.sql'in photo_urls yol-enjeksiyonu reddi deseni AYNEN —
-- cross-org depolama yolu kabul edilmez); verilmezse mevcut minutes_url
-- (null) korunur, gecersiz_girdi FIRLATILMAZ.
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

  v_minutes_url := nullif(trim(coalesce(p->>'minutes_url', '')), '');
  if v_minutes_url is not null and not starts_with(v_minutes_url, v_org::text || '/') then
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

-- ════════════════════════════════════════════════════════════════════
-- 4. enroll_application(p jsonb) returns uuid
--
-- Sıra (brief AYNEN): başvuru for update + org kontrolü (`basvuru_bulunamadi`)
-- → status='placed' değilse (`enrolled` ise `zaten_kayitli` — İKİNCİ enroll
-- çağrısı idempotent-BENZERİ ama BAŞARI DEĞİL, açık hata; diğer durumlar
-- `gecersiz_durum`) → kurası APPROVED mi (lottery_results üzerinden,
-- `kura_onaysiz`) → sınıf org+silinmemiş (`sinif_bulunamadi`) → çocuk limiti
-- (`limit_asildi`, upsert_child_with_guardians deseni AYNEN) → children
-- insert + applications.status='enrolled'+child_id + audit.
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

-- ════════════════════════════════════════════════════════════════════
-- 5. Yetkiler (§7 kuralı): dört fonksiyon da yalnız authenticated +
--    service_role EXECUTE alır (anon YOK).
-- ════════════════════════════════════════════════════════════════════

revoke execute on function public.save_application(jsonb) from public;
revoke execute on function public.save_lottery(jsonb) from public;
revoke execute on function public.approve_lottery(jsonb) from public;
revoke execute on function public.enroll_application(jsonb) from public;

grant execute on function public.save_application(jsonb) to authenticated, service_role;
grant execute on function public.save_lottery(jsonb) to authenticated, service_role;
grant execute on function public.approve_lottery(jsonb) to authenticated, service_role;
grant execute on function public.enroll_application(jsonb) to authenticated, service_role;
