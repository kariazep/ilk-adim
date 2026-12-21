-- v1.1 sertleştirme paketi Görev 11 — /health listesinin ÜÇ paralel isteğini
-- (children + child_health_profiles + get_org_health_consent_status) TEK
-- get_org_health_roster(p_org) SECURITY DEFINER RPC'sine indirir. Kaynak:
-- .superpowers/sdd/2026-08-06-v1-1-sertlestirme-paketi/task-11-brief.md
-- (Adım 1 sorgu bloğu AYNEN) + emsal: 20260805180000_saglik_liste_rpc.sql
-- (rol-kapısı + rıza EXISTS ifadesi HARF-HARF taşındı).
--
-- Rol kapısı get_org_health_consent_status İLE AYNI (owner/admin org-tümü,
-- teacher yalnız current_teacher_child_ids()); `class_name`/`class_color`/
-- `class_shift` LEFT JOIN classes'tan (children.class_id nullable — sınıfsız
-- öğrenci de listede kalır, sınıf alanları null döner); profil alanları
-- LEFT JOIN child_health_profiles'tan (profil hiç oluşturulmamışsa null).
-- `status in ('active','on_leave')` daraltması eskiden İSTEMCİDE
-- (health/api.ts HEALTH_ROSTER_STATUSES) uygulanıyordu — attendance/api.ts:
-- fetchDailySheet emsaliyle AYNI "aktif roster" kararı, şimdi RPC'ye taşındı.
--
-- Salt-okuma (get_org_health_consent_status İLE AYNI emsal): ÜÇ KAPI/abonelik
-- kapısı YOK — bir listeleme sorgusu, kota tüketmez, audit YAZILMAZ.
--
-- DROP KARARI: `grep -rn get_org_health_consent_status apps/web/src supabase/
-- functions` → yalnız apps/web/src/features/health/api.ts:240 gerçek bir
-- `.rpc('get_org_health_consent_status', ...)` çağrısı taşıyor (diğer iki
-- apps/web/src eşleşmesi — saglik-kayit-section.tsx/ilac-sekmesi.tsx — YALNIZ
-- YORUM METNİ, çağrı DEĞİL). Bu görevde o TEK tüketici get_org_health_roster'a
-- taşındığından fonksiyon prod'a hiç çıkmamış temiz bir yüzey olarak DROP
-- edilir (aşağıda).

create or replace function public.get_org_health_roster(p_org uuid)
returns table (
  child_id uuid,
  first_name text,
  last_name text,
  class_id uuid,
  class_name text,
  class_color text,
  class_shift text,
  blood_type text,
  allergies text[],
  allergy_notes text,
  illnesses text[],
  diet_notes text,
  medication_notes text,
  emergency_notes text,
  special_condition text,
  riza_var boolean
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
begin
  -- Kapı: get_org_health_consent_status İLE AYNI üçlü (owner/admin/teacher —
  -- teacher aşağıda kendi sınıfına daraltılır).
  if v_role not in ('owner', 'admin', 'teacher') then
    raise exception 'yetkisiz';
  end if;

  return query
  select c.id, c.first_name, c.last_name, c.class_id,
         cl.name, cl.color, cl.shift,
         p.blood_type, p.allergies, p.allergy_notes, p.illnesses, p.diet_notes,
         p.medication_notes, p.emergency_notes, p.special_condition,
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
  left join classes cl on cl.id = c.class_id and cl.deleted_at is null
  left join child_health_profiles p on p.child_id = c.id
  where c.organization_id = p_org
    and c.deleted_at is null
    and c.status in ('active', 'on_leave')
    and (v_role in ('owner', 'admin') or c.id in (select public.current_teacher_child_ids()))
  order by c.first_name, c.last_name;
end;
$$;

revoke execute on function public.get_org_health_roster(uuid) from public;
grant execute on function public.get_org_health_roster(uuid) to authenticated, service_role;

-- Eski üç-istekli mimarinin üçüncü bacağı — TEK tüketicisi (health/api.ts)
-- yukarıdaki get_org_health_roster'a taşındı, prod'a hiç çıkmadı (temiz yüzey).
drop function public.get_org_health_consent_status(uuid);
