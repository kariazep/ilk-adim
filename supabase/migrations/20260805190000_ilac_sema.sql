-- Dalga 3 (sağlık & kayıt) Görev 5 — medication_logs DEĞİŞMEZ ilaç kaydı +
-- log_medication rıza-kapılı RPC. Kaynak: .superpowers/sdd/2026-08-05-dalga-3-
-- saglik-kayit/gorev-5-brief.md (Görev 5 Adım 1-4).
--
-- TASARIM KARARI 1 (rıza ifadesi — orkestratör devir notu, BAĞLAYICI): brief'in
-- Interfaces bloğu "order by created_at desc limit 1" alt-sorgulu bir kalıp
-- tarif ediyordu — Görev 2 incelemesinde bu kalıbın GEÇERSİZ olduğu hükme
-- bağlandı (consents'te created_at kolonu YOK, yalnız granted_at). Bu migration
-- 20260805170000_saglik_rpc.sql'deki save_health_profile'ın rıza ifadesini
-- BİREBİR kopyalar (alt-sorgusuz `granted and revoked_at is null` — consents_
-- tek_acik_uq kısmi unique index'i zaten "bu dörtlü için en fazla TEK açık
-- satır" değişmezini garanti ettiğinden "en güncel açık satır" ile "tek açık
-- satır" AYNI şeydir, ekstra sıralama gereksiz).
--
-- TASARIM KARARI 2 (değişmezlik — spec): medication_logs bir DENETİM/İZ
-- kaydıdır ("hangi ilaç ne zaman verildi") — child_health_profiles'ın (G1-G4)
-- AKSİNE hiçbir UPDATE/DELETE yolu YOKTUR (ne policy ne RPC), INSERT policy'si
-- de YOK. Tablo grant'ı yalnız `select` verir (child_health_profiles/messages
-- İLE AYNI "GRANT seviyesinde kilit" kalıbı) — log_medication RPC'si SECURITY
-- DEFINER olarak fonksiyon sahibinin (postgres) yetkisiyle yazar, bu grant'a
-- ihtiyaç duymaz. Doğrudan INSERT/UPDATE/DELETE denemesi RLS policy'sine bile
-- ulaşmadan GRANT seviyesinde 42501 ile düşer.
--
-- TASARIM KARARI 3 (rol kapısı — send_message emsali, brief AYNEN): yalnız
-- teacher yazabilir; owner/admin dahil BAŞKA hiçbir rol YAZAMAZ ("ilaç verme"
-- öğretmenin fiziksel/operasyonel eylemidir — send_message'ın "owner/admin
-- YAZAMAZ, Mesaj Merkezi salt-okunur" kararıyla AYNI ilke, brief'in "owner/
-- admin yetkisiz" talimatı).
--
-- TASARIM KARARI 4 (audit PHI-minimizasyonu — G2 TASARIM KARARI 3 AYNEN): diff
-- jsonb'si ilaç ADINI/notunu TAŞIMAZ (bu içerik zaten medication_logs
-- tablosunun kendisinde, audit_log ayrı bir denetim izidir, sağlık PHI'sinin
-- audit_log'a sızmasını önlemek amaçlı) — yalnız child_id.

-- ════════════════════════════════════════════════════════════════════
-- 1. medication_logs tablosu — organization_id İLK kolon; child_id UNIQUE
--    DEĞİL (bir çocuğun birden fazla ilaç kaydı olabilir, child_health_
--    profiles'ın AKSİNE); index (child_id, given_at desc) kronolojik liste
--    için (G6-G7'nin "Bugün" rozeti bu index'i kullanır). medication/note
--    CHECK'leri @shared/medication'daki ilacKaydiSchema sınırlarıyla (≤200/
--    ≤500) BİREBİR — messages tablosundaki `body` CHECK'i İLE AYNI savunma-
--    derinliği kalıbı (RPC'de de aynı sınır ayrıca doğrulanır).
-- ════════════════════════════════════════════════════════════════════

create table medication_logs (
  organization_id uuid not null references organizations(id) on delete cascade,
  id uuid primary key default gen_random_uuid(),
  child_id uuid not null references children(id) on delete cascade,
  medication text not null check (length(trim(medication)) between 1 and 200),
  note text check (note is null or length(trim(note)) <= 500),
  given_by uuid not null references auth.users(id),
  given_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index on medication_logs (organization_id);
create index medication_logs_child_given_at_idx on medication_logs (child_id, given_at desc);

-- ════════════════════════════════════════════════════════════════════
-- 2. RLS — SELECT: owner/admin (org) + teacher-of-child + guardian-of-child
--    (messages/child_health_profiles'daki "ayrı-policy-OR'lanır" kalıbı AYNEN,
--    bkz. 20260805103000_mesajlasma_sema.sql message_threads_guardian_select).
--    INSERT/UPDATE/DELETE policy'si HİÇ YOK — değişmezlik (TASARIM KARARI 2).
-- ════════════════════════════════════════════════════════════════════

alter table medication_logs enable row level security;

create policy "medication_logs_staff_select" on medication_logs
  for select using ( coalesce(public.current_role(organization_id), '') in ('owner','admin') );

create policy "medication_logs_teacher_select" on medication_logs
  for select using (
    coalesce(public.current_role(organization_id), '') = 'teacher'
    and child_id in (select public.current_teacher_child_ids())
  );

create policy "medication_logs_guardian_select" on medication_logs
  for select using ( child_id in (select public.current_guardian_child_ids()) );

-- Yalnız SELECT grant'ı (TASARIM KARARI 2) — INSERT/UPDATE/DELETE
-- authenticated'e HİÇ açılmaz.
grant select on medication_logs to authenticated, service_role;

-- ════════════════════════════════════════════════════════════════════
-- 3. log_medication(p_org, p_child, p_medication, p_note default null)
--    returns uuid — ÜÇ KAPI (rol + abonelik + girdi) + health_data RIZA
--    KAPISI (dördüncü, domain'e özgü kapı — save_health_profile İLE AYNI
--    sıra: rol(dar, yalnız teacher) → abonelik → girdi → org-korelasyon
--    guard'ı → rol-özel daraltma (teacher kendi sınıfı) → rıza kapısı →
--    insert+audit).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.log_medication(
  p_org uuid,
  p_child uuid,
  p_medication text,
  p_note text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_medication text := nullif(trim(p_medication), '');
  v_note text := nullif(trim(p_note), '');
  v_log_id uuid;
begin
  -- KAPI 1: Rol — yalnız teacher yazabilir (TASARIM KARARI 3). owner/admin
  -- DAHİL başka hiçbir rol bu kapıdan geçemez.
  if v_role <> 'teacher' then
    raise exception 'yetkisiz';
  end if;

  -- KAPI 2: Abonelik — send_message/save_health_profile'daki abonelik_yok
  -- bloğunun BİREBİR aynısı.
  if not exists (
    select 1 from subscriptions s
    where s.organization_id = p_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- KAPI 3: Girdi — @shared/medication ilacKaydiSchema sınırları SQL'de
  -- (medication zorunlu ≤200, note opsiyonel ≤500). Bu kapı org-korelasyon/
  -- rol-özel daraltma/rıza kapısından ÖNCE gelir (save_health_profile'daki
  -- AYNI sıra) — geçersiz girdi, çocuğun var olup olmadığından veya rıza
  -- durumundan BAĞIMSIZ olarak reddedilir.
  if v_medication is null or length(v_medication) > 200 then
    raise exception 'gecersiz_girdi';
  end if;
  if v_note is not null and length(v_note) > 500 then
    raise exception 'gecersiz_girdi';
  end if;

  -- Guard: çocuk org'a ait + silinmemiş (send_message/save_health_profile'daki
  -- org-korelasyon deseni AYNEN — current_teacher_child_ids() org-agnostik
  -- olduğundan TEK BAŞINA yetmez).
  if not exists (
    select 1 from children where id = p_child and organization_id = p_org and deleted_at is null
  ) then
    raise exception 'yetkisiz';
  end if;

  -- Rol-özel daraltma: teacher yalnız KENDİ sınıfının çocuğu için yazabilir
  -- (save_health_profile'daki AYNI ifade — "başka sınıf" öğretmeni burada
  -- düşer, rıza durumundan BAĞIMSIZ).
  if p_child not in (select public.current_teacher_child_ids()) then
    raise exception 'yetkisiz';
  end if;

  -- ══ RIZA KAPISI (health_data — TASARIM KARARI 1, save_health_profile'dan
  -- BİREBİR kopya) ══════════════════════════════════════════════════════
  if not exists (
    select 1 from consents c
    where c.organization_id = p_org
      and c.subject_type = 'child'
      and c.subject_id = p_child
      and c.consent_type = 'health_data'
      and c.granted
      and c.revoked_at is null
  ) then
    raise exception 'riza_yok';
  end if;

  insert into medication_logs (organization_id, child_id, medication, note, given_by, given_at)
  values (p_org, p_child, v_medication, v_note, auth.uid(), now())
  returning id into v_log_id;

  -- Audit: diff İÇERİK taşımaz (TASARIM KARARI 4) — yalnız child_id.
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'medication.given', 'medication_log', v_log_id,
          jsonb_build_object('child_id', p_child));

  return v_log_id;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- Yetkiler (§7 kuralı: her RPC kendi grant bloğunu taşır).
-- ════════════════════════════════════════════════════════════════════

revoke execute on function public.log_medication(uuid, uuid, text, text) from public;
grant execute on function public.log_medication(uuid, uuid, text, text) to authenticated, service_role;
