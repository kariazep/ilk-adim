-- G34 (F2, kullanıcı kararı 2026-08-24) — log_communication ÜÇ KAPI 1
-- genişler: org.staff VEYA reminders.use. Muhasebe (accounting) rolü
-- /reminders/manual ekranında ürettiği hatırlatmanın iletişim kaydını
-- (communication_logs) YAZABİLMELİ — K-B1 record_payment emsali
-- (20260825130000:475). communication_logs SELECT'i zaten reminders.use ile
-- açıktı (20260812110000_g20_lokasyon_rls.sql:379) — bu değişiklikle
-- okuma/yazma simetrisi kurulur. Kaynak gövde (imza+diğer üç kapı+audit)
-- AYNEN kopyalandı: 20260812120000_g20_lokasyon_rpc_damga.sql:1293-1369.
-- İmza DEĞİŞMEZ (7 parametreli, create or replace yeterli — DROP YOK).
--
-- GERİ ALMA: önceki gövdeyi 20260812120000_g20_lokasyon_rpc_damga.sql:
-- 1293-1369'dan geri kopyala (kapı yalnız org.staff):
--   if not public.role_can(v_role, 'org.staff') then
--     raise exception 'yetkisiz';
--   end if;

create or replace function public.log_communication(
  p_org uuid,
  p_type text,
  p_action text,
  p_title text,
  p_target text,
  p_count int,
  p_location uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_title text := trim(coalesce(p_title, ''));
  v_target text := trim(coalesce(p_target, ''));
  v_log_id uuid;
begin
  -- ÜÇ KAPI 1: Rol — G34 (F2): org.staff VEYA reminders.use. Muhasebe
  -- /reminders/manual'da ürettiği hatırlatmanın iletişim kaydını YAZABİLMELİ
  -- (K-B1 record_payment emsali); communication_logs SELECT'i zaten
  -- reminders.use ile açıktı (20260812110000:379) — okuma/yazma simetrisi kurulur.
  if not ( public.role_can(v_role, 'org.staff')
        or public.role_can(v_role, 'reminders.use') ) then
    raise exception 'yetkisiz';
  end if;

  -- ÜÇ KAPI 2: Abonelik — save_expense/send_message'daki abonelik_yok
  -- bloğunun BİREBİR aynısı.
  if not exists (
    select 1 from subscriptions s
    where s.organization_id = p_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- ÜÇ KAPI 3: Girdi — log_type/action sabit listeler (tablo CHECK'i YEDEK
  -- savunma hattı, save_expense kategori kalıbı AYNEN), title/target
  -- uzunluk-boşluk, count negatif OLAMAZ.
  if p_type is null or p_type not in ('tebligat', 'hatirlatma', 'resmi_yazi') then
    raise exception 'gecersiz_girdi';
  end if;
  if p_action is null or p_action not in ('uretildi', 'kopyalandi', 'yazdirildi') then
    raise exception 'gecersiz_girdi';
  end if;
  if v_title = '' or length(v_title) > 200 then
    raise exception 'gecersiz_girdi';
  end if;
  if v_target = '' or length(v_target) > 200 then
    raise exception 'gecersiz_girdi';
  end if;
  if p_count is null or p_count < 0 then
    raise exception 'gecersiz_girdi';
  end if;

  -- G20 Faz 3a — lokasyon damgası (OPSİYONEL, madde 1 ortak kalıbı AYNEN).
  -- `p_location` zaten uuid tipli parametre — metin ayrıştırma gerekmez.
  if p_location is not null
     and p_location not in (select public.current_location_ids(p_org)) then
    raise exception 'yetkisiz';
  end if;

  insert into communication_logs (organization_id, log_type, action, title, target_summary, recipient_count, created_by, location_id)
  values (p_org, p_type, p_action, v_title, v_target, p_count, auth.uid(), p_location)
  returning id into v_log_id;

  -- Audit: diff yalnız log_type+action (TASARIM KARARI 5'in devamı — title/
  -- target_summary/recipient_count audit_log'a YAZILMAZ, health_profile.
  -- updated/contact.requested İLE AYNI veri-minimizasyonu ilkesi; brief AYNEN
  -- "diff: log_type+action — minimal").
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'communication.logged', 'communication_log', v_log_id,
          jsonb_build_object('log_type', p_type, 'action', p_action));

  return v_log_id;
end;
$$;
