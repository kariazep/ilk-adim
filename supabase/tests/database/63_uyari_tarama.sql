begin;
create extension if not exists pgtap with schema extensions;
select plan(58); -- Y3-5b: 57→58 — doğrudan yazılmış sms kuralının uyarı ÜRETMEDİĞİ iddiası eklendi (42b); öteki her iddia aynen ya da eşdeğeriyle

-- G24 Faz 2 — devamsızlık SAYIMI (devamsizlik_sayisi) + günlük TARAMA
-- (scan_attendance_alerts) + pg_cron. Kaynak: G24 Görev 2 görev kartı (Opus)
-- §3.4. İskelet: 59_class_memberships.sql:1-30 (başlık + begin;…rollback; +
-- plan(N) + K4 sigorta sayımı), 61_bulletins_rpc.sql:22-70 (lokasyonlu
-- iki-org fikstürü), 62_uyari_sema.sql (G24 Görev 1'in kardeş dosyası —
-- fikstür/UUID/temp-tablo kalıbı AYNEN), 14_payments_overdue.sql:129-133
-- (cron.job assert kalıbı).
--
-- ⚠ K4 (sahte-yeşil) kuralı — BAĞLAYICI: her NEGATİF assert'in AYNI dosyada
-- eşleşen POZİTİFİ var; fikstür kurulduktan HEMEN SONRA ve her senaryo
-- grubundan sonra org-scoped satır-sayısı sigorta assert'i VAR.
--
-- ⚠ OKUL-GÜNÜ KÜMESİ SINIF-BAZLI (devamsizlik_sayisi'nin 'ardisik' dalı bir
-- SINIFIN TÜM çocuklarının kayıtlarını okur, yalnız hedef çocuğunkini değil)
-- — bu yüzden ardışık senaryosu test edilen HER çocuk (…0003/…0004/…0009/
-- …0010) KENDİ AYRI sınıfına konur (Sinif3/Sinif4/Sinif5/Sinif6); yalnız
-- TOPLAM senaryosu test edilen çocuklar (…0001/…0002/…0006/…0007/…0008/
-- …0011) paylaşımlı Sinif1'de kalabilir — TOPLAM, sınıftan/okul-günü
-- kümesinden BAĞIMSIZDIR. …0002'nin Sinif1'deki 'late' kayıtları (Şubat,
-- dosyadaki EN GÜNCEL Sinif1 tarihleri) kasıtlı: paylaşımlı sınıftaki HER
-- çocuğun ardışık taraması bu en-güncel tarihte kırılır (kendi satırı yoksa
-- "unmarked", 0002'nin kendisi için 'late') — dolayısıyla Sinif1'in hiçbir
-- üyesi yanlışlıkla ardışık kuralını (R2) tetiklemez.
--
-- Fikstür: org A63 (owner) + org B63 (owner, çapraz-kiracı hedefi). İki
-- lokasyonlu A63 (L1/L2) + tek lokasyonlu B63 (L1B). 7 sınıf + 14 çocuk
-- (11 senaryo çocuğu + 1 doldurucu + 1 sınıfsız kontrol, org A63; 1 çocuk
-- org B63). UUID öneki (dosya no 63): kullanıcılar aaaaaa63…/dddddd63…;
-- org A 63101010-…-101011, org B …101012; lokasyonlar 63201010-…-000X;
-- sınıflar 63301000-…; çocuklar 63401000-…; veliler 63501000-…; kurallar
-- 63601000-….

-- ════════════════════════════════════════════════════════════════════
-- Kurulum (postgres rolü; RLS bypass).
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaaaa63-0000-0000-0000-000000000001','authenticated','authenticated','owner-a63@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','dddddd63-0000-0000-0000-000000000001','authenticated','authenticated','owner-b63@test.local', now());

insert into organizations (id, name, slug) values
  ('63101010-1010-1010-1010-101010101011','Okul A63','okul-a63-test'),
  ('63101010-1010-1010-1010-101010101012','Okul B63','okul-b63-test');

-- Otomatik "Merkez" lokasyonlarını sil, sabit id'li kendi lokasyonlarımızı aç
-- (61_bulletins_rpc.sql ve 62_uyari_sema.sql Kurulum bölümleri kalıbı AYNEN).
delete from locations where organization_id in (
  '63101010-1010-1010-1010-101010101011','63101010-1010-1010-1010-101010101012'
);
insert into locations (id, organization_id, name) values
  ('63201010-0000-0000-0000-000000000001','63101010-1010-1010-1010-101010101011','Kampus 1 A63'),
  ('63201010-0000-0000-0000-000000000002','63101010-1010-1010-1010-101010101011','Kampus 2 A63'),
  ('63201010-0000-0000-0000-000000000003','63101010-1010-1010-1010-101010101012','Kampus B63');

insert into organization_members (organization_id, user_id, role, status) values
  ('63101010-1010-1010-1010-101010101011','aaaaaa63-0000-0000-0000-000000000001','owner','active'),
  ('63101010-1010-1010-1010-101010101012','dddddd63-0000-0000-0000-000000000001','owner','active');

-- Sınıflar. Sinif1@L1 (paylaşımlı, TOPLAM-senaryoları) + Sinif2@L2 (…0005) +
-- Sinif3@L1 (…0009 hafta sonu, izole) + Sinif4@L1 (…0010 + doldurucu, izole)
-- + Sinif5@L1 (…0003 ardışık pozitif, izole) + Sinif6@L1 (…0004 ardışık
-- negatif, izole) + SinifB1@L1B (org B63).
insert into classes (id, organization_id, name, academic_year, location_id) values
  ('63301000-0000-0000-0000-000000000001','63101010-1010-1010-1010-101010101011','Sinif1','2026-2027','63201010-0000-0000-0000-000000000001'),
  ('63301000-0000-0000-0000-000000000002','63101010-1010-1010-1010-101010101011','Sinif2','2026-2027','63201010-0000-0000-0000-000000000002'),
  ('63301000-0000-0000-0000-000000000003','63101010-1010-1010-1010-101010101011','Sinif3','2026-2027','63201010-0000-0000-0000-000000000001'),
  ('63301000-0000-0000-0000-000000000004','63101010-1010-1010-1010-101010101011','Sinif4','2026-2027','63201010-0000-0000-0000-000000000001'),
  ('63301000-0000-0000-0000-000000000005','63101010-1010-1010-1010-101010101011','Sinif5','2026-2027','63201010-0000-0000-0000-000000000001'),
  ('63301000-0000-0000-0000-000000000006','63101010-1010-1010-1010-101010101011','Sinif6','2026-2027','63201010-0000-0000-0000-000000000001'),
  ('63301000-0000-0000-0000-000000000011','63101010-1010-1010-1010-101010101012','SinifB1','2026-2027','63201010-0000-0000-0000-000000000003');

-- Çocuklar (location_id AÇIKÇA verilir — 46:24-26 dersi, çok lokasyonlu org).
insert into children (id, organization_id, class_id, location_id, first_name, last_name, birth_date, status, deleted_at) values
  ('63401000-0000-0000-0000-000000000001','63101010-1010-1010-1010-101010101011','63301000-0000-0000-0000-000000000001','63201010-0000-0000-0000-000000000001','Cocuk63','Toplam4Iki-Veli','2022-01-01','active',null),
  ('63401000-0000-0000-0000-000000000002','63101010-1010-1010-1010-101010101011','63301000-0000-0000-0000-000000000001','63201010-0000-0000-0000-000000000001','Cocuk63','SifirTetik','2022-01-02','active',null),
  ('63401000-0000-0000-0000-000000000003','63101010-1010-1010-1010-101010101011','63301000-0000-0000-0000-000000000005','63201010-0000-0000-0000-000000000001','Cocuk63','ArdisikPozitif','2022-01-03','active',null),
  ('63401000-0000-0000-0000-000000000004','63101010-1010-1010-1010-101010101011','63301000-0000-0000-0000-000000000006','63201010-0000-0000-0000-000000000001','Cocuk63','ArdisikNegatif','2022-01-04','active',null),
  ('63401000-0000-0000-0000-000000000005','63101010-1010-1010-1010-101010101011','63301000-0000-0000-0000-000000000002','63201010-0000-0000-0000-000000000002','Cocuk63','L2OrgGenel','2022-01-05','active',null),
  ('63401000-0000-0000-0000-000000000006','63101010-1010-1010-1010-101010101011','63301000-0000-0000-0000-000000000001','63201010-0000-0000-0000-000000000001','Cocuk63','VelisizAlici','2022-01-06','active',null),
  ('63401000-0000-0000-0000-000000000007','63101010-1010-1010-1010-101010101011','63301000-0000-0000-0000-000000000001','63201010-0000-0000-0000-000000000001','Cocuk63','Mezun','2022-01-07','graduated',null),
  ('63401000-0000-0000-0000-000000000008','63101010-1010-1010-1010-101010101011','63301000-0000-0000-0000-000000000001','63201010-0000-0000-0000-000000000001','Cocuk63','Silinmis','2022-01-08','active','2027-01-01 00:00:00+03'),
  ('63401000-0000-0000-0000-000000000009','63101010-1010-1010-1010-101010101011','63301000-0000-0000-0000-000000000003','63201010-0000-0000-0000-000000000001','Cocuk63','HaftaSonu','2022-01-09','active',null),
  ('63401000-0000-0000-0000-000000000010','63101010-1010-1010-1010-101010101011','63301000-0000-0000-0000-000000000004','63201010-0000-0000-0000-000000000001','Cocuk63','UnmarkedKirar','2022-01-10','active',null),
  ('63401000-0000-0000-0000-000000000011','63101010-1010-1010-1010-101010101011','63301000-0000-0000-0000-000000000001','63201010-0000-0000-0000-000000000001','Cocuk63','PencereDisi','2022-01-11','active',null),
  ('63401000-0000-0000-0000-000000000050','63101010-1010-1010-1010-101010101011','63301000-0000-0000-0000-000000000004','63201010-0000-0000-0000-000000000001','Cocuk63','Doldurucu','2022-01-12','active',null),
  ('63401000-0000-0000-0000-000000000060','63101010-1010-1010-1010-101010101011',null,'63201010-0000-0000-0000-000000000001','Cocuk63','Sinifsiz','2022-01-13','active',null),
  ('63401000-0000-0000-0000-000000000021','63101010-1010-1010-1010-101010101012','63301000-0000-0000-0000-000000000011','63201010-0000-0000-0000-000000000003','Cocuk63','OrgB','2022-01-01','active',null);

-- Veliler — yalnız …0001 (2 veli, D4 uygulama_ici-seçimi) ve …0003 (2 veli,
-- D4 resmi_yazi-seçimi) test edilir; diğer çocukların HİÇ velisi yok.
insert into guardians (id, organization_id, full_name, phone) values
  ('63501000-0000-0000-0000-000000000001','63101010-1010-1010-1010-101010101011','Veli63 G1 BildirimYok','05630000001'),
  ('63501000-0000-0000-0000-000000000002','63101010-1010-1010-1010-101010101011','Veli63 G2 BirincilBildirim','05630000002'),
  ('63501000-0000-0000-0000-000000000003','63101010-1010-1010-1010-101010101011','Veli63 G3 BirincilBildirim','05630000003'),
  ('63501000-0000-0000-0000-000000000004','63101010-1010-1010-1010-101010101011','Veli63 G4 YasalTemsilci','05630000004');

insert into child_guardians (organization_id, child_id, guardian_id, relation, is_primary, can_pickup, is_emergency_contact, is_legal_representative, receives_notifications) values
  ('63101010-1010-1010-1010-101010101011','63401000-0000-0000-0000-000000000001','63501000-0000-0000-0000-000000000001','anne',false,true,false,false,false),
  ('63101010-1010-1010-1010-101010101011','63401000-0000-0000-0000-000000000001','63501000-0000-0000-0000-000000000002','baba',true,true,true,false,true),
  ('63101010-1010-1010-1010-101010101011','63401000-0000-0000-0000-000000000003','63501000-0000-0000-0000-000000000003','anne',true,true,true,false,true),
  ('63101010-1010-1010-1010-101010101011','63401000-0000-0000-0000-000000000003','63501000-0000-0000-0000-000000000004','vasi',false,true,false,true,false);

-- Auto-doğan şablon id'lerini yakala (org_default_alert_config trigger'ı
-- organizations INSERT anında her iki org için de tetiklendi).
-- Tarama dışı kalan kanal için doğrudan yazılan fikstür şablonu (kısıt hâlâ iki tipi kabul eder).
insert into attendance_alert_templates (id, organization_id, tip, icerik) values
  ('63701000-0000-0000-0000-000000000001','63101010-1010-1010-1010-101010101011','sms','Dogrudan fikstur [Öğrenci Adı]');
create temporary table t63_ids as
select
  '63701000-0000-0000-0000-000000000001'::uuid as tmpl_sms_a,
  (select id from attendance_alert_templates where organization_id = '63101010-1010-1010-1010-101010101011' and tip = 'resmi_yazi') as tmpl_resmi_a,
  (select id from attendance_alert_templates where organization_id = '63101010-1010-1010-1010-101010101012' and tip = 'resmi_yazi') as tmpl_resmi_b;

-- ⚠ Görev 1'in trigger'ı devrede: her org 1 varsayılan şablon + 1 varsayılan
-- kural doğurdu. Bunlar tarama sonuçlarını kirletmesin diye HEMEN pasife
-- çekilir (custom kurallar eklenmeden ÖNCE — sıra ÖNEMLİ).
update attendance_alert_rules set aktif = false
 where organization_id in ('63101010-1010-1010-1010-101010101011','63101010-1010-1010-1010-101010101012');

-- ════════════════════════════════════════════════════════════════════
-- Sigorta #0 — D7 trigger'ının bu dosyadaki kanıtı: varsayılan kural sayısı
-- org-scoped 2 (2 org x 1), hepsi aktif=false'a çekildi (sessiz-kayma bekçisi).
-- ════════════════════════════════════════════════════════════════════
select results_eq(
  $$select count(*)::int from attendance_alert_rules
     where organization_id in ('63101010-1010-1010-1010-101010101011','63101010-1010-1010-1010-101010101012')$$,
  array[2], 'sigorta#0: fikstur sonrasi varsayilan kural sayisi 2 (2 org x 1, trigger ile dogdu)'); -- 1
select results_eq(
  $$select count(*)::int from attendance_alert_rules
     where organization_id in ('63101010-1010-1010-1010-101010101011','63101010-1010-1010-1010-101010101012') and aktif = false$$,
  array[2], 'sigorta#0: varsayilan 2 kuralin TUMU aktif=false a cekildi (tarama sonuclarini kirletmesin)'); -- 2

-- Test kuralları (A63: 6 kural + B63: 1 kural — spec §3.4 tablosu; alıcı seçimini
-- ölçen kurallar uygulama_ici kanalında, R6 doğrudan yazılmış sms kuralıdır).
insert into attendance_alert_rules (id, organization_id, location_id, esik_gun_sayisi, sayim_tipi, bildirim_tipi, sablon_id, aktif)
select '63601000-0000-0000-0000-000000000001'::uuid,'63101010-1010-1010-1010-101010101011'::uuid,null::uuid,3,'toplam'::text,'uygulama_ici'::text,tmpl_resmi_a,true from t63_ids
union all
select '63601000-0000-0000-0000-000000000002'::uuid,'63101010-1010-1010-1010-101010101011'::uuid,null::uuid,2,'ardisik'::text,'resmi_yazi'::text,tmpl_resmi_a,true from t63_ids
union all
select '63601000-0000-0000-0000-000000000003'::uuid,'63101010-1010-1010-1010-101010101011'::uuid,'63201010-0000-0000-0000-000000000001'::uuid,1,'toplam'::text,'uygulama_ici'::text,tmpl_resmi_a,true from t63_ids
union all
select '63601000-0000-0000-0000-000000000004'::uuid,'63101010-1010-1010-1010-101010101011'::uuid,null::uuid,1,'toplam'::text,'eposta'::text,tmpl_resmi_a,true from t63_ids
union all
select '63601000-0000-0000-0000-000000000005'::uuid,'63101010-1010-1010-1010-101010101011'::uuid,null::uuid,1,'toplam'::text,'uygulama_ici'::text,tmpl_resmi_a,false from t63_ids
union all
select '63601000-0000-0000-0000-000000000006'::uuid,'63101010-1010-1010-1010-101010101011'::uuid,null::uuid,1,'toplam'::text,'sms'::text,tmpl_sms_a,true from t63_ids
union all
select '63601000-0000-0000-0000-000000000011'::uuid,'63101010-1010-1010-1010-101010101012'::uuid,null::uuid,3,'toplam'::text,'uygulama_ici'::text,tmpl_resmi_b,true from t63_ids;

-- ════════════════════════════════════════════════════════════════════
-- Yoklama fikstürü — tüm tarihler SABİT LİTERAL (now()/current_date
-- KULLANILMAZ — deterministiklik). v_bugun = 2027-03-10 (Çarşamba).
-- ════════════════════════════════════════════════════════════════════

-- …0001: 4 absent (toplam≥3) + 2 veli (biri receives_notifications=false,
-- biri true+primary — alıcı doğru seçilmeli).
insert into attendance (organization_id, child_id, class_id, date, status, recorded_by) values
  ('63101010-1010-1010-1010-101010101011','63401000-0000-0000-0000-000000000001','63301000-0000-0000-0000-000000000001','2027-01-05','absent','aaaaaa63-0000-0000-0000-000000000001'),
  ('63101010-1010-1010-1010-101010101011','63401000-0000-0000-0000-000000000001','63301000-0000-0000-0000-000000000001','2027-01-12','absent','aaaaaa63-0000-0000-0000-000000000001'),
  ('63101010-1010-1010-1010-101010101011','63401000-0000-0000-0000-000000000001','63301000-0000-0000-0000-000000000001','2027-01-19','absent','aaaaaa63-0000-0000-0000-000000000001'),
  ('63101010-1010-1010-1010-101010101011','63401000-0000-0000-0000-000000000001','63301000-0000-0000-0000-000000000001','2027-01-26','absent','aaaaaa63-0000-0000-0000-000000000001');

-- …0002: 2 excused + 2 late (+2 "işaretsiz" gün — kayıt yok) → hiçbir kural
-- tetiklenmez. Şubat tarihleri BİLEREK Sinif1'in en güncel kaydı — paylaşımlı
-- sınıftaki diğer TOPLAM-çocukları bu tarihte "unmarked" olarak kırılır.
insert into attendance (organization_id, child_id, class_id, date, status, recorded_by) values
  ('63101010-1010-1010-1010-101010101011','63401000-0000-0000-0000-000000000002','63301000-0000-0000-0000-000000000001','2027-02-01','excused','aaaaaa63-0000-0000-0000-000000000001'),
  ('63101010-1010-1010-1010-101010101011','63401000-0000-0000-0000-000000000002','63301000-0000-0000-0000-000000000001','2027-02-02','excused','aaaaaa63-0000-0000-0000-000000000001'),
  ('63101010-1010-1010-1010-101010101011','63401000-0000-0000-0000-000000000002','63301000-0000-0000-0000-000000000001','2027-02-03','late','aaaaaa63-0000-0000-0000-000000000001'),
  ('63101010-1010-1010-1010-101010101011','63401000-0000-0000-0000-000000000002','63301000-0000-0000-0000-000000000001','2027-02-04','late','aaaaaa63-0000-0000-0000-000000000001');

-- …0003 (Sinif5, izole): ardışık 3 absent (son 3 okul günü) + öncesinde present.
insert into attendance (organization_id, child_id, class_id, date, status, recorded_by) values
  ('63101010-1010-1010-1010-101010101011','63401000-0000-0000-0000-000000000003','63301000-0000-0000-0000-000000000005','2027-03-05','present','aaaaaa63-0000-0000-0000-000000000001'),
  ('63101010-1010-1010-1010-101010101011','63401000-0000-0000-0000-000000000003','63301000-0000-0000-0000-000000000005','2027-03-08','absent','aaaaaa63-0000-0000-0000-000000000001'),
  ('63101010-1010-1010-1010-101010101011','63401000-0000-0000-0000-000000000003','63301000-0000-0000-0000-000000000005','2027-03-09','absent','aaaaaa63-0000-0000-0000-000000000001'),
  ('63101010-1010-1010-1010-101010101011','63401000-0000-0000-0000-000000000003','63301000-0000-0000-0000-000000000005','2027-03-10','absent','aaaaaa63-0000-0000-0000-000000000001');

-- …0004 (Sinif6, izole): 5 absent ama arada present var → ardışık=1 (negatif),
-- toplam=5 (pozitif, ≥3 esiğini de aşar).
insert into attendance (organization_id, child_id, class_id, date, status, recorded_by) values
  ('63101010-1010-1010-1010-101010101011','63401000-0000-0000-0000-000000000004','63301000-0000-0000-0000-000000000006','2027-01-04','absent','aaaaaa63-0000-0000-0000-000000000001'),
  ('63101010-1010-1010-1010-101010101011','63401000-0000-0000-0000-000000000004','63301000-0000-0000-0000-000000000006','2027-01-11','absent','aaaaaa63-0000-0000-0000-000000000001'),
  ('63101010-1010-1010-1010-101010101011','63401000-0000-0000-0000-000000000004','63301000-0000-0000-0000-000000000006','2027-01-18','absent','aaaaaa63-0000-0000-0000-000000000001'),
  ('63101010-1010-1010-1010-101010101011','63401000-0000-0000-0000-000000000004','63301000-0000-0000-0000-000000000006','2027-01-25','absent','aaaaaa63-0000-0000-0000-000000000001'),
  ('63101010-1010-1010-1010-101010101011','63401000-0000-0000-0000-000000000004','63301000-0000-0000-0000-000000000006','2027-03-09','present','aaaaaa63-0000-0000-0000-000000000001'),
  ('63101010-1010-1010-1010-101010101011','63401000-0000-0000-0000-000000000004','63301000-0000-0000-0000-000000000006','2027-03-10','absent','aaaaaa63-0000-0000-0000-000000000001');

-- …0005 (Sinif2@L2, izole): 4 absent (present'lerle ayrılmış, ardışık<2) →
-- org-genel kural (…0001) tetikler, L1 kuralı (…0003) tetiklemez.
insert into attendance (organization_id, child_id, class_id, date, status, recorded_by) values
  ('63101010-1010-1010-1010-101010101011','63401000-0000-0000-0000-000000000005','63301000-0000-0000-0000-000000000002','2027-02-05','absent','aaaaaa63-0000-0000-0000-000000000001'),
  ('63101010-1010-1010-1010-101010101011','63401000-0000-0000-0000-000000000005','63301000-0000-0000-0000-000000000002','2027-02-06','present','aaaaaa63-0000-0000-0000-000000000001'),
  ('63101010-1010-1010-1010-101010101011','63401000-0000-0000-0000-000000000005','63301000-0000-0000-0000-000000000002','2027-02-10','absent','aaaaaa63-0000-0000-0000-000000000001'),
  ('63101010-1010-1010-1010-101010101011','63401000-0000-0000-0000-000000000005','63301000-0000-0000-0000-000000000002','2027-02-11','present','aaaaaa63-0000-0000-0000-000000000001'),
  ('63101010-1010-1010-1010-101010101011','63401000-0000-0000-0000-000000000005','63301000-0000-0000-0000-000000000002','2027-02-15','absent','aaaaaa63-0000-0000-0000-000000000001'),
  ('63101010-1010-1010-1010-101010101011','63401000-0000-0000-0000-000000000005','63301000-0000-0000-0000-000000000002','2027-02-16','present','aaaaaa63-0000-0000-0000-000000000001'),
  ('63101010-1010-1010-1010-101010101011','63401000-0000-0000-0000-000000000005','63301000-0000-0000-0000-000000000002','2027-02-20','absent','aaaaaa63-0000-0000-0000-000000000001');

-- …0006 (Sinif1): 4 absent, hiç velisi yok → kayıt açılır, alici NULL.
insert into attendance (organization_id, child_id, class_id, date, status, recorded_by) values
  ('63101010-1010-1010-1010-101010101011','63401000-0000-0000-0000-000000000006','63301000-0000-0000-0000-000000000001','2027-01-06','absent','aaaaaa63-0000-0000-0000-000000000001'),
  ('63101010-1010-1010-1010-101010101011','63401000-0000-0000-0000-000000000006','63301000-0000-0000-0000-000000000001','2027-01-13','absent','aaaaaa63-0000-0000-0000-000000000001'),
  ('63101010-1010-1010-1010-101010101011','63401000-0000-0000-0000-000000000006','63301000-0000-0000-0000-000000000001','2027-01-20','absent','aaaaaa63-0000-0000-0000-000000000001'),
  ('63101010-1010-1010-1010-101010101011','63401000-0000-0000-0000-000000000006','63301000-0000-0000-0000-000000000001','2027-01-27','absent','aaaaaa63-0000-0000-0000-000000000001');

-- …0007 (Sinif1, status=graduated): 4 absent — ama status pasif, kayıt YOK.
insert into attendance (organization_id, child_id, class_id, date, status, recorded_by) values
  ('63101010-1010-1010-1010-101010101011','63401000-0000-0000-0000-000000000007','63301000-0000-0000-0000-000000000001','2027-01-07','absent','aaaaaa63-0000-0000-0000-000000000001'),
  ('63101010-1010-1010-1010-101010101011','63401000-0000-0000-0000-000000000007','63301000-0000-0000-0000-000000000001','2027-01-14','absent','aaaaaa63-0000-0000-0000-000000000001'),
  ('63101010-1010-1010-1010-101010101011','63401000-0000-0000-0000-000000000007','63301000-0000-0000-0000-000000000001','2027-01-21','absent','aaaaaa63-0000-0000-0000-000000000001'),
  ('63101010-1010-1010-1010-101010101011','63401000-0000-0000-0000-000000000007','63301000-0000-0000-0000-000000000001','2027-01-28','absent','aaaaaa63-0000-0000-0000-000000000001');

-- …0008 (Sinif1, deleted_at dolu): 4 absent — ama silinmiş, kayıt YOK.
insert into attendance (organization_id, child_id, class_id, date, status, recorded_by) values
  ('63101010-1010-1010-1010-101010101011','63401000-0000-0000-0000-000000000008','63301000-0000-0000-0000-000000000001','2027-01-08','absent','aaaaaa63-0000-0000-0000-000000000001'),
  ('63101010-1010-1010-1010-101010101011','63401000-0000-0000-0000-000000000008','63301000-0000-0000-0000-000000000001','2027-01-15','absent','aaaaaa63-0000-0000-0000-000000000001'),
  ('63101010-1010-1010-1010-101010101011','63401000-0000-0000-0000-000000000008','63301000-0000-0000-0000-000000000001','2027-01-22','absent','aaaaaa63-0000-0000-0000-000000000001'),
  ('63101010-1010-1010-1010-101010101011','63401000-0000-0000-0000-000000000008','63301000-0000-0000-0000-000000000001','2027-01-29','absent','aaaaaa63-0000-0000-0000-000000000001');

-- …0009 (Sinif3, izole): Cum(03-05) absent, Cmt(03-06)+Paz(03-07) YALNIZ
-- excused (mazeret emsali), Pzt(03-08) absent → ardışık=2 (hafta sonu
-- excused diziyi BOZMAZ — excused okul günü sayılmadığı için hiç ziyaret
-- edilmiyor).
insert into attendance (organization_id, child_id, class_id, date, status, recorded_by) values
  ('63101010-1010-1010-1010-101010101011','63401000-0000-0000-0000-000000000009','63301000-0000-0000-0000-000000000003','2027-03-05','absent','aaaaaa63-0000-0000-0000-000000000001'),
  ('63101010-1010-1010-1010-101010101011','63401000-0000-0000-0000-000000000009','63301000-0000-0000-0000-000000000003','2027-03-06','excused','aaaaaa63-0000-0000-0000-000000000001'),
  ('63101010-1010-1010-1010-101010101011','63401000-0000-0000-0000-000000000009','63301000-0000-0000-0000-000000000003','2027-03-07','excused','aaaaaa63-0000-0000-0000-000000000001'),
  ('63101010-1010-1010-1010-101010101011','63401000-0000-0000-0000-000000000009','63301000-0000-0000-0000-000000000003','2027-03-08','absent','aaaaaa63-0000-0000-0000-000000000001');

-- …0010 (Sinif4, izole) + doldurucu (aynı sınıf, tek amacı 03-09'u sınıf için
-- meşru bir "okul günü" yapmak — …0010'un KENDİSİ o gün işaretsiz kalır).
insert into attendance (organization_id, child_id, class_id, date, status, recorded_by) values
  ('63101010-1010-1010-1010-101010101011','63401000-0000-0000-0000-000000000010','63301000-0000-0000-0000-000000000004','2027-03-08','absent','aaaaaa63-0000-0000-0000-000000000001'),
  ('63101010-1010-1010-1010-101010101011','63401000-0000-0000-0000-000000000010','63301000-0000-0000-0000-000000000004','2027-03-10','absent','aaaaaa63-0000-0000-0000-000000000001'),
  ('63101010-1010-1010-1010-101010101011','63401000-0000-0000-0000-000000000050','63301000-0000-0000-0000-000000000004','2027-03-09','present','aaaaaa63-0000-0000-0000-000000000001');

-- …0011 (Sinif1): 5 absent PENCERE ÖNCESİ (2026-08-21..25, dönem başlangıcı
-- 2026-09-01'den ÖNCE) → D1 penceresi bunları saymaz. Pencere-içi satır
-- Bölüm B'de eklenecek (önce/sonra ölçümü için).
insert into attendance (organization_id, child_id, class_id, date, status, recorded_by) values
  ('63101010-1010-1010-1010-101010101011','63401000-0000-0000-0000-000000000011','63301000-0000-0000-0000-000000000001','2026-08-21','absent','aaaaaa63-0000-0000-0000-000000000001'),
  ('63101010-1010-1010-1010-101010101011','63401000-0000-0000-0000-000000000011','63301000-0000-0000-0000-000000000001','2026-08-22','absent','aaaaaa63-0000-0000-0000-000000000001'),
  ('63101010-1010-1010-1010-101010101011','63401000-0000-0000-0000-000000000011','63301000-0000-0000-0000-000000000001','2026-08-23','absent','aaaaaa63-0000-0000-0000-000000000001'),
  ('63101010-1010-1010-1010-101010101011','63401000-0000-0000-0000-000000000011','63301000-0000-0000-0000-000000000001','2026-08-24','absent','aaaaaa63-0000-0000-0000-000000000001'),
  ('63101010-1010-1010-1010-101010101011','63401000-0000-0000-0000-000000000011','63301000-0000-0000-0000-000000000001','2026-08-25','absent','aaaaaa63-0000-0000-0000-000000000001');

-- Org B63: …0021, 4 absent (izole SinifB1, iki-org izolasyon hedefi).
insert into attendance (organization_id, child_id, class_id, date, status, recorded_by) values
  ('63101010-1010-1010-1010-101010101012','63401000-0000-0000-0000-000000000021','63301000-0000-0000-0000-000000000011','2027-01-05','absent','dddddd63-0000-0000-0000-000000000001'),
  ('63101010-1010-1010-1010-101010101012','63401000-0000-0000-0000-000000000021','63301000-0000-0000-0000-000000000011','2027-01-12','absent','dddddd63-0000-0000-0000-000000000001'),
  ('63101010-1010-1010-1010-101010101012','63401000-0000-0000-0000-000000000021','63301000-0000-0000-0000-000000000011','2027-01-19','absent','dddddd63-0000-0000-0000-000000000001'),
  ('63101010-1010-1010-1010-101010101012','63401000-0000-0000-0000-000000000021','63301000-0000-0000-0000-000000000011','2027-01-26','absent','dddddd63-0000-0000-0000-000000000001');

-- ════════════════════════════════════════════════════════════════════
-- A. Yapı + ACL + cron.
-- ════════════════════════════════════════════════════════════════════
select has_function('public','devamsizlik_sayisi', array['uuid','text','date'], 'devamsizlik_sayisi(uuid,text,date) fonksiyonu var'); -- 3
select has_function('public','scan_attendance_alerts', array['date'], 'scan_attendance_alerts(date) fonksiyonu var'); -- 4

select ok(
  (select provolatile = 's' from pg_proc where proname = 'devamsizlik_sayisi' and pronamespace = 'public'::regnamespace),
  'devamsizlik_sayisi: STABLE olarak isaretli (provolatile=s)'); -- 5
select ok(
  (select not prosecdef from pg_proc where proname = 'devamsizlik_sayisi' and pronamespace = 'public'::regnamespace),
  'devamsizlik_sayisi: INVOKER — DEFINER DEGIL (prosecdef=false, caginin RLS/izin baglaminda calisir)'); -- 6
select ok(
  (select prosecdef from pg_proc where proname = 'scan_attendance_alerts' and pronamespace = 'public'::regnamespace),
  'scan_attendance_alerts: SECURITY DEFINER olarak isaretli (prosecdef=true)'); -- 7

select is(has_function_privilege('anon','public.scan_attendance_alerts(date)','execute'), false,
  'ACL: anon scan_attendance_alerts i cagiramaz'); -- 8
select is(has_function_privilege('authenticated','public.scan_attendance_alerts(date)','execute'), false,
  'ACL (negatif): authenticated scan_attendance_alerts i cagiramaz (istemci tarama tetikleyemez)'); -- 9
select is(has_function_privilege('service_role','public.scan_attendance_alerts(date)','execute'), true,
  'ACL (eslesen pozitif): service_role scan_attendance_alerts i cagirabilir'); -- 10

select is(has_function_privilege('anon','public.devamsizlik_sayisi(uuid,text,date)','execute'), false,
  'ACL: anon devamsizlik_sayisi yi cagiramaz'); -- 11
select is(has_function_privilege('authenticated','public.devamsizlik_sayisi(uuid,text,date)','execute'), true,
  'ACL (eslesen pozitif): authenticated devamsizlik_sayisi yi cagirabilir'); -- 12

select has_extension('pg_cron', 'pg_cron uzantisi etkin'); -- 13
select results_eq(
  $$select jobname from cron.job where jobname='scan-attendance-alerts'$$,
  array['scan-attendance-alerts'::text],
  'pg_cron: scan-attendance-alerts zamanlanmis'); -- 14
select results_eq(
  $$select schedule from cron.job where jobname='scan-attendance-alerts'$$,
  array['45 1 * * *'::text],
  'pg_cron: zamanlama 45 1 * * * (Istanbul 04:45)'); -- 15

select throws_ok(
  $$select public.devamsizlik_sayisi('63401000-0000-0000-0000-000000000001','sacma','2027-03-10'::date)$$,
  'P0001','gecersiz_girdi','kapali hata sozlugu: gecersiz p_tip -> gecersiz_girdi'); -- 16

-- ════════════════════════════════════════════════════════════════════
-- B. devamsizlik_sayisi birim assert'leri (taramadan BAĞIMSIZ).
-- ════════════════════════════════════════════════════════════════════
select is(public.devamsizlik_sayisi('63401000-0000-0000-0000-000000000001','toplam','2027-03-10'::date), 4,
  '…0001 toplam = 4 (pozitif)'); -- 17
select is(public.devamsizlik_sayisi('63401000-0000-0000-0000-000000000002','toplam','2027-03-10'::date), 0,
  '…0002 toplam = 0 (negatif: excused+late+unmarked sayilmaz)'); -- 18
select is(public.devamsizlik_sayisi('63401000-0000-0000-0000-000000000004','toplam','2027-03-10'::date), 5,
  '…0004 toplam = 5 (eslesen pozitif: …0002nin negatif sonucuna karsit ornek)'); -- 19

select is(public.devamsizlik_sayisi('63401000-0000-0000-0000-000000000003','ardisik','2027-03-10'::date), 3,
  '…0003 ardisik = 3 (pozitif)'); -- 20
select is(public.devamsizlik_sayisi('63401000-0000-0000-0000-000000000004','ardisik','2027-03-10'::date), 1,
  '…0004 ardisik = 1 (negatif: araya present girince seri sifirlanir)'); -- 21
select is(public.devamsizlik_sayisi('63401000-0000-0000-0000-000000000009','ardisik','2027-03-10'::date), 2,
  '…0009 ardisik = 2 (hafta sonu excused diziyi BOZMAZ — plan D3nun acik maddesi)'); -- 22
select is(public.devamsizlik_sayisi('63401000-0000-0000-0000-000000000010','ardisik','2027-03-10'::date), 1,
  '…0010 ardisik = 1 (unmarked okul gunu seriyi kirar)'); -- 23
select is(public.devamsizlik_sayisi('63401000-0000-0000-0000-000000000002','ardisik','2027-03-10'::date), 0,
  '…0002 ardisik = 0 (bugunu absent DEGIL — paylasimli Sinif1in en guncel okul gunu 0002nin KENDI ''late'' kaydiyla kirilir)'); -- 24

select is(public.devamsizlik_sayisi('63401000-0000-0000-0000-000000000011','toplam','2027-03-10'::date), 0,
  '…0011 toplam = 0 (D1 pencere: 1 Eylul oncesi 5 absent SAYILMAZ)'); -- 25

-- Pencere-içi 1 absent eklenir — eşleşen pozitif ölçüm.
insert into attendance (organization_id, child_id, class_id, date, status, recorded_by) values
  ('63101010-1010-1010-1010-101010101011','63401000-0000-0000-0000-000000000011','63301000-0000-0000-0000-000000000001','2026-09-10','absent','aaaaaa63-0000-0000-0000-000000000001');

select is(public.devamsizlik_sayisi('63401000-0000-0000-0000-000000000011','toplam','2027-03-10'::date), 1,
  '…0011 eslesen pozitif: pencere ICI 1 absent eklenince toplam = 1'); -- 26

select is(public.devamsizlik_sayisi('63401000-0000-0000-0000-000000000060','ardisik','2027-03-10'::date), 0,
  'sinifsiz cocuk (class_id=null) icin ardisik = 0'); -- 27

-- ════════════════════════════════════════════════════════════════════
-- C. Tarama — birinci koşum.
-- ════════════════════════════════════════════════════════════════════
select results_eq(
  $$select count(*)::int from attendance_alerts
     where organization_id in ('63101010-1010-1010-1010-101010101011','63101010-1010-1010-1010-101010101012')$$,
  array[0], 'sigorta: tarama ONCESI attendance_alerts satir sayisi 0'); -- 28
select results_eq(
  $$select count(*)::int from attendance
     where organization_id in ('63101010-1010-1010-1010-101010101011','63101010-1010-1010-1010-101010101012')$$,
  array[54], 'sigorta: tarama ONCESI attendance satir sayisi 54 (fikstur tabani)'); -- 29

create temporary table t63_scan1 as select public.scan_attendance_alerts('2027-03-10'::date) as n;
select is((select n from t63_scan1), 15,
  'scan_attendance_alerts ilk kosum donus degeri 15 (beklenen uyari sayisi)'); -- 30

select results_eq(
  $$select child_id, rule_id, kanal, devamsizlik_gun_sayisi, alici_guardian_id, durum, donem, tetiklenme_tarihi
     from attendance_alerts
    where organization_id in ('63101010-1010-1010-1010-101010101011','63101010-1010-1010-1010-101010101012')
    order by child_id, rule_id$$,
  $$values
    ('63401000-0000-0000-0000-000000000001'::uuid,'63601000-0000-0000-0000-000000000001'::uuid,'uygulama_ici'::text,4,'63501000-0000-0000-0000-000000000002'::uuid,'bekliyor'::text,'2026-2027'::text,'2027-03-10'::date),
    ('63401000-0000-0000-0000-000000000001'::uuid,'63601000-0000-0000-0000-000000000003'::uuid,'uygulama_ici'::text,4,'63501000-0000-0000-0000-000000000002'::uuid,'bekliyor'::text,'2026-2027'::text,'2027-03-10'::date),
    ('63401000-0000-0000-0000-000000000003'::uuid,'63601000-0000-0000-0000-000000000001'::uuid,'uygulama_ici'::text,3,'63501000-0000-0000-0000-000000000003'::uuid,'bekliyor'::text,'2026-2027'::text,'2027-03-10'::date),
    ('63401000-0000-0000-0000-000000000003'::uuid,'63601000-0000-0000-0000-000000000002'::uuid,'resmi_yazi'::text,3,'63501000-0000-0000-0000-000000000004'::uuid,'bekliyor'::text,'2026-2027'::text,'2027-03-10'::date),
    ('63401000-0000-0000-0000-000000000003'::uuid,'63601000-0000-0000-0000-000000000003'::uuid,'uygulama_ici'::text,3,'63501000-0000-0000-0000-000000000003'::uuid,'bekliyor'::text,'2026-2027'::text,'2027-03-10'::date),
    ('63401000-0000-0000-0000-000000000004'::uuid,'63601000-0000-0000-0000-000000000001'::uuid,'uygulama_ici'::text,5,null::uuid,'bekliyor'::text,'2026-2027'::text,'2027-03-10'::date),
    ('63401000-0000-0000-0000-000000000004'::uuid,'63601000-0000-0000-0000-000000000003'::uuid,'uygulama_ici'::text,5,null::uuid,'bekliyor'::text,'2026-2027'::text,'2027-03-10'::date),
    ('63401000-0000-0000-0000-000000000005'::uuid,'63601000-0000-0000-0000-000000000001'::uuid,'uygulama_ici'::text,4,null::uuid,'bekliyor'::text,'2026-2027'::text,'2027-03-10'::date),
    ('63401000-0000-0000-0000-000000000006'::uuid,'63601000-0000-0000-0000-000000000001'::uuid,'uygulama_ici'::text,4,null::uuid,'bekliyor'::text,'2026-2027'::text,'2027-03-10'::date),
    ('63401000-0000-0000-0000-000000000006'::uuid,'63601000-0000-0000-0000-000000000003'::uuid,'uygulama_ici'::text,4,null::uuid,'bekliyor'::text,'2026-2027'::text,'2027-03-10'::date),
    ('63401000-0000-0000-0000-000000000009'::uuid,'63601000-0000-0000-0000-000000000002'::uuid,'resmi_yazi'::text,2,null::uuid,'bekliyor'::text,'2026-2027'::text,'2027-03-10'::date),
    ('63401000-0000-0000-0000-000000000009'::uuid,'63601000-0000-0000-0000-000000000003'::uuid,'uygulama_ici'::text,2,null::uuid,'bekliyor'::text,'2026-2027'::text,'2027-03-10'::date),
    ('63401000-0000-0000-0000-000000000010'::uuid,'63601000-0000-0000-0000-000000000003'::uuid,'uygulama_ici'::text,2,null::uuid,'bekliyor'::text,'2026-2027'::text,'2027-03-10'::date),
    ('63401000-0000-0000-0000-000000000011'::uuid,'63601000-0000-0000-0000-000000000003'::uuid,'uygulama_ici'::text,1,null::uuid,'bekliyor'::text,'2026-2027'::text,'2027-03-10'::date),
    ('63401000-0000-0000-0000-000000000021'::uuid,'63601000-0000-0000-0000-000000000011'::uuid,'uygulama_ici'::text,4,null::uuid,'bekliyor'::text,'2026-2027'::text,'2027-03-10'::date)
  $$,
  'tam sonuc kumesi: 15 satir TAM eslesiyor (sessiz-yesile karsi kilit)'); -- 31

select ok(
  exists(select 1 from attendance_alerts where child_id = '63401000-0000-0000-0000-000000000001'
          and rule_id = '63601000-0000-0000-0000-000000000001' and alici_guardian_id = '63501000-0000-0000-0000-000000000002'),
  '…0001: R1 kaydinda alici G2 (receives_notifications=true+primary) secildi (pozitif)'); -- 32
select is_empty(
  $$select 1 from attendance_alerts where child_id = '63401000-0000-0000-0000-000000000001'
     and alici_guardian_id = '63501000-0000-0000-0000-000000000001'$$,
  '…0001: receives_notifications=false olan G1 HICBIR kayitta alici olarak secilmedi (negatif)'); -- 33

select ok(
  exists(select 1 from attendance_alerts where child_id = '63401000-0000-0000-0000-000000000003'
          and rule_id = '63601000-0000-0000-0000-000000000002' and alici_guardian_id = '63501000-0000-0000-0000-000000000004'),
  '…0003: R2 (ardisik/resmi_yazi) kaydinda alici G4 (is_legal_representative=true) secildi'); -- 34

select is_empty(
  $$select 1 from attendance_alerts where child_id = '63401000-0000-0000-0000-000000000005'
     and rule_id = '63601000-0000-0000-0000-000000000003'$$,
  '…0005 (L2): R3 (L1 kurali) kaydi YOK (negatif — lokasyon eslesmiyor)'); -- 35
select ok(
  exists(select 1 from attendance_alerts where child_id = '63401000-0000-0000-0000-000000000005'
          and rule_id = '63601000-0000-0000-0000-000000000001'),
  '…0005 (L2): R1 (org-genel) kaydi VAR (eslesen pozitif)'); -- 36

select is_empty(
  $$select 1 from attendance_alerts where child_id = '63401000-0000-0000-0000-000000000006' and alici_guardian_id is not null$$,
  '…0006: kayit VAR ama HICBIR kaydinda alici atanmadi (hic velisi yok, D4)'); -- 37

select is_empty(
  $$select 1 from attendance_alerts where child_id = '63401000-0000-0000-0000-000000000007'$$,
  '…0007 (graduated): hic kayit YOK (pasif ogrenci)'); -- 38
select is_empty(
  $$select 1 from attendance_alerts where child_id = '63401000-0000-0000-0000-000000000008'$$,
  '…0008 (silinmis): hic kayit YOK'); -- 39
select is_empty(
  $$select 1 from attendance_alerts where child_id = '63401000-0000-0000-0000-000000000002'$$,
  '…0002: hic kayit YOK (tum esikler altinda)'); -- 40

select is_empty(
  $$select 1 from attendance_alerts where rule_id = '63601000-0000-0000-0000-000000000004'$$,
  'R4 (bildirim_tipi=eposta): hic kayit YOK (D5)'); -- 41
select is_empty(
  $$select 1 from attendance_alerts where rule_id = '63601000-0000-0000-0000-000000000005'$$,
  'R5 (aktif=false): hic kayit YOK (pasif kural)'); -- 42
select is_empty(
  $$select 1 from attendance_alerts where rule_id = '63601000-0000-0000-0000-000000000006'$$,
  'tarama: dogrudan yazilmis sms kurali uyari URETMEZ'); -- 42b

select is_empty(
  $$select 1 from attendance_alerts
     where organization_id in ('63101010-1010-1010-1010-101010101011','63101010-1010-1010-1010-101010101012')
       and durum <> 'bekliyor'$$,
  'tum kayitlarin durumu bekliyor (append-durumunun kaniti)'); -- 43
select is_empty(
  $$select 1 from attendance_alerts
     where organization_id in ('63101010-1010-1010-1010-101010101011','63101010-1010-1010-1010-101010101012')
       and test_modu is distinct from false$$,
  'tum kayitlarda test_modu false'); -- 44
select is_empty(
  $$select 1 from attendance_alerts
     where organization_id in ('63101010-1010-1010-1010-101010101011','63101010-1010-1010-1010-101010101012')
       and belge_path is not null$$,
  'tum kayitlarda belge_path NULL'); -- 45
select is_empty(
  $$select 1 from attendance_alerts
     where organization_id in ('63101010-1010-1010-1010-101010101011','63101010-1010-1010-1010-101010101012')
       and gonderim_tarihi is not null$$,
  'tum kayitlarda gonderim_tarihi NULL'); -- 46
select is_empty(
  $$select 1 from attendance_alerts
     where organization_id in ('63101010-1010-1010-1010-101010101011','63101010-1010-1010-1010-101010101012')
       and donem <> '2026-2027'$$,
  'tum kayitlarin donemi 2026-2027'); -- 47
select is_empty(
  $$select 1 from attendance_alerts
     where organization_id in ('63101010-1010-1010-1010-101010101011','63101010-1010-1010-1010-101010101012')
       and tetiklenme_tarihi <> '2027-03-10'::date$$,
  'tum kayitlarin tetiklenme_tarihi 2027-03-10'); -- 48

-- ════════════════════════════════════════════════════════════════════
-- D. İdempotans.
-- ════════════════════════════════════════════════════════════════════
select is(public.scan_attendance_alerts('2027-03-10'::date), 0,
  'idempotans: ikinci kosum (ayni gun) donus 0'); -- 49
select results_eq(
  $$select count(*)::int from attendance_alerts
     where organization_id in ('63101010-1010-1010-1010-101010101011','63101010-1010-1010-1010-101010101012')$$,
  array[15], 'idempotans: ikinci kosum sonrasi satir sayisi DEGISMEDI (15)'); -- 50
select is(public.scan_attendance_alerts('2027-03-11'::date), 0,
  'idempotans: FARKLI gunle (2027-03-11) ucuncu kosum donus 0 (ayni donem, on conflict kilidi)'); -- 51

update attendance_alerts set durum = 'iptal', iptal_notu = 'test iptali'
 where child_id = '63401000-0000-0000-0000-000000000001' and rule_id = '63601000-0000-0000-0000-000000000001';

select is(public.scan_attendance_alerts('2027-03-10'::date), 0,
  'D9 kalicilik: iptal edilen kayit tekrar taramada YENIDEN ACILMAZ (donus 0)'); -- 52
select is(
  (select durum from attendance_alerts where child_id = '63401000-0000-0000-0000-000000000001' and rule_id = '63601000-0000-0000-0000-000000000001'),
  'iptal', 'D9 eslesen pozitif: iptal edilen kayit HALA iptal durumunda duruyor'); -- 53

-- ════════════════════════════════════════════════════════════════════
-- E. İki-org izolasyonu.
-- ════════════════════════════════════════════════════════════════════
select is_empty(
  $$select 1 from attendance_alerts
     where organization_id = '63101010-1010-1010-1010-101010101012'
       and child_id <> '63401000-0000-0000-0000-000000000021'$$,
  'izolasyon (negatif): org B63 kayitlari YALNIZ …0021 cocuguna ait (baska A63 cocugu YOK)'); -- 54
select ok(
  exists(select 1 from attendance_alerts
          where organization_id = '63101010-1010-1010-1010-101010101012'
            and child_id = '63401000-0000-0000-0000-000000000021'
            and rule_id = '63601000-0000-0000-0000-000000000011'),
  'izolasyon (eslesen pozitif): B63 kaydinin rule_id si B63 un KENDI kurali (…0011)'); -- 55

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"dddddd63-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq(
  $$select count(*)::int from attendance_alerts$$,
  array[1], 'izolasyon (RLS kaniti): owner B63 JWTsiyle attendance_alerts sayimi YALNIZ B63 un 1 satiri (Gorev 1 RLSsi bu veri uzerinde de gecerli)'); -- 56
reset role;

-- ════════════════════════════════════════════════════════════════════
-- F. Kapsam kilidi (regresyon bekçisi) — tarama yoklamaya YAZMIYOR.
-- ════════════════════════════════════════════════════════════════════
select results_eq(
  $$select count(*)::int from attendance
     where organization_id in ('63101010-1010-1010-1010-101010101011','63101010-1010-1010-1010-101010101012')$$,
  array[54], 'kapsam kilidi: tum tarama kosumlari SONRASI attendance satir sayisi DEGISMEDI (54)'); -- 57

select * from finish();
rollback;
