begin;
create extension if not exists pgtap with schema extensions;
select plan(70); -- Y5-4b: 75→70 — rol dışı üyelik süpürmesi: öğretmen / veli / muhasebe üyelikleri, (34), (35) okur pozitifleri ve (59)–(61) rol kapısı iddiaları silindi

-- G26 Bölüm 4 Görev 1 — rıza altyapısı şeması: `legal_texts` tablosu (org
-- başına, rıza tipi başına sürümlü hukuki metin) + `save_legal_text` DEFINER
-- RPC'si + `consents.ip` kolonunun varlık/tip kanıtı (22_consents.sql'e ek —
-- bu dosyada tekrar edilmez). Kaynak: G26 Bölüm 4 Görev 1 görev kartı (Opus)
-- §2.5. İskelet: 62_uyari_sema.sql başlık yorumu ve Kurulum bölümü (başlık/K4/iki-org
-- fikstürü/plan(N) biçimi), 22_consents.sql (yazma-kilidi/RLS/ACL kalıpları — `consents`
-- tablosunun ÜÇ KAPI'sız/DEFINER-yalnız-yazma duruşuyla AYNI aile),
-- 54_drivers.sql (pg_constraint Yapı sorgu biçimi), 68_g26_erisim_grant.sql
-- Bölüm B (has_table_privilege/has_function_privilege biçimi).
--
-- ⚠ K4 (sahte-yeşil) kuralı — BAĞLAYICI: her NEGATİF assert'in AYNI dosyada
-- eşleşen POZİTİFİ var; fikstür kurulduktan HEMEN SONRA ve her senaryo
-- grubundan sonra org-scoped satır-sayısı sigorta assert'i VAR.
--
-- Fikstür: org A70 (owner + admin, ikisi de `status='active'`; Y5-4b:
-- teacher / parent / accounting kalktı) + org B70 (owner, çapraz-kiracı hedefi). ⚠
-- `subscriptions` satırı org A70'e BİLEREK AÇILMAZ — ÜÇ KAPI'sızlığın
-- davranışsal kanıtı (Bölüm D). Lokasyon fikstürü KURULMAZ (bu tabloda
-- `location_id` yok, 62_uyari_sema.sql Kurulum bölümündeki "Merkez" sorunu burada
-- YOK).
--
-- UUID öneki (dosya no 70): kullanıcılar aaaaaa70…/bbbbbb70…/cccccc70…/
-- dddddd70…/eeeeee70…/ffffff70…; org A70 70101010-…-101011, org B70
-- …101012. Bölüm sırası: fikstür → sigorta#0 → A. Yapı → B. Kısıt
-- negatifleri (postgres, RLS bypass) → C. RLS izolasyon + yazma kilidi +
-- ACL (authenticated/anon) → D. save_legal_text davranışı (authenticated).

-- ════════════════════════════════════════════════════════════════════
-- Kurulum (postgres rolü; RLS bypass).
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaaaa70-0000-0000-0000-000000000001','authenticated','authenticated','owner-a70@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','dddddd70-0000-0000-0000-000000000001','authenticated','authenticated','owner-b70@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','eeeeee70-0000-0000-0000-000000000001','authenticated','authenticated','admin-a70@test.local', now());

insert into organizations (id, name, slug) values
  ('70101010-1010-1010-1010-101010101011','Okul A70','okul-a70-test'),
  ('70101010-1010-1010-1010-101010101012','Okul B70','okul-b70-test');

insert into organization_members (organization_id, user_id, role, status) values
  ('70101010-1010-1010-1010-101010101011','aaaaaa70-0000-0000-0000-000000000001','owner','active'),
  ('70101010-1010-1010-1010-101010101011','eeeeee70-0000-0000-0000-000000000001','admin','active'),
  ('70101010-1010-1010-1010-101010101012','dddddd70-0000-0000-0000-000000000001','owner','active');

-- ⚠ subscriptions satırı org A70'e BİLEREK AÇILMAZ (yukarıdaki başlık notu —
-- Bölüm D'nin ÜÇ KAPI'sızlık kanıtı bu eksikliğe DAYANIR).

insert into legal_texts (organization_id, consent_type, surum, icerik, created_by) values
  ('70101010-1010-1010-1010-101010101011','kvkk_aydinlatma','v0-test','Fikstur icerigi A70.','aaaaaa70-0000-0000-0000-000000000001'),
  ('70101010-1010-1010-1010-101010101012','kvkk_aydinlatma','v0-test','Fikstur icerigi B70.','dddddd70-0000-0000-0000-000000000001');

-- ════════════════════════════════════════════════════════════════════
-- Sigorta #0 — fikstür kurulduktan HEMEN SONRA (K4 gereği).
-- ════════════════════════════════════════════════════════════════════
select results_eq(
  $$select count(*)::int from legal_texts
     where organization_id in ('70101010-1010-1010-1010-101010101011','70101010-1010-1010-1010-101010101012')$$,
  array[2], 'sigorta#0: fikstur sonrasi legal_texts satir sayisi 2 (1 org A70 + 1 org B70)'); -- 1

-- ════════════════════════════════════════════════════════════════════
-- A. Yapı.
-- ════════════════════════════════════════════════════════════════════
select has_table('public','legal_texts','legal_texts tablosu var'); -- 2
select is(
  (select c.relrowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace
   where n.nspname='public' and c.relname='legal_texts'),
  true, 'legal_texts RLS acik'); -- 3
select has_column('public','legal_texts','organization_id','legal_texts.organization_id kolonu var'); -- 4
select has_column('public','legal_texts','id','legal_texts.id kolonu var'); -- 5
select has_column('public','legal_texts','consent_type','legal_texts.consent_type kolonu var'); -- 6
select has_column('public','legal_texts','surum','legal_texts.surum kolonu var'); -- 7
select has_column('public','legal_texts','icerik','legal_texts.icerik kolonu var'); -- 8
select has_column('public','legal_texts','yayinlandi_at','legal_texts.yayinlandi_at kolonu var'); -- 9
select has_column('public','legal_texts','created_by','legal_texts.created_by kolonu var'); -- 10
select has_column('public','legal_texts','created_at','legal_texts.created_at kolonu var'); -- 11
select col_type_is('public','legal_texts','consent_type','text','legal_texts.consent_type tipi text'); -- 12
select col_type_is('public','legal_texts','yayinlandi_at','timestamp with time zone','legal_texts.yayinlandi_at tipi timestamptz'); -- 13
select hasnt_column('public','legal_texts','updated_at','Yapi (bilincli karar): legal_texts.updated_at kolonu YOK (satirlar immutable - kaydet=yayinla)'); -- 14
select hasnt_column('public','legal_texts','location_id','Yapi (bilincli karar): legal_texts.location_id kolonu YOK (org-duzeyi yapilandirma tablosu)'); -- 15
select hasnt_column('public','legal_texts','deleted_at','Yapi (bilincli karar): legal_texts.deleted_at kolonu YOK (hukuki metin surumu silinmez)'); -- 16
select ok(
  exists(select 1 from pg_constraint where conname='legal_texts_surum_unique' and contype='u'),
  'Yapi: legal_texts_surum_unique UNIQUE kisiti var (organization_id, consent_type, surum)'); -- 17
select ok(
  exists(select 1 from pg_constraint where conname='legal_texts_org_id_unique' and contype='u'),
  'Yapi: legal_texts_org_id_unique UNIQUE kisiti var (organization_id, id) - gelecekteki bilesik-FK cipasi'); -- 18
select isnt_empty(
  $$select indexname from pg_indexes where schemaname='public' and tablename='legal_texts'
    and indexname='legal_texts_organization_id_consent_type_yayinlandi_at_idx'$$,
  'legal_texts (organization_id, consent_type, yayinlandi_at desc) indexi var'); -- 19
select has_function('public','save_legal_text', array['jsonb'], 'save_legal_text(jsonb) fonksiyonu var'); -- 20

-- ════════════════════════════════════════════════════════════════════
-- B. Kısıt negatifleri (postgres rolünde, RLS bypass) + K4 pozitif eşleri.
--    Bu bölüm sonunda org A70 satır sayısı 4 (SABİT — Bölüm C/D bu sayıyla
--    başlar).
-- ════════════════════════════════════════════════════════════════════

-- G26 Bölüm 4 Görev 7 (M7) — 3. argüman (beklenen mesaj) ÖNCEDEN `null`'du
-- (mesaj kontrolü atlanıyordu, HANGİ CHECK'in patladığı doğrulanmıyordu).
-- consent_type kolonundaki satır-içi (isimsiz) CHECK, Postgres'in kendi
-- adlandırma kuralıyla `legal_texts_consent_type_check` olur (20260819100000:75).
select throws_ok(
  $$insert into legal_texts (organization_id, consent_type, surum, icerik, created_by) values
    ('70101010-1010-1010-1010-101010101011','iletisim','v0-invalid','Gecersiz tur deneme icerigi.','aaaaaa70-0000-0000-0000-000000000001')$$,
  '23514', 'new row for relation "legal_texts" violates check constraint "legal_texts_consent_type_check"',
  'CHECK (negatif): consent_type "iletisim" liste disi -> legal_texts_consent_type_check ihlali'); -- 21
-- ⚠ consent_type BİLEREK "photo" DEĞİL: Bölüm D bu tipi kendi tarihçe
-- senaryosunda (D1/D18a) tam 2 satırla sayar; burada "photo" kullanılsaydı
-- Bölüm D'nin satır-sayısı sigortaları (73) kayardı.
select lives_ok(
  $$insert into legal_texts (organization_id, consent_type, surum, icerik, created_by) values
    ('70101010-1010-1010-1010-101010101011','health_data','v0-b1-check','Gecerli health_data icerigi (B1 CHECK pozitif esi).','aaaaaa70-0000-0000-0000-000000000001')$$,
  'CHECK (K4 pozitif esi): consent_type "health_data" gecerli -> lives_ok'); -- 22
select is(
  (select count(*)::int from legal_texts where organization_id='70101010-1010-1010-1010-101010101011'),
  2, 'sigorta (B1): consent_type grubu sonrasi org A70 satir sayisi 2'); -- 23

select throws_ok(
  $$insert into legal_texts (organization_id, consent_type, surum, icerik, created_by) values
    ('70101010-1010-1010-1010-101010101011','kvkk_aydinlatma','v0-test','Mukerrer surum deneme icerigi.','aaaaaa70-0000-0000-0000-000000000001')$$,
  '23505', null, 'UNIQUE (negatif): ayni (org,consent_type,surum) [kvkk_aydinlatma,v0-test] ikinci INSERT -> legal_texts_surum_unique ihlali'); -- 24
select lives_ok(
  $$insert into legal_texts (organization_id, consent_type, surum, icerik, created_by) values
    ('70101010-1010-1010-1010-101010101011','kvkk_aydinlatma','v0-test-2','Farkli surum icerigi.','aaaaaa70-0000-0000-0000-000000000001')$$,
  'UNIQUE (K4 pozitif esi): FARKLI surum (v0-test-2) ile INSERT serbest -> lives_ok'); -- 25
select is(
  (select count(*)::int from legal_texts where organization_id='70101010-1010-1010-1010-101010101011'),
  3, 'sigorta (B2): mukerrer-surum grubu sonrasi org A70 satir sayisi 3'); -- 26

-- M7 — 3. argüman ARTIK beklenen mesajı taşıyor (kısıt adı YALNIZ açıklamada
-- değil, GERÇEK hata mesajında da doğrulanıyor).
select throws_ok(
  $$insert into legal_texts (organization_id, consent_type, surum, icerik, created_by) values
    ('70101010-1010-1010-1010-101010101011','kvkk_aydinlatma','','Bos surum deneme icerigi.','aaaaaa70-0000-0000-0000-000000000001')$$,
  '23514', 'new row for relation "legal_texts" violates check constraint "legal_texts_surum_check"',
  'CHECK (negatif): bos surum degeri -> legal_texts_surum_check ihlali'); -- 27
select is(
  (select count(*)::int from legal_texts where organization_id='70101010-1010-1010-1010-101010101011'),
  3, 'sigorta (B3): bos-surum grubu sonrasi org A70 hala 3 satir (basarisiz insert satir eklemedi)'); -- 28

-- M7 — 3. argüman ARTIK beklenen mesajı taşıyor (bkz. yukarıdaki 21 numarali
-- assert'in yorumu).
select throws_ok(
  $$insert into legal_texts (organization_id, consent_type, surum, icerik, created_by) values
    ('70101010-1010-1010-1010-101010101011','health_data','v0-health',repeat('x',20001),'aaaaaa70-0000-0000-0000-000000000001')$$,
  '23514', 'new row for relation "legal_texts" violates check constraint "legal_texts_icerik_check"',
  'CHECK (negatif): icerik 20001 karakter -> legal_texts_icerik_check ihlali'); -- 29
select lives_ok(
  $$insert into legal_texts (organization_id, consent_type, surum, icerik, created_by) values
    ('70101010-1010-1010-1010-101010101011','health_data','v0-health',repeat('x',20000),'aaaaaa70-0000-0000-0000-000000000001')$$,
  'CHECK (K4 pozitif esi): icerik TAM 20000 karakter -> lives_ok'); -- 30
select is(
  (select count(*)::int from legal_texts where organization_id='70101010-1010-1010-1010-101010101011'),
  4, 'sigorta (B4): icerik-uzunluk grubu sonrasi org A70 satir sayisi 4'); -- 31

-- ════════════════════════════════════════════════════════════════════
-- C. RLS izolasyon + yazma kilidi + ACL (authenticated/anon rolünde). Veri
--    bu noktadan sonra SABİT: org A70 legal_texts=4, org B70=1.
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa70-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is(
  (select count(*)::int from legal_texts),
  4, 'izolasyon (K4 pozitif): owner A70 org A70 nin TUM legal_texts satirlarini (4) gorur'); -- 32
select is(
  (select count(*)::int from legal_texts where organization_id='70101010-1010-1010-1010-101010101012'),
  0, 'izolasyon (negatif): owner A70 org B70 nin satirini GOREMEZ'); -- 33

-- Y5-4b: (34) teacher ve (35) parent üye-okur pozitifleri silindi (açık politika, F7).

select set_config('request.jwt.claims','{"sub":"dddddd70-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is(
  (select count(*)::int from legal_texts),
  1, 'capraz teyit: owner B70 YALNIZ org B70 nin 1 satirini gorur'); -- 36
reset role;

-- ⚠ `consents`'ten FARKLI (o tablo anon'a `grant all` verir, yalnız RLS
-- filtreler): `legal_texts` anon'dan TÜM yetkiyi REVOKE eder (Adım 4) —
-- bu yüzden `select count(*)` GRANT katmaninda 42501 ile REDDEDİLİR, RLS'e
-- hiç varmaz (ampirik doğrulandı — `is(count,0)` ile yazılsaydı test
-- "permission denied for table legal_texts" hatasıyla ÇÖKERDİ).
set local role anon;
select throws_ok(
  $$select count(*) from legal_texts$$,
  '42501', 'permission denied for table legal_texts',
  'anon rolu legal_texts e SELECT dahi DENEYEMEZ (grant yok - RLS e varmadan reddedilir)'); -- 37
reset role;

-- Yazma kilidi (owner A70, authenticated) — owner bile clienttan YAZAMAZ.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa70-0000-0000-0000-000000000001","role":"authenticated"}', true);

-- ⚠ consents'ten FARKLI (o tablo authenticated'a `grant all` verir, RLS
-- policy'siz INSERT/UPDATE/DELETE'i grant katmanini gecip RLS katmaninda
-- reddeder -> "new row violates row-level security policy"): legal_texts
-- authenticated'a YALNIZ select grant eder (Adım 4) — insert/update/delete
-- GRANT KATMANINDA reddedilir (42501 "permission denied for table"), RLS'e
-- hiç varmaz. Bu, consents'ten DAHA GÜÇLÜ bir savunma-derinliği (iki katman)
-- — ampirik doğrulandı (RLS-mesajı beklenen ilk taslak test KIRILDI).
select throws_ok(
  $$insert into legal_texts (organization_id, consent_type, surum, icerik, created_by) values
    ('70101010-1010-1010-1010-101010101011','photo','v-client-yazma','Client yazma deneme icerigi.','aaaaaa70-0000-0000-0000-000000000001')$$,
  '42501', 'permission denied for table legal_texts',
  'yazma kilidi: owner bile clienttan legal_texts e INSERT edemez (grant katmaninda reddedilir - DEFINER RPC isi)'); -- 38

select throws_ok(
  $$update legal_texts set surum = 'hack-denemesi' where organization_id = '70101010-1010-1010-1010-101010101011'$$,
  '42501', 'permission denied for table legal_texts',
  'yazma kilidi: client UPDATE dener - authenticated a UPDATE grant i hic YOK -> grant katmaninda reddedilir'); -- 39
select is(
  (select count(*)::int from legal_texts where organization_id='70101010-1010-1010-1010-101010101011' and surum='hack-denemesi'),
  0, 'yazma kilidi: UPDATE 0 satir etkiledi (gercek degisiklik DEFINER RPC isi)'); -- 40

select throws_ok(
  $$delete from legal_texts where organization_id = '70101010-1010-1010-1010-101010101011'$$,
  '42501', 'permission denied for table legal_texts',
  'yazma kilidi: client DELETE dener - authenticated a DELETE grant i hic YOK -> grant katmaninda reddedilir'); -- 41
select is(
  (select count(*)::int from legal_texts where organization_id='70101010-1010-1010-1010-101010101011'),
  4, 'yazma kilidi: DELETE 0 satir etkiledi (org A70 hala 4 satir - hicbiri silinmedi)'); -- 42
reset role;

select is(has_table_privilege('anon','public.legal_texts','SELECT'), false,
  'ACL: anon legal_texts e SELECT dahi yapamaz'); -- 43
select is(has_table_privilege('authenticated','public.legal_texts','SELECT'), true,
  'ACL (K4 pozitif esi): authenticated legal_texts e SELECT yapabilir'); -- 44
select is(has_table_privilege('authenticated','public.legal_texts','INSERT'), false,
  'ACL: authenticated legal_texts e INSERT yapamaz'); -- 45
select is(has_table_privilege('authenticated','public.legal_texts','UPDATE'), false,
  'ACL: authenticated legal_texts i UPDATE edemez'); -- 46
select is(has_table_privilege('authenticated','public.legal_texts','DELETE'), false,
  'ACL: authenticated legal_texts tan DELETE edemez'); -- 47
select is(has_table_privilege('authenticated','public.legal_texts','TRUNCATE'), false,
  'ACL: authenticated legal_texts i TRUNCATE edemez (68 numarali kor-tarama bekcisiyle ayni sonuc)'); -- 48
select is(has_table_privilege('service_role','public.legal_texts','TRUNCATE'), true,
  'ACL: service_role legal_texts i TRUNCATE edebilir (G26 Bolum 1 bilincli durusu)'); -- 49

select is(has_function_privilege('anon','public.save_legal_text(jsonb)','EXECUTE'), false,
  'ACL: anon save_legal_text i cagiramaz'); -- 50
select is(has_function_privilege('authenticated','public.save_legal_text(jsonb)','EXECUTE'), true,
  'ACL (K4 pozitif esi): authenticated save_legal_text i cagirabilir'); -- 51

-- ════════════════════════════════════════════════════════════════════
-- D. save_legal_text davranışı (authenticated rolünde, jwt claims ile).
--    throws_ok 4-argümanlı formda ('P0001', mesaj) — 22_consents.sql başlık
--    yorumundaki kalıcı ders (42501/P0001 ikisi de 5 karakter, sqlstate belirsizliği).
-- ════════════════════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa70-0000-0000-0000-000000000001","role":"authenticated"}', true);

select lives_ok(
  $$select public.save_legal_text(jsonb_build_object(
      'organizationId','70101010-1010-1010-1010-101010101011',
      'consentType','photo',
      'surum','v1.0-test',
      'icerik','Test icerigi bir - G26 Bolum 4 Gorev 1 pgTAP testi.'
  ))$$,
  'mutlu yol: owner A70 yayimlar, basarili olur'); -- 52

select is(
  (select count(*)::int from legal_texts where organization_id='70101010-1010-1010-1010-101010101011' and consent_type='photo' and surum='v1.0-test'),
  1, 'mutlu yol: photo/v1.0-test satiri dogdu'); -- 53
select ok(
  (select created_by='aaaaaa70-0000-0000-0000-000000000001'::uuid and yayinlandi_at is not null
     from legal_texts where organization_id='70101010-1010-1010-1010-101010101011' and consent_type='photo' and surum='v1.0-test'),
  'mutlu yol (K4 pozitif): created_by=owner auth.uid(), yayinlandi_at dolu'); -- 54
select is(
  (select count(*)::int from audit_log
    where action='legal_text.published'
      and entity_id=(select id from legal_texts where organization_id='70101010-1010-1010-1010-101010101011' and consent_type='photo' and surum='v1.0-test')),
  1, 'audit_log a legal_text.published TEK kayit yazildi'); -- 55
select is(
  (select diff ? 'icerik' from audit_log
    where action='legal_text.published'
      and entity_id=(select id from legal_texts where organization_id='70101010-1010-1010-1010-101010101011' and consent_type='photo' and surum='v1.0-test')),
  false, 'audit diff inde icerik METNI YOK (veri minimizasyonu)'); -- 56
select is(
  (select diff->>'icerik_uzunluk' from audit_log
    where action='legal_text.published'
      and entity_id=(select id from legal_texts where organization_id='70101010-1010-1010-1010-101010101011' and consent_type='photo' and surum='v1.0-test')),
  (char_length('Test icerigi bir - G26 Bolum 4 Gorev 1 pgTAP testi.'))::text,
  'audit diff.icerik_uzunluk dogru uzunlugu tasir'); -- 57
select is(
  (select count(*)::int from legal_texts where organization_id='70101010-1010-1010-1010-101010101011'),
  5, 'sigorta (D mutlu-yol): org A70 toplam legal_texts satiri 5'); -- 58

-- Y5-4b: (59) teacher, (60) accounting, (61) parent rol kapısı iddiaları silindi.

select set_config('request.jwt.claims','{"sub":"aaaaaa70-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.save_legal_text(jsonb_build_object('organizationId','70101010-1010-1010-1010-101010101012','consentType','photo','surum','v-cross-deneme','icerik','Capraz org deneme icerigi.'))$$,
  'P0001','yetkisiz','capraz-org: owner A70, org B70 kimligiyle -> yetkisiz (current_role null -> yetkisiz, bilgi sizdirmaz)'); -- 62

-- G55 Dalga 4: admin A70 org.privacy'den GECER (KARAR-019) - bu yuzden admin
-- artik bu rol-reddi grubunda DEGIL, kendi pozitif cagrisi dosyanin SONUNA
-- (final sigortadan once, -- 74) tasindi. Kalan UC rol (teacher/accounting/
-- parent) + capraz-org owner HALA basarisiz.
select is(
  (select count(*)::int from legal_texts where organization_id='70101010-1010-1010-1010-101010101011'),
  5, 'sigorta (D rol-reddi): org A70 hala 5 satir (teacher/accounting/parent/capraz-org rol-reddi cagrilarindan hicbiri basarili olmadi - admin G55 ile ayri sinandi)'); -- 63

select throws_ok(
  $$select public.save_legal_text(jsonb_build_object('organizationId','70101010-1010-1010-1010-101010101011','consentType','kvkk_aydinlatma','surum','v0-test','icerik','Mukerrer deneme icerigi.'))$$,
  'P0001','gecersiz_girdi','mukerrer (org,consent_type,surum) [kvkk_aydinlatma,v0-test zaten var] -> gecersiz_girdi'); -- 64
select throws_ok(
  $$select public.save_legal_text(jsonb_build_object('organizationId','70101010-1010-1010-1010-101010101011','consentType','iletisim','surum','v-gecersiz','icerik','Gecersiz tur deneme icerigi.'))$$,
  'P0001','gecersiz_girdi','gecersiz consentType (iletisim) -> gecersiz_girdi'); -- 65
select throws_ok(
  $$select public.save_legal_text(jsonb_build_object('organizationId','abc','consentType','photo','surum','v-format','icerik','Format deneme icerigi.'))$$,
  'P0001','gecersiz_girdi','bicimsiz organizationId (abc) -> gecersiz_girdi'); -- 66
select throws_ok(
  $$select public.save_legal_text(jsonb_build_object('organizationId','70101010-1010-1010-1010-101010101011','consentType','photo','surum','   ','icerik','Bos surum deneme icerigi.'))$$,
  'P0001','gecersiz_girdi','surum yalniz bosluk -> gecersiz_girdi'); -- 67
select throws_ok(
  $$select public.save_legal_text(jsonb_build_object('organizationId','70101010-1010-1010-1010-101010101011','consentType','photo','surum','v-bos-icerik','icerik',''))$$,
  'P0001','gecersiz_girdi','bos icerik -> gecersiz_girdi'); -- 68
select throws_ok(
  $$select public.save_legal_text(jsonb_build_object('organizationId','70101010-1010-1010-1010-101010101011','consentType','photo','surum','v-uzun-icerik','icerik',repeat('y',20001)))$$,
  'P0001','gecersiz_girdi','icerik 20001 karakter -> gecersiz_girdi'); -- 69

select is(
  (select count(*)::int from legal_texts where organization_id='70101010-1010-1010-1010-101010101011'),
  5, 'sigorta (D girdi-reddi): org A70 hala 5 satir (hicbir girdi-dogrulama reddi cagrisi basarili olmadi)'); -- 70

-- Belirlenirlik düzeltmesi (test-only, superuser): Postgres'te `now()` AYNI
-- transaction icinde SABİTTİR (transaction_timestamp semantiği) — bu pgTAP
-- dosyasının tamamı TEK transaction'da koştuğundan v1.0-test ve v1.1-test
-- AYNI yayinlandi_at'i alırdı, "en yeni" testini (74) belirsiz kılardı
-- (ampirik doğrulandı). v1.0-test'i geriye çekmek PRODUCTION davranışını
-- DEĞİŞTİRMEZ — gerçek RPC çağrıları her biri KENDİ transaction'ında
-- gerçekten farklı `now()` alır; bu yalnız fikstür belirlenirliğidir.
reset role;
update legal_texts set yayinlandi_at = now() - interval '1 hour'
 where organization_id='70101010-1010-1010-1010-101010101011' and consent_type='photo' and surum='v1.0-test';
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa70-0000-0000-0000-000000000001","role":"authenticated"}', true);

select lives_ok(
  $$select public.save_legal_text(jsonb_build_object('organizationId','70101010-1010-1010-1010-101010101011','consentType','photo','surum','v1.1-test','icerik','Ikinci surum - tarihce testi.'))$$,
  'tarihce: AYNI (org,consent_type) FARKLI surum (v1.1-test) ile IKINCI satir basariyla acilir'); -- 71
select is(
  (select count(*)::int from legal_texts where organization_id='70101010-1010-1010-1010-101010101011' and consent_type='photo'),
  2, 'tarihce: photo tipinde org A70 icin toplam 2 satir (v1.0-test + v1.1-test)'); -- 72
-- G26 Bölüm 4 Görev 7 (M6) — açıklama önceden "SİLİNMEDİ/DEĞİŞMEDİ" diyordu
-- ama assert yalnız `exists(...)` bakıyordu (satır varlığı) — "DEĞİŞMEDİ"
-- İDDİASI KANITLANMIYORDU. Seçenek (b): icerik/surum EŞİTLİĞİ eklendi (satır
-- 260-267'deki save_legal_text çağrısının yazdığı ORİJİNAL icerik ile
-- birebir karşılaştırılır). `yayinlandi_at` BİLEREK bu eşitliğin DIŞINDA
-- bırakıldı — o alan satır 356-357'de test fikstürünün KENDİSİ tarafından
-- (belirlenirlik için, o bloğun başlık yorumu) BİLEREK değiştiriliyor; RPC'nin
-- bir satırı SESSİZCE değiştirmediğini kanıtlamak için doğru ölçüt icerik/
-- surum'dur (legal_texts'in "immutable satır" tasarımının gerçek testi).
select ok(
  (select surum from legal_texts where organization_id='70101010-1010-1010-1010-101010101011' and consent_type='photo' order by yayinlandi_at desc limit 1) = 'v1.1-test'
  and exists(
    select 1 from legal_texts
    where organization_id='70101010-1010-1010-1010-101010101011' and consent_type='photo' and surum='v1.0-test'
      and icerik='Test icerigi bir - G26 Bolum 4 Gorev 1 pgTAP testi.'
  ),
  'tarihce (K4 pozitif): en yeni surum v1.1-test (yayinlandi_at desc); eski v1.0-test satiri SILINMEDI ve icerik/surum DEGISMEDI (yayinlandi_at haric - o alan fikstur belirlenirligi icin BILEREK guncellendi, bkz. yukaridaki blok yorumu)'); -- 73

-- G55 Dalga 4 (TASINDI) — admin A70 org.privacy'den artik GECER (KARAR-019).
-- Bu cagri BILEREK burada, tarihce testlerinden (71-73) SONRA, final sigortadan
-- (75) HEMEN ONCE: legal_texts.yayinlandi_at DEFAULT now() kullanir ve tum
-- dosya TEK transaction'da kostugundan (yukaridaki "Belirlenirlik duzeltmesi"
-- blogu) admin'in satiri buraya tasinmasaydi v1.1-test ile AYNI now() degerini
-- alir, 73'un "en yeni surum" iddiasini BELIRSIZLESTIRIRDI (tie). Burada
-- calisirsa hicbir "en yeni surum" iddiasi bu satiri GORMEZ.
select set_config('request.jwt.claims','{"sub":"eeeeee70-0000-0000-0000-000000000001","role":"authenticated"}', true);
select lives_ok(
  $$select public.save_legal_text(jsonb_build_object('organizationId','70101010-1010-1010-1010-101010101011','consentType','photo','surum','v-admin-deneme','icerik','Admin deneme icerigi.'))$$,
  'admin A70 org.privacy GECER - G55 KARAR-019'); -- 74

select is(
  (select count(*)::int from legal_texts where organization_id='70101010-1010-1010-1010-101010101011'),
  7, 'sigorta (final): tum Bolum D sonrasi org A70 toplam legal_texts satiri 7 (owner v1.0-test+v1.1-test + admin v-admin-deneme - G55 Dalga 4)'); -- 75

reset role;
select * from finish();
rollback;
