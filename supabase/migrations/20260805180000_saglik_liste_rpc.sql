-- Dalga 3 (sağlık & kayıt) Görev 4 — /health listesi: get_org_health_
-- consent_status(p_org) SECURITY DEFINER RPC'si. Kaynak: .superpowers/sdd/
-- 2026-08-05-dalga-3-saglik-kayit/gorev-4-brief.md ("Rıza durumu ... aynı
-- kalıbı liste için toplu sorguya uyarla").
--
-- SAPMA (rapora taşınacak — "kaynak sayımı spec'i yener" ilkesi AYNEN):
-- brief'in önerdiği "health-card.tsx'teki consents okuma kalıbını
-- (fetchChildConsents — doğrudan `consents` tablosu SELECT'i) toplu sorguya
-- uyarla" talimatı BİREBİR uygulanamadı. Gerekçe: consents_select RLS'i
-- (20260804110000_consents.sql §2) YALNIZ owner/admin'e açıktır — teacher
-- (health.manage'in save_health_profile'ın da yazma izni verdiği ÜÇÜNCÜ
-- rolü) `consents` tablosunu client'tan DOĞRUDAN HİÇ okuyamaz (RLS 0 satır
-- döner, hata FIRLATMAZ). Brief'in kalıbı birebir uygulansaydı öğretmen
-- /health'i açtığında TÜM satırlar (gerçek rıza var olsa bile) "Rıza yok"
-- görünürdü — sessiz/yanlış bir PHI göstergesi. Bunun yerine get_child_
-- health_summary (G2) İLE AYNI SECURITY DEFINER rol-kapısını (owner/admin/
-- teacher-of-child) kullanan BU toplu RPC eklendi: TEK round-trip'te
-- çağıranın GÖREBİLECEĞİ tüm öğrenciler için (child_id, riza_var) döner.
-- `consents` tablosunun temel RLS'i (owner/admin-only, KVKK ekranının
-- ihtiyacı) DEĞİŞTİRİLMEDİ/genişletilmedi — bu fonksiyon SECURITY DEFINER
-- olarak onu içeriden okur, client'a yeni bir okuma yolu AÇMAZ.
--
-- Salt-okuma (get_child_health_summary İLE AYNI emsal): ÜÇ KAPI/abonelik
-- kapısı YOK — bir görüntüleme sorgusu, kota tüketmez, audit YAZILMAZ.

create or replace function public.get_org_health_consent_status(p_org uuid)
returns table (child_id uuid, riza_var boolean)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
begin
  -- Kapı: yalnız owner/admin (org geneli) veya teacher (aşağıda kendi
  -- sınıfına daraltılır) — save_health_profile'ın rol kapısıyla AYNI üçlü.
  if v_role not in ('owner', 'admin', 'teacher') then
    raise exception 'yetkisiz';
  end if;

  return query
  select
    c.id,
    exists (
      select 1 from consents co
      where co.organization_id = p_org
        and co.subject_type = 'child'
        and co.subject_id = c.id
        and co.consent_type = 'health_data'
        and co.granted
        and co.revoked_at is null
    )
  from children c
  where c.organization_id = p_org
    and c.deleted_at is null
    and (
      v_role in ('owner', 'admin')
      or c.id in (select public.current_teacher_child_ids())
    );
end;
$$;

revoke execute on function public.get_org_health_consent_status(uuid) from public;
grant execute on function public.get_org_health_consent_status(uuid) to authenticated, service_role;
