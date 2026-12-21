# P01 — Kabuk (sidebar, üst çubuk, zil, '+ Yeni', komut kutusu, şeritler, veli alt gezinme), pano (5 rol), Yardım Merkezi, bulunamadı sayfası

> G113 keşif envanteri · 2026-10-19 · Sonnet 5.5 (max efor) salt-okuma denetimi, Opus 5.5 sentezi ayrı (tasarım belgesi §2.3). Okunan dosya: 104 · bakılan görüntü: 23 · ekran: 14 · bulgu: 82. Bu belge tarihli bir kayıttır (bulgular doğrulanmadan plana girmez; çürütme aşaması tasarım belgesinde).

## Ortak desenler

- KORUNACAK — Token tabanlı iki tema çalışıyor: koyu tema yapıyı bozmadan tüm P01 ekranlarında okunuyor; 375/768/1280'de yatay taşma yok, her sayfada tek H1, konsol hatası 0 (tarama metrics.json). Menü etiketi = H1 sözleşmesi tutuyor (Genel Durum, Yardım Merkezi).
- KORUNACAK — Tek katalog, çok tüketici: nav-items (menü, sayfa başlığı, komut kutusu 'Sayfalar') ve hizli-eylemler-katalog ('+ Yeni' + komut kutusu 'Hızlı eylemler') aynı kaynaktan beslenir; rol ağacı + can() süzgeci + fail-closed guard zinciri (üyelik hatası 'okul yok' sayılmaz) sağlam mühendislik.
- KORUNACAK — Kabuk erişilebilirliği temeli: atlama bağlantısı, gizli kenar çubuğunda inert, disclosure aria-expanded, aria-current, gerçek tablist (roving tabindex, ok tuşları), mobilde 44 px dokunma hedefi, odak halkaları, YolTarifi gibi numaralı adım patikası (Yardım) ve rol bazlı Türkçe yardım metinleri.
- KORUNACAK — Metin disiplini: tüm ekran metinleri messages.ts sözlüklerinde, sade Türkçe hata cümleleri, Komut kutusunda bölüm başına yükleniyor/hata/boş durumları, Bekleyen Dekontlar kartında dört durum.
- SORUN — Yazı ölçeği: 12 px text-caption ana gezinmeden sekmelere, rozetlere, ipuçlarına kadar aşırı kullanılıyor (pano başına ~78 öğe 12 px; kenar çubuğu menü etiketleri 12 px/600; sekme etiketleri 12 px). Hedef kullanıcı teknik değil; §9.2 '5 ölçek, 12 px taban' kuralı gezinme için gevşetilmeli ya da menü text-body'ye çıkmalı.
- SORUN — Birincil yeşil AA altı: beyaz metin #12A150 üstünde 3.37:1 (+ Yeni, Sor, Yoklamaya Git, Genel Durum’a dön, aktif sekme, kullanıcı sohbet balonu). Kod 'V3 marka kimliği bilinçli korunur' diyor; natural-accent #047857 (5.48:1) zaten token olarak var — tek token değişimi (button.tsx, sekme-cubugu.tsx, balonlar) AA'yı sağlar. Kullanıcı kararı gerektirir.
- SORUN — Kenar çubuğu görsel dili eski 'İlkadım' klonu mirası: doygun yeşil + yaprak filigranı + radyal lekeler + olive (#586B4D) aktif zemin (yeşil üstünde 1.26:1) + mono alt başlık; Öğretmen rol rozeti bu zeminde görünmüyor (1.18:1). §9.7 ve G52 kullanıcı kararlarıdır; değiştirmek kullanıcıya düşer.
- SORUN — Sessiz ya da yanlış ikincil durumlar: pano blokları (Dikkat Gerektirenler, abonelik, kura, finans), zil, platform duyuru şeridi, vardiya sayaçları yükleme/hata durumunu göstermiyor; zil hata ve yüklemede 'Bekleyen bir bildirim yok.' diyor (yanlış güvence). 4-durum kuralı yalnız ana yüzeylerde uygulanmış.
- SORUN — Tekrarlanan ve kopyalanan bilgi: aynı sayaç panoda 2-3 kez (Dikkat Gerektirenler, Raporsuz sınıf, Bugünkü Görevler, aidat kartı), zil ile pano farklı kümeler (elle senkron kopya), kullanıcı adı/okul adı üç yerde, 'Okul Yönetim Sistemi' iki kez, 'Hızlı Bağlantılar' menüyü tekrar ediyor.
- SORUN — İkon-tek düğmeler (Ara, Yardım, Bildirim, Menü) Tooltip'siz ve beş çerçeveli kutu halinde (G101); ikonlar menüde tekrarlanıyor (Users ×4, GraduationCap ×3, NotebookPen ×2, BarChart3 ×2) ve Sağlık rol başına farklı ikon.
- SORUN — Pano ve bölümler tek sütun kart yığını: her şey aynı Card kalıbı, başlık stilleri karışık (kart içi CardTitle / kartsız h2 / sentence vs Title case), KPI'lar uyarı kartlarının altında, mobilde her Stat tam genişlik (375'te 2129-2416 px sayfa), koyu temada kart/zemin 1.12:1.
- SORUN — Hitap ve dil tutarsızlığı: 'siz'/hitapsız metinlerin yanında 'Aradığın sayfa', 'Okul bilgin yüklenemedi', 'tıkla' ('sen'); 'Hoş geldiniz' (Kurucu) ile 'Hoş Geldiniz' (Veli) büyük-küçük harf farkı; fiilli/fiilsiz '+ Yeni' etiketleri.
- SORUN — Altyapı eksikleri: genel hata sınırı (errorElement/ErrorBoundary) yok, sayfa başlığı (document.title) rota başına yönetilmiyor, rota değişiminde odak/duyuru yok, rol kapıları sessiz yönlendiriyor (muhasebe 'Tümünü Gör' döngüsü).
- SORUN — Yalnız-tarayıcı durumu 'kaydedildi' izlenimi veriyor: Bugünkü Görevler onayı ve platform duyurusunu kapatma yalnız bu tarayıcıda tutuluyor (cihaz/kullanıcı değişince kaybolur), Yardım 'Evet/Hayır' oyları hiçbir yerde saklanmıyor; kullanıcı eyleminin kalıcı ya da paylaşılır olduğunu sanıyor.
- TARİHÇE DOĞRULAMASI — G93 kararları kodda ve görüntüde doğrulandı (kalıcı kenar çubuğu lg/1024 px eşiğinde, tablo→kart 768 px altında [pano kampüs kırılımı VeriKarti], atlama bağlantısı, veli alt gezinme çubuğu, Stat'ta Nunito büyük sayı); 'siz/hitapsız' kararından 3 yerde 'sen' kalıntısı var (Aradığın sayfa, Okul bilgin, tıkla); G101 çerçeveli ikincil düğmeler uygulanmış (yan etki: ağır üst çubuk); G109 'Dışa aktar' menüsü için P01'de yüzey yok (pano/yardım liste dışa aktarmaz); G111/G112 rol bazlı '+ Yeni' doğrulandı (Kurucu/Yönetici 7, Öğretmen 6, Muhasebe 3, Veli yok).
- KARAR NOTU — Bu desenlerin çoğu kullanıcı kararıdır ya da bilinçli kabuldür: Tema v2 prototip paleti bire bir (2026-08-19), G52 kenar çubuğu dokusu, G101 kenarlıklı ikincil düğmeler, 2026-08-19 çift başlık, AA altı birincil renk. Değiştirmek kullanıcıya düşer; teknik olarak token'lar (app.css, button.tsx) üzerinden tek commit'te uygulanabilir.

## Modül notu

P01 kabuğu ve panoları mühendislik açısından olgun: tek katalogdan beslenen rol ağaçları, fail-closed guard zinciri, ARIA'lı sekme/menü bileşenleri, tutarlı iki tema ve sade Türkçe metin sözlükleri var; taramada yatay taşma, çoklu H1 ya da konsol hatası yok. Sorunlar 'çalışmıyor' değil 'günümüz profesyonel B2B uygulaması gibi hissettirmiyor ve bazı yerlerde güven vermiyor' sınıfında: (1) bilgi mimarisi — Kurucu/Yönetici menüsü 32 bağlantı/7 açık kategori, pano tek sütun kart yığını ve aynı sayaçlar 2-3 kez; (2) görsel dil — doygun yeşil kenar çubuğu + yaprak filigranı + olive aktif zemin, 12 px'e dayalı yazı ölçeği, AA altı birincil yeşil (3.37:1), beş çerçeveli üst çubuk düğmesi, koyu temada kaynaşan kartlar; (3) doğruluk/güven — uydurma 'Günün Akışı', zilde yükleme/hata anında 'bildirim yok', kaydedilmeyen yardım oyları, sessiz ikincil hata durumları, yanlış satırdaki veli rozeti; (4) altyapı — genel hata sınırı ve sayfa başlığı yönetimi yok. Hızlı kazanımlar (kural değiştirmeden): Öğretmen rol rozeti kontrastı, muhasebe 'Tümünü Gör' çıkmazı, Net değerinin kırılması ve ondalık biçimi, ikon düğmelere Tooltip, document.title, errorElement, zil durumları, Günün Akışı'nı kaldırma/gerçek veriye bağlama, veli rozeti. Önerilen yön: pano 'bugün yapılacaklar + isimler' odaklı (kim gelmedi, hangi fatura geciken), menü ~14 üst düzey bağlantıya indirilip SayfaSeridi ile gruplanmalı, sakin yüzeyli kenar çubuğu + AA birincil renk + 15 px menü yazısı + ghost üst çubuk ikonları + tek sistem mesajı bölgesi + bağlamsal yardım çekmecesi. Kural değişikliği gerekenler: §9.2 (12 px taban, 5 ölçek — menü için), §9.7 (kenar çubuğu kimliği), button.tsx kontrast notu (V3 marka), 'menü etiketi = H1' (SayfaSeridi etiketini kapsasın), recharts yalnız finans-grafikler.tsx kuralı (pano grafiği için). Bu kararların birçoğu kullanıcı kararıdır; değiştirmek kullanıcıya düşer. Kapsam notu: açık yüzeyler (zil paneli, '+ Yeni' menüsü, komut kutusu, çekmece, şeritler), Yönetici (admin) panosu, çok kampüslü kırılım ve muhasebe koyu teması görüntülerde yoktu; kod okumasıyla değerlendirildi.

## Ekranlar

- / — Genel Durum (owner (Kurucu), admin (Yönetici), teacher (Öğretmen), accounting (Muhasebe)) · 13 eylem · 2 alan · 6 liste · 16 bulgu
- /help — Yardım Merkezi (owner, admin, teacher, accounting, parent) · 13 eylem · 3 alan · 4 liste · 10 bulgu
- KABUK: Kenar çubuğu (sidebar) — 4 rol ağacı — Yok (kabuk bileşeni; marka satırı <p>, sayfa H1'ini PageContainer üretir) (owner, admin, teacher, accounting, parent) · 5 eylem · 2 alan · 1 liste · 12 bulgu
- KABUK: Üst çubuk (topbar) — Yok (kabuk bileşeni; '/ Genel Durum' yalnız dekoratif etiket) (owner, admin, teacher, accounting, parent) · 6 eylem · 1 alan · 1 liste · 9 bulgu
- KABUK: Bildirim zili paneli — Yok (menü paneli; başlık 'Bildirimler' etiketi) (owner, admin, teacher, accounting, parent) · 2 eylem · 0 alan · 1 liste · 5 bulgu
- KABUK: '+ Yeni' hızlı eylem menüsü — Yok (menü; tetik etiketi 'Yeni') (owner, admin, teacher, accounting) · 9 eylem · 0 alan · 1 liste · 4 bulgu
- KABUK: Komut kutusu (Ctrl+K) — Yok (Dialog; sr-only başlık 'Hızlı arama') (owner, admin, teacher, accounting, parent) · 3 eylem · 1 alan · 1 liste · 4 bulgu
- KABUK: Platform duyuru şeridi — Yok (şerit) (owner, admin, teacher, accounting, parent) · 2 eylem · 0 alan · 1 liste · 3 bulgu
- KABUK: Destek oturumu şeridi — Yok (şerit) (owner (platform desteği sanal üyeliği)) · 3 eylem · 0 alan · 0 liste · 2 bulgu
- KABUK: Deneme / abonelik şeritleri (TrialBanner + pano abonelik şeridi) — Yok (şerit / kart) (owner, admin) · 1 eylem · 0 alan · 0 liste · 2 bulgu
- KABUK: Veli mobil alt gezinme — Yok (nav; aria-label 'Alt gezinme') (parent) · 2 eylem · 0 alan · 0 liste · 3 bulgu
- KABUK: Mobil menü çekmecesi (sol Sheet) — Yok (Dialog başlığı 'Ana menü') (owner, admin, teacher, accounting, parent) · 2 eylem · 0 alan · 0 liste · 2 bulgu
- KABUK: İskelet (AppShell) ve rota koruyucuları — Yok (iskelet; <main id='icerik'> içeriğe atlama hedefi) (owner, admin, teacher, accounting, parent) · 2 eylem · 0 alan · 0 liste · 5 bulgu
- * — Sayfa bulunamadı (sr-only <h1>; görünen başlık <p>) (herkes (oturumlu ya da oturumsuz)) · 2 eylem · 0 alan · 0 liste · 5 bulgu

### / — Genel Durum

**Roller:** owner (Kurucu), admin (Yönetici), teacher (Öğretmen), accounting (Muhasebe) · **Amaç:** Kurucu, yönetici, öğretmen ve muhasebecinin güne başladığı özet ekran: dikkat gerektiren işler, bugünkü yoklama, aidat/finans durumu ve son duyurular. Her rol yalnız kendi blok setini görür; veli bu ekrana girmez (RequireStaff onu /portal/parent'a yönlendirir).

**Dosyalar:** `apps/web/src/routes/dashboard.tsx`, `apps/web/src/features/dashboard/api.ts`, `apps/web/src/features/dashboard/messages.ts`, `apps/web/src/features/dashboard/components/rol-banner.tsx`, `apps/web/src/features/dashboard/components/dikkat-gerektirenler.tsx`, `apps/web/src/features/dashboard/components/yoklama-eylem-karti.tsx`, `apps/web/src/features/dashboard/components/kura-durumu-seridi.tsx`, `apps/web/src/features/dashboard/components/kura-hazirlik-checklist.tsx`, `apps/web/src/features/dashboard/components/gorevler-checklist.tsx`, `apps/web/src/features/dashboard/components/gunun-akisi.tsx`, `apps/web/src/features/dashboard/components/servis-seridi.tsx`, `apps/web/src/features/dashboard/components/finans-bloklari.tsx`, `apps/web/src/features/dashboard/components/muhasebeci-bloklari.tsx`, `apps/web/src/features/dashboard/components/kampus-kirilimi.tsx`, `apps/web/src/components/layout/page-container.tsx`, `apps/web/src/components/ui/stat.tsx`, `apps/web/src/features/notifications/api.ts`, `apps/web/src/routes/guards.tsx`, `apps/web/src/routes/router.tsx`

**Başlık şeridi:** açıklama var — "Bugünün özeti: dikkat gerektiren işler, yoklama ve aidat durumu. (Tüm roller için aynı cümle.)"; eylemler: —

**Gezinme:** sekmeler — (yok); alt gezinme: Yok. Sayfa içi Link kart/satırları: /attendance, /leave, /attendance/alerts, /fees, /settings/kayit/kvkk, /documents?durum=eksik, /children, /classes, /staff, /lottery/draw, /fees/receipts, /announcements.

**Bölümler (sırayla):**

1. Sayfa başlığı (PageContainer): H1 'Genel Durum' + rol-bağımsız açıklama; eylem yuvası boş
2. [Tüm roller] Rol afişi (RolBanner): Kurucu mor gradyan + taç, Yönetici turuncu + kalkan, Öğretmen yeşil %10 + mezuniyet şapkası, Muhasebe mavi + cüzdan; 'Hoş geldiniz, {ad}.' (H2) + tek cümlelik rol açıklaması
3. [Kurucu·Yönetici·Öğretmen] Dikkat Gerektirenler kartı: sayaç satırları (satırın tamamı Link + sarı sayaç rozeti). Kurucu/Yönetici en çok 6 satır (Bekleyen mazeretler, Bekleyen izin talepleri, Bekleyen devamsızlık uyarıları, Geciken faturalar, Eksik/bayat rıza kayıtları, Eksik evrakı olan çocuk) + 'Eğitim yılını devredin · Bekliyor' hatırlatması; Öğretmen 3 satır (mazeret, uyarı, eksik evrak). Sayaç 0 olan satır gizli; hiç satır yoksa kart çizilmez
4. [Öğretmen] 'Yoklama al' eylem kartı: açıklama + büyük 'N / M işaretlendi' + 'Yoklamaya Git'
5. [Kurucu·Yönetici] Abonelik şeridi (Card): past_due ya da bitişe ≤7 gün → ödeme/yenileme cümlesi (+ yalnız Kurucu'ya 'Aboneliği Görüntüle')
6. [Kurucu·Yönetici] 'Raporu yazılmamış sınıf: N' uyarı kartı + 'Rapor Yaz' (N > 0)
7. [Kurucu·Yönetici·Muhasebe, fees özelliği açıksa] Aidat çifti: Geciken Fatura (N>0 ise Link + 'Faturaları görüntülemek için tıkla') · Bu Ay Tahsilat
8. [Öğretmen] H2 'Sınıflarım Bugün' (yalnız aşağıdaki çip + Stat bloğunu başlıklar)
9. [Kurucu·Yönetici·Öğretmen] Bugünkü yoklama çipleri (Badge success/danger/warning/info): Geldi / Gelmedi / Geç geldi / İzinli — başlıksız, tıklanamaz
10. [Kurucu·Yönetici·Öğretmen] 3'lü Stat: Aktif Öğrenci · Sınıf · (Kurucu/Yönetici: Personel \| Öğretmen: Bugünkü Rapor); yalnız Kurucu'da kartlar Link
11. [Kurucu·Yönetici, çok kampüslü + 'Tüm kampüsler'] Kampüs Bazlı Durum: VeriTablosu (mobilde VeriKarti)
12. [Kurucu] Kura Durumu kartı (kura satırı varsa): dönem + durum rozeti + gün/tören geri sayımı + 'Kuraya Git' + 'Son başvuruları göster' (details)
13. [Kurucu] Gelir-Gider (Son 12 Ay) mini çubuk grafiği + Gelir/Gider göstergesi
14. [Yönetici] Bugünkü Görevler (yerel onay kutuları) · Günün Akışı (sabit 7 dilim + ŞİMDİ rozeti) · Kura Hazırlığı (5 madde, salt okunur) · Servis Güzergahları (çipler / boş durum)
15. [Muhasebe] Tahsilat Özeti (Son 12 Ay): 4 Stat (Toplam Gelir, Toplam Gider, Net, Tahsilat Oranı) · Gider Kategori Kırılımı (yatay çubuklar) · Hızlı Bağlantılar (Aidatlar, Gelir-Gider, Hatırlatmalar) · Bekleyen Dekontlar
16. [Tüm roller] Son Duyurular kartı: ilk 5 başlık + tarih; 'Tümünü Gör'

**Eylemler:**

- **Dikkat Gerektirenler satırı (ör. 'Bekleyen mazeretler')** (link; Dikkat Gerektirenler kartı): Mazeret → /attendance; izin → /leave; uyarı → /attendance/alerts (öğretmende /attendance); geciken fatura → /fees; rıza → /settings/kayit/kvkk; eksik evrak → /documents?durum=eksik; 'Eğitim yılını devredin' → /settings/okul/egitim-yili — koşul: Kurucu/Yönetici/Öğretmen; sayaç > 0 (yıl devri satırı: org.settings + ayar yılı bayat)
- **Yoklamaya Git** (primary; 'Yoklama al' kartı (lg boy)): /attendance'a gider — koşul: Yalnız Öğretmen
- **Rapor Yaz** (secondary; Raporu yazılmamış sınıf kartı, sağ): /reports/new'e gider — koşul: Kurucu/Yönetici; raporsuz sınıf > 0
- **Geciken Fatura kartı (tıklanır Stat)** (link; Aidat kart çifti, sol): /fees'e gider; ipucu 'Faturaları görüntülemek için tıkla' — koşul: fees.manage (Kurucu/Yönetici/Muhasebe) + fees özelliği açık + geciken > 0
- **Aktif Öğrenci / Sınıf / Personel kartları** (link; 3'lü Stat ızgarası): /children, /classes, /staff — koşul: Yalnız Kurucu (Yönetici'de aynı kartlar tıklanamaz); tıklanabilirlik göstergesi yok
- **Aboneliği Görüntüle** (secondary; Abonelik şeridi): /settings/abonelik/plan — koşul: Yalnız Kurucu; abonelik past_due ya da bitişe ≤7 gün
- **Kuraya Git** (secondary; Kura Durumu kartı): /lottery/draw (kura onaylıysa /lottery/results) — koşul: Kurucu; dönemde kura satırı var
- **Son başvuruları göster / gizle** (link; Kura Durumu kartı (details/summary)): Yerel açılır liste: son başvurular + durum rozeti — koşul: Kurucu; başvuru verisi gelmişse
- **Bugünkü Görevler onay kutusu** (onay kutusu; Bugünkü Görevler kartı): Maddeyi 'bugün gözden geçirdim' diye işaretler (üstü çizilir); yalnız bu tarayıcıda saklanır — koşul: Yönetici; en az bir madde varken
- **Kuyruğu görüntüle** (secondary; Bekleyen Dekontlar kartı): /fees/receipts — koşul: Muhasebe; bekleyen dekont > 0
- **Hızlı Bağlantılar: Aidatlar / Gelir-Gider / Hatırlatmalar** (link; Hızlı Bağlantılar kartı): /fees, /finance/analytics, /reminders/manual — koşul: Muhasebe
- **Tümünü Gör** (ghost; Son Duyurular kartı alt): /announcements — koşul: Tüm roller, duyuru ≥ 1 — Muhasebe'de rota RequireNotAccounting olduğundan sessizce '/'e döner
- **Tekrar dene** (primary; Ekran hata durumu): Duyuru + istatistik (+ kampüs kırılımı) sorgularını yeniden çeker — koşul: Bu sorgulardan biri hata verdiğinde

**Veri giriş alanları:**

- Bugünkü Görevler (Yönetici) › **Görev onay kutusu (mazeret / izin / uyarı / geciken fatura / rıza / raporsuz sınıf)** (checkbox): Yok — Durum yalnız bu tarayıcıda (localStorage anahtarı anaokulu.gorevler.<org>.<gün>) tutulur, sunucuya yazılmaz; sayaç sıfırlanmaz; cihazlar/yöneticiler arasında paylaşılmaz; İstanbul gün değişince sıfırlanır.
- Kura Durumu (Kurucu) › **Son başvuruları göster/gizle** (özel): Yok — details/summary yerel açılır; veri önceden yüklü, ek sorgu yok.

**Listeler:**

- **Dikkat Gerektirenler satırları** — sütunlar: Etiket, Sayaç rozeti (warning); süzgeçler: —; sıralama: Sabit katalog sırası; 0 olan satır gizli, hiç satır yoksa kartın tamamı gizli; sayfalama: Yok; kart dönüşümü: Zaten satır-kart; mobilde aynı; satır eylemleri: Satırın tamamı Link (ilgili ekran)
- **Son Duyurular** — sütunlar: Başlık, Yayın tarihi (gg.aa.yyyy); süzgeçler: Rol süzgeci (veli 'staff' hedefini görmez; panoda ilgisiz); sıralama: Sunucu sırası (yayın tarihi, yeni → eski); ilk 5; sayfalama: Yok (ilk 5 + Tümünü Gör); kart dönüşümü: Yok; liste; satır eylemleri: —
- **Kampüs Bazlı Durum** — sütunlar: Kampüs, Aktif Öğrenci, Sınıf, Bugün Geldi, Bugün Gelmedi, Geciken Fatura, Bu Ay Tahsilat; süzgeçler: Yok (yalnız çok kampüslü okulda ve 'Tüm kampüsler' seçiliyken görünür); Muhasebe'de öğrenci sütunları gizli; sıralama: Kampüs adı alfabetik (useLocations sırası); sayfalama: Yok; kart dönüşümü: 768 px altında VeriKarti (kampüs rozeti başlıklı kart); satır eylemleri: —
- **Servis Güzergahları (Yönetici)** — sütunlar: Güzergah adı, N öğrenci; süzgeçler: Aktif kampüs; sıralama: Sunucu sırası; sayfalama: Yok; kart dönüşümü: Çip ızgarası (flex-wrap); satır eylemleri: —
- **Gider Kategori Kırılımı (Muhasebe)** — sütunlar: Kategori, Tutar, Oransal yatay çubuk; süzgeçler: Son 12 ay; aktif kampüs; sıralama: Sunucu sırası (tutara göre azalan beklenir); 0 tutarlı kategori gizli; sayfalama: Yok; kart dönüşümü: Yok; liste; satır eylemleri: —
- **Kura son başvurular (Kurucu)** — sütunlar: Çocuk adı, Başvuru durum rozeti; süzgeçler: Dönem (cari eğitim yılından türer), Aktif kampüs; sıralama: Sunucu sırası; sayfalama: Yok; kart dönüşümü: Yok; satır eylemleri: —

**Dört durum:** yükleniyor — Duyuru, istatistik (ve çok kampüslüde kampüs kırılımı) sorgularından biri bekliyorsa PageContainer başlığı + DashboardIskeleti (afiş, kart, 2'li kart, çip şeridi, 3'lü kart iskeleti; rol bağımsız). İkincil sorgular (bekleyen sayaçlar, abonelik, özellik, kura, finans, servis) iskelet beklemez; veri gelene dek blok yoktur ve geldiğinde içeriği aşağı iter.; boş — Duyuru yoksa 'Henüz duyuru yok / Yeni duyurular burada görünecek.' EmptyState. Dikkat Gerektirenler ve Görevler 'iş yok' iken kart HİÇ çizilmez (olumlu boş durum yok). Gelir-Gider tüm aylar 0 ise 'Son 12 ayda gelir ya da gider kaydı yok.'; servis rotası yoksa 'Henüz servis güzergahı yok'; kategori kırılımı boşsa 'Henüz gider kaydı yok'; dekont 'Bekleyen dekont yok.'; kura yoksa blok gizli.; hata — Ekran hatası: 'Genel Durum yüklenemedi / Bağlantınızı kontrol edip tekrar deneyin.' + 'Tekrar dene' — duyuru, istatistik ya da kampüs kırılımı sorgusundan biri hata verirse TÜM pano bu ekrana düşer. İkincil sorgular hata verirse blok sessizce kaybolur; yalnız Bekleyen Dekontlar kendi 'Dekont sayısı yüklenemedi.' durumunu taşır.; yetkisiz — Yok (tasarım gereği: pano org'daki her role açık, içerik role göre daralır). Veli: RequireStaff → /portal/parent. Rol çözülmeden afiş/bloklar çizilmez.

**Bulgular:**

- [yüksek · bilgi-mimarisi] Yönetici panosundaki 'Günün Akışı' kartı okulun gerçek programını göstermiyor: Karşılama 08:00-09:00, Kahvaltı 09:00-09:30, Etkinlik, Öğle Yemeği, Uyku/Dinlenme, İkindi Kahvaltısı, Veli Teslimi saatleri koda sabit yazılı (kodda 'ders/gün programı tablosu yok' notu var) ve 'ŞİMDİ' rozeti gerçek saate göre bu uydurma dilimlerden birini işaretliyor. Her okulda aynı program görünür; farklı saatleri olan okulda yanlış operasyon bilgisi verir ve ürüne güveni zedeler. — kanıt: apps/web/src/features/dashboard/messages.ts · DASHBOARD_METIN.yonetici.akis.dilimler; apps/web/src/features/dashboard/components/gunun-akisi.tsx · GununAkisi — öneri: Kartı gerçek veriye bağla (bugünün Takvim etkinlikleri, servis sefer saatleri, ilaç saatleri) ya da Ayarlar → İşleyiş'e okul başına düzenlenebilir 'gün planı' ekle; ikisi de yoksa kartı kaldır. Sabit örnek saatler gerçek veri gibi sunulmamalı.
- [orta · bilgi-mimarisi] Aynı sayaçlar panoda birden çok kez okunuyor: Kurucu'da 'Geciken faturalar 12' hem Dikkat Gerektirenler satırında hem 'Geciken Fatura 12' kartında; Yönetici'de ayrıca 'Raporu yazılmamış sınıf' kartı ve 'Bugünkü Görevler' kartı (mazeret, izin, uyarı, fatura, rıza, raporsuz sınıf) aynı sayıları yeniden listeliyor. Ekran uzuyor, kullanıcı hangisinin 'asıl' liste olduğunu bilemiyor; Görevler 'eksik evrak' satırını taşımıyor, Dikkat taşıyor (kapsam çelişkisi). — kanıt: tarama-acik/yonetici/index-1280.jpeg (Geciken faturalar / Geciken Fatura iki kez); apps/web/src/routes/dashboard.tsx; apps/web/src/features/dashboard/components/gorevler-checklist.tsx; apps/web/src/features/dashboard/components/dikkat-gerektirenler.tsx — öneri: Tek 'Bugün yapılacaklar' listesi: önem sırasıyla (gecikmiş ödeme/abonelik → onay bekleyenler → eksikler), her satırda ikon + sayı + tek eylem. Raporsuz sınıf uyarısı ve aidat kartı bu listeye katılsın; onay kutusu gerekiyorsa sunucuda kullanıcıya bağlı tutulsun.
- [orta · performans-algisi] Yükleme ve hata tek kapıdan geçiyor: duyuru sorgusu (ikincil bilgi) beklerken ya da hata verirken tüm pano iskelete / 'Genel Durum yüklenemedi' ekranına düşüyor, istatistikler gelmiş olsa bile. Buna karşılık asıl önemli ikincil bloklar (bekleyen sayaçlar, abonelik, kura, finans, servis) sessiz: veri gelene kadar hiç yok, gelince sayfanın üst kısmına eklenip içeriği aşağı itiyor; hata verirse blok kaybolduğu için 'sorun yok' ile 'yüklenemedi' ayırt edilemiyor. — kanıt: apps/web/src/routes/dashboard.tsx · isPending/isError (announcementsQuery dahil); apps/web/src/features/dashboard/components/dikkat-gerektirenler.tsx · veri yoksa null — öneri: Blok başına iskelet + blok başına hata/Tekrar dene; duyurular ve diğer ikincil bloklar kendi içinde yüklensin, pano ilk anda istatistiklerle açılsın. Dikkat Gerektirenler için olumlu boş durum ('Bekleyen iş yok') ve hata durumu ('Sayaçlar alınamadı') ekle.
- [orta · islev] Muhasebe panosundaki 'Son Duyurular' kartının 'Tümünü Gör' bağlantısı /announcements'a gidiyor; bu rota RequireNotAccounting bloğunda olduğundan muhasebeci sessizce '/'e geri atılıyor (tıklayınca hiçbir şey olmamış gibi görünür). Muhasebe menüsünde Duyurular da yok. — kanıt: apps/web/src/routes/dashboard.tsx · duyuruBolumu (CardFooter Link); apps/web/src/routes/router.tsx · /announcements (RequireNotAccounting); tarama-acik/muhasebe/index-1280.jpeg — öneri: Muhasebe rolünde 'Tümünü Gör'ü gizle (ya da duyuru okuma sayfasını muhasebeye aç). Yasak rotaya yönlenen bağlantı üretilmesini bir bekçi testiyle engelle.
- [orta · gorsel] Muhasebe panosunda 4 sütunlu Tahsilat Özeti'nde negatif Net değeri '-' işaretini ayrı satıra kırıyor ('-' üstte, '₺163.776,00' altta); aynı satırdaki Tahsilat Oranı '%77.78' nokta ondalık gösteriyor, para birimleri virgüllü ('₺195.200,00'). Sayı biçimi tek ekranda iki ayrı yerel kurala uyuyor. — kanıt: tarama-acik/muhasebe/index-1280.jpeg; apps/web/src/features/dashboard/components/finans-bloklari.tsx · TahsilatOzeti (Stat değeri %${tahsilat_orani}, formatTutar(net)) — öneri: Tutar ve işareti kırılmaz yap (whitespace-nowrap + gerçek eksi işareti U+2212, gerekirse değer boyutu küçülsün); oranı tr-TR biçimiyle ('%77,8') göster.
- [orta · gorsel] Kurucu'nun Gelir-Gider mini grafiğinde ay etiketi, değer ve eksen yok; ay/tutar bilgisi yalnız fare üstü 'title' ipucunda (dokunmatikte ve klavyede yok). Verisi birkaç ayda olan okulda 12 aylık ızgaranın çoğu boş kalıyor, beş çubuk sağ kenara yığılıyor ve kartın büyük kısmı boş. Gelir koyu yeşil (#1E4620, neredeyse siyah), gider kırmızı; ayrım yalnız renkte ve göstergede. — kanıt: tarama-acik/yonetici/index-1280.jpeg (Gelir-Gider kartı); apps/web/src/features/dashboard/components/finans-bloklari.tsx · GelirGiderMiniGrafik — öneri: Ay kısaltması + üstte toplam gelir/gider/net özeti olan gerçek bir çubuk grafik (veri azsa yalnız dolu aylar); gelir marka yeşili, gider nötr/amber; erişilebilir tablo alternatifi (aria-label + 'tablo olarak gör').
- [orta · ux] Bugünkü yoklama özeti 'Geldi: 20 · Gelmedi: 2 · Geç geldi: 2 · İzinli: 3' küçük, başlıksız ve tıklanamayan çipler: hangi çocukların gelmediğini görmek için başka ekrana gitmek gerekiyor. 'Bugün' başlığı sözlükte tanımlı ama hiç çizilmiyor (yalnız Öğretmen'de 'Sınıflarım Bugün' var). Yöneticinin güne başlarken en çok sorduğu soru 'kim gelmedi?'. — kanıt: apps/web/src/routes/dashboard.tsx · yoklama Badge çipleri; apps/web/src/features/dashboard/messages.ts · DASHBOARD_METIN.bugun.baslik (kullanılmıyor) — öneri: Çipleri 'Bugünkü yoklama' başlıklı tek bölüme al; 'Gelmedi: 2'ye dokununca isim + sınıf + mazeret var/yok listesi (çekmece) ve 'Veliyi ara / Mesaj yaz' eylemi.
- [orta · ux] Kurucu'da Aktif Öğrenci / Sınıf / Personel kartları Link'e sarılı ama hiçbir tıklanabilirlik ipucu yok (ok, hover yükselmesi yok); Yönetici'de aynı kartlar tıklanamaz. Tıklanabilirlik yalnız 'Geciken Fatura' kartında 'Faturaları görüntülemek için tıkla' notuyla belirtiliyor. Aynı görünümde iki davranış. — kanıt: apps/web/src/routes/dashboard.tsx · role === 'owner' ? <Link><Stat/></Link> : <Stat/>; apps/web/src/components/ui/card.tsx · interactive — öneri: Tıklanabilir Stat'a Card interactive varyantı + sağ üstte ok ikonu; kural tüm roller için aynı olsun (yetkisi olan her rol tıklayabilsin).
- [orta · ux] Öğretmen panosunda günün iki ana işinden yalnız yoklamanın eylemi var: 'Bugünkü Rapor 0' yalnız bir sayı, 'Rapor Yaz' eylemi yok. Yoklama '7 / 7 işaretlendi' tamamlandığında bile büyük birincil 'Yoklamaya Git' düğmesi duruyor. 'Sınıflarım Bugün' başlığı yoklama kartının altında kalıp yalnız çip ve Stat'ları başlıklıyor; öğretmenin kendi sınıflarının listesi/durumu yok ('Sınıf: 1'). — kanıt: tarama-acik/ogretmen/index-1280.jpeg; apps/web/src/features/dashboard/components/yoklama-eylem-karti.tsx; apps/web/src/routes/dashboard.tsx · isTeacher blokları — öneri: 'Bugünkü işlerim' adım listesi: Yoklama ✓ 7/7 → Günlük rapor 0/1 [Rapor yaz] → Okunmamış mesaj → İlaç saati; tamamlanan adım ikincil görünüme düşsün; sınıf kartları (yoklama ilerlemesi + rapor durumu).
- [orta · ux] Salt okunur kontrol blokları düzeltici eylem sunmuyor: Kura Hazırlığı'nda 'Tören saati belirlenmedi', 'Bazı gruplara sınıf atanmamış' gibi eksik maddeler bağlantısız; Servis Güzergahları çipleri tıklanamaz. Kullanıcı eksiği görüp çözmek için yolu menüde kendisi arıyor. — kanıt: apps/web/src/features/dashboard/components/kura-hazirlik-checklist.tsx; apps/web/src/features/dashboard/components/servis-seridi.tsx — öneri: Her tamamlanmamış madde ilgili ekrana derin bağlantı olsun (ör. 'Tören saati belirle →' /lottery/draw); güzergah çipleri /transport'a gitsin.
- [orta · gorsel] Mobilde (375 px) iki aidat kartı ve üç Stat tam genişlikte tek sütuna diziliyor: Kurucu panosu 2129 px, Muhasebe 2416 px uzunluğunda; sayısal özetler (27 / 4 / 3) üç ekran yüksekliği kaplıyor. Kartların hepsi aynı Card kalıbında olduğundan ritim monoton, öncelik hissi yok. Koyu temada kart/zemin ayrımı 1.12:1, kenarlık 1.11:1: kartlar zeminle kaynaşıyor. — kanıt: tarama-acik/yonetici/index-375.jpeg; tarama-acik/muhasebe/index-375.jpeg; tarama-koyu/yonetici/index-1280.jpeg; apps/web/src/components/ui/stat.tsx — öneri: KPI'ları mobilde 2 sütun (ya da yatay kaydırmalı şerit) yap; en önemli 1-2 sayı büyük, diğerleri ikincil; koyu temada kart yüzeyini bir kademe aç ya da kenarlık kontrastını artır.
- [orta · bilgi-mimarisi] Zil menüsü ile panodaki 'Dikkat Gerektirenler' farklı kümeleri sayıyor: zilde Bekleyen dekontlar, Yeni ön kayıt başvuruları, Destek yanıtı geldi, Platform desteği düzenleme izni var; panoda yok (Kurucu/Yönetici dekont ve ön kayıt sayısını panoda göremez). Panoda 'Eğitim yılını devredin' var, zilde yok. İki liste kodda elle senkron tutulan ayrı kopyalar (yorumla belgeli). — kanıt: apps/web/src/features/dashboard/components/dikkat-gerektirenler.tsx · KURUCU_SATIRLARI; apps/web/src/components/layout/notification-bell.tsx · satirTanimlariniOlustur — öneri: Tek kaynak (rol → sayaç satırları, etiket, hedef, önem) tanımla; zil ve pano aynı tanımı tüketsin; pano satırları zilin üst kümesi olsun.
- [düşük · metin] Sayfa açıklaması her rol için aynı: 'Bugünün özeti: dikkat gerektiren işler, yoklama ve aidat durumu.' — Öğretmen aidat görmüyor, Muhasebe yoklama görmüyor. Aidat kartının ipucu 'Faturaları görüntülemek için tıkla' hem 'sen' hitabında hem dokunmatik cihazda yanlış fiil. Afiş cümleleri ('Okulunuzun genel görünümü ve son gelişmeler burada.') bilgi taşımıyor. — kanıt: apps/web/src/features/dashboard/messages.ts · DASHBOARD_METIN.aciklama, aidat.gecikenIncele, banner.aciklama — öneri: Açıklamayı role göre üret ya da kaldır; ipucunu 'Faturaları incele' gibi hitapsız ve cihazdan bağımsız yaz; afiş cümlesi yerine gerçek bağlam (tarih, günün tek önemli sayısı).
- [düşük · gorsel] Rol afişi sayfanın ilk ~100 piksel yüksekliğini bilgisiz bir selamlamaya harcıyor ve selamlama H2 olarak başlık dolaşımına giriyor. Kurucu afişi pastel mor-pembe-yeşil gradyan (diğer roller düz renk) ve kenar çubuğunun doygun yeşiliyle çatışıyor; rol rengi başka hiçbir yerde kullanılmıyor. — kanıt: tarama-acik/yonetici/index-1280.jpeg; apps/web/src/features/dashboard/components/rol-banner.tsx — öneri: Afişi, sayfa başlığının yanına sığan tek satır selamlama + tarih ('Pazartesi, 19 Ekim') ile değiştir; rol kimliği yalnız rol rozetinde kalsın.
- [düşük · tutarlilik] Başlık dili tutarsız: kart içi CardTitle (Dikkat Gerektirenler, Son Duyurular), kartsız sayfa-düzeyi h2 (Tahsilat Özeti, Sınıflarım Bugün), kart içi sentence-case h2 ('Yoklama al'), ikonlu + display-bold kart başlığı (yalnız Bekleyen Dekontlar). Muhasebe'de 'Hızlı Bağlantılar' kenar çubuğundaki ve '+ Yeni' menüsündeki aynı üç hedefi yineliyor. Ghost düğmeler ('Tümünü Gör') kart içeriğine göre 16 px içeride kalıyor. — kanıt: apps/web/src/features/dashboard/components/muhasebeci-bloklari.tsx; apps/web/src/features/dashboard/components/yoklama-eylem-karti.tsx; tarama-acik/yonetici/index-1280.jpeg (Tümünü Gör hizası) — öneri: Tek başlık kalıbı; Hızlı Bağlantılar'ı kaldır ya da bağlama duyarlı eyleme çevir ('12 geciken fatura → Hatırlat'); ghost bağlantıyı negatif margin ile içeriğe hizala.
- [düşük · performans-algisi] Yönetici için 'havuzdaki bekleyen başvuru' sorgusu (applicationPoolQuery) çalıştırılıyor fakat KuraHazirlikChecklist v2'de havuzSayisi'ni kullanmıyor (ölü prop): her pano açılışında gereksiz bir ağ isteği. — kanıt: apps/web/src/routes/dashboard.tsx · applicationPoolQuery; apps/web/src/features/dashboard/components/kura-hazirlik-checklist.tsx · havuzSayisi — öneri: Sorguyu ve prop'u kaldır.

**Yeniden düzenleme fırsatları:**

- Güne başlama şeridi: afiş + başlıksız çipler yerine tek satırlık başlık ('Pazartesi, 19 Ekim · Hoş geldiniz, Demo') ve altında 'Bugünkü yoklama' segmentli çubuğu (Geldi 20 · Gelmedi 2 · Geç 2 · İzinli 3 / 27); her segment isim listesi çekmecesini açar. PageHeader actions yuvasına 'Yoklama Al' konabilir.
- Tek 'Bugün yapılacaklar' kartı: Dikkat Gerektirenler + Bugünkü Görevler + Raporsuz sınıf + abonelik şeridini birleştirir; satırlar önem sırasında (danger: gecikmiş ödeme/abonelik; warning: onay bekleyenler), ikon + sayı + tek eylem; boşken olumlu durum ('Bugün bekleyen iş yok') gösterir. Badge 5-tone kuralı korunur.
- İlk görünür alan KPI şeridi: Aktif öğrenci, Bugün gelen oranı, Geciken fatura, Bu ay tahsilat — mevcut StatDelta ile 'geçen aya göre' farkı; masaüstünde 4 sütun, mobilde 2×2. Kartlara interactive varyant + ok ikonu.
- Gelir-Gider: ay etiketli çubuk grafik + üstte toplam gelir/gider/net; gelir marka yeşili, gider nötr/amber (kırmızı yalnız gecikme için); tablo alternatifi. Not: recharts yalnız finans-grafikler.tsx'te serbest — pano için ya saf SVG ya da bu kural genişletilmeli.
- Günün Akışı gerçek veriyle: bugünkü Takvim etkinlikleri + servis seferleri + ilaç saatleri tek zaman çizelgesi; ya da Ayarlar → İşleyiş'te okul günü planı. Mevcut sabit saatler kaldırılır.
- Öğretmen: 'Bugünkü işlerim' adım listesi (Yoklama ✓ → Günlük rapor [Rapor yaz] → Mesajlar → İlaç) + sınıf kartları; tamamlanan işler küçülür.
- Muhasebe: KPI şeridi (gelir, gider, net — tek satır, kırılmaz, doğru eksi işareti — ve tahsilat oranı) + 'Geciken faturalar' ilk 5 satır (veli, tutar, gecikme günü, 'Hatırlat' eylemi) + dekont satırı inline; Hızlı Bağlantılar ve duyuru kartı kalkar.
- Yeni/boş okul: tüm sayılar sıfırken 'Başlarken' kontrol listesi (sınıf ekle, öğrenci ekle/içe aktar, personel davet et, aidat planı); ilk hafta panonun yerini alır.
- Mobil: bölüm bazlı sekme/akordeon yerine öncelik sırası + 'Tümünü göster'; ilk ekranda en çok 3 blok.

**Görüntü notları:** Kurucu (tarama-*/yonetici klasörü): 1280'de sol doygun yeşil kenar çubuğu 256 px, içerik max-w-6xl; ilk ekranda afiş + Dikkat Gerektirenler, 'Geciken faturalar 12' iki kez görünüyor; yoklama çipleri başlıksız; Gelir-Gider çubukları sağ kenara yığılı; 375'te tek sütun 2129 px; koyu temada banner mor gradyan, '+ Yeni' nane yeşili, kart/zemin ayrımı çok düşük. Öğretmen 1280: kenar çubuğu alt kartında 'Öğretmen' rol rozeti (1.18:1) görünmez; 'Yoklama al' 7/7 tamamken büyük düğme duruyor. Muhasebe 1280: Net '- ₺163.776,00' iki satıra kırılıyor, '%77.78'; kenar çubuğu 8 öğe ile çoğunlukla boş yeşil alan; Bekleyen Dekontlar boş durumu yüksek. 768'de kalıcı kenar çubuğu yok (lg eşiği), hamburger + okul adı. Yönetici (admin) varyantı, çok kampüslü kırılım ve muhasebe koyu teması görüntülerde yok: kod okumasıyla değerlendirildi.

### /help — Yardım Merkezi

**Roller:** owner, admin, teacher, accounting, parent · **Amaç:** Kullanıcının 'bunu nasıl yaparım?' sorusuna ekran bazlı adım adım yol tarifi: hazır sık sorulanlar, rol bazlı konu kataloğu ve yapay zekâlı soru-yanıt (günlük hak); Kurucu/Yönetici için duyuru/veli mesajı/gözlem notu taslağı.

**Dosyalar:** `apps/web/src/routes/help.tsx`, `apps/web/src/features/help/api.ts`, `apps/web/src/features/help/messages.ts`, `apps/web/src/features/help/components/soru-sekmesi.tsx`, `apps/web/src/features/help/components/konular-sekmesi.tsx`, `apps/web/src/features/help/components/taslak-sekmesi.tsx`, `apps/web/src/features/help/components/yanit-karti.tsx`, `apps/web/src/features/help/components/yan-sutun.tsx`, `apps/web/src/features/assistant/api.ts`, `apps/web/src/features/assistant/messages.ts`, `apps/web/src/components/ui/sekme-cubugu.tsx`, `apps/web/src/components/ui/yol-tarifi.tsx`, `apps/web/src/components/ui/acilir-satir.tsx`, `apps/web/src/components/ui/ilerleme-cubugu.tsx`, `apps/web/src/components/ui/uyari-kutusu.tsx`, `supabase/functions/help-center/icerik/katalog.ts`

**Başlık şeridi:** açıklama var — "Uygulamada bir işi nasıl yapacağınızı sorun ya da konulara göz atın."; eylemler: —

**Gezinme:** sekmeler Soru sor · Konular · Yazı taslağı (yalnız Kurucu/Yönetici; paketinde 'ai' özelliği gerekir) (SekmeCubugu); alt gezinme: Yan sütun (xl ve üstünde sağda, altında sırayla): Bugünkü soru hakkınız · Kişisel bilgi yazmayın · Çözülmedi mi?. URL durumu: ?sekme=sor\|konular\|taslak, ?konu=<id>, ?ekran=<yol> (üst çubuk '?' düğmesi buraya gelir).

**Bölümler (sırayla):**

1. PageContainer başlığı: H1 'Yardım Merkezi' + açıklama
2. SekmeCubugu (tablist): Soru sor · Konular · Yazı taslağı (ikonlu hap sekmeler; aktif sekme dolu yeşil)
3. Soru sor › Soru kartı: etiket 'Ne yapmak istiyorsunuz?' + textarea (yer tutucu 'Örneğin: <ilk sık sorulan>') + ipucu 'Enter ile gönderin, Shift ve Enter ile yeni satıra geçin.' + 'Sor' düğmesi
4. Soru sor › Kilit/uyarı kutuları: hak doldu / yardım yoğun (warning UyariKutusu + 'Konulara göz at'), çok hızlı (kırmızı satır)
5. Soru sor › Sohbet akışı (aria-live): kullanıcı balonu (sage) + YanitKarti (özet, YolTarifi adım patikası, 'X ekranını aç' varışı, 'Yapay zekâ yanıtıdır, hata içerebilir.' / 'Hazır yanıt' notu, 'İşinize yaradı mı? Evet/Hayır')
6. Soru sor › Hata kutuları: sağlayıcıya ulaşılamıyor (Yeniden dene / Konulara göz at), genel hata (danger)
7. Soru sor › Sık sorulanlar kartı (Kurucu/Yönetici 6, Öğretmen/Muhasebe/Veli 5 soru; tıklayınca hazır yanıt, hak harcamaz)
8. Konular › 'Konularda ara' arama alanı + gruplu AcilirSatir listesi (Kurucu/Yönetici 43 konu / 8 grup, Okul Yönetimi 13; Öğretmen 19/5; Muhasebe 8/4; Veli 13/5); açık satırda özet + YolTarifi + 'X ekranını aç' + 'Bu konuda soru sor'
9. Yazı taslağı › H2 + açıklama, KVKK/geçmiş notu şeridi, kalan hak rozeti (ilk yanıttan sonra), karşılama + 3 çip (Duyuru taslağı, Veli mesajı önerisi, Gözlem notu düzeltme), balon listesi, textarea + 'Gönder'
10. Yan sütun › Bugünkü soru hakkınız kartı (N / limit + ilerleme çubuğu + 'Hak her gün yenilenir. Konuları okumak hak harcamaz.')
11. Yan sütun › 'Kişisel bilgi yazmayın' bilgi kutusu
12. Yan sütun › 'Çözülmedi mi?' kartı: role göre metin; Kurucu/Yönetici 'Destek talebi aç', Veli 'Mesajlar ekranını aç', Öğretmen/Muhasebe yalnız metin

**Eylemler:**

- **Sor** (primary; Soru kartı, sağ alt): Soruyu yardım EF'ine gönderir; yanıt akışa eklenir, hak düşer — koşul: Metin boş değil, kilit yok, istek sürmüyor
- **Sık sorulan satırı (ör. 'Yoklamayı nasıl alırım?')** (ghost; Sık sorulanlar kartı): Soru + hazır yanıt kartını akışa ekler (model çağrılmaz, hak harcanmaz) — koşul: Kilitli değilken ve katalogda sık sorulan varken
- **Konulara göz at** (secondary; Kilit ve sağlayıcı hata kutuları): Konular sekmesini açar — koşul: Hak doldu / yoğun / sağlayıcı hatası
- **Yeniden dene** (secondary; Sağlayıcı hata kutusu): Aynı mesaj dizisini yeniden gönderir — koşul: saglayici_hatasi sonrası
- **<Ekran adı> ekranını aç** (primary; Yanıt kartı / konu satırı varışı): İlgili ekrana gider — koşul: Yanıtta ekran varsa
- **Evet / Hayır** (ghost; Yanıt kartı alt satır): Yalnız yerel durum: Evet → 'Teşekkürler.'; Hayır → role göre destek metni; sunucuya kaydedilmez — koşul: Oy verilmemişken
- **Konu satırı (aç/kapa)** (menü öğesi; Konular sekmesi): AcilirSatir açılır; ?konu=<id> adres güncellenir; derin bağlantıda kaydırılır
- **Bu konuda soru sor** (secondary; Açık konu içinde): Soru sor sekmesine geçer, alana '<Konu> hakkında: ' yazar ve odaklanır
- **Destek talebi aç** (secondary; Çözülmedi mi? kartı): /settings/abonelik/destek — koşul: Kurucu/Yönetici
- **Mesajlar ekranını aç** (secondary; Çözülmedi mi? kartı): /portal/parent/mesajlar — koşul: Veli
- **Duyuru taslağı / Veli mesajı önerisi / Gözlem notu düzeltme** (secondary; Yazı taslağı karşılama kartı (çipler)): Textarea'ya hazır kalıp yazar, odaklanır (otomatik göndermez) — koşul: Yazı taslağı sekmesi, henüz mesaj yokken
- **Gönder** (primary; Yazı taslağı textarea altı, sağ): ai-assistant EF'ine son 10 mesajı gönderir — koşul: Metin dolu, hak kalmış
- **Tekrar dene** (primary; Katalog/özellik hata durumu): Sorguyu yeniler — koşul: Hata

**Veri giriş alanları:**

- Soru sor › **Ne yapmak istiyorsunuz?** (textarea, zorunlu): İstemcide yalnız boş/kilit kontrolü (Sor devre dışı). Sunucu: son soru ≤ 500 karakter, toplam ≤ 4000, ≤ 6 mesaj (gecersiz_girdi); hız sınırı (cok_hizli) ve günlük hak (hiz_siniri) — Enter gönderir, Shift+Enter yeni satır. Gönderince alan hemen boşalır; hata olursa metin geri gelmez. maxLength/karakter sayacı yok.
- Konular › **Konularda ara** (metin): Yok (istemci süzgeci: başlık + özet + ekran adı, Türkçe küçük harf) — type=search; eşleşme sayısı/vurgu yok.
- Yazı taslağı › **Mesajınızı yazın…** (textarea, zorunlu): İstemcide boş/kilit; sunucu kodları: gecersiz_girdi, abonelik_yok, ozellik_yok, icerik_engellendi, hiz_siniri, saglayici_hatasi — Enter gönderir; son 10 mesaj kırpılır; kimlik no/telefon/IBAN/e-posta sunucuda otomatik gizlenir, ad-soyad gizlenmez.

**Listeler:**

- **Sık sorulanlar** — sütunlar: Soru metni (buton satırı); süzgeçler: —; sıralama: Sunucu kataloğu sırası; sayfalama: Yok; kart dönüşümü: Aynı tek sütun liste; satır eylemleri: Tıkla → hazır yanıt kartı akışa eklenir
- **Konular** — sütunlar: Grup başlığı (h2), Konu başlığı (açılır satır, h3); süzgeçler: Konularda ara; sıralama: Katalog sırası (dosyadaki ilk görülme); sayfalama: Yok; kart dönüşümü: sm altında tek sütun, sm üstünde iki sütun grup ızgarası; satır eylemleri: Aç/kapa (?konu=), X ekranını aç, Bu konuda soru sor
- **Sohbet akışı (Soru sor)** — sütunlar: Soru balonu, Yanıt kartı; süzgeçler: —; sıralama: Kronolojik, yeni altta; sunucuya son 6 mesaj; sayfalama: Yok; sayfadan çıkınca silinir; kart dönüşümü: Yok; satır eylemleri: Evet/Hayır oyu (yerel)
- **Yazı taslağı sohbeti** — sütunlar: Kullanıcı balonu, Model balonu (düz metin); süzgeçler: —; sıralama: Kronolojik; son 10 mesaj gönderilir; sayfalama: Yok; kart dönüşümü: Yok; satır eylemleri: —

**Dört durum:** yükleniyor — Katalog sorgusu beklerken PageContainer (başlık + açıklama) + 3 blok iskelet (h-11, h-40, h-24). Yazı taslağı kendi özellik sorgusu için aynı iskeleti taşır; yanıt beklerken 'Yanıt hazırlanıyor' (Loader2 + role=status) ve düğmede loading.; boş — Konular araması boşsa 'Aramanıza uyan konu yok. Başka bir sözcük deneyin ya da sorunuzu Soru sor sekmesinde yazın.'; sık sorulan yoksa kart gizli; Yazı taslağı paket 'ai:false' ise 'Yapay Zekâ Asistanı paketinde yok' EmptyState.; hata — Katalog hatası: EmptyState 'Yardım konuları yüklenemedi' + 'Tekrar dene'. Soru hatası: sağlayıcı → danger kutusu 'Yapay zekâya şu an ulaşılamıyor' + 'Yeniden dene' / 'Konulara göz at'; çok hızlı → kırmızı satır; hak doldu/yoğun → warning kutusu + 'Konulara göz at'; diğer kodlar → danger kutusu (mapYardimError).; yetkisiz — organization/rol yoksa UnauthorizedState 'Bu sayfayı görme yetkiniz yok' (pratikte RequireOrg yüzünden ulaşılmaz). Yazı taslağı sekmesi yalnız assistant.use (Kurucu/Yönetici); diğer rollerde sekme hiç çizilmez ve ?sekme=taslak sessizce 'Soru sor'a düşer.

**Bulgular:**

- [orta · ux] Soru gönderilince textarea hemen boşalıyor; sunucu soruyu reddederse (500 karakter sınırı, gecersiz_girdi, yetkisiz, abonelik hatası) kullanıcı uzun metni yeniden yazmak zorunda kalıyor. Alanda maxLength ya da karakter sayacı yok; sınır ancak hatadan sonra öğreniliyor. — kanıt: apps/web/src/routes/help.tsx · gonder() (setTaslakMetni('') mutate'ten önce); apps/web/src/features/help/components/soru-sekmesi.tsx · Textarea; supabase/functions/help-center/mantik.ts · EN_FAZLA_SORU_KARAKTERI — öneri: maxLength=500 + 'N/500' sayacı; hata olursa soruyu alana geri koy (yalnız başarıda temizle).
- [orta · ux] Sık sorulana tıklayınca hazır yanıt, tıklanan listenin ÜSTÜNDE (soru kartı ile Sık sorulanlar kartı arasındaki akışta) beliriyor ve liste aşağı itiliyor; kaydırma/odak yönetimi yok. Mobilde yanıt ekran dışında kalıp 'hiçbir şey olmadı' izlenimi verebilir. — kanıt: apps/web/src/features/help/components/soru-sekmesi.tsx · akış <ol> SSS kartından önce — öneri: Yeni yanıta scrollIntoView + odak; ya da akışı sohbet düzeninde (yeni altta, giriş kutusu sabit) kur.
- [orta · islev] 'İşinize yaradı mı? Evet / Hayır' yalnız yerel state: sunucuya, depolamaya hiçbir şey yazılmıyor. 'Hayır'a basan kullanıcı geri bildiriminin iletildiğini sanır, ekip hangi yanıtların işe yaramadığını hiç öğrenemez. — kanıt: apps/web/src/features/help/components/yanit-karti.tsx · useState oy (dosya yorumu: ağ çağrısı/depolama YOK) — öneri: Anonim oyu (konu kimliği + rol) kaydet ve platform panelinde 'en çok Hayır alan konular' göster; kaydetmeyeceksek oy satırını kaldır.
- [orta · ux] Yazı taslağı sekmesindeyken yan sütundaki 'Bugünkü soru hakkınız 20 / 20' görünmeye devam ediyor, oysa taslak ayrı bir hakla (ilk yanıttan sonra çıkan 'Bugün kalan hakkınız: N' rozeti) çalışıyor; iki farklı kota aynı ekranda. Gizlilik uyarısı da iki kez (yan sütun + taslak şeridi) ve farklı sözcüklerle çıkıyor. — kanıt: apps/web/src/routes/help.tsx · YanSutun sekmeden bağımsız; apps/web/src/features/help/components/taslak-sekmesi.tsx · AI_METIN.kalanHak, kvkkUyari — öneri: Kotayı ve gizlilik ipucunu ilgili yazı alanının yanında/altında, sekmeye özel göster; yan sütun yalnız Çözülmedi mi? ve genel notlar kalsın.
- [orta · ux] Yazı taslağı çıktısında 'Kopyala', 'Duyuru olarak aç' ya da 'Mesaj olarak gönder' eylemi yok; kullanıcı üretilen metni elle seçip kopyalamak zorunda. Taslak üreten bir araç için çıktıyı kullanmaya götüren adım eksik (Hatırlatmalar ekranında kopyalama zaten var). — kanıt: apps/web/src/features/help/components/taslak-sekmesi.tsx · model balonu yalnız metin — öneri: Her model balonuna 'Kopyala' + bağlama göre 'Duyuru olarak aç' (/announcements/new'e metin taşı) eylemi.
- [orta · ux] 'Kişisel bilgi yazmayın' uyarısı yazı alanından uzak: masaüstünde sağ sütunun ortasında, mobilde formun ve SSS listesinin ~üç ekran altında. Kullanıcı öğrenci/veli adını yazmadan önce uyarıyı görmüyor (KVKK riski). — kanıt: tarama-acik/yonetici/help-375.jpeg; apps/web/src/features/help/components/yan-sutun.tsx · UyariKutusu — öneri: Tek satırlık uyarıyı doğrudan textarea'nın altına (ipucu satırına) koy; ayrıntılı metin yan sütunda kalabilir.
- [orta · erisilebilirlik] Aktif sekme (12 px, yeşil dolgu üstüne beyaz), kullanıcı balonu (15 px, sage üstüne beyaz) ve 'Sor' düğmesi beyaz-#12A150 çiftini kullanıyor: 3.37:1, AA 4.5:1'in altı. Pasif sekmeler de 12 px. Sekme etiketleri sayfanın ana gezinmesi için çok küçük. — kanıt: apps/web/src/components/ui/sekme-cubugu.tsx (bg-natural-sage + text-natural-surface-raised); apps/web/src/features/help/components/soru-sekmesi.tsx (balon); apps/web/src/components/ui/button.tsx (kontrast notu) — öneri: Aktif sekme ve balon için natural-accent (#047857, beyazla 5.48:1) ya da sekmeyi alt çizgili nötr stile çevir; sekme etiketini text-body yap.
- [düşük · gorsel] 375 px'te üçüncü sekme 'Yazı taslağı' sağ kenarda kırpılıyor; yatay kaydırılabildiğine dair tek ipucu kenar solması. 'Sık sorulanlar' satırları ghost düğme olduğundan başlığa göre 16 px içeride hizalanıyor. — kanıt: tarama-acik/yonetici/help-375.jpeg; tarama-acik/yonetici/help-1280.jpeg — öneri: Sekme çubuğunu mobilde eşit genişlikli üç sekmeye sığdır (yalnız ikon+kısa etiket) ya da 'Yazı taslağı'nı mobilde menüye al; ghost satırları negatif margin ile hizala.
- [düşük · ux] Öğretmen ve Muhasebe için 'Çözülmedi mi?' kartı yalnız metin ('okul yöneticinize başvurun'); eylem yok, yani çıkmaz. Veli için 'Mesajlar ekranını aç' var, Kurucu/Yönetici için 'Destek talebi aç' var. — kanıt: apps/web/src/features/help/components/yan-sutun.tsx · yoneticiMi / parent dalları — öneri: Öğretmen/Muhasebe için 'Yöneticiye bildir' (mesaj/izin talebi gibi mevcut bir kanala derin bağlantı) ekle.
- [düşük · bilgi-mimarisi] Kurucu/Yönetici konu kataloğu 43 konu: 'Okul Yönetimi' tek grupta 13 konu. Arama sonuç sayısı, eşleşme vurgusu ve 'popüler' sıralaması yok; iki sütunlu grup ızgarasında uzun liste tarama zorlaşıyor. — kanıt: supabase/functions/help-center/icerik/konular-yonetici.ts · grup alanları; apps/web/src/features/help/components/konular-sekmesi.tsx — öneri: Aramayı sayfanın en üstüne al, eşleşen terimi vurgula; 'Başlarken' ve 'Sık yapılan işler' grupları ekle; Okul Yönetimi'ni alt gruplara böl.

**Yeniden düzenleme fırsatları:**

- Arama öncelikli tek sayfa: üstte geniş arama (konular + sık sorulanlar, yazdıkça anlık); eşleşme yoksa ya da kullanıcı isterse 'Yapay zekâya sor' — kota yalnız o düğmenin yanında. Konular, ekran ikonlu kartlar ve 3 adımlık özetle gruplanır.
- Bağlamsal yardım çekmecesi: üst çubuktaki '?' düğmesi sayfadan çıkmak yerine sağdan açılan Sheet'te o ekranın konusunu gösterir; doldurulan form kaybolmaz. Mevcut Sheet bileşeniyle, yeni bileşen gerekmeden yapılır.
- Yanıt kartı: 'Kopyala', 'Ekranı yeni sekmede aç', yanıtın dayandığı konuya bağlantı; adımlar YolTarifi ile korunur (bu bileşen sistemin güçlü yanı).
- Yazı taslağını Yardım Merkezi sekmesi olmaktan çıkarıp kullanıldığı yere taşı: Duyuru formunda 'Yapay zekâ ile taslak hazırla' düğmesi; Yardım Merkezi yalnız 'Soru sor' ve 'Konular' kalır (sekme sayısı 2'ye iner, mobilde kırpılma biter).
- Geri bildirim kalıcı olsun: anonim 👍/👎 + isteğe bağlı not → platform panelinde eksik konu raporu.
- 'Başlarken' grubu: rolün ilk hafta yapacağı 5 iş (ilk yoklama, ilk duyuru, ilk aidat planı…) kontrol listesi olarak ve panoda yeni okul durumuna bağlı.

**Görüntü notları:** Yönetici (Kurucu) açık 1280: iki sütun (soru kartı + SSS \| hak, gizlilik, destek); aktif sekme dolu yeşil hap, pasifler 12 px yeşil metin; 'Sor' devre dışı iken soluk nane, beyaz yazı okunmuyor; alt yarı boş. 375: tek sütun, üçüncü sekme kırpık, gizlilik uyarısı üç ekran aşağıda. Koyu 1280/375: yapı bozulmuyor, aktif sekme ve '+ Yeni' nane yeşili; devre dışı 'Sor' koyu zeminde okunur. 768: sütunlar alt alta, kenar çubuğu yok. Öğretmen/Muhasebe/Veli yardım sayfası ve Konular / Yazı taslağı sekmeleri görüntülerde yok: kod okumasıyla değerlendirildi.

### KABUK: Kenar çubuğu (sidebar) — 4 rol ağacı — Yok (kabuk bileşeni; marka satırı <p>, sayfa H1'ini PageContainer üretir)

**Roller:** owner, admin, teacher, accounting, parent · **Amaç:** Her rolün kendi menü ağacıyla ekranlar arasında gezinme: marka/okul kimliği, rol bazlı bağlantılar, okunmamış/bekleyen rozetleri, kullanıcı kartı, tema anahtarı ve telif bloğu. lg (1024 px) üstünde kalıcı; altında Topbar'daki çekmecede.

**Dosyalar:** `apps/web/src/components/layout/sidebar.tsx`, `apps/web/src/components/layout/nav-items.ts`, `apps/web/src/components/layout/nav-aktiflik.ts`, `apps/web/src/components/layout/sidebar-badge.tsx`, `apps/web/src/components/layout/theme-toggle.tsx`, `apps/web/src/components/layout/messages.ts`, `apps/web/src/components/layout/app-shell.tsx`, `apps/web/src/components/brand/Logo.tsx`, `apps/web/src/lib/brand.ts`, `apps/web/src/hooks/use-sidebar.ts`, `apps/web/src/hooks/use-theme.ts`, `apps/web/src/hooks/use-okunmamis-rozet.ts`, `apps/web/src/components/ui/role-badge.tsx`, `apps/web/src/features/parent-portal/rotalar.ts`, `apps/web/src/styles/app.css`

**Başlık şeridi:** açıklama yok; eylemler: —

**Gezinme:** sekmeler — (yok); alt gezinme: Kenar çubuğunun kendisi birincil gezinme. lg altında Topbar'daki sol çekmecede aynı Sidebar; veli rolünde ayrıca mobil alt gezinme çubuğu. Masaüstünde Topbar menü düğmesiyle tamamen gizlenebilir (inert).

**Bölümler (sırayla):**

1. Marka başlığı: yuvarlak logo (okul logosu varsa o, yoksa ürün işareti) + 'İLK ADIM PORTAL' (büyük harf, tracking-widest) + 'Okul Yönetim Sistemi' (JetBrains Mono); tıklanamaz
2. Üst blok (kategorisiz): Kurucu/Yönetici → Genel Durum, Yardım Merkezi · Öğretmen → Genel Durum, Öğretmen Odası (rozet: okunmamış mesaj), Yardım Merkezi · Muhasebe → Genel Durum, Yardım Merkezi · Veli → düz 13 bağlantı
3. Kurucu/Yönetici kategorileri (7, hepsi varsayılan açık, 32 bağlantı): Öğrenci Takibi (9: Yoklama, Günlük Rapor, Öğrenciler, Veliler, Sınıflar, Sağlık, Evrak, Yoklama Geçmişi, Devamsızlık Uyarıları [rozet]) · İletişim (4: Mesajlar, Günlük Akış, Duyurular, Takvim) · Muhasebe (5: Aidatlar, Hatırlatmalar, Gelir-Gider, Aidat Planları, Dekont Onayları) · Personel & Servis (4: Personel, Öğretmen Odası, İzinler, Servis) · Kayıt (4: Başvurular, Kura, Ön Kayıt, Şube Dağıtımı) · Okul Yönetimi (1: Ayarlar) · Raporlar (3: Analitik, Öğretmen Özeti, Veli Özeti)
4. Öğretmen kategorileri (3, 19 bağlantı): Öğrenci Takibi (8: Yoklama, Günlük Rapor, Öğrenciler, Sınıflar, Sağlık, İlaç Takibi, Gelişim, Evrak) · İletişim (5: Mesajlar, Galeri, Günlük Akış, Duyurular, Takvim) · Personel & Servis (3: İzinler, Personel, Servis); İlaç/Gelişim/Mesajlar/Galeri/Günlük Akış /portal/teacher?sekme= bağlantılarıdır
5. Muhasebe kategorileri (2, 8 bağlantı): Muhasebe (5, Kurucu ile aynı) · Öğrenci Takibi (Öğrenciler)
6. Veli düz liste (13): Bugün, Günlük Akış [okunmamış bülten rozeti], Mesajlar, Duyurular, Devamsızlık & Mazeret, Ödemeler, Gelişim Raporları, Sağlık, Belgelerim, Onaylar, Servis, Galeri, Yardım Merkezi
7. Yalnız geliştirmede: 'Showcase (dev)' bağlantısı
8. Alt kart: avatar (tek baş harf) + ad + rol rozeti (Kurucu mor, Yönetici turuncu, Öğretmen yeşil, Muhasebe mavi, Veli pembe; destek oturumunda 'Platform Desteği' pili)
9. Tema anahtarı: 'Gündüz' / 'Gece' (mevcut durumu gösterir)
10. Telif bloğu: '<Okul adı> Müdürlüğü' / 'Okul Yönetim Sistemi' / '© 2026'

**Eylemler:**

- **Menü bağlantısı (32 / 19 / 8 / 13 adet)** (link; Üst blok + kategori listeleri): Rotaya gider; aria-current=page; aktiflik pathname + ?sekme eşleşmesiyle (nav-aktiflik.ts); çekmecede tıklayınca çekmece kapanır — koşul: Rol ağacı; Kurucu/Yönetici ağacında can(izin) süzgeci
- **Kategori başlığı (aç/kapa)** (ghost; Kategori başlık satırı (chevron)): Kategoriyi daraltır/genişletir; tercih localStorage'a (anaokulu_kapali_kategoriler) yazılır — koşul: Kurucu/Yönetici/Öğretmen/Muhasebe (Veli'de kategori yok)
- **Tema anahtarı (Gündüz/Gece)** (secondary; Alt kart): Açık ↔ koyu tema; localStorage anaokulu_tema; aria-pressed — koşul: Tüm roller
- **Rozetler** (ikon; Öğretmen Odası, Devamsızlık Uyarıları, Bugün (veli), Günlük Akış (veli)): Kırmızı yuvarlak sayaç (99+); 60 sn yoklama — koşul: İlgili sorgu > 0
- **Showcase (dev)** (link; Alt (yalnız geliştirme)): /dev/showcase — koşul: import.meta.env.DEV

**Veri giriş alanları:**

- Kenar çubuğu › **Kategori aç/kapa tercihi** (özel): Bozuk/erişilemeyen localStorage → hepsi açık — Cihaza özel; yalnız kategori kimliklerini tutar.
- Kenar çubuğu › **Tema anahtarı** (switch): Geçersiz kayıt → açık tema; kayıt yoksa sistem tercihi — 'Sistem' seçeneği yok; Ayarlar → Profilim'de de ayarlanır.

**Listeler:**

- **Menü bağlantı listesi** — sütunlar: —; süzgeçler: Rol ağacı seçimi (navAgaciSec), Kurucu/Yönetici ağacında can(izin) süzgeci; öğesi kalmayan kategori gizlenir; sıralama: Sabit katalog sırası (nav-items.ts); sayfalama: Yok (tümü tek kaydırılabilir blok); kart dönüşümü: lg altında aynı liste sol çekmecede (w-80); satır eylemleri: Kategori aç/kapa, Bağlantıya git

**Dört durum:** yükleniyor — Menü statik; rozetler sayı gelene kadar görünmez (iskelet yok). Rol çözülmemişken yönetici ağacının izinsiz öğeleri çizilir.; boş — Yönetici ağacında izinle tüm öğeleri düşen kategori gizlenir; rozet 0 ise çizilmez.; hata — Rozet sorguları hata verirse rozet sessizce görünmez; menü etkilenmez.; yetkisiz — Yetkisiz öğe menüde hiç gösterilmez (süzgeç); rota guard'ı ayrıca yönlendirir. Veli ağacı yalnız /portal/parent alt rotaları + /help.

**Bulgular:**

- [yüksek · bilgi-mimarisi] Kurucu/Yönetici menüsü 32 bağlantı, 7 kategori; hepsi varsayılan açık olduğundan sürekli kaydırma gerekiyor, aktif grup ayrışmıyor. 'Okul Yönetimi' tek öğeli (başlık + öğe iki satır harcıyor), 'Raporlar' en altta, sık kullanılanlar yok. Sıkça birlikte kullanılan sayfalar (Yoklama / Yoklama Geçmişi / Devamsızlık Uyarıları; Aidatlar / Aidat Planları / Dekont Onayları / Hatırlatmalar; Başvurular / Kura / Ön Kayıt) ayrı menü satırları. — kanıt: apps/web/src/components/layout/nav-items.ts · YONETICI_KATEGORILER; tarama-acik/yonetici/index-1280.jpeg — öneri: Kardeş sayfaları SayfaSeridi ile tek menü öğesinde topla (hedef ≈14 üst düzey bağlantı), varsayılan olarak yalnız aktif grubu aç, en üste son kullanılanlardan 'Sık kullanılanlar' koy.
- [yüksek · gorsel] Öğretmen rol rozeti kenar çubuğu alt kartında görünmüyor: 'Öğretmen' pili %10 yeşil zemin + #047857 metin, #0F8743 kenar çubuğu üstünde metin/zemin 1.18:1 (zemin/kenar çubuğu 1.01:1). Diğer roller opak -bg token kullandığı için okunuyor; yalnız öğretmen kendi rolünü okuyamıyor. — kanıt: tarama-acik/ogretmen/index-1280.jpeg (sol alt, yakın plan); apps/web/src/components/ui/role-badge.tsx · ROLE_CLASSES.teacher — öneri: Öğretmen için opak bir -bg çifti tanımla (ör. natural-accent-bg opak karşılığı + natural-accent metin) ya da pili kenar çubuğunda beyaz zeminli kullan; rol rozetleri için kenar çubuğu üstü kontrast testi ekle.
- [orta · erisilebilirlik] Aktif menü öğesinin zemini #586B4D, kenar çubuğu #0F8743 üstünde 1.26:1; ayrım yalnız ton farkına dayanıyor (WCAG 1.4.11 durum göstergesi için 3:1 bekler) ve yeşil üstünde çamurlu/kirli bir olive blok olarak görünüyor. Beyaz etiketi okunur (5.79:1) ama 'bu aktif' bilgisi renk körü kullanıcıda zayıf. — kanıt: apps/web/src/styles/app.css · --color-sidebar-item-active; tarama-acik/yonetici/index-1280.jpeg (Genel Durum satırı) — öneri: Aktif durumu şekille de ver: 3 px sol çubuk + açık/koyu zemin kademesi (ör. beyaz %14); olive tonu kaldır.
- [orta · gorsel] Ana gezinme 12 px / 600 (text-caption) ve satır yüksekliği ~33 px; kategori başlıkları büyük harf + aynı renk + aynı boyut olduğundan başlık/öğe hiyerarşisi zayıf. Hedef kullanıcı teknik değil; ana menü etiketleri yazı ölçeğinin en küçük kademesinde. — kanıt: apps/web/src/components/layout/sidebar.tsx · PORTAL_ITEM_BASE / KATEGORI_ITEM_BASE (text-caption); tarama-acik/metrics.json (pano başına ~78 öğe 12 px) — öneri: Menü etiketini text-body (15 px, 5 ölçek kuralı içinde kalır) yap; kategori başlığını ikincil renk/ince ayraçla ayır; kural: teknik-mimari §9.2 'caption = 12 px taban' menü için istisna ya da yeni token gerektirir.
- [orta · tutarlilik] İkonlar tekrarlanıyor ve rol arasında tutarsız: Users → Öğrenciler, Veliler, Veli Özeti, Bugün (veli); GraduationCap → Sınıflar, Öğretmen Odası, Öğretmen Özeti; NotebookPen → Günlük Rapor ve Günlük Akış; BarChart3 → Gelir-Gider ve Analitik; 'Sağlık' öğretmen/yönetici ağacında HeartPulse, veli ağacında Pill. İkon ayrışmadığı için taramayla bulma işe yaramıyor. — kanıt: apps/web/src/components/layout/nav-items.ts · SAGLIK / SAGLIK_VELI, OGRENCILER / VELILER, GUNLUK_RAPOR / GUNLUK_AKIS_* — öneri: Her bağlantıya tekil ikon; aynı kavram (Sağlık) tüm rollerde aynı ikon.
- [orta · bilgi-mimarisi] Adlandırma/yerleşim karışık: 'Günlük Rapor' (çocuk başına) ile 'Günlük Akış' (sınıf bülteni) iki yakın ad, hem menüde hem '+ Yeni'de yan yana. Yönetici ağacındaki 'Günlük Akış' bağlantısı aslında Öğretmen Odası'nın sekmesine (/portal/teacher?sekme=gunluk-akis) gidiyor. 'Öğretmen Odası' Yönetici'de 'Personel & Servis' altında, Öğretmen'de üst blokta. 'Veli Özeti' ile 'Veliler' ayrımı belirsiz. — kanıt: apps/web/src/components/layout/nav-items.ts · GUNLUK_AKIS_YONETICI, OGRETMEN_ODASI, VELI_OZETI; apps/web/src/components/layout/messages.ts · NAV_METIN.oge — öneri: Adları kullanıcı dilinde ayrıştır (ör. 'Çocuk Günlüğü' / 'Sınıf Akışı'); yönetici için bülten yönetimini Öğretmen Odası'ndan bağımsız bir ekrana ya da Duyurular altına taşı.
- [orta · islev] Veli kenar çubuğunda okunmamış MESAJ rozeti 'Mesajlar' satırında değil 'Bugün' satırında (/portal/parent) çıkıyor; mobil alt gezinmede aynı sayı doğru satırda ('Mesajlar'). Sidebar rozet haritası /portal/parent'ı mesaj toplamına bağlamış, 'Mesajlar' alt rotası haritada yok. Öğretmende de sayı 'Mesajlar' yerine 'Öğretmen Odası'nda. — kanıt: apps/web/src/components/layout/sidebar.tsx · rozetYollari (harita['/portal/parent'], harita['/portal/teacher']); apps/web/src/components/layout/alt-gezinme.tsx · rozet={oge.to === mesajlarYolu ...} — öneri: Rozeti ilgili bağlantıya bağla (veli: veliAltRotaYolu('mesajlar'); öğretmen: ?sekme=mesajlar satırı); sidebar ve alt gezinme tek haritadan beslensin.
- [orta · ux] Tema anahtarı yalnız kenar çubuğunun en altında; Kurucu mobilde menü çekmecesinde 30+ öğenin altına kadar kaydırmak zorunda. Düğme mevcut durumu etiketliyor ('Gündüz'/'Gece') ama eylemi söylemiyor; görünür etiket erişilebilir ad ('Temayı değiştir') ile uyuşmuyor (WCAG 2.5.3) ve aria-pressed ile değişen etiket birlikte karışık okunuyor. Masaüstünde menü gizlenirse tema ve kullanıcı kartı da kayboluyor. — kanıt: apps/web/src/components/layout/theme-toggle.tsx · aria-label + aria-pressed + etiketAcik/etiketKoyu; apps/web/src/components/layout/sidebar.tsx · alt kart — öneri: Tema seçimini profil menüsüne taşı (Açık / Koyu / Sistem üçlü seçim); kenar çubuğunda tutulacaksa görünür ad ile erişilebilir ad aynı olsun.
- [orta · gorsel] Doygun yeşil zemin + yaprak filigranı + radyal lekeler + sağ alta dev filiz, içeriğin dikkatini çalan dekor; marka alt başlığı JetBrains Mono (kod yazı tipi) okul/çocuk ürününe soğuk geliyor. Görünüm eski 'İlkadım' uygulamasının klonu ve 2026-08'deki 'Tema v2' prototip paleti kararından miras (§9.7, G52). — kanıt: apps/web/src/components/layout/sidebar.tsx · marka-doku-yan, filiz-yan, font-mono; tarama-acik/yonetici/index-1280.jpeg — öneri: Sakin tek yüzey (açık temada çok açık nane/beyaz, koyu temada mevcut #020617) + tek marka vurgusu; filiz yalnız başlıkta küçük. Not: bu görünüm kullanıcı kararıdır (§9.7, G52); değişim app.css --color-sidebar* tokenları + §9.7 güncellemesi ve kullanıcı onayı ister.
- [düşük · ux] Kapalı kategori içindeki aktif öğe görünmez ve kapalı başlıkta aktif/rozet ipucu yok; marka bloğu (logo + ad) ana sayfaya bağlanmıyor; tablet (768-1023 px) kalıcı menüsüz, yalnız hamburger. — kanıt: apps/web/src/components/layout/sidebar.tsx · KategoriBlok (kapali ise liste çizilmez), marka başlığı <div>; apps/web/src/components/layout/app-shell.tsx · aside hidden lg:block — öneri: Kapalı başlıkta aktif nokta + toplam rozet; logoyu '/' Link'i yap; 768-1023 px için 64 px simge rayı.
- [düşük · metin] Telif bloğu '<Okul adı> Müdürlüğü' özel anaokulu için resmi kurum havası veriyor; '© 2026' sabit metin (yıl dönünce bayatlar); 'Okul Yönetim Sistemi' başlıkta ve altta iki kez; okul logosu varsa ürün adının yanında platform adıyla karışıyor. — kanıt: apps/web/src/components/layout/messages.ts · LAYOUT_METIN.telif; apps/web/src/components/layout/sidebar.tsx — öneri: Alt bloğu '<Okul adı>' + küçük 'İLK ADIM PORTAL' ile yeniden yaz, yılı çalışma anında üret; üstte okul kimliği, ürün adı küçük.
- [düşük · performans-algisi] Kabuk 60 sn aralıklı beş ayrı sorgu çalıştırıyor (mesaj özeti, bülten, devamsızlık uyarısı, zil sayaçları, vardiya sayacı); zil RPC'si bu bilgilerin çoğunu zaten döndürüyor. — kanıt: apps/web/src/components/layout/sidebar.tsx · bultenUnreadQuery, bekleyenUyariQuery; apps/web/src/components/layout/notification-bell.tsx; apps/web/src/components/layout/use-shift-counts.ts — öneri: Rozetleri tek 'kabuk sayaçları' sorgusundan (get_pending_counts + mesaj) besle.

**Yeniden düzenleme fırsatları:**

- Bilgi mimarisi: 32 → ~14 üst düzey bağlantı. Kardeş sayfalar SayfaSeridi ile birleşir: Yoklama (+Geçmiş +Devamsızlık Uyarıları), Aidatlar (+Planlar +Dekont Onayları +Hatırlatmalar), Kayıt (Başvurular · Kura · Ön Kayıt · Şube Dağıtımı), Raporlar (Analitik · Öğretmen Özeti · Veli Özeti), Personel (+İzinler +Servis). Rota adları değişmez; 'menü etiketi = H1' sözleşmesi 'menü ya da SayfaSeridi etiketi = H1' diye genişletilmeli.
- Davranış: yalnız aktif grup açık (akordeon), kapalı başlıkta rozet toplamı; en üstte 'Sık kullanılanlar' (komut kutusunun son kullanılanlarından 4-5 öğe); veli menüsü 13 yerine 8 öğe + 'Daha fazla'.
- Görsel dil: doygun yeşil + filigran yerine sakin yüzey ve tek marka vurgusu; aktif öğe = 3 px sol çubuk + hafif zemin (olive kalkar); etiket text-body, öğe yüksekliği 36-40 px. Kural/karar: §9.7, G52 ve --color-sidebar* tokenları kullanıcı kararıdır.
- Masaüstünde tam gizleme yerine 64 px simge rayı (tooltip'li, hover'da grup uçuş menüsü) ve aynı ray 768-1023 px için.
- Üst blok okul/kampüs kimliği (logo + ad + kampüs seçici); ürün adı küçük; alt kart: avatar + ad + rol; tema anahtarı profil menüsüne.
- İkon seti: her bağlantıya tekil ikon (ör. Veliler → Contact, Gelir-Gider → Landmark, Öğretmen Özeti → ClipboardList, Veli Özeti → HeartHandshake; veli Sağlık → HeartPulse).
- Rozet dili: yalnız eylem gerektiren sayaçlar (uyarı, mesaj); doğru satıra bağlı; sidebar ve alt gezinme tek haritadan.

**Görüntü notları:** 1280 açık/koyu (Kurucu, Öğretmen, Muhasebe, Veli): 256 px, #0F8743 üstüne beyaz 12 px etiketler; yaprak filigranı ve radyal lekeler; aktif satır olive-gri zemin; kategori başlıkları büyük harf + chevron; alt kartta avatar 'D' ve rol pili; Öğretmen pili açık temada görünmez (koyuda görünür). Koyu temada yeşil→kahverengi degrade + filigran, aktif satır koyu teal. Muhasebe kenar çubuğu yalnız 8 öğe: altı boş yeşil alan. 375'te kenar çubuğu yok (hamburger çekmecesi, görüntüsü yok); 768'de de yok (lg eşiği).

### KABUK: Üst çubuk (topbar) — Yok (kabuk bileşeni; '/ Genel Durum' yalnız dekoratif etiket)

**Roller:** owner, admin, teacher, accounting, parent · **Amaç:** Menü aç/kapa, okul adı + aktif sayfa etiketi, kampüs seçici, Sabah/Öğle sayaçları, komut kutusu, '+ Yeni', bağlamsal yardım, bildirim zili ve profil menüsü.

**Dosyalar:** `apps/web/src/components/layout/topbar.tsx`, `apps/web/src/components/layout/app-shell.tsx`, `apps/web/src/components/layout/nav-aktiflik.ts`, `apps/web/src/components/layout/use-shift-counts.ts`, `apps/web/src/components/layout/messages.ts`, `apps/web/src/features/locations/components/kampus-secici.tsx`, `apps/web/src/hooks/use-locations.tsx`, `apps/web/src/hooks/use-organization.tsx`, `apps/web/src/features/auth/messages.ts`, `apps/web/src/features/support-session/api.ts`, `apps/web/src/components/ui/dropdown-menu.tsx`, `apps/web/src/components/ui/avatar.tsx`, `apps/web/src/components/ui/button.tsx`

**Başlık şeridi:** açıklama yok; eylemler: —

**Gezinme:** sekmeler — (yok); alt gezinme: Yok. Soldan sağa: [Menü] · Okul adı / Aktif menü etiketi · [Kampüs seçici] ··· Sabah/Öğle · [Ara Ctrl K] · [+ Yeni] · [?] · [Zil] · [Profil].

**Bölümler (sırayla):**

1. Mobil menü düğmesi (<lg) → sol çekmece (Ana menü + [kampüs seçici] + Sidebar)
2. Masaüstü menü gizle/göster düğmesi (≥lg)
3. Okul adı (sm+; 12 px, kalın) ve '/ <aktif menü etiketi>' (lg+, dekoratif, H1 değil)
4. Kampüs seçici (yalnız 2+ kampüslü okul; sm+; mobilde çekmece içinde)
5. Sabah: N · Öğle: N sayaçları (lg+; Kurucu/Yönetici/Öğretmen; güneş/ay ikonlu)
6. Arama düğmesi (ikon + 'Ctrl K' kbd lg+) → komut kutusu
7. '+ Yeni' (ayrı kayıt), '?' bağlamsal yardım (/help'te gizli), bildirim zili (ayrı kayıt)
8. Profil menüsü: Avatar (iki harf) + ad (sm+) → Menü: ad etiketi, 'Profilim', 'Çıkış Yap'

**Eylemler:**

- **Menüyü aç / Menüyü kapat** (secondary; Sol; mobilde çekmece, masaüstünde kenar çubuğu gizle): Çekmeceyi açar ya da kenar çubuğunu tamamen gizler (tercih localStorage) — koşul: <lg: çekmece; ≥lg: gizle/göster
- **Kampüs (seçici)** (menü öğesi; Okul adının yanında): Tüm kampüsler ya da tek kampüs; pano, listeler ve arama aktif kampüse daralır; 'Pasif' pili — koşul: Okulun 2+ kampüsü var
- **Ara (Ctrl+K)** (secondary; Sağ blok): Komut kutusunu açar (Ctrl/⌘+K ile de) — koşul: Tüm roller
- **Bu ekranda yardım** (secondary; Sağ blok (ikon: ?)): /help?sekme=konular&ekran=<yol> — sayfadan çıkıp Yardım Merkezi'ni açar — koşul: /help dışındaki her yol
- **Profilim** (menü öğesi; Profil menüsü): /settings/hesabim/profil
- **Çıkış Yap** (menü öğesi; Profil menüsü): Destek oturumundaysa önce oturumu kapatır (en iyi çaba), oturumu kapatır, /login'e gider; hata olursa toast

**Veri giriş alanları:**

- Üst çubuk › **Kampüs seçici** (select): Yalnız mevcut kampüs kimlikleri / 'all' kabul edilir — Tercih localStorage'da org başına (active_location:<orgId>); tek kampüslüde seçici yok.

**Listeler:**

- **Profil menüsü** — sütunlar: —; süzgeçler: —; sıralama: Sabit: Profilim, ayraç, Çıkış Yap; sayfalama: Yok; kart dönüşümü: Yok; satır eylemleri: Profilim, Çıkış Yap

**Dört durum:** yükleniyor — Sayaçlar ve zil sayısı gelene kadar görünmez; kampüs seçici lazy (Suspense fallback yok).; boş — Eşleşen menü yoksa '/ etiket' çizilmez; tek kampüslüde seçici yok; ad yoksa e-posta, o da yoksa 'Kullanıcı'.; hata — Sayaç hatasında blok kaybolur; çıkış hatasında toast 'genel hata'.; yetkisiz — Sayaçlar yalnız Kurucu/Yönetici/Öğretmen; '+ Yeni' Veli'de hiç çizilmez; Veli'de Ara düğmesi var ama yalnız 13 menü satırını arar.

**Bulgular:**

- [orta · ux] Ara, Yardım, Bildirim ve Menü düğmeleri yalnız ikon; Tooltip bileşeni kabukta sağlanmış olduğu halde hiçbirinde kullanılmıyor, yalnız aria-label var. Teknik olmayan kullanıcı '?' ve çan dışındaki ikonların ne yaptığını fareyle bile öğrenemiyor (mobilde etiket hiç yok). — kanıt: apps/web/src/components/layout/topbar.tsx (ikon-tek Button'lar); apps/web/src/components/layout/app-shell.tsx · TooltipProvider; apps/web/src/components/ui/tooltip.tsx — öneri: Dört ikon düğmesine Tooltip (500 ms) ekle; mobil için uzun basınca ipucu ya da düğme altı kısa etiket.
- [orta · gorsel] Beş yan yana çerçeveli ikincil düğme (Menü, Ara, Yardım, Zil, Profil) + yeşil dolu '+ Yeni': çubuk, kutu-kutu bir görünümde ve sayfa içeriğinden ağır. Kenarlıklar G101 kararıyla WCAG 1.4.11 için güçlendirilmiş (3.66:1); bedeli görsel gürültü. — kanıt: tarama-acik/yonetici/index-1280.jpeg (üst çubuk yakın plan); apps/web/src/components/ui/button.tsx · secondary — öneri: İkon düğmelerini ghost (kenarlıksız, hover zeminli) yap — simge kontrastı 3:1'i zaten sağlar; arama için tek geniş 'Ara… Ctrl K' alanı kullan. Not: G101 kullanıcı kararıdır.
- [orta · ux] Sabah/Öğle sayaçları etiketsiz ve birimsiz ('Sabah: 13'); ne saydığı (öğrenci? sabah grubu?) anlaşılmıyor, sayfa bağlamıyla ilgisi yok. Kampüs seçimini izlemiyor (sorguda kampüs süzgeci yok): kampüs seçiliyken pano başka sayı, üst çubuk toplam okul sayısı gösterir. Vardiya tanımı olmayan okulda 'Sabah: 0 Öğle: 0' gürültüsü. Sorgu her aktif öğrenci satırını istemciye indirip sayıyor ve Muhasebe/Veli için de çalışıyor (gösterilmediği halde); anahtarı ['shift-counts', orgId] ('org' önekli değil). — kanıt: apps/web/src/components/layout/use-shift-counts.ts · useShiftCounts; apps/web/src/components/layout/topbar.tsx · sayacGorunur; tarama-acik/yonetici/index-1280.jpeg — öneri: Sayaçları panoya 'Bugün' bölümünde etiketli ('Sabah grubu 13 öğrenci') taşı; kampüs süzgeci + sunucu tarafı sayım (head count); vardiya yoksa gizle; kaynağı eski İlkadım klonu olduğundan ürün değeri yeniden sorgulansın.
- [orta · ux] Profil menüsü yalnız iki öğe (Profilim, Çıkış Yap). Tema anahtarı, okul bilgisi, e-posta/rol, klavye kısayolları, yardım üstte yok; tema ayarı kenar çubuğunun dibinde saklı. — kanıt: apps/web/src/components/layout/topbar.tsx · DropdownMenuContent; apps/web/src/features/auth/messages.ts · AUTH_METIN.topbar — öneri: Menü başlığında ad + e-posta + rol rozeti + okul; öğeler: Profilim, Görünüm (Açık/Koyu/Sistem), Klavye kısayolları, Yardım Merkezi, Çıkış Yap.
- [orta · ux] 640 px altında okul adı gizleniyor ve kampüs seçici yalnız menü çekmecesinin içinde: telefonda aktif kampüs bağlamı hiç görünmüyor; yanlış kampüsün verisine işlem yapma riski. — kanıt: apps/web/src/components/layout/topbar.tsx · schoolName 'hidden sm:inline', KampusSecici sm+ sarmalayıcı — öneri: Mobil üst çubukta aktif kampüs adını kısa çip olarak göster (dokununca seçici); okul adı çekmece başlığında.
- [orta · ux] 'Bu ekranda yardım' düğmesi sayfadan çıkıp Yardım Merkezi'ni tam sayfa açıyor; doldurulmakta olan form, açık filtre ya da seçili kayıt bağlamı kaybolabilir (otomatik taslak yalnız bazı formlarda var). — kanıt: apps/web/src/components/layout/topbar.tsx · Link to /help?sekme=konular&ekran=... — öneri: Yardımı sağdan açılan çekmecede göster (Sheet), sayfa yerinde kalsın.
- [düşük · tutarlilik] Aynı kullanıcı üç yerde ve üç biçimde: üst çubukta 'DM' + 'Demo Müdür', kenar çubuğunda 'D' + 'Demo Müdür' + rol, afişte 'Hoş geldiniz, Demo Müdür.'. Avatar zemini (natural-cream) beyaz üst çubukta görünmez, daire sınırı yok. Okul adı da üç yerde (üst çubuk, telif, kampüs). Uzun ad/e-posta için kırpma yok (sağ blok shrink-0, sol blok sıkışır). — kanıt: tarama-acik/yonetici/index-1280.jpeg (üst çubuk ve alt kart yakın planları); apps/web/src/components/layout/topbar.tsx · basHarfler; apps/web/src/components/layout/sidebar.tsx · baslangicHarfi; apps/web/src/components/ui/avatar.tsx — öneri: Tek avatar türetimi (iki harf), halkalı/renkli zemin; kullanıcı kimliği yalnız profil menüsünde; ad alanına max-w + truncate.
- [düşük · tutarlilik] '/ Genel Durum' etiketi sayfa H1'inin ve menü etiketinin üçüncü kopyası (kullanıcı kararıyla 2026-08-19 kabul edilmiş) — bilgi katmıyor, yalnız lg+ görünüyor, bağlantı değil. — kanıt: apps/web/src/components/layout/topbar.tsx · navBaslik — öneri: Gerçek breadcrumb (üst sayfa bağlantılı: Öğrenci Takibi › Yoklama) ya da kaldır.
- [düşük · erisilebilirlik] Arama düğmesi etiketi 'Ara (Ctrl+K)' ve kbd 'Ctrl K' — Mac'te ⌘ kullanılıyor ama etiket Ctrl diyor. 'Kullanıcı' yedek adı iki dosyada koda gömülü (sözlük kuralı ihlali). — kanıt: apps/web/src/components/layout/messages.ts · arama.dugmeAria, arama.kisayol; apps/web/src/components/layout/topbar.tsx ve sidebar.tsx · 'Kullanıcı' — öneri: Platforma göre ⌘/Ctrl göster; yedek adı LAYOUT_METIN'e taşı.

**Yeniden düzenleme fırsatları:**

- Üç bölgeli üst çubuk: sol = bağlam (okul › kampüs çipi › sayfa, gerçek breadcrumb), orta = geniş arama alanı ('Ara… Ctrl K'), sağ = '+ Yeni' (tek primary) · Yardım · Bildirim · Avatar. İkonlar ghost + Tooltip.
- Sabah/Öğle sayaçları üst çubuktan çıkar; panoda 'Bugün' şeridine etiketli taşınır.
- Avatar menüsü: kimlik başlığı + Görünüm (Açık/Koyu/Sistem) + Kısayollar + Yardım + Çıkış.
- Mobilde aktif kampüs çipi ve okul adı çekmece başlığı; '?' yardım çekmecesi.
- Çift durum çubukları (şeritler) tek 'sistem mesajları' alanında toplanır (bkz. şerit kayıtları).

**Görüntü notları:** 1280 (Kurucu): 64 px beyaz çubuk; soldan hamburger, 'Demo Anaokulu / Genel Durum', ortada soluk 'Sabah: 13 · Öğle: 14', sağda geniş 'Ctrl K' arama, yeşil '+ Yeni', çerçeveli '?', zil (kırmızı '43' rozeti üst kenarı aşıyor), 'DM Demo Müdür'. 768: okul adı kalır, sayaçlar ve '/ etiket' gizli. 375: yalnız hamburger sol; sağda Ara, '+', '?', zil, 'DM' (beş ikon). Koyu temada yapı aynı, '+ Yeni' nane yeşili.

### KABUK: Bildirim zili paneli — Yok (menü paneli; başlık 'Bildirimler' etiketi)

**Roller:** owner, admin, teacher, accounting, parent · **Amaç:** Role göre bekleyen iş sayaçlarını (mazeret, izin, uyarı, fatura, dekont, mesaj, onay…) tek menüde toplar; satıra tıklayınca ilgili ekrana götürür; düğmedeki kırmızı rozet toplamı gösterir.

**Dosyalar:** `apps/web/src/components/layout/notification-bell.tsx`, `apps/web/src/features/notifications/api.ts`, `apps/web/src/components/layout/messages.ts`, `apps/web/src/components/layout/sidebar-badge.tsx`, `apps/web/src/components/ui/dropdown-menu.tsx`

**Başlık şeridi:** açıklama yok; eylemler: —

**Gezinme:** sekmeler — (yok); alt gezinme: Yok; panel DropdownMenu (w-72), sağa hizalı.

**Bölümler (sırayla):**

1. Tetik: çan ikonlu secondary düğme + toplam rozet (SidebarBadge, danger-solid, 99+)
2. Panel başlığı 'Bildirimler' + ayraç
3. Satırlar: etiket (kırpılır) + sağda sayı
4. Boş metin: 'Bekleyen bir bildirim yok.'
5. Kurucu/Yönetici (10 satır): Bekleyen mazeretler (/attendance), Bekleyen izin talepleri (/leave), Bekleyen devamsızlık uyarıları (/attendance/alerts), Geciken faturalar (/fees), Eksik/bayat rıza kayıtları (/settings/kayit/kvkk), Bekleyen dekontlar (/fees/receipts), Yeni ön kayıt başvuruları (/lottery/prereg), Destek yanıtı geldi, Platform desteği düzenleme izni istiyor (destek oturumunda gizli), Eksik evrakı olan çocuk (/documents?durum=eksik)
6. Öğretmen (3): mazeret, devamsızlık uyarıları (ikisi de /attendance), eksik evrak · Muhasebe (2): geciken fatura, dekont · Veli (4): okunmamış mesajlar, okunmamış günlük akış, bekleyen onaylar, eksik evrakı olan çocuğunuz

**Eylemler:**

- **Bildirimler (zil düğmesi)** (secondary; Üst çubuk): Paneli açar; 60 sn'de bir sayaç tazelenir — koşul: Tüm roller
- **Bildirim satırı** (menü öğesi; Panel): navigate(href) — ilgili ekrana gider — koşul: Sayı > 0 olan satırlar

**Listeler:**

- **Bildirim satırları** — sütunlar: Etiket, Sayı; süzgeçler: Rol, Aktif kampüs (RPC p_location), Destek oturumunda yazma-onayı satırı gizli; sıralama: Sabit rol tanımı sırası; sayfalama: Yok; kart dönüşümü: Yok; satır eylemleri: Satıra tıkla → ekran

**Dört durum:** yükleniyor — Ayrı yükleniyor durumu yok; veri gelene dek panel boş metni gösterir.; boş — 'Bekleyen bir bildirim yok.' (satır yokken).; hata — Ayrı hata durumu yok: hata da aynı boş metni gösterir; ayrıca üyelik sorgusunu tazeler (askı tespiti).; yetkisiz — Rol dışı satır tanımı yok (rol bazlı küme).

**Bulgular:**

- [orta · islev] Sorgu henüz çözülmemişken ya da HATA verdiğinde panel 'Bekleyen bir bildirim yok.' diyor: yanlış güvence. Dört durum kuralı ikincil yüzeyde uygulanmamış; kullanıcı 'sorun yok' ile 'yüklenemedi' ayırt edemiyor. — kanıt: apps/web/src/components/layout/notification-bell.tsx · satirlar (query.data ?? {}) ve boş metin dalı — öneri: Yükleniyor için iskelet satırları, hata için 'Bildirimler alınamadı · Yenile' satırı; boş metin yalnız başarılı + 0 durumunda.
- [orta · bilgi-mimarisi] Zil gerçek bir bildirim kutusu değil, 'bekleyen iş sayaçları' menüsü: zaman damgası, okundu/kapat, geçmiş yok; ad 'Bildirimler' beklenti yaratıyor. Rozet farklı birimlerin toplamı (çocuk sayısı + fatura sayısı + talep sayısı: örnekte 1+2+12+28 = 43) — anlamsız büyük sayı ve eksik evrak (28 çocuk) tek başına alarm üretiyor. — kanıt: tarama-acik/yonetici/index-1280.jpeg (zil '43' ve pano satırları); apps/web/src/components/layout/notification-bell.tsx · toplam — öneri: Adı 'Bekleyen işler' yap (ya da gerçek bildirim akışı ekle); rozet yalnız acil kümeyi (gecikmiş, onay bekleyen) saysın ya da toplam yerine nokta göster.
- [orta · erisilebilirlik] Düğmenin erişilebilir adı yalnız 'Bildirimler' (aria-label içeriği ezer); rozetteki sayı ekran okuyucuya iletilmiyor. Boş durum metni menü kabında menü öğesi olmayan düz paragraf. — kanıt: apps/web/src/components/layout/notification-bell.tsx · Button aria-label, SidebarBadge — öneri: Ad: 'Bildirimler, 43 bekleyen'; boş/hata metnini role=status olarak ver.
- [orta · tutarlilik] Zil listesi ile panodaki 'Dikkat Gerektirenler' farklı kümeleri sayıyor (dekont, ön kayıt, destek zilde var panoda yok; yıl devri panoda var zilde yok) ve kodda elle senkron tutulan iki kopya. Öğretmende 'mazeret' ve 'devamsızlık uyarısı' iki ayrı satır ama aynı hedefe (/attendance) gidiyor. — kanıt: apps/web/src/components/layout/notification-bell.tsx · satirTanimlariniOlustur; apps/web/src/features/dashboard/components/dikkat-gerektirenler.tsx — öneri: Tek tanım kaynağı; öğretmen için tek birleşik satır ya da hedefte ilgili sekmeye derin bağlantı.
- [düşük · gorsel] Satırlarda ikon, önem ayrımı ve 'Tümünü gör' yok; hepsi aynı ağırlıkta metin + gri sayı. Geciken fatura ile eksik evrak aynı görsel düzeyde. Rozet panoda amber, zilde kırmızı: aynı veri iki aciliyet rengiyle. — kanıt: apps/web/src/components/layout/notification-bell.tsx; apps/web/src/features/dashboard/components/dikkat-gerektirenler.tsx · Badge tone=warning — öneri: Satır başına kategori ikonu + önem noktası; gecikmiş/acil satırlar üstte; pano ve zilde aynı renk dili.

**Yeniden düzenleme fırsatları:**

- Bildirim merkezi: iki bölüm — 'Yapılacaklar' (sayaç satırları, ikonlu, önem sıralı, tek tık eylem) ve 'Son olaylar' (zaman damgalı: yeni mazeret, yeni mesaj, ödeme alındı); 'Tümünü okundu say'. İlk sürümde yalnız Yapılacaklar + doğru yükleme/hata durumu.
- Rozet: yalnız eylem gerektiren acil sayı; kategoriler ikonla ayrışır; erişilebilir ad sayıyı içerir.
- Pano 'Bugün yapılacaklar' kartı ile aynı tanım kaynağı; zil kısa liste, pano tam liste.

**Görüntü notları:** Açık panel görüntüsü yok (tarama kapalı durumları yakaladı). Yalnız düğme: çan ikonlu çerçeveli kare, sağ üstte kırmızı '43' (Kurucu), '9' (Öğretmen/Veli), '12' (Muhasebe). Panel kod okumasıyla değerlendirildi (w-72, 44 px satırlar).

### KABUK: '+ Yeni' hızlı eylem menüsü — Yok (menü; tetik etiketi 'Yeni')

**Roller:** owner, admin, teacher, accounting · **Amaç:** Sık kullanılan 'ekle' eylemlerine her ekrandan tek menüyle ulaşım; menü rolün günlük işine göre kurulur ve komut kutusunun 'Hızlı eylemler' bölümüyle aynı katalogdan beslenir.

**Dosyalar:** `apps/web/src/components/layout/quick-actions.tsx`, `apps/web/src/components/layout/hizli-eylemler-katalog.ts`, `apps/web/src/components/layout/messages.ts`, `apps/web/src/components/ui/button.tsx`, `apps/web/src/components/ui/dropdown-menu.tsx`

**Başlık şeridi:** açıklama yok; eylemler: —

**Gezinme:** sekmeler — (yok); alt gezinme: Yok; DropdownMenu (sağa hizalı, yüksekliği sınırlı ve kaydırılır).

**Bölümler (sırayla):**

1. Tetik: yeşil dolu (primary) '+ Yeni' (ikon + metin; 640 px altında yalnız '+', aria-label 'Yeni')
2. Kurucu/Yönetici menüsü (7, ayraçlı dört küme): Öğrenci Ekle, Başvuru Ekle \| Duyuru Ekle, Etkinlik Ekle \| Gider Ekle, Fatura Üret \| Personel Ekle
3. Öğretmen menüsü (6, düz): Yoklama Al, Günlük Rapor, Günlük Akış, Fotoğraf Paylaş, İlaç Kaydı, Duyuru Ekle
4. Muhasebe menüsü (3, düz): Gider Ekle, Fatura Üret, Gelir Ekle
5. Veli: düğme hiç çizilmez

**Eylemler:**

- **+ Yeni** (primary; Üst çubuk): Menüyü açar — koşul: Rolün en az bir izinli eylemi var (Veli'de yok)
- **Öğrenci Ekle** (menü öğesi; Kurucu/Yönetici, 1. küme): /children/new — koşul: child.create
- **Başvuru Ekle** (menü öğesi; Kurucu/Yönetici, 1. küme): /lottery/applications/yeni — koşul: lottery.manage
- **Duyuru Ekle** (menü öğesi; Kurucu/Yönetici 2. küme; Öğretmen son): /announcements/new — koşul: announcement.publish
- **Etkinlik Ekle** (menü öğesi; Kurucu/Yönetici, 2. küme): /calendar?ekle=1 (formu açar) — koşul: calendar.manage
- **Gider Ekle / Gelir Ekle** (menü öğesi; Kurucu/Yönetici/Muhasebe): /finance/analytics?ekle=gider \| gelir — koşul: expense.manage (Gelir Ekle yalnız Muhasebe menüsünde)
- **Fatura Üret** (menü öğesi; Kurucu/Yönetici/Muhasebe): /fees?ekle=1 — koşul: fees.manage
- **Personel Ekle** (menü öğesi; Kurucu/Yönetici, 4. küme): /staff?ekle=1 — koşul: staff.manage
- **Yoklama Al / Günlük Rapor / Günlük Akış / Fotoğraf Paylaş / İlaç Kaydı** (menü öğesi; Öğretmen menüsü): /attendance · /reports/new · /portal/teacher?sekme=gunluk-akis \| galeri \| ilac — koşul: attendance.take · report.write · bulletin.write · org.staff · health.manage

**Listeler:**

- **Menü öğeleri** — sütunlar: —; süzgeçler: Rol dizisi + can(izin) ikinci süzgeç; sıralama: Rol dizisi sırası; yönetici dizisinde farklı kümeler arasında başlıksız ayraç; sayfalama: Yok (max yükseklik 24rem, kaydırılır); kart dönüşümü: Yok; satır eylemleri: Seç → ilgili forma git

**Dört durum:** yükleniyor — Yok (statik katalog).; boş — Hiç izinli eylem yoksa (Veli) tetik çizilmez.; hata — Yok.; yetkisiz — İzinsiz eylem menüde yok (fail-closed; bilinmeyen rol de boş).

**Bulgular:**

- [yüksek · erisilebilirlik] Birincil düğme (bu '+ Yeni', 'Sor', 'Yoklamaya Git', 'Genel Durum'a dön', aktif sekme) beyaz metni #12A150 üstüne koyuyor: 3.37:1, AA 4.5:1'in altı (15 px/600 büyük metin sayılmaz). Kod yorumu bunu 'V3 marka kimliği bilinçli korunur' diye kabul ediyor; düğme her ekranda en baskın ve en çok tıklanan öğe. — kanıt: apps/web/src/components/ui/button.tsx · primary (bg-natural-sage) ve başındaki kontrast notu; apps/web/src/styles/app.css · --color-natural-sage — öneri: Birincil dolguyu natural-accent (#047857; beyazla 5.48:1) yap, hover için bir kademe koyu (#065F46, 7.68:1); marka yeşili yalnız logo/dekorda kalsın. Kullanıcı kararı (G17/V3, Tema v2) olduğundan onay gerekir; kontrast.test.ts güncellenmeli.
- [orta · tutarlilik] Etiket dili karışık: fiilli ('Öğrenci Ekle', 'Yoklama Al', 'Fatura Üret') ile fiilsiz ('Günlük Rapor', 'Günlük Akış') bir arada; 'Başvuru Ekle' kura başvurusu mu iş başvurusu mu belirsiz; 'Günlük Rapor' ile 'Günlük Akış' öğretmen menüsünde yan yana ve ayırt edilemez (biri çocuk raporu, biri sınıf bülteni). — kanıt: apps/web/src/components/layout/messages.ts · LAYOUT_METIN.hizliEylem; apps/web/src/components/layout/hizli-eylemler-katalog.ts — öneri: Hepsini 'nesne + fiil' yap ('Günlük Rapor Yaz', 'Sınıf Akışı Paylaş', 'Kura Başvurusu Ekle').
- [düşük · ux] Yönetici menüsünün dört kümesi başlıksız ayraçla bölünüyor (kararlı: ekran okuyucuya grup bildirilmiyor); öğretmenin 'Fotoğraf Paylaş', 'İlaç Kaydı', 'Günlük Akış' eylemleri bir formu değil Öğretmen Odası sekmesini açıyor (iki adım). — kanıt: apps/web/src/components/layout/quick-actions.tsx · DropdownMenuSeparator; apps/web/src/components/layout/hizli-eylemler-katalog.ts · to: '/portal/teacher?sekme=...' — öneri: Menüde küçük grup etiketleri (ekran okuyucu için role=group); eylemler mümkünse doğrudan açılır forma (?ekle=1) gitsin.
- [düşük · bilgi-mimarisi] Yönetici dizisi dört kümeyle sınırlı: Yoklama Al ve Günlük Rapor yönetici izinli olduğu halde menüde yok; Veli için hiç hızlı eylem yok (onun en kritik eylemi 'Mazeret Bildir' panoda ayrı kart olarak duruyor). — kanıt: apps/web/src/components/layout/hizli-eylemler-katalog.ts · YONETICI_HIZLI_EYLEMLER — öneri: Veli için '+ Yeni' yerine 'Mazeret Bildir' kısayolu üst çubukta/alt çubukta; yönetici menüsünü 'sık kullanılan'a göre kişiselleştir.

**Yeniden düzenleme fırsatları:**

- Etiketleri tek dilde (nesne + fiil) yeniden yaz ve komut kutusuyla aynı katalogdan beslemeyi koru (tek kaynak sistemin güçlü yanı).
- Birincil dolgu AA'ya çekilir (natural-accent); '+ Yeni' görsel olarak tek vurgulu öğe kalır, diğer üst çubuk düğmeleri ghost olur.
- Küme başlıkları ('Öğrenci', 'İletişim', 'Para', 'Kadro') küçük etiket olarak menüde görünür; her satırda ikon + tarif kısaltması (ör. 'Fatura Üret · Aidat faturası'); veli için 'Mazeret Bildir' hızlı eylemi.

**Görüntü notları:** Açık menü görüntüsü yok. Tetik: 1280'de '+ Yeni' yeşil dolu (beyaz yazı), 375'te yalnız '+' (yeşil kare); koyu temada nane yeşili (koyu yazı). Menü içeriği kod okumasıyla değerlendirildi.

### KABUK: Komut kutusu (Ctrl+K) — Yok (Dialog; sr-only başlık 'Hızlı arama')

**Roller:** owner, admin, teacher, accounting, parent · **Amaç:** Sayfalar, hızlı eylemler, öğrenciler, veliler, personel, sınıflar ve duyurular için klavye öncelikli tek arama kutusu; son kullanılanları hatırlar.

**Dosyalar:** `apps/web/src/components/layout/komut-kutusu.tsx`, `apps/web/src/components/layout/komut-kutusu-mantik.ts`, `apps/web/src/components/layout/komut-arama-api.ts`, `apps/web/src/components/layout/son-kullanilanlar.ts`, `apps/web/src/components/layout/hizli-eylemler-katalog.ts`, `apps/web/src/components/layout/app-shell.tsx`, `apps/web/src/components/layout/messages.ts`

**Başlık şeridi:** açıklama yok; eylemler: —

**Gezinme:** sekmeler — (yok); alt gezinme: Yok. Ctrl/⌘+K ya da üst çubuk Ara düğmesiyle açılır; ↑/↓ gezinir, Enter açar, Esc kapatır.

**Bölümler (sırayla):**

1. Arama alanı (combobox): 'Sayfa, öğrenci, veli, personel, sınıf ya da duyuru arayın…' (otomatik odak, 300 ms gecikme, ≥2 karakterde sunucu araması)
2. Son kullanılanlar (yalnız boş sorguda, ≤5, sessionStorage, kullanıcı+okul anahtarlı)
3. Hızlı eylemler (rolün '+ Yeni' kataloğu; sorguyla süzülür)
4. Sayfalar (rolün menü ağacındaki tüm öğeler, sorguyla süzülür)
5. Öğrenciler (rol≠veli) · Veliler (child.create) · Personel (staff.manage) · Sınıflar (rol≠veli) · Duyurular (rol≠veli): her biri ≤5 satır, aktif kampüse daralır
6. Durum satırları: bölüm başına 2 iskelet satır; 'Bu bölüm yüklenemedi.'; 'Sonuç bulunamadı.'

**Eylemler:**

- **Sonuç satırı** (link; Liste): Satırı son kullanılanlara yazar, kutuyu kapatır, hedefe gider (/children/<id>, /guardians?veli=<id>, /staff?personel=<id>, /classes/<id>, /announcements?duyuru=<id>)
- **↑ / ↓ / Enter** (ikon; Klavye): Roving seçim (sarmal), Enter aktif satırı açar
- **Kapat (X)** (ikon; Dialog sağ üst): Kutuyu kapatır

**Veri giriş alanları:**

- Komut kutusu › **Hızlı arama** (metin): ≥2 karakterde veri araması; Türkçe harf varyantları (turkishSearchVariants); sayfa/eylem süzgeci Türkçe-duyarsız — role=combobox, aria-controls/aria-activedescendant; aria-expanded her zaman true.

**Listeler:**

- **Sonuç listesi (listbox)** — sütunlar: Etiket, Alt etiket (ör. 'Aktif', '3 çocuk', 'Yayın: 18.10.2026'); süzgeçler: Rol/izin kapıları, Aktif kampüs (öğrenci, personel, sınıf, duyuru); sıralama: Sabit bölüm sırası: Son kullanılanlar → Hızlı eylemler → Sayfalar → Öğrenciler → Veliler → Personel → Sınıflar → Duyurular; veri bölümleri ≤5; sayfalama: Yok (sayfa/eylem tam liste; liste max-h-80 kaydırılır); kart dönüşümü: Yok; satır eylemleri: Seç/aç

**Dört durum:** yükleniyor — Her veri bölümünde başlık + 2 iskelet satır; sr-only canlı bölge 'Aranıyor…'.; boş — ≥2 karakter, hiç satır yok, yükleme bitmiş: 'Sonuç bulunamadı.'; hata — Her veri bölümünde kırmızı 'Bu bölüm yüklenemedi.' (tek sorgu olduğundan hepsi birlikte); yeniden dene eylemi yok.; yetkisiz — İzinsiz bölümler hiç çizilmez; Veli yalnız 13 menü satırı arar.

**Bulgular:**

- [orta · islev] 'Sayfalar' bölümü yalnız menü etiketlerini arıyor: Ayarlar alt sayfaları (KVKK, Abonelik, Kampüsler, Eğitim yılı, Hesaplar), Yardım konuları, evrak/aidat kayıtları aranamıyor. 'kvkk', 'abonelik', 'şifre', 'kampüs' yazan kullanıcı 'Sonuç bulunamadı' görür; en çok aranan işlemler (Ayarlar içinde) bulunamaz. — kanıt: apps/web/src/components/layout/komut-kutusu.tsx · sayfalariSuz(tumOgeleriDuzlestir(agac)); apps/web/src/features/settings/ayar-rotalari.ts (arama dışı) — öneri: Sayfa kataloğuna Ayarlar sayfaları ve Yardım konuları (grup etiketi 'Ayarlar › KVKK') ekle; eşanlamlı anahtar sözcükler.
- [orta · erisilebilirlik] role=option taşıyan <li>'nin içinde etkileşimli bir Button var (iç içe etkileşimli öğe); Tab odağı input yerine düğmelere kayabiliyor, aria-expanded hep true, ekran okuyucuya seçenek adı iki kez okunabilir. — kanıt: apps/web/src/components/layout/komut-kutusu.tsx · renderSatir (li role='option' > Button), Input aria-expanded — öneri: Seçenek <li> doğrudan tıklanabilir olsun (Button yok) ya da düğme tabIndex=-1 ve role kaldırılsın; aria-expanded sonuç varlığına bağlansın.
- [düşük · ux] Klavye ipuçları (↑↓ gezin, Enter aç, Esc kapat) yalnız sr-only açıklamada; görünür alt çubuk yok. Üst çubuk 'Ctrl K' etiketi Mac'te yanlış. Sonuç satırlarında tür ikonu/rozeti yok (Öğrenci/Veli/Personel yalnız başlıkta). Uzun yer tutucu (58 karakter) 512 px diyalogta sınırda, telefonda kesiliyor (kod okuması). — kanıt: apps/web/src/components/layout/messages.ts · arama.yerTutucu, arama.aciklama; apps/web/src/components/layout/komut-kutusu.tsx — öneri: Alta ince ipucu çubuğu ('↑↓ gezin · Enter aç · Esc kapat'), satırda tür ikonu, yer tutucuyu kısalt ('Ara: öğrenci, veli, sayfa…'); mobilde tam ekran.
- [düşük · ux] Tek arama sorgusu hata verince beş veri bölümünün hepsinde aynı 'Bu bölüm yüklenemedi.' tekrar ediyor, yeniden dene yok. Son kullanılanlar yalnız sekme oturumunda (kullanıcı kararı) tutulduğundan ertesi gün boş. — kanıt: apps/web/src/components/layout/komut-kutusu.tsx · renderVeriBolum; apps/web/src/components/layout/son-kullanilanlar.ts — öneri: Tek hata satırı + 'Yeniden dene'; son kullanılanlar için istenirse kullanıcıya özel kalıcı liste.

**Yeniden düzenleme fırsatları:**

- Arama alanını üst çubukta kalıcı görünür alan yap (placeholder 'Ara… Ctrl K'); odaklanınca aynı paleti açar. Alt çubukta klavye ipuçları; satırlarda tür ikonu + vurgulu eşleşme.
- Katalogu genişlet: Ayarlar sayfaları, Yardım konuları ve 'Yeni X ekle' eylemleri tek aramada; eşleşmeyen sorguda 'Yardım Merkezi'nde ara' / 'Yapay zekâya sor' bağlantıları.
- Mobilde tam ekran sayfa olarak aç; son kullanılanlar üstte; listbox/option erişilebilirliği düzeltilmiş.

**Görüntü notları:** Açık görüntü yok (kapalı durumda). Yalnız tetik: 1280'de 'Ctrl K' mono kbd'li geniş çerçeveli düğme, 768/375'te yalnız büyüteç. Palet bölümleri ve durumlar kod okumasıyla değerlendirildi.

### KABUK: Platform duyuru şeridi — Yok (şerit)

**Roller:** owner, admin, teacher, accounting, parent · **Amaç:** Platform sahibinin tüm okullara/rollere yayımladığı bilgi, uyarı ve bakım duyurusunu Topbar'ın üstünde kalıcı şerit olarak gösterir (giriş ekranı dahil).

**Dosyalar:** `apps/web/src/components/layout/platform-duyuru-seridi.tsx`, `apps/web/src/features/platform-duyuru/api.ts`, `apps/web/src/features/platform-duyuru/messages.ts`, `apps/web/src/features/platform-duyuru/use-platform-duyuru-realtime.ts`, `apps/web/src/components/layout/app-shell.tsx`

**Başlık şeridi:** açıklama yok; eylemler: —

**Gezinme:** sekmeler — (yok); alt gezinme: Yok. AppShell'de PlatformDuyuruSeridi → DestekOturumuSeridi → TrialBanner → Topbar sırası; hedef: veli rolü 'veli', diğerleri 'personel'.

**Bölümler (sırayla):**

1. Duyuru şeridi (her duyuru ayrı satır): tür etiketi (Bilgi/Uyarı/Bakım) + başlık + metin (bağlantılar otomatik linklenir) + (bakım için) 'Bakım sırasında kayıt değişiklikleri geçici olarak kapalı.' + 'Kapat'
2. İlk 2 duyuru görünür; fazlası için ortalı 'N duyuru daha' satırı

**Eylemler:**

- **Kapat** (secondary; Her şerit satırının sonu): Duyuruyu bu tarayıcıda kapatır (localStorage anaokulu.duyuru-kapatildi:<id>) — koşul: Bakım türü hariç
- **N duyuru daha** (secondary; Şeritlerin altı, ortalı): Gizli duyuruları açar — koşul: 2'den fazla duyuru

**Listeler:**

- **Aktif duyurular** — sütunlar: Tür, Başlık, Metin; süzgeçler: Hedef (personel/veli/tümü), Kapatılmış duyurular çıkar; sıralama: Bakım → uyarı → bilgi (RPC sırası + istemci); sayfalama: İlk 2 + 'N duyuru daha'; kart dönüşümü: md altında metin 2 satıra sarar, md üstünde tek satır kırpılır; satır eylemleri: Kapat

**Dört durum:** yükleniyor — Hiçbir şey çizilmez (gizli realtime işareti hariç).; boş — Aktif/kapatılmamış duyuru yoksa şerit yok.; hata — Sorgu hatasında şerit yok (bilinçli sessiz; retry 0).; yetkisiz — Yok; hedef role göre süzülür.

**Bulgular:**

- [orta · ux] md üstünde duyuru metni tek satıra kırpılıyor (truncate) ve tam metin yalnız fare üstü 'title' ile görülüyor; dokunmatikte ve klavyede uzun duyurunun tamamına ulaşmanın yolu yok (tıklayınca açılma yok). Bakım duyurusu kapatılamıyor. — kanıt: apps/web/src/components/layout/platform-duyuru-seridi.tsx · 'md:truncate' ve title={duyuru.metin} — öneri: Kırpılan metinde 'Devamı' ile satır içi genişleme ya da çekmece; bakım duyurusunu 'Anladım' ile oturum boyunca küçült.
- [düşük · gorsel] Üç tür yalnız renk + küçük kalın etiketle ayrışıyor; bakım duyurusu kırmızı (hata/tehlike dili) ile korkutucu. Çoklu duyuruda ikinci satır + 'N duyuru daha' ek şerit yüksekliği ekliyor (üstüne destek ve deneme şeritleri binebiliyor). — kanıt: apps/web/src/components/layout/platform-duyuru-seridi.tsx · TONE_SINIF; apps/web/src/components/layout/app-shell.tsx — öneri: Türe ikon (bilgi / uyarı üçgeni / bakım anahtarı); bakımı amber yap; tek satıra sığmayanlar için kapanabilir 'duyurular' çubuğunda topla.
- [düşük · tutarlilik] Kapatma yalnız tarayıcıya özel: aynı kullanıcı başka cihazda aynı duyuruyu yeniden görür; duyuru geçmişine (kaçırılan duyuru) erişim yok. — kanıt: apps/web/src/components/layout/platform-duyuru-seridi.tsx · kapatildiMi/kapatildiIsaretle — öneri: Kapatmayı kullanıcı kimliğine bağla (basit okundu tablosu) ya da kabul edilen sınırlamayı Yardım'da belirt.

**Yeniden düzenleme fırsatları:**

- Şeritler (platform duyurusu, destek oturumu, deneme/abonelik) tek 'sistem mesajları' bölgesinde öncelik sırasıyla yığılır; birden çok varsa '3 mesaj' çubuğu açılır liste olur — mobilde üç satır şerit + üst çubuk ekranın ~%25'ini yemez.
- Tür ikonları + tek satır özet + 'Ayrıntı' çekmecesi; bakım için amber ve geri sayım.

**Görüntü notları:** Görüntüsü yok (demo veride aktif duyuru yok). Kod okumasıyla değerlendirildi.

### KABUK: Destek oturumu şeridi — Yok (şerit)

**Roller:** owner (platform desteği sanal üyeliği) · **Amaç:** Platform operatörü bir okulun panelinde destek oturumundayken kırmızı, kalıcı şeritle okul adı, kip (salt-okuma/düzenleme), bitiş saati ve kalan süreyi gösterir; panele dönüş ve oturumu kapatma eylemleri sunar.

**Dosyalar:** `apps/web/src/components/layout/destek-oturumu-seridi.tsx`, `apps/web/src/features/support-session/messages.ts`, `apps/web/src/features/support-session/use-destek-oturumu.ts`, `apps/web/src/hooks/use-organization.tsx`, `apps/web/src/components/layout/app-shell.tsx`

**Başlık şeridi:** açıklama yok; eylemler: —

**Gezinme:** sekmeler — (yok); alt gezinme: Yok. Okul kabuğunda ve platform kabuğunda (AdminShell) görünür.

**Bölümler (sırayla):**

1. Başlık 'Destek oturumu' + 'Okul: <ad>' + kip ('Salt-okuma' / 'Düzenleme açık' / 'Düzenleme onayı bekleniyor' / 'Düzenleme reddedildi') + 'Bitiş SS:DD (N dk)' + (salt-okumada) 'Kayıt değiştirilemez; tüm kayıtlar görüntülenebilir.'
2. Sağ: 'Panele dön' (okul kabuğunda) / 'Okula git' (platform kabuğunda) + 'Oturumu kapat' (ConfirmDialog: 'Destek oturumu kapatılsın mı?')
3. Hata: 'Destek oturumu durumu alınamadı' + 'Yenile'

**Eylemler:**

- **Panele dön / Okula git** (secondary; Şerit sağı): /admin ↔ / — koşul: Aktif destek oturumu
- **Oturumu kapat** (secondary; Şerit sağı): ConfirmDialog (danger) → endSupportSession → /admin/organizations/<id> — koşul: Aktif destek oturumu
- **Yenile** (secondary; Hata satırı): Oturum durumunu yeniden çeker — koşul: Durum sorgusu hata verdi

**Dört durum:** yükleniyor — Çizilmez.; boş — Aktif oturum yoksa şerit yok.; hata — Fail-visible: kırmızı şerit 'Destek oturumu durumu alınamadı' + 'Yenile'.; yetkisiz — Yalnız destek oturumunda görünür; operatör olmayan kullanıcıda hiç mount edilmez.

**Bulgular:**

- [düşük · gorsel] Altı bilgi parçası (başlık, okul, kip, bitiş, not, düğmeler) aynı ağırlıkta yan yana; 'Destek oturumu' dışında hiyerarşi yok, mobilde sarılan satırlar kalın bir kırmızı blok oluşturuyor. Süre azaldığında (ör. 5 dk altı) vurgu değişmiyor; kalan süre 30 sn'de bir tazelendiği için sayaç sıçrıyor. — kanıt: apps/web/src/components/layout/destek-oturumu-seridi.tsx — öneri: Okul adı + kip kalın/ilk satır, bitiş saati ikincil; son 5 dakikada amber→kırmızı ve 'Süreyi uzat' (izinliyse) eylemi.
- [düşük · ux] Kırmızı şerit 'hata/tehlike' dilinde ama normal çalışma durumunu bildiriyor; operatör bir okulda gezerken sürekli kırmızı bir alan görüyor (alarm yorgunluğu). Ayrıca 'Oturumu kapat' ve 'Panele dön' iki ayrı ikincil düğme: farkları ilk bakışta belirsiz. — kanıt: apps/web/src/components/layout/destek-oturumu-seridi.tsx · SERIT_SINIF; apps/web/src/features/support-session/messages.ts · serit — öneri: Normal durumda koyu mor/nötr 'platform kimliği' şeridi (kenar çubuğundaki Platform Desteği pili ile aynı aile), yalnız süre bitimine yakın ve hata durumlarında kırmızı; 'Oturumu kapat' tek, 'Panele dön' ayrı metin bağlantısı.

**Yeniden düzenleme fırsatları:**

- Tek satırlık, nötr (mor kimlik) şerit: 'Destek oturumu · <Okul> · Salt-okuma · 42 dk kaldı' + sağda 'Oturumu bitir ▾' (Panele dön / Kapat). Kırmızı yalnız süre bitimi/hata.
- Şeritleri tek sistem mesajı bölgesinde birleştir (bkz. platform duyuru şeridi).

**Görüntü notları:** Görüntüsü yok (destek oturumu senaryosu taranmadı). Kod okumasıyla değerlendirildi.

### KABUK: Deneme / abonelik şeritleri (TrialBanner + pano abonelik şeridi) — Yok (şerit / kart)

**Roller:** owner, admin · **Amaç:** Deneme süresi bitmek üzereyken (≤3 gün) tüm sayfalarda kalıcı bilgi şeridi; ayrıca panoda ödeme gecikmesi ya da yenileme yaklaşırken (≤7 gün) abonelik kartı.

**Dosyalar:** `apps/web/src/components/layout/app-shell.tsx`, `apps/web/src/features/subscription/api.ts`, `apps/web/src/features/subscription/messages.ts`, `apps/web/src/routes/dashboard.tsx`

**Başlık şeridi:** açıklama yok; eylemler: —

**Gezinme:** sekmeler — (yok); alt gezinme: Yok. TrialBanner Topbar'ın hemen üstünde; abonelik kartı panoda Dikkat Gerektirenler'den sonra.

**Bölümler (sırayla):**

1. TrialBanner (tam genişlik, amber): 'Deneme süreniz {tarih} tarihinde bitiyor.' (eylemsiz, kapatılamaz)
2. Pano abonelik kartı (Card): 'Okulunuzun abonelik ödemesi gecikti. Erişiminiz kesilmeden önce lütfen ödemenizi tamamlayın.' ya da 'Aboneliğiniz {tarih} tarihinde sona eriyor. Zamanında yenilemeyi unutmayın.' + (Kurucu) 'Aboneliği Görüntüle'

**Eylemler:**

- **Aboneliği Görüntüle** (secondary; Pano abonelik kartı): /settings/abonelik/plan — koşul: Yalnız Kurucu (ekran owner-only)

**Dört durum:** yükleniyor — Sessiz (şerit çizilmez).; boş — Koşul sağlanmıyorsa şerit/kart yok.; hata — Sessiz null (bilinçli).; yetkisiz — Yalnız Kurucu/Yönetici sorgular; Öğretmen/Veli/Muhasebe görmez.

**Bulgular:**

- [orta · ux] TrialBanner yalnız bilgi veriyor, eylemi yok (G18'de bağlantı kaldırılmış): deneme bitimine ≤3 gün kala Kurucu 'ne yapmalıyım?' sorusunu şeritten çözemiyor; Yönetici'ye gösteriliyor ama o plan sayfasına giremiyor (owner-only) ve kime haber vereceği söylenmiyor. — kanıt: apps/web/src/components/layout/app-shell.tsx · TrialBanner; apps/web/src/routes/dashboard.tsx · abonelikSeridi (yalnız owner linki) — öneri: Kurucuya 'Planı seç' bağlantısı; Yönetici'ye 'Kurucunuzla paylaşın' metni; şeride kapatma (gün boyu).
- [düşük · tutarlilik] İki farklı biçim (tam genişlik amber şerit ve beyaz Card), iki farklı eşik (≤3 gün / ≤7 gün veya gecikme) ve aynı içerik; ≤3 günde owner aynı bilgiyi hem şeritte hem panoda görüyor. Kart metni 'danger' renkli kalın yazı, şerit 'warning'. — kanıt: apps/web/src/features/subscription/api.ts · isTrialEndingSoon / isRenewalWarning — öneri: Tek 'abonelik durumu' bileşeni: ≤7 günde şerit (eylemli), gecikmede danger, pano kartı kalksın.

**Yeniden düzenleme fırsatları:**

- Şeritler tek sistem mesajı bölgesinde; abonelik mesajına 'Planı seç' / 'Ödemeyi bildir' birincil eylemi ve kalan gün sayacı.
- Kurucuya özel 'Abonelik' mini kartı panoda (kalan gün + plan), diğer rollerde yok.

**Görüntü notları:** Görüntüsü yok (demo abonelik uyarı eşiğinde değil). Kod okumasıyla değerlendirildi.

### KABUK: Veli mobil alt gezinme — Yok (nav; aria-label 'Alt gezinme')

**Roller:** parent · **Amaç:** Veli rolünde 768 px altında beş duraklı alt çubuk: Bugün, Günlük Akış, Mesajlar (rozetli), Ödemeler ve tüm menüyü açan Menü.

**Dosyalar:** `apps/web/src/components/layout/alt-gezinme.tsx`, `apps/web/src/components/layout/nav-items.ts`, `apps/web/src/features/parent-portal/rotalar.ts`, `apps/web/src/hooks/use-kart-gorunumu.ts`, `apps/web/src/hooks/use-okunmamis-rozet.ts`, `apps/web/src/components/layout/sidebar-badge.tsx`, `apps/web/src/components/ui/sheet.tsx`

**Başlık şeridi:** açıklama yok; eylemler: —

**Gezinme:** sekmeler — (yok); alt gezinme: Bu bileşenin kendisi alt gezinme: grid 5 sütun, sticky alt; ≥768 px ve veli dışı roller için hiç çizilmez.

**Bölümler (sırayla):**

1. Durak 1: Bugün (/portal/parent) · Durak 2: Günlük Akış · Durak 3: Mesajlar (okunmamış mesaj rozeti) · Durak 4: Ödemeler
2. Durak 5: Menü → sol çekmece (Ana menü başlığı + gerçek Sidebar, 13 veli bağlantısı)

**Eylemler:**

- **Bugün / Günlük Akış / Mesajlar / Ödemeler** (link; Alt çubuk): /portal/parent, …/gunluk-akis, …/mesajlar, …/odemeler; aktif durak accent renkli, aria-current=page — koşul: Veli + <768 px
- **Menü** (ghost; Alt çubuk, 5. durak): Çekmeceyi açar (kalan 8 alt sayfa + Yardım Merkezi) — koşul: Veli + <768 px

**Dört durum:** yükleniyor — Rozet gelene kadar rozetsiz.; boş — Rozet 0 ise çizilmez.; hata — Rozet sorgusu hatasında rozet görünmez.; yetkisiz — Veli dışı rollerde ve ≥768 px'te null.

**Bulgular:**

- [orta · bilgi-mimarisi] Velinin en kritik eylemi 'Mazeret Bildir' ('Devamsızlık & Mazeret' menü içinde) alt çubukta yok; çubuk dört okuma sayfasını öne çıkarıyor. Üst çubuktaki hamburger ve alt çubuktaki 'Menü' aynı çekmeceyi açıyor (iki kapı); telefonda ayrıca 13 satırı arayan Ara düğmesi duruyor. — kanıt: apps/web/src/features/parent-portal/rotalar.ts · ALT_GEZINME_SLUGLARI; tarama-acik/veli/portal_parent-375.jpeg (üstte hamburger+Ara+?+zil+avatar, altta Menü) — öneri: Duraklar: Bugün · Akış · Mesajlar · Ödemeler · Daha fazla ve ortada 'Mazeret' kısayolu; veli için üst çubuktaki hamburger ve Ara düğmesini kaldır.
- [düşük · gorsel] Aktif durak yalnız renk (accent) ile işaretli; üst çizgi/dolgu/pill yok, 'Menü' hiç aktif görünmez (kalan sayfalardayken bile). Etiketler 12 px. Rozet etiketin ALTINA yığılıyor (flex-col, ml-0): rozetli 'Mesajlar' hücresi uzayıp diğer durakların ikon hizasını bozabilir. — kanıt: apps/web/src/components/layout/alt-gezinme.tsx · DURAK_AKTIF, SidebarBadge className='ml-0' — öneri: Aktif durak için üstte kalın çizgi ya da pill; rozet ikonun sağ üst köşesine bindirilsin; 'Menü' durağı Menü'deki sayfalardayken aktif görünsün.
- [düşük · tutarlilik] İki çekmece iki yerleşim: Topbar'daki çekmece Sidebar'ı iç boşluklu beyaz sayfada 'kart içinde yeşil kart' olarak gösteriyor, alt gezinmedeki çekmece kenarlara taşırıyor (-mx-6 -mb-6). Aynı Sidebar iki farklı çerçevede. — kanıt: apps/web/src/components/layout/topbar.tsx · SheetContent + Sidebar className='mt-4 w-full'; apps/web/src/components/layout/alt-gezinme.tsx · div '-mx-6 -mb-6' — öneri: Tek 'MobilMenu' çekmecesi bileşeni (tam yükseklik, kenara taşan) ve iki tetikleyici aynı bileşeni açsın.

**Yeniden düzenleme fırsatları:**

- Alt çubuk: 4 durak + 'Daha fazla' (çekmece) ve belirgin 'Mazeret Bildir' eylemi; aktif durak pill'li; rozet ikon köşesinde.
- Veli üst çubuğu sadeleşir: sol okul/çocuk adı, sağ zil + avatar; hamburger ve Ara kalkar (menü yalnız alt çubukta).
- Veli için Bugün ekranında çocuk seçici üstte sabit (çok çocuklu aile).

**Görüntü notları:** Veli 375 açık/koyu: tam sayfa görüntüde alt çubuk (Bugün aktif yeşil; Günlük Akış, Mesajlar, Ödemeler gri; Menü) ilk ekranın altında sticky olarak ortadaki içeriğin üstüne biniyor görünüyor — tam sayfa yakalamanın sticky artefaktı, gerçek kullanımda sayfa sonunda akışta yer kaplıyor. Demo velide okunmamış mesaj 0: rozet görünmedi. 768'de alt çubuk yok (hamburger + okul adı + Ara/?/zil/avatar).

### KABUK: Mobil menü çekmecesi (sol Sheet) — Yok (Dialog başlığı 'Ana menü')

**Roller:** owner, admin, teacher, accounting, parent · **Amaç:** lg (1024 px) altında kalıcı menü yerine sol çekmece: başlık, (2+ kampüslüde) kampüs seçici ve rolün tam Sidebar ağacı.

**Dosyalar:** `apps/web/src/components/layout/topbar.tsx`, `apps/web/src/components/layout/alt-gezinme.tsx`, `apps/web/src/components/layout/sidebar.tsx`, `apps/web/src/components/ui/sheet.tsx`

**Başlık şeridi:** açıklama yok; eylemler: —

**Gezinme:** sekmeler — (yok); alt gezinme: Hamburger (Topbar) ya da Menü durağı (veli alt gezinme) açar; bağlantıya tıklayınca kapanır; X ve overlay ile kapanır.

**Bölümler (sırayla):**

1. SheetHeader: 'Ana menü' (SheetTitle) + sağ üst Kapat (X)
2. 2+ kampüslü okulda: kampüs seçici
3. Sidebar (marka başlığı, kategoriler, alt kart: kullanıcı, tema anahtarı, telif)

**Eylemler:**

- **Kapat (X)** (ikon; Sağ üst): Çekmeceyi kapatır
- **Menü bağlantıları** (link; İçerik): Rotaya gider ve çekmeceyi kapatır — koşul: Rol ağacı

**Dört durum:** yükleniyor — Statik.; boş — Yok.; hata — Yok.; yetkisiz — Rol ağacı süzgeci.

**Bulgular:**

- [düşük · gorsel] Çekmece başlığı 'Ana menü' ile hemen altındaki Sidebar marka başlığı ('İLK ADIM PORTAL' + logo) iki başlık gibi üst üste biniyor; yeşil Sidebar beyaz çekmece içinde iç boşlukla 'kart içinde kart' duruyor (kod okuması). Kurucu için çekmece 30+ satır; tema anahtarı ve çıkış yolu en altta. — kanıt: apps/web/src/components/layout/topbar.tsx · SheetContent/SheetHeader + Sidebar; apps/web/src/components/ui/sheet.tsx · p-6 — öneri: Çekmecede Sidebar kenardan kenara, başlık yok (marka bloğu zaten başlık); en üste okul/kampüs, en alta kullanıcı + Çıkış; tema profil menüsüne.
- [düşük · ux] Çekmece açıkken kampüs seçici yalnız burada olduğundan, kampüsü değiştiren kullanıcı çekmeceyi kapatıp etkiyi sayfada görüyor; mobil üst çubukta aktif kampüs görünmüyor. — kanıt: apps/web/src/components/layout/topbar.tsx · locations.length > 1 (çekmece içi KampusSecici) — öneri: Üst çubukta aktif kampüs çipi; seçici onu açan küçük çekmece/alt sayfa.

**Yeniden düzenleme fırsatları:**

- Tek MobilMenu bileşeni: tam yükseklik, kenara taşan, ilk satırda okul + kampüs, rol menüsü, altta kullanıcı + Çıkış; tema ve yardım profil menüsünden.
- Uzun yönetici menüsü mobilde akordeon (yalnız aktif grup açık) ve arama kutusu (komut kutusu) çekmecenin üstünde.

**Görüntü notları:** Açık çekmece görüntüsü yok (taramada yalnız kapalı durum). Kod okumasıyla değerlendirildi.

### KABUK: İskelet (AppShell) ve rota koruyucuları — Yok (iskelet; <main id='icerik'> içeriğe atlama hedefi)

**Roller:** owner, admin, teacher, accounting, parent · **Amaç:** Giriş sonrası tüm okul ekranlarının üzerinde durduğu iskelet: şeritler → Topbar → <main> (Outlet) → veli alt gezinme; Toaster ve komut kutusu tek mount; guard zinciri oturum, üyelik, abonelik ve rol kapılarını sırayla uygular.

**Dosyalar:** `apps/web/src/components/layout/app-shell.tsx`, `apps/web/src/components/layout/page-container.tsx`, `apps/web/src/routes/router.tsx`, `apps/web/src/routes/guards.tsx`, `apps/web/src/routes/route-messages.ts`, `apps/web/src/main.tsx`, `apps/web/src/providers.tsx`, `apps/web/index.html`, `apps/web/src/hooks/use-session.tsx`, `apps/web/src/hooks/use-organization.tsx`, `apps/web/src/hooks/use-permission.ts`

**Başlık şeridi:** açıklama yok; eylemler: —

**Gezinme:** sekmeler — (yok); alt gezinme: Zincir: RedirectIfAuth (/login, /register, /forgot-password) · açık auth sayfaları · RequireAuth → (AuthLayout: /no-organization, /organization-suspended, /subscription-expired, /auth/dogrulama) → MfaChallengeGate → (/auth/sifre-yenile, /auth/hukuki-onay) → GirisSonrasiKapi → /onboarding, RequireOrg → RequireActiveSubscription → AppShell → [/portal/parent(+11), /settings/hesabim, /help] + RequireStaff → [/, /children, /fees…, /settings] + RequireNotAccounting → [diğer personel rotaları]; /admin ağacı ayrı; herkese açık /dogrula, /kura, /on-kayit, /hukuki; '*' → bulunamadı.

**Bölümler (sırayla):**

1. Atlama bağlantısı 'İçeriğe atla' (sr-only; odakta görünür) → <main id='icerik' tabIndex=-1>
2. Masaüstü <aside> (lg+, inert gizlenebilir) + sağ sütun: PlatformDuyuruSeridi → DestekOturumuSeridi → TrialBanner → Topbar → main → AltGezinme
3. Toaster (tek mount) + KomutKutusu (lazy, Ctrl/⌘+K)
4. FullPageLoading: ortalanmış 3 çubuklu iskelet (role=status 'Yükleniyor') — tüm lazy rotaların ortak fallback'i
5. Tam sayfa hata ekranları: UyelikGuardHatasi ('Okul bilgin yüklenemedi' + 'Tekrar dene'), SubscriptionGuardError (+ 'Tekrar dene')
6. Yönlendirmeler: anonim → /login (ya da /admin/login); oturumlu /login → önceki konum ya da '/'; üyelik yok → /no-organization; askıda → /organization-suspended; süresi bitmiş → /subscription-expired; veli personel rotasında → /portal/parent; muhasebe yasak rotada → '/'

**Eylemler:**

- **İçeriğe atla** (link; İlk Tab durağı): #icerik'e odaklanır (WCAG 2.4.1)
- **Tekrar dene** (primary; Üyelik / abonelik guard hata ekranları): İlgili sorguyu yeniler — koşul: Hata

**Dört durum:** yükleniyor — FullPageLoading (min-h-dvh, ortalı 3 iskelet çubuğu) hem guard beklerken hem her lazy rota/AppShell chunk'ı için aynı fallback; kabuk içinde de <main>'e tam ekran yükseklikte blok ekler.; boş — Yok.; hata — Üyelik hatası: 'Okul bilgin yüklenemedi / Bağlantıda bir sorun oldu…' + Tekrar dene (fail-closed). Abonelik sorgusu hatası: tam sayfa hata + Tekrar dene. Genel render/chunk hatası için hata sınırı YOK (aşağıdaki bulgu).; yetkisiz — Rol kapıları sessiz yönlendirme yapar (veli → /portal/parent, muhasebe → '/'); açıklama/toast yok.

**Bulgular:**

- [yüksek · islev] Uygulamada genel hata sınırı yok (router errorElement / ErrorBoundary tanımlı değil; main.tsx yorumu bunu belirtiyor). Bir ekranda yakalanmamış render hatası ya da dağıtım sonrası eski sekmede 'lazy modül yüklenemedi' hatası oluşursa kullanıcı React Router'ın varsayılan İngilizce hata sayfasını (ya da beyaz ekranı) görür. 404 için güzel bir ekran var, çökme için yok. Rotaların tamamı React.lazy olduğundan her yeni dağıtımdan sonra açık duran sekmelerde (hash'li dosya adı değiştiği için) bayat chunk hatası kaçınılmaz. — kanıt: apps/web/src/main.tsx (yorum: ErrorBoundary yok); apps/web/src/routes/router.tsx (errorElement yok; lazy rotalar); apps/web/src/features/kura-public/components/sahne-hata-siniri.tsx (yalnız kura sahnesinde yerel sınır) — öneri: Kök rotaya errorElement + Türkçe 'Bir şeyler ters gitti' ekranı (Yeniden yükle, Genel Durum'a dön, hata kimliği/Sentry olay no); chunk yükleme hatasında 'Yeni sürüm yayında, sayfayı yenileyin' ve otomatik tek seferlik yenileme.
- [yüksek · erisilebilirlik] Sekme/pencere başlığı hiç değişmiyor: index.html'deki 'İLK ADIM PORTAL — Okul Yönetim Sistemi' her rotada aynı (document.title yalnız yazdırmada geçici değişiyor). Çok sekmeli kullanımda (sekreter aynı anda Aidatlar + Yoklama açık) sekmeler ayırt edilemiyor, tarayıcı geçmişinde hepsi aynı, ekran okuyucu rota değişimini başlıktan duyamıyor (WCAG 2.4.2 Seviye A). Rota değişiminde odak/duyuru yönetimi de yok. — kanıt: apps/web/index.html · <title>; apps/web/src/lib/print.ts (tek document.title kullanımı); apps/web/src/components/layout/app-shell.tsx (rota değişiminde odak taşımıyor) — öneri: PageContainer'dan beslenen useDocumentTitle ('Yoklama · Demo Anaokulu · İLK ADIM PORTAL'); okunmamış varsa '(3)' öneki; rota değişiminde H1'e odak ya da role=status duyuru.
- [orta · ux] Rol kapıları sessiz: muhasebe yasak sayfaya girince hiçbir mesaj olmadan '/'e atılıyor (dashboard'daki 'Tümünü Gör' bağlantısı bu döngüyü üretiyor); veli personel adresine girince /portal/parent. Kullanıcı neden yönlendirildiğini bilmiyor. — kanıt: apps/web/src/routes/guards.tsx · RequireNotAccounting, RequireStaff (Navigate, mesajsız) — öneri: Yönlendirmeyle birlikte kısa toast ('Bu sayfa rolünüze açık değil') ya da hedef sayfada UnauthorizedState; menüde olmayan bağlantı üretmeyen bekçi.
- [düşük · performans-algisi] Girişten panoya üç ayrı iskelet aşaması: guard'ların ortak FullPageLoading'i → AppShell lazy chunk'ı → rota lazy chunk'ı → pano veri iskeleti. Fallback içeriğe benzemeyen, ekran ortasında üç çubuk; ayrıca min-h-dvh olduğundan kabuk içinde <main>'e tam ekran yükseklik ekleyip anlık kaydırma çubuğu/sıçrama üretebilir (kod okuması). — kanıt: apps/web/src/routes/guards.tsx · FullPageLoading; apps/web/src/routes/router.tsx · suspended() — öneri: Kabuk içindeki rotalar için min-h-dvh'siz, içerik biçimli fallback (başlık + kart iskeleti); AppShell'i giriş sonrası önceden ısıt (prefetch).
- [düşük · bilgi-mimarisi] Kodda çok okullu üyelik destekleniyor (setActiveOrganization, 'X okuluna erişiminiz kapatıldı' bildirimi) ama arayüzde okul değiştirici yok. Onboarding yalnız ilk okul için tek-okul kuralıyla (G48) kapatılmış; davet yolu ikinci üyeliği engellemiyor. İkinci okula davet edilen kişi okullar arasında geçemez. — kanıt: apps/web/src/hooks/use-organization.tsx · setActiveOrganization (arayüzde tüketicisi yok); apps/web/src/routes/onboarding.tsx (G48 tek okul notu) — öneri: Ürün kararı: ya davet kabulünde ikinci üyeliği engelle ya da profil menüsüne 'Okul değiştir' ekle (kullanıcı kararı gerekir).

**Yeniden düzenleme fırsatları:**

- Kök errorElement + 'sürüm güncellendi' algısı; hata ekranı marka diliyle, hata kimliği ve 'Destek talebi aç' bağlantısıyla.
- useDocumentTitle + rota değişiminde odak/duyuru; sekme başlığında okunmamış sayısı.
- Kabuk içi fallback: sayfa başlığı + iki kart biçimli iskelet; tam ekran FullPageLoading yalnız oturum çözülürken.
- Rol kapıları için tek 'Bu sayfa rolünüze açık değil' ekranı (menüye dönüş bağlantılı) ve yasak hedefe bağlantı üretmeyi engelleyen bekçi testi.

**Görüntü notları:** Görüntüde iskelet: 1280'de sol kenar çubuğu + üst çubuk + içerik (max-w-6xl); 768/375'te kenar çubuğu yok; yatay taşma 0, konsol hatası 0, her sayfada tek H1 (metrics.json). Atlama bağlantısı 1x1 olarak ölçülmüş (sr-only), odakta görünür.

### * — Sayfa bulunamadı (sr-only <h1>; görünen başlık <p>)

**Roller:** herkes (oturumlu ya da oturumsuz) · **Amaç:** Tanımsız bir adrese giden kullanıcıya Türkçe, kabuksuz bir 'sayfa bulunamadı' ekranı gösterir ve '/'e döndürür.

**Dosyalar:** `apps/web/src/routes/not-found.tsx`, `apps/web/src/routes/route-messages.ts`, `apps/web/src/routes/router.tsx`, `apps/web/src/components/layout/public-tema-dugmesi.tsx`, `apps/web/src/components/brand/Logo.tsx`, `apps/web/src/components/ui/empty-state.tsx`

**Başlık şeridi:** açıklama var — "Aradığın sayfa taşınmış, kaldırılmış ya da hiç var olmamış olabilir."; eylemler: Genel Durum’a dön (primary)

**Gezinme:** sekmeler — (yok); alt gezinme: Yok. Kabuk (kenar çubuğu/üst çubuk) hiç çizilmez; yalnız sağ üstte tema pili ve 'Genel Durum’a dön' düğmesi.

**Bölümler (sırayla):**

1. Sağ üstte PublicTemaDugmesi ('Gündüz'/'Gece' pili, max-w-sm kutunun sağına hizalı)
2. Marka: logo (56 px) + 'İLK ADIM PORTAL'
3. EmptyState: ikon (SearchX) + 'Sayfa bulunamadı' + açıklama + 'Genel Durum’a dön' düğmesi (/'e Link)

**Eylemler:**

- **Genel Durum’a dön** (primary; Ekran ortası): '/'e gider; oradan guard zinciri kullanıcıyı doğru yere (login / no-organization / pano / veli portalı) yönlendirir — koşul: Her durumda
- **Gündüz / Gece** (secondary; Sağ üst pil): Temayı değiştirir

**Dört durum:** yükleniyor — Lazy chunk için ortak FullPageLoading iskeleti.; boş — Ekranın kendisi 'bulunamadı' durumudur.; hata — Yok (statik ekran). Genel çökme için ayrı bir hata ekranı YOK (bkz. İskelet kaydı).; yetkisiz — Yok; oturum durumundan bağımsız aynı ekran.

**Bulgular:**

- [orta · metin] Düğme 'Genel Durum’a dön' oturumsuz ziyaretçi için yanlış: 'Genel Durum' giriş gerektiren pano; tıklayınca /login'e düşer. Veli için de '/' hemen /portal/parent'a yönleniyor ('Genel Durum' diye bir ekranı yok). Etiket yalnız personel için doğru. — kanıt: apps/web/src/routes/route-messages.ts · ROTA_METIN.bulunamadi.paneleDon; tarama-acik/anonim/olmayan-sayfa-1280.jpeg — öneri: Oturuma/role göre etiket: oturumsuz 'Giriş sayfasına dön', veli 'Bugün'e dön', personel 'Genel Durum’a dön'; ya da nötr 'Ana sayfaya dön'.
- [orta · ux] Ekran çıkmaz bir ara sayfa: tek eylem '/'e dönmek. Geri dön (history), arama, Yardım Merkezi, 'bir sorun olduğunu düşünüyorsanız destek' bağlantısı yok; yanlış yazılmış adres gösterilmiyor. Oturumlu kullanıcı kenar çubuğunu/üst çubuğu kaybedip bağımsız bir sayfaya düşüyor (kabuk dışı rota). — kanıt: apps/web/src/routes/router.tsx · { path: '*' } ağaçların dışında; apps/web/src/routes/not-found.tsx — öneri: Oturumlu kullanıcıya bulunamadı ekranını AppShell içinde göster; 'Geri dön' (ikincil) + 'Ana sayfa' (birincil) + 'Yardım Merkezi'nde ara'; istenen yolu küçük metin olarak yaz.
- [düşük · metin] Hitap tutarsız: 'Aradığın sayfa…' ('sen') oysa ürün diliyle 'siz' ('Hoş geldiniz', Yardım Merkezi). Aynı eski 'sen' kalıntısı 'Okul bilgin yüklenemedi' ve 'Faturaları görüntülemek için tıkla' metinlerinde de var; G93 'siz/hitapsız' kararından geriye kalan üç yer. — kanıt: apps/web/src/routes/route-messages.ts · bulunamadi.aciklama, uyelikHatasi; apps/web/src/features/dashboard/messages.ts · aidat.gecikenIncele — öneri: 'Aradığınız sayfa taşınmış, kaldırılmış ya da hiç var olmamış olabilir.'; üç metni tek commit'te 'siz'/hitapsıza çek.
- [düşük · gorsel] Tema pili sayfanın sağ üst köşesinde değil, max-w-sm kutunun sağ kenarında (1280'de ekranın ortasına yakın) yüzer gibi duruyor; marka bloğu ile mesaj arasında geniş boşluk, kompozisyon dağınık. Görünür başlık <p>; gerçek <h1> sr-only (ekran okuyucu doğru, ama görsel hiyerarşi başlıksız). — kanıt: tarama-acik/anonim/olmayan-sayfa-1280.jpeg; apps/web/src/routes/not-found.tsx — öneri: Tema pilini ekran köşesine al; ikon + büyük başlık + açıklama + eylem tek dikey blokta ve logo küçük üst köşede.
- [düşük · tutarlilik] Koyu tema 404 görüntüsü yok (taramada anonim koyu yakalanmamış); kod token tabanlı olduğundan çalışması beklenir ama doğrulanmadı. Hata sınıfında 404 dışındaki durumlar (403, 500, çevrimdışı) için eşdeğer ekran yok. — kanıt: tarama-koyu/ (anonim klasörü yok); apps/web/src/routes/not-found.tsx — öneri: 404, 'Erişim yok', 'Beklenmeyen hata' ve 'Çevrimdışı' ekranlarını tek EmptyState kalıbında aynı kabuk içinde topla; her ikisi iki temada görüntü taramasına girsin.

**Yeniden düzenleme fırsatları:**

- Kabuk-içi 404: oturumlu kullanıcıda menü/üst çubuk kalır, içerik alanında ikon + 'Sayfa bulunamadı' + istenen yol + [Geri dön] [Genel Durum] + 'Yardım Merkezi'nde ara'; oturumsuzda sadeleştirilmiş marka sayfası ve 'Giriş yap'.
- Hata ailesi: 404 / erişim yok / beklenmeyen hata / çevrimdışı aynı bileşenle; her birinde destek kodu (Sentry olay no) ve 'Destek talebi aç'.
- Yanlış yazılmış adres için en yakın menü öğesi önerisi ('Aidatlar mı demek istediniz?') — komut kutusu arama mantığı yeniden kullanılır.

**Görüntü notları:** Açık 1280/375 (anonim): açık nane zemin, ortada logo + 'İLK ADIM PORTAL', ikonlu başlık, açıklama, yeşil 'Genel Durum’a dön'; tema pili 1280'de ekran ortasına yakın yüzüyor, 375'te sağ üstte. Koyu görüntü ve 768 yok/bakılmadı (768 açık dosya var, 1280 ile aynı yapı beklenir).

