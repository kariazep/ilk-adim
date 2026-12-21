-- G26 Bölüm 6 Görev 5 — veri sahibi hakları zincirinin BEŞİNCİ görevi:
-- personel kendi-verisi (D5). "Sistemdeki Verilerim" bölümü (routes/settings/
-- profile.tsx) personelin kendi `staff_members`/`staff_leaves` satırlarını
-- salt-okunur gösterir — ama Opus keşif-teyidi (görev kartı §1 RLS tablosu)
-- şunu bulmuştu: accounting rolü BUGÜN kendi staff_members/staff_leaves
-- satırını GÖREMİYOR (mevcut SELECT policy'leri yalnız owner/admin/teacher'a
-- açık — 20260806130000_personel_sema.sql:76-80, 20260806150000_izin_sema.
-- sql:92-102). Bu migration BU İKİ TABLOYA dar birer EK SELECT dalı ekler:
-- "kendi satırını gören herkes" (rol farketmeksizin). Mevcut hiçbir politika
-- DEĞİŞTİRİLMEZ/DAR ALTILMAZ — yalnız ek bir permissive dal (OR'lanır).
--
-- Kaynak: G26 Bölüm 6 Görev 5 görev kartı (Opus) §3.1.
--
-- SIRA BAĞLAYICI: staff_members'ın EK dalı ÖNCE, staff_leaves'in EK dalı
-- SONRA. staff_leaves'in yeni dalının alt-sorgusu `staff_members`'ı okur ve
-- RLS alt-sorguları ÇAĞIRANIN yetkisiyle koşar (referans verilen tablonun
-- RLS'i de uygulanır — staff_leaves_teacher_select zaten AYNI köprüye
-- dayanıyor, 20260806150000_izin_sema.sql:95-101) — staff_members_kendi_
-- select olmadan accounting'in kendi izin satırı yine görünmezdi (fail-closed
-- zincir; iki politika bu yüzden AYNI migration'da, bu sırada).
--
-- İKİ-POLİCY-OR TUZAĞI (ders: 20260819100000_g26_riza_sema.sql:93-104):
-- permissive politikalar OR'lanır; buradaki ek dal `user_id = auth.uid()`
-- ile TEK SATIRA kilitli olduğu için ne mevcut politikaları ölü koda çevirir
-- ne de yeni bir satır sızdırır — yalnız çağıranın KENDİ satırını ekler.
--
-- BİLİNÇLİ GENİŞLEME (staff_members) / DEĞİŞİKLİK YOK (staff_leaves): kendi
-- satırı lokasyon (kampüs) kapısından MUAFTIR. staff_members'ta BUGÜN bir
-- kampüs-bazlı SELECT daraltması VAR — G20 lokasyon RLS'i staff_members_
-- admin_select ve staff_members_teacher_select politikalarına `location_id
-- in (select current_location_ids(...))` ekledi (20260812110000_g20_
-- lokasyon_rls.sql:337-350); bu migration'ın eklediği "kendi satırı" dalı o
-- kapıyı bypass eder — çok kampüslü bir org'da kullanıcının kendi
-- kampüsünde OLMAYAN kendi satırı artık görünür olur. Bu BİLİNÇLİ bir
-- genişlemedir, gizli bir yan etki değil. staff_leaves'e ise G20 hiç
-- dokunmadı (o migration'da staff_leaves geçmiyor) — orada zaten kampüs
-- bazlı bir daraltma yoktu, bu migration'ın eklediği dal davranışı
-- değiştirmiyor, org-geneli görünürlüğün devamı.
--
-- GRANT GEREKMEZ: `grant select on staff_members/staff_leaves to
-- authenticated, service_role` zaten var (20260806130000_personel_sema.
-- sql:85, 20260806150000_izin_sema.sql:107) — yeni policy ek grant istemez.
--
-- `mfa_aal2_kapisi` EKLENMEZ — yeni RLS'li TABLO açılmıyor (yalnız mevcut iki
-- tabloya EK policy); ikisi de G25'te zaten aal2 restrictive kapı aldı
-- (bekçi tablo bazlı tarar, 66_mfa_aal_politika.sql:139-141).
--
-- RPC/fonksiyon YAZILMAZ. Mevcut hiçbir policy DROP edilmez.
--
-- GERİ ALMA:
--   drop policy if exists "staff_leaves_kendi_select" on staff_leaves;
--   drop policy if exists "staff_members_kendi_select" on staff_members;

-- ════════════════════════════════════════════════════════════════════
-- 1. staff_members — kendi satırı (user_id köprüsü VARSA).
-- ════════════════════════════════════════════════════════════════════

create policy "staff_members_kendi_select" on staff_members
  for select using ( user_id = auth.uid() );

-- ════════════════════════════════════════════════════════════════════
-- 2. staff_leaves — kendi staff_members köprüsünün izin satırları.
-- ════════════════════════════════════════════════════════════════════

create policy "staff_leaves_kendi_select" on staff_leaves
  for select using (
    staff_id in (
      select id from staff_members
       where user_id = auth.uid() and organization_id = staff_leaves.organization_id
    )
  );
