-- G45 Faz 1 Görev 8 — ön kayıt formunun belge listesi okulun kataloğundan
-- gelir (spec §6.6, karar E11).
--
-- Kontrolör talimatı (Ruling R11): brief bu migration için 20260903160000
-- damgasını öneriyordu ama o damga Görev 6 tarafından KULLANILDI
-- (20260903160000_g45_katalog_rpc.sql) ve sonrasında üç migration daha
-- eklendi (20260903170000, 20260903180000 ve iki düzeltme). Bu migration'ın
-- damgası bu yüzden dizindeki EN BÜYÜK damgadan (20260903180000) büyük
-- 20260903190000'dır.
--
-- Tek `create or replace`: get_prereg_form — TABAN 20260826100000_g31_
-- hukuki_metin_v2.sql:323-405 (dizindeki EN GÜNCEL ve TEK tanım — grep ile
-- doğrulandı, G31'den sonra fonksiyona dokunan başka migration YOK). Gövde
-- BİREBİR kopyalanır; TEK fark dönen jsonb'nin `belgeler` anahtarı: sabit
-- altı-slug dizisi (`nufus_cuzdani_fotokopisi`, `ikametgah_belgesi`,
-- `saglik_raporu`, `fotograf`, `asi_karti`, `dogum_belgesi`) yerine artık
-- `document_catalog`'dan `[{doc_type, etiket, aciklama}]` nesne dizisi
-- gelir — yalnız YAYINDA (`aktif`) VE ZORUNLU (`zorunluluk = 'zorunlu'`)
-- türler. Koşullu türler (bugün yalnız RAM heyet raporu, `kosul =
-- 'ozel_egitim'`) ön kayıtta LİSTELENMEZ: aday velisinde henüz çocuk
-- kaydı ve özel eğitim beyanı yoktur, herkese göstermek damgalayıcı olurdu
-- (spec §6.6 gerekçesi). İmza DEĞİŞMEDİ: get_prereg_form(p_kod text).
--
-- Dosya yükleme EKLENMEDİ — bu değişiklik yalnız METİN listesini
-- genişletir/kısaltır; K-C10=A (kimliksiz ön-kayıt yüzeyinde dosya yükleme
-- YASAK) kararı ve onu kilitleyen iki bekçi testi
-- (apps/web/tests/features/prereg-sihirbaz.test.tsx,
-- apps/web/tests/prereg-public-guard.test.ts) bu migration'dan
-- ETKİLENMEZ — ikisi de frontend'te yaşar, bu görev yalnız SQL'e dokunur.
--
-- GERİ ALMA (get_prereg_form'u ÖNCEKİ tanımına döndürmek için — ACL üçlü
-- revoke/grant AYNI kalır, `create or replace` mevcut ACL'i bozmaz):
--   20260826100000_g31_hukuki_metin_v2.sql:323-405 gövdesini AYNEN yeniden
--   çalıştır (`belgeler` sabit altı-slug jsonb_build_array'e döner).

-- ════════════════════════════════════════════════════════════════════
-- get_prereg_form — belgeler artık document_catalog'dan gelir (E11).
-- ════════════════════════════════════════════════════════════════════

create or replace function public.get_prereg_form(p_kod text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_kod text := nullif(trim(coalesce(p_kod, '')), '');
  v_org_id uuid;
  v_org_name text;
  v_org_phone text;
  v_org_address text;
  v_org_status text;
  v_is_open boolean;
  v_period text;
  v_notice text;
  v_kvkk_surum text;
  v_kvkk_icerik text;
  v_sensitive_surum text;
  v_sensitive_icerik text;
begin
  if v_kod is null then
    return jsonb_build_object('acik', false);
  end if;

  select o.id, o.name, o.phone, o.address, o.status, ps.is_open, ps.period, ps.notice
    into v_org_id, v_org_name, v_org_phone, v_org_address, v_org_status, v_is_open, v_period, v_notice
  from organizations o
  left join prereg_settings ps on ps.organization_id = o.id
  where o.slug = v_kod or ps.prereg_code = v_kod
  limit 1;

  if v_org_id is null
     or v_org_status <> 'active'
     or coalesce(v_is_open, false) = false
     or not exists (
       select 1 from subscriptions s
       where s.organization_id = v_org_id and s.status in ('active', 'trialing')
     )
     or not public.effective_feature(v_org_id, 'lottery')
  then
    return jsonb_build_object('acik', false);
  end if;

  select lt.surum, lt.icerik into v_kvkk_surum, v_kvkk_icerik
  from legal_texts lt
  where lt.organization_id = v_org_id and lt.consent_type = 'kvkk_aydinlatma'
  order by lt.yayinlandi_at desc, lt.id desc
  limit 1;

  select lt.surum, lt.icerik into v_sensitive_surum, v_sensitive_icerik
  from legal_texts lt
  where lt.organization_id = v_org_id and lt.consent_type = 'health_data'
  order by lt.yayinlandi_at desc, lt.id desc
  limit 1;

  return jsonb_build_object(
    'acik', true,
    'okul_adi', v_org_name,
    'okul_telefon', v_org_phone,
    'okul_adres', v_org_address,
    'donem', v_period,
    'notice', v_notice,
    'kvkk_metni', case when v_kvkk_surum is null then null
      else jsonb_build_object('surum', v_kvkk_surum, 'icerik', v_kvkk_icerik) end,
    'ozel_nitelikli_metni', case when v_sensitive_surum is null then null
      else jsonb_build_object('surum', v_sensitive_surum, 'icerik', v_sensitive_icerik) end,
    -- E11: sabit altı-slug listesi KALDIRILDI. Okulun kendi kataloğundan,
    -- yalnız YAYINDA ve ZORUNLU türler — koşullu türler (RAM raporu gibi)
    -- ön kayıtta listelenmez (özel eğitim beyanı henüz alınmamıştır).
    'belgeler', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'doc_type', dc.doc_type,
        'etiket',   dc.etiket,
        'aciklama', dc.aciklama
      ) order by dc.sira), '[]'::jsonb)
      from document_catalog dc
      where dc.organization_id = v_org_id
        and dc.aktif
        and dc.zorunluluk = 'zorunlu'
    )
  );
end;
$$;
-- ACL TEKRAR basılır (İŞ 2 turu Zorunlular maddesi — `create or replace`
-- fonksiyon ACL'sini teknik olarak DEĞİŞTİRMEZ ama kart HER create-or-
-- replace'in ardından açık bir tekrar İSTİYOR). Mevcut yetkiler BİREBİR
-- (20260825150000_g30_on_kayit_sema.sql:332-335) — genişletilmedi.
revoke execute on function public.get_prereg_form(text) from public;
revoke execute on function public.get_prereg_form(text) from anon;
revoke execute on function public.get_prereg_form(text) from authenticated;
grant  execute on function public.get_prereg_form(text) to service_role;
