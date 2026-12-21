-- G30 Faz 5/D (TEK ADIM, serinin SON alt-fazı) — kura planlanan tarih +
-- Kurucu panosu gerçek geri sayım. Kaynak: SONNET GÖREV KARTI — G30 FAZ 5/D
-- (2026-08-19/20). Taban: 20260812120000_g20_lokasyon_rpc_damga.sql:342-544
-- (save_lottery'nin GÜNCEL gövdesi, location_id kolonu eklenmiş hâli).
--
-- ════════════════════════════════════════════════════════════════════
-- GERİ ALMA (rollback) — bu migration'ı geri almak için:
--   create or replace function public.save_lottery(p jsonb) returns uuid
--   language plpgsql security definer set search_path = public as $$
--   -- (20260812120000_g20_lokasyon_rpc_damga.sql:342-544'teki BİREBİR gövde)
--   $$;
--   revoke execute on function public.save_lottery(jsonb) from public;
--   revoke execute on function public.save_lottery(jsonb) from anon;
--   revoke execute on function public.save_lottery(jsonb) from authenticated;
--   grant execute on function public.save_lottery(jsonb) to authenticated, service_role;
--   alter table public.lotteries drop column planned_date;
-- ════════════════════════════════════════════════════════════════════
--
-- TASARIM KARARLARI (kart §3, kullanıcı onaylı — K-D1):
--
-- TK1 (tip): `date`, `timestamptz` DEĞİL. Kura günü SAAT taşımaz — saat
--   eklemek "uydurma-veri-yok ilkesinin ihlali" olurdu (kart K-D1, gün
--   hassasiyeti). `locked_at`/`drawn_at`/`approved_at` GEÇMİŞ olayların
--   damgasıdır (timestamptz doğru); `planned_date` GELECEK bir NİYETİN
--   takvim günüdür — farklı bir kavram, farklı bir tip.
--
-- TK2 (nullable + backfill yok): `planned_date date` (NOT NULL DEĞİL,
--   DEFAULT YOK). Var olan kura satırları NULL kalır — "bu kura ne zaman
--   çekilecekti" sorusunun cevabı GERÇEKTEN bilinmiyorsa uydurma bir tarih
--   YAZILMAZ (aynı ilke). UI tarafı NULL'ı "geri sayım gösterilmez" olarak
--   ele alır (kart §5).
--
-- TK3 (kilitlendikten sonra değişmezlik — RPC kapısı, CHECK DEĞİL):
--   status 'draft'ten çıktıktan (drawn/approved) SONRA planned_date artık
--   save_lottery ÜZERİNDEN değiştirilemez. Emsal: save_application'ın
--   period alanı AYNI gerekçeyle donduruluyor ("kura bağı tutarsızlaşmasın",
--   20260819140000_g26_basvuru_riza.sql:299). CHECK constraint YERİNE RPC
--   kapısı seçildi çünkü "değişmezlik" durumsal (yalnız status='draft'
--   DEĞİLKEN) — saf CHECK bunu ifade edemez, trigger gerektirirdi (gereksiz
--   karmaşıklık, RPC zaten TEK yazma yolu).
--
-- TK4 (geçmiş tarih reddi — yazma anında, CHECK DEĞİL): planned_date bugünden
--   ÖNCE olamaz. `now()` VOLATILE olduğundan CHECK constraint'e KONULAMAZ
--   (Postgres CHECK'te volatile fonksiyon yasağı) — kapı RPC içinde, yazma
--   anındaki `(now() at time zone 'Europe/Istanbul')::date` ile karşılaştırılır
--   (payments_overdue.sql:184-185 `v_today`/`v_paid_at` kalıbı AYNEN — TEK
--   transaction boyunca sabit, saat dilimi tutarlı).
--
-- `lotteries.status` CHECK'ine ve HİÇBİR enum değerine DOKUNULMAZ (CLAUDE.md
-- "Veritabanı enum değerlerini değiştirme"). `lottery_lock_draw`/
-- `approve_lottery` DOKUNULMAZ (kart §3, §6).

alter table public.lotteries add column planned_date date;

comment on column public.lotteries.planned_date is
  'Planlanan çekiliş günü (opsiyonel, NULL = geri sayım gösterilmez — G30 Faz 5/D). '
  'draft''ta serbestçe düzenlenir; status draft''tan çıktıktan (drawn/approved) SONRA '
  'save_lottery ÜZERİNDEN artık değiştirilemez (RPC kapısı, TK3 — save_application.period '
  'emsali AYNEN). Geçmiş tarih reddedilir (TK4, yazma anında).';

-- ════════════════════════════════════════════════════════════════════
-- save_lottery — kaynak: 20260812120000_g20_lokasyon_rpc_damga.sql:342-544.
-- DEĞİŞEN: (a) declare bloğuna 3 yeni değişken, (b) location_id ayrıştırma
-- bloğundan HEMEN SONRA planned_date'in üçlü anahtar-sözleşmesi ayrıştırması
-- + TK4 kapısı, (c) CREATE dalının insert listesine planned_date, (d) UPDATE
-- dalının `status <> 'draft'` bloğu TK3 için yeniden yapılandırıldı (anahtar
-- dokunulmadıysa ESKİ davranış — kura_kilitli — AYNEN korunur), (e) UPDATE'in
-- SET listesine `case when touched then yeni else eski` ile planned_date.
-- Kapı 1/2/3 (yetkisiz/abonelik_yok/ozellik_yok) SIRASI ve gövdesi DEĞİŞMEDİ.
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
  v_location_id uuid;

  -- G30 Faz 5/D — planlanan tarih.
  v_planned_touched boolean;
  v_planned_date date;
  v_today date;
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

  -- G20 Faz 3a — lokasyon damgası (OPSİYONEL, madde 1 ortak kalıbı AYNEN).
  begin
    v_location_id := nullif(p->>'location_id', '')::uuid;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  if v_location_id is not null
     and v_location_id not in (select public.current_location_ids(v_org)) then
    raise exception 'yetkisiz';
  end if;

  -- G30 Faz 5/D — planlanan tarih, ÜÇLÜ anahtar sözleşmesi:
  --   1) anahtar HİÇ yoksa (`p ? 'planned_date'` = false)     -> DOKUNULMAZ.
  --   2) anahtar var + değer JSON null                        -> temizlenir.
  --   3) anahtar var + değer dolu string                      -> ayrıştırılır,
  --      TK4 (geçmiş tarih) kapısından geçer.
  v_planned_touched := p ? 'planned_date';
  if v_planned_touched and jsonb_typeof(p->'planned_date') is distinct from 'null' then
    begin
      v_planned_date := (p->>'planned_date')::date;
    exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
      raise exception 'gecersiz_girdi';
    end;
    if v_planned_date is null then
      raise exception 'gecersiz_girdi';
    end if;

    -- TK4 — payments_overdue.sql:184-185 `v_today`/`v_paid_at` kalıbı AYNEN.
    v_today := (now() at time zone 'Europe/Istanbul')::date;
    if v_planned_date < v_today then
      raise exception 'gecersiz_girdi';
    end if;
  end if;
  -- anahtar dokunulmadıysa VEYA açık null'sa v_planned_date NULL kalır
  -- (declare bloğunun varsayılanı) — CREATE'te bu NULL yazılır (TK2, backfill
  -- yok), UPDATE'te ise SET ifadesi `v_planned_touched` bayrağına bakar.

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
      insert into lotteries (organization_id, period, title, quota, reserve_count, criteria, status, created_by, location_id, planned_date)
      values (v_org, v_period, v_title, v_quota, v_reserve_count, v_criteria, 'draft', auth.uid(), v_location_id, v_planned_date)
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
      -- G30 Faz 5/D (TK3) — kilitli (drawn/approved) kurada save_lottery
      -- ÜZERİNDEN YALNIZ planlanan tarih alanı ele alınabilir; başka HİÇBİR
      -- alan bu dalda incelenmez/yazılmaz. Emsal: save_application'ın period
      -- alanı AYNI gerekçeyle donduruluyor ("kura bağı tutarsızlaşmasın",
      -- 20260819140000_g26_basvuru_riza.sql:299).
      --
      --   • Anahtar hiç dokunulmadıysa: ESKİ davranış AYNEN korunur
      --     (kura_kilitli) — pgTAP #30'un payload'ı planned_date İÇERMEDİĞİNDEN
      --     bu satır değişmeden geçer.
      --   • Anahtar dokunulduysa + değer MEVCUT değerle AYNI (IS NOT DISTINCT
      --     FROM, NULL-güvenli): no-op başarı — kilitli görünümdeki formun
      --     değeri DEĞİŞTİRMEDEN yeniden göndermesi hataya DÜŞMESİN.
      --   • Anahtar dokunulduysa + değer FARKLI: gecersiz_durum — kilitlendikten
      --     SONRA tarih artık değiştirilemez (CHECK değil, bu RPC kapısı; TK3).
      if not v_planned_touched then
        raise exception 'kura_kilitli';
      end if;

      if v_planned_date is not distinct from v_lottery.planned_date then
        return v_lottery_id;
      else
        raise exception 'gecersiz_durum';
      end if;
    end if;

    begin
      update lotteries set
        title = v_title,
        period = v_period,
        quota = v_quota,
        reserve_count = v_reserve_count,
        criteria = v_criteria,
        location_id = coalesce(v_location_id, location_id),
        planned_date = case when v_planned_touched then v_planned_date else planned_date end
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
-- ACL — G27 KRİTİK dersi AYNEN: `create or replace function` hosted
-- Supabase'te anon'a sessizce yeniden EXECUTE grant'i verebilir (varsayılan
-- yetki mirası). Üçlü revoke + açık grant HER (yeniden) tanımdan HEMEN SONRA.
-- ════════════════════════════════════════════════════════════════════

-- G30 Faz 7 (A4/K-F2) — ev kalıbı üç ayrı satır: denetim grepleri (`revoke
-- execute on function …`) tek-satır `revoke all` biçimini KAÇIRIYORDU.
-- Semantik DEĞİŞMEZ (fonksiyonda ALL ≡ EXECUTE); bu yalnız biçim
-- normalizasyonudur. Dosya hiçbir ortama uygulanmadı (dal uzağa itilmedi) —
-- S1-S5 emsali, yerinde düzeltme.
revoke execute on function public.save_lottery(jsonb) from public;
revoke execute on function public.save_lottery(jsonb) from anon;
revoke execute on function public.save_lottery(jsonb) from authenticated;
grant execute on function public.save_lottery(jsonb) to authenticated, service_role;
