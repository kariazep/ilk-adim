# P14 — Platform yönetimi (/admin): genel bakış, okullar, okul detayı (Özet · Abonelik · Kullanıcılar · İşlem Geçmişi · Kullanım), paketler, talepler, destek kuyruğu ve detayı, destek oturumları, denetim kayıtları, duyurular, eğilimler, sistem durumu, e-postalar; AdminShell

> G113 keşif envanteri · 2026-10-19 · Sonnet 5.5 (max efor) salt-okuma denetimi, Opus 5.5 sentezi ayrı (tasarım belgesi §2.3). Okunan dosya: 111 · bakılan görüntü: 11 · ekran: 14 · bulgu: 92. Bu belge tarihli bir kayıttır (bulgular doğrulanmadan plana girmez; çürütme aşaması tasarım belgesinde).

## Ortak desenler

- [İYİ · durum] Dört durum disiplini: 13 rotanın 11'i yükleniyor (iskelet, spinner değil) · boş · hata (+ Tekrar dene) · yetkisiz (ortak YetkisizTamSayfa ya da UnauthorizedState) ayrımını yapıyor; hata metinleri sade Türkçe ve kodlardan eşleniyor (mapPlatformAdminError, mapDuyuruError, mapSupportSessionError). Eksik: Genel Bakış (index.tsx) ve Destek detayı (support/detail.tsx) yetkisiz dalı taşımıyor (grep: yetkisizMi/YetkisizTamSayfa yok).
- [İYİ · liste] Liste altyapısı sağlam: AdminTablo → VeriTablosu (tablo ↔ kart dönüşümü <768 px, scope=col, aria-sort, role=list), ortak useImlecliListe (mikrosaniye hassas imleç, yarış korumalı 'Daha fazla göster'), süzgeç/sekme/sıralama URL'de (?durum ?arama ?sirala ?yon ?kapsam ?islem ?aktor ?baslangic ?bitis ?sekme ?okul ?ay): paylaşılabilir bağlantı ve çalışan geri tuşu.
- [İYİ · güvenlik/ux] Riskli eylemler özenle sarılmış: ConfirmDialog (danger tonu) + etkiyi anlatan cümle (askıya alma, talep/oturum kapatma), kill-switch'te önizlemeli onay ('N destek oturumu kapanacak: okul adları'), destek oturumu başlatmada zorunlu gerekçe + sayaç + süre/mod/'okul görür'/gizlilik bilgisi + 30 dk soğuma açıklaması + kalıcı kırmızı şerit; toplu eylemler hepsi-ya-hiç, etkilenen kayıt listesi gösteriyor, 50 tavanlı, uygun kayıt yokken disabled + neden metni; plan kaydında iki aşamalı 'tüm okulları etkiler' onayı.
- [İYİ · kod/i18n] Metinlerin tamamı tek sözlükte (features/platform-admin/messages.ts, platform-duyuru/messages.ts); grep: ham hex, [Npx], dark: öneki, ham button/input yok; ortak hook'lar (useImlecliListe, useSatirSecimi, useExcelAktar) ve erişilebilirlik temelleri (atlama bağlantısı, odak halkaları, aria-current, aria-sort, sr-only ikinci kanal, role=status/alert, md butonlarda 44 px hedef, Sheet/Dialog başlıkları).
- [İYİ · mobil] 375 px önlemleri uygulanmış (G60-D1/G74/G93-G): sekme şeridi yatay kaydırma, tablo→kart, Dialog inset-x-4, lg altında Sheet menü. Ama kart yoğunluğu düşük: okul kabuğunda 27 kartlık liste 375 px'te ≈ 6.614 px (tarama-acik/yonetici/children-375.jpeg, aynı VeriKarti); 50 okullu platform listesi operatör için çok uzun kaydırma.
- [KÖTÜ · durum-sinyali] Aynı durum farklı renk / yanlış renk: iptal edilmiş okul YEŞİL rozet (Okullar tablo+kart, Okul detayı başlığı: yalnız suspended → danger, kalan hepsi success); Genel Bakış 'Süresi Dolan' satırında Aktif/İptal Edildi mavi (info) iken Okullar'da yeşil/gri; destek oturumu modunda Salt-okuma, Reddedildi ve Onay bekleniyor aynı warning; Paketler'de 'Yayında değil' warning. Çözüm: features/platform-admin/durum-tonlari.ts tek sözlük (organizationStatus, subscriptionStatus, requestStatus, ticketStatus, oturumModu, paketYayini) + her Record<Durum, BadgeTone> için tam-kapsama testi.
- [KÖTÜ · düğme-hiyerarşisi] Eylem düğmelerinin çoğu secondary sm: Okul detayı başlığında 5 eşit düğme, Talepler satırında 3, Paketler kartında 3 tam genişlik; birincil (primary) yalnız 'Yeni ...' ve onay düğmelerinde. Yıkıcı eylemler (Askıya Al, Sil, Reddet, Kapat, Talebi kapat, Yayından kaldır) yalnız Duyurular ve Destek oturumları'nda dangerSecondary, diğer her yerde sıradan secondary. Satır başına 2–4 aynı ağırlıkta düğme. Çözüm: satır eylemleri ⋯ menüsüne, yıkıcılar menüde ayrı bölüm + danger rengi, sayfa başına tek primary. Okul tarafında aynı kalıp doğru uygulanmış: Öğrenci detayı başlığında yıkıcı 'Öğrenciyi Arşivle' dangerSecondary (tarama-acik/yonetici/children_id-1280.jpeg); platformda Okul detayı 'Askıya Al'ı sıradan secondary.
- [KÖTÜ · tutarlılık] El yapımı kategori pilleri: requests.tsx (Tür), support/index.tsx + detail.tsx (Kategori), announcements.tsx (TUR_SINIFI: rounded-lg px-2 sky/amber/purple), audit-listesi.tsx (Destek oturumu, ROZET_BICIM), admin-shell.tsx (kimlik pili) — beş ayrı class dizisi, üç geometri; tek mor ton dört ayrı anlamda (platform kimliği, talep türü, destek kategorisi, bakım türü / oturum). Çözüm: components/ui/kategori-etiketi.tsx (accent token eşlemeli, Badge'in 5 tone kuralı genişletilmeden) + her anlama ayrı accent (sky, amber, pink, blue zaten tanımlı).
- [KÖTÜ · tutarlılık] Sayfa kapsayıcısı 14 kopya: 'mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 p-6'. PageContainer'ın G28 kararı (mobilde p-4, md:p-6, animate-fadeIn) admin'e uygulanmamış: 375 px'te 24 px kenar, geçiş animasyonu yok; detaylar max-w-4xl/6xl karışık; breadcrumb yok, geri bağlantısı yalnız iki detayda. 5/13 sayfada açıklama yok (Genel Bakış, Okullar, Paketler, Talepler, Destek), diğerlerinde var.
- [KÖTÜ · form] Diyalog formları tutarsız: Vazgeç düğmesi yalnız bir kısmında (toplu diyaloglar, duyuru formu, oturum başlat, ConfirmDialog); Uzat, Paket Değiştir, Plan formu, Okul aç ve Talep sonucu diyaloglarında yalnız tek eylem düğmesi + X. Tarih girişi üç biçim (DatePicker, native type=date [Okul aç, Denetim], native type=time); karakter sayacı yalnız oturum gerekçesinde; uzun formlar (Plan 15 alan, Okul aç 8 alan) bölümsüz tek sütun + iç kaydırma (max-h-[70vh]); DatePicker placeholder'ı 'Tarih seç' ui bileşeninde sabit (i18n dışı); toplu diyaloglarda DialogDescription yok (Radix 'Missing Description' uyarısı).
- [KÖTÜ · ortak-diyalog] Uzat / Paket Değiştir / Özellikler diyalogları dört ekranda ortak (Genel Bakış, Okullar, Okul detayı, Talepler): Uzat mevcut bitişi göstermiyor ve '+7 gün / +1 ay' hızlı seçimi yok (toplu akışta Gün alanı var, tekilde yok); Paket Değiştir mevcut paketi söylemiyor ve 'Mevcut özellik ayrıcalıkları sıfırlanır' sonucunu yalnız açıklama satırında veriyor; Özellikler her seçimde ANINDA kaydediyor, 'Plan Varsayılanı' paketin açık mı kapalı mı olduğunu söylemiyor, açıklama 'geçici' diyor ama bitiş mekanizması yok (setFeatureOverride süre almıyor).
- [KÖTÜ · dışa-aktarma] Okullar, Talepler, Denetim'de el yapımı 'Excel'e aktar' (secondary + indirme ikonu, useExcelAktar → EF export, audit kaydıyla). G109 DisaAktarMenusu (Excel/CSV/PDF, ortak kilit/odak/PDF alanı) bu üç ekranı kapsamıyor — oysa menü `excelIndir` ile sunucu üretimini zaten destekliyor. Konum da tutarsız: Okullar/Talepler başlıkta, Denetim (ve Okul detayı sekmesi) filtre şeridinin altında.
- [KÖTÜ · liste-ergonomisi] Arama/süzgeç/sıralama eksik ve ekrandan ekrana değişken (Okullar arama+durum+sıralama; Talepler yalnız durum; Destek yalnız durum; E-postalar yalnız durum ve URL'siz; Denetim 5 süzgeç; Oturumlar süzgeçsiz). Hiçbir listede toplam sayı yok; satır tıklama/önizleme yok (yalnız ad bağlantısı); uzun satır içi metinler (Okul Notu, Gerekçe, Hata mesajı, Duyuru başlığı) max-w + truncate + yalnız title ipucuyla kesiliyor — klavye/dokunmatikte okunamıyor; 'yaş/bekleme süresi' sütunu yok, tarihler mutlak (GG.AA.YYYY SS:DD); ilk yüklemede süzgeç şeridi çizilmeyip veri gelince beliriyor (yer kayması).
- [KÖTÜ · sekme-dili] Okul detayında sayfa-düzeyi 5 sekme Radix Tabs; teknik-mimari §9.4 md.13 sayfa-düzeyi sekme için SekmeCubugu der ama okul tarafı Öğrenci detayı da aynı Tabs segmentini kullanıyor (tarama-acik/yonetici/children_id-1280.jpeg) — kural lafzı ile uygulama tüm üründe ayrışmış (karar: kuralı ya da ekranları güncelle). Talepler/Destek/Duyurular durum süzgeci de aynı Tabs (elle role=tabpanel + aria-controls ile tek panele bağlanmış; okul tarafındaki Destek süzgeciyle aynı kalıp, yani tutarlı ama sayaçsız); E-postalar Select. Sayaçlı segment bileşeni yok.
- [KÖTÜ · erişilebilirlik/görsel] Tema v2 kabulleri /admin'de hissediliyor: form alanı ve kart kenarlığı 1.24:1 (açık) / 1.20:1 (koyu) — G101 yalnız Button secondary'yi güçlendirdi, Input/SelectTrigger/Checkbox kenarlığı (border-natural-border) aynı; sidebar aktif öğe zemini 1.26:1; text (#45534B) ile text-secondary (#44544A) neredeyse aynı → hiyerarşi yalnız ağırlık/boyutla; 12 px muted dipnot yoğunluğu; sidebar yeşili (#0F8743) + yaprak dokusu + koyu temada teal→kahverengi ışıma. Bunlar 'prototip bire-bir' kararının ürünü: değiştirmek kullanıcı kararı.
- [KÖTÜ · bilgi-mimarisi] Sayıları açıklayan dipnotlar: MRR dipnotu, Dağılım dipnotu ('Aktif Abonelik' ≠ dağılımdaki 'Aktif'), Destek kuyruğu dipnotu ('Açık' ≠ 'Yanıt bekleyen'), Eğilimler 'yaklaşık' notu — veri modeli tutarsızlığı 12 px soluk metinle arayüze taşınmış. Çözüm: tanım birliği (Süresi geçmiş ayrı dilim, Yanıt bekleyen ayrı sekme) + (i) bilgi baloncuğu.
- [KÖTÜ · bilgi-gizli] Veride olup ekrana çıkmayanlar: talep resolutionNote/resolvedAt (yalnız Excel'de), mevcutBitis (yalnız diyalogda), duyuru createdByEmail/updatedAt, denetim entityId, e-posta kuyruğu saglayiciId, okul şehir/telefon/adres (hiç alınmıyor). Karar bağlamı gerektiren her listede (Talepler, Denetim, Oturumlar geçmişi, E-postalar) asıl soru ('neden/ne/kime') cevapsız.
- [KÖTÜ · terminoloji] Plan/Paket (kolon 'Plan', H1 'Paketler', '{plan} Planını Düzenle', 'Henüz plan yok'); Çocuk/Öğrenci (Sistem Hacim 'Çocuk'); Oturumlar/Destek Oturumları; 'Deneme' hem trial hem gönderim denemesi; 'Açık' (open+answered) vs 'Yanıt bekleyen'; 'Destek' (talep) vs 'Destek oturumu' (okul verisine erişim); jargon: kohort, oran-sınırı, istek ailesi, bucket, ham cron ifadesi — operatör teknik değil; 'Aramanla…' sen kipi (G93 siz/hitapsız politikası).
- [KÖTÜ · kabuk] Platform kabuğu okul kabuğunun gerisinde: görünür arama alanı + 'Ctrl K' ipucu, breadcrumb, hesap menüsü (MFA/şifre/tema), daraltılabilir ve sticky kenar çubuğu, büyük harf grup başlıkları yok; ayrışma yalnız mor pil; document.title tüm uygulamada sabit ('İLK ADIM PORTAL — Okul Yönetim Sistemi').
- [İYİ · tarihçe doğrulaması] G93 (lg eşiği, <768 kart, atlama bağlantısı, Nunito büyük sayı), G60-D1 mobil taşma önlemleri /admin'de uygulanmış. KALINTI: G101 kenarlık güçlendirmesi form alanlarına inmedi; G109 'Dışa aktar' menüsü platform listelerinde yok; G111/G112 '+ Yeni' menüsü ve komut paletindeki eylem komutları platformda yok (tek amaçlı 'Yeni paket/Yeni duyuru/Okul aç' düğmeleri); G28/G93 PageContainer (p-4 md:p-6, fadeIn) admin kapsayıcılarına uygulanmamış.

## Modül notu

Genel kanaat: Platform paneli mühendislik disiplini bakımından çok güçlü (RPC/EF kapıları, MFA aal2, hepsi-ya-hiç toplu işlemler, imleçli sayfalama, URL'de süzgeç, dört durum, kart dönüşümü, gerekçeli ve süreli destek oturumu, tek sözlük, ham renk/ham input yok) ama ürün/arayüz olgunluğu hem okul kabuğunun hem 'günümüz B2B konsolları'nın gerisinde: ekranlar veri dökümü listeleri ve eşit ağırlıklı küçük düğmelerden oluşuyor; karar için gereken bağlam (abonelik özeti, talep notu/sonucu, denetim ayrıntısı, toplam sayı, trend, bekleme süresi) ya hiç yok ya kesik. En büyük sorunlar: (1) YANLIŞ/YANILTICI sinyaller — iptal edilmiş okul yeşil rozet, kuyruk kartlarında hata = 'boş', Aktif farklı renkte, salt-okuma turuncu; (2) riskli eylemlerde bağlam eksikliği — toplu askıya alma ve toplu talep kapatma açıklamasız/nötr onay, Bakım duyurusu (tüm okullarda kayıt kilidi) formda ve yayın öncesinde uyarısız; (3) bilgi mimarisi — Okul detayı Özet'inde abonelik yok, Okullar'da arama yalnız ad ve süzgeç yok, Talepler/Denetim/Oturumlar geçmişi karar bilgisinden yoksun, nav gruplaması ve 'Oturumlar' adı, E-postalar başlığı kapsamı aşıyor; (4) tutarsızlık — düğme hiyerarşisi, el yapımı pil/kapsayıcı/form kalıpları, G109/G101/G28 standartlarının platform ekranlarına inmemiş olması; (5) kabuk — arama/hesap/breadcrumb/sticky yok, okul kabuğundan ayrışma zayıf; (6) Eğilimler ve Sistem Durumu — liste biçiminde görselleştirme, jargon ve ham değerler. Önerilen yön 'operatör konsolu' kimliği: gelen kutusu düzeni (Talepler, Destek: liste + sağ detay), iki sütunlu okul kartı + kayıtlı görünümlü okul tablosu, sayaçlı segmentler, tek grafik alanı, 'genel durum' şeridi, komut çubuğu. Hızlı kazanımlar (tek commit'lik, kural değişikliği gerektirmez): durum-tonu sözlüğü (cancelled yeşil hatası), toplu askıya alma/kapatma danger onayı + açıklama, Bakım duyurusu uyarısı + onayı, Genel Bakış kuyruk hata/yetkisiz dalları, nav 'Destek oturumları' etiketi, Plan→Paket ve 'Deneme' sütun adı, Ctrl+K toLowerCase, Vazgeç düğmeleri. Kullanıcıya düşen kararlar: (a) Tema v2'nin bilinçli AA-altı kabulleri (form kenarlığı 1.24:1, sidebar aktif öğe 1.26:1) ve yeşil sidebar/yaprak dokusunun platform kabuğunda sürüp sürmeyeceği (platform için ayrı kimlik K1 'prototip bire-bir' kararıyla çelişir); (b) /admin grafiği için yeni kütüphane yasağı (G35 §6): elle SVG mi, hafif kütüphane mi; (c) RPC/migration işleri: arama kapsamı + toplam sayı, denetim PII'siz ayrıntı meta, talep sonuç alanlarının ekrana çıkması, iptal talebi iş akışı, okul künyesine şehir/telefon/adres; (d) yeni UI atomları (KategoriEtiketi, SayacliSegment, AdminSayfa, DurumTonu sözlüğü) için /dev/showcase + design-guard işi. Tarihçe doğrulaması: G93 lg eşiği, tablo→kart (<768), atlama bağlantısı, Nunito sayı /admin'de uygulanmış; G101 yalnız düğmede, G109 platform listelerinde, G111/G112 + Yeni ve palet eylemleri platformda, G28 PageContainer admin kapsayıcılarında KALINTI. Not: /admin rotalarının ekran görüntüsü yoktu; değerlendirme koddan yapıldı, kabuk/liste/kart/tema yargıları okul kabuğu ve ortak bileşen görüntüleri (11 adet) vekil alınarak doğrulandı; yerleşim genişliği hesapları 'doğrulanmadı' etiketli.

## Ekranlar

- /admin — Genel Bakış (platform_admin (is_platform_admin bayrağı; RequirePlatformAdmin + MFA aal2 kapısı; okul üyeliği gerekmez)) · 12 eylem · 3 alan · 4 liste · 8 bulgu
- /admin/organizations — Okullar (platform_admin (RequirePlatformAdmin + MFA aal2; yazma RPC'leri STRICT aal2)) · 23 eylem · 18 alan · 1 liste · 13 bulgu
- /admin/organizations/:id — {Okul adı} + durum rozeti (dinamik; sabit H1 yok) (platform_admin (RequirePlatformAdmin + MFA aal2)) · 14 eylem · 5 alan · 4 liste · 10 bulgu
- /admin/plans — Paketler (platform_admin (RequirePlatformAdmin + MFA aal2; plan yazmaları STRICT aal2)) · 7 eylem · 10 alan · 1 liste · 6 bulgu
- /admin/requests — Talepler (platform_admin (RequirePlatformAdmin + MFA aal2; çözümleme/uygulama RPC'leri STRICT aal2)) · 15 eylem · 4 alan · 1 liste · 7 bulgu
- /admin/support — Destek (platform_admin (RequirePlatformAdmin + MFA aal2)) · 8 eylem · 1 alan · 1 liste · 4 bulgu
- /admin/support/:id — {Talep başlığı} + durum rozeti (dinamik; sabit H1 yok) (platform_admin (RequirePlatformAdmin + MFA aal2)) · 7 eylem · 2 alan · 1 liste · 5 bulgu
- /admin/sessions — Destek Oturumları (platform_admin (RequirePlatformAdmin + MFA aal2; 'Tüm oturumları kapat' kill-switch'i aal2 muaf)) · 6 eylem · 0 alan · 2 liste · 5 bulgu
- /admin/audit — Denetim Kayıtları (platform_admin (RequirePlatformAdmin + MFA aal2)) · 7 eylem · 5 alan · 1 liste · 5 bulgu
- /admin/announcements — Duyurular (platform_admin (RequirePlatformAdmin + MFA aal2; kaydet/kaldır RPC'leri STRICT aal2)) · 7 eylem · 8 alan · 1 liste · 5 bulgu
- /admin/trends — Eğilimler (platform_admin (RequirePlatformAdmin + MFA aal2)) · 2 eylem · 1 alan · 3 liste · 3 bulgu
- /admin/system — Sistem Durumu (platform_admin (RequirePlatformAdmin + MFA aal2; e-posta gönderimi STRICT aal2)) · 4 eylem · 0 alan · 4 liste · 5 bulgu
- /admin/emails — E-postalar (platform_admin (RequirePlatformAdmin + MFA aal2; yeniden deneme RPC'si)) · 3 eylem · 1 alan · 1 liste · 4 bulgu
- AdminShell — /admin/* kabuğu (tüm yönetim rotalarını sarar) — (Kabuk — sabit H1 yok; her sayfa kendi H1'ini üretir. Atlama bağlantısı hedefi: main#icerik) (platform_admin (RequirePlatformAdmin: is_platform_admin bayrağı yoksa '/' e yönlendirir; MFA kurulum/doğrulama dalları)) · 9 eylem · 1 alan · 2 liste · 12 bulgu

### /admin — Genel Bakış

**Roller:** platform_admin (is_platform_admin bayrağı; RequirePlatformAdmin + MFA aal2 kapısı; okul üyeliği gerekmez) · **Amaç:** Platform sahibinin güne başlarken okul sayısını, aktif abonelikleri, tahmini aylık geliri, bekleyen talepleri ve yanıt bekleyen destek taleplerini görmesi; süresi dolan/dolacak abonelikleri hızlıca uzatması; talep ve destek kuyruklarının ilk 5 satırına ve sistem sağlığına tek bakışta ulaşması.

**Dosyalar:** `apps/web/src/routes/admin/index.tsx`, `apps/web/src/features/platform-admin/components/sistem-ozeti.tsx`, `apps/web/src/features/platform-admin/components/manage-org-dialogs.tsx (ExtendSubscriptionDialog)`, `apps/web/src/features/platform-admin/api/dashboard.ts`, `apps/web/src/features/platform-admin/messages.ts (dashboard, kabuk)`, `apps/web/src/components/ui/stat.tsx`, `apps/web/src/routes/router.tsx (AdminDashboardPage rotası)`

**Başlık şeridi:** açıklama yok; eylemler: —

**Gezinme:** sekmeler — (yok); alt gezinme: Yok. Kart başlıklarındaki bağlantılar ilgili /admin ekranlarına götürür (Talepleri gör, Destek taleplerini gör, Eğilimleri gör, Sistem ayrıntıları, Tüm talepleri gör, Tüm destek taleplerini gör).

**Bölümler (sırayla):**

1. KPI satırı (5 Stat, xl'de tek satır): Toplam Okul · Aktif Abonelik (success tonu) · Aylık Tahmini Gelir (₺, 95 karakterlik dipnotlu) · Bekleyen Talep (>0 ise warning, 'Talepleri gör' bağlantılı) · Yanıt Bekleyen Destek (>0 ise warning, 'Destek taleplerini gör' bağlantılı)
2. Süresi Dolan ve Yaklaşanlar (sol sütun kartı): başlıkta 'N süresi doldu' danger rozeti (N>0); satır = okul adı bağlantısı + bitiş tarihi + durum rozeti + Uzat
3. Sağ sütun 1 — Sistem (SistemOzeti): Çalışıyor / Sorun var / Erişilemiyor rozeti + 'Sistem ayrıntıları' bağlantısı
4. Sağ sütun 2 — Abonelik Durum Dağılımı: 5 yatay çubuk (Aktif, Deneme, Ödeme Gecikti, İptal Edildi, Aboneliksiz) + sayı + açıklayıcı dipnot
5. Sağ sütun 3 — Büyüme: 'Son 30 gün yeni okul' ve 'Deneme → ücretli dönüşüm' (geçen/başlayan) + 'Eğilimleri gör'
6. Bekleyen Talepler (ilk 5, her satır /admin/requests'e bağlantı) + 'Tüm talepleri gör'
7. Açık Destek Talepleri (ilk 5, satır /admin/support/:id) + 'yanıtlanmış talepler de görünür' dipnotu + 'Tüm destek taleplerini gör'
8. Aboneliği Uzat diyaloğu (hızlı uzatma)

**Eylemler:**

- **Talepleri gör** (link; Bekleyen Talep KPI kartı, alt-sağ (Stat action yuvası)): /admin/requests'e gider
- **Destek taleplerini gör** (link; Yanıt Bekleyen Destek KPI kartı, alt-sağ): /admin/support'a gider
- **{Okul adı}** (link; Süresi Dolan ve Yaklaşanlar satırı): /admin/organizations/:id okul detayına gider
- **Uzat** (secondary; Süresi Dolan ve Yaklaşanlar satırı sağ ucu (sm; aria-label '{okul} aboneliğini uzat')): Hızlı 'Aboneliği Uzat' diyaloğunu açar (hedef yaklaşan satırdan türer; mevcut bitiş uzatma tabanıdır) — koşul: Her satırda; aktif destek oturumu varken devre dışı bırakılmaz (DB destek_oturumu_yasak fırlatır)
- **Sistem ayrıntıları** (link; Sistem kartı başlık satırı sağı): /admin/system'e gider
- **Eğilimleri gör** (link; Büyüme kartı başlık satırı sağı): /admin/trends'e gider
- **Tüm talepleri gör** (link; Bekleyen Talepler kartı başlık sağı): /admin/requests'e gider
- **Talep satırı (okul adı · tür · tarih · dönem)** (link; Bekleyen Talepler kartı, ilk 5 satır (tüm satır bağlantı)): /admin/requests'e gider; talebe özel derin bağlantı yok — koşul: Liste doluysa
- **Tüm destek taleplerini gör** (link; Açık Destek Talepleri kartı başlık sağı): /admin/support'a gider
- **Destek satırı (okul adı · başlık · son mesaj zamanı)** (link; Açık Destek Talepleri kartı, ilk 5 satır): /admin/support/:id talep detayına gider — koşul: Liste doluysa
- **Tekrar dene** (primary; Genel bakış hata EmptyState'i): İstatistik sorgusunu yeniden çalıştırır — koşul: statsQuery hatasında
- **Kaydet** (primary; Aboneliği Uzat diyaloğu alt bilgisi (tek düğme; Vazgeç yok, kapatma X ile)): extend EF eylemi: yeni bitiş + not + dönem; başarıda toast 'Abonelik uzatıldı.', veri() önbelleği tazelenir — koşul: Bitiş tarihi (elle ya da dönemden türeyen) doluyken

**Veri giriş alanları:**

- Aboneliği Uzat diyaloğu › **Dönem** (select): Belirtilmedi / Aylık / Yıllık; seçilince bitiş tarihi max(bugün, mevcut bitiş) + 1 ay/yıl olarak kendiliğinden dolar — Radix boş-dize yasağı nedeniyle 'yok' sentinel'i; EF'e null gider
- Aboneliği Uzat diyaloğu › **Yeni Bitiş Tarihi** (tarih, zorunlu): Boşken Kaydet kapalı; seçilen gün İstanbul gün sonuna (23:59:59.999) çevrilir — DatePicker (placeholder 'Tarih seç' ui bileşeninde sabit); mevcut bitiş bu diyalogda gösterilmez
- Aboneliği Uzat diyaloğu › **Not (opsiyonel)** (metin): trim; boşsa null gönderilir — Tek satır Input; karakter sınırı/sayaç yok

**Listeler:**

- **Süresi Dolan ve Yaklaşanlar** — sütunlar: Okul (bağlantı), Bitiş tarihi (GG.AA.YYYY), Durum rozeti (Süresi doldu / Aktif / Deneme / Ödeme Gecikti / İptal Edildi), Uzat; süzgeçler: —; sıralama: RPC sırası (admin_dashboard_stats.yaklasan; istemci sıralamaz). Pencere: 90 gün geçmiş + 7 gün ileri; sayfalama: Yok; tüm satırlar listelenir (üst sınır/‘tümünü gör’ yok); kart dönüşümü: Zaten ul/li satır-kart; dar ekranda flex-wrap ile rozet+düğme alta sarar; satır eylemleri: Okul adı bağlantısı, Uzat (secondary sm)
- **Abonelik Durum Dağılımı** — sütunlar: Etiket (w-28), Çubuk (okul sayısına oranla %), Sayı; süzgeçler: —; sıralama: Sabit: Aktif, Deneme, Ödeme Gecikti, İptal Edildi, Aboneliksiz; sayfalama: Yok; kart dönüşümü: Aynı düzen (esnek satır); satır eylemleri: —
- **Bekleyen Talepler (ilk 5)** — sütunlar: Okul adı, Tür · tarih, İstenen dönem (varsa); süzgeçler: Sabit: durum=pending, okul=tümü (/admin/requests varsayılanıyla aynı önbellek anahtarı); sıralama: FIFO (created_at artan; istemci yeniden sıralamaz); sayfalama: İlk 5 satır; kart dönüşümü: Satır-kart (kenarlıklı bağlantı kutusu); satır eylemleri: Tüm satır bağlantısı → /admin/requests
- **Açık Destek Talepleri (ilk 5)** — sütunlar: Okul adı, Başlık · son mesaj zamanı; süzgeçler: Sabit: 'acik' (open + answered); sıralama: RPC: öncelik yüksek→düşük, sonra en eski son mesaj; sayfalama: İlk 5 satır; kart dönüşümü: Satır-kart; satır eylemleri: Tüm satır bağlantısı → /admin/support/:id

**Dört durum:** yükleniyor — KPI satırında 5 adet h-28 iskelet; Bekleyen Talepler / Açık Destek kartlarında 2'şer h-14 iskelet; diğer kartlar stats gelene dek hiç çizilmez; sistem rozeti h-6 iskelet; boş — okulSayisi=0 ise tek EmptyState (School ikonu): 'Henüz kayıtlı okul yok' + 'Yeni bir okul kayıt olduğunda burada listelenecek.' (CTA yok; 'Okul aç' bu ekrandan erişilemez). Kart içi boşlar: 'Süresi dolmuş ya da 7 gün içinde dolacak abonelik yok.', 'Bekleyen talep yok.', 'Açık destek talebi yok.'; hata — 'Genel bakış yüklenemedi' + 'Bağlantınızı kontrol edip tekrar deneyin.' + [Tekrar dene]. Talep ve destek kuyruğu kartlarında hata dalı YOK (hata = boş metin); yetkisiz — Sayfada ayrı yetkisiz dalı YOK (yetkisiz RPC hatası genel hata kutusuna düşer); yetki kapısı yalnız RequirePlatformAdmin guard'ı (yetkisizi '/' e yönlendirir)

**Bulgular:**

- [orta · islev] Bekleyen Talepler ve Açık Destek Talepleri kartlarının hata dalı yok: sorgu düşerse satırlar boş diziye iner ve kart 'Bekleyen talep yok.' / 'Açık destek talebi yok.' der. Aynı ekranda KPI kartı 'Bekleyen Talep: 4' diyebilir; operatör kuyruğun boş olduğunu sanır. — kanıt: apps/web/src/routes/admin/index.tsx — talepKuyrugu / destekKuyrugu (`.data ?? []`) ve dosya başı yorum madde (3); features/platform-admin/messages.ts dashboard.kuyrukTalep.bos, kuyrukDestek.bos — öneri: Kart içinde isError dalı: 'Talepler yüklenemedi · Tekrar dene' (UyariKutusu warning). Sessiz-hata ilkesi yalnız süs bilgi (nav rozeti) için geçerli olmalı, iş kuyruğu için değil. KPI > 0 iken liste boşsa çelişki uyarısı.
- [orta · ux] 'Süresi Dolan ve Yaklaşanlar' satırı aciliyeti söylemiyor: yalnız bitiş tarihi ve abonelik durumu etiketi var; 'N gün önce doldu / N gün kaldı' yok, rozet 'Aktif'/'Deneme' gibi durum etiketi taşıyor (karar vermeye yaramayan bilgi). Liste sınırsız uzunlukta (90 gün geriye) ve Okullar listesine süzgeçli geçiş bağlantısı yok. — kanıt: apps/web/src/routes/admin/index.tsx — yaklasan satır render'ı (formatAbonelikBitisi + Badge + Uzat); features/platform-admin/messages.ts dashboard.yaklasan; routes/admin/organizations/index.tsx süzgeç şeridi (abonelik/bitiş süzgeci yok) — öneri: Satırda göreli süre ('3 gün önce doldu', '5 gün kaldı', danger/warning rengiyle), ilk 8 satır + 'Tümünü gör' (Okullar?abonelik=dolacak); rozeti kaldırıp plan adını yaz.
- [orta · tutarlilik] Aynı durum etiketi farklı renkte: bu ekranın yaklaşan satırlarında 'Aktif' ve 'İptal Edildi' info (mavi) rozetle çiziliyor; Okullar ve Okul detayı'nda Aktif=success (yeşil), İptal Edildi=neutral. Operatör renkten durum okuyamıyor. — kanıt: apps/web/src/routes/admin/index.tsx — Badge tone={gecmis \|\| past_due ? 'danger' : 'info'}; routes/admin/organizations/index.tsx — DURUM_TONE — öneri: Tek DURUM_TONU sözlüğü (features/platform-admin/durum-tonlari.ts) ve her Record<Durum, BadgeTone> için tam-kapsama testi; bu ekran da onu kullanır.
- [orta · bilgi-mimarisi] Sayıları açıklamak için üç dipnot gerekmiş: MRR kartında 95 karakterlik not (kart 4–5 satır uzar, aynı satırdaki 4 kart da uzar), Dağılım dipnotu ('Aktif Abonelik' sayacı ile dağılımdaki 'Aktif' farklı tanım), destek kuyruğu dipnotu (KPI yalnız 'yanıt bekleyen', liste 'açık'). Veri modeli tutarsızlığı arayüze taşınmış, 12 px soluk metinle çözülmeye çalışılmış. — kanıt: apps/web/src/features/platform-admin/messages.ts — dashboard.stat.mrrDipnot, dashboard.yaklasan.dagilimDipnot, destek.kuyrukDipnot; routes/admin/index.tsx Stat hint — öneri: Tanımı tekleştir: dağılıma 'Süresi geçmiş' ayrı dilim ekle (Aktif Abonelik ile aynı küme), kuyruk kartını 'Yanıt bekleyen' ile besle; kalan tanımlar kartta (i) bilgi baloncuğuna (Radix Tooltip/Popover) taşınsın.
- [orta · ux] KPI kartlarında karşılaştırma bağlamı yok: '12 aktif abonelik / ₺18.400' geçen aya göre artıyor mu? Aylık seri RPC'si (admin_trend_series) ve StatDelta bileşeni hazır olduğu hâlde Genel Bakış düz Stat kullanıyor; trend için ayrı ekrana gidilmesi gerekiyor. — kanıt: apps/web/src/routes/admin/index.tsx — Stat kullanımı; components/ui/stat-delta.tsx (G87); features/platform-admin/api/trends.ts — öneri: Aktif abonelik, MRR, yeni okul KPI'larında StatDelta (önceki aya göre %) + isteğe bağlı 6 aylık mini seri; iyiYon='artis' ile renk.
- [orta · bilgi-mimarisi] Kuyruk kartları 'gelen kutusu' işlevi görmüyor: talep satırlarının hepsi aynı /admin/requests sayfasına gidiyor (talebe derin bağlantı yok), satırda talep notu/hedef paket görünmüyor, panodan Uygula/Reddet/Yanıtla yapılamıyor; operatör her talepte 2 sayfa gezmek zorunda. — kanıt: apps/web/src/routes/admin/index.tsx — talep satırı Link to='/admin/requests' ve yorum 'Talep satırlarının kendi detay rotası YOK' — öneri: Satırda hedef paket + not önizlemesi (1 satır) ve satır içi birincil eylem ('İncele'); /admin/requests?talep=<id> ile ilgili talebi açık getir.
- [düşük · islev] Dördüncü durum (yetkisiz) bu ekranda tanımlı değil; oturum sırasında yetkisi alınan operatörde istatistik hatası genel 'Genel bakış yüklenemedi' kutusuna düşer ve 'Tekrar dene' anlamsız döngü yaratır (diğer 11 rota YetkisizTamSayfa kullanıyor). — kanıt: apps/web/src/routes/admin/index.tsx — yetkisizMi/YetkisizTamSayfa içe aktarılmamış (diğer admin rotalarında var) — öneri: statsQuery.isError && yetkisizMi(...) için erken YetkisizTamSayfa dönüşü (H1 'Genel Bakış').
- [düşük · gorsel] Yerleşim dengesiz: sol sütunda tek uzun kart, sağda üç kısa kart; 1024–1279 px'te 5 KPI 3+2 yetim satır oluşturuyor; Sistem kartı yalnız tek rozet taşırken dikey alan kaplıyor; sayfanın üst başlığında açıklama/tarih bağlamı ('Son güncelleme') yok. — kanıt: apps/web/src/routes/admin/index.tsx — grid lg:grid-cols-3 xl:grid-cols-5 ve lg:grid-cols-2 sütun düzeni; components/sistem-ozeti.tsx — öneri: KPI'ları 4 sütuna (okul, aktif abonelik, MRR, bekleyen iş) indirip talep+destek'i tek 'Bekleyen işler' kartında birleştir; sistem özetini başlık yanına tek satır durum şeridi yap.

**Yeniden düzenleme fırsatları:**

- Korunacak: Stat kartlarının tek-bakış yoğunluğu, Nunito tabular-nums sayılar, kuyruk kartlarının ilk-5 özeti ve 'Uzat' hızlı eylemi (aynı diyalog, ek sorgusuz).
- Sayfa tepesine 'Bugün yapılacaklar' şeridi: '4 talep bekliyor · 2 destek yanıt bekliyor · 3 aboneliğin süresi doldu · 5 abonelik 7 gün içinde bitiyor' — her parça ilgili listeye süzgeçli bağlantı (Okullar?abonelik=dolacak). Kural değişikliği gerekmez; yalnız Okullar'a abonelik süzgeci eklenir.
- KPI kartlarını StatDelta ile delta'lı yap (önceki aya göre), MRR dipnotunu (i) baloncuğuna al; dağılımı tek yığılmış yatay çubuğa (etiketli sayılarla, 'Süresi geçmiş' ayrı dilim) çevir — dipnota gerek kalmaz.
- 'Süresi dolanlar' kartını sıkı tabloya çevir: Okul · Plan · Bitiş ('3 gün önce doldu'/'5 gün kaldı') · Uzat; ilk 8 satır + 'Tümünü gör'. Satırdaki durum rozeti kalkar (plan adı gelir).
- Bekleyen işler tek kartta iki sekme (Talepler · Destek): satırda not/başlık önizlemesi, satır içi birincil eylem; hata ve yetkisiz dalları eklenir.
- Üstte tek satır sistem şeridi: 'Çalışıyor · son kontrol 2 dk önce · Sentry 24 s: 0 hata · bekleyen e-posta 0' — Sistem Durumu sayfasının özeti; sorun varsa danger renkli ve tıklanır.

**Görüntü notları:** Bu rota için ekran görüntüsü yok; değerlendirme koddan ve okul kabuğu görüntülerinden (vekil) yapıldı. Hesap: 1280 px'te içerik alanı ≈ 992 px, xl'de 5 KPI sütunu → kart ≈ 186 px; MRR dipnotu (12 px, 95 karakter) ≈ 4–5 satır ve aynı satırdaki tüm kartları aynı yüksekliğe uzatır; 1024–1279'da 3+2; 375'te tek sütun. Vekil görüntüler (tarama-acik/yonetici/index-1280, tarama-koyu/yonetici/index-1280, tarama-acik/yonetici/index-375): aynı Card/Stat/Badge ailesi — kart kenarlığı ve gölge çok hafif, koyu temada kartlar sayfa zeminine yakın, sayılar Nunito ile iyi okunuyor; mobilde kartlar tek sütun ve uzun kaydırma. Okul 'Genel Durum' ekranında selamlama bandı ve 'Dikkat Gerektirenler' listesi var; platform Genel Bakış'ı bunların yoğunluğuna ulaşmıyor.

### /admin/organizations — Okullar

**Roller:** platform_admin (RequirePlatformAdmin + MFA aal2; yazma RPC'leri STRICT aal2) · **Amaç:** Platformdaki tüm okulları aramak, süzmek, sıralamak; abonelik durumunu görmek; tek tek ya da toplu (süre uzat, paket değiştir, askıya al/aktif et) yönetmek; yeni okul açmak; listeyi Excel'e aktarmak.

**Dosyalar:** `apps/web/src/routes/admin/organizations/index.tsx`, `apps/web/src/features/platform-admin/components/admin-tablo.tsx`, `apps/web/src/features/platform-admin/components/manage-org-dialogs.tsx`, `apps/web/src/features/platform-admin/components/toplu-dialoglar.tsx`, `apps/web/src/features/platform-admin/components/secim-cubugu.tsx`, `apps/web/src/features/platform-admin/components/okul-ac-dialog.tsx`, `apps/web/src/features/platform-admin/components/donem-select.tsx`, `apps/web/src/features/platform-admin/components/yetkisiz-tam-sayfa.tsx`, `apps/web/src/features/platform-admin/use-imlecli-liste.ts`, `apps/web/src/features/platform-admin/use-satir-secimi.ts`, `apps/web/src/features/platform-admin/use-excel-aktar.ts`, `apps/web/src/features/platform-admin/api/organizations-arama.ts`, `apps/web/src/features/platform-admin/api/toplu.ts`, `apps/web/src/features/platform-admin/messages.ts`

**Başlık şeridi:** açıklama yok; eylemler: Excel'e aktar (secondary + indirme ikonu; satır yoksa disabled) · Okul aç (primary)

**Gezinme:** sekmeler — (yok); alt gezinme: Yok. Okul adı bağlantısı → /admin/organizations/:id; 'Bekleyen talebi var' rozeti → /admin/requests?durum=pending&okul=<id>. Süzgeç/sıralama durumu URL'de (?arama ?durum ?sirala ?yon).

**Bölümler (sırayla):**

1. Başlık şeridi: H1 'Okullar' + Excel'e aktar + Okul aç (açıklama yok)
2. Filtre şeridi: Okul ara · Durum · Sırala (yalnız <768 px)
3. 'Tüm eşleşenleri seç (en fazla 50)' ghost düğmesi
4. Toplu seçim çubuğu (yalnız seçim varken, sticky): '{n} kayıt seçildi' + Süreyi uzat · Askıya al · Aktif et · Paket değiştir + Seçimi temizle
5. Okul tablosu (≥768 px) / AdminKart listesi (<768 px)
6. 'Daha fazla göster' (imleçli sayfalama)
7. Diyaloglar: Aboneliği Uzat · Paket Değiştir · Özellik Ayrıcalıkları (Sheet) · Okulu askıya al / aktifleştir (ConfirmDialog) · Toplu Süreyi uzat / Askıya al-Aktif et / Paket değiştir · Yeni okul aç

**Eylemler:**

- **Excel'e aktar** (secondary; PageHeader eylemleri (indirme ikonu + etiket)): platform-admin EF 'export' eylemi: süzgeçli listeyi sunucuda xlsx üretir, audit kaydı dosyadan önce yazılır, tavan 50.000 satır; başarı toast'ı 'N satır Excel dosyasına aktarıldı.' — koşul: Satır yoksa / yüklenirken disabled; çalışırken loading
- **Okul aç** (primary; PageHeader eylemleri (Excel'e aktar'ın yanında)): 'Yeni okul aç' diyaloğunu açar; kurucunun önceden kayıtlı hesabına okul bağlar, başarıda yeni okulun detayına gider
- **Okul ara** (sekme; Filtre şeridi (Input w-64)): 300 ms debounce ile ?arama= yazar; yalnız okul adında Türkçe İ/ı duyarsız arar
- **Durum** (sekme; Filtre şeridi (Select w-48)): Tümü / Aktif / Askıya Alınmış / İptal Edildi; ?durum=
- **Sırala** (sekme; Filtre şeridi, yalnız <768 px (Select w-48)): 6 seçenek (Ad A→Z/Z→A, Kayıt tarihi yeni→eski/eski→yeni, Abonelik bitişi yakın→uzak/uzak→yakın); ?sirala= ?yon= — koşul: md altında (kart görünümünde başlık tıklaması yok)
- **Okul / Bitiş Tarihi / Kayıt Tarihi (sütun başlığı)** (ghost; Tablo başlığı (sm düğme + ok ikonu; aria-sort)): Sıralamayı çevirir (Okul ilk tıkta artan; tarihler azalan) — koşul: ≥768 px
- **Tüm eşleşenleri seç (en fazla 50)** (ghost; Toplu seçim çubuğunun üstü): Sayfaları otomatik yükleyerek ilk 50 eşleşeni seçer; tavan aşılırsa 'İlk 50 eşleşen seçildi' notu — koşul: Satır varken; çalışırken disabled
- **Tümünü seç / {Okul} seç (onay kutusu)** (özel; Başlık satırı ve her satır/kart başlığı): Toplu seçim durumunu yönetir (süzgeç değişince sıfırlanır)
- **Süreyi uzat** (secondary; Toplu seçim çubuğu (sm)): Toplu süre uzatma diyaloğunu açar — koşul: Uygun kayıt yoksa ya da seçim > 50 ise disabled; 'Seçimde bu eyleme uygun kayıt yok' notu
- **Askıya al** (secondary; Toplu seçim çubuğu): Seçili aktif okulları askıya alma diyaloğunu açar — koşul: Seçimde aktif okul varsa
- **Aktif et** (secondary; Toplu seçim çubuğu): Seçili askıdaki okulları aktifleştirme diyaloğunu açar — koşul: Seçimde askıda okul varsa
- **Paket değiştir** (secondary; Toplu seçim çubuğu): Toplu paket değiştirme diyaloğunu açar (yeni paket + bitiş + not) — koşul: Seçimde aboneliği olan okul varsa
- **Seçimi temizle** (ghost; Toplu seçim çubuğu sağ ucu): Seçimi sıfırlar — koşul: Seçim varken
- **{Okul adı}** (link; Okul sütunu / kart başlığı): Okul detayına gider
- **Bekleyen talebi var** (link; Okul adının altı (warning rozeti; sr-only 'Bekleyen talepleri gör')): Talepler ekranını okul süzgeciyle açar — koşul: upgradeRequested=true
- **{Okul} için işlemler (⋯)** (ikon; Satır sonu / kart altı (ghost md ikon düğmesi)): Satır menüsünü açar
- **Uzat** (menü öğesi; Satır menüsü): Aboneliği Uzat diyaloğu
- **Paket Değiştir** (menü öğesi; Satır menüsü): Paket Değiştir diyaloğu
- **Özellikler** (menü öğesi; Satır menüsü): Özellik Ayrıcalıkları paneli (Sheet)
- **Askıya Al / Aktif Et** (menü öğesi; Satır menüsü (durum aktifse 'Askıya Al', değilse 'Aktif Et')): ConfirmDialog (askıya alma danger tonlu); set_status EF eylemi — koşul: Menüde diğerleriyle aynı görünüm (ayraç/danger rengi yok)
- **Daha fazla göster** (secondary; Liste altı): Sonraki 50 satırı imleçle ekler — koşul: dahaVar; yeni süzgeç sonucu gelene dek disabled
- **Tekrar dene** (primary; Hata EmptyState'i): Listeyi yeniden yükler — koşul: Liste hatasında
- **Kaydet / Uygula / Gönder (diyalog onayları)** (primary; Aboneliği Uzat · Paket Değiştir · Okul aç ('Okulu aç') · toplu diyaloglar ('Uygula') · ConfirmDialog): İlgili mutasyonu çalıştırır; başarıda toast + veri() tazeleme — koşul: Alan doğrulaması geçince (Uzat/Paket/Okul aç diyaloglarında Vazgeç düğmesi yok; toplu diyaloglarda var)

**Veri giriş alanları:**

- Filtre şeridi › **Okul ara** (metin): trim; 300 ms debounce; ?arama= — Yalnız okul adını tarar (RPC: translate(name) ilike); arama ikonu, temizle düğmesi, sonuç sayısı yok
- Filtre şeridi › **Durum** (select): Kapalı küme: Tümü, Aktif, Askıya Alınmış, İptal Edildi; bilinmeyen değer 'tümü'ne düşer — Etiketler okulDurumEtiketi sözlüğünden
- Filtre şeridi › **Sırala (<768 px)** (select): 6 seçenek; bilinmeyen değer varsayılana (Kayıt tarihi yeni→eski) düşer — Masaüstünde yerine başlık düğmeleri
- Aboneliği Uzat diyaloğu › **Dönem / Yeni Bitiş Tarihi / Not** (özel, zorunlu): Bitiş tarihi zorunlu (dönem seçilince otomatik dolar); dönem 'Belirtilmedi' ise EF'e null; not trim — Mevcut bitiş gösterilmez; '+7 gün' gibi hızlı seçim yok; tek eylem düğmesi, Vazgeç yok
- Paket Değiştir diyaloğu › **Yeni Paket** (select, zorunlu): Yalnız yayındaki paketler; seçili paket listede yoksa uyarı + Kaydet kapalı — Mevcut paket söylenmiyor; açıklama 'Mevcut özellik ayrıcalıkları sıfırlanır.'
- Paket Değiştir diyaloğu › **Dönem / Bitiş Tarihi / Not** (özel, zorunlu): Bitiş zorunlu; 'Mevcut bitiş: GG.AA.YYYY · N gün kaldı' (süresi dolduysa danger) bilgi satırı — Bitiş tarihi yeni satırın başlangıcı bugünden hesaplanır
- Özellik Ayrıcalıkları (Sheet) › **Aidat Takibi · Kura · AI Asistan · Veli Portalı · Excel Dışa Aktarma · Çok Şube** (select): Plan Varsayılanı / Açık / Kapalı; her değişiklik ANINDA kaydedilir — Plan varsayılanının açık/kapalı olduğu gösterilmez; açıklama 'geçici olarak geçersiz kılınır' (bitiş mekanizması yok)
- Toplu Süreyi uzat › **Gün** (sayı, zorunlu): Tam sayı 1–365 — Birim/örnek açıklaması yok; her okulun bitişine eklenir (tekil akıştaki tarih modelinden farklı)
- Toplu Süreyi uzat › **Not** (metin): Yok — Tek satır
- Toplu Paket değiştir › **Yeni Paket · Bitiş Tarihi · Not** (özel, zorunlu): Paket ve tarih zorunlu; not Textarea — Hepsi-ya-hiç (tek transaction); hata toast'ı '{okul}: {mesaj}'
- Okul aç diyaloğu › **Okul adı** (metin, zorunlu): trim, en az 3 karakter ('Okul adı en az 3 karakter olmalı.') — Aynı adlı okul → 'Aynı adlı okul zaten var.'
- Okul aç diyaloğu › **Şehir** (metin, zorunlu): trim, en az 1 karakter — Serbest metin; il listesi yok (yazım farkı/mükerrer riski)
- Okul aç diyaloğu › **Telefon** (telefon): Yok — type=tel; biçim/maske yok
- Okul aç diyaloğu › **Adres** (metin): Yok — Tek satırlık Input (adres için Textarea değil)
- Okul aç diyaloğu › **Kurucu e-postası** (e-posta, zorunlu): zod email; sunucu: kayıtsız e-posta 'Bu e-postayla kayıtlı hesap yok. Kurucu önce hesap açmalı…', zaten üye → 'Bu e-posta zaten bir okulun üyesi.' — Hesap varlığı gönderimden SONRA anlaşılır (canlı kontrol yok)
- Okul aç diyaloğu › **Paket** (select, zorunlu): Yalnız yayındaki paketler — Placeholder etiketle aynı ('Paket')
- Okul aç diyaloğu › **Dönem** (select): Belirtilmedi / Aylık / Yıllık; deneme paketinde hiç gösterilmez
- Okul aç diyaloğu › **Dönem bitişi** (tarih, zorunlu): Deneme paketi hariç zorunlu ('Dönem bitiş tarihi girilmeli (deneme paketi hariç).') — Yerel type=date (diğer diyaloglardaki DatePicker değil); İstanbul gün sonuna çevrilir

**Listeler:**

- **Okul tablosu** — sütunlar: (Seçim onay kutusu), Okul (sıralanabilir; + 'Bekleyen talebi var' rozeti), Plan, Abonelik Durumu (Deneme/Aktif/Ödeme Gecikti/İptal Edildi rozeti), Bitiş Tarihi (sıralanabilir; süresi dolduysa danger renk), Kayıt Tarihi (sıralanabilir), Öğrenci, Personel, Okul Durumu (rozet), İşlemler (⋯); süzgeçler: Okul ara (yalnız ad), Durum (Tümü / Aktif / Askıya Alınmış / İptal Edildi); sıralama: Okul (A→Z ilk tık), Bitiş Tarihi, Kayıt Tarihi; varsayılan Kayıt Tarihi yeni→eski; URL'de ?sirala=&yon=; sayfalama: İmleçli 50+1 'Daha fazla göster'; toplam sayı gösterilmez; toplu seçim tavanı 50; kart dönüşümü: <768 px: AdminKart (checkbox + ad bağlantısı + talep rozeti \| okul durumu rozeti; 6 alan: Plan, Abonelik Durumu, Bitiş Tarihi, Öğrenci, Personel, Kayıt Tarihi; ⋯ menüsü); sıralama Select'e taşınır; satır eylemleri: Ad bağlantısı → detay, Bekleyen talebi var → talepler, ⋯: Uzat, Paket Değiştir, Özellikler, Askıya Al / Aktif Et

**Dört durum:** yükleniyor — 3 × h-11 iskelet; PageHeader eylemleriyle birlikte görünür, filtre şeridi ilk yüklemede çizilmez (veri gelince beliriyor); boş — Filtresiz: 'Henüz okul yok' + 'Yeni kayıt olan okullar burada listelenecek.' (CTA yok). Filtreli: 'Aramanla eşleşen okul yok' (açıklama/Filtreleri temizle yok); hata — 'Okul listesi yüklenemedi' + 'Bağlantınızı kontrol edip tekrar deneyin.' + [Tekrar dene]; ek sayfa hatası toast; yetkisiz — YetkisizTamSayfa (başlık 'Okullar'): 'Bu bölümü görme yetkiniz yok' + 'Platform yönetimi yetkiniz kaldırılmış olabilir. Çıkış yapıp yeniden giriş yapın.' (Tekrar dene bilinçli yok)

**Bulgular:**

- [yüksek · islev] İptal edilmiş okul YEŞİL (success) rozetle gösteriliyor: okul durumu rozeti yalnız 'suspended' → danger, geri kalan her durum → success. OrganizationStatus üç değerli (active/suspended/cancelled); 'İptal Edildi' etiketi yeşil çiziliyor. Aynı kalıp Okul detayı başlığında da var. Operatör iptal edilmiş müşteriyi sağlıklı sanabilir. — kanıt: apps/web/src/routes/admin/organizations/index.tsx — okul durumu Badge (tone={org.organizationStatus === 'suspended' ? 'danger' : 'success'}) hem tablo hücresinde hem kart rozetinde; routes/admin/organizations/detail.tsx — PageHeader başlık rozeti; features/platform-admin/api/organizations.ts — OrganizationStatus = 'active' \| 'suspended' \| 'cancelled'; messages.ts okulDurumEtiketi.cancelled — öneri: Record<OrganizationStatus, BadgeTone> {active: success, suspended: warning, cancelled: neutral} tek sözlükte; üç yerde (tablo, kart, detay başlığı) onu kullan; tam-kapsama testi ekle.
- [yüksek · ux] Toplu 'Askıya al' (en çok 50 okulun kullanıcılarının erişimini keser) bağlamsız onaylanıyor: diyalogda açıklama yok (yalnız başlık + etkilenen okul listesi), onay düğmesi nötr 'Uygula' (primary); tekil akıştaki 'kullanıcılar erişemeyecek. Emin misiniz?' metni ve danger tonu yok. Toplu diyaloglar DialogDescription da taşımıyor (Radix 'Missing Description' uyarısı). — kanıt: apps/web/src/features/platform-admin/components/toplu-dialoglar.tsx — TopluDurumDialog (DialogHeader yalnız DialogTitle; onay etiketi toplu.onayla 'Uygula'); routes/admin/organizations/index.tsx — tekil ConfirmDialog (tone danger, durumOnay.askiyaAl.aciklama) — öneri: TopluDurumDialog'u ConfirmDialog tabanına al: askıya alma için tone='danger', açıklama 'N okulun tüm kullanıcıları erişemeyecek (toplam M kullanıcı)', düğme etiketi 'N okulu askıya al'; Aktif et için nötr. Diğer toplu diyaloglara DialogDescription ekle.
- [orta · ux] Arama yalnız okul adını tarıyor; şehir, kurucu adı/e-postası, telefon aranamaz ve tabloda şehir/kurucu sütunu da yok: aynı adlı iki okul ayırt edilemez, 'Ayşe hanımın okulu' bulunamaz. 'Okul aç' formunda toplanan şehir/telefon/adres panelde hiçbir yerde gösterilmiyor. — kanıt: supabase/migrations/20260914110000_g60b_plan_ai_limit_siralama.sql — admin_search_organizations (v_arama yalnız o2.name üzerinde ilike); routes/admin/organizations/index.tsx kolon listesi; features/platform-admin/api/organizations.ts OrganizationDetail.kunye (şehir/telefon yok) — öneri: RPC aramayı ad + şehir + kurucu e-posta/ad + telefon'a genişlet; satırda ad altına '· şehir' ve kurucu e-postası (kopyalanabilir) ekle.
- [orta · ux] Süzgeç seti dar: plan, abonelik durumu, 'süresi dolan/dolacak', 'deneme', 'bekleyen talebi var' süzgeci yok. Genel Bakış'ın 'Süresi Dolan ve Yaklaşanlar' kartından listeye süzgeçli geçiş de yok; operatör yalnız 'Abonelik bitişi' sıralamasına güvenebiliyor. — kanıt: apps/web/src/routes/admin/organizations/index.tsx — filtre şeridi (Okul ara + Durum + Sırala); OkulAramaFiltre (features/platform-admin/api/keys.ts: arama, durum, sirala, yon) — öneri: Süzgeç şeridine Plan ve Abonelik (Deneme / Aktif / Ödeme gecikti / Süresi dolacak / Süresi dolmuş) ekle; kayıtlı görünüm sekmeleri (sayaçlı) olarak sun.
- [orta · gorsel] 10 sütunlu tablo dar: sütun içerik genişlikleri toplamı ≈ 1.1–1.2 bin px (hesap, doğrulanmadı); 768–1280 px aralığında kart içinde yatay kaydırma beklenir (kodda 'G78 V-1' ile okul sütunu 192→160 px'e çekilmiş). Sıralanabilir başlıklar Button(ghost, sm, px-3) olarak th(px-4) içinde: başlık metni hücre metninden 12 px içeride başlıyor ve renk/ağırlığı sıralanamayan başlıklardan farklı (okul/bitiş/kayıt başlıkları hizasız). — kanıt: apps/web/src/routes/admin/organizations/index.tsx — siralanabilirBaslik / genisBaslik; components/ui/veri-tablosu.tsx — TABLO_BASLIK_HUCRESI (px-4); components/ui/button.tsx — size sm (px-3), ghost — öneri: Sütunları 6'ya indir: Okul (+şehir), Abonelik (plan · durum rozeti · bitiş + 'N gün'), Kullanım (öğrenci/limit mini çubuk · personel), Kayıt tarihi, Okul durumu, ⋯. Başlık düğmesine -ml-3, ilk sütun sticky.
- [orta · ux] Toplam sayı hiçbir yerde yok ('248 okul', '17 eşleşen'): operatör kaç kayıt olduğunu bilmeden 'Daha fazla göster'e basıyor; 'Tüm eşleşenleri seç (en fazla 50)' hangi kümeyi seçtiğini söylemiyor. — kanıt: apps/web/src/routes/admin/organizations/index.tsx — dahaVar / 'Tüm eşleşenleri seç'; features/platform-admin/api/organizations-arama.ts (RPC toplam döndürmüyor, yalnız daha_var) — öneri: RPC'ye toplam_eslesen ekle; başlık altına '248 okul' / 'Süzgeçle 17 okul' satırı; 'Tüm eşleşenleri seç' yerine 'Bu sayfadaki 50 okulu seç · 17 eşleşenin tamamı' metni.
- [orta · gorsel] Toplu seçim çubuğu sayfa zeminiyle AYNI renkte (bg-natural-surface) ve yalnız 1.2:1 kenarlıklı: seçim yapınca beliren, kritik işlemleri taşıyan araç çubuğu zor fark ediliyor (koyu temada #0E1512 üstünde #22302A). Dört secondary düğme + 'uygun kayıt yok' notları çubuğu kalabalıklaştırıyor. — kanıt: apps/web/src/features/platform-admin/components/secim-cubugu.tsx — className (sticky top-0 border border-natural-border bg-natural-surface); styles/app.css — natural-border / natural-surface — öneri: Yükseltilmiş yüzey (bg-natural-surface-raised + shadow-popover) ve sol kenarda accent şerit; ya da alt-sabit (fixed bottom) eylem çubuğu: '{n} okul seçildi' + tek birincil 'Toplu işlem ▾' menüsü.
- [orta · tutarlilik] Aktif destek oturumu varken Okul detayı yazma eylemlerini kapatıp nedenini yazıyor ('Önce açık destek oturumunuzu kapatın'); liste satır menüsü ve toplu işlemler kapatmıyor — operatör işlemi deneyip DB'nin destek_oturumu_yasak hatasını toast olarak görüyor. — kanıt: apps/web/src/features/platform-admin/components/okul-detay-eylemler.tsx — disabled={destekOturumu !== null}; routes/admin/organizations/index.tsx — SatirIslemleri ve toplu EylemDugmesi (koşul yok) — öneri: useDestekOturumu sonucunu liste ekranına da uygula (satır menüsü öğeleri ve toplu düğmeler disabled + tek satırlık açıklama şeridi).
- [orta · tutarlilik] Dışa aktarma el yapımı 'Excel'e aktar' düğmesiyle; G109 standardındaki tek 'Dışa aktar' menüsü (Excel/CSV/PDF) bu liste ekranında yok. Okul kabuğu listelerinde aynı yerde 'Dışa aktar ▾' var. — kanıt: apps/web/src/routes/admin/organizations/index.tsx — disaAktarButonu (useExcelAktar); components/ui/disa-aktar-menusu.tsx (excelIndir seçeneği sunucu üretimini zaten destekliyor); tarama-acik/yonetici/children-1280.jpeg (okul tarafı 'Dışa aktar' menüsü) — öneri: DisaAktarMenusu'nu excelIndir (EF export) + CSV + PDF ile kullan; üç platform listesinde aynı konum (başlık eylemleri).
- [orta · ux] Okul aç formu: Şehir serbest metin (81 il seçimi yok), Adres tek satır Input, Telefon doğrulamasız, 'Dönem bitişi' yerel type=date (diğer diyaloglarda DatePicker), Vazgeç düğmesi yok; kurucunun hesabı olup olmadığı gönderimden sonra ('Bu e-postayla kayıtlı hesap yok') anlaşılıyor; açıklamada 'ÖNCEDEN' büyük harfle bağırıyor. Uzat diyaloğu da mevcut bitişi göstermiyor ve '+7 gün/+1 ay' hızlı seçimi yok (ortak diyalog, ortakDesenler'e bak). — kanıt: apps/web/src/features/platform-admin/components/okul-ac-dialog.tsx; features/platform-admin/messages.ts — okulAc.aciklama / okulAc.hatalar.bulunamadi; manage-org-dialogs.tsx — ExtendSubscriptionDialog — öneri: 3 adımlı akış (Okul bilgisi → Kurucu hesabı: e-posta yazılırken 'Hesap bulundu · Ayşe Yılmaz' canlı doğrulaması → Paket ve dönem); il için Radix Popover tabanlı combobox (yeni bağımlılık gerekmez); DatePicker; Vazgeç düğmesi.
- [orta · gorsel] Mobilde AdminKart başına 6 alan + işlem menüsü: kart yoğunluğu düşük; okul kabuğunda 27 kartlık listenin 375 px görüntüsü ≈ 6.600 px (children-375). 50 okullu bir sayfa operatör için çok uzun kaydırma. — kanıt: apps/web/src/routes/admin/organizations/index.tsx — kartlar={...AdminKart alanlar 6 satır}; tarama-acik/yonetici/children-375.jpeg (aynı VeriKarti bileşeni, vekil) — öneri: Kompakt iki satırlık kart: üstte ad + durum rozeti, altta 'Standart · bitiş 12.03.2027 · 27 öğrenci'; ayrıntı karta dokununca Sheet'te.
- [düşük · metin] Dil tutarsızlıkları: kolon 'Plan' ↔ menü/H1 'Paketler' ↔ düğme 'Paket Değiştir'; 'Okul Durumu' ve 'Abonelik Durumu' yan yana iki 'Aktif' rozeti; boş filtre mesajı 'Aramanla eşleşen okul yok' sen kipinde (G93 'siz/hitapsız' politikası). — kanıt: apps/web/src/features/platform-admin/messages.ts — kolonlar.plan, kabuk.planlar, islem.paketDegistir, filtre.bosFiltreli — öneri: Her yerde 'Paket'; 'Aramayla eşleşen okul yok'; Okul Durumu yalnız askıda/iptalde rozetle (aktifte rozet gösterme) ya da tek birleşik durum sütunu.
- [düşük · ux] Boş durumlar eylemsiz: filtresiz boşta 'Okul aç' bağlantısı, filtreli boşta 'Filtreleri temizle' yok; ilk yüklemede filtre şeridi çizilmediğinden veri gelince yer kayması oluyor. — kanıt: apps/web/src/routes/admin/organizations/index.tsx — EmptyState kullanımları ve isPending dalı — öneri: Filtreli boşa 'Filtreleri temizle' düğmesi; filtresiz boşa 'Okul aç'; iskelete filtre şeridi yer tutucusu.

**Yeniden düzenleme fırsatları:**

- Korunacak: URL'de süzgeç/sıralama, imleçli sayfalama, hepsi-ya-hiç toplu işlemler (etkilenen okul listesi + 50 tavan), 'Bekleyen talebi var' kısayolu, tablo→kart dönüşümü, tek sözlük ve ortak SatirIslemleri.
- Kayıtlı görünümler (sekme + sayaç): Tümü · Süresi dolacak (7 gün) · Süresi dolmuş · Deneme · Bekleyen talebi olan · Askıda; Durum/Arama/Sıralama bunların üstüne süzgeç. Sayaçlar RPC'den (tek çağrı).
- Tablo v2: Okul (ad + şehir) · Abonelik (plan · durum rozeti · bitiş + 'N gün kaldı') · Kullanım (öğrenci/limit mini çubuk, %90+ warning) · Kayıt · Durum · ⋯; yapışkan başlık + ilk sütun; satır tıklayınca sağda Sheet 'hızlı bakış' (künye, son 5 işlem, hızlı eylemler, 'Destek oturumu başlat').
- Toplu eylem çubuğu alt-sabit, yükseltilmiş yüzeyde; yıkıcı 'Askıya al' danger onayı + etkilenecek kullanıcı sayısı. DisaAktarMenusu başlıkta.
- Arama: ad, şehir, kurucu e-postası/adı, telefon; sonuç sayısı; ilk yüklemede filtre iskeleti. 'Okul aç' 3 adımlı sihirbaz (canlı kurucu hesabı doğrulaması, il combobox'ı).
- Mobil: 2 satırlık kompakt kart + ⋯ menüsü; sıralama/süzgeç tek 'Süz' Sheet'inde.

**Görüntü notları:** Bu rota için ekran görüntüsü yok; kod + vekil görüntüler. Vekil (okul kabuğu): tarama-acik/yonetici/children-1280.jpeg ve children-375.jpeg, tarama-koyu/yonetici/children-1280.jpeg aynı Card/AdminTablo/VeriKarti/Badge/Checkbox ailesini gösteriyor: açık temada kart kenarlığı ve satır ayraçları çok soluk, başlık satırı krem zeminde muted 12 px; koyu temada tablo kartı sayfa zeminine neredeyse karışıyor, satır ayraçları belirsiz; 375 px'te kart başına 4–6 etiket/değer çifti, liste ≈ 6.600 px. Okul tarafında üstte 'Excel'e aktar' + 'Dışa aktar ▾' + birincil ekleme düğmesi var; platform Okullar'da yalnız 'Excel'e aktar' + 'Okul aç' bulunur. Hesap: ≥1280'de içerik ≈ 992 px; 10 sütun için yatay kaydırma beklenir (doğrulanmadı).

### /admin/organizations/:id — {Okul adı} + durum rozeti (dinamik; sabit H1 yok)

**Roller:** platform_admin (RequirePlatformAdmin + MFA aal2) · **Amaç:** Tek bir okulun künyesini, sayılarını ve plan doluluğunu görmek; abonelik geçmişini, aktif üyeleri ve bekleyen davetleri incelemek; denetim izini ve kullanımı okumak; aboneliği uzatmak, paketi/özellikleri değiştirmek, okulu askıya almak/aktifleştirmek, personel şifre sıfırlama/davet yenileme ve destek oturumu başlatmak.

**Dosyalar:** `apps/web/src/routes/admin/organizations/detail.tsx`, `apps/web/src/features/platform-admin/components/okul-detay-eylemler.tsx`, `apps/web/src/features/platform-admin/components/manage-org-dialogs.tsx`, `apps/web/src/features/platform-admin/components/kullanim-sekmesi.tsx`, `apps/web/src/features/platform-admin/components/limitli-sayi-karti.tsx`, `apps/web/src/features/platform-admin/components/audit-listesi.tsx`, `apps/web/src/features/platform-admin/components/admin-tablo.tsx`, `apps/web/src/features/support-session/components/oturum-baslat-dialog.tsx`, `apps/web/src/features/support-session/messages.ts`, `apps/web/src/features/platform-admin/api/organizations.ts`, `apps/web/src/features/platform-admin/api/usage.ts`, `apps/web/src/features/platform-admin/messages.ts (detay)`

**Başlık şeridi:** açıklama yok; eylemler: Uzat (secondary sm) · Paket Değiştir (secondary sm) · Özellikler (secondary sm) · Askıya Al / Aktif Et (secondary sm) · Destek oturumu / Okula git (secondary sm) · Açık oturum uyarısı: 'Önce açık destek oturumunuzu kapatın' · Soğuma notu: 'Yeni destek oturumu için en erken saat: SS:DD'

**Gezinme:** sekmeler Özet · Abonelik · Kullanıcılar (anahtar: personel) · İşlem Geçmişi · Kullanım (Tabs); alt gezinme: Üstte 'Okul listesine dön' bağlantısı (breadcrumb yok); aktif sekme URL'de ?sekme= (geçersiz değer 'ozet'e düşer); 375 px'te sekme şeridi overflow-x-auto

**Bölümler (sırayla):**

1. Geri bağlantısı 'Okul listesine dön'
2. Başlık: okul adı + okul durumu rozeti + 5 eylem düğmesi
3. Özet: Öğrenci (LimitliSayiKarti) · Personel (LimitliSayiKarti) · Veli · Sınıf · AI asistan limiti (yalnız eşleşen plan varken) KPI'ları; 'Kurucu' kartı (Kayıt Tarihi + kurucu adı/e-postası)
4. Abonelik: abonelik geçmişi tablosu (Plan, Dönem, Durum, Bitiş, Başlangıç, Not)
5. Kullanıcılar: 'Aktif Üyeler' kartı (Ad Soyad, Rol, E-posta, Katılım, Şifre sıfırlama gönder) + 'Bekleyen Davetler' kartı (E-posta, Rol, Oluşturulma, Durum, Daveti yenile)
6. İşlem Geçmişi: AuditListesi (okul kipi; kapsam sabit, Yetkili/İşlem/Tarih süzgeçleri + Excel'e aktar)
7. Kullanım: Son giriş · Son işlem · Öğrenci/limit + 'Son 30 gün' (Yoklama alınan gün, Günlük rapor, Duyuru, Fatura, Destek talebi)
8. Diyaloglar: Aboneliği Uzat · Paket Değiştir · Özellik Ayrıcalıkları · Okulu askıya al/aktifleştir · Şifre sıfırlama bağlantısı gönderilsin mi? (Turnstile) · Davet yenilensin mi? · '{okul} için destek oturumu başlat'

**Eylemler:**

- **Okul listesine dön** (link; Sayfa en üstü (ok ikonlu)): /admin/organizations
- **Uzat** (secondary; PageHeader eylemleri (sm)): Aboneliği Uzat diyaloğu — koşul: Aktif destek oturumu yokken (varsa disabled)
- **Paket Değiştir** (secondary; PageHeader eylemleri): Paket Değiştir diyaloğu (mevcut bitiş bilgisiyle) — koşul: Aktif destek oturumu yokken
- **Özellikler** (secondary; PageHeader eylemleri): Özellik Ayrıcalıkları paneli (Sheet) — koşul: Aktif destek oturumu yokken
- **Askıya Al / Aktif Et** (secondary; PageHeader eylemleri (durum aktifse 'Askıya Al')): ConfirmDialog (askıya alma danger tonlu, 'kullanıcılar erişemeyecek') — koşul: Aktif destek oturumu yokken; iptal edilmiş okulda 'Aktif Et' çıkar
- **Destek oturumu** (secondary; PageHeader eylemleri, en sağda (soğumada altına düşen caption)): '{okul} için destek oturumu başlat' diyaloğunu açar — koşul: Başka okulda açık oturum ya da 30 dk soğuma varsa disabled
- **Okula git** (secondary; 'Destek oturumu' düğmesinin yerine): Okul kabuğuna ('/') geçer — koşul: Bu okulda aktif oturum varken
- **Özet · Abonelik · Kullanıcılar · İşlem Geçmişi · Kullanım** (sekme; Sekme şeridi (Radix Tabs)): ?sekme= günceller (replace)
- **Şifre sıfırlama gönder** (secondary; Aktif Üyeler tablosu/kartı, her satır (sm)): Onay diyaloğu (Turnstile varsa) → sendPasswordReset + best-effort denetim izi; toast 'Şifre sıfırlama bağlantısı gönderildi.' — koşul: Turnstile anahtarı tanımlıysa token gelene dek disabled
- **Daveti yenile** (secondary; Bekleyen Davetler tablosu/kartı, her satır (sm)): ConfirmDialog → admin_resend_invitation; toast 'Davet yenilendi. Okul yeni linki Üyeler ekranından kopyalayabilir.' — koşul: Aktif destek oturumu varsa DB destek_oturumu_yasak
- **Gönder** (primary; Şifre sıfırlama diyaloğu (Vazgeç yok)): Sıfırlama e-postasını yollar — koşul: Captcha gerekiyorsa token olunca
- **Oturumu başlat / Vazgeç** (primary; Destek oturumu diyaloğu alt bilgisi): startSupportSession; başarıda localStorage işareti + oturum sorgusu tazelenir + okul kabuğuna geçilir — koşul: Gerekçe boş değilken
- **Excel'e aktar / Daha fazla göster / filtreler** (secondary; İşlem Geçmişi sekmesi (AuditListesi)): Ayrıntı için /admin/audit kaydına bakın
- **Tekrar dene** (primary; Hata EmptyState'leri (sayfa, personel, davet, kullanım)): İlgili sorguyu yeniler

**Veri giriş alanları:**

- Destek oturumu başlat diyaloğu › **Gerekçe** (textarea, zorunlu): Boşken Oturumu başlat kapalı; maxLength 200 + sayaç 'N/200' — DB CHECK ile aynı tavan; bilgi satırları: Süre 2 saat, Salt-okuma, Okul oturumu görür ve kapatabilir
- Destek oturumu başlat diyaloğu › **Bağlı destek talebi** (select): Yalnız bu okulun açık talebi varsa görünür; varsayılan 'Bağlanmasın' — Talepten oturuma yön var; talep detayından oturum başlatma kısayolu yok
- Destek oturumu başlat diyaloğu › **Düzenleme izni isteyeceğim (okul onaylamalı)** (checkbox): Varsayılan kapalı (salt-okuma) — Gizlilik uyarısı DialogDescription'da: tüm kayıtlar, gizli bilgiler ve dışa aktarma dahil görüntülenebilir
- Şifre sıfırlama diyaloğu › **Turnstile doğrulaması** (özel): VITE_TURNSTILE_SITE_KEY varsa zorunlu; başarısız/yüklenemedi mesajları role=alert — Anahtar yoksa widget hiç çizilmez
- Aboneliği Uzat / Paket Değiştir / Özellikler › **(Okullar ekranındaki diyaloglarla aynı)** (özel, zorunlu): Okullar kaydına bakın — Hedef detayQuery'den türer (ayrı liste sorgusu yok)

**Listeler:**

- **Abonelik geçmişi** — sütunlar: Plan, Dönem (Aylık/Yıllık/'Dönem belirtilmedi'), Durum (rozet), Bitiş, Başlangıç, Not; süzgeçler: —; sıralama: RPC: oluşturulma azalan (ilk satır güncel abonelik; işaretlenmez); sayfalama: Yok; kart dönüşümü: <768 px: AdminKart (plan başlık + durum rozeti; Dönem, Bitiş, Başlangıç, Not); satır eylemleri: —
- **Aktif Üyeler** — sütunlar: Ad Soyad, Rol (RoleBadge), E-posta, Katılım, İşlem; süzgeçler: —; sıralama: EF sırası; sayfalama: Yok; kart dönüşümü: <768 px: AdminKart (ad + rol rozeti; E-posta, Katılım; işlem düğmesi); satır eylemleri: Şifre sıfırlama gönder
- **Bekleyen Davetler** — sütunlar: E-posta, Rol, Oluşturulma, Durum (Bekliyor info / Süresi dolmuş warning), İşlem; süzgeçler: —; sıralama: RPC sırası; sayfalama: Yok; kart dönüşümü: <768 px: AdminKart; satır eylemleri: Daveti yenile
- **İşlem Geçmişi (AuditListesi, okul kipi)** — sütunlar: Tarih, Okul, İşlem, Yapan, Kayıt türü, IP; süzgeçler: İşlem türü, Yetkili, Başlangıç tarihi, Bitiş tarihi (Kapsam seçici gizli); sıralama: Yeniden eskiye; güne göre gruplu; sayfalama: İmleçli 'Daha fazla göster'; kart dönüşümü: <768 px: AdminKart + gün başlığı satırları; satır eylemleri: —

**Dört durum:** yükleniyor — Sayfa: geri bağlantısı iskeleti (h-6 w-40), başlık (h-9 w-64), 4 × h-28, h-64; sekme içeriği kendi iskeletini taşır (üyeler/davetler 2 × h-11; kullanım 3 × h-28 + h-28); boş — 'Abonelik kaydı yok.' · 'Aktif personel yok.' · 'Bekleyen davet yok.' · kurucu yoksa 'Aktif kurucu üyelik yok' · denetim 'Bu filtreye uyan denetim kaydı yok.'; hata — Sayfa: 'Okul bilgisi yüklenemedi' + RPC'den eşlenen metin + [Tekrar dene] (başlık/geri bağlantısı yok; 'Kayıt bulunamadı' için de Tekrar dene çıkar). Sekme içi hatalar kendi kutusunda ('Davetler yüklenemedi', 'Kullanım özeti yüklenemedi'); yetkisiz — Sayfa: YetkisizTamSayfa (başlık 'Okullar'); Kullanım ve İşlem Geçmişi sekmeleri kendi UnauthorizedState'ini taşır

**Bulgular:**

- [yüksek · bilgi-mimarisi] Özet sekmesi abonelik özetini içermiyor: plan, durum, bitiş/kalan gün, dönem, özellik istisnası sayısı, bekleyen talep, açık destek talebi hiçbiri yok; yalnız sayaç kartları + 'Kurucu' kartı. Başlıktaki Uzat/Paket Değiştir eylemleri neyi değiştirdiğini göstermeyen bir ekranda; güncel plan yalnız Abonelik sekmesinde tablonun İLK satırı (işaretsiz). Operatör her müşteri bakışında iki sekme gezmek zorunda. — kanıt: apps/web/src/routes/admin/organizations/detail.tsx — TabsContent ozet (Stat/LimitliSayiKarti + Kurucu kartı); abonelikGecmisi[0] yalnız diyalog hedefi için kullanılır; features/platform-admin/api/organizations.ts OrganizationDetail — öneri: Başlık altına ya da sağ sütuna 'Okul kartı': plan + durum + bitiş ('12.03.2027 · 143 gün') + dönem + özellik istisnası + bekleyen talep/açık destek bağlantıları + kurucu. Abonelik sekmesinde güncel satırı 'Güncel' rozetiyle vurgula.
- [yüksek · islev] Başlık rozeti iptal edilmiş okulu YEŞİL gösteriyor (suspended → danger, diğer → success; 'İptal Edildi' etiketi success). Ayrıntı Okullar kaydında; burada yanlış sinyal başlığın hemen yanında. — kanıt: apps/web/src/routes/admin/organizations/detail.tsx — PageHeader title Badge (detay.kunye.status === 'suspended' ? 'danger' : 'success') — öneri: Ortak okul durumu ton sözlüğü (Okullar kaydındaki öneri).
- [orta · ux] Başlıkta 5 eşit ağırlıkta secondary sm düğme: birincil eylem yok; yıkıcı 'Askıya Al' 'Uzat'ın yanında aynı stilde; en riskli ve en güçlü eylem 'Destek oturumu' etiketi fiil içermiyor (isim olarak okunuyor) ve en sağda, soğuma notu mutlak konumlu caption olarak altına taşıyor. — kanıt: apps/web/src/features/platform-admin/components/okul-detay-eylemler.tsx — baslikEylemleri; features/support-session/messages.ts panel.destekOturumu = 'Destek oturumu'; tarama-acik/yonetici/children_id-1280.jpeg (okul Öğrenci detayı başlığında yıkıcı eylem 'Öğrenciyi Arşivle' dangerSecondary, diğerleri secondary) — öneri: Hiyerarşi: 'Destek oturumu başlat' (primary), 'Abonelik ▾' (Süreyi uzat · Paketi değiştir), 'Özellikler', yıkıcı 'Okulu askıya al' okul detay başlığındaki kalıpla dangerSecondary (ya da ⋯ menüsünde ayrı bölümde danger renk).
- [orta · bilgi-mimarisi] Künye eksik: şehir, telefon, adres, kampüs, abonelik başlangıcı yok; 'Okul aç' ile girilen şehir/telefon/adres panelde hiçbir yerde görünmüyor. 'Kurucu' kartının başlığı 'Kurucu' iken içinde 'Kayıt Tarihi' de var. — kanıt: apps/web/src/features/platform-admin/api/organizations.ts — OrganizationDetail.kunye {id, name, status, createdAt}; routes/admin/organizations/detail.tsx — Kurucu kartı — öneri: get_org RPC'sine şehir/telefon/adres/kampüs ekle; kartı 'Okul bilgileri' (kayıt tarihi, şehir, telefon) ve 'Kurucu' (ad, e-posta, kopyala) olarak ikiye böl.
- [orta · ux] Kullanıcılar sekmesi: her aktif üyede ham 'Şifre sıfırlama gönder' secondary düğmesi (satır başına tekrarlı gürültü, yanlış tıklama riski); kullanıcı başına 'son giriş' ya da durum yok; bekleyen davetler ayrı kart ve ayrı 'Daveti yenile' düğmesiyle üyelerle ilişkisiz. — kanıt: apps/web/src/routes/admin/organizations/detail.tsx — personel tablosu ve davet tablosu satır düğmeleri — öneri: Satır başına ⋯ menüsü (Şifre sıfırlama gönder, Daveti yenile); tek tabloda 'Aktif' ve 'Davet bekliyor' durumlu satırlar; son giriş sütunu.
- [orta · gorsel] Plan doluluk çubuğu (LimitliSayiKarti) her zaman yeşil (bg-natural-accent): %90–100 doluluk warning/danger rengine dönmüyor; limiti dolan okul yükseltme adayıdır — operatörün asıl sinyali görünmüyor. Özet'te 5 KPI 4 sütunlu grid'de 4+1 yetim; Kullanım'da 5 Stat 3+2. — kanıt: apps/web/src/features/platform-admin/components/limitli-sayi-karti.tsx — çubuk dolgusu sabit bg-natural-accent; routes/admin/organizations/detail.tsx grid lg:grid-cols-4 — öneri: Eşik renkleri (≥%80 warning, ≥%100 danger) + 'Yükseltme adayı' ipucu; KPI'ları 3 sütuna al.
- [orta · bilgi-mimarisi] Kullanım sekmesinde sayılar bağlamsız: 'Yoklama alınan gün: 12' (30 günde kaç iş günü?), 'Son giriş' yalnız tarih (saat yok), plan özellikleriyle (kullanılmayan AI/Excel) karşılaştırma yok. — kanıt: apps/web/src/features/platform-admin/components/kullanim-sekmesi.tsx; features/platform-admin/api/usage.ts (son_giris, son_30g) — öneri: '12 / 22 iş günü' biçimi, 'Son giriş: 2 saat önce (14:20)', 'Bu pakette kullanılmayan özellikler' satırı.
- [orta · islev] FeatureOverrideSheet: 'Plan Varsayılanı' seçeneği paketin o özelliği açık mı kapalı mı olduğunu söylemiyor; her seçim ANINDA kaydediliyor (özet/onay yok); açıklama 'geçici olarak geçersiz kılınır' diyor ama kodda bitiş/süre mekanizması yok — yanıltıcı. (Ortak diyaloglar için ortakDesenler'e bak.) — kanıt: apps/web/src/features/platform-admin/components/manage-org-dialogs.tsx — FeatureOverrideSheet, setFeatureOverride({organizationId, featureKey, value}); messages.ts ozelliklerSheet.aciklama — öneri: Her satırda 'Paket: Açık' bilgisi ve değişince 'Bu okulda KAPALI (paket: açık)' rozeti; 'geçici' sözcüğünü kaldır ya da gerçek bitiş tarihi ekle.
- [düşük · tutarlilik] Sayfa-düzeyi 5 sekme Radix Tabs (segment) ile kurulmuş; teknik-mimari §9.4 md.13 sayfa-düzeyi sekme için SekmeCubugu der. Okul tarafındaki Öğrenci detayı da aynı Tabs segmentini kullanıyor (kural lafzı ile uygulama tüm üründe ayrışmış), yani sorun platforma özgü değil; platformda ek olarak sekmelerde sayaç/rozet yok (Kullanıcılar 7 · 2 davet, İşlem Geçmişi) ve aktif sekme için ok-tuşu/taşma solması gibi SekmeCubugu davranışları yok. — kanıt: apps/web/src/routes/admin/organizations/detail.tsx — Tabs/TabsList; components/ui/sekme-cubugu.tsx; teknik-mimari.md Sekme dili (G93-B); tarama-acik/yonetici/children_id-1280.jpeg (okul Öğrenci detayı: Tabs segmenti) — öneri: Kural mı uygulama mı değişecek karar verilsin (md.13 güncelle ya da detay sekmelerini SekmeCubugu'na taşı); her iki durumda sekme etiketine sayaç ekle.
- [düşük · ux] Hata dalı başlıksız/geri bağlantısız tam ekran EmptyState; 'Kayıt bulunamadı' (silinmiş/yanlış kimlik) için 'Tekrar dene' anlamsız. Tarayıcı sekme başlığı sabit ('İLK ADIM PORTAL — Okul Yönetim Sistemi'): çok sekmede okul ayırt edilemez. — kanıt: apps/web/src/routes/admin/organizations/detail.tsx — detayQuery.isError dalı; apps/web/index.html <title>; uygulamada document.title yönetimi yok (yalnız lib/print.ts) — öneri: Hata ekranında 'Okul listesine dön' + bulunamadı için ayrı metin; document.title = '{Okul} · Platform Yönetimi'.

**Yeniden düzenleme fırsatları:**

- Korunacak: ?sekme= URL durumu, destek oturumu başlatma diyaloğunun gerekçe/süre/gizlilik anlatımı ve soğuma açıklaması, tabloların kart dönüşümü, her sekmenin kendi dört durumu, Turnstile'lı şifre sıfırlama.
- İki sütunlu düzen: solda SekmeCubugu + içerik, sağda yapışkan 'Okul kartı' (durum rozeti, plan, bitiş + kalan gün çubuğu, dönem, özellik istisnası sayısı, kurucu (e-posta kopyala), şehir/telefon, bekleyen talep ve açık destek bağlantıları). Okul kartında birincil 'Destek oturumu başlat' ve 'Abonelik ▾' menüsü.
- Özet sekmesi 'Etkinlik akışı': abonelik değişiklikleri + talepler + destek talepleri + denetim kayıtlarının birleşik dikey zaman çizelgesi (son 30 gün); KPI'lar üç sütun, plan doluluğu eşik renkli.
- Başlık: ad + durum rozeti; ⋯ menüsünde ayrı bölümde danger 'Okulu askıya al'; aktif destek oturumunda başlıkta mini durum ('Oturum açık · 47 dk · Okula git').
- Kullanıcılar sekmesi tek tablo: Aktif / Davet bekliyor / Süresi dolmuş durumları, son giriş, satır ⋯ menüsü (Şifre sıfırlama, Daveti yenile).
- Kullanım sekmesi bağlamlı: '12/22 iş günü', son giriş göreli, kullanılmayan paket özellikleri, limit yaklaşma uyarısı; sekme etiketlerinde sayaç.

**Görüntü notları:** Bu rota için ekran görüntüsü yok; kod çıkarımı. Başlık eylem kutusu flex-wrap: 1280 px'te 5 düğme başlığın sağında tek satır, uzun okul adında alta sarar; 375 px'te 3 satıra kadar sarar ve en alttaki 'Destek oturumu' düğmesinin caption'ı mutlak konumla sağa taşar. Sekme şeridi 375 px'te yatay kaydırılır. Vekil: tarama-acik/yonetici/children_id-1280.jpeg (okul Öğrenci detayı): H1 avatar + ad + durum rozeti, sağda 4 eylem (3 secondary + kırmızı çerçeveli yıkıcı 'Öğrenciyi Arşivle'), Radix Tabs segmenti (Genel · Veliler · Devam · Günlük Raporlar · Aidat · Evraklar · Notlar), 'Genel' sekmesinde çekirdek bilgi kartı (doğum tarihi, sınıf, kayıt tarihi, onay) + Fotoğraf + Sağlık kartları tek sütun; platform Okul detayının Özet sekmesinde karşılığı olan abonelik özeti yok ve sağ rail yok.

### /admin/plans — Paketler

**Roller:** platform_admin (RequirePlatformAdmin + MFA aal2; plan yazmaları STRICT aal2) · **Amaç:** Satışa açık paket kataloğunu (fiyat, limitler, özellikler, yayın durumu, sıra) görmek ve yönetmek: yeni paket eklemek, düzenlemek (tüm okulları etkiler), yayından kaldırmak/yayınlamak ve kullanılmayan paketi silmek.

**Dosyalar:** `apps/web/src/routes/admin/plans.tsx`, `apps/web/src/features/platform-admin/components/plan-duzenle-dialog.tsx`, `apps/web/src/features/platform-admin/api/plans.ts`, `apps/web/src/features/platform-admin/components/yetkisiz-tam-sayfa.tsx`, `apps/web/src/features/platform-admin/messages.ts (planlar, ozelliklerSheet, paraBicimleKurusla)`

**Başlık şeridi:** açıklama yok; eylemler: Yeni paket (primary)

**Gezinme:** sekmeler — (yok); alt gezinme: Yok

**Bölümler (sırayla):**

1. Başlık şeridi: H1 'Paketler' + Yeni paket
2. Paket kartı ızgarası (md:2, lg:4 sütun; sıra: yayında olanlar önce, sort_order, ad): ad + yayın rozeti; aylık fiyat / yıllık fiyat / 'Sıra N'; Öğrenci limiti, Personel limiti, AI asistan limiti; 'Özellikler' listesi (yalnız açık özellikler); Düzenle / Yayından kaldır-Yayınla / Sil düğmeleri
3. Paket formu diyaloğu (yeni/düzenle) + 'Plan değişikliğini onayla' ConfirmDialog
4. Yayından kaldır / Yayınla onayı, Sil onayı (danger)

**Eylemler:**

- **Yeni paket** (primary; PageHeader eylemleri): Boş 'Yeni paket' formunu açar (sıra alanı en büyük sıra + 10 önerir)
- **Düzenle** (secondary; Her kartta ilk düğme (sm, tam genişlik; aria-label '{plan} planını düzenle')): Paket formunu düzenleme kipinde açar; Kaydet önce 'tüm okulları etkiler' onayı ister
- **Yayından kaldır / Yayınla** (secondary; Her kartta ikinci düğme (tam genişlik)): ConfirmDialog: 'Bu paket yeni seçimlere kapanır; mevcut aboneler etkilenmez.' / 'Paket yeni okullar için seçilebilir olur.' — koşul: 'trial' paketinde düğme hiç çizilmez
- **Sil** (secondary; Her kartta üçüncü düğme (tam genişlik)): ConfirmDialog (danger): 'Bu paket kalıcı olarak silinir; bu işlem geri alınamaz.' Sunucu kapıları plan_yayinda / plan_kullanimda — koşul: Yalnız yayında olmayan kartta
- **Kaydet** (primary; Paket formu alt bilgisi (Vazgeç yok)): Yeni kipte RPC admin_create_plan; düzenlemede 'Plan değişikliğini onayla' sonrası update_plan — koşul: zod doğrulaması geçince
- **Kaydet (onay)** (primary; 'Plan değişikliğini onayla' ConfirmDialog): '{plan} planındaki değişiklik bu planı kullanan tüm okulları anında etkiler. Emin misiniz?' — koşul: Yalnız düzenleme kipinde
- **Tekrar dene** (primary; Hata EmptyState'i): Paketleri yeniden yükler

**Veri giriş alanları:**

- Paket formu › **Paket kodu** (metin, zorunlu): Yalnız yeni kipte; ^[a-z0-9_]{2,32}$ (hata metni = yardım metni); çakışmada 'Bu kodla bir paket zaten var.' — Oluşturulduktan sonra değiştirilemez; kod 'trial' özel
- Paket formu › **Paket Adı** (metin, zorunlu): Boş olamaz ('Paket adı girilmeli.') — İki kipte de görünür
- Paket formu › **Aylık Fiyat (₺, KDV dahil)** (sayı, zorunlu): Boş olamaz, ≥ 0, step 0.01; 2 ondalığa yuvarlanır — type=number (spinner gizli)
- Paket formu › **Yıllık Fiyat (₺, KDV dahil)** (sayı): Boş = yıllık seçenek yok; doluysa 0–9999999999.99, en çok iki ondalık — Açıklama: 'Boş bırakılırsa bu pakette yıllık seçenek olmaz.'
- Paket formu › **Teklif usulü** (switch): Boolean — Açıkken okul sayfasında fiyat gösterilmez; fiyat alanları ile limitler arasında duruyor
- Paket formu › **Öğrenci Limiti (boş = sınırsız)** (sayı): Boş geçerli; doluysa tam sayı 1–2147483647 — Anlam etikette parantez içinde
- Paket formu › **Personel Limiti (boş = sınırsız)** (sayı): Aynı kural
- Paket formu › **Günlük AI İstek Limiti** (sayı): Boş geçerli; doluysa tam sayı 0–10000 — Boş = AI KAPALI (Öğrenci/Personel'deki boş = sınırsız anlamının tersi)
- Paket formu › **Sıra** (sayı, zorunlu): Tam sayı 0–10000 — Okul sayfasındaki sıra; küçük olan üstte (teknik alan)
- Paket formu › **Aidat Takibi · Kura · AI Asistan · Veli Portalı · Excel Dışa Aktarma · Çok Şube** (switch): 6 boolean (features JSON'u tam değiştirilir) — Etiket üstte, anahtar altta; 6 satır dikey

**Listeler:**

- **Paket kartları** — sütunlar: Ad + yayın rozeti (Yayında success / Yayında değil warning), Aylık fiyat veya 'Teklif usulü', Yıllık fiyat / 'Yıllık yok', Sıra N, Öğrenci limiti, Personel limiti, AI asistan limiti ('Kapalı' ya da 'N istek/gün'), Özellikler (yalnız açık olanlar), Düzenle / Yayından kaldır-Yayınla / Sil; süzgeçler: —; sıralama: İstemcide: yayında olanlar önce, sort_order artan, eşitlikte ad (tr); sayfalama: Yok; kart dönüşümü: Zaten kart ızgarası: md 2 sütun, lg 4 sütun, dar ekranda tek sütun; kart flex-col, düğmeler alta hizalı (mt-auto); satır eylemleri: Düzenle, Yayından kaldır / Yayınla, Sil (yalnız yayında olmayan)

**Dört durum:** yükleniyor — 4 × h-64 iskelet kart (lg:4 sütun); boş — 'Henüz plan yok' + 'Plan kataloğu oluşturulunca burada listelenecek.' (CTA yok; başlıkta Yeni paket var); hata — 'Planlar yüklenemedi' + 'Bağlantınızı kontrol edip tekrar deneyin.' + [Tekrar dene]; yetkisiz — YetkisizTamSayfa (başlık 'Paketler')

**Bulgular:**

- [orta · bilgi-mimarisi] Kart yalnız AÇIK özellikleri listeliyor (olmayanlar görünmez): paketler birbiriyle kıyaslanamıyor. Her paketi kaç okulun kullandığı hiçbir yerde yok; yayından kaldırma/silme kararının en kritik girdisi bu iken engel yalnız denemeden sonra toast olarak geliyor ('Bu paketi kullanan bir okul ya da bekleyen abonelik talebi var'). — kanıt: apps/web/src/routes/admin/plans.tsx — aktifOzellikler (FEATURE_KEYS süzgeci); features/platform-admin/messages.ts hatalar.plan_kullanimda; api/plans.ts AdminPlanRow (kullanan okul sayısı yok) — öneri: Karşılaştırma matrisi (satır: fiyat, limitler, 6 özellik ✓/—; sütun: paket) + her pakette 'Kullanan okul: N' (süzgeçli Okullar bağlantısı); Sil yalnız N=0 iken etkin.
- [orta · ux] Her kartta 3 tam genişlik secondary düğme art arda (Düzenle / Yayından kaldır / Sil): hiyerarşi yok, yıkıcı 'Sil' ve 'Yayından kaldır' sıradan düğme, yanlış tıklama riski; ConfirmDialog danger ✓ ama düğmenin kendisi ayırt edilmiyor. — kanıt: apps/web/src/routes/admin/plans.tsx — kart alt kısmı (Button variant='secondary' size='sm' className='w-full' ×3) — öneri: Düzenle tek görünür düğme; Yayından kaldır/Sil kart sağ üst ⋯ menüsünde (Sil danger renkli, ayrı bölüm).
- [orta · ux] Paket formu 15 alanlık tek sütun, bölümsüz (Fiyat · Limit · Özellik karışık: 'Teklif usulü' iki fiyat alanının altında, 'Sıra' özelliklerin önünde), diyalog içinde iç kaydırma (max-h-[70vh]), Vazgeç yok. Boş-anlamlar ters: Öğrenci/Personel 'boş = sınırsız' ↔ AI 'boş = kapalı' — komşu alanlarda zıt kural hata riski. — kanıt: apps/web/src/features/platform-admin/components/plan-duzenle-dialog.tsx — alan sırası ve form sınıfı (flex max-h-[70vh] overflow-y-auto); messages.ts duzenleDialog.alanlar.cocuk/personel/aiLimit — öneri: Sağ Sheet'te bölümlü form (Fiyatlandırma · Limitler · Özellikler); limitler için 'Sınırsız' anahtarı + sayı (AI için 'Kapalı' anahtarı); altta canlı 'okul sayfasında önizleme' ve Vazgeç/Kaydet.
- [orta · metin] Plan/Paket karışık: menü ve H1 'Paketler' iken diyalog başlığı '{plan} Planını Düzenle', onay 'Plan değişikliğini onayla', boş 'Henüz plan yok', hata 'Planlar yüklenemedi', toast 'Plan güncellendi.', Okullar kolonu 'Plan'. — kanıt: apps/web/src/features/platform-admin/messages.ts — planlar.duzenleDialog.baslik/basarili, planlar.kaydetOnay, planlar.bos, planlar.hata, kolonlar.plan — öneri: Kullanıcıya görünen her yerde 'Paket' (kod/DB adı plans kalır).
- [düşük · gorsel] 'Yayında değil' rozeti warning (turuncu): yayında olmayan paket hata değil, nötr taslak durumu; fiyat satırları (15 px aylık, 12 px yıllık, 12 px muted 'Sıra N') hiyerarşisiz; kartlar lg'de sabit 4 sütun (5. paket alta düşer); özellik listesi düz metin satırları (✓ ikonu yok). — kanıt: apps/web/src/routes/admin/plans.tsx — Badge tone={plan.isActive ? 'success' : 'warning'}, grid lg:grid-cols-4 — öneri: Yayında değil → neutral; fiyat text-title Nunito; özellikler ✓/— ikonlu; matris görünümünde sütun sayısı serbest.
- [düşük · ux] Fiyat/limit değişikliğinin okul tarafında nasıl görüneceğine dair önizleme yok; 'Teklif usulü' ve 'yıllık yok' kombinasyonunun sonucu operatör için sürpriz olabilir. — kanıt: apps/web/src/features/platform-admin/components/plan-duzenle-dialog.tsx; features/subscription (okul fiyat merdiveni, vekil: tarama-acik/yonetici/settings_abonelik_plan-1280) — öneri: Formun altında okul 'Paketler' satırının canlı önizlemesi (aylık/yıllık/teklif durumları).

**Yeniden düzenleme fırsatları:**

- Korunacak: iki aşamalı kaydet ('tüm okulları etkiler'), KDV dahil etiketleri, kuruşlu fiyat gösterimi (paraBicimleKurusla), yayından kaldırınca mevcut abonelerin etkilenmemesi, trial paketinin korunması, tr collation sıralama.
- Karşılaştırma matrisi: sütunlar paketler (üstte ad + yayın rozeti + aylık/yıllık fiyat), satırlar Öğrenci limiti, Personel limiti, AI limiti, 6 özellik (✓/—), 'Kullanan okul N'; sütun başlığında ⋯ menüsü (Düzenle, Yayından kaldır, Sil). Sıra, sütunları ←/→ düğmeleriyle yer değiştirerek (yeni bağımlılık gerektiren sürükle-bırak yerine) düzenlenir ve 'Sıra' alanı formdan kalkar.
- Düzenleme sağ Sheet'te: Fiyatlandırma (aylık, yıllık, teklif usulü) · Limitler ('Sınırsız' anahtarı + sayı; AI için 'Kapalı') · Özellikler (anahtar listesi); üstte UyariKutusu 'N okulu etkiler'; altta okul fiyat satırı önizlemesi; Vazgeç + Kaydet.
- Yeni paket: mevcut bir paketi 'kopyala' seçeneği (kod otomatik önerilir).

**Görüntü notları:** Bu rota için ekran görüntüsü yok; kod çıkarımı. 1280 px'te 4 sütun: kart ≈ 230 px; ad+rozet satırı dar (G70 D-1 ile rozet shrink-0). Vekil: okul tarafı Aidat Planları (tarama-acik/yonetici/fees_plans-1280) PageHeader'da açıklama + birincil 'Yeni Plan' düğmesi ve sade tablo kullanıyor; platform kart ızgarası daha ağır (kart başına 3 düğme). Koyu temada kartlar zemine yakın, 'Yayında değil' turuncu rozet dikkat çekiyor.

### /admin/requests — Talepler

**Roller:** platform_admin (RequirePlatformAdmin + MFA aal2; çözümleme/uygulama RPC'leri STRICT aal2) · **Amaç:** Okulların gönderdiği abonelik taleplerini (yükseltme, süre uzatma, düşürme, iptal) kuyrukta görmek; talebi uygulamak (paket değiştir / süre uzat), sonuçlandırmak ya da gerekçeyle reddetmek; geçmiş talepleri durum ve okula göre süzmek.

**Dosyalar:** `apps/web/src/routes/admin/requests.tsx`, `apps/web/src/features/platform-admin/components/talep-sonuc-dialog.tsx`, `apps/web/src/features/platform-admin/components/manage-org-dialogs.tsx (ChangePlanDialog, ExtendSubscriptionDialog)`, `apps/web/src/features/platform-admin/components/toplu-dialoglar.tsx (TopluReddetDialog)`, `apps/web/src/features/platform-admin/components/secim-cubugu.tsx`, `apps/web/src/features/platform-admin/components/admin-tablo.tsx`, `apps/web/src/features/platform-admin/use-imlecli-liste.ts`, `apps/web/src/features/platform-admin/use-satir-secimi.ts`, `apps/web/src/features/platform-admin/use-excel-aktar.ts`, `apps/web/src/features/platform-admin/api/requests-arama.ts`, `apps/web/src/features/platform-admin/api/requests.ts`, `apps/web/src/features/platform-admin/messages.ts (talepler)`

**Başlık şeridi:** açıklama yok; eylemler: Excel'e aktar (secondary + indirme ikonu; yükleniyor/hata/satır yokken disabled)

**Gezinme:** sekmeler Bekleyen · Sonuçlanan · Reddedilen · Tümü (Tabs); alt gezinme: Durum süzgeci ?durum= (varsayılan pending), okul süzgeci ?okul=<uuid>. Sekmeler süzgeç segmenti olarak kullanılıyor: TabsContent yok, elle role=tabpanel + aria-controls ile tek liste paneline bağlı; sekmelerde sayaç yok.

**Bölümler (sırayla):**

1. Başlık şeridi: H1 'Talepler' + Excel'e aktar (açıklama yok)
2. Durum sekmeleri (Bekleyen · Sonuçlanan · Reddedilen · Tümü)
3. Okul süzgeci şeridi (role=status; yalnız ?okul= varken): 'Yalnız seçili okulun talepleri gösteriliyor' + Filtreyi kaldır
4. Toplu seçim çubuğu (yalnız seçim varken): '{n} kayıt seçildi' + Reddet + Seçimi temizle
5. Talep tablosu (≥768 px) / AdminKart listesi (<768 px)
6. 'Daha fazla göster'
7. Diyaloglar: Paket Değiştir (Uygula) · Aboneliği Uzat (Uzat) · Talebi sonuçlandır / Talebi reddet · Toplu Reddet

**Eylemler:**

- **Excel'e aktar** (secondary; PageHeader eylemleri): platform-admin EF 'export' (liste: talepler) — süzgeçli listeyi sunucuda xlsx üretir, audit kaydı dosyadan önce yazılır — koşul: Satır yoksa / yüklenirken / hatada disabled
- **Bekleyen · Sonuçlanan · Reddedilen · Tümü** (sekme; Sayfa üstü segment): ?durum= günceller (okul süzgeci korunur); seçim sıfırlanır
- **Filtreyi kaldır** (ghost; Okul süzgeci şeridi (sm)): ?okul= parametresini siler — koşul: Yalnız geçerli bir ?okul= uuid'i varken
- **Tümünü seç / {Okul} seç (onay kutuları)** (özel; Başlık satırı ve her satır/kart): Toplu seçim — koşul: Her sekmede çizilir (Sonuçlanan/Reddedilen'de uygun toplu eylem olmasa da)
- **Reddet (toplu)** (secondary; Toplu seçim çubuğu (sm)): Toplu Reddet diyaloğu (gerekçe zorunlu); bekleyen seçili satırları hedefler — koşul: Seçimde bekleyen talep yoksa ya da seçim > 50 ise disabled; 'Seçimde bu eyleme uygun kayıt yok' notu
- **Seçimi temizle** (ghost; Toplu seçim çubuğu sağ ucu): Seçimi sıfırlar — koşul: Seçim varken
- **{Okul adı}** (link; Okul sütunu / kart başlığı): Okul detayına gider
- **Uygula** (secondary; İşlemler sütunu (sm)): Paket Değiştir diyaloğunu talepteki hedef paket ve dönemle ön seçili açar; başarıda 'Talebi sonuçlandır' diyaloğu otomatik açılır — koşul: Yalnız bekleyen yükseltme/düşürme talebinde
- **Uzat** (secondary; İşlemler sütunu): Aboneliği Uzat diyaloğu (talepteki dönemle); başarıda sonuçlandır diyaloğu açılır — koşul: Yalnız bekleyen süre uzatma talebinde
- **Sonuçlandır** (secondary; İşlemler sütunu): Talebi uygulamadan 'sonuçlandı' işaretler (yanıt notu isteğe bağlı) — koşul: Bekleyen talepte (her türde)
- **Reddet** (secondary; İşlemler sütunu): Talebi reddeder (yanıt notu zorunlu) — koşul: Bekleyen talepte
- **Talebi sonuçlandır / Talebi reddet (diyalog onayı)** (primary; TalepSonucDialog alt bilgisi (Vazgeç yok)): resolve_request EF eylemi; toast 'Talep sonuçlandırıldı.' / 'Talep reddedildi.' — koşul: Reddette not boş olamaz
- **Uygula (toplu reddet onayı)** (primary; Toplu Reddet diyaloğu (Vazgeç var)): bulkRejectRequests (hepsi-ya-hiç) — koşul: Gerekçe doluyken
- **Daha fazla göster** (secondary; Liste altı): Sonraki sayfa (imleç ts+id) — koşul: dahaVar; yeni süzgeç sonucu gelene dek disabled
- **Tekrar dene** (primary; Hata EmptyState'i): Listeyi yeniler

**Veri giriş alanları:**

- Talebi sonuçlandır / reddet diyaloğu › **Yanıt notu (reddette zorunlu; sonuçlandırmada '(opsiyonel)')** (textarea): maxLength 500; reddette boşken onay kapalı — Açıklama: 'Yanıt notu {okul} okuluna abonelik sayfasında görünür.'; karakter sayacı ve not şablonu yok
- Paket Değiştir (Uygula) diyaloğu › **Yeni Paket · Dönem · Bitiş Tarihi · Not** (özel, zorunlu): Talepteki hedef paket ve dönem ön seçili; hedef paket sonradan yayından kalktıysa uyarı + Kaydet kapalı — Okullar kaydındaki diyalogla aynı
- Aboneliği Uzat (Uzat) diyaloğu › **Dönem · Yeni Bitiş Tarihi · Not** (özel, zorunlu): Bitiş talep anındaki mevcut bitişten (mevcutBitis) türer — Mevcut bitiş bu diyalogda gösterilmez
- Toplu Reddet diyaloğu › **Gerekçe** (metin, zorunlu): trim sonrası boş olamaz — Tek satır Input (tekil reddetmede Textarea 500)

**Listeler:**

- **Abonelik talepleri** — sütunlar: (Seçim), Okul (bağlantı), Tür (mor pil: Yükseltme / Süre Uzatma / Düşürme / İptal), Hedef Paket, Dönem (Aylık/Yıllık/'Dönem belirtilmedi'), Okul Notu (max-w-56 kesilir, tam metin title ipucu), Tarih, Durum (Bekliyor warning / Sonuçlandı success / Reddedildi danger), İşlemler; süzgeçler: Durum sekmeleri (Bekleyen varsayılan), ?okul= (yalnız okul listesindeki rozetten); sıralama: RPC sırası (istemci sıralamaz; sıralama denetimi yok; bekleyenlerde FIFO beklenir); sayfalama: İmleçli 'Daha fazla göster'; toplam/bekleme süresi gösterilmez; kart dönüşümü: <768 px: AdminKart (checkbox + okul bağlantısı \| durum rozeti; Tür düz metin, Hedef Paket, Dönem, Okul Notu (tam metin), Tarih; işlem düğmeleri); satır eylemleri: Uygula (yükseltme/düşürme), Uzat (süre uzatma), Sonuçlandır, Reddet

**Dört durum:** yükleniyor — 3 × h-11 iskelet; PageHeader, sekmeler ve (varsa) okul süzgeci şeridi görünür kalır; boş — 'Bekleyen' sekmesinde 'Bekleyen talep yok.'; diğerlerinde 'Bu filtrede talep yok.' (açıklama/CTA/süzgeç temizleme yok); hata — 'Talepler yüklenemedi' + 'Bağlantınızı kontrol edip tekrar deneyin.' + [Tekrar dene]; yetkisiz — YetkisizTamSayfa (başlık 'Talepler'; sekme/süzgeç şeridi çizilmez)

**Bulgular:**

- [orta · bilgi-mimarisi] Sonuçlanan ve Reddedilen sekmelerinde yanıt notu, işlem tarihi ve işleyen operatör ekranda yok: veri geliyor (resolutionNote, resolvedAt) ama yalnız Excel dışa aktarımında 'Sonuç notu' olarak var. Operatör geçmiş bir kararın gerekçesini görmek için Excel indirmek ya da Denetim'i taramak zorunda. — kanıt: apps/web/src/features/platform-admin/api/requests-arama.ts — resolution_note / resolved_at eşlemesi; routes/admin/requests.tsx kolon listesi (yok); messages.ts disaAktar.kolon.talepler.sonucNotu — öneri: Sonuçlanan/Reddedilen satırında 'Yanıt' sütunu (not önizlemesi) + 'İşlem tarihi'; detay panelinde tam metin ve işleyen e-posta.
- [orta · erisilebilirlik] 'Okul Notu' — kararın dayanağı olan en önemli içerik — tabloda max-w-56 ile kesiliyor, tam metin yalnız title ipucunda: klavye ve dokunmatik kullanıcı okuyamaz; satır açılımı ya da detay paneli yok (masaüstünde kesik, mobil kartta tam). — kanıt: apps/web/src/routes/admin/requests.tsx — td className 'max-w-56 truncate' + title={r.note} — öneri: Satıra tıklayınca sağ detay paneli/Sheet'te tam not; tabloda 2 satırlık line-clamp + 'devamı'.
- [orta · ux] Karar bağlamı eksik: tabloda yalnız 'Hedef Paket' var; okulun MEVCUT paketi/bitişi (veri mevcutBitis olarak geliyor ve yalnız diyalogda kullanılıyor), öğrenci sayısı/limit uygunluğu, talebin ne zamandır beklediği (yaş) yok; sıralama denetimi de yok. Operatör 'Standart → Gelişmiş' talebini karşılayıp karşılayamayacağını başka sayfada aramak zorunda. — kanıt: apps/web/src/routes/admin/requests.tsx — kolonlar; features/platform-admin/api/requests-arama.ts (mevcut_bitis alınıyor) — öneri: Satırda 'Standart → Gelişmiş · yıllık' ve 'bekliyor: 3 gün'; detay panelinde mevcut bitiş + öğrenci/limit; en eski önce/yeni önce sıralama.
- [orta · metin] Eylem dili belirsiz: 'Uygula', 'Uzat', 'Sonuçlandır', 'Reddet' aynı ağırlıkta 3 düğme. 'Uygula' diyalogdan sonra sonuçlandır diyaloğunu kendiliğinden açıyor ama 'Sonuçlandır' (uygulamadan işaretle) ayrı düğme olarak yanında duruyor; operatör farkı çıkaramaz. Sonuç diyaloğu X ile kapatılırsa paket değişmiş ama talep 'Bekliyor' kalır. — kanıt: apps/web/src/routes/admin/requests.tsx — TalepIslemleri, ChangePlanDialog onSuccess → setSonuc; features/platform-admin/messages.ts talepler.islem — öneri: Tek birincil 'Uygula ve sonuçlandır' (tür başına), ikincil menüde 'Uygulamadan sonuçlandır' ve danger 'Reddet'; sonuç diyaloğu zincirinde kapatma onayı ('Talep hâlâ bekliyor').
- [orta · islev] İptal ('cancel') talebi için uygulama eylemi yok: yalnız 'Sonuçlandır' / 'Reddet'. Panelde okul ya da aboneliği iptal etmenin yolu da yok (set_status yalnız active\|suspended). İptal talebi 'sonuçlandı' işaretlenip iş başka yerde elle yürütülüyor. — kanıt: apps/web/src/routes/admin/requests.tsx — TalepIslemleri (yalnız upgrade/downgrade → Uygula, extend → Uzat); features/platform-admin/api/organizations.ts SetOrgStatusInput.status: 'active' \| 'suspended' — öneri: İptal talebinde 'Aboneliği iptal et' eylemi (okulu askıya al + abonelik cancelled + okula bilgilendirme) — iş kararı kullanıcıdan; en azından 'Okul detayına git' kısayolu.
- [düşük · ux] Okul süzgeci şeridi okul adını söylemiyor ('Yalnız seçili okulun talepleri gösteriliyor'); okul seçmenin UI yolu yok (yalnız Okullar'daki rozet bağlantısı); durum sekmelerinde sayaç yok (Bekleyen 3); Tür etiketi elle yazılmış mor pil. — kanıt: apps/web/src/routes/admin/requests.tsx — okulFiltresi şeridi ve Tür hücresi (rounded-full bg-accent-purple-bg); messages.ts talepler.okulFiltresi.etiket — öneri: Çip: 'Okul: Mutlu Çocuklar ✕'; sekmelere sayaç; ortak KategoriEtiketi bileşeni.
- [düşük · gorsel] Onay kutusu sütunu her sekmede çiziliyor, ama toplu eylem yalnız 'Reddet' ve yalnız bekleyen satırlarda anlamlı: Sonuçlanan/Reddedilen sekmelerinde seçilebilir ama eylemsiz kutular gürültü; tek eylem için sticky çubuk ağır. — kanıt: apps/web/src/routes/admin/requests.tsx — Checkbox kolonu (durum filtresinden bağımsız); EylemDugmesi 'uygun kayıt yok' notu — öneri: Onay kutularını yalnız Bekleyen sekmesinde göster; toplu reddetmeyi satır menüsüne/başlık menüsüne bağla.

**Yeniden düzenleme fırsatları:**

- Korunacak: ?durum/?okul URL durumu, 'Uygula' sonrası zincirli sonuç diyaloğu fikri, talepten gelen paket ve dönemin diyalogda ön seçili olması (mevcutBitis'ten uzatma tabanı), reddetmede zorunlu gerekçe, toplu reddetmede hepsi-ya-hiç.
- Gelen kutusu düzeni (liste + sağ detay paneli; mobilde liste → tam ekran detay): solda okul, tür, hedef paket, 'bekliyor: 3 gün' ve durum; sağda seçili talebin tam okul notu, mevcut paket → hedef paket farkı (bitiş, öğrenci/limit uygunluğu), tek birincil 'Uygula ve sonuçlandır', danger 'Reddet', yanıt notu şablonları ('Paket değişikliğiniz tamamlandı…').
- Durum sekmeleri sayaçlı ('Bekleyen 3 · Sonuçlanan 41 · Reddedilen 6'); sonuçlananlarda yanıt notu + işlem tarihi + işleyen sütunları; en eski önce sıralama varsayılan.
- İptal talebi için 'Aboneliği iptal et' eylemi ya da okul detayına kısayol (iş kuralı kullanıcı kararı).
- Okul süzgeci çip + okul seçici (yazarak ara); onay kutuları yalnız Bekleyen sekmesinde.

**Görüntü notları:** Bu rota için ekran görüntüsü yok; kod çıkarımı. 1280 px'te 9 sütun (seçim, okul, tür pili, hedef paket, dönem, okul notu, tarih, durum, işlemler): 'Uygula/Uzat + Sonuçlandır + Reddet' üç sm düğme işlemler sütununu en geniş sütun yapar ve satır yüksekliğini artırır; okul notu 224 px'te kesilir. 375 px'te kart başına 5 alan + 3 düğme. Vekil (okul kabuğu children-1280/375, açık/koyu): aynı soluk kart/ayraç dili; platformda Bekliyor rozeti turuncu, Reddedildi kırmızı, Sonuçlandı yeşil.

### /admin/support — Destek

**Roller:** platform_admin (RequirePlatformAdmin + MFA aal2) · **Amaç:** Okulların destek taleplerini (Sorun, İstek, Şikayet, Soru) öncelik ve son mesaja göre görmek; okunmamış/ekli olanları ayırt etmek; talebe girmek ve yanıt bekleyen talepleri toplu kapatmak.

**Dosyalar:** `apps/web/src/routes/admin/support/index.tsx`, `apps/web/src/features/platform-admin/components/admin-tablo.tsx`, `apps/web/src/features/platform-admin/components/secim-cubugu.tsx`, `apps/web/src/features/platform-admin/components/toplu-dialoglar.tsx (TopluKapatDialog)`, `apps/web/src/features/platform-admin/api/support.ts`, `apps/web/src/features/platform-admin/messages.ts (destek)`, `apps/web/src/features/support/zaman.ts`

**Başlık şeridi:** açıklama yok; eylemler: —

**Gezinme:** sekmeler Açık · Kapalı · Tümü (Tabs); alt gezinme: Durum süzgeci ?durum= (varsayılan acik = Yanıt bekliyor + Yanıtlandı). Başlık bağlantısı → /admin/support/:id; okul bağlantısı → /admin/organizations/:id. Sekmelerde sayaç yok.

**Bölümler (sırayla):**

1. Başlık şeridi: yalnız H1 'Destek' (açıklama ve eylem yok)
2. Durum sekmeleri (Açık · Kapalı · Tümü)
3. Tavan uyarı şeridi (≥200 satırda): 'Kuyrukta 200'den fazla talep olabilir; şu an öncelik ve tarih sırasına göre ilk 200 gösteriliyor.'
4. Toplu seçim çubuğu (yalnız seçim varken): Kapat + Seçimi temizle
5. Destek tablosu (≥768 px) / AdminKart listesi (<768 px)
6. Toplu Kapat diyaloğu

**Eylemler:**

- **Açık · Kapalı · Tümü** (sekme; Sayfa üstü segment): ?durum= günceller (replace); seçim sıfırlanır
- **Tümünü seç / {Başlık} seç (onay kutuları)** (özel; Başlık satırı ve her satır/kart): Toplu seçim
- **Kapat (toplu)** (secondary; Toplu seçim çubuğu (sm)): Toplu Kapat diyaloğu; yalnız 'Yanıt bekliyor' (open) seçili talepleri hedefler — koşul: Uygun kayıt yoksa ya da seçim > 50 ise disabled
- **Seçimi temizle** (ghost; Toplu seçim çubuğu): Seçimi sıfırlar — koşul: Seçim varken
- **{Talep başlığı}** (link; Başlık sütunu (okunmamış nokta + başlık + ataç ikonu)): /admin/support/:id
- **{Okul adı}** (link; Okul sütunu / kart alanı): Okul detayı
- **Uygula (toplu kapat onayı)** (primary; TopluKapatDialog (Vazgeç var)): bulkCloseTickets (hepsi-ya-hiç) — koşul: Diyalog açıkken
- **Tekrar dene** (primary; Hata EmptyState'i): Kuyruğu yeniler

**Veri giriş alanları:**

- Toplu Kapat diyaloğu › **(alan yok — yalnız etkilenen talep listesi)** (özel): Seçim ≤ 50, yalnız open talepler — Açıklama metni yok; tekil kapatmadaki 'okul artık yanıt yazamaz' uyarısı burada yok

**Listeler:**

- **Destek kuyruğu** — sütunlar: (Seçim), Okul, Başlık (okunmamış mavi nokta + bağlantı + ataç ikonu), Kategori (mor pil: Sorun/İstek/Şikayet/Soru), Öncelik (Yüksek turuncu pil; Normal/Düşük düz metin), Durum (Yanıt bekliyor warning / Yanıtlandı info / Kapalı neutral), Son mesaj (GG.AA.YYYY SS:DD); süzgeçler: Durum sekmeleri (Açık / Kapalı / Tümü); sıralama: RPC: öncelik yüksek→normal→düşük, sonra en eski son mesaj (istemci yeniden sıralamaz; denetim yok); sayfalama: Yok; sunucu limiti 200, ≥200 satırda uyarı şeridi; kart dönüşümü: <768 px: AdminKart (checkbox + başlık bağlantısı \| durum rozeti; Okul bağlantısı, Kategori pili, Öncelik, Son mesaj); satır eylemleri: —

**Dört durum:** yükleniyor — 3 × h-11 iskelet; PageHeader ve sekmeler görünür; boş — 'Açık' sekmesinde 'Açık destek talebi yok.'; diğerlerinde 'Bu filtrede destek talebi yok.' (açıklama/CTA yok); hata — 'Destek talepleri yüklenemedi' + 'Bağlantınızı kontrol edip tekrar deneyin.' + [Tekrar dene]; yetkisiz — YetkisizTamSayfa (başlık 'Destek')

**Bulgular:**

- [orta · bilgi-mimarisi] 'Açık' sekmesi yanıt bekleyen + yanıtlanmış talepleri birlikte listeliyor; Genel Bakış KPI'ı, nav rozeti ve 'Yanıt bekleyen' kavramı yalnız open sayıyor. Operatörün gerçek iş kuyruğu (yanıt bekleyen) bir sekme değil; fark yalnız Genel Bakış'ta dipnotla açıklanıyor ve KPI'a tıklayınca farklı sayı çıkıyor. — kanıt: apps/web/src/routes/admin/support/index.tsx — normalizeDestekFiltre ('acik'); features/platform-admin/messages.ts destek.filtre.acik, destek.kuyrukDipnot; components/layout/admin-shell.tsx rozetler['/admin/support'] = acikDestek — öneri: Sekmeler: Yanıt bekleyen (sayaçlı, varsayılan) · Yanıtlandı · Kapalı · Tümü; nav rozeti ve KPI aynı küme.
- [orta · ux] Arama (başlık/okul), okul ve öncelik süzgeci, sıralama seçimi yok; sayfalama yok (200 tavanı + uyarı); satırda talebin yaşı/bekleme süresi yok ('Son mesaj' mutlak tarih); okul adına göre gruplama/öncelik vurgusu zayıf. 200+ talepte aranan talebi bulmanın yolu yok. — kanıt: apps/web/src/routes/admin/support/index.tsx — DESTEK_TAVAN, kolonlar; features/support/zaman.ts formatDestekZamani — öneri: Arama + okul/öncelik/kategori süzgeci; 'Bekliyor: 2 sa / 3 gün' sütunu ve 24 saati aşınca warning/danger; imleçli sayfalama.
- [orta · ux] Toplu 'Kapat' diyaloğu sonuç açıklaması taşımıyor ve kapanış geri alınamaz (gecersiz_durum: 'Bu talep kapatılmış; artık değişiklik yapılamaz'): 50'ye kadar talep, tekil akıştaki 'okul artık yanıt yazamaz' uyarısı olmadan nötr 'Uygula' ile kapanıyor. — kanıt: apps/web/src/features/platform-admin/components/toplu-dialoglar.tsx — TopluKapatDialog (yalnız DialogTitle + HedefListesi + 'Uygula'); messages.ts destek.detay.kapatOnay.aciklama (tekil) — öneri: ConfirmDialog danger + 'N talep kapanacak; okullar bu taleplere artık yanıt yazamaz.' + 'N talebi kapat' etiketi.
- [düşük · gorsel] Okunmamış göstergesi yalnız küçük mavi nokta; başlık/satır ağırlığı değişmiyor (e-posta gelen kutusundaki kalın başlık dili yok). 'Öncelik' sütununda her satırda 'Normal' düz metni gürültü; yalnız 'Yüksek' pil. Kategori pili Talepler'deki Tür pili ve platform kimlik pili ile aynı mor. — kanıt: apps/web/src/routes/admin/support/index.tsx — TalepBasligi, ONCELIK_SINIFI, kategori hücresi (bg-accent-purple-bg) — öneri: Okunmamış satır: başlık font-semibold + zemin hafif vurgu; yalnız 'Yüksek' önceliği göster (normal boş); kategori için ayrı accent ya da nötr etiket.

**Yeniden düzenleme fırsatları:**

- Korunacak: öncelik→son mesaj sunucu sıralaması, okunmamış + ek ikonlarının sr-only ikinci kanalı, 200 tavan uyarısı, tablo→kart dönüşümü, ?durum URL durumu, toplu kapatmada hepsi-ya-hiç.
- E-posta gelen kutusu düzeni: sekmeler Yanıt bekleyen (sayaç) · Yanıtlandı · Kapalı · Tümü; üstte arama + okul/öncelik/kategori süzgeci; satırda okunmamış kalın başlık, 'bekliyor 3 gün' (24 saat eşiğinde warning), son mesajın ilk cümlesi önizlemesi; sağ panelde seçili talep (Destek detayı ile aynı bileşen).
- Toplu kapatma ConfirmDialog danger + sonuç cümlesi; satır menüsünde 'Kapat' tekilleri.
- Genel Bakış'taki 'Yanıt bekleyen destek' KPI'ı doğrudan bu görünümün ilk sekmesine bağlanır.

**Görüntü notları:** Bu rota için ekran görüntüsü yok; kod çıkarımı. 1280 px'te 7 sütun rahat sığar; başlık sütunu esnek. Okunmamış nokta size-2 mavi (semantic-info), ataç ikonu size-4. 375 px'te kart başına başlık+rozet, 4 alan; kategori mor pil. Vekil okul kabuğu listeleri (children-1280/375) aynı kart/tablo dilini gösteriyor; koyu temada satır ayraçları belirsiz.

### /admin/support/:id — {Talep başlığı} + durum rozeti (dinamik; sabit H1 yok)

**Roller:** platform_admin (RequirePlatformAdmin + MFA aal2) · **Amaç:** Tek bir destek talebini okumak (yazışma, ek görsel), yanıtlamak, önceliği değiştirmek ve kapatmak; talebi açınca okundu işaretlemek.

**Dosyalar:** `apps/web/src/routes/admin/support/detail.tsx`, `apps/web/src/features/support/components/yazisma-listesi.tsx`, `apps/web/src/features/support/components/ek-onizleme.tsx`, `apps/web/src/features/platform-admin/api/support.ts`, `apps/web/src/features/platform-admin/messages.ts (destek.detay)`, `apps/web/src/features/support/zaman.ts`

**Başlık şeridi:** açıklama yok; eylemler: Talebi kapat (secondary sm; talep kapalıyken görünmez)

**Gezinme:** sekmeler — (yok); alt gezinme: 'Destek kuyruğuna dön' bağlantısı (breadcrumb yok); okul adı → /admin/organizations/:id. İçerik genişliği max-w-4xl (diğer ekranlarda 6xl).

**Bölümler (sırayla):**

1. Geri bağlantısı 'Destek kuyruğuna dön'
2. Başlık: talep başlığı + durum rozeti + Talebi kapat
3. Meta kartı (4 sütun): Okul (bağlantı) · Kategori (mor pil) · Açılış · Öncelik (Select, anında kayıt)
4. Ekli görsel kartı (varsa): imzalı URL önizleme + 'Görseli yeni sekmede aç'
5. Yazışma kartı: mesaj balonları (platform sağda mor, okul solda krem; 'Siz · tarih' / 'Okul · tarih') + yanıt formu (Textarea + Yanıtla) ya da kapalı notu
6. Kapatma ConfirmDialog

**Eylemler:**

- **Destek kuyruğuna dön** (link; Sayfa en üstü (ok ikonlu)): /admin/support
- **Talebi kapat** (secondary; PageHeader eylemleri (sm)): ConfirmDialog (danger): '{okul} okulunun talebi kapatılacak; okul artık yanıt yazamaz. Emin misiniz?' → 'Evet, kapat' — koşul: Talep kapalı değilken
- **Öncelik (Düşük · Normal · Yüksek)** (sekme; Meta kartı sağ sütun (Select)): Seçim anında kaydedilir (toast 'Öncelik güncellendi.') — koşul: Talep kapalıysa disabled
- **{Okul adı}** (link; Meta kartı): Okul detayı
- **Görseli yeni sekmede aç** (link; Ekli görsel kartı (görselin kendisi bağlantı)): İmzalı URL'yi yeni sekmede açar — koşul: Talepte ek varsa
- **Yanıtla** (primary; Yazışma kartı altı, sağa hizalı): reply_ticket; toast 'Yanıt gönderildi.'; kutu temizlenir — koşul: Metin boş değilken; talep kapalıysa form yerine 'Bu talep okul tarafından/tarafınızdan kapatıldı.' notu
- **Tekrar dene** (primary; Hata EmptyState'i): Talebi yeniler

**Veri giriş alanları:**

- Yazışma › **Yanıt** (textarea, zorunlu): trim sonrası boş olamaz; maxLength 4000 (SUPPORT_BODY_MAX) — Karakter sayacı, Ctrl+Enter, hazır yanıt, taslak koruma yok; 30 sn poll yeni mesajı yazarken sessizce ekler
- Meta kartı › **Öncelik** (select): Düşük / Normal / Yüksek; sunucu tek doğru kaynak (yerel durum yok) — Değişiklik onaysız, toast ile bildirilir

**Listeler:**

- **Yazışma (mesaj balonları)** — sütunlar: Mesaj gövdesi (whitespace-pre-wrap), Gönderen etiketi: 'Siz' (platform) / 'Okul', Zaman (GG.AA.YYYY SS:DD); süzgeçler: —; sıralama: Kronolojik (eskiden yeniye); platform mesajları sağda mor, okul solda krem; sayfalama: Yok (tüm mesajlar); detay sorgusu 30 sn'de bir yenilenir; kart dönüşümü: Zaten balon listesi (ol/li); max-w-xl; satır eylemleri: —

**Dört durum:** yükleniyor — Skeleton: h-6 w-40, h-9 w-64, h-28, h-64; boş — Yazışma için ayrı boş durum yok (ilk mesaj her zaman vardır); kapalı talepte yanıt formu yerine 'Bu talep {okul tarafından / tarafınızdan} kapatıldı.' notu; hata — 'Talep yüklenemedi' + eşlenen hata metni + [Tekrar dene] (başlık/geri bağlantısı yok); yetkisiz — Ayrı yetkisiz dalı YOK (yetkisiz kodu genel hata kutusunda 'Bu işlem için yetkiniz yok.' olarak görünür)

**Bulgular:**

- [orta · ux] Okul bağlamı yok: okulun paketi, abonelik durumu, kurucu, açık destek oturumu görünmüyor; 'Bu okul için destek oturumu başlat' kısayolu yok (oturum diyaloğu talebe bağlanabiliyor ama talepten oturuma geçiş yok). Operatör talebi anlamak için Okul detayına gidip geri dönmek zorunda. — kanıt: apps/web/src/routes/admin/support/detail.tsx — meta kartı (Okul, Kategori, Açılış, Öncelik); features/platform-admin/components/okul-detay-eylemler.tsx (oturum başlatma yalnız Okul detayında) — öneri: Sağ rail'de 'Okul özeti' (paket · durum · bitiş · kurucu e-postası) + 'Bu talebe bağlı destek oturumu başlat' düğmesi.
- [orta · ux] Yanıt kutusu yazışmanın en altında (uzun yazışmada kaydırma gerektirir), karakter sayacı (4000 sınırı sessiz), Ctrl+Enter ile gönderme, hazır yanıt şablonu ve taslak koruma yok; 30 sn'lik yenileme operatör yazarken yeni okul mesajını sessizce listeye ekliyor (bildirim yok). — kanıt: apps/web/src/routes/admin/support/detail.tsx — yanıt Textarea (maxLength SUPPORT_BODY_MAX), detayQuery refetchInterval 30_000 — öneri: Yapışkan alt yanıt çubuğu, sayaç, Ctrl+Enter, 'Yeni mesaj var · Göster' bildirimi, hazır yanıt menüsü.
- [düşük · islev] Dördüncü durum (yetkisiz) tanımlı değil ve hata dalında başlık/geri bağlantısı yok: yetki düşen operatör 'Bu işlem için yetkiniz yok.' + anlamsız 'Tekrar dene' görüyor; 'Kayıt bulunamadı' için de Tekrar dene çıkar. — kanıt: apps/web/src/routes/admin/support/detail.tsx — yetkisizMi/YetkisizTamSayfa içe aktarılmamış; detayQuery.isError dalı — öneri: YetkisizTamSayfa + hata ekranında 'Destek kuyruğuna dön' bağlantısı.
- [düşük · gorsel] Platform yanıtları mor zemin + mor metin balonu: uzun paragraflarda renkli metin okuması yorucu; okul mesajı krem. Ek görsel kartı yazışmanın üstünde yer kaplıyor (max-h-64) ve alt metni genel ('Ekli görsel'); okul tarafı kişi adı gösterilmiyor (yalnız 'Okul'), konuşan kişi belirsiz. — kanıt: apps/web/src/features/support/components/yazisma-listesi.tsx — TARAF_SINIFI; components/ek-onizleme.tsx (alt={etiketler.baslik}) — öneri: Platform balonu nötr yüzey + mor sol şerit; ek görsel yazışmada ilgili mesajın içinde küçük önizleme; gönderen rolü/ad baş harfleri (PII kararına bağlı).
- [düşük · tutarlilik] 'Talebi kapat' sıradan secondary sm; geri alınamaz bir eylem (kapatılan talebe kimse yazamaz) başlıkta aynı ağırlıkta duruyor; Öncelik Select'i etiketli, diğer meta alanları etiketsiz düz metin — meta kartında hizasız. — kanıt: apps/web/src/routes/admin/support/detail.tsx — PageHeader actions, meta kartı — öneri: Kapatma ⋯ menüsünde danger; meta kartında tüm alanlar aynı etiket/değer kalıbında.

**Yeniden düzenleme fırsatları:**

- Korunacak: mount'ta okundu işareti, 30 sn tazeleme, imzalı URL'li ek önizleme, kapalı talepte formun yerine açıklayıcı not, öncelik değişikliğinin sunucu-tek-kaynak modeli, 'Talebi kapat' onayındaki sonuç cümlesi.
- Üç bölmeli çalışma alanı: solda yazışma + yapışkan yanıt çubuğu (sayaç, Ctrl+Enter, hazır yanıt menüsü, taslak koruma), sağda rail: Okul özeti (paket/durum/bitiş/kurucu), 'Destek oturumu başlat (bu talebe bağlı)', öncelik/kategori/açılış, ek önizleme.
- Başlıkta durum rozeti + 'Yanıt bekliyor · 2 gün' yaş rozeti; kapatma ⋯ menüsünde.
- Kuyruktan gelen 'önceki/sonraki talep' gezintisi (j/k klavye kısayolu) ile toplu triyaj akışı.

**Görüntü notları:** Bu rota için ekran görüntüsü yok; kod çıkarımı. İçerik max-w-4xl (≈ 896 px) ortalı: 1280'de iki yanda boşluk, meta kartı 4 sütun; 375'te meta tek sütun, balonlar max-w-xl. Platform balonu accent-purple-bg (#f3e8ff) + #7e22ce metin (açık), koyu temada #3b0764 + #d8b4fe. Vekil: tarama-acik/yonetici/settings_abonelik_destek-1280.jpeg okul tarafı Destek ekranı: aynı Açık/Kapalı/Tümü Tabs süzgeci, kart içi boş durum metni (ikonsuz), birincil 'Yeni destek talebi' düğmesi ve 'Geçmiş destek oturumları' kartı (okul, platformun oturumlarını görür); yazışma balonları (YazismaListesi) iki tarafta ortaktır.

### /admin/sessions — Destek Oturumları

**Roller:** platform_admin (RequirePlatformAdmin + MFA aal2; 'Tüm oturumları kapat' kill-switch'i aal2 muaf) · **Amaç:** Platform ekibinin okullarda açtığı destek (salt-okuma/düzenleme) oturumlarını izlemek: aktif oturumları canlı kalan süreyle görmek ve kapatmak, son 30 günün geçmişini gerekçe/mod/bağlı talep ile incelemek, gerekirse tüm oturumları tek hamlede kapatmak.

**Dosyalar:** `apps/web/src/routes/admin/sessions.tsx`, `apps/web/src/features/platform-admin/api/oturumlar.ts`, `apps/web/src/features/support-session/api.ts`, `apps/web/src/features/support-session/messages.ts`, `apps/web/src/features/support-session/use-destek-oturumu-eylemleri.ts`, `apps/web/src/features/platform-admin/components/admin-tablo.tsx`, `apps/web/src/features/platform-admin/messages.ts (oturumlar)`

**Başlık şeridi:** açıklama var — "Platform ekibinin okullarda açtığı destek oturumları — açık ve son 30 gün."; eylemler: Tüm destek oturumlarını kapat (dangerSecondary sm; aktif liste yüklenip 0 satırsa disabled)

**Gezinme:** sekmeler — (yok); alt gezinme: Yok. Okul adı → okul detayı; 'Talebi gör' → /admin/support/:id. Menüde etiket 'Oturumlar', H1 'Destek Oturumları'.

**Bölümler (sırayla):**

1. Başlık şeridi: H1 + açıklama + kill-switch
2. Aktif Oturumlar kartı (30 sn poll; kalan süre istemci saatinden): Okul · Operatör · Mod · Gerekçe · Bağlı talep · Kalan süre · Kapat
3. Geçmiş Oturumlar kartı (son 30 gün): Okul · Operatör · Başlangıç – Bitiş · Bitiş (neden) · Mod · Bağlı talep + Daha fazla göster
4. Diyaloglar: 'Destek oturumu kapatılsın mı?' · 'Tüm destek oturumları kapatılsın mı?' (önizlemeli)

**Eylemler:**

- **Tüm destek oturumlarını kapat** (dangerSecondary; PageHeader eylemleri (sm)): ConfirmDialog (danger): aktif liste yüklüyse 'N destek oturumu kapanacak: {okul adları}. Devam eden bir inceleme varsa kesilir.' (N>50 ise '50'den fazla'); 'Evet, tümünü kapat' → admin_end_all_support_sessions — koşul: Aktif liste başarıyla yüklenip 0 satırsa disabled; yüklenirken/hatada KOŞULSUZ etkin (acil araç)
- **{Okul adı}** (link; Okul sütunu / kart başlığı): Okul detayı
- **Talebi gör** (link; Bağlı talep sütunu): /admin/support/:id — koşul: Oturum bir talebe bağlıysa (aksi '—')
- **Kapat** (secondary; Aktif tablo İşlem sütunu / kart altı (sm)): ConfirmDialog (danger): '{okul} okulundaki destek oturumu hemen sona erer.' → 'Evet, kapat'; kendi oturumuysa yerel şerit de düşer — koşul: Yalnız aktif oturumlarda
- **Daha fazla göster** (secondary; Geçmiş kartı altı): Sonraki geçmiş sayfası (imleç started_at + id) — koşul: gecmisDahaVar
- **Tekrar dene** (primary; Aktif ve Geçmiş kartlarının hata EmptyState'leri): İlgili listeyi yeniler

**Listeler:**

- **Aktif oturumlar** — sütunlar: Okul, Operatör (ad + e-posta), Mod (rozet), Gerekçe (max-w-56 kesilir), Bağlı talep ('Talebi gör' / —), Kalan süre ('N dk', 30 sn'de bir), İşlem (Kapat); süzgeçler: —; sıralama: RPC sırası (istemci sıralamaz); sayfalama: Yok (tek sayfa; fazlaysa kill-switch metninde '50'den fazla'); kart dönüşümü: <768 px: AdminKart (okul bağlantısı \| mod rozeti; Operatör, Gerekçe, Bağlı talep, Kalan süre; Kapat); satır eylemleri: Kapat
- **Geçmiş oturumlar (son 30 gün)** — sütunlar: Okul, Operatör, Başlangıç – Bitiş, Bitiş (neden: Platform tarafından kapatıldı / Okul tarafından kapatıldı / Süresi doldu / Olay nedeniyle kapatıldı / Süresi doldu (kapanmamış)), Mod (rozet), Bağlı talep; süzgeçler: —; sıralama: started_at azalan (RPC); sayfalama: İmleçli 'Daha fazla göster' (birikimli); kart dönüşümü: <768 px: AdminKart (okul bağlantısı \| bitiş nedeni metni; Operatör, Başlangıç–Bitiş, Mod, Bağlı talep); satır eylemleri: —

**Dört durum:** yükleniyor — Her kart kendi 2 × h-11 iskeletini taşır; boş — 'Şu anda açık destek oturumu yok.' · 'Son 30 günde geçmiş destek oturumu yok.' (CTA yok); hata — Kart içi: 'Aktif oturumlar yüklenemedi' / 'Geçmiş oturumlar yüklenemedi' + eşlenen metin + [Tekrar dene]; yetkisiz — İki sorgudan biri yetkisiz fırlatırsa YetkisizTamSayfa (başlık 'Destek Oturumları')

**Bulgular:**

- [orta · tutarlilik] Menü etiketi 'Oturumlar' ile sayfa H1'i 'Destek Oturumları' farklı ('menü etiketi = sayfa H1' kuralı); sözlük yorumu 'AYNI dili taşır' diyor ama dizeler ayrışmış. Ayrıca 'Oturumlar' tek başına 'giriş oturumları' gibi okunur ve ayrı bir grupta duran 'Destek' (talepler) ile ilişkisi görünmüyor. — kanıt: apps/web/src/features/platform-admin/messages.ts — kabuk.oturumlar: 'Oturumlar' ↔ oturumlar.baslik: 'Destek Oturumları'; components/layout/admin-nav-items.ts (Destek İş grubunda, Oturumlar Sistem grubunda) — öneri: Menü etiketi 'Destek oturumları'; Destek talepleriyle komşu grupta (ör. 'Destek' grubu: Talepler · Oturumlar).
- [orta · gorsel] Mod rozeti tonları anlam taşımıyor: 'Salt-okuma', 'Düzenleme reddedildi' ve 'Düzenleme onayı bekleniyor' aynı warning (turuncu); yalnız 'Düzenleme açık' danger. En güvenli ve en sık durum (salt-okuma) turuncu uyarı gibi görünüyor, üç farklı anlam ayırt edilemiyor. — kanıt: apps/web/src/routes/admin/sessions.tsx — modRozeti (yazmaAcik danger; reddedildi/onayBekleniyor/saltOkuma warning) — öneri: Salt-okuma neutral/info, Onay bekleniyor warning, Reddedildi neutral, Düzenleme açık danger — tek DURUM_TONU sözlüğünde.
- [orta · bilgi-mimarisi] Geçmiş tablosunda 'Gerekçe' sütunu yok (aktifte var): denetimin asıl sorusu 'neden girildi' geçmişte görünmüyor. 'Bitiş' sütunu aslında bitiş NEDENİ ('Platform tarafından kapatıldı') ve 'Başlangıç – Bitiş' sütunuyla ad olarak çakışıyor; süre (kaç dakika sürdü) de yok. — kanıt: apps/web/src/features/platform-admin/messages.ts — oturumlar.gecmis.kolonlar (okul, operator, zaman, bitis, mod, talep); routes/admin/sessions.tsx geçmiş AdminTablo — öneri: Geçmişe 'Gerekçe' ve 'Süre' sütunu ekle; 'Bitiş' → 'Bitiş nedeni'.
- [orta · erisilebilirlik] Aktif tabloda Gerekçe max-w-56 ile kesiliyor, tam metin yalnız title ipucunda — klavye/dokunmatik okuyamaz; gerekçe denetim açısından asıl içerik (200 karaktere kadar). — kanıt: apps/web/src/routes/admin/sessions.tsx — td className 'max-w-56 truncate' title={satir.reason} — öneri: Satır genişletme ya da 2 satırlık line-clamp + 'tamamı' açılırı; mobil kartta zaten tam.
- [düşük · ux] Geçmişte süzgeç yok (okul/operatör/mod), pencere sabit 30 gün; 'Kalan süre' yalnız 'N dk' (ilerleme göstergesi yok, 30 sn adımlı); kill-switch başlıkta küçük sm düğme (acil araç için küçük ama bilinçli). — kanıt: apps/web/src/routes/admin/sessions.tsx — gecmisQuery (süzgeçsiz), kalanDk — öneri: Okul/operatör/mod süzgeci + 30/90 gün seçici; aktif oturum kartlarında kalan süre çubuğu.

**Yeniden düzenleme fırsatları:**

- Korunacak: kill-switch'in önizlemeli onayı (N oturum + okul adları), fail-visible yaklaşım, satır başına Kapat onayı, kendi oturumunu kapatınca şeridin anında düşmesi, 5 halli bitiş nedeni sözlüğü, imleçli geçmiş.
- Aktif oturumları kart şeridi olarak göster (okul adı, operatör, mod rozeti, kalan süre ilerleme çubuğu, gerekçenin tamamı, bağlı talep, Kapat); aktif yoksa tek satır 'Şu anda açık oturum yok'.
- Geçmiş tablosu: Okul · Operatör · Başlangıç · Süre · Mod · Gerekçe (2 satır) · Bitiş nedeni · Talep; okul/operatör/mod süzgeçleri ve 30/90 gün seçici; satıra tıklayınca denetim kayıtlarına ('Bu oturumda yapılanlar') bağlantı.
- Mod rozeti tonları anlamlı; menü adı 'Destek oturumları' ve Destek talepleriyle aynı nav grubunda.

**Görüntü notları:** Bu rota için ekran görüntüsü yok; kod çıkarımı. İki ayrı Card üst üste; 1280'de aktif tablo 7 sütun (gerekçe 224 px'te kesilir), geçmiş 6 sütun; kill-switch başlık sağında kırmızı çerçeveli küçük düğme. 375'te kartlar; mod rozeti kartın sağ üstünde (geçmişte rozet yerine bitiş nedeni düz metin). Koyu temada dangerSecondary düğmenin #EF9A9A kenarlığı iyi okunur.

### /admin/audit — Denetim Kayıtları

**Roller:** platform_admin (RequirePlatformAdmin + MFA aal2) · **Amaç:** Platform işlemleri ve destek oturumlarında yapılan eylemleri (kim, ne zaman, hangi okulda, hangi işlem) kapsam, işlem türü, yetkili ve tarih aralığına göre incelemek; güne göre gruplu okumak ve Excel'e aktarmak.

**Dosyalar:** `apps/web/src/routes/admin/audit.tsx`, `apps/web/src/features/platform-admin/components/audit-listesi.tsx`, `apps/web/src/features/platform-admin/gun-gruplama.ts`, `apps/web/src/features/platform-admin/api/audit.ts`, `apps/web/src/features/audit/etiketler.ts (işlem/kayıt türü etiketleri)`, `apps/web/src/features/platform-admin/use-imlecli-liste.ts`, `apps/web/src/features/platform-admin/use-excel-aktar.ts`, `apps/web/src/features/platform-admin/messages.ts (denetim)`

**Başlık şeridi:** açıklama var — "Platform işlemleri ve destek oturumlarında yapılan eylemler."; eylemler: —

**Gezinme:** sekmeler — (yok); alt gezinme: Yok. Tüm süzgeçler URL'de (?kapsam ?islem ?aktor ?baslangic ?bitis); aynı bileşen Okul detayı > İşlem Geçmişi sekmesinde okul kipinde de kullanılır.

**Bölümler (sırayla):**

1. Başlık şeridi: H1 + açıklama (eylem yok)
2. Filtre şeridi (grid sm:2 · xl:5): Kapsam · İşlem türü · Yetkili · Başlangıç tarihi · Bitiş tarihi
3. 'Excel'e aktar' (filtre şeridinin altında sağa hizalı ayrı satır)
4. Güne göre gruplu kayıt tablosu (≥768 px) / gün başlıklı AdminKart listesi (<768 px)
5. 'Daha fazla göster'

**Eylemler:**

- **Kapsam** (sekme; Filtre şeridi (Select)): Tümü / Platform (okulsuz) / tek tek okullar; ?kapsam= — koşul: Okul detayı sekmesinde gizli
- **İşlem türü** (sekme; Filtre şeridi (Select)): Tüm işlemler ya da tek platform işlemi (tr sıralı etiketler); ?islem=
- **Yetkili** (sekme; Filtre şeridi (Select)): Tüm yetkililer ya da tek platform yetkilisi (e-posta); ?aktor= — koşul: URL'deki bilinmeyen uuid 'Yetkili (listede yok)' geçici seçeneğiyle gösterilir
- **Başlangıç tarihi · Bitiş tarihi** (sekme; Filtre şeridi (native input type=date)): ?baslangic= ?bitis=
- **Excel'e aktar** (secondary; Filtre şeridi altında sağa hizalı satır (indirme ikonu)): EF 'export' (liste: denetim): süzgeçli kayıtları xlsx yapar; IP kolonu bilerek yok (KVKK) — koşul: Satır yoksa disabled
- **Daha fazla göster** (secondary; Liste altı): Sonraki sayfa (imleç satır id) — koşul: dahaVar; süzgeç yeni sonuç gelene dek disabled
- **Tekrar dene** (primary; Hata EmptyState'i): Listeyi yeniler

**Veri giriş alanları:**

- Filtre şeridi › **Kapsam** (select): Sentinel değerler (tümü/platform) + okul uuid'i; bilinmeyen URL değeri geçici seçenek — Tüm okullar düz Select'e doluyor (arama yok; fetchAdminOrganizations tam liste)
- Filtre şeridi › **İşlem türü** (select): PLATFORM_AUDIT_ACTIONS kataloğu dışı URL değeri 'tümü'ne düşer — Platform işlemleri etiketleri tr alfabetik
- Filtre şeridi › **Yetkili** (select): admin_list_audit_actors (90 gün + seçili aktör) — Seçenekler e-posta; ad yok (PII kararı)
- Filtre şeridi › **Başlangıç tarihi** (tarih): Yok; bitişle sıra denetimi istemcide yok — Yerel type=date (diğer diyaloglarda DatePicker)
- Filtre şeridi › **Bitiş tarihi** (tarih): Yok — Aynı

**Listeler:**

- **Denetim kayıtları** — sütunlar: Tarih (GG.AA.YYYY SS:DD), Okul (okulsuzsa 'Platform'), İşlem (etiket), Yapan (e-posta + 'Destek oturumu' mor pili), Kayıt türü, IP; süzgeçler: Kapsam, İşlem türü, Yetkili, Başlangıç tarihi, Bitiş tarihi; sıralama: Yeniden eskiye; güne göre gruplu başlık satırları (Bugün / Dün / GG.AA.YYYY); sayfalama: İmleçli 'Daha fazla göster'; toplam yok; kart dönüşümü: <768 px: AdminKart (başlık = işlem; Tarih, Okul, Yapan(+pil), Kayıt türü, IP) + gün başlığı <li role=presentation><h3>; satır eylemleri: —

**Dört durum:** yükleniyor — h-11 + 2 × h-24 iskelet (filtre şeridi ilk yüklemede çizilmez); boş — 'Bu filtreye uyan denetim kaydı yok.' (Filtreleri temizle yok); hata — 'Denetim kayıtları yüklenemedi' + eşlenen metin + [Tekrar dene]; yetkisiz — UnauthorizedState (liste alanında; sayfa başlığı kalır): 'Bu bölümü görme yetkiniz yok' + yetkisiz açıklaması

**Bulgular:**

- [orta · bilgi-mimarisi] Kayıt ayrıntısı yok: satır yalnız eylem adı + 'Kayıt türü' veriyor; hedef kayıt (entityId veride var ama gösterilmiyor), yeni/eski değer ya da açıklama yok ve satır açılamıyor. 'Süre uzatıldı' hangi okula hangi tarihe, 'Paket değiştirildi' hangi pakete — okunamıyor. Denetim görüntüleyicinin asıl işi 'ne değişti'yi söylemek. — kanıt: apps/web/src/features/platform-admin/components/audit-listesi.tsx — kolonlar; features/platform-admin/api/audit.ts (entity_id dönüyor, diff bilerek yok) — öneri: Satır genişletme: hedef kayıt adı + platform işlemleri için PII içermeyen beyaz-liste meta (paket kodu, yeni bitiş tarihi, durum), IP, 'Destek oturumunu gör' bağlantısı.
- [orta · ux] Kapsam seçicisi tüm okulları düz Select'e dolduruyor (arama yok; yüzlerce okulda kullanışsız); 5 süzgeç aynı ağırlıkta, 'Filtreleri temizle' ve hızlı tarih ön ayarı (Bugün/7 gün/30 gün) yok; tarih alanları yerel type=date (diğer ekranlarda DatePicker) ve bitiş<başlangıç denetimi yok. — kanıt: apps/web/src/features/platform-admin/components/audit-listesi.tsx — okullarQuery + Select (kapsam), Input type='date' ×2 — öneri: Okul alanı yazarak arama combobox'ı (Radix Popover); tarih aralığı seçici + ön ayarlar; aktif süzgeç çipleri + 'Temizle'.
- [orta · tutarlilik] 'Excel'e aktar' düğmesi bu ekranda filtre şeridinin altında sağa hizalı ayrı satırda (Okullar/Talepler'de başlık eylemlerinde); el yapımı düğme, DisaAktarMenusu (Excel/CSV/PDF) yok. Aynı bileşen Okul detayı sekmesinde de aynı konumda tekrar çiziliyor. — kanıt: apps/web/src/features/platform-admin/components/audit-listesi.tsx — `<div className='flex justify-end'>{disaAktarButonu}</div>`; routes/admin/organizations/index.tsx (başlıkta) — öneri: DisaAktarMenusu başlık eylemlerinde (rota kipinde); okul kipinde sekme başlığının sağında.
- [düşük · gorsel] Gün başlığı zaten tarihi söylerken her satırda yine 'GG.AA.YYYY SS:DD' tekrarlanıyor (saat yeter); IP sütunu her satırda yer kaplıyor (dışa aktarımda KVKK gerekçesiyle yok); 'Yapan' yalnız e-posta; 'Destek oturumu' mor pili platform kimlik pili ile aynı mor. — kanıt: apps/web/src/features/platform-admin/components/audit-listesi.tsx — formatDestekZamani, D.sutun.ip, cn(ROZET_BICIM, 'bg-accent-purple-bg text-accent-purple') — öneri: Zaman sütunu yalnız SS:DD; IP sütunu varsayılan gizli (sütun seçici); oturum pili için ayrı accent ve oturuma bağlantı.
- [düşük · performans-algisi] İlk yüklemede filtre şeridi çizilmeden yalnız iskelet var; veri gelince şerit beliriyor ve içerik aşağı kayıyor. Sonraki süzgeç değişimlerinde keepPreviousData ile akıcı. — kanıt: apps/web/src/features/platform-admin/components/audit-listesi.tsx — isPending erken dönüşü (Skeleton ×3) — öneri: İskelete süzgeç şeridi yer tutucusu (5 × h-11).

**Yeniden düzenleme fırsatları:**

- Korunacak: güne göre gruplama (Bugün/Dün/tarih, colgroup başlıkları, kartta presentational li içinde h3), URL'de tüm süzgeçler, 'Destek oturumu' ikinci kanal etiketi, Excel'de IP yok kararı, tek bileşenin hem rota hem okul sekmesinde kullanımı.
- Süzgeçler tek satır çip çubuğuna: Okul (combobox) · İşlem türü · Yetkili · Tarih aralığı (Bugün/7/30 gün ön ayarları) + 'Filtreleri temizle'; dışa aktarma DisaAktarMenusu başlıkta.
- Satır genişletme paneli: 'Ne yapıldı' cümlesi ('Mutlu Çocuklar Anaokulu aboneliği 12.03.2027'ye uzatıldı'), hedef kayıt, PII'siz meta, IP/aygıt, bağlı destek oturumu.
- İsteğe bağlı zaman çizelgesi görünümü: gün başına dikey çizgi, işlem ikonu + kısa cümle (tablo görünümü erişilebilirlik için korunur).

**Görüntü notları:** Bu rota için ekran görüntüsü yok; kod çıkarımı. 1280'de filtre ızgarası 5 sütun (xl) — okul adlarının uzun olduğu Kapsam Select'i dar kalır; tablo 6 sütun, gün başlık satırı colSpan=6 muted 12 px. 375'te süzgeçler tek sütun (5 alan ≈ 450 px) sonra kartlar. Vekil: tarama-acik/yonetici/settings_kayit_kvkk-1280.jpeg okul tarafında 'İşlem ve Erişim Kayıtları' bölümünü katlanır kart olarak gösteriyor (aynı erisim-kayitlari kalıbı); sayfada breadcrumb (Ayarlar › Kayıt ve Onaylar), arama alanı ve üç düzey sekme var — platform Denetim sayfası ise çıplak H1 + süzgeç ızgarası.

### /admin/announcements — Duyurular

**Roller:** platform_admin (RequirePlatformAdmin + MFA aal2; kaydet/kaldır RPC'leri STRICT aal2) · **Amaç:** Okul kullanıcılarına (personel, veli ya da hepsi) gösterilen platform genelindeki duyuru ve bakım şeritlerini planlamak, yayınlamak, düzenlemek ve yayından kaldırmak; bakım penceresini gerektiğinde erken bitirmek.

**Dosyalar:** `apps/web/src/routes/admin/announcements.tsx`, `apps/web/src/features/platform-admin/components/duyuru-form-dialog.tsx`, `apps/web/src/features/platform-duyuru/messages.ts`, `apps/web/src/features/platform-duyuru/api.ts`, `apps/web/src/features/platform-duyuru/use-platform-duyuru-realtime.ts`, `apps/web/src/features/platform-admin/api/duyurular.ts`, `apps/web/src/components/layout/platform-duyuru-seridi.tsx (okul/platform/giriş şeridi — duyurunun görünen yüzü)`

**Başlık şeridi:** açıklama var — "Personele ve velilere gösterilecek platform genelindeki duyuruları yönetin."; eylemler: Yeni duyuru (primary)

**Gezinme:** sekmeler Aktif · Planlı · Geçmiş · Tümü (Tabs); alt gezinme: Durum süzgeci ?durum= (varsayılan aktif); sekmelerde sayaç yok; elle role=tabpanel + aria-controls

**Bölümler (sırayla):**

1. Başlık şeridi: H1 + açıklama + Yeni duyuru
2. Durum sekmeleri (Aktif · Planlı · Geçmiş · Tümü)
3. Duyuru tablosu (≥768 px) / AdminKart listesi (<768 px)
4. 'Daha fazla göster'
5. Duyuru formu diyaloğu (yeni/düzenle, size=lg) ve yayından kaldırma ConfirmDialog'u (bakım türünde farklı metin)

**Eylemler:**

- **Yeni duyuru** (primary; PageHeader eylemleri ve boş durum EmptyState'i): Boş duyuru formunu açar
- **Aktif · Planlı · Geçmiş · Tümü** (sekme; Sayfa üstü segment): ?durum= günceller
- **Düzenle** (secondary; İşlem sütunu / kart altı (sm, sağa hizalı)): Formu satır verisiyle açar — koşul: Yalnız yayındaki (kaldırılmamış) satırda
- **Yayından kaldır / Bakımı şimdi bitir** (dangerSecondary; İşlem sütunu / kart altı (sm)): ConfirmDialog (danger): 'Bu duyuru artık kimseye gösterilmeyecek.' / 'Bakım penceresi hemen sona erecek; okullar kayıtlarını tekrar değiştirebilecek.' → 'Yayından kaldır' / 'Bakımı bitir' — koşul: Yalnız yayındaki satırda; bakım türünde etiket 'Bakımı şimdi bitir'
- **Daha fazla göster** (secondary; Liste altı): Sonraki sayfa (imleç başlangıç + id) — koşul: dahaVar; yeni süzgeç sonucu gelene dek disabled
- **Vazgeç / Kaydet** (secondary; Form diyaloğu alt bilgisi): Kapatır / admin_save_platform_announcement; toast 'Duyuru yayımlandı.' / 'Duyuru güncellendi.'; şerit sorguları tazelenir — koşul: Kaydet zod doğrulamasından sonra
- **Tekrar dene** (primary; Hata EmptyState'i): Listeyi yeniler

**Veri giriş alanları:**

- Duyuru formu › **Başlık** (metin, zorunlu): trim, 1–120 karakter ('Başlık zorunlu.' / 'Başlık en fazla 120 karakter olabilir.') — Karakter sayacı yok; şeritte başlık kalın, metin line-clamp
- Duyuru formu › **Metin** (textarea, zorunlu): trim, 1–1000 karakter — İpucu: 'https:// ile başlayan adresler tıklanabilir olur.'; sayaç ve önizleme yok; 'Metinlere kişisel veri yazmayın.'
- Duyuru formu › **Tür** (select, zorunlu): Bilgi / Uyarı / Bakım (varsayılan Bilgi) — Bakım türünün sonucu (tüm okullarda kayıt değiştirme kilidi) formda anlatılmıyor
- Duyuru formu › **Hedef** (select, zorunlu): Tümü / Personel / Veli (varsayılan Tümü) — Okul bazında hedefleme yok
- Duyuru formu › **Başlangıç tarihi** (tarih, zorunlu): Geçerli takvim tarihi ('Geçerli bir tarih ve saat seçin.') — DatePicker; varsayılan BOŞ ('hemen yayınla' için de elle seçilmeli)
- Duyuru formu › **Başlangıç saati** (metin, zorunlu): HH:MM deseni — Yerel Input type=time; varsayılan boş
- Duyuru formu › **Bitiş tarihi** (tarih): Verilirse saatle birlikte; bitiş > başlangıç ('Bitiş, başlangıçtan sonra olmalı.'); bakımda zorunlu ('Bakım duyurusunda bitiş zorunlu.') ve en çok 72 saat ('Bakım duyurusu en fazla 72 saat sürebilir.') — Not: 'Bitiş isteğe bağlıdır; bakım duyurusunda zorunludur.'
- Duyuru formu › **Bitiş saati** (metin): Tarihle birlikte — Hata mesajı tek tip ve bitiş tarihi alanına bağlı

**Listeler:**

- **Duyurular** — sütunlar: Başlık (max-w-64 kesilir), Tür (accent pil: Bilgi sky / Uyarı amber / Bakım purple), Hedef (Tümü/Personel/Veli), Başlangıç–Bitiş ('GG.AA.YYYY SS:DD – Süresiz'), Durum (Aktif success / Planlı info / Bitti neutral / Kaldırıldı neutral), İşlem (Düzenle, Yayından kaldır); süzgeçler: Durum sekmeleri (Aktif / Planlı / Geçmiş / Tümü); sıralama: RPC (başlangıç azalan + id imleci); görünür durum istemcide ekranın açıldığı ana göre türetilir; sayfalama: İmleçli 'Daha fazla göster'; kart dönüşümü: <768 px: AdminKart (başlık \| durum rozeti; Tür pili, Hedef, Başlangıç–Bitiş; işlem düğmeleri); satır eylemleri: Düzenle, Yayından kaldır / Bakımı şimdi bitir (yalnız yayında)

**Dört durum:** yükleniyor — 3 × h-11 iskelet; boş — 'Yayında duyuru yok' + 'Yayımlanan duyurular burada listelenir.' + [Yeni duyuru]; hata — 'Duyurular yüklenemedi' + mapDuyuruError metni + [Tekrar dene]; yetkisiz — YetkisizTamSayfa (başlık 'Duyurular')

**Bulgular:**

- [yüksek · ux] 'Bakım' türü seçilip kaydedildiğinde bakım penceresi boyunca TÜM okul kullanıcılarının kayıt değiştirmesi kilitlenir (bakim_modu; platform admin muaf) — ama form bunu söylemiyor ve yayın öncesi onay adımı yok (yalnız KALDIRIRKEN onay var). Tür Select'inde yardım metni yok, tek ipucu 'Bitiş… bakım duyurusunda zorunludur'. Yanlışlıkla Bakım seçmek 72 saate kadar tüm okulları salt-okunur yapabilir. — kanıt: apps/web/src/features/platform-admin/components/duyuru-form-dialog.tsx — tur Select (açıklama/uyarı yok), mutation (onay yok); features/support-session/messages.ts hatalar.bakim_modu açıklaması; features/platform-duyuru/messages.ts serit.bakimUyari ('Bakım sırasında kayıt değişiklikleri geçici olarak kapalı.') — öneri: Bakım seçilince UyariKutusu (danger): 'Bu pencerede tüm okullarda kayıt değiştirme kapanır; bitişte kendiliğinden açılır.' + kaydetmeden önce ConfirmDialog ('Bakımı yayınla · 14.10 22:00 – 15.10 02:00 · tüm okullar') ve süre özeti.
- [orta · ux] Başlangıç tarih+saat zorunlu ve varsayılan boş: 'hemen yayınla' için bile dört alan (tarih seç, saat yaz) elle doldurulmalı; 'Şimdi' varsayılanı/anahtarı ve hızlı bitiş seçimi (1 saat/4 saat/72 saat) yok. Formun açıklaması 'yayınlandığı an görünür' diyor ama başlangıç boşken yayın zamanı belirsiz. Tüm tarih hataları tek tip ve bitiş tarihi alanına bağlı. — kanıt: apps/web/src/features/platform-admin/components/duyuru-form-dialog.tsx — bosDegerler (baslangicTarih/Saat ''), duyuruFormSchema; messages platform-duyuru form.hatalar.tarihGecersiz — öneri: 'Hemen başlat' anahtarı (açık: başlangıç = şimdi, alanlar gizli) + 'Başlangıç zamanlı' ile açılan tarih/saat; bitiş için hızlı çipler; hata alana özgü.
- [orta · ux] Önizleme ve karakter sayacı yok: başlık 120, metin 1000 karakter sınırları yalnız hata mesajında; okulda şerit metni md-altında 2 satıra kırpılıyor (line-clamp), tam metin yalnız title ipucu — operatör duyurunun okul ekranında nasıl görüneceğini göremiyor (tür renkleri bilgi/uyarı/bakım farklı). — kanıt: apps/web/src/features/platform-admin/components/duyuru-form-dialog.tsx; components/layout/platform-duyuru-seridi.tsx — TONE_SINIF, line-clamp-2 md:truncate, title={duyuru.metin} — öneri: Formun yanında canlı önizleme (okul şeridi: tür rengi, başlık, kırpılmış metin, bağlantı biçimi) + sayaçlar (84/120, 612/1000).
- [düşük · bilgi-mimarisi] Listede metin özeti, yazan (createdByEmail veride var) ve güncelleme zamanı yok; başlık 256 px'te kesiliyor; planlı duyuruda 'ne zaman başlayacak' bilgisi yalnız Başlangıç–Bitiş hücresinde, geri sayım yok. — kanıt: apps/web/src/routes/admin/announcements.tsx — tablo hücreleri; features/platform-admin/api/duyurular.ts AdminDuyuruRow (createdByEmail, updatedAt) — öneri: Başlık altında metin ilk satırı; 'Yazan' ve 'Güncellendi' ikincil metin; aktif bakımda başlık üstünde geri sayım bandı.
- [düşük · tutarlilik] Tür etiketi elle yazılmış pil: rounded-lg px-2 (sky/amber/purple), Talepler/Destek'teki rounded-full px-2.5 mor pillerden farklı geometri; 'Bakım' ile 'Yükseltme/Sorun' aynı mor. Yıkıcı eylem burada dangerSecondary, aynı kalıptaki Plan 'Sil' / Talep 'Reddet' / Oturum 'Kapat' sıradan secondary. — kanıt: apps/web/src/routes/admin/announcements.tsx — TUR_SINIFI, SatirIslemleri; routes/admin/requests.tsx (Tür pili); routes/admin/plans.tsx (Sil) — öneri: Ortak KategoriEtiketi bileşeni + her anlam için ayrı accent; yıkıcı eylem stili tek kural (ortakDesenler).

**Yeniden düzenleme fırsatları:**

- Korunacak: bakım türünde bitişin zorunlu ve 72 saat sınırı, 'Bakımı şimdi bitir' kısa yolu ve onayı, zod ve RPC kuralının birebir aynılığı, tür başına şerit tonu (bakım role=alert), Realtime ile anında yansıma.
- Form iki sütun: solda alanlar, sağda canlı önizleme (okul şeridi; sekme: Personel / Veli / Giriş ekranı); 'Hemen başlat' anahtarı; bitiş hızlı çipleri (1 sa · 4 sa · 24 sa · 72 sa · Süresiz); karakter sayaçları.
- Bakım türü seçilince danger UyariKutusu + kaydetme öncesi onay ('Bakım penceresinde tüm okullarda kayıt değiştirme kapanır'); aktif bakım varken sayfa tepesinde geri sayımlı kırmızı bant + 'Bakımı şimdi bitir'.
- Liste: başlık + metin önizlemesi, yazan, durum rozeti; takvim görünümü (planlı/aktif/geçmiş) seçeneği; okul bazlı hedefleme (kullanıcı kararı) için hedef çipi.

**Görüntü notları:** Bu rota için ekran görüntüsü yok; kod çıkarımı. Form diyaloğu size=lg (max-w-2xl) içinde iç kaydırmalı tek sütun (max-h-[70vh]); alanlar çiftli ızgara (Tür+Hedef, Başlangıç tarih+saat, Bitiş tarih+saat). Liste 6 sütun; 'Bakım' pili mor, 'Uyarı' amber, 'Bilgi' sky. Duyurunun okul tarafındaki görünümü (PlatformDuyuruSeridi) üst şerit olarak (bakım: kırmızı role=alert, uyarı: turuncu, bilgi: beyaz) kabuğun üstünde durur; bu şeridin görüntüsü taramada yok.

### /admin/trends — Eğilimler

**Roller:** platform_admin (RequirePlatformAdmin + MFA aal2) · **Amaç:** Aya göre yeni okul sayısını, o ay kaydolan okulların ücretli pakete geçiş (kohort) oranını ve ay sonu aktif ücretli abonelik sayısını son 6 ya da 12 ay için izlemek.

**Dosyalar:** `apps/web/src/routes/admin/trends.tsx`, `apps/web/src/features/platform-admin/components/egilim-serisi-karti.tsx`, `apps/web/src/features/platform-admin/api/trends.ts`, `apps/web/src/features/platform-admin/messages.ts (egilimler)`

**Başlık şeridi:** açıklama var — "Aya göre yeni okul, kohort dönüşümü ve aktif ücretli abonelik sayıları."; eylemler: Dönem Select'i (Son 6 ay / Son 12 ay; aria-label 'Dönem')

**Gezinme:** sekmeler — (yok); alt gezinme: Yok. Dönem URL'de ?ay=6\|12 (varsayılan 12). Genel Bakış 'Büyüme' kartındaki 'Eğilimleri gör' bağlantısıyla gelinir.

**Bölümler (sırayla):**

1. Başlık şeridi: H1 + açıklama + dönem seçici
2. Üç seri kartı (lg'de 3 sütun): 'Yeni okul' (açıklama: O ay kaydolan okul sayısı) · 'Kohort dönüşümü' (O ay kaydolan okullardan ücretli pakete geçenler; değer 'g/b · %yüzde') · 'Ay sonu aktif ücretli abonelik' ('Yaklaşık değer: abonelik geçmişi tutulmadığından…' notu)
3. Her kartta ay başına satır: ay etiketi (Eki 2026) · ince yatay çubuk · değer

**Eylemler:**

- **Dönem (Son 6 ay / Son 12 ay)** (sekme; PageHeader eylemleri (Select w-40)): ?ay= yazar (diğer parametreleri siler); seriyi yeniden çeker
- **Tekrar dene** (secondary; Hata EmptyState'i): Seriyi yeniler — koşul: Sorgu hatasında

**Veri giriş alanları:**

- Başlık › **Dönem** (select): Kapalı ikili: 6 / 12 (RPC p_ay ∉ {6,12} → gecersiz_girdi); bilinmeyen değer 12'ye düşer — 24 ay ya da özel aralık yok

**Listeler:**

- **Yeni okul (aylık)** — sütunlar: Ay etiketi (kısa ay + yıl), Çubuk (serideki en yüksek değere oranla), Değer; süzgeçler: Dönem (6/12 ay); sıralama: Eskiden yeniye (artan ay); sayfalama: Yok; kart dönüşümü: Zaten kart içi liste; 375 px'te kartlar alt alta; satır eylemleri: —
- **Kohort dönüşümü (aylık)** — sütunlar: Ay etiketi, Çubuk (ücretli/yeni okul oranı %), Değer ('3/5 · %60' ya da '—'); süzgeçler: Dönem (6/12 ay); sıralama: Eskiden yeniye; sayfalama: Yok; kart dönüşümü: Aynı; satır eylemleri: —
- **Ay sonu aktif ücretli abonelik (aylık)** — sütunlar: Ay etiketi, Çubuk (serideki en yüksek değere oranla), Değer; süzgeçler: Dönem (6/12 ay); sıralama: Eskiden yeniye; sayfalama: Yok; kart dönüşümü: Aynı; kart altında 'yaklaşık' notu; satır eylemleri: —

**Dört durum:** yükleniyor — 3 × h-48 iskelet (lg:3 sütun); boş — Tüm değerler 0 ise 'Henüz veri yok' + 'İlk okul kaydolduğunda eğilimler burada görünecek.'; hata — 'Eğilimler yüklenemedi' + 'Bağlantınızı kontrol edip tekrar deneyin.' + [Tekrar dene] (secondary); yetkisiz — YetkisizTamSayfa (başlık 'Eğilimler')

**Bulgular:**

- [orta · gorsel] Zaman serisi üç ayrı kartta 12'şer satırlık YATAY çubuk listesi (satır: ay etiketi + h-2 ince çubuk + değer): trendin şekli (artış/düşüş/zirve) bir bakışta okunmuyor, ay-ay karşılaştırma/delta yok, ipucu (hover) yok, sıfır çizgisi/eksen yok. Etiket (w-20) + değer (w-24) ≈ 315 px'lik kartın (1280 px, hesap) 267 px'lik iç genişliğinin üçte ikisini yiyor; çubuk ≈ 65–70 px kalıyor. Sayfanın tek amacı eğilim göstermek iken görselleştirme listeye indirgenmiş. — kanıt: apps/web/src/features/platform-admin/components/egilim-serisi-karti.tsx — satır düzeni (w-20 etiket, h-2 çubuk, w-24 değer); routes/admin/trends.tsx — grid lg:grid-cols-3 — öneri: Tek geniş grafik alanı (zaman yatay): sütun + çizgi, tooltip, dönem segmenti; metrik sekmeleriyle (Yeni okul · Ücretli abonelik · Kohort dönüşümü); erişilebilirlik için 'Tablo olarak göster' anahtarı; üstte önceki aya göre delta özetleri.
- [orta · bilgi-mimarisi] Operatörün asıl iş göstergeleri yok: gelir (MRR) geçmişi, iptal/kayıp (churn), deneme→ücretli dönüşümün zaman serisi dışında 'kaç gün sürdü', plan dağılımının zaman içindeki değişimi, süresi dolup yenilenmeyenler. Genel Bakış'taki MRR'ın geçmişi hiçbir yerde görülemiyor. Kohort kartında çubuk ücretli/yeni oranına göre (0–100%), diğer ikisinde serinin en yüksek değerine göre ölçekleniyor — fark açıklanmıyor. — kanıt: apps/web/src/routes/admin/trends.tsx — yuzde hesapları (satir.yeniOkul/maxYeni vs kohortUcretli/yeniOkul); features/platform-admin/api/trends.ts TrendAyi (yalnız yeniOkul, kohortUcretli, aktifUcretli) — öneri: admin_trend_series'e mrr, iptal (churn), yenileme sayıları ekle; her kartta ölçek açıklaması ('çubuk: ücretli/yeni okul %').
- [düşük · ux] 'Yaklaşık değer…' uyarısı yalnız üçüncü kartın altında (yeni okul ve kohort da aynı 'abonelik geçmişi tutulmuyor' kaynağından); dönem seçici iki seçenekli Select ('Son 24 ay' yok); Select başlıkta tek başına eylem gibi duruyor; 'Kohort' jargonu teknik olmayan operatöre yabancı olabilir. — kanıt: apps/web/src/features/platform-admin/messages.ts — egilimler.yaklasikNotu, egilimler.kohort ('Kohort dönüşümü'), pencere6/pencere12 — öneri: Genel 'Yaklaşık değerler' notu sayfa başlığı altında tek yerde; 6/12/24 ay segment; 'Kohort dönüşümü' → 'Deneme → ücretli geçiş oranı'.

**Yeniden düzenleme fırsatları:**

- Korunacak: ?ay URL durumu, çubukların metinle birlikte (role=list + etiketli satırlar) erişilebilir olması, RPC'nin kapalı ikilisi, yaklaşıklık dürüstlüğü (not).
- Üst özet şeridi: Bu ay yeni okul · Aktif ücretli abonelik · MRR · Deneme→ücretli % — her biri önceki aya göre delta (StatDelta) ile.
- Tek grafik alanı: aylık sütunlar + (seçili metrik için) çizgi; tooltip'te ay, değer, önceki aya fark; metrik sekmeleri; 6/12/24 ay segment; 'Tablo olarak göster' anahtarı (mevcut liste görünümü erişilebilir alternatif olarak korunur). Kural notu: /admin için yeni grafik kütüphanesi G35 §6'da yasak → elle SVG (bağımlılıksız) ya da kullanıcı onayıyla hafif kütüphane.
- MRR, churn ve yenileme serisi RPC'ye eklenip aynı alanda sekmelenir; Genel Bakış KPI'larındaki mini seri bu veriden beslenir.

**Görüntü notları:** Bu rota için ekran görüntüsü yok; kod çıkarımı. 1280'de 3 kart yan yana (her biri ≈ 320 px): 12 satır × ≈ 28 px = ≈ 340 px yükseklik; çubuklar bg-natural-accent (açık #047857 / koyu #10B981) üzerinde border-subtle ray. 375'te 3 kart alt alta (≈ 1.100 px). Vekil: okul kabuğundaki Gelir-Gider kartı (index-1280 görüntüsü) aynı elle çubuk dilini kullanıyor ve eksen/etiket eksikliği orada da görülüyor.

### /admin/system — Sistem Durumu

**Roller:** platform_admin (RequirePlatformAdmin + MFA aal2; e-posta gönderimi STRICT aal2) · **Amaç:** Platformun sağlığını (health ucu, sürüm, bayat sekme), zamanlanmış işlerin son koşusunu, hacmi (okul/kullanıcı/öğrenci/depolama), oran-sınırı yoğunluğunu, deneme e-postası kuyruğunu ve Sentry hata özetini tek sayfada izlemek; bekleyen deneme hatırlatmalarını elle göndermek.

**Dosyalar:** `apps/web/src/routes/admin/system.tsx`, `apps/web/src/features/platform-admin/components/sistem-karti.tsx`, `apps/web/src/features/platform-admin/components/hacim-karti.tsx`, `apps/web/src/features/platform-admin/components/cron-isleri-karti.tsx`, `apps/web/src/features/platform-admin/components/oran-siniri-karti.tsx`, `apps/web/src/features/platform-admin/components/deneme-epostalari-karti.tsx`, `apps/web/src/features/platform-admin/components/sentry-karti.tsx`, `apps/web/src/features/platform-admin/api/system.ts`, `apps/web/src/features/platform-admin/api/health.ts`, `apps/web/src/features/platform-admin/api/trial-emails.ts`, `apps/web/src/features/platform-admin/api/sentry.ts`, `apps/web/src/features/platform-admin/bayt.ts`, `apps/web/src/features/platform-admin/messages.ts (sistemEkrani, dashboard.sistem)`

**Başlık şeridi:** açıklama var — "Sağlık, zamanlanmış işler, hacim, oran-sınırı yoğunluğu ve hata izleme; 60 saniyede bir yenilenir."; eylemler: —

**Gezinme:** sekmeler — (yok); alt gezinme: Yok. Genel Bakış'taki 'Sistem ayrıntıları' bağlantısıyla gelinir; Deneme e-postaları kartından 'Kuyruğu aç' → /admin/emails.

**Bölümler (sırayla):**

1. Başlık şeridi: H1 + açıklama (eylem yok)
2. Sistem kartı (md 2 sütunun sol hücresi): Çalışıyor / Sorun var / Erişilemiyor rozeti + 'Sürüm: abc1234' + 'Son kontrol: GG.AA.YYYY SS:DD' + bayat sekme uyarısı
3. Hacim kartı (sağ hücre): 4 Stat (Okul, Kullanıcı, Çocuk, Toplam depolama) + 'Depolama alanına göre' bucket listesi (ad · N dosya · boyut)
4. Zamanlanmış işler kartı (tam genişlik): 10 işin tablosu
5. Oran-sınırı yoğunluğu kartı: istek ailesi × son 24/48 saat + açıklama
6. Deneme e-postaları kartı: Bekleyen / Yeniden denenecek / Gönderilemedi (3 Stat) + son gönderim + Kuyruğu aç + Gönder
7. Hata izleme (Sentry) kartı: Son 24 saatte hata / Son 7 günde hata / En yoğun saat + açık sorunlar listesi (en sık 5)

**Eylemler:**

- **Kuyruğu aç** (link; Deneme e-postaları kartı (alt)): /admin/emails — koşul: Her zaman (kanal yapılandırılmamış olsa da)
- **Gönder** (primary; Deneme e-postaları kartı, sağa hizalı): ConfirmDialog: '{n} bekleyen hatırlatma e-postası kurucu adreslerine gönderilecek.' → 'Gönder'; sonuç toast'ı '{g} gönderildi, {h} gönderilemedi, {a} alıcısız atlandı.' — koşul: Bekleyen 0 ise ya da gönderim sürerken disabled; kanal yapılandırılmamışsa düğme kaldırılır ve 'Kanal yapılandırılmadı' rozeti + açıklama görünür
- **Sentry'de aç** (link; Sentry kartı, her açık sorun satırı (yeni sekme)): Sorunun Sentry sayfasını açar — koşul: Sorun url taşıyorsa
- **Tekrar dene** (secondary; Sayfa hata kutusu ve Sentry kartı hata dalı): İlgili sorguyu yeniler

**Listeler:**

- **Zamanlanmış işler** — sütunlar: İş (Türkçe ad), Zamanlama ('Her gün 03:30' + altında ham cron ifadesi), Son koşu (GG.AA.YYYY SS:DD), Durum (Başarılı success / Hatalı danger / Henüz koşmadı neutral / Devre dışı warning), Mesaj ('İşlem tamamlandı' ya da ham hata metni; kesilir); süzgeçler: —; sıralama: RPC sırası (sabit; hatalılar öne alınmaz); sayfalama: Yok; kart dönüşümü: <768 px: AdminKart (iş adı \| durum rozeti; Zamanlama, Son koşu, Mesaj); satır eylemleri: —
- **Oran-sınırı yoğunluğu** — sütunlar: İstek ailesi (ham ad), Son 24 saat, Son 48 saat; süzgeçler: —; sıralama: RPC sırası; sayfalama: Yok; kart dönüşümü: <768 px: AdminKart (aile adı; 24s/48s); satır eylemleri: —
- **Depolama (bucket'a göre)** — sütunlar: Bucket adı (ham), Dosya sayısı, Boyut (B/KB/MB/GB); süzgeçler: —; sıralama: RPC sırası; sayfalama: Yok; kart dönüşümü: Zaten ul/li; satır eylemleri: —
- **Açık sorunlar (Sentry, son 24 saat, en sık 5)** — sütunlar: Başlık, Adet rozeti ('N kez', neutral), Son görülme, Sentry'de aç; süzgeçler: —; sıralama: Sentry sıklığı (EF); sayfalama: İlk 5; kart dönüşümü: Zaten kart satırları; satır eylemleri: Sentry'de aç (dış bağlantı)

**Dört durum:** yükleniyor — Sistem kartı kendi h-14 iskeleti; Hacim hücresi h-64, diğer dört kart md:col-span-2 h-64 iskelet; Deneme e-postaları h-20, Sentry h-20 iskelet; boş — 'Zamanlanmış iş bulunamadı.' · 'Son 48 saatte kayıt yok.' · 'Henüz dosya yok.' · Sentry: 'Açık sorun yok.' / 'Yapılandırılmadı' (neutral rozet) / 'Jeton yetkisiz' (warning); hata — Sayfa: 'Sistem verisi yüklenemedi' + 'Bağlantınızı kontrol edip tekrar deneyin.' + [Tekrar dene] (Sistem kartının yanında tek hücre); Deneme e-postaları: kart içi tek satır kırmızı metin; Sentry: kendi EmptyState'i; yetkisiz — YetkisizTamSayfa (başlık 'Sistem Durumu')

**Bulgular:**

- [orta · bilgi-mimarisi] Tek bakışta 'her şey yolunda mı' cevabı yok: altı kart eşit ağırlıkta; sağlık kartı yalnız küçük bir rozet + iki metin satırı; hatalı cron işi, Sentry hataları, hatalı/bekleyen deneme e-postaları sayfaya dağılmış ve hiçbiri sayfa üstünde özetlenmiyor. Operatör sağlığı anlamak için altı kartı taramak zorunda; hatalı cron satırı tabloda sıralamada öne de çıkmıyor. — kanıt: apps/web/src/routes/admin/system.tsx — kart sırası (SistemKarti, HacimKarti, CronIsleri, OranSiniri, DenemeEpostalari, Sentry); features/platform-admin/components/cron-isleri-karti.tsx (rozet satır içi, sıralama yok) — öneri: Üstte 'Genel durum' şeridi (Her şey yolunda · son kontrol 2 dk önce / '2 sorun var': hatalı iş, Sentry'de N hata, 1 e-posta gönderilemedi) ve dört durum karosu; hatalı cron satırları tablonun en üstünde.
- [orta · metin] Teknik jargon ve ham değerler teknik olmayan operatöre sunuluyor: cron ifadesi (ham schedule satır altında), 'İstek ailesi' adları (oran-sınırı kovaları), depolama 'bucket' adları, 'Oran-sınırı yoğunluğu', 'Hacim', hata satırında ham SQL/cron hata metni; 'Çocuk' etiketi (ürünün geri kalanında 'Öğrenci'). — kanıt: apps/web/src/features/platform-admin/components/cron-isleri-karti.tsx (is.schedule); oran-siniri-karti.tsx (satir.aile); hacim-karti.tsx (satir.bucket, M.hacim.cocuk 'Çocuk'); messages.ts sistemEkrani.oran.baslik — öneri: Ham cron ifadesini kaldır (yalnız 'Her gün 03:30'), aile/bucket adlarını insan adlarına eşle ('Giriş denemeleri', 'Çocuk fotoğrafları'), 'Çocuk' → 'Öğrenci', hata metni özetlensin + 'Ayrıntı' açılırı.
- [orta · gorsel] Kart içinde kart: Hacim, Deneme e-postaları ve Sentry kartları Card içine Stat (Stat kendi Card'ını çizer) yerleştiriyor → çift kenarlık + gölge, kartın içi görsel olarak parçalı; 3'lü Stat ızgarası dar kartta sıkışıyor. — kanıt: apps/web/src/features/platform-admin/components/hacim-karti.tsx ('Stat KENDİ Card'ını render eder' yorumu), deneme-epostalari-karti.tsx, sentry-karti.tsx; components/ui/stat.tsx — öneri: Kart içi metrikler için Card'sız satır içi metrik bileşeni (etiket + sayı, ayraçla) — Stat'ın 'düz' varyantı.
- [düşük · ux] Yenileme belirsiz: sayfa 60 sn'de bir kendini yeniliyor ama 'son güncelleme' yalnız Sistem kartında ('Son kontrol'), diğer kartlarda yok; manuel yenile düğmesi yok; sayfa hatasında Sistem kartı normal görünürken yanında hata kutusu duruyor. 'Gönder' (toplu e-posta) izleme sayfasında primary düğme (onay var). — kanıt: apps/web/src/routes/admin/system.tsx — refetchInterval 60_000, sistemQuery.isError dalı; components/deneme-epostalari-karti.tsx (Button variant primary) — öneri: Başlık sağında 'Son güncelleme 14:21 · Yenile' + otomatik yenileme göstergesi; 'Gönder' kart başlığında ikincil menüde.
- [düşük · tutarlilik] Aynı sayfada üç farklı boş/yapılandırılmadı dili: Sentry 'Yapılandırılmadı' neutral rozet + metin, Deneme e-postası 'Kanal yapılandırılmadı' neutral rozet, hata dallarında biri EmptyState diğeri tek satır danger metin; kart başlık tipografisi (font-display font-bold CardTitle) sayfa başlığıyla yakın boyutta (subtitle 18 px). — kanıt: apps/web/src/features/platform-admin/components/sentry-karti.tsx / deneme-epostalari-karti.tsx — hata ve yapılandırılmadı dalları — öneri: Kart içi durum için tek bileşen (ikon + başlık + açıklama + isteğe bağlı eylem).

**Yeniden düzenleme fırsatları:**

- Korunacak: kartların kendi sorgularıyla bağımsız çalışması, 60 sn yenileme, bayat sekme uyarısı, cron adlarının Türkçe etiketleri + 'İşlem tamamlandı' çevirisi, Sentry'nin yapılandırılmadı/yetkisiz durumlarının dürüstçe gösterilmesi, e-posta gönderiminde onay ve kanal yapılandırılmadığında düğmenin kalkması.
- Üst 'Genel durum' şeridi: yeşil 'Her şey yolunda — son kontrol 2 dk önce · v abc1234' ya da danger/warning 'N sorun var' + tıklanınca ilgili karoya kaydırır. Altında 4 durum karosu (Sağlık · Zamanlanmış işler · E-posta kuyruğu · Hata izleme; her biri tek sayı + ton).
- Zamanlanmış işler: hatalı olanlar üstte, 'x saat önce çalıştı' göreli zaman, ham cron ifadesi gizli; Hacim: kullanıcı/öğrenci/okul sayıları satır içi, depolama bucket'ları insan adlarıyla yatay çubuk; Sentry: 24 saatlik mini çubuk (saatlik dizi veride hazır) + eşiklerle renk.
- Sayfa başlığında 'Son güncelleme · Yenile'; 'Gönder' ve 'Kuyruğu aç' tek 'E-posta kuyruğu' karosunda.

**Görüntü notları:** Bu rota için ekran görüntüsü yok; kod çıkarımı. 1280'de md 2 sütun: Sistem kartı (küçük) + Hacim kartı yan yana, altında dört tam genişlik kart; sayfa ≈ 2.000 px. Hacim kartında iç içe 4 Stat (sm:2 sütun) ve bucket listesi; Cron tablosu 5 sütun, ham cron ifadesi caption olarak. 375'te tek sütun, kartlar alt alta. Koyu temada rozetler (success #81C995, danger #EF9A9A) kart zemininde iyi okunur; kart-içi-kart kenarlıkları koyu temada belirsiz (1.2:1).

### /admin/emails — E-postalar

**Roller:** platform_admin (RequirePlatformAdmin + MFA aal2; yeniden deneme RPC'si) · **Amaç:** Deneme süresi bitmek üzere olan okullara giden hatırlatma e-postalarının kuyruğunu (bekliyor, gönderildi, hata) görmek ve hatalı olanı yeniden kuyruğa almak.

**Dosyalar:** `apps/web/src/routes/admin/emails.tsx`, `apps/web/src/features/platform-admin/api/trial-emails.ts`, `apps/web/src/features/platform-admin/components/admin-tablo.tsx`, `apps/web/src/features/platform-admin/messages.ts (epostaKuyrugu)`

**Başlık şeridi:** açıklama var — "Deneme süresi bitmek üzere olan okullara gönderilen hatırlatma e-postalarının kuyruğu."; eylemler: —

**Gezinme:** sekmeler — (yok); alt gezinme: Yok. Sistem Durumu > Deneme e-postaları kartındaki 'Kuyruğu aç' ile gelinir. Süzgeç URL'ye yazılmaz (yerel state).

**Bölümler (sırayla):**

1. Başlık şeridi: H1 + açıklama
2. Durum süzgeci (Select: Tümü · Bekliyor · Gönderildi · Hata; etiket 'Durum')
3. E-posta kuyruğu tablosu (≥768 px) / AdminKart listesi (<768 px)
4. 'E-posta yeniden kuyruğa alınsın mı?' ConfirmDialog'u

**Eylemler:**

- **Durum** (sekme; Süzgeç şeridi (Select, sm:w-48)): Tümü / Bekliyor / Gönderildi / Hata
- **Yeniden dene** (secondary; Hata satırının 'Hata Mesajı' hücresi (mesajın altı, sm)): ConfirmDialog: '{okul} okuluna gönderilecek hatırlatma e-postası yeniden kuyruğa alınacak.' → 'Yeniden dene'; RPC admin_retry_trial_notification (yalnız hata → bekliyor); toast 'E-posta yeniden kuyruğa alındı.' — koşul: Yalnız durum=hata satırında
- **Tekrar dene** (primary; Hata EmptyState'i): Kuyruğu yeniler

**Veri giriş alanları:**

- Süzgeç şeridi › **Durum** (select): Kapalı küme (tümü/bekliyor/gönderildi/hata); bilinmeyen 'tümü' — URL'ye yazılmaz (diğer listelerden farklı); 60 sn'de bir otomatik yenilenir

**Listeler:**

- **Deneme hatırlatma e-postası kuyruğu** — sütunlar: Okul, Aşama (7 gün kala / 1 gün kala), Durum (Bekliyor neutral / Gönderildi success / Hata danger), Deneme (gönderim denemesi sayısı), Dönem Sonu (deneme bitiş tarihi), Zaman (gönderim ya da son deneme zamanı), Hata Mesajı (+ Yeniden dene); süzgeçler: Durum (Select); sıralama: RPC sırası (en yeni; istemci sıralamaz); sayfalama: Yok; sunucu limiti sabit 200 (tavan uyarısı yok); kart dönüşümü: <768 px: AdminKart (okul \| durum rozeti; Aşama, Deneme, Dönem Sonu, Zaman, Hata Mesajı + Yeniden dene); satır eylemleri: Yeniden dene (yalnız hata)

**Dört durum:** yükleniyor — 3 × h-11 iskelet (süzgeç Select'i görünür kalır); boş — 'Bu süzgeçte e-posta kaydı yok.' (CTA yok); hata — 'E-postalar yüklenemedi' + 'Bağlantınızı kontrol edip tekrar deneyin.' + [Tekrar dene]; yetkisiz — YetkisizTamSayfa (başlık 'E-postalar')

**Bulgular:**

- [orta · metin] Başlık 'E-postalar' kapsamı aşıyor: sayfa yalnız deneme-bitiş hatırlatmalarını listeliyor (davet, şifre sıfırlama, ödeme e-postaları yok); açıklama bunu söylese de menüde ve H1'de 'tüm e-postalar' izlenimi var. Aynı sayfada 'Deneme' sütunu hem 'deneme süresi (trial)' hem 'gönderim denemesi (attempt)' anlamında belirsiz: konu zaten deneme süresiyken sütun 'Deneme: 2' diyor. — kanıt: apps/web/src/features/platform-admin/messages.ts — epostaKuyrugu.baslik 'E-postalar', epostaKuyrugu.aciklama, epostaKuyrugu.kolon.deneme 'Deneme'; components/layout/admin-nav-items.ts — öneri: Başlık 'Deneme hatırlatma e-postaları' (menü: 'E-postalar' kalıp, sayfada sekme: Deneme hatırlatmaları · ileride Davetler/Ödeme); sütun 'Kaç kez denendi' / 'Gönderim denemesi'.
- [orta · bilgi-mimarisi] Alıcı adresi, konu/şablon ve sağlayıcı kimliği (veride saglayiciId var) gösterilmiyor: 'Hata' satırında e-postanın kime gittiği, hangi adrese ulaşmadığı görülemiyor; operatör sorunu okul adından tahmin etmek zorunda. Tablo 'Zaman' sütunu duruma göre farklı anlam taşıyor (gönderim ya da son deneme; bekleyende '—'). — kanıt: apps/web/src/features/platform-admin/api/trial-emails.ts — TrialNotificationRow (saglayiciId, claimedAt, sentAt); routes/admin/emails.tsx kolon listesi, zamanGoster — öneri: 'Alıcı' (kurucu e-postası, maskeli), 'Şablon' (7 gün / 1 gün), 'Sağlayıcı kimliği' (ayrıntı açılırında); 'Zaman' yerine 'Gönderildi' ve 'Son deneme' ayrı.
- [orta · ux] 'Yeniden dene' düğmesi 'Hata Mesajı' sütununun içinde (sütun adı işlevi yansıtmıyor); hata dışındaki satırlarda o sütun '—'; hata mesajı max-w-56 kesilip yalnız title ipucuyla veriliyor (klavye/dokunmatik okuyamaz); satır başına eylem gerektiren tek durum için ayrı İşlem sütunu açılmamış. — kanıt: apps/web/src/routes/admin/emails.tsx — HataHucresi (truncate + title, Button 'Yeniden dene'); dosya başı yorum 'İşlem için AYRI kolon YOK' — öneri: Satır sonunda ⋯ menüsü ('Yeniden dene', 'Hata ayrıntısını gör'); hata mesajı satır altında açılır panel; sütun adı 'Hata'.
- [düşük · tutarlilik] Süzgeç URL'ye yazılmıyor (diğer listelerde ?durum=), süzgeç Select (diğerlerinde sekme); sunucu limiti 200 için uyarı şeridi yok (Destek kuyruğunda var) ve sayfalama yok: 200'e dayanan kuyruk sessizce kesilir. — kanıt: apps/web/src/routes/admin/emails.tsx — useState suzgec; features/platform-admin/api/trial-emails.ts — p_limit: 200 — öneri: ?durum= senkronu, sayaçlı segment, ≥200 satırda tavan uyarısı ya da imleçli sayfalama.

**Yeniden düzenleme fırsatları:**

- Korunacak: yalnız hata satırında yeniden deneme (RPC de aynı kapıyı uygular), onay diyaloğu, durum rozeti tonları (Bekliyor neutral · Gönderildi success · Hata danger), 60 sn yenileme, mobil kart dönüşümü.
- 'Giden e-postalar' günlüğü: üstte sekmeler (Deneme hatırlatmaları · ileride Davetler, Ödeme) ve sayaçlı durum segmenti (Bekliyor 4 · Hata 1 · Gönderildi 52); URL'de ?durum=.
- Sütunlar: Okul · Alıcı (maskeli) · Şablon (7 gün / 1 gün kala) · Durum · Gönderildi / Son deneme · Deneme sayısı; hata satırı genişleyince hata metni + sağlayıcı kimliği + 'Yeniden dene'.
- Sistem Durumu'ndaki Deneme e-postaları kartıyla aynı veri: kartta 'Hata 1' → bu sayfada Hata süzgeçli açılır.

**Görüntü notları:** Bu rota için ekran görüntüsü yok; kod çıkarımı. 1280'de 7 sütun sığar; Hata Mesajı hücresi danger metin + altında secondary sm düğme (satır yüksekliğini artırır, yalnız hata satırlarında). Süzgeç Select'i sm:w-48 tek başına sol üstte. 375'te kartlar; durum rozeti kart başlığı sağında.

### AdminShell — /admin/* kabuğu (tüm yönetim rotalarını sarar) — (Kabuk — sabit H1 yok; her sayfa kendi H1'ini üretir. Atlama bağlantısı hedefi: main#icerik)

**Roller:** platform_admin (RequirePlatformAdmin: is_platform_admin bayrağı yoksa '/' e yönlendirir; MFA kurulum/doğrulama dalları) · **Amaç:** Platform yönetim ağacının ortak çerçevesi: 3 gruplu kenar menü (canlı sayaç rozetli), platform kimliği ve operatör e-postası taşıyan üst şerit, Ctrl+K okul/sayfa arama paleti, platform duyuru şeridi, kırmızı destek oturumu şeridi, tema anahtarı, çıkış.

**Dosyalar:** `apps/web/src/components/layout/admin-shell.tsx`, `apps/web/src/components/layout/admin-nav-items.ts`, `apps/web/src/features/platform-admin/components/okul-arama-dialog.tsx`, `apps/web/src/components/layout/destek-oturumu-seridi.tsx`, `apps/web/src/components/layout/platform-duyuru-seridi.tsx`, `apps/web/src/components/layout/sidebar-badge.tsx`, `apps/web/src/components/layout/theme-toggle.tsx`, `apps/web/src/components/layout/messages.ts`, `apps/web/src/features/platform-admin/messages.ts (kabuk, arama)`, `apps/web/src/routes/router.tsx (rota ağacı; AdminShell lazy)`, `apps/web/src/routes/guards.tsx (RequirePlatformAdmin, MfaZorunluEkrani)`, `apps/web/src/styles/app.css (sidebar, marka-doku-yan, filiz-yan)`

**Başlık şeridi:** açıklama yok; eylemler: Menüyü aç (lg altı) · Platform Yönetimi mor kimlik pili · Operatör e-postası (≥sm) · Geliştirme pili (yalnız DEV) · Okul veya sayfa ara (ikon) · Çıkış Yap

**Gezinme:** sekmeler — (yok); alt gezinme: Kenar menü: 3 grup / 11 bağlantı — İş (Genel Bakış, Talepler [rozet], Destek [rozet], Eğilimler) · başlıksız (Okullar) · Sistem (Paketler, Duyurular, Oturumlar, Denetim Kayıtları, Sistem Durumu, E-postalar). ≥1024 px kalıcı aside (w-60), altında Sheet (hamburger). Breadcrumb yok; aktif öğe önek eşleşmesiyle (Genel Bakış tam eşleşme) aria-current.

**Bölümler (sırayla):**

1. 'İçeriğe atla' bağlantısı (kök div'in ilk çocuğu, odakta görünür)
2. Kenar menü (≥lg): marka bloğu (logo + İLK ADIM PORTAL + 'Okul Yönetim Sistemi') · gruplu nav (12 px semibold, simgeli) · tema anahtarı ('Gündüz'/'Gece') · sağ-alt yaprak süsü + doku
3. Üst şerit (h-16): hamburger (lg altı) · mor 'Platform Yönetimi' pili · operatör e-postası (≥sm, truncate) · 'Geliştirme' pili (DEV) · arama ikon düğmesi · Çıkış Yap
4. Platform duyuru şeridi (hedef 'platform': bakım→uyarı→bilgi; en çok 2 + 'N duyuru daha')
5. Destek oturumu şeridi (kırmızı; oturum açıkken: okul, mod, bitiş, 'Okula git', 'Oturumu kapat')
6. main#icerik (Outlet) · Toaster · Komut paleti (Dialog)

**Eylemler:**

- **İçeriğe atla** (link; Sayfa başı (yalnız odaklanınca görünür)): #icerik'e atlar (WCAG 2.4.1)
- **Menüyü aç** (ikon; Üst şerit sol (secondary md, aria-label)): Sheet içinde aynı menüyü açar (başlık 'Platform Yönetimi', açıklama operatör e-postası) — koşul: Yalnız <1024 px
- **Genel Bakış · Talepler · Destek · Eğilimler · Okullar · Paketler · Duyurular · Oturumlar · Denetim Kayıtları · Sistem Durumu · E-postalar** (link; Kenar menü (NavLink; 12 px semibold + 16 px ikon)): İlgili /admin rotasına gider; Sheet'te seçince menü kapanır — koşul: Talepler ve Destek'te bekleyen sayı > 0 ise kırmızı SidebarBadge (60 sn poll; hata sessiz)
- **Okul veya sayfa ara** (ikon; Üst şerit (secondary md ikon; kısayol ipucu yok)): Komut paletini açar (Ctrl+K / ⌘K de açar)
- **Palet sonucu: {Okul adı} / {Sayfa adı}** (ghost; Komut paleti listesi (Okullar ≤8 sunucu aramalı; Sayfalar nav listesi)): Okul detayına / sayfaya gider ve paleti kapatır — koşul: Okullar bölümü yalnız sorgu doluyken; ok tuşu gezinmesi yok (Tab/fare)
- **Çıkış Yap** (secondary; Üst şerit sağ ucu (md, loading)): Açık destek oturumunu best-effort kapatır, signOut, /admin/login'e yönlendirir; hata: toast
- **Gündüz / Gece (tema anahtarı)** (özel; Kenar menü alt bloğu (aria-pressed)): Açık/koyu tema geçişi — koşul: Yalnız kenar menüde (üst şeritte yok)
- **Okula git / Oturumu kapat / Yenile** (secondary; Destek oturumu şeridi (sm)): Okul kabuğuna geçer / ConfirmDialog (danger) 'Evet, kapat' / oturum durumu sorgusunu yeniler — koşul: Açık oturum varken (Yenile yalnız hatada)
- **Kapat · N duyuru daha** (secondary; Platform duyuru şeridi (sm)): Duyuruyu bu tarayıcıda gizler (localStorage) / tüm duyuruları açar — koşul: Bakım duyurusunda Kapat yok

**Veri giriş alanları:**

- Komut paleti › **Okul ya da sayfa ara…** (metin): Okullar: 300 ms debounce, sunucu araması (yalnız okul adı, ilk 8); Sayfalar: toLocaleLowerCase('tr') süzgeci — autoFocus; sorgu boşken yalnız Sayfalar; sonuç yoksa 'Sonuç bulunamadı.'; Dialog'un kapat (X) düğmesi giriş alanıyla aynı bantta

**Listeler:**

- **Kenar menü (NAV_GRUPLARI)** — sütunlar: Simge, Etiket, Sayaç rozeti (Talepler: bekleyen talep; Destek: yanıt bekleyen destek); süzgeçler: —; sıralama: Sabit: İş (4) · Okullar (1, başlıksız) · Sistem (6); sayfalama: Yok; kart dönüşümü: <1024 px: kalıcı aside gizlenir, aynı liste Sheet içinde (min-h-touch ≥44 px); satır eylemleri: NavLink
- **Komut paleti sonuçları** — sütunlar: Okullar (ikon + ad; en çok 8), Sayfalar (nav öğesi ikonu + etiket); süzgeçler: Metin sorgusu; sıralama: Okullar: RPC varsayılanı (kayıt tarihi yeni→eski); Sayfalar: nav sırası; sayfalama: Yok (tavan 8 okul); kart dönüşümü: Aynı liste (max-h-96 kaydırmalı); satır eylemleri: Seç → git

**Dört durum:** yükleniyor — RequirePlatformAdmin/MFA kapıları FullPageLoading (iskelet); kabuk bileşeni lazy Suspense; nav rozetleri veri gelene dek görünmez; palet okul aramasında 2 × h-9 iskelet; boş — Yok (kabuk); rozet 0 ise gösterilmez; palet: 'Sonuç bulunamadı.'; hata — Rozet sorgusu hatası SESSİZ (rozet görünmez); çıkış hatası toast ('Bir şeyler ters gitti. Lütfen tekrar deneyin.'); palet okul sorgusu hatasında satır içi mesaj + 'Tekrar dene'; destek oturumu durumu hatasında şerit fail-visible ('Destek oturumu durumu alınamadı' + Yenile); yetkisiz — is_platform_admin değilse '/' e yönlendirir; MFA yoksa tam sayfa kurulum (MfaZorunluEkrani), doğrulama gerekiyorsa /auth/dogrulama; sayfa içi yetkisiz dalları her ekranın kendisinde

**Bulgular:**

- [orta · ux] Arama tek ikon düğmesi (Search); kısayol ipucu ve alan görünümü yok — Ctrl+K'yı bilmeyen operatör paleti yalnız bir büyüteç olarak görüyor. Okul kabuğunda aynı işlev görünür bir arama alanı + 'Ctrl K' ipucuyla veriliyor; platform kabuğu geride. — kanıt: apps/web/src/components/layout/admin-shell.tsx — Button(Search, aria-label 'Okul veya sayfa ara'); tarama-acik/yonetici/index-1280.jpeg (okul topbar: arama alanı + Ctrl K) — öneri: Okul kabuğundaki arama alanı bileşenini ortaklaştır: 'Okul, talep veya sayfa ara…  Ctrl K'; 375 px'te ikon.
- [orta · ux] Komut paleti dar: ok tuşu gezinmesi yok ('BİLİNÇLİ DEVİR'), Enter ile ilk sonucu seçme yok, yalnız Tab/fare; sonuç satırı yalnız okul adı (şehir/plan/durum yok → benzer adlı okullar ayırt edilemez); arama yalnız okul adı; eylem komutları (Okul aç, Yeni paket, Yeni duyuru), talepler, destek talepleri, son bakılanlar yok. Ctrl+K paleti beklenen 'komut paleti' deneyimini vermiyor. — kanıt: apps/web/src/features/platform-admin/components/okul-arama-dialog.tsx — dosya başı yorum ('Ok-tuşu gezinmesi BİLİNÇLİ DEVİR'); sonuç düğmeleri (School ikonu + organizationName) — öneri: Ok tuşları + Enter + vurgulu aktif sonuç (roving tabindex/aria-activedescendant); bölümler: Okullar (ad · şehir · plan rozeti), Talepler, Destek, Eylemler, Sayfalar; son 5 bakılan okul; cmdk eklemeden Radix Popover/Dialog ile.
- [orta · gorsel] Kenar menü hiyerarşisi zayıf: grup başlıkları ('İş', 'Sistem') öğelerle AYNI tipografide (12 px / semibold) ve yalnız simge yokluğuyla ayrılıyor; menü öğeleri 12 px caption boyutunda (birincil gezinme için küçük); başlıksız tek 'Okullar' bloğu hiyerarşide yer değiştiriyor. Okul kenar çubuğunda grup başlıkları büyük harf + daraltma oku ile net ayrışıyor. Aktif öğe zemini sidebar yeşilinden yalnız 1.26:1 ayrışıyor (G30 K1 bilinçli kabul; aria-current + gölgeyle telafi). — kanıt: apps/web/src/components/layout/admin-shell.tsx — AdminNav (p text-caption font-semibold; NAV_ITEM_BASE text-caption); styles/app.css — sidebar-item-active yorumu (ayrım 1.26); tarama-acik/yonetici/index-1280.jpeg (okul grup başlıkları) — öneri: Grup başlığı: büyük harf, 11–12 px, opak %70, ince ayraç; öğe 14–15 px; aktif öğe için sol 3 px accent çizgi + açık zemin (kontrast için kullanıcı kararı).
- [orta · bilgi-mimarisi] Menü gruplaması işe göre değil geçmiş sıraya göre: çekirdek varlık 'Okullar' ortada tek başına başlıksız; 'İş' içinde Eğilimler (analitik) iş kuyruklarıyla karışık; 'Sistem' altında ticari katalog (Paketler), iletişim (Duyurular), güvenlik (Oturumlar, Denetim Kayıtları) ve operasyon (Sistem Durumu, E-postalar) bir arada; 'Destek' (talepler) ile 'Oturumlar' (destek oturumları) ayrı gruplarda ve 'Oturumlar' ismi belirsiz. — kanıt: apps/web/src/components/layout/admin-nav-items.ts — NAV_GRUPLARI (İş / başlıksız / Sistem); features/platform-admin/messages.ts kabuk.* — öneri: Çalışma (Genel Bakış, Talepler, Destek) · Müşteriler (Okullar, Paketler) · Yayın (Duyurular, E-postalar) · İzleme (Eğilimler, Sistem Durumu) · Güvenlik (Destek oturumları, Denetim kayıtları); rota adları değişmez.
- [orta · ux] Kabuk kaydırmada ekrandan çıkıyor: kenar menü ve üst şerit sticky değil (aside içeriği sayfa boyunda, menü üstte kalıyor); Denetim, Okullar (50+ satır) gibi uzun sayfalarda gezinme, arama ve çıkış için en başa kaydırmak gerekiyor, tema anahtarı sayfa dibine iniyor. Okul kabuğunda da aynı kalıp olması sorunu hafifletmiyor. — kanıt: apps/web/src/components/layout/admin-shell.tsx — aside (hidden shrink-0 lg:block, sticky/h-dvh yok), header (sticky yok); AdminSidebarIcerik 'h-full overflow-hidden' — öneri: aside: sticky top-0 h-dvh (iç nav overflow-y-auto), header: sticky top-0 z-20 + hafif alt gölge; sticky toplu eylem çubukları header altına hizalanır.
- [orta · tutarlilik] Platform kabuğunun okul kabuğundan ayrışması zayıf: aynı yeşil kenar menü (#0F8743) + yaprak dokusu + aynı marka bloğu ('İLK ADIM PORTAL / Okul Yönetim Sistemi'); fark yalnız üst şeritteki mor 'Platform Yönetimi' pili. Destek oturumuna geçince okul kabuğuna girildiğinde 'hangi bağlamdayım' ayrımı yalnız kırmızı şeritle sağlanıyor. Koyu temada kenar menüde teal→kahverengi ışıma + yaprak deseni dekoratif gürültü (marka-doku-yan). Okul kabuğunda olan: daraltılabilir kenar çubuğu, breadcrumb, görünür arama, yardım, bildirim zili, hesap chip'i — platform üst şeridinde yok. — kanıt: apps/web/src/components/layout/admin-shell.tsx (header ve marka bloğu); styles/app.css — marka-doku-yan / .dark .marka-doku-yan; tarama-acik/yonetici/index-1280.jpeg ve tarama-koyu/yonetici/index-1280.jpeg (okul kabuğu vekil); tarama-acik/anonim/admin_login-1280.jpeg (platform kapısında mor pil) — öneri: Platform kabuğuna kendi kimliği: marka bloğu alt başlığı 'Platform Yönetimi', kenar menü zemininde nötr koyu (ya da mor aksan şeridi), üstte okul kabuğuyla aynı komut çubuğu bileşeni (breadcrumb + arama + hesap menüsü). Palet/sidebar rengi değişikliği Tema v2 'prototip bire-bir' kararıyla çelişir: kullanıcı kararı gerekir.
- [orta · tutarlilik] Her admin sayfası kapsayıcıyı elle kopyalıyor ('mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 p-6' — 14 yerde); PageContainer'ın G28 kararı (p-4 md:p-6, animate-fadeIn) uygulanmamış: 375 px'te 24 px kenar boşluğu ve sayfa geçiş animasyonu yok; detay sayfaları max-w-4xl/6xl karışık; breadcrumb yok, geri bağlantısı yalnız iki detayda. — kanıt: apps/web/src/routes/admin/*.tsx ve features/platform-admin/components/yetkisiz-tam-sayfa.tsx — aynı class dizisi; components/layout/page-container.tsx — öneri: AdminSayfa sarmalayıcısı (PageContainer + breadcrumb slotu + document.title); 14 kopya sınıfı kaldır.
- [düşük · gorsel] Paletin Dialog'u varsayılan kapat (X, size-11, sağ-üst) düğmesini taşıyor; giriş alanı DialogHeader'sız doğrudan ilk çocuk olduğundan X, alanın sağ ucuyla aynı bantta çakışıyor (kod çıkarımı, görüntü yok): arama kutusunun içinde 'temizle' gibi duran ama paleti kapatan bir ikon. — kanıt: apps/web/src/features/platform-admin/components/okul-arama-dialog.tsx — Input (autoFocus) DialogContent'in ilk çocuğu; components/ui/dialog.tsx — DialogPrimitive.Close (absolute right-4 top-4 size-11) — öneri: Palet için X'siz Dialog varyantı ya da giriş alanına pr-12; 'Esc kapatır' ipucu.
- [düşük · islev] Ctrl+K dinleyicisi e.key === 'k' ile eşleşiyor: Caps Lock ya da Shift açıkken ('K') kısayol çalışmıyor; okul kabuğunda aynı kısayol e.key.toLowerCase() ile düzeltilmiş (Türkçe klavyede Shift'siz 'k' için yazılmış not). — kanıt: apps/web/src/components/layout/admin-shell.tsx — handleKeyDown (e.key === 'k'); apps/web/src/components/layout/app-shell.tsx — handleKeyDown (e.key.toLowerCase() === 'k') — öneri: Aynı yardımcıyı (useKomutKisayolu) iki kabukta paylaş.
- [düşük · bilgi-mimarisi] Operatör hesabı için menü yok: e-posta düz metin + 'Çıkış Yap' düğmesi; İki Aşamalı Doğrulama, şifre, oturum bilgisi ve tema üst şeritten erişilemiyor (tema yalnız kenar menü dibinde); '/settings/hesabim' RequireOrg altında olduğundan okulsuz operatöre kapalı görünüyor. 'Çıkış Yap' kalıcı büyük metin düğmesi her sayfada yer kaplıyor. — kanıt: apps/web/src/components/layout/admin-shell.tsx — header (operatorEposta, Çıkış Yap); apps/web/src/routes/router.tsx — '/settings/hesabim' RequireOrg ağacında — öneri: Üst şeritte hesap menüsü (e-posta, İki Aşamalı Doğrulama, Tema, Çıkış Yap); 375 px'te yalnız avatar.
- [düşük · gorsel] 375 px'te üst şerit sıkışma riski (hesap, doğrulanmadı): hamburger (≈52 px) + mor pil (≈134 px, nowrap yok) + arama ikonu (≈52 px) + 'Çıkış Yap' (≈104 px) + boşluklar ≈ 378 px > 343 px kullanılabilir; pil metni iki satıra kırılabilir. Okul kabuğunda kompakt ikon seti kullanılıyor. — kanıt: apps/web/src/components/layout/admin-shell.tsx — header (px-4; pil span'ında whitespace-nowrap yok; Çıkış Yap shrink-0) — öneri: <sm: pili kısalt ('Platform') ya da gizle, Çıkış Yap'ı hesap menüsüne taşı.
- [düşük · erisilebilirlik] Nav grupları <ul> ile grup başlığı arasında programatik ilişki yok (başlık <p>, aria-labelledby yok): ekran okuyucu 'İş' / 'Sistem' gruplarını duyuramaz. Tarayıcı sekme başlığı tüm /admin sayfalarında sabit ('İLK ADIM PORTAL — Okul Yönetim Sistemi'): çok sekmeli çalışmada sayfa/okul ayırt edilemez, okul ürün adı platform kabuğunda yanıltıcı. — kanıt: apps/web/src/components/layout/admin-shell.tsx — AdminNav (p + ul); apps/web/index.html <title>; uygulamada document.title yönetimi yok (yalnız lib/print.ts) — öneri: Grup başlığına id + ul aria-labelledby; useDocumentTitle('{Sayfa} · Platform Yönetimi').

**Yeniden düzenleme fırsatları:**

- Korunacak: ayrı lazy kabuk ve guard sırası (yetki → MFA → kabuk), atlama bağlantısı, aria-current, 60 sn canlı rozetler, kalıcı kırmızı destek oturumu şeridi (fail-visible), duyuru şeridi, mobil Sheet menü, 'Platform Yönetimi' kimlik pili fikri ve tema anahtarı.
- Üst şerit 'komut çubuğu': solda breadcrumb (Okullar / Mutlu Çocuklar Anaokulu), ortada görünür arama alanı 'Okul, talep veya sayfa ara… Ctrl K' (okul kabuğuyla ortak bileşen), sağda hesap menüsü (e-posta, İki Aşamalı Doğrulama, tema, Çıkış Yap). Kural değişikliği gerekmez; yalnız ortak bileşen çıkarılır.
- Kenar menü: sticky h-dvh, daraltılabilir (useSidebar), büyük harfli grup başlıkları, yeniden gruplama (Çalışma · Müşteriler · Yayın · İzleme · Güvenlik); aktif öğe sol accent çizgisi. Platform kimliği: alt başlık 'Platform Yönetimi' + nötr/mor aksan (renk değişimi Tema v2 K1 kararına bağlı → kullanıcı onayı).
- Komut paleti: ok tuşları + Enter, bölümler (Okullar [ad · şehir · plan], Talepler, Destek, Eylemler [Okul aç, Yeni paket, Yeni duyuru], Sayfalar), son bakılanlar; cmdk eklemeden Radix ile.
- AdminSayfa sarmalayıcısı (PageContainer + breadcrumb + document.title) ve her sayfa için tek 'sayfa başlığı + açıklama + birincil eylem' sözleşmesi; operatör ortam göstergesi (Üretim/Geliştirme) kalıcı.

**Görüntü notları:** AdminShell için ekran görüntüsü yok (/admin görüntüsü yok); okul kabuğu (aynı Sidebar token'ları, marka bloğu, doku ve ThemeToggle) vekil olarak incelendi: tarama-acik/yonetici/index-1280.jpeg ve tarama-koyu/yonetici/index-1280.jpeg — açık temada parlak yeşil kenar menü + yaprak dokusu, aktif öğe zeytin (#586B4D) zemin, grup başlıkları büyük harf + chevron; üst şeritte breadcrumb, Sabah/Öğle sayaçları, 'Ctrl K' ipuçlu arama alanı, '+ Yeni', yardım, bildirim, hesap chip'i. Koyu temada kenar menü teal→lacivert→kahverengi gradyan + yaprak deseni; tarama-acik/yonetici/index-375.jpeg'de mobil üst şerit kompakt ikon seti (hamburger, arama, +, yardım, zil, avatar). tarama-acik/anonim/admin_login-1280.jpeg: platform kapısı kart + mor 'Platform Yönetimi' pili + 'Platform Yönetimi Girişi' (temiz). Platform üst şeridinde bunların çoğu yok: hamburger (lg altı), mor pil, e-posta, arama ikonu, Çıkış Yap.

