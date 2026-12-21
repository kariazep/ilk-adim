-- G45 Faz 1 Görev 3 — eğitim yılı yardımcısı + set_child_document v2
-- (spec §5.3, E5, KK3, KK4).
--
-- GERİ ALMA (rollback):
--   drop function if exists public.set_child_document(jsonb);
--   drop function if exists public.aktif_egitim_yili();
--   -- ardından 20260805210000_evrak_sema.sql:97-174'teki dört parametreli
--   -- sürümü ve 20260812140000_g20_lokasyon_yetki.sql:1941-2013'teki lokasyon
--   -- kapılı gövdesini AYNEN geri yükle.
--
-- KK4: aktif_egitim_yili STABLE'dır (spec'te immutable yazıyordu). now()
-- çağırdığı için immutable yanlış olur ve planlayıcı sonucu önbelleğe alabilir.
-- Eşik 1 Ağustos'tur: MEB çalışma takviminin yıl başlangıcına en yakın sabit gün.

create or replace function public.aktif_egitim_yili()
returns text
language sql
stable
as $$
  select case
    when extract(month from (now() at time zone 'Europe/Istanbul')) >= 8
      then to_char((now() at time zone 'Europe/Istanbul'), 'YYYY') || '-' ||
           to_char((now() at time zone 'Europe/Istanbul') + interval '1 year', 'YYYY')
    else to_char((now() at time zone 'Europe/Istanbul') - interval '1 year', 'YYYY') || '-' ||
         to_char((now() at time zone 'Europe/Istanbul'), 'YYYY')
  end;
$$;

-- Yalnız-DEFINER-içi saf yardımcı → service_role'den de revoke (dar duruş, G40).
revoke all on function public.aktif_egitim_yili() from public, anon, authenticated, service_role;

-- ════════════════════════════════════════════════════════════════════
-- set_child_document v2 — E5: imza (p jsonb)'ye taşındı, eski imza DROP
-- edildi (create or replace OVERLOAD üretir ve PostgREST 42725 verir).
-- Kapı sırası 20260812140000:1941-2013'teki GÜNCEL gövdeden AYNEN devralınır:
-- rol → abonelik → girdi → katalog → çocuk org-korelasyonu → lokasyon →
-- teacher daraltması → upsert + audit.
-- ════════════════════════════════════════════════════════════════════
drop function if exists public.set_child_document(uuid, uuid, text, boolean);

create function public.set_child_document(p jsonb)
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

  -- Rol-özel daraltma: teacher yalnız kendi sınıfı
  if v_role = 'teacher' and v_child not in (select public.current_teacher_child_ids()) then
    raise exception 'yetkisiz';
  end if;

  -- KK3: is_submitted durumdan TÜRETİLİR ve senkron tutulur.
  v_gonderildi := v_durum in ('teslim_edildi', 'onaylandi');

  insert into child_documents (
    organization_id, child_id, doc_type, durum, is_submitted,
    not_metni, teslim_tarihi, son_tarih, donem, updated_by,
    onaylayan, onay_tarihi
  )
  values (
    v_org, v_child, v_doc_type, v_durum, v_gonderildi,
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
    is_submitted  = excluded.is_submitted,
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
