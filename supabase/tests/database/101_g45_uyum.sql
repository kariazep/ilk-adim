-- G45 Faz 1 Görev 4-5 — uyum hesabı (veli okuma yüzeyi Y4-10'da kalktı).
-- İskelet: 34_child_documents.sql kurulumu (o tarihte: iki org, teacher-sınıf bağı, veli).
--
-- Görev 4 kontrolör kararı (Ruling R1): brief'in taslağı bu dosyayı
-- select plan(12) ile 12 assert'le tanımlıyordu ama assert 9-12
-- (Y4-10'da düşen get_guardian_documents) Görev 5'in ürünüydü ve o sırada
-- henüz yazılmamıştı. Kırmızı testle commit atmamak için bu dosya başlangıçta select plan(8) ile yalnız
-- Görev 4'ün assert'lerini (1-8) taşıyordu.
--
-- Görev 4 İNCELEME DÜZELTMESİ (bu tur): inceleme bir Critical (boş roster'da
-- ozet.oran hiçbir assert tarafından okunmuyordu → NULL kaçıyordu) ve bir
-- Important (dc.aktif pasif-tür filtresi hiçbir assert tarafından sınanmıyordu
-- → sahte yeşil) bulgusu çıkardı. Bu dosya artık DÖRT yeni assert taşıyor
-- (4, 5, 10, 11) ve select plan(12) ile 12'ye çıktı — brief'in özgün
-- planındaki 12 ile SAYICA çakışıyor ama İÇERİĞİ FARKLI (o 12, Görev 5'in
-- veli-yüzeyi assert'lerini sayıyordu). ⚠ GÖREV 5 bu dosyaya assert eklerken
-- kendi 4 assert'ini 13-16 olarak eklemeli ve plan(16)'ya çıkarmalıdır —
-- var olan 1-12 numaralarını KAYDIRMASIN.
--
-- Görev 5 kontrolör düzeltmesi (Ruling R1): plan'ın brief taslağındaki 12
-- rakamı bu dosyanın GERÇEK assert sayısıyla (12) sayıca çakışıyordu ama
-- İÇERİĞİ farklıydı (brief'in 9-12'si veli assert'leriydi, burada 9-12 Görev
-- 4'ün oran/boş-roster/yetki assert'leridir) — sayı körü körüne KOPYALANMADI,
-- dosya baştan sona sayıldı: veli assert'leri 13-17 olarak eklendi (brief'in
-- planladığı DÖRDÜNE ek olarak bir "ayırt edici" assert — bkz. 14 numaralı
-- assert'in üstündeki not) ve plan(12) → plan(17)'ye çıkarıldı.
--
-- Görev 7 kontrolör düzeltmesi (Ruling R11 zincirinin devamı): Görev 7'nin
-- brief'i bu dosyayı "plan(12) → plan(16)" olarak tanımlıyordu — o taslak,
-- Görev 5'in bu dosyayı ZATEN plan(17)'ye çıkardığını bilmeden yazılmıştı
-- (brief'ler bağımsız hazırlandı). Görev 5'in kendi başlığındaki ilkeyle
-- AYNI yöntem uygulandı: sayı körü körüne KOPYALANMADI — dosya baştan sona
-- sayıldı, zil sayacı + special_education assert'leri 18-21 olarak eklendi
-- ve plan(17) → plan(21)'e çıkarıldı. Var olan 1-17 numaraları KAYDIRILMADI.
--
-- Görev 4 öz-inceleme düzeltmesi: brief'in taslağında Çocuk 2'nin
-- enrollment_date'i `current_date - 90` idi. 90 gün, hem zorunlu belgelerin
-- 30 günlük hem de RAM raporunun 60 günlük son tarihini AŞAR — yani RAM da
-- gecikmiş sayılırdı (geciken_sayisi=6) ve assert 6'nın (eski numarayla 4)
-- beklediği "5" (yalnız zorunlu belgeler gecikmiş, RAM'in 60 günlük süresi
-- henüz dolmamış) SAHTE YEŞİL ya da kırmızı üretirdi — hangisi olursa olsun
-- yanlış nedenle. Süre `current_date - 45` olarak düzeltildi: 45 > 30 (zorunlu
-- belgeler gecikmiş) ve 45 < 60 (RAM henüz gecikmemiş) — assert'in yorumuyla
-- gerçekten örtüşen tek değer aralığı. Görev 5'in veli-yüzeyi assert'leri
-- (tarih bağımsız) bu değişiklikten etkilenmez.

-- Final bütün-dal incelemesi düzeltmeleri (Ruling R14) — bu dosyaya (18)-(21)
-- kadar olan hâlinden SONRA dört yeni bulgunun kilidi eklendi, mevcut 1-21
-- numaraları KAYDIRILMADI (dosyanın kendi ilkesiyle AYNI):
--   (22)-(23) I4/C1: enroll_application applications.special_education=true'yu
--     children'a taşır (regresyon kilidi — C1'in kaçtığı ikinci yazma yolu).
--   (24)-(25) I4/C1: upsert_child_with_guardians UPDATE dalı — anahtar
--     yokluğu MEVCUT bayrağı korur (C1'in ASIL regresyon kilidi), açık false
--     bayrağı değiştirir (pozitif ikiz — 24'ün sahte yeşil olmadığını kanıtlar).
--   (26) I1 (Y4-10'da kalktı — aşağıdaki not): get_guardian_documents'ın
--     personel roster'ıyla AYNI `status in ('active','on_leave')` ön
--     koşulunu uyguladığını (mezun çocukta aynı cevap) kilitliyordu.
--   (27) I3: bayat `donem`li (önceki eğitim yılından kalma) `teslim_edildi`
--     bir belgenin `yenilenmeli=true` → `eksik=true` ürettiğini kilitler
--     (get_document_compliance) — önceden davranışsal olarak testsizdi.
--
-- G45 Faz 2 Görev 11 — Faz 1 kapanış raporu §5 md.6: (28)-(29) eklendi,
-- plan(27) → plan(29), 1-27 numaraları KAYDIRILMADI (dosyanın kendi
-- ilkesiyle AYNI). ⚠ Görev 11 brief'i bu dosyayı "bugün plan(21)" olarak
-- tanımlıyordu ve yeni asserleri 22-23 numarasına oturtuyordu — o taslak
-- Görev 5/7/final-inceleme'nin bu dosyayı ZATEN plan(27)'ye çıkardığını
-- bilmeden yazılmıştı (brief'ler bağımsız hazırlandı, tıpkı Görev 7'nin
-- yukarıdaki notunda olduğu gibi). Sayı körü körüne KOPYALANMADI.
--
-- Ayrıca: brief "veli dalı hiç mutasyon-test edilmemiş" diyordu ama
-- mevcut assert 20 (aşağıda) zaten 'parent' rolüyle eksik_evrak'ı
-- ölçüyordu (owner'ın 2'sinden farklı 1 bekliyor) — bu GERÇEKTEN mutasyon
-- duyarlı (owner-tipi bir daraltmaya regrese olsa 2 dönerdi, RED olurdu).
-- Yine de aşağıdaki (28)-(29) bloğu veli dalı için AYRI, DAHA GENİŞ bir
-- org nüfusuyla (owner=3, teacher=2, parent=1 üç FARKLI sayı) İKİNCİ ve
-- daha güçlü bir kilit ekliyor — teacher dalının (gerçekten eksik olan)
-- kapsamasıyla simetrik ve tek-blok kopyala-yapıştır regresyonuna karşı
-- daha dayanıklı. Bkz. gorev-11-report.md.
--
-- Y4-10 (20261129100000_y4_silinenler_veritabani.sql): plan(29) → plan(21).
-- get_guardian_documents düştü → (13)-(17) ve (26), mezun çocuk fikstürüyle
-- birlikte kalktı; get_pending_counts'ın veli dalı kalktı → (20) ve (29)
-- kalktı (velinin boş nesne aldığını 80_g30_bildirim_sayaclari.sql ölçer).
-- Yukarıdaki notlar bu iddiaların tarihçesidir; numaralar yeniden yazılmaz.
--
-- Y5-3 (20261209100000_y5_ogretmen_muhasebe_erisimi.sql): plan(21) → plan(21).
-- get_pending_counts'ın öğretmen dalı kalktı → (28) boş nesne bekler.
--
-- Y5-4b: plan(21) → plan(19). Veli üyeliği ve (12), öğretmen bloğu ve (28)
-- kalktı (rol dışı üyelik yalnız 147_y5_yonetici_duman.sql'de). Fikstür: A
-- okulunda yalnız kurucu.
begin;
create extension if not exists pgtap with schema extensions;
select plan(19); -- Y5-4b: 21→19 — veli (12) ve öğretmen (28) iddiaları, iki rol dışı üyelik ve öğretmen bloğunun sınıf / çocuk fikstürü kalktı

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaaa101-0000-0000-0000-000000000001','authenticated','authenticated','owner-a101@test.local', now());

insert into organizations (id, name, slug) values
  ('10110101-1010-1010-1010-101010101011','Okul A101','okul-a101-test');

insert into organization_members (organization_id, user_id, role) values
  ('10110101-1010-1010-1010-101010101011','aaaaa101-0000-0000-0000-000000000001','owner');

insert into classes (id, organization_id, name, academic_year) values
  ('10120100-0000-0000-0000-000000000001','10110101-1010-1010-1010-101010101011','Sinif101','2026-2027');

-- Çocuk 1: özel eğitim YOK → RAM raporu gerekli DEĞİL; bugün kaydolmuş.
-- Çocuk 2: özel eğitim VAR → RAM raporu gerekli; 45 gün önce kaydolmuş
--   (30 günlük zorunlu son tarihi aşar ⇒ gecikmiş; 60 günlük RAM son
--   tarihini AŞMAZ ⇒ henüz gecikmemiş — bkz. dosya başı öz-inceleme notu).
insert into children (id, organization_id, class_id, first_name, last_name, birth_date,
                      enrollment_date, special_education) values
  ('10140100-0000-0000-0000-000000000001','10110101-1010-1010-1010-101010101011',
   '10120100-0000-0000-0000-000000000001','Cocuk101','Bir','2023-01-01', current_date, false),
  ('10140100-0000-0000-0000-000000000002','10110101-1010-1010-1010-101010101011',
   '10120100-0000-0000-0000-000000000001','Cocuk101','Iki','2023-02-02', current_date - 45, true);

insert into guardians (id, organization_id, full_name, phone) values
  ('10150100-0000-0000-0000-000000000001','10110101-1010-1010-1010-101010101011',
   'Veli101 Bir','05551010001');

insert into child_guardians (organization_id, child_id, guardian_id, relation, is_primary) values
  ('10110101-1010-1010-1010-101010101011','10140100-0000-0000-0000-000000000001',
   '10150100-0000-0000-0000-000000000001','anne',true);

set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaa101-0000-0000-0000-000000000001","role":"authenticated"}';

-- ── Koşulluluk ──────────────────────────────────────────────────────
select is(
  (select (satir->>'gerekli_sayisi')::int
   from jsonb_array_elements(
     (public.get_document_compliance(jsonb_build_object(
       'organization_id','10110101-1010-1010-1010-101010101011'))->'satirlar')) satir
   where satir->>'child_id' = '10140100-0000-0000-0000-000000000001'),
  5, 'özel eğitimi olmayan çocukta beş belge gerekli (RAM sayılmaz)');                                     -- 1

select is(
  (select (satir->>'gerekli_sayisi')::int
   from jsonb_array_elements(
     (public.get_document_compliance(jsonb_build_object(
       'organization_id','10110101-1010-1010-1010-101010101011'))->'satirlar')) satir
   where satir->>'child_id' = '10140100-0000-0000-0000-000000000002'),
  6, 'özel eğitimli çocukta RAM raporu da gerekli (altı belge)');                                          -- 2

-- ── İsteğe bağlı türler paydaya girmez ──────────────────────────────
select is(
  (select count(*)::int
   from jsonb_array_elements(
     (public.get_document_compliance(jsonb_build_object(
       'organization_id','10110101-1010-1010-1010-101010101011'))->'satirlar')) satir,
        jsonb_array_elements(satir->'belgeler') b
   where satir->>'child_id' = '10140100-0000-0000-0000-000000000001'
     and (b->>'gerekli')::boolean),
  5, 'pasif ve isteğe bağlı türler gerekli sayılmaz');                                                     -- 3

-- ── Pasif türler hiç eklenmez (Important düzeltme) ──────────────────
-- Assert 3 yalnız "gerekli=true sayısı"nı ölçüyordu; bu, `dc.aktif` filtresi
-- SQL'den tamamen kaldırılsa bile 5 çıkardı (istege_bagli satırlar zaten
-- zorunlu/kosullu şartını sağlamıyor). Aşağıdaki iki assert `dc.aktif`
-- filtresini doğrudan kilitler: hem belgeler dizisinin toplam BOYUTUNU (9
-- değil 6) hem de bilinen bir pasif türün (anne-foto) dizide HİÇ
-- görünmediğini sınar.
select is(
  (select jsonb_array_length(satir->'belgeler')
   from jsonb_array_elements(
     (public.get_document_compliance(jsonb_build_object(
       'organization_id','10110101-1010-1010-1010-101010101011'))->'satirlar')) satir
   where satir->>'child_id' = '10140100-0000-0000-0000-000000000001'),
  6, 'belgeler listesi yalnız aktif altı katalog türünü taşır (üç pasif tür dizide hiç yok)');             -- 4

select ok(
  not exists (
    select 1
    from jsonb_array_elements(
      (public.get_document_compliance(jsonb_build_object(
        'organization_id','10110101-1010-1010-1010-101010101011'))->'satirlar')) satir,
         jsonb_array_elements(satir->'belgeler') b
    where satir->>'child_id' = '10140100-0000-0000-0000-000000000001'
      and b->>'doc_type' = 'anne-foto'
  ),
  'pasif tür anne-foto belgeler dizisinde hiç görünmez');                                                  -- 5

-- ── Gecikme ─────────────────────────────────────────────────────────
-- Çocuk 2'nin kaydı 45 gün önce; son_tarih_gun 30 ⇒ zorunlu belgeler gecikti.
select is(
  (select (satir->>'geciken_sayisi')::int
   from jsonb_array_elements(
     (public.get_document_compliance(jsonb_build_object(
       'organization_id','10110101-1010-1010-1010-101010101011'))->'satirlar')) satir
   where satir->>'child_id' = '10140100-0000-0000-0000-000000000002'),
  5, '45 gün önce kaydolan çocukta beş zorunlu belge gecikmiş (RAM 60 gün, henüz değil)');                 -- 6

select is(
  (select (satir->>'geciken_sayisi')::int
   from jsonb_array_elements(
     (public.get_document_compliance(jsonb_build_object(
       'organization_id','10110101-1010-1010-1010-101010101011'))->'satirlar')) satir
   where satir->>'child_id' = '10140100-0000-0000-0000-000000000001'),
  0, 'bugün kaydolan çocukta hiçbir belge gecikmemiş');                                                    -- 7

-- ── Durum geçişi özete yansır ───────────────────────────────────────
reset role;
insert into child_documents (organization_id, child_id, doc_type, durum)
values ('10110101-1010-1010-1010-101010101011','10140100-0000-0000-0000-000000000001',
        'kvkk-onayi','onaylandi');

set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaa101-0000-0000-0000-000000000001","role":"authenticated"}';
select is(
  (select (satir->>'tamam_sayisi')::int
   from jsonb_array_elements(
     (public.get_document_compliance(jsonb_build_object(
       'organization_id','10110101-1010-1010-1010-101010101011'))->'satirlar')) satir
   where satir->>'child_id' = '10140100-0000-0000-0000-000000000001'),
  1, 'onaylanan belge tamam sayılır');                                                                     -- 8

select is(
  (select (public.get_document_compliance(jsonb_build_object(
     'organization_id','10110101-1010-1010-1010-101010101011'))->'ozet'->>'toplam')::int),
  2, 'özet iki öğrenciyi sayar');                                                                          -- 9

-- ── Oran hesaplama (Critical düzeltme) ──────────────────────────────
-- Mutlu yol: bu noktada org genelinde gerekli belge toplamı 5(çocuk1)+6(çocuk2)=11,
-- tamam toplamı yalnız çocuk1'in az önce onaylanan kvkk-onayi'si = 1.
-- oran = round(1/11, 4) = 0.0909.
select is(
  (public.get_document_compliance(jsonb_build_object(
     'organization_id','10110101-1010-1010-1010-101010101011'))->'ozet'->>'oran')::numeric,
  0.0909::numeric,
  'oran org genelindeki tamam/gerekli oranını doğru hesaplar (1/11)');                                     -- 10

-- Boş roster: hiçbir çocuğun eşleşmediği bir kampüs (location_id) filtresi
-- veriyoruz. Kök hata burada NULL dönüyordu (sum() boş kümede NULL; NULL=0
-- üç değerli mantıkta true değil ⇒ yanlış dala düşülüyordu).
select is(
  (public.get_document_compliance(jsonb_build_object(
     'organization_id','10110101-1010-1010-1010-101010101011',
     'location_id','00000000-0000-0000-0000-000000000099'))->'ozet'->>'oran')::numeric,
  1::numeric,
  'hiçbir çocuk eşleşmeyen kampüs filtresinde oran 1 döner (0/0 tuzağı yok)');                              -- 11

-- ── Yetki ───────────────────────────────────────────────────────────
-- (12) "veli uyum listesini çağıramaz" Y5-4b'de veli üyeliğiyle birlikte kalktı (numara boş kalır).

-- ── (18)-(21) Zil sayacı ve kesin kayıt bağı (Görev 7) ───────────────
-- Bu noktada çocuk1'in kvkk-onayi'si assert 8'den ÖNCE 'onaylandi' olarak
-- işaretlendi (satır 160-162) ama çocuk1'in hâlâ 4 eksik zorunlu belgesi
-- var (5 gerekliden 1'i tamam) — hem çocuk1 hem çocuk2 (6 gerekliden 0
-- tamam) "eksik evraklı" sayılır ⇒ owner zilinde 2.
set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaa101-0000-0000-0000-000000000001","role":"authenticated"}';
select is(
  (public.get_pending_counts('10110101-1010-1010-1010-101010101011', null)->>'eksik_evrak')::int,
  2, 'owner zilinde iki eksik evraklı öğrenci sayılır');                                                    -- 18

-- KK6 kopya paritesi (kontrolör talimatı — bu assert'in en kritik olanı):
-- zil sayacının eksik_evrak'ı ile get_document_compliance'ın ozet.eksik'i
-- AYNI ifadenin iki bağımsız kopyasıdır; biri sapsa bu assert kırmızı olur.
select ok(
  (public.get_pending_counts('10110101-1010-1010-1010-101010101011', null)->>'eksik_evrak')::int
  = (select (public.get_document_compliance(jsonb_build_object(
       'organization_id','10110101-1010-1010-1010-101010101011'))->'ozet'->>'eksik')::int),
  'zil sayacı ile uyum özeti BİREBİR aynı sayıyı verir (KK6 kopya paritesi)');                              -- 19

reset role;
select has_column('public','children','special_education','special_education kolonu duruyor');             -- 21

-- ════════════════════════════════════════════════════════════════════
-- (22)-(23) I4/C1 — enroll_application: applications.special_education=true
-- kesin kayda TAŞINIR (E6). v1 kura akışı (18_kura_islem.sql G26 bölümündeki
-- AYNI minimal kalıp: applications/lotteries/lottery_results DOĞRUDAN
-- insert edilir, lottery_lock/draw RPC'leri hiç çağrılmaz — lotteries.
-- criteria NULL ⇒ v_is_v1=true ⇒ class_id ZORUNLU, elle verilir).
-- ════════════════════════════════════════════════════════════════════
insert into applications (
  id, organization_id, period, child_first_name, child_last_name, birth_date,
  guardian_name, guardian_phone, status, special_education, consent_health_data
) values (
  '10160100-0000-0000-0000-000000000001','10110101-1010-1010-1010-101010101011',
  '2026-2027','Basvuru101','Ozel','2023-05-01','VeliBasvuru101','05551010099',
  'placed', true, true);

insert into lotteries (id, organization_id, period, title, quota, status, created_by) values
  ('10170100-0000-0000-0000-000000000001','10110101-1010-1010-1010-101010101011',
   '2026-2027','Kura101',5,'approved','aaaaa101-0000-0000-0000-000000000001');

insert into lottery_results (id, organization_id, lottery_id, application_id, outcome, rank, age_group_key, candidate_no, placement_kind) values
  ('10180100-0000-0000-0000-000000000001','10110101-1010-1010-1010-101010101011',
   '10170100-0000-0000-0000-000000000001','10160100-0000-0000-0000-000000000001',
   'placed',1,'v1',1,'kura');

set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaa101-0000-0000-0000-000000000001","role":"authenticated"}';

create temporary table t_i4_enroll as
select public.enroll_application(jsonb_build_object(
  'organization_id','10110101-1010-1010-1010-101010101011',
  'application_id','10160100-0000-0000-0000-000000000001',
  'class_id','10120100-0000-0000-0000-000000000001')) as id;

select ok((select id is not null from t_i4_enroll), 'I4: enroll_application başarılı (uuid döndü)'); -- 22

select is(
  (select special_education from children where id = (select id from t_i4_enroll)),
  true,
  'I4: enroll_application applications.special_education=true''ı children''a taşır (C1/I4''ün kaçırdığı ikinci yazma yolunun regresyon kilidi)'); -- 23

-- ════════════════════════════════════════════════════════════════════
-- (24)-(25) I4/C1 — upsert_child_with_guardians UPDATE dalı: anahtar
-- yokluğu MEVCUT bayrağı korur (C1'in ASIL regresyon kilidi — istemcinin
-- gerçek payload'ı bu anahtarı HİÇ göndermiyor, apps/web/src/features/
-- children/api.ts:483-490), açık false bayrağı DEĞİŞTİRİR (pozitif ikiz).
-- Çocuk2 (special_education=true, dosya başı kurulumdan) yeniden kullanılır.
-- ════════════════════════════════════════════════════════════════════
reset role;
select public.upsert_child_with_guardians(jsonb_build_object(
  'organization_id','10110101-1010-1010-1010-101010101011',
  'child_id','10140100-0000-0000-0000-000000000002',
  'child', jsonb_build_object(
    'first_name','Cocuk101','last_name','Iki','birth_date','2023-02-02',
    'class_id','10120100-0000-0000-0000-000000000001','status','active'),
  'guardians', jsonb_build_array(jsonb_build_object(
    'full_name','VeliIki101','phone','05551010002','relation','anne',
    'is_primary',true,'is_legal_representative',true))));

select is(
  (select special_education from children where id = '10140100-0000-0000-0000-000000000002'),
  true,
  'C1 (Critical) regresyon kilidi: special_education anahtarı gönderilmeyince MEVCUT true bayrağı KORUNUR (false''a ÇEKİLMEZ)'); -- 24

select public.upsert_child_with_guardians(jsonb_build_object(
  'organization_id','10110101-1010-1010-1010-101010101011',
  'child_id','10140100-0000-0000-0000-000000000002',
  'child', jsonb_build_object(
    'first_name','Cocuk101','last_name','Iki','birth_date','2023-02-02',
    'class_id','10120100-0000-0000-0000-000000000001','status','active',
    'special_education', false),
  'guardians', jsonb_build_array(jsonb_build_object(
    'full_name','VeliIki101','phone','05551010002','relation','anne',
    'is_primary',true,'is_legal_representative',true))));

select is(
  (select special_education from children where id = '10140100-0000-0000-0000-000000000002'),
  false,
  'I4: açıkça false gönderilince bayrak false''a ÇEKİLİR (pozitif ikiz — 24''ün sahte yeşil olmadığını kanıtlar)'); -- 25

-- ════════════════════════════════════════════════════════════════════
-- (27) I3 — bayat donem'li (önceki eğitim yılından kalma) `teslim_edildi`
-- bir belge `yenilenmeli=true` → `eksik=true` üretir (get_document_
-- compliance) — SQL tanımı (`eksik = gerekli AND (durum not in (...) OR
-- yenilenmeli)`) önceden davranışsal olarak HİÇ sınanmıyordu.
-- ════════════════════════════════════════════════════════════════════
reset role;
insert into child_documents (organization_id, child_id, doc_type, durum, donem)
values ('10110101-1010-1010-1010-101010101011','10140100-0000-0000-0000-000000000001',
        'acil-durum-formu','teslim_edildi','2020-2021')
on conflict (organization_id, child_id, doc_type) do update set
  durum = excluded.durum, donem = excluded.donem;

set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaa101-0000-0000-0000-000000000001","role":"authenticated"}';
select ok(
  (select (b->>'eksik')::boolean
   from jsonb_array_elements(
     (public.get_document_compliance(jsonb_build_object(
       'organization_id','10110101-1010-1010-1010-101010101011'))->'satirlar')) satir,
        jsonb_array_elements(satir->'belgeler') b
   where satir->>'child_id' = '10140100-0000-0000-0000-000000000001'
     and b->>'doc_type' = 'acil-durum-formu'),
  'I3: bayat donem''li (2020-2021) teslim_edildi belge yenilenmeli=true → eksik=true sayılır (mutlu-yol testsizliği kapandı)'); -- 27

-- (28) G45 Faz 2 Görev 11 öğretmen zili bloğu (öğretmen hesabı ve üyeliği, iki
-- sınıf, iki çocuk ve tek iddia) Y5-4b'de kalktı: fikstürü yalnız o iddia
-- içindi; numara boş kalır.

select * from finish();
rollback;
