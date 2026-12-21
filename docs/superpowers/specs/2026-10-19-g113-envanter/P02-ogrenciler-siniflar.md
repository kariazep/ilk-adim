# P02 — Öğrenciler (liste, ekle/düzenle formu, detay sekmeleri, toplu içe aktarma), sınıflar (liste, detay/atama), kişiler, kayıt formları (EK-1/ÖBF/Sözleşme)

> G113 keşif envanteri · 2026-10-19 · Sonnet 5.5 (max efor) salt-okuma denetimi, Opus 5.5 sentezi ayrı (tasarım belgesi §2.3). Okunan dosya: 94 · bakılan görüntü: 29 · ekran: 9 · bulgu: 70. Bu belge tarihli bir kayıttır (bulgular doğrulanmadan plana girmez; çürütme aşaması tasarım belgesinde).

## Ortak desenler

- KORUNACAK — Dört durum disiplini ve sade Türkçe hata dili ('Tekrar dene', 'Bağlantınızı kontrol edip tekrar deneyin'); süzgeçli ve süzgeçsiz iki ayrı boş durum; her sekme/kart kendi yükleniyor-boş-hata durumunu taşıyor (detay sekmeleri).
- KORUNACAK — KVKK odaklı tasarım: listelerde maskeli telefon + 'Göster' (log_pii_view izi), dışa aktarmada veli telefonu/e-postası bulunmaması, muhasebe için dar liste, foto ve sağlık rızası kapıları, rıza yoksa alanların devre dışı kalması, vasi mahkeme kararı belge akışı, yazdırma alanının yalnız yazdırma anında DOM'da olması.
- KORUNACAK — Veri akışı mühendisliği: Türkçe harf varyantlı arama, imleç sayfalama, tek 'Dışa aktar' menüsü (Excel/CSV/PDF aynı tanımdan), VeriTablosu'nun tablo>kart dönüşümü (dl ile anlamlı), dry_run önizlemeli ve Idempotency-Key'li partili içe aktarma, KaydedilmemisUyari'lı sihirbaz.
- KORUNACAK — Kayıt formları MEB eklerine sadık, sistem verisiyle önceden dolu, A4 yazdırma ve sunucu PDF'i; evrak tamamlama çubuğu ve 'Evrak Dosyası Tamam' mührü kayıt sürecini görünür kılıyor; kimlik (accent pill) ile durum (Badge 5 ton) ayrımı uygulanmış.
- SORUN — Durum URL'de değil: öğrenci listesi süzgeçleri ve detay sekmesi useState'te (geri tuşu, yenileme, bağlantı paylaşımı, sınıf detayından süzgeçli liste çalışmıyor). /classes?yil= doğru örnek; tüm liste/sekme durumları useSearchParams'a taşınmalı.
- SORUN — Alt sayfalarda yön duygusu yok: detay, düzenle, yeni ve sınıf detayında geri/ekmek kırıntısı yok; üst çubuk etiketi dekoratif; düzenleme başlığı öğrenci adını taşımıyor; yalnız içe aktarma sayfasında 'Öğrenci listesine dön' var. Kimlik başlıkları zayıf (sınıf detayında H1 küçük pill, öğrenci detayında soluk avatar).
- SORUN — Form alanı kalıbı: FormField etiketi her zaman kontrolün üstünde; onay kutusu/anahtar satırları bozuk (etiket üstte, kutu altta); etiketler 12 px/600; kontrol kenarlıkları natural-border 1.24:1 (WCAG 1.4.11, G101 yalnız düğmeleri düzeltti); 20 px onay kutusu; devre dışı durum yalnız opacity-50 (koyu temada kayboluyor ya da etkin gibi görünüyor).
- SORUN — Tarih seçici: yıl/ay açılır listesi ve yazılabilir giriş yok (doğum tarihi, mahkeme kararı tarihi, ilk vade tarihi); disableFuture çoğu kullanımda yok. Doğum tarihi için onlarca ay tıklamak gerekiyor.
- SORUN — Birincil düğme kontrastı: beyaz/#12A150 = 3.37:1 (button.tsx 'V3 marka kimliği bilinçli korunur'); hover'daki natural-accent 5.5:1. Tüm bölümün en çok görünen öğesi AA altı; karar kullanıcıya ait (Tema v2 kökeni).
- SORUN — Diyalog kabuğu max-yükseklik/kaydırma içermiyor (top-1/2 -translate-y-1/2): 5-7 alanlı diyaloglar (Sınıf, İndirim/Ek Kalem, Kişi) küçük ekran/yakınlaştırmada (WCAG 1.4.10) taşıyor; Resmî Yazı modalı bunu kendi içinde çözmüş (emsal).
- SORUN — Başlık şeridi ağırlıksızlığı: detayda dört, listede üç eşit ağırlıklı düğme; yıkıcı eylem (Arşivle) birincil/ikincillerle aynı satırda; taşma menüsü (⋯) kalıbı kullanılmıyor; üst çubuktaki yeşil '+ Yeni' ile sayfa içi yeşil ekleme düğmesi aynı bantta ikileniyor.
- SORUN — '—' ve 'Rıza yok' gibi ham yer tutucular 'bilinmiyor' ile 'yok'u ayırmıyor (sağlık güvenliği); salt okunur özet sekmeleri (Evrak, Aidat, Devam, Raporlar) çıkmaz sokak: ilgili modüle süzgeçli derin bağlantı ya da satır içi eylem yok; rıza vermenin yeri (düzenle formu) ile kullanıldığı yer (detay fotoğraf kartı) ayrı.
- SORUN — Tablo dili karışık: VeriTablosu/VeriKarti ile ham <table> yan yana (detay: Devam, Son Tahsilatlar; içe aktarma: önizleme, parti, davet); kart eşiği 768 px'in altı olduğundan 768'de 7 kolonlu tablo sıkışıyor; 375'te kart yoğunluğu düşük (≈ 240 px/öğrenci).
- SORUN — Sekme dili kuralı ters: sayfa düzeyi sekme (öğrenci detayı, 7 sekme) kart içi Tabs ile, modal içi sekme (kayıt formu) SekmeCubugu ile; Tabs taşma ipucu vermiyor ve URL'e yazılmıyor.
- SORUN — Metin düzeni: etiket/düğme harf düzeni karışık (aynı satırda 'Excel'den içe aktar' ile 'Öğrenci Ekle'; 'Birincil Veli' ile 'Ad soyad ara'), 'süzgeç' ile 'filtre', 'Sil' ile 'Kaldır' ile 'Arşivle', 'Öğrenci Kayıt Formu' ile 'Öğrenci Bilgi Formu' gibi yakın-anlamlı adlar; sade Türkçe ve hitap 'siz' ise korunmuş.
- SORUN — Serbest metin girişleri yapılandırılmış veri bekleyen yerlerde: sınıf eğitim yılı (YYYY-YYYY), yaş grubu (şube dağıtımı SQL'i '5-6 yaş' desenini katı ayrıştırıyor), kişi yakınlığı (veli listesi seçmeli), kişi telefonu (veli telefonundan farklı kural).
- SORUN — Çoklu kaydetme modeli: sağlık kartı ayrı form/ayrı düğme, sağlık rızası anında, foto/özel eğitim ana Kaydet'te; uzun formda yapışkan eylem çubuğu ve kaydedilmemiş değişiklik uyarısı yok (ayar formlarında ve sihirbazlarda 13 dosyada var).
- SORUN — Layout bağlamı (kapsam dışı ama bu ekranlarda görünür): öğretmenin rol rozeti yan menü alt kartında görünmüyor; Öğrenciler ve Veliler aynı Users, Sınıflar ve Öğretmen Odası aynı GraduationCap ikonunu kullanıyor; 'Öğrenci Takibi' grubu günlük işlemler (Yoklama, Günlük Rapor) ile sicil kayıtlarını (Öğrenciler, Veliler, Sınıflar, Evrak, Sağlık) tek grupta 9 öğe olarak karıştırıyor.
- TARİHÇE DOĞRULAMASI — G93: 768 px'te sidebar yok (hamburger), tablolar <768'de kart, hitap 'siz'/hitapsız, 'İçeriğe atla' bağlantısı var, 82 sayfada yatay taşma 0 ve h1≠1 sayısı 0 (araç özeti). G101: ikincil düğme kenarlığı güçlü (görüntülerde net). G109: tek 'Dışa aktar' menüsü her iki listede ve sınıf detayında uygulanmış. G111/G112: üst çubuk '+ Yeni' menüsü rol bazlı. KALINTI: G101 düzeltmesi form kontrollerini (Input, Select tetiği, Checkbox, DatePicker) kapsamadı; küçük hedef sayısı yüksek (araç özeti: 375 px'te 277, 1280 px'te 710 hedef < 32 px, bölüm sayfalarında ad bağlantıları ve 20 px onay kutuları).
- TASARIM KÖKENİ NOTU — Mevcut görünüm eski İlkadım klonu + Tema v2 prototip paleti; AA altı kabuller bu bölümü doğrudan etkiliyor: birincil düğme 3.37:1, adım noktaları 2.01/2.03/1.26:1, danger-bg 4.35:1, class-2 4.39:1, kontrol kenarlığı 1.24:1. Bu kabulleri geri almak (özellikle birincil dolgunun natural-accent'e geçmesi ve form kontrol kenarlığının natural-border-strong'a yükselmesi) 'prototip bire bir' kararını değiştirir; karar kullanıcıya aittir. Yönlendirici öneriler Badge 5 ton, accent pill, yalnız components/ui, ham hex/dark: yasağı ve ≤ 260 KB giriş paketi kurallarını bozmadan uygulanabilir; yeni bileşenler (CheckboxAlani, SabitEylemCubugu, Dropzone, birleşik seçici, GunSeridi) showcase + design-guard ister; sanallaştırma/combobox için yeni npm bağımlılığı gerekçe ister (bağımlılıksız alternatifler belirtildi).

## Modül notu

Güçlü yanlar: veri ve güvenlik mühendisliği olgun (KVKK maskeleme + denetim izi, rıza kapıları, muhasebe dar listesi, dry_run'lı idempotent içe aktarma, MEB eklerine sadık kayıt formları ve sunucu PDF'i, tek dışa aktarma menüsü, dört durum disiplini, Türkçe arama). Arayüz ise bu iç kaliteyi dışarı yansıtmıyor: bölüm hâlâ 'tablo + kart + uzun form' kalıbında, yön duygusu (geri, kimlik başlığı, URL'de durum) ve karar desteği (doluluk, eksikler, güvenlik uyarıları) zayıf. En büyük sorunlar: (1) öğrenci ekleme/düzenleme formu — create'te çelişkili ve devre dışı Sağlık kartı, ay ay gezilen doğum tarihi seçicisi, varsayılan kapalı 'Yasal Temsilci', ayrı kaydedilen sağlık kartında sessiz veri kaybı riski; (2) öğrenci detayında zayıf kimlik başlığı, '—' ile 'bilinmiyor/yok' karışıklığı (alerji güvenliği), eşit ağırlıklı dört düğme, kural dışı ve URL'siz sekmeler, çıkmaz salt okunur sekmeler; (3) liste/sekme durumunun URL'de olmaması ve sıralama/sayı eksikliği; (4) sınıf detayında öğrenci atama eylemi ve gerçek başlığın olmaması; (5) kayıt formu modalında imzalı kopya adımının oturuma bağlı kırılgan akışı; (6) içe aktarmada 'tek hata hepsini kilitler' ve önizlemenin ölçeklenmemesi; (7) birincil düğme ve form kontrol kontrastı, dialog taşması gibi erişilebilirlik borçları. Önerilen yön: önce yön ve güvenlik düzeltmeleri (düşük maliyet, yüksek etki: create'te Sağlık kartını kaldır, doğum tarihi için yıl/ay seçici + disableFuture, akıllı Yasal Temsilci varsayılanı, sağlık kartı kaydetme modeli, '—' yerine üç durumlu sağlık özeti, dialog max-yükseklik, süzgeç/sekme URL'si, geri bağlantıları); sonra profil başlığı + SekmeCubugu + taşma menüsü ile öğrenci detayı ve sınıf detayının iki sütunlu, atama yapabilen yeniden kurgusu; sonra liste yoğunluğu (kompakt satır, Sheet önizleme, 'Eksikler' göstergesi) ve içe aktarma akışı. Birincil düğme kontrastı ve form kontrol kenarlığı kararları Tema v2 kökeni nedeniyle kullanıcıya aittir.

## Ekranlar

- /children — Öğrenciler (Kurucu (owner) — tam: liste, süzgeç, Excel'den içe aktar, Öğrenci Ekle, Dışa aktar, Acil Durum Listesi, Yönetici (admin) — kurucu ile aynı, Öğretmen (teacher) — salt okunur; RLS ile yalnız kendi sınıfları; 'Excel'den içe aktar' ve 'Öğrenci Ekle' yok; 'Dışa aktar' var, Muhasebe (accounting) — ayrı DAR liste (MuhasebeCocukListesi: Ad Soyad, Sınıf, Veli Adı, Telefon, E-posta; arama/süzgeç/detay bağlantısı yok), Veli (parent) — RequireStaff /portal/parent'a yönlendirir (sayfanın kendi UnauthorizedState'i yedek)) · 12 eylem · 3 alan · 2 liste · 12 bulgu
- /children/new — Öğrenci Ekle (Kurucu/Yönetici (child.create) — tam form, Öğretmen — URL ile gelirse sayfa içi UnauthorizedState (metin çelişkili: 'Öğrencileri yalnızca ... öğretmeni görüntüleyebilir'), Muhasebe — RequireNotAccounting '/'a yönlendirir, Veli — RequireStaff /portal/parent'a yönlendirir) · 8 eylem · 24 alan · 0 liste · 10 bulgu
- /children/:id/edit — Öğrenciyi Düzenle (Kurucu/Yönetici (child.create) — tam, Öğretmen — sayfa içi UnauthorizedState, Muhasebe — '/' yönlendirmesi; Veli — /portal/parent yönlendirmesi) · 6 eylem · 2 alan · 0 liste · 4 bulgu
- /children/:id — Öğrencinin adı soyadı — H1 metni avatar baş harflerini ve durum rozetini de içerir (araç ölçümü: 'İGİpek GüneşAktif'); yükleniyor/hata/yetkisiz dallarında H1 'Öğrenciler' (Kurucu/Yönetici — tam (Resmî Yazı, Düzenle, Nakil et, Arşivle, Aidat sekmesi [fees özelliği açıksa], Kişiler yönetimi, vasi belgeleri, Portala Davet Et, Devamsızlık Uyarıları), Öğretmen — salt okunur; RLS kendi sınıfı; yalnız 'Resmî Yazı' düğmesi; Fotoğraf kartı yok; Evraklar sekmesinde Görüntüle/Formu hazırla (Sözleşme hariç), Muhasebe — '/' yönlendirmesi (sayfa içi yedek UnauthorizedState), Veli — /portal/parent yönlendirmesi) · 17 eylem · 16 alan · 10 liste · 15 bulgu
- /children/:id?sekme=veliler — alt yüzey: Kişiler bölümü (acil durum ve teslim yetkili kişiler) — Kişiler (kart başlığı; sayfa H1'i öğrencinin adı) (Kurucu/Yönetici (contacts.approve) — ekleme, düzenleme, kaldırma, onay/red, Öğretmen — salt okunur (RLS kendi sınıfı), Veli — kendi portalında 'Acil Kişiler' kartında öneri gönderir (features/contacts/kisiler-karti; bu bölümün karşı yüzü)) · 5 eylem · 5 alan · 1 liste · 4 bulgu
- /children/:id?sekme=evrak — alt yüzey: Kayıt formu modalı (EK-1 / ÖBF / Sözleşme) — Kayıt formu — {Ad Soyad} (DialogTitle; önizlemedeki form başlığı ayrı bir h1) (Kurucu/Yönetici — üç form (Sözleşme sekmesi yalnız org.admin), Öğretmen — EK-1 ve ÖBF (documents.manage); Sözleşme sekmesi yok, Muhasebe/Veli — ulaşamaz) · 5 eylem · 3 alan · 0 liste · 6 bulgu
- /children/import — Excel'den Öğrenci Aktar (Kurucu/Yönetici (child.create) — sihirbaz, Öğretmen — UnauthorizedState (iceAktar.yetkisiz: 'Excel'den içe aktarmayı yalnızca okulun kurucusu ve yöneticisi yapabilir.'), Muhasebe — '/' yönlendirmesi; Veli — /portal/parent) · 9 eylem · 6 alan · 3 liste · 6 bulgu
- /classes — Sınıflar (Kurucu/Yönetici (class.manage) — liste + Sınıf Ekle, Öğretmen — salt okunur, RLS ile yalnız kendi sınıfları, Muhasebe — '/' yönlendirmesi, Veli — /portal/parent yönlendirmesi) · 5 eylem · 6 alan · 1 liste · 6 bulgu
- /classes/:id — Sınıf adı (ClassBadge pill'i içinde, ör. 'Lale'); yükleniyor/hata dalında 'Sınıflar' (Kurucu/Yönetici (class.manage) — Düzenle, Sınıfı Sil, öğretmen atama/kaldırma, Dışa aktar, Öğrenci Ekle, Öğretmen — salt okunur + Dışa aktar (Öğrenci Ekle yok), Muhasebe — '/' yönlendirmesi; Veli — /portal/parent) · 9 eylem · 2 alan · 2 liste · 7 bulgu

### /children — Öğrenciler

**Roller:** Kurucu (owner) — tam: liste, süzgeç, Excel'den içe aktar, Öğrenci Ekle, Dışa aktar, Acil Durum Listesi, Yönetici (admin) — kurucu ile aynı, Öğretmen (teacher) — salt okunur; RLS ile yalnız kendi sınıfları; 'Excel'den içe aktar' ve 'Öğrenci Ekle' yok; 'Dışa aktar' var, Muhasebe (accounting) — ayrı DAR liste (MuhasebeCocukListesi: Ad Soyad, Sınıf, Veli Adı, Telefon, E-posta; arama/süzgeç/detay bağlantısı yok), Veli (parent) — RequireStaff /portal/parent'a yönlendirir (sayfanın kendi UnauthorizedState'i yedek) · **Amaç:** Okuldaki öğrencileri ad, sınıf ve duruma göre bulmak, birincil veliye hızlı ulaşmak (maskeli telefon), toplu içe/dışa aktarmak ve acil durum kişilerini yazdırmak.

**Dosyalar:** `apps/web/src/routes/children/index.tsx`, `apps/web/src/features/children/messages.ts`, `apps/web/src/features/children/api.ts`, `apps/web/src/features/children/disa-aktarim.ts`, `apps/web/src/features/children/muhasebe-api.ts`, `apps/web/src/features/children/components/muhasebe-liste.tsx`, `apps/web/src/routes/classes/index.tsx (KampusRozeti)`, `apps/web/src/components/ui/veri-tablosu.tsx`, `apps/web/src/components/ui/consent-badge.tsx`, `apps/web/src/components/ui/maskeli-deger.tsx`, `apps/web/src/components/ui/disa-aktar-menusu.tsx`, `apps/web/src/components/ui/class-badge.tsx`, `apps/web/src/components/ui/avatar.tsx`, `apps/web/src/hooks/use-kart-gorunumu.ts`

**Başlık şeridi:** açıklama var — "Kayıtlı öğrenciler; ad, sınıf ve duruma göre süzülebilir."; eylemler: Excel'den içe aktar (secondary; yalnız child.create) · Dışa aktar (menü tetiği: secondary + indirme ikonu + ok; Excel / CSV / PDF raporu + 'Acil Durum Listesi (yazdır)') · Öğrenci Ekle (primary; child.create; liste boşken yalnız EmptyState içinde)

**Gezinme:** sekmeler — (yok); alt gezinme: Yan menü > Öğrenci Takibi > Öğrenciler (Users ikonu, Veliler ile aynı). Satır bağlantısı /children/:id. Üst çubuktaki 'Öğrenciler' etiketi dekoratif (bağlantı değil). Üst çubuk '+ Yeni' menüsü de /children/new'e gider.

**Bölümler (sırayla):**

1. Başlık şeridi: H1 + açıklama + 3 eylem (İçe aktar · Dışa aktar · Öğrenci Ekle)
2. Süzgeç şeridi: Ad soyad ara (metin, 300 ms gecikme) · Sınıf (select) · Durum (select)
3. Liste: VeriTablosu, 7 kolon (+ Kampüs) — 768 px altında VeriKarti kartları
4. 'Daha Fazla Yükle' (imleç sayfalama, 25'lik)
5. Yazdırma alanı (yalnız Acil Durum Listesi tetiklenince DOM'da): YazdirmaAnteti + Öğrenci/Sınıf/Acil Durum Kişisi/Telefon tablosu
6. İki ayrı boş durum: hiç kayıt yok / süzgeçle eşleşen yok

**Eylemler:**

- **Excel'den içe aktar** (secondary; Başlık şeridi, sol): /children/import sihirbazına gider — koşul: can('child.create') — owner/admin; liste boşken de görünür
- **Dışa aktar** (menü (secondary tetik); Başlık şeridi, orta): Süzgeçlere ve kampüse uyan TÜM öğrencileri Excel / CSV / PDF raporu olarak indirir (veli telefonu/e-postası dahil edilmez) — koşul: Liste boş ya da yükleniyorsa kapalı; neden title'da (UI_METIN.disaAktar)
- **Acil Durum Listesi (yazdır)** (menü öğesi; Dışa aktar menüsü içi (ekOgeler)): Öğrenci/sınıf/acil durum kişisi/telefon tablosunu tam liste sorgusuyla çekip yazdırır; hata toast'u: menüden yeniden dene — koşul: rows.length > 0
- **Öğrenci Ekle** (primary; Başlık şeridi, sağ): /children/new — koşul: can('child.create') ve (satır var veya süzgeç aktif); kayıt hiç yoksa aynı etiket EmptyState içinde
- **Ad soyad ara** (metin girişi; Süzgeç şeridi): 300 ms gecikmeli ad/soyad araması (Türkçe harf varyantlı)
- **Sınıf (Tüm sınıflar)** (select; Süzgeç şeridi): Sınıfa göre süzer
- **Durum (Tüm durumlar)** (select; Süzgeç şeridi): Aktif / İzinli / Mezun / Ayrıldı süzgeci
- **Ad Soyad bağlantısı** (link; Tablo hücresi / kart başlığı): /children/:id — koşul: Muhasebe dar listesinde bağlantı yok
- **Göster / Gizle (telefon)** (ghost (sm); Birincil Veli hücresi): Maskeli telefonu açar; açarken log_pii_view ile iz bırakır, kapatma iz bırakmaz — koşul: Tüm roller; hata toast'u: MASKELEME_METIN.hata
- **Süzgeci temizle** (secondary; Süzgeçli boş durum): Arama, sınıf ve durumu sıfırlar — koşul: Süzgeç aktif ve sonuç boş
- **Daha Fazla Yükle** (secondary; Liste altı, tam genişlik): Sonraki 25 kaydı getirir (imleç) — koşul: hasNextPage
- **Tekrar dene** (primary; Hata EmptyState): Listeyi yeniden çeker — koşul: Sorgu hatası

**Veri giriş alanları:**

- Süzgeç şeridi › **Ad soyad ara** (metin): trim; boşsa arama uygulanmaz; yalnız first_name/last_name; Türkçe i/ı/ş/ğ varyantları — Yer tutucu ve büyüteç ikonu yok; veli adı/telefon/sınıf adıyla aranamaz
- Süzgeç şeridi › **Sınıf** (select): Tüm sınıflar sentineli (__tumu__) — Seçenekler sınıf adı; doluluk/yıl bilgisi yok
- Süzgeç şeridi › **Durum** (select): CHILD_STATUSES enum, etiket haritasından — Sayaç yok

**Listeler:**

- **Öğrenci listesi (VeriTablosu / VeriKarti)** — sütunlar: Fotoğraf (avatar, yalnız baş harf), Ad Soyad (bağlantı), Yaş, Sınıf (ClassBadge), Birincil Veli (ad + maskeli telefon + Göster), Durum (Badge: success/warning/info/neutral), Fotoğraf Rızası (ConsentBadge), Kampüs (yalnız Tüm kampüsler + 2+ kampüs); süzgeçler: Ad soyad ara, Sınıf, Durum, Üst çubuk kampüs seçicisi (çok kampüslü okul); sıralama: Sabit: created_at azalan, id azalan (kayıt sırası, yeni → eski). Kullanıcı sıralaması ve aria-sort yok.; sayfalama: İmleç (keyset) 25'lik; 'Daha Fazla Yükle'; toplam sayı gösterilmez; kart dönüşümü: 767.98 px ve altında VeriKarti: avatar + ad bağlantısı, durum rozeti, dl alanları (Yaş / Sınıf / Birincil Veli / Fotoğraf Rızası / Kampüs); kart ≈ 240 px, 25 öğrenci ≈ 6.600 px. 768 px'te tablo kullanılır.; satır eylemleri: Ad soyad bağlantısı → detay, Telefon Göster/Gizle (log_pii_view)
- **Muhasebe dar listesi (MuhasebeCocukListesi)** — sütunlar: Ad Soyad, Sınıf, Veli Adı, Telefon (maskeli + Göster), E-posta (maskeli + Göster); süzgeçler: Yok; sıralama: RPC sırası (accounting_children_list); kullanıcı sıralaması yok; sayfalama: Yok — tüm satırlar tek sorguda; kart dönüşümü: 767.98 px altında VeriKarti (başlık ad; dl: Sınıf, Veli Adı, Telefon, E-posta); 375 px'te sayfa ≈ 6.200 px; satır eylemleri: Telefon Göster/Gizle, E-posta Göster/Gizle

**Dört durum:** yükleniyor — Başlık + 3 tam genişlik iskelet çubuğu (h-11); süzgeç şeridi ve tablo başlığı ilk yüklemede yok (düzen sıçrar). Süzgeç değişince keepPreviousData eski listeyi tutar.; boş — Kayıt yoksa: 'Henüz öğrenci kaydı yok' / 'İlk öğrenci eklendiğinde liste burada görünür.' + Öğrenci Ekle (canCreate). Süzgeçle boşsa: 'Aramaya uyan öğrenci yok' / 'Arama ya da süzgeçleri değiştirin.' + 'Süzgeci temizle'. Dışa aktar kapalı (title: liste boş).; hata — EmptyState 'Öğrenciler yüklenemedi' / 'Bağlantınızı kontrol edip tekrar deneyin.' + 'Tekrar dene'; süzgeç şeridi ve başlık eylemleri kaybolur (süzgeç temizlenemez).; yetkisiz — parent: UnauthorizedState 'Bu sayfayı görme yetkiniz yok' (pratikte guard önce /portal/parent'a yönlendirir). accounting: yetkisiz dalı yok, dar liste çizilir.

**Bulgular:**

- [yüksek · ux] Arama, sınıf ve durum süzgeçleri bileşen içi useState'te; öğrenci detayına gidip geri dönünce ya da sayfa yenilenince süzgeç sıfırlanır, durum bağlantıyla paylaşılamaz. Sınıf detayındaki 'Tümünü öğrenci listesinde gör' bağlantısı bu yüzden sınıfı taşıyamıyor ve süzgeçsiz listeye düşüyor. Yüzlerce öğrencili okulda 'ara > aç > geri' döngüsü her seferinde yeniden arama demek. — kanıt: apps/web/src/routes/children/index.tsx (ChildrenPage: searchInput/classId/status useState); apps/web/src/routes/classes/detail.tsx (cocuklar.tumunuGor <Link to='/children'>); apps/web/src/routes/children/form.tsx dosya başı yorumu ('/children listesi filtresi URL'den okumuyor'); karşı örnek apps/web/src/routes/classes/index.tsx (?yil=) — öneri: Süzgeçleri ?q=&sinif=&durum= olarak useSearchParams'ta tut (classes/index.tsx'teki ?yil= emsali); detaydan dönüşte imleç/kaydırma konumu korunsun; sınıf detayı bağlantısı ?sinif=<id> taşısın.
- [yüksek · ux] Liste kayıt tarihine göre (yeni > eski) sabit sıralı; ekran görüntüsünde İpek, Maya, Ali, Emir, Nehir... alfabetik değil. Sıralama kontrolü ve toplam sayı yok; 'Daha Fazla Yükle' ile 25'lik dilimlerle gezilir. Okul sicilinde beklenen düzen A>Z ya da sınıfa göredir; belirli bir çocuğu bulmanın tek yolu aramadır. — kanıt: apps/web/src/features/children/api.ts (fetchChildrenPage: .order('created_at') + .order('id') + limit PAGE_SIZE); tarama-acik/yonetici/children-1280.jpeg; apps/web/src/components/ui/veri-tablosu.tsx (VeriTablosuKolon.ariaSort hazır ama kullanılmıyor) — öneri: Varsayılan sıra soyad/ad (tr collation) ya da sınıf+ad; sıralanabilir başlıklar (aria-sort); başlıkta canlı sayı ('Öğrenciler · 28') ve 'N kayıt gösteriliyor'; imleç sayfalama sıralamaya uyarlansın.
- [yüksek · erisilebilirlik] Birincil eylem düğmesi (Öğrenci Ekle, Kaydet, Sınıf Ekle, Dosya seç) beyaz yazı + #12A150 zemin = 3.37:1; 15 px/600 yazı 'büyük metin' sayılmadığından WCAG AA (4.5:1) altı. Kod yorumu bunu 'V3 marka kimliği bilinçli korunur' diye kabul ediyor; oysa hover durumu zaten natural-accent (#047857, 5.5:1) kullanıyor. En görünür öğe, en düşük kontrastlı öğe. — kanıt: apps/web/src/components/ui/button.tsx (buttonVariants primary: bg-natural-sage + kontrast notu); apps/web/src/styles/app.css (--color-natural-sage, --color-natural-accent); tarama-acik/yonetici/children-1280.jpeg — öneri: Varsayılan dolguyu natural-accent yap, sage'i dekoratif/hover dışı kullanıma bırak. Bu, Tema v2 'prototip bire bir' ve 'AA-altı bilinçli kabul' kararlarının geri alınması demektir — karar kullanıcıya ait.
- [orta · gorsel] 'Fotoğraf Rızası' sütunu her satırda kırmızı 'Rıza yok' rozeti basıyor (görüntüdeki 25 satırın 25'i). Rıza yokluğu çoğu zaman normal bir durum; her satırda alarm rengi, gerçekten eylem gereken istisnayı (ör. rızasız fotoğraf paylaşımı) gizliyor. Koyu temada da aynı alarm yoğunluğu var. — kanıt: apps/web/src/components/ui/consent-badge.tsx (none > danger); apps/web/src/routes/children/index.tsx (ChildTableRow/ChildKart ConsentBadge); tarama-acik/yonetici/children-1280.jpeg, tarama-koyu/yonetici/children-1280.jpeg — öneri: Rıza yokluğunu sessiz/neutral göster, yalnız çelişki durumunda (rıza yok + fotoğraf kullanılmış) uyar; ya da foto rızası + sağlık rızası + evrak durumunu tek 'Eksikler' göstergesinde topla.
- [orta · bilgi-mimarisi] Başlık şeridinde eşit ağırlıkta üç denetim (İçe aktar, Dışa aktar, Öğrenci Ekle) var; 'Acil Durum Listesi (yazdır)' bir YAZDIRMA eylemi olduğu halde 'Dışa aktar' menüsünün içine gizlenmiş. Günlük kullanımda acil liste aranırken bulunması zor; 375 px'te üç düğme iki satıra sarıp 'Öğrenci Ekle'yi tek başına bırakıyor. Üst çubukta zaten yeşil '+ Yeni' var: aynı bantta iki yeşil ekleme düğmesi. — kanıt: apps/web/src/routes/children/index.tsx (PageContainer actions + DisaAktarMenusu ekOgeler); tarama-acik/yonetici/children-375.jpeg; tarama-acik/yonetici/children-1280.jpeg (üst çubuk '+ Yeni' ve 'Öğrenci Ekle') — öneri: 'Öğrenci Ekle ▾' bölünmüş düğme (Tek tek ekle / Excel'den toplu ekle); 'Dışa aktar' ikincil kalsın; Acil Durum Listesi ayrı 'Yazdır' eylemi ya da araç çubuğu bağlantısı olsun.
- [orta · gorsel] Mobil kart yoğunluğu düşük: her öğrenci ≈ 240 px, 25 öğrenci 6.614 px. Ad bağlantısı 23 px yüksekliğinde (araç ölçümü: 375 px'te 26 küçük hedef); kartın tamamı tıklanamaz, yalnız ad bağlantısı. Telefon 'Göster' ghost düğmesi satır içinde ayrı bir hedef. — kanıt: tarama-acik/yonetici/children-375.jpeg; tarama-koyu/metrics.json (yonetici /children @375: small listesi 'a 81x23 İpek Güneş'...); apps/web/src/routes/children/index.tsx (ChildKart + VeriKarti) — öneri: 72-88 px kompakt satır: avatar + ad + 'Lale · 5 yaş' + durum noktası; kartın tamamı bağlantı; telefon/rıza detaya ya da Sheet önizlemeye taşınsın.
- [orta · tutarlilik] Kart eşiği 768 px'in altı olduğundan 768 px'te 7 kolonlu tablo çiziliyor ve sıkışıyor: '6 yaş' iki satıra kırılıyor, ad soyad sarıyor, 'Fotoğraf Rızası' başlığı iki satır. Tablet dikeyinde en kötü görünüm. — kanıt: tarama-acik/yonetici/children-768.jpeg; apps/web/src/hooks/use-kart-gorunumu.ts (md: max-width 767.98px); apps/web/src/components/ui/veri-tablosu.tsx (esik='md' varsayılanı) — öneri: Bu tablo için esik='lg' ya da kolon birleştirme (Fotoğraf + Ad Soyad tek hücre) ve whitespace-nowrap; yaş/rıza kolonlarına sabit genişlik.
- [orta · islev] Listedeki 'Fotoğraf' sütunu hiçbir zaman gerçek fotoğraf göstermiyor: Avatar'a src verilmiyor, her satır baş harf. Yani yüklenen ve KVKK onayına bağlanan fotoğraflar listede/kartta görünmüyor; öğretmenin yüz tanıma değeri (ve sütunun varlık sebebi) kaybolmuş. Tüm tablo bir sütunu baş harfe ayırıyor. — kanıt: apps/web/src/routes/children/index.tsx (ChildTableRow/ChildKart: <Avatar ... fallback={basHarfler(fullName)}/> src yok; ChildRow.photoUrl çekiliyor ama kullanılmıyor) — öneri: Küçük imzalı URL'leri toplu çöz (ya da küçük resim üret) ve Avatar src'ine ver; ya da fotoğraf yokken sütunu Ad Soyad hücresiyle birleştir.
- [orta · ux] Arama yalnız ad/soyad alanlarında; veli adı, telefon ya da sınıf adıyla bulunamıyor. Kutuda yer tutucu ve büyüteç ikonu yok, yalnız 12 px 'Ad soyad ara' etiketi var; boş beyaz kutu işlevini belli etmiyor. — kanıt: apps/web/src/features/children/api.ts (fetchChildrenPage: first_name/last_name ilike); apps/web/src/routes/children/index.tsx (Input id=cocuklar-arama, placeholder yok); tarama-acik/yonetici/children-1280.jpeg — öneri: Yer tutucu 'Öğrenci ya da veli adıyla ara', büyüteç ikonu, veli adı eşleşmesi; boşken son aramalar yerine sınıf çipleri.
- [orta · bilgi-mimarisi] Satırda güvenlik sinyali yok: alerji uyarı ikonu Dalga 3'te sağlık verisi child_health_profiles'a taşınınca listeden kaldırılmış. Anaokulunda yoklama/yemek anında 'bu çocuğun alerjisi var' bilgisinin listeden okunamaması ciddi bir kullanım boşluğu; ürün ve hukuk (KVKK) kararı gerektirir. — kanıt: apps/web/src/features/children/messages.ts (liste.dahaFazlaYukle üstündeki yorum: alerjiEtiketi KALDIRILDI); apps/web/src/routes/children/index.tsx (ChildRow'da sağlık alanı yok) — öneri: Sağlık rızası varsa ve kayıt doluysa satırda ayrıntısız 'özel dikkat' simgesi (tooltip: ayrıntı detayda); rıza yoksa simge yok. Hukuki uygunluk onaylanmalı.
- [orta · ux] Muhasebenin dar listesi arama, süzgeç ve sayfalama taşımıyor: tüm öğrenciler tek uzun liste (375 px'te ≈ 6.200 px). Aidat takibi için veli bulması gereken muhasebe, ad aramak için tarayıcı aramasına mecbur. — kanıt: apps/web/src/features/children/components/muhasebe-liste.tsx (arama/süzgeç yok); tarama-acik/muhasebe/children-375.jpeg — öneri: Dar listeye yalnız ad/sınıf araması ekle (veri yine RPC'den gelir, ek veri açılmaz); sınıf seçenekleri muhasebeSinifSecenekleri ile zaten türetilebiliyor.
- [düşük · metin] Sayfa açıklaması mekanizmayı anlatıyor ('ad, sınıf ve duruma göre süzülebilir'), amacı değil; 'süzgeç/süzülebilir' sözcükleri günlük dilde 'filtre' kadar tanıdık değil (liste genelinde 'Süzgeci temizle'). Büyük/küçük harf düzeni de tutarsız: aynı başlık satırında 'Excel'den içe aktar' (cümle düzeni) ile 'Öğrenci Ekle' (Başlık Düzeni) yan yana; tablo başlıkları ve etiketler Başlık Düzeni ('Birincil Veli', 'Fotoğraf Rızası', 'Teslim Alabilir'), yardımcı metinler ve süzgeç etiketleri cümle düzeni ('Ad soyad ara', 'Tüm sınıflar'). — kanıt: apps/web/src/features/children/messages.ts (liste.aciklama, bosSuzgec.eylem, liste.kolonlar, iceAktar.dugme); tarama-acik/yonetici/children-1280.jpeg (başlık satırı düğmeleri) — öneri: 'Öğrencileri arayın; sınıfa ya da duruma göre daraltın.' / 'Filtreleri temizle' gibi sade bir dil; tek terim ve tek harf düzeni (arayüz metinlerinde cümle düzeni) tüm bölümde kullanılsın.

**Yeniden düzenleme fırsatları:**

- Başlık: 'Öğrenciler · 28' (canlı sayı) + sağda tek birincil 'Öğrenci Ekle ▾' bölünmüş düğme (Tek tek ekle / Excel'den toplu ekle); 'Dışa aktar' ikincil kalır; Acil Durum Listesi ayrı bir yazdırma eylemi. Header 3 düğmeden 2'ye iner, mobilde tek satıra sığar.
- Süzgeçleri tek sıralı araç çubuğuna çevir: büyüteçli arama ('Öğrenci ya da veli adı') + Sınıf + Durum + 'Eksikler' (rıza/evrak) süzgeci; durum için sayaçlı hızlı çipler (Aktif 25 · İzinli 1 · Mezun 0 · Ayrıldı 0). Hepsi URL'de (?q=&sinif=&durum=).
- Tablo: Fotoğraf + Ad Soyad tek hücre (gerçek fotoğraf varsa küçük imzalı URL), varsayılan A>Z ve sıralanabilir başlıklar (VeriTablosu aria-sort hazır), yapışkan başlık, satırın tamamı tıklanır. 'Rıza yok' sütunu yerine sessiz 'Eksikler' göstergesi: foto rızası · sağlık rızası · evrak (get_document_compliance ve consents verisi zaten mevcut).
- Ada tıklayınca sağdan Sheet önizleme (components/ui/sheet.tsx mevcut — yeni bileşen gerekmez): künye, birincil veli (Ara / Göster), sağlık uyarıları (rıza varsa), 'Detayı aç'. Süzgeç ve kaydırma bağlamı kaybolmaz.
- Mobil: 72-88 px kompakt satır (avatar + ad + 'Lale · 5 yaş' + durum noktası), tel: hızlı arama simgesi; 25 öğrenci ≈ 2.000 px (bugün 6.614 px).
- Çoklu seçim + yapışkan toplu eylem çubuğu: sınıfa ata, durum değiştir, seçilenler için Acil Durum Listesi / kayıt formu yazdır (toplu-baski.tsx EK-1/ÖBF için zaten var).
- Varsayılan görünüm yalnız Aktif + İzinli öğrenciler; Mezun/Ayrıldı 'Arşiv' çipinin arkasında (şu an durum süzgeci boş: tüm durumlar karışık; yıllar içinde mezunlar listeyi doldurur).
- Boş durum: 'Öğrenci Ekle' ile 'Excel'den içe aktar' yan yana + şablon indirme bağlantısı (ilk kurulum anı). Kural notu: yeni bağımlılık gerekmez; sanallaştırma gerekirse @tanstack/react-virtual gerekçe ister (alternatif: 100'lük sayfalama).

**Görüntü notları:** Açık 1280/768/375 ve koyu 1280/375 görüntülerine bakıldı (yonetici); ogretmen/children-1280 ve muhasebe/children-375 da incelendi. 1280'de sol yeşil menü + beyaz içerik; tablo satırı ≈ 80 px, kolonlar ferah ama 'Fotoğraf' sütunu yalnız baş harf ve 'Rıza yok' kırmızı tekrarı baskın. 375'te üç düğme iki satıra sarıyor, üç alan tam genişlikte alt alta (≈ 300 px) ve ilk kart ancak ekranın ortasında. 768'de tablo sıkışık (yaş ve ad iki satıra kırılıyor). Koyu tema tutarlı ve okunaklı (koyu yeşil-siyah zemin, nane vurgu); rozetler koyuda da ayırt ediliyor. Öğretmen görünümünde 'Dışa aktar' var, ekleme yok; yan menü alt kartındaki 'Öğretmen' rol rozeti görünmez (yeşil üstüne koyu yeşil) — layout bulgusu. Veli ve anonim için bu rotalarda görüntü yok (veli /portal/parent'a, anonim girişe yönlenir). Korunacaklar: maskeli telefon + 'Göster' (denetim izli), Türkçe arama, imleç sayfalama, dört durum disiplini, süzgeçli/süzgeçsiz iki boş durum, tek Dışa aktar menüsü, muhasebe için dar liste.

### /children/new — Öğrenci Ekle

**Roller:** Kurucu/Yönetici (child.create) — tam form, Öğretmen — URL ile gelirse sayfa içi UnauthorizedState (metin çelişkili: 'Öğrencileri yalnızca ... öğretmeni görüntüleyebilir'), Muhasebe — RequireNotAccounting '/'a yönlendirir, Veli — RequireStaff /portal/parent'a yönlendirir · **Amaç:** Yeni bir öğrenciyi künye, rıza ve en az bir veli bilgisiyle kaydetmek; sağlık bilgisi, fotoğraf ve sağlık rızası kayıttan SONRA tamamlanır.

**Dosyalar:** `apps/web/src/routes/children/form.tsx`, `apps/web/src/features/children/components/child-form.tsx`, `apps/web/src/features/children/components/guardians-form.tsx`, `apps/web/src/features/children/components/health-card.tsx`, `apps/web/src/features/children/components/photo-section.tsx`, `apps/web/src/features/children/components/vasi-belge-adimi-dialog.tsx`, `apps/web/src/features/children/components/vasi-belge-widget.tsx`, `apps/web/src/features/children/messages.ts`, `apps/web/src/features/health/messages.ts`, `packages/shared/src/children.ts`, `packages/shared/src/health.ts`, `apps/web/src/components/ui/form-field.tsx`, `apps/web/src/components/ui/date-picker.tsx`, `apps/web/src/components/ui/checkbox.tsx`

**Başlık şeridi:** açıklama yok; eylemler: —

**Gezinme:** sekmeler — (yok); alt gezinme: Geri/İptal bağlantısı yok; yan menü Öğrenciler. Sınıf detayındaki 'Öğrenci Ekle' location.state.classId ile sınıfı önseçili getirir. Kayıt sonrası /children/:id (vasi satırı varsa önce belge adımı diyaloğu).

**Bölümler (sırayla):**

1. Temel Bilgiler (kart): Ad, Soyad, Doğum Tarihi, Cinsiyet, Sınıf, Durum (2 sütun grid) + kapasite uyarısı
2. KVKK Onayları (kart): 'Fotoğraf çekimi ve paylaşımı için veli onayı (KVKK)' onay kutusu + 'Metni Oku'; 'Özel eğitim ihtiyacı var' anahtarı (create'te kapalı: 'Çocuk kaydedildikten sonra işaretlenebilir.'); sağlık rızası düz metin (onay kutusu YOK: 'Sağlık rızası, kayıt oluşturulduktan sonra alınabilir.'); 'Fotoğraf, kayıt oluşturulduktan sonra eklenebilir.'
3. Sağlık Bilgileri (kart; create'te tamamı devre dışı): uyarı + Kan Grubu + 8 alerji onay kutusu + Alerji Notu + 6 kronik hastalık + Beslenme/İlaç/Acil Durum/Özel Durum metinleri + 'Sağlık Bilgilerini Kaydet'
4. Veliler (kart): veli satır kartları (1 boş satır) + 'Veli Ekle' + tekilleştirme bilgisi
5. Kaydet (primary, formun sonunda sol hizalı)
6. Kayıt sonrası: Mahkeme Kararı Belgesini Yükle diyaloğu (yalnız belgesiz vasi satırı varsa)

**Eylemler:**

- **Metni Oku** (ghost (sm) + FileText ikonu; KVKK Onayları kartı, sağ uç): Fotoğraf rızası hukuki metin modalını açar (lazy)
- **Özel eğitim ihtiyacı var** (switch; KVKK Onayları kartı): RAM raporu zorunluluğunu açar — koşul: Create'te hep devre dışı; edit'te yalnız sağlık rızası varsa (ya da zaten açıksa)
- **Sağlık Bilgilerini Kaydet** (primary; Sağlık Bilgileri kartı sonu): save_health_profile RPC'si (ana Kaydet'ten bağımsız) — koşul: Create'te devre dışı; sağlık rızası şart
- **Veli Ekle** (secondary; Veliler kartı): Yeni boş veli satırı (ilk satır birincil)
- **Kaldır** (ghost; Veli satırı sonu): Veli satırını siler (onaysız; tek satır da silinebilir)
- **Kaydet** (primary; Form sonu, sol): upsert_child_with_guardians; başarıda toast + /children/:id — koşul: Yapışkan değil; İptal yok
- **Daha Sonra Yükle** (secondary; Vasi belge adımı diyaloğu): Belge yüklemeyi atlar ve detaya gider — koşul: Kayıtta belgesiz vasi satırı var
- **Belgeyi Yükle / Değiştir** (secondary (sm, FileTrigger + ataç); Vasi belge adımı diyaloğu): PDF/JPEG/PNG/WebP ≤ 10 MB mahkeme kararı yükler

**Veri giriş alanları:**

- Temel Bilgiler › **Ad** (metin, zorunlu): trim, en az 2 karakter ('Ad en az 2 karakter olmalı')
- Temel Bilgiler › **Soyad** (metin, zorunlu): trim, en az 2 karakter
- Temel Bilgiler › **Doğum Tarihi** (tarih, zorunlu): Geçerli takvim günü; gelecekte olamaz (hata mesajları gönderimden sonra) — Takvim açılır penceresi: yıl/ay seçimi ve yazma yok; yeni kayıtta bugünün ayında açılır
- Temel Bilgiler › **Cinsiyet** (select): Kız / Erkek / Belirtilmemiş
- Temel Bilgiler › **Sınıf** (select): UUID; kapasite dolu/aşılmışsa uyarı (engellemez) — Seçenekte doluluk gösterilmez; uyarı '>=' ile tetiklenir ama 'aşıldı' der
- Temel Bilgiler › **Durum** (select, zorunlu): Aktif / İzinli / Mezun / Ayrıldı (varsayılan Aktif) — Yeni kayıtta Mezun/Ayrıldı da seçilebilir
- KVKK Onayları › **Fotoğraf çekimi ve paylaşımı için veli onayı (KVKK)** (checkbox): boolean (varsayılan false); ana Kaydet ile kaydedilir — Etiket kutunun üstünde; kaydedilmemiş değer fotoğraf yükleme düğmesini açar
- KVKK Onayları › **Özel eğitim ihtiyacı var** (switch): boolean; sağlık rızası gerekir (sunucu kapısı riza_yok) — Create'te kilitli
- KVKK Onayları (edit) › **Sağlık verisi rızası** (checkbox): set_consent RPC'si ANINDA çağrılır (ana Kaydet'i beklemez) — Create'te kutu yok, düz metin
- KVKK Onayları (edit) › **Fotoğraf** (dosya): PNG/JPEG/WebP; en fazla 2 MB; foto rızası şart — Create'te 'kayıt oluşturulduktan sonra eklenebilir'
- Sağlık Bilgileri › **Kan Grubu** (select): A+, A-, B+, B-, AB+, AB-, 0+, 0- — Rıza yoksa devre dışı
- Sağlık Bilgileri › **Alerjiler** (checkbox): 8 sabit seçenek (Kuruyemiş/Fıstık, Gluten/Çölyak, Süt/Laktoz, Yumurta, Kakao/Çikolata, Çilek/Meyve, Bal, Deniz Ürünleri) — Etiketi saran label ile (ad var); 20 px kutu
- Sağlık Bilgileri › **Kronik Hastalıklar** (checkbox): 6 sabit seçenek (Astım, Diyabet/Şeker, Epilepsi/Sara, Kalp Rahatsızlığı, Favizm/G6PD, Özel Öğrenme/Gelişim)
- Sağlık Bilgileri › **Alerji Notu / Beslenme Notu / İlaç Notu / Acil Durum Notu / Özel Durum** (textarea): trim, en fazla 2000 karakter — Beş ayrı serbest metin; sayaç yok
- Veliler › **Ad Soyad** (metin, zorunlu): en az 3 karakter
- Veliler › **Telefon** (telefon, zorunlu): rakam dışı atılınca en az 10 hane; aynı telefon iki satırda olamaz; sunucu mevcut veliyle eşleştirir — Biçim ipucu ve maske yok
- Veliler › **E-posta** (e-posta): geçerli e-posta ya da boş — Portal daveti için gerekli olduğu forma yazılmamış (detayda 'Davet için e-posta gerekli')
- Veliler › **Yakınlık** (select, zorunlu): Anne/Baba/Anneanne/Babaanne/Dede-Büyükbaba/Vasi/Diğer (varsayılan Anne) — Vasi seçilince Mahkeme Kararı alt kümesi açılır
- Veliler › **Adres** (metin): en fazla 300
- Veliler › **Acil Durum Sırası** (sayı): pozitif tam sayı — Anlamı (1 = ilk aranacak) açıklanmıyor
- Veliler › **Not** (textarea): en fazla 500 — Altında: 'Bu not, çocuğun portal erişimi olan tüm velileri tarafından görülebilir.'
- Veliler (vasi) › **Mahkeme Kararı Tarihi / No / Mahkeme Adı** (özel, zorunlu): Vasi satırında üçü de zorunlu; no ≤ 60, ad ≤ 120 — Tarih alanı aynı ay-ay gezen DatePicker
- Veliler › **Birincil Veli** (radio, zorunlu): Tam olarak bir birincil ('Tam olarak bir birincil veli seçilmeli') — Radyo etiketi satır içinde, diğer onay kutularının etiketi üstte
- Veliler › **Teslim Alabilir / Acil Durum Kişisi / Yasal Temsilci / Bildirim Alır** (checkbox): Varsayılan false/false/false/true; en az bir yasal temsilci zorunlu ('En az bir veli yasal temsilci olarak işaretlenmeli') — Yasal Temsilci varsayılanı kapalı: ilk deneme genellikle hata verir

**Dört durum:** yükleniyor — Create modunda sayfa düzeyi yükleme yok (statik varsayılanlar). Sınıf listesi arka planda yüklenir; yüklenirken Sınıf seçeneği boş açılır, form engellenmez.; boş — Uygulanmaz. Okulda sınıf yoksa Sınıf seçici boş açılır, ipucu ('Önce sınıf ekleyin') yok.; hata — Sayfa düzeyi hata yok; sınıf sorgusu hatası sessiz. Kayıt hatası toast: 'Paketinizin öğrenci limitine ulaştınız...', 'Girilen bilgileri kontrol edin.', 'Aktif bir aboneliğiniz yok...' vb. Veli kuralları ihlali formun en altında (Veliler kartı sonunda) kırmızı metin.; yetkisiz — UnauthorizedState 'Bu sayfayı görme yetkiniz yok' + 'Öğrencileri yalnızca okulun kurucusu, yöneticisi ya da öğretmeni görüntüleyebilir.' (öğretmen için çelişkili: öğretmen görüntüleyebiliyor ama ekleyemiyor).

**Bulgular:**

- [yüksek · metin] Sağlık Bilgileri kartı 'Sağlık bilgilerini düzenlemek için önce yukarıdaki rıza kutusunu işaretleyin.' diyor; oysa create modunda yukarıda sağlık rızası kutusu YOK (yalnız 'rıza veriyorum' düz metni ve 'kayıt oluşturulduktan sonra alınabilir' notu). Kullanıcı olmayan bir kutuyu arar; üstüne 1280'de ≈ 1.080 px'lik (375'te ≈ 1.300 px) tamamen devre dışı bir kart ve devre dışı 'Sağlık Bilgilerini Kaydet' düğmesi sayfanın ortasında duruyor. 'Rıza veriyorum' cümlesi de onay kutusuz, sanki verilmiş gibi okunuyor. — kanıt: apps/web/src/features/children/components/health-card.tsx (HealthConsentCheckbox childId===null dalı; HealthCardForm !rizaVar uyarısı); apps/web/src/features/health/messages.ts (riza.kapaliAciklama, riza.etiket, riza.olusturulduktanSonra); tarama-acik/yonetici/children_new-1280.jpeg — öneri: Create modunda Sağlık kartını hiç gösterme; yerine 'Kayıttan sonra sağlık bilgisi, fotoğraf ve sağlık rızası eklenecek' tek satırlık bilgi notu koy. Rıza metni onay kutusuz 'rıza veriyorum' demesin.
- [yüksek · ux] Doğum tarihi için kullanılan DatePicker yalnızca ay ay ileri-geri düğmeleri sunuyor: yıl/ay açılır listesi yok, tarih yazılamıyor, yeni kayıtta bugünün ayında açılıyor. 3-6 yaş arası bir çocuğun doğum tarihine ulaşmak onlarca ay tıklaması demek. Gelecek günler seçilebiliyor (disableFuture verilmemiş) ve hata ancak gönderimden sonra 'Doğum tarihi gelecekte olamaz' diye çıkıyor. Aynı seçici mahkeme kararı tarihi ve ilk vade tarihinde de kullanılıyor. — kanıt: apps/web/src/components/ui/date-picker.tsx (DayPicker: defaultMonth={value}, captionLayout/başlangıç-bitiş yılı yok, yazılabilir girdi yok); apps/web/src/features/children/components/child-form.tsx (birthDate FormField, disableFuture yok); apps/web/src/features/children/components/guardians-form.tsx (courtDecisionDate) — öneri: react-day-picker captionLayout='dropdown' (yeni bağımlılık gerekmez) + doğum tarihi için başlangıç bugünden 8 yıl geri, disableFuture; yanında gg.aa.yyyy yazılabilir giriş ve 'Yaş: 3 yıl 4 ay' geri bildirimi.
- [yüksek · ux] Tek veli için 'Yasal Temsilci' varsayılanı kapalı; kullanıcı bunu bilmezse ilk Kaydet denemesi 'En az bir veli yasal temsilci olarak işaretlenmeli' hatasıyla döner ve hata mesajı sayfanın en altında, Veliler kartının sonunda çıkar (ekran kaydırılmış olabilir). 'Yasal temsilci' terimi okul personeline yabancı; açıklaması yok. Kod, bunun bilinçli bir hukuki karar olduğunu söylüyor, ama varsayılanı akıllı seçmek bu kararı bozmaz. — kanıt: apps/web/src/routes/children/form.tsx (create defaultValues: isLegalRepresentative:false); packages/shared/src/children.ts (childFormSchema superRefine: yasal temsilci); apps/web/src/features/children/components/child-form.tsx (guardiansError paragrafı); apps/web/src/features/children/components/guardians-form.tsx (bosVeli) — öneri: Yakınlık anne/baba iken ve satır birincilken Yasal Temsilci açık gelsin (vasi seçilince kapanır); terimin altına 'Velayet sahibi kişi' açıklaması; hata anında ilgili satıra kaydır ve satırı vurgula.
- [orta · ux] Form tek uzun akış (1280'de 2.722 px, 375'te 3.678 px), dört kart ve tek bir 'Kaydet' düğmesi en altta sol hizalı; yapışkan eylem çubuğu, 'İptal', bölüm bağlantıları ve kaydedilmemiş değişiklik uyarısı yok (ayar formları ve sihirbazlarda 13 dosya KaydedilmemisUyari kullanıyor). Yarım girilmiş uzun bir kayıt yanlışlıkla sayfadan çıkışta sessizce kaybolur. — kanıt: apps/web/src/features/children/components/child-form.tsx (form sonunda <Button type='submit' className='self-start'>); apps/web/src/features/settings/components/kaydedilmemis-uyari.tsx (ChildForm'da kullanılmıyor); tarama-acik/yonetici/children_new-1280.jpeg — öneri: Kısa çok adımlı akış ya da yapışkan alt çubuk (İptal · Kaydet) + bölüm bağlantı şeridi (Öğrenci · Veliler); KaydedilmemisUyari bağla.
- [orta · gorsel] FormField etiketi her zaman kontrolün ÜSTÜNE koyuyor; onay kutusu ve anahtar satırlarında etiket üstte, 20 px kutu altta kalıyor ('Fotoğraf çekimi ve paylaşımı için veli onayı (KVKK)' üstte, kutu bir satır aşağıda). Veli satırında 'Birincil Veli' radyosu etiketi yanında, dört onay kutusunun etiketi üstte ve 'Kaldır' ghost düğmesi düz kalın metin gibi görünüyor: tek satırda üç farklı etiket düzeni. — kanıt: apps/web/src/components/ui/form-field.tsx (Label htmlFor üstte, children altta); apps/web/src/features/children/components/guardians-form.tsx (RadioGroupItem + FormField'lar); kırpma kayıtları new-kvkk.jpg ve new-veli.jpg (tarama-acik/yonetici/children_new-1280.jpeg) — öneri: Satır içi 'CheckboxAlani/AnahtarAlani' kalıbı (kontrol solda, etiket sağda, açıklama altta); veli izinleri için etiketli anahtar listesi; 'Kaldır' için çöp ikonu + danger hover ve dolu satırda onay.
- [orta · bilgi-mimarisi] 'KVKK Onayları' kartı bir torba: fotoğraf onayı (onay), özel eğitim anahtarı (onay değil, öğrenci özelliği), sağlık rızası ve fotoğraf yükleme (dosya alanı) aynı kartta. Kullanıcı 'KVKK' başlığı altında ne olduğunu kestiremiyor; özel eğitim bayrağı Temel Bilgiler'e, fotoğraf kimlik alanına ait. — kanıt: apps/web/src/features/children/components/child-form.tsx (KVKK Onayları kartı içeriği); tarama-acik/yonetici/children_new-1280.jpeg — öneri: Kartı 'Rızalar' (foto + sağlık) olarak daralt; 'Özel eğitim' Temel Bilgiler'e, 'Fotoğraf' bir kimlik bloğuna taşı.
- [orta · erisilebilirlik] Kontrol kenarlıkları natural-border (#DCEAE0) beyaz üstünde 1.24:1 (WCAG 1.4.11 eşiği 3:1); 20x20 px onay kutuları ince ve soluk, dokunma hedefi 24 px altı. Koyu temada devre dışı alanlar (alerji onay kutuları, metin alanları) kartın zeminiyle karışıyor ve devre dışı 'Sağlık Bilgilerini Kaydet' düğmesi etkin gibi yeşil görünüyor. Araç ölçümü /children/new için 6 'adsız' onay kutusu işaretledi; kodda Label htmlFor/sarmalayıcı label bağlı olduğundan gerçek erişilebilir ad ekran okuyucuyla doğrulanmalı. — kanıt: apps/web/src/components/ui/checkbox.tsx (size-5, border-natural-border); apps/web/src/components/ui/input.tsx; tarama-koyu/yonetici/children_new-1280.jpeg (kırpma new-saglik-koyu.jpg, new-saglik-kaydet-koyu.jpg); tarama-koyu/metrics.json (yonetici /children/new noName: 6) — öneri: Form kontrollerinde G101'deki natural-border-strong'a geç (düğmeler gibi); onay kutusu görsel 20 px kalırken dokunma alanı 44 px; devre dışı durum için opacity-50 yerine desenli/yazısız ayrı ton.
- [orta · ux] Veli bloğu: kardeş kaydı için en sık senaryo olan 'mevcut veliyi seç' yok; sistem aynı telefonu sessizce mevcut veliyle birleştiriyor ve bunu yalnız en alttaki dipnot söylüyor. 'Acil Durum Sırası' ipucusuz, e-postanın portal daveti için gerekli olduğu yazmıyor, tek veli satırı bile 'Kaldır' ile silinebiliyor ve bunun hatası form sonunda çıkıyor. — kanıt: apps/web/src/features/children/components/guardians-form.tsx; apps/web/src/features/children/messages.ts (veliler.tekillestirmeBilgisi, veliKaldir); kırpma new-veli.jpg — öneri: 'Kayıtlı veli ara' (ad/telefon) birleşik kutusu; telefon eşleşince 'Bu numara Ayşe Yılmaz adına kayıtlı (1 öğrencisi var) — bu veliyi kullan' önerisi; e-posta altında 'Portal daveti için gerekir'; tek satırda Kaldır gizli.
- [orta · metin] Öğretmen /children/new adresine gelirse 'Bu sayfayı görme yetkiniz yok — Öğrencileri yalnızca okulun kurucusu, yöneticisi ya da öğretmeni görüntüleyebilir.' görür: öğretmenin kendisi sayılan bir rolle yetkisiz denmesi çelişkili. İleti liste görüntüleme yetkisini anlatıyor, ekleme yetkisini değil. — kanıt: apps/web/src/routes/children/form.tsx (yetkisiz dalı CHILDREN_METIN.yetkisiz kullanıyor); apps/web/src/features/children/messages.ts (yetkisiz.aciklama); karşı örnek iceAktar.yetkisiz — öneri: Ekleme/düzenleme için ayrı yetkisiz metni: 'Öğrenci kaydı yalnızca okulun kurucusu ve yöneticisi tarafından eklenebilir.' (iceAktar.yetkisiz emsali).
- [düşük · tutarlilik] Sınıf seçeneklerinde doluluk görünmüyor; kapasite uyarısı sınıf TAM dolduğunda ('>=') 'Kapasite aşıldı — yine de ekleyebilirsiniz.' diyor, oysa /classes'taki 'Kapasite aşıldı' rozeti yalnız sayı kapasiteyi AŞINCA ('>') çıkıyor. 'Durum' alanı yeni kayıtta Mezun ve Ayrıldı seçeneklerini de sunuyor. — kanıt: apps/web/src/features/children/components/child-form.tsx (kapasiteDolu: childCount >= capacity); apps/web/src/features/classes/messages.ts (isKapasiteAsimi: >); apps/web/src/features/children/messages.ts (form.kapasiteUyarisi) — öneri: Seçenek etiketi 'Lale · 8/20' ve dolu sınıf işaretli; uyarı metni 'Sınıf dolu (20/20)'; yeni kayıtta durum seçicisini gizle ya da yalnız Aktif/İzinli sun.

**Yeniden düzenleme fırsatları:**

- İki aşamalı kayıt: (1) 'Öğrenci' (ad, soyad, doğum tarihi + yaşı, cinsiyet, sınıf önerisi) ve 'Veliler' tek sayfada iki sütunlu özet kart; (2) kayıt sonrası detayda 'Tamamlanacaklar' kontrol listesi (fotoğraf rızası, sağlık bilgisi + rıza, evraklar) — create formundaki devre dışı kartlar kalkar, form ≈ 1.200 px'e iner.
- Yapışkan alt eylem çubuğu: İptal · Kaydet (yeni ui bileşeni: SabitEylemCubugu; design-guard + /dev/showcase gerekir). Hata olunca üstte 'Düzeltilecek 2 alan' özeti ve alanlara bağlantı.
- Doğum tarihi: yazılabilir gg.aa.yyyy + yıl/ay açılır listeli takvim; altında 'Yaş: 3 yıl 4 ay' ve yaşa uyan sınıf önerisi (packages/shared yas-grubu.ts ayrıştırıcısı ile; sınıf yaş grubu '3-4 yaş' biçimindeyse öneri üretilir).
- Veli kartı: yakınlık için segment seçici (Anne / Baba / Diğer ▾), yetkiler etiketli anahtar satırları (Teslim alabilir · Acil durumda aranır · Yasal temsilci · Bildirim alır) ve ilk veli için akıllı varsayılanlar; 'Kayıtlı veli ara' birleşik kutusu; ikinci veli için daraltılmış 'Veli ekle' kartı.
- Sınıf seçicide doluluk ve yaş grubu: 'Lale · 5-6 yaş · 8/20'; dolu sınıf için turuncu etiket ve bilgi notu (engellemez).
- Kural notu: Yeni ui bileşenleri (CheckboxAlani, SabitEylemCubugu, birleşik kutu) components/ui altında Radix + cva + forwardRef kuralıyla yazılır; birleşik kutu için yeni npm bağımlılığı (cmdk) gerekçe ister — Popover + Input ile bağımlılıksız kurulabilir.

**Görüntü notları:** Açık 1280/768/375 ve koyu 1280 görüntülerine bakıldı; koyu 375 yalnız metrikle (sayfa ≈ 3.678 px, yatay taşma 0). 1280'de içerik 1024 px sütununda dört beyaz kart; kartlar ferah ama form tek sütunda akıyor, Sağlık kartı tamamen soluk ve ≈ 1.080 px (sayfanın %40'ı). KVKK kartında rıza cümlesi gövde boyutunda (15 px) ve 12 px kalın etiketlerden daha baskın — tipografik hiyerarşi ters. Veli kartında etiketler/kutular hizasız; 375'te dört onay kutusu dağınık iki satıra sarıyor. Koyu temada devre dışı alanlar neredeyse görünmez, devre dışı 'Sağlık Bilgilerini Kaydet' yeşil ve etkin görünüyor. Korunacaklar: sade Türkçe alan adları, zorunlu alan yıldızı + ekran okuyucu metni, KVKK metnini okuma bağlantısı, vasi için mahkeme kararı alt kümesi ve kayıt sonrası belge adımı, tekilleştirme bilgisi.

### /children/:id/edit — Öğrenciyi Düzenle

**Roller:** Kurucu/Yönetici (child.create) — tam, Öğretmen — sayfa içi UnauthorizedState, Muhasebe — '/' yönlendirmesi; Veli — /portal/parent yönlendirmesi · **Amaç:** Mevcut öğrencinin künyesini, rızalarını, fotoğrafını, sağlık profilini ve velilerini güncellemek (aynı ChildForm, ön dolu).

**Dosyalar:** `apps/web/src/routes/children/form.tsx`, `apps/web/src/features/children/components/child-form.tsx`, `apps/web/src/features/children/components/guardians-form.tsx`, `apps/web/src/features/children/components/health-card.tsx`, `apps/web/src/features/children/components/photo-section.tsx`, `apps/web/src/features/children/components/vasi-belge-adimi-dialog.tsx`, `apps/web/src/features/children/api.ts`

**Başlık şeridi:** açıklama yok; eylemler: —

**Gezinme:** sekmeler — (yok); alt gezinme: Detaydaki 'Düzenle' düğmesiyle gelinir; geri/İptal yok; başarıda toast + /children/:id.

**Bölümler (sırayla):**

1. Temel Bilgiler · KVKK Onayları · Sağlık Bilgileri · Veliler (create ile aynı dört kart, ön dolu)
2. KVKK kartında edit'e özgü: 'Sağlık verisi rızası' onay kutusu (anında kaydeder), Fotoğraf bölümü (Avatar lg, 'Fotoğraf Yükle', 'Fotoğrafı Kaldır')
3. Sağlık Bilgileri kartı etkin (rıza varsa): kendi formu, kendi 'Sağlık Bilgilerini Kaydet' düğmesi, kalıcı hata bandı
4. Veliler kartı: mevcut veliler ön dolu (guardianId korunur, vasi mahkeme alanları dolu)
5. Kaydet (ana) ve kayıt sonrası VasiBelgeAdimiDialog (belgesiz vasi varsa)

**Eylemler:**

- **Sağlık verisi (...) rızası onay kutusu** (checkbox; KVKK Onayları kartı): set_consent (health_data) RPC'sini ANINDA çağırır, toast verir — koşul: Edit; yükleme/mutasyonda kilitli
- **Fotoğraf Yükle** (secondary (FileTrigger); Fotoğraf bölümü): Storage'a yükler + set-photo EF çağrısı — koşul: Formdaki (kaydedilmemiş) foto rızası işaretliyse etkin
- **Fotoğrafı Kaldır** (ghost; Fotoğraf bölümü): set-photo(null) — koşul: photoUrl doluysa (rızadan bağımsız)
- **Sağlık Bilgilerini Kaydet** (primary; Sağlık kartı sonu): save_health_profile (ana Kaydet'ten bağımsız); hata bandı — koşul: Sağlık rızası varsa
- **Kaydet** (primary; Form sonu): Çocuk + veliler upsert; detaya yönlendirir (sağlık kartındaki düzenlemeleri KAYDETMEZ)
- **Belgeyi Yükle / Görüntüle / Sil** (secondary / ghost (sm); Vasi belge adımı): Mahkeme kararı belgesi yönetimi — koşul: Belgesiz vasi satırı

**Veri giriş alanları:**

- ChildForm (edit) › **Create ile aynı alanlar (Ad, Soyad, Doğum Tarihi, Cinsiyet, Sınıf, Durum, foto onayı, özel eğitim, veliler)** (özel, zorunlu): childFormSchema (children.ts); mevcut vasi satırında mahkeme alanları ön dolu gelmezse gönderim engellenirdi — prefill yapılıyor — specialEducation her kayıtta gönderilir; ön yükleme zorunlu (aksi halde bayrak sessizce false olur)
- Sağlık kartı (edit) › **Kan grubu, alerjiler, hastalıklar, 5 not alanı** (özel): saglikProfiliSchema; her alan en fazla 2000 — Ana formdan AYRI RHF formu

**Dört durum:** yükleniyor — 3 tam genişlik iskelet çubuğu (başlık 'Öğrenciyi Düzenle'); sağlık kartı kendi iskeleti (3 blok).; boş — Uygulanmaz; kayıt yoksa sorgu hata verir (single).; hata — EmptyState 'Öğrenciler yüklenemedi' / 'Bağlantınızı kontrol edip tekrar deneyin.' + Tekrar dene — silinmiş ya da erişilemeyen kayıtta da aynı bağlantı mesajı. Sağlık kartı için ayrı hata EmptyState'i.; yetkisiz — UnauthorizedState (create ile aynı metin).

**Bulgular:**

- [yüksek · ux] Sağlık Bilgileri kartı ana formdan bağımsız kendi RHF formu ve kendi 'Sağlık Bilgilerini Kaydet' düğmesiyle çalışıyor. Kullanıcı alerji işaretleyip sayfanın altındaki ana 'Kaydet'e basarsa çocuk ve veliler kaydedilir, sayfa detaya yönlenir ve sağlık düzenlemeleri sessizce kaybolur; kirli-form uyarısı da yok. Kayıp, çocuğun güvenliğiyle ilgili bilgi olabilir. — kanıt: apps/web/src/features/children/components/health-card.tsx (HealthCardForm kendi useForm + kendi Button; onKeyDown 'Enter dış ChildForm'u değil sağlık kartını kaydeder' yorumu); apps/web/src/features/children/components/child-form.tsx (ana submit sağlık verisini taşımıyor); apps/web/src/routes/children/form.tsx (onSuccess navigate) — öneri: Sağlık verisini ayrı bir sekmeye/sayfaya al (kendi Kaydet'i net olsun) ya da ana Kaydet'i her iki formu da kaydedecek şekilde birleştir; en azından kirli sağlık formunda KaydedilmemisUyari ve ana Kaydet'te uyarı göster.
- [orta · ux] Aynı sayfada üç farklı kaydetme anı var: sağlık rızası onay kutusu ANINDA kaydediyor (toast), fotoğraf rızası ve özel eğitim anahtarı ana 'Kaydet'te, sağlık alanları kendi düğmesinde. Kullanıcı hangi değişikliğin kalıcı olduğunu kestiremiyor. — kanıt: apps/web/src/features/children/components/health-card.tsx (HealthConsentCheckbox mutation); apps/web/src/features/children/components/child-form.tsx (photoConsent/specialEducation form alanı) — öneri: Rıza değişikliklerini de ana Kaydet'e bağla ya da tüm kartlara 'Kaydedildi/Değişti' durum etiketi koy; tek kaydetme modeli seç.
- [orta · islev] Edit modunda 'Fotoğraf Yükle' düğmesi, formdaki KAYDEDİLMEMİŞ foto onayı işaretlenir işaretlenmez açılıyor; sunucu ise veritabanındaki onayı arıyor (set_child_photo kvkk_onayi_yok). Sonuç: dosya özel kovaya yüklenir, bağlama başarısız olur ve 'veli onayı olmadan yüklenemez' hatası çıkar — kutu işaretli olduğu halde. (Koddan çıkarım; canlı doğrulanmadı.) — kanıt: apps/web/src/features/children/components/child-form.tsx (PhotoSection photoConsent={photoConsent ?? false} form değeri); apps/web/src/features/children/components/photo-section.tsx (disabled={!photoConsent}); apps/web/src/features/children/api.ts (uploadChildPhoto: storage upload sonra setChildPhoto); supabase/migrations/20260730100000_children.sql (kvkk_onayi_yok) — öneri: Yükleme yalnız kaydedilmiş rızada etkinleşsin ('Önce Kaydet' notu) ya da rıza tikinde otomatik ara kayıt.
- [orta · ux] Başlık 'Öğrenciyi Düzenle' kaydın kime ait olduğunu söylemiyor (avatar ve ad yok), geri/iptal bağlantısı yok; uzun formda kullanıcı hangi öğrenciyi düzenlediğini unutabilir. Kayıt bulunamayınca ya da erişilemeyince (silinmiş, öğretmenin sınıfı dışında) 'Bağlantınızı kontrol edip tekrar deneyin' mesajı çıkıyor ve 'Tekrar dene' anlamsız. — kanıt: apps/web/src/routes/children/form.tsx (title yalnız baslikDuzenle; detailQuery.isError dalı CHILDREN_METIN.hata); apps/web/src/features/children/api.ts (fetchChildDetail .single()) — öneri: Başlık 'İpek Güneş — Düzenle' + avatar + '← Öğrenci' bağlantısı; erişilemeyen kayıt için 'Bu öğrenci bulunamadı ya da erişiminiz yok' ve listeye dön eylemi.

**Yeniden düzenleme fırsatları:**

- Edit'i detay sayfasının içinde bölüm bölüm satır içi düzenleme yap (Künye, Veliler, Sağlık, Rızalar: her kartın kendi 'Düzenle > Kaydet / Vazgeç' çifti); 'tüm sayfayı kaydet' belirsizliği kalkar, ayrı Sağlık kaydı sorunu çözülür.
- Rızalar kartında durum + tarih + kim aldı bilgisi ve 'Rıza ver / geri çek' eylemleri (detaydaki foto çıkmazı da burada çözülür).
- Kural notu: satır içi düzenleme için yeni bileşen gerekmez, Card + mevcut FormField yeterli; Kaydedilmemiş değişiklik uyarısı kart bazında KaydedilmemisUyari ile.

**Görüntü notları:** Bu rota için görüntü yok (slug children_id_edit taramada üretilmemiş); form /children/new ile AYNI bileşenden geldiğinden oradaki 1280/375/koyu görüntüler geçerli, edit'e özgü kısımlar (rıza onay kutusu, fotoğraf bölümü, ön dolu veliler, sağlık kartı etkin hali) koddan değerlendirildi. Korunacaklar: vasi belge adımının atlanabilir ve belgesizse hiç gösterilmeyen akışı, specialEducation ön yükleme dikkati, rızanın geri alınabilirliği.

### /children/:id — Öğrencinin adı soyadı — H1 metni avatar baş harflerini ve durum rozetini de içerir (araç ölçümü: 'İGİpek GüneşAktif'); yükleniyor/hata/yetkisiz dallarında H1 'Öğrenciler'

**Roller:** Kurucu/Yönetici — tam (Resmî Yazı, Düzenle, Nakil et, Arşivle, Aidat sekmesi [fees özelliği açıksa], Kişiler yönetimi, vasi belgeleri, Portala Davet Et, Devamsızlık Uyarıları), Öğretmen — salt okunur; RLS kendi sınıfı; yalnız 'Resmî Yazı' düğmesi; Fotoğraf kartı yok; Evraklar sekmesinde Görüntüle/Formu hazırla (Sözleşme hariç), Muhasebe — '/' yönlendirmesi (sayfa içi yedek UnauthorizedState), Veli — /portal/parent yönlendirmesi · **Amaç:** Tek öğrencinin künyesini, velilerini ve kişilerini, sağlık özetini, devam ve günlük rapor geçmişini, aidat durumunu ve evrak/kayıt formlarını tek yerde görmek ve yönetmek.

**Dosyalar:** `apps/web/src/routes/children/detail.tsx`, `apps/web/src/features/children/components/photo-section.tsx`, `apps/web/src/features/children/components/kisiler-bolumu.tsx`, `apps/web/src/features/children/components/vasi-belge-widget.tsx`, `apps/web/src/features/documents/components/cocuk-evrak-karti.tsx`, `apps/web/src/features/documents/components/belge-karti.tsx`, `apps/web/src/features/documents/components/uretilen-belgeler.tsx`, `apps/web/src/features/fees/components/fee-adjustments-karti.tsx`, `apps/web/src/features/fees/components/fee-adjustment-dialog.tsx`, `apps/web/src/features/locations/components/nakil-dialog.tsx`, `apps/web/src/features/official-letter/components/resmi-yazi-modal.tsx`, `apps/web/src/features/registration-forms/components/kayit-formu-modal.tsx`, `apps/web/src/features/contacts/messages.ts`, `apps/web/src/features/health/messages.ts`, `apps/web/src/features/attendance/messages.ts`, `apps/web/src/components/ui/tabs.tsx`

**Başlık şeridi:** açıklama yok; eylemler: Resmî Yazı (secondary + FileText ikonu; parent/muhasebe dışındaki herkes) · Düzenle (secondary; child.create) · Nakil et (secondary; child.create; kampüs sayısından bağımsız görünür) · Öğrenciyi Arşivle (dangerSecondary; child.create)

**Gezinme:** sekmeler Genel · Veliler · Devam · Günlük Raporlar · Aidat (yalnız fees.manage + fees özelliği) · Evraklar · Notlar (Tabs (kart içi segment; sistem kuralı: sayfa düzeyi sekme SekmeCubugu)); alt gezinme: Geri/ekmek kırıntısı yok; üst çubuk etiketi 'Öğrenciler' dekoratif. ?sekme= yalnız İLK render'da okunur (geçerli: genel, veliler, devam, raporlar, evrak, notlar; aidat derin bağlantısı yok); sekme değişimi URL'e yazılmaz.

**Bölümler (sırayla):**

1. Başlık: Avatar(md) + Ad Soyad + durum Badge (hepsi H1 içinde) · 4 eylem
2. Sekme şeridi (Tabs, 7, yatay kaydırma, w-max)
3. Genel: 'N belge eksik' danger Badge (documents.manage ve eksik>0) · Künye kartı (Doğum Tarihi (yaş), Cinsiyet, Sınıf, Kayıt Tarihi, KVKK Onayı) · Fotoğraf kartı (yalnız child.create) · Sağlık Bilgileri kartı (salt okunur: Kan Grubu, Alerjiler [sky pill], Alerji Notu, Kronik Hastalıklar [amber pill], Beslenme/İlaç/Acil Durum Notu; boşlar '—')
4. Veliler: veli kartları (ad, yakınlık, pill'ler Birincil Veli/Teslim Alabilir/Acil Durum Kişisi/Yasal Temsilci, telefon/e-posta/adres/not, 'Bildirim almıyor', 'Acil durum sırası: N', vasi için Mahkeme kararı bloğu + belge widget'ı, owner/admin için Portala Davet Et ya da durum rozeti) + Kişiler bölümü (Onaylı / Bekleyen Talepler / Reddedilen Talepler)
5. Devam: son 30 gün özet cümlesi + tablo (Tarih, Durum, Geliş Saati, Not) + 'Devamsızlık Uyarıları' kartı (attendance.alerts: toplam devamsız gün, Uyarı geçmişi)
6. Günlük Raporlar: son 30 gün kart listesi (ruh hali emojisi, tarih, Taslak/Yayınlandı) → /reports/:childId/:date
7. Aidat: İndirim / Ek Kalem kartı (Ekle, satır Düzenle/Sil) · Açık Faturalar (VeriTablosu) · Son Tahsilatlar (ham tablo + Makbuz PDF)
8. Evraklar: 'Evrak Dosyası Tamam' mührü (eksiksizse) · ilerleme çubuğu + 'N / M belge tamam' · belge kartı ızgarası (1/2/4 sütun: kısa etiket pill, durum Badge, son tarih/teslim, Görüntüle, Formu hazırla) · Üretilen Belgeler listesi (İndir)
9. Notlar: yalnız sağlık profilindeki 'Özel Durum' metni ya da boş durum
10. Diyaloglar: Arşivle onayı · Nakil et · Resmî Yazı Hazırla · Kayıt formu modalı · Kişi Ekle/Düzenle/Reddet · İndirim/Ek Kalem

**Eylemler:**

- **Resmî Yazı** (secondary + ikon; Başlık şeridi): Resmî Yazı Hazırla modalı (Öğrenci Kayıt / Sağlık Bilgi / Aidat Makbuzu / KVKK Açık Rıza; amaç + YZ metni + önizleme; Yazdır, Kopyala) — koşul: parent/accounting dışı tüm roller
- **Düzenle** (secondary; Başlık şeridi): /children/:id/edit — koşul: child.create
- **Nakil et** (secondary; Başlık şeridi): Hedef kampüs seç + 'Nakil et' (sınıf ve servis ataması sıfırlanır) — koşul: child.create; tek kampüslü okulda da görünür (diyalog 'Nakledilebilecek başka aktif kampüs yok' der)
- **Öğrenciyi Arşivle** (dangerSecondary; Başlık şeridi): ConfirmDialog (danger) 'Arşivle' / 'Vazgeç' → deleteChild, liste önbelleğini tazeler, /children'a döner — koşul: child.create
- **Sekmeler (7)** (sekme; Başlık altı): İçerik panelini değiştirir; sorgular sekme açılınca tetiklenir (Devam, Raporlar, Aidat) — koşul: Aidat: fees.manage + fees özelliği
- **Fotoğraf Yükle / Fotoğrafı Kaldır** (secondary (FileTrigger) / ghost; Genel > Fotoğraf kartı): Yükleme foto rızası ister; rıza yoksa düğme devre dışı ve kırmızı uyarı: 'Fotoğraf, veli onayı (KVKK) olmadan yüklenemez.' — koşul: child.create
- **Portala Davet Et** (secondary (sm); Veliler > veli kartı alt şerit): create_parent_invitation; bağlantıyı panoya kopyalar — koşul: member.invite; veli e-postası yoksa devre dışı + 'Davet için e-posta gerekli'; bağlıysa 'Portal ✓ bağlı', bekliyorsa 'Davet bekliyor' rozeti
- **Belgeyi Yükle / Değiştir / Görüntüle / Sil** (secondary / ghost (sm); Veliler > vasi mahkeme bölümü): Mahkeme kararı belgesi (PDF/JPEG/PNG/WebP ≤ 10 MB); sil için ConfirmDialog 'Sil' — koşul: child.create ve relation=vasi
- **Kişi Ekle** (primary (sm) + UserPlus; Kişiler kartı başlığı): KisiFormDialog: acil durum/teslim yetkili kişi ekler (doğrudan onaylı) — koşul: contacts.approve (owner/admin)
- **Düzenle / Kaldır (kişi)** (secondary (sm) / dangerSecondary (sm); Onaylı kişi satırı): Diyalog / ConfirmDialog; yalnız onaylı kayıtta — koşul: contacts.approve
- **Onayla / Reddet** (primary (sm) / dangerSecondary (sm); Bekleyen talep satırı): resolve_child_contact; Reddet 'Red Notu' zorunlu diyalog açar (İptal / Reddet) — koşul: contacts.approve
- **Ekle (indirim / ek kalem)** (primary (sm); Aidat > İndirim / Ek Kalem kartı başlığı): FeeAdjustmentDialog (tür, ad, hesap, değer, yıl, aktif, not) — koşul: fees.manage
- **Düzenle / Sil (tanım)** (ghost (sm); Aidat > tanım satırı): Diyalog / ConfirmDialog 'Sil' — koşul: fees.manage
- **Makbuz PDF** (ghost (sm); Aidat > Son Tahsilatlar satırı): document-pdf EF ile makbuz üretir (aynı tahsilat için varsa mevcut belgeyi açar) ve yeni sekmede açar — koşul: fees.manage
- **Görüntüle** (ghost (md); Evraklar > belge kartı): Yüklü belgeyi imzalı bağlantıyla açar — koşul: dosya var + documents.manage
- **Formu hazırla** (secondary (md); Evraklar > belge kartı (EK-1, ÖBF, Sözleşme)): Kayıt formu modalını ilgili sekmeyle açar — koşul: documents.manage; Sözleşme yalnız org.admin
- **İndir** (ghost (sm); Evraklar > Üretilen Belgeler satırı): Üretilmiş PDF'yi imzalı bağlantıyla açar

**Veri giriş alanları:**

- Fotoğraf yükleme › **Dosya** (dosya): PNG/JPEG/WebP, en fazla 2 MB; foto rızası — Hata iletileri toast
- Vasi belgesi › **Mahkeme kararı dosyası** (dosya): PDF/JPEG/PNG/WebP, en fazla 10 MB; seçimde istemci denetimi
- Kişi Ekle / Düzenle › **Ad Soyad** (metin, zorunlu): 1-120 karakter
- Kişi Ekle / Düzenle › **Yakınlık** (metin, zorunlu): 1-60 karakter, SERBEST metin — Veli formunda yakınlık seçmeli liste
- Kişi Ekle / Düzenle › **Telefon** (telefon, zorunlu): regex ^\+?[0-9 ]{10,17}$ ('Geçerli bir telefon girin') — Veli telefonu kuralından (rakam dışı atılır, ≥10 hane) farklı: tire/parantezli numara reddedilir
- Kişi Ekle / Düzenle › **Teslim Alabilir** (checkbox): boolean — Etiket kutunun üstünde
- Kişi talebini reddet › **Red Notu** (textarea, zorunlu): boşken 'Reddet' devre dışı; not veliye gösterilir
- İndirim / Ek Kalem › **Tür** (select, zorunlu): İndirim / Ek Kalem
- İndirim / Ek Kalem › **Ad** (metin, zorunlu): 1-80 karakter
- İndirim / Ek Kalem › **Hesap** (select, zorunlu): Yüzde / Tutar; Ek Kalem yalnız Tutar (kilitli)
- İndirim / Ek Kalem › **Değer** (sayı, zorunlu): > 0, ≤ 1.000.000; yüzde ≤ 100
- İndirim / Ek Kalem › **Eğitim Yılı** (select, zorunlu): Her yıl / cari yıl — Sınıf formunda aynı alan SERBEST metin
- İndirim / Ek Kalem › **Aktif / Not** (switch / textarea): Not en fazla 200
- Nakil et › **Hedef kampüs** (select, zorunlu): Aktif ve mevcut kampüsten farklı
- Resmî Yazı Hazırla › **Belge Türü** (özel, zorunlu): 4 seçenekten biri (aria-pressed düğme ızgarası) — Radyo semantiği yerine toggle düğme
- Resmî Yazı Hazırla › **Yazının Amacı / Açıklama Metni** (metin / textarea): Amaç en fazla 200; YZ üret amaç ister (günlük kota)

**Listeler:**

- **Veli kartları** — sütunlar: Ad + yakınlık, Kimlik pill'leri, Telefon, E-posta, Adres, Not; süzgeçler: —; sıralama: RPC/ilişki sırası; sayfalama: Yok; kart dönüşümü: Zaten kart; satır eylemleri: Portala Davet Et, Vasi belge eylemleri
- **Kişiler (Onaylı / Bekleyen Talepler / Reddedilen Talepler)** — sütunlar: Ad + Yakınlık pill + Teslim Alabilir/durum Badge, Telefon; süzgeçler: —; sıralama: created_at azalan; sayfalama: Yok; kart dönüşümü: Zaten satır kartı; satır eylemleri: Düzenle, Kaldır, Onayla, Reddet
- **Devam (son 30 gün)** — sütunlar: Tarih, Durum (Badge), Geliş Saati (yalnız geç), Not; süzgeçler: —; sıralama: tarih; sayfalama: Yok (30 gün); kart dönüşümü: YOK — ham tablo, overflow-x-auto; satır eylemleri: —
- **Devamsızlık uyarı geçmişi** — sütunlar: Durum Badge, Kanal, Tarih, Hata; süzgeçler: —; sıralama: tarih; sayfalama: Yok; kart dönüşümü: Zaten satır kartı; satır eylemleri: —
- **Günlük raporlar** — sütunlar: Ruh hali emojisi + tarih, Taslak/Yayınlandı Badge; süzgeçler: —; sıralama: tarih azalan; sayfalama: Yok (30 gün); kart dönüşümü: Zaten kart; satır eylemleri: Kartın tamamı → /reports/:childId/:date
- **İndirim / ek kalem tanımları** — sütunlar: Tür pill, Ad, Değer, Yıl, Pasif rozeti; süzgeçler: —; sıralama: RPC sırası; sayfalama: Yok; kart dönüşümü: Zaten satır kartı; satır eylemleri: Düzenle, Sil
- **Açık faturalar (VeriTablosu)** — sütunlar: Vade Tarihi, Tutar + kalemler, Kalan, Durum; süzgeçler: —; sıralama: api sırası; sayfalama: Yok; kart dönüşümü: <768 px VeriKarti; satır eylemleri: —
- **Son tahsilatlar** — sütunlar: Tarih, Tutar, Yöntem, Makbuz; süzgeçler: —; sıralama: son ödeme önce; sayfalama: Son N kayıt; kart dönüşümü: YOK — ham tablo; satır eylemleri: Makbuz PDF
- **Evrak belge kartları** — sütunlar: Kısa etiket pill, Durum Badge, Son tarih / teslim tarihi, Düzeltme notu; süzgeçler: —; sıralama: katalog sırası; sayfalama: Yok; kart dönüşümü: 1/2/4 sütunlu ızgara; satır eylemleri: Görüntüle, Formu hazırla
- **Üretilen belgeler** — sütunlar: Tür pill, Tarih, Üreten, Boyut; süzgeçler: —; sıralama: tarih; sayfalama: Yok; kart dönüşümü: Zaten satır kartı; satır eylemleri: İndir

**Dört durum:** yükleniyor — Sayfa: üç iskelet çubuğu (h-9 w-64, h-10 w-72, h-40) 'Öğrenciler' başlığı altında. Sekme içleri kendi iskeletleriyle (Devam, Raporlar, Aidat, Evraklar, Notlar, Sağlık kartı).; boş — Sekme bazlı: Devam 'Son 30 günde yoklama kaydı yok'; Günlük Raporlar 'Son 30 günde günlük rapor yok'; Aidat 'Açık fatura yok' / 'Tahsilat kaydı yok' / 'Henüz indirim/ek kalem tanımı yok'; Evraklar 'Evrak bilgisi bulunamadı'; Notlar 'Henüz not yok'; Kişiler 'Henüz kişi kaydı yok'; Üretilen Belgeler 'Henüz üretilen belge yok'. Sağlık kartı boşları 7 satır '—'.; hata — Sayfa: EmptyState 'Öğrenciler yüklenemedi' + Tekrar dene (silinmiş/erişilemeyen kayıtta da aynı bağlantı mesajı). Her sekmede kendi hata EmptyState'i.; yetkisiz — parent/accounting: UnauthorizedState (guard önce yönlendirir).

**Bulgular:**

- [yüksek · bilgi-mimarisi] Sağlık Bilgileri kartı veri yokken yedi satır '—' basıyor; 'Alerjiler: —' hem 'alerji girilmedi' hem 'alerji yok' anlamına gelebiliyor. Veli beyanı alınmamış bir çocukta öğretmenin bunu 'alerjisi yok' diye okuması yemek/etkinlik güvenliği riski taşır. Rıza durumu da kartta gösterilmiyor (yalnız 'KVKK Onayı: Onaylanmadı' foto rızasını anlatıyor). — kanıt: apps/web/src/routes/children/detail.tsx (Sağlık Bilgileri kartı: health?.bloodType ?? '—', alerji/hastalık '—' dalları); tarama-acik/yonetici/children_id-1280.jpeg — öneri: Üç ayrı durum: 'Sağlık bilgisi girilmedi (rıza: yok)' · 'Alerji yok (veli beyanı 12.09.2026)' · dolu rozetler. Boş alanlar gizlensin; başlıkta rıza durumu ve son güncelleme tarihi gösterilsin.
- [yüksek · ux] Başlıkta eşit ağırlıkta dört düğme: Resmî Yazı, Düzenle, Nakil et ve yıkıcı 'Öğrenciyi Arşivle' (kırmızı çerçeveli) yan yana. 375 px'te yıkıcı düğme kendi satırında en belirgin öğe oluyor. 'Nakil et' kampüs sayısına bakılmadan gösteriliyor; tek kampüslü okulda diyalog 'Nakledilebilecek başka aktif kampüs yok' deyip boş bir onay düğmesi sunuyor. — kanıt: apps/web/src/routes/children/detail.tsx (PageContainer actions); apps/web/src/features/locations/components/nakil-dialog.tsx (hedefYok); tarama-acik/yonetici/children_id-375.jpeg; tarama-acik/yonetici/children_id-1280.jpeg — öneri: Tek birincil 'Düzenle' + taşma menüsü (⋯): Resmî yazı, Kayıt formu hazırla, Nakil et (yalnız ≥2 aktif kampüs), Arşivle (danger, ConfirmDialog). Menü kalıbı için DropdownMenu zaten var.
- [yüksek · gorsel] Kimlik başlığı zayıf: küçük ve soluk avatar (açık temada neredeyse görünmez), ad, rozet. Yaş, sınıf, birincil veli telefonu, alerji/ilaç uyarısı, eksik evrak gibi 'bu çocuk kim, nelere dikkat etmeliyim' bilgileri ya hiç yok ya sekmelerin içinde. Genel sekmesi masaüstünde tek sütun, 1280'de sayfanın yarısı boş. — kanıt: tarama-acik/yonetici/children_id-1280.jpeg; tarama-koyu/yonetici/children_id-1280.jpeg; apps/web/src/routes/children/detail.tsx (PageContainer title) — öneri: Profil başlığı: büyük avatar, ad, yaş, sınıf pill'i, durum, kritik uyarı çipleri (alerji, ilaç, rıza), birincil veli hızlı iletişim (Ara/Göster) ve eksik evrak bağlantısı.
- [orta · erisilebilirlik] Sayfanın H1'i avatar yedeğini (baş harfler) ve durum rozetini de içeriyor: araç ölçümü H1 metnini 'İGİpek GüneşAktif' olarak okudu. Ekran okuyucu başlığı 'İ G İpek Güneş Aktif' diye okur; belge başlığı/ana hatlar kirli. — kanıt: apps/web/src/routes/children/detail.tsx (title = <span><Avatar/> ad <Badge/></span> PageHeader h1'in içine gider); tarama-koyu/metrics.json (yonetici /children/<id> h1s) — öneri: H1 yalnız ad soyad olsun; avatar ve rozet H1 dışında (aria-hidden avatar, rozet ayrı öğe).
- [orta · tutarlilik] Yedi sayfa düzeyi sekme kart içi 'Tabs' ile kurulmuş; sistem kuralı sayfa düzeyi sekme için SekmeCubugu (guardians, announcements, help, transport bunu kullanıyor), Kayıt formu modalı ise tersine SekmeCubugu kullanıyor. Seçili sekme URL'e yazılmıyor (yalnız ilk açılış okunuyor, aidat için derin bağlantı yok); yenileme/geri/paylaşma sekmeyi sıfırlıyor. 375 px'te şerit 'Aid...' diye kırpılıyor ve kaydırma ipucu (kenar solması/ok) yok; Tabs yorumu 'taşma göstergesi YOK' diyor. TabsList aria-label'ı 'Öğrenciler' (öğrenci bölümleri değil). — kanıt: apps/web/src/routes/children/detail.tsx (Tabs/TabsList aria-label, GECERLI_SEKMELER, useState(sekme)); apps/web/src/components/ui/tabs.tsx; apps/web/src/components/ui/sekme-cubugu.tsx; tarama-acik/yonetici/children_id-375.jpeg — öneri: SekmeCubugu'na geç (ikon + klavye + taşma solması hazır) ve sekmeyi ?sekme= ile iki yönlü senkronla; sayaçlar ekle (Veliler 2 · Evraklar 5 eksik).
- [orta · ux] Fotoğraf çıkmaz sokağı: foto rızası yoksa 'Fotoğraf Yükle' devre dışı ve kırmızı uyarı 'Fotoğraf, veli onayı (KVKK) olmadan yüklenemez.' çıkıyor; ama rıza vermek için bu sayfada hiçbir eylem yok. Kullanıcı Düzenle > onay kutusu > Kaydet > geri dön zincirini bilmek zorunda. Uyarı metni eylem değil yasak bildiriyor. — kanıt: apps/web/src/features/children/components/photo-section.tsx; apps/web/src/routes/children/detail.tsx (Fotoğraf kartı); tarama-acik/yonetici/children_id-1280.jpeg — öneri: Uyarının yanına 'Rıza al' eylemi (rıza diyaloğu: metni oku + onayla) ya da Düzenle'ye ?odak=riza bağlantısı.
- [orta · metin] Künye kartındaki 'KVKK Onayı: Onaylanmadı' yalnız FOTOĞRAF rızasını gösteriyor; sağlık verisi rızası ve özel eğitim durumu detayda hiç görünmüyor. Etiket iki rızadan birini genel 'KVKK onayı' diye adlandırıyor. — kanıt: apps/web/src/routes/children/detail.tsx (BilgiSatiri bilgi.kvkkOnayi → child.photoConsent); apps/web/src/features/children/messages.ts (detay.bilgi.kvkkOnayi, kvkkOnayVar/Yok) — öneri: 'Rızalar' satırları: Fotoğraf: var/yok (tarih) · Sağlık verisi: var/yok (tarih) · Özel eğitim: evet/hayır.
- [orta · tutarlilik] Devam ve Aidat > Son Tahsilatlar ham <table> (kart dönüşümü yok, yatay kaydırma) iken Açık Faturalar aynı sekmede VeriTablosu kullanıyor; /children listesi ve diğer ekranlar VeriTablosu kullanıyor. Mobilde bir tablo kart, bir tablo kaydırmalı ham tablo. — kanıt: apps/web/src/routes/children/detail.tsx (Devam: <table>; Son Tahsilatlar: <table>; Açık Faturalar: VeriTablosu) — öneri: Son Tahsilatlar'ı VeriTablosu/VeriKarti'na taşı; Devam'ı tabloya değil görsel şeride (aşağıda) çevir.
- [orta · bilgi-mimarisi] 'Notlar' sekmesi yalnız sağlık profilindeki 'Özel Durum' metnini gösteriyor; Genel'deki Sağlık kartında bu alan yok. Sekme adı beklenen serbest personel notlarını vaat ediyor, içerik sağlık verisi; gerçek personel notu hiçbir yerde yok. Boş durum metni ('Bu öğrenci için özel not girilmemiş') bu yüzden yanıltıcı. — kanıt: apps/web/src/routes/children/detail.tsx (Notlar TabsContent: health.specialCondition); apps/web/src/features/children/messages.ts (detay.notlarBos) — öneri: Özel Durum'u Sağlık kartına al, 'Notlar' sekmesini ya kaldır ya gerçek personel notu (kim, ne zaman) akışına dönüştür.
- [orta · bilgi-mimarisi] İki ayrı belge üretim girişi çakışan adlar taşıyor: başlıktaki 'Resmî Yazı' (Öğrenci Kayıt Formu, Sağlık Bilgi Formu, Aidat Makbuzu, KVKK Açık Rıza Formu) ile Evraklar sekmesindeki 'Formu hazırla' (EK-1, Öğrenci Bilgi Formu, Sözleşme). 'Öğrenci Kayıt Formu' ile 'Öğrenci Bilgi Formu' arasındaki fark kullanıcıya söylenmiyor; üretilen PDF'ler üçüncü bir yerde (Evraklar altı) listeleniyor. — kanıt: apps/web/src/features/official-letter/messages.ts (OFFICIAL_LETTER_METIN.modal.tur); apps/web/src/features/registration-forms/messages.ts (REGISTRATION_FORMS_METIN.tur); apps/web/src/routes/children/detail.tsx — öneri: Tek 'Belgeler' menüsü: Kayıt paketi (EK-1 · ÖBF · Sözleşme) · Resmî yazı (kayıt/sağlık/makbuz/KVKK) · Üretilen belgeler; her satıra tek cümle amaç açıklaması.
- [orta · ux] '5 belge eksik' kırmızı rozeti yalnız Genel sekmesinin üstünde ve eyleme dönüşmüyor (tıklanamaz); Evraklar sekmesi bunun altında. Evraklar sekmesi de salt okunur: belge durumu değiştirmek için /documents'a gitmek gerekiyor ve bu yönlendirme yok. — kanıt: apps/web/src/routes/children/detail.tsx (Badge tone='danger' eksikRozet, sekme değişimi yok); apps/web/src/features/documents/components/cocuk-evrak-karti.tsx (YAZMA YÜZEYİ YOK kuralı) — öneri: Rozet 'Evraklara git' bağlantısı olsun; Evrak sekmesine 'Evrak ekranında düzenle' bağlantısı ya da satır içi 'Teslim alındı' eylemi.
- [orta · ux] Veliler sekmesi: telefon/e-posta düz metin (tel:/mailto: yok), telefon biçimsiz ham string ('formatPhoneTR' var ama kullanılmıyor), dört kimlik pill'i dört ayrı renkte (mavi/turuncu/mor/turkuaz) — renk anlam taşımıyor, tarama yükünü artırıyor. Liste ekranı telefonu maskeliyor, burada tam gösteriyor (tekil kayıt muafiyeti bilinçli ama kullanıcıya açıklanmıyor). — kanıt: apps/web/src/routes/children/detail.tsx (Veliler TabsContent, VELI_ROZET_SINIFLARI, guardian.phone düz span); packages/shared/src/children-sabitler.ts (formatPhoneTR) — öneri: Telefonu 0532 123 45 67 biçiminde, 'Ara' ve 'Kopyala' eylemleriyle göster; pill'leri tek nötr ton + ikon (rozet tek renk, anlam metinde); birincil veli kartın üstünde.
- [orta · ux] Aidat sekmesi salt okunur bir çıkmaz: bakiye/borç özeti, sonraki vade, 'Tahsilat al' ya da /fees'e çocuk süzgeçli bağlantı yok. 'İndirim / Ek Kalem' kartındaki yalın 'Ekle' düğmesi neyi eklediğini söylemiyor. Devam sekmesinde 30 günlük düz tablo var; görsel özet (devam oranı, devamsız gün) tek cümleyle sınırlı. — kanıt: apps/web/src/routes/children/detail.tsx (Aidat/Devam TabsContent); apps/web/src/features/fees/messages.ts (duzeltme.ekle: 'Ekle') — öneri: Aidat: üstte KPI şeridi (Açık borç · Son ödeme · Sonraki vade) + 'Faturalara git'; Devam: 30 günlük ısı şeridi (CSS grid, grafik kütüphanesi gerekmez) + devam oranı; 'Ekle' > 'İndirim / ek kalem ekle'.
- [orta · ux] Detay ve düzenleme sayfalarında geri/ekmek kırıntısı yok; üst çubuktaki 'Öğrenciler' etiketi dekoratif metin (bağlantı değil). Kullanıcı listeye dönmek için yan menüyü ya da tarayıcı geri tuşunu kullanıyor (liste süzgeci de sıfırlandığı için aranan çocuğa dönüş zor). — kanıt: apps/web/src/components/layout/topbar.tsx (navBaslik dekoratif metin); apps/web/src/routes/children/detail.tsx; tarama-acik/yonetici/children_id-1280.jpeg — öneri: Başlık üstünde '← Öğrenciler' ve sınıf için 'Sınıflar > Lale > İpek Güneş' kırıntısı; liste süzgeci URL'de olunca geri butonu bağlamı korur.
- [orta · metin] Hata dalı detay için de liste metnini kullanıyor: 'Öğrenciler yüklenemedi / Bağlantınızı kontrol edip tekrar deneyin.' (başlık H1'i de 'Öğrenciler'). Arşivlenmiş, silinmiş ya da öğretmenin sınıfı dışındaki öğrenci (RLS 0 satır) için bu mesaj yanlış yönlendiriyor. — kanıt: apps/web/src/routes/children/detail.tsx (query.isError dalı CHILDREN_METIN.hata); apps/web/src/features/children/api.ts (fetchChildDetail .single()) — öneri: Hata türünü ayır: bulunamadı/erişim yok için 'Bu öğrenciye ulaşılamıyor — arşivlenmiş ya da yetkiniz yok olabilir' + listeye dön.

**Yeniden düzenleme fırsatları:**

- Profil başlığı: lg avatar, ad (tek H1), '5 yaş · Lale · Aktif', çipler: 'Fıstık alerjisi' (rıza varsa), 'Portal bağlı', 'Rıza: foto ✓ sağlık ✓', '5 belge eksik' (bağlantı); sağda birincil 'Düzenle' + ⋯ menü. Altında birincil veli: ad, 0532 ... (Ara · Göster).
- SekmeCubugu (ikonlu, sayaçlı, URL'li): Genel · Veliler & Kişiler · Sağlık · Evrak · Devam · Raporlar · Aidat. 'Notlar' kaldırılır; Özel Durum Sağlık'a taşınır.
- Genel: iki sütun — solda künye ve rızalar kartı, sağda 'Tamamlanacaklar' (fotoğraf rızası, sağlık bilgisi, evrak) satır içi eylemlerle ('Rıza al', 'Evrak yükle'); boş sağlık satırları yerine tek durum cümlesi.
- Devam: 30 günlük ısı şeridi (gün karesi; gelmedi/geç/izinli renk + şekil), devam oranı ve devamsız gün sayısı KPI'ları, tablo daraltılmış detay; sağda uyarı durumu. Grafik kütüphanesi eklenmez (giriş paketi ≤ 260 KB).
- Aidat: KPI şeridi + açık faturalar + tahsilatlar (VeriTablosu), 'Tahsilat al / Fatura üret' kısayolları /fees'e bağlanır.
- Evrak: durum gruplu (Eksik · Bekliyor · Tamam) listede satır içi 'Teslim alındı' ve 'Yükle'; 'Kayıt paketini yazdır' (EK-1 + ÖBF + Sözleşme) tek eylem.
- Kural notu: SekmeCubugu tabs.tsx'ten farklı bir sunumdur; geçiş, 'sayfa düzeyi sekme = SekmeCubugu' kuralını uygulamak demektir. Isı şeridi yeni ui bileşeni (GunSeridi) gerektirir: showcase + design-guard.

**Görüntü notları:** Açık 1280/768/375 ve koyu 1280/375 görüntülerine bakıldı; yalnız varsayılan 'Genel' sekmesi çekilmiş — Veliler, Devam, Günlük Raporlar, Aidat, Evraklar, Notlar sekmeleri ve tüm diyaloglar (Resmî Yazı, Nakil, Arşivle, Kişi, İndirim) için görüntü yok, koddan değerlendirildi. 1280'de başlık 'İpek Güneş' + çok küçük soluk 'İG' avatarı + 'Aktif' rozeti; sağda dört düğme; sekme şeridi cream zeminli segment; 'Genel' sayfasında üç kart (Künye, Fotoğraf, Sağlık) tek sütun, içeride iki sütun değer çiftleri, alt yarı boş. Fotoğraf kartında devre dışı düğme + kırmızı uyarı; Sağlık kartı yedi '—'. 375'te dört düğme 3+1 sarıyor ve 'Öğrenciyi Arşivle' kendi satırında; sekme şeridi 'Aid' diye kırpık. Koyu temada hiyerarşi korunuyor; devre dışı fotoğraf düğmesi ve '—' değerleri düşük kontrast. Korunacaklar: sekme içi bağımsız dört durum, erişim kapıları (yalnız yetkili sekmeler render), vasi mahkeme belgesi akışı, ConfirmDialog ile arşivleme, evrak tamamlama çubuğu ve 'Evrak Dosyası Tamam' mührü, belge PDF'leri.

### /children/:id?sekme=veliler — alt yüzey: Kişiler bölümü (acil durum ve teslim yetkili kişiler) — Kişiler (kart başlığı; sayfa H1'i öğrencinin adı)

**Roller:** Kurucu/Yönetici (contacts.approve) — ekleme, düzenleme, kaldırma, onay/red, Öğretmen — salt okunur (RLS kendi sınıfı), Veli — kendi portalında 'Acil Kişiler' kartında öneri gönderir (features/contacts/kisiler-karti; bu bölümün karşı yüzü) · **Amaç:** Velinin dışında acil durumda aranacak ya da çocuğu teslim alabilecek kişileri yönetmek ve velilerin önerdiği kişileri onaylamak ya da reddetmek.

**Dosyalar:** `apps/web/src/features/children/components/kisiler-bolumu.tsx`, `apps/web/src/features/contacts/api.ts`, `apps/web/src/features/contacts/messages.ts`, `packages/shared/src/contacts.ts`, `apps/web/src/routes/children/detail.tsx`

**Başlık şeridi:** açıklama var — "Acil durum kişileri ve teslim yetkisi olan kişiler. (kart alt başlığı)"; eylemler: Kişi Ekle (primary sm + UserPlus; contacts.approve)

**Gezinme:** sekmeler — (yok); alt gezinme: Veliler sekmesinin içinde, veli kartlarının altında; ayrı rota ve liste ekranı YOK; org çapında bekleyen talep kuyruğu yok.

**Bölümler (sırayla):**

1. Kart başlığı: Kişiler + alt başlık + Kişi Ekle
2. Onaylı kişi satırları: ad, Yakınlık pill (accent-pink), 'Teslim Alabilir' success Badge, telefon, Düzenle / Kaldır
3. 'Bekleyen Talepler' (uppercase küçük başlık, border-t): Bekliyor warning Badge, Onayla / Reddet
4. 'Reddedilen Talepler': Reddedildi danger Badge, maskeli telefon, 'Okulun notu: ...'
5. Diyaloglar: Kişi Ekle / Kişiyi Düzenle (4 alan), Kişiyi kaldır (ConfirmDialog 'Kaldır'), Kişi Talebini Reddet (Red Notu)

**Eylemler:**

- **Kişi Ekle** (primary (sm); Kart başlığı sağ): add_child_contact (doğrudan onaylı) — koşul: contacts.approve
- **Düzenle** (secondary (sm) + Pencil; Onaylı satır): update_child_contact — koşul: Yalnız onaylı kayıt
- **Kaldır** (dangerSecondary (sm) + Trash2; Onaylı satır): delete_child_contact; teslim kaydında referanslıysa 'silinemez, Teslim Alabilir yetkisini kapatın' hatası — koşul: Yalnız onaylı kayıt
- **Onayla** (primary (sm) + Check; Bekleyen satır): resolve_child_contact(approve)
- **Reddet** (dangerSecondary (sm) + X; Bekleyen satır): Red Notu diyaloğu (zorunlu) > resolve(reject)

**Veri giriş alanları:**

- Kişi Ekle / Düzenle › **Ad Soyad** (metin, zorunlu): 1-120
- Kişi Ekle / Düzenle › **Yakınlık** (metin, zorunlu): 1-60, serbest metin — Veliler formunda seçmeli liste; burada serbest
- Kişi Ekle / Düzenle › **Telefon** (telefon, zorunlu): ^\+?[0-9 ]{10,17}$ — Veli telefonu doğrulamasıyla uyumsuz
- Kişi Ekle / Düzenle › **Teslim Alabilir** (checkbox): boolean
- Talebi reddet › **Red Notu** (textarea, zorunlu): Boşken 'Reddet' kapalı — Not veliye gösterilir

**Listeler:**

- **Kişi satırları (Onaylı / Bekleyen / Reddedilen)** — sütunlar: Ad, Yakınlık pill, Durum/Teslim Alabilir rozeti, Telefon; süzgeçler: —; sıralama: created_at azalan (durum gruplarına bölünür); sayfalama: Yok; kart dönüşümü: Zaten satır kartı (flex-wrap); satır eylemleri: Düzenle, Kaldır, Onayla, Reddet

**Dört durum:** yükleniyor — İki iskelet satırı (h-16).; boş — 'Henüz kişi kaydı yok' / 'Acil durum kişisi veya teslim yetkisi olan bir kişi ekleyin.'; hata — 'Kişiler yüklenemedi' / 'Bağlantınızı kontrol edip tekrar deneyin.' + Tekrar dene; gecersiz_durum hatasında liste otomatik tazelenir.; yetkisiz — Ayrı yetkisiz yok; eylem düğmeleri contacts.approve olmayana hiç render edilmez (salt okunur).

**Bulgular:**

- [orta · bilgi-mimarisi] İki paralel kavram: veli kartlarındaki 'Teslim Alabilir' ve 'Acil Durum Kişisi' işaretleri ile ayrı 'Kişiler' bölümü ('Acil durum kişileri ve teslim yetkisi olan kişiler'). Büyükannenin teslim alma yetkisini 'veli' olarak mı yoksa 'kişi' olarak mı eklemek gerektiği kullanıcıya söylenmiyor; aynı bilgi iki yerde tutulabiliyor. — kanıt: apps/web/src/features/contacts/messages.ts (bolum.altbaslik); apps/web/src/features/children/components/guardians-form.tsx (canPickup/isEmergencyContact); apps/web/src/routes/children/detail.tsx (VeliRozet) — öneri: 'Yetkili kişiler' tek yerde birleşik görünüm (veli + kişi, kaynağı etiketli) ve eklerken karar kuralı: 'Portala girecekse veli, yalnız teslim/acil ise kişi'.
- [orta · ux] Velilerin önerdiği kişiler yalnız çocuğun detay > Veliler sekmesinin içinde 'Bekleyen Talepler' olarak görünüyor; yöneticinin tüm okuldaki bekleyen talepleri tek yerde görüp işleyeceği kuyruk ya da bildirim yok (kod yorumu org çapında panelin bilerek eklenmediğini söylüyor). Talep her çocuk açılarak aranıyor; veli ise 'Okulun notu' ile geri bildirimi bekliyor. — kanıt: apps/web/src/features/contacts/api.ts (contactKeys: org çapında pending anahtarı kaldırılmış yorumu); apps/web/src/features/children/components/kisiler-bolumu.tsx — öneri: Genel Durum'da ve zil bildiriminde 'N kişi talebi bekliyor' ve onay kuyruğu (liste: çocuk, öneren veli, Onayla/Reddet).
- [orta · tutarlilik] Aynı tür veri farklı doğrulanıyor: veli telefonu rakam dışı karakterleri atıp ≥10 hane arıyor, kişi telefonu regex ile yalnız artı, rakam ve boşluğa izin veriyor (0532-123-45-67 kişi olarak reddedilir). Yakınlık veliler formunda seçmeli, kişilerde serbest metin ('Anneanne', 'anneanne', 'Teyze') — raporlama ve kayıt formu çıktısında tutarsız yazım. — kanıt: packages/shared/src/contacts.ts (CHILD_CONTACT_PHONE_REGEX, relationship serbest); packages/shared/src/children.ts (guardianItemSchema.phone normalizePhone); apps/web/src/features/children/components/kisiler-bolumu.tsx (KisiFormDialog) — öneri: Tek telefon doğrulaması (normalizePhone) ve yakınlık için ortak seçmeli liste + 'Diğer: ...' serbest alanı.
- [düşük · ux] Her onaylı satırda iki düğme (Düzenle + kırmızı çerçeveli Kaldır) tekrarlanıyor; 'Kaldır' ve 'Sil' sözcükleri bölüm içinde ve sınıf ekranında farklı kullanılıyor ('Kişiyi kaldır', 'Belgeyi Sil', 'Sınıfı Sil'). Küçük 'Bekleyen Talepler' başlıkları 12 px büyük harf aralıklı. — kanıt: apps/web/src/features/children/components/kisiler-bolumu.tsx (Düzenle/Kaldır, uppercase tracking-widest); apps/web/src/features/contacts/messages.ts (silButonu 'Kaldır') — öneri: Satır başına tek '⋯' menü; yıkıcı eylem fiili tek sözlüğe bağlansın (kişi kaldır, belge sil, sınıf arşivle).

**Yeniden düzenleme fırsatları:**

- Bölüm üstünde bekleyen talep bandı: 'Ayşe Hanım yeni bir teslim yetkili önerdi — İncele' (Onayla/Reddet satır içinde); onaylılar kompakt satır (avatar baş harfi, ad, yakınlık, 'Teslim alabilir' etiketi, telefon + Ara).
- Veli + kişi birleşik 'Yetkili kişiler' tablosu (kaynak sütunu: Veli / Kişi) ve tek 'Kişi ekle' akışı.
- Satır eylemleri ⋯ menüde; yıkıcı için ConfirmDialog korunur.

**Görüntü notları:** Bu alt yüzey için ekran görüntüsü yok (yalnız detay > Genel sekmesi çekilmiş); düzen kod ve bileşen yapısından değerlendirildi. Korunacaklar: durum rozeti renkleri (Bekliyor/Onaylandı/Reddedildi), reddedilen kayıtta maskeli telefon, reddetme notunun velinin görmesi, 'teslim kaydında referanslı' için açıklayıcı hata mesajı.

### /children/:id?sekme=evrak — alt yüzey: Kayıt formu modalı (EK-1 / ÖBF / Sözleşme) — Kayıt formu — {Ad Soyad} (DialogTitle; önizlemedeki form başlığı ayrı bir h1)

**Roller:** Kurucu/Yönetici — üç form (Sözleşme sekmesi yalnız org.admin), Öğretmen — EK-1 ve ÖBF (documents.manage); Sözleşme sekmesi yok, Muhasebe/Veli — ulaşamaz · **Amaç:** Sistem verisiyle önceden doldurulmuş MEB kayıt formunu önizlemek, yazdırmak, PDF olarak kaydetmek ve imzalı kopyanın teslim alındığını işaretlemek.

**Dosyalar:** `apps/web/src/features/registration-forms/components/kayit-formu-modal.tsx`, `apps/web/src/features/registration-forms/components/form-sayfasi.tsx`, `apps/web/src/features/registration-forms/components/ek1-form.tsx`, `apps/web/src/features/registration-forms/components/ogrenci-bilgi-formu.tsx`, `apps/web/src/features/registration-forms/components/veli-sozlesmesi.tsx`, `apps/web/src/features/registration-forms/components/toplu-baski.tsx`, `apps/web/src/features/registration-forms/messages.ts`, `apps/web/src/features/registration-forms/api.ts`, `apps/web/src/features/settings/components/sozlesme-ozel-hususlar-karti.tsx`, `apps/web/src/features/documents/components/cocuk-evrak-karti.tsx`

**Başlık şeridi:** açıklama var — "Form sistem verisiyle önceden dolduruldu. Yazdırın, veliye imzalatın, imzalı kopyayı teslim alın. (DialogDescription)"; eylemler: —

**Gezinme:** sekmeler EK-1 (Acil Durumlarda Başvuru Formu) · ÖBF (Öğrenci Bilgi Formu) · Sözleşme (Okul Öncesi Veli Sözleşmesi; yalnız org.admin) (SekmeCubugu (modal içinde)); alt gezinme: Evraklar sekmesindeki ilgili belge kartının 'Formu hazırla' düğmesiyle açılır (belgenin türü ilk sekme olur); toplu EK-1/ÖBF baskısı yalnız /documents özet şeridinde.

**Bölümler (sırayla):**

1. Dialog başlığı + açıklama
2. Sekme çubuğu (EK-1 · ÖBF · Sözleşme)
3. Önizleme penceresi (max-h-96 kaydırmalı): A4 FormSayfasi (okul logosu/adı/adres, serif, başlık, alanlar, imza kutuları, dipnot)
4. Yalnız Sözleşme: sağ sütun 'Yazdırmadan önce (kaydedilmez)' + 'Ek not' girişi
5. Alt şerit: Kapat · İmzalı kopya teslim alındı · PDF üret ve kaydet · Yazdır
6. Yazdırma kopyası (yalnız yazdırma anında DOM'da, Dialog'un kardeşi)

**Eylemler:**

- **EK-1 / ÖBF / Sözleşme** (sekme; Sekme çubuğu): Formu değiştirir (veri sorgusu türe göre) — koşul: Sözleşme: org.admin
- **Kapat** (ghost; Alt şerit): Modalı kapatır
- **İmzalı kopya teslim alındı** (secondary; Alt şerit): child_documents durumunu 'teslim_edildi' yapar, toast, modalı kapatır — koşul: Aynı açılışta yazdırıldıysa etkin; ipucu 'Önce formu yazdırın.' title'da
- **PDF üret ve kaydet** (secondary; Alt şerit): document-pdf EF'iyle sunucuda PDF üretir ve kaydeder; toast eylemi 'İndir' — koşul: Veri hazırsa
- **Yazdır** (primary; Alt şerit): Tarayıcı yazdırma (belge adı '<Form> — <Ad>') + log_communication kaydı — koşul: Veri hazırsa

**Veri giriş alanları:**

- Sözleşme sekmesi › **Ek not** (metin): Yok; yalnız bellekte, yazdırmaya girer — Sunucu PDF'ine gitmez (generateDocumentPdf elle alan almıyor)
- Ayarlar > Evrak > Sözleşme Ek Maddeleri (ilişkili yüzey) › **Sürüm etiketi** (metin, zorunlu): 1-40 karakter; aynı etiket tekrar kullanılamaz (surum_mevcut) — Rota /settings/kayit/evrak; bu bölümün dışı
- Ayarlar > Evrak > Sözleşme Ek Maddeleri (ilişkili yüzey) › **Ek maddeler** (textarea, zorunlu): 1-20000 karakter; her satır bir madde; her yayım yeni sürüm

**Dört durum:** yükleniyor — Önizleme penceresinde iki iskelet (h-8 w-1/2, h-40).; boş — Uygulanmaz (veri yoksa form boş çizgilerle basılır: BOS_ALAN / noktalı çizgi).; hata — Pencere içinde EmptyState 'Form hazırlanamadı' + nedene göre metin + Tekrar dene (mapRegistrationFormsError: öğrenci bulunamadı, yetkisiz, abonelik yok...). PDF hatası toast 'PDF üretilemedi. Lütfen tekrar deneyin.' Yazdırma kaydı hatası toast, belge yine yazdırılır.; yetkisiz — Sözleşme sekmesi yetkisiz kullanıcıya hiç gösterilmez; modal başlatma izni documents.manage.

**Bulgular:**

- [yüksek · ux] 'İmzalı kopya teslim alındı' yalnızca AYNI modal açılışında yazdırma yapıldıysa açılıyor; yazdırma durumu her açılışta sıfırlanıyor. Gerçek iş akışı (bugün yazdır, imzayı günler sonra al, sonra 'teslim alındı' işaretle) bu yüzden formu yeniden yazdırmayı gerektiriyor ya da imzalı kopya hiç işaretlenemiyor. Düğmenin neden kapalı olduğunu söyleyen ipucu title özniteliğinde; kapalı düğmede fare olayı almadığı için (disabled:pointer-events-none) görünmüyor, dokunmatikte ve ekran okuyucuda da yok. — kanıt: apps/web/src/features/registration-forms/components/kayit-formu-modal.tsx (useEffect open> setYazdirildi(false); disabled={!yazdirildi}; title teslimIpucu); apps/web/src/components/ui/button.tsx (disabled:pointer-events-none); karşı örnek disa-aktar-menusu.tsx (title'ı sarmalayıcı span'e de koyuyor) — öneri: Teslim durumu belge kaydından gelsin (yazdırıldı/imzalı beklendi); 'İmzalı kopya teslim alındı' belge durumuna göre etkin olsun ve açıklama düz metin olarak düğmenin yanında görünsün.
- [orta · ux] A4 formu 384 px yüksekliğinde (max-h-96) kaydırmalı bir pencerede önizleniyor; sığdırma/yakınlaştırma yok, kullanıcı belgeyi posta kutusundan okuyor. Alt şeritte dört düğme (Kapat, Teslim, PDF, Yazdır) eşit ağırlıkta; 'PDF üret ve kaydet' ile 'Yazdır' farkı ve sırası belirsiz. — kanıt: apps/web/src/features/registration-forms/components/kayit-formu-modal.tsx (kayit-formu-onizleme max-h-96, DialogFooter düğmeleri) — öneri: Geniş önizleme (diyalog tam yükseklik ya da sağ Sheet) + 'Sayfaya sığdır'; alt şerit: tek birincil 'Yazdır', ikincil 'PDF kaydet', adımlı durum şeridi (Yazdırıldı > İmzalı kopya bekleniyor > Teslim alındı).
- [orta · metin] Sekme etiketleri 'EK-1', 'ÖBF', 'Sözleşme' kısaltma: EK-1 yönetmelik eki numarası, ÖBF açılımı hiçbir yerde yok; belge kartlarında da 'kısa etiket' pill'i title ile açılıyor (dokunmatikte yok). Okul personeli bu kısaltmaları bilmeyebilir. — kanıt: apps/web/src/features/registration-forms/messages.ts (turKisa); apps/web/src/features/documents/components/belge-karti.tsx (title={etiket} kısa etiket pill) — öneri: Sekmelerde tam ad ('Acil Durum Formu', 'Öğrenci Bilgi Formu', 'Veli Sözleşmesi'), mevzuat numarası ikincil küçük metin.
- [orta · islev] Sözleşme 'Ek not' alanı yalnız tarayıcı belleğinde: yazdırılan kâğıda girer ama 'PDF üret ve kaydet' ile sunucuda üretilen kalıcı PDF'e gitmez (EF'e elle alan iletilmiyor). Basılı sözleşme ile kayıtlı PDF birbirinden farklı olabilir. (Koddan çıkarım.) — kanıt: apps/web/src/features/registration-forms/components/kayit-formu-modal.tsx (ElleAlanlar yalnız VeliSozlesmesi'ne; pdfUret → generateDocumentPdf(orgId, childId, tur)); apps/web/src/features/registration-forms/messages.ts (elleBaslik 'kaydedilmez') — öneri: Ek notu PDF isteğine ekle ya da 'PDF bu notu içermez' uyarısı göster; tercih edilen: ek maddeler yalnız ayarlardaki sürümlü yoldan.
- [orta · bilgi-mimarisi] Kayıt için üç form gerekirken modal her form için ayrı açılıyor (belge kartı başına) ve yazdırma tek tek yapılıyor; toplu baskı yalnız /documents özet şeridinde ve yalnız EK-1/ÖBF için (Sözleşme yok). Yeni kayıtta 'Kayıt paketi' tek adım olmalı. — kanıt: apps/web/src/features/registration-forms/components/toplu-baski.tsx (Exclude<..., 'veli-sozlesmesi'>); apps/web/src/features/documents/components/cocuk-evrak-karti.tsx — öneri: Modalda 'Kayıt paketi' sekmesi: seçili formların tek yazdırma işi (sözleşme için org.admin kapısı korunur).
- [düşük · erisilebilirlik] Önizleme içindeki FormSayfasi bir <h1> üretiyor; modal açıkken sayfada iki h1 (öğrenci adı + form başlığı) bulunuyor, dialog başlığı da ayrı. Yazdırma çıktısı için doğru olan yapı, ekran okuyucuda ana hat karışıyor. — kanıt: apps/web/src/features/registration-forms/components/form-sayfasi.tsx (h1 border-double); apps/web/src/features/registration-forms/components/kayit-formu-modal.tsx — öneri: Ekran önizlemesinde başlığı role='heading' aria-level=2 ile ver; yazdırma kopyasında h1 kalsın.

**Yeniden düzenleme fırsatları:**

- Modal yerine sağdan geniş çekmece ya da tam yükseklikli diyalog: solda form seçici (kayıt paketi kontrol listesi: EK-1 ✓ yazdırıldı · ÖBF · Sözleşme ○), sağda A4 önizleme (sığdırma/yakınlaştırma), altta yapışkan: Yazdır (birincil) · PDF kaydet · Teslim alındı.
- Durum şeridi belge kaydına bağlı: Hazırlandı · Yazdırıldı · İmza bekleniyor · Teslim alındı (tarih + kim); yeniden açıldığında kaldığı yerden devam.
- ÖBF'de sağlık bölümü rıza yoksa neden boş kaldığını önizlemede de açıkça göster (şu an yalnız küçük dipnot).
- Kural notu: A4 çıktı serif/uppercase yazı tipleri yazdırma sözleşmesi gereği korunur (data-print-yazi); yalnız ekran kabuğu değişir.

**Görüntü notları:** Bu modal için ekran görüntüsü yok (yalnız kod ve ilişkili Ayarlar > Evrak sayfasının 1280 görüntüsü incelendi: 'Sözleşme Ek Maddeleri' kartı aktif sürüm kutusu, sürüm etiketi ve çok satırlı metin alanı; yayım düğmesi sağda). Modal düzeni koddan: max-w-5xl diyalog, önizleme max-h-96, sağ sütun yalnız sözleşmede. Korunacaklar: MEB eklerine sadık form çıktıları, önceden doldurma, yazdırma kopyasının yalnız yazdırma anında DOM'da olması (KVKK), log_communication izi, sağlık verisinin rıza kapısı (ÖBF), TCKN görüntüleme günlüğü, sunucu PDF'i ve 'Üretilen Belgeler' listesi.

### /children/import — Excel'den Öğrenci Aktar

**Roller:** Kurucu/Yönetici (child.create) — sihirbaz, Öğretmen — UnauthorizedState (iceAktar.yetkisiz: 'Excel'den içe aktarmayı yalnızca okulun kurucusu ve yöneticisi yapabilir.'), Muhasebe — '/' yönlendirmesi; Veli — /portal/parent · **Amaç:** Excel ya da CSV dosyasındaki öğrencileri ve velilerini önizleyip doğrulayarak toplu kaydetmek; sonunda velilere portal davet bağlantısı üretmek.

**Dosyalar:** `apps/web/src/routes/children/import.tsx`, `apps/web/src/features/children/import/components/ice-aktar-sihirbazi.tsx`, `apps/web/src/features/children/import/components/onizleme-tablosu.tsx`, `apps/web/src/features/children/import/components/sonuc-adimi.tsx`, `apps/web/src/features/children/import/components/veli-davet-baglantilari.tsx`, `apps/web/src/features/children/import/sablon.ts`, `apps/web/src/features/children/import/tipler.ts`, `apps/web/src/features/children/import/dogrula.ts`, `apps/web/src/features/children/import/use-ice-aktar.ts`, `apps/web/src/features/children/messages.ts`, `apps/web/src/components/ui/adim-patikasi.tsx`, `apps/web/src/features/settings/components/kaydedilmemis-uyari.tsx`

**Başlık şeridi:** açıklama yok; eylemler: Öğrenci listesine dön (secondary; bağlantı)

**Gezinme:** sekmeler — (yok); alt gezinme: AdimPatikasi: Şablonu indir > Dosyayı yükle ve önizle > Sonuç ('0/3 tamamlandı'); Adım 1'de dosya seçimi doğrudan Adım 2'ye geçirir. Çıkış: 'Öğrenci listesine dön', sonuçta 'Listeye dön'. Adım 2'de kaydedilmemiş uyarı (useBlocker + beforeunload).

**Bölümler (sırayla):**

1. Adım göstergesi (nokta + çizgi, 3 adım, 'N/3 tamamlandı')
2. Adım 1 (Card): yönerge, 'Şablonu indir (.xlsx)' + CSV ipucu, 'Dosya seç (.xlsx ya da .csv)'
3. Adım 2: seçili dosya adı · (hata/yenileniyor/deneme hatası) · ayar kutusu (Zaten kayıtlı satırları güncelle onayı, [çok kampüs] Sınıfsız satırlar için kampüs, [planlı satır] İlk vade tarihi, [özellik kapalı] aidat uyarısı) · özet dl (Toplam, Hazır, Güncellenecek, Hatalı, Zaten kayıtlı, Kalan kota) · fatura özeti · önizleme tablosu (9-10 kolon, hata/uyarı alt satırları) · 'İçe aktar' + 'Yeni dosya yükle' + kilit nedeni
4. Adım 3 (Card): 'İçe aktarma tamamlandı' özeti (eklenen/güncellenen/atlanan, fatura, servis) · 'Velilere davet bağlantısı üret' tablosu (Bağlantıları üret, Tümünü kopyala, Excel'e aktar, satır Kopyala) · [çok parti] parti tablosu + uyarı · Listeye dön / Yeni dosya yükle

**Eylemler:**

- **Öğrenci listesine dön** (secondary (link); Başlık şeridi): /children — koşul: Her adım
- **Şablonu indir (.xlsx)** (secondary; Adım 1): 18 sütunlu şablon (Öğrenciler, Sınıflar, Kurallar sayfaları) indirir — koşul: Sınıf sorgusu bitince; hata varsa Tekrar dene
- **Dosya seç (.xlsx ya da .csv)** (primary (FileTrigger); Adım 1 / hata dalı): Dosyayı ayrıştırır, doğrular, sunucu dry_run önizlemesini çalıştırır
- **Zaten kayıtlı satırları güncelle** (checkbox; Adım 2 ayar kutusu): Eşleşen kayıtlı öğrencilerin sınıf/cinsiyet/eksik velisini günceller
- **İçe aktar** (primary; Adım 2 sonu): Partiler hâlinde yazar (Idempotency-Key) — koşul: Kilit: hatalı satır var / aktarılacak yok / kota yetersiz / aidat vadesi seçilmedi
- **Yeni dosya yükle** (secondary (FileTrigger); Adım 2 sonu / sonuç adımı): Sihirbazı başa alır ya da dosyayı değiştirir
- **Bağlantıları üret** (primary; Sonuç > veli daveti): Portala bağlı olmayan, e-postalı velilere toplu davet bağlantısı (e-posta gönderilmez) — koşul: En az bir davet edilebilir veli
- **Tümünü kopyala / Excel'e aktar / Kopyala** (secondary; Sonuç > veli daveti): Bağlantıları panoya ya da .xlsx'e alır — koşul: Bağlantılar üretildikten sonra
- **Listeye dön** (primary (link); Sonuç adımı): /children

**Veri giriş alanları:**

- Dosya › **Excel ya da CSV dosyası** (dosya, zorunlu): .xlsx/.csv; en fazla 2000 satır ve 5 MB; sütun başlıkları şablonla birebir ('Şablonda olması gereken sütun(lar) eksik: ...') — Sürükle-bırak yok; CSV ayracı noktalı virgül/virgül/sekme
- Önizleme ayarları › **Zaten kayıtlı satırları güncelle** (checkbox): boolean (varsayılan işaretsiz: kayıtlı satırlar atlanır) — Ad/soyad/doğum tarihi değişmez
- Önizleme ayarları › **Sınıfsız satırlar için kampüs** (select): Yalnız 2+ kampüslü okulda görünür — Aktif kampüs önerilir
- Önizleme ayarları › **İlk vade tarihi** (tarih, zorunlu): Aidat Planı dolu satır varsa zorunlu ('Aidat planı atanan satırlar var; devam etmeden önce ilk vade tarihini seçin.') — Ay ay gezen takvim
- Şablon satırı (Excel) › **Ad, Soyad, Doğum tarihi, Cinsiyet, Sınıf** (metin, zorunlu): Ad/Soyad en az 2; doğum tarihi gg.aa.yyyy ya da Excel tarihi, gelecek olamaz; cinsiyet Kız/Erkek/boş; sınıf 'Sınıflar' sayfasındaki ada birebir ([Dönem] ekiyle) — Açılır liste doğrulaması yok
- Şablon satırı (Excel) › **Veli 1 / Veli 2: Ad Soyad, Telefon, E-posta, Yakınlık, Yasal temsilci; Birincil veli; Servis; Aidat Planı** (metin, zorunlu): Veli 1 zorunlu (ad ≥ 3, telefon ≥ 10 hane, yakınlık Anne/Baba/Anneanne/Babaanne/Dede/Diğer; Vasi YOK); en az bir yasal temsilci; Veli 2 ya tam ya boş ve telefon Veli 1'den farklı; birincil 1 ya da 2 — Servis/Aidat Planı adları ekrandaki adla birebir

**Listeler:**

- **Önizleme tablosu** — sütunlar: [Parti], Satır, Ad Soyad, Doğum tarihi, Sınıf, Servis, Aidat Planı, Veli 1, Veli 2, Durum (Hazır/Hata/Zaten kayıtlı/Güncellenecek); süzgeçler: —; sıralama: Dosya sırası; sayfalama: Yok — 2000 satıra kadar tek liste (sanallaştırma yok, 500'lük partiler yalnız yazma için); kart dönüşümü: Yok — overflow-x-auto; 375 px'te 9-10 kolonlu yatay kaydırma; satır eylemleri: —
- **Parti sonuç tablosu** — sütunlar: Parti, Satır aralığı, Durum; süzgeçler: —; sıralama: Parti sırası; sayfalama: Yok; kart dönüşümü: Yok; satır eylemleri: —
- **Veli davet bağlantıları** — sütunlar: Ad Soyad, E-posta, Durum (Badge), Bağlantı; süzgeçler: —; sıralama: Dosya sırası; sayfalama: Yok; kart dönüşümü: Yok; satır eylemleri: Kopyala

**Dört durum:** yükleniyor — Adım 1: sınıf listesi için tek iskelet düğme (h-11 w-48); Adım 2: iki iskelet + 'Önizleme yenileniyor…' (role=status); yazma: İçe aktar düğmesi loading. Organizasyon yüklenirken sayfa BOŞ döner (return null).; boş — Dosyada satır yoksa EmptyState 'Dosyada içe aktarılacak satır yok.'; bağlantısı üretilecek veli yoksa 'Bağlantısı üretilebilecek veli yok.'; hata — UyariKutusu danger: dosya hataları ('Dosya okunamadı...', 'Şablonda olması gereken sütun(lar) eksik...', satır/boyut tavanı) + yeni dosya seçici; sunucu önizleme hatası + Tekrar dene; satır başına hata alt satırı; saatte en çok 20 deneme bildirimi.; yetkisiz — UnauthorizedState 'Bu sayfayı görme yetkiniz yok' + 'Excel'den içe aktarmayı yalnızca okulun kurucusu ve yöneticisi yapabilir.'

**Bulgular:**

- [yüksek · ux] Tek bir hatalı satır bütün içe aktarmayı kilitliyor ('Hatalı satırlar var; dosyayı düzeltip yeniden yükleyin.'); 'yalnız geçerli satırları aktar' seçeneği ve hataları indirilebilir rapor olarak alma yok. 2000 satırlık dosyada her düzeltme için dosyayı Excel'de bulup düzeltme ve yeniden yükleme döngüsü, hata yerleri yalnız ekranda satır numarasıyla. — kanıt: apps/web/src/features/children/import/dogrula.ts (iceAktarKilidi 'hatali'); apps/web/src/features/children/messages.ts (iceAktar.yukle.kilit.hatali); apps/web/src/features/children/import/components/ice-aktar-sihirbazi.tsx (Adim2 İçe aktar disabled={kilit !== null}) — öneri: 'Hatasız N satırı aktar, hatalı M satırı atla' açık onayı + 'Hatalı satırları Excel olarak indir' (satır no + hata metni + orijinal veriler).
- [orta · ux] Adım göstergesi üç adımı işaretliyor ama 1. adımda hem şablon indirme hem dosya seçme aynı kartta; 'Dosyayı yükle ve önizle' adımı seçimle birlikte başlıyor, 'Şablonu indir' fiilen isteğe bağlı. Gösterge '0/3 tamamlandı' derken kullanıcı zaten üstte dosya seçebiliyor. Adım noktaları 16 px ve düşük kontrastlı (açık temada 2.0:1, koyu temada bekleyen noktalar zor seçiliyor); kod bunu dekoratif sayıp 'bilinçli kabul' ediyor. — kanıt: tarama-acik/yonetici/children_import-1280.jpeg; tarama-koyu/yonetici/children_import-1280.jpeg; apps/web/src/components/ui/adim-patikasi.tsx (KONTRAST GEREKÇESİ yorumu: 2.01 / 2.03 / 1.26); apps/web/src/features/children/import/components/ice-aktar-sihirbazi.tsx (Adim1) — öneri: İki adıma indir: 1) Dosya (yan yana: şablon bağlantısı + sürükle-bırak alanı) 2) Önizleme ve aktar; sonuç ayrı ekran olarak kalsın. Göstergede sayısal 'N/3' yerine 'Adım 2 / 3'; nokta kontrastı 3:1.
- [orta · ux] Sürükle-bırak alanı yok, yalnız birincil 'Dosya seç' düğmesi var. Doldurma kuralları (18 sütun, hangi alan zorunlu, Vasi eklenemez, tarih biçimi) yalnız indirilen Excel'in 'Kurallar' sayfasında; kullanıcı kuralları yüklemeden sonra hata mesajlarından öğreniyor. Sayfa içeriği ekranın yalnız üst 450 px'ini kullanıyor. — kanıt: apps/web/src/features/children/import/components/ice-aktar-sihirbazi.tsx (Adim1: FileTrigger); apps/web/src/features/children/messages.ts (iceAktar.sablon.kurallar yalnız Excel sayfasında); tarama-acik/yonetici/children_import-1280.jpeg — öneri: Dropzone + 'Şablon sütunları' daraltılabilir tablo (zorunlu/isteğe bağlı çipleri, örnek değer) ekranda; en sık hata kuralları için kısa yardım.
- [orta · ux] Önizleme tablosu ham 9-10 kolonlu <table>: 2000 satıra kadar tek liste (sanallaştırma yok), 'yalnız hatalıları göster' süzgeci ve yapışkan başlık/özet çubuğu yok; birincil 'İçe aktar' düğmesi tablonun SONUNDA. 375 px'te yatay kaydırma + hata alt satırları. Kullanıcı 1.500 satır aşağı kaydırıp düğmeyi bulmak zorunda. — kanıt: apps/web/src/features/children/import/components/onizleme-tablosu.tsx (sanallaştırma YOK yorumu, sutunSayisi 9/10); apps/web/src/features/children/import/components/ice-aktar-sihirbazi.tsx (düğme tablodan sonra) — öneri: Yapışkan özet/eylem çubuğu (Hazır 120 · Hatalı 3 · Atlanan 5 + İçe aktar), süzgeç çipleri (Tümü · Hatalı · Güncellenecek), sayfalama ya da kısmi render (100 satır/sayfa) — yeni bağımlılık gerekirse (@tanstack/react-virtual) gerekçe istenir.
- [orta · ux] Excel şablonunda doğrulama listeleri yok (Cinsiyet, Yakınlık, Evet/Hayır, Sınıf serbest yazılıyor); 'Sınıflar' ve 'Kurallar' sayfaları başlıksız tek sütun. Her yazım hatası yükleme sonrası satır hatasına dönüşüyor. — kanıt: apps/web/src/features/children/import/sablon.ts (sablonWorkbookOlustur: yalnız başlık satırı, numFmt, frozen; dataValidation yok) — öneri: exceljs dataValidation ile açılır listeler (Cinsiyet, Yakınlık, Evet/Hayır, Sınıf), zorunlu sütun başlıklarını renkle ayır, 'Kurallar' sayfasına başlık satırı.
- [düşük · metin] Başlık ve liste düğmesi 'Excel'den' diyor ama CSV de kabul ediliyor; 'içe aktar' ve 'aktar' karışık (liste düğmesi 'Excel'den içe aktar', H1 'Excel'den Öğrenci Aktar', adım düğmesi 'İçe aktar'). Adım adları 'Dosyayı yükle ve önizle' iki eylem birleştiriyor. — kanıt: apps/web/src/features/children/messages.ts (iceAktar.baslik, iceAktar.dugme, yukle.iceAktar, adimlar) — öneri: 'Dosyadan öğrenci ekle (Excel/CSV)' gibi tek ifade, eylem adı her yerde 'İçe aktar'.

**Yeniden düzenleme fırsatları:**

- Tek ekranlı sihirbaz: üstte 2 adımlı ilerleme ('Dosya' > 'Kontrol ve aktar'), solda dropzone + şablon bağlantısı, sağda 'Şablon sütunları' (ipuçlu tablo). Dosya seçilince aynı sayfa önizleme moduna geçer.
- Önizleme: yapışkan üst çubuk — sayaçlı çipler (Hazır · Hatalı · Güncellenecek · Zaten kayıtlı) ve sağda 'Hatasız satırları aktar'; hatalı satırlarda satır içi düzenleme (ad, telefon, sınıf seçici) ya da 'Hataları indir (Excel)'.
- Excel şablonunda açılır listeler, zorunlu sütun renk kodu ve örnek satır; 'Sınıflar' sayfası referans tablosu olarak başlıklı.
- Sonuç ekranında kutlama yerine sonraki adım: 'Velilere davet gönder' (bağlantı üretimi/kopyalama + e-posta gönderimi alan adı hazır olunca), 'Sınıf dağılımını gözden geçir' (/branches).
- Kural notu: dropzone yeni ui bileşeni (Dropzone) — mevcut FileTrigger'ı sarmalar; showcase + design-guard gerekir; yeni bağımlılık gerekmez.

**Görüntü notları:** Açık 1280/768/375 ve koyu 1280 görüntülerine bakıldı; yalnız Adım 1 çekilmiş (Adım 2 önizleme ve Adım 3 sonuç için görüntü yok, koddan değerlendirildi). 1280'de başlık solda, 'Öğrenci listesine dön' sağda; altta üç noktalı gösterge (ilk nokta sarı dolu, diğerleri soluk), '0/3 tamamlandı', sonra tek kart: yönerge, 'Şablonu indir (.xlsx)' ve primary 'Dosya seç (.xlsx ya da .csv)'; sayfanın %75'i boş. 375'te 'Öğrenci listesine dön' başlığın altına iniyor ve adım etiketi 'Dosyayı yükle ve önizle' iki satıra sarıyor. Koyu temada bekleyen adım noktaları koyu-üstü-koyu zor seçiliyor. Korunacaklar: dry_run önizleme, güncelle onay kutusu, partili yazma + Idempotency-Key, KaydedilmemisUyari (Adım 2), şablondaki 'Kurallar' sayfası, çok kampüs ve aidat vadesi koşullu alanları, sonuçta davet bağlantısı üretimi.

### /classes — Sınıflar

**Roller:** Kurucu/Yönetici (class.manage) — liste + Sınıf Ekle, Öğretmen — salt okunur, RLS ile yalnız kendi sınıfları, Muhasebe — '/' yönlendirmesi, Veli — /portal/parent yönlendirmesi · **Amaç:** Eğitim yılına göre sınıfları, doluluğu ve öğretmen atamasını görmek; yeni sınıf eklemek.

**Dosyalar:** `apps/web/src/routes/classes/index.tsx`, `apps/web/src/features/classes/messages.ts`, `apps/web/src/features/classes/api.ts`, `apps/web/src/features/classes/components/class-form-dialog.tsx`, `packages/shared/src/classes.ts`, `packages/shared/src/yas-grubu.ts`, `apps/web/src/components/ui/class-badge.tsx`, `apps/web/src/components/ui/dialog.tsx`

**Başlık şeridi:** açıklama var — "Eğitim yılına göre sınıflar, kapasite ve öğretmen ataması."; eylemler: Sınıf Ekle (primary; class.manage; cari yıl/Tüm yıllar seçiliyken ve liste doluyken — boşken EmptyState içinde)

**Gezinme:** sekmeler — (yok); alt gezinme: Yan menü > Öğrenci Takibi > Sınıflar (GraduationCap ikonu — Öğretmen Odası ile aynı). Kartın tamamı /classes/:id bağlantısı. Eğitim yılı seçici URL'de (?yil=).

**Bölümler (sırayla):**

1. Başlık şeridi: H1 + açıklama + Sınıf Ekle
2. Eğitim yılı seçici (Tüm yıllar + görülen yıllar, URL ?yil=)
3. Sınıf kartı ızgarası (sm: 2, lg: 3 sütun): ClassBadge, [kampüs pill], [Geçmiş yıl], [Kapasite aşıldı] rozetleri, yaş grubu, 'X / Y', öğretmen adları ya da 'Öğretmen atanmadı'
4. ClassFormDialog (Sınıf Ekle)

**Eylemler:**

- **Sınıf Ekle** (primary; Başlık şeridi (liste doluyken) / EmptyState): ClassFormDialog açar — koşul: class.manage ve seçili yıl yazılabilir (cari yıl ya da Tüm yıllar)
- **Eğitim yılı** (select; İçerik üstü): ?yil= ayarlar; geçmiş yıllarda ekleme kapanır
- **Sınıf kartı** (link (Card interactive); Izgara): /classes/:id
- **Kaydet** (primary; Sınıf diyaloğu): createClass (renk: mevcut sınıf sayısı % 6 + 1)
- **Tekrar dene** (primary; Hata EmptyState): Yeniden çeker

**Veri giriş alanları:**

- Sınıf Ekle / Düzenle › **Sınıf Adı** (metin, zorunlu): trim, boşsa 'Sınıf adı gerekli'
- Sınıf Ekle / Düzenle › **Yaş Grubu** (metin): Şema yalnız trim; şube dağıtımı SQL'i '5-6 yaş' desenini bekler — Biçim ipucu yok
- Sınıf Ekle / Düzenle › **Kapasite** (sayı): Pozitif tam sayı ('Kapasite pozitif olmalı') — Düz metin girişi; sayısal klavye ipucu yok
- Sınıf Ekle / Düzenle › **Eğitim Yılı** (metin, zorunlu): ^\d{4}-\d{4}$ ('Eğitim yılı 2026-2027 biçiminde olmalı') — Serbest yazım; indirim formunda aynı alan seçmeli
- Sınıf Ekle / Düzenle › **Grup** (select): Belirtilmedi / Sabah Grubu / Öğle Grubu — Etiket 'Grup' ile 'Yaş Grubu' karışabilir; seçim hiçbir sınıf ekranında gösterilmiyor
- Sınıf Ekle / Düzenle › **Kampüs** (select, zorunlu): Yalnız 2+ kampüslü okulda görünür ve zorunlu ('Kampüs seçimi gerekli')

**Listeler:**

- **Sınıf kartları** — sütunlar: ClassBadge (ad), Kampüs pill (Tüm kampüsler + 2+), Geçmiş yıl / Kapasite aşıldı rozetleri, Yaş grubu, Doluluk 'X / Y', Öğretmenler; süzgeçler: Eğitim yılı (URL), Üst çubuk kampüs seçicisi; sıralama: Ada göre (order name); sayfalama: Yok; kart dönüşümü: Zaten kart; 1/2/3 sütun; satır eylemleri: Kartın tamamı bağlantı

**Dört durum:** yükleniyor — Üç iskelet kart (h-40) ızgarası; yıl değişince keepPreviousData ile eski liste kalır.; boş — 'Henüz sınıf yok' / 'İlk sınıf eklendiğinde liste burada görünür.' + Sınıf Ekle (yazılabilir yılda). Geçmiş yıl seçiliyken de aynı metin.; hata — 'Sınıflar yüklenemedi' / 'Bağlantınızı kontrol edip tekrar deneyin.' + Tekrar dene.; yetkisiz — parent/accounting: UnauthorizedState (guard önce yönlendirir).

**Bulgular:**

- [yüksek · erisilebilirlik] Diyalog kabuğu ekranın ortasına sabit (top-1/2 -translate-y-1/2) ve max-yükseklik/kaydırma içermiyor; 5-6 alanlı Sınıf formu (≈ 570 px), 7 alanlı İndirim/Ek Kalem ve 4 alanlı Kişi diyalogları 375×667 ekranda, yatay telefonda ya da %200-400 yakınlaştırmada (WCAG 1.4.10 yeniden akış) alanlara ve Kaydet düğmesine ulaşılamaz hâle gelir. (Koddan çıkarım; canlı doğrulanmadı.) — kanıt: apps/web/src/components/ui/dialog.tsx (icerikBicim: fixed inset-x-4 top-1/2 -translate-y-1/2; max-h/overflow yok); apps/web/src/features/classes/components/class-form-dialog.tsx; karşı örnek apps/web/src/features/official-letter/components/resmi-yazi-modal.tsx (içeride max-h-[75vh] overflow-y-auto) — öneri: DialogContent'e max-h-[calc(100dvh-2rem)] ve gövde bölümüne overflow-y-auto (başlık + footer sabit); mobilde alttan açılan sayfa (Sheet) kullanımı.
- [orta · bilgi-mimarisi] Kartta karar verdirecek bilgi yok: doluluk yalnız '8 / 20' metni (çubuk, yüzde yok), 'Öğretmen atanmadı' sönük gri metin (sorun gibi okunmuyor), Sabah/Öğle grubu formda girilebildiği ve üst çubukta 'Sabah: 13 · Öğle: 14' sayaçları olduğu halde hiçbir sınıf ekranında gösterilmiyor. Müdür sınıf listesinde hangi sınıfın dolmak üzere ya da öğretmensiz olduğunu tek bakışta göremiyor. — kanıt: apps/web/src/routes/classes/index.tsx (ClassCard: shift kullanılmıyor, formatDoluluk metin); tarama-acik/yonetici/classes-1280.jpeg — öneri: Kartta IlerlemeCubugu ile doluluk (≥90% turuncu, aşımda kırmızı), grup etiketi (accent pill), öğretmen avatarları; öğretmensiz sınıf için warning Badge.
- [orta · ux] Sınıf formunda Eğitim Yılı serbest yazılıyor ('2026-2027' kalıbı, hata ancak gönderimde), oysa indirim/ek kalem formunda aynı alan seçmeli ve sistemde cari yıl ayarı var. Yaş Grubu serbest metin: şube dağıtımı SQL'i yalnız '5-6 yaş' desenini ayrıştırıyor ('5–6 yaş', 'Büyükler' sessizce yok sayılır) ve formda hiçbir ipucu yok. Kapasite için sayısal klavye ipucu yok; diyalogda İptal düğmesi yok. — kanıt: apps/web/src/features/classes/components/class-form-dialog.tsx (academicYear Input, ageGroup Input, capacity Input, DialogFooter yalnız Kaydet); packages/shared/src/classes.ts; packages/shared/src/yas-grubu.ts (YAS_GRUBU_DESENI); apps/web/src/features/fees/components/fee-adjustment-dialog.tsx (yıl Select) — öneri: Eğitim yılı seçmeli (cari yıl + sonraki); yaş grubu iki sayı seçici ('3' – '4' yaş) ve çıktısı desene uygun üretilsin; kapasite inputMode='numeric'; İptal düğmesi.
- [düşük · tutarlilik] Kapasite dili çelişiyor: sınıf kartı/detayı 'Kapasite aşıldı' rozetini yalnız sayı kapasiteyi AŞINCA (>) gösteriyor; Öğrenci Ekle formu sınıf TAM dolduğunda (>=) 'Kapasite aşıldı — yine de ekleyebilirsiniz.' uyarısı veriyor. — kanıt: apps/web/src/features/classes/messages.ts (isKapasiteAsimi); apps/web/src/features/children/components/child-form.tsx (kapasiteDolu >=) — öneri: İki durum, iki metin: 'Sınıf dolu (20/20)' ve 'Kapasite aşıldı (21/20)'; tek yardımcıdan türet.
- [düşük · gorsel] Görüntüde dört sınıf rozeti de aynı turkuaz; renk 'class-N' token'ından okunuyor ve boşsa 1'e düşüyor (seed verisinde renk atanmamış olabilir). Gerçek veride rengin oluşturma anındaki sınıf sayısına göre otomatik atanması ve formda seçilememesi, rengi ayırt edici bir kimlik olmaktan çıkarır (silinen sınıftan sonra çakışır). — kanıt: tarama-acik/yonetici/classes-1280.jpeg; apps/web/src/routes/classes/index.tsx (colorIndex = classes.length % 6 + 1); apps/web/src/features/classes/api.ts (toColorIndex varsayılan 1) — öneri: Formda 6 renk örneği seçici (yeni sınıfa kullanılmayan ilk renk önerilsin); renk yalnız dekoratif değil kartın üst şeridinde kullanılsın.
- [düşük · metin] Öğretmen görünümünde açıklama 'Eğitim yılına göre sınıflar, kapasite ve öğretmen ataması.' (öğretmenin atama yetkisi yok) ve boş durum geçmiş yıl seçiliyken de 'Henüz sınıf yok / İlk sınıf eklendiğinde...' diyor. Sidebar alt kartında öğretmen rol rozeti ('Öğretmen') yeşil üstüne koyu yeşil olduğundan görünmez (layout bulgusu, bu ekranda görünür). — kanıt: apps/web/src/features/classes/messages.ts (liste.aciklama, liste.bos); tarama-acik/ogretmen/classes-1280.jpeg (kırpma p02-ogretmen-rol-rozeti.jpg) — öneri: Rol bazlı açıklama ('Sınıfınız ve öğrencileri'); boş durumda yıl adı ('2025-2026 için sınıf yok'); rol rozeti metin kontrastı.

**Yeniden düzenleme fırsatları:**

- Başlık altında özet şeridi: 'Toplam 4 sınıf · 28 öğrenci · Doluluk %57' + yıl seçici sağda; Sabah/Öğle için çip filtreleri.
- Sınıf kartı: üstte renk şeridi + sınıf adı (H3, rozet değil), yaş grubu ve grup çipi; ortada IlerlemeCubugu 'Doluluk 8/20'; altta öğretmen avatar yığını (ya da turuncu 'Öğretmen yok' uyarısı) ve hızlı eylemler (Yoklama al · Öğrenciler).
- Alternatif tablo görünümü (kart/tablo geçişi): ad, yaş grubu, grup, doluluk çubuğu, öğretmen, kampüs — çok sınıflı okullarda tarama hızı.
- Sınıf formu: yıl seçmeli, yaş grubu iki seçici, renk örnekleri, kapasite numaralı; mobilde alttan Sheet, İptal + Kaydet yapışkan altlık.
- Kural notu: IlerlemeCubugu zaten components/ui'da (evrak ekranında kullanılıyor) — yeni bileşen gerekmez; durum rengi için Badge 5 ton kuralı korunur.

**Görüntü notları:** Açık 1280/768/375 ve koyu 1280 görüntülerine bakıldı (ayrıca ogretmen/classes-1280). 1280'de 3 sütunlu kart ızgarası, kartlar ferah ama içerik 4 satır küçük metin (rozet, yaş grubu, 'X / Y', öğretmen); sayfanın %70'i boş. 768'de 2 sütun, 375'te tek sütun dört kart (her biri ≈ 160 px). Yıl seçicisi tek başına ayrı satırda. Koyu tema tutarlı ve okunaklı. Korunacaklar: yıl seçicinin URL'de olması (?yil=), geçmiş yılda ekleme kapanması, kampüs pill'i yalnız gerektiğinde, kartın tamamının bağlantı olması, 'Kapasite aşıldı' uyarısının engellememesi.

### /classes/:id — Sınıf adı (ClassBadge pill'i içinde, ör. 'Lale'); yükleniyor/hata dalında 'Sınıflar'

**Roller:** Kurucu/Yönetici (class.manage) — Düzenle, Sınıfı Sil, öğretmen atama/kaldırma, Dışa aktar, Öğrenci Ekle, Öğretmen — salt okunur + Dışa aktar (Öğrenci Ekle yok), Muhasebe — '/' yönlendirmesi; Veli — /portal/parent · **Amaç:** Tek sınıfın bilgisini, öğretmenlerini ve öğrencilerini görmek; öğretmen atamak, sınıfı düzenlemek ya da arşivlemek, öğrenci listesini dışa aktarmak.

**Dosyalar:** `apps/web/src/routes/classes/detail.tsx`, `apps/web/src/features/classes/components/class-form-dialog.tsx`, `apps/web/src/features/classes/disa-aktarim.ts`, `apps/web/src/features/classes/api.ts`, `apps/web/src/features/classes/messages.ts`, `apps/web/src/features/children/api.ts`

**Başlık şeridi:** açıklama yok; eylemler: Düzenle (secondary; class.manage) · Sınıfı Sil (dangerSecondary; class.manage) · Dışa aktar (menü; herkes; öğrenci sorgusu bitmeden/hatada kapalı)

**Gezinme:** sekmeler — (yok); alt gezinme: Geri/ekmek kırıntısı yok; sınıf listesine yalnız yan menü/geri tuşu. Öğrenci adı bağlantısı /children/:id; 'Öğrenci Ekle' /children/new (state.classId); 'Tümünü öğrenci listesinde gör' süzgeçsiz /children.

**Bölümler (sırayla):**

1. Başlık: ClassBadge (pill) + 3 eylem
2. Bilgi kartları (sm:3 sütun): Yaş Grubu · Eğitim Yılı · Doluluk ('8 / 20' + [Kapasite aşıldı])
3. Öğretmenler kartı: liste (ad + Kaldır) ya da 'Öğretmen atanmadı' + atama satırı (Öğretmen seç + Ata) ya da 'Önce personel davet edin.' + 'Personel sayfasına git'
4. Sınıfın Öğrencileri kartı: Öğrenci Ekle + isim listesi (ad bağlantısı + yaş) + 'Tümünü öğrenci listesinde gör' (25'ten fazlaysa)
5. Diyaloglar: Sınıfı Düzenle (ClassFormDialog), Sınıfı sil (ConfirmDialog 'Sil')

**Eylemler:**

- **Düzenle** (secondary; Başlık şeridi): ClassFormDialog düzenleme modu — koşul: class.manage
- **Sınıfı Sil** (dangerSecondary; Başlık şeridi): ConfirmDialog (danger) 'Sil'/'Vazgeç' → deleteClass (arşivler), /classes'a döner — koşul: class.manage
- **Dışa aktar** (menü (secondary tetik); Başlık şeridi, en sağ): Sınıfın TÜM öğrencilerini Excel/CSV/PDF olarak çıkarır (veli telefonu yok) — koşul: Yükleniyor/hata/boşta kapalı, neden title'da
- **Kaldır (öğretmen)** (ghost (md); Öğretmen satırı): removeTeacher; onay YOK, liste ve detay tazelenir — koşul: class.manage
- **Öğretmen seç / Ata** (select + primary (md); Öğretmenler kartı): assignTeacher; kampüs uyuşmazlığında 'Bu öğretmen sınıfın kampüsüne atanmamış...' hatası — koşul: class.manage ve atanmamış öğretmen var
- **Personel sayfasına git** (link; Öğretmenler kartı): Ayarlar > Hesaplar — koşul: Atanabilecek öğretmen yoksa
- **Öğrenci Ekle** (primary (sm); Öğrenci kartı başlığı): /children/new, sınıf önseçili (state.classId) — koşul: child.create
- **Ad bağlantısı** (link; Öğrenci satırı): /children/:id
- **Tümünü öğrenci listesinde gör** (link; Öğrenci kartı altı): /children (SÜZGEÇSİZ) — koşul: nextCursor dolu (>25)

**Veri giriş alanları:**

- Sınıfı Düzenle › **Sınıf Adı, Yaş Grubu, Kapasite, Eğitim Yılı, Grup, Kampüs** (özel, zorunlu): /classes ile aynı classFormSchema (ad ve yıl zorunlu; kapasite pozitif; kampüs çoklu okulda zorunlu) — Mevcut değerler ön dolu; grup (shift) yalnız burada görünür/değişir
- Öğretmen atama › **Öğretmen seç** (select, zorunlu): Yalnız henüz atanmamış öğretmenler; seçilmeden 'Ata' kapalı — Arama yok (çok personelde uzun liste)

**Listeler:**

- **Öğretmenler** — sütunlar: Ad soyad, Kaldır; süzgeçler: —; sıralama: api sırası; sayfalama: Yok; kart dönüşümü: Zaten satır; satır eylemleri: Kaldır (onaysız)
- **Sınıfın Öğrencileri** — sütunlar: Ad soyad (bağlantı), Yaş; süzgeçler: —; sıralama: created_at azalan (kayıt sırası; alfabetik değil); sayfalama: Yalnız ilk 25; devamı için süzgeçsiz /children bağlantısı; toplam sayı yok; kart dönüşümü: Zaten satır listesi; satır eylemleri: Yok (taşı/çıkar eylemi yok)

**Dört durum:** yükleniyor — Sayfa: iskelet (başlık, 3 kart, blok) 'Sınıflar' başlığı altında. Öğrenci kartı: yükleniyor GÖSTERİLMEZ — boş liste çizilir; öğretmen atama satırı yükleme bitene kadar gizli.; boş — Öğretmen: 'Öğretmen atanmadı'; öğrenci: 'Bu sınıfta henüz öğrenci yok'.; hata — Sayfa: 'Sınıflar yüklenemedi' + Tekrar dene (silinmiş sınıfta da aynı). Öğrenci sorgusu hatasında kart sessiz kalır (mesaj ve yeniden dene yok); yalnız Dışa aktar 'Veriler yüklenemedi' ipucuyla kapanır.; yetkisiz — parent/accounting: UnauthorizedState (guard önce yönlendirir).

**Bulgular:**

- [yüksek · gorsel] Sayfanın H1'i küçük bir ClassBadge pill'i ('Lale'): ekranın en üst başlığı bir etiket gibi görünüyor, 'Sınıf', eğitim yılı, grup ya da kampüs bağlamı yok; sayfa başlıksız ve odaksız. Geri/ekmek kırıntısı da yok. — kanıt: apps/web/src/routes/classes/detail.tsx (PageContainer title = <ClassBadge className='h-8 px-3 text-body'/>); tarama-acik/yonetici/classes_id-1280.jpeg; tarama-acik/yonetici/classes_id-375.jpeg — öneri: H1 gerçek başlık metni ('Lale Sınıfı') + yanında renk noktası; altında 'Yaş 5-6 · 2026-2027 · Sabah Grubu · Kampüs'; '← Sınıflar' bağlantısı.
- [yüksek · islev] 'Öğrenci atama' yok: öğrenci listesi salt okunur isim+yaş satırları. Yalnız 'Öğrenci Ekle' var, o da SIFIRDAN yeni öğrenci kaydı açıyor. Mevcut bir öğrenciyi bu sınıfa eklemek, sınıftan çıkarmak ya da başka sınıfa taşımak için öğrenciyi açıp Düzenle > Sınıf demek (ya da Şube Dağıtımı sihirbazı) gerekiyor. Sınıf yönetiminin çekirdek eylemi bu ekranda eksik. — kanıt: apps/web/src/routes/classes/detail.tsx (Sınıfın Öğrencileri kartı: satır eylemi ve ekleme seçicisi yok); apps/web/src/features/classes/messages.ts (cocuklar.ekle 'Öğrenci Ekle') — öneri: Kartta 'Öğrenci ata' (arama kutulu birleşik seçici: sınıfsız ve diğer sınıftaki öğrenciler), satırda ⋯ menü (Başka sınıfa taşı, Sınıftan çıkar); toplu seçim.
- [orta · ux] 'Tümünü öğrenci listesinde gör' bağlantısı sınıf süzgeci taşımayan /children'a gidiyor (liste süzgeci URL'den okunmuyor); yalnız ilk 25 öğrenci kayıt sırasıyla (alfabetik değil) listeleniyor, toplam sayı gösterilmiyor. Öğrenci kartı yüklenirken ve hata verdiğinde hiçbir şey çizmiyor (ne iskelet ne hata): sorgu hatası boş sınıf gibi okunuyor. — kanıt: apps/web/src/routes/classes/detail.tsx (childrenQuery: yükleniyor/hata dalı yok; tumunuGor <Link to='/children'>); apps/web/src/features/children/api.ts (created_at sırası) — öneri: Bağlantı ?sinif=<id> taşısın (liste süzgeci URL'e geçince); kartta 'Öğrenciler (8)' sayısı ve alfabetik sıra; kart içinde yükleniyor iskeleti ve hata + Tekrar dene.
- [orta · ux] Öğretmen 'Kaldır' ghost düğmesi onay istemeden anında atamayı kaldırıyor; yanlış tıklama yoklama yetkisini sessizce düşürür. Öğretmen seçici arama içermiyor. — kanıt: apps/web/src/routes/classes/detail.tsx (removeMutation.mutate doğrudan onClick) — öneri: Kaldır için geri alınabilir toast ('Demo Öğretmen kaldırıldı — Geri al') ya da ConfirmDialog; seçiciye arama.
- [orta · tutarlilik] Yıkıcı eylem adlandırması tutarsız: sınıfta 'Sınıfı Sil' (onay 'Sil') ama metin 'arşivlenir ve listelerde görünmez' diyor; öğrencide aynı mekanizma 'Öğrenciyi Arşivle'. Onay metni sınıftaki öğrencilerin ne olacağını (sınıfsız mı kalır, silinemez mi) söylemiyor. — kanıt: apps/web/src/features/classes/messages.ts (detay.sinifiSil, sil.aciklama/onayla); apps/web/src/features/children/messages.ts (detay.sil 'Öğrenciyi Arşivle') — öneri: Fiili tek sözlüğe bağla ('Sınıfı arşivle'); onay metnine 'Bu sınıftaki 8 öğrenci sınıfsız kalacak' gibi etki satırı.
- [orta · gorsel] Üç bilgi kartı (Yaş Grubu, Eğitim Yılı, Doluluk) ağır kart kromuyla yalnız bir değer taşıyor; 375'te her biri ≈ 90 px, toplam ≈ 300 px. Doluluk çubuğu yok, Grup (Sabah/Öğle) ve kampüs hiç yok. Masaüstünde içerik tek sütunda, alt ≈ 1.100 px boş; öğrenci listesi ile öğretmen kartı yan yana değil. — kanıt: tarama-acik/yonetici/classes_id-1280.jpeg; tarama-acik/yonetici/classes_id-375.jpeg; apps/web/src/routes/classes/detail.tsx (grid sm:grid-cols-3 Card'lar) — öneri: Bilgileri başlık altı tek satır özetine al, doluluk için IlerlemeCubugu; ana alanı iki sütun yap: solda öğrenci tablosu, sağda Öğretmenler + Kapasite.
- [düşük · ux] Sınıf diyaloğundaki bulgular (serbest eğitim yılı, yaş grubu deseni, kapasite girişi, İptal yok, diyalog taşması) bu ekranda Düzenle için de geçerli (ayrıntı /classes kaydında). 'Öğrenci Ekle' küçük (sm) yeşil düğme sayfa düzeyindeki birincil eylemlerden farklı ağırlıkta. — kanıt: apps/web/src/features/classes/components/class-form-dialog.tsx; apps/web/src/routes/classes/detail.tsx (Button size='sm') — öneri: Bkz. /classes önerileri; öğrenci kartında birincil eylem 'Öğrenci ata' birleşik seçicisi olsun.

**Yeniden düzenleme fırsatları:**

- Başlık: renk noktası + 'Lale Sınıfı' (H1), altında 'Yaş 5-6 · 2026-2027 · Sabah Grubu', sağda birincil 'Öğrenci ata', ikincil 'Düzenle', ⋯ (Dışa aktar, Sınıfı arşivle).
- İki sütun: solda 'Öğrenciler (8/20)' tablosu (avatar, ad, yaş, bugünün yoklaması, birincil veli Ara, satır ⋯: taşı/çıkar), üstünde arama ve çoklu seçimle toplu taşıma; sağda Öğretmenler (avatar + ad + kaldır geri al toast'u, arama kutulu atama) ve Kapasite (IlerlemeCubugu + uyarı).
- Hızlı bağlantılar: 'Bugün yoklama al', 'Günlük rapor yaz', 'Sınıfın velilerine duyuru' (mevcut rotalara derin bağlantı).
- Boş sınıf: 'Bu sınıfa öğrenci atayın' birincil CTA'sı + Şube Dağıtımı sihirbazı bağlantısı.
- Kural notu: birleşik seçici Popover + Input ile bağımlılıksız kurulabilir; yeni bileşen (OgrenciSecici) için showcase + design-guard gerekir.

**Görüntü notları:** Açık 1280/768(yalnız metrik)/375 ve koyu 1280 görüntülerine bakıldı. 1280'de sol üstte küçük 'Lale' pill'i (başlık gibi değil, etiket gibi), sağda Düzenle · Sınıfı Sil · Dışa aktar; altta üç yan yana bilgi kartı; sonra Öğretmenler kartı ('Öğretmen atanmadı', 'Öğretmen seç' + soluk 'Ata'), sonra Sınıfın Öğrencileri (sekiz isim, yaş sağda, kartın sağ üstünde küçük yeşil 'Öğrenci Ekle'); alt yarı boş. 375'te üç bilgi kartı alt alta tam genişlik, Dışa aktar ayrı satıra düşüyor. Koyu temada düzen aynı, devre dışı 'Ata' soluk yeşil. Korunacaklar: öğretmen atamasında kampüs uyuşmazlığı hatasının açıklayıcı metni, sınıfın TÜM öğrencisini dışa aktarma (yalnız ekrandaki 25 değil), kapasite aşımının engellememesi, sıfır personel durumunda yönlendirici bağlantı.

