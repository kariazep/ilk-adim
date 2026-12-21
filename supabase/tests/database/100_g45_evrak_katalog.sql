-- G45 Faz 1 Görev 1 — document_catalog tablosu, varsayılan set ve yeni-org
-- trigger'ı. İskelet: 34_child_documents.sql (iki-org + rol-daraltmalı RLS +
-- grant-seviyesi değişmezlik kalıbı). Fikstür (Y5-4b): A okulunda kurucu, B
-- okulunda kurucu; öğretmen ve veli üyelikleri kalktı.

begin;
create extension if not exists pgtap with schema extensions;
select plan(29); -- Y5-4b: 32→29 — öğretmen ve veli iddiaları (16, 17, 19) ve iki rol dışı üyelik kalktı (rol dışı üyelik yalnız 147 duman dosyasında) · Y3-4a: 33→32 — mfa_aal2_kapisi varlık iddiası (#18) düştü: politika katmanı söküldü · Y5-3: 32→32 — öğretmenin kataloğu okuma olumlusu (16) olumsuza çevrildi

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaaa100-0000-0000-0000-000000000001','authenticated','authenticated','owner-a100@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','ddddd100-0000-0000-0000-000000000001','authenticated','authenticated','owner-b100@test.local', now());

insert into organizations (id, name, slug) values
  ('10010101-1010-1010-1010-101010101011','Okul A100','okul-a100-test'),
  ('10010101-1010-1010-1010-101010101012','Okul B100','okul-b100-test');

insert into organization_members (organization_id, user_id, role) values
  ('10010101-1010-1010-1010-101010101011','aaaaa100-0000-0000-0000-000000000001','owner'),
  ('10010101-1010-1010-1010-101010101012','ddddd100-0000-0000-0000-000000000001','owner');

-- ── Yapı ────────────────────────────────────────────────────────────
select has_table('public','document_catalog','document_catalog tablosu var');                            -- 1
select is(
  (select c.relrowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace
   where n.nspname='public' and c.relname='document_catalog'),
  true, 'document_catalog RLS açık');                                                                     -- 2
select col_is_pk('public','document_catalog',array['organization_id','doc_type'],
  'birincil anahtar (organization_id, doc_type)');                                                        -- 3

-- ── Yeni-org trigger'ı: dokuz varsayılan satır ──────────────────────
select is(
  (select count(*)::int from document_catalog where organization_id='10010101-1010-1010-1010-101010101011'),
  9, 'yeni org dokuz varsayılan belge türüyle doğar');                                                     -- 4
select is(
  (select count(*)::int from document_catalog
   where organization_id='10010101-1010-1010-1010-101010101011' and zorunluluk='zorunlu'),
  5, 'beş tür zorunlu doğar');                                                                             -- 5
select is(
  (select zorunluluk from document_catalog
   where organization_id='10010101-1010-1010-1010-101010101011' and doc_type='ram-heyet-raporu'),
  'kosullu', 'RAM raporu koşullu doğar');                                                                  -- 6
select is(
  (select kosul from document_catalog
   where organization_id='10010101-1010-1010-1010-101010101011' and doc_type='ram-heyet-raporu'),
  'ozel_egitim', 'RAM raporunun koşulu ozel_egitim');                                                      -- 7
select is(
  (select dosya_izinli from document_catalog
   where organization_id='10010101-1010-1010-1010-101010101011' and doc_type='asi-karti'),
  false, 'aşı kartında tarama varsayılan olarak kapalı');                                                  -- 8
select is(
  (select count(*)::int from document_catalog
   where organization_id='10010101-1010-1010-1010-101010101011' and aktif=false),
  3, 'üç eski tür pasif doğar');                                                                           -- 9
select is(
  (select bool_and(sistem_turu) from document_catalog
   where organization_id='10010101-1010-1010-1010-101010101011'),
  true, 'varsayılan setin tamamı sistem türüdür');                                                         -- 10

-- ── CHECK'ler ───────────────────────────────────────────────────────
select throws_ok($$
  insert into document_catalog (organization_id, doc_type, etiket, kisa_etiket, zorunluluk)
  values ('10010101-1010-1010-1010-101010101011','gecersiz-tur','Etiket','Kısa','yok-boyle')
$$, '23514', null, 'bilinmeyen zorunluluk değeri CHECK ile reddedilir');                                   -- 11
select throws_ok($$
  insert into document_catalog (organization_id, doc_type, etiket, kisa_etiket, zorunluluk, kosul)
  values ('10010101-1010-1010-1010-101010101011','kosulsuz-tur','Etiket','Kısa','kosullu',null)
$$, '23514', null, 'koşullu tür koşulsuz eklenemez');                                                      -- 12
select throws_ok($$
  insert into document_catalog (organization_id, doc_type, etiket, kisa_etiket, zorunluluk, kosul)
  values ('10010101-1010-1010-1010-101010101011','fazla-kosul','Etiket','Kısa','zorunlu','ozel_egitim')
$$, '23514', null, 'zorunlu türe koşul yazılamaz');                                                        -- 13
select throws_ok($$
  insert into document_catalog (organization_id, doc_type, etiket, kisa_etiket)
  values ('10010101-1010-1010-1010-101010101011','BUYUK-HARF','Etiket','Kısa')
$$, '23514', null, 'slug biçimi (küçük harf, tire) zorunlu');                                              -- 14

-- ── RLS: izolasyon ve rol ───────────────────────────────────────────
set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaa100-0000-0000-0000-000000000001","role":"authenticated"}';
select is((select count(*)::int from document_catalog), 9,
  'owner yalnız kendi okulunun kataloğunu görür (B okulunu görmez)');                                      -- 15

-- (16)-(17) öğretmen ve veli okuma negatifleri Y5-4b'de üyelikleriyle birlikte kalktı (numara boş kalır).

reset role;
-- (18) mfa_aal2_kapisi varlık iddiası silindi (Y3-4a): politika katmanı söküldü, numara boş kalır.

-- ── (19)-(29) Katalog yazma RPC'leri (Görev 6 — save/delete_document_catalog;
-- Görev 6 düzeltme turu — Critical + Important x2 + Minor, bkz.
-- 20260903170000_g45_katalog_rpc_duzeltme.sql) ──────────────────────────
set local role authenticated;
-- (19) "öğretmen kataloğu değiştiremez" Y5-4b'de öğretmen üyeliğiyle birlikte kalktı (numara boş kalır).

set local request.jwt.claims = '{"sub":"aaaaa100-0000-0000-0000-000000000001","role":"authenticated"}';
-- Minor düzeltme: payload'a açıkça 'sistem_turu', false eklendi (düşmanca
-- deneme) — RPC bu anahtarı hiç okumaz, DB'deki true değeri korunmalı (22).
select lives_ok($$
  select public.save_document_catalog(jsonb_build_object(
    'organization_id','10010101-1010-1010-1010-101010101011',
    'doc_type','asi-karti','etiket','Aşı Kartı (güncel)','kisa_etiket','Aşı',
    'zorunluluk','istege_bagli','yenileme','tek_seferlik','son_tarih_gun',45,
    'dosya_izinli',false,'aktif',true,'sira',40,'sistem_turu',false))
$$, 'owner sistem türünün ayarlarını değiştirebilir');                                                     -- 20

select is(
  (select zorunluluk from document_catalog
   where organization_id='10010101-1010-1010-1010-101010101011' and doc_type='asi-karti'),
  'istege_bagli', 'zorunluluk güncellendi');                                                               -- 21

select is(
  (select sistem_turu from document_catalog
   where organization_id='10010101-1010-1010-1010-101010101011' and doc_type='asi-karti'),
  true, 'sistem_turu bayrağı istemciden EZİLEMEZ (düşmanca false denemesine rağmen)');                     -- 22

select throws_ok($$
  select public.delete_document_catalog(jsonb_build_object(
    'organization_id','10010101-1010-1010-1010-101010101011','doc_type','asi-karti'))
$$, 'gecersiz_durum', 'sistem türü silinemez');                                                            -- 23

select is(
  (public.save_document_catalog(jsonb_build_object(
    'organization_id','10010101-1010-1010-1010-101010101011',
    'etiket','Okul Özel Belgesi','kisa_etiket','Özel',
    'zorunluluk','istege_bagli','yenileme','tek_seferlik','son_tarih_gun',30,
    'dosya_izinli',true,'aktif',true,'sira',100))->>'doc_type'),
  'ozel-1', 'okul-özel tür için sunucu slug üretir');                                                      -- 24

-- CRITICAL düzeltme kilidi: istemci var olmayan bir doc_type icat ederek
-- sunucu-üretimi slug kuralını ATLAYAMAZ.
select throws_ok($$
  select public.save_document_catalog(jsonb_build_object(
    'organization_id','10010101-1010-1010-1010-101010101011',
    'doc_type','musteri-secti-boyle','etiket','Uydurma Tür','kisa_etiket','Uydur',
    'zorunluluk','istege_bagli','yenileme','tek_seferlik','son_tarih_gun',30,
    'dosya_izinli',true,'aktif',true,'sira',110))
$$, 'gecersiz_girdi', 'var olmayan doc_type ile satır uydurulamaz');                                       -- 25

-- Important düzeltme kilidi (NULL-tuzağı): zorunluluk/yenileme eksik
-- gönderildiğinde temiz gecersiz_girdi fırlamalı, ham not-null hatası DEĞİL.
select throws_ok($$
  select public.save_document_catalog(jsonb_build_object(
    'organization_id','10010101-1010-1010-1010-101010101011',
    'etiket','Zorunluluksuz','kisa_etiket','ZrnszYok',
    'yenileme','tek_seferlik','son_tarih_gun',30,
    'dosya_izinli',true,'aktif',true,'sira',120))
$$, 'gecersiz_girdi', 'zorunluluk eksikken NULL-tuzağına düşmeden reddedilir');                            -- 26

select throws_ok($$
  select public.save_document_catalog(jsonb_build_object(
    'organization_id','10010101-1010-1010-1010-101010101011',
    'etiket','Yenilemesiz','kisa_etiket','YnlmYok',
    'zorunluluk','istege_bagli','son_tarih_gun',30,
    'dosya_izinli',true,'aktif',true,'sira',130))
$$, 'gecersiz_girdi', 'yenileme eksikken NULL-tuzağına düşmeden reddedilir');                              -- 27

-- Important düzeltme kilidi: 'ozel-1'e bağlı bir child_documents kaydı
-- oluşturulur (superuser olarak, RLS dışı — fikstür kurulumu). KAPI 4
-- (child_documents guard) olmasa bu senaryo yalnız FK'nin ham 23503'üyle
-- kırılır; RPC temiz gecersiz_durum vermelidir.
reset role;
with c as (
  insert into children (organization_id, location_id, first_name, last_name, birth_date)
  select '10010101-1010-1010-1010-101010101011', l.id, 'Test', 'Cocuk', '2020-01-01'
  from locations l where l.organization_id = '10010101-1010-1010-1010-101010101011'
  limit 1
  returning id
)
insert into child_documents (organization_id, child_id, doc_type)
select '10010101-1010-1010-1010-101010101011', c.id, 'ozel-1' from c;

set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaa100-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok($$
  select public.delete_document_catalog(jsonb_build_object(
    'organization_id','10010101-1010-1010-1010-101010101011','doc_type','ozel-1'))
$$, 'gecersiz_durum', 'kaydı olan okul-özel tür silinemez');                                               -- 28

-- İkinci, kaydı OLMAYAN okul-özel tür ('ozel-1' artık dolu olduğundan sunucu
-- sıradaki 'ozel-2'yi üretir) — silinebilir olduğunu doğrulamayı sürdürür.
select public.save_document_catalog(jsonb_build_object(
  'organization_id','10010101-1010-1010-1010-101010101011',
  'etiket','Okul Özel Belgesi 2','kisa_etiket','Özel2',
  'zorunluluk','istege_bagli','yenileme','tek_seferlik','son_tarih_gun',30,
  'dosya_izinli',true,'aktif',true,'sira',101));

select lives_ok($$
  select public.delete_document_catalog(jsonb_build_object(
    'organization_id','10010101-1010-1010-1010-101010101011','doc_type','ozel-2'))
$$, 'kaydı olmayan okul-özel tür silinebilir');                                                            -- 29

-- ── (30)-(33) Faz 2 Görev 11 — Faz 1 kapanış raporu §5 md.5/md.7: sınır
-- kapısı RPC seviyesine taşındı + gereksiz indeks düşürüldü ────────────
-- Hedef 'asi-karti': mevcut sistem türü, yalnız update dalını sınar (yeni
-- satır üretme yan etkisi olmadan). Sınır değerleri packages/shared/src/
-- documents.ts katalogSchema VE document_catalog CHECK'leriyle (20260903
-- 100000_g45_evrak_katalog_sema.sql) BİREBİR aynı: son_tarih_gun [0,365],
-- etiket [2,80], kisa_etiket [2,20].
select throws_ok($$
  select public.save_document_catalog(jsonb_build_object(
    'organization_id','10010101-1010-1010-1010-101010101011',
    'doc_type','asi-karti','etiket','Aşı Kartı Sınır','kisa_etiket','AşıSnr',
    'zorunluluk','istege_bagli','yenileme','tek_seferlik','son_tarih_gun',400,
    'dosya_izinli',false,'aktif',true,'sira',40))
$$, 'gecersiz_girdi', 'son_tarih_gun 365''i aşınca (400) RPC kapısı gecersiz_girdi verir, ham 23514 sızmaz');   -- 30

-- ⚠ Brief taslağı bu assert'i "etiket = ''" ile tanımlıyordu ama boş dize
-- zaten yukarıdaki (satır ~95-111) NULL-tuzağı kontrolüyle (nullif(btrim(
-- ''),'') → NULL → 'v_etiket is null') BUGÜN BİLE gecersiz_girdi veriyor —
-- migrasyondan ÖNCE de yeşil çıkar, gerçek bir kırmızıyı sınamaz. Gerçek
-- kapsanmamış sınır: 2 karakterden KISA ama BOŞ OLMAYAN bir etiket
-- (nullif onu NULL'a çevirmez, NULL-tuzağı kontrolünü atlatır, doğrudan
-- tablo CHECK'ine düşer) — bu yüzden migrasyondan önce ham 23514 verir.
select throws_ok($$
  select public.save_document_catalog(jsonb_build_object(
    'organization_id','10010101-1010-1010-1010-101010101011',
    'doc_type','asi-karti','etiket','A','kisa_etiket','AşıSnr',
    'zorunluluk','istege_bagli','yenileme','tek_seferlik','son_tarih_gun',30,
    'dosya_izinli',false,'aktif',true,'sira',40))
$$, 'gecersiz_girdi', 'etiket 2 karakterden kısayken (1 karakter) RPC kapısı gecersiz_girdi verir, ham 23514 sızmaz'); -- 31

select throws_ok($$
  select public.save_document_catalog(jsonb_build_object(
    'organization_id','10010101-1010-1010-1010-101010101011',
    'doc_type','asi-karti','etiket','Aşı Kartı Sınır','kisa_etiket','ABCDEFGHIJABCDEFGHIJABCDEFGHIJ',
    'zorunluluk','istege_bagli','yenileme','tek_seferlik','son_tarih_gun',30,
    'dosya_izinli',false,'aktif',true,'sira',40))
$$, 'gecersiz_girdi', 'kisa_etiket 20 karakteri aşınca (30 karakter) RPC kapısı gecersiz_girdi verir, ham 23514 sızmaz'); -- 32

select hasnt_index('public','document_catalog','document_catalog_org_idx',
  'document_catalog_org_idx düşürüldü (bileşik PK (organization_id,doc_type) zaten soldan karşılıyor)'); -- 33

select * from finish();
rollback;
