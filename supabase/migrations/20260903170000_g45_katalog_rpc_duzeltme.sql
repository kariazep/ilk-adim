-- G45 Faz 1 Görev 6 düzeltme — inceleme bulguları (Critical + Important x2 +
-- Minor). Önceki gövde: 20260903160000_g45_katalog_rpc.sql (3b03d0f6).
-- `create or replace function` ACL'i KORUR ama §7 kuralı gereği üçlü
-- revoke/grant yine yazılır (emsal: 20260903140000_g45_uyum_duzeltme.sql).
--
-- GERİ ALMA (önceki gövdeye dönüş — yalnız `else` dalındaki `if not found`
-- satırları kaldırılır, gerisi AYNEN 20260903160000'daki gibi kalır):
--   else
--     select * into v_satir from document_catalog
--     where organization_id = v_org and doc_type = v_doc_type;
--     if found then
--       v_sistem := v_satir.sistem_turu;
--     end if;
--   end if;
--   (Görülecek: bu geri alma bilerek Critical hatayı geri getirir — yalnız
--   dokümantasyon amaçlı, üretimde ASLA çalıştırılmaz.)
--
-- ── CRITICAL: istemci `doc_type` alanına VAR OLMAYAN keyfi bir değer
-- gönderdiğinde (`else` dalı → `select ... into v_satir` → `not found`)
-- fonksiyon hata fırlatmıyor, sessizce o keyfi slug'la yeni satır açıyordu —
-- `ozel-<n>` sunucu-üretimi yolu tamamen atlanabiliyordu (spec §4.4: "okul-
-- özel türde doc_type slug'ı sunucuda üretilir"). Kanıt: canlı DB'de
-- `doc_type:'musteri-secti-boyle'` gönderildiğinde satır oluştu. Düzeltme:
-- `else` dalında satır bulunamazsa `gecersiz_girdi` fırlatılır — INSERT'e
-- yalnızca (a) `v_doc_type is null` (sunucu üretir) veya (b) mevcut bir
-- satırı hedefleyen çağrılarda izin verilir. Kilit: 100_g45_evrak_katalog.sql
-- assert 25 (yeni).
--
-- Bu düzeltmeyle BİRLİKTE gelen (kod değişikliği GEREKTİRMEYEN, yalnız
-- eksik test kilidi olan) iki Important bulgu — kilitler 100_g45_evrak_
-- katalog.sql'e eklendi, migration'da SIFIR SQL değişikliği:
--   - delete_document_catalog'un KAPI 4 (child_documents guard) daha önce
--     hiçbir assert tarafından sınanmıyordu (assert 28, yeni).
--   - Görev 6'nın ilk turunda öz-incelemeyle bulunup düzeltilen NULL-tuzağı
--     (zorunluluk/yenileme NULL gönderilince ham 23502 sızması) yalnız ad
--     hoc doğrulanmıştı, kalıcı kilidi yoktu (assert 26/27, yeni).
--
-- Minor: `sistem_turu` ezilemezlik assert'inin (22) payload'ı `sistem_turu`
-- alanını hiç göndermiyordu — kod incelemesiyle zararsız olduğu kanıtlı
-- (RPC bu anahtarı hiç okumuyor) ama düşmanca deneme sınanmıyordu. assert 20
-- payload'ına açıkça `'sistem_turu', false` eklendi (migration'da SQL
-- değişikliği YOK — yalnız test payload'ı).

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
