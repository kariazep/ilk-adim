-- G45 Faz 2 Görev 2 — Hukuki metin paketi v3.0-2026-09: aydınlatma
-- (kvkk_aydinlatma) + sağlık rızası (health_data) için YENİ sürüm satırı.
--
-- NEDEN: Faz 1 Görev 9 (20260903100000 katalog + manage-child-documents EF)
-- `asi-karti` ve `ram-heyet-raporu` TARAMALARININ yüklenmesini health_data
-- açık rızasına bağladı (`riza_yok`, 403). v2.0 rıza metni yalnız kan grubu/
-- alerji/kronik hastalık/ilaç/diyet/acil protokol sayıyor — BELGE TARAMASI
-- o listede YOK. Rıza kapsamadığı işlemeyi meşrulaştıramaz (K-G45-10,
-- kullanıcı kararı 2026-09-04).
--
-- ⚠ ÇERÇEVE: bu metinler mevzuat aktarımına dayalı EN İYİ ÇABA ürünüdür,
-- HUKUKİ TAVSİYE DEĞİLDİR — yayın öncesi hukukçu incelemesi ÖNERİLİR.
-- Metin MEVCUT İŞLEYİŞİ anlatır, olması umulanı DEĞİL.
--
-- E14 (plan kararı) — photo dalı BU fonksiyonda da vardır ama YALNIZ aktif
-- sürüm NULL iken (taze org) ve 'v2.0-2026-08' ETİKETİYLE yazar. Gerekçe:
-- create_organization_with_setup hem v2 hem v3 çağırsaydı ikisi AYNI
-- transaction'da koşar, yayinlandi_at (= now(), transaction damgası) EŞİT
-- olur ve "aktif sürüm" sıralaması `id desc` — yani RASTGELE uuid — ile
-- çözülürdü; taze org'un aktif metni yazı-tura ile v2.0 çıkabilirdi.
-- Mevcut org'un photo rızası BİLEREK bayatlatılmaz (metni değişmedi).
--
-- GERİ ALMA (ters sırada):
--   -- create_organization_with_setup: 20260826100000_g31_hukuki_metin_v2.sql
--   -- Bölüm 4'teki ÖNCEKİ gövde (upgrade_legal_texts_v2 çağrılı)
--   -- `create or replace` ile geri yüklenir.
--   -- ⚠ ACL TUZAĞI: G31 Bölüm 4'ünün ACL satırlarını (`grant execute … to
--   -- anon, authenticated, service_role;`) TEKRAR BASMA — bu, G40'ın
--   -- (20260828260000_g40_grant_paritesi.sql) `create_organization_with_
--   -- setup`'tan bilerek aldığı `anon` EXECUTE'unu sessizce geri getirir
--   -- (bkz. Bölüm 3 sonundaki ACL yorumu). Bu migration'ın `revoke … from
--   -- public, anon` + `grant … to authenticated, service_role` duruşu
--   -- KORUNUR; geri almadan sonra da BU ACL çiftini yeniden bas.
--   delete from legal_texts where surum = 'v3.0-2026-09';
--   drop function if exists public.upgrade_legal_texts_v3(uuid, uuid);
--   -- supabase/tests/database/102_g45_hukuki_metin_v3.sql silinir.
--   -- supabase/tests/database/85_g31_hukuki_metin_v2.sql'in taze-org
--   -- assert'leri v2.0'a geri alınır.

-- ════════════════════════════════════════════════════════════════════
-- Bölüm 1 — yardımcı fonksiyon (tek doğru kaynak).
-- ════════════════════════════════════════════════════════════════════
create or replace function public.upgrade_legal_texts_v3(p_org uuid, p_created_by uuid)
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

  insert into legal_texts (organization_id, consent_type, surum, icerik, created_by)
  select p_org, 'kvkk_aydinlatma', 'v3.0-2026-09', $metin$Kişisel Verilerin Korunması Hakkında Aydınlatma Metni

Bu metin, 6698 sayılı Kişisel Verilerin Korunması Kanunu'nun ("KVKK") 10'uncu maddesi ve Aydınlatma Yükümlülüğünün Yerine Getirilmesinde Uyulacak Usul ve Esaslar Hakkında Tebliğ uyarınca, okulumuzun veri sorumlusu sıfatıyla işlediği kişisel verileriniz hakkında sizi bilgilendirmek amacıyla hazırlanmıştır.

Veri Sorumlusu: Bu bilgilendirme metnini size sunan okuldur; okulun adı, adresi ve iletişim bilgileri bu ekranın üst kısmında ayrıca gösterilir. Okulumuz, kişisel verilerinizin işlenme amaçlarını ve araçlarını belirleyen taraftır.

Bu metin hem çocuğunuzun hem de sizin (veli/yasal temsilci) kişisel verilerinizi kapsar; aşağıdaki her bölümde hangi verinin, hangi amaçla, hangi yöntemle ve hangi hukuki sebeple işlendiği ayrı ayrı belirtilir.

KAYIT VE KABUL
Hangi veriler: Çocuğunuzun adı, soyadı, doğum tarihi, cinsiyeti, T.C. kimlik numarası (yalnız istenirse, opsiyoneldir), sınıf/şube bilgisi, kayıt durumu; sizin ve varsa diğer velilerin/vasilerin adı, soyadı, telefonu, e-postası, yakınlık dereceniz; acil durumda ulaşılacak kişilerin adı, yakınlığı, telefonu ve teslim alma yetkisi; kayıt evrakının tür bazında teslim durumu, teslim tarihi, son teslim tarihi ve varsa okul idaresinin düzeltme notu; çocuğunuzun özel eğitim ihtiyacı bulunup bulunmadığı beyanı (yalnız RAM raporunun istenip istenmeyeceğini belirlemek için).
Toplama yöntemi: Kayıt formu, görüşme ve okula teslim edilen belgeler yoluyla, otomatik olmayan yolla. Okulunuz tercih ederse, teslim ettiğiniz belgelerin taranmış bir kopyası da saklanabilir; hangi belgelerde bunun yapılacağını okul belirler ve aşı kartı ile RAM raporu için ayrıca açık rızanız aranır (aşağıdaki "Sağlık Bilgileri" bölümüne bakınız).
Amaç: Kaydınızın yapılması, sınıf atamasının gerçekleştirilmesi, acil durumlarda hızlı iletişim kurulması, kayıt evrakının takibi ve eksik evrakın size hatırlatılması.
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
Hangi veriler: Kan grubu, alerjiler, kronik hastalıklar, düzenli kullanılan ilaçlar, diyet notu, acil durum protokolü, verilen ilaç kayıtları; ayrıca — yalnız okulunuz bu seçeneği açtıysa ve siz açık rıza verdiyseniz — çocuğunuzun aşı kartının ve varsa RAM (Rehberlik ve Araştırma Merkezi) özel eğitim değerlendirme kurulu raporunun taranmış kopyası ile bu belgelerin içerdiği bilgiler.
Toplama yöntemi: Sizin doldurduğunuz form veya personelle görüşme yoluyla, otomatik olmayan yolla — YALNIZCA ayrıca vereceğiniz açık rıza ile. Aşı kartı ve RAM raporunun taranmış kopyası, yalnız açık rıza verdiyseniz saklanır; rıza vermezseniz belgeyi okula elden teslim etmeniz yeterlidir ve sistemde yalnızca "teslim edildi" işareti tutulur.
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
  where (v_aktif_surum is null or v_aktif_surum in ('v1.0-2026-08', 'v2.0-2026-08'))
    and not exists (
      select 1 from legal_texts
       where organization_id = p_org and consent_type = 'kvkk_aydinlatma' and surum = 'v3.0-2026-09'
    );
  get diagnostics v_delta = row_count;
  v_eklenen := v_eklenen + v_delta;

  -- health_data ──────────────────────────────────────────────────────
  select lt.surum into v_aktif_surum
    from legal_texts lt
   where lt.organization_id = p_org and lt.consent_type = 'health_data'
   order by lt.yayinlandi_at desc, lt.id desc
   limit 1;

  insert into legal_texts (organization_id, consent_type, surum, icerik, created_by)
  select p_org, 'health_data', 'v3.0-2026-09', $metin$Açık Rıza Beyanı — Sağlık Verisi

Aşağıdaki kişisel sağlık verilerimin işlenmesine, KVKK m.6/3-(a) uyarınca açık rızamla onay veriyorum:
- Kan grubu
- Alerjiler
- Kronik hastalıklar
- Düzenli kullanılan ilaçlar
- Diyet/beslenme notu
- Acil durum protokolü ve notu
- Çocuğumun aşı kartının taranmış kopyası ve bu belgenin içerdiği aşı bilgileri
- Varsa RAM (Rehberlik ve Araştırma Merkezi) özel eğitim değerlendirme kurulu raporunun taranmış kopyası ve bu raporun içerdiği değerlendirme bilgileri

Amaç: Çocuğumun okuldaki sağlığının ve güvenliğinin sağlanması — acil durumda doğru müdahale edilmesi, beslenme planının uyarlanması, ilgili öğretmen/personelin bilgilendirilmesi; aşı kartı ve RAM raporu bakımından ayrıca kayıt evrakının eksiksiz olduğunun belgelenmesi ve mevzuatın gerektirdiği hâllerde ibraz edilebilmesi.

Belgelerin taranması zorunlu değildir: Aşı kartını ve RAM raporunu okula elden teslim etmeniz yeterlidir. Bu rızayı vermezseniz belgenin taranmış kopyası sisteme YÜKLENEMEZ ve saklanmaz; sistemde yalnızca belgenin "teslim edildi" işareti tutulur. Bu işaretin kendisi bir sağlık verisi değildir ve rızaya bağlı değildir.

Kimlerle paylaşılır: Bu veriler yalnızca çocuğumun öğretmeni ve ilgili okul personeli ile paylaşılır; hiçbir üçüncü tarafla paylaşılmaz.

Rıza vermezsem: Yukarıdaki sağlık alanları boş kalır, okul tarafından toplanmaz; aşı kartı ve RAM raporunun taranmış kopyası saklanmaz. Bu durumda okulun acil durumdaki müdahale imkânının kısıtlanabileceğini biliyorum.

Geri alma hakkım: Bu rızamı istediğim zaman, ileriye dönük olarak, uygulamadaki gizlilik ekranından veya okul idaresine yazılı başvuruda bulunarak geri çekebilirim. Geri çekme, geri çekme tarihinden önceki işlemlerin hukuka uygunluğunu etkilemez.$metin$, p_created_by
  where (v_aktif_surum is null or v_aktif_surum in ('v1.0-2026-08', 'v2.0-2026-08'))
    and not exists (
      select 1 from legal_texts
       where organization_id = p_org and consent_type = 'health_data' and surum = 'v3.0-2026-09'
    );
  get diagnostics v_delta = row_count;
  v_eklenen := v_eklenen + v_delta;

  -- photo — E14: metin DEĞİŞMEDİ, bu yüzden mevcut org'un rızası BAYATLATILMAZ.
  -- Bu dal YALNIZ aktif sürüm NULL iken (taze org, create_organization_with_
  -- setup yolu) çalışır ve G31'in 'v2.0-2026-08' ETİKETİNİ kullanır —
  -- böylece taze org ile mevcut org AYNI sürüm etiketinde buluşur.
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
  where v_aktif_surum is null
    and not exists (
      select 1 from legal_texts
       where organization_id = p_org and consent_type = 'photo' and surum = 'v2.0-2026-08'
    );
  get diagnostics v_delta = row_count;
  v_eklenen := v_eklenen + v_delta;

  return v_eklenen;
end;
$$;

-- G40 grant modeli — üçlü revoke ZORUNLU; service_role KAPSANMAZ (çağıran
-- create_organization_with_setup DEFINER'dır, ayrıca backfill service_role
-- ile koşar). Emsal: 20260826100000_g31_hukuki_metin_v2.sql.
revoke all on function public.upgrade_legal_texts_v3(uuid, uuid)
  from public, anon, authenticated;
grant execute on function public.upgrade_legal_texts_v3(uuid, uuid) to service_role;

-- ════════════════════════════════════════════════════════════════════
-- Bölüm 2 — mevcut org'lara geri-dolum (tek seferlik, idempotent). Sahip
-- seçimi 20260826100000'in Bölüm 2'siyle AYNI (aktif owner, joined_at asc).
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
      raise notice 'G45 v3: org % atlandı — aktif owner üyesi yok (fail-safe)', r.id;
      continue;
    end if;
    v_toplam := v_toplam + public.upgrade_legal_texts_v3(r.id, v_owner);
  end loop;
  raise notice 'G45 v3 geri-dolum bitti — eklenen satır: %, owner''sız atlanan org: %', v_toplam, v_atlanan;
end $$;

-- ════════════════════════════════════════════════════════════════════
-- Bölüm 3 — `create_organization_with_setup`: gövde `20260826100000_
-- g31_hukuki_metin_v2.sql` Bölüm 4 İLE BİREBİR AYNI — TEK fark
-- `perform upgrade_legal_texts_v2(...)` → `perform upgrade_legal_texts_v3(...)`.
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

  -- G45 Faz 2 Görev 2 — DEĞİŞEN TEK SATIR: upgrade_legal_texts_v2 (v2.0)
  -- YERİNE upgrade_legal_texts_v3 (v3.0) çağrılır. Taze org'da her 3 tip
  -- için de aktif sürüm NULL bulunur (Bölüm 1'in guard'ı) → kvkk_aydinlatma
  -- ve health_data DOĞRUDAN v3.0 alır, photo E14 dalıyla v2.0-2026-08 alır.
  perform public.upgrade_legal_texts_v3(v_org_id, v_user);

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
-- ACL TEKRAR basılır — G31 Bölüm 4'ünkiyle AYNI DEĞİL: G31 (20260826) anon'u
-- da kapsıyordu (20260729100000_onboarding.sql'in ORİJİNAL grant'ı), ama G40
-- (20260828260000_g40_grant_paritesi.sql, Bölüm B1) `public` şemasındaki TÜM
-- fonksiyonlardan anon EXECUTE'unu toptan geri aldı ve create_organization_
-- with_setup'ı B2'nin KAPALI anon-istisna listesine ALMADI (07_onboarding.sql
-- assert 4 bu ACL kapısını `42501` ile doğrular). G31'in ACL'ini burada
-- harfiyen tekrar basmak G40'ın bu bilinçli daraltmasını SESSİZCE geri alırdı
-- — bu yüzden anon GRANT LİSTESİNDE YOK, yalnız authenticated + service_role
-- kalır (G40 sonrası GERÇEK durum).
-- M-6 düzeltmesi (final bütün-dal incelemesi) — revoke satırı CLAUDE.md'nin
-- G40 üçlü kalıbına (`revoke all … from public, anon, authenticated;`)
-- uydurulup `authenticated` de eklendi; sonuç ACL'i DEĞİŞMEZ, çünkü aynı
-- blokta hemen altında `authenticated`e YENİDEN execute grant edilir —
-- yalnız tutarlılık düzeltmesi, davranış AYNI (bkz. final-fix-report.md M-6).
revoke all on function public.create_organization_with_setup(jsonb) from public, anon, authenticated;
grant  execute on function public.create_organization_with_setup(jsonb) to authenticated, service_role;
