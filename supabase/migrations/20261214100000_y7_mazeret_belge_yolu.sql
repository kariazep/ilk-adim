-- 20261214100000_y7_mazeret_belge_yolu.sql — Y7-5: mazeret kaydındaki kullanılmayan belge yolu kalkar
--
-- ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- GERİ ALMA (rollback) — önce altı parametreli işlev düşer, sonra kolon ve yedi parametreli işlev geri gelir.
-- Kolon verisi geri gelmez (koşu başında yerel katalogda 1 satırın hiçbirinde belge yolu dolu değildi).
--    drop function public.create_absence_notice(uuid, uuid, date, date, text, text);
--    alter table public.absence_notices add column document_path text;
--    Ardından 20261208100000_y5_veli_tarafi.sql içindeki create_absence_notice tanım bloğu
--    (`CREATE OR REPLACE FUNCTION public.create_absence_notice(p_org uuid, … p_document_path text DEFAULT NULL::text)`)
--    koşulur ve haklar yeniden yazılır:
--    revoke all on function public.create_absence_notice(uuid, uuid, date, date, text, text, text) from public, anon, authenticated;
--    grant execute on function public.create_absence_notice(uuid, uuid, date, date, text, text, text) to authenticated, service_role;
-- ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
--
-- Amaç: mazeret belgesi yolu Y5'ten beri kullanılmıyor (veli tarafı kalktı; işlev dolu yolu `gecersiz_girdi` ile
-- reddediyordu). Y7-5 kartı G7: yedi parametreli imza düşer, altı parametreli imza yaratılır; kolon düşer.
-- G8: manage-child-documents programının absence-notice dalı bu koşuda değişmez (kolon kalkınca o klasöre yol yazan
-- kayıt kalmaz).
-- YÖNTEM: gövde koşu başındaki yerel katalogdan (pg_get_functiondef, taban HEAD baacd22f) alındı; YALNIZ üç fark var:
-- (1) p_document_path parametresi, (2) onu sınayan `if` bloğu, (3) insert'teki document_path kolonu ve değeri çıktı.
-- Dönüş tipi, dil, SECURITY DEFINER, search_path ve hata adları aynıdır. Haklar katalogdaki bugünkü kümeyle aynıdır
-- (EXECUTE: authenticated, service_role; sahip postgres). Kolonu anan politika, görünüm ve tetikleyici yoktur.

drop function public.create_absence_notice(uuid, uuid, date, date, text, text, text);

create function public.create_absence_notice(p_org uuid, p_child uuid, p_from date, p_to date, p_reason text, p_description text)
 returns uuid
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_description text := trim(coalesce(p_description, ''));
  v_notice_id uuid;
begin
  -- ÜÇ KAPI 1: Rol. Y4-3 F1: `org.admin` sahibi (owner / admin) kayıt açar;
  -- kayıt aşağıda AYNI işlemde onaylanır. Y5-2: başka hiçbir rol bu kapıdan
  -- geçemez.
  if not public.role_can(v_role, 'org.admin') then
    raise exception 'yetkisiz';
  end if;

  -- ÜÇ KAPI 3: Girdi — mazeretBildirSchema (@shared/absence) sınırlarının SQL
  -- seviyesi aynası: aralık ≤30 gün ((p_to - p_from) integer gün farkı ≤29,
  -- yani en fazla 30 takvim günü dahil), geçmişe ≤30 gün, description ≤1000,
  -- reason_type 4-slug'dan biri.
  if p_from is null or p_to is null or p_to < p_from then
    raise exception 'gecersiz_girdi';
  end if;
  if (p_to - p_from) > 29 then
    raise exception 'gecersiz_girdi';
  end if;
  -- v1.1 G4 — İstanbul gün-sınırı (D3-G19 takip): current_date UTC'dir,
  -- TR 00:00-03:00 penceresinde bir gün geride kalır. Yerleşik kalıp
  -- (payments_overdue/consents/kura emsalleri) AYNEN:
  if p_from < (now() at time zone 'Europe/Istanbul')::date - 30 then
    raise exception 'gecersiz_girdi';
  end if;
  if p_reason is null or p_reason not in ('hastalik', 'aile', 'seyahat', 'diger') then
    raise exception 'gecersiz_girdi';
  end if;
  if length(v_description) > 1000 then
    raise exception 'gecersiz_girdi';
  end if;

  -- Guard: çocuk org'a ait + silinmemiş (send_message/save_health_profile'daki
  -- org-korelasyon deseni AYNEN).
  if not exists (
    select 1 from children where id = p_child and organization_id = p_org and deleted_at is null
  ) then
    raise exception 'yetkisiz';
  end if;

  -- Kampüs kapısı (set_consent child dalındaki lokasyon kapısıyla aynı kalıp).
  if not exists (
    select 1 from children where id = p_child and organization_id = p_org
      and location_id in (select public.current_location_ids(p_org))
  ) then
    raise exception 'yetkisiz';
  end if;

  insert into absence_notices (
    organization_id, child_id, date_from, date_to, reason_type, description,
    status, requested_by
  ) values (
    p_org, p_child, p_from, p_to, p_reason, v_description,
    'pending', auth.uid()
  )
  returning id into v_notice_id;

  -- Audit: veri-minimizasyonu (health_profile.updated/medication.given İLE
  -- AYNI ilke) — description (veli beyanı, serbest metin) audit_log'a
  -- YAZILMAZ; yalnız kategori/tarih metadata'sı.
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'absence_notice.created', 'absence_notice', v_notice_id,
          jsonb_build_object('child_id', p_child, 'reason_type', p_reason,
                              'date_from', p_from, 'date_to', p_to));

  -- Y4-3 F1: yönetici kaydı tek adımda onaylı — AYNI işlemde resolve (durum
  -- approved, yoklama excused, present gün değişmez). Sınıfsız çocukta
  -- 'sube_atanmadi' yukarı fırlar ve yukarıdaki satırlar geri alınır.
  perform public.resolve_absence_notice(p_org, v_notice_id, true, null);

  return v_notice_id;
end;
$function$;

revoke all on function public.create_absence_notice(uuid, uuid, date, date, text, text) from public, anon, authenticated;
grant execute on function public.create_absence_notice(uuid, uuid, date, date, text, text) to authenticated, service_role;

alter table public.absence_notices drop column document_path;
