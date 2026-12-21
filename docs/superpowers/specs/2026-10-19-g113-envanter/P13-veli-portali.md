# P13 — Veli portalı: Bugün + 11 alt sayfa, çocuk seçici, mobil alt gezinme, velinin Hesabım görünümü

> G113 keşif envanteri · 2026-10-19 · Sonnet 5.5 (max efor) salt-okuma denetimi, Opus 5.5 sentezi ayrı (tasarım belgesi §2.3). Okunan dosya: 110 · bakılan görüntü: 47 · ekran: 15 · bulgu: 84. Bu belge tarihli bir kayıttır (bulgular doğrulanmadan plana girmez; çürütme aşaması tasarım belgesinde).

## Ortak desenler

- KORUNACAK — Rota mimarisi ve tembel yükleme: tek kaynak rotalar.ts (VELI_ALT_ROTALAR) + tip kilitli veliAltRotaElemanlari; menü, alt gezinme ve eski #çıpa köprüsü aynı kaynaktan beslenir; sayfaya girilmedikçe kodu ve sorguları yüklenmez (G30 P1); bekçi testleri (veli-rota-senkron, veli-kart-basligi, alt-gezinme) bunu kalıcı denetler.
- KORUNACAK — Dört durum ve sade Türkçe: her kartta iskelet / boş / hata dalı, metinler messages.ts sözlüklerinde, hata cümleleri jargonsuz, boş durumlar insan dilinde. Tarama (açık tema, 3 genişlik): 13 veli ekranında yatay taşma 0, tek H1, konsol hatası 0.
- KORUNACAK — Güvenlik ve veri sahibi hakları: RLS + DEFINER RPC çift kapı, KVKK veri paketi fail-closed audit (kayıt yazılamazsa dosya yok), maskelemeyi sızdırmayan '—' gösterimi, rıza geri çekmede ConfirmDialog, bayat rıza düzeltmesi, dekontta yalnız yükleyenin silmesi (EF 4-göz). Ürünün en olgun tarafı bu.
- KORUNACAK — Mobil temeller ve iyi akışlar: atlama bağlantısı, <768 px alt gezinme + 44 px hedefler, role=log sohbet (gün ayracı, iletildi/okundu), FormField etiket/hata bağları, Radix Dialog odak yönetimi; çocuk seçiminin kalıcılığı ve tek çocukta seçicinin gizlenmesi; Bugün'den mazeret formunu doğrudan açan ?ekle=1 akışı (G112) doğru yönde.
- SORUN — Bilgi mimarisi: 12 düz menü öğesi (kategori yok) ve çakışan kavramlar: Günlük Akış (sınıf bülteni) ile Gelişim sayfasındaki Günlük Gelişim Karnesi aynı günün bilgisi; 'Bilgilerim' ↔ Hesabım 'Kişisel bilgiler' ↔ 'Sistemdeki Verilerim' ↔ 'Verilerim (KVKK)'; 'Sağlık' menüsü yalnız ilaç; 'Onaylar' üç iş (bilgi, KVKK, acil kişi). Rota adları değişmeden grup başlıklı menü (Çocuğum · Okul · İşlemler; NavKategori desteği var) ve sayfa içi sekmelerle çözülebilir.
- SORUN — Çocuk bağlamı: seçici yalnız sayfa başında (sticky değil); Bugün sayaçları çocuk adsız ve karışık birimli (onay adedi ↔ çocuk sayısı); mazeret/KVKK talebi/rıza/dekont/acil kişi eylemleri çocuk adı taşımıyor; Günlük Akış çocuğa göre süzmüyor; okul geneli sayfalarda (Duyurular) seçici gereksiz; 375'te her sayfada ≈110 px.
- SORUN — Tipografi ve dokunma: tarama ölçümünde metin öğelerinin %69–88'i 12 px (Belgelerim %87–88, Mesajlar/Sağlık/Servis/Galeri %81–85, Bugün %69–71); gövde 15 px. Input/Textarea/Select 15 px olduğundan iOS Safari odakta sayfayı yakınlaştırır (koddan çıkarım, cihazda doğrulanmadı). 'Tümünü gör', breadcrumb/çıpa bağlantıları 17 px yüksekliğinde, onay kutusu 20 px. Uppercase + tracking-widest mini etiketler 10 dosyada ≈20 yerde sürüyor: §9.4 md.14 'alt etiketlerde BÜYÜK HARF kullanılmaz' der, ama veli-kart-basligi bekçisi yalnız kart ANA başlık imzasını ve yalnız features/ dizinini tarıyor (mini etiketler 'standing kural' diye bırakılmış; routes/portal/parent/bugun.tsx kapsam dışı) — iki kural çelişik. Kural değişikliği: caption 13 px, dokunmatikte --text-input 16 px token'ı, md.14 + bekçi kapsamı.
- SORUN — Renk ve tema kontrastı: (a) Bugün degrade banner'ı: taban h1 kuralı beyaz on-accent'ı eziyor, açıkta 3.4–4.9:1, koyuda 1.8–2.5:1; app.css'in 'degrade iki temada aynı' varsayımı .dark override'ı yüzünden yanlış; (b) birincil yeşil düğme beyaz/#12A150 = 3.37:1 ('V3 marka kimliği bilinçli' — P01 ile aynı) ve 'Öğrenci Künyesi' sage başlık metni 3.37:1; (c) koyu temada on-accent beyaz üstünde nane: sohbet balonu 2.54:1, galeri rozetleri ≈1.6–3.5:1; (d) yoklama durum renkleri luminans oranı ≤1.1:1 (renk körlüğünde ayırt edilemez); (e) kimlik/durum karışıklığı: cinsiyete göre pembe/mavi avatar, sınıf adı success tonunda. Birçoğu Tema v2 kararı: değiştirmek kullanıcıya düşer.
- SORUN — Kart kalıbı ve başlık hiyerarşisi: her şey 24 px köşeli beyaz kart yığını; kart başlıkları div (veli sayfalarında h2 yok, tarama: yalnız H1); şerit H1'i + aynı sözcüklü kart başlığı (Günlük Akış, Mesajlar, Duyurular, Servis, Galeri) ve üst çubuk kırıntısı; Bugün'de üç farklı başlık dili; Belgelerim kartsız çıplak bölüm, Galeri elle yazılmış div (Card değil), Hesabım dört farklı kap. Boş durumlar ≈120 px boşlukla tek satır metin; bölüm içi hiyerarşi düz.
- SORUN — Hata ve yeniden deneme tutarsızlığı: yedi kartta hata cümlesi 'Sayfayı yenileyip tekrar deneyin.' ve düğme yok (Aidat, Dekont, Duyurular, Bilgilerim, Karne, Rıza özeti, Talep geçmişi); on dört yerde 'Tekrar dene' var; iki kartta aynı belirsiz başlık 'Yüklenemedi'; Bugün'ün alt sorguları sessiz; genel hata sınırı yok (P01) ve çocuk seçimi depolaması korumasız.
- SORUN — Dil ve veli sesi: Öğrenci ↔ Çocuk karışık (messages.ts yorumları 'Öğrenci, Çocuk değil' diyor), tam ad hitabı; jargon (JSON, KVKK Aydınlatma, Kayıt yok, PDF belge, Üretilen Belgeler, Öner, Metni Oku, KVKK Maskeli); dilbilgisi hataları ('3 rızadan 0'i verildi', '17 Kasım'e kadar'); 'isteğe bağlı' ibaresi yalnız bazı formlarda; yalnız gg.aa.yyyy sayısal tarih (Bugün/Dün/N gün önce yok); karne boş metni her tarihte 'bugünkü' diyor; uyarı bandı yanlış nedeni söylüyor.
- SORUN — Sessiz sınırlar: duyuru son 5 + 2 satır kırpma (tam metin yok), etkinlik 5, ilaç 20, Son Bültenler 10, yoklama 30 gün, Galeri sayfalamasız; 'daha fazla' göstergesi hiçbirinde yok (P06'da paralel bulgu).
- SORUN — Formlar ve mobil: tüm formlar ortalanmış Dialog ya da kart içi (alt sayfa yok); kurallar yalnız hata anında; DatePicker'larda kapalı gün yok; Enter = gönder dokunmatikte; belge yüklemede kısıt metni yok (mazeret) ↔ net mesaj (dekont); 'Sil' tek tık (dekont) ↔ rıza geri çekmede onay; dekont tutarı Number() ile ayrıştırılıyor (virgül/nokta sorunu); '(isteğe bağlı)' tutarsız.
- SORUN — Bugün güveni: bugünün içeriği yok (yoklama, karne, fotoğraf); gecikmiş fatura ve yaklaşan vade görünmüyor; 'Bekleyen toplam' kısmi ödemede faturanın tamamı; sayaç şeridi/duyuru kartı yer tutucusuz geldiği için içerik kayıyor.
- TARİHÇE DOĞRULAMASI — G93: kalıcı kenar çubuğu lg (1024 px) eşiğinde, 768'de yok (görüntüde doğrulandı) ama veli için 768–1023 aralığında alt gezinme de yok → boşluk; tablo→kart: veli sayfalarında tablo yok; hitap 'siz' veli metinlerinde tutarlı (tam ad hitabı hariç); Nunito büyük sayı (Devamsızlık '1', eylem şeridi sayıları, tabular-nums) doğrulandı; atlama bağlantısı doğrulandı ('İçeriğe atla' taramada); veli alt gezinme çubuğu doğrulandı; yazdırma anteti: veli tarafında yalnız Gelişim raporu kendi pop-up şablonuyla yazdırıyor (yazdirma-anteti.tsx kullanılmıyor, markasız). G101: ikincil düğme kenarlığı veli sayfalarında (JSON/Excel indir, Dekont Yükle, Onay Ver) güçlü kenarlıkla görünüyor — doğrulandı. G109: tek 'Dışa aktar' menüsü liste ekranları içindir; velinin 'JSON olarak indir / Excel olarak indir' kişisel veri paketi ayrı iki düğme (kural dışı değil, tutarsız). G111/G112: '+ Yeni' menüsü veliye gösterilmiyor (QuickActions null), Bugün'ün 'Mazeret Bildir' kartı doğrulandı. G30 P5 v2 başlık dili: Bugün'de iki kartta eski uppercase başlık kalıntısı.
- KARAR NOTU — Desenlerin çoğu kullanıcı kararı ya da bilinçli kabul: Tema v2 prototip paleti (2026-08-19), V3 birincil yeşil AA altı, G93-F D3 alt gezinme durakları, K-G45-2 (veli belge yükleyemez), E28 (zil/sayfa sayı farkı), D11 (devamsızlık uyarı kayıtları veliye gösterilmez), aidat takviminin Eylül–Ağustos düzeni (korunur, bu raporda yeniden önerilmedi). Değiştirmek kullanıcıya düşer; bu rapor yalnız çıtayı, ölçümü ve uygulanabilir seçenekleri sunar.
- NOT (bu bölüm dışı, kabuk) — Kenar çubuğunun doygun yeşili + yaprak filigranı + koyu temada dikey gradyanı (teal→lacivert→kahve) veli ekranlarında da baskın görsel öğe; P01'de ele alındı. Veli kabuğunda okulun kimliği (logo + ad) geri planda: kenar çubuğu başlığı ürün adını taşıyor, okul adı yalnız altbilgide ve üst çubuk kırıntısında (G13 kararı).

## Modül notu

Veli portalı mühendislik olarak olgun ve güvenli: tek kaynaklı rota/menü, tembel yükleme, fail-closed KVKK/dekont akışları, sade Türkçe sözlükler, her kartta dört durum ve hata/boş metinleri; taramada taşma, çoklu H1 ve konsol hatası yok. Sorun 'çalışmıyor' değil, 'günümüz profesyonel aile uygulaması gibi hissettirmiyor ve birkaç yerde güveni sarsıyor': (1) Bugün ekranı bugünü değil kimliği anlatıyor — künye ilk ekranın yarısını kaplıyor, yapılacaklar aşağıda, bugünün içeriği (yoklama, karne, fotoğraf, ödeme) yok, sayaçlar çocuk adsız ve karışık birimli; (2) çocuk bağlamı kırılgan — seçici sticky değil, diyaloglar çocuk adı taşımıyor, Günlük Akış süzmüyor; (3) görsel erişilebilirlik — metnin %69–88'i 12 px, degrade banner'da açıkta 3.4–4.9:1 / koyuda 1.8–2.5:1, birincil düğme 3.37:1, koyu temada sohbet balonu 2.54:1, yoklama şeridi lejantsız ve renk körlüğüne kapalı; (4) bilgi mimarisi — 12 düz menü, çakışan 'günlük'/'bilgilerim'/'verilerim' kavramları, 'Sağlık' = ilaç, 'Onaylar' = üç iş (3,5 ekran); (5) küçük ama görünür doğruluk hataları — '3 rızadan 0'i verildi', '17 Kasım'e kadar', karne 'bugünkü' cümlesi, öğretmen atanmışken 'sınıfa atandığında' uyarısı, kısmi ödemede tam tutar, dekont tutarında virgül kaybı; (6) işlev boşlukları — duyurunun tam metni okunamıyor, ödeme yönergesi (IBAN) yok, galeride indirme/ileri-geri yok, servis saat/durak vermiyor, bildirim tercihi yok. Önerilen yön: 'Çocuğun günü' panosu (bugün durumu + yapılacaklar + yaklaşan, kompakt çocuk başlığı), üst çubukta kalıcı çocuk geçişi, grup başlıklı menü ve 3 sekmeli Onaylar (rota adları değişmeden), gün/ay şeritli karne ve yoklama takvimi, mobilde alt sayfa formlar, 14–16 px tipografi ve AA renkler. Kural değişikliği gerektirenler: caption 13 px + --text-input 16 px (§9.2), md.14 ile 'standing mini etiket' çelişkisinin giderilmesi ve veli-kart-basligi bekçisinin routes/portal/parent ile mini etiketleri kapsaması, banner/on-accent token varsayımı (app.css) ve Button primary AA ('V3 marka' notu), terminoloji kuralına veli istisnası (çocuğunuz/çocuğun adı), Bugün sorgu bütçesi (≤4), tek gruplu roller için SettingsShell sadeleşmesi. Kural değişikliği gerektirmeyen hızlı kazanımlar: dilbilgisi düzeltmeleri, karne boş metni, mazeret diyaloğunda çocuk adı, duyuru Sheet'i, 'Tekrar dene' eşitlemesi, localStorage try/catch, galeri indirme/lightbox gezintisi, dekont tutarı ayrıştırma + Sil onayı, Bugün kart başlıkları + banner H1 rengi, bekçi glob'u. Bu tasarımın kökeni (Tema v2 prototip paleti, V3 marka yeşili) kullanıcı kararıdır; değiştirmek kullanıcıya düşer. Kapsam notu: demo velinin çocuğunda günlük akış, mesaj, galeri, servis, ilaç ve gelişim verisi yok — dolu durumlar, diyaloglar (Mazeret, KVKK talebi, hukuki metin, lightbox, geri çekme onayı) ve katlı Hesabım bölümleri görüntüde yoktu; kod okumasıyla ve kontrast hesabıyla değerlendirildi (ilgili bulgularda belirtildi).

## Ekranlar

- /portal/parent — Hoş Geldiniz, {ad soyad} (PortalBanner 'bugun' modu; ad profildeki full_name, boşsa 'Değerli Velimiz'). Menü etiketi 'Bugün' ile H1 bilinçli farklı (G93-F md.11 revizyonu). Boş/hata dalında H1 'Veli Portalı'. (Veli (parent), Personel rolleri rotaya girebilir ama bağlı öğrenci olmadığı için 'Öğrenci bulunamadı' boş durumunu görür (RequireStaff yalnız ters yönü kapatır: veliyi personel sayfalarından)) · 7 eylem · 1 alan · 1 liste · 12 bulgu
- /portal/parent/gunluk-akis — Günlük Akış (PortalBanner 'alt' modu; menü etiketi ile birebir) (Veli (parent)) · 6 eylem · 1 alan · 2 liste · 6 bulgu
- /portal/parent/mesajlar — Mesajlar (PortalBanner 'alt' modu; menü etiketi ile birebir) (Veli (parent)) · 4 eylem · 1 alan · 1 liste · 5 bulgu
- /portal/parent/duyurular — Duyurular (PortalBanner 'alt' modu; menü etiketi ile birebir) (Veli (parent)) · 3 eylem · 0 alan · 2 liste · 5 bulgu
- /portal/parent/devamsizlik — Devamsızlık & Mazeret (PortalBanner 'alt' modu; menü etiketi ile birebir) (Veli (parent)) · 7 eylem · 5 alan · 2 liste · 6 bulgu
- /portal/parent/odemeler — Ödemeler (PortalBanner 'alt' modu; menü etiketi ile birebir) (Veli (parent)) · 2 eylem · 2 alan · 2 liste · 6 bulgu
- /portal/parent/gelisim — Gelişim Raporları (PortalBanner 'alt' modu; menü etiketi ile birebir) (Veli (parent)) · 4 eylem · 1 alan · 1 liste · 5 bulgu
- /portal/parent/saglik — Sağlık (PortalBanner 'alt' modu; menü etiketi 'Sağlık' — içerik yalnız 'İlaç Kayıtları') (Veli (parent)) · 2 eylem · 0 alan · 1 liste · 3 bulgu
- /portal/parent/evraklar — Belgelerim (PortalBanner 'alt' modu; menü etiketi 'Belgelerim' ile birebir) (Veli (parent)) · 2 eylem · 0 alan · 2 liste · 5 bulgu
- /portal/parent/onaylar — Onaylar (PortalBanner 'alt' modu; menü etiketi ile birebir) — sayfa içeriği: Bilgilerim · Verilerim (KVKK) · Acil Kişiler (Veli (parent)) · 12 eylem · 8 alan · 3 liste · 9 bulgu
- /portal/parent/servis — Servis (PortalBanner 'alt' modu; menü etiketi ile birebir; kart başlığı 'Servis Bilgisi') (Veli (parent)) · 2 eylem · 0 alan · 0 liste · 3 bulgu
- /portal/parent/galeri — Galeri (PortalBanner 'alt' modu; menü etiketi 'Galeri'; kart başlığı 'Foto & Video Galerisi') (Veli (parent)) · 3 eylem · 0 alan · 1 liste · 4 bulgu
- /settings/hesabim — Hesabım (SettingsShell: H1 = grup adı; veli görünümü) (Tüm roller (izin kontrolü yok); bu kayıt veli görünümü — Okul grubundaki diğer ayar sayfalarını görmediği için tek grup) · 11 eylem · 7 alan · 2 liste · 7 bulgu
- KABUK: /portal/parent/* — Çocuk seçici ve PortalBanner (routes/portal/parent/layout.tsx; kabuk bileşeni, ayrı rota değil) — Bugün'de 'Hoş Geldiniz, {ad}'; alt sayfalarda sayfa adı (PARENT_PORTAL_METIN.altSayfa = menü etiketiyle birebir); boş/hata dalında 'Veli Portalı' (Veli (parent)) · 1 eylem · 1 alan · 1 liste · 5 bulgu
- KABUK: Veli mobil alt gezinme çubuğu (components/layout/alt-gezinme.tsx; yalnız veli + <768 px) — ayrıntılı kayıt P01'de — Yok (nav; aria-label 'Alt gezinme') (Veli (parent) — yalnız 768 px altında) · 2 eylem · 0 alan · 0 liste · 3 bulgu

### /portal/parent — Hoş Geldiniz, {ad soyad} (PortalBanner 'bugun' modu; ad profildeki full_name, boşsa 'Değerli Velimiz'). Menü etiketi 'Bugün' ile H1 bilinçli farklı (G93-F md.11 revizyonu). Boş/hata dalında H1 'Veli Portalı'.

**Roller:** Veli (parent), Personel rolleri rotaya girebilir ama bağlı öğrenci olmadığı için 'Öğrenci bulunamadı' boş durumunu görür (RequireStaff yalnız ters yönü kapatır: veliyi personel sayfalarından) · **Amaç:** Veli giriş yapınca çocuğunun künyesini, bekleyen işlerini (mesaj / günlük akış / onay / evrak), mazeret kısayolunu, bugünkü akış durumunu, son duyuruyu ve okul iletişimini tek ekranda görür; 11 alt sayfaya buradan dağılır.

**Dosyalar:** `apps/web/src/routes/router.tsx`, `apps/web/src/routes/portal/parent/layout.tsx`, `apps/web/src/routes/portal/parent/bugun.tsx`, `apps/web/src/features/parent-portal/components/portal-banner.tsx`, `apps/web/src/features/parent-portal/components/cocuk-secici.tsx`, `apps/web/src/features/parent-portal/components/kunye-karti.tsx`, `apps/web/src/features/parent-portal/components/bugun-ozeti.tsx`, `apps/web/src/features/parent-portal/components/okul-iletisim-karti.tsx`, `apps/web/src/features/parent-portal/selected-child-context.tsx`, `apps/web/src/features/parent-portal/rotalar.ts`, `apps/web/src/features/parent-portal/messages.ts`, `apps/web/src/features/parent-portal/api.ts`, `apps/web/src/features/bulletins/api.ts`, `apps/web/src/features/notifications/api.ts`, `apps/web/src/features/health/api.ts`

**Başlık şeridi:** açıklama yok; eylemler: PageHeader yok; ana dalda banner H1 üretir. Banner içi: 'Öğrenci Seç' Select (yalnız ≥2 çocukta)

**Gezinme:** sekmeler — (yok); alt gezinme: Kenar çubuğu (≥1024 px) · hamburger Sheet (<1024) · veli alt gezinme çubuğu (<768): Bugün aktif; 768–1023 px aralığında ikisi de yok. Sayfa içi: eylem şeridi kartları → /portal/parent/mesajlar \| gunluk-akis \| onaylar \| evraklar; 'Mazeret Bildir' → /portal/parent/devamsizlik?ekle=1; 'Tümünü gör' → gunluk-akis; 'Tüm duyurular' → duyurular. Eski #çıpa köprüsü: /portal/parent#mazeret\|aidat\|ilac\|gelisim\|servis\|onaylar\|galeri\|mesajlar\|gunluk-akis → ilgili alt rotaya replace.

**Bölümler (sırayla):**

1. Kabuk (layout.tsx): yükleniyor / boş / hata dalları + SeciliCocukProvider; ana dalda tek Outlet (cocuklar, seciliCocuk bağlamı)
2. Banner (PortalBanner 'bugun', rounded-3xl, accent→sage degrade): 'Veli Bilgilendirme' rozeti + H1 + sağda 'Öğrenci Seç' kutusu (yarı saydam kutu içinde Select)
3. Öğrenci Künyesi kartı: baş harf avatarı (kız pembe / erkek mavi / diğer nötr), ad soyad, 'gg.aa.yyyy (N yaş)'; SINIF kutusu (yeşil: sınıf adı + 'Öğretmen: …' ya da 'Henüz atanmadı'; sınıfsızsa amber 'Kura Bekliyor'); ÖZEL DURUM (sağlık özeti ya da '—')
4. Eylem şeridi (BugunOzeti): yalnız sayacı >0 olan kartlar — Okunmamış mesajlar · Okunmamış günlük akış · Bekleyen onaylar · Eksik evrakı olan çocuğunuz (ikon + etiket + büyük sayı); hepsi 0 ise ya da yüklenirken hiç çizilmez
5. Mazeret kartı: 'Çocuğunuz gelemeyecek mi?' + açıklama + 'Mazeret Bildir'
6. BUGÜNÜN GÜNLÜK AKIŞI kartı (uppercase başlık): 'N günlük akış paylaşımı var.' ya da 'Bugün için henüz bir günlük akış paylaşılmadı.' + 'Tümünü gör'
7. SON DUYURU kartı (yalnız duyuru varsa): başlık + tarih + 'Tüm duyurular'
8. Okul İletişim kartı (telefon ve adres ikisi de yoksa hiç çizilmez): Telefon (tel: bağlantı) · Adres (adres + şehir)

**Eylemler:**

- **Öğrenci Seç** (select; Banner sağı): Seçili çocuğu değiştirir; seçim localStorage 'anaokulu_veli_secili_cocuk' anahtarında tutulur, tüm alt sayfalar aynı seçimi okur — koşul: Yalnız ≥2 çocuk
- **Okunmamış mesajlar / Okunmamış günlük akış / Bekleyen onaylar / Eksik evrakı olan çocuğunuz** (link; Eylem şeridi (kart satırı)): Sırasıyla /portal/parent/mesajlar, gunluk-akis, onaylar, evraklar — koşul: İlgili sayaç > 0
- **Mazeret Bildir** (primary; Mazeret kartı sağı): Devamsızlık sayfasını ?ekle=1 ile açar; mazeret diyaloğu tıklamadan açık başlar (G112 K-G112-2) — koşul: Her zaman
- **Tümünü gör** (link; Akış kartı başlık satırı sağı): /portal/parent/gunluk-akis — koşul: Her zaman
- **Tüm duyurular** (link; Duyuru kartı başlık satırı sağı): /portal/parent/duyurular — koşul: Son duyuru varsa
- **Telefon numarası** (link; Okul İletişim kartı): tel: bağlantısı ile arama — koşul: Okul telefonu doluysa
- **Tekrar dene** (primary; Hata durumu (layout EmptyState)): Çocuk listesini yeniden yükler (refetch) — koşul: Layout sorgusu hata verince

**Veri giriş alanları:**

- Banner › **Öğrenci Seç** (select): Listede olmayan id sessizce yok sayılır (setSeciliCocukId); geçersiz/boş saklı id ilk çocuğa düşer — Etiket yalnız 'bugun' modunda görünür; 'alt' modda sr-only + aria-label

**Listeler:**

- **Eylem şeridi (BugunOzeti)** — sütunlar: İkon, Etiket, Büyük sayı; süzgeçler: Yalnız sayaç > 0 satırlar (hepsi 0 ise şerit hiç yok); sıralama: Sabit: mesaj, günlük akış, onay, evrak; sayfalama: Yok (en çok 4 kart); kart dönüşümü: grid-cols-1 → sm:2 → lg:4; satır zaten kart; satır eylemleri: Karta tıkla → ilgili alt sayfa

**Dört durum:** yükleniyor — Layout: banner yüksekliğinde Skeleton (h-32) + geniş Skeleton (h-64). Sayfa içi: akış kartında Skeleton h-6. Eylem şeridi, duyuru ve okul iletişim kartları yüklenirken hiç çizilmez (yer tutucu yok; veri gelince alttaki kartları aşağı iter).; boş — Çocuk listesi boşsa layout EmptyState: 'Öğrenci bulunamadı — Bu hesaba bağlı bir öğrenci kaydı bulunamadı.' (H1 'Veli Portalı'). Akışta bugün paylaşım yoksa 'Bugün için henüz bir günlük akış paylaşılmadı.'; duyuru yoksa kart gizlenir; Özel Durum boşsa '—'.; hata — Layout: 'Veli ekranı yüklenemedi — Bağlantınızı kontrol edip tekrar deneyin.' + 'Tekrar dene'. Sayfa içi sorgu hataları (sayaçlar, akış, duyuru, okul iletişimi, sağlık özeti) sessiz: ilgili öğe görünmez ya da boş cümle çıkar; kullanıcı hatayı fark edemez.; yetkisiz — Ayrı yetkisiz ekranı yok. /portal/parent RequireStaff dışında; oturum → üyelik → abonelik guard zinciri üstte. Personel rolleri girerse 'Öğrenci bulunamadı' boş durumunu görür.

**Bulgular:**

- [yüksek · bilgi-mimarisi] İlk ekran bugünü değil kimliği anlatıyor: künye kartı (büyük avatar, ad, doğum tarihi, sınıf, özel durum) 1280'de ilk ekranın yarısını (≈370 px) kaplıyor; yapılacak işler (bekleyen onay/evrak) ≈650 px aşağıda, 375'te ilk ekranın altında. 'Bugün' içeriği yok: bugünkü yoklama durumu, günlük karne (ruh hâli/öğün/uyku), öğretmen notu ve fotoğraf görünmüyor; 'Bugünün Günlük Akışı' kartı yalnız 'N paylaşım var' cümlesi ya da boş metin veriyor, içeriğe ek tık gerekiyor. — kanıt: apps/web/src/routes/portal/parent/bugun.tsx · VeliBugunPage (sıra: KunyeKarti → BugunOzeti → mazeret kartı → akış kartı → duyuru → OkulIletisimKarti); features/parent-portal/components/kunye-karti.tsx; tarama-acik/veli/portal_parent-1280.jpeg, portal_parent-375.jpeg — öneri: Künyeyi başlığa tek satır indir (avatar + ad + sınıf + öğretmen). İlk blok 'Bugün': yoklama durumu (Geldi 08:42 / henüz işlenmedi) + günlük karne özeti (ruh hâli, öğün noktaları, uyku süresi) + öğretmen notu alıntısı + son 3 fotoğraf; ikinci blok 'Yapılacaklar'; üçüncü 'Yaklaşan' (etkinlik + vade). G30 P1'in 'en fazla 4 sorgu' bütçesinin gevşetilmesini gerektirir.
- [yüksek · erisilebilirlik] Banner metin kontrastı iki temada da zayıf ve kodun niyetini tutmuyor: app.css taban kuralı h1–h6 { color: natural-text-strong } olduğundan PortalBanner'daki H1, üst öğenin beyaz 'text-natural-on-accent' rengini miras alamıyor. Açık temada koyu H1 yeşil degrade üstünde 3.4–4.9:1 (amaçlanan beyaz: sol uçta 5.5:1, sağ uçta ≈3.8:1); 'Veli Bilgilendirme' rozeti (12 px) ≈3.1–3.5:1 ve 'Öğrenci Seç' etiketi ≈3.0:1 (AA 4.5 altı). Koyu temada degrade parlak nane olur (natural-accent #10B981 → natural-sage #34D399) ve H1/rozet/etiket 1.8–2.5:1 (büyük metinde bile 3:1 altı). app.css'teki 'degrade iki temada aynı' varsayımı .dark override'ı yüzünden yanlış. — kanıt: apps/web/src/styles/app.css · @layer base h1,h2,h3… + --color-natural-on-accent yorumu + .dark natural-accent/natural-sage; features/parent-portal/components/portal-banner.tsx (h1 className renk içermiyor, cocuk-secici.tsx etiket text-natural-on-accent/80); ölçüm: tarama-acik/veli/portal_parent-1280.jpeg ve tarama-koyu/veli/portal_parent-1280.jpeg banner piksel örnekleri (scratchpad/p13-kirp/banner-acik.png, banner-koyu.png) — öneri: H1'e açık 'text-natural-on-accent' ver; banner için tema-bağımsız koyu yeşil çift token ya da degradesiz yüzey + accent şerit; eyebrow rozetini kaldır.
- [orta · ux] Eylem şeridi sayıları çocuk bazlı değil ve farklı birimde: 'Bekleyen onaylar 6' rıza adedi, 'Eksik evrakı olan çocuğunuz 3' çocuk sayısı (SQL: count(distinct r.id)). Hemen üstteki künye seçili çocuğu gösterdiği için sayılar o çocuğa ait sanılıyor; bağlandıkları sayfada başka sayı çıkıyor (Onaylar '3 rızadan 0'i verildi', Belgelerim '0 / 5 belge tamam'). E28 kararı bu farkı bilinçli kabul etmiş ama kullanıcıya açıklanmıyor. — kanıt: features/parent-portal/components/bugun-ozeti.tsx · eylemSatirlariniOlustur; supabase/migrations/20260903180000_g45_sayac_ve_kayit.sql · get_pending_counts (eksik_evrak: count(distinct r.id)); tarama-acik/veli/portal_parent-1280.jpeg — öneri: Satırı çocuk adıyla kır: 'Zeynep · 3 onay bekliyor', 'Ali · 2 evrak eksik'; satıra tıklayınca o çocuğu seçip ilgili sayfaya götür; birimleri eşitle (onay/belge adedi).
- [orta · tutarlilik] Aynı ekranda üç kart başlığı dili: Künye/Okul İletişim accent-sage renkli display başlık, Mazeret kartı koyu display başlık, 'BUGÜNÜN GÜNLÜK AKIŞI' ve 'SON DUYURU' ise eski uppercase tracking-widest caption (G93-B §9.4 md.14 yasağı). veli-kart-basligi bekçisi yalnız features/ dizinini tarıyor; routes/portal/parent/bugun.tsx kapsam dışında kaldığı için kalıntı yakalanmıyor. Ayrıca 'Öğrenci Künyesi' başlığı text-natural-sage (#12A150) ile beyaz kartta 3.37:1. — kanıt: apps/web/src/routes/portal/parent/bugun.tsx (iki kart başlığı); apps/web/tests/features/veli-kart-basligi.test.ts · KART_SOURCES (glob routes/ içermiyor); features/parent-portal/components/kunye-karti.tsx (text-natural-sage) — öneri: Tek başlık imzası (ikon + display bold, nötr strong); bekçi glob'una routes/portal/parent/*.tsx ekle.
- [orta · gorsel] Eylem şeridi etiketi masaüstünde kırpılıyor: lg:grid-cols-4 ızgarasında 2 kart ≈235 px'e sıkışıyor, 'Eksik evrakı olan çocuğunuz' 1280'de 'Eksik evrakı olan …' görünüyor (truncate). Kart sayısı 1–4 arası değiştiğinden sabit ızgara hiçbir sayıda iyi değil. — kanıt: features/parent-portal/components/bugun-ozeti.tsx (sm:grid-cols-2 lg:grid-cols-4 + truncate); tarama-acik/veli/portal_parent-1280.jpeg — öneri: auto-fit ızgara ya da tek sütun 'Yapılacaklar' listesi (satır: ikon + etiket + sayı + chevron); etiket kırpılmasın.
- [orta · metin] Terminoloji karışık: 'Çocuğunuz gelemeyecek mi?', 'Eksik evrakı olan çocuğunuz' ile 'Öğrenci Künyesi', 'Öğrenci Seç', 'Öğrencinizi teslim alabilecek…'; messages.ts yorumları kullanıcı metninde 'Öğrenci, Çocuk değil' kuralından söz ederken aynı ekranda ikisi birden var. Hitap tam ad ('Hoş Geldiniz, Demo Veli') ve her girişte aynı; çocuğun adı hiçbir cümlede geçmiyor. — kanıt: features/parent-portal/messages.ts · bugun.mazeret.baslik, bugun.eylem.eksikEvrak, kunye.baslik, banner.seciciEtiketi; tarama-acik/veli/portal_parent-1280.jpeg — öneri: Veli sesi: cümlede çocuğun adı ('Zeynep gelemeyecek mi?'), genel terimde 'çocuğunuz'; 'Öğrenci' personel yüzünde kalsın. Terminoloji kuralına veli istisnası gerekir (kural değişikliği).
- [orta · ux] Bugün ekranında ödeme ve devamsızlık yok: 'Gecikmiş' fatura ve yaklaşan vade yalnız Ödemeler'e girilince görünüyor; çocuğun bugün okula gelip gelmediği hiçbir yerde yok. get_pending_counts'un veli dalı yalnız dört sayaç döndürüyor (fatura yok). — kanıt: features/parent-portal/components/bugun-ozeti.tsx (dört satır); features/notifications/api.ts · PendingCounts; tarama-acik/veli/portal_parent_odemeler-1280.jpeg ('Gecikmiş' yalnız orada) — öneri: Bugün'e 'Ödeme' satırı (gecikmiş = danger, vade ≤7 gün = warning) ve 'Yoklama' çipi ekle; veli dalına geciken_fatura sayacı (RPC değişikliği).
- [orta · ux] 'Özel Durum' (sağlık özeti) ilk ekranda: ortak cihazda/omuz üstü görünürlük; boş değer '—' anlamı belirsiz (yok mu, rıza yok diye gizli mi?). Bilinçli tasarım (maskelemeyi sızdırmamak) ama veli için açıklayıcı değil. — kanıt: features/parent-portal/components/kunye-karti.tsx (data-testid kunye-saglik-ozeti, ozelDurum ?? '—'); messages.ts · kunye.saglikBaslik — öneri: Sağlık sayfasına taşı; 'Bildirilen özel durum yok' ile 'Görüntülemek için sağlık verisi onayı gerekli' ayrımını rıza durumuna göre göster.
- [orta · erisilebilirlik] Kart başlıkları başlık öğesi değil (div): sayfada yalnız H1 var, h2 yok → ekran okuyucuyla başlık gezintisi çalışmıyor. 'Tümünü gör' / 'Tüm duyurular' bağlantıları 12 px ve 17 px yüksekliğinde (hedef <32 px); sayfa metin öğelerinin %69–71'i 12 px. — kanıt: tarama-acik/metrics.json · 'veli /portal/parent @375' (headings: yalnız H1; small: a 70x17 'Tümünü gör', a 85x17 'Tüm duyurular'; fonts 12px: 49/69); routes/portal/parent/bugun.tsx (div başlıklar, Link text-caption) — öneri: Kart başlıkları CardTitle (h2); bağlantılara min-h-touch; caption ölçeği 13 px.
- [düşük · gorsel] Banner süs ağırlıklı: 'Veli Bilgilendirme' rozeti bilgi taşımıyor (kullanıcı zaten veli), kutu içinde yarı saydam kutu (seçici), 140–215 px yükseklik; sidebar'ın doygun yeşili + degrade banner + pastel kartlar aynı sayfada üç ayrı yeşil dili oluşturuyor. — kanıt: features/parent-portal/components/portal-banner.tsx (rozet span, bg-gradient-to-r from-natural-accent to-natural-sage); tarama-acik/veli/portal_parent-375.jpeg — öneri: Rozeti kaldır; tek satır zamana duyarlı karşılama + kompakt çocuk başlığı.
- [düşük · performans-algisi] Yer tutucusuz koşullu render: sayaç şeridi, duyuru kartı ve okul iletişimi veri gelince araya girip altındaki kartları aşağı itiyor (içerik kayması); BugunOzeti yüklenirken ve hata verirken null döner. — kanıt: features/parent-portal/components/bugun-ozeti.tsx (if (!query.data) return null); routes/portal/parent/bugun.tsx (sonDuyuru ? Card : null) — öneri: Şerit ve duyuru için sabit yükseklikli iskelet; sorgu hatasında sessiz kalma, 'Güncellenemedi' ipucu.
- [düşük · gorsel] Cinsiyete göre pembe/mavi baş harf avatarı kalıp yargı taşıyor ve çok çocuklu ailede çocukları ayırt etmiyor. Sınıf adı 'success' tonlu yeşil kutuda: sınıf bir kimlik/kategori etiketi, durum değil (§9.4/7: kategori/kimlik semantic ton almaz). — kanıt: features/parent-portal/components/kunye-karti.tsx · CINSIYET_AVATAR_SINIFLARI ve sınıf kutusu (bg-semantic-success-bg text-semantic-success) — öneri: Çocuk başına sabit (id'den türeyen) accent rengi; sınıf adı accent pill.

**Yeniden düzenleme fırsatları:**

- 'Çocuğun günü' panosu (lg: 8/4 sütun): sol 'Bugün' (yoklama çipi + günlük karne özeti + öğretmen notu + fotoğraf şeridi); sağ 'Yapılacaklar' (çocuk adlı satırlar; hepsi tamamsa 'Her şey yolunda') + 'Yaklaşan' (3 etkinlik + sıradaki vade) + Okul İletişim (Ara / Yol tarifi düğmeleri; ui/yol-tarifi emsali). 375'te tek sütun: Bugün → Yapılacaklar → Yaklaşan.
- Banner yerine kompakt çocuk başlığı: 56 px avatar (çocuğa özgü sabit renk) + 'Zeynep Kaya · Lale sınıfı · Öğretmen Ayşe' + sağda çocuk geçişi (≥2 çocukta avatar çipleri); karşılama tek satır ve zamana duyarlı ('Günaydın, Ayşe'); eyebrow yok. Degrade/on-accent kontrast borcu ortadan kalkar.
- 'Yapılacaklar' tek liste kartı: satır = ikon + 'Zeynep · 3 onay bekliyor' + chevron; gecikmiş fatura danger şeridiyle en üstte; iş yoksa kart 'Bekleyen iş yok' diye kalır (kaybolmaz, kayma olmaz).
- Mazeret: ayrı büyük kart yerine bugünün yoklama durumunun yanında 'Bugün gelemeyecek' hızlı eylemi (form bugün/yarın önayarlı, çocuk adı başlıkta); G112 ?ekle=1 akışı korunur.
- Duyuru: son 2 duyuru + okunmamış nokta ('Yeni'); okuma kaydı zaten sunucuda tutuluyor (markAnnouncementsRead).
- Sağlık özeti Bugün'den Sağlık sayfasına taşınır; Bugün'de yalnız 'Bugün verilen ilaç' varsa küçük çip.
- Kural notları: Bugün sorgu bütçesi (≤4) gevşetilmeli; banner için tema-bağımsız token; 'çocuk/öğrenci' terminoloji kuralına veli istisnası. Karar kullanıcıya düşer (Tema v2 paleti ve G93-F banner kararı).

**Görüntü notları:** Açık 1280: doygun yeşil sidebar (yaprak filigranı) + açık yeşil-gri zemin; degrade banner üstünde koyu H1 ve beyaz rozet/seçici; künye kartı geniş ve boşluklu (ortalanmış avatar); eylem şeridinde 2 kart (biri kırpılmış etiketli); mazeret kartı yatay (metin + yeşil primary); akış/duyuru kartlarında uppercase caption başlıklar; 24 px köşeli kartlar. Açık 768: sidebar ve alt gezinme yok, yalnız hamburger + okul adı. Açık 375: banner ≈215 px (rozet + H1 + kutu içinde seçici), tek sütun kartlar; alt gezinme tam sayfa yakalamada ortada görünür (sticky artefaktı, gerçek kullanımda sayfa sonunda). Koyu 1280/375: banner parlak nane zemin üstünde açık metin (okunmuyor), kartlar koyu yüzeyde okunur, Mazeret düğmesi nane zeminli koyu metinli (iyi). Tarama: yatay taşma yok, tek H1, konsol hatası yok.

### /portal/parent/gunluk-akis — Günlük Akış (PortalBanner 'alt' modu; menü etiketi ile birebir)

**Roller:** Veli (parent) · **Amaç:** Sınıfın günlük bültenini (etkinlik, beslenme, uyku, ruh hâli, yarın notları, çocuğa özel not, fotoğraflar) gün gün okumak; görünen bülten otomatik 'okundu' işaretlenir.

**Dosyalar:** `apps/web/src/routes/portal/parent/gunluk-akis.tsx`, `apps/web/src/features/bulletins/components/gunluk-akis-karti.tsx`, `apps/web/src/features/bulletins/api.ts`, `apps/web/src/features/bulletins/messages.ts`, `apps/web/src/routes/portal/parent/layout.tsx`, `apps/web/src/features/parent-portal/components/portal-banner.tsx`

**Başlık şeridi:** açıklama yok; eylemler: Kompakt şerit: solda H1, sağda çocuk seçici (≥2 çocuk)

**Gezinme:** sekmeler — (yok); alt gezinme: Alt gezinme çubuğunda 2. durak (aktif) ve kenar çubuğu 'Günlük Akış' (okunmamış bülten rozetli). Sayfa içi: 'Son Bültenler' satırları gün atlar; fotoğraf büyütme Dialog'u.

**Bölümler (sırayla):**

1. Şerit: H1 + çocuk seçici
2. Kart başlığı 'Günlük Akış — {çocuk adı}' + tarih seçici (DatePicker)
3. Seçili günün bülten(ler)i: başlık + 'Güncellendi' rozeti; Etkinlikler · Beslenme (Kahvaltı/Öğle/İkindi: Hepsini yedi / Bir kısmını yedi / Yemedi) · Uyku (Uyudu · N dk / Uyumadı) · Ruh Hâli · Yarın İçin Notlar · çocuğa özel not · Fotoğraflar (3–4 sütun küçük resim, her birinin altında 'İndir')
4. Son Bültenler (10) — tarih · başlık satırları (gün atlama), 'Güncellendi' rozeti
5. Fotoğraf lightbox (Dialog): başlık + tarih + büyük görsel

**Eylemler:**

- **Tarih seç** (secondary; Kart başlık satırı sağı): Seçili günü değiştirir (varsayılan bugün, İstanbul) — koşul: Her zaman (bülten yokken de görünür)
- **Son Bültenler satırı** (ghost; Alt liste): O güne atlar (ham button, design-guard istisnalı) — koşul: Bülten varsa
- **Fotoğraf küçük resmi** (ghost; Fotoğraf ızgarası): Lightbox Dialog'u açar — koşul: Fotoğraf varsa
- **İndir** (ghost; Her fotoğrafın altı): İmzalı URL'yi yeni sekmede açar (indirBultenFotografi) — koşul: Fotoğraf URL'si varsa
- **(otomatik) okundu işaretleme** (ikon; Görünen bülten): mark_bulletin_read; hata sessizce yutulur — koşul: Bülten ekrana geldiğinde
- **Tekrar dene** (primary; Hata durumu (EmptyState)): Bülten listesini yeniden yükler — koşul: Bülten sorgusu hata verince

**Veri giriş alanları:**

- Günlük Akış kartı › **Tarih seç** (tarih): Yok; gelecek ve geçmiş serbest — Etiket sr-only; boş bülten listesinde de görünür

**Listeler:**

- **Son Bültenler** — sütunlar: Tarih · Başlık, Güncellendi rozeti; süzgeçler: Yok (tüm çocukların sınıflarından gelen bültenler karışık); sıralama: Yeniden eskiye; ilk 10; sayfalama: Yok (10 ile sınırlı; eskiye yalnız takvimle); kart dönüşümü: Zaten satır listesi; mobilde aynı; satır eylemleri: Satıra tıkla → o güne git
- **Fotoğraf ızgarası** — sütunlar: Küçük resim, İndir; süzgeçler: Yok; sıralama: API sırası; sayfalama: Yok; kart dönüşümü: grid-cols-3 → sm:4; satır eylemleri: Büyüt, İndir

**Dört durum:** yükleniyor — Skeleton h-6 + h-32 (orgId ya da sorgu beklerken); fotoğraf URL'si yoksa nötr ikon yer tutucu; boş — Hiç bülten yoksa EmptyState 'Henüz paylaşılan bülten yok — Öğretmen bir bülten yayımladığında burada görünecek.'; seçili günde yoksa tek satır 'Bu tarihte paylaşılan bülten yok.'; hata — 'Bülten yüklenemedi — Bağlantınızı kontrol edip tekrar deneyin.' + Tekrar dene; okundu işaretleme hatası sessiz; yetkisiz — Ekranın kendi yetkisiz dalı yok (BULTEN_METIN.yetkisiz tanımlı ama bu kartta kullanılmıyor); RLS ile süzülür

**Bulgular:**

- [orta · ux] Başlık 'Günlük Akış — Zeynep' çocuğa özgü sanılıyor ama bültenler sınıf bazlı ve seçili çocukla süzülmüyor: çok çocuklu velide kardeşlerin sınıflarından gelen bültenler aynı listede karışık görünüyor (kart yorumu: 'bültenler bu id ile süzülmez'). Bültenin hangi sınıfa ait olduğu satırda yazmıyor. — kanıt: features/bulletins/components/gunluk-akis-karti.tsx · GunlukAkisVeliIcerik (tumBultenler yalnız tarihle süzülür), GunlukAkisKarti (seciliCocuk yalnız başlıkta); tarama-acik/veli/portal_parent_gunluk-akis-1280.jpeg — öneri: Bülten kartına sınıf adı etiketi ve çok çocukta çocuk filtresi; başlıktaki '— Zeynep' süzme yapılmıyorsa kaldır.
- [orta · ux] Gün gezintisi yalnız takvim açılırken: önceki/sonraki gün oku ve 'Bugün' yok; bülteni olan günler belli değil (oysa tumBultenler zaten biliyor); boş durumda da tarih seçici görünüyor; 'Son Bültenler' 10 satır caption boyutunda ve seçili gün vurgulanmıyor. — kanıt: gunluk-akis-karti.tsx · DatePicker, sonBultenler; tarama-acik/veli/portal_parent_gunluk-akis-375.jpeg — öneri: Gün şeridi: ‹ Dün · Bugün · Yarın › + son 7 günün noktalı hafta şeridi (bülteni olan günler dolu); tarih seçici ikincil.
- [orta · ux] Fotoğraflar küçük (3–4 sütun) ve her birinin altında tekrarlı ghost 'İndir' düğmesi var; lightbox'ta indirme, önceki/sonraki ve paylaşma yok. Aynı ailenin Galeri sayfasında indirme hiç yok (tutarsız). — kanıt: gunluk-akis-karti.tsx · BultenDetay (indirBultenFotografi, lightbox Dialog); features/parent-portal/components/galeri-karti.tsx (indirme yok) — öneri: İndirme ikonunu görselin köşesine al ya da lightbox'a taşı; lightbox'a ileri/geri + indir + paylaş; iki sayfada aynı davranış.
- [orta · bilgi-mimarisi] Aynı günün bilgisi iki yerde: 'Günlük Akış' (sınıf bülteni) ile 'Gelişim Raporları' sayfasındaki 'Günlük Gelişim Karnesi' (çocuğa özel günlük rapor: ruh hâli, öğün, uyku) ayrı menülerde, iki farklı görsel dilde; veli 'bugün ne yedi, uyudu mu?' sorusunun cevabını hangi sayfada arayacağını bilemiyor. — kanıt: routes/portal/parent/gelisim.tsx (KarneKarti); features/bulletins/components/gunluk-akis-karti.tsx (BULTEN_BOLUM_METIN.beslenme/uyku/ruh_hali); features/parent-portal/components/karne-karti.tsx — öneri: Tek 'Günlük' deneyimi: aynı gün için sınıf bülteni + çocuğun karnesi iki bölümde (rota adları korunarak iki sekme ya da tek sayfa bölümü).
- [düşük · erisilebilirlik] Fotoğraf küçük resimleri aynı bültende hepsi aynı erişilebilir adı taşıyor ('{başlık} fotoğrafını büyüt'); 'İndir' düğmelerinin ayırt edici adı yok; lightbox görseli alt=''. Ekran okuyucu N fotoğrafı birbirinden ayıramaz. — kanıt: gunluk-akis-karti.tsx (aria-label BULTEN_METIN.veli.fotoGoruntuleAria(bulten.title), Button 'İndir' aria-label yok, lightbox img alt=''); features/bulletins/messages.ts · veli.fotoGoruntuleAria — öneri: 'Fotoğraf 2/5 — {başlık}' biçimli ad; indir düğmesine aria-label; lightbox'ta başlık+sıra.
- [düşük · gorsel] Bülten bölümleri düz etiket + metin (caption başlık, ikon/renk yok); karne kartında ruh hâli/öğün/uyku renkli ikon çipleriyle gösterilirken burada düz — iki 'günlük' yüzeyi farklı görsel dilde. Şerit H1'i ile kart başlığı arka arkaya aynı sözcüğü basıyor ('Günlük Akış' / 'Günlük Akış — Zeynep'). — kanıt: gunluk-akis-karti.tsx (BultenDetay bölümleri); tarama-acik/veli/portal_parent_gunluk-akis-1280.jpeg (H1 şeridi + kart başlığı) — öneri: Beslenme/uyku/ruh hâli için karne kartındaki çip dilini kullan; kart başlığını kaldır ya da çocuk bağlamına çevir.

**Yeniden düzenleme fırsatları:**

- Gün şeridi + bülten kartı: üstte ‹ Dün · Bugün · Yarın › ve hafta noktaları; bülten tek sütun 'günlük kart': beslenme için üç ikonlu çip, uyku süresi çipi, ruh hâli emoji, 'Yarın için notlar' vurgulu kutu; fotoğraflar yatay kaydırmalı şerit.
- Lightbox: ileri/geri (ok tuşu + kaydırma), indir, paylaş, başlık/sıra; Galeri ile aynı bileşen.
- Çok çocuklu aile: bülten kartında sınıf adı etiketi + çocuk filtresi çipleri.
- Boş durum: 'Son bülten 17.10.2026 — Göster' hızlı atlama; hiç bülten yoksa öğretmenin ne zaman paylaştığını anlatan sakin metin.
- Karne ile birleşik 'Günlük' görünüm (iki bölüm: Sınıfta bugün · Zeynep'in günü); rota adları korunur.

**Görüntü notları:** Demo çocuğun bülteni yok: 1280'de H1 şeridi + çocuk seçici, altında kart ('Günlük Akış — Zeynep' + tarih seçici) ve ortada boş durum metni; boş durumda bile takvim düğmesi duruyor. 375'te şerit + tam genişlik seçici + kart; alt gezinmede 'Günlük Akış' aktif (yeşil). Koyu tema okunur. Dolu durum (bölümler, fotoğraf ızgarası, lightbox) görüntüde yoktu; koddan değerlendirildi.

### /portal/parent/mesajlar — Mesajlar (PortalBanner 'alt' modu; menü etiketi ile birebir)

**Roller:** Veli (parent) · **Amaç:** Velinin seçili çocuğun sınıf öğretmeniyle birebir yazışması (çocuk başına tek konuşma); gün ayracı, iletildi/okundu tikleri; Realtime + 30 sn poll.

**Dosyalar:** `apps/web/src/routes/portal/parent/mesajlar.tsx`, `apps/web/src/features/parent-portal/components/mesajlar-karti.tsx`, `apps/web/src/features/teacher-portal/components/sohbet-akisi.tsx`, `apps/web/src/features/messages/api.ts`, `apps/web/src/features/messages/messages.ts`, `apps/web/src/features/messages/use-messages-realtime.ts`

**Başlık şeridi:** açıklama yok; eylemler: Kompakt şerit: H1 + çocuk seçici (≥2 çocuk)

**Gezinme:** sekmeler — (yok); alt gezinme: Alt gezinme çubuğunda 3. durak (okunmamış mesaj rozetli). Masaüstü kenar çubuğunda okunmamış mesaj rozeti 'Mesajlar' satırında değil 'Bugün' satırında (P01'de ayrıntılı).

**Bölümler (sırayla):**

1. Sohbet kartı (sabit h-chat 480 px, p-0): başlık satırı — öğretmen adı + 'ÖĞRETMEN' etiketi (öğretmen yoksa 'Mesajlar')
2. Uyarı bandı (amber): sınıf ya da öğretmen atanmamışsa 'Öğrenci bir sınıfa atandığında mesajlaşma açılacak.'
3. Mesaj akışı (role=log): gün ayracı (Bugün / Dün / gg Ay yyyy), balonlar (veli sağda yeşil, öğretmen solda krem), saat + Check / CheckCheck
4. Gönderim formu (gönderebiliyorsa): Textarea + sayaç 0/2000 + Gönder

**Eylemler:**

- **Gönder** (primary; Form sağ alt (sm)): send_message RPC; Enter de gönderir (Shift+Enter satır başı); başarıda alan boşalır, konuşma/okunmamış önbellekleri tazelenir — koşul: Metin doluysa ve (konuşma var ya da çocuğun sınıfı var)
- **Mesajınızı yazın...** (textarea; Form): Taslak; 2000 karakterde kesilir — koşul: gonderebilir = sınıf VE öğretmen atanmış
- **(otomatik) okundu işaretleme** (ikon; Kart): Konuşma çözülünce mark_thread_read bir kez çağrılır — koşul: Konuşma varsa
- **Tekrar dene** (primary; Hata durumu (EmptyState)): Konuşma ya da mesaj sorgusunu yeniler — koşul: Sorgu hata verince

**Veri giriş alanları:**

- Sohbet › **Mesajınızı yazın...** (textarea, zorunlu): Trim sonrası boş olamaz; en çok 2000 karakter (slice + maxLength); görünür sayaç — Enter gönderir; dokunmatik klavyede satır başı için Shift+Enter yok; hata toast (mapMessageError)

**Listeler:**

- **Mesaj akışı** — sütunlar: Gün ayracı, Balon: gövde · saat · iletildi/okundu tiki; süzgeçler: Yok; sıralama: Eskiden yeniye; sayfalama: Yok (sunucu ilk N mesajı döndürür; 'daha eski' yok — P06'da ayrıntı); kart dönüşümü: Balon max %75 genişlik; kart sabit 480 px; satır eylemleri: —

**Dört durum:** yükleniyor — İki balon iskeleti (mesajlar-iskelet); boş — Akış boşken 'Henüz mesaj yok. İlk mesaj gönderildiğinde burada görünür.' (role=log içinde); hata — 'Mesajlar yüklenemedi — Bağlantınızı kontrol edip tekrar deneyin.' + Tekrar dene; yetkisiz — Yok; gönderim yetkisi 'gonderebilir' bayrağıyla (sınıf + öğretmen) ve RPC sube_atanmadi kapısıyla sınırlanır

**Bulgular:**

- [yüksek · erisilebilirlik] Koyu temada velinin kendi mesaj balonları beyaz metin + natural-accent (#10B981) zemin: 2.54:1 (AA 4.5 altı); saat ve tik de aynı zeminde. 'natural-on-accent hep beyaz' varsayımı koyu temada accent açık nane olunca bozuluyor (açık temada 5.48:1, sorun yok). — kanıt: features/teacher-portal/components/sohbet-akisi.tsx (kendi balon: bg-natural-accent text-natural-on-accent, saat text-natural-on-accent/70); apps/web/src/styles/app.css · .dark --color-natural-accent; hesaplama 2.54:1 — öneri: Balon için tema duyarlı çift token (koyu temada koyu zemin + açık metin ya da accent-bg + accent metin); on-accent yalnız koyu sabit zeminlerde kullanılsın.
- [orta · metin] Uyarı bandı yanlış nedeni söylüyor: gönderim 'sınıf VE öğretmen' koşuluna bağlı ama metin tek cümle ('Öğrenci bir sınıfa atandığında mesajlaşma açılacak'). Demo çocuk 'Lale' sınıfında, öğretmen atanmamış: Bugün künyesi 'Sınıf: Lale / Öğretmen: Henüz atanmadı' derken burası 'sınıfa atandığında' diyor. Velinin yapabileceği bir yol (okulu arama) sunulmuyor. — kanıt: features/parent-portal/components/mesajlar-karti.tsx (gonderebilir = classId && teacherNames.length > 0); features/messages/messages.ts · hatalar.sube_atanmadi (yorum: 'şubesi yok YA DA hiç öğretmen yok'); tarama-acik/veli/portal_parent_mesajlar-1280.jpeg — öneri: İki neden iki cümle ('Zeynep'in sınıfına henüz öğretmen atanmadı; mesajlaşma öğretmen atanınca açılır'); bandın yanında 'Okulu ara' bağlantısı (OkulIletisim verisi).
- [orta · ux] Gönderim kapalıyken de boş durum 'İlk mesaj gönderildiğinde burada görünür' diyerek var olmayan bir yolu işaret ediyor; 480 px'lik boş kutu bir ekranı doldurur. Kart başlığı ve satır içi etiketler H1 ile aynı sözcük ('Mesajlar'), 'ÖĞRETMEN' etiketi uppercase tracking-widest (md.14). — kanıt: features/messages/messages.ts · akis.bosAkis; mesajlar-karti.tsx (h-chat, başlık satırı, ogretmenEtiketi uppercase); tarama-acik/veli/portal_parent_mesajlar-375.jpeg — öneri: Gönderim kapalıyken boş durum yerine nedeni anlatan tek kart + iletişim yolu; açıkken önerilen ilk mesaj çipleri.
- [orta · ux] Enter = gönder dokunmatik klavyede de geçerli ve satır başı için Shift+Enter yok: telefondaki veli çok satırlı mesaj yazamaz, yarım mesaj yanlışlıkla gidebilir (öğretmen tarafı için P06'da aynı bulgu). Ek (fotoğraf/belge) gönderme de yok: veli çocuğun raporunu/ilaç kutusunu iletemez. — kanıt: features/teacher-portal/components/sohbet-akisi.tsx · handleKeyDown (Enter → gonder), form (yalnız Textarea + Gönder) — öneri: Dokunmatikte (pointer-coarse) Enter satır başı olsun, gönder düğmesi tek yol; fotoğraf eki (yeni özellik) ayrı karar.
- [orta · ux] Input/Textarea yazı boyutu 15 px (text-body) ve viewport meta 'initial-scale=1.0': iOS Safari 16 px altı alana odaklanınca sayfayı yakınlaştırır; sohbet yazarken sayfa zıplar (koddan çıkarım, iOS cihazda doğrulanmadı). Aynı sorun bu bölümün tüm formlarını etkiler. — kanıt: apps/web/src/components/ui/textarea.tsx ve input.tsx (text-body = 15 px, app.css --text-body); apps/web/index.html (viewport) — öneri: Dokunmatik cihazlarda alan yazı boyutu 16 px (yeni --text-input token'ı); kural: 'rastgele ölçü yasak' olduğundan token olarak eklenmeli.

**Yeniden düzenleme fırsatları:**

- Konuşma başlığı: öğretmen avatarı + adı + 'Zeynep'in sınıf öğretmeni'; mobilde tam yükseklik (dvh) sohbet, alt gezinme gizli, klavyeye uyumlu sabit form.
- Boş durum: hazır başlangıç çipleri ('Bugün erken alacağım', 'İlaç hakkında', 'Servis') + öğretmenin genel yanıt süresi notu (veri gerekir).
- Çok çocuklu: üstte konuşma/çocuk çipleri, okunmamış nokta; kenar çubuğu rozeti doğru satıra.
- Gönderim kapalıyken: neden + 'Okulu ara' düğmesi; yönetime yazma yolu kullanıcı kararı (belgeli sapma: okulda 'yönetim' muhatabı modellenmemiş).
- Balon renkleri tema duyarlı; kendi balonu accent-bg + accent metin (iki temada AA).

**Görüntü notları:** 1280 açık: H1 şeridi + 480 px'lik sohbet kartı; başlık satırında yalnız 'Mesajlar', altında amber uyarı bandı (12 px), ortada tek satır boş durum metni; form yok. 375'te aynı düzen, metin 3 satıra sarıyor. Koyu temada uyarı bandı kahverengi/amber ve okunur. Dolu konuşma (balonlar, tikler, form) görüntüde yoktu; koddan ve kontrast hesabından değerlendirildi.

### /portal/parent/duyurular — Duyurular (PortalBanner 'alt' modu; menü etiketi ile birebir)

**Roller:** Veli (parent) · **Amaç:** Okulun yayımladığı son 5 duyuruyu ve yaklaşan 5 etkinliği okumak (salt okunur). Görünen duyurular sunucuda 'okundu' işaretlenir.

**Dosyalar:** `apps/web/src/routes/portal/parent/duyurular.tsx`, `apps/web/src/features/parent-portal/components/duyurular-karti.tsx`, `apps/web/src/features/parent-portal/components/etkinlikler-karti.tsx`, `apps/web/src/features/parent-portal/api.ts`, `apps/web/src/features/announcements/api.ts`, `apps/web/src/features/announcements/messages.ts`, `apps/web/src/features/calendar/api.ts`, `apps/web/src/features/calendar/messages.ts`

**Başlık şeridi:** açıklama yok; eylemler: Kompakt şerit: H1 + çocuk seçici (≥2 çocuk; bu sayfada içerikle ilgisiz)

**Gezinme:** sekmeler — (yok); alt gezinme: Alt gezinme durağı yok (Menü sheet'inden erişilir); kenar çubuğunda 'Duyurular'. Sayfa içi bağlantı yok.

**Bölümler (sırayla):**

1. Duyurular kartı: başlık (ikon + 'Duyurular'); son 5 duyuru — başlık, 2 satıra kırpılmış gövde, tarih (gg.aa.yyyy)
2. Etkinlikler kartı: tarih kutusu (GÜN/AY), tür rozeti (accent pill: Okul Etkinliği / Veli Toplantısı / Kayıt Yenileme …), başlık; bugünden itibaren ilk 5
3. İki sütun (sm+), mobilde alt alta

**Eylemler:**

- **(yok — salt okunur)** (link; -): Duyuru/etkinlik satırları tıklanamaz; detay, genişletme ya da takvime ekle yok — koşul: -
- **(otomatik) okundu işaretleme** (ikon; Duyuru listesi): mark_announcements_read (≤200 id, hata sessiz); arayüzde karşılığı yok — koşul: Rol parent ve liste dolu
- **Tekrar dene** (primary; Etkinlikler kartı hata durumu): Etkinlik listesini yeniler (Duyurular kartının hata durumunda düğme yok) — koşul: Etkinlik sorgusu hata verince

**Listeler:**

- **Duyurular** — sütunlar: Başlık, Gövde (2 satır), Yayın tarihi; süzgeçler: Yayımlanmış olanlar; 'staff' hedefli duyurular veliden gizlenir (filterAnnouncementsForRole); sıralama: Yayın tarihi azalan; sayfalama: Yok — yalnız son 5 (VELI_DUYURU_LIMIT); kart dönüşümü: Zaten liste; mobilde tek sütun; satır eylemleri: Yok (detay yok)
- **Etkinlikler** — sütunlar: Tarih kutusu, Tür rozeti, Başlık; süzgeçler: eventDate ≥ bugün; sıralama: Tarih artan; sayfalama: Yok — ilk 5; kart dönüşümü: Zaten liste; satır eylemleri: Yok

**Dört durum:** yükleniyor — İki Skeleton satırı (duyurular-iskelet / etkinlikler-iskelet); boş — 'Henüz duyuru yok — Okuldan yeni bir duyuru geldiğinde burada görünecek.' / 'Yaklaşan etkinlik yok — Okul yeni bir etkinlik eklediğinde burada görünecek.'; hata — Duyuru: 'Duyurular yüklenemedi — Sayfayı yenileyip tekrar deneyin.' (Tekrar dene düğmesi yok). Etkinlik: 'Etkinlikler yüklenemedi' + Tekrar dene.; yetkisiz — Yok; RLS ile süzülür

**Bulgular:**

- [yüksek · islev] Duyuru gövdesi 2 satırda kırpılıyor ve tam metne ulaşılamıyor (detay/genişletme yok). 375'te eylem gerektiren cümle kesiliyor: 'Papatya sınıfımız 24 Ekim Cuma günü… İzin formlarını Çarşamba…' — 'gününe kadar iletmenizi rica ederiz' görünmüyor. Dosya yorumu 'Detay linki YOK' diyor; veli duyurunun tamamını okuyamıyor. — kanıt: features/parent-portal/components/duyurular-karti.tsx (line-clamp-2, detay bağlantısı yok); tarama-acik/veli/portal_parent_duyurular-375.jpeg ('…' ile biten gövdeler) — öneri: Satıra tıklayınca Sheet/Dialog ile tam metin (+ ek, yayın saati, 'Okuldan'); en azından akordeon 'Devamını oku'.
- [orta · ux] Yalnız son 5 duyuru ve 5 etkinlik: 'daha eski' yok; veli kaçırdığı duyuruya dönemez. Okunmamış durumu da görünmüyor: sunucuya 'okundu' yazılıyor (markAnnouncementsRead) ama arayüzde 'yeni' işareti, menü rozeti ya da zil satırı yok (bildirim zilinin veli satırları: mesaj, günlük akış, onay, evrak). — kanıt: features/parent-portal/api.ts · VELI_DUYURU_LIMIT, useVeliDuyurular; components/etkinlikler-karti.tsx · GOSTERILECEK_SAYI; components/layout/notification-bell.tsx · satirTanimlariniOlustur ('parent') — öneri: 'Eski duyurular' (sayfalama) + okunmamış nokta/'Yeni' etiketi + zil/menü sayacı.
- [orta · ux] Çocuk seçici bu sayfada anlamsız (okul geneli içerik) ama şeritte duruyor ve 375'te ≈110 px dikey alan tutuyor. — kanıt: routes/portal/parent/layout.tsx · VeliPortalIcerik (her alt rotada PortalBanner alt modu); tarama-acik/veli/portal_parent_duyurular-375.jpeg — öneri: Okul geneli sayfalarda (Duyurular) seçiciyi gizle; seçiciyi üst çubuğa taşı.
- [düşük · bilgi-mimarisi] Etkinlik satırında saat/yer yok, 'Resmi Tatil' (okul kapalı) görsel olarak ayrışmıyor, takvime ekleme yok; çok kampüslü okulda kampüs süzgeci kodda görünmüyor (fetchAnnouncements locationId verilmeden çağrılıyor; RLS ayrıca daraltıyorsa sorun yok — doğrulanmalı). — kanıt: etkinlikler-karti.tsx (rozet + başlık); features/calendar/messages.ts · EVENT_TYPE_ACCENT_CLASSES; features/announcements/api.ts · fetchAnnouncements(orgId, limit, locationId?) — öneri: Saat/yer alanı (veri varsa), 'Okul kapalı' vurgusu, .ics ile takvime ekle; kampüs süzgecini doğrula.
- [düşük · gorsel] İki kart yan yana aynı ağırlıkta; sağ kart kısa kalınca alt boşluk oluşuyor; şerit H1'i 'Duyurular' ile kart başlığı 'Duyurular' arka arkaya tekrarlanıyor. — kanıt: routes/portal/parent/duyurular.tsx (grid sm:grid-cols-2); tarama-acik/veli/portal_parent_duyurular-1280.jpeg — öneri: Duyurular geniş sütun, Etkinlikler ince yan kolon 'Yaklaşan'; kart başlığı H2 olarak kalsın, şerit H1'i yeterli.

**Yeniden düzenleme fırsatları:**

- Akış + yan kolon (lg): solda duyuru kartları (başlık, 'Yeni' noktası, 3 satır önizleme, 'Devamını oku' → Sheet, hedef etiketi Okul geneli/Sınıfım), sağda 'Yaklaşan' (ay gruplu etkinlik listesi, 'Okul kapalı' amber etiketi, 'Takvime ekle').
- 'Eski duyurular' sayfalaması; zil ve menüde okunmamış duyuru sayacı.
- Çocuk seçici bu sayfada gizli; okul adı ve logosu başlıkta (okul sesi).

**Görüntü notları:** 1280 açık: iki eşit kart; duyuru başlıkları semibold, gövde 12 px gri, tarih soluk; etkinliklerde sol tarih kutusu (24 EKİ) + accent pill (yeşil Okul Etkinliği, mavi Veli Toplantısı, pembe Kayıt Yenileme). 375: kartlar alt alta, gövdeler '…' ile kesiliyor; alt gezinmede hiçbir durak aktif değil (Duyurular menü içinde). Koyu tema okunur; pill'ler koyu zeminde doğru token'larla. Tarama: tek H1, h2 yok.

### /portal/parent/devamsizlik — Devamsızlık & Mazeret (PortalBanner 'alt' modu; menü etiketi ile birebir)

**Roller:** Veli (parent) · **Amaç:** Çocuğun bu eğitim yılındaki devamsızlık gününü ve son 30 günlük yoklama durumunu görmek; okula mazeret bildirmek ve taleplerin durumunu izlemek.

**Dosyalar:** `apps/web/src/routes/portal/parent/devamsizlik.tsx`, `apps/web/src/features/parent-portal/components/devamsizlik-karti.tsx`, `apps/web/src/features/parent-portal/components/yoklama-seridi.tsx`, `apps/web/src/features/parent-portal/components/mazeret-karti.tsx`, `apps/web/src/features/parent-portal/components/mazeret-dialog.tsx`, `apps/web/src/features/attendance-alerts/api.ts`, `apps/web/src/features/attendance-alerts/messages.ts`, `apps/web/src/features/absence/api.ts`, `apps/web/src/features/absence/messages.ts`, `packages/shared/src/absence.ts`, `apps/web/src/features/parent-portal/api.ts`, `apps/web/src/features/attendance/messages.ts`

**Başlık şeridi:** açıklama yok; eylemler: Kompakt şerit: H1 + çocuk seçici (≥2 çocuk)

**Gezinme:** sekmeler — (yok); alt gezinme: Alt gezinme çubuğunda durağı yok (Menü sheet'i); kenar çubuğunda 'Devamsızlık & Mazeret'. Bugün'deki 'Mazeret Bildir' kartı bu sayfaya ?ekle=1 ile gelir; sayfa parametreyi hemen siler (replace) ve diyalog açık başlar.

**Bölümler (sırayla):**

1. Devamsızlık özet kartı: başlık 'Devamsızlık' + sağda 'Mazeret Bildir' (primary); büyük sayı (tabular, Nunito) + 'Bu eğitim yılında N gün devamsız'
2. Son 30 Gün kartı: 30 adet 20 px kare (Geldi yeşil · Gelmedi kırmızı · Geç amber · İzinli mavi · kayıt yok boş çerçeve); her kare role=img, title ve aria-label 'GG.AA.YYYY · Durum'; görünür lejant yok
3. Taleplerim kartı: mazeret talebi satırları (tarih aralığı, tür, açıklama, red notu, durum rozeti Bekliyor/Onaylandı/Reddedildi) — seçili çocuğa süzülmüş
4. Mazeret Bildir diyaloğu (Dialog, ortalanmış): Başlangıç/Bitiş Tarihi, Mazeret Türü, Açıklama, Belge (opsiyonel), Talep Gönder

**Eylemler:**

- **Mazeret Bildir** (primary; Devamsızlık kartı başlık satırı sağı): MazeretDialog'u açar (?ekle=1 ile gelinirse tıklamadan açık başlar) — koşul: Her zaman
- **Başlangıç Tarihi / Bitiş Tarihi** (secondary; Diyalog): DatePicker açar; varsayılan bugün-bugün — koşul: Diyalog açıkken
- **Belge Ekle / Değiştir** (secondary; Diyalog, belge satırı): Dosyayı hemen yükler (imzalı URL); başarıda 'Belge eklendi' çipi — koşul: Seçili çocuk varken
- **Kaldır** (ghost; Diyalog, belge satırı): Eklenen belge yolunu temizler (dosya sunucuda kalır) — koşul: Belge eklenmişse
- **Talep Gönder** (primary; Diyalog altı (tam genişlik)): createAbsenceNotice; başarıda toast 'Mazeret talebiniz alındı.', diyalog kapanır, Taleplerim tazelenir — koşul: Seçili çocuk varken
- **Kapat (X)** (ikon; Diyalog sağ üst): Diyalogu kapatır — koşul: Diyalog açıkken
- **Tekrar dene** (primary; Özet / şerit / Taleplerim hata durumları): İlgili sorguyu yeniden çalıştırır — koşul: Sorgu hata verince

**Veri giriş alanları:**

- Mazeret Bildir diyaloğu › **Başlangıç Tarihi** (tarih, zorunlu): Geçerli takvim günü; en fazla 30 gün geçmiş (RPC ile aynı); varsayılan bugün — DatePicker'da kapalı gün tanımı yok; kural ancak Talep Gönder'de hata olarak görünür
- Mazeret Bildir diyaloğu › **Bitiş Tarihi** (tarih, zorunlu): Başlangıçtan önce olamaz; aralık en fazla 30 gün — Varsayılan bugün
- Mazeret Bildir diyaloğu › **Mazeret Türü** (select, zorunlu): Hastalık / Aile Nedeni / Seyahat / Diğer — Varsayılan Hastalık
- Mazeret Bildir diyaloğu › **Açıklama** (textarea): En çok 1000 karakter — Sayaç ve '(isteğe bağlı)' ibaresi yok (KVKK formunda var: tutarsız); 3 satır
- Mazeret Bildir diyaloğu › **Belge (opsiyonel)** (dosya): PDF/JPG/PNG/WEBP, ≤10 MB; geçersizse genel 'Girilen bilgileri kontrol edin.' toast'ı — Kısıt metni görünmez; seçilince hemen yüklenir, form gönderilmeden sunucuda dosya kalabilir

**Listeler:**

- **Taleplerim (mazeret)** — sütunlar: Tarih aralığı, Mazeret türü, Açıklama, Okulun notu (reddedilmişse), Durum rozeti; süzgeçler: Seçili çocuk (istemci tarafı); sıralama: Oluşturulma tarihi azalan (en yeni üstte); sayfalama: Yok; kart dönüşümü: Zaten satır kartı (flex-wrap); satır eylemleri: Yok (düzenleme / geri çekme yok)
- **Son 30 Gün şeridi** — sütunlar: 30 gün kare (eskiden yeniye); süzgeçler: Son 30 takvim günü (İstanbul); sıralama: Eskiden yeniye; sayfalama: Yok; kart dönüşümü: flex-wrap; 375'te 11'li satırlar, haftalarla hizasız; satır eylemleri: Yok (dokunmatikte ayrıntı yok)

**Dört durum:** yükleniyor — Özet: iki Skeleton (devamsizlik-iskelet); şerit: 30 küçük Skeleton kare; Taleplerim: iki Skeleton satır; boş — Şerit: 'Bu dönemde yoklama kaydı yok'; Taleplerim: 'Henüz bir mazeret talebiniz yok' (başlık-yalnız, düğmesiz); hata — Özet ve şerit: 'Yüklenemedi — Bağlantınızı kontrol edip tekrar deneyin.' + Tekrar dene (iki kartta aynı belirsiz başlık); Taleplerim: 'Mazeret bilgileri yüklenemedi' + Tekrar dene; yetkisiz — Yok; rota veli rotasıdır, RLS çocuk bazında süzer

**Bulgular:**

- [yüksek · erisilebilirlik] Son 30 Gün şeridi okunamaz: renk tek başına anlam taşıyor ve görünür lejant yok; durum yalnız title/aria-label ile veriliyor (dokunmatikte title çalışmaz). Karelerde tarih/gün adı yok, hafta sonları ve tatiller 'kayıt yok' ile aynı boş kare. Dört durum rengi neredeyse aynı parlaklıkta (yeşil #15803D ↔ kırmızı #C0392B luminans oranı 1.08:1) — renk körlüğünde ve gri tonda ayırt edilemez (WCAG 1.4.1). 375'te 11'li satırlara, 768'de 28+2'ye kırılıyor. — kanıt: features/parent-portal/components/yoklama-seridi.tsx · YOKLAMA_RENK, gunler.map (role=img + title); app.css --color-attendance-*; tarama-acik/veli/portal_parent_devamsizlik-375.jpeg, portal_parent_devamsizlik-768.jpeg — öneri: Ay takvimi (Pzt–Paz 7 sütun, gün numarası, hafta sonu soluk) + görünür lejant + her duruma glif (✓ ✕ G İ) + özet çipleri; dokununca giriş saati.
- [orta · ux] Mazeret diyaloğu hangi çocuk için açıldığını söylemiyor: DevamsizlikKarti çocuğun adını alıyor ama kullanmıyor, MazeretDialog'a hiç geçirmiyor; başlık/açıklama sabit. Seçici sayfanın üstünde kaldığı için çok çocuklu veli yanlış çocuğa mazeret açabilir. — kanıt: features/parent-portal/components/devamsizlik-karti.tsx (cocuk.ad hiçbir yerde kullanılmıyor); mazeret-dialog.tsx (DialogTitle metin.baslik sabit) — öneri: Diyalog başlığı 'Zeynep için mazeret bildir'; gönder düğmesinde çocuk adı.
- [orta · ux] Kurallar (en çok 30 gün geçmiş, en çok 30 günlük aralık) yalnız hata anında öğreniliyor; DatePicker'da kapalı gün yok; 'bugün gelemeyecek' gibi yaygın durum için hızlı seçenek yok. Gönderilen talep bekliyorken geri çekilemiyor/düzenlenemiyor; onay/ret sonucu için zil satırı ya da bildirim yok (zil veli satırları: mesaj, günlük akış, onay, evrak). — kanıt: mazeret-dialog.tsx (DatePicker disabled/disableFuture verilmiyor); packages/shared/src/absence.ts · mazeretBildirSchema; features/parent-portal/components/mazeret-karti.tsx (satır eylemi yok); components/layout/notification-bell.tsx · satirTanimlariniOlustur — öneri: Hızlı seçenekler (Bugün / Yarın / Bu hafta), kapalı günler, 'Bekliyor' talebi için 'Geri çek' (yeni RPC), durum değişince zil satırı.
- [orta · ux] Mazeret diyaloğu küçük telefonda ve ekran klavyesi açıkken taşabilir: Dialog içeriği ekranın ortasına sabitli (fixed, top-1/2, -translate-y-1/2) ve max-height / iç kaydırma tanımsız; 375 px'te iki tarih alanı alt alta olunca diyalog ≈640 px yüksekliğe çıkıyor (bileşen ölçülerinden tahmin) (başlık + 2 tarih + tür + açıklama + belge + gönder). 667 px'lik ekranda (iPhone SE) ve klavye açıkken üst/alt kırpılır, 'Talep Gönder'e ulaşmak için kaydırma yolu yok. (Koddan çıkarım; cihazda doğrulanmadı. P02'de diğer diyaloglar için aynı gözlem var.) — kanıt: apps/web/src/components/ui/dialog.tsx · icerikBicim (fixed inset-x-4 top-1/2 -translate-y-1/2, max-h/overflow yok); features/parent-portal/components/mazeret-dialog.tsx (className geçirilmiyor, grid-cols-1 sm:grid-cols-2) — öneri: Mobilde alt sayfa (Sheet side=bottom) ya da DialogContent'e max-h + overflow-y-auto; gönder düğmesi sabit alt çubukta.
- [düşük · metin] Belge yüklemede tür/boyut kısıtı görünmüyor ve hata mesajı genel ('Girilen bilgileri kontrol edin.'); dekont yüklemede aynı kısıtlar için net mesaj var (tutarsız). 'Açıklama' isteğe bağlı olduğu belirtilmemiş. İki kartta aynı belirsiz hata başlığı 'Yüklenemedi'; büyük sayı ('1') ile hemen altındaki cümle ('…1 gün devamsız') aynı bilgiyi iki kez veriyor. — kanıt: features/absence/api.ts · uploadAbsenceDocumentFile (throw gecersiz_girdi); features/parent-portal/messages.ts · dekont.dosyaTuruHatasi (karşılaştırma); features/attendance-alerts/messages.ts · veliKarti.hata.baslik, yoklamaSeridi.hata.baslik — öneri: Belge alanının altına 'PDF, JPG, PNG veya WEBP · en çok 10 MB'; özel hata cümleleri; hata başlıkları nesneli ('Devamsızlık sayısı yüklenemedi').
- [düşük · gorsel] Taleplerim boşken kart ≈120 px'lik boş padding'le tek satır metin gösteriyor ve birincil eyleme (Mazeret Bildir) başka karttan gidiliyor; sayfa üç ayrı beyaz kart (özet / şerit / talepler) olarak düz yığılmış. — kanıt: features/parent-portal/components/mazeret-karti.tsx (EmptyState title-only); tarama-acik/veli/portal_parent_devamsizlik-1280.jpeg — öneri: Özet + şeridi tek kartta birleştir; boş Taleplerim'i tek satırlı sakin metne indir.

**Yeniden düzenleme fırsatları:**

- Şerit yerine ay takvimi: 7 sütun, gün numaraları, hafta sonu/tatil soluk, görünür lejant, durum başına glif (✓ ✕ G İ) + 'Geldi 17 · Gelmedi 1 · Geç 2 · İzinli 1' özet çipleri; güne dokununca giriş saati ve varsa mazeret bağlantısı.
- Mazeret akışı: mobilde alt sayfa (Sheet side=bottom), başlıkta çocuk adı, hızlı seçim (Bugün / Yarın / Bu hafta), tür için çipler, belge için kamera/galeri; gönderince durum çizelgesi (Gönderildi → Okul inceliyor → Onaylandı).
- Taleplerim: duruma göre sıralı ('Bekliyor' üstte), satırda 'Geri çek' (yeni RPC); sonuç değişince zil satırı.
- Özet kartı: 'Bu yıl 1 gün devamsız' tek cümle; sayı + cümle tekrarı kalksın.

**Görüntü notları:** 1280 açık: üç kart (özet + yeşil 'Mazeret Bildir', 30 karelik tek satır şerit, boş Taleplerim). Şeritte yalnız renkler var: 14 boş kare, amber, mavi, yeşiller, bir kırmızı, amber…; lejant yok, tarih yok. 375'te kareler 11'li satırlara kırılıyor; 768'de 28+2. Koyu temada boş kareler neredeyse siyah (çerçeveleri görünmez), renkli kareler okunur. Tarama: tek H1, yatay taşma yok.

### /portal/parent/odemeler — Ödemeler (PortalBanner 'alt' modu; menü etiketi ile birebir)

**Roller:** Veli (parent) · **Amaç:** Aidat faturalarını akademik yıl takviminde (Eylül–Ağustos) görmek, bekleyen toplamı bilmek ve açık faturalar için dekont (ödeme belgesi) yüklemek. Çevrim içi ödeme yok; ödemeler okul yönetimince işlenir.

**Dosyalar:** `apps/web/src/routes/portal/parent/odemeler.tsx`, `apps/web/src/features/parent-portal/components/aidat-karti.tsx`, `apps/web/src/features/parent-portal/components/dekont-yukle.tsx`, `apps/web/src/features/fees/components/invoice-kalemler.tsx`, `apps/web/src/features/parent-portal/api.ts`, `packages/shared/src/fees.ts`, `packages/shared/src/receipts.ts`, `supabase/functions/manage-payment-receipts/index.ts`

**Başlık şeridi:** açıklama yok; eylemler: Kompakt şerit: H1 + çocuk seçici (≥2 çocuk)

**Gezinme:** sekmeler — (yok); alt gezinme: Alt gezinme çubuğunda 4. durak ('Ödemeler'); kenar çubuğunda 'Ödemeler'. Sayfa içi bağlantı yok; ay kutuları tıklanamaz.

**Bölümler (sırayla):**

1. Aidat Ödeme Takvimi kartı: 'Bekleyen toplam: ₺…' (ya da 'Bekleyen aidat ödemesi bulunmuyor'); 12 ay kutusu Eylül→Ağustos (ay etiketi, durum rozeti Ödendi/Gecikmiş/Beklemede, tutar; çok kalemli faturada kalem listesi; faturasız ay '—'); dipnot 'Ödemeler okul yönetimince işlenir.'
2. Dekont Yükle kartı: açık fatura satırları — son ödeme tarihi + tutar; dekont yoksa 'Yaklaşık ödediğim tutar (opsiyonel)' alanı + 'Dekont Yükle' + ipucu; Bekliyor: rozet + Sil; Reddedildi: rozet + 'Ret gerekçesi: …' + 'Yeniden Yükle'; Onaylandı: rozet

**Eylemler:**

- **Dekont Yükle / Yeniden Yükle** (secondary; Her açık fatura satırının sağı (FileTrigger, sm)): Dosya seç → tür/boyut denetimi → imzalı yükleme + finalize; başarıda toast 'Dekont yüklendi, okul yönetimi onayını bekliyor.' — koşul: Açık fatura (pending/partial/overdue) ve dekont yok ya da reddedilmiş
- **Sil** (ghost; Bekleyen dekont satırı): Dekontu ve dosyayı siler (onay diyaloğu yok); erişilebilir ad '{tarih} faturasının dekontunu sil' — koşul: Dekont 'Bekliyor' ve yükleyen bu kullanıcı

**Veri giriş alanları:**

- Dekont Yükle › **Yaklaşık ödediğim tutar (opsiyonel)** (metin): Yok: Number(giriş) — '5000,50' NaN olup sessizce gönderilmez, '5.000' 5 olarak gider; shared dekontYukleSchema (pozitif, ≤999.999,99) bu bileşende kullanılmıyor — inputMode=decimal; yalnız placeholder + aria-label ile adlandırılmış, w-32'de 'Yaklaşık ödedi' diye kırpılıyor; her satırın kendi alanı
- Dekont Yükle › **Dekont dosyası** (dosya, zorunlu): PDF/JPG/PNG/WEBP; ≤10 MB; uyuşmazlıkta net toast ('Yalnız PDF, JPG, PNG ya da WEBP…', 'Dosya en fazla 10 MB olabilir.') — Her satırda ayrı FileTrigger; yükleme sırasında satır düğmesi 'Yükleniyor…'

**Listeler:**

- **Aidat takvimi (12 ay)** — sütunlar: Ay etiketi (Eyl 2026), Durum rozeti, Tutar, Kalemler (varsa); süzgeçler: Akademik yıl: 1 Eylül sınırı, bugüne göre; iptal faturalar gizli; sıralama: Eylül → Ağustos sabit; sayfalama: Yok; kart dönüşümü: grid-cols-2 → sm:3 → md:5; satır eylemleri: Yok (kutu tıklanamaz)
- **Açık faturalar (dekont)** — sütunlar: Son ödeme tarihi, Tutar, Dekont durumu / eylemler; süzgeçler: Durum pending/partial/overdue; sıralama: Vade tarihi artan; sayfalama: Yok; kart dönüşümü: sm altında dikey; sm+ yatay; satır eylemleri: Dekont Yükle, Yeniden Yükle, Sil

**Dört durum:** yükleniyor — Aidat: iki Skeleton (aidat-iskelet); Dekont: iki Skeleton satır (dekont-yukle-iskelet); boş — 'Henüz fatura oluşturulmadı — Okul aidat faturası oluşturduğunda burada görünecek.' / 'Yüklenecek fatura yok — Bekleyen açık bir faturanız olduğunda burada ödeme belgesi (dekont) yükleyebilirsiniz.'; hata — 'Aidat bilgisi yüklenemedi — Sayfayı yenileyip tekrar deneyin.' ve 'Dekont bilgileri yüklenemedi — …' (ikisinde de Tekrar dene düğmesi yok); yetkisiz — Yok; RLS çocuk bazında süzer; EF 'yetkisiz' kodu toast'a çevrilir

**Bulgular:**

- [yüksek · bilgi-mimarisi] Velinin ilk sorusu 'nasıl öderim?' yanıtsız: IBAN/hesap sahibi/açıklama kodu/son ödeme günü bilgisi hiçbir yerde yok; sayfada yalnız 'Ödemeler okul yönetimince işlenir.' ve 'Dekont Yükle' var. Çevrim içi ödeme/EFT bloğu G30 brief'inde bilinçli dışarıda bırakılmış; sonuç: ödeme yönergesi sayfa dışına (kayıt sözleşmesi/telefon) bırakılıyor. — kanıt: features/parent-portal/components/aidat-karti.tsx · metin.not; dekont-yukle.tsx (yönergesiz); features/parent-portal/api.ts başlık yorumu ('Online ödeme/EFT bloğu YOK'); tarama-acik/veli/portal_parent_odemeler-1280.jpeg — öneri: Okul ayarlarına 'Ödeme bilgileri' (IBAN, hesap sahibi, açıklama biçimi) ve veli sayfasında kopyala düğmeli kart; gecikmiş faturada belirgin çağrı. Yeni alan gerektirir; ürün kararı.
- [orta · islev] 'Bekleyen toplam' kısmi ödemeli faturada kalan tutarı değil faturanın tamamını topluyor (partial durumu amount'un tamamıyla sayılıyor; VeliFatura kalan tutar taşımıyor) — toplam abartılabilir. Aynı ayda birden çok fatura varsa kutu durumu en kötüye, tutar toplamına indirgeniyor; 'partial' Beklemede'ye düşüyor, kalan görünmüyor. — kanıt: features/parent-portal/components/aidat-karti.tsx · bekleyenToplamHesapla, ayDurumu, aidatAylariniOlustur; features/parent-portal/api.ts · VeliFatura (kalan alanı yok) — öneri: Kısmi ödemede 'Kalan ₺x / Ödenen ₺y'; toplam kalan tutardan hesaplansın (fatura sorgusuna ödenen alanı).
- [orta · islev] 'Yaklaşık ödediğim tutar' alanı Number(giriş)'e çevriliyor: Türkçe ondalık virgül ('5000,50') NaN olur ve sessizce atılır, binlik noktalı giriş ('5.000') 5 olarak gönderilir; inputMode=decimal Türkçe klavyede virgül verir. Shared dekontYukleSchema bu bileşende kullanılmıyor, hata mesajı yok. — kanıt: features/parent-portal/components/dekont-yukle.tsx · uploadMutation (Number(beyanRaw)); packages/shared/src/receipts.ts · dekontYukleSchema — öneri: Girişi tr-TR biçimiyle ayrıştır (nokta binlik, virgül ondalık), şema ile doğrula, satır içi hata göster.
- [orta · ux] Dekont satırında alan yalnız placeholder ile adlandırılmış ('Yaklaşık ödediğim tutar (opsiyonel)') ve w-32'de 'Yaklaşık ödedi' diye kırpılıyor; görünür etiket yok. Satır yalnız '05.10.2026 · ₺5.000,00' diyor: hangi ay, 'Gecikmiş/Beklemede' durumu ve tarihin vade olduğu yazmıyor. Kart başlığı ile düğme aynı sözcük ('Dekont Yükle'). 'Sil' tek tıkla çalışıyor (ConfirmDialog yok) — oysa rıza geri çekmede onay var. — kanıt: features/parent-portal/components/dekont-yukle.tsx (Input w-32 placeholder, satır başlığı formatGelisimDonemTarih, deleteMutation.mutate doğrudan); tarama-acik/veli/portal_parent_odemeler-1280.jpeg ve -375.jpeg — öneri: Satır: 'Ekim 2026 · Son ödeme 05.10.2026 · Gecikmiş · ₺5.000,00' + 'Dekont yükle'; tutar alanı etiketli ve dosya seçimi sonrası açılan alt sayfada; Sil için onay.
- [orta · gorsel] Ay kutularında en önemli sayı (tutar) 12 px soluk gri; 12 kutudan 9'u '—' ve eşit ağırlıkta: 3 gerçek fatura boş kutular arasında kayboluyor. Aynı fatura iki kartta tekrarlanıyor (ay kutusu + dekont satırı) ve kutudan satıra geçiş yok. Sayfa kartları arası boşluk gap-4 (diğer veli sayfalarında gap-6). — kanıt: features/parent-portal/components/aidat-karti.tsx (tutar text-caption text-natural-text-muted; AidatKarti ay kutuları); routes/portal/parent/odemeler.tsx (flex gap-4); tarama-acik/veli/portal_parent_odemeler-1280.jpeg — öneri: Eylül–Ağustos sırası korunur (kullanıcı kararı); faturalı aylar vurgulu, boş aylar sessiz (çerçevesiz/soluk), tutar 15 px strong; ay kutusuna dokununca fatura Sheet'i.
- [düşük · tutarlilik] Aidat ve Dekont kartlarının hata durumunda 'Tekrar dene' düğmesi yok ('Sayfayı yenileyip tekrar deneyin' diyor); useVeliAidat refetch üretiyor ama kullanılmıyor. — kanıt: features/parent-portal/components/aidat-karti.tsx ve dekont-yukle.tsx (status error → EmptyState action yok); api.ts · useVeliAidat (refetch) — öneri: Diğer kartlardaki gibi 'Tekrar dene' (refetch).

**Yeniden düzenleme fırsatları:**

- Eylül–Ağustos ızgarası korunur (kullanıcı kararı); üstüne 'Ödeme özeti' şeridi: Bekleyen toplam (büyük, tabular), Gecikmiş (danger), Sıradaki vade (tarih + tutar) + 'Ödeme bilgileri' bağlantısı; faturasız aylar sessiz.
- Ay kutusuna/faturaya dokununca Sheet: kalemler, vade, durum geçmişi, kısmi ödeme (Ödenen/Kalan) ve birincil 'Dekont yükle' (mobilde kamera).
- Dekont akışı tek yerde: fatura → 'Dekont yükle' → alt sayfa: dosya seç/çek, etiketli tutar alanı (virgül destekli, isteğe bağlı), önizleme, gönder; 'Sil' için onay.
- Ödeme bilgileri kartı: IBAN + kopyala, hesap sahibi, açıklama kodu (çocuk adı + ay) — yeni veri ve ürün kararı.
- Hata durumları 'Tekrar dene' ile; sayfa ritmi diğer veli sayfalarıyla aynı (gap-6).

**Görüntü notları:** 1280 açık: üstte aidat kartı — 'Bekleyen toplam: ₺10.000,00' ve 5 sütunlu 12 kutu (Eyl Ödendi yeşil rozet, Eki Gecikmiş kırmızı, Kas Beklemede amber; kalan 9 kutu '—'), altında Dekont Yükle kartı: iki satır, her birinde tarih+tutar solda; sağda kırpılmış 'Yaklaşık ödedi' kutusu + 'Dekont Yükle' (kenarlıklı) + sağa hizalı 12 px ipucu. 375: ay kutuları 2 sütun, dekont satırında kutu ile düğme alt alta/yan yana sıkışık. 768: 5 sütun korunuyor. Koyu tema: rozetler okunur, boş kutular kartla kaynaşıyor. Dolu dekont durumları (Bekliyor/Reddedildi/Onaylandı) görüntüde yoktu; koddan değerlendirildi.

### /portal/parent/gelisim — Gelişim Raporları (PortalBanner 'alt' modu; menü etiketi ile birebir)

**Roller:** Veli (parent) · **Amaç:** Öğretmenin yayınladığı dönemsel gelişim raporlarını okumak/yazdırmak ve seçili güne ait günlük gelişim karnesini (ruh hâli, öğün, uyku, etkinlik, öğretmen notu) görmek.

**Dosyalar:** `apps/web/src/routes/portal/parent/gelisim.tsx`, `apps/web/src/features/parent-portal/components/gelisim-karti.tsx`, `apps/web/src/features/parent-portal/components/karne-karti.tsx`, `apps/web/src/features/development/api.ts`, `apps/web/src/features/parent-portal/api.ts`, `apps/web/src/features/reports/messages.ts`, `apps/web/src/features/attendance/messages.ts`, `apps/web/src/features/parent-portal/messages.ts`

**Başlık şeridi:** açıklama yok; eylemler: Kompakt şerit: H1 + çocuk seçici (≥2 çocuk)

**Gezinme:** sekmeler — (yok); alt gezinme: Alt gezinme durağı yok (Menü sheet'i); kenar çubuğunda 'Gelişim Raporları'. Sayfa içi: rapor satırı details (aç/kapat).

**Bölümler (sırayla):**

1. Gelişim Raporları kartı: başlık + alt başlık 'Öğretmeninizin hazırlayıp yayınladığı dönemsel gelişim raporları.' + özet 'Son gelişim raporu: gg.aa.yyyy' + rapor satırları (details: dönem aralığı, 'Hazırlayan: …', Görüntüle/Kapat, Yazdır; açılınca düz metin gövde)
2. Günlük Gelişim Karnesi kartı: başlık + tarih seçici; yoklama rozeti (Geldi/Gelmedi/Geç geldi/İzinli); ruh hâli kutusu; üç öğün kutusu; uyku başlangıç/bitiş; etkinlik kutusu; öğretmen notu balonu

**Eylemler:**

- **Görüntüle / Kapat** (link; Rapor satırı (summary) sağı): Raporun gövdesini açar/kapatır (yerel details) — koşul: Rapor varsa
- **Yazdır** (secondary; Rapor satırı summary içinde): window.open ile ayrı pencerede yazdırır (pencere engellenirse toast); açıp-kapamaz — koşul: Rapor varsa
- **Tarih seç** (secondary; Karne kartı başlık satırı sağı): DatePicker; seçili günün karnesini yükler — koşul: Her zaman
- **Tekrar dene** (primary; Gelişim raporları hata durumu): Rapor listesini yeniler (Karne kartı hata durumunda düğme yok) — koşul: Rapor sorgusu hata verince

**Veri giriş alanları:**

- Günlük Gelişim Karnesi › **Tarih** (tarih): Yok; varsayılan bugün, gelecek tarih serbest — Etiket sr-only; önceki/sonraki gün düğmesi yok

**Listeler:**

- **Gelişim raporları** — sütunlar: Dönem aralığı, Hazırlayan, Görüntüle/Kapat, Yazdır; süzgeçler: Seçili çocuk; yalnız yayınlanmış (RLS); sıralama: created_at azalan; sayfalama: Yok (sorgu üst sınırlı — P06'da ayrıntı); kart dönüşümü: Zaten kart satırı (details); satır eylemleri: Görüntüle, Yazdır

**Dört durum:** yükleniyor — Raporlar: iki Skeleton (gelisim-iskelet); karne: üç Skeleton (karne-iskelet); boş — 'Henüz yayınlanmış gelişim raporu yok.' (ikonlu); karne: 'Bu tarih için günlük karne yayımlanmadı — Öğretmen bugünkü günlük karneyi henüz yayınlamadı.'; hata — Raporlar: 'Gelişim raporları yüklenemedi — Bağlantınızı kontrol edip tekrar deneyin.' + Tekrar dene; karne: 'Karne yüklenemedi — Sayfayı yenileyip tekrar deneyin.' (düğmesiz); yetkisiz — Yok; taslak raporlar veliden RLS ile gizli

**Bulgular:**

- [orta · metin] Karne boş durumu her tarih için 'Öğretmen bugünkü günlük karneyi henüz yayınlamadı.' diyor: veli geçmiş bir gün seçince de 'bugünkü' yazıyor (yanlış bilgi). — kanıt: features/parent-portal/messages.ts · karne.bos.aciklama; features/parent-portal/components/karne-karti.tsx (EmptyState her tarihte aynı metin); tarama-acik/veli/portal_parent_gelisim-1280.jpeg — öneri: Seçili güne göre metin: bugün için 'henüz yayınlanmadı', geçmiş gün için 'Bu gün için karne yayınlanmadı'.
- [orta · ux] Karne gezintisi yalnız takvim açılırken: önceki/sonraki gün ve 'Bugün' yok, karnesi olan günler belli değil; gelecek tarih seçilebiliyor. Sayfa yorumu 'karnesi olan günler sorgusu YOK' diyor ama aynı dosyada fetchVeliKarneListesi (tüm yayınlanmış karneler) zaten var. — kanıt: routes/portal/parent/gelisim.tsx (başlık yorumu); features/parent-portal/api.ts · fetchVeliKarneListesi; karne-karti.tsx (DatePicker, disableFuture yok) — öneri: ‹ Dün · Bugün · Yarın › + hafta şeridi (karnesi olan günler dolu); gelecek günler kapalı.
- [orta · bilgi-mimarisi] H1 'Gelişim Raporları', hemen altında aynı adlı kart ve ikinci kart 'Günlük Gelişim Karnesi': dönemsel rapor ile günlük karne yan yana ve adları çok yakın; günlük karne ayrıca 'Günlük Akış' sayfasıyla aynı günün bilgisini veriyor. — kanıt: routes/portal/parent/gelisim.tsx (GelisimKarti + KarneKarti); features/parent-portal/messages.ts · gelisim.baslik, karne.baslik; tarama-acik/veli/portal_parent_gelisim-1280.jpeg — öneri: Günlük karneyi 'Günlük' deneyiminin parçası yap (Günlük Akış ile birleşik); bu sayfa dönemsel raporlara odaklansın.
- [orta · ux] Yazdır, boş bir pop-up pencere açıp document.write ile belge kuruyor: mobil tarayıcılarda engellenme/yeni sekme riski, PDF indirme ya da paylaşma yok; rapor gövdesi düz metin. Rapor satırları kapalı geliyor, en yeni rapor bile içerik önizlemesi göstermiyor. — kanıt: features/parent-portal/components/gelisim-karti.tsx · yazdirRapor (window.open, popupEngellendi toast'ı), details kapalı başlangıç — öneri: Sunucu PDF'i (document-pdf EF emsali) ya da yazdırma stil sayfası + 'PDF indir/Paylaş'; son raporu açık ve ilk paragraf önizlemeli göster.
- [düşük · erisilebilirlik] <summary> içinde <button> (Yazdır) var: iç içe etkileşimli öğe; ekran okuyucu ve klavye için belirsiz (preventDefault/stopPropagation ile toggle engelleniyor). Karne kutularının mini etiketleri uppercase tracking-widest (RUH HÂLİ, KAHVALTI…) (§9.4 md.14). — kanıt: gelisim-karti.tsx (summary içinde Button); karne-karti.tsx (alanlar etiketleri uppercase tracking-widest) — öneri: Yazdır düğmesini summary dışına, satır sonuna al; mini etiketler cümle düzeni.

**Yeniden düzenleme fırsatları:**

- Raporlar zaman çizelgesi olarak: dönem çipi, hazırlayan, ilk paragraf önizlemesi; son rapor açık; 'PDF indir' + 'Yazdır'.
- Karne: ‹ Dün · Bugün · Yarın › ve karnesi olan günleri noktayla gösteren hafta şeridi (fetchVeliKarneListesi ile); gelecek günler kapalı; boş durum seçili güne göre.
- Günlük akışla birleşik 'Günlük' görünüm: sınıf bülteni + çocuğun karnesi aynı günde iki bölüm; rota adları korunur.
- Karne renkli kutuları (ruh hâli/öğün/uyku) çip diline sadeleşir; koyu temada accent-bg token'ları korunur.

**Görüntü notları:** 1280 açık: iki kart; üstte ikonlu boş durum 'Henüz yayınlanmış gelişim raporu yok.', altta karne kartı (başlık + sağda takvim düğmesi 19.10.2026, ince ayraç, ortada 'Bu tarih için günlük karne yayımlanmadı' + 'bugünkü' cümlesi). 375'te aynı sıra; takvim düğmesi başlığın altına iniyor. Koyu tema okunur. Dolu rapor/karne (details gövdesi, renkli kutular) görüntüde yoktu; koddan değerlendirildi.

### /portal/parent/saglik — Sağlık (PortalBanner 'alt' modu; menü etiketi 'Sağlık' — içerik yalnız 'İlaç Kayıtları')

**Roller:** Veli (parent) · **Amaç:** Okulda çocuğa verilen ilaçların kronolojik dökümünü (son 20 kayıt) görmek; salt okunur.

**Dosyalar:** `apps/web/src/routes/portal/parent/saglik.tsx`, `apps/web/src/features/parent-portal/components/ilac-karti.tsx`, `apps/web/src/features/medication/api.ts`, `apps/web/src/features/medication/messages.ts`, `apps/web/src/features/parent-portal/messages.ts`

**Başlık şeridi:** açıklama yok; eylemler: Kompakt şerit: H1 + çocuk seçici (≥2 çocuk)

**Gezinme:** sekmeler — (yok); alt gezinme: Alt gezinme durağı yok (Menü sheet'i); kenar çubuğunda 'Sağlık' (Pill ikonu). Sayfa içi bağlantı yok.

**Bölümler (sırayla):**

1. İlaç Kayıtları kartı: başlık + 'Okulda verilen ilaçların dökümü.' + satırlar (tarih-saat, bugünse 'Bugün' rozeti, ilaç adı, 'Veren: …', italik not)

**Eylemler:**

- **(yok — salt okunur)** (link; -): Veli ilaç kaydı yazamaz; ilaç talimatı iletme yolu yok — koşul: -
- **Tekrar dene** (primary; Hata durumu (EmptyState)): İlaç kayıtlarını yeniler — koşul: Sorgu hata verince

**Listeler:**

- **İlaç kayıtları** — sütunlar: Tarih-saat, Bugün rozeti, İlaç adı, Veren, Not; süzgeçler: Seçili çocuk (RLS + sorgu); sıralama: given_at azalan; sayfalama: İstemci slice(0,20); 'daha fazla' yok; kart dönüşümü: Zaten kart satırı; satır eylemleri: Yok

**Dört durum:** yükleniyor — Üç Skeleton satırı (ilac-iskelet); boş — 'İlaç kaydı bulunmuyor.' (hap ikonlu); hata — MEDICATION_METIN.hata başlık/açıklaması + Tekrar dene; yetkisiz — Yok; RLS çocuk bazında süzer

**Bulgular:**

- [orta · bilgi-mimarisi] Menü ve H1 'Sağlık' ama içerik yalnız 'İlaç Kayıtları': velinin sağlıkla ilgili beklentileri (alerji/özel durum, aşı, rahatsızlık/kaza bilgisi) burada yok. Sağlık dağınık: özel durum özeti Bugün künyesinde, aşı kartı Belgelerim'de, ilaç burada. Veli ilaç talimatını da yalnızca okula elden/telefonla iletebiliyor (arayüzde yol yok). — kanıt: features/parent-portal/components/ilac-karti.tsx; kunye-karti.tsx (Özel Durum); features/documents/components/veli-evrak-listesi.tsx (ASI_KARTI_DOC_TYPE); tarama-acik/veli/portal_parent_saglik-1280.jpeg — öneri: Sağlık sayfasını gerçek bir özete çevir: Özel durum/alerji + İlaç kayıtları + Aşı durumu (Belgelerim bağlantısı); isteğe bağlı 'Okula ilaç bildir' (yeni özellik).
- [düşük · ux] Kayıtlar tarih gruplamasız düz satır yığını; aynı gün birden çok doz her satırda tarih+saat tekrarlıyor; yalnız son 20 kayıt (daha fazlası için yol yok). Boş durum tek satır; 'ilaç yok' iyi haber ama sayfa boş izlenimi veriyor. — kanıt: ilac-karti.tsx · GORUNUR_KAYIT_SINIRI, kayitlar.map; tarama-acik/veli/portal_parent_saglik-375.jpeg — öneri: Gün başlıklı gruplama (Bugün / Dün / tarih), 'Daha fazla göster'; boşken sakin açıklama.
- [düşük · gorsel] 'Bugün' rozeti başarı (yeşil) tonunda: 'bugün verildi' nötr bilgi, başarı değil. Satır içeriği 12 px caption ve italik not; şerit H1'i ile kart başlığı arasında bilgi artışı yok (iki başlık, tek kart). — kanıt: ilac-karti.tsx (Badge tone success 'Bugün', text-caption italic) — öneri: Rozet info/nötr; satır metni 14–15 px.

**Yeniden düzenleme fırsatları:**

- Sağlık özeti sayfası: üstte 'Özel durum / alerji' (Bugün künyesinden taşınır; rıza yoksa nedenini anlatır), ortada gün gruplu 'İlaç kayıtları', altta 'Aşı durumu' (Belgelerim'deki aşı kartı satırına bağlantı).
- İsteğe bağlı 'Okula ilaç bildir' formu (ilaç adı, doz, saat, imza/onay): yeni özellik, migration ve ürün kararı gerektirir.
- 'Bugün' rozeti nötr; boş durumda 'Bugün ilaç verilmedi' gibi sakin cümle.

**Görüntü notları:** 1280/375 açık ve koyu: tek kart; başlık ikonlu 'İlaç Kayıtları' + soluk alt başlık, ortada büyük hap ikonu ve 'İlaç kaydı bulunmuyor.'; sayfanın alt yarısı boş. Dolu satırlar görüntüde yoktu; koddan değerlendirildi.

### /portal/parent/evraklar — Belgelerim (PortalBanner 'alt' modu; menü etiketi 'Belgelerim' ile birebir)

**Roller:** Veli (parent) · **Amaç:** Çocuğun kayıt evraklarının (acil durum formu, sözleşme, aşı kartı, KVKK vb.) teslim durumunu ve son tarihlerini görmek; okulun ürettiği PDF belgeleri indirmek. Yükleme yüzeyi yok (K-G45-2 kullanıcı kararı): eksik belge okula elden teslim edilir.

**Dosyalar:** `apps/web/src/routes/portal/parent/evraklar.tsx`, `apps/web/src/features/documents/components/veli-evrak-listesi.tsx`, `apps/web/src/features/documents/components/belge-karti.tsx`, `apps/web/src/features/documents/components/uretilen-belgeler.tsx`, `apps/web/src/features/documents/api.ts`, `apps/web/src/features/documents/messages.ts`, `apps/web/src/components/ui/ilerleme-cubugu.tsx`, `apps/web/src/components/ui/muhur-rozet.tsx`, `apps/web/src/components/ui/uyari-kutusu.tsx`

**Başlık şeridi:** açıklama yok; eylemler: Kompakt şerit: H1 + çocuk seçici (≥2 çocuk; zil sayacı tüm çocukları, sayfa seçiliyi gösterdiği için seçici bilinçli korunuyor — E28)

**Gezinme:** sekmeler — (yok); alt gezinme: Alt gezinme durağı yok (Menü sheet'i); kenar çubuğunda 'Belgelerim'; Bugün'deki 'Eksik evrakı olan çocuğunuz' kartı buraya gelir.

**Bölümler (sırayla):**

1. Bölüm başlığı 'Belgelerim' (ikon + display bold; kartsız) + 'Eksik belgeleri okul idaresine elden teslim edebilirsiniz.'
2. İlerleme kartı: ilerleme çubuğu (tone: tamam success / geciken danger / eksik warning) + 'N / M belge tamam'; eksiksizse 'Evrak Dosyası Tamam' mühür rozeti
3. Belge kartları ızgarası (1/2/4 sütun): açıklama; '17 Kasım'e kadar' ya da 'N gün gecikti' (kırmızı); kısa etiket accent pill (mor) + durum rozeti (Bekleniyor / Teslim edildi / Onaylandı / Düzeltme istendi); 'Son tarih: gg.aa.yyyy'; teslim tarihi; düzeltme notu (UyariKutusu); aşı kartında e-Nabız bilgi notu
4. Üretilen Belgeler bölümü (çıplak <section>): satırlar — tür accent pill + tarih + boyut + 'İndir'; boş/hata/yükleniyor dalları kendi içinde

**Eylemler:**

- **İndir** (ghost; Üretilen belge satırı sağı (sm)): İmzalı URL alır, yeni sekmede açar; erişilebilir ad '{tür} belgesini indir' — koşul: Üretilmiş belge varsa
- **Tekrar dene** (primary; Hata durumu (evrak listesi ve üretilen belgeler)): İlgili sorguyu yeniler (yetkisiz RPC hatasında düğme yok) — koşul: Sorgu hata verince

**Listeler:**

- **Belge kartları** — sütunlar: Açıklama, Son tarih cümlesi, Kısa etiket (pill), Durum rozeti, Son tarih, Teslim tarihi, Düzeltme notu, e-Nabız notu (aşı kartı); süzgeçler: Seçili çocuk (get_guardian_documents RPC); sıralama: RPC sırası (zorunlu belgeler); sayfalama: Yok; kart dönüşümü: grid-cols-1 → sm:2 → lg:4; satır eylemleri: Yok (readOnly; yükleme/Görüntüle yok)
- **Üretilen belgeler** — sütunlar: Tür pill, Tarih, Boyut (KB), İndir; süzgeçler: Seçili çocuk; sıralama: API sırası; sayfalama: Yok; kart dönüşümü: Satır flex-wrap; satır eylemleri: İndir

**Dört durum:** yükleniyor — Üç Skeleton (başlık, çubuk, kart); Üretilen Belgeler iki Skeleton satır; boş — 'Evrak bilgisi bulunamadı — Bu çocuk için evrak kaydı bulunamadı.'; Üretilen: 'Henüz üretilen belge yok — Bu öğrenci için henüz PDF belge üretilmedi.'; hata — Evrak: DOCUMENTS_METIN.veli.hata + Tekrar dene; Üretilen: ayrı hata + Tekrar dene; yetkisiz — RPC 'yetkisiz' (mezun/ayrılmış çocuk ya da personel rolü de olan hesap) genel hata yerine bilgi boş durumuna çevrilir (E29); Tekrar dene yok

**Bulgular:**

- [orta · metin] Son tarih cümlesi dilbilgisi hatalı: '17 Kasım'e kadar' (doğrusu '17 Kasım'a kadar'). Şablon her aya sabit 'e kadar' ekliyor; yalnız Eylül/Ekim doğru, diğer 10 ay yanlış (Kasım'a, Aralık'a, Mart'a, Mayıs'a…). Görüntüde beş kartın beşi de hatalı. — kanıt: features/documents/messages.ts · DOCUMENTS_METIN.veli.sonTarihMetni (`${kisaTarih}'e kadar`), formatEvrakTarihiKisa; tarama-acik/veli/portal_parent_evraklar-1280.jpeg — öneri: Ay bazlı ek sözlüğü ya da eksiz biçim: 'Son gün: 17 Kasım'.
- [orta · ux] Aynı son tarih her kartta iki kez ('17 Kasım'e kadar' + 'Son tarih: 17.11.2026'), tür etiketi ile durum çipi yan yana; kartlar eşit yükseklikte uzayıp boşluk bırakıyor (aşı kartı notu yüzünden diğerlerinde ≈100 px boş). 'Bekleniyor' nötr gri: son tarihi yaklaşan belge dışında aciliyet vermiyor. Belge sayısı beşken 4 sütunlu ızgarada beşinci kart tek başına ikinci satırda. — kanıt: features/documents/components/veli-evrak-listesi.tsx · VeliEvrakBelgeKarti (sonTarihMetni + BelgeKarti iç satırı); belge-karti.tsx · BELGE_DURUM_TONE (bekleniyor neutral); tarama-acik/veli/portal_parent_evraklar-1280.jpeg — öneri: Tek tarih biçimi ('Kalan 28 gün' / '3 gün gecikti'), kontrol listesi satırı; geciken satır danger şeridi.
- [orta · gorsel] Sayfa diğer veli sayfalarından farklı kalıpta: çıplak bölüm başlığı + çıplak kartlar + 'Üretilen Belgeler' düz semibold başlık (ikonsuz, kartsız); H1 'Belgelerim' hemen altında aynı adlı bölüm başlığı. 0/5'te ilerleme çubuğu tamamen boş. Metin payı: öğelerin %87–88'i 12 px (veli sayfalarının en yoğunu). — kanıt: veli-evrak-listesi.tsx (başlık div + Card), uretilen-belgeler.tsx (section başlığı text-body font-semibold); tarama-acik/metrics.json · 'veli /portal/parent/evraklar @375' (fonts 12px: 60/68) — öneri: Diğer sayfalarla aynı kart + başlık kalıbı; ilerleme için halka ('0/5 tamam'); 12 px yalnız üçüncül bilgiye.
- [düşük · metin] Jargon ve tutarsız terim: 'Üretilen Belgeler', 'Bu öğrenci için henüz PDF belge üretilmedi', kısa etiketler 'Öğr. Formu', 'Acil Form'; boş durum 'Bu çocuk için evrak kaydı bulunamadı' ile üretilen belge boş durumu 'öğrenci' diyor. — kanıt: features/documents/messages.ts · veli.bos.aciklama, uretilen.bos.aciklama, kisa etiketler — öneri: 'Okulun hazırladığı belgeler', 'Okul bu çocuk için henüz belge hazırlamadı'; kısa etiketlerde açık sözcük.
- [düşük · ux] Dijital teslim yok (K-G45-2) ve 'ne getirmeliyim' özeti yazdırılamıyor/paylaşılamıyor; Bugün'deki 'Eksik evrakı olan çocuğunuz 3' sayısı bu sayfadaki '0 / 5 belge tamam' ile farklı birimde (çocuk vs belge). — kanıt: veli-evrak-listesi.tsx (başlık yorumu K-G45-2); features/parent-portal/components/bugun-ozeti.tsx — öneri: Karar kullanıcıya ait; değişirse mobil kamera ile yükleme. Şimdilik: 'Eksikleri yazdır/paylaş' (kontrol listesi) ve sayıları çocuk adıyla eşleştir.

**Yeniden düzenleme fırsatları:**

- Kontrol listesi görünümü: satır = ✓/○ ikon + belge adı + durum + tek biçim tarih ('Kalan 28 gün' / '3 gün gecikti'); üstte ilerleme halkası ('3/5 tamam'); geciken satırlar danger şeridi; aşı satırında e-Nabız notu açılır ipucu.
- 'Ne getirmeliyim' özeti: eksik belge listesi 'Yazdır / Paylaş'.
- 'Okulun hazırladığı belgeler' bölümü diğer sayfalardaki kart kalıbında, PDF ikonlu satır + İndir.
- Karar gerektirir (K-G45-2): mobilde kamerayla belge yükleme.

**Görüntü notları:** 1280 açık: çıplak başlık + açıklama, ilerleme kartında boş çubuk '0 / 5 belge tamam', altında 4+1 kart (mor kısa etiket + gri 'Bekleniyor'; her kartta iki tarih satırı; aşı kartında krem e-Nabız kutusu), 'Üretilen Belgeler' düz başlığı ve boş durum. 375'te kartlar alt alta (tam sayfa yakalamada alt gezinme ortada görünür: artefakt). Koyu tema okunur; mor pill'ler koyu zeminde açık metinli.

### /portal/parent/onaylar — Onaylar (PortalBanner 'alt' modu; menü etiketi ile birebir) — sayfa içeriği: Bilgilerim · Verilerim (KVKK) · Acil Kişiler

**Roller:** Veli (parent) · **Amaç:** Velinin kendi kayıtlı bilgilerini görmesi; çocuğu için KVKK rızalarını verip geri çekmesi; veri paketini indirmesi; silme/düzeltme talebi açması; acil/teslim kişisi önermesi.

**Dosyalar:** `apps/web/src/routes/portal/parent/onaylar.tsx`, `apps/web/src/features/parent-portal/components/bilgilerim-karti.tsx`, `apps/web/src/features/parent-portal/components/kvkk-karti.tsx`, `apps/web/src/features/parent-portal/components/riza-ozeti.tsx`, `apps/web/src/features/parent-portal/components/kvkk-talep-dialog.tsx`, `apps/web/src/features/parent-portal/components/kvkk-talep-gecmisi.tsx`, `apps/web/src/features/parent-portal/components/kisiler-karti.tsx`, `apps/web/src/features/privacy/api.ts`, `apps/web/src/features/privacy/components/hukuki-metin-modal.tsx`, `apps/web/src/features/contacts/api.ts`, `apps/web/src/features/contacts/messages.ts`, `packages/shared/src/contacts.ts`, `apps/web/src/features/parent-portal/api.ts`, `apps/web/src/features/parent-portal/messages.ts`

**Başlık şeridi:** açıklama yok; eylemler: Kompakt şerit: H1 + çocuk seçici (≥2 çocuk; Bilgilerim velinin kendi verisi, diğer iki kart seçili çocuğa ait)

**Gezinme:** sekmeler — (yok); alt gezinme: Alt gezinme durağı yok (Menü sheet'i); kenar çubuğunda 'Onaylar'; Bugün'deki 'Bekleyen onaylar' kartı buraya gelir. Sayfa içi: 'Bilgileriniz hatalıysa…' bağlantısı #onaylar çıpasına kaydırır; çıpa listesi/sekme yok; sayfa 375'te ≈2470 px.

**Bölümler (sırayla):**

1. Bilgilerim kartı: Ad Soyad · Telefon · E-posta · Adres (uppercase mini etiket + değer) + 'Bilgileriniz hatalıysa Yeni Talep ile düzeltme isteyebilirsiniz.'
2. Verilerim (KVKK) kartı: özet '3 rızadan N'i verildi'; üç rıza kartı (Fotoğraf · Sağlık verisi · KVKK Aydınlatma — durum rozeti Verildi / Geri çekildi / Kayıt yok / Güncellenmeli, kanal Panelden/Kağıt, 'Metni Oku', 'Onay Ver' / 'Güncel metni onayla' / 'Onayı Geri Çek'); mavi bilgi kutusu (haklar); 'BU HAKLAR NEYİ KAPSAR' 9 maddelik liste; 'JSON olarak indir'; 'Excel olarak indir'; 'Yeni Talep'; 'TALEPLERİM' (kapalı details)
3. Acil Kişiler kartı: Onaylı Kişiler (ad + yakınlık pill + telefon + 'Teslim Alabilir' rozeti); 'YENİ KİŞİ ÖNER' formu; Taleplerim (durum rozeti + red notu)
4. Diyaloglar: KVKK talep diyaloğu; geri çekme ConfirmDialog'u; hukuki metin modalı (lazy)

**Eylemler:**

- **Bilgileriniz hatalıysa Yeni Talep ile düzeltme isteyebilirsiniz.** (link; Bilgilerim kartı altı): #onaylar çıpası: KVKK kartına kaydırır (talep formunu açmaz) — koşul: Her zaman
- **Metni Oku** (ghost; Her rıza kartı): HukukiMetinModal (lazy) açar — koşul: Her zaman
- **Onay Ver** (secondary; Rıza kartı): grantOwnConsent — tek tık, onay diyaloğu yok; toast 'Onayınız kaydedildi.' — koşul: Durum 'Kayıt yok' ya da 'Geri çekildi'
- **Güncel metni onayla** (secondary; Rıza kartı): Bayat rızayı güncel metne tek tıkla yeniler — koşul: Durum 'Güncellenmeli'
- **Onayı Geri Çek** (secondary; Rıza kartı): ConfirmDialog (danger, 'Evet, Geri Çek') ardından revokeOwnConsent — koşul: Durum 'Verildi' ya da 'Güncellenmeli'
- **JSON olarak indir / Excel olarak indir** (secondary; KVKK kartı (tam genişlik)): Veri paketini indirir (audit fail-closed: kayıt yazılamazsa dosya üretilmez); biri sürerken diğeri devre dışı — koşul: Oturum + okul bağlamı varken
- **Yeni Talep** (primary; KVKK kartı (tam genişlik)): KvkkTalepDialog'u açar — koşul: Her zaman
- **TALEPLERİM** (link; KVKK kartı altı (details özeti)): Açılınca talepler yüklenir (useVeliTalepler ancak açıkken çağrılır) — koşul: Her zaman
- **Talep Gönder** (primary; KVKK talep diyaloğu): createKvkkRequest; başarıda diyalog kapanır, toast 'Talebiniz alındı.' — koşul: Seçili özne için bekleyen talep yoksa (varsa form yerine uyarı)
- **Öner** (primary; Acil Kişiler formu altı (tam genişlik)): requestChildContact; toast 'Kişi öneriniz alındı.' — koşul: Seçili çocuk varken
- **Tekrar dene** (primary; Acil Kişiler kartı hata durumu): Kişi listesini yeniler (Bilgilerim ve KVKK kartlarının hata durumunda düğme yok) — koşul: Kişi sorgusu hata verince
- **Evet, Geri Çek / Vazgeç** (dangerSecondary; Geri çekme ConfirmDialog'u): Onayı geri çeker (revokeOwnConsent) ya da diyalogu kapatır — koşul: Onayı Geri Çek tıklanınca

**Veri giriş alanları:**

- KVKK talep diyaloğu › **Kimin için** (select, zorunlu): Öğrencim / Kendim (veli); varsayılan Öğrencim; bekleyen talep kilidi özne bazlı — Kilitliyken bile özne değiştirilebilir
- KVKK talep diyaloğu › **Talep Türü** (select, zorunlu): Silme / Düzeltme; varsayılan Silme — Silme sonuçları diyalogda anlatılmıyor
- KVKK talep diyaloğu › **Konu** (select): Belirtmek istemiyorum / İletişim bilgileri / Kimlik bilgileri / Sağlık bilgileri / Diğer — Sentinel 'bos' değeri
- KVKK talep diyaloğu › **Not (isteğe bağlı)** (textarea): En çok 500 karakter — Sayaç yok; RHF/zod kullanılmıyor (yerel state)
- Acil Kişiler — Yeni Kişi Öner › **Ad Soyad** (metin, zorunlu): kisiOnerSchema: 1–120 karakter
- Acil Kişiler — Yeni Kişi Öner › **Yakınlık** (metin, zorunlu): 1–60 karakter — Serbest metin; Anne/Baba/Amca… seçeneği yok
- Acil Kişiler — Yeni Kişi Öner › **Telefon** (telefon, zorunlu): Regex ^\+?[0-9 ]{10,17}$ — parantez/tire reddedilir; 'Geçerli bir telefon girin' — Format ipucu/placeholder yok
- Acil Kişiler — Yeni Kişi Öner › **Teslim Alabilir** (checkbox): Boolean; varsayılan işaretsiz — Etiket onay kutusunun üstünde; kutu 20 px; teslim yetkisinin ne anlama geldiği/okul onayı yazmıyor

**Listeler:**

- **Rıza kartları** — sütunlar: Rıza türü, Durum rozeti, Kanal, Metni Oku, Onay Ver / Geri Çek; süzgeçler: Seçili çocuk; sıralama: CONSENT_TYPES sırası (Fotoğraf, Sağlık verisi, KVKK Aydınlatma); sayfalama: Yok; kart dönüşümü: grid-cols-1 → sm:3; satır eylemleri: Metni Oku, Onay Ver, Güncel metni onayla, Onayı Geri Çek
- **Onaylı Kişiler / Kişi Taleplerim** — sütunlar: Ad, Yakınlık pill, Telefon, Teslim Alabilir rozeti, Durum rozeti, Okulun notu; süzgeçler: Seçili çocuk; onaylı ve bekleyen/reddedilen ayrı bölüm; sıralama: created_at azalan; sayfalama: Yok; kart dönüşümü: Satır flex-wrap; satır eylemleri: Yok (düzenleme/silme veli tarafında yok)
- **KVKK talepleri (Taleplerim)** — sütunlar: Tür, Özne, Tarih, Konu pill, Okulun notu, Durum rozeti; süzgeçler: Seçili çocuk + kendi verisi talepleri; sıralama: API sırası; sayfalama: Yok; kart dönüşümü: Satır flex-wrap; satır eylemleri: Yok

**Dört durum:** yükleniyor — Bilgilerim: Skeleton h-6 + h-24; rıza özeti: kvkk-iskelet; Kişiler: iki Skeleton; talep geçmişi açılınca Skeleton; boş — Bilgilerim: 'Kayıt bulunamadı — Bu hesaba bağlı bir veli kaydı bulunamadı.'; talep geçmişi: 'Henüz bir KVKK talebiniz yok'; acil kişiler boşken HİÇBİR boş metin yok (yalnız form görünür); hata — Bilgilerim ve KVKK: 'Sayfayı yenileyip tekrar deneyin.' (düğmesiz); Kişiler: 'Kişiler yüklenemedi' + Tekrar dene; mutasyon hataları mapKvkkTalepError / mapRizaError / mapContactsError toast; yetkisiz — Yok; RLS çocuk/veli bazında; yetkisiz RPC kodu toast'a çevrilir

**Bulgular:**

- [orta · bilgi-mimarisi] 'Onaylar' adı üç ayrı işi barındırıyor: velinin kendi bilgileri, KVKK rıza + veri hakları, acil/teslim kişisi (güvenlik konusu, 'onay'la ilgisiz). Sayfa 375'te ≈2470 px (3,5 ekran) ve çıpa/sekme yok; aksiyon gerektiren rızalar ikinci kartta, ilk ≈500 px salt okunur bilgi. Bugün'deki 'Bekleyen onaylar' yalnız rızaları sayıyor; 'Acil Kişiler' sonucu sayılmıyor. — kanıt: routes/portal/parent/onaylar.tsx (BilgilerimKarti → KvkkKarti → KisilerKarti); tarama-acik/veli/portal_parent_onaylar-375.jpeg ve -1280.jpeg (tam sayfa ≈1800 px / 2470 px) — öneri: SekmeCubugu (?sekme=; rota aynı): Onaylarım · Bilgilerim · Acil Kişiler; 'Veri haklarım' (indirme + talepler) Onaylarım içinde ikincil bölüm.
- [orta · metin] '3 rızadan 0'i verildi' ek hatası: şablon her sayıya 'i ekliyor; 0 → 0'ı, 2 → 2'si, 3 → 3'ü olmalı. Rıza sayısı üç olduğundan 4 olası çıktıdan 3'ü yanlış. Ayrıca 'Kayıt yok' (teknik) ve 'Güncellenmeli' (belirsiz) durum adları, 'Verilerim (KVKK)' kısaltması hukuki ekranda anlaşılırlığı düşürüyor. — kanıt: features/parent-portal/messages.ts · kvkk.rizalar.ozet (`${toplam} rızadan ${verilen}'i verildi`), rizalar.durum; tarama-acik/veli/portal_parent_onaylar-1280.jpeg ('3 rızadan 0'i verildi') — öneri: Eksiz biçim: 'Verilen onay: 0 / 3'; durumlar 'Henüz onaylanmadı', 'Metin değişti — yeniden onay gerekli'.
- [orta · ux] Rıza kartlarında neye rıza istendiği yazmıyor (yalnız tür adı); 'Metni Oku' ghost, 'Onay Ver' ikincil kenarlıklı düğme — ve onay tek tıkla (sağlık verisi dahil) metni okutmadan veriliyor; rızanın seçili çocuk için olduğunu kart söylemiyor (seçici sayfa başında, uzun sayfada kaybolur). Bilgilendirilmiş açık rıza için metnin sunulması hukuk teyidi gerektirir. — kanıt: features/parent-portal/components/riza-ozeti.tsx (Button Metni Oku ghost, Onay Ver → rizaMutation doğrudan); messages.ts · kvkk.rizalar.onaylaButonu — öneri: Satırda düz cümle açıklama ('Sınıf fotoğraflarında Zeynep'in görünmesine izin verir') + 'Oku ve onayla' akışı (metin açılır, onay düğmesi metin sonunda); çocuk adı satırda.
- [orta · ux] Basit bir düzeltme (telefon değişti) altı adımlı KVKK talebi: Bilgilerim → #onaylar bağlantısı → Yeni Talep → Kimin için=Kendim (veli) → Talep Türü=Düzeltme → Konu=İletişim → Not → Talep Gönder. Veli kendi telefon/e-posta/adresini doğrudan düzenleyemiyor. Hesabım'da ayrı bir 'Kişisel bilgiler' var ve yalnız ad soyadı (profil) düzenletiyor: veli telefonunu nerede güncelleyeceğini bilemez; iki 'bilgilerim' yeri aynı kişiyi farklı adla tutabilir. — kanıt: features/parent-portal/components/bilgilerim-karti.tsx (salt okunur, a href=#onaylar), kvkk-talep-dialog.tsx; routes/settings/hesabim/profil.tsx (yalnız fullName) — öneri: Alan yanında 'Düzeltme iste' → diyalog önceden dolu (Kendim / Düzeltme / İletişim bilgileri); telefon/e-posta/adres için doğrudan düzenleme + okul onayı (ürün kararı).
- [orta · gorsel] Tam genişlikli düğmeler: 1280'de 'JSON olarak indir', 'Excel olarak indir', 'Yeni Talep', 'Öner' ≈925 px gerilmiş; üç ağırlık yarışıyor (primary Yeni Talep, iki outline indirme); 'JSON' teknik terim. İndirme düğmeleri sürekli görünen birincil alanı tutuyor, asıl eylemler (rıza) ikincil kalıyor. Rıza kartları 3 sütunda kısa; bilgi kutusu + 9 maddelik liste uzun metin yığını. — kanıt: features/parent-portal/components/kvkk-karti.tsx (Button secondary/primary tam genişlik; kapsam listesi); tarama-acik/veli/portal_parent_onaylar-1280.jpeg — öneri: 'Verilerimi indir' tek menü (Excel okunur / Ham veri); 'Yeni Talep' ikincil bağlantı ('Silme / düzeltme talebi'); haklar listesi katlanır.
- [orta · ux] 'TALEPLERİM' kapalı disclosure ve başlık gibi görünüyor (uppercase mini etiket + chevron); bekleyen talep sayısı/rozeti yok: durumu öğrenmek için açmak gerekiyor, açınca ayrıca ağ isteği çıkıyor. Acil kişiler boşken liste yerine yalnız form görünüyor ('Henüz kayıtlı kişi yok' mesajı yok); 'Öner' etiketi ne yaptığını söylemiyor ve okul onayından sonra listeye ekleneceği anlatılmıyor. — kanıt: features/parent-portal/components/kvkk-talep-gecmisi.tsx (summary, acik state); kisiler-karti.tsx (onayliKisiler.length > 0 koşullu; gonderButonu CONTACTS_METIN.oner.gonderButonu = 'Öner') — öneri: Talepler ayrı görünür bölüm + sayı rozeti; acil kişilerde boş durum + 'Kişi ekle (okul onayına gider)'.
- [orta · erisilebilirlik] Sayfada başlık öğesi yok (kart başlıkları div; tarama: yalnız H1) ve uppercase mini etiket kullanımı yoğun (AD SOYAD, TELEFON, E-POSTA, ADRES, BU HAKLAR NEYİ KAPSAR, YENİ KİŞİ ÖNER, TALEPLERİM — §9.4 md.14); 'Bilgileriniz hatalıysa…' bağlantısı 301×34 px; sayfa metin öğelerinin %74–75'i 12 px. Hata durumlarında Bilgilerim ve KVKK kartlarında 'Tekrar dene' yok, Kişiler'de var (tutarsız). — kanıt: tarama-acik/metrics.json · 'veli /portal/parent/onaylar @375' (headings: yalnız H1; uppercase: 6 etiket; small: a 301x34, button 20x20; fonts 12px: 67/89); bilgilerim-karti.tsx, riza-ozeti.tsx, kvkk-karti.tsx (EmptyState action yok) — öneri: Kart başlıkları h2; mini etiketler cümle düzeni; hata durumlarında refetch düğmesi; sayfa başında bölüm çıpaları.
- [orta · islev] Bayat rıza ('Güncellenmeli': okulun hukuki metni değişmiş, veli eski sürümü onaylamış) 'Bekleyen onaylar' sayacına girmiyor: get_pending_counts'un veli dalı yalnız 'granted ve revoked_at boş' olmayan (çocuk × rıza türü) çiftlerini sayıyor, metin sürümü karşılaştırması yok. Oysa sayfa bayat rıza için 'Güncel metni onaylayana kadar bu izne bağlı işlemler yapılamaz' diyor; veli sayaçta 0 görüp işlem yaptıramayabilir (bildirim/şerit sessiz). — kanıt: supabase/migrations/20260903180000_g45_sayac_ve_kayit.sql · get_pending_counts (v_bekleyen_onay: consents.granted and revoked_at is null); features/parent-portal/components/riza-ozeti.tsx · rizaDurumuHesapla ('bayat' dalı), messages.ts · kvkk.rizalar.bayatAciklama — öneri: Veli dalında bayat rızayı da bekleyen onaya say (text_version ≠ aktif sürüm); satırda 'Metin değişti, yeniden onay gerekli'.
- [düşük · ux] Acil kişi formunda 'Yakınlık' serbest metin (Anne/Baba/Amca… seçeneği yok); 'Teslim Alabilir' etiketi onay kutusunun üstünde, kutu 20 px (dokunma hedefi <44 px) ve teslim yetkisinin güvenlik anlamı yazmıyor; telefon regex'i parantez/tire reddediyor ve biçim ipucu yok. — kanıt: features/parent-portal/components/kisiler-karti.tsx (FormField canPickup + Checkbox size-5); packages/shared/src/contacts.ts · CHILD_CONTACT_PHONE_REGEX; tarama-acik/metrics.json ('button 20x20' <32 px hedef) — öneri: Yakınlık için çip seçenekleri + 'Diğer'; kutu etiketle aynı satırda ve 44 px dokunma alanı; 'Bu kişi çocuğunuzu okuldan teslim alabilir' açıklaması; telefon maskesi.

**Yeniden düzenleme fırsatları:**

- Üç sekmeli sayfa (SekmeCubugu, ?sekme=; rota adı korunur): 'Onaylarım' (rıza satırları: düz cümle açıklama + durum + anahtar/düğme + 'Metni oku'), 'Bilgilerim' (4 alan 2×2 + her alanda 'Düzeltme iste'), 'Acil Kişiler' (liste önce, 'Kişi ekle' alt sayfa/diyalog, yakınlık çipleri, 'okul onayından sonra eklenir' notu).
- Rıza satırı: tek satırda tür adı + ne işe yaradığı + durum + Switch/düğme; onay için metni açan 'Oku ve onayla' akışı; geri çekme ConfirmDialog'u korunur; çocuk adı satırda.
- 'Veri haklarım' bölümü ikincil: 'Verilerimi indir' tek menü (Excel okunur / Ham veri), 'Silme / düzeltme talebi' bağlantısı, 'Taleplerim' sayı rozetiyle ayrı görünür liste.
- Üst özet: 'Bekleyen 6 onay' çocuk adlarına kırılır; sayfa açılışında ilk bekleyen odaklanır.
- Kural/karar notları: terminoloji (kişisel veri/'KVKK' sade ad), hukuk teyidi (rıza akışı), Bugün sayaç birimleri.

**Görüntü notları:** 1280 açık (tam sayfa ≈1800 px): Bilgilerim kartı (4 etiket/değer çifti sol hizalı, geniş kartta büyük boşluk), Verilerim (KVKK) kartı (özet '3 rızadan 0'i verildi'; üç rıza kartı: etiket + gri 'Kayıt yok' rozeti + 'Metni Oku' + kenarlıklı 'Onay Ver'; mavi bilgi kutusu; 9 maddelik liste; iki tam genişlik outline indirme düğmesi; yeşil tam genişlik 'Yeni Talep'; kapalı 'TALEPLERİM'), Acil Kişiler kartı (boş liste, form alanları ve tam genişlik 'Öner'). 375'te rıza kartları alt alta (≈145 px her biri), sayfa ≈2470 px. 768'de rıza kartları 3 sütun. Koyu tema: okunur, 'Yeni Talep' ve 'Öner' nane zeminli koyu metinli, mavi bilgi kutusu koyu mavi.

### /portal/parent/servis — Servis (PortalBanner 'alt' modu; menü etiketi ile birebir; kart başlığı 'Servis Bilgisi')

**Roller:** Veli (parent) · **Amaç:** Çocuğun servis güzergâhı bilgisini (güzergâh adı, plaka, şoför, şoför telefonu) görmek; güzergâh pasifse uyarı.

**Dosyalar:** `apps/web/src/routes/portal/parent/servis.tsx`, `apps/web/src/features/parent-portal/components/servis-karti.tsx`, `apps/web/src/features/transport/api.ts`, `apps/web/src/features/parent-portal/messages.ts`

**Başlık şeridi:** açıklama yok; eylemler: Kompakt şerit: H1 + çocuk seçici (≥2 çocuk)

**Gezinme:** sekmeler — (yok); alt gezinme: Alt gezinme durağı yok (Menü sheet'i); kenar çubuğunda 'Servis'. Sayfa içi: şoför telefonu tel: bağlantısı.

**Bölümler (sırayla):**

1. Servis Bilgisi kartı: Güzergâh (konum ikonlu), Plaka (varsa), Şoför ('Şoför atanmadı' dahil), Telefon (tel: bağlantı) — krem kutuda 12 px satırlar
2. Pasif güzergâh uyarısı (amber kutu): 'Bu güzergah şu an pasif durumda — bilgi için okulla iletişime geçin.'

**Eylemler:**

- **Telefon: {numara}** (link; Servis detay kutusu): tel: ile şoförü arar — koşul: Rota telefonu doluysa
- **Tekrar dene** (primary; Hata durumu (EmptyState)): Güzergâh bilgisini yeniler — koşul: Sorgu hata verince

**Dört durum:** yükleniyor — Tek Skeleton (servis-iskelet); boş — 'Öğrenciniz için servis kaydı bulunmuyor.' (otobüs ikonlu; neden/yönlendirme yok); hata — 'Servis bilgisi yüklenemedi — Bağlantınızı kontrol edip tekrar deneyin.' + Tekrar dene; yetkisiz — Yok; get_child_route_info guardian-of-child kontrolünü SQL'de yapar

**Bulgular:**

- [orta · bilgi-mimarisi] Bilgi eksik: durak adı/adresi, sabah-akşam kalkış/varış saatleri, rehber/sorumlu, çocuğun servise bindi/indi bilgisi yok; RPC yalnız güzergâh adı, plaka, şoför adı, telefon ve aktiflik döndürüyor. Velinin servis için asıl sorusu 'kaçta, nereden?'. — kanıt: features/transport/api.ts · VeliServisRota (5 alan), fetchChildRouteInfo; features/parent-portal/components/servis-karti.tsx — öneri: Durak + saat alanları (yeni veri), yol tarifi bağlantısı (ui/yol-tarifi emsali), 'Bugünkü servis' zaman çizelgesi.
- [düşük · ux] Boş durum nedeni söylemiyor (servis kullanmıyor mu, atama mı yapılmadı?) ve okula yönlendirmiyor (EmptyState eylemi yok). Dolu durumda şoför telefonu 12 px bağlantı (hedef <44 px); 'Ara' düğmesi değil. — kanıt: servis-karti.tsx (EmptyState icon + title yalnız; a href tel text-caption hover:underline) — öneri: Boş durum: 'Zeynep servis kullanmıyor görünüyor — değişiklik için okulu arayın' + 'Okulu ara'; şoför için 44 px 'Ara' düğmesi.
- [düşük · gorsel] Dolu durum yalnız krem kutuda caption satırları (plaka/telefon ikincil); H1 şeridi ile kart başlığı ('Servis' / 'Servis Bilgisi') arka arkaya çift başlık. Demo velide servis kaydı olmadığından dolu görünüm görüntüde yoktu. — kanıt: servis-karti.tsx · servis-rota-detaylari; tarama-acik/veli/portal_parent_servis-1280.jpeg (boş durum) — öneri: Güzergâh adı büyük, plaka çipi, şoför kartı (ad + Ara).

**Yeniden düzenleme fırsatları:**

- Servis kartı: güzergâh adı + plaka çipi; 'Sabah kalkış 07:45 · Akşam 16:30' zaman çizelgesi (veri gerekir); şoför kartı (ad + büyük 'Ara' düğmesi); durak için yol tarifi bağlantısı.
- Boş durum: sebep + 'Okulu ara' düğmesi; pasif güzergâhta uyarı üstte, bilgiler soluk.

**Görüntü notları:** 1280/375 açık ve koyu: tek kart; başlıkta otobüs ikonu + 'Servis Bilgisi', ortada büyük ikon ve 'Öğrenciniz için servis kaydı bulunmuyor.'; sayfanın alt yarısı boş. Dolu rota ve pasif uyarı görüntüde yoktu; koddan değerlendirildi.

### /portal/parent/galeri — Galeri (PortalBanner 'alt' modu; menü etiketi 'Galeri'; kart başlığı 'Foto & Video Galerisi')

**Roller:** Veli (parent) · **Amaç:** Sınıfın foto/video paylaşımlarını (KVKK maskeli ya da çocuğa özel olabilir) görmek ve büyütmek; salt görüntüleme.

**Dosyalar:** `apps/web/src/routes/portal/parent/galeri.tsx`, `apps/web/src/features/parent-portal/components/galeri-karti.tsx`, `apps/web/src/features/media/api.ts`, `apps/web/src/features/media/messages.ts`, `apps/web/src/features/messages/api.ts`, `apps/web/src/components/ui/dialog.tsx`, `apps/web/src/features/parent-portal/messages.ts`

**Başlık şeridi:** açıklama yok; eylemler: Kompakt şerit: H1 + çocuk seçici (≥2 çocuk; sınıf bazlı galeride çocuğun sınıfı belirler)

**Gezinme:** sekmeler — (yok); alt gezinme: Alt gezinme durağı yok (Menü sheet'i); kenar çubuğunda 'Galeri'. Sayfa içi: küçük resim → lightbox Dialog.

**Bölümler (sırayla):**

1. Kart (Card değil, elle yazılmış div: rounded-3xl border bg-raised, gölgesiz): başlık 'Foto & Video Galerisi'
2. Küçük resim ızgarası (2 / sm:3 sütun): kare önizleme; rozetler sol üstte (Video · KVKK Maskeli · Özel paylaşım); altında başlık, 2 satır açıklama, 'Paylaşan: …' + tarih
3. Lightbox (Dialog max-w-2xl): başlık + açıklama/tarih + görsel ya da video (controls, autoPlay)

**Eylemler:**

- **Küçük resim (büyüt)** (ghost; Izgara karesi): Lightbox'ta açar; erişilebilir ad '{başlık} görselini büyüt' (ham button, design-guard istisnalı) — koşul: Medya varsa
- **Kapat (X)** (ikon; Lightbox sağ üst): Lightbox'ı kapatır (Esc de) — koşul: Lightbox açıkken
- **Tekrar dene** (primary; Hata durumu (EmptyState)): Medya listesini yeniler — koşul: Liste ya da imza sorgusu hata verince

**Listeler:**

- **Galeri ızgarası** — sütunlar: Önizleme + rozetler, Başlık, Açıklama, Paylaşan, Tarih; süzgeçler: Çocuğun sınıfı (classId); görünürlük RLS'te; sıralama: API sırası (en yeni); sayfalama: Yok (sınıf medyasının tamamı tek sorguda + tek sign-view); kart dönüşümü: grid-cols-2 → sm:3 kare kartlar; satır eylemleri: Büyüt

**Dört durum:** yükleniyor — Üç kare Skeleton (galeri-iskelet); boş — 'Sınıfınızdan henüz paylaşım yapılmadı.' (resim ikonlu) — çocuğun sınıfı yoksa da aynı metin; hata — MEDIA_METIN.hata başlık/açıklama + Tekrar dene; imza URL'si yoksa nötr ikon yer tutucu; yetkisiz — Yok; media_items RLS'i (sınıf geneli + çocuğa özel) süzer

**Bulgular:**

- [yüksek · ux] Veli çocuğunun fotoğraflarını kaydedemiyor/paylaşamıyor: lightbox'ta indirme, paylaşma ve önceki/sonraki gezintisi yok (20 fotoğrafta tek tek kapat-aç). Günlük Akış sayfasında aynı ailenin bülten fotoğrafları için 'İndir' var — iki sayfada tutarsız davranış. Foto-video paylaşımı velinin en çok geri döndüğü içeriktir. — kanıt: features/parent-portal/components/galeri-karti.tsx (Dialog tek öğe, indirme düğmesi yok) ↔ features/bulletins/components/gunluk-akis-karti.tsx · indirBultenFotografi — öneri: Lightbox: ileri/geri (ok tuşu + kaydırma), indir, paylaş; Günlük Akış ile ortak bileşen.
- [orta · ux] Tüm sınıf medyası tek ızgarada: tarih/albüm gruplaması, sayfalama/lazy yükleme, filtre ('Yalnız bana özel', 'Videolar') ve 'Yeni' işareti yok; çok fotoğraflı sınıfta tek sorgu + tek imza isteği büyür. Video küçük resimleri <video preload='metadata'> ile her karede ayrı istek açabilir (koddan çıkarım). — kanıt: features/media/api.ts · useMedyaListesi (liste + tek signView); galeri-karti.tsx (items.map, video preload=metadata) — öneri: Tarih gruplu albüm akışı, sayfalama/sonsuz kaydırma, filtre çipleri, 'Yeni' noktası.
- [orta · erisilebilirlik] Koyu temada kare üstü rozetler beyaz metin + %85 açık tonlu accent zemin: accent-orange/purple koyu tonları (#fdba74/#d8b4fe) ve natural-accent (#10B981) üzerinde beyaz metin ≈1.6–3.5:1 (foto zeminine bağlı); açık temada Video rozeti beyaz foto üstünde ≈4.1:1. Metin 12 px. (Koddan hesap; galeri demo velide boş olduğundan görüntüde doğrulanamadı.) 'KVKK Maskeli' ve 'Özel paylaşım' veliye jargon. — kanıt: features/parent-portal/components/galeri-karti.tsx (bg-accent-orange/85, bg-natural-accent/85, bg-accent-purple/85 + text-natural-on-accent); apps/web/src/styles/app.css · .dark accent-* değerleri; features/media/messages.ts · rozetler — öneri: Rozetler tema-bağımsız koyu zeminli (ör. foto üstü %70 siyah zemin + beyaz metin); metinler 'Diğer çocukların yüzleri gizlendi', 'Yalnız size özel'.
- [düşük · tutarlilik] Kart Card bileşeni yerine elle yazılmış div (gölge yok, diğer veli kartlarında shadow-card var); video lightbox'ta autoPlay ve sesli açılıyor; çocuğun sınıfı yoksa 'Sınıfınızdan henüz paylaşım yapılmadı' deniyor (sınıf atanmamışlığı açıklanmıyor); lightbox görseli alt=başlık ama ızgara görselleri alt=''. — kanıt: galeri-karti.tsx (kök div className, Dialog video autoPlay, !cocuk.classId dalı) — öneri: Card kullan; video otomatik başlamasın; sınıfsızlık için ayrı metin.

**Yeniden düzenleme fırsatları:**

- Tarih gruplu albüm akışı (Bugün / Dün / Bu hafta) + filtre çipleri ('Yalnız bana özel', 'Videolar'); lightbox: ileri/geri, indir, paylaş, açıklama; rozetler jargonsuz ve tema-bağımsız.
- Sayfalama/sonsuz kaydırma; küçük resimler için lazy; 'Yeni' noktası.
- Boş durum: 'Henüz paylaşım yok — öğretmeniniz foto ekledikçe burada görünür' + son günlük akış bağlantısı.

**Görüntü notları:** 1280/375 açık ve koyu: tek kart; başlıkta ikon + 'Foto & Video Galerisi', ortada büyük görsel ikonu ve 'Sınıfınızdan henüz paylaşım yapılmadı.'; sayfanın alt yarısı boş. Dolu ızgara, rozetler ve lightbox görüntüde yoktu; koddan ve kontrast hesabından değerlendirildi.

### /settings/hesabim — Hesabım (SettingsShell: H1 = grup adı; veli görünümü)

**Roller:** Tüm roller (izin kontrolü yok); bu kayıt veli görünümü — Okul grubundaki diğer ayar sayfalarını görmediği için tek grup · **Amaç:** Veli kendi görünen adını değiştirir, temayı seçer, şifre belirler/değiştirir, iki aşamalı doğrulamayı yönetir, oturumlarını görür/sonlandırır ve sistemdeki kendi kaydını görür.

**Dosyalar:** `apps/web/src/routes/settings/hesabim/profil.tsx`, `apps/web/src/routes/settings/index.tsx`, `apps/web/src/features/settings/components/settings-shell.tsx`, `apps/web/src/features/settings/components/konum-cubugu.tsx`, `apps/web/src/features/settings/components/grup-seridi.tsx`, `apps/web/src/features/settings/components/bu-sayfada.tsx`, `apps/web/src/features/settings/components/kaydedilmemis-uyari.tsx`, `apps/web/src/features/settings/ayar-gruplari.ts`, `apps/web/src/features/settings/ayar-rotalari.ts`, `apps/web/src/features/settings/messages.ts`, `apps/web/src/features/auth/components/giris-yontemi-bolumu.tsx`, `apps/web/src/features/mfa/components/guvenlik-bolumu.tsx`, `apps/web/src/features/mfa/components/oturum-listesi.tsx`, `apps/web/src/features/privacy/components/sistemdeki-verilerim.tsx`, `apps/web/src/components/ui/katlanir-bolum.tsx`

**Başlık şeridi:** açıklama yok; eylemler: Breadcrumb 'Ayarlar › Hesabım', 'Ayar adı ya da açıklaması yaz' arama kutusu, tek öğeli grup şeridi ('Hesabım'), 'Bu sayfada:' çıpaları (PageHeader eylemi yok)

**Gezinme:** sekmeler Hesabım (grup şeridi — veli için tek öğe, md+) (SayfaSeridi/GrupSeridi (veli için tek öğeli, işlevsiz) + sayfa içi BuSayfada çıpaları); alt gezinme: Breadcrumb 'Ayarlar' bağlantısı /settings → RequireStaff → veliyi /portal/parent (Bugün)'e atar (mobilde '‹ Ayarlar'). Üst çubukta 'Demo Anaokulu' kırıntısı var ama sayfa adı yok (nav ağacında eşleşme yok). Veli menüsünde Hesabım öğesi yok: giriş yalnız üst çubuk avatar menüsündeki 'Profilim' (sayfa H1'i 'Hesabım': etiket/başlık farkı).

**Bölümler (sırayla):**

1. Kişisel bilgiler (Card, max-w-lg): Ad Soyad (zorunlu) · E-posta (salt okunur, devre dışı) · Kaydet; ince ayraç altında Tema (Açık / Koyu radyo, anında kaydedilir)
2. Giriş yöntemi (Card): açıklama · Bağlı yöntemler (E-posta ve şifre / Google) · Yeni şifre · Yeni şifre (tekrar) · 'Şifreyi değiştir' (e-posta kimliği yoksa 'Şifre belirle')
3. İki Aşamalı Doğrulama (çıplak bölüm, Card değil): etkin değilse açıklama + 'İki Aşamalı Doğrulamayı Etkinleştir'; etkinse rozet + kurtarma kodlarını yenile + kapat; kurulum sihirbazı satır içi
4. Oturumlar (KatlanirBolum, varsayılan kapalı): oturum kartları + 'Diğer Tüm Oturumları Sonlandır'
5. Sistemdeki Verilerim (KatlanirBolum, kapalı): Profil · Üyelik · Personel Kaydı · İzin Taleplerim + 'Bu bilgilerde bir hata varsa yöneticinize başvurun.'

**Eylemler:**

- **Kaydet** (primary; Kişisel bilgiler formu): updateProfile; toast 'Profilin güncellendi.' — koşul: Her zaman (kirli olmasa da etkin)
- **Tema: Açık / Koyu** (secondary; Kişisel bilgiler kartı alt satırı): Radyo; anında uygulanır (Sidebar 'Gündüz/Gece' ile aynı depo) — koşul: Her zaman
- **Şifreyi değiştir / Şifre belirle** (primary; Giriş yöntemi kartı): updatePassword; toast 'Şifreniz güncellendi.' — koşul: Her zaman
- **İki Aşamalı Doğrulamayı Etkinleştir** (primary; 2FA bölümü): Kurulum sihirbazını satır içinde açar — koşul: Doğrulanmış faktör yoksa
- **Diğer Tüm Oturumları Sonlandır** (secondary; Oturumlar bölümü): ConfirmDialog ardından signOut scope others — koşul: >1 oturum varsa
- **Bu sayfada çıpaları** (link; Sayfa üstü): Bölüme kaydırır; katlıysa açar — koşul: Her zaman
- **Ayarlar (breadcrumb)** (link; Sayfa üstü): /settings → veliyi Bugün'e yönlendirir — koşul: Her zaman
- **Tekrar dene** (primary; Sayfa hata durumu): Profil sorgusunu yeniler — koşul: Profil sorgusu hata verince
- **Kurtarma Kodlarını Yenile / Kapat / Vazgeç** (secondary; İki aşamalı doğrulama bölümü (etkinse)): Kodları yeniler (ConfirmDialog), doğrulamayı güncel kodla kapatır (ConfirmDialog), kurulum sihirbazından vazgeçer — koşul: Doğrulanmış faktör varsa / sihirbaz açıkken
- **Oturumlar / Sistemdeki Verilerim (katlanır başlık)** (sekme; Katlanır bölüm başlıkları): Bölümü açar/kapatır; durum hatırlanmaz, varsayılan kapalı — koşul: Her zaman
- **Şifreyi göster / gizle** (ikon; Şifre alanları içi): Alan metnini görünür/gizli yapar — koşul: Giriş yöntemi formunda

**Veri giriş alanları:**

- Kişisel bilgiler › **Ad Soyad** (metin, zorunlu): profileSchema: trim, en az 3 karakter — Açıklama 'Adınız menüde, mesajlarda ve hazırladığınız belgelerin imza alanında görünür.' personel metni, veliye uygun değil
- Kişisel bilgiler › **E-posta** (e-posta): Salt okunur — 'Giriş adresindir; değiştirilemez.'
- Kişisel bilgiler › **Tema** (radio): Açık / Koyu (Sistem yok) — RHF dışında, anında kaydedilir
- Giriş yöntemi › **Yeni şifre** (özel, zorunlu): PASSWORD_MIN = 10 karakter — Göz ikonlu SifreAlani; mevcut şifre istenmiyor
- Giriş yöntemi › **Yeni şifre (tekrar)** (özel, zorunlu): Eşleşme ('Şifreler eşleşmiyor')
- İki aşamalı doğrulama kurulumu › **6 haneli kod** (sayı, zorunlu): TOTP doğrulama; kapatmada güncel kod istenir — Sihirbaz adım göstergesiz (P11'de ayrıntı)
- İki aşamalı doğrulama — Kapat › **Doğrulama Kodu** (sayı, zorunlu): Güncel TOTP kodu (parola yerine kod istenir) — Kapatma ConfirmDialog'u ile onaylanır; kurtarma kodları geçersiz olur

**Listeler:**

- **Oturumlar** — sütunlar: Tarayıcı, AAL rozeti, IP, Giriş, Son etkinlik; süzgeçler: Yok; sıralama: API sırası; sayfalama: Yok; kart dönüşümü: Zaten kart satırı; satır eylemleri: Yok (yalnız toplu sonlandır)
- **Sistemdeki Verilerim** — sütunlar: Alan, Değer; süzgeçler: Yok; sıralama: Sabit bölümler: Profil, Üyelik, Personel Kaydı, İzin Taleplerim; sayfalama: Yok; kart dönüşümü: Dikey etiket/değer; satır eylemleri: Yok

**Dört durum:** yükleniyor — Üç Skeleton alanı (SettingsShell içinde); boş — Bölüm bazlı: Oturumlar 'Aktif oturum bulunamadı'; Sistemdeki Verilerim 'Sistemde bir personel kaydınız yok.' / 'Henüz izin talebiniz yok.'; hata — Sayfa: SETTINGS_METIN.hata + Tekrar dene; her bölüm kendi hata durumunu yönetir; yetkisiz — Yok — tüm roller kendi profilini görür; abonelik muaf yol

**Bulgular:**

- [orta · bilgi-mimarisi] Tek ayar sayfası olan veli için kabuk anlamsız: arama kutusu 7 kayıtlık sayfada, tek öğeli grup şeridi ('Hesabım' pill'i), 'Ayarlar' kırıntısı veliyi Bugün'e atıyor (RequireStaff yönlendirmesi); 1280'de içerik 512 px'lik sol sütunda, sağ yarı boş (P11'de ayrıntı). — kanıt: features/settings/components/settings-shell.tsx (gruplar.length<=1'de bile KonumCubugu/GrupSeridi/arama); routes/settings/index.tsx; tarama-acik/veli/settings_hesabim-1280.jpeg — öneri: Tek grup görünen rollerde arama/şerit/kırıntı gizli, '‹ Geri' bağlantısı; geniş ekranda iki sütun.
- [orta · bilgi-mimarisi] Veli için kişi/veri bilgisi beş ayrı yerde: Bugün künyesi, Onaylar > Bilgilerim (guardians kaydı: ad, telefon, e-posta, adres — salt okunur), Onaylar > Verilerim (KVKK), Hesabım > Kişisel bilgiler (yalnız profil adı) ve Hesabım > Sistemdeki Verilerim. Telefon/adres güncellemek isteyen veli Hesabım'da bunu bulamıyor; iki ad kaydı farklı olabilir. Profil alan açıklaması ('hazırladığınız belgelerin imza alanı') personel diliyle yazılmış. — kanıt: routes/settings/hesabim/profil.tsx (yalnız fullName); features/parent-portal/components/bilgilerim-karti.tsx; features/settings/messages.ts · profil.alanlar.fullName.aciklama — öneri: Veli Hesabım'ında profil kartı telefon/e-posta/adresi okur ve 'Güncelleme iste' ile Onaylar akışına bağlar; veliye uygun alan açıklaması.
- [orta · ux] 'Sistemdeki Verilerim' rolden bağımsız aynı bölümleri basıyor: veli 'Personel Kaydı — Sistemde bir personel kaydınız yok.' ve 'İzin Taleplerim — Henüz izin talebiniz yok.' ve 'yöneticinize başvurun' görüyor; velinin asıl verisi (çocuk, rıza, talepler) Onaylar'da (P11'de ayrıntı). — kanıt: features/privacy/components/sistemdeki-verilerim.tsx (Personel/İzin bölümleri koşulsuz); features/privacy/messages.ts · sistemdekiVerilerim.personel/izinler/not — öneri: Veli için bölümü gizle ya da 'Verilerim → Onaylar'a bağlantı' kartına çevir.
- [orta · ux] Veli için en beklenen ayarlar yok: bildirim tercihleri (hangi olay için e-posta/anlık bildirim), iletişim telefonu, dil. Arayüzde böyle bir ayar görünmüyor (sunucu tarafı bildirim altyapısı bu envanterde incelenmedi). Tema yalnız Açık/Koyu (Sistem seçeneği yok; kenar çubuğunda 'Gündüz/Gece' adı farklı). — kanıt: routes/settings/hesabim/profil.tsx (bölüm listesi: Kişisel bilgiler, Giriş yöntemi, 2FA, Oturumlar, Sistemdeki Verilerim); features/settings/messages.ts · profil.tema — öneri: Bildirim tercihleri kartı (yeni özellik, kullanıcı kararı) ve Tema'ya 'Cihaz ayarı' seçeneği (kural: iki tema korunur, üçüncüsü yalnız otomatik seçim).
- [düşük · tutarlilik] Sayfa dört farklı bölüm kabı kullanıyor (Card ×2, çıplak 2FA bölümü, katlanır ×2) ve görünür üç primary düğme yarışıyor (Kaydet, Şifreyi değiştir, İki Aşamalı Doğrulamayı Etkinleştir); velinin sık yaptığı iş (ad/şifre) ile nadir iş (2FA) aynı ağırlıkta. — kanıt: routes/settings/hesabim/profil.tsx (Card, div#ayar-guvenlik, KatlanirBolum); tarama-acik/veli/settings_hesabim-1280.jpeg — öneri: Tek kart kalıbı; 2FA ve oturumlar 'Güvenlik' kartı altında; tek primary.
- [düşük · erisilebilirlik] Çıpa ve kırıntı bağlantıları 17 px yüksekliğinde ('Ayarlar' 40×17, 'Giriş yöntemi' 74×17; hedef <32 px); metin öğelerinin %73–74'ü 12 px. Tarama iki tema radyosunu 'adsız' işaretledi: etiketle sarılı olduğundan büyük olasılıkla yanlış pozitif. — kanıt: tarama-acik/metrics.json · 'veli /settings/hesabim @768' (small, noName, fonts); features/settings/components/bu-sayfada.tsx, konum-cubugu.tsx — öneri: Bağlantılara min-h-touch; radyo etiket ilişkisini aria ile açık yaz.
- [düşük · metin] Veliye teknik/gereksiz dil: 'Giriş yöntemi' açıklaması ('Google ile açılan hesaba şifre belirleyerek…'), 'Bağlı yöntemler', 'doğrulayıcı uygulama' (hangi uygulama? örnek yok). Bölüm adlarında 'Sistemdeki Verilerim' ile Onaylar'daki 'Verilerim (KVKK)' birbirine çok yakın. — kanıt: features/settings/messages.ts · girisYontemi.aciklama; features/mfa/messages.ts · guvenlikBolumu.aciklama/etkinlestirAciklama — öneri: 'Şifrenizi buradan değiştirebilirsiniz'; '2 adımlı doğrulama (Google Authenticator gibi bir uygulama gerekir)'.

**Yeniden düzenleme fırsatları:**

- Veli için sadeleşmiş Hesabım: Profil (ad, e-posta, telefon okunur + 'Güncelleme iste'), Görünüm (Açık/Koyu/Cihaz), Güvenlik (şifre + 2 adım + oturumlar tek kartta), Bildirimler [yeni], 'Verilerim → Onaylar' bağlantısı.
- Kabuk: tek grup görünen rollerde arama/şerit/kırıntı gizli; '‹ Geri' bağlantısı; geniş ekranda sol sabit bölüm listesi + sağ içerik (iki sütun).
- Veli menüsüne/hesap menüsüne 'Hesabım' bağlantısı ve çıkış aynı yerde (şu an yalnız üst çubuk avatar menüsü).
- Sistemdeki Verilerim veli için gizli; Onaylar'daki veri hakları tek yer olsun.

**Görüntü notları:** 1280 açık (tam sayfa ≈1760 px): üstte 'Ayarlar › Hesabım' + H1, arama kutusu, tek 'Hesabım' pill'i, 'Bu sayfada:' bağlantıları; içerik 512 px sol sütunda — Kişisel bilgiler kartı (Ad Soyad, soluk e-posta, yeşil Kaydet, ayraç, Tema radyoları), Giriş yöntemi kartı (uzun açıklama, iki şifre alanı, yeşil 'Şifreyi değiştir'), çıplak 'İki Aşamalı Doğrulama' bölümü + uzun yeşil buton, iki katlı kart (Oturumlar, Sistemdeki Verilerim). Sağ yarı tamamen boş. 375'te aynı sıra tek sütun; 768'de bölüm bağlantıları tek satır. Koyu tema aynı yapıda okunur; koyu temada Tema radyosu 'Koyu' seçili. Katlı bölümlerin açık hâli görüntüde yoktu; koddan değerlendirildi.

### KABUK: /portal/parent/* — Çocuk seçici ve PortalBanner (routes/portal/parent/layout.tsx; kabuk bileşeni, ayrı rota değil) — Bugün'de 'Hoş Geldiniz, {ad}'; alt sayfalarda sayfa adı (PARENT_PORTAL_METIN.altSayfa = menü etiketiyle birebir); boş/hata dalında 'Veli Portalı'

**Roller:** Veli (parent) · **Amaç:** 12 veli rotasını saran kabuk: çocuk listesini yükler, seçili çocuğu context ve Outlet bağlamıyla alt sayfalara verir; sayfa başlığını (banner ya da kompakt şerit) ve çocuk seçiciyi çizer.

**Dosyalar:** `apps/web/src/routes/portal/parent/layout.tsx`, `apps/web/src/features/parent-portal/components/portal-banner.tsx`, `apps/web/src/features/parent-portal/components/cocuk-secici.tsx`, `apps/web/src/features/parent-portal/selected-child-context.tsx`, `apps/web/src/features/parent-portal/api.ts`, `apps/web/src/features/parent-portal/rotalar.ts`, `apps/web/src/features/parent-portal/messages.ts`, `apps/web/src/components/layout/page-container.tsx`

**Başlık şeridi:** açıklama yok; eylemler: Öğrenci Seç — Select (yalnız ≥2 çocuk)

**Gezinme:** sekmeler — (yok); alt gezinme: Banner/şerit gezinme değildir; rota geçişi kenar çubuğu (≥1024), hamburger çekmecesi, alt gezinme (<768) ile. Seçilen çocuk localStorage'da ve context'te tutulur, tüm alt rotalar aynı seçimi okur.

**Bölümler (sırayla):**

1. PortalBanner 'bugun' modu: degrade (accent→sage), 'Veli Bilgilendirme' rozeti, H1, yarı saydam kutu içinde seçici (backdrop-blur)
2. PortalBanner 'alt' modu: rounded-2xl kenarlıklı beyaz şerit; solda H1 (text-title), sağda kompakt seçici (sm:w-56; etiket sr-only + aria-label)
3. CocukSecici: Radix Select; seçenekler yalnız 'Ad Soyad' (sınıf/yaş/avatar yok); ≤1 çocukta hiç çizilmez
4. SeciliCocukProvider: localStorage 'anaokulu_veli_secili_cocuk'; geçersiz/boş id ilk çocuğa düşer
5. Layout dalları: yükleniyor (iki iskelet) / hata (EmptyState + Tekrar dene) / boş (Öğrenci bulunamadı)

**Eylemler:**

- **Öğrenci Seç** (select; Banner sağı / şerit sağı): Seçili çocuğu değiştirir; tüm sayfalar anında o çocuğun verisini yükler — koşul: Yalnız ≥2 çocuk

**Veri giriş alanları:**

- Kabuk › **Öğrenci Seç** (select): Listede olmayan id sessizce yok sayılır; saklı geçersiz id ilk çocuğa düşer — Etiket 'bugun' modunda görünür, 'alt' modda sr-only

**Listeler:**

- **Çocuk listesi (seçici seçenekleri)** — sütunlar: Ad Soyad; süzgeçler: Silinmemiş çocuklar; guardian bağlantılı (child_guardians); sıralama: Tanımsız (sorguda order yok; kardeş sırası sabit garanti değil); sayfalama: Yok; kart dönüşümü: Radix Select açılır listesi (popper); satır eylemleri: Seç

**Dört durum:** yükleniyor — Banner yüksekliğinde (h-32) + geniş (h-64) iki Skeleton blok; boş — 'Öğrenci bulunamadı — Bu hesaba bağlı bir öğrenci kaydı bulunamadı.' (H1 'Veli Portalı'); hata — 'Veli ekranı yüklenemedi — Bağlantınızı kontrol edip tekrar deneyin.' + Tekrar dene; yetkisiz — Yok; guard zinciri üstte (oturum → üyelik → abonelik)

**Bulgular:**

- [yüksek · ux] Çocuk bağlamı kırılgan: seçici yalnız sayfanın üstünde ve sticky değil; Onaylar gibi uzun sayfalarda (375'te ≈2470 px) seçili çocuk ekrandan çıkıyor. Çocuğa bağlı diyaloglar ve eylemler çocuk adını taşımıyor (Mazeret Bildir, KVKK talebi, rıza Onay Ver / Geri Çek, dekont yükleme, acil kişi önerisi): çok çocuklu veli yanlış çocuk için işlem yapabilir. Bu, çok çocuklu ailelerin en kritik güven sorunu. — kanıt: routes/portal/parent/layout.tsx · VeliPortalIcerik (PortalBanner sayfa akışında); features/parent-portal/components/mazeret-dialog.tsx, kvkk-talep-dialog.tsx, riza-ozeti.tsx (çocuk adı yok); tarama-acik/veli/portal_parent_onaylar-375.jpeg — öneri: Çocuk geçişini üst çubuğa kalıcı al (avatar + ad, her sayfada sabit); çocuğa bağlı diyalog/başlıklarda 'Zeynep için…'.
- [yüksek · erisilebilirlik] Bugün banner'ı kontrast sorununun kök nedeni burada: H1'e renk verilmediği için taban h1 kuralı baskın; koyu temada degrade parlak nane (açık metin 1.8–2.5:1), açıkta rozet ve 'Öğrenci Seç' etiketi (12 px, beyaz/80) ≈3.0–3.5:1. Kompakt 'alt' şerit nötr token'larla sorunsuz. — kanıt: features/parent-portal/components/portal-banner.tsx, cocuk-secici.tsx (kompakt=false dalı text-natural-on-accent/80); apps/web/src/styles/app.css (h1–h6 taban rengi, .dark natural-accent/natural-sage); Bugün bulgusuyla aynı ölçüm — öneri: Banner kalkar ya da tema-bağımsız koyu zemine bağlanır; etiketler tam opaklıkta olur.
- [orta · ux] Seçici bağlamsız sayfalarda da duruyor (Duyurular okul geneli; Günlük Akış süzmüyor) ve 375'te her alt sayfada H1 + tam genişlik select ≈110 px dikey alan tutuyor. Seçici yalnız 'Ad Soyad' gösteriyor (sınıf/yaş/avatar yok): benzer adlı kardeşler/ikizler ayırt edilemiyor; ≥3 çocukta açılır liste yerine avatar çipleri daha hızlı; sıra tanımsız (sorguda order yok); seçim yalnız cihazda saklanıyor. — kanıt: features/parent-portal/components/cocuk-secici.tsx (SelectItem yalnız ad); portal-banner.tsx (alt modu her sayfada); api.ts · fetchVeliCocuklari (order yok); tarama-acik/veli/portal_parent_duyurular-375.jpeg — öneri: Okul geneli sayfalarda gizle; avatar+sınıf çipleri; sıra: yaşa/ada göre sabit.
- [orta · islev] Seçili çocuk kimliği localStorage'dan korumasız okunup yazılıyor: SeciliCocukProvider useState başlangıcında window.localStorage.getItem ve setItem try/catch'siz. Depolamaya erişim engelliyse (çerezler kapalı, sıkı gizlilik ayarı → SecurityError) Provider render sırasında fırlatır; genel hata sınırı olmadığı için (P01) veli teknik bir hata ekranı/beyaz ekran görür. Aynı depoyu kullanan sidebar.tsx try/catch'li — tutarsız. (Koddan çıkarım; nadir ama tüm portalı düşürür.) — kanıt: features/parent-portal/selected-child-context.tsx · SeciliCocukProvider (useState(() => window.localStorage.getItem(STORAGE_KEY)), setSeciliCocukId); components/layout/sidebar.tsx (kapaliIdler: try/catch) — öneri: Oku/yaz try/catch + bellek içi yedek; sidebar kalıbı.
- [düşük · tutarlilik] Kabuk iki ayrı görsel dil taşıyor: Bugün'de degrade banner, alt sayfalarda nötr kenarlıklı şerit; kullanıcı ilk sayfadan ikinciye geçince üst yapı kimlik değiştiriyor. Ayrıca alt sayfalarda aynı sözcük üç kez görünüyor: üst çubuk kırıntısı ('Demo Anaokulu / Günlük Akış'), şerit H1'i ve çoğunda kart başlığı (kırıntı–H1 çiftliği 2026-08-19 kullanıcı kararı; kart başlığı bu kararın dışında). — kanıt: portal-banner.tsx (iki mod); components/layout/topbar.tsx · navBaslik; tarama-acik/veli/portal_parent_gunluk-akis-1280.jpeg — öneri: Tek üst yapı (kompakt çocuk başlığı); kart başlığı yalnız bilgi artırıyorsa.

**Yeniden düzenleme fırsatları:**

- Üst çubukta kalıcı çocuk geçişi: avatar + 'Zeynep ▾' (≤3 çocukta çipler); her sayfada görünür; şerit yerine H1 altında ince 'Zeynep için' bağlam satırı; okul geneli sayfalarda gizli.
- Çocuğa özgü sabit renk (id'den türeyen) avatar/çip/rozetlerde; cinsiyet renkleri kalkar.
- Çocuğa bağlı her diyalog/sheet başlığında çocuk adı; çok çocuklu ailede 'Tüm çocuklar' özeti Bugün'de.
- Depolama erişimi korumalı (try/catch + bellek yedeği); sıra: ada/yaşa göre sabit.

**Görüntü notları:** Bugün 1280/768/375: banner'da rozet + H1 + yarı saydam kutuda Select ('Zeynep Kaya ⌄'); alt sayfalar 1280: beyaz kenarlıklı şerit, solda 24 px bold H1, sağda ≈224 px seçici; 375: H1 üstte, tam genişlik seçici altta (toplam ≈110 px). Koyu temada Bugün banner'ı parlak nane (metin okunmuyor), alt şerit koyu yüzeyde okunur. ≥2 çocuklu demo velide seçici görünüyor; seçici açık hâli ve tek çocuklu durum görüntüde yoktu.

### KABUK: Veli mobil alt gezinme çubuğu (components/layout/alt-gezinme.tsx; yalnız veli + <768 px) — ayrıntılı kayıt P01'de — Yok (nav; aria-label 'Alt gezinme')

**Roller:** Veli (parent) — yalnız 768 px altında · **Amaç:** Telefonda beş duraklı sabit alt çubuk: Bugün, Günlük Akış, Mesajlar (rozetli), Ödemeler ve tüm menüyü açan Menü.

**Dosyalar:** `apps/web/src/components/layout/alt-gezinme.tsx`, `apps/web/src/components/layout/app-shell.tsx`, `apps/web/src/components/layout/nav-items.ts`, `apps/web/src/features/parent-portal/rotalar.ts`, `apps/web/src/hooks/use-kart-gorunumu.ts`, `apps/web/src/hooks/use-okunmamis-rozet.ts`, `apps/web/src/components/layout/sidebar.tsx`

**Başlık şeridi:** açıklama yok; eylemler: —

**Gezinme:** sekmeler Bugün · Günlük Akış · Mesajlar · Ödemeler · Menü (yok (sabit alt çubuk; SekmeCubugu/Tabs/SayfaSeridi dillerinden biri değil)); alt gezinme: Durak sırası ALT_GEZINME_SLUGLARI (rotalar.ts) + Bugün + Menü; kalan 8 alt sayfa Menü çekmecesinde. 768–1023 px aralığında ne bu çubuk ne kenar çubuğu var.

**Bölümler (sırayla):**

1. Beş sütunlu sticky nav (grid-cols-5, safe-area padding): dört Link durağı (ikon + 12 px etiket; aktif accent, aria-current) + 'Menü' ghost düğmesi
2. Mesajlar durağında okunmamış mesaj rozeti (SidebarBadge, etiketin altına yığılır)
3. Menü → sol Sheet: 'Ana menü' başlığı + gerçek Sidebar (13 veli bağlantısı, kullanıcı kartı, tema)

**Eylemler:**

- **Bugün / Günlük Akış / Mesajlar / Ödemeler** (link; Alt çubuk): İlgili rotaya gider; aktif durak renkli — koşul: Veli + <768 px
- **Menü** (ghost; Alt çubuk 5. durak): Soldan çekmece açar (kalan 8 sayfa + Yardım Merkezi) — koşul: Veli + <768 px

**Dört durum:** yükleniyor — Rozet gelene kadar rozetsiz; boş — Rozet 0 ise çizilmez; hata — Rozet sorgusu hatasında rozet görünmez (sessiz); yetkisiz — Veli dışı rollerde ve ≥768 px'te null (DOM izi yok)

**Bulgular:**

- [orta · ux] Günlük Akış durağında okunmamış bülten rozeti yok (rozet yalnız Mesajlar'a veriliyor); kenar çubuğu aynı veli için Günlük Akış satırında okunmamış bülten rozeti gösteriyor. Mobil (velinin asıl ortamı) 'yeni günlük akış var' bilgisini kaçırıyor. — kanıt: components/layout/alt-gezinme.tsx (rozet={oge.to === mesajlarYolu ? okunmamisToplam : undefined}); components/layout/sidebar.tsx · rozetYollari (gunluk-akis ← bultenUnreadQuery) — öneri: Günlük Akış durağına bülten rozeti (ikon köşesinde); iki yüzey aynı rozet kaynağını kullansın.
- [orta · ux] 768–1023 px aralığında (iPad dikey 768/810/820/834) veli ne alt gezinme (yalnız <768) ne kalıcı kenar çubuğu (≥1024) görüyor: yalnız hamburger; her sayfa geçişinde çekmece açmak gerekiyor. 768 görüntülerinde doğrulandı. — kanıt: hooks/use-kart-gorunumu.ts (md = max-width 767.98); components/layout/app-shell.tsx (aside lg:block); tarama-acik/veli/portal_parent-768.jpeg, portal_parent_odemeler-768.jpeg — öneri: Alt çubuğu <1024 px'e uzat ya da 768–1023 aralığına ikon+etiket dikey 'rail'.
- [düşük · bilgi-mimarisi] P01'de ayrıntılı: durak seçimi en kritik eylem olan Mazeret'i içermiyor, aktif durak yalnız renkle işaretli ('Menü' hiç aktif görünmez), rozet etiketin altına yığılıyor, iki farklı çekmece yerleşimi var. Burada yalnız veli bağlamında tekrar işaretlenir; telefonda hamburger + 'Menü' aynı çekmeceyi açıyor (iki kapı). — kanıt: features/parent-portal/rotalar.ts · ALT_GEZINME_SLUGLARI; alt-gezinme.tsx; scratchpad/envanter/P01.json (KABUK: Veli mobil alt gezinme) — öneri: P01 önerisi: 4 durak + 'Daha fazla' + belirgin Mazeret eylemi; aktif durak pill'li; rozet ikon köşesinde.

**Yeniden düzenleme fırsatları:**

- 5 durak: Bugün · Günlük (akış + karne + galeri) · Mesajlar · Ödemeler · Daha fazla; 'Daha fazla' alt sayfa (bottom sheet) gruplu (Çocuğum / Okul / İşlemler) + çocuk geçişi + Yardım; Mazeret kısayolu ilk satırda.
- Rozetler ikon köşesinde (Mesajlar, Günlük); aktif durak üstte çizgi/pill; 'Menü' alt sayfadaki sayfalardayken aktif.
- Çubuk <1024 px'e uzar ya da 768–1023 px için dikey rail; mobilde üst çubuktan hamburger ve Ara kalkar (P01 ile uyumlu).

**Görüntü notları:** Veli 375 açık/koyu: alt çubuk beş sütun (ikon + 12 px etiket), aktif durak yeşil (Bugün/Günlük Akış/Mesajlar/Ödemeler sayfalarında doğru). Demo velide okunmamış mesaj 0 olduğundan rozet görünmedi. Tam sayfa yakalamada çubuk içeriğin ortasında görünür (sticky artefaktı, gerçek kullanımda sayfa sonunda). 768'de çubuk ve kenar çubuğu yok: yalnız hamburger + okul adı + Ara/?/zil/avatar.

