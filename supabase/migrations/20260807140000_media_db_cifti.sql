-- v1.1 sertleştirme paketi Görev 6 — manage-media EF'inin finalize/delete
-- akışlarındaki telafisiz çok-adımlı DB yazmalarını iki dar SECURITY DEFINER
-- RPC ile atomikleştirir. Kaynak: .superpowers/sdd/2026-08-06-v1-1-
-- sertlestirme-paketi/task-6-brief.md.
--
-- SORUN (brief'in gerekçesi): manage-media/index.ts'nin handleFinalize'ı
-- media_items INSERT'ini ayrı bir round-trip'te audit_log INSERT'i izliyordu
-- (aynı şekilde handleDelete storage.remove → media_items DELETE → audit_log
-- INSERT üç ayrı adımdı) — EF çökerse/ağ koparsa/Deno isteği ortada kesilirse
-- ikinci adım hiç çalışmayabilir: media_items satırı VAR ama audit_log izi
-- YOK (finalize) ya da media_items satırı SİLİNDİ ama audit_log izi YOK
-- (delete) — izsiz/yarım yazım invoice_status_recompute/record_payment'ın
-- TOCTOU sınıfından FARKLI ama aynı derecede ciddi bir bütünlük açığı.
-- Çözüm: media_items + audit_log yazımını TEK PL/pgSQL fonksiyonuna
-- (dolayısıyla TEK Postgres transaction'ına) taşımak — fonksiyon içinde bir
-- adım başarısız olursa TÜMÜ geri alınır, yarım yazım YAPISAL OLARAK
-- imkansız hale gelir (record_payment/cancel_invoice'un `for update` +
-- tek-fonksiyon-tek-transaction kalıbıyla AYNI ilke, 20260801110000_
-- payments_overdue.sql).
--
-- KAPI SORUMLULUĞU DEĞİŞMEZ: rol/abonelik/rıza-beyan/sınıf-sahipliği/
-- upload_sig/magic-byte kapılarının TAMAMI EF'te (userClient ile) kalır —
-- bu iki RPC yalnız EF'in ZATEN yetkilendirdiği yazmayı ATOMİKLEŞTİRİR,
-- kendi başlarına YENİ bir yetki kararı VERMEZ (ai-assistant'ın "DOĞRUDAN
-- kapı sırası, RPC'ye delege ETMEYEN" kalıbıyla ÇELİŞMEZ — burada RPC'ye
-- delege edilen yalnız YAZMA, KARAR değil). Bu yüzden İKİSİ DE yalnız
-- `service_role`'e grant edilir (authenticated ASLA çağıramaz — EF'in kapı
-- sırasını bypass edip doğrudan bir media_items satırı/silme üretemez,
-- messages_select/media_items_select'in "yazma yolu yalnız service_role"
-- emsaliyle AYNI disiplin).
--
-- Parametre listeleri EF'in BUGÜN (magic-byte kapısından sonraki güncel
-- hali, supabase/functions/manage-media/index.ts) yazdığı kolon kümesiyle
-- BİREBİR:
--   - finalize_media_row: media_items insert alanları (organization_id,
--     class_id, uploaded_by, title, description, target_child_id,
--     storage_path, content_type, kvkk_masked — index.ts handleFinalize'ın
--     media_items.insert bloğu AYNEN) + audit diff'in ihtiyaç duyduğu
--     `declaration` (audit action='media.uploaded', diff={declaration,
--     kvkk_masked} — index.ts'nin audit_log.insert bloğu AYNEN, @shared
--     audit-actions kataloğuna YENİ anahtar GİRMEZ, 'media.uploaded' zaten
--     kayıtlı).
--   - delete_media_row: satırı `for update` kilitler (kilit + "yoksa
--     gecersiz_girdi" — record_payment/cancel_invoice'un FOR UPDATE + not
--     found kalıbı AYNEN; EF'in senkron ön-okuması ZATEN 'bulunamadi'
--     döndürdüğünden bu yalnız ön-okuma ile RPC çağrısı ARASINDAKİ bir
--     yarış için savunma katmanıdır), delete + audit insert (action=
--     'media.deleted', diff={} — index.ts'nin AYNEN), `storage_path`
--     döndürür (EF bunu RPC SONRASI best-effort storage.remove'da kullanır).

create or replace function public.finalize_media_row(
  p_organization_id uuid,
  p_class_id uuid,
  p_uploaded_by uuid,
  p_title text,
  p_description text,
  p_target_child_id uuid,
  p_storage_path text,
  p_content_type text,
  p_kvkk_masked boolean,
  p_declaration boolean
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
begin
  insert into media_items (
    organization_id, class_id, uploaded_by, title, description,
    target_child_id, storage_path, content_type, kvkk_masked
  )
  values (
    p_organization_id, p_class_id, p_uploaded_by, p_title, p_description,
    p_target_child_id, p_storage_path, p_content_type, p_kvkk_masked
  )
  returning id into v_id;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (
    p_organization_id, p_uploaded_by, 'media.uploaded', 'media_item', v_id,
    jsonb_build_object('declaration', p_declaration, 'kvkk_masked', p_kvkk_masked)
  );

  return v_id;
end;
$$;

revoke execute on function public.finalize_media_row(uuid, uuid, uuid, text, text, uuid, text, text, boolean, boolean) from public;
revoke execute on function public.finalize_media_row(uuid, uuid, uuid, text, text, uuid, text, text, boolean, boolean) from authenticated;
grant execute on function public.finalize_media_row(uuid, uuid, uuid, text, text, uuid, text, text, boolean, boolean) to service_role;

create or replace function public.delete_media_row(
  p_organization_id uuid,
  p_id uuid,
  p_actor_id uuid
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_storage_path text;
begin
  select storage_path into v_storage_path
  from media_items
  where id = p_id and organization_id = p_organization_id
  for update;

  if not found then
    raise exception 'gecersiz_girdi';
  end if;

  delete from media_items where id = p_id and organization_id = p_organization_id;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (p_organization_id, p_actor_id, 'media.deleted', 'media_item', p_id, '{}'::jsonb);

  return v_storage_path;
end;
$$;

revoke execute on function public.delete_media_row(uuid, uuid, uuid) from public;
revoke execute on function public.delete_media_row(uuid, uuid, uuid) from authenticated;
grant execute on function public.delete_media_row(uuid, uuid, uuid) to service_role;
