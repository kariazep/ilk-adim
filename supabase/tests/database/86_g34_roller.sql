-- G34 (rol sistemi düzeltmeleri) — ORTAK pgTAP fikstürü. Bu dosyaya A1 (log_
-- communication muhasebe kapısı), A2 (fatura üret/iptal), A4 (davet CHECK
-- daraltma), B3 (consent RPC + literal-policy bekçisi), D1 (upgrade RPC
-- matrise bağlama), D2 (personel köprüsü accounting) test blokları SIRAYLA
-- APPEND edilir (bkz. .superpowers/sdd/34-rol-sistemi/progress.md — kesişim
-- tablosu). plan(N) sayısı her eklemede güncellenir; aşağıdaki Kurulum bloğu
-- TEK SEFER kurulur, yeni test blokları yalnız kendi ihtiyaç duydukları EK
-- fikstür satırlarını (fee_plan/çocuk/invitations (Y5-1'de silindi)/vb.) kendi bölümlerinde,
-- bu blok BOZULMADAN ekler.
--
-- Dosya numarası notu: plan brief'leri "60_g34_roller.sql" varsayıyordu ancak
-- yazım anında (Görev A1) 60 numarası DOLUYDU (60_bulletins_sema.sql, G23
-- serisi) — `ls supabase/tests/database/` doğrulaması sonrası 61-85 de dolu
-- çıktı, sıradaki boş numara 86 kullanıldı. Sonraki görevler (A2/A4/B3/D1/
-- D2) brief'lerindeki "60 dosyasına ekle" talimatını BU dosyaya
-- (`86_g34_roller.sql`) yönlendirmeli.
--
-- UUID kalıbı (repo konvansiyonu — bkz. 44_muhasebe_rol.sql (Y5-4b'de kalktı)/41_communication_
-- logs.sql): dosya numarası (86) önek olarak kullanılır — başka hiçbir test
-- dosyasıyla çakışmaz.

begin;
create extension if not exists pgtap with schema extensions;
select plan(6);   -- Y5-4b: 13→6 — rol dışı üyelik süpürmesi: öğretmen / muhasebe / veli üyelikleri ile (1), (2), (3), (4), (5), (7), (8) silindi; role_can owner messages.center (15) yokluk iddiası durur · Y2-3: 17→14 — D1 (create_subscription_request: yetkisiz admin, owner lives_ok, audit_log satırı) 3 iddiası kalktı · Y4-10: 14→16 — role_can messages.center kalktı (15) + fees.manage pozitif eşi (16) · Y5-1: 16→13 — A4 davet CHECK iddiaları (9, 10, 11) kalktı (invitations düştü) · Y5-3: 13→13 — accounting olumluları (1, 3, 5) yetkisiz'e, davranış kanıtları (4, 6) "fatura oluşmadı / pending kaldı"ya çevrildi; literal policy sayacı (12) 18→4 · Y5-3b: 13→13 — D2 (13) "userId anahtarı yok sayılır, kayıt oluşur"a, (14) "satır user_id'siz kalıcı"ya çevrildi (staff_members.user_id düştü, save_staff_member anahtarı okumaz)

-- ════════════════════════════════════════════════════════════════════
-- Kurulum (postgres rolü; RLS bypass) — ORTAK fikstür: bir org, owner ve
-- admin üyesi + aktif abonelik. Y5-4b: teacher / accounting / parent
-- üyelikleri kalktı; dddddd86 hesabı üyeliksiz durur ((13)'ün userId değeri).
-- ════════════════════════════════════════════════════════════════════

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000000','aaaaaa86-0000-0000-0000-000000000001','authenticated','authenticated','owner-g3486@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','bbbbbb86-0000-0000-0000-000000000001','authenticated','authenticated','admin-g3486@test.local', now()),
  ('00000000-0000-0000-0000-000000000000','dddddd86-0000-0000-0000-000000000001','authenticated','authenticated','accounting-g3486@test.local', now());

insert into organizations (id, name, slug) values
  ('86101010-1010-1010-1010-101010101011','Okul G3486','okul-g3486-test');

insert into organization_members (organization_id, user_id, role) values
  ('86101010-1010-1010-1010-101010101011','aaaaaa86-0000-0000-0000-000000000001','owner'),
  ('86101010-1010-1010-1010-101010101011','bbbbbb86-0000-0000-0000-000000000001','admin');

-- ════════════════════════════════════════════════════════════════════
-- Görev A1 — log_communication muhasebe kapısı (F2, K-B1 record_payment
-- emsali): kapı org.staff VEYA reminders.use'a genişler. Kaynak brief:
-- .superpowers/sdd/34-rol-sistemi/gorev-A1-brief.md.
-- ════════════════════════════════════════════════════════════════════

-- Y5-4b: (1) accounting ve (2) parent log_communication iddiaları silindi.

-- ════════════════════════════════════════════════════════════════════
-- Görev A2 — fatura üret/iptal kapılarını fees.manage'e aç (F3, K-G34-1).
-- Kaynak brief: .superpowers/sdd/34-rol-sistemi/gorev-A2-brief.md. Fikstür:
-- EK bir fee_plan + çocuk (doğrudan INSERT — save_fee_plan bu görevin
-- kapsamı DIŞINDA; kalıp 13_fee_rpc.sql'den kopyalandı). Ortak org 86'nın
-- 'trial' aboneliği zaten fees:true taşıyor (20260727214711_platform.sql:221)
-- — effective_feature(org,'fees') fixture DEĞİŞMEDEN true döner, ayrı org
-- GEREKMEDİ (A1 devir notundaki fikstür uyarısı).
--
-- DEVİR NOTU — bu fikstür LOKASYON-KAPSAMLI (düzeltme, kontrolör bulgusu
-- A2 fix round 1). Tarihçe: aşağıdaki otomatik atama anlatımı o tarihindir;
-- assign_default_location trigger'ı ve user_locations Y5-4'te, accounting
-- üyeliği Y5-4b'de kalktı — bugün current_location_ids kurucu ve yöneticiye
-- okulun bütün kampüslerini döner. O tarihte: org 86 satırı INSERT edilir edilmez `create_default_
-- location()` (20260812100000_g20_lokasyon_kolonlar.sql:60-69, organizations
-- üzerinde AFTER INSERT trigger) o org için 'Merkez' adlı BİR lokasyon açar;
-- ardından gelen `organization_members` INSERT'leri `assign_default_
-- location()`'ı (20260811100000_g20_lokasyon_temel.sql:239-270, organization_
-- members üzerinde AFTER INSERT trigger) tetikler — org'un TEK aktif
-- lokasyonu olduğundan admin/teacher/accounting rolündeki (owner HARİÇ;
-- owner zaten current_location_ids'te TÜM lokasyonları görür) her AKTİF üye
-- (status='active' varsayılan) o lokasyona `user_locations`'a otomatik
-- atanırdı (trigger ve tablo Y5-4'te silindi). Aşağıda eklenen çocuk da `set_location_id_default()` trigger'ıyla
-- (child_id yok → class_id yok → org'un TEK aktif lokasyonu dalı) aynı
-- Merkez'e damgalanır, generate_invoices'ın ürettiği fatura da child_id
-- üzerinden AYNI lokasyonu devralır. Sonuç: cancel_invoice'daki G20 lokasyon
-- kapısı (`v_invoice.location_id not in (select current_location_ids(v_org))`)
-- accounting için GERÇEKTEN SAĞLANIR — fatura Merkez'e damgalı, çağıran da
-- Merkez'e atanmış, ikisi EŞLEŞİR. (Önceki not "location_id NULL kalır, NULL
-- not in (...) NULL'a düşer, kapı atlanır" YANLIŞTI — org'da HİÇ lokasyon
-- yoksa bile sonuç tersine döner: `x not in (boş küme)` Postgres'te HER x
-- için TRUE'dur, yani boş küme varsayımı test 5'i GEÇİRMEZ, YETKİSİZ'le
-- DÜŞÜRÜRDÜ. Sonraki görevler — A4/B3/D1/D2 — bu fikstüre lokasyon-bilgisiz
-- bir varsayımla EKLEME YAPMASIN; org 86'da HER ZAMAN bir 'Merkez' lokasyonu
-- ve staff rollerinde otomatik atama VARDIR — atama Y5-4'te kalktı.)
-- ════════════════════════════════════════════════════════════════════

insert into fee_plans (id, organization_id, name, amount, period) values
  ('86201000-0000-0000-0000-000000000001','86101010-1010-1010-1010-101010101011','G34 Test Planı',1000.00,'monthly');

insert into children (id, organization_id, first_name, last_name, birth_date, status) values
  ('86401000-0000-0000-0000-000000000001','86101010-1010-1010-1010-101010101011','Cocuk','G34',
   ((now() at time zone 'Europe/Istanbul')::date - interval '3 years')::date,'active');

-- Y5-4b: (3) accounting generate_invoices iddiası ve accounting kimliğiyle
-- koşan (4) davranış kanıtı silindi.
set local role authenticated;

-- Fikstür adımı (Y5-3): bekleyen faturayı kurucu üretir.
select set_config('request.jwt.claims','{"sub":"aaaaaa86-0000-0000-0000-000000000001","role":"authenticated"}', true);
do $$
begin
  perform public.generate_invoices(jsonb_build_object(
    'organization_id','86101010-1010-1010-1010-101010101011',
    'fee_plan_id','86201000-0000-0000-0000-000000000001',
    'due_date',((now() at time zone 'Europe/Istanbul')::date - 5)::text,
    'child_ids', jsonb_build_array('86401000-0000-0000-0000-000000000001')));
end;
$$;

-- Y5-4b: (5) accounting cancel_invoice iddiası silindi.
reset role;

-- (6) fikstür kanıtı: kurucunun ürettiği fatura pending/1000.00 olarak DURUYOR
-- (Y5-4b: reddedilen iptal denemesi (5) silindi; iddia postgres bağlamında kalır).
select ok(
  (select status = 'pending' and amount = 1000.00 from invoices
   where child_id = '86401000-0000-0000-0000-000000000001'
     and fee_plan_id = '86201000-0000-0000-0000-000000000001'
     and due_date = ((now() at time zone 'Europe/Istanbul')::date - 5)),
  'A2: kurucunun urettigi fatura status=''pending'' (Y5-4b)');                                                           -- 6

-- Y5-4b: (7)-(8) teacher iddiaları silindi.

-- ════════════════════════════════════════════════════════════════════
-- Görev A4 — davet CHECK daraltma: Y5-1'de invitations tablosu düştüğü için
-- üç iddiası (9, 10, 11) ve temizlik satırı kalktı; numaralar yeniden yazılmaz.
-- ════════════════════════════════════════════════════════════════════

-- ════════════════════════════════════════════════════════════════════
-- Görev B3 — consent RPC'sini matrise bağla + literal-policy bekçisi (F22).
-- Kaynak brief: .superpowers/sdd/34-rol-sistemi/gorev-B3-brief.md.
-- get_org_health_consent_status'un kapısı literal üçlü (`v_role not in
-- ('owner','admin','teacher')`) yerine role_can(v_role,'org.staff') kullanır
-- — davranış BİREBİR AYNI (org.staff = owner/admin/teacher). Ayrı bir
-- davranış testi EKLENMEDİ: 48_lokasyon_okuma.sql (test 13-15) ve
-- 31_child_health_profiles.sql zaten bu RPC'yi owner/admin/teacher/lokasyon
-- kırılımıyla kapsıyor — bu görev yalnız kapının İÇ UYGULAMASINI değiştirdi,
-- davranışı değil; mevcut testlerin yeşil kalması davranış-korunumunun kanıtı.
--
-- G34 (F22) — LİTERAL POLİCY BEKÇİSİ: role_can MERKEZİNDEN geçmeyen
-- (tanımında literal 'owner'/'admin'/'teacher' geçen) policy sayısı
-- DONDURULDU. Regex spec'e göre (docs/audit/34-rol-sistemi.md F22) ÜÇ
-- literal aile de sayılır — yalnız owner/admin DEĞİL, 'teacher' literal'i
-- de dahil (kontrolör düzeltmesi, fix round 1: ilk sürüm 'teacher' ailesini
-- kaçırıyordu).
--
-- Güncelleme yönleri (ikisi de AYNI commit'te sayıyı değiştirmeli):
--   (a) YENİ bir literal policy eklenirse sayı YUKARI çıkar — bu test
--       KIRMIZI düşer; tercih edilen düzeltme literal EKLEMEMEK, role_can
--       kullanmaktır (bilinçli istisna ise sayı aynı commit'te güncellenir,
--       permissions-bekci istisna kalıbı).
--   (b) mevcut bir literal policy role_can'a TAŞINIRSA (bu görevin
--       consent-RPC kapısında yaptığı gibi) sayı AŞAĞI iner — bu da aynı
--       commit'te güncellenmelidir (ilerleme kanıtı).
--
-- BİLİNEN SINIRLILIK: KARIŞIK (mixed) bir policy — bir dalda role_can(...),
-- başka bir dalda literal (ör. `role_can(...) or current_role(...) =
-- 'owner'`) — `!~ 'role_can'` filtresiyle DIŞLANIR, yani SAYILMAZ. Bu
-- bekçi yalnız role_can'ı HİÇ kullanmayan SAF literal policy'leri yakalar.
--
-- Sayı (18) yerel DB'de ölçüldü: owner/admin ailesi — bulletin_child_notes/
-- bulletin_photos/class_memberships/daily_bulletins tablolarındaki
-- *_staff_select policy'leri (4); teacher ailesi — absence_notices/
-- bulletin_child_notes/bulletin_photos/child_contacts/
-- child_documents/child_health_profiles/class_memberships/communication_
-- logs/daily_bulletins/media_items/medication_logs/
-- service_routes/staff_leaves/staff_members tablolarındaki
-- *_teacher_select policy'leri (14) — toplam 18. Hepsi bu görevin KAPSAMI
-- DIŞINDA, dondurulmuş mevcut borç.
--
-- Y4-10 (20261129100000_y4_silinenler_veritabani.sql): 22 → 18 (22: G34
-- ölçümü, gorev-B3-report.md fix round 1 eki). Düşen üç tablonun dört literal
-- policy'si (bulletin_reads_staff_select ve _teacher_select,
-- development_reports_teacher_select, message_threads_teacher_select)
-- tablolarıyla kalktı.
--
-- Y5-3 (20261209100000_y5_ogretmen_muhasebe_erisimi.sql): 18 → 4. Teacher
-- ailesinin 14 *_teacher_select policy'si düştü; kalan dört, owner/admin
-- ailesinin *_staff_select policy'leridir (bulletin_child_notes, bulletin_photos,
-- class_memberships, daily_bulletins — yerel DB'de ölçüldü).
select is(
  (select count(*)::int from pg_policies
    where schemaname = 'public'
      and (coalesce(qual,'') || coalesce(with_check,'')) ~ '''(owner|admin|teacher)'''
      and (coalesce(qual,'') || coalesce(with_check,'')) !~ 'role_can'),
  4,
  'role_can dışı literal policy sayısı donduruldu (G34)');                                                                -- 12

-- ════════════════════════════════════════════════════════════════════
-- Görev D1 (Y2-3, 2026-11-12): create_subscription_request düştü; org.subscription
-- kapısına bağlı üç iddia (yetkisiz admin, owner lives_ok, audit_log satırı) ve
-- oluşturdukları audit_log / subscription_requests temizliği söküldü:
-- plan(17) → plan(14).
-- ════════════════════════════════════════════════════════════════════

-- ════════════════════════════════════════════════════════════════════
-- Görev D2 — personel köprü guard'ına accounting eklenir (F15). Kaynak
-- brief: .superpowers/sdd/34-rol-sistemi/gorev-D2-brief.md. Migration:
-- 20260827150000_g34_kopru_accounting.sql. `save_staff_member`'ın user_id
-- köprü guard'ı (FİX TURU 1) yalnız teacher/admin/owner üyeleri bir staff
-- kartına köprülemeye izin veriyordu; 20260821130000_g26_haklar_personel.
-- sql zaten accounting'in KENDİ staff satırını OKUMASINI açmıştı (okuma
-- açık / yazma-köprüsü kapalı çelişkisi) — bu görev guard'ın rol listesine
-- accounting'i ekler. parent köprüsü KAPALI kalır (FİX TURU 1'in özgün
-- gerekçesi aynen geçerli; ayrı bir negatif test bu dosyaya EKLENMEDİ —
-- 37_staff_members.sql'in "user_id PARENT üyeye köprüleme denemesi" iddiası zaten owner→parent köprüleme denemesini
-- gecersiz_girdi ile kapsıyor, davranış bu görevle DEĞİŞMEDİ).
--
-- Y5-3b (20261210100000_y5_hesap_bagi_kolonlari.sql): staff_members.user_id
-- düştü; save_staff_member profildeki userId anahtarını artık OKUMAZ (köprü
-- guard'ı gövdeden çıktı). (13) ve (14) "anahtar yok sayılır, kayıt oluşur"
-- davranışını sınar.
-- ════════════════════════════════════════════════════════════════════

-- (13) owner: accounting üyesinin (dddddd86) id'sini userId anahtarıyla
-- göndererek YENİ bir staff kartı kaydeder (role='idari') → lives_ok
-- (Y5-3b: anahtar yok sayılır, hata yok).
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa86-0000-0000-0000-000000000001","role":"authenticated"}', true);
select lives_ok(
  $$create temporary table g86_d2_staff as select public.save_staff_member(
      '86101010-1010-1010-1010-101010101011', null,
      jsonb_build_object('name','G34 D2 Muhasebe Koprusu','role','idari','defaultShift','tam-gun',
        'active',true,'userId','dddddd86-0000-0000-0000-000000000001')
    ) as id$$,
  'D2 (Y5-3b): owner userId anahtarı gönderse de anahtar yok sayılır, staff kartı kaydedilir');                         -- 13

-- (14) davranış kanıtı (A1/A2/A4/D1 hakemlik emsali — yalnız lives_ok
-- YETERSİZ): yeni satır gerçekten kalıcı oldu mu? (Y5-3b: köprü kolonu yok.)
select ok(
  (select count(*) = 1 from staff_members
   where id = (select id from g86_d2_staff)
     and organization_id = '86101010-1010-1010-1010-101010101011'
     and role = 'idari'),
  'D2 (Y5-3b): userId anahtarıyla kaydedilen staff satırı kalıcı olarak bulunuyor');                                  -- 14
reset role;

-- DEVİR NOTU: yukarıdaki staff_members satırı BURADA silinir (staff_leaves.
-- staff_id → on delete cascade, drivers.staff_id → on delete set null
-- [service_routes.driver_staff_id G34 D3 ile SÖKÜLDÜ — final inceleme M1];
-- bu satıya HİÇBİR bağımlı satır
-- oluşturulmadı — grep-doğrulandı — A4/D1 emsali, fikstür sonraki bölümlere
-- temiz kalsın diye). Tarihçe (create_staff_invitation ve invitations
-- Y5-1'de silindi; o tarihte): staff_members quota'ya GİRMEZDİ —
-- create_staff_invitation'ın personel_limiti sorgusu yalnız
-- organization_members (status='active', role in owner/admin/teacher/
-- accounting) + invitations (bekleyen/süresi dolmamış) sayardı
-- (20260808180000_muhasebe_davet.sql:87-97); kota sayımı da onlarla kalktı.
delete from staff_members where id = (select id from g86_d2_staff);
drop table g86_d2_staff;

-- ════════════════════════════════════════════════════════════════════
-- Y4-10 (20261129100000_y4_silinenler_veritabani.sql) — role_can'den yalnız
-- messages.center dalı kalktı. Pozitif eş: öbür izin anahtarları durur.
-- ════════════════════════════════════════════════════════════════════
select is(public.role_can('owner','messages.center'), false,
  'Y4-10: role_can owner messages.center=false (izin anahtari kalkti)');                                                -- 15
select is(public.role_can('owner','fees.manage'), true,
  'Y4-10 (pozitif es): role_can owner fees.manage=true');                                                               -- 16

select * from finish();
rollback;
