-- G45 Faz 1 Görev 6 — katalog yazma RPC'leri (spec K-G45-3, §4.4, §6.3).
--
-- GERİ ALMA (rollback):
--   drop function if exists public.save_document_catalog(jsonb);
--   drop function if exists public.delete_document_catalog(jsonb);
--
-- Yetki: org.settings (owner/admin) — documents.manage DEĞİL. Öğretmen
-- kataloğu OKUR (RLS select, documents.manage) ama DEĞİŞTİREMEZ.
--
-- Ruling R10 (kontrolör): brief'in önerdiği 20260903140000 damgası Görev 4'ün
-- düzeltmesi (20260903140000_g45_uyum_duzeltme.sql) tarafından ZATEN
-- KULLANILDI; bu dosya dizindeki en büyük damgadan (20260903150000) büyük
-- olan 20260903160000'e taşındı.
--
-- Öz-inceleme düzeltmeleri (brief taslağına göre):
--   1. dosya_izinli/aktif boolean cast'leri organization_id/son_tarih_gun/
--      sira ile AYNI exception-sarma bloğuna alındı (repo kalıbı —
--      20260819120000_g26_basvuru_riza.sql:336-343 ve set_child_document v2
--      "cast-sarma dörtlüsü": TÜM ham jsonb cast'leri tek blokta, bozuk
--      girdide temiz 'gecersiz_girdi' fırlatır). Taslakta bu ikisi blok
--      DIŞINDAydı ve bozuk girdide ham 22P02 sızdırırdı.
--   2. delete_document_catalog'a abonelik kapısı eklendi — spec §4.4 kapı
--      sırası "org.settings → abonelik → sistem_turu=false → hiç
--      child_documents satırı yok"tur; taslakta abonelik kapısı eksikti
--      (save_document_catalog'da ve set_child_document/get_document_
--      compliance'da zaten var olan kalıptan sapma).

create or replace function public.save_document_catalog(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org        uuid;
  v_doc_type   text;
  v_etiket     text;
  v_kisa       text;
  v_aciklama   text;
  v_zorunluluk text;
  v_kosul      text;
  v_yenileme   text;
  v_gun        integer;
  v_dosya      boolean;
  v_aktif      boolean;
  v_sira       integer;
  v_sistem     boolean := false;
  v_n          integer := 1;
  v_satir      record;
begin
  -- Cast-sarma: TÜM ham jsonb→uuid/integer/boolean dönüşümleri tek blokta.
  begin
    v_org   := nullif(p->>'organization_id','')::uuid;
    v_gun   := coalesce(nullif(p->>'son_tarih_gun','')::integer, 30);
    v_sira  := coalesce(nullif(p->>'sira','')::integer, 0);
    v_dosya := coalesce((p->>'dosya_izinli')::boolean, true);
    v_aktif := coalesce((p->>'aktif')::boolean, true);
  exception when invalid_text_representation or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;
  if v_org is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- KAPI 1: rol (org.settings — documents.manage DEĞİL).
  if not public.role_can(coalesce(public.current_role(v_org), ''), 'org.settings') then
    raise exception 'yetkisiz';
  end if;

  -- KAPI 2: abonelik.
  if not exists (
    select 1 from subscriptions s
    where s.organization_id = v_org and s.status in ('active','trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  -- KAPI 3: girdi.
  v_doc_type   := nullif(btrim(p->>'doc_type'),'');
  v_etiket     := nullif(btrim(p->>'etiket'),'');
  v_kisa       := nullif(btrim(p->>'kisa_etiket'),'');
  v_aciklama   := nullif(btrim(p->>'aciklama'),'');
  v_zorunluluk := nullif(btrim(p->>'zorunluluk'),'');
  v_kosul      := nullif(btrim(p->>'kosul'),'');
  v_yenileme   := nullif(btrim(p->>'yenileme'),'');

  -- NULL-tuzağı (G41 dersi — `col in (...)` NULL'da ihlal SAYMAZ, PL/pgSQL
  -- IF'i de NULL sonucu false gibi yutar): her alan AYRICA `is null` ile
  -- sınanır; aksi halde zorunluluk/yenileme eksik gönderilince ham "not-null
  -- constraint" hatası sızar (bu ad hoc doğrulamayla gözlendi, bkz. rapor).
  if v_etiket is null or v_kisa is null
     or v_zorunluluk is null or v_zorunluluk not in ('zorunlu','kosullu','istege_bagli')
     or v_yenileme is null or v_yenileme not in ('tek_seferlik','yillik') then
    raise exception 'gecersiz_girdi';
  end if;
  if v_zorunluluk = 'kosullu' and coalesce(v_kosul,'') <> 'ozel_egitim' then
    raise exception 'gecersiz_girdi';
  end if;
  if v_zorunluluk <> 'kosullu' then
    v_kosul := null;
  end if;

  if v_doc_type is null then
    -- Yeni okul-özel tür: sunucu slug üretir (istemci slug göndermez, K-G45-3).
    loop
      v_doc_type := 'ozel-' || v_n;
      exit when not exists (
        select 1 from document_catalog
        where organization_id = v_org and doc_type = v_doc_type
      );
      v_n := v_n + 1;
      if v_n > 200 then
        raise exception 'gecersiz_durum';
      end if;
    end loop;
  else
    -- Mevcut satır: sistem_turu bayrağı İSTEMCİDEN EZİLEMEZ — DB'den okunur,
    -- istemcinin gönderdiği (varsa) değer HİÇ okunmaz.
    select * into v_satir from document_catalog
    where organization_id = v_org and doc_type = v_doc_type;
    if found then
      v_sistem := v_satir.sistem_turu;
    end if;
  end if;

  insert into document_catalog (
    organization_id, doc_type, etiket, kisa_etiket, aciklama, zorunluluk, kosul,
    yenileme, son_tarih_gun, dosya_izinli, sistem_turu, aktif, sira, updated_by
  ) values (
    v_org, v_doc_type, v_etiket, v_kisa, v_aciklama, v_zorunluluk, v_kosul,
    v_yenileme, v_gun, v_dosya, v_sistem, v_aktif, v_sira, auth.uid()
  )
  on conflict (organization_id, doc_type) do update set
    -- sistem_turu BİLİNÇLİ OLARAK BURADA YOK — güncellemede DOKUNULMAZ, bu
    -- kolon yalnız INSERT dalında (yeni satır) yazılır. Mutasyon-test M2b
    -- kanıtı: bu satıra `sistem_turu = excluded.sistem_turu` eklenirse ve
    -- v_sistem istemciden okunursa 22 numaralı assert kırmızı düşer.
    etiket = excluded.etiket, kisa_etiket = excluded.kisa_etiket,
    aciklama = excluded.aciklama, zorunluluk = excluded.zorunluluk,
    kosul = excluded.kosul, yenileme = excluded.yenileme,
    son_tarih_gun = excluded.son_tarih_gun, dosya_izinli = excluded.dosya_izinli,
    aktif = excluded.aktif, sira = excluded.sira, updated_by = excluded.updated_by
  returning * into v_satir;

  -- Audit: diff PII taşımaz.
  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'document_catalog.updated', 'document_catalog', null,
          jsonb_build_object('doc_type', v_doc_type, 'zorunluluk', v_zorunluluk,
                             'aktif', v_aktif));

  return to_jsonb(v_satir);
end;
$$;

revoke all on function public.save_document_catalog(jsonb) from public, anon, authenticated;
grant execute on function public.save_document_catalog(jsonb) to authenticated;

create or replace function public.delete_document_catalog(p jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org      uuid;
  v_doc_type text;
  v_satir    record;
begin
  begin
    v_org := nullif(p->>'organization_id','')::uuid;
  exception when invalid_text_representation then
    raise exception 'gecersiz_girdi';
  end;
  v_doc_type := nullif(btrim(p->>'doc_type'),'');
  if v_org is null or v_doc_type is null then
    raise exception 'gecersiz_girdi';
  end if;

  -- KAPI 1: rol.
  if not public.role_can(coalesce(public.current_role(v_org), ''), 'org.settings') then
    raise exception 'yetkisiz';
  end if;

  -- KAPI 2: abonelik (spec §4.4 kapı sırası).
  if not exists (
    select 1 from subscriptions s
    where s.organization_id = v_org and s.status in ('active','trialing')
  ) then
    raise exception 'abonelik_yok';
  end if;

  select * into v_satir from document_catalog
  where organization_id = v_org and doc_type = v_doc_type;
  if not found then
    raise exception 'bulunamadi';
  end if;
  -- KAPI 3: sistem türü silinemez, yalnız pasifleştirilir (K-G45-8).
  if v_satir.sistem_turu then
    raise exception 'gecersiz_durum';
  end if;
  -- KAPI 4: kaydı olan tür silinemez (FK restrict ikinci savunma). Ad hoc
  -- doğrulama (bu senaryo pgTAP planında yok — bkz. Görev 6 raporu): bu kapı
  -- geçici kaldırılıp bir custom türe bağlı child_documents kaydıyla
  -- silinmeye çalışıldığında RPC'nin temiz 'gecersiz_durum' hatası yerine
  -- FK'nin ham 23503 hatası ("violates foreign key constraint") sızdığı
  -- gözlendi — bu kapının FK'den AYRI, gerçek bir savunma katmanı olduğunu
  -- kanıtlar.
  if exists (
    select 1 from child_documents
    where organization_id = v_org and doc_type = v_doc_type
  ) then
    raise exception 'gecersiz_durum';
  end if;

  delete from document_catalog where organization_id = v_org and doc_type = v_doc_type;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (v_org, auth.uid(), 'document_catalog.updated', 'document_catalog', null,
          jsonb_build_object('doc_type', v_doc_type, 'silindi', true));
end;
$$;

revoke all on function public.delete_document_catalog(jsonb) from public, anon, authenticated;
grant execute on function public.delete_document_catalog(jsonb) to authenticated;
