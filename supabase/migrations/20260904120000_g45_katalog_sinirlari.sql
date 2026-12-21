-- G45 Faz 2 Görev 11 — save_document_catalog sınır doğrulaması + gereksiz
-- indeksin düşürülmesi. Faz 1 kapanış raporu §5 md.5 ve md.7.
--
-- (1) Sınır dışı `son_tarih_gun`/`etiket`/`kisa_etiket` bugün YALNIZ tablo
--     CHECK'ine takılıyor ve istemciye ham `23514` sızıyor. RPC'nin kendi
--     kapısı `gecersiz_girdi` üretir — mapDocumentsError bunu zaten Türkçe
--     bir mesaja çeviriyor (apps/web/src/features/documents/api.ts).
-- (2) `document_catalog_org_idx` gereksiz: bileşik PK (organization_id,
--     doc_type) zaten SOLDAN karşılıyor.
--
-- Taban alınan dosya: 20260903170000_g45_katalog_rpc_duzeltme.sql (G45 Faz
-- 1 Görev 6 düzeltme turu — bu tabanın seçimi `grep -ln "function public.
-- save_document_catalog" supabase/migrations/*.sql` ile doğrulandı: yalnız
-- 20260903160000 ve 20260903170000 eşleşiyor, 170000 damgası büyük olan —
-- rapora ayrıntı yazıldı).
--
-- GERİ ALMA:
--   create index document_catalog_org_idx on public.document_catalog (organization_id);
--   -- save_document_catalog: 20260903170000_g45_katalog_rpc_duzeltme.sql'deki
--   -- ÖNCEKİ gövde `create or replace` ile geri yüklenir (üç yeni KAPI 3b
--   -- bloğu kaldırılır, gerisi AYNEN kalır).
--   -- 100_g45_evrak_katalog.sql plan(33) → plan(29); 101_g45_uyum.sql plan(29) → plan(27).

drop index if exists public.document_catalog_org_idx;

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
  -- constraint" hatası sızar. Kilit: 100_g45_evrak_katalog.sql assert 26/27.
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
    -- CRITICAL düzeltme: istemci var olmayan bir doc_type göndererek
    -- sunucu-üretimi slug kuralını atlayamaz — satır bulunamazsa reddedilir.
    -- Kilit: 100_g45_evrak_katalog.sql assert 25.
    if not found then
      raise exception 'gecersiz_girdi';
    end if;
    v_sistem := v_satir.sistem_turu;
  end if;

  -- KAPI 3b (Faz 2 Görev 11) — sınır kapısı: packages/shared/src/documents.ts
  -- katalogSchema VE document_catalog_son_tarih_check/etiket_check/kisa_
  -- etiket_check (20260903100000_g45_evrak_katalog_sema.sql) ile BİREBİR
  -- aynı sınırlar. Öncesinde bu sınırlar YALNIZ tablo CHECK'ine takılıyordu
  -- ve istemciye ham 23514 sızıyordu (Faz 1 kapanış raporu §5 md.5). v_etiket
  -- ve v_kisa yukarıdaki NULL-tuzağı kontrolünde zaten NOT NULL kanıtlandı —
  -- burada yalnız UZUNLUK sınanır. Kilit: 100_g45_evrak_katalog.sql
  -- assert 30-32.
  if v_gun < 0 or v_gun > 365 then
    raise exception 'gecersiz_girdi';
  end if;
  if char_length(v_etiket) not between 2 and 80 then
    raise exception 'gecersiz_girdi';
  end if;
  if char_length(v_kisa) not between 2 and 20 then
    raise exception 'gecersiz_girdi';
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
    -- kolon yalnız INSERT dalında (yeni satır) yazılır. Kilit: assert 22.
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
