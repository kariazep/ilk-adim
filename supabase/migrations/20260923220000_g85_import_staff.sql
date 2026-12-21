-- G85 Dalga B — personel toplu içe aktarma: public.import_staff(jsonb).
-- Plan: docs/superpowers/plans/2026-09-22-g85-ice-aktarma-genisletme.md
-- '## Dalga B — Personel içe aktarma'. Kalıp: 20260917100000_g64_import_
-- children.sql (kapı sırası, satır döngüsü/ordinality, hepsi-ya-hiç,
-- TEK özet denetim kaydı).
--
-- GERİ ALMA (rollback):
--   drop function if exists public.import_staff(jsonb);
--   -- admin_audit_actions() 31→30 anahtara geri almak için: aşağıdaki
--   -- `create or replace function public.admin_audit_actions()` gövdesini
--   -- 20260923200000_g83_eposta_kuyrugu.sql:143-191'deki (30 anahtarlı,
--   -- 'trial_email.retried' ile biten) tanımla AYNEN `create or replace`
--   -- ile yeniden çalıştırarak değiştirin.
--
-- Tek transaction'lı toplu yazma (hepsi-ya-hiç): `dry_run=true` (varsayılan)
-- HİÇBİR ŞEY yazmaz (önizleme). Personel başına yazma mevcut
-- `public.save_staff_member(org, null, profil)` İLE İÇERİDEN yapılır — girdi
-- kapıları/audit `staff.saved` kaydı o fonksiyonda yaşar, BURADA YENİDEN
-- YAZILMAZ; import_staff yalnız TEK özet 'staff_member.imported' kaydı
-- bırakır (diff yalnız sayılar — ad/telefon/e-posta YOK, veri minimizasyonu).
--
-- DOĞRULANMIŞ KEŞİF (Opus, kanıt aşağıda) — save_staff_member personel
-- limitini UYGULAMAZ: 20260827150000_g34_kopru_accounting.sql:21-187 gövdesi
-- (SON tanım) "ÜÇ KAPI" olarak rol + abonelik-varlığı + girdi doğrular, ama
-- `max_staff` sayımı YAPMAZ — o sayım YALNIZ `create_staff_invitation`
-- içinde yaşar (20260730150000_staff_invitation_abonelik.sql:54-76, davet
-- akışı). Bu yüzden `personel_limiti` kapısı import_staff'ın KENDİ
-- sorumluluğudur; save_staff_member'ı İÇERİDEN çağırdığımızda ÇİFT SAYMA
-- RİSKİ YOKTUR (save_staff_member zaten limit kontrolü yapmıyor).
--
-- Fail-closed: coalesce(current_role) (Aşama 7 dersi); `not in (select` YOK;
-- rol/vardiya SABİT case ile katalogla eşlenir (bilinmeyen değer → satır
-- 'hata'); telefon/e-posta biçimi save_staff_member'ın KENDİ regex'lerini
-- (fail-closed olarak) YALNIZ RAKAM/lower normalize ederek KARŞILAR — ham
-- 22P02/22007 sızdırmaz (regex ön kontrolü, cast YOK).

create function public.import_staff(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid := nullif(p->>'organization_id', '')::uuid;
  v_dry boolean := coalesce((p->>'dry_run')::boolean, true);
  v_rows jsonb := p->'rows';
  v_n int;
  v_row jsonb;
  v_idx int;
  v_ad text; v_ad_norm text;
  v_rol_raw text; v_rol text;
  v_vardiya_raw text; v_vardiya text;
  v_telefon text; v_eposta text;
  v_durum text; v_kod text;
  v_ad_norm_arr text[] := '{}';
  v_ad_arr text[] := '{}';
  v_telefon_arr text[] := '{}';
  v_eposta_arr text[] := '{}';
  v_rol_arr text[] := '{}';
  v_vardiya_arr text[] := '{}';
  v_durum_arr text[] := '{}';
  v_sonuc jsonb[] := '{}';
  v_yeni int := 0; v_atlanan int := 0; v_hatali int := 0; v_eklenen int := 0;
  v_limit int; v_aktif int; v_kalan int;
begin
  -- Kapı 1: girdi (organization_id).
  if v_org is null then raise exception 'gecersiz_girdi'; end if;

  -- Kapı 2: yetki (yalnız owner/admin — save_staff_member'ın ÜÇ KAPI 1'i
  -- İLE AYNI 'staff.manage' izni).
  if not public.role_can(coalesce(public.current_role(v_org), ''), 'staff.manage') then
    raise exception 'yetkisiz';
  end if;

  -- Kapı 3: abonelik varlığı (create_staff_invitation'ın ÜÇ KAPI 2'si İLE
  -- AYNI fail-closed EXISTS deseni; kota sayımı AŞAĞIDA ayrıca yapılır).
  if not exists (
    select 1 from subscriptions s
    where s.organization_id = v_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- Kapı 4: şekil/tavan.
  if v_rows is null or jsonb_typeof(v_rows) <> 'array' then raise exception 'gecersiz_girdi'; end if;
  v_n := jsonb_array_length(v_rows);
  if v_n < 1 or v_n > 500 then raise exception 'gecersiz_girdi'; end if;

  -- ── Satır çözümleri (yazma YOK) ─────────────────────────────────────
  for v_row, v_idx in select value, ordinality from jsonb_array_elements(v_rows) with ordinality loop
    -- Kapı 5: her satır jsonb 'object' olmalı (import_children'ın (a)
    -- bloğundaki AYNI coalesce/typeof deseni — fail-closed).
    if coalesce(jsonb_typeof(v_row), '') <> 'object' then
      raise exception 'gecersiz_girdi';
    end if;

    v_durum := 'yeni'; v_kod := null;

    -- (a) ad.
    v_ad := regexp_replace(trim(coalesce(v_row->>'ad', '')), '\s+', ' ', 'g');
    if v_ad = '' or length(v_ad) > 120 then
      v_durum := 'hata'; v_kod := 'ad_bos';
    end if;
    v_ad_norm := lower(v_ad);

    -- (b) rol — SABİT case ile slug'a çevrilir: slug'lar + Türkçe etiketler
    -- (küçük hâl) + ASCII sade karşılıklar (@shared/staff-members
    -- STAFF_MEMBER_ROLE_SLUGS/etiketleri İLE AYNI altı rol).
    v_rol_raw := lower(trim(coalesce(v_row->>'rol', '')));
    v_rol := case
      when v_rol_raw in ('ogretmen', 'öğretmen') then 'ogretmen'
      when v_rol_raw in ('yardimci', 'yardımcı personel', 'yardimci personel') then 'yardimci'
      when v_rol_raw in ('asci', 'aşçı') then 'asci'
      when v_rol_raw = 'temizlik' then 'temizlik'
      when v_rol_raw = 'servis' then 'servis'
      when v_rol_raw = 'idari' then 'idari'
      else null
    end;
    if v_durum <> 'hata' and v_rol is null then
      v_durum := 'hata'; v_kod := 'gecersiz_rol';
    end if;

    -- (c) vardiya — boş/eksik → 'sabah'; aksi hâlde slug/etiket eşlemesi.
    v_vardiya_raw := lower(trim(coalesce(v_row->>'vardiya', '')));
    if v_vardiya_raw = '' then
      v_vardiya := 'sabah';
    else
      v_vardiya := case
        when v_vardiya_raw = 'sabah' then 'sabah'
        when v_vardiya_raw in ('ogle', 'öğle') then 'ogle'
        when v_vardiya_raw in ('tam-gun', 'tam gun', 'tam gün') then 'tam-gun'
        when v_vardiya_raw in ('kapali', 'kapalı') then 'kapali'
        else null
      end;
    end if;
    if v_durum <> 'hata' and v_vardiya is null then
      v_durum := 'hata'; v_kod := 'gecersiz_vardiya';
    end if;

    -- (d) telefon — yalnız rakam normalize (save_staff_member'ın
    -- `^\+?[0-9 ]{10,17}$` regex'i yalnız-rakam dizeyi KABUL EDER).
    v_telefon := regexp_replace(coalesce(v_row->>'telefon', ''), '\D', '', 'g');
    if v_durum <> 'hata' and v_telefon <> '' and (length(v_telefon) < 10 or length(v_telefon) > 17) then
      v_durum := 'hata'; v_kod := 'gecersiz_telefon';
    end if;

    -- (e) eposta — save_staff_member'ın KENDİ regex'i İLE AYNI.
    v_eposta := lower(trim(coalesce(v_row->>'eposta', '')));
    if v_durum <> 'hata' and v_eposta <> '' and v_eposta !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
      v_durum := 'hata'; v_kod := 'gecersiz_eposta';
    end if;

    -- (f) zaten kayıtlı — mevcut staff_members'ın TAMAMI (active true VE
    -- false) taranır: normalize ad EŞİT VE (normalize telefon [son 10
    -- rakam, her iki taraf da boş değil] YA DA lower e-posta [her iki
    -- taraf da boş değil] eşit).
    if v_durum <> 'hata' and exists (
      select 1 from staff_members sm
      where sm.organization_id = v_org
        and lower(regexp_replace(trim(sm.name), '\s+', ' ', 'g')) = v_ad_norm
        and (
          (v_telefon <> '' and coalesce(sm.phone, '') <> ''
             and right(regexp_replace(sm.phone, '\D', '', 'g'), 10) = right(v_telefon, 10))
          or (v_eposta <> '' and coalesce(sm.email, '') <> '' and lower(sm.email) = v_eposta)
        )
    ) then
      v_durum := 'zaten_kayitli';
    end if;

    if v_durum = 'yeni' then v_yeni := v_yeni + 1;
    elsif v_durum = 'zaten_kayitli' then v_atlanan := v_atlanan + 1;
    else v_hatali := v_hatali + 1;
    end if;

    v_ad_arr := v_ad_arr || v_ad;
    v_ad_norm_arr := v_ad_norm_arr || v_ad_norm;
    v_telefon_arr := v_telefon_arr || v_telefon;
    v_eposta_arr := v_eposta_arr || v_eposta;
    v_rol_arr := v_rol_arr || v_rol;
    v_vardiya_arr := v_vardiya_arr || v_vardiya;
    v_durum_arr := v_durum_arr || v_durum;
    v_sonuc := v_sonuc || jsonb_strip_nulls(jsonb_build_object('satir', v_idx, 'durum', v_durum, 'kod', v_kod));
  end loop;

  -- Kapı 6: dosya-içi mükerrer — iki FARKLI satırda aynı normalize ad VE
  -- (aynı normalize telefon YA DA aynı lower e-posta). Bütün çağrıyı
  -- düşürür (dry_run dahil) — hepsi-ya-hiç'in erken hâli.
  for v_idx in 1..v_n loop
    if exists (
      select 1 from generate_series(1, v_n) as g(j)
      where g.j <> v_idx
        and v_ad_norm_arr[g.j] = v_ad_norm_arr[v_idx]
        and (
          (v_telefon_arr[v_idx] <> '' and v_telefon_arr[g.j] <> '' and v_telefon_arr[g.j] = v_telefon_arr[v_idx])
          or (v_eposta_arr[v_idx] <> '' and v_eposta_arr[g.j] <> '' and v_eposta_arr[g.j] = v_eposta_arr[v_idx])
        )
    ) then
      raise exception 'gecersiz_girdi';
    end if;
  end loop;

  -- ── Kota (FOUND ile fail-closed; create_staff_invitation'ın 20260730150000:
  -- 54-62 kalıbı AYNEN) ────────────────────────────────────────────────
  select pl.max_staff into v_limit
  from subscriptions s join plans pl on pl.code = s.plan_code
  where s.organization_id = v_org and s.status in ('active', 'trialing')
  limit 1;
  if not found then raise exception 'abonelik_yok'; end if;
  select count(*) into v_aktif from staff_members where organization_id = v_org and active;
  v_kalan := case when v_limit is null then null else greatest(v_limit - v_aktif, 0) end;

  if v_dry then
    return jsonb_build_object(
      'dry_run', true, 'yeni', v_yeni, 'atlanan', v_atlanan, 'hatali', v_hatali,
      'kota', jsonb_build_object('kalan', v_kalan),
      'satirlar', to_jsonb(v_sonuc));
  end if;

  -- ── Yazma (hepsi ya hiç) ───────────────────────────────────────────
  if v_hatali > 0 or v_yeni = 0 then raise exception 'gecersiz_girdi'; end if;
  if v_limit is not null and (v_aktif + v_yeni) > v_limit then raise exception 'personel_limiti'; end if;

  for v_idx in 1..v_n loop
    if v_durum_arr[v_idx] <> 'yeni' then continue; end if;
    -- userId BOŞ DİZE gönderilir: save_staff_member `nullif(trim(coalesce(
    -- p_profile->>'userId', '')), '')` uygular (20260827150000_g34_kopru_
    -- accounting.sql:39) — boş dize de null jsonb değeri de AYNI sonucu
    -- (v_user_id := null) üretir; içe aktarılan personel bir kullanıcı
    -- hesabına köprülenmez (kullanıcı hesabı köprüsü AYRI bir akıştır).
    perform public.save_staff_member(v_org, null, jsonb_build_object(
      'name', v_ad_arr[v_idx],
      'role', v_rol_arr[v_idx],
      'phone', v_telefon_arr[v_idx],
      'email', v_eposta_arr[v_idx],
      'defaultShift', v_vardiya_arr[v_idx],
      'weeklyShifts', '{}'::jsonb,
      'userId', '',
      'active', true));
    v_eklenen := v_eklenen + 1;
  end loop;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'staff_member.imported', 'organization', v_org,
          jsonb_build_object('eklenen', v_eklenen, 'atlanan', v_atlanan, 'satir', v_n));

  return jsonb_build_object('dry_run', false, 'eklenen', v_eklenen, 'atlanan', v_atlanan);
end;
$$;

-- G40 üçlü revoke + grant (teknik-mimari §4.6; 95_g40_grant_paritesi.sql ölçer).
revoke execute on function public.import_staff(jsonb) from public;
revoke execute on function public.import_staff(jsonb) from anon;
revoke execute on function public.import_staff(jsonb) from authenticated;
grant  execute on function public.import_staff(jsonb) to authenticated, service_role;

-- ════════════════════════════════════════════════════════════════════
-- admin_audit_actions() — create or replace, 30 → 31 anahtar
-- ('staff_member.imported' sona eklendi). Taban 20260923200000_g83_eposta_
-- kuyrugu.sql:143-191'in BİREBİR kopyası. `set search_path` YAZILMAZ,
-- IMMUTABLE KORUNUR (91_g39 assert #8/#9 provolatile='i' + proconfig null
-- ölçer).
--
-- GEREKÇE (bu anahtar neden platform izin listesine EKLENDİ): import_staff
-- okul-içi bir eylemdir; emsali `child.imported` (G64) platform izin
-- listesine EKLENMEMİŞTİ (91_g39 assert #7 'child.created izin listesinde
-- DEGIL' sınırının komşusu — kiracı-içi eylemler platform paneline normalde
-- SIZMAZ). Burada görev kartı gereği BİLİNÇLİ olarak eklenir: platform
-- operatörünün /admin/audit süzgecinde okul-içi toplu personel içe
-- aktarmalarını da görebilmesi istendi (child.imported'ın aksine).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.admin_audit_actions()
returns text[]
language sql
immutable
as $$
  select array[
    'subscription.extended',
    'subscription.plan_changed',
    'subscription.upgrade_requested',
    'org.suspended',
    'org.reactivated',
    'feature.override_changed',
    'subscription_request.created',
    'subscription_request.resolved',
    'support_ticket.opened',
    'support_ticket.replied',
    'support_ticket.closed',
    'support_ticket.priority_changed',
    'support_ticket.attachment_uploaded',
    'support.session_started',
    'support.session_ended',
    'support.write_approved',
    'support.write_rejected',
    'plan.catalog_updated',
    'member.2fa_recovery_used',
    'invitation.platform_resent',
    'security.password_reset_requested',
    'platform.announcement_published',
    'platform.announcement_unpublished',
    'platform.export',
    'plan.created',
    'plan.activated',
    'plan.deactivated',
    'org.created',
    'plan.deleted',
    'trial_email.retried',
    'staff_member.imported'
  ]::text[];
$$;

revoke all on function public.admin_audit_actions() from public, anon, authenticated;
grant execute on function public.admin_audit_actions() to authenticated;
