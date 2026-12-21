-- G26 Bölüm 4 Görev 5 — hukuki metin yönetimi + gösterim UI'ının SQL ayağı.
-- Kaynak: docs/gorev-kartlari/ G26 Bölüm 4 Görev 5 kartı §3.1 (R7 — Opus
-- keşif notu BAĞLAYICI) + §6 (Fable R10 onayı — Görev 3 incelemesi Önemli-2).
-- Ön koşul: Görev 1-4 (20260819100000/110000/120000/130000) dalda.
--
-- Bu migration İKİ işi kapatır (kart §5 YAPMA-1: bunların DIŞINDA HİÇBİR SQL
-- nesnesine dokunulmadı — `set_consent`/`set_own_consent`/
-- `upsert_child_with_guardians`/`enroll_application`/`save_legal_text`/
-- `legal_texts`/`consents` şeması AYNEN kalır):
--
--   1. get_stale_consents yeniden tanımı (R7) — TABAN 20260819110000_g26_
--      riza_rpc.sql:810-856 BİREBİR; TEK değişiklik: `where` yüklemine
--      subject_type'a göre children/guardians `deleted_at is null` `exists`
--      süzgeci eklendi. Gerekçe: `set_consent` silinmiş özneye (child/
--      guardian) yazmayı REDDEDİYOR (20260819110000:154-157,169-174,
--      "bulunamadi") → eski-sürümlü bir rıza satırı silinmiş bir özneye
--      aitse YENİDEN ONAY ASLA VERİLEMEZ; satır bu çalışma listesinde
--      kalırsa temizlenemeyen ("kilitlenmiş") bir iş üretirdi. `not exists`/
--      `not in` KULLANILMADI (Aşama 7 NOT-IN-NULL fail-open tuzağı) — fail-
--      closed `exists` kalıbı: bilinmeyen/beklenmedik bir `subject_type`
--      gelirse (bugün yalnız 'child'/'guardian' var, CHECK ile garanti) o
--      satır iki `exists` dalından da geçemez, listeye GİRMEZ.
--      ⚠ RIZA SATIRININ KENDİSİ SİLİNMEZ/DEĞİŞTİRİLMEZ — yalnız bu ÇALIŞMA
--      LİSTESİNDEN düşer; hukuki kayıt (consents satırı) AYNEN korunur.
--
--   2. save_application yeni tanımı (§6 R10) — TABAN 20260819120000_g26_
--      basvuru_riza.sql:110-400 BİREBİR (ÜÇ KAPI, withdraw dalı,
--      kura_kilitli, period doğrulaması, lokasyon damgası — hiçbiri
--      değişmedi); TEK değişiklik: UPDATE dalındaki `consent_at` ifadesi.
--      ÖNCEKİ: her 'save' çağrısında (ilgisiz bir alan güncellense bile)
--      `consent_at = case when v_c_any then now() else null end` — rızanın
--      GERÇEK verildiği an her kaydetmede now()'a ÇEKİLİYORDU (Görev 3
--      incelemesi Önemli-2). YENİ: `consent_at` yalnız ÜÇ BAYRAK KÜMESİ
--      (kvkk/photo/health) ÖNCEKİ satırdakinden FARKLIYSA yenilenir, aksi
--      halde `v_application.consent_at` (mevcut satırdaki değer) KORUNUR.
--      `is distinct from` NULL-güvenli satır-karşılaştırmasıdır — `<>`
--      KULLANILMADI (NULL ile karşılaştırma sessizce UNKNOWN dönerdi).
--      CREATE dalı DEĞİŞMEDİ (yeni satırda karşılaştırılacak ESKİ bir
--      consent_at yok — `case when v_c_any then now() else null end` aynen
--      kalır).
--
-- GERİ ALMA (ters sırada):
--   get_stale_consents ÖNCEKİ tanımı: 20260819110000_g26_riza_rpc.sql:
--     810-856 — oradan `create or replace` ile geri yükle; grant'lar
--     20260819110000:867-870 (bu migration'da da AYNEN tekrarlanır,
--     `drop function` GEREKMEZ — imza değişmedi).
--   save_application ÖNCEKİ tanımı: 20260819120000_g26_basvuru_riza.sql:
--     110-400 — oradan `create or replace` ile geri yükle; grant'lar
--     20260819120000:402-403 (bu migration'da da AYNEN tekrarlanır).
--
-- NE YAPMADIĞI (bağlayıcı sınır — kart §5 AYNEN):
--   * `legal_texts` okuma için yeni RPC YAZILMADI — Görev 1'in org-kapsamlı
--     SELECT policy'si + `authenticated`'a `select` grant'ı (20260819100000:
--     109-110,153) zaten yeterli (istemci doğrudan PostgREST okur).
--   * `legal_texts` satırını UPDATE/DELETE eden bir yol AÇILMADI (immutable
--     kalır) · `consents` RLS'ine yazma policy'si EKLENMEDİ.
--   * Eski sürümlü rızalar OTOMATİK KAPATILMADI / toplu geçersiz SAYILMADI
--     (D3 — bilinçli fail-open; `get_stale_consents` yalnız bir ÇALIŞMA
--     LİSTESİDİR, kapı kilitlemez).
--   * `get_stale_consents`'e ad/soyad EKLENMEDİ (veri minimizasyonu AYNEN
--     korunur — Görev 2'nin kararı).
-- ════════════════════════════════════════════════════════════════════

-- ════════════════════════════════════════════════════════════════════
-- 1. get_stale_consents(p_organization_id uuid) — R7 (yalnız `where`
--    yüklemi değişti, gövdenin geri kalanı 20260819110000:810-852 BİREBİR).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.get_stale_consents(p_organization_id uuid)
returns table (
  consent_id uuid,
  subject_type text,
  subject_id uuid,
  consent_type text,
  text_version text,
  aktif_surum text,
  granted_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid := p_organization_id;
begin
  if v_org is null then
    raise exception 'gecersiz_girdi';
  end if;
  if not public.role_can(coalesce(public.current_role(v_org), ''), 'org.admin') then
    raise exception 'yetkisiz';
  end if;
  -- ÜÇ KAPI YOK — set_consent ile AYNI gerekçe (20260804110000:7-12).

  return query
  select c.id, c.subject_type, c.subject_id, c.consent_type, c.text_version,
         a.surum, c.granted_at
  from consents c
  left join lateral (
    select lt.surum from legal_texts lt
    where lt.organization_id = c.organization_id and lt.consent_type = c.consent_type
    order by lt.yayinlandi_at desc, lt.id desc
    limit 1
  ) a on true
  where c.organization_id = v_org
    and c.granted = true
    and c.revoked_at is null
    and a.surum is not null                       -- metin hiç yayımlanmadıysa "eski" denemez
    and c.text_version is distinct from a.surum
    -- G26 Bölüm 4 Görev 5 (R7) — silinmiş özne süzgeci. `set_consent`
    -- silinmiş bir child/guardian'a YENİDEN ONAY yazılmasına İZİN VERMEZ
    -- (bulunamadi) → satır burada kalırsa asla temizlenemeyen bir iş
    -- üretir. fail-closed `exists` (not exists/not in KULLANILMADI):
    -- bilinmeyen bir subject_type gelirse iki dalın hiçbiri geçmez, satır
    -- listeye GİRMEZ. ⚠ Rıza satırının KENDİSİ bu süzgeçle SİLİNMEZ/
    -- DEĞİŞTİRİLMEZ — yalnız bu çalışma listesinden düşer (hukuki kayıt
    -- consents tablosunda AYNEN durur).
    and (
      (c.subject_type = 'child'
        and exists (select 1 from children ch
                    where ch.id = c.subject_id and ch.organization_id = c.organization_id
                      and ch.deleted_at is null))
      or
      (c.subject_type = 'guardian'
        and exists (select 1 from guardians g
                    where g.id = c.subject_id and g.organization_id = c.organization_id
                      and g.deleted_at is null))
    )
  order by c.granted_at asc;
end;
$$;

-- Grant bloğu — 20260819110000:867-870 AYNEN tekrarlanır (imza değişmedi,
-- `create or replace` grant'ları düşürmez ama house-style açık yazımdır).
revoke execute on function public.get_stale_consents(uuid) from public;
revoke execute on function public.get_stale_consents(uuid) from anon;
revoke execute on function public.get_stale_consents(uuid) from authenticated;
grant  execute on function public.get_stale_consents(uuid) to authenticated;

-- ════════════════════════════════════════════════════════════════════
-- 2. save_application(p jsonb) — §6 R10 (yalnız UPDATE dalındaki
--    consent_at ifadesi değişti, gövdenin geri kalanı 20260819120000:
--    110-400 BİREBİR — CREATE dalı DAHİL).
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

  -- G26 Bölüm 4 Görev 3 (D6) — rıza alanları (yalnız 'save' dalında anlamlı).
  v_c_kvkk boolean;
  v_c_photo boolean;
  v_c_health boolean;
  v_c_channel text;
  v_c_any boolean;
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

  -- G20 Faz 3a — lokasyon damgası (OPSİYONEL, madde 1 ortak kalıbı AYNEN;
  -- yalnız 'save' dalında anlamlı — 'withdraw' erken döndüğü için buraya
  -- ulaşmaz).
  begin
    v_location_id := nullif(p->>'location_id', '')::uuid;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  if v_location_id is not null
     and v_location_id not in (select public.current_location_ids(v_org)) then
    raise exception 'yetkisiz';
  end if;

  -- G26 Bölüm 4 Görev 3 (D6) — rıza alanları (alan doğrulamalarının SONUNDA,
  -- yalnız 'save' dalında — 'withdraw' erken döndüğü için buraya ulaşmaz).
  -- `::boolean` cast'i bozuk girdide ham 22P02 fırlatır → dosyanın mevcut
  -- begin/exception sarma kalıbı İÇİNE alınır (v_application_id ayrıştırması
  -- AYNEN). consentAt İSTEMCİDEN GELMEZ — burada hiç okunmaz, aşağıda sunucu
  -- damgalar (kayıt tarihi DEĞİL, "bu kaydetmede rıza var mıydı" anıdır).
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

  if v_is_create then
    -- Karar (yorumda): CREATE'te consent_at HER ZAMAN bu anın (now()) damgası
    -- — yeni satırda karşılaştırılacak ÖNCEKİ bir consent_at yok. Audit
    -- diff'ine rıza alanı EKLENMEZ (kart kararı) — gerçek rıza denetim izi
    -- enroll_application'daki consent.granted'dır.
    insert into applications (
      organization_id, period, child_first_name, child_last_name, birth_date, gender,
      guardian_name, guardian_phone, guardian_email, priority_flags, note, status, location_id,
      consent_kvkk_aydinlatma, consent_photo, consent_health_data, consent_channel, consent_at
    ) values (
      v_org, v_period, v_first, v_last, v_birth_date, v_gender,
      v_guardian_name, v_guardian_phone, v_guardian_email, v_priority_flags, v_note, 'pending', v_location_id,
      v_c_kvkk, v_c_photo, v_c_health, v_c_channel, case when v_c_any then now() else null end
    )
    returning id into v_application_id;

    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
    values (v_org, auth.uid(), 'application.created', 'application', v_application_id,
            jsonb_build_object('child_first_name', v_first, 'child_last_name', v_last, 'period', v_period));
  else
    -- G26 Bölüm 4 Görev 5 (§6, Fable R10 onayı — Görev 3 incelemesi
    -- Önemli-2 düzeltmesi): consent_at ARTIK ilgisiz her kaydetmede now()'a
    -- ÇEKİLMEZ. `is distinct from` NULL-güvenli satır-karşılaştırmasıdır
    -- (üç bayrak birlikte, tek tek DEĞİL) — `<>` KULLANILMADI.
    --   * v_c_any=false (üç kutu da boş) → consent_at null (tutarlılık,
    --     ÖNCEKİ davranış AYNEN korunur).
    --   * bayrak KÜMESİ (kvkk,photo,health) v_application'daki ESKİ
    --     kümeden FARKLIYSA → consent_at = now() (rıza durumu GERÇEKTEN
    --     değişti, yeni bir "rıza anı" damgalanır).
    --   * bayrak kümesi AYNIYSA (ilgisiz bir alan — ör. not/telefon —
    --     güncellendi) → consent_at = v_application.consent_at (mevcut
    --     satırdaki değer KORUNUR, rızanın GERÇEK verildiği an kaybolmaz).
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
      end
    where id = v_application_id;

    insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
    values (v_org, auth.uid(), 'application.updated', 'application', v_application_id,
            jsonb_build_object('child_first_name', v_first, 'child_last_name', v_last));
  end if;

  return v_application_id;
end;
$$;

-- Grant bloğu — 20260819120000:402-403 AYNEN tekrarlanır.
revoke execute on function public.save_application(jsonb) from public;
grant execute on function public.save_application(jsonb) to authenticated, service_role;
