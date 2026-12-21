-- G59 Görev B1 (yol haritası Faz 4 madde 4.5, kullanıcı kararı D3a):
-- child_documents.is_submitted DÜŞÜRÜLÜR. G45 KK3 kolonu "bu turda" senkron
-- tutmuştu (20260903110000:26, 20260903120000:136-137); bugün kolonu okuyan
-- tek üretim yolu set_child_document'in kendisiydi (grep kanıtı: G59 planı
-- Faz 0). EF manage-child-documents `finalize` payload'ında kolon zaten YOK.
-- driver_documents.is_submitted (G21) BU MIGRATION'IN DIŞINDADIR.
--
-- GERİ ALMA (rollback):
--   alter table public.child_documents add column is_submitted boolean not null default false;
--   update public.child_documents set is_submitted = (durum in ('teslim_edildi','onaylandi'));
--   -- ardından 20260903120000_g45_yardimci_ve_toggle.sql:41-174'teki gövdeyi
--   -- `create or replace function public.set_child_document(p jsonb)` ile AYNEN geri yükle.
--
-- Sıra: önce fonksiyon (kolonu anmayan gövde), sonra kolon — plpgsql geç
-- bağlıdır ama ters sıra bir an için "var olmayan kolona yazan" fonksiyon bırakır.

create or replace function public.set_child_document(p jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org      uuid;
  v_child    uuid;
  v_doc_type text;
  v_durum    text;
  v_not      text;
  v_teslim   date;
  v_son      date;
  v_role     text;
  v_katalog  record;
  v_gonderildi boolean;
begin
  -- Cast-sarma dörtlüsü (G43 kalıbı)
  begin
    v_org   := nullif(p->>'organization_id','')::uuid;
    v_child := nullif(p->>'child_id','')::uuid;
    v_teslim := nullif(p->>'teslim_tarihi','')::date;
    v_son    := nullif(p->>'son_tarih','')::date;
  exception when invalid_text_representation or invalid_datetime_format
    or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  v_doc_type := nullif(btrim(p->>'doc_type'),'');
  v_durum    := nullif(btrim(p->>'durum'),'');
  v_not      := nullif(btrim(p->>'not_metni'),'');

  if v_org is null or v_child is null or v_doc_type is null or v_durum is null then
    raise exception 'gecersiz_girdi';
  end if;

  v_role := coalesce(public.current_role(v_org), '');

  -- KAPI 1: rol
  if not public.role_can(v_role, 'documents.manage') then
    raise exception 'yetkisiz';
  end if;

  -- KAPI 2: abonelik
  if not exists (
    select 1 from subscriptions s
    where s.organization_id = v_org and s.status in ('active', 'trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- KAPI 3: girdi — kapalı liste, sessiz varsayılan YOK
  if v_durum not in ('bekleniyor', 'teslim_edildi', 'onaylandi', 'duzeltme_istendi') then
    raise exception 'gecersiz_girdi';
  end if;
  if v_durum = 'duzeltme_istendi' and v_not is null then
    raise exception 'gecersiz_girdi';
  end if;
  if v_not is not null and length(v_not) > 500 then
    raise exception 'gecersiz_girdi';
  end if;

  -- KAPI 4: katalog — tür bu okulda tanımlı VE aktif olmalı
  select * into v_katalog from document_catalog
  where organization_id = v_org and doc_type = v_doc_type;
  if not found then
    raise exception 'gecersiz_durum';
  end if;
  if not v_katalog.aktif then
    raise exception 'gecersiz_durum';
  end if;

  -- Guard: çocuk org'a ait + silinmemiş
  if not exists (
    select 1 from children
    where id = v_child and organization_id = v_org and deleted_at is null
  ) then
    raise exception 'yetkisiz';
  end if;

  -- Lokasyon kapısı (20260812140000 sürümünden AYNEN)
  if not exists (
    select 1 from children c
    where c.id = v_child and c.organization_id = v_org
      and c.location_id in (select public.current_location_ids(v_org))
  ) then
    raise exception 'yetkisiz';
  end if;

  -- Rol-özel daraltma: teacher yalnız kendi sınıfı — G59'da eski NOT IN
  -- alt-sorgu biçimi `not exists`e çevrildi (fail-closed guard kuralı,
  -- teknik-mimari.md §322-326; migration-not-in-guard.test.ts 20260908100000
  -- sonrası dosyaları tarar). Emsal: 20260909100000_g57_log_data_export_not_exists.sql:56-62.
  if v_role = 'teacher' and not exists (
    select 1 from public.current_teacher_child_ids() as t(child_id)
     where t.child_id = v_child
  ) then
    raise exception 'yetkisiz';
  end if;

  -- is_submitted kolonu G59'da düşürüldü — v_gonderildi hâlâ gereklidir,
  -- teslim_tarihi/donem hesabı onu okur (kolona artık YAZILMAZ).
  v_gonderildi := v_durum in ('teslim_edildi', 'onaylandi');

  insert into child_documents (
    organization_id, child_id, doc_type, durum,
    not_metni, teslim_tarihi, son_tarih, donem, updated_by,
    onaylayan, onay_tarihi
  )
  values (
    v_org, v_child, v_doc_type, v_durum,
    case when v_durum = 'duzeltme_istendi' then v_not else null end,
    case when v_gonderildi then coalesce(v_teslim, (now() at time zone 'Europe/Istanbul')::date) else null end,
    v_son,
    case when v_katalog.yenileme = 'yillik' and v_gonderildi then public.aktif_egitim_yili() else null end,
    auth.uid(),
    case when v_durum = 'onaylandi' then auth.uid() else null end,
    case when v_durum = 'onaylandi' then now() else null end
  )
  on conflict (organization_id, child_id, doc_type) do update set
    durum         = excluded.durum,
    not_metni     = excluded.not_metni,
    teslim_tarihi = excluded.teslim_tarihi,
    son_tarih     = coalesce(excluded.son_tarih, child_documents.son_tarih),
    donem         = coalesce(excluded.donem, child_documents.donem),
    updated_by    = excluded.updated_by,
    onaylayan     = excluded.onaylayan,
    onay_tarihi   = excluded.onay_tarihi;
    -- file_path'e HİÇ DOKUNULMAZ (Dalga 3 TASARIM KARARI 3 aynen).

  -- Audit: diff PII taşımaz — not içeriği, dosya yolu YAZILMAZ.
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'child_document.updated', 'child_document', v_child,
          jsonb_build_object('doc_type', v_doc_type, 'durum', v_durum));
end;
$$;

revoke all on function public.set_child_document(jsonb) from public, anon, authenticated;
grant execute on function public.set_child_document(jsonb) to authenticated, service_role;

alter table public.child_documents drop column is_submitted;
