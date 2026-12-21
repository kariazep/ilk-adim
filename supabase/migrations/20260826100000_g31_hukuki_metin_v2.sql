-- G31 — Hukuki metin paketi v2.0: aydınlatma (kvkk_aydinlatma) + sağlık
-- rızası (health_data) + fotoğraf rızası (photo) için YENİ sürüm satırı.
--
-- KAYNAK: Araştırma Raporu 1 (aydınlatma — Tebliğ m.4/m.5/m.6, KVKK Rehberi
-- Mart 2019) + Araştırma Raporu 2 (açık rıza — KVKK m.6'nın 7499 sonrası
-- hâli, 2026/347 İlke Kararı, 2018/10 sayılı Kurul kararı). Raporların TAM
-- METNİ bu dosyaya kopyalanmadı (hacim); her bent/karar atfı koordinatörün
-- ilettiği rapor metninden doğrulanabilir — rapor DIŞI hiçbir atıf
-- YAZILMADI (kart Yasak #5).
--
-- ⚠ ÇERÇEVE (kapanış raporunda da tekrarlanır): bu metinler mevzuat
-- aktarımına dayalı EN İYİ ÇABA ürünüdür, hukuki tavsiye DEĞİLDİR —
-- YAYIN ÖNCESİ HUKUKÇU İNCELEMESİ ÖNERİLİR.
--
-- ⚠ EN ÖNEMLİ İLKE (kart §0): metin MEVCUT İŞLEYİŞİ anlatır, olması umulanı
-- DEĞİL. Sağlık verisi bugün TAMAMEN açık rızaya (m.6/3-a) bağlıdır — m.6/3-c
-- atfı BİLEREK YAZILMADI (ürün bugün öyle çalışmıyor; m.6/3-c'ye taşıma
-- kararı ayrı bir devir maddesi olarak rapora işlendi, BU turda YAPILMADI).
--
-- Emsal iskelet: 20260824100000_varsayilan_hukuki_metinler.sql (yardımcı
-- fonksiyon + org döngüsü + idempotent guard, AYNI biçim — TEK fark aşağıda).
--
-- KRİTİK KISIT (kart §6, İŞ 2 turunda GENİŞLETİLDİ): v2.0 satırı iki halde
-- eklenir — (a) AKTİF sürüm hâlâ 'v1.0-2026-08' İSE (mevcut org, backfill
-- yolu) (b) AKTİF sürüm HİÇ YOK İSE, yani `v_aktif_surum is null` (taze org,
-- hiç legal_texts satırı doğmamış — Bölüm 4'ün `create_organization_with_
-- setup`'ı bu fonksiyonu DOĞRUDAN çağırır, v1.0'ı hiç UĞRAMADAN). Panelden
-- KENDİ metnini yayımlamış (save_legal_text ile FARKLI bir sürüm yayımlamış)
-- org/tip HÂLÂ atlanır (aktif sürüm ne null NE v1.0'dır). Bu, `ensure_
-- default_legal_texts`'in "(org,tip) başına HERHANGİ bir satır varsa
-- dokunma" guard'ından KASITLI OLARAK FARKLI, DAHA DAR bir guard'dır.
-- `legal_texts` DEĞİŞTİRİLEMEZ — mevcut v1.0-2026-08 satırı (varsa) SİLİNMEZ,
-- yeni v2.0-2026-08 satırı EKLENİR; "aktif sürüm" zaten `yayinlandi_at`i en
-- büyük olan satırdır (save_legal_text/ensure_default_legal_texts İLE AYNI
-- mekanizma — 20260819100000_g26_riza_sema.sql:59-62 gerekçesi AYNEN, BURAYA
-- YENİ bir "aktif" kolonu/bayrağı EKLENMEDİ, "sapma gerekmedi").
--
-- ⚙ TASARIM TERCİHİ (İŞ 2, koordinatör kartının "tercih edilen tasarım"ı) —
-- METİN TEKRARI YOK: `ensure_default_legal_texts` (G29, 20260824100000)
-- HÂLÂ v1.0 üretir ve HİÇ DEĞİŞMEDİ (o dosyaya dokunulmadı — o migration
-- UYGULANMIŞTIR, pgTAP 79'un yapı/ACL assert'leri onun ÜZERİNDEN hâlâ
-- geçerli). Bunun yerine `create_organization_with_setup` (Bölüm 4)
-- `create or replace` ile YENİDEN TANIMLANDI: gövdesi G29'unkiyle BİREBİR
-- AYNI, TEK FARK `perform ensure_default_legal_texts(...)` çağrısının
-- `perform upgrade_legal_texts_v2(...)` İLE DEĞİŞTİRİLMESİDİR. Taze bir
-- org'da `upgrade_legal_texts_v2` çağrıldığında her 3 tip için de aktif
-- sürüm NULL bulunur (yukarıdaki guard) → v2.0 satırları DOĞRUDAN eklenir,
-- v1.0 satırı HİÇ DOĞMAZ. Sonuç: v2.0 metinlerinin TAM METNİ dosyada YALNIZ
-- BİR KEZ durur (Bölüm 1'de) — Bölüm 4 metni TEKRARLAMAZ, yalnız HANGİ
-- fonksiyonun çağrıldığını değiştirir. (Kabul edilebilir alternatif —
-- `ensure_default_legal_texts`'i v2.0 tohumlar hâle getirmek — ELENDİ:
-- bedeli üç uzun metnin dosyada İKİNCİ KEZ yer alması olurdu VE pgTAP 79'un
-- v1.0 assert'lerini de KIRARDI, iki kat maliyetli.)
--
-- Bölüm 3 — `get_prereg_form`'un `create or replace` ile GENİŞLETİLMESİ
-- (U2 — kimliksiz ön-kayıt akışında "veri sorumlusu kimliği + iletişim"
-- gösterimi için okul telefon/adres bilgisi de döner). Bu fonksiyon kartın
-- kapsam-dışı listesindeki "`prereg_submissions` şeması/CHECK'i" MADDESİNİN
-- KAPSAMINDA DEĞİLDİR (o madde TABLOYU/CHECK'i korur, bu AYRI, salt-okunur
-- bir RPC'dir) — SELECT listesine 2 sütun (organizations.phone/address)
-- eklendi, başka HİÇBİR SATIR değişmedi (mantık/kapı/güvenlik AYNEN).
--
-- Bölüm 4 — `create_organization_with_setup`'ın `create or replace` ile
-- YENİDEN TANIMI (İŞ 2). Gövde `20260824100000_varsayilan_hukuki_metinler.
-- sql:114-191` (G29'un KENDİ redefinition'ı, kendisi de `20260729100000_
-- onboarding.sql:32-106`'nın kopyasıydı) İLE BİREBİR AYNI — TEK satır fark
-- (ensure_default_legal_texts → upgrade_legal_texts_v2 çağrısı). `20260824100000`
-- dosyasının KENDİSİNE dokunulmadı (uygulanmış migration, kart Yasak #2) —
-- yalnız BU dosyada YENİDEN `create or replace` edildi (fonksiyonlar sürüm
-- kontrollü değildir, en son `create or replace` geçerli olur). ACL kartın
-- Zorunlular maddesi gereği AŞAĞIDA TEKRAR basılır — mevcut grant'lar
-- (`20260729100000_onboarding.sql:143-144`) BİREBİR KORUNUR, genişletilmedi.
--
-- GERİ ALMA (ters sırada):
--   -- create_organization_with_setup: 20260824100000_varsayilan_hukuki_
--   -- metinler.sql:114-191'deki ÖNCEKİ gövde (ensure_default_legal_texts
--   -- çağrılı) `create or replace` ile geri yüklenir; ACL AYNI kalır
--   -- (revoke/grant BURADA da TEKRAR basılabilir, zarar vermez).
--   delete from legal_texts where surum = 'v2.0-2026-08';
--   drop function if exists public.upgrade_legal_texts_v2(uuid, uuid);
--   -- get_prereg_form: 20260825150000_g30_on_kayit_sema.sql:253-330'daki
--   -- ÖNCEKİ gövde (okul_telefon/okul_adresi anahtarları OLMADAN)
--   -- `create or replace` ile geri yüklenir; revoke/grant AYNEN KALIR
--   -- (create or replace fonksiyon ACL'sini değiştirmez).
--   -- supabase/tests/database/85_g31_hukuki_metin_v2.sql silinir.

-- ════════════════════════════════════════════════════════════════════
-- Bölüm 1 — yardımcı fonksiyon (tek doğru kaynak). Her tip için AYRI kontrol;
-- guard AKTİF SÜRÜM üzerindedir (yukarıdaki gerekçe).
-- ════════════════════════════════════════════════════════════════════
create or replace function public.upgrade_legal_texts_v2(p_org uuid, p_created_by uuid)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_eklenen int := 0;
  v_delta int;
  v_aktif_surum text;
begin
  if p_org is null or p_created_by is null then
    return 0;
  end if;

  -- kvkk_aydinlatma ──────────────────────────────────────────────────
  select lt.surum into v_aktif_surum
    from legal_texts lt
   where lt.organization_id = p_org and lt.consent_type = 'kvkk_aydinlatma'
   order by lt.yayinlandi_at desc, lt.id desc
   limit 1;

  -- ⚠ EV KALIBI (emsal 20260824100000:39-55): BARE `insert ... values`
  -- DEĞİL, `insert ... select ... where` — SQL-seviyesinde İKİ kapı
  -- (aktif sürüm v1.0 VE bu (org,tip) için v2.0 satırı henüz YOK) aynı
  -- WHERE'de birleşir. Bu, `if ... then insert values` kalıbının double-
  -- evaluation/yarış senaryolarında `legal_texts_surum_unique`'i İHLAL
  -- ETME riskini SIFIRLAR (bare VALUES insert'in tersine, ikinci bir
  -- çağrı/plan bu WHERE'i 0 satırla karşılar, HATA VERMEZ).
  insert into legal_texts (organization_id, consent_type, surum, icerik, created_by)
  select p_org, 'kvkk_aydinlatma', 'v2.0-2026-08', $metin$Kişisel Verilerin Korunması Hakkında Aydınlatma Metni

Bu metin, 6698 sayılı Kişisel Verilerin Korunması Kanunu'nun ("KVKK") 10'uncu maddesi ve Aydınlatma Yükümlülüğünün Yerine Getirilmesinde Uyulacak Usul ve Esaslar Hakkında Tebliğ uyarınca, okulumuzun veri sorumlusu sıfatıyla işlediği kişisel verileriniz hakkında sizi bilgilendirmek amacıyla hazırlanmıştır.

Veri Sorumlusu: Bu bilgilendirme metnini size sunan okuldur; okulun adı, adresi ve iletişim bilgileri bu ekranın üst kısmında ayrıca gösterilir. Okulumuz, kişisel verilerinizin işlenme amaçlarını ve araçlarını belirleyen taraftır.

Bu metin hem çocuğunuzun hem de sizin (veli/yasal temsilci) kişisel verilerinizi kapsar; aşağıdaki her bölümde hangi verinin, hangi amaçla, hangi yöntemle ve hangi hukuki sebeple işlendiği ayrı ayrı belirtilir.

KAYIT VE KABUL
Hangi veriler: Çocuğunuzun adı, soyadı, doğum tarihi, cinsiyeti, T.C. kimlik numarası (yalnız istenirse, opsiyoneldir), sınıf/şube bilgisi, kayıt durumu; sizin ve varsa diğer velilerin/vasilerin adı, soyadı, telefonu, e-postası, yakınlık dereceniz; acil durumda ulaşılacak kişilerin adı, yakınlığı, telefonu ve teslim alma yetkisi; zorunlu kayıt evrakının teslim durumu.
Toplama yöntemi: Kayıt formu, görüşme ve okula teslim edilen belgeler yoluyla, otomatik olmayan yolla.
Amaç: Kaydınızın yapılması, sınıf atamasının gerçekleştirilmesi, acil durumlarda hızlı iletişim kurulması, kayıt evrakının takibi.
Hukuki sebep: KVKK m.5/2-(c) sözleşmenin kurulması/ifasıyla doğrudan ilgili olması (okul-veli kayıt ilişkisi) ve m.5/2-(ç) hukuki yükümlülük (eğitim mevzuatının kayıt/evrak gereklilikleri).

ÖN KAYIT BAŞVURUSU (KİMLİKSİZ)
Hangi veriler: Çocuğunuzun adı, soyadı, doğum tarihi, cinsiyeti, T.C. kimlik numarası (opsiyonel); adınız, telefonunuz, e-postanız; kardeşinin okulda olması/okul personeli çocuğu olması/şehit-gazi yakını olması/engellilik durumu gibi öncelik BEYANINIZ (bu beyan tek başına otomatik bir karar üretmez, personel değerlendirir); paylaşmak isterseniz sağlık/özel durum bilgileriniz (ayrı açık rıza ile — aşağıdaki "Sağlık Bilgileri" bölümüne bakınız); başvuru sırasındaki IP adresiniz (otomatik başvuruların önlenmesi amacıyla).
Toplama yöntemi: Herkese açık, hesap gerektirmeyen bir web formuyla, otomatik olmayan yolla (yalnız IP adresi ve bot-koruması sinyalleri otomatik elde edilir).
Amaç: Kayıt/kura başvuru sürecinin başlatılması ve değerlendirilmesi, otomatik/istenmeyen başvuruların engellenmesi.
Hukuki sebep: KVKK m.5/2-(c) bir sözleşmenin KURULMASIYLA doğrudan ilgili olması (başvuru, olası bir kayıt ilişkisinin ön adımıdır); IP adresi için ayrıca m.5/2-(f) meşru menfaat (sistem güvenliği).
Saklama süresi: Başvurunuz, okulun ayarladığı süre boyunca (varsayılan: 1 ay) saklanır, sonunda otomatik silinir.

YOKLAMA VE DEVAMSIZLIK
Hangi veriler: Günlük geldi/gelmedi/geç geldi/izinli durumu, geliş-gidiş saatleri, teslim alan kişi, mazeret bildirimleri (tarih aralığı, tür, açıklama, varsa belge).
Toplama yöntemi: Personel tarafından günlük olarak veya sizin mazeret bildirimizle, otomatik olmayan yolla.
Amaç: Devamın takibi, güvenli teslimin sağlanması.
Hukuki sebep: KVKK m.5/2-(c) sözleşmenin ifası ve m.5/2-(ç) hukuki yükümlülük (eğitim mevzuatının devam takibi gerekliliği).

GÜNLÜK RAPOR VE GELİŞİM
Hangi veriler: Günlük ruh hali, beslenme, uyku, tuvalet takibi notları; öğretmen gözlem notları; dönemsel gelişim değerlendirmesi.
Toplama yöntemi: Öğretmen tarafından günlük/dönemsel olarak, otomatik olmayan yolla.
Amaç: Çocuğunuzun günlük durumu ve gelişimi hakkında sizinle iletişim.
Hukuki sebep: KVKK m.5/2-(c) sözleşmenin ifası.
Yapay zekâ ile özet: Bu notlardan, çocuğunuzun adı ve sayısal/toplu istatistikler kullanılarak (ham gözlem notu veya sağlık bilgisi OLMADAN) Google Gemini yardımıyla bir özet üretilebilir — ayrıntı için "Aktarım ve Altyapı Sağlayıcıları" bölümüne bakınız.

SAĞLIK BİLGİLERİ (ÖZEL NİTELİKLİ VERİ)
Hangi veriler: Kan grubu, alerjiler, kronik hastalıklar, düzenli kullanılan ilaçlar, diyet notu, acil durum protokolü, verilen ilaç kayıtları.
Toplama yöntemi: Sizin doldurduğunuz form veya personelle görüşme yoluyla, otomatik olmayan yolla — YALNIZCA ayrıca vereceğiniz açık rıza ile.
Amaç: Okuldaki sağlık ve güvenliğin sağlanması, acil durumda doğru müdahale, beslenme planının uyarlanması.
Hukuki sebep: KVKK m.6/3-(a) açık rızanız. Rıza vermezseniz bu bilgiler toplanmaz; okulun acil durumdaki müdahale imkânı bu ölçüde sınırlı kalabilir. KVKK m.6/4 uyarınca, Kişisel Verileri Koruma Kurulunun 2018/10 sayılı kararında belirlediği yeterli önlemler (erişim yetkilendirmesi, şifreli saklama, işlem kayıtları vb.) bu veriler için uygulanır.
Kimlerle paylaşılır: Yalnızca çocuğunuzun öğretmeni ve ilgili okul personeli ile; hiçbir üçüncü tarafla paylaşılmaz.
Erişim kaydı: Bu bilgilere kimin ne zaman eriştiği ayrıca kaydedilir (bkz. "Sistem Güvenliği" bölümü).

FOTOĞRAF VE GÜNLÜK BÜLTEN
Hangi veriler: Okul içi etkinlik ve günlük rapor fotoğrafları, profil fotoğrafı; sınıf/okul geneli günlük bülten metni ve fotoğrafları; bülteni okuma kaydınız.
Toplama yöntemi: Personel tarafından çekilir/yazılır, otomatik olmayan yolla; bülteni açtığınızda okuma kaydı sistem tarafından OTOMATİK tutulur.
Amaç: Etkinliklerin sizinle görsel paylaşımı, günlük bilgilendirme, bilgilendirmenin ulaştığının izlenmesi.
Hukuki sebep: Fotoğraf için KVKK m.5/1 uyarınca ayrıca vereceğiniz açık rıza (geri çekilebilir). Bülten metni/okuma kaydı için m.5/2-(c) sözleşmenin ifası ve m.5/2-(f) meşru menfaat.
Kimlerle paylaşılır: Fotoğraflar yalnız ilgili veli ve okul personelinin eriştiği kapalı sistemde gösterilir; herkese açık ortamda paylaşılmaz.

AİDAT VE DEKONT
Hangi veriler: Fatura tutarı/durumu, tahsilat kaydı, yüklediğiniz banka dekontu görseli (banka hesap/IBAN bilginizi gösterebilir), dekontta beyan ettiğiniz tutar.
Toplama yöntemi: Fatura üretiminde sistem tarafından otomatik; ödeme kaydı/dekont yüklemesi sizin veya personelin otomatik olmayan girişiyle.
Amaç: Aidat takibi, tahsilatın muhasebeleştirilmesi.
Hukuki sebep: KVKK m.5/2-(c) sözleşmenin ifası (ücretin tahsili) ve m.5/2-(ç) hukuki yükümlülük (mali mevzuat).

MESAJLAŞMA
Hangi veriler: Öğretmenle aranızdaki yazılı mesaj içeriği.
Toplama yöntemi: Yazdığınız/aldığınız metinler, otomatik olmayan yolla.
Amaç: Çocuğunuzla ilgili birebir iletişim.
Hukuki sebep: KVKK m.5/2-(c) sözleşmenin ifası.

SERVİS
Hangi veriler: Servis güzergâhı ataması; servis şoförünün adı, telefonu, varsa araç plakası.
Toplama yöntemi: Güzergâh planlaması sırasında okul tarafından, otomatik olmayan yolla.
Amaç: Güvenli taşımanın organize edilmesi (yalnız bu hizmeti kullanıyorsanız).
Hukuki sebep: KVKK m.5/2-(c) sözleşmenin ifası.

SİSTEM GÜVENLİĞİ VE ERİŞİM KAYITLARI
Hangi veriler: Giriş kayıtları; kişisel verilerinize (özellikle sağlık verinize) kimin ne zaman eriştiği; veri indirme taleplerinizin kaydı; işlem denetim izi.
Toplama yöntemi: Sistem tarafından her işlemde OTOMATİK tutulur.
Amaç: Hesap/sistem güvenliği, yetkisiz erişimin tespiti, "kim hangi veriye ne zaman eriştiği" sorusunun yanıtlanabilmesi.
Hukuki sebep: KVKK m.5/2-(f) meşru menfaat (sistem güvenliği), ölçülü ve sınırlı biçimde.

AKTARIM VE ALTYAPI SAĞLAYICILARI
Verileriniz pazarlama amacıyla hiçbir üçüncü tarafla paylaşılmaz. Teknik altyapı için, yalnız belirtilen amaçlarla, aşağıdaki sağlayıcılarla çalışılır:
- Supabase (barındırma, kimlik doğrulama, veri tabanı ve dosya depolama) — okulumuz adına veri işleyen sıfatıyla hizmet verir; planlanan sunucu konumu Frankfurt, Almanya'dır (Avrupa Birliği). Bu, KVKK kapsamında yurt dışına aktarım sayılabilir.
- Google Gemini (yapay zekâ asistanı) — talebiniz/personelin talebi üzerine (gelişim raporu özeti, aidat hatırlatma taslağı, resmî yazı taslağı, sohbet asistanı) girilen bilgiler bu sağlayıcıya iletilir; sohbet asistanında personelin serbestçe yazdığı metin teknik bir filtreden geçirilmeden iletilir. Bu, yurt dışına aktarım sayılabilir.
- Cloudflare (Turnstile — bot koruması) — yalnız kayıt ve ön-kayıt formlarında insan doğrulaması için kullanılır; kimlik verisi gitmez, yalnız tarayıcı/bağlantı sinyalleri işlenir.
- Sentry (hata izleme) ve Netgsm (SMS bildirim) — bu iki altyapı teknik olarak entegredir ancak bugün itibarıyla AKTİF DEĞİLDİR; hiçbir veri bu sağlayıcılara GÖNDERİLMEMEKTEDİR. Aktif edildiklerinde (Sentry: teknik hata bilgisi; Netgsm: devamsızlık uyarı SMS'i için telefon numaranız ve çocuğunuzun adı) bu metin güncellenip okul tarafından ayrıca duyurulacaktır.
Yukarıdaki sağlayıcılar KVKK m.5/1-(ı) kapsamında alıcı grupları olarak, yalnız belirtilen amaçlarla veri alır; hiçbiri veriyi kendi amacı için kullanamaz.

SAKLAMA SÜRESİ
Verileriniz, okulla kayıt ilişkiniz sürdüğü müddetçe saklanır. İlişki sona erdiğinde, okulun ayarladığı saklama süresinin sonunda veriler silinir; bu süre okul idaresinden öğrenilebilir. Ön kayıt başvuru verileri, kayıtlı öğrenciye dönüşmediyse varsayılan olarak 1 ay içinde silinir. Yerleşemeyen kura başvuruları, ilgili dönemin bitişinden 6 ay sonra kimliksizleştirilir.

HAKLARINIZ
Kanun'un 11'inci maddesi kapsamındaki haklarınız saklıdır. Bu haklarınızı kullanmak için okul idaresine yazılı başvurabilir veya uygulamadaki "Bilgilerim"/gizlilik ekranlarından talep oluşturabilirsiniz.$metin$, p_created_by
  where (v_aktif_surum is null or v_aktif_surum = 'v1.0-2026-08')
    and not exists (
      select 1 from legal_texts
       where organization_id = p_org and consent_type = 'kvkk_aydinlatma' and surum = 'v2.0-2026-08'
    );
  get diagnostics v_delta = row_count;
  v_eklenen := v_eklenen + v_delta;

  -- health_data — T2: RIZA KAPSAMI SABİT (K7), yalnız netlik/eksik-unsur/dil
  -- iyileştirmesi. "Kronik hastalıklar" v1.0 metninde AD OLARAK hiç
  -- geçmiyordu (child_health_profiles.illnesses/prereg health_illnesses
  -- ZATEN toplanıyordu — bu YENİ bir veri kategorisi EKLEMEK değil, ZATEN
  -- toplanan bir alanı battaniye-yasak (K5) gereği AYRI adlandırmaktır).
  -- ────────────────────────────────────────────────────────────────────
  select lt.surum into v_aktif_surum
    from legal_texts lt
   where lt.organization_id = p_org and lt.consent_type = 'health_data'
   order by lt.yayinlandi_at desc, lt.id desc
   limit 1;

  insert into legal_texts (organization_id, consent_type, surum, icerik, created_by)
  select p_org, 'health_data', 'v2.0-2026-08', $metin$Açık Rıza Beyanı — Sağlık Verisi

Aşağıdaki kişisel sağlık verilerimin işlenmesine, KVKK m.6/3-(a) uyarınca açık rızamla onay veriyorum:
- Kan grubu
- Alerjiler
- Kronik hastalıklar
- Düzenli kullanılan ilaçlar
- Diyet/beslenme notu
- Acil durum protokolü ve notu

Amaç: Çocuğumun okuldaki sağlığının ve güvenliğinin sağlanması — acil durumda doğru müdahale edilmesi, beslenme planının uyarlanması, ilgili öğretmen/personelin bilgilendirilmesi.

Kimlerle paylaşılır: Bu veriler yalnızca çocuğumun öğretmeni ve ilgili okul personeli ile paylaşılır; hiçbir üçüncü tarafla paylaşılmaz.

Rıza vermezsem: Yukarıdaki sağlık alanları boş kalır, okul tarafından toplanmaz; bu durumda okulun acil durumdaki müdahale imkânının kısıtlanabileceğini biliyorum.

Geri alma hakkım: Bu rızamı istediğim zaman, ileriye dönük olarak, uygulamadaki gizlilik ekranından veya okul idaresine yazılı başvuruda bulunarak geri çekebilirim. Geri çekme, geri çekme tarihinden önceki işlemlerin hukuka uygunluğunu etkilemez.$metin$, p_created_by
  where (v_aktif_surum is null or v_aktif_surum = 'v1.0-2026-08')
    and not exists (
      select 1 from legal_texts
       where organization_id = p_org and consent_type = 'health_data' and surum = 'v2.0-2026-08'
    );
  get diagnostics v_delta = row_count;
  v_eklenen := v_eklenen + v_delta;

  -- photo — T3: RIZA KAPSAMI SABİT (K7), aynı üç bağlam (etkinlik/günlük
  -- rapor/profil), yalnız netlik/dil iyileştirmesi.
  -- ────────────────────────────────────────────────────────────────────
  select lt.surum into v_aktif_surum
    from legal_texts lt
   where lt.organization_id = p_org and lt.consent_type = 'photo'
   order by lt.yayinlandi_at desc, lt.id desc
   limit 1;

  insert into legal_texts (organization_id, consent_type, surum, icerik, created_by)
  select p_org, 'photo', 'v2.0-2026-08', $metin$Açık Rıza Beyanı — Fotoğraf

Çocuğumun aşağıdaki ortamlarda çekilen fotoğraflarının işlenmesine açık rızamla onay veriyorum:
- Okul içi etkinlik fotoğrafları
- Günlük rapor fotoğrafları
- Profil fotoğrafı

Amaç: Çocuğumun okul içi etkinliklerinin ve günlük durumunun görsel olarak benimle paylaşılması.

Kimlerle paylaşılır: Bu fotoğraflar yalnızca ben (veli) ve ilgili okul personeli tarafından görülebilen kapalı bir sistemde gösterilir; herkese açık hiçbir ortamda (internet sitesi, sosyal medya vb.) paylaşılmaz.

Rıza vermezsem: Çocuğumun fotoğrafı yüklenmez/gösterilmez.

Geri alma hakkım: Bu rızamı istediğim zaman, ileriye dönük olarak, uygulamadaki gizlilik ekranından veya okul idaresine yazılı başvuruda bulunarak geri çekebilirim. Geri çektiğimde yeni fotoğraf yüklenmez; daha önce yüklenmiş fotoğrafların silinmesi okulun saklama kurallarına tabidir.$metin$, p_created_by
  where (v_aktif_surum is null or v_aktif_surum = 'v1.0-2026-08')
    and not exists (
      select 1 from legal_texts
       where organization_id = p_org and consent_type = 'photo' and surum = 'v2.0-2026-08'
    );
  get diagnostics v_delta = row_count;
  v_eklenen := v_eklenen + v_delta;

  return v_eklenen;
end;
$$;

revoke execute on function public.upgrade_legal_texts_v2(uuid, uuid) from public, anon, authenticated;
grant  execute on function public.upgrade_legal_texts_v2(uuid, uuid) to service_role;

-- ════════════════════════════════════════════════════════════════════
-- Bölüm 2 — mevcut org'lara geri-dolum (tek seferlik, idempotent). Sahip
-- seçimi 20260824100000'in Bölüm 2'siyle AYNI (aktif owner, joined_at asc).
-- ════════════════════════════════════════════════════════════════════
do $$
declare r record; v_owner uuid; v_atlanan int := 0; v_toplam int := 0;
begin
  for r in select id from organizations loop
    select om.user_id into v_owner
      from organization_members om
     where om.organization_id = r.id and om.role = 'owner' and om.status = 'active'
     order by om.joined_at asc, om.user_id asc
     limit 1;
    if v_owner is null then
      v_atlanan := v_atlanan + 1;
      raise notice 'G31: org % atlandı — aktif owner üyesi yok (fail-safe)', r.id;
      continue;
    end if;
    v_toplam := v_toplam + public.upgrade_legal_texts_v2(r.id, v_owner);
  end loop;
  raise notice 'G31 geri-dolum bitti — eklenen satır: %, owner''sız atlanan org: %', v_toplam, v_atlanan;
end $$;

-- ════════════════════════════════════════════════════════════════════
-- Bölüm 3 — get_prereg_form: U2 (kimliksiz ön-kayıt akışında veri sorumlusu
-- kimliği + iletişim gösterimi) için okul telefon/adres eklenir. Gövde
-- 20260825150000_g30_on_kayit_sema.sql:253-330 İLE BİREBİR — TEK fark SELECT
-- listesine 2 sütun + dönen jsonb'ye 2 anahtar eklenmesi. Kapı/mantık/
-- güvenlik AYNEN korunur (kapsam-dışı listesindeki `prereg_submissions`
-- şeması/CHECK'i BU DEĞİL — bu ayrı, salt-okunur bir RPC).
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
    'belgeler', jsonb_build_array(
      'nufus_cuzdani_fotokopisi', 'ikametgah_belgesi', 'saglik_raporu',
      'fotograf', 'asi_karti', 'dogum_belgesi'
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

-- ════════════════════════════════════════════════════════════════════
-- Bölüm 4 — `create_organization_with_setup`: İŞ 2'nin seçilen tasarımı
-- (yukarıdaki "⚙ TASARIM TERCİHİ" gerekçesi). Gövde `20260824100000_
-- varsayilan_hukuki_metinler.sql:114-191` İLE BİREBİR — TEK satır fark
-- (ensure_default_legal_texts → upgrade_legal_texts_v2 çağrısı, aşağıda
-- işaretli). `20260824100000` dosyasının KENDİSİ değiştirilmedi.
-- ════════════════════════════════════════════════════════════════════
create or replace function public.create_organization_with_setup(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_name text := trim(coalesce(p->>'name', ''));
  v_city text := trim(coalesce(p->>'city', ''));
  v_year text := trim(coalesce(p->>'academic_year', ''));
  v_org_id uuid;
  v_slug text;
  v_cls jsonb;
  v_inv jsonb;
  v_email text;
  v_token text;
  v_out_inv jsonb := '[]'::jsonb;
  v_seen_emails text[] := '{}';
begin
  if v_user is null then
    raise exception 'yetkisiz';
  end if;
  if length(v_name) < 3 or v_city = '' then
    raise exception 'gecersiz_girdi';
  end if;
  if jsonb_array_length(coalesce(p->'classes', '[]'::jsonb)) > 0 and v_year = '' then
    raise exception 'gecersiz_girdi';
  end if;

  v_slug := public.generate_org_slug(v_name);

  insert into organizations (name, slug, city, phone, address)
  values (v_name, v_slug, v_city, nullif(trim(coalesce(p->>'phone','')), ''), nullif(trim(coalesce(p->>'address','')), ''))
  returning id into v_org_id;

  insert into organization_members (organization_id, user_id, role, status)
  values (v_org_id, v_user, 'owner', 'active');

  -- G31 İŞ 2 — DEĞİŞEN TEK SATIR: ensure_default_legal_texts (v1.0) YERİNE
  -- upgrade_legal_texts_v2 (v2.0) çağrılır. Taze org'da her 3 tip için de
  -- aktif sürüm NULL bulunur (Bölüm 1'in genişletilmiş guard'ı) → v2.0
  -- satırları DOĞRUDAN eklenir, v1.0 satırı hiç doğmaz.
  perform public.upgrade_legal_texts_v2(v_org_id, v_user);

  -- §5.3/§6.1 — 14 gün deneme, tüm özellikler
  insert into subscriptions (organization_id, plan_code, status, current_period_end)
  values (v_org_id, 'trial', 'trialing', now() + interval '14 days');

  for v_cls in select * from jsonb_array_elements(coalesce(p->'classes', '[]'::jsonb)) loop
    if trim(coalesce(v_cls->>'name','')) = '' then
      raise exception 'gecersiz_girdi';
    end if;
    insert into classes (organization_id, name, age_group, capacity, academic_year)
    values (
      v_org_id,
      trim(v_cls->>'name'),
      nullif(trim(coalesce(v_cls->>'age_group','')), ''),
      nullif(v_cls->>'capacity','')::int,
      v_year
    );
  end loop;

  for v_inv in select * from jsonb_array_elements(coalesce(p->'invitations', '[]'::jsonb)) loop
    v_email := lower(trim(coalesce(v_inv->>'email','')));
    if v_email = '' or v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
      raise exception 'gecersiz_girdi';
    end if;
    if v_email = any(v_seen_emails) then
      continue; -- aynı e-posta tekilleştirilir
    end if;
    v_seen_emails := v_seen_emails || v_email;
    v_token := replace(gen_random_uuid()::text, '-', '');
    insert into invitations (organization_id, email, role, token, invited_by, expires_at)
    values (v_org_id, v_email, 'teacher', v_token, v_user, now() + interval '7 days');
    v_out_inv := v_out_inv || jsonb_build_object('email', v_email, 'token', v_token);
  end loop;

  return jsonb_build_object('organization_id', v_org_id, 'slug', v_slug, 'invitations', v_out_inv);
end;
$$;
-- ACL TEKRAR basılır (İŞ 2 Zorunlular). Mevcut yetkiler BİREBİR
-- (20260729100000_onboarding.sql:143-144) — genişletilmedi (anon dahil,
-- ORİJİNAL grant buydu, BURADA daraltılmadı/genişletilmedi).
revoke execute on function public.create_organization_with_setup(jsonb) from public;
grant  execute on function public.create_organization_with_setup(jsonb) to anon, authenticated, service_role;
