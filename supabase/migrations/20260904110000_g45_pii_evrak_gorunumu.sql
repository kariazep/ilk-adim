-- G45 Faz 2 Görev 4 — log_pii_view beyaz listesine `child_document x file_path`.
--
-- NEDEN: spec §9 her belge dosyası görüntülemesi için `pii.viewed` denetim
-- kaydı istiyor (entity_type `child_document`). Faz 1 Görev 9'un brief'i
-- bunu istemediği için uygulanmamıştı (Faz 1 devir listesi md.8).
--
-- E15 (plan kararı): kayıt İSTEMCİDEN yazılır, EF'ten değil. G26'nın mevcut
-- `child x guardian_phone` yolu ZATEN böyle çalışıyor (log_pii_view
-- authenticated'a grant'lıdır) — emsal budur.
--
-- ⚠ Uygulayıcı notu — brief taslağından İKİ SAPMA:
--   1) Brief'teki satır guard'ı taslağı `role_can(v_role, 'org.manage')`
--      yazıyordu — bu anahtar packages/shared/src/permissions.ts VE SQL
--      role_can matrisinde (20260816100000_g24_uyari_sema.sql) HİÇ YOK.
--      Owner/admin'i ifade eden GERÇEK anahtar `org.admin`dir (aynı
--      dosyada tanımlı, merkez_policyler_a/b.sql'de ~20 policy tarafından
--      zaten kullanılıyor). Bu migration `org.admin` kullanır.
--   2) Brief'in TABAN aldığı gövde (20260822110000_g26_erisim_log_okuma.sql
--      :237-294) BAYATTI: `log_pii_view` 20260825150000_g30_on_kayit_sema.sql
--      :655-721'de DÖRDÜNCÜ kez `create or replace` edilip üçüncü bir
--      entity_type dalı (`prereg_submission` × child_national_id|health,
--      rol kapısı `lottery.manage`) kazanmıştı — `reveal_prereg_national_id`/
--      `log_prereg_health_view` bu dala BAĞLIDIR. Brief'in taslağını AYNEN
--      uygulasaydım bu dalı SESSİZCE SİLERDİM (create or replace, "en son
--      gövdeyi" değil brief'in taslağını basardı) — tam süit pgTAP'ta
--      84_g30_on_kayit.sql assert 27 KIRMIZI düşerek yakaladı (owner'ın
--      reveal_prereg_national_id çağrısı gecersiz_girdi ile patladı).
--      Bu migration GERÇEK güncel gövdeyi (20260825150000'deki dört
--      dallı sürüm) TABAN alır, `child_document` beşinci dal olarak
--      EKLENİR — hiçbir mevcut dal silinmez/değişmez.
--
-- GERİ ALMA:
--   -- log_pii_view: 20260825150000_g30_on_kayit_sema.sql:655-721'teki
--   -- ÖNCEKİ (dört dallı: child/staff_member/prereg_submission) gövde
--   -- `create or replace` ile geri yüklenir; ACL AYNI kalır.
--   -- supabase/tests/database/34_child_documents.sql plan(54) → plan(50),
--   -- son dört assert silinir.

create or replace function public.log_pii_view(p_org uuid, p_entity_type text, p_entity_id uuid, p_field text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(public.current_role(p_org), '');
  v_ip inet;
begin
  -- Kapalı girdi listesi — entity_type × field eşleşmesi KESİN. Üç mevcut
  -- dal (child/staff_member/prereg_submission) 20260825150000'den AYNEN;
  -- child_document BEŞİNCİ (dördüncü entity_type) dal olarak EKLENDİ.
  if not (
    (p_entity_type = 'child' and p_field in ('guardian_phone', 'guardian_email'))
    or (p_entity_type = 'staff_member' and p_field in ('phone', 'email'))
    or (p_entity_type = 'prereg_submission' and p_field in ('child_national_id', 'health'))
    or (p_entity_type = 'child_document' and p_field = 'file_path')
  ) then
    raise exception 'gecersiz_girdi';
  end if;

  -- Rol kapısı — child/staff_member/prereg_submission dalları AYNEN
  -- (20260825150000:673-685); child_document EKLENDİ.
  if p_entity_type = 'child' then
    if not (public.role_can(v_role, 'org.staff') or public.role_can(v_role, 'children.finance')) then
      raise exception 'yetkisiz';
    end if;
  elsif p_entity_type = 'staff_member' then
    if not public.role_can(v_role, 'staff.manage') then
      raise exception 'yetkisiz';
    end if;
  elsif p_entity_type = 'child_document' then
    -- Evrak dosyasını görüntüleyebilen = evrakı yönetebilen (documents.manage);
    -- veli bu izni HİÇ taşımaz (E3 — veli evrak dosyasını göremez).
    if not public.role_can(v_role, 'documents.manage') then
      raise exception 'yetkisiz';
    end if;
  else
    -- prereg_submission
    if not public.role_can(v_role, 'lottery.manage') then
      raise exception 'yetkisiz';
    end if;
  end if;

  -- Satır guard'ı — child/staff_member/prereg_submission dalları AYNEN
  -- (20260825150000:687-708); child_document EKLENDİ.
  if p_entity_type = 'child' then
    if not exists (
      select 1 from children c
      where c.id = p_entity_id and c.organization_id = p_org and c.deleted_at is null
    ) then
      raise exception 'yetkisiz';
    end if;
  elsif p_entity_type = 'staff_member' then
    if not exists (
      select 1 from staff_members s
      where s.id = p_entity_id and s.organization_id = p_org
    ) then
      raise exception 'yetkisiz';
    end if;
  elsif p_entity_type = 'child_document' then
    -- Öğretmen YALNIZ kendi sınıfının çocuğunun belgesini görüntüleyebilir —
    -- current_teacher_child_ids() daraltması org korelasyonundan SONRA gelir
    -- (set_child_document'ın AYNI ilkesi, 20260903120000:131-134).
    if not exists (
      select 1
        from child_documents cd
        join children c on c.id = cd.child_id
       where cd.id = p_entity_id
         and cd.organization_id = p_org
         and c.organization_id = p_org
         and c.deleted_at is null
         and (
           public.role_can(v_role, 'org.admin')
           or c.id in (select public.current_teacher_child_ids())
         )
    ) then
      raise exception 'yetkisiz';
    end if;
  else
    -- prereg_submission
    if not exists (
      select 1 from prereg_submissions ps
      where ps.id = p_entity_id and ps.organization_id = p_org and ps.deleted_at is null
    ) then
      raise exception 'yetkisiz';
    end if;
  end if;

  v_ip := public.request_ip();

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff, ip)
  values (p_org, auth.uid(), 'pii.viewed', p_entity_type, p_entity_id,
          jsonb_build_object('entity_type', p_entity_type, 'field', p_field), v_ip);
end;
$$;

-- G40 — sonuç 20260825150000:718-721 ile AYNI (EXECUTE dışında public/anon/
-- authenticated'ın hiçbir hakkı yok), yalnız BİÇİM değişti: kaynak üç ayrı
-- `revoke execute … from <rol>` satırıydı, burada G40'ın emrettiği tek-satır
-- `revoke all … from public, anon, authenticated;` kalıbına taşındı (düzeltme
-- turu 1, Minor #2 — "BİREBİR" ifadesi YANLIŞTI, gövde BİREBİR aynı DEĞİL).
-- Grant satırı ise gerçekten BİREBİR: `to authenticated, service_role`.
revoke all on function public.log_pii_view(uuid, text, uuid, text) from public, anon, authenticated;
grant execute on function public.log_pii_view(uuid, text, uuid, text) to authenticated, service_role;
