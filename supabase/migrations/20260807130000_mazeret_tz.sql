-- v1.1 sertleştirme paketi Görev 4 — create_absence_notice'taki çıplak
-- current_date kullanımı depodaki yerleşik İstanbul-TZ kalıbına çekildi.
-- Kaynak: .superpowers/sdd/2026-08-06-v1-1-sertlestirme-paketi/task-4-brief.md
-- (Adım 1 AYNEN) + kaynak gövde: 20260806110000_mazeret_sema.sql:139-232
-- (create_absence_notice) — bu dosyaya AYNEN kopyalanıp YALNIZ satır-184
-- kontrolü değişti (brief AYNEN): `p_from < current_date - 30` yerine
-- `p_from < (now() at time zone 'Europe/Istanbul')::date - 30` — yerleşik kalıp
-- (payments_overdue/consents/kura_islem_rpc emsalleri) AYNEN kullanıldı.
--
-- current_date sunucu (UTC) takvim gününü verir; TR saatiyle 00:00-03:00
-- penceresinde (UTC+3) bu, gerçek İstanbul gününden BİR GÜN GERİDE kalır —
-- geçmişe ≤30 gün sınırı bu dar pencerede bir gün fazla dar hesaplanabiliyordu
-- (v1.1 G4 — D3-G19 devir notunun takibi). 30-gün davranışı deterministik
-- fikstürlerle zaten kilitli (35_absence_notices.sql DEĞİŞMEDİ); gün-sınırı
-- penceresinin kendisi UTC-saat-bağımlı olduğundan pgTAP'e taşınamaz —
-- sözleşme bu migration'ın yorumuyla taşınır.
--
-- Diğer TÜM davranış (roller, ÜÇ KAPI sırası, girdi sınırları, audit, insert)
-- DEĞİŞMEDİ — yalnız geçmişe-tarih sınırının takvim-günü hesabı değişti.
-- Grant bloğu bu RPC'ye ÖZGÜ (§7 kuralı — her RPC kendi grant'ını taşır);
-- resolve_absence_notice bu dosyada YOKTUR, DOKUNULMADI.

create or replace function public.create_absence_notice(
  p_org uuid,
  p_child uuid,
  p_from date,
  p_to date,
  p_reason text,
  p_description text,
  p_document_path text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_description text := trim(coalesce(p_description, ''));
  v_notice_id uuid;
begin
  -- ÜÇ KAPI 1: Rol — yalnız parent açabilir (kendi çocuğu, rol-özel daraltma
  -- org-korelasyon guard'ından SONRA); owner/admin/teacher DAHİL başka
  -- hiçbir rol bu kapıdan geçemez (brief: "parent ÜÇ KAPI (kendi çocuğu)").
  if v_role <> 'parent' then
    raise exception 'yetkisiz';
  end if;

  -- ÜÇ KAPI 2: Abonelik — send_message/save_health_profile'daki abonelik_yok
  -- bloğunun BİREBİR aynısı.
  if not exists (
    select 1 from subscriptions s
    where s.organization_id = p_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- ÜÇ KAPI 3: Girdi — mazeretBildirSchema (@shared/absence) sınırlarının SQL
  -- seviyesi aynası: aralık ≤30 gün ((p_to - p_from) integer gün farkı ≤29,
  -- yani en fazla 30 takvim günü dahil), geçmişe ≤30 gün, description ≤1000,
  -- reason_type 4-slug'dan biri, document_path yol-öneki (TASARIM KARARI 2).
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
  if p_document_path is not null
     and p_document_path not like (p_org::text || '/absence-notices/' || p_child::text || '/%')
  then
    raise exception 'gecersiz_girdi';
  end if;

  -- Guard: çocuk org'a ait + silinmemiş (send_message/save_health_profile'daki
  -- org-korelasyon deseni AYNEN — current_guardian_child_ids() org-agnostik
  -- olduğundan TEK BAŞINA yetmez).
  if not exists (
    select 1 from children where id = p_child and organization_id = p_org and deleted_at is null
  ) then
    raise exception 'yetkisiz';
  end if;

  -- Rol-özel daraltma: parent yalnız KENDİ çocuğu için talep açabilir.
  if p_child not in (select public.current_guardian_child_ids()) then
    raise exception 'yetkisiz';
  end if;

  insert into absence_notices (
    organization_id, child_id, date_from, date_to, reason_type, description,
    document_path, status, requested_by
  ) values (
    p_org, p_child, p_from, p_to, p_reason, v_description,
    p_document_path, 'pending', auth.uid()
  )
  returning id into v_notice_id;

  -- Audit: veri-minimizasyonu (health_profile.updated/medication.given İLE
  -- AYNI ilke) — description (veli beyanı, serbest metin) audit_log'a
  -- YAZILMAZ; yalnız kategori/tarih metadata'sı.
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_org, auth.uid(), 'absence_notice.created', 'absence_notice', v_notice_id,
          jsonb_build_object('child_id', p_child, 'reason_type', p_reason,
                              'date_from', p_from, 'date_to', p_to));

  return v_notice_id;
end;
$$;

-- ════════════════════════════════════════════════════════════════════
-- Yetkiler (§7 kuralı: her RPC kendi grant bloğunu taşır) — bu RPC'ye ÖZGÜ.
-- ════════════════════════════════════════════════════════════════════

revoke execute on function public.create_absence_notice(uuid, uuid, date, date, text, text, text) from public;
grant execute on function public.create_absence_notice(uuid, uuid, date, date, text, text, text) to authenticated, service_role;
