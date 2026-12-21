-- G30 Faz 2 — get_pending_counts(p_org, p_location) pgTAP. Kaynak: görev
-- kartı §1 zorunlu kapsam listesi + kullanıcı kararı 3 (2026-08-19, KAPI 4
-- sıkı kampüs kapısı). İskelet: 40_expenses.sql (iki-org + fikstür üslubu),
-- 79_g29_varsayilan_hukuki_metinler.sql (K4 sahte-yeşil disiplini + UUID
-- önek kalıbı), 99_g41_public.sql (grant/anon throws_ok),
-- 48_lokasyon_okuma.sql (fikstür kalıbı; user_locations adımı Y5-4'te kalktı — profiles satırı
-- auth.users AFTER INSERT trigger'ıyla (handle_new_user, 20260727214711:
-- 160-171) otomatik doğduğundan ayrıca insert EDİLMEZ).
--
-- UUID öneki (dosya no 80): org A80 80101010-…-101011, org B80 …101012,
-- org C80 (yalnız abonelik-negatifi İÇİN, diğer fikstürü BOZMAMAK için
-- AYRI) …101013. Kullanıcılar aaaaaa80…(owner A80)/bbbbbb80…(admin A80;
-- Y5-4'ten beri iki kampüsü de görür — KAPI4 üyelik kapısı hedefi)/ffffff80…
-- (Y5-4b'den beri üyeliksiz; yalnız absence_notices.requested_by — teacher-1 /
-- teacher-2 / accounting kullanıcıları ve parent üyeliği kalktı)/999999-80…(owner B80, izolasyon hedefi)/888888-
-- 80…(owner C80, abonelik-negatifi)/777777-80…(üye OLMAYAN kullanıcı —
-- KAPI 2 negatifi)/666666-80…(suspended üye A80 — KAPI 2 ikinci negatifi).
--
-- K4 (sahte-yeşil) kuralı BAĞLAYICI: her negatif assert'in aynı dosyada
-- POZİTİF ikizi var; her sayaç en az bir fikstür satırıyla > 0 kanıtlanır
-- (hiçbir assert "hep 0 dönüyor" ile yanlışlıkla geçemez).

begin;
create extension if not exists pgtap with schema extensions;
select plan(22); -- Y5-4b: 26→22 — rol dışı üyelik süpürmesi: öğretmen ×2 / muhasebe / veli üyelikleri ile (10), (11), (12), (20) silindi; ffffff80 hesabı üyeliksiz kalır (absence_notices.requested_by) · Y2-2: 26→25 — "KAPI3: iptal edilmis abonelik -> abonelik_yok" iddiası kalktı (abonelik kapısı söküldü); Y4-2: 25→26 — guardian_meeting_notes sigorta iddiası (27) eklendi (gorusme_takip'in 1 sayımı 3 satırlık fikstürden geliyor); Y5-2: 26 — sayı değişmedi, iddia 20 veli muafiyeti kalktığı için olumsuza döndü (gecersiz_girdi); Y5-3: 26 — sayı değişmedi, muhasebe (10) ve öğretmen (11) dalları kalktığı için ikisi de boş nesne bekler; Y5-4: 26 — sayı değişmedi, kampüs–hesap eşlemesi kalktı: admin eksik_evrak 1 → 2 (9), admin Kampus2 gecersiz_girdi → olumlu (18)

-- ════════════════════════════════════════════════════════════════════
-- Kurulum — org A80 (owner + admin + 1 suspended üye; Y5-4b: teacher ×2,
-- accounting ve parent üyelikleri kalktı),
-- org B80 (yalnız owner, izolasyon hedefi), org C80 (yalnız owner,
-- abonelik pasif). 2 aktif lokasyon (A80-1/A80-2) + 1 pasif lokasyon
-- (A80-pasif) + B80'e ait 1 lokasyon (çapraz-org negatifi için).
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaaaa80-0000-0000-0000-000000000001','authenticated','authenticated','owner-a80@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','bbbbbb80-0000-0000-0000-000000000001','authenticated','authenticated','admin-a80@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','ffffff80-0000-0000-0000-000000000001','authenticated','authenticated','parent-a80@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','99999980-0000-0000-0000-000000000001','authenticated','authenticated','owner-b80@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','88888880-0000-0000-0000-000000000001','authenticated','authenticated','owner-c80@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','77777780-0000-0000-0000-000000000001','authenticated','authenticated','disiz-a80@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','66666680-0000-0000-0000-000000000001','authenticated','authenticated','suspended-a80@test.local', now());

insert into organizations (id, name, slug) values
  ('80101010-1010-1010-1010-101010101011','Okul A80','okul-a80-test'),
  ('80101010-1010-1010-1010-101010101012','Okul B80','okul-b80-test'),
  ('80101010-1010-1010-1010-101010101013','Okul C80','okul-c80-test');

insert into organization_members (organization_id, user_id, role, status) values
  ('80101010-1010-1010-1010-101010101011','aaaaaa80-0000-0000-0000-000000000001','owner','active'),
  ('80101010-1010-1010-1010-101010101011','bbbbbb80-0000-0000-0000-000000000001','admin','active'),
  ('80101010-1010-1010-1010-101010101011','66666680-0000-0000-0000-000000000001','admin','suspended'),
  ('80101010-1010-1010-1010-101010101012','99999980-0000-0000-0000-000000000001','owner','active'),
  ('80101010-1010-1010-1010-101010101013','88888880-0000-0000-0000-000000000001','owner','active');

-- Lokasyonlar: A80-1/A80-2 aktif, A80-pasif is_active=false; B80-1 çapraz-org hedefi.
insert into locations (id, organization_id, name, is_active) values
  ('80201000-0000-0000-0000-000000000001','80101010-1010-1010-1010-101010101011','A80 Kampus 1', true),
  ('80201000-0000-0000-0000-000000000002','80101010-1010-1010-1010-101010101011','A80 Kampus 2', true),
  ('80201000-0000-0000-0000-000000000003','80101010-1010-1010-1010-101010101011','A80 Pasif', false),
  ('80201000-0000-0000-0000-000000000004','80101010-1010-1010-1010-101010101012','B80 Kampus', true);

-- Y5-4 (kampüs–hesap eşlemesi kalktı): user_locations tablosu yok.
-- current_location_ids kurucu ve yöneticiye okulun BÜTÜN kampüslerini,
-- diğer rollere boş küme döner — KAPI4'te admin artık Kampus2'yi de geçer
-- (iddia 18), parent hiçbir p_location geçemez (iddia 20).

-- 2 sınıf (A80): sinif1, sinif2. Y5-3b: öğretmen hesaplarını sınıflara bağlayan
-- class_teachers fikstürü çıktı (class_teachers.user_id düştü).
insert into classes (id, organization_id, location_id, name, academic_year) values
  ('80301000-0000-0000-0000-000000000001','80101010-1010-1010-1010-101010101011','80201000-0000-0000-0000-000000000001','Sinif1','2026-2027'),
  ('80301000-0000-0000-0000-000000000002','80101010-1010-1010-1010-101010101011','80201000-0000-0000-0000-000000000002','Sinif2','2026-2027');

-- 3 çocuk: cocuk1→sinif1 (teacher1 kapsamı, parent'ın kendi çocuğu),
-- cocuk2→sinif2 (teacher2 kapsamı — teacher1'in NEGATİF hedefi),
-- cocukB→org B80 (izolasyon hedefi).
insert into children (id, organization_id, location_id, class_id, first_name, last_name, birth_date, status) values
  ('80401000-0000-0000-0000-000000000001','80101010-1010-1010-1010-101010101011','80201000-0000-0000-0000-000000000001','80301000-0000-0000-0000-000000000001','Cocuk80','Bir','2022-01-01','active'),
  ('80401000-0000-0000-0000-000000000002','80101010-1010-1010-1010-101010101011','80201000-0000-0000-0000-000000000002','80301000-0000-0000-0000-000000000002','Cocuk80','Iki','2022-02-02','active'),
  ('80401000-0000-0000-0000-000000000003','80101010-1010-1010-1010-101010101012','80201000-0000-0000-0000-000000000004',null,'Cocuk80','Uc','2022-03-03','active');
-- guardians + child_guardians: parent-a80 → cocuk1 (yalnız).
insert into guardians (id, organization_id, full_name, phone) values
  ('80501000-0000-0000-0000-000000000001','80101010-1010-1010-1010-101010101011','Veli80 Bir','05551234580');
insert into child_guardians (organization_id, child_id, guardian_id, relation) values
  ('80101010-1010-1010-1010-101010101011','80401000-0000-0000-0000-000000000001','80501000-0000-0000-0000-000000000001','anne');

-- staff_members: A80'de 1 personel (izin fikstürü için), B80'de izolasyon
-- hedefi. location_id AÇIKÇA verilir — set_location_id_default trigger'ının
-- (20260812100000:104-137) 3. dalı ("org'un TEK aktif lokasyonu") A80'de İKİ
-- aktif lokasyon olduğundan (Kampus1/Kampus2) belirsiz kalır ve null bırakır
-- (NOT NULL kısıtı fail-closed reddeder) — çok lokasyonlu org'da location_id
-- AÇIKÇA verilmek ZORUNDADIR (aynı trigger'ın kendi yorumu).
insert into staff_members (id, organization_id, location_id, name, role, default_shift, active) values
  ('80601000-0000-0000-0000-000000000001','80101010-1010-1010-1010-101010101011','80201000-0000-0000-0000-000000000001','Personel80 Bir','ogretmen','tam-gun', true),
  ('80601000-0000-0000-0000-000000000002','80101010-1010-1010-1010-101010101012','80201000-0000-0000-0000-000000000004','Personel80 Iki','ogretmen','tam-gun', true);

-- ── absence_notices (mazeret) — A80: cocuk1(sinif1) 2 pending + 1 approved
--    (approved SAYILMAMALI), cocuk2(sinif2) 1 pending (teacher1'in
--    NEGATİF hedefi — teacher1 bunu GÖRMEMELİ); lokasyon dağılımı A80-1 x2,
--    A80-2 x1 (p_location daraltma testi). B80: cocukB 1 pending
--    (izolasyon negatifi — A80 owner'ının sayısına KARIŞMAMALI). ──
insert into absence_notices (organization_id, location_id, child_id, date_from, date_to, reason_type, status, requested_by) values
  ('80101010-1010-1010-1010-101010101011','80201000-0000-0000-0000-000000000001','80401000-0000-0000-0000-000000000001','2026-08-20','2026-08-20','hastalik','pending','ffffff80-0000-0000-0000-000000000001'),
  ('80101010-1010-1010-1010-101010101011','80201000-0000-0000-0000-000000000001','80401000-0000-0000-0000-000000000001','2026-08-21','2026-08-21','hastalik','approved','ffffff80-0000-0000-0000-000000000001'),
  ('80101010-1010-1010-1010-101010101011','80201000-0000-0000-0000-000000000002','80401000-0000-0000-0000-000000000002','2026-08-22','2026-08-22','aile','pending','aaaaaa80-0000-0000-0000-000000000001'),
  ('80101010-1010-1010-1010-101010101012','80201000-0000-0000-0000-000000000004','80401000-0000-0000-0000-000000000003','2026-08-20','2026-08-20','hastalik','pending','99999980-0000-0000-0000-000000000001');
-- → org A80 org-geneli mazeret bekleyen = 2 (A80-1:1 + A80-2:1); teacher1 = 1 (yalnız A80-1).

-- ── staff_leaves (izin) — A80: 1 pending + 1 approved (approved SAYILMAZ).
--    location_id KOLONU YOK — bu tablo p_location'dan ASLA etkilenmemeli. ──
-- requested_by auth.users(id)'ye referans verir (staff_members.id DEĞİL) —
-- bu personelin köprülü hesabı yok (user_id null), talebi owner adına
-- girilmiş sayılır (yalnız FK doğrulaması için, iş kuralı DEĞİL).
insert into staff_leaves (organization_id, staff_id, type, start_date, end_date, status, requested_by) values
  ('80101010-1010-1010-1010-101010101011','80601000-0000-0000-0000-000000000001','yillik','2026-09-01','2026-09-05','pending','aaaaaa80-0000-0000-0000-000000000001'),
  ('80101010-1010-1010-1010-101010101011','80601000-0000-0000-0000-000000000001','hastalik','2026-09-10','2026-09-11','approved','aaaaaa80-0000-0000-0000-000000000001');
-- → org A80 izin bekleyen = 1.

-- ── attendance_alerts (uyari) — A80: cocuk1(sinif1) 1 bekliyor + cocuk2
--    (sinif2) 1 bekliyor + 1 gonderildi (gonderildi SAYILMAZ). Şablon/kural
--    AYRICA insert EDİLMEZ — organizations AFTER INSERT trigger'ı
--    (create_default_alert_config) HER yeni org için OTOMATİK 1 şablon
--    (resmi_yazi) + 1 kural (resmi_yazi eşik=10/toplam, location_id=null
--    org-geneli) açar; yukarıdaki organizations insert'i bunu ZATEN
--    tetikledi — elle AYNI (organization_id, 'resmi_yazi') çiftini eklemeye
--    çalışmak `attendance_alert_templates_tip_unique` ihlaliyle patlardı
--    (ilk taslakta yakalanan hata). Fikstür bu OTOMATİK resmi_yazi kuralının
--    id'sini kullanır (bildirim_tipi='resmi_yazi' süzgeciyle TEK satır
--    garanti). Uyarı satırlarının `kanal` değeri sayaç iddialarının konusu
--    değildir (tablo kısıtı kanal için dört değeri kabul eder). ──
insert into attendance_alerts (organization_id, child_id, rule_id, donem, tetiklenme_tarihi, devamsizlik_gun_sayisi, kanal, durum)
  select '80101010-1010-1010-1010-101010101011','80401000-0000-0000-0000-000000000001', r.id, '2026-2027','2026-08-18',3,'sms','bekliyor'
  from attendance_alert_rules r where r.organization_id = '80101010-1010-1010-1010-101010101011' and r.bildirim_tipi = 'resmi_yazi';
insert into attendance_alerts (organization_id, child_id, rule_id, donem, tetiklenme_tarihi, devamsizlik_gun_sayisi, kanal, durum)
  select '80101010-1010-1010-1010-101010101011','80401000-0000-0000-0000-000000000002', r.id, '2026-2027','2026-08-18',3,'sms','bekliyor'
  from attendance_alert_rules r where r.organization_id = '80101010-1010-1010-1010-101010101011' and r.bildirim_tipi = 'resmi_yazi';
insert into attendance_alerts (organization_id, child_id, rule_id, donem, tetiklenme_tarihi, devamsizlik_gun_sayisi, kanal, durum)
  select '80101010-1010-1010-1010-101010101011','80401000-0000-0000-0000-000000000001', r.id, '2025-2026','2026-01-10',3,'sms','gonderildi'
  from attendance_alert_rules r where r.organization_id = '80101010-1010-1010-1010-101010101011' and r.bildirim_tipi = 'resmi_yazi';
-- → org A80 uyari bekleyen = 2; teacher1 = 1 (yalnız cocuk1).

-- ── invoices (geciken_fatura) — A80: A80-1'de 1 overdue + 1 paid (paid
--    SAYILMAZ), A80-2'de 1 overdue (p_location daraltma testi). ──
insert into invoices (id, organization_id, location_id, child_id, due_date, amount, status) values
  ('80801000-0000-0000-0000-000000000001','80101010-1010-1010-1010-101010101011','80201000-0000-0000-0000-000000000001','80401000-0000-0000-0000-000000000001','2026-07-01',500.00,'overdue'),
  ('80801000-0000-0000-0000-000000000002','80101010-1010-1010-1010-101010101011','80201000-0000-0000-0000-000000000001','80401000-0000-0000-0000-000000000001','2026-06-01',500.00,'paid'),
  ('80801000-0000-0000-0000-000000000003','80101010-1010-1010-1010-101010101011','80201000-0000-0000-0000-000000000002','80401000-0000-0000-0000-000000000002','2026-07-01',300.00,'overdue');
-- → org A80 geciken_fatura = 2 (A80-1:1 + A80-2:1); accounting AYNI.

-- ── consents (bayat_riza) — legal_texts'te yayımlı bir kvkk_aydinlatma
--    sürümü + eski sürümlü bir consents satırı (bayat) + güncel sürümlü
--    bir satır (bayat DEĞİL, negatif kanıt). ──
insert into legal_texts (organization_id, consent_type, surum, icerik, created_by, yayinlandi_at) values
  ('80101010-1010-1010-1010-101010101011','kvkk_aydinlatma','v2.0-2026-08','icerik','aaaaaa80-0000-0000-0000-000000000001', now());
insert into consents (organization_id, subject_type, subject_id, consent_type, text_version, granted, granted_at) values
  ('80101010-1010-1010-1010-101010101011','child','80401000-0000-0000-0000-000000000001','kvkk_aydinlatma','v1.0-2026-08', true, now() - interval '10 days'),
  ('80101010-1010-1010-1010-101010101011','child','80401000-0000-0000-0000-000000000002','kvkk_aydinlatma','v2.0-2026-08', true, now());
-- → org A80 bayat_riza = 1 (yalnız cocuk1'in eski sürümü).

-- Y4-10: yalnız veli sayaçlarını besleyen mesaj, bülten ve okundu fikstürü kalktı (veli dalı boş nesne döner).

-- ── guardian_meeting_notes (gorusme_takip, owner / admin) — Y4-2 (20261118100000_y4_gorusme_notlari.sql).
--    cocuk1 (Kampus1) için üç not: takip günü DÜN ve tamamlanmamış (SAYILIR), takip günü DÜN ama tamamlanmış
--    (SAYILMAZ), takip günü 3 gün SONRA (SAYILMAZ). Tarihler İstanbul gününe göre çalışma anından türetilir
--    (40_expenses.sql İstanbul-fikstür dersi; sayaç `follow_up_date <= İstanbul bugünü` sorar).
--    location_id tetikleyiciyle cocuk1'den (Kampus1) gelir — admin de Kampus1'e atandığından onun sayımı da 1. ──
insert into guardian_meeting_notes (organization_id, child_id, meeting_date, channel, summary, follow_up_date, follow_up_done_at, created_by) values
  ('80101010-1010-1010-1010-101010101011','80401000-0000-0000-0000-000000000001',(now() at time zone 'Europe/Istanbul')::date - 2,'telefon','Takip gecikmis',(now() at time zone 'Europe/Istanbul')::date - 1, null,'aaaaaa80-0000-0000-0000-000000000001'),
  ('80101010-1010-1010-1010-101010101011','80401000-0000-0000-0000-000000000001',(now() at time zone 'Europe/Istanbul')::date - 2,'yuz_yuze','Takip tamamlandi',(now() at time zone 'Europe/Istanbul')::date - 1, now(),'aaaaaa80-0000-0000-0000-000000000001'),
  ('80101010-1010-1010-1010-101010101011','80401000-0000-0000-0000-000000000001',(now() at time zone 'Europe/Istanbul')::date - 2,'whatsapp','Takip ileride',(now() at time zone 'Europe/Istanbul')::date + 3, null,'aaaaaa80-0000-0000-0000-000000000001');
-- → org A80 gorusme_takip = 1 (owner ve admin); org B80 = 0.

-- ════════════════════════════════════════════════════════════════════
-- NEGATİFLER (KAPI 1-4) — her biri aşağıdaki POZİTİF bölümüyle eşleşir.
-- ════════════════════════════════════════════════════════════════════

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaa80-0000-0000-0000-000000000001","role":"authenticated"}', true);

select throws_ok(
  $$select public.get_pending_counts(null, null)$$,
  'P0001', 'gecersiz_girdi', 'KAPI1: p_org null -> gecersiz_girdi');                                    -- 1

reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"77777780-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.get_pending_counts('80101010-1010-1010-1010-101010101011'::uuid, null)$$,
  'P0001', 'yetkisiz', 'KAPI2: uye OLMAYAN kullanici -> yetkisiz');                                      -- 2

reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"66666680-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.get_pending_counts('80101010-1010-1010-1010-101010101011'::uuid, null)$$,
  'P0001', 'yetkisiz', 'KAPI2: suspended uyelik -> yetkisiz');                                           -- 3

-- Y2-2: "KAPI3: iptal edilmis abonelik -> abonelik_yok" (4) iddiası kalktı — abonelik kapısı söküldü (get_pending_counts artık abonelik sormaz).

reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaa80-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.get_pending_counts('80101010-1010-1010-1010-101010101011'::uuid, '80201000-0000-0000-0000-000000000004'::uuid)$$,
  'P0001', 'gecersiz_girdi', 'KAPI4: p_location baska orga ait -> gecersiz_girdi');                      -- 5
select throws_ok(
  $$select public.get_pending_counts('80101010-1010-1010-1010-101010101011'::uuid, '80201000-0000-0000-0000-000000000003'::uuid)$$,
  'P0001', 'gecersiz_girdi', 'KAPI4: p_location pasif (is_active=false) -> gecersiz_girdi');             -- 6
select throws_ok(
  $$select public.get_pending_counts('80101010-1010-1010-1010-101010101011'::uuid, gen_random_uuid())$$,
  'P0001', 'gecersiz_girdi', 'KAPI4: p_location var olmayan uuid -> gecersiz_girdi');                    -- 7
reset role;

-- ════════════════════════════════════════════════════════════════════
-- POZİTİF ikizler — rol bazlı tam jsonb eşitliği (izolasyon + kapsam
-- kanıtı: yalnız fikstürdeki GERÇEK sayılar, org B80/başka sınıf/başka
-- veli SIZMAZ).
-- ════════════════════════════════════════════════════════════════════

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaa80-0000-0000-0000-000000000001","role":"authenticated"}', true);
-- G30 5/B: get_pending_counts'a 'dekont' anahtari eklendi (bu fikstürde bekleyen dekont YOK → 0); Y3-2a: iki sayaç anahtarı kalktı (owner / admin dalı 10 → 8); ön kayıt sayacı da kalktı (Y3-3, 2026-11-14: owner / admin dalı 7 anahtar); G45 Görev 7: 'eksik_evrak' anahtari eklendi (bu fikstürde cocuk1/cocuk2'nin HİÇ child_documents satırı yok → ikisi de eksik = 2, owner'ın current_location_ids'i TÜM lokasyonları döner); testin AMACI (tam anahtar kümesi) değişmedi.
select is(
  public.get_pending_counts('80101010-1010-1010-1010-101010101011'::uuid, null),
-- Y4-2: 'gorusme_takip' anahtari eklendi (owner / admin dalı 7 → 8 anahtar; fikstürde günü geçmiş tamamlanmamış 1 not, tamamlanmış ve ileri tarihli notlar sayılmaz → 1).
-- Y4-5a: 'dekont' anahtari kalktı (dekont onay kuyruğu Y4-4'te söküldü; owner / admin dalı 8 → 7 anahtar).
  '{"mazeret":2,"izin":1,"uyari":2,"geciken_fatura":2,"bayat_riza":1,"eksik_evrak":2,"gorusme_takip":1}'::jsonb,
  'POZITIF owner: 7 anahtar, org A80 GERCEK sayilar (org B80 karismiyor)');                             -- 8
reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"bbbbbb80-0000-0000-0000-000000000001","role":"authenticated"}', true);
-- G30 5/B: get_pending_counts'a 'dekont' anahtari eklendi (bu fikstürde bekleyen dekont YOK → 0); Y3-2a: iki sayaç anahtarı kalktı (owner / admin dalı 10 → 8); ön kayıt sayacı da kalktı (Y3-3, 2026-11-14: owner / admin dalı 7 anahtar); G45 Görev 7: 'eksik_evrak' anahtari eklendi — current_location_ids'e bakan tek anahtar (KK6 kopyası, get_document_compliance roster'ıyla AYNI kalıp). Y5-4: kampüs–hesap eşlemesi kalktı; admin'in current_location_ids'i owner'ınki gibi iki kampüsü de döner → eksik_evrak Kampus2'deki cocuk2'yi de sayar (1 → 2) ve admin owner ile TAM AYNI.
select is(
  public.get_pending_counts('80101010-1010-1010-1010-101010101011'::uuid, null),
-- Y4-2: 'gorusme_takip' anahtari eklendi — owner ile AYNI (1).
-- Y4-5a: 'dekont' anahtari kalktı (owner ile AYNI gerekçe).
  '{"mazeret":2,"izin":1,"uyari":2,"geciken_fatura":2,"bayat_riza":1,"eksik_evrak":2,"gorusme_takip":1}'::jsonb,
  'Y5-4 kampus: POZITIF admin owner ile TAM AYNI (eksik_evrak dahil — admin okulun iki kampusunu de gorur)'); -- 9
reset role;

-- Y5-4b: (10) accounting, (11) teacher1 ve (12) parent boş nesne iddiaları silindi.

-- ════════════════════════════════════════════════════════════════════
-- p_location daraltması — DARALTIR (mazeret/geciken_fatura, location_id
-- VAR) vs DARALTMAZ (izin/uyari, location_id YOK). owner: current_
-- location_ids TÜM lokasyonları döndürdüğünden KAPI4 üyelik kapısı ona
-- pratikte etki etmez (yalnız varlık+aktif kontrolünden geçer).
-- ════════════════════════════════════════════════════════════════════

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaa80-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is(
  (public.get_pending_counts('80101010-1010-1010-1010-101010101011'::uuid, '80201000-0000-0000-0000-000000000001'::uuid)->>'mazeret')::int,
  1, 'p_location DARALTIR: mazeret A80-Kampus1 = 1');                                                    -- 13
select is(
  (public.get_pending_counts('80101010-1010-1010-1010-101010101011'::uuid, '80201000-0000-0000-0000-000000000002'::uuid)->>'mazeret')::int,
  1, 'p_location DARALTIR: mazeret A80-Kampus2 = 1 (1+1=2=org-geneli)');                                 -- 14
select is(
  (public.get_pending_counts('80101010-1010-1010-1010-101010101011'::uuid, '80201000-0000-0000-0000-000000000001'::uuid)->>'geciken_fatura')::int,
  1, 'p_location DARALTIR: geciken_fatura A80-Kampus1 = 1 (1+1=2=org-geneli)');                          -- 15
select is(
  (public.get_pending_counts('80101010-1010-1010-1010-101010101011'::uuid, '80201000-0000-0000-0000-000000000001'::uuid)->>'izin')::int,
  1, 'p_location DARALTMAZ: izin (location_id YOK) her lokasyonla AYNI = 1');                            -- 16
select is(
  (public.get_pending_counts('80101010-1010-1010-1010-101010101011'::uuid, '80201000-0000-0000-0000-000000000001'::uuid)->>'uyari')::int,
  2, 'p_location DARALTMAZ: uyari (location_id YOK) her lokasyonla AYNI = 2 (org-geneli)');              -- 17
reset role;

-- ════════════════════════════════════════════════════════════════════
-- KARAR 3 (2026-08-19) — KAPI4 sıkı kampüs kapısı: p_location yalnız
-- current_location_ids içindeyse geçer. Y5-4: admin okulun BÜTÜN kampüslerini
-- geçer (başka okulun kampüsü iddia 5'te reddedilir); parent MUAF DEĞİL
-- (Y5-2: muafiyet kalktı; current_location_ids parent'a boş döner).
-- ════════════════════════════════════════════════════════════════════

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"bbbbbb80-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is(
  (public.get_pending_counts('80101010-1010-1010-1010-101010101011'::uuid, '80201000-0000-0000-0000-000000000002'::uuid)->>'mazeret')::int,
  1, 'Y5-4 kampus: KAPI4 admin okulun obur kampusu Kampus2 yi de gecer, mazeret=1 (iddia 14 ile ayni)'); -- 18
select is(
  (public.get_pending_counts('80101010-1010-1010-1010-101010101011'::uuid, '80201000-0000-0000-0000-000000000001'::uuid)->>'mazeret')::int,
  1, 'KAPI4 uyelik POZITIF: admin Kampus1i isteyince basarili, mazeret=1');                               -- 19
reset role;

-- Y5-4b: (20) parent KAPI4 iddiası silindi.

-- ════════════════════════════════════════════════════════════════════
-- Grant kontrolü.
-- ════════════════════════════════════════════════════════════════════

set local role anon;
select throws_ok(
  $$select public.get_pending_counts('80101010-1010-1010-1010-101010101011'::uuid, null)$$,
  '42501', 'permission denied for function get_pending_counts',
  'anon rolune EXECUTE yok');                                                                            -- 21
reset role;

select ok(
  has_function_privilege('authenticated', 'public.get_pending_counts(uuid,uuid)', 'execute'),
  'authenticated rolune EXECUTE VAR');                                                                   -- 22

-- ════════════════════════════════════════════════════════════════════
-- İzolasyon ek kanıtı — org B80 owner'ı KENDİ org'unu sorgular, A80
-- verisi hiç görünmez (#8'in ikinci yönü: org B80'in KENDİ fikstürü de
-- doğru sayılıyor mu).
-- ════════════════════════════════════════════════════════════════════

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"99999980-0000-0000-0000-000000000001","role":"authenticated"}', true);
-- G30 5/B: get_pending_counts'a 'dekont' anahtari eklendi (bu fikstürde bekleyen dekont YOK → 0); Y3-2a: iki sayaç anahtarı kalktı (owner / admin dalı 10 → 8); ön kayıt sayacı da kalktı (Y3-3, 2026-11-14: owner / admin dalı 7 anahtar); G45 Görev 7: 'eksik_evrak' anahtari eklendi (org B80'in cocukB'si (satır 106) HİÇ child_documents satırı olmadan var → eksik = 1, org A80'in eksik_evrak'ıyla KARIŞMADIĞI için izolasyon kanıtının bir parçası); testin AMACI (tam anahtar kümesi) değişmedi.
select is(
  public.get_pending_counts('80101010-1010-1010-1010-101010101012'::uuid, null),
-- Y4-2: 'gorusme_takip' anahtari eklendi — org B80'de görüşme notu yok → 0 (org A80'in notu SIZMAZ).
-- Y4-5a: 'dekont' anahtari kalktı (owner A80 ile AYNI gerekçe).
  '{"mazeret":1,"izin":0,"uyari":0,"geciken_fatura":0,"bayat_riza":0,"eksik_evrak":1,"gorusme_takip":0}'::jsonb,
  'IZOLASYON: org B80 owner sadece KENDI 1 mazeret satirini gorur');                                     -- 23
reset role;

-- ════════════════════════════════════════════════════════════════════
-- Sigorta — bölüm sonu org-kapsamlı satır-sayısı kontrolleri (K4 disiplini).
-- ════════════════════════════════════════════════════════════════════

select results_eq(
  $$select count(*)::int from absence_notices where organization_id in
    ('80101010-1010-1010-1010-101010101011','80101010-1010-1010-1010-101010101012')$$,
  array[4], 'sigorta: A80+B80 toplam absence_notices satiri 4 (fikstur bozulmadi)');                     -- 24
select results_eq(
  $$select count(*)::int from attendance_alerts where organization_id = '80101010-1010-1010-1010-101010101011'$$,
  array[3], 'sigorta: A80 attendance_alerts satiri 3 (2 bekliyor + 1 gonderildi)');                      -- 25
select results_eq(
  $$select count(*)::int from invoices where organization_id = '80101010-1010-1010-1010-101010101011'$$,
  array[3], 'sigorta: A80 invoices satiri 3 (2 overdue + 1 paid)');                                      -- 26
select results_eq(
  $$select count(*)::int from guardian_meeting_notes where organization_id = '80101010-1010-1010-1010-101010101011'$$,
  array[3], 'sigorta (Y4-2): A80 guardian_meeting_notes satiri 3 (gecikmis + tamamlanmis + ileri tarihli; sayac yalniz 1ini sayar)'); -- 27

select * from finish();
rollback;
