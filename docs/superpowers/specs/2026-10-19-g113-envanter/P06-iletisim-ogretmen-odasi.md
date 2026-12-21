# P06 — İletişim: duyurular (4–5 sekme), duyuru oluştur, mesaj merkezi, eğitim takvimi, günlük akış bülteni, öğretmen odası (7 sekme)

> G113 keşif envanteri · 2026-10-19 · Sonnet 5.5 (max efor) salt-okuma denetimi, Opus 5.5 sentezi ayrı (tasarım belgesi §2.3). Okunan dosya: 88 · bakılan görüntü: 40 · ekran: 12 · bulgu: 69. Bu belge tarihli bir kayıttır (bulgular doğrulanmadan plana girmez; çürütme aşaması tasarım belgesinde).

## Ortak desenler

- İYİ (korunmalı) — Sekme çubuğu: components/ui/sekme-cubugu.tsx gerçek tablist (roving tabindex, ok/Home/End tuşları, aria-controls + panel öznitelikleri), aktif sekmeyi görünür alana kaydırma, taşmada kenar solması, dokunmatikte kaydırma çubuğunu gizleme; sekme durumu ?sekme= ile URL’de (replace), geçersiz değer güvenle varsayılana düşüyor. Duyurular, Öğretmen Odası ve Servis aynı bileşeni paylaşıyor.
- İYİ (korunmalı) — Dört durum disiplini ve rol-duyarlı yüzey: her ekranda iskelet/boş/hata(+Tekrar dene)/yetkisiz dalı; mutasyon hataları merkezî mapXError ile jargonsuz Türkçe toast; yazma yetkisi olmayan rol (yönetici × ilaç/gelişim/mesaj) için RPC reddine bırakmadan açıklayıcı salt-okunur not; kategori etiketleri accent-pill, durumlar Badge (Taslak/Yayınlandı) kuralına uygun.
- İYİ (korunmalı) — Veri/format hijyeni: tüm metinler messages.ts sözlüklerinde; İstanbul saat dilimi sabit; tr-TR tarih/sayı; soft delete + ConfirmDialog; rıza/KVKK farkındalığı (sağlık rızası kapısı, foto rıza boşluğu uyarısı); Realtime + poll güvencesi; yazdırma anteti, G109 ‘Dışa aktar’ (takvimde), tablodan karta dönüşen Analitik tablosu, sohbette gün ayracı + İletildi/Okundu tikleri + mobil ‘Konuşmalara dön’.
- KÖTÜ — Tipografi/yoğunluk: tarama ölçümüne göre metin öğelerinin %67–92’si 12 px (Oluştur 119/129, Takvim 180/222, Gelişim 87/99, İlaç 79/118); sekme etiketleri, form etiketleri, rozetler, kart içerikleri ve ‘sm’ düğmeler caption boyutunda, gövde 15 px. Sekme düğmeleri 37 px, ham ‘Kullan’ düğmesi 36×17 px. Öneri: caption 13 px, 12 px yalnız üçüncül bilgiye; dokunmatik hedef ≥44 px (§9.2 12 px taban kararı kullanıcıya ait).
- KÖTÜ — Alan sınırı kontrastı: Input/Textarea/Select/Radio/Checkbox sınırı natural-border (açık ≈1.24:1, koyu ≈1.20:1; app.css K1 notu ‘kapı karşılanmıyor, bilinçli geri alındı’) — WCAG 1.4.11’in 3:1 eşiğinin çok altında; koyu temada formlar (Başlık/İçerik, radyo daireleri, aramalar) kart zeminine karışıyor. Düğme kenarlığı G101’de natural-border-strong’a çıkarıldı, alanlar çıkarılmadı. Öneri: alan sınırını strong’a ya da dolgulu alana taşı (Tema v2 K1 kararı kullanıcıya ait).
- KÖTÜ — Her şey beyaz kart: bölümler kart, kart içinde kart (Oluştur: form kartı + iki şablon kartı + iç kartlar + iç kaydırma; İlaç: kart içinde kenarlıklı akordeon satırları; Takvim: stat/filtre/etkinlik/MEB kartları), sekme adı kart başlığında tekrar (İlaç Takibi, Gelişim Raporu), her başlıkta ikon. Hiyerarşi düz; yoğun listeler (duyuru, mesaj, etkinlik, rapor) satır yerine kart yığını. Öneri: ayraçlı satırlar; kartı yalnız bağımsız nesnelere ayır.
- KÖTÜ — Başlık hiyerarşisi: Pano ve Takvim H1→H3, Oluştur H1→H4, İncele önizlemesi ikinci H1; tarama ‘h1≠1’ ölçümü yalnız açılış durumunu gördüğü için bunu yakalamıyor.
- KÖTÜ — Büyük harf + tracking-widest (KONUŞMALAR, ÖĞRENCİLER, İlaç Verildi Kaydı, Dönem Özeti): §9.4 md.14 yasağı var ama design-guard’ın BANNED_TRACKING regex’i yalnız tracking-wide(r)? eşleştiriyor, tracking-widest’i yakalamıyor; ham button istisna listesi ‘(mevcut)’ gerekçesiyle büyümüş (şablon kartı/‘Kullan’, foto küçük resmi, konuşma satırı).
- KÖTÜ — Uzun/kritik formlarda yapışkan eylem çubuğu, otomatik kayıt, karakter sayacı, kaydedilmemiş değişiklik uyarısı ve ‘İptal’ yok (Duyuru Oluştur, Günlük Akış, Gelişim); Günlük Akış’ta sınıf/tarih değişince form uyarısız sıfırlanıyor.
- KÖTÜ — Sessiz kırpma, sayfalama yok: duyuru Pano 20 (istatistik de bu 20’den), mesaj akışı İLK 100 (en yeniler kesilir), Mesaj Merkezi 100, ilaç 300 / geçmiş 30, gelişim raporu 200, şube taslağı 10 — hiçbirinde ‘daha fazlası var’ göstergesi ya da ‘daha fazla yükle’ yok.
- KÖTÜ — Dil tutarsızlıkları: üç nokta karakteri (‘...’ ve ‘…’), yetkisiz başlığı ‘görme’ vs ‘görüntüleme’, hedef kitle için üç sözlük (Herkes/Herkese Açık/Genel), ‘Hedef / Okuyan’ ile ‘okuyan/toplam’, başarı bildirimi dili (toast ↔ 4 sn satır içi bant), sekme/menü/H1 adları (Galeri ↔ Foto & Video Galerisi; Günlük Akış ↔ Öğretmen Odası).
- KÖTÜ — Türkçe arama üç farklı davranışta: duyuru turkishSearchVariants, konuşma toLocaleLowerCase(‘tr-TR’), takvim ve ilaç düz toLowerCase (‘İpek’, ‘İdari’ bulunmuyor); ortak yardımcı yok.
- KÖTÜ — Eylem yoğunluğu: satır başına metinli ghost düğmeler (İncele / Yazdır, Duyuruyu Sil, Düzenle, Sil, Görüntüle) 375 px’te sarıyor ve yıkıcı eylem nötr görünüyor; ⋯ menüsü kalıbı (dropdown-menu mevcut) bu bölümde hiç kullanılmıyor.
- KÖTÜ — Yer tutucu/ara durumlar: sınıf seçilmemişken Galeri’de boş sayfa; Toplu İletişim ‘Yakında’ (kullanıcı kararıyla kalıyor) ama sekme etiketinde işaret yok; Yoklama sekmesi içeriksiz geçiş kartı; otomatik açılan Takvim hatırlatıcı modalı.
- NOT (bu bölüm dışı, kabuk) — Koyu temada sidebar’ın dikey gradyanı (teal→lacivert→kahve) ve açık temada öğretmen rol rozetinin yeşil zemin üstünde yeşil metinle okunmaması gözlendi; sidebar/topbar bölümünde ele alınmalı.

## Modül notu

İletişim bölümü işlevsel olarak geniş (duyuru + şablon + analitik, mesajlaşma, takvim, günlük bülten, galeri, ilaç, gelişim raporu, şube taslakları) ve mühendislik disiplini yüksek: erişilebilir sekme çubuğu, dört durum, rol-duyarlı yüzeyler, sözlük tabanlı Türkçe metin, rıza/KVKK farkındalığı korunmalı. Ancak ‘günümüz profesyonel B2B’ çıtasının altında kaldığı üç katman var. (1) VERİ GÜVENİLİRLİĞİ — kullanıcıya söylenmeyen kırpmalar ve eksik uygulanan kurallar: mesaj akışında en yeni mesajların kesilmesi (kritik), Pano’nun 20 kayıt tavanı ve ona bağlı istatistikler, ‘Sınıflar’ hedefinin veli tarafında uygulanmaması, ilaç geçmişinde tarih olmaması, yayımlı bültende ‘Taslak Kaydet’ etiketi, Türkçe ‘İ’ aramaları — bunlar tasarımdan önce kapanmalı. (2) BİLGİ MİMARİSİ — sekmeler içerik türlerini karıştırıyor (liste/eylem/mod/rapor/yer tutucu), Öğretmen Odası üç işin torbası ve 7. sekmesi hiçbir masaüstü genişliğinde görünmüyor, aynı mesaj verisi iki yerde iki modelle (Mesaj Merkezi ↔ Mesajlar sekmesi) sunuluyor, ‘Takvim’ aslında liste. (3) GÖRSEL DİL — 12 px etiketli beyaz kart yığını, ≈1.2:1 alan sınırları, tekrar eden başlıklar, satır başına metinli ghost düğmeler, otomatik açılan modal; koyu tema çalışıyor ama formlar kayboluyor. Önerilen yön: iletişimi ‘gelen kutusu + yayın + takvim’ modeline oturtmak — satır tabanlı akışlar, master–detail drawer’lar, yapışkan eylem çubukları, ay/ajanda takvimi, ‘Bugün’ odaklı Öğretmen Odası, tek Türkçe-güvenli arama ve tek sözlük. Üç tasarım kararı kullanıcıya ait ve önerilerin bir kısmı bunların gevşetilmesini gerektirir: Tema v2 ‘prototip bire bir’ paleti ve bilinçli AA-altı alan sınırı (K1), 12 px taban tipografi (§9.2) ve dolu-hap sayfa sekmesi dili (§9.4 md.13). Yeniden önerilmeyecekler listesine (QR kiosk, /reminders/rules ‘Yakında’, /transport sekmesi, aidat kartı düzeni, Gemma dışı AI, dal/PR akışı) ve ‘Yakında yer tutucuları kalır’ kararına dokunulmadı.

## Ekranlar

- /announcements — Duyurular (owner (Kurucu): 5 sekmenin tamamı; tüm duyuruları silebilir, admin (Yönetici): owner ile aynı, teacher (Öğretmen): Pano · Oluştur · İncele · Toplu İletişim (Analitik sekmesi gizli); yalnız kendi duyurusunu ve şablonunu siler, accounting (Muhasebe): erişemez — RequireNotAccounting sessizce ‘/’ sayfasına yönlendirir, parent (Veli): erişemez — RequireStaff /portal/parent’a yönlendirir (duyuruları portalda okur)) · 18 eylem · 10 alan · 4 liste · 18 bulgu
- /announcements/new — Duyurular (owner (Kurucu), admin (Yönetici), teacher (Öğretmen): announcement.publish olan roller formu kullanır, accounting (Muhasebe): ‘/’ sayfasına yönlendirilir; parent (Veli): /portal/parent’a yönlendirilir) · 3 eylem · 4 alan · 1 liste · 3 bulgu
- /messages — Mesajlar (owner (Kurucu), admin (Yönetici): messages.center — salt-okunur; yazamazlar (send_message yalnız teacher/parent), teacher (Öğretmen): URL ile gelirse UnauthorizedState; mesajlarını Öğretmen Odası › Mesajlar’da yazar, accounting (Muhasebe): ‘/’ sayfasına yönlendirilir; parent (Veli): /portal/parent’a yönlendirilir) · 1 eylem · 0 alan · 1 liste · 4 bulgu
- /calendar — Takvim (owner (Kurucu), admin (Yönetici): calendar.manage — etkinlik ekle/düzenle/sil, MEB aktar, teacher (Öğretmen): salt-okunur liste + Dışa aktar + Hatırlatıcı; ekle/düzenle/sil/Aktar gizli, accounting (Muhasebe): erişemez — ‘/’ sayfasına yönlendirilir (sayfa içi yetkisiz dalı savunma), parent (Veli): erişemez — /portal/parent’a yönlendirilir (portalda Etkinlikler kartı aynı veriyi okur)) · 12 eylem · 6 alan · 2 liste · 8 bulgu
- /portal/teacher — Öğretmen Odası (owner (Kurucu), admin (Yönetici): tüm sekmeler; Mesajlar/İlaç/Gelişim salt-okunur, Günlük Akış ve Galeri yazılabilir (bulletin.write / galeri yükleme), teacher (Öğretmen): tüm sekmeler, mesaj/ilaç/gelişim yazma yalnız teacher, accounting (Muhasebe): erişemez — RequireNotAccounting ‘/’ sayfasına yönlendirir (sayfa içi UnauthorizedState savunma), parent (Veli): erişemez — /portal/parent’a yönlendirilir) · 1 eylem · 0 alan · 0 liste · 5 bulgu
- /portal/teacher?sekme=yoklama — Öğretmen Odası (owner, admin, teacher (hepsi aynı kartı görür; yoklamayı /attendance’ta alır)) · 1 eylem · 0 alan · 0 liste · 2 bulgu
- /portal/teacher?sekme=mesajlar — Öğretmen Odası (teacher (Öğretmen): kendi sınıflarının konuşmalarını okur, yazar, okundu işaretler, owner (Kurucu), admin (Yönetici): tüm konuşmaları salt-okunur görür (form yerine bilgi notu; okundu işaretlenmez)) · 5 eylem · 2 alan · 2 liste · 4 bulgu
- /portal/teacher?sekme=galeri — Öğretmen Odası (teacher (Öğretmen): kendi sınıfı için fotoğraf/video yükler, kendi paylaşımını siler, owner (Kurucu), admin (Yönetici): tüm sınıflara yükler, herkesin paylaşımını silebilir (manage-media EF kapısı)) · 4 eylem · 7 alan · 1 liste · 4 bulgu
- /portal/teacher?sekme=gunluk-akis — Öğretmen Odası (teacher (Öğretmen): kendi sınıfı için bülten yazar, yayımlar, siler, owner (Kurucu), admin (Yönetici): bulletin.write ile tüm sınıflar için aynı yetki (yan menüde İletişim › Günlük Akış), accounting: erişemez (route guard); bulletin.write olmayan rolde UnauthorizedState) · 7 eylem · 11 alan · 2 liste · 6 bulgu
- /portal/teacher?sekme=ilac — Öğretmen Odası (teacher (Öğretmen): sınıfındaki çocuklar için ilaç verildi kaydı oluşturur (log_medication yalnız teacher), owner (Kurucu), admin (Yönetici): salt-okunur — kayıtları ve roster’ı görür, form yerine bilgi notu) · 3 eylem · 3 alan · 3 liste · 6 bulgu
- /portal/teacher?sekme=gelisim — Öğretmen Odası (teacher (Öğretmen): öğrenci+dönem seçer, yapay zekâ taslağı üretir, düzenler, kaydeder, yayınlar, owner (Kurucu), admin (Yönetici): salt-okunur — yayınlanmış raporları görüntüler, form yerine bilgi notu; taslakta eylem yok) · 7 eylem · 4 alan · 2 liste · 5 bulgu
- /portal/teacher?sekme=taslaklar — Öğretmen Odası (teacher (Öğretmen): yöneticinin paylaştığı şube dağıtımı taslaklarını salt-okunur görür; kendi sınıfları ‘Sınıfım’ ile işaretlenir, owner (Kurucu), admin (Yönetici): aynı salt-okunur görünüm (get_shared_distributions RPC’si teacher/owner/admin dışını reddeder)) · 0 eylem · 0 alan · 1 liste · 4 bulgu

### /announcements — Duyurular

**Roller:** owner (Kurucu): 5 sekmenin tamamı; tüm duyuruları silebilir, admin (Yönetici): owner ile aynı, teacher (Öğretmen): Pano · Oluştur · İncele · Toplu İletişim (Analitik sekmesi gizli); yalnız kendi duyurusunu ve şablonunu siler, accounting (Muhasebe): erişemez — RequireNotAccounting sessizce ‘/’ sayfasına yönlendirir, parent (Veli): erişemez — RequireStaff /portal/parent’a yönlendirir (duyuruları portalda okur) · **Amaç:** Okul yönetimi ve öğretmenlerin velilere/personele duyuru yayınlaması, geçmiş duyuruları araması, resmî yazı ya da pano formatında yazdırması ve (yönetici) okunma oranını izlemesi.

**Dosyalar:** `apps/web/src/routes/announcements/index.tsx`, `apps/web/src/features/announcements/components/sekme-cubugu.tsx`, `apps/web/src/features/announcements/components/istatistik-seridi.tsx`, `apps/web/src/features/announcements/components/sablon-kutuphanesi.tsx`, `apps/web/src/features/announcements/components/yazdir-onizleme.tsx`, `apps/web/src/features/announcements/components/yakinda-sekme.tsx`, `apps/web/src/features/announcements/components/analitik-sekmesi.tsx`, `apps/web/src/features/announcements/api.ts`, `apps/web/src/features/announcements/messages.ts`, `apps/web/src/features/analytics/components/donem-secici.tsx`, `apps/web/src/features/analytics/components/grafikler.tsx`, `apps/web/src/components/ui/sekme-cubugu.tsx`, `packages/shared/src/announcements.ts`, `packages/shared/src/announcement-templates.ts`

**Başlık şeridi:** açıklama var — "Okul duyuruları: yayınlama, yazdırma ve okunma takibi."; eylemler: Yeni Duyuru (primary; yalnız Pano sekmesinde, announcement.publish + en az bir duyuru varken; Oluştur sekmesine geçirir)

**Gezinme:** sekmeler Pano · Oluştur · İncele · Toplu İletişim (Yakında yer tutucusu) · Analitik (yalnız analytics.view: owner/admin; öğretmende 4 sekme) (SekmeCubugu); alt gezinme: yok (kart içinde Radix Tabs: şablon kategorisi süzgeci)

**Bölümler (sırayla):**

1. Başlık şeridi: H1 Duyurular + açıklama + Yeni Duyuru
2. SekmeCubugu: Pano · Oluştur · İncele · Toplu İletişim · Analitik (ikonlu dolu hap; ?sekme= derin bağlantı, replace)
3. Pano › İstatistik şeridi: 4 Stat (Toplam Duyuru, Bu Ay, Herkese Açık, Sınıfa Özel)
4. Pano › Süzgeç kartı: Ara + Hedef kitle Select
5. Pano › Duyuru kartları: başlık (h3), tarih, hedef pili, İncele / Yazdır, Duyuruyu Sil, tam gövde metni
6. Oluştur › Sol 2/3 form kartı (Başlık, İçerik, Hedef kitle, [Sınıflar]) + kartın dışında Yayınla
7. Oluştur › Sağ 1/3 Şablon Kütüphanesi kartı (açıklama, yer tutucu ipucu, 6 kategori segmenti, 8 hazır şablon, max-h-64 iç kaydırma)
8. Oluştur › Kayıtlı Şablonlarım kartı (Şablon olarak kaydet + kayıtlı şablon kartları: Kullan / Sil)
9. İncele › biçim seçici (Resmî Yazı / Pano Duyurusu) + Yazdır; A4 antetli önizleme (logo, okul, kampüs, belge adı, tarih, Belge No, başlık, gövde, alt bilgi)
10. Toplu İletişim › Hammer ikonlu kompakt ‘Yakında’ kartı
11. Analitik › DonemSecici + BlokKabugu (Excel’e aktar) + VeriTablosu (5 sütun; <768 px kart) + ‘Aylık yayın ve hedef kitle’ yığılmış çubuk grafik
12. Diyaloglar: Duyuruyu sil, Formun üzerine yazılsın mı?, Şablonu kaydet, Şablonu sil

**Eylemler:**

- **Yeni Duyuru** (primary; Başlık şeridi sağ (yalnız Pano)): Oluştur sekmesine geçirir — koşul: announcement.publish ve listede ≥1 duyuru
- **Pano · Oluştur · İncele · Toplu İletişim · Analitik** (sekme; SekmeCubugu): ?sekme= yazar (başlangıç sekmesinde parametre silinir) — koşul: Analitik: analytics.view
- **İncele / Yazdır** (ghost; Pano kartı sağ üst): Duyuruyu seçip İncele sekmesine geçer
- **Duyuruyu Sil** (ghost; Pano kartı sağ üst): ConfirmDialog (danger) → deleted_at ile soft delete — koşul: owner/admin ya da duyuruyu oluşturan
- **Filtreleri temizle** (secondary; Pano ‘Sonuç bulunamadı’ boş durumu): Arama ve hedef süzgecini sıfırlar — koşul: Süzgeç sonucu boş
- **Yeni Duyuru / Oluştur’a git / Pano’ya git** (primary; Pano ve İncele boş durumları (Pano’ya git: secondary)): Oluştur ya da Pano sekmesine geçirir — koşul: Oluştur: announcement.publish; Pano’ya git: duyuru var ama seçilmemiş
- **Tekrar dene** (primary; Pano/İncele hata EmptyState): Duyuru sorgusunu yeniler — koşul: Sorgu hatası
- **Yayınla** (primary; Oluştur formu altı (kartın dışı, sola yaslı)): createAnnouncement → anında yayın, toast, /announcements’a replace — koşul: announcement.publish
- **Şablon kartı (kategori + başlık + 2 satır gövde)** (secondary; Şablon Kütüphanesi (ham button, bekçi istisnası)): Başlık+içeriği forma yazar; form doluysa üzerine yazma onayı
- **Tümü · Toplantı & Etkinlik · Kayıt & Kabul · Mali İşler · Acil & Sağlık · Eğitim & Beslenme** (sekme; Şablon Kütüphanesi (Radix Tabs segment)): Hazır şablonları kategoriye göre süzer
- **Şablon olarak kaydet** (secondary; Kayıtlı Şablonlarım başlık satırı): Şablonu kaydet Dialog’unu açar — koşul: Başlık ve içerik dolu (aksi halde disabled)
- **Kullan (kayıtlı şablon)** (link; Kayıtlı şablon kartı (ham button, link görünümlü)): Forma uygular
- **Sil (kayıtlı şablon)** (ghost; Kayıtlı şablon kartı): ConfirmDialog (danger) → hard delete — koşul: owner/admin ya da şablon sahibi
- **Kaydet / Üzerine yaz** (primary; Şablonu kaydet Dialog / Formun üzerine yazılsın mı? ConfirmDialog): Şablonu kaydeder / mevcut metnin üzerine yazar
- **Resmî Yazı / Pano Duyurusu** (secondary; İncele araç çubuğu (iki Button; seçili olan primary)): Önizleme biçimini değiştirir (pano: halka + büyük harf başlık) — koşul: Seçili duyuru var
- **Yazdır** (primary; İncele araç çubuğu sağ): belgeAdiylaYazdir — tarayıcı yazdırma/PDF — koşul: Seçili duyuru var
- **Dönem (Bu ay … Özel aralık)** (menü öğesi; Analitik üstü Select): Rapor aralığını değiştirir; Özel’de iki DatePicker — koşul: analytics.view
- **Excel’e aktar** (secondary; Analitik kart başlığı sağ): Tek sayfalık xlsx (G109 Dışa aktar menüsü DEĞİL) — koşul: Veri hazır

**Veri giriş alanları:**

- Yeni duyuru (Oluştur) › **Başlık** (metin, zorunlu): zod announcementSchema: trim, min 1 ‘Başlık gerekli’, max 120 — Input’ta maxLength/sayaç yok; hata yalnız gönderimde
- Yeni duyuru (Oluştur) › **İçerik** (textarea, zorunlu): trim, min 1 ‘İçerik gerekli’, max 5000 — Sayaç yok; köşeli parantezli yer tutucu denetimi yok
- Yeni duyuru (Oluştur) › **Hedef kitle** (select, zorunlu): enum all\|classes\|staff (Herkes/Sınıflar/Personel); varsayılan Herkes — Alıcı sayısı gösterilmez
- Yeni duyuru (Oluştur) › **Sınıflar** (checkbox, zorunlu): Hedef=Sınıflar iken en az bir sınıf: ‘En az bir sınıf seç’; UUID biçim regex’i — Tümünü seç yok; sınıf yükleme hatasında satır içi uyarı + Tekrar dene
- Şablonu kaydet (Dialog) › **Şablon adı** (metin, zorunlu): announcementTemplateNameDialogSchema; ad ≤80; aynı ad: ‘Bu isimde bir şablon zaten var…’ — Başlık/içerik formdan taşınır
- Şablonu kaydet (Dialog) › **Kategori** (select, zorunlu): Hazır şablon kategorilerinden biri — Yeni kategori eklenemez
- Pano süzgeci › **Ara** (metin): Başlık+gövdede Türkçe i/İ/ı varyantlı alt dize (istemci) — Yalnız yüklenen 20 kayıtta arar
- Pano süzgeci › **Hedef kitle** (select): Tümü \| Herkes \| Sınıflar \| Personel — İstemci tarafı
- İncele › **Görünüm** (özel): Resmî Yazı \| Pano Duyurusu — İki Button; seçili durum aria ile bildirilmiyor
- Analitik › **Dönem** (select): 5 hazır dönem + Özel (iki DatePicker; kırpma uyarısı) — DonemSecici /reports/analytics ile paylaşımlı

**Listeler:**

- **Pano duyuru listesi** — sütunlar: Başlık, Yayın tarihi (gg.AA.yyyy), Hedef kitle pili, Gövde (tam), İncele / Yazdır, Duyuruyu Sil; süzgeçler: Ara (başlık+gövde), Hedef kitle; sıralama: published_at azalan (sunucu); kullanıcı sıralaması yok; sayfalama: YOK — en çok 20 kayıt; arama/istatistik yalnız bu 20 üzerinde; kart dönüşümü: Zaten kart; 375 px’te eylem etiketleri iki satıra sarıyor; satır eylemleri: İncele / Yazdır, Duyuruyu Sil
- **Analitik duyuru tablosu** — sütunlar: Başlık, Yayın tarihi, Hedef kitle, Hedef / Okuyan, Okunma oranı (çubuk + %); süzgeçler: Dönem; sıralama: RPC sırası (yayın tarihi azalan görünüyor); kullanıcı sıralaması yok; sayfalama: yok; kart dönüşümü: <768 px VeriTablosu → VeriKarti (başlık + hedef pili + 3 alan); satır eylemleri: —
- **Hazır şablonlar (8)** — sütunlar: Kategori, Başlık, Gövde (2 satır kırpma); süzgeçler: Kategori segmenti; sıralama: Sabit (kod sırası); sayfalama: yok; max-h-64 iç kaydırma; kart dönüşümü: 2 sütun ızgara (sm+), mobilde 1; satır eylemleri: Karta tıkla = forma uygula
- **Kayıtlı Şablonlarım** — sütunlar: Kategori, Ad, Başlık (2 satır), Kullan, Sil; süzgeçler: —; sıralama: created_at azalan; sayfalama: yok; kart dönüşümü: 2 sütun ızgara (sm+); satır eylemleri: Kullan, Sil

**Dört durum:** yükleniyor — Pano: 4 Stat iskeleti + 2 kart iskeleti; İncele: tek iskelet (h-96); Analitik: BlokKabugu ‘yükleniyor’; şablon listesi: 2 iskelet; sayfa kabuğu anında çizilir; boş — Pano: ‘Henüz duyuru yok’ + Yeni Duyuru; arama boşsa ‘Sonuç bulunamadı’ + Filtreleri temizle; İncele: ‘Henüz incelenecek bir duyuru yok’ / ‘Önce bir duyuru seçin’; Analitik: ‘Bu dönemde veri yok’; Kayıtlı Şablonlarım: ‘Henüz kayıtlı bir şablonunuz yok.’; Toplu İletişim: Yakında kartı; hata — Pano/İncele: EmptyState ‘Duyurular yüklenemedi’ + Tekrar dene; Analitik: ‘Duyuru analitiği yüklenirken bir sorun oluştu’; şablon listesi: role=alert kısa hata + Tekrar dene; sınıf listesi formda satır içi; mutasyon hataları toast; yetkisiz — Rota düzeyinde sessiz yönlendirme (muhasebe → ‘/’, veli → /portal/parent). Sayfa içi UnauthorizedState yalnız Oluştur (announcement.publish yok) ve Analitik (analytics.view yok; sekme zaten gizli, ?sekme=analitik Pano’ya düşer) — fiilen erişilemeyen savunma dalları

**Bulgular:**

- [yüksek · islev] Pano yalnız son 20 duyuruyu yükler; sayfalama ve ‘daha fazla’ yok. Arama, hedef süzgeci ve 4 istatistik kartı da yalnız bu 20 kayıt üzerinden çalışır: 21. duyurudan sonra ‘Toplam Duyuru’ hep ≤20 görünür ve eski duyurulara arayüzden ulaşılamaz. — kanıt: features/announcements/api.ts fetchAnnouncements (DEFAULT_LIST_LIMIT, çağrı limit vermiyor); routes/announcements/index.tsx query + roleFiltered; istatistik-seridi.tsx — öneri: Sunucu tarafı sayfalama (‘Daha fazla yükle’ ya da ay gruplu liste), aramayı sunucuda yap, sayımları ayrı sayım sorgusundan al; sınır dolunca ‘Eski duyurular’ bağlantısı göster.
- [yüksek · islev] Yayınlanan duyuru düzenlenemez; taslak, ileri tarihli yayın ve geri çekme yok. ‘Yayınla’ tek tıkla tüm hedef kitleye açar; yazım hatası için sil + yeniden oluştur gerekir ve okunma verisi kaybolur. Veritabanı güncellemeye zaten izin veriyor, arayüzde karşılığı yok. — kanıt: routes/announcements/index.tsx renderOlustur (tek ‘Yayınla’), kart eylemleri yalnız İncele/Sil; features/announcements/api.ts createAnnouncement (published_at=şimdi), güncelleme fonksiyonu yok — öneri: Düzenle (listede ‘düzenlendi’ damgası), taslak kaydet, zamanla, ‘Yayından kaldır’ (geri alınabilir arşiv).
- [yüksek · islev] ‘Sınıflar’ hedefi veli tarafında uygulanmıyor: veli portalı duyuruları filterAnnouncementsForRole(‘parent’) ile alır, bu yalnız ‘Personel’ hedefini eler; class_ids hiçbir yerde kesiştirilmiyor ve announcements_select RLS’i yalnız organizasyon + yayınlanmış koşulunu arıyor. Papatya sınıfına yazılan gezi izni Lale velisine de görünür; Analitik’teki ‘Hedef’ sayısı ise sınıf kesişimiyle hesaplanıyor — ekran ile rapor çelişir. — kanıt: features/parent-portal/api.ts useVeliDuyurular; features/announcements/api.ts filterAnnouncementsForRole; supabase/migrations/20260812110000_g20_lokasyon_rls.sql announcements_select; 20260924110000_g87_analytics_a.sql (istemci kesişimi notu) — öneri: Hedef/sınıf süzgecini sunucuda (RLS ya da RPC) uygula; formda ‘Bu duyuru X veliye ulaşacak’ önizlemesi göster. Veli tarafı o bölümde de raporlanmalı.
- [orta · ux] Yayınlamadan önce önizleme ve onay adımı yok: İncele sekmesi yalnız yayınlanmış duyuruyu gösterir, kaç kişiye gideceği bilinmez; hatalı duyuru geri çekilemediği için risk büyür. Varsayılan hedef kitle ‘Herkes’ (en geniş) ve öğretmen de tüm okula yayınlayabiliyor: yanlış hedef tek tıkla herkese gider. — kanıt: routes/announcements/index.tsx renderOlustur (defaultValues audience=all)/renderIncele; yazdir-onizleme.tsx (duyuru: yayınlanmış AnnouncementRow) — öneri: Formun yanında canlı önizleme (Resmî Yazı/Pano); ‘Yayınla’ → özet onayı (‘Tüm okul · 41 veli · 12 personel’); öğretmende varsayılan hedef kendi sınıfı.
- [orta · ux] Şablonlardaki köşeli parantezli alanlar ([Tarih], [Saat], [Gidilecek Yer]…) doldurulmadan yayınlanabilir; şema yalnız boş içeriği reddeder, ‘doldurmayı unutmayın’ ipucu bir kapı değil. — kanıt: features/announcements/messages.ts sablon.yerTutucuIpucu; packages/shared/src/announcements.ts announcementSchema (body yalnız min 1 / max 5000) — öneri: Gövdede köşeli parantezli alan kalmışsa yayın öncesi uyar; ilk alana odak/seçim; alanları vurgulu göster.
- [orta · metin] Hazır şablon metinleri okula özgü sabitler taşıyor: ‘2026-2027 eğitim-öğretim yılı’, ‘noter huzurunda’, ‘Valiliğimiz kararı’, imza olarak ‘Okul Müdürlüğü’ / ‘Kura ve Kesin Kayıt Komisyonu’. Çok kiracılı üründe eskimiş ya da yanlış bilgi yayınlama riski. — kanıt: packages/shared/src/announcement-templates.ts HAZIR_SABLONLAR — öneri: [Eğitim Yılı] ve [Okul Adı] okul ayarından otomatik dolsun; iddialı ifadeler çıkarılsın ya da okul seçsin.
- [orta · bilgi-mimarisi] Beş sekme dört ayrı türü karıştırıyor: liste (Pano), eylem (Oluştur), mod (İncele: seçim yokken boş ekran, seçim URL’de taşınmaz, yenilemede kaybolur), rapor (Analitik) ve yer tutucu (Toplu İletişim; etikette ‘Yakında’ işareti yok). Aynı forma üç yol var: Yeni Duyuru düğmesi, Oluştur sekmesi, ‘+ Yeni › Duyuru’. — kanıt: features/announcements/components/sekme-cubugu.tsx SEKMELER; routes/announcements/index.tsx renderIncele; components/layout/hizli-eylemler-katalog.ts DUYURU_EKLE — öneri: Pano + Analitik iki sekme; Oluştur bir Sheet, İncele sağ drawer; Toplu İletişim yer tutucusu kalacaksa (kullanıcı kararı G98) etikete ‘Yakında’ çipi.
- [orta · gorsel] 375 px’te kart eylemleri bozuluyor: ‘İncele / Yazdır’ ve ‘Duyuruyu Sil’ etiketleri ikişer satıra bölünüyor, ikon küçük kalıyor. 1280’de her satırda iki metinli ghost düğme gürültü yaratıyor; yıkıcı ‘Sil’ ile nötr ‘İncele’ görsel olarak ayrışmıyor. — kanıt: announcements-375.jpeg, announcements-1280.jpeg; routes/announcements/index.tsx (ghost Button size md ×2) — öneri: Satır sonunda ⋯ menüsü (İncele/Yazdır, Düzenle, Kopyala, Kaldır[danger]); kartın kendisi tıklanabilir.
- [orta · erisilebilirlik] Başlık hiyerarşisi atlıyor: Pano kartları H3 (araya H2 girmiyor), Oluştur’da şablon blokları H4; İncele önizlemesi duyuru başlığını sayfaya ikinci bir H1 olarak basıyor (tarama h1=1 ölçümü yakalayamadı çünkü seçili duyuru yoktu). — kanıt: routes/announcements/index.tsx (h3); sablon-kutuphanesi.tsx (h4); yazdir-onizleme.tsx (h1); metrics.json headings — öneri: Kart başlıkları h2, şablon blokları h2/h3; önizleme başlığı h2 (yazdırma stili korunur).
- [orta · erisilebilirlik] Kayıtlı şablonlardaki ‘Kullan’ ham button ve tarama ölçümüyle 36×17 px (24×24 asgarisinin bile altında); hazır şablon kartları da ham button. Sekme düğmeleri 37 px yükseklikte (dokunmatikte Button’lar 44 px). ‘Şablon olarak kaydet’ devre dışıyken nedeni yalnız title ile veriliyor; Button disabled:pointer-events-none olduğundan ipucu hiç görünmüyor. — kanıt: sablon-kutuphanesi.tsx; tests/design-guard.test.ts HAM_ETKILESIM_ISTISNALARI (‘mevcut’); components/ui/button.tsx; metrics.json (button 36x17 ‘Kullan’, sekmeler 37 px) — öneri: ‘Kullan’ı Button ghost sm (pointer-coarse:h-11) yap; şablon kartını Button asChild ile sar; SekmeCubugu’na dokunmatik dolgu ver; devre dışı nedenini aria-describedby ile görünür metin yap; bekçi istisnasını kaldır.
- [orta · tutarlilik] Analitik’te ‘Hedef / Okuyan’ sütunu ‘1 / 0’ gibi okunuyor (1 kişiden 0’ı mı okudu?); Günlük Akış sayacı ise okuyan/toplam sırasında (‘3/12 veli okudu’). Personel duyurusunda hücreler yalnız ‘—’ (neden takip edilmediği yazmıyor). — kanıt: features/announcements/components/analitik-sekmesi.tsx; features/bulletins/messages.ts okundu.sayacMetni — öneri: Tüm iletişim ekranlarında ‘okudu / hedef’ sırası (‘0 / 1 veli’); personel için ‘Takip edilmiyor’ ipucu.
- [orta · gorsel] Aylık grafikte ay ekseni ham ‘2026-10’; seri adları Genel/Sınıf/Personel (listede Herkes/Sınıflar/Personel); ‘Genel’ ve ‘Sınıf’ birbirine çok yakın iki yeşil (iki temada da); ‘Personel’e uyarı rengi (turuncu-kırmızı) verilmiş; rozet renkleri (yeşil/mor/turuncu) grafikle eşleşmiyor. Tek ay için yığılmış çubuk bilgi taşımıyor. — kanıt: features/analytics/components/grafikler.tsx DuyuruAylik (renk.bar/vurgu/uyari); announcements_sekme_analitik-1280.jpeg (açık+koyu) — öneri: Ay etiketi ‘Ekim 2026’; seri renkleri hedef rozetleriyle aynı aileden ve doğrudan etiketli; tek dönemde grafik yerine duyuru bazlı okunma çubukları.
- [orta · bilgi-mimarisi] Gösterge panosundaki ‘Son Duyurular’ kartı muhasebe dahil tüm personele ‘Tümünü gör’ bağlantısı veriyor; /announcements ise RequireNotAccounting ile ‘/’ sayfasına geri atıyor: muhasebe için ölü bağlantı. Muhasebe duyuruları (personel duyuruları dahil) hiçbir yerde okuyamıyor. — kanıt: routes/dashboard.tsx duyuruBolumu (isAccounting dalı dışında); routes/guards.tsx RequireNotAccounting; routes/router.tsx /announcements — öneri: Muhasebe için salt-okunur duyuru listesi aç ya da kartta bağlantıyı gizle; personel duyuruları muhasebeye ulaşsın.
- [düşük · metin] Aynı üç hedef kitle için üç ayrı söz dağarcığı: Herkes/Sınıflar/Personel (rozet, form), Herkese Açık/Sınıfa Özel (istatistik), Genel/Sınıf/Personel (grafik). ‘Herkes’in veli+personel olduğu hiçbir yerde yazmıyor. — kanıt: features/announcements/messages.ts hedef + istatistik; features/analytics/messages.ts grafik.duyuruAll/duyuruClasses/duyuruStaff — öneri: Tek sözlük: Tüm okul (veliler ve personel) · Seçili sınıflar · Yalnız personel; alıcı sayısı yanında.
- [düşük · metin] Silme onayı ‘Duyuru arşivlenir ve listede görünmez’ diyor ama arşiv görünümü ve geri alma yok (soft delete): vaat edilen özellik mevcut değil. — kanıt: features/announcements/messages.ts sil.aciklama; api.ts deleteAnnouncement (deleted_at) — öneri: ‘Duyuru kaldırılır ve velilere artık görünmez.’ yaz ya da gerçek arşiv + ‘Geri al’ toast’ı ekle.
- [düşük · ux] Oluştur formunda karakter sayacı yok, Başlık Input’unda maxLength yok (hata yalnız gönderimde), ‘Tümünü seç’ ve ‘İptal’ yok, form kartının başlığı yok (‘Yeni Duyuru’ sözlük anahtarı kullanılmıyor). Şablon kitaplığı formdan baskın: 6 kategori segmenti 3 satıra sarıyor, 8 şablonun ~4’ü görünüyor (max-h-64 iç kaydırma, son kart yarım kesik), mobilde formun altında sayfayı uzatıyor. — kanıt: routes/announcements/index.tsx renderOlustur; messages.ts form.baslik (kullanılmıyor); sablon-kutuphanesi.tsx; announcements_sekme_olustur-1280.jpeg / -375.jpeg — öneri: Sayaçlı alanlar, ‘Tüm sınıflar’ kısayolu, kirli formdan çıkarken uyarı; şablonlar ‘Şablondan başla’ Dialog/Sheet’inde (arama + kategori çipleri + önizleme).
- [düşük · ux] Pano kartı gövdeyi kırpmadan basıyor (5000 karaktere kadar); yazarı, hedef sınıf adlarını ve okunma oranını göstermiyor — sayfa açıklamasındaki ‘okunma takibi’ vaadi Pano’da görünmüyor. — kanıt: routes/announcements/index.tsx renderPano (whitespace-pre-wrap); messages.ts liste.aciklama — öneri: 3 satır kırp + ‘Devamı’; yazar adı; ‘Sınıflar: Papatya, Lale’; okunma mini çubuğu.
- [düşük · metin] Önizleme alt bilgisi hedef etiketini cümleye gömüyor: ‘Bu belge yalnızca herkes bilgilendirmesi amaçlıdır.’ (sınıflar/personel için de aynı kalıp) dilbilgisi olarak yanlış; antet belge adı (‘Duyuru — {başlık}’) ile H1 aynı başlığı iki kez basıyor; ‘Belge No’ UUID’nin ilk 8 hanesi. — kanıt: features/announcements/messages.ts incele.altBilgi/belgeAdi/belgeNo; yazdir-onizleme.tsx — öneri: Hedefe göre tam cümle (‘Bu duyuru okul velilerine iletilmiştir.’); belge numarası yıl+sıra no; başlığı tek yerde göster.

**Yeniden düzenleme fırsatları:**

- Pano’yu kart yığınından satır tabanlı akışa çevir: her satırda başlık + 2 satır özet, sağda hedef pili, göreli tarih (ipucunda tam tarih) ve okunma mini çubuğu (14/28); satıra tıklayınca sağ drawer’da tam metin, ‘okumayanlar’ listesi ve ‘Tekrar hatırlat’. Eylemler ⋯ menüsünde (İncele/Yazdır, Düzenle, Kopyala, Kaldır[danger]); kart başına gölge/kenarlık yerine ince ayraç.
- Oluştur’u Sheet’e taşı (components/ui/sheet.tsx mevcut): solda sayaçlı yazma alanı, sağda canlı önizleme (Resmî Yazı/Pano), altta yapışkan çubuk ‘Taslak kaydet · Zamanla · Yayınla’; yayın öncesi alıcı özeti (‘Papatya ve Lale · 41 veli’) ve köşeli parantez denetimi.
- Hedef kitleyi çip tabanlı alıcı seçiciye çevir (Tüm okul / Sınıflar / Personel); sınıf seçilince kampüs etiketli çok seçimli liste + ‘Tümünü seç’ + kişi sayısı; süzgeç sunucuda uygulanır.
- Şablonları ‘Şablondan başla’ diyaloğuna taşı: arama, kategori çipleri, tam önizleme; [Okul Adı]/[Eğitim Yılı] otomatik dolar; yer tutucular vurgulanır.
- Sekmeleri ikiye indir: Pano · Analitik. Analitik’te duyuru bazlı okunma ayrıntısı ve tek dönemde grafik yerine yatay okunma çubukları. Toplu İletişim yer tutucusu kalacaksa (kullanıcı kararı) etikette ‘Yakında’ çipi; gerçek özellik gelince Oluştur’un ‘Kanal’ adımına dönüşür.
- Üst bölümü sadeleştir: H1 + tek satır özet, tek birincil eylem; 4 istatistik kartı kaldırılır. Sayfa-düzeyi sekme dili için dolu hap yerine alt çizgili sekme + sayaç rozeti değerlendirilebilir (teknik-mimari §9.4 md.13 değişimi — kullanıcı kararı).
- Yeni bileşen gerekmez: ⋯ için dropdown-menu, drawer için sheet, okunma çubuğu için ilerleme-cubugu mevcut; segment için yeni bağımlılık (toggle-group) gerekçelendirilmeli ya da RadioGroup segment gibi stillenmeli.

**Görüntü notları:** Yönetici 1280/375/768 açık + 1280/375 koyu Pano, Oluştur, İncele (seçimsiz boş durum) ve Analitik görüntüleri incelendi. 1280’de içerik temiz ama düz: her bölüm beyaz kart, sekmeler 12 px dolu hap, Pano kartlarında metinli ghost eylemler; başlık şeridindeki ‘Yeni Duyuru’ ile üst çubuktaki ‘+ Yeni’ aynı ağırlıkta iki birincil düğme. 375’te sekme şeridi 3. sekmeden sonra kesiliyor (Toplu İletişim/Analitik gizli, yalnız soluk gradyan ipucu), kart eylemleri iki satıra sarıyor, süzgeç alanları farklı genişlikte (Ara tam, Hedef kitle 192 px). Koyu temada alan sınırları (natural-border ≈1.2:1) kart zeminine karışıyor, hedef pilleri okunur. Analitik tablosu 375’te karta dönüşüyor (iyi). Seçili duyurulu İncele önizlemesi görüntüde yok; kodla değerlendirildi (ikinci H1, dilbilgisi hatalı alt bilgi). Korunacaklar: URL’li sekme + derin bağlantı (?duyuru= vurgusu), şablon uygulamada ‘üzerine yaz’ onayı, A4 antetli/pano biçimli yazdırma önizlemesi, Analitik’te tablodan karta dönüşüm, hedef pilinin kategori kuralına uygunluğu.

### /announcements/new — Duyurular

**Roller:** owner (Kurucu), admin (Yönetici), teacher (Öğretmen): announcement.publish olan roller formu kullanır, accounting (Muhasebe): ‘/’ sayfasına yönlendirilir; parent (Veli): /portal/parent’a yönlendirilir · **Amaç:** ‘+ Yeni › Duyuru’ hızlı eyleminin derin bağlantısı: /announcements ile AYNI bileşen, açılış sekmesi Oluştur. Ayrı bir form bileşeni yoktur.

**Dosyalar:** `apps/web/src/routes/announcements/new.tsx`, `apps/web/src/routes/announcements/index.tsx`, `apps/web/src/features/announcements/components/sablon-kutuphanesi.tsx`, `apps/web/src/components/layout/hizli-eylemler-katalog.ts`

**Başlık şeridi:** açıklama var — "Okul duyuruları: yayınlama, yazdırma ve okunma takibi. (H1 ve açıklama listeyle aynı; sayfa ‘Yeni duyuru’ demiyor)"; eylemler: —

**Gezinme:** sekmeler Pano · Oluştur (açık) · İncele · Toplu İletişim · Analitik (owner/admin) (SekmeCubugu); alt gezinme: yok

**Bölümler (sırayla):**

1. Başlık şeridi (H1 Duyurular; eylem yok — Yeni Duyuru yalnız Pano’da)
2. SekmeCubugu (Oluştur seçili)
3. Sol: başlıksız form kartı (Başlık, İçerik, Hedef kitle, [Sınıflar]) + Yayınla
4. Sağ: Şablon Kütüphanesi + Kayıtlı Şablonlarım (ayrıntı /announcements kaydında)

**Eylemler:**

- **Yayınla** (primary; Form kartının altı, sola yaslı): Duyuruyu anında yayınlar; toast; /announcements’a replace ile döner (Pano) — koşul: announcement.publish
- **Pano sekmesi** (sekme; SekmeCubugu): URL /announcements/new?sekme=pano olur (rota ile içerik çelişir)
- **Kullan / Şablon olarak kaydet / Sil** (link; Şablon kartları): Bkz. /announcements kaydı — koşul: Kaydet: başlık+içerik dolu

**Veri giriş alanları:**

- Yeni duyuru › **Başlık** (metin, zorunlu): trim, 1–120 — Sayfa açılışında odak yok; hızlı eylemden gelen kullanıcı doğrudan yazamaz
- Yeni duyuru › **İçerik** (textarea, zorunlu): trim, 1–5000 — Sayaç yok
- Yeni duyuru › **Hedef kitle** (select, zorunlu): Herkes \| Sınıflar \| Personel — Alıcı sayısı yok
- Yeni duyuru › **Sınıflar** (checkbox, zorunlu): Hedef=Sınıflar iken ≥1 — Tümünü seç yok

**Listeler:**

- **Şablon Kütüphanesi / Kayıtlı Şablonlarım** — sütunlar: Kategori, Başlık, Gövde özeti; süzgeçler: Kategori segmenti; sıralama: Sabit / created_at azalan; sayfalama: yok (max-h-64 iç kaydırma); kart dönüşümü: 2 sütun → mobilde formun altında 1 sütun; satır eylemleri: Kullan, Sil (kayıtlı)

**Dört durum:** yükleniyor — Duyuru sorgusu bu sekmede çalışmaz (enabled kapalı); sınıf listesi form’u bloklamaz; kayıtlı şablonlar 2 iskelet; boş — Kayıtlı Şablonlarım: ‘Henüz kayıtlı bir şablonunuz yok.’; hata — Sınıf listesi: ‘Sınıf listesi yüklenemedi.’ + Tekrar dene (satır içi); şablon listesi: role=alert + Tekrar dene; yayın hatası toast; yetkisiz — UnauthorizedState ‘Bu sayfayı görme yetkiniz yok’ (announcement.publish yok) — fiilen erişilemez, guard önce yönlendirir

**Bulgular:**

- [orta · ux] Formda ‘İptal/Vazgeç’ ve kaydedilmemiş içerik uyarısı yok; uzun duyuru yazan kullanıcı kenar çubuğundan başka sayfaya geçince metni uyarısız kaybeder. Yayın sonrası Pano’ya dönülüyor ama yeni duyuru vurgulanmıyor (komut kutusu için hazır ?duyuru= vurgusu kullanılmıyor). — kanıt: routes/announcements/index.tsx createMutation.onSuccess (navigate) + vurguluId mekanizması — öneri: Kirli formda çıkış uyarısı (useBlocker), İptal düğmesi; yayın sonrası ‘?duyuru=<id>’ ile yeni satırı 3 sn vurgula.
- [düşük · bilgi-mimarisi] Hızlı eylem ‘Duyuru’ diyerek buraya getiriyor ama H1 ‘Duyurular’; ‘Yeni Duyuru’ sözlük anahtarı (form.baslik) tanımlı ve hiçbir yerde kullanılmıyor, form kartı başlıksız. Kullanıcı yeni bir sayfada mı, listede mi olduğunu başlıktan anlayamıyor. — kanıt: features/announcements/messages.ts form.baslik; routes/announcements/new.tsx; hizli-eylemler-katalog.ts DUYURU_EKLE — öneri: /announcements/new için H1 ‘Yeni duyuru’ (rota adı değişmez), kapat/İptal düğmesiyle Pano’ya dönüş.
- [düşük · bilgi-mimarisi] Rota ile içerik çelişiyor: /announcements/new üzerinde Pano seçilince adres ‘/announcements/new?sekme=pano’ oluyor; yayın sonrası ‘/announcements’a replace ile gidiliyor. Aynı ekran iki adreste, iki farklı varsayılan sekmeyle yaşıyor. — kanıt: routes/announcements/index.tsx sekmeSec (baslangicSekme karşılaştırması); routes/announcements/new.tsx — öneri: /new adresini Sheet açan bir yönlendirmeye çevir; sekme parametresi yalnız /announcements’ta yazılsın.

**Yeniden düzenleme fırsatları:**

- /announcements/new: Pano üstünde açık bir Oluştur Sheet’i açan derin bağlantı (URL içerikle tutarlı); kapatınca Pano’ya döner; ‘+ Yeni › Duyuru’ aynı Sheet’i açar ve başlık alanına odaklanır.
- Yapışkan alt eylem çubuğu: İptal · Taslak kaydet · Yayınla; sağ kolonda canlı önizleme ve alıcı sayısı (ayrıntı /announcements kaydında).
- Yayın sonrası Pano’da yeni satırın kısa vurgusu ve geri alma toast’ı (‘Yayından kaldır’).

**Görüntü notları:** Ayrı görüntü yok (tarama /announcements?sekme=olustur adresini kullanmış): announcements_sekme_olustur-1280/375/768 (açık) ve -1280 (koyu) görüntüleri bu ekranı temsil eder. Koyu temada Başlık/İçerik alan sınırları kart zeminine karışıyor; radyo/checkbox çerçeveleri görünmüyor. Korunacaklar: iki rotanın aynı bileşeni paylaşması (ıraksama riski yok).

### /messages — Mesajlar

**Roller:** owner (Kurucu), admin (Yönetici): messages.center — salt-okunur; yazamazlar (send_message yalnız teacher/parent), teacher (Öğretmen): URL ile gelirse UnauthorizedState; mesajlarını Öğretmen Odası › Mesajlar’da yazar, accounting (Muhasebe): ‘/’ sayfasına yönlendirilir; parent (Veli): /portal/parent’a yönlendirilir · **Amaç:** Okul yönetiminin okul genelindeki öğretmen–veli yazışmalarını (son 100 mesaj) şeffaflık/denetim amacıyla salt-okunur izlemesi.

**Dosyalar:** `apps/web/src/routes/messages/index.tsx`, `apps/web/src/features/messages/api.ts`, `apps/web/src/features/messages/messages.ts`, `apps/web/src/features/messages/unread.ts`, `apps/web/src/features/messages/use-messages-realtime.ts`, `apps/web/src/components/ui/role-badge.tsx`

**Başlık şeridi:** açıklama var — "Okul genelindeki öğretmen–veli yazışmalarının yalnızca görüntülenebilen listesi."; eylemler: —

**Gezinme:** sekmeler — (yok); alt gezinme: yok

**Bölümler (sırayla):**

1. Başlık şeridi (H1 Mesajlar + açıklama; eylem yok)
2. Tek kart: sağ üstte ‘Son N mesaj’ nötr sayaç rozeti
3. Mesaj satırları (divide-y): rol rozeti (Veli/Öğretmen) · gönderen adı · ‘· Konuşma: {çocuk}’ · gg.AA.yyyy SS:dd · gövde

**Eylemler:**

- **Tekrar dene** (primary; Hata EmptyState): Son mesajlar ve konuşma sorgularını birlikte yeniler — koşul: Sorgu hatası

**Listeler:**

- **Okul geneli mesaj akışı** — sütunlar: Rol rozeti (RoleBadge), Gönderen adı (profiles, ikincil sorgu — gecikmeli), Konuşma: çocuk adı (message_threads), Tarih-saat (İstanbul), Mesaj gövdesi; süzgeçler: —; sıralama: created_at azalan, sabit; sayfalama: YOK — son 100 mesaj; 30 sn poll + Realtime INSERT ile tazelenir; kart dönüşümü: Zaten satır listesi; 375 px’te üst satır sarıyor, saat tek başına sağa yaslı kalıyor; satır eylemleri: —

**Dört durum:** yükleniyor — PageContainer (başlık+açıklama) + 3 iskelet (h-8 w-40, h-24 ×2); boş — Kart içinde başlık-yalnız EmptyState ‘Henüz görüntülenecek mesaj yok.’ (üstündeki ‘Son 0 mesaj’ rozeti de görünür; açıklama/eylem yok); hata — EmptyState ‘Mesajlar yüklenemedi’ + ‘Bağlantınızı kontrol edip tekrar deneyin.’ + Tekrar dene; yetkisiz — Açıklamasız PageContainer + UnauthorizedState ‘Bu sayfayı görme yetkiniz yok / Mesajlar yalnızca okulun kurucusuna ya da yöneticisine açık.’ (sorgular enabled olmadığından hiç atılmaz)

**Bulgular:**

- [yüksek · bilgi-mimarisi] Ekranın asıl işi denetim olduğu halde konuşma kavramı yok: bütün konuşmalar tek kronolojik akışta iç içe geçiyor; yönetici bir yazışmayı baştan sona okuyamıyor, konuşma açamıyor, sınıf/öğretmen/çocuğa göre süzemiyor, arayamıyor. Aynı veriyi Öğretmen Odası › Mesajlar iki panelli konuşma görünümüyle (yönetici için salt-okunur) zaten gösteriyor; o ekrandaki salt-okunur not da yöneticiyi buraya geri gönderiyor (döngü). — kanıt: routes/messages/index.tsx; features/teacher-portal/components/mesajlar-sekmesi.tsx (saltOkunurNot + /messages bağlantısı); portal_teacher-1280.jpeg — öneri: /messages’ı Öğretmen Odası’ndaki konuşma bileşenini yeniden kullanan salt-okunur iki panelli gelen kutusuna çevir (sınıf/öğretmen/tarih süzgeci, arama); düz akışı kaldır.
- [orta · islev] Liste yalnız son 100 mesajı gösterir; sayfalama, tarih aralığı ve ‘eskilere git’ yok. Aktif bir okulda birkaç günde dolar; yönetici 100’ün ötesindeki yazışmaya hiçbir yoldan ulaşamaz. ‘Son N mesaj’ rozeti sınırı kullanıcıya açıkça söylemiyor. — kanıt: features/messages/api.ts fetchRecentMessages (MESSAGE_LIST_LIMIT); routes/messages/index.tsx sayaç rozeti (sayacEtiketi) — öneri: Konuşma bazlı liste (son mesaj, okunmamış/yanıtsız sayacı) + seçili konuşmada tam geçmiş; ‘Daha eski mesajlar’.
- [orta · gorsel] 375 px’te satır düzeni dağılıyor: gönderen adı, ‘· Konuşma: …’ ve tarih ayrı satırlara sarıyor; ‘·’ ayırıcısı satır başında yetim kalıyor; saat tek başına sağa yaslanıyor, gövde rozetin altından başlıyor — hangi mesajın kime ait olduğu zor okunuyor. — kanıt: messages-375.jpeg; routes/messages/index.tsx MesajSatiri (flex-wrap + ml-auto) — öneri: İki satırlı yapı: (ad + rol rozeti ... saat) / (çocuk · sınıf); gövde 2 satıra kırpılıp ‘Konuşmayı aç’; ayırıcı nokta yerine ayrı satır.
- [düşük · metin] Boş durum yalnız başlık (‘Henüz görüntülenecek mesaj yok.’), eylem/açıklama yok; sayfa açıklaması ‘yalnızca görüntülenebilen’ ifadesiyle eylemsizliği bildiriyor ama amacı (izleme/şeffaflık) ve veli-öğretmenlere yönetimin okuyabildiğinin bildirilip bildirilmediğini söylemiyor. — kanıt: features/messages/messages.ts merkez.bos / merkez.aciklama — öneri: ‘Veli ve öğretmen yazışmalarını izleyebilirsiniz. Bu ekrandan mesaj gönderilemez.’ + KVKK şeffaflık notu (hukuk onayıyla).

**Yeniden düzenleme fırsatları:**

- Salt-okunur iki panelli gelen kutusu: solda konuşma listesi (çocuk · sınıf · son mesaj önizlemesi · saat), sağda seçili konuşma (Öğretmen Odası ile aynı SohbetPaneli bileşeni; tek kaynak). Mobilde liste ⇄ konuşma geçişi zaten mevcut kalıpla.
- Üstte süzgeç çubuğu: Sınıf, Öğretmen, Tarih aralığı, arama (çocuk/gönderen/metin — Türkçe i/İ güvenli); ‘48 saattir yanıtsız’ rozeti yönetimin gerçek ihtiyacını (kaçan veli mesajı) öne çıkarır.
- Şeffaflık: ekranın üstünde kapatılabilir bilgi şeridi (‘Yönetim bu yazışmaları görüntüleyebilir’) ve hukuk onayıyla ‘görüntüleme kaydı’ (denetim izi).
- Mevcut bileşenlerle uygulanır (Card yerine düz iki sütun, divide-y liste, RoleBadge); yalnız viewport yüksekliğine bağlı panel için yeni bir yükseklik token’ı gerekir (rastgele ölçü yasağı).

**Görüntü notları:** Yönetici 1280/375 açık + 1280 koyu görüntüleri incelendi (768 bakılmadı). 1280’de tek küçük kart ve büyük boş alan; satırlar temiz ama bilgi yoğunluğu düşük, her satırda ‘Konuşma: Elif Demir’ tekrarı. Rol rozetleri (Veli: pembe, Öğretmen: yeşil) kategori/kimlik kuralına uygun. Koyu temada ‘Veli’ pili bordo zeminli olduğundan tehlike tonuna yakın görünüyor. 375’te satır düzeni bozuluyor (bkz. bulgu). Korunacaklar: rol rozetli ve İstanbul saatli mesaj satırları, Realtime + poll ile canlı akış, yetkisizde sorguların hiç atılmaması.

### /calendar — Takvim

**Roller:** owner (Kurucu), admin (Yönetici): calendar.manage — etkinlik ekle/düzenle/sil, MEB aktar, teacher (Öğretmen): salt-okunur liste + Dışa aktar + Hatırlatıcı; ekle/düzenle/sil/Aktar gizli, accounting (Muhasebe): erişemez — ‘/’ sayfasına yönlendirilir (sayfa içi yetkisiz dalı savunma), parent (Veli): erişemez — /portal/parent’a yönlendirilir (portalda Etkinlikler kartı aynı veriyi okur) · **Amaç:** Okul etkinliklerini (veli toplantısı, kayıt yenileme, okul etkinliği, resmî tatil, diğer) listelemek, aramak ve türe göre süzmek; yönetimin etkinlik eklemesi ve MEB resmî takvimini tek tıkla okul takvimine aktarması.

**Dosyalar:** `apps/web/src/routes/calendar/index.tsx`, `apps/web/src/features/calendar/components/etkinlik-karti.tsx`, `apps/web/src/features/calendar/components/etkinlik-modal.tsx`, `apps/web/src/features/calendar/components/meb-paneli.tsx`, `apps/web/src/features/calendar/components/hatirlatici-modal.tsx`, `apps/web/src/features/calendar/api.ts`, `apps/web/src/features/calendar/messages.ts`, `apps/web/src/features/calendar/disa-aktarim.ts`, `packages/shared/src/meb-calendar.ts`, `apps/web/src/components/ui/stat.tsx`, `apps/web/src/components/ui/tabs.tsx`, `apps/web/src/components/ui/disa-aktar-menusu.tsx`

**Başlık şeridi:** açıklama var — "Okul etkinlikleri ve MEB resmî takvimi."; eylemler: Dışa aktar (DisaAktarMenusu — secondary menü: Excel / CSV / PDF raporu; süzülmüş liste boşken disabled; teacher dahil herkese açık) · Yeni Etkinlik (primary; calendar.manage ve listede ≥1 etkinlik varken)

**Gezinme:** sekmeler Tümü · Veli Toplantısı · Kayıt Yenileme · Okul Etkinliği · Resmi Tatil · Diğer (Tabs (kart içi Radix segment; süzgeç — TabsContent yok, tek paylaşılan liste kapsayıcısı tabpanel)); alt gezinme: yok

**Bölümler (sırayla):**

1. Başlık şeridi (H1 Takvim + açıklama + Dışa aktar + Yeni Etkinlik)
2. 5’li istatistik şeridi: Toplam Etkinlik, Yaklaşan (yeşil), Veli Toplantısı, Kayıt Yenileme, Okul Etkinliği
3. Süzgeç kartı: Etkinlik ara + Hatırlatıcı (n) düğmesi + tür segmenti
4. Sol 2/3 (xl’de): etkinlik kartları — tarih bloğu (ay/gün/yıl), tür pili, MEB pili, başlık, uzun tarih, açıklama, konum, Düzenle/Sil
5. Sağ 1/3 (xl’de; dar ekranda listenin altı): MEB Resmi Takvimi paneli — 14 statik kayıt, Tümünü Aktar, satır başı Aktar / ‘Takvimde’ pili
6. Diyaloglar: Etkinlik (Yeni/Düzenle), Günün Hatırlatıcısı (14 gün içinde etkinlik varsa oturum başına OTOMATİK açılır), Etkinliği sil ConfirmDialog

**Eylemler:**

- **Dışa aktar ▾ (Excel / CSV / PDF raporu)** (menü öğesi; Başlık şeridi sağ): Ekrandaki (tür+arama süzülmüş) etkinlikleri tek tanımdan üç biçimde indirir/yazdırır — koşul: Süzülmüş liste boş değil
- **Yeni Etkinlik** (primary; Başlık şeridi sağ): Etkinlik modalını açar (?ekle=1 derin bağlantısı da açar) — koşul: calendar.manage ve events.length>0
- **Etkinlik Ekle** (primary; ‘Henüz etkinlik yok’ boş durumu): Etkinlik modalını açar — koşul: calendar.manage ve hiç etkinlik yok
- **Tümü · Veli Toplantısı · Kayıt Yenileme · Okul Etkinliği · Resmi Tatil · Diğer** (sekme; Süzgeç kartı): Listeyi türe göre süzer (istemci)
- **Hatırlatıcı (n)** (secondary; Süzgeç kartı sağ): Önümüzdeki 14 gün etkinlik modalını açar — koşul: 14 gün içinde ≥1 etkinlik
- **Düzenle** (ghost; Etkinlik kartı sağ alt): Modalı o etkinlikle açar — koşul: calendar.manage ve kaynak=okul (MEB’de yok)
- **Sil** (ghost; Etkinlik kartı sağ alt): ConfirmDialog (danger, ‘geri alınamaz’) → hard delete — koşul: calendar.manage
- **Tümünü Aktar** (secondary; MEB paneli üstü): Kalan MEB kayıtlarını sırayla import_meb_event ile aktarır — koşul: calendar.manage; kalan kayıt varsa
- **Aktar** (ghost; MEB paneli satırı): Tek kaydı aktarır; aktarılmışsa ‘Takvimde’ pili — koşul: calendar.manage ve aktarılmamış
- **Kaydet** (primary; Etkinlik modalı altı): olustur/guncelle; toast; liste yenilenir
- **Anladım** (primary; Günün Hatırlatıcısı modalı): Kapatır (anahtar sessionStorage’a yazılmıştır)
- **Tekrar dene** (primary; Hata EmptyState): Etkinlik sorgusunu yeniler — koşul: Sorgu hatası

**Veri giriş alanları:**

- Etkinlik (Yeni/Düzenle modal) › **Başlık** (metin, zorunlu): eventFormSchema: trim, min 1 ‘Başlık gerekli’, max 120 — Sayaç yok
- Etkinlik (Yeni/Düzenle modal) › **Tarih** (tarih, zorunlu): YYYY-AA-GG regex ‘Tarih gerekli’ — Yalnız tek gün; saat/bitiş tarihi/tüm gün yok
- Etkinlik (Yeni/Düzenle modal) › **Tür** (select, zorunlu): enum 5 tür; varsayılan Okul Etkinliği — Hedef kitle (sınıf/tüm okul) alanı yok
- Etkinlik (Yeni/Düzenle modal) › **Konum** (metin): trim; boşsa null
- Etkinlik (Yeni/Düzenle modal) › **Açıklama** (textarea): trim; boşsa null — Üst sınır istemcide yok
- Süzgeç kartı › **Etkinlik ara** (metin): Başlık/açıklama/konumda toLowerCase().includes — Türkçe i/İ ve ı/I duyarsız DEĞİL — Etiket ve yer tutucu aynı metin

**Listeler:**

- **Etkinlik listesi (kartlar)** — sütunlar: Tarih bloğu (ay/gün/yıl), Tür pili (+ MEB pili), Başlık, Uzun tarih (gün adıyla), Açıklama, Konum / ‘Konum belirtilmedi’, Düzenle / Sil; süzgeçler: Etkinlik ara, Tür segmenti; sıralama: event_date artan (sunucu) — geçmiş ve gelecek karışık; kullanıcı sıralaması yok; sayfalama: YOK — tüm etkinlikler tek sorguda, hiç gruplama/yıl süzgeci yok; kart dönüşümü: Zaten kart; xl altında tek sütun ve MEB paneli listenin en altına düşer (375’te sayfa ≈4 188 px); satır eylemleri: Düzenle, Sil
- **MEB Resmi Takvimi (14 statik kayıt)** — sütunlar: Başlık (kırpılır), Tür, Aktar / Takvimde; süzgeçler: —; sıralama: Kod sırası (tarih artan); sayfalama: yok; kart dönüşümü: Panel kartı; satırlar tek sütun; satır eylemleri: Aktar (calendar.manage)

**Dört durum:** yükleniyor — PageContainer başlığı + 5 Stat iskeleti + 1 büyük iskelet (araç çubuğu yok); boş — ‘Henüz etkinlik yok / İlk etkinlik eklendiğinde burada görünür.’ + Etkinlik Ekle (yönetici); süzgeç sonucu boşsa ‘Sonuç bulunamadı’ (eylemsiz); hata — EmptyState ‘Etkinlikler yüklenemedi’ + Tekrar dene; yetkisiz — parent/accounting için UnauthorizedState ‘Takvimi yalnızca okulun kurucusu, yöneticisi ya da öğretmeni görüntüleyebilir.’ — fiilen erişilemez (guard yönlendirir); teacher sayfayı görür, yönetim eylemleri gizlenir

**Bulgular:**

- [yüksek · bilgi-mimarisi] ‘Takvim’ aslında takvim değil, tarihe göre artan sıralı kart listesi: ay/hafta görünümü, ‘Bugün’ çıpası, ay başlığı yok. Geçmiş etkinlikler listenin tepesinde (1 Eylül MEB seminerleri ilk kart), yaklaşanlar aşağıda; liste yıllar içinde büyür (yıl/akademik yıl süzgeci yok) ve yaklaşan etkinlik her seferinde kaydırarak aranır. — kanıt: routes/calendar/index.tsx (filtrelenmis, sıralama yok); features/calendar/api.ts fetchEvents (event_date artan, limit yok); calendar-1280.jpeg — öneri: Ay ızgarası + Ajanda görünümü; varsayılan ‘Yaklaşan’, geçmiş katlanır; ay başlıkları ve ‘Bugün’ düğmesi; eğitim yılı seçici.
- [orta · ux] Sayfa, 14 gün içinde etkinlik varken oturum başına otomatik ‘Günün Hatırlatıcısı’ modalını açıyor (odak tuzaklı); tüm okuma akışını bölüyor ve öğretmen dahil her role açılıyor. Başlık ‘Günün’ derken içerik ‘Önümüzdeki 14 gün’; aynı bilgi ‘Hatırlatıcı (n)’ düğmesinde zaten var. — kanıt: routes/calendar/index.tsx useEffect + sessionStorage anahtarı; features/calendar/components/hatirlatici-modal.tsx; calendar-1280.jpeg (modal açık yakalanmış) — öneri: Modalı kaldır; üstte kapatılabilir ‘Önümüzdeki 14 gün’ şeridi (ya da ajanda başlığı); ‘Hatırlatıcı’ düğmesi gereksizleşir.
- [orta · islev] Arama Türkçe karakterde yanlış çalışıyor: toLocaleLowerCase(‘tr’) yerine düz toLowerCase kullanılıyor, ‘İ’ iki karaktere (i̇) çözülüyor — ‘idari’ yazan kullanıcı ‘İdari Ofis’ konumunu bulamıyor; ‘kayit’ yazan ‘Kayıt Yenileme’yi bulamıyor. Duyurular Türkçe-güvenli arama (turkishSearchVariants) kullanıyor: ekranlar arası tutarsız. — kanıt: routes/calendar/index.tsx filtrelenmis (toLowerCase); features/announcements/messages.ts duyuruAramaEslesir; packages/shared/src/turkish-search.ts — öneri: turkishSearchVariants + toLocaleLowerCase(‘tr’) ile ortak bir arama yardımcısı.
- [orta · islev] Etkinlik modeli yalnız tek gün: saat yok (‘17:30 veli toplantısı’ başlığa yazılmak zorunda), bitiş tarihi yok (ara tatil/yarıyıl tek güne indirgenmiş: MEB listesinde ‘1. Dönem Ara Tatili’ yalnız 16 Kasım), hedef kitle yok (tüm okul/sınıf) ve hatırlatma ayarı yok. — kanıt: features/calendar/api.ts EventRow (eventDate); packages/shared/src/meb-calendar.ts eventFormSchema + MEB_TAKVIMI_2026_2027 — öneri: Başlangıç–bitiş tarihi + saat + ‘tüm gün’; hedef (tüm okul/sınıf); aralıklı etkinlik ızgarada çubuk olarak çizilir.
- [orta · bilgi-mimarisi] MEB paneli 14 kaydı kalıcı olarak sağ sütuna (dar ekranda sayfanın en altına) yerleştiriyor; başlıklar ‘…’ ile kırpılıyor (okunamıyor); aktarım yılda bir yapılan işlem olduğu halde her ziyarette yer kaplıyor; öğretmene de gösteriliyor ve açıklaması (‘tek tıkla okul takvimine aktar’) onun için yanıltıcı (Aktar düğmesi yok); yıl kodda sabit (2026-2027) — Ağustos 2027’den sonra bayatlar. — kanıt: features/calendar/components/meb-paneli.tsx; messages.ts meb.aciklama; shared MEB_TAKVIMI_2026_2027; ogretmen/calendar-1280.jpeg — öneri: ‘MEB takvimini içe aktar’ tek seferlik Dialog (eğitim yılı seçimi, eksikler işaretli, ‘Aktar’); panel kalkar; öğretmene gösterilmez; takvim verisi eğitim yılına göre sürümlenir.
- [orta · gorsel] İlk ekranın büyük kısmı istatistik + süzgeçle doluyor: 5 Stat kartı + arama/sekme kartı + Hatırlatıcı düğmesi. Üç tür sayacı (Veli Toplantısı/Kayıt Yenileme/Okul Etkinliği) hem kart hem sekme olarak tekrar ediyor; Resmî Tatil ve Diğer’in sayacı yok (tutarsız). Etkinlik içeriği ancak ikinci ekranda başlıyor. — kanıt: routes/calendar/index.tsx (grid md:grid-cols-5); calendar-1280.jpeg — öneri: Stat kartlarını kaldır; sayıları tür çiplerinin içine koy (‘Veli Toplantısı 2’); tek satırlık araç çubuğu.
- [düşük · gorsel] Kart içi tekrar ve gürültü: tarih hem rozet bloğunda hem uzun biçimde basılıyor; konum yoksa her kartta ‘Konum belirtilmedi’ yazıyor (MEB kayıtlarında da); Düzenle/Sil metinli ghost düğmeler her kartta, Sil danger renginde değil. — kanıt: features/calendar/components/etkinlik-karti.tsx; calendar-1280.jpeg — öneri: Uzun tarihi yalnız ipucuna al; konum yoksa satırı gizle; eylemler ⋯ menüsünde (Düzenle, Sil[danger]).
- [düşük · erisilebilirlik] Başlık hiyerarşisi H1 → H3 (etkinlik kartları ve MEB paneli h3, araya H2 girmiyor; hatırlatıcı modalı H2). Tür süzgeci Radix Tabs: ekran okuyucuya ‘sekme’ olarak bildiriliyor ama içerik değişen bir panel değil, süzgeç. — kanıt: metrics.json headings; routes/calendar/index.tsx Tabs + tabpanel kapsayıcısı — öneri: Kart başlıkları h2; süzgeç için aria-pressed’li çip grubu ya da ToggleGroup.

**Yeniden düzenleme fırsatları:**

- Ay ızgarası + Ajanda iki görünüm (başlık şeridinde segment; yeni bir AyTakvimi bileşeni, date-fns ile — yeni bağımlılık gerekmez, /dev/showcase ve guard kaydı gerekir): tür renkleri nokta, çok günlü etkinlik çubuk; ‘Bugün’ düğmesi, ay gezinme; etkinliğe tıklayınca sağ drawer (Düzenle/Sil).
- Ajanda: ‘Bu hafta / Önümüzdeki 30 gün / Geçmiş (katlanır)’ grupları; yapışkan ay başlıkları; varsayılan yaklaşan. Eğitim yılı seçici (sol üstte) uzun vadeli büyümeyi çözer.
- Üst çubuk tek satır: arama + tür çipleri (sayaçlı, çoklu seçim) + Dışa aktar + Yeni Etkinlik; 5 stat kartı ve ‘Hatırlatıcı’ düğmesi kalkar; ‘Önümüzdeki 14 gün’ kapatılabilir şerit olarak ajandanın başında.
- Etkinlik modeli: başlangıç–bitiş, saat, tüm gün, hedef (tüm okul / sınıflar), hatırlatma; veliye ‘Takvime ekle (.ics)’ ve abonelik bağlantısı; DisaAktarMenusu aynen kalır (G109).
- MEB içe aktarma: yılda bir kez açılan Dialog (eğitim yılı seçici, eksik kayıtlar işaretli, ‘Seçilenleri aktar’ + ilerleme); panel kalıcı yer kaplamaz, öğretmene gösterilmez; sürümlü yıllık veri.
- Aksiyonlar ⋯ menüsünde; Radix Tabs süzgeci yerine erişilebilir çip grubu (kural: kart-içi bölümleme Tabs kalır, süzgeç için ayrı bileşen tanımlanması md.13’te belirtilmeli).

**Görüntü notları:** Yönetici 1280/375/768 açık + 1280 koyu, öğretmen 1280 açık görüntüleri incelendi; tüm görüntüler Günün Hatırlatıcısı modalı AÇIK yakalanmış (ilk ziyaret davranışı). Sayfa yükseklikleri: 1280’de 2 021 px, 768’de 3 413 px, 375’te 4 188 px (öğretmen 3 574 px). 1280’de iki sütun (liste/MEB) sıkışık: MEB başlıkları kırpılıyor. Koyu temada tür pilleri okunur (Kayıt Yenileme bordo zeminde pembe, Veli Toplantısı lacivert zeminde gök mavisi); ‘Anladım’ düğmesinde belirgin odak halkası (iyi). Öğretmen görünümünde MEB paneli etkileşimsiz bir liste. H1 ‘Takvim’ (menü etiketiyle aynı). Korunacaklar: G109 ‘Dışa aktar’ menüsü (süzgeç özeti dahil), tür pillerinin kimlik kuralına uygunluğu, ?ekle=1 derin bağlantısı, MEB içe aktarımın idempotent olması ve ‘Takvimde’ durumu.

### /portal/teacher — Öğretmen Odası

**Roller:** owner (Kurucu), admin (Yönetici): tüm sekmeler; Mesajlar/İlaç/Gelişim salt-okunur, Günlük Akış ve Galeri yazılabilir (bulletin.write / galeri yükleme), teacher (Öğretmen): tüm sekmeler, mesaj/ilaç/gelişim yazma yalnız teacher, accounting (Muhasebe): erişemez — RequireNotAccounting ‘/’ sayfasına yönlendirir (sayfa içi UnauthorizedState savunma), parent (Veli): erişemez — /portal/parent’a yönlendirilir · **Amaç:** Öğretmenin sınıfı için günlük iş yüzeyi: veli mesajları, galeri, günlük akış bülteni, ilaç kaydı, gelişim raporu, yoklamaya geçiş ve yöneticinin paylaştığı şube taslakları. Yönetici çoğu sekmeyi salt-okunur denetim için kullanır.

**Dosyalar:** `apps/web/src/routes/portal/teacher.tsx`, `apps/web/src/features/teacher-portal/components/sekme-cubugu.tsx`, `apps/web/src/features/teacher-portal/messages.ts`, `apps/web/src/components/ui/sekme-cubugu.tsx`, `apps/web/src/components/layout/nav-items.ts`, `apps/web/src/components/layout/hizli-eylemler-katalog.ts`

**Başlık şeridi:** açıklama var — "Sınıfın velileriyle mesajlaşma, galeri, ilaç ve gelişim kayıtları. (Günlük Akış, Yoklama ve Şube Taslakları açıklamada yok)"; eylemler: —

**Gezinme:** sekmeler Günlük Yoklama (yoklama) · Mesajlar (mesajlar — varsayılan) · Foto & Video Galerisi (galeri) · Günlük Akış (gunluk-akis) · İlaç Takibi (ilac) · Gelişim Raporu (Yapay Zekâ) (gelisim) · Şube Taslakları (taslaklar — ?sekme=sube-taslaklari GEÇERSİZ, sessizce Mesajlar’a düşer) (SekmeCubugu); alt gezinme: yok (Mesajlar içinde liste ⇄ sohbet geçişi sekme içi)

**Bölümler (sırayla):**

1. Başlık şeridi (H1 Öğretmen Odası + açıklama; eylem yok)
2. SekmeCubugu — 7 ikonlu dolu hap sekme; ?sekme= URL tek kaynak, replace; geçersiz değer Mesajlar’a düşer
3. Sekme paneli (role=tabpanel, tabIndex=0, sekme kimliğiyle aria-labelledby): sekmeye göre bileşen
4. Yan menüde aynı sekmelerin ayrı öğeleri: öğretmen › İletişim: Mesajlar, Galeri, Günlük Akış; Öğrenci Takibi: İlaç Takibi, Gelişim; yönetici › İletişim: Günlük Akış; Personel & Servis: Öğretmen Odası

**Eylemler:**

- **Günlük Yoklama · Mesajlar · Foto & Video Galerisi · Günlük Akış · İlaç Takibi · Gelişim Raporu (Yapay Zekâ) · Şube Taslakları** (sekme; SekmeCubugu): ?sekme=<kimlik> yazar (replace); roving tabindex + ok/Home/End tuşları; aktif sekme görünür alana kaydırılır — koşul: Hepsi owner/admin/teacher için görünür; 1280’de 7. sekme kaydırma ister

**Dört durum:** yükleniyor — Kabuk anında çizilir; her sekme kendi iskeletini taşır (ayrıntı sekme kayıtlarında); boş — Sekmeye göre (ayrıntı sekme kayıtlarında); hata — Sekmeye göre (EmptyState + Tekrar dene; Şube Taslakları: UyariKutusu danger); yetkisiz — accounting için UnauthorizedState ‘Bu sayfayı görüntüleme yetkiniz yok’ (fiilen guard yönlendirir); Günlük Akış sekmesi bulletin.write yoksa UnauthorizedState; Şube Taslakları RPC ‘yetkisiz’ dönerse UnauthorizedState

**Bulgular:**

- [yüksek · bilgi-mimarisi] 7. sekme ‘Şube Taslakları’ her masaüstü genişliğinde görünmüyor: ölçülen sekme düğmesi genişlikleri toplamı 1 079 px + boşluklar ≈1 127 px, içerik alanı en çok 1 104 px (max-w-6xl − p-6) olduğundan çubuk yatay kaydırma istiyor; 1280’de aktif sekme sağ kenarda solarak kesiliyor. Yan menüde ve komut kutusunda karşılığı yok, yeni paylaşım rozeti yok — öğretmenin yöneticinin paylaştığı taslağı bulabilmesi pratikte kaydırma tesadüfüne bağlı. — kanıt: metrics.json (sekme düğmeleri 155/112/182/131/120/229/150 px); portal_teacher_sekme_gelisim-1280.jpeg; features/teacher-portal/components/sekme-cubugu.tsx SEKMELER; nav-items.ts (taslaklar öğesi yok) — öneri: Etiketleri kısalt (Günlük Yoklama→Yoklama, Foto & Video Galerisi→Galeri, Gelişim Raporu (Yapay Zekâ)→Gelişim Raporu: toplam ≈ 950 px); sekmeleri 5’e grupla; Şube Taslakları için menü/rozet.
- [orta · bilgi-mimarisi] ‘Öğretmen Odası’ üç ayrı işi karıştırıyor — veli iletişimi (Mesajlar, Galeri, Günlük Akış), sınıf bakımı (İlaç, Gelişim, Yoklama) ve yönetim paylaşımı (Şube Taslakları) — ve aynı sekmeler yan menüde ayrıca (İletişim/Öğrenci Takibi altında) tekrar ediyor; yönetici ağacında ‘Personel & Servis’ altında duruyor. Menü etiketi (Günlük Akış, Galeri, İlaç Takibi, Gelişim, Mesajlar) sayfa H1’inden (‘Öğretmen Odası’) farklı; üst çubuk kırıntısı sekme adını gösteriyor (‘Günlük Akış’), H1 başka. — kanıt: components/layout/nav-items.ts (MESAJLAR_OGRETMEN, GALERI_OGRETMEN, GUNLUK_AKIS_*, ILAC_TAKIBI_OGRETMEN, GELISIM_OGRETMEN, OGRETMEN_ODASI); portal_teacher_sekme_gunluk-akis-1280.jpeg (kırıntı ≠ H1); teknik-mimari §9.4 md.11 (◇ istisnası) — öneri: H1 ve kırıntı aktif sekmeyi izlesin (‘Öğretmen Odası · Günlük Akış’) ya da menüdeki sekme öğeleri kendi başlığını alsın; ‘Bugün’ açılış sekmesi + iletişim/sağlık gruplaması.
- [orta · ux] Çubuğun ilk sekmesi ‘Günlük Yoklama’ yalnız /attendance’a giden bir geçiş kartı (içerik yok) ve varsayılan sekme ikinci (‘Mesajlar’): gezinme sırası ile açılış uyumsuz, ilk tıklamada iş yapılmıyor, yoklamanın bugünkü durumu görünmüyor. — kanıt: features/teacher-portal/components/yoklama-yonlendirme-karti.tsx; routes/portal/teacher.tsx (varsayılan ‘mesajlar’) — öneri: Yoklama sekmesini kaldırıp ‘Bugün’ özet kartına (alındı/alınmadı + bağlantı) çevir.
- [orta · ux] Sınıf/öğrenci bağlamı sekmeler arasında taşınmıyor: Galeri ve Günlük Akış kendi ‘Sınıf’ seçicisini, İlaç ve Gelişim kendi öğrenci seçicisini taşıyor; birden çok sınıfı olan öğretmen/yönetici her sekmede yeniden seçiyor, seçim URL’de de tutulmuyor. — kanıt: galeri-sekmesi.tsx (classId state), gunluk-akis-sekmesi.tsx (classId state), gelisim-sekmesi.tsx (selectedChildId state) — öneri: Başlık şeridinde kalıcı ‘Sınıf: Papatya ▾’ seçici (URL’de ?sinif=); tüm sekmeler paylaşır.
- [düşük · metin] Sekme etiketleri menü adlarıyla ayrışıyor: ‘Foto & Video Galerisi’ (menüde Galeri), ‘Gelişim Raporu (Yapay Zekâ)’ (menüde Gelişim), ‘Günlük Yoklama’ (menüde Yoklama); sayfa açıklaması yedi sekmenin dördünü kapsıyor. ‘Yetkisiz’ başlığı bu ekranda ‘görüntüleme’, duyuru/takvim/mesajda ‘görme’. — kanıt: features/teacher-portal/messages.ts (sekmeler, aciklama, yetkisiz); features/announcements\|calendar\|messages messages.ts yetkisiz.baslik — öneri: Tek ad sözlüğü (menü = sekme = H1); açıklamayı yeniden yaz (‘Sınıfınızın günlük işleri: mesajlar, bülten, galeri, ilaç ve raporlar’).

**Yeniden düzenleme fırsatları:**

- ‘Bugün’ açılış sekmesi: sınıfım için günlük kontrol listesi — Yoklama (alındı/alınmadı → /attendance), Okunmamış mesajlar (n), Günlük Akış (yok/taslak/yayımlandı), Bugünkü ilaçlar (verilecek/verildi), Paylaşılacak fotoğraf — her kart tek tıkla ilgili sekmeye gider. Yoklama geçiş sekmesi bu sayede kalkar.
- Sekmeleri beşe indir ve grupla: Bugün · Mesajlar · Günlük Akış · Galeri · Sağlık & Gelişim (İlaç, Gelişim Raporu, Şube Taslakları ikincil gezinme olarak). Etiketler menüyle birebir; H1/kırıntı aktif sekmeyi gösterir.
- Sayfa başlığında kalıcı sınıf seçici (çok sınıflı kullanıcı için); sekmeler bu bağlamı paylaşır, seçim URL’de tutulur.
- Uzun formlarda (Günlük Akış, Gelişim) yapışkan alt eylem çubuğu + otomatik taslak göstergesi (‘Kaydedildi 14:32’) + kaydedilmemiş değişiklik uyarısı.
- Tipografi/yoğunluk: 12 px etiket ve ghost düğme ağırlığını azalt (caption 13 px, body 15 px — teknik-mimari §9.2 12 px taban kararı kullanıcıya ait); tab adı = kart başlığı tekrarını kaldır; kart-içinde-kart yerine ayraçlı bölümler.

**Görüntü notları:** Yönetici 1280/375/768 açık + 1280/375 koyu; öğretmen 1280/375 açık + 1280 koyu görüntüleri incelendi. 1280’de çubukta 6 sekme görünür, 7. (Şube Taslakları) kaydırma ister; aktif sekme sağ kenarda solarak kesilir. 375’te aktif sekme görünür alana kaydırılıyor (iyi). 768’de İlaç Takibi’nden sonrası kesik. Öğretmende yan menü üstündeki ‘Öğretmen Odası’ öğesinde okunmamış rozet (1) ve İletişim › Mesajlar seçili; yönetici menüsünde ‘Öğretmen Odası’ Personel & Servis altında. Kabuk notu (bu bölüm dışı): açık temada öğretmen rol rozeti yeşil sidebar üstünde yeşil metinle okunmuyor. Yoklama ve Şube Taslakları sekmelerinin görüntüsü yok; kodla değerlendirildi. Korunacaklar: ?sekme= URL’inin tek doğruluk kaynağı olması (geri/ileri çalışır), rol bazlı salt-okunur notlar, geçersiz sekme kimliğinde güvenli varsayılan.

### /portal/teacher?sekme=yoklama — Öğretmen Odası

**Roller:** owner, admin, teacher (hepsi aynı kartı görür; yoklamayı /attendance’ta alır) · **Amaç:** Sınıf yoklaması ayrı /attendance ekranında alındığından sekme yalnızca oraya geçiş kartı gösterir.

**Dosyalar:** `apps/web/src/features/teacher-portal/components/yoklama-yonlendirme-karti.tsx`, `apps/web/src/features/teacher-portal/messages.ts (yoklamaKarti)`

**Başlık şeridi:** açıklama var — "Üst kabuk ile aynı (Öğretmen Odası açıklaması)"; eylemler: —

**Gezinme:** sekmeler (7 sekmeli SekmeCubugu; bu kayıt ‘Günlük Yoklama’ sekmesi) (SekmeCubugu); alt gezinme: yok

**Bölümler (sırayla):**

1. Ortalanmış tek kart: ClipboardList ikonu, H2 ‘Günlük Yoklama’, açıklama, ‘Yoklama ekranına git’

**Eylemler:**

- **Yoklama ekranına git →** (primary; Kart içi (Button asChild + Link)): /attendance sayfasına gider

**Dört durum:** yükleniyor — Yok (statik kart); boş — Yok; hata — Yok; yetkisiz — Üst sayfa kapısı (accounting yönlendirilir)

**Bulgular:**

- [orta · ux] Sekme içerik taşımıyor: kullanıcı sekmeye tıklayıp ardından bir kez daha ‘Yoklama ekranına git’ demek zorunda; ‘yoklama bugün alındı mı?’ bilgisi bile gösterilmiyor. Yan menüde zaten ‘Yoklama’ öğesi var — aynı hedefe üç yol (menü, sekme, + Yeni › Yoklama Al). — kanıt: features/teacher-portal/components/yoklama-yonlendirme-karti.tsx; components/layout/nav-items.ts YOKLAMA; hizli-eylemler-katalog.ts YOKLAMA_AL — öneri: Sekmeyi kaldır; yerine ‘Bugün’ özetinde yoklama durumu kartı (alındı 18/20 · eksik: Lale sınıfı) ve ‘Yoklamayı aç’ bağlantısı.
- [düşük · metin] Sekme etiketi ‘Günlük Yoklama’, menüdeki öğe ‘Yoklama’, kart başlığı ‘Günlük Yoklama’; ‘Yoklama ekranı’ ifadesi kullanıcıya sayfa adını (Yoklama) söylemiyor. — kanıt: features/teacher-portal/messages.ts sekmeler.yoklama / yoklamaKarti — öneri: ‘Yoklamayı aç’ (menü adıyla aynı ad).

**Yeniden düzenleme fırsatları:**

- Sekme yerine Bugün özetinde yoklama kartı: tamamlanma durumu + devamsız/geç sayıları + tek tıkla /attendance.
- Yoklama zaten tam sayfa bir iş akışı olduğundan Öğretmen Odası içine gömülmez; yalnız durum özeti taşınır.

**Görüntü notları:** Bu sekmenin ekran görüntüsü yok (tarama portal_teacher_sekme_yoklama almamış); kodla değerlendirildi. Korunacaklar: tek eylemli sade geçiş kartı (yalnız bilgi değeri eklenmeli).

### /portal/teacher?sekme=mesajlar — Öğretmen Odası

**Roller:** teacher (Öğretmen): kendi sınıflarının konuşmalarını okur, yazar, okundu işaretler, owner (Kurucu), admin (Yönetici): tüm konuşmaları salt-okunur görür (form yerine bilgi notu; okundu işaretlenmez) · **Amaç:** Öğretmenin sınıfındaki velilerle çocuk bazlı mesajlaşması: konuşma listesi (okunmamış rozetli) + seçili konuşmanın akışı.

**Dosyalar:** `apps/web/src/features/teacher-portal/components/mesajlar-sekmesi.tsx`, `apps/web/src/features/teacher-portal/components/konusma-listesi.tsx`, `apps/web/src/features/teacher-portal/components/sohbet-akisi.tsx`, `apps/web/src/features/messages/api.ts`, `apps/web/src/features/messages/messages.ts`, `apps/web/src/features/messages/use-messages-realtime.ts`, `apps/web/src/hooks/use-kart-gorunumu.ts`, `packages/shared/src/messages.ts`

**Başlık şeridi:** açıklama var — "Üst kabuk ile aynı (Öğretmen Odası açıklaması)"; eylemler: —

**Gezinme:** sekmeler (7 sekmeli SekmeCubugu; varsayılan sekme) (SekmeCubugu); alt gezinme: yok (≥1024 px iki sütun; dar ekranda liste ⇄ sohbet geçişi)

**Bölümler (sırayla):**

1. Sol panel ‘KONUŞMALAR’: büyük harf başlık, Öğrenci ara, konuşma satırları (baş harf avatarı, ad, sınıf, ‘Son mesaj: …’, okunmamış rozeti)
2. Sağ panel: seçimsizken ‘Başlamak için bir konuşma seçin.’; seçilince çocuk adı + sınıf başlığı, mesaj akışı (gün ayracı Bugün/Dün/uzun tarih, balonlar, saat, İletildi/Okundu tikleri), gönderim formu
3. Yönetici için: formun yerine bilgi notu ‘Mesaj gönderme yalnızca öğretmenlere açıktır…’ + Mesajlar (/messages) bağlantısı

**Eylemler:**

- **Konuşma satırı** (ghost; Sol panel (ham button, bekçi istisnası)): Konuşmayı açar; öğretmende mark_thread_read çağırır
- **Konuşmalara dön** (ghost; Sohbet paneli üstü (yalnız <1024 px)): Listeye döner — koşul: Dar ekran + seçili konuşma
- **Gönder** (primary; Form sağ alt (size sm, Send ikonu)): send_message RPC; Enter da gönderir (Shift+Enter yeni satır) — koşul: Yalnız teacher; metin boş değilse
- **Mesajlar (bağlantı)** (link; Yönetici bilgi notu içinde): /messages ekranına gider — koşul: owner/admin
- **Tekrar dene** (primary; Konuşma listesi hata EmptyState): Konuşma sorgusunu yeniler — koşul: Sorgu hatası

**Veri giriş alanları:**

- Konuşma listesi › **Öğrenci ara** (metin): toLocaleLowerCase(‘tr-TR’) alt dize; yalnız çocuk adı — Etiket sr-only; sınıf/mesaj metninde aramaz
- Sohbet › **Mesajınızı yazın** (textarea, zorunlu): mesajGonderSchema: trim, 1–2000; maxLength + canlı sayaç (n/2000) — Yalnız teacher; Enter = gönder dokunmatik klavyede de

**Listeler:**

- **Konuşma listesi** — sütunlar: Avatar (baş harf), Öğrenci adı, Sınıf adı, Son mesaj önizlemesi, Okunmamış rozeti (yalnız teacher); süzgeçler: Öğrenci ara; sıralama: last_message_at azalan (sunucu); sayfalama: yok; yalnız en az bir mesajı olan konuşmalar listelenir; kart dönüşümü: <1024 px: liste ve sohbet aynı anda gösterilmez (tek panel); satır eylemleri: Satıra tıkla = aç
- **Mesaj akışı** — sütunlar: Gün ayracı, Balon (gövde), Saat, Tik (İletildi/Okundu); süzgeçler: —; sıralama: created_at artan; sayfalama: YOK — artan sıra + limit 100 = konuşmanın İLK 100 mesajı; sonrasındaki yeni mesajlar hiç yüklenmez; kart dönüşümü: —; satır eylemleri: —

**Dört durum:** yükleniyor — Konuşma listesi: 3 iskelet (h-11, h-24 ×2); akış: 2 balon iskeleti; boş — Liste: ‘Henüz konuşma yok. Bir veli size mesaj gönderdiğinde burada görünecek.’; akış: ‘Henüz mesaj yok. İlk mesaj gönderildiğinde burada görünür.’; seçimsiz: ‘Başlamak için bir konuşma seçin.’; hata — Konuşma listesi: EmptyState ‘Mesajlar yüklenemedi’ + Tekrar dene; akış: aynı metinle EmptyState; gönderim hatası toast (mapMessageError); yetkisiz — Sekme düzeyinde yok; yazma yetkisi olmayan owner/admin için form yerine bilgi notu

**Bulgular:**

- [KRİTİK · islev] Konuşma akışı artan sırada ve limit 100 ile çekiliyor: bir konuşmada 100’ü aşan mesajdan sonra EN YENİ mesajlar hiç görünmüyor (ilk 100 yüklenir), oysa okunmamış rozeti ve Mesaj Merkezi bunları sayar. Aktif bir veli–öğretmen yazışması bir eğitim yılında kolayca 100’ü aşar; sessizce, uyarısız kırpılır. Aynı SohbetAkisi veli portalında da kullanıldığından veli de yeni mesajları göremez. — kanıt: features/messages/api.ts fetchMessages (order created_at artan + MESSAGE_LIST_LIMIT); features/teacher-portal/components/sohbet-akisi.tsx; features/parent-portal/components/mesajlar-karti.tsx (aynı bileşen) — öneri: En yeni 100’ü azalan sıralı çekip ters çevir + ‘Önceki mesajlar’ imleçli sayfalama; sınır dolunca görünür uyarı.
- [orta · islev] Öğretmen konuşma BAŞLATAMIYOR: liste yalnız en az bir mesajı olan konuşmaları gösteriyor ve boş durum ‘Bir veli size mesaj gönderdiğinde burada görünecek’ diyor; oysa send_message RPC’si öğretmene kendi sınıfındaki bir çocuk için konuşma açma izni veriyor. Olay/uyarı bildirmek isteyen öğretmen veliye ilk mesajı gönderemez; sınıf geneli toplu mesaj da yok. — kanıt: features/teacher-portal/components/konusma-listesi.tsx + messages.ts mesajlar.konusmalar.bos; supabase/migrations/20260805104000_mesajlasma_rpc.sql (v_role='teacher' dalı) — öneri: ‘Yeni mesaj’ (sınıfın öğrencisi/velisi seç) ve sınıf geneli toplu mesaj; RPC değişmeden uygulanabilir.
- [orta · ux] Sohbet paneli sabit yükseklik almıyor (veli kartında h-chat 480 px kutu var, öğretmen panelinde yok): uzun konuşmada sayfa uzar, yazı alanı en alta itilir, otomatik kaydırma sayfayı kaydırır; masaüstünde seçim yokken 190 px’lik boş bir kutu. Aynı SohbetAkisi iki yerde iki farklı çerçevede. — kanıt: features/teacher-portal/components/mesajlar-sekmesi.tsx (sarmalayıcıda yükseklik yok); features/parent-portal/components/mesajlar-karti.tsx (h-chat); portal_teacher-1280.jpeg — öneri: Viewport’a bağlı sabit yükseklikli iki panel (yeni token), mesaj listesi içte kayar, yazı alanı yapışkan.
- [düşük · ux] Enter = gönder dokunmatik klavyede de geçerli (satır başı için Shift+Enter yok): telefondaki öğretmen yanlışlıkla yarım mesaj gönderir. Balonlarda gönderen adı yok — bir sınıfta iki öğretmen ya da iki veli olduğunda kimin yazdığı anlaşılmıyor (yönetici görünümünde de). — kanıt: sohbet-akisi.tsx handleKeyDown, balon yapısı — öneri: Kaba işaretçide Enter = satır başı; ilk mesajda/grup değişiminde gönderen adı + rol rozeti.

**Yeniden düzenleme fırsatları:**

- Gelen kutusu düzeni: solda konuşma listesi (avatar, çocuk adı · sınıf, son mesaj, saat, okunmamış sayısı; ‘Okunmamış / Tümü’ çipi), sağda sabit yükseklikli sohbet; yapışkan yazı alanı; mobilde liste ⇄ sohbet geçişi (mevcut kalıp).
- ‘Yeni mesaj’: sınıfın öğrencilerini/velilerini arayarak konuşma başlat; ‘Tüm sınıf velilerine duyur’ kısayolu Duyurular’a bağlanır (Toplu İletişim yer tutucusunun gerçek karşılığı).
- Balonlara gönderen adı (veli adı + yakınlık), hızlı yanıt şablonları (‘Teşekkürler, not aldım’), fotoğraf ekleme (galeri hattı + rıza denetimiyle), okul tanımlı yanıt saatleri bilgisi.
- Mobil: Enter satır başı; gönder düğmesi sabit; 44 px hedefler.
- Yönetici görünümü: /messages ile aynı SohbetPaneli bileşeni (tek kaynak), form yerine ‘Görüntüleme modu’ şeridi.

**Görüntü notları:** Yönetici 1280/375/768 + koyu 1280/375 ve öğretmen 1280/375 + koyu 1280 görüntüleri (hepsi konuşma SEÇİLMEMİŞ durum; sohbet paneli ve gönderim formu kodla değerlendirildi). Öğretmende konuşmada kırmızı ‘1’ rozeti, yan menüde ‘Öğretmen Odası’ üstünde de rozet. 1280’de sağ panel 190 px yüksekliğinde boş kutu; 375’te yalnız liste. Koyu temada avatar/liste sınırları çok soluk. Korunacaklar: gün ayracı + İletildi/Okundu tikleri, karakter sayacı, mobilde liste ⇄ sohbet geçişi (‘Konuşmalara dön’), okunmamış rozeti, Realtime.

### /portal/teacher?sekme=galeri — Öğretmen Odası

**Roller:** teacher (Öğretmen): kendi sınıfı için fotoğraf/video yükler, kendi paylaşımını siler, owner (Kurucu), admin (Yönetici): tüm sınıflara yükler, herkesin paylaşımını silebilir (manage-media EF kapısı) · **Amaç:** Sınıf galerisine fotoğraf/video yüklemek (tüm sınıf velileri ya da tek öğrencinin velisi için, KVKK beyanıyla) ve sınıf paylaşımlarını listelemek/silmek.

**Dosyalar:** `apps/web/src/features/teacher-portal/components/galeri-sekmesi.tsx`, `apps/web/src/features/teacher-portal/components/medya-yukleme-karti.tsx`, `apps/web/src/features/media/api.ts`, `apps/web/src/features/media/messages.ts`, `apps/web/src/features/teacher-portal/messages.ts (galeri)`

**Başlık şeridi:** açıklama var — "Üst kabuk ile aynı (Öğretmen Odası açıklaması)"; eylemler: —

**Gezinme:** sekmeler (7 sekmeli SekmeCubugu; bu kayıt ‘Foto & Video Galerisi’ sekmesi) (SekmeCubugu); alt gezinme: yok

**Bölümler (sırayla):**

1. Sınıf seçici (yalnız birden çok sınıf varsa; tek sınıf otomatik seçilir)
2. Yeni Paylaşım kartı: dosya seçici, Başlık + Açıklama (iki sütun), hedef radyosu (Tüm sınıf velileri / Yalnızca bir öğrencinin velisi) [+ öğrenci seçici], KVKK beyan checkbox’ı, Paylaş, KVKK notu; başarıda 4 sn’lik yeşil satır içi bant
3. Sınıf Paylaşımları kartı: sayaç + 1/2/3 sütun kart ızgarası (önizleme, başlık, açıklama, rozetler, Sil)

**Eylemler:**

- **Fotoğraf veya video seçin** (secondary; Yeni Paylaşım kartı (FileTrigger)): Dosya seçer (jpeg/png/webp/mp4/webm); seçilince etiket dosya adına döner — koşul: Yükleme sürerken disabled
- **Paylaş** (primary; Yeni Paylaşım kartı altı): request-upload → imzalı yükleme → finalize (manage-media EF); liste yenilenir, form sıfırlanır — koşul: Dosya + başlık + (tüm sınıf: KVKK beyanı \| tek öğrenci: öğrenci seçili)
- **Sil** (ghost; Galeri kartı sağ alt (size md, aria-label ‘Sil: {başlık}’)): ConfirmDialog (danger) → EF delete — koşul: Kendi yüklemesi ya da owner/admin
- **Tekrar dene** (primary; Hata EmptyState’leri): Sınıf/medya sorgusunu yeniler — koşul: Sorgu hatası

**Veri giriş alanları:**

- Sınıf seçimi › **Sınıf** (select, zorunlu): Birden çok sınıfta seçim gerekir; yer tutucu etiketle aynı (‘Sınıf’) — Seçilmeden sayfa boş kalır
- Yeni Paylaşım › **Fotoğraf veya video** (dosya, zorunlu): image/jpeg·png·webp, video/mp4·webm; EF üst sınırı 10 MB (istemcide DENETLENMEZ) — Tek dosya; önizleme ve ilerleme yok
- Yeni Paylaşım › **Başlık** (metin, zorunlu): maxLength 120; boşsa Paylaş kapalı — Dosya adından otomatik öneri yok
- Yeni Paylaşım › **Açıklama (isteğe bağlı)** (metin): Üst sınır istemcide yok — Tek satırlık Input
- Yeni Paylaşım › **Kimlerle paylaşılsın?** (radio, zorunlu): Tüm sınıf velileri \| Yalnızca bir öğrencinin velisi
- Yeni Paylaşım › **Öğrenci seçin** (select, zorunlu): Yalnız tek öğrenci hedefinde; sunucuda veli rızası (consents) denetlenir → riza_yok — Çocuk listesi arama içermiyor
- Yeni Paylaşım › **Diğer öğrencilerin yüzleri maskelendi ya da görünmüyor (KVKK)** (checkbox, zorunlu): Tüm sınıf hedefinde Paylaş için zorunlu beyan; tek öğrencide kapı değil — Öğretmenin öz beyanı; uygulama içi maskeleme aracı yok

**Listeler:**

- **Sınıf Paylaşımları** — sütunlar: Önizleme (img/video, aspect-video), Başlık, Açıklama (2 satır), Rozetler: Video / Özel paylaşım / KVKK Maskeli, Sil; süzgeçler: Sınıf (yalnız birden çok sınıfta); sıralama: created_at azalan; sayfalama: yok; kart dönüşümü: Izgara 1 / 2 (sm) / 3 (lg) sütun; satır eylemleri: Sil (kendi ya da owner/admin)

**Dört durum:** yükleniyor — Sınıf listesi: 2 iskelet; galeri: 3 aspect-video iskeleti; boş — Sınıf yok: ‘Atanmış sınıfınız yok / Galeriyi kullanabilmek için bir sınıfa atanmanız gerekiyor.’; paylaşım yok: ikonlu ‘Henüz paylaşım yok.’ (açıklama/eylem yok); sınıf seçilmemiş: HİÇBİR durum yok (boş sayfa); hata — EmptyState ‘Galeri yüklenemedi’ + Tekrar dene (sınıf ve medya için ayrı); yükleme hatası toast (mapMediaError); yetkisiz — Sekmede yok (owner/admin/teacher hepsi yükleyebilir)

**Bulgular:**

- [orta · ux] Birden çok sınıfı olan kullanıcıda (yönetici hep) ekran yalnız yer tutucusu etiketle aynı olan ‘Sınıf’ seçicisiyle açılıyor; ‘Bir sınıf seçin’ yönlendirmesi ya da boş durum yok — sayfa bomboş görünüyor, galeri ve yükleme formu seçime kadar gizli. Son seçim hatırlanmıyor. — kanıt: portal_teacher_sekme_galeri-1280.jpeg / -375.jpeg; galeri-sekmesi.tsx (classId null iken GaleriIcerik çizilmez) — öneri: Sınıf kartları ya da ‘Tüm sınıflar’ akışı; kalıcı sayfa-düzeyi sınıf seçici; seçilmemişse ‘Bir sınıf seçin’ boş durumu.
- [orta · islev] 10 MB sınırı istemcide hiç denetlenmiyor (MEDIA_MAX_BYTES tanımlı, test edilmiş ama yukle() kullanmıyor), formda tür/boyut sınırı yazmıyor ve video (mp4/webm) da 10 MB ile sınırlı: telefon videoları reddediliyor, hata ise genel ‘Girilen bilgileri kontrol edin.’ olarak dönüyor. Yükleme ilerlemesi ve önizleme yok; tek dosya seçilebiliyor. — kanıt: features/media/api.ts MEDIA_MAX_BYTES (kullanılmıyor) + yukle; supabase/functions/manage-media/index.ts MAX_UPLOAD_BYTES; features/media/messages.ts gecersiz_girdi — öneri: Seçimde tür/boyut denetimi + açık mesaj (‘Dosya en fazla 10 MB; videoyu kısaltın’); sınırı video için yeniden değerlendir; küçük resim önizleme + ilerleme çubuğu; çoklu seçim.
- [orta · islev] KVKK modeli iki fotoğraf akışında farklı: Galeri’de tüm sınıf paylaşımı öğretmenin ‘diğer öğrencilerin yüzleri maskelendi ya da görünmüyor’ öz beyanına dayanıyor (uygulama içi maskeleme yok; grup fotoğrafı çoğu zaman bu beyanı karşılayamaz — onay kutusu formaliteye dönüşür), Günlük Akış fotoğrafları ise sınıftaki her çocuğun rızasını sunucuda denetliyor ve eksik rızada yüklemeyi kapatıyor. — kanıt: features/teacher-portal/messages.ts galeri.yukleme.kvkkBeyan; features/bulletins/components/bulten-foto-bolumu.tsx fetchMissingPhotoConsents — öneri: Galeri’de de rıza-boşluğu denetimi (‘Papatya: 2 çocuğun fotoğraf rızası yok’); beyan yalnız istisna akışında; tek model.
- [düşük · ux] Galeri kartlarında görsele tıklayınca büyütme yok (veli tarafında lightbox var, öğretmende yok); başlık zorunlu olduğundan tek dokunuşluk hızlı paylaşım mümkün değil; her kartta metinli ‘Sil’ düğmesi; başarı bildirimi satır içi bant, hata toast (karışık dil). — kanıt: galeri-sekmesi.tsx GaleriKarti; medya-yukleme-karti.tsx basariBandiGorunur — öneri: Lightbox, başlığı dosya adı/tarihten öner, kartta ⋯ menüsü, tek bildirim dili.

**Yeniden düzenleme fırsatları:**

- Medya kitaplığı düzeni: üstte sürükle-bırak yükleme alanı (çoklu dosya, küçük resim önizleme, dosya başına ilerleme); altta sınıf galerisi ızgarası; kartta hover’da ⋯ menüsü (Sil), tıklayınca lightbox.
- Paylaşım hedefi ve rıza özeti tek çip satırında: ‘Papatya sınıfı · 18 veli · 2 çocuğun rızası yok’ — rıza eksiği varsa hangi çocukların fotoğraflarının dışarıda bırakılacağı görünür; beyan kutusu yalnız istisna.
- Başlık otomatik (‘Bahçe etkinliği · 19 Eki’) ve isteğe bağlı; ‘Paylaş’ yanında ‘Yalnız ilgili çocuğun velisi’ çipi.
- Sınıf seçici sayfa başlığında kalıcı (Öğretmen Odası bağlamı), seçilmemişse ‘Bir sınıf seçin’ boş durumu.

**Görüntü notları:** Yönetici 1280/375 açık + 1280 koyu görüntüleri: yalnız ‘Sınıf’ seçicisi görünüyor (çoklu sınıf), geri kalan ekran bomboş; 375’te aktif sekme görünür alana kaydırılmış. Yükleme kartı ve galeri ızgarası görüntüde yok (tek sınıflı öğretmen akışı kodla değerlendirildi). Koyu temada seçici sınırı çok soluk. Korunacaklar: tüm sınıf / tek öğrenci hedef ayrımı, sunucu tarafı rıza ve beyan kapıları, Sil’de ConfirmDialog ve sahiplik kuralı.

### /portal/teacher?sekme=gunluk-akis — Öğretmen Odası

**Roller:** teacher (Öğretmen): kendi sınıfı için bülten yazar, yayımlar, siler, owner (Kurucu), admin (Yönetici): bulletin.write ile tüm sınıflar için aynı yetki (yan menüde İletişim › Günlük Akış), accounting: erişemez (route guard); bulletin.write olmayan rolde UnauthorizedState · **Amaç:** Öğretmenin sınıfın günlük eğitim akışını (etkinlikler, beslenme, uyku, ruh hâli, yarın notları, fotoğraflar, öğrenciye özel notlar) taslak olarak yazıp velilere yayımlaması.

**Dosyalar:** `apps/web/src/features/bulletins/components/gunluk-akis-sekmesi.tsx`, `apps/web/src/features/bulletins/components/bulten-formu.tsx`, `apps/web/src/features/bulletins/components/bulten-foto-bolumu.tsx`, `apps/web/src/features/bulletins/api.ts`, `apps/web/src/features/bulletins/messages.ts`, `apps/web/src/features/bulletins/icerik.ts`, `packages/shared/src/bulletins.ts`

**Başlık şeridi:** açıklama var — "Üst kabuk ile aynı; yan menüden gelindiğinde üst çubuk kırıntısı ‘Günlük Akış’, H1 ‘Öğretmen Odası’"; eylemler: —

**Gezinme:** sekmeler (7 sekmeli SekmeCubugu; bu kayıt ‘Günlük Akış’ sekmesi) (SekmeCubugu); alt gezinme: yok

**Bölümler (sırayla):**

1. Sınıf seçici + Tarih seçici (DatePicker; varsayılan bugün, İstanbul)
2. Durum satırı: Taslak/Yayımlandı rozeti, ‘Güncellendi’ (info) rozeti, okundu sayacı ‘X/Y veli okudu’
3. Form kartı: Başlık · Etkinlikler · Beslenme (3 Select) · Uyudu mu? (radyo) [+ süre] · Ruh hâli · Yarın için notlar · Öğrenciye özel not (sınıftaki her öğrenci için bir satır) — bölümler okul ayarına (Ayarlar › İşleyiş › Günlük Akış) göre görünür
4. Eylem satırı: Taslak Kaydet · Yayımla · Dünü Kopyala · Taslağı Sil
5. Fotoğraflar kartı (ayar açıksa): önce taslağı kaydet bilgisi → Fotoğraf Ekle, rıza uyarısı, küçük resim ızgarası (büyüt / İndir / Sil)

**Eylemler:**

- **Taslak Kaydet** (secondary; Form altı (submit)): save_daily_bulletin; yayımlı bültende de AYNI düğme (değişiklik anında velilere yansır, ‘Güncellendi’ rozeti çıkar) — koşul: Her durumda görünür
- **Yayımla** (primary; Form altı): Kaydet + publish_bulletin ardışık — koşul: Yeni ya da taslak bülten
- **Dünü Kopyala** (secondary; Form altı): Seçili günün bir önceki günündeki başlık+içeriği forma doldurur (çocuk notları kopyalanmaz); onay sormaz — koşul: Yeni ya da taslak bülten
- **Taslağı Sil** (secondary; Form altı): ConfirmDialog (danger) → delete_bulletin — koşul: Taslak bülten (fotoğraf varken foto_var hatası)
- **Fotoğraf Ekle** (secondary; Fotoğraflar kartı (FileTrigger)): request-upload → yükleme → finalize (manage-bulletin-photos) — koşul: Taslak kayıtlı + sınıfın tüm çocuklarının fotoğraf rızası var
- **Fotoğraf küçük resmi** (ikon; Fotoğraflar ızgarası (ham button)): Lightbox Dialog açar (aria-label ‘Fotoğraflar fotoğrafını büyüt’ — hepsi aynı ad)
- **İndir · Sil** (ghost; Fotoğraf altı): İmzalı URL açar / ConfirmDialog ile siler

**Veri giriş alanları:**

- Seçiciler › **Sınıf** (select, zorunlu): RLS kümesi (öğretmen kendi sınıfları, yönetici tümü); ilk sınıf varsayılan — Sınıf/tarih değişince form sıfırlanır (key ile remount) — kaydedilmemiş içerik uyarısız silinir
- Seçiciler › **Tarih** (tarih, zorunlu): Geçerli takvim günü; bir sınıf+gün için tek bülten (mukerrer_bulten)
- Bülten formu › **Başlık** (metin, zorunlu): bultenSchema: trim, 1–120; maxLength 120
- Bülten formu › **Etkinlikler** (textarea): ≤2000 (maxLength) — Sayaç yok
- Bülten formu › **Beslenme — Kahvaltı / Öğle / İkindi** (select): Hepsini yedi \| Bir kısmını yedi \| Yemedi — ‘Seçilmedi’ yalnız yer tutucu: bir kez seçilince temizlenemez
- Bülten formu › **Uyudu mu?** (radio): Uyudu \| Uyumadı; Uyumadı’ya dönünce süre silinir — Seçim geri alınamaz (Belirtilmedi yok)
- Bülten formu › **Uyku süresi (dakika)** (sayı): Tam sayı 0–600: ‘Süre 0-600 dakika arasında olmalı’; yalnız ‘Uyudu’da görünür — Tarayıcı spinner’lı number alanı
- Bülten formu › **Ruh hâli** (textarea): ≤2000 — Serbest metin (çocuk bazlı seçici değil)
- Bülten formu › **Yarın için notlar** (textarea): ≤2000
- Bülten formu › **Öğrenciye özel not (öğrenci başına)** (metin): ≤500; aynı çocuk iki kez olamaz; yalnız o çocuğun velisi görür — Sınıftaki herkes boş girişle listelenir (8 öğrenci → 8 satır)
- Fotoğraflar › **Fotoğraf Ekle** (dosya): image/jpeg·png·webp, ≤10 MB (ihlal ‘Girilen bilgileri kontrol edin.’); önce taslak kaydı; rıza boşluğu varsa kapalı — Tek dosya

**Listeler:**

- **Fotoğraf ızgarası** — sütunlar: Küçük resim (kare), İndir, Sil; süzgeçler: —; sıralama: created_at artan; sayfalama: yok; kart dönüşümü: 2 sütun / sm+ 4 sütun; satır eylemleri: Büyüt (lightbox), İndir, Sil
- **Öğrenciye özel not satırları** — sütunlar: Öğrenci adı, Not girişi; süzgeçler: —; sıralama: Ad sırası (sunucu); sayfalama: yok; kart dönüşümü: sm altında etiket üstte, giriş altta; satır eylemleri: —

**Dört durum:** yükleniyor — Seçiciler ve ayar yüklenirken 2 iskelet; seçili gün: tek büyük iskelet; boş — Sınıf yok: ‘Sınıf bulunamadı / Bu bültenin gösterileceği bir sınıf yok.’; foto yok: ikonlu ‘Henüz fotoğraf eklenmedi’ + açıklama; hata — EmptyState ‘Bülten yüklenemedi’ + Tekrar dene (sınıf/ayar ve gün için ayrı); kaydet/yayımla/sil hataları toast (mapBulletinError); yetkisiz — bulletin.write yoksa UnauthorizedState ‘Bu sayfayı görüntüleme yetkiniz yok’

**Bulgular:**

- [yüksek · metin] Yayımlanmış bültende birincil kaydetme düğmesi ‘Taslak Kaydet’ olarak kalıyor ama değişiklikler anında velilere yansıyor (RPC yayımlı satırı yayımlı bırakır, ‘Güncellendi’ rozeti çıkar). Etiket ‘taslak’ diyerek öğretmeni yanıltıyor: yarım bırakılmış düzenleme canlıya çıkıyor. — kanıt: features/bulletins/components/bulten-formu.tsx (taslakKaydetButonu her durumda); supabase/migrations/20260815130000_g23_bulten_rpc.sql (yayımlı satır güncellemesi); features/bulletins/api.ts guncellendiMi — öneri: Duruma göre etiket: taslakta ‘Taslak Kaydet’, yayımlıda ‘Değişiklikleri yayınla’ + ‘Veliler görecek’ ipucu; yayımlı bültende onay özeti.
- [orta · ux] Uzun tek sütunlu form (8 öğrencide kart ≈1 250 px, 25 öğrencide ≈2 100 px): sınıf+tarih seçicileri kaydırınca kaybolur, eylem düğmeleri yalnız formun sonunda (yapışkan değil), otomatik taslak yok. Sınıf ya da tarih değişince form (remount) kaydedilmemiş içerik uyarısız silinir. Öğrenciye özel not alanı sınıftaki herkesi boş girişle sıralıyor (çoğu gün çoğu boş). — kanıt: bulten-formu.tsx; gunluk-akis-sekmesi.tsx (key={classId:tarih}); portal_teacher_sekme_gunluk-akis-1280.jpeg / -375.jpeg — öneri: Yapışkan alt eylem çubuğu + otomatik kayıt göstergesi + kirli form uyarısı; öğrenci notları ‘Öğrenci notu ekle’ (aramalı çocuk seçici) ile isteğe bağlı satırlar.
- [orta · islev] Seçimler temizlenemiyor: Beslenme Select’lerinde ‘Seçilmedi’ yalnız yer tutucu (listede yok) ve ‘Uyudu / Uyumadı’ radyosunda ‘Belirtilmedi’ seçeneği yok — yanlış tıklama kalıcı; bölümü boş bırakmak için formu sıfırlamak gerekir. — kanıt: bulten-formu.tsx (SelectItem yalnız all/some/none; RadioGroup iki seçenek) — öneri: ‘Belirtilmedi’ seçeneği ya da her alanın yanında ‘Temizle’ bağlantısı.
- [orta · bilgi-mimarisi] Günlük Akış (sınıf bülteni) ile Günlük Rapor (çocuk karnesi) aynı kavramları (beslenme, uyku, ruh hâli) iki yerde topluyor; menüde adlar birbirine çok yakın (‘Günlük Rapor’ / ‘Günlük Akış’) ve ikisini ayıran bir açıklama yok — öğretmen hangisini ne için dolduracağını bilmeli, veli iki farklı yerde benzer bilgi görür. — kanıt: nav-items.ts GUNLUK_RAPOR (/reports/new) ve GUNLUK_AKIS_*; features/bulletins/messages.ts altbaslik; features/development/messages.ts (karne istatistikleri aynı alanlardan) — öneri: Menü/başlık açıklaması (‘Günlük Akış: sınıfa toplu bülten · Günlük Rapor: çocuğa özel’); mümkünse tek giriş yüzeyi (bülten alanlarını rapordan ön-doldur).
- [düşük · ux] ‘Dünü Kopyala’ seçili tarihin bir önceki gününü kopyalıyor (etiket yanlış), mevcut başlık/içeriği onaysız eziyor (şablon uygulamasında onay var), birincil eylemlerin yanında aynı ağırlıkta duruyor. — kanıt: bulten-formu.tsx kopyalaMutation / oncekiGun; messages.ts form.duenuKopyalaButonu — öneri: ‘Önceki günden doldur’ başlığın yanında; form doluysa onay; etiket tarih-bağımsız.
- [düşük · erisilebilirlik] Fotoğraf küçük resimleri ham button ve hepsinin erişilebilir adı aynı (‘Fotoğraflar fotoğrafını büyüt’); img alt boş. Koyu temada radyo/select/textarea sınırları (≈1.2:1) kart zeminine karışıyor, ‘Uyudu / Uyumadı’ daireleri görünmüyor. — kanıt: bulten-foto-bolumu.tsx (aria-label, alt=''); portal_teacher_sekme_gunluk-akis-1280.jpeg (koyu) — öneri: ‘{n}. fotoğrafı büyüt’; alan sınırı ≥3:1 (kullanıcı kararı).

**Yeniden düzenleme fırsatları:**

- Bölümlü akordeon form + yapışkan alt çubuk (Kaydedildi 14:32 · Taslak kaydet · Yayımla) ve sağda ‘Veli görünümü’ canlı önizleme; yayımlıda düğme ‘Değişiklikleri yayınla’ ve ‘Güncellendi’ rozeti.
- Sınıf ve tarih seçicileri sayfa başlığında kalıcı (sınıf bağlamı sekmeler arası paylaşılır); tarih için ‹ Dün · Bugün · Yarın › hızlı gezinme.
- Öğrenci notları: ‘Öğrenci notu ekle’ — aramalı çocuk seçici + yalnız dolu satırlar; Beslenme ve uyku için tek dokunuşluk segment kontrolleri (Belirtilmedi dahil).
- Fotoğraflar kartı: sürükle-bırak, ilerleme, rıza özeti çipi (‘2 çocuğun rızası yok: Ali, Ece’ → öğrenci kartı bağlantısı); kayıt zorunluluğu otomatik taslak ile ortadan kalkar.
- Günlük Rapor ile alan örtüşmesi için ‘Bu günün raporlarından özetle’ önerisi (öğretmen ikinci kez yazmaz).

**Görüntü notları:** Yönetici 1280/375 açık + 1280 koyu: tüm bölümler açık, tek sınıf seçili (Lale), 8 öğrenci notu satırı; form kartı ≈1 250 px (1280). 375’te alanlar tek sütun, ‘Dünü Kopyala’ ikinci satıra düşüyor. Tarama ‘select 1x1 …’ gizli native select’leri raporlamış (Radix; sorun değil). Koyu temada alan sınırları kayboluyor. Yayımlı bülten durumu görüntüde yok (kodla değerlendirildi). Korunacaklar: ayar bazlı bölüm görünürlüğü, ‘Güncellendi’ rozeti, okundu sayacı, yayın öncesi rıza boşluğu denetimi, aynı sınıf+gün için tek bülten.

### /portal/teacher?sekme=ilac — Öğretmen Odası

**Roller:** teacher (Öğretmen): sınıfındaki çocuklar için ilaç verildi kaydı oluşturur (log_medication yalnız teacher), owner (Kurucu), admin (Yönetici): salt-okunur — kayıtları ve roster’ı görür, form yerine bilgi notu · **Amaç:** Öğretmenin bir öğrenciye verdiği ilacı (ad/doz + not) kaydetmesi; bugünkü ve geçmiş kayıtların izlenmesi; sağlık rızası olmayan çocuk için kaydın engellenmesi.

**Dosyalar:** `apps/web/src/features/teacher-portal/components/ilac-sekmesi.tsx`, `apps/web/src/features/medication/api.ts`, `apps/web/src/features/medication/messages.ts`, `apps/web/src/features/health/api.ts (fetchHealthProfiles → get_org_health_roster)`, `packages/shared/src/medication.ts`

**Başlık şeridi:** açıklama var — "Üst kabuk ile aynı; sekme etiketi ve kart başlığı aynı (‘İlaç Takibi’ iki kez)"; eylemler: —

**Gezinme:** sekmeler (7 sekmeli SekmeCubugu; bu kayıt ‘İlaç Takibi’ sekmesi) (SekmeCubugu); alt gezinme: yok

**Bölümler (sırayla):**

1. Satır içi yeşil başarı bandı (4 sn) ‘İlaç kaydı oluşturuldu.’
2. Kart 1 ‘İlaç Takibi’: salt-okunur not (yönetici), Öğrenci ara, öğrenci akordeon satırları (ad + ‘İlaç planı var’ pili + chevron); açılınca plan metni, rıza uyarısı, ‘İlaç Verildi Kaydı’ başlığı, İlaç / doz, Not, Kaydet
3. Kart 2 ‘Bugünkü Kayıtlar’ (sayaç çipi + satırlar)
4. Kart 3 ‘Geçmiş Kayıtlar’ (bugün hariç son 30)

**Eylemler:**

- **Öğrenci satırı (ad + chevron)** (ghost; Kart 1 (Button, aria-expanded)): Akordeonu açar/kapar (aynı anda tek satır)
- **Kaydet** (primary; Açılan satırın altı (aria-label ‘{ad} için ilaç kaydı oluştur’)): log_medication → başarı bandı, bugünkü liste yenilenir — koşul: Yalnız teacher + çocuğun sağlık verisi rızası var
- **Tekrar dene** (primary; Hata EmptyState): Roster ve kayıt sorgularını yeniler — koşul: Sorgu hatası

**Veri giriş alanları:**

- Öğrenci listesi › **Öğrenci ara** (metin): Ad soyad üzerinde toLowerCase().includes — Türkçe İ/ı duyarsız DEĞİL (‘ipek’ → ‘İpek Güneş’ bulunmaz) — Yalnız aria-label; görünür etiket yok
- İlaç Verildi Kaydı › **İlaç / doz** (metin, zorunlu): ilacKaydiSchema: trim, 1–200; hata metni ‘İlaç adı zorunludur.’ (katalogdan); rıza yoksa/ yönetici ise devre dışı — Serbest metin; doz saati seçilemez (her zaman ‘şimdi’)
- İlaç Verildi Kaydı › **Not (isteğe bağlı)** (textarea): ≤500 (maxLength) — Sayaç yok

**Listeler:**

- **Öğrenci listesi (akordeon)** — sütunlar: Ad soyad, ‘İlaç planı var’ pili (accent-orange), Chevron; süzgeçler: Öğrenci ara; sıralama: Planı olanlar üstte, sonra tr sıralı alfabetik (istemci); sayfalama: yok — tüm roster (yönetici için org geneli, ≈27 satır ≈1 600 px); kart dönüşümü: Tek sütun; mobilde aynı; satır eylemleri: Aç/kapa, Kaydet (teacher + rıza)
- **Bugünkü Kayıtlar** — sütunlar: Saat (SS:dd), Öğrenci, İlaç / doz, Veren, Not (italik); süzgeçler: —; sıralama: given_at azalan; sayfalama: yok (sorgu tavanı 300 kayıt); kart dönüşümü: sm altında dikey kart; satır eylemleri: —
- **Geçmiş Kayıtlar** — sütunlar: Saat (TARİH YOK), Öğrenci, İlaç / doz, Veren, Not; süzgeçler: —; sıralama: given_at azalan; bugün hariç ilk 30; sayfalama: yok (30 ile kesilir); kart dönüşümü: sm altında dikey kart; satır eylemleri: —

**Dört durum:** yükleniyor — 3 iskelet (h-72, h-40 ×2); boş — Roster boşsa ‘Öğrenci yok / Sınıfına henüz öğrenci atanmamış olabilir ya da arama sonucu boş.’; ‘Bugün ilaç kaydı yok.’; ‘İlaç kaydı bulunmuyor.’; hata — EmptyState ‘İlaç kayıtları yüklenemedi’ + Tekrar dene; kayıt hatası toast; rıza yoksa satır içinde role=alert uyarı (‘Bu öğrenci için sağlık verisi rızası yok — ilaç kaydı oluşturulamaz.’); yetkisiz — Sekme düzeyinde yok; owner/admin için salt-okunur not (kart üstünde VE her açılan satırda tekrar)

**Bulgular:**

- [yüksek · islev] ‘Geçmiş Kayıtlar’ satırları yalnız saat (SS:dd) gösteriyor, gün/tarih yok: dünkü ile geçen haftaki ilaç kaydı ayırt edilemiyor (ekranda 22:15 / 19:10 / 22:10 satırları). Tıbbi kayıtta tarih eksikliği denetlenebilirliği ve veliyle teyidi bozar; tam tarih-saat biçimleyicisi (formatIlacTarihSaat) zaten var, veli kartı kullanıyor. — kanıt: ilac-sekmesi.tsx KayitSatiri (formatIlacSaati); features/medication/messages.ts formatIlacTarihSaat; portal_teacher_sekme_ilac-1280.jpeg — öneri: Geçmişi gün başlıklarıyla grupla (Dün · 12 Eki) ya da satırda ‘12.10 22:15’; ipucunda tam zaman damgası.
- [yüksek · bilgi-mimarisi] Düzen ‘isim listesi önde’: 27 öğrencilik akordeon (≈1 600 px) ‘Bugünkü Kayıtlar’ ve ‘Geçmiş Kayıtlar’ı ekranın altına itiyor; yönetici için (salt-okunur) bu 27 satır hiçbir işe yaramıyor. Operasyonun asıl sorusu ‘bugün kime ilaç verilecek / verildi mi?’ ve ilaç planı olan çocuk sayısı çoğu zaman 1–3 iken ekranın tamamı tüm sınıfa ayrılıyor. Rıza yok bilgisi de yalnız satır açılınca görünüyor. — kanıt: portal_teacher_sekme_ilac-1280.jpeg / -375.jpeg; ilac-sekmesi.tsx (Kart 1 → 2 → 3 sırası, OgrenciSatiri) — öneri: ‘Bugün’ panosu: ilaç planı olan çocuklar (verilecek / verildi, saat) önde; diğerleri arama/‘Kayıt ekle’ yan paneliyle; satırda ‘Rıza yok’ etiketi.
- [orta · islev] Arama düz toLowerCase kullanıyor: ‘İ’ iki karaktere çözüldüğünden ‘ipek’ yazan ‘İpek Güneş’i, ‘ilayda’ ‘İlayda’yı bulamıyor (kayıt listesinde İpek Güneş var). Konuşma araması toLocaleLowerCase(‘tr-TR’), duyuru araması turkishSearchVariants kullanıyor — üç ekran üç farklı arama davranışı. — kanıt: ilac-sekmesi.tsx (arama.trim().toLowerCase()); packages/shared/src/turkish-search.ts; konusma-listesi.tsx — öneri: Tek Türkçe-güvenli arama yardımcısı (turkishSearchVariants).
- [orta · islev] İlaç kaydı serbest metin, saat seçimi yok (kayıt anı = ‘şimdi’; geç girilen doz geriye dönük işlenemez), planlı doz saati/tekrarı yok, mükerrer doz uyarısı yok; ‘Sağlık planı: …’ düz metin olarak gösteriliyor. — kanıt: ilac-sekmesi.tsx (medication/note alanları); features/medication/api.ts logMedication (p_medication, p_note) — öneri: Doz saati alanı (varsayılan şimdi), planlı doz listesi ve ‘son verilişten bu yana’ bilgisi; aynı ilaç 4 saat içinde tekrar girilirse uyarı.
- [orta · islev] Veri minimizasyonu: sekme yalnız ad, ‘plan var’ ve rıza için get_org_health_roster’ı çağırıyor; bu RPC kan grubu, alerji, hastalık, diyet ve acil durum notlarını içeren tam sağlık özetini döndürüyor (yönetici için 27 çocuğun tamamı). Özel nitelikli kişisel veri ekranda gösterilmediği halde tarayıcıya iniyor; Gelişim sekmesi de aynı roster’ı yalnız çocuk adı için kullanıyor. — kanıt: features/health/api.ts HealthProfileListRow / fetchHealthProfiles; ilac-sekmesi.tsx; gelisim-sekmesi.tsx — öneri: Yalnız ad, sınıf, plan var/yok ve rıza döndüren dar bir roster RPC’si.
- [düşük · erisilebilirlik] ‘Kaydet’ düğmesinin görünür adı ‘Kaydet’, erişilebilir adı ‘{ad} için ilaç kaydı oluştur’: aria-label görünür etiketi içermiyor (WCAG 2.5.3 Label in Name; ses kontrolü ‘Kaydet’e tıkla’ çalışmaz). Arama alanında görünür etiket yok (yalnız aria-label). — kanıt: ilac-sekmesi.tsx (aria-label={giveAria(fullName)}); features/medication/messages.ts giveAria — öneri: ‘Kaydet’ görünür adını içeren ad (‘Kaydet — {ad} için ilaç kaydı’) ya da aria-describedby ile bağla.

**Yeniden düzenleme fırsatları:**

- ‘Bugün ilaç panosu’: üstte ilaç planı olan çocuklar kartı (ad, ilaç/doz, plan saati, durum: Bekliyor/Verildi + kim/ne zaman); satırda tek dokunuşluk ‘Verildi’ (doz ve saat otomatik, not isteğe bağlı) — Kaydet formu açmadan; rızası olmayan çocuklarda satır etiketli ve kapalı.
- Planı olmayan çocuk için ‘İlaç kaydı ekle’ yan paneli (Sheet): aramalı öğrenci seçici (Türkçe-güvenli), ilaç/doz, saat, not.
- Geçmiş: gün başlıklı zaman çizelgesi (Dün, 12 Eki …), çocuğa/ilaca göre süzgeç; yönetici için sınıf süzgeci ve salt-okunur şerit (formlar hiç çizilmez).
- Veri: dar roster RPC’si (ad+plan+rıza) ve planlı doz alanı için şema genişlemesi — ürün kararı.

**Görüntü notları:** Yönetici 1280/375 açık + 1280 koyu görüntüleri: 27 akordeon satırı ≈1 600 px, ardından ‘Bugünkü Kayıtlar’ (boş: ‘Bugün ilaç kaydı yok.’) ve ‘Geçmiş Kayıtlar’ (3 kayıt: yalnız saat). Sayfa 1280’de ≈2 540 px, 375’te ≈2 814 px. Kayıtlardan biri ‘E2E Test ilacı 1792350909845’ (test verisi). Öğretmen formu ve rıza yok durumu görüntüde yok (kodla değerlendirildi). Korunacaklar: sağlık rızası kapısı (rıza yoksa form kapalı + açıklama), planı olan çocukların üstte sıralanması, İstanbul-gün ayrımı, yönetici için açık salt-okunur not.

### /portal/teacher?sekme=gelisim — Öğretmen Odası

**Roller:** teacher (Öğretmen): öğrenci+dönem seçer, yapay zekâ taslağı üretir, düzenler, kaydeder, yayınlar, owner (Kurucu), admin (Yönetici): salt-okunur — yayınlanmış raporları görüntüler, form yerine bilgi notu; taslakta eylem yok · **Amaç:** Öğretmenin bir öğrenci için dönemlik gelişim raporunu (dönem istatistikleri + yapay zekâ taslağı) yazıp velilere yayınlaması; geçmiş raporların listelenmesi.

**Dosyalar:** `apps/web/src/features/teacher-portal/components/gelisim-sekmesi.tsx`, `apps/web/src/features/development/api.ts`, `apps/web/src/features/development/messages.ts`, `apps/web/src/features/health/api.ts (öğrenci roster’ı)`, `packages/shared/src/development.ts`

**Başlık şeridi:** açıklama var — "Üst kabuk ile aynı; kart başlığı sekme adıyla aynı (‘Gelişim Raporu (Yapay Zekâ)’ iki kez)"; eylemler: —

**Gezinme:** sekmeler (7 sekmeli SekmeCubugu; bu kayıt ‘Gelişim Raporu (Yapay Zekâ)’ sekmesi — çubuğun en uzun etiketi, 229 px) (SekmeCubugu); alt gezinme: yok

**Bölümler (sırayla):**

1. Satır içi başarı bandı (4 sn): ‘Taslak kaydedildi.’ / ‘Rapor yayınlandı — veli portalında görünür.’
2. Bilgi bandı (sage): taslağın yapay zekâ tarafından üretildiği ve yayınlanmadan velide görünmediği notu
3. Kart ‘Gelişim Raporu (Yapay Zekâ)’: yönetici için tek not; teacher için öğrenci + dönem başlangıcı + dönem bitişi, Dönem Özeti önizlemesi (devam oranı, uyku/beslenme/ruh hâli dağılımı, öne çıkan etkinlikler, öğretmen notları), ‘Yapay Zekâ ile Oluştur’ + kalan hak, düzenlenebilir rapor metni, Taslağı Kaydet · Yayınla; görüntüleme modunda yayınlanmış raporun metni (aynı kartın içinde)
4. Kart ‘Raporlar’: sayaç çipi + rapor satırları (öğrenci, Taslak/Yayınlandı rozeti, dönem, hazırlayan, Düzenle/Görüntüle)

**Eylemler:**

- **Yapay Zekâ ile Oluştur** (primary; Form (bg-gradient-to-r from-natural-sage to-natural-accent ile Button’ı eziyor)): ai-assistant EF development-report; metin editöre yazılır, kalan hak güncellenir — koşul: teacher; öğrenci+geçerli dönem; üretim sürerken disabled
- **Taslağı Kaydet** (secondary; Form altı): save_development_report (taslak-tekilliği: editingId ile aynı taslak güncellenir) — koşul: teacher; rapor metni boş değil
- **Yayınla** (primary; Form altı): ConfirmDialog (‘Rapor yayınlansın mı?’) → kaydet + publish_development_report — koşul: teacher; rapor metni boş değil
- **Düzenle** (secondary; Rapor satırı sağ (size md, aria-label ‘{ad} raporunu düzenle’)): Taslağı forma yükler — koşul: Taslak + teacher
- **Görüntüle** (secondary; Rapor satırı sağ (size md)): Yayınlanmış raporu LİSTENİN ÜSTÜNDEKİ karta okuma modunda açar — koşul: Yayınlanmış rapor
- **Kapat** (secondary; Görüntüleme modu altı): Okuma modundan formu/ nota döner — koşul: Görüntüleme açık
- **Tekrar dene** (primary; Hata EmptyState): Roster ve rapor sorgularını yeniler — koşul: Sorgu hatası

**Veri giriş alanları:**

- Rapor hazırlama › **Öğrenci** (select, zorunlu): ‘Öğrenci seçin.’; ilk öğrenci varsayılan; değişince düzenleme oturumu sıfırlanır — 27+ çocukta arama yok (yalnız Radix yazarak odaklanma)
- Rapor hazırlama › **Dönem başlangıcı** (tarih, zorunlu): gelisimRaporuSchema: geçerli takvim günü; varsayılan 30 gün önce (İstanbul) — Hızlı dönem ön ayarı yok
- Rapor hazırlama › **Dönem bitişi** (tarih, zorunlu): ‘Bitiş tarihi başlangıçtan önce olamaz’; varsayılan bugün
- Rapor hazırlama › **Rapor metni (düzenlenebilir taslak)** (textarea, zorunlu): Kaydet/Yayınla için boş olamaz; maxLength 10 000; 10 satır — Sayaç yok; AI üretimi sürerken de elle yazılabilir

**Listeler:**

- **Raporlar** — sütunlar: Öğrenci, Durum rozeti (Taslak warning / Yayınlandı success), Dönem (gg.AA.yyyy – gg.AA.yyyy), Hazırlayan, Düzenle / Görüntüle; süzgeçler: —; sıralama: created_at azalan (sunucu); sayfalama: yok (200 kayıt tavanı); kart dönüşümü: sm altında satır dikey (metin üstte, düğme altta); satır eylemleri: Düzenle (taslak+teacher), Görüntüle (yayınlanmış)
- **Dönem Özeti (önizleme)** — sütunlar: Devam oranı, Gün sayıları, Uyku, Beslenme (öğün), Ruh hâli, Etkinlikler, Öğretmen notları; süzgeçler: —; sıralama: —; sayfalama: yok; kart dönüşümü: Etiket çipleri sarar; satır eylemleri: —

**Dört durum:** yükleniyor — 2 iskelet (h-80, h-40); istatistik: h-32 iskelet; boş — Roster boş: ‘Öğrenci Bulunamadı / Sınıfına henüz öğrenci atanmamış.’; rapor yok: ‘Henüz gelişim raporu yok.’; dönemde veri yok: sarı uyarı ‘Bu dönemde henüz yoklama/karne verisi yok.’; hata — EmptyState ‘Gelişim raporları yüklenemedi’ + Tekrar dene; üretim hatası satır içi role=alert (hız sınırı, sağlayıcı, içerik engeli…); kayıt/yayın hatası toast; yetkisiz — Sekmede yok; owner/admin için kompozer yerine salt-okunur not, liste yine görünür

**Bulgular:**

- [orta · ux] ‘Görüntüle’ yayınlanmış raporu listenin ÜSTÜNDEKİ karta yazıyor: tıklanan satır aşağıda, içerik yukarıda; kaydırma/odak yönetimi yok. Uzun listede tıklama ‘hiçbir şey olmadı’ gibi görünür; ekran okuyucu odağı satırda kalır. — kanıt: gelisim-sekmesi.tsx (viewingReport → Kart 1 içeriği; RaporSatiri onView) — öneri: Okuma modunu Sheet/Dialog’da aç (odak içeriğe taşınır, Esc ile kapanır) ya da satırı yerinde genişlet.
- [orta · metin] Bilgi bandı teknik olmayan kullanıcı için jargonlu ve gürültülü: ‘Uca yalnızca öğrencinin adı…’ (uç = servis), ‘GÖRÜNMEZ’, ‘ASLA’ büyük harfle, 12 px yoğun paragraf; yönetici için ayrıca kartın kendisi yalnız bir nottan oluşuyor. — kanıt: features/development/messages.ts aiNote / saltOkunurNot; portal_teacher_sekme_gelisim-1280.jpeg — öneri: ‘Yapay zekâ servisine yalnızca çocuğun adı ve özet sayılar gönderilir. Taslak, siz yayınlamadan velilere görünmez.’ + ‘Nasıl çalışır?’ bağlantısı; yönetici için bandı tek satır yap.
- [orta · ux] Kompozer tek uzun kart: öğrenci + iki serbest tarih + önizleme + düğme + 10 satırlık editör + iki düğme; hızlı dönem ön ayarı (Bu ay, Geçen ay, Dönem) yok; 27+ çocuk için aramasız Select; rapor metninde sayaç yok (10 000 sınır). — kanıt: gelisim-sekmesi.tsx GelisimIcerik; features/development/messages.ts compose — öneri: İki adım: (1) çocuk + dönem (aramalı seçici + ön ayar çipleri), (2) taslak editörü + sayaç; Dönem Özeti sağ kolonda.
- [düşük · tutarlilik] ‘Yapay Zekâ ile Oluştur’ düğmesi bg-gradient-to-r from-natural-sage to-natural-accent ile Button primary’yi eziyor — sistemdeki tek gradyan düğme; sekme etiketi (229 px) çubuğun en uzunu ve 7. sekmeyi dışarı itiyor. — kanıt: gelisim-sekmesi.tsx (className gradient); features/teacher-portal/messages.ts sekmeler.gelisim — öneri: Primary + Sparkles ikonu; etiket ‘Gelişim Raporu’ (yapay zekâ bilgisi bantta/ikonda).
- [düşük · bilgi-mimarisi] Rapor listesi süzgeçsiz ve aramasız (200 kayıt tavanı): çocuk/durum/dönem bazlı bulma yok; durum yalnız rozet. Yönetici için taslaklarda hiçbir eylem yok (neden bekleyen taslak olduğunu görüp öğretmene hatırlatamaz). — kanıt: gelisim-sekmesi.tsx RaporSatiri; features/development/api.ts DEVELOPMENT_REPORT_LIMIT — öneri: Durum çipleri (Taslak/Yayınlandı), çocuk arama, ‘N taslak bekliyor’ özeti; yönetici için ‘Öğretmene hatırlat’ (bildirim).

**Yeniden düzenleme fırsatları:**

- İki adımlı akış: Adım 1 çocuk + dönem (aramalı çocuk seçici, ‘Bu ay / Geçen ay / Dönem’ çipleri) → Adım 2 solda editör (sayaçlı, yapışkan Taslak kaydet · Yayınla), sağda Dönem Özeti ve ‘Yapay zekâ ile taslak oluştur’ (kalan hak küçük metin).
- Rapor listesi: çocuk arama + Taslak/Yayınlandı çipleri; satır tıklanınca sağ Sheet’te okuma/düzenleme; yönetici için ‘Bekleyen taslaklar’ sayacı.
- Bilgi bandı tek cümle + ‘Nasıl çalışır?’ açılır kutusu; düğme Button primary (gradyan yok).
- Veli önizlemesi: yayın öncesi ‘Veli bunu böyle görecek’ görünümü.

**Görüntü notları:** Yönetici 1280/375 açık + 1280 koyu görüntüleri: bilgi bandı + yalnız not içeren kart + ‘Raporlar’ (3 kayıt: 2 Yayınlandı, 1 Taslak; hepsi aynı çocuk). 1280’de sekme çubuğu bu sekme aktifken sağ kenarda solarak kesiliyor. Teacher kompozeri ve Dönem Özeti görüntüde yok (kodla değerlendirildi). Koyu temada rozetler ve bant okunur, kart sınırları soluk. Korunacaklar: dönem istatistiği önizlemesi, taslak/yayın ayrımı + onay diyaloğu, kalan yapay zekâ hakkı göstergesi, taslak-tekilliği (aynı taslak güncellenir).

### /portal/teacher?sekme=taslaklar — Öğretmen Odası

**Roller:** teacher (Öğretmen): yöneticinin paylaştığı şube dağıtımı taslaklarını salt-okunur görür; kendi sınıfları ‘Sınıfım’ ile işaretlenir, owner (Kurucu), admin (Yönetici): aynı salt-okunur görünüm (get_shared_distributions RPC’si teacher/owner/admin dışını reddeder) · **Amaç:** Yöneticinin Şube Dağıtımı sihirbazında ‘paylaş’ dediği taslakların (sınıf kadroları ve öğrenci adları) öğretmenlere göstermek; hiçbir düzenleme/yorum yok.

**Dosyalar:** `apps/web/src/features/teacher-portal/components/sube-taslaklari-sekmesi.tsx`, `apps/web/src/features/teacher-portal/api.ts`, `apps/web/src/features/teacher-portal/messages.ts (subeTaslaklari)`

**Başlık şeridi:** açıklama var — "Üst kabuk ile aynı; sekme içi H2 ‘Şube Taslakları’ + ‘Yöneticinin sizinle paylaştığı şube dağıtımı taslakları burada görünür.’"; eylemler: —

**Gezinme:** sekmeler (7 sekmeli SekmeCubugu; bu kayıt 7. ve SON sekme ‘Şube Taslakları’ — URL kimliği ‘taslaklar’, ‘sube-taslaklari’ geçersiz) (SekmeCubugu); alt gezinme: yok

**Bölümler (sırayla):**

1. H2 + açıklama
2. Taslak kartları (en çok 10): başlık, dönem, güncellenme tarihi; içinde sınıf blokları — sınıf adı, ‘Sınıfım’ (accent-sky pili), ‘yerleşen / kapasite’, ‘ÖĞRENCİLER’ (büyük harf) başlığı ve öğrenci adları akan metin olarak

**Listeler:**

- **Paylaşılan taslaklar** — sütunlar: Başlık, Dönem, Güncellenme (tr-TR orta tarih), Sınıf blokları: ad + Sınıfım pili + yerleşen/kapasite, Öğrenciler (ad listesi); süzgeçler: —; sıralama: shared_at azalan (RPC sözleşmesi); sayfalama: yok — RPC en çok 10 taslak döndürür; kart dönüşümü: Kartlar tek sütun; mobilde aynı; satır eylemleri: —

**Dört durum:** yükleniyor — 2 iskelet (h-8 w-64, h-48); boş — EmptyState başlığı ‘Şube Taslakları’ (sekme adı), açıklama ‘Henüz paylaşılan bir taslak yok.’ — başlık yerine sekme adı kullanılmış; hata — UyariKutusu (danger) ‘Taslaklar yüklenemedi.’ — Tekrar dene düğmesi YOK (diğer sekmelerde EmptyState + Tekrar dene); yetkisiz — RPC ‘yetkisiz’ dönerse UnauthorizedState ‘Bu bölümü görüntüleme yetkiniz yok’

**Bulgular:**

- [yüksek · bilgi-mimarisi] Keşfedilemez: sekme çubuğunun en sonunda ve her masaüstü genişliğinde kaydırma gerektiriyor (bkz. kabuk kaydı); yan menüde ve komut kutusunda yok; yeni paylaşım için rozet/bildirim yok. Yönetici taslağı paylaştığında öğretmenin bunu fark etmesinin tek yolu çubuğu sağa kaydırmak. — kanıt: features/teacher-portal/components/sekme-cubugu.tsx (SEKMELER son eleman); nav-items.ts (öğe yok); metrics.json sekme genişlikleri — öneri: Yeni paylaşımda sekme/menü rozeti + bildirim zili girdisi; sekme çubuğunu kısalt; Öğretmen Odası ‘Bugün’ özetinde ‘1 yeni şube taslağı’.
- [orta · ux] Salt-okunur ve etkileşimsiz: öğretmen taslağa itiraz/yorum bırakamaz, yalnız çocuk adlarını akan bir paragraf olarak okur (27 çocukta yoğun, 12 px). Kapasite ‘yerleşen / kapasite’ sade sayı; kapasiteyi aşan/boş sınıf vurgusu yok. ‘Sınıfım’ rozeti iyi, ama kendi sınıfım blokları üstte toplanmıyor. — kanıt: sube-taslaklari-sekmesi.tsx (cocuklarBySinif akan span’lar) — öneri: Sınıf başına sütunlu salt-okunur pano, kendi sınıfım üstte; çocuk çipleri; ‘Yönetime not bırak’ (tek satır) eylemi.
- [düşük · tutarlilik] Hata dalı UyariKutusu (danger) ve Tekrar dene yok — diğer sekmeler EmptyState + Tekrar dene kullanıyor; boş durumda başlık yerine sekme adı yazılmış (‘Şube Taslakları’ başlık, ‘Henüz paylaşılan bir taslak yok.’ açıklama); ‘ÖĞRENCİLER’ büyük harf + tracking-widest (md.14). — kanıt: sube-taslaklari-sekmesi.tsx; features/teacher-portal/messages.ts subeTaslaklari — öneri: EmptyState ‘Henüz paylaşılan taslak yok’ + açıklama; hata için Tekrar dene; etiketi cümle düzenine al.
- [düşük · metin] Sekme kimliği (‘taslaklar’), etiket (‘Şube Taslakları’) ve rota/ürün adı (Şube Dağıtımı) birbirini tutmuyor; dış belgelerde yazılan ?sekme=sube-taslaklari geçersizdir ve sessizce Mesajlar sekmesine düşer (hata/uyarı yok). — kanıt: features/teacher-portal/components/sekme-cubugu.tsx OgretmenSekmeId; routes/portal/teacher.tsx (tanınmayan değer → mesajlar) — öneri: Kimliği etikete yaklaştır, eski kimliği yönlendirme tablosuna ekle.

**Yeniden düzenleme fırsatları:**

- Sınıf başına sütunlu salt-okunur pano (Kanban görünümü ama sürükleme yok): kendi sınıfım vurgulu ve ilk sütun, çocuk adları çip, kapasite çubuğu (yerleşen/kapasite), güncellenme tarihi ‘2 gün önce’.
- Yeni paylaşımda sekme adı yanında nokta/rozet ve Öğretmen Odası ‘Bugün’ özetinde kart; yöneticiye ‘öğretmenler gördü’ bilgisi.
- Taslağa tek satır geri bildirim bırakma (öğretmen → yönetici); karar yönetimde kalır.

**Görüntü notları:** Bu sekmenin ekran görüntüsü yok (tarama ?sekme=taslaklar adresini almamış; görev metnindeki ?sekme=sube-taslaklari ise geçersiz kimlik); kodla değerlendirildi. Tarama ölçümü sekme düğmesini DOM’da 150×37 px olarak doğruluyor (yani var, ama görünür alanın dışında). Korunacaklar: ‘Sınıfım’ vurgusu (kimlik pili), salt-okunur güvenli model, yetkinin RPC’de denetlenmesi.

