# 03 · Açıklama Metinleri Envanteri (G03)

**Tarih:** 2026-08-08 · **Dal:** `feat/g03-metin-envanteri` · **Tip:** Keşif (salt-okunur)
**Girdi:** `docs/audit/01-bilgi-mimarisi.md` (ekran haritası) · **Bağımlılık:** G01

**Yöntem:** 13 alan tarayıcısı + 13 satır-doğrulayıcı ajan (tümü Sonnet, en fazla 3 eş zamanlı)
**303 dosya**yı baştan sona okudu (`apps/web/src` tamamı + `apps/web/index.html` + `packages/shared/src`;
`*.test.*`, `*.d.ts` ve yalnız geliştirme ortamında görünen `/dev/showcase` hariç). Doğrulayıcılar her
bulgunun metnini ve satır numarasını dosyada yeniden açıp teyit etti. Şef (Fable) çapraz kontrolünde:

- **10 bulgu düşürüldü** — 4'ü "enum etiket eşlemesi yok" iddiasıydı (eşlemeler `apps/web` tarafında
  mevcut: `attendance/messages.ts:68-71`, `children/messages.ts:176-178`, `fee-status-badge.tsx:24-30`,
  `reports/messages.ts:65`); 4'ü "öğrenci→çocuk" önerisiydi (kullanıcıya görünen baskın terim
  "öğrenci" — bu satırlar zaten standarda uygun); 2'si `lottery-shuffle.ts` içindeki İngilizce
  `throw` metinleriydi (kullanıcıya ulaşmadan `verify-api.ts:65` katmanında Türkçeye çevriliyor).
- **3 bulgu eklendi** — çapraz grep'in ortaya çıkardığı, tek tek doğrulanmış etiket tutarsızlıkları
  (satır 17, 18, 26).
- 7 satırlık rastgele örneklem elle teyit edildi (7/7 doğru).

Not: Bu projede "i18n katmanı" = feature başına `messages.ts` katalogları (34 adet) +
`packages/shared/src` sabitleri. "Koda gömülü" = bu katalogların dışında, doğrudan JSX/TS'e yazılmış metin.

**Dört rolün kapsanması** (kabul kriteri): G01 §3'ün aksine `accounting` (Muhasebe) rolü artık kodda
**vardır** (`packages/shared/src/roles.ts:3`, G01'den sonra eklendi). Tarama eşlemesi:

| Rol | Taranan yüzeyler |
|---|---|
| Yönetici (owner/admin) | Tüm menü ekranları, ayarlar, platform-admin dahil 13 grubun tamamı |
| Öğretmen | Öğretmen Portalı grubu + ortak ekranlar (yoklama, rapor, öğrenci/sınıf, iletişim, personel) |
| Muhasebe (accounting) | Finans grubu (/fees, /fees/plans, /finance/analytics, /reminders/manual, resmî yazı) + rol etiketi yüzeyleri (`role-badge.tsx:23`, `members.tsx:53`) |
| Veli (parent) | Veli Portalı grubu (16+ kart) + oturumsuz ekranlar |

---

## §1 · Envanter — sorunlu metinler (101 satır)

Yalnız sorunlu metinler listelenmiştir (kart kuralı). Sorun tipleri: TEKNIK_JARGON,
GELISTIRICI_NOTU, SIZINTI, INGILIZCE, GEREKSIZ, BELIRSIZ, PASIF, TUTARSIZ, YAZIM.

### 1.1 Marka ve uygulama kabuğu (sidebar/topbar/menü)

| # | Konum (dosya:satır) | Ekran | Mevcut metin | Sorun tipi | Önerilen metin | Not |
|---|---|---|---|---|---|---|
| 1 | `apps/web/index.html:9` | Tarayıcı sekmesi başlığı (tüm ekranlar) | Anaokulu Yönetim Platformu | TUTARSIZ | İlk Adım Portal — Okul Yönetim Sistemi | CLAUDE.md ürün adını "İLK ADIM PORTAL" olarak sabitliyor; sekme başlığı üçüncü bir ad kullanıyor (bkz. sözlük "Ürün adı"). |
| 2 | `apps/web/src/lib/brand.ts:2` | Ortak — marka sabiti (giriş, 404, /dogrula, sidebar/topbar okul-adı yedeği) | Anaokulu Yönetimi | TUTARSIZ | İlk Adım Portal | Kod tabanındaki tek merkezî marka sabiti (`URUN_ADI`) eski adı taşıyor; ürün ilkadimportal.netlify.app adresinde canlı. |
| 3 | `apps/web/src/components/layout/messages.ts:21` | Ortak — Sidebar başlık altyazısı (tüm roller) | Kayıt & Kura Sistemi | TUTARSIZ | Okul Yönetim Sistemi (CLAUDE.md alt başlığı) | Aynı sidebar'da üç farklı sistem adı görünüyor (başlık altyazısı, footer, okul-adı yedeği). Kod yorumu (satır 12-19) farklılığın bilinçli olduğunu söylüyor; kullanıcı gözünden yine de üç ayrı ad. |
| 4 | `apps/web/src/components/layout/messages.ts:27` | Ortak — Sidebar footer telif metni | Anaokulu Kayıt Portalı | TUTARSIZ | Satır 21 ile aynı ada bağlan | Bkz. #3. |
| 5 | `apps/web/src/components/layout/messages.ts:23` | Ortak — Topbar kurum şeridi (tüm roller) | T.C. MİLLÎ EĞİTİM BAKANLIĞI | TUTARSIZ, YAZIM | T.C. Millî Eğitim Bakanlığı | Bileşen zaten CSS `uppercase` uyguluyor (`topbar.tsx:157`), kaynağın tamamı büyük olması gereksiz. Ayrıca bu rozet çok kiracılı SaaS'ta TÜM okullarda sabit görünüyor — metin ötesi ürün/yasal karar gerekir (Kapsam dışı bulgu 5). |
| 6 | `apps/web/src/components/layout/nav-items.ts:41` | Ortak — Sidebar menüsü | Şube & Öğretmenler | TUTARSIZ | Sınıf & Öğretmenler | Varış ekranının H1'i "Sınıflar" (`classes/messages.ts:9`); komşu satır "Kura & Sınıf Dağıtımı" ve Genel Durum etiketleri "Sınıf" diyor (G01 Bulgu 6.4/3 ile uyumlu). |
| 7 | `apps/web/src/components/layout/nav-items.ts:97` | Ortak — Sidebar menüsü | Şube Karşılaştırma | TUTARSIZ, BELIRSIZ | (kavram netleştirilmeli — ör. "Kampüs Karşılaştırma") | #6 düzeltilse bile "/branches" farklı bir kavramı (çoklu okul/kampüs) anlatıyor; "Şube & Öğretmenler" ile yan yana iki farklı "Şube" kullanıcıyı yanıltır. |
| 8 | `apps/web/src/components/layout/nav-items.ts:107` | Ortak — Sidebar menüsü | AI Asistan | INGILIZCE, TEKNIK_JARGON | Yapay Zekâ Asistanı | Hedef kullanıcı teknik değil (CLAUDE.md). |
| 9 | `apps/web/src/features/dashboard/messages.ts:8` | Genel Durum (/) | Panel | TUTARSIZ | Genel Durum | Menü etiketi "Genel Durum" (`nav-items.ts:28`), sayfa H1'i "Panel" (G01 Bulgu 6.4/1); hata metni "Panel yüklenemedi" (satır 62) da aynı ada bağlı. |
| 10 | `apps/web/src/components/layout/topbar.tsx:33` | Ortak — Topbar avatar baş harfleri | KY | TUTARSIZ | K | Ad tamamen boşken topbar "KY" üretirken sidebar (`sidebar.tsx:215`) "Kullanıcı" yedeğinin ilk harfi "K"yi gösteriyor — masaüstünde ikisi aynı anda görünür. |

### 1.2 Giriş ve kapı ekranları

| # | Konum (dosya:satır) | Ekran | Mevcut metin | Sorun tipi | Önerilen metin | Not |
|---|---|---|---|---|---|---|
| 11 | `apps/web/src/features/auth/messages.ts:23` | Giriş (/login) | Okul panelinize erişin. | TUTARSIZ | Okul paneline eriş. | Aynı ekranda "Hesabın yok mu?" senli iken bu cümle sizli — tek ekranda hitap karışımı (bkz. sözlük "Hitap dili"). |
| 12 | `apps/web/src/features/auth/messages.ts:46` | Okul Hesabı Aç (/register) | Doğrulama betiği yüklenemedi. İnternet bağlantını kontrol edip sayfayı yenile. | TEKNIK_JARGON | Doğrulama aracı yüklenemedi. İnternet bağlantını kontrol edip sayfayı yenile. | "Betik" (script) yazılımcı terimi. |
| 13 | `apps/web/src/features/auth/messages.ts:81` | Okul Daveti (/invite) | Hesabını oluştur | TUTARSIZ | Hesap Oluştur | Aynı eylem register akışında "Hesap Aç" (satır 32) — iki farklı fiil (bkz. sözlük). |
| 14 | `apps/web/src/routes/route-messages.ts:22` | 404 — Sayfa bulunamadı | Aradığınız sayfa taşınmış, kaldırılmış ya da hiç var olmamış olabilir. | TUTARSIZ | Aradığın sayfa taşınmış, kaldırılmış ya da hiç var olmamış olabilir. | Personel yüzeylerinin baskın hitabı "sen"; tek başına sizli kalmış. |
| 15 | `apps/web/src/routes/yakinda.tsx:17` | Yakında yer tutucusu (/reminders/rules, /branches) | İlkadım'daki tüm modüller sırayla bu panele taşınıyor. Bu modül hazırlanıyor — bu sekme hazır olduğunda gerçek ekranına bağlanacak. | GELISTIRICI_NOTU, BELIRSIZ | Bu bölüm hazırlanıyor. Kısa süre içinde kullanıma açılacak. | "İlkadım'dan taşıma" iç geliştirme sürecine ait bir not; son kullanıcı için anlamsız ve markayla karışabilir. |

### 1.3 Ortak bileşenler ve durum etiketleri

| # | Konum (dosya:satır) | Ekran | Mevcut metin | Sorun tipi | Önerilen metin | Not |
|---|---|---|---|---|---|---|
| 16 | `apps/web/src/components/ui/attendance-toggle.tsx:25` | Ortak — yoklama durum kontrolü (/attendance) | Geç | BELIRSIZ, TUTARSIZ | Geç geldi | Dört seçenekli kontrolde tek başına "Geç" emir gibi okunabilir; "Geldi/Gelmedi" ile paralellik bozuk. Veli tarafı zaten "Geç geldi" diyor (#17). Veritabanı enum'u (`late`) değişmez, yalnız etiket. |
| 17 | `apps/web/src/features/attendance/messages.ts:70` | Yoklama (/attendance) ↔ Veli Portalı devam kartı | Geç | TUTARSIZ | Geç geldi | Aynı yoklama durumu personelde "Geç" (`attendance/messages.ts:70`, `dashboard/messages.ts:17`), velide "Geç geldi" (`parent-portal/messages.ts:61`). Tek etikete bağlanmalı. |
| 18 | `apps/web/src/features/parent-portal/messages.ts:121` | Aidat Kartı (/portal/parent) ↔ Aidat Yönetimi (/fees) | Gecikti (ve satır 120: Bekliyor) | TUTARSIZ | Gecikmiş / Beklemede (veya iki yüzeyi tek kaynağa bağla) | Aynı fatura durumu personel rozetinde "Gecikmiş/Beklemede" (`components/ui/fee-status-badge.tsx:26-27`), veli kartında "Gecikti/Bekliyor". `FEE_STATUS_LABEL` tek kaynak olmalı. |
| 19 | `apps/web/src/features/subscription/messages.ts:30` | Ortak — abonelik durumu doğrulanamadı (guard ekranı) | Yeniden Dene | TUTARSIZ, YAZIM | Tekrar dene | Uygulamanın hemen her yerinde aynı eylem "Tekrar dene"; burada hem farklı sözcük hem Her Kelime Büyük yazım. |

### 1.4 Öğrenci ve sınıf ekranları

| # | Konum (dosya:satır) | Ekran | Mevcut metin | Sorun tipi | Önerilen metin | Not |
|---|---|---|---|---|---|---|
| 20 | `apps/web/src/features/children/messages.ts:31` | Öğrenciler (/children) — tablo sütunu | Foto Rızası | TUTARSIZ | Fotoğraf Rızası | Aynı dosyanın foto bölümü hep tam sözcük kullanıyor (satır 114-116: "Fotoğraf", "Fotoğraf Yükle", "Fotoğrafı Kaldır"). |
| 21 | `apps/web/src/features/children/messages.ts:102` | Öğrenci Detayı (/children/:id) | Portala davet et | TUTARSIZ, YAZIM | Portala Davet Et | Katalogdaki diğer tüm butonlar Baş Harfleri Büyük ("Öğrenci Ekle", "Veli Ekle", "Kaydet"…); bu buton tek başına farklı. |
| 22 | `apps/web/src/features/children/messages.ts:97` | Öğrenci Ekle/Düzenle (/children/new, /children/:id/edit) | Aynı telefonlu veli zaten kayıtlıysa yeniden oluşturulmaz. | PASIF, GEREKSIZ | Girdiğin telefon numarasıyla kayıtlı bir veli zaten varsa, yeni kayıt açmak yerine o veliyi kullanırız. | Edilgen çatı; sistemin ne yapmadığını anlatıyor, ne olacağını söylemiyor. |
| 23 | `apps/web/src/features/children/messages.ts:258` | Ortak — öğrenci işlem hataları (toast) | Aktif aboneliğin yok — iletişime geç. | BELIRSIZ | Aktif bir aboneliğin yok. Devam etmek için okul yöneticinle görüş. | Kiminle iletişime geçileceği belirsiz; kardeş modüller "okulunun aktif bir aboneliği olması gerekiyor" kalıbını kullanıyor. |
| 24 | `apps/web/src/features/children/messages.ts:79` | Öğrenci Ekle/Düzenle — sınıf seçimi | Kapasite dolu — yine de eklenebilir. | TUTARSIZ, PASIF | Kapasite aşıldı — yine de ekleyebilirsin. | Aynı kavram `classes/messages.ts:77`'de "Kapasite aşıldı"; ayrıca edilgen çatı. |
| 25 | `apps/web/src/features/classes/messages.ts:15` | Sınıflar (/classes) | Yeni Sınıf | TUTARSIZ | Sınıf Ekle | Aynı ekranda aynı diyaloğu açan boş-durum butonu "Sınıf Ekle" (satır 13); öğrenci tarafı her yerde "Öğrenci Ekle" ile tutarlı. |
| 26 | `apps/web/src/features/contacts/messages.ts:70` | Öğrenci Detayı — Kişiler bölümü | Acil durumda ulaşılacak veya çocuğu teslim alabilecek kişinin bilgilerini gir. | TUTARSIZ | Acil durumda ulaşılacak veya öğrenciyi teslim alabilecek kişinin bilgilerini gir. | Kullanıcıya görünen baskın terim "öğrenci" (bkz. sözlük); bu form açıklaması "çocuk" diyor. |

### 1.5 Yoklama ve rapor ekranları

| # | Konum (dosya:satır) | Ekran | Mevcut metin | Sorun tipi | Önerilen metin | Not |
|---|---|---|---|---|---|---|
| 27 | `apps/web/src/features/absence/messages.ts:32` | Yoklama — Bekleyen Mazeretler paneli (hata) | Öğrenci şu an bir şubeye atanmadığından mazeret onaylanamıyor; önce şube ataması yapın. | TUTARSIZ | Öğrenci şu an bir sınıfa atanmadığından mazeret onaylanamıyor; önce sınıf ataması yap. | "Şube" aykırı terim + "yapın" hitap kayması. |
| 28 | `apps/web/src/features/attendance/messages.ts:153` | Yoklama (/attendance) — bağlantı hatası | İnternet bağlantısı yok görünüyor. Yoklama kaydedilmedi — bağlantı gelince tekrar deneyin. | TUTARSIZ | … bağlantı gelince tekrar dene. | Aynı sözlükteki diğer metinler senli; bu satır sizli. |
| 29 | `apps/web/src/features/reports/messages.ts:206` | Günlük Rapor Yazma (/reports/new) — bağlantı hatası | İnternet bağlantısı yok görünüyor. Rapor kaydedilmedi — bağlantı gelince tekrar deneyin. | TUTARSIZ | … bağlantı gelince tekrar dene. | #28 ile aynı kalıp. |
| 30 | `apps/web/src/features/development/messages.ts:28` | Gelişim Raporu bileşeni (öğretmen portalı + öğrenci detayı) | Gelişim Raporu (AI) | INGILIZCE, TUTARSIZ | Gelişim Raporu (Yapay Zekâ) | Aynı dosya satır 18'de "yapay zekâ" Türkçe kullanılmış — karışık. |
| 31 | `apps/web/src/features/development/messages.ts:35` | Gelişim Raporu bileşeni | AI ile Oluştur | INGILIZCE, TUTARSIZ | Yapay Zekâ ile Oluştur | |
| 32 | `apps/web/src/features/development/messages.ts:37` | Gelişim Raporu bileşeni | Bugün kalan AI hakkın: ${adet} (sohbet asistanıyla ORTAK günlük kota) | INGILIZCE, YAZIM | Bugün kalan yapay zekâ hakkın: ${adet} (sohbet asistanıyla ortak günlük kota) | "ORTAK" gereksiz tamamı büyük. |
| 33 | `apps/web/src/features/development/messages.ts:98` | Gelişim Raporu bileşeni | AI ile Oluştur Pro pakette. Yükseltmek için bizimle iletişime geç. | INGILIZCE, TUTARSIZ | Yapay Zekâ ile Oluştur Pro pakette. … | |
| 34 | `apps/web/src/features/development/messages.ts:100` | Gelişim Raporu bileşeni | Bugünkü AI hakkın doldu. Yarın tekrar deneyebilirsin. | INGILIZCE, TUTARSIZ | Bugünkü yapay zekâ hakkın doldu. … | Bir alt satır (101) aynı objede "Yapay zekâ" diyor. |

### 1.6 Finans ekranları (muhasebe rolünün ana yüzeyi)

| # | Konum (dosya:satır) | Ekran | Mevcut metin | Sorun tipi | Önerilen metin | Not |
|---|---|---|---|---|---|---|
| 35 | `apps/web/src/features/reminders/messages.ts:59` | Manuel Hatırlatma (/reminders/manual) | Gecikmiş aidat ödemeleri için AI destekli hatırlatma taslağı hazırla, kopyala veya yazdır. | INGILIZCE, TUTARSIZ | … yapay zekâ destekli hatırlatma taslağı hazırla … | `official-letter` aynı kavramı "Yapay Zekâ" diye çevirmiş. |
| 36 | `apps/web/src/features/reminders/messages.ts:94` | Manuel Hatırlatma | AI ile Taslak Üret | INGILIZCE, TUTARSIZ | Yapay Zekâ ile Taslak Üret | |
| 37 | `apps/web/src/features/reminders/messages.ts:96` | Manuel Hatırlatma | Bugün kalan AI hakkın: ${adet} (sohbet asistanıyla ORTAK günlük kota) | INGILIZCE, YAZIM | Bugün kalan yapay zekâ hakkın: ${adet} (sohbet asistanıyla ortak günlük kota) | |
| 38 | `apps/web/src/features/reminders/messages.ts:98` | Manuel Hatırlatma | AI ile üret veya buraya elle yaz… | INGILIZCE, TUTARSIZ | Yapay zekâ ile üret veya buraya elle yaz… | |
| 39 | `apps/web/src/features/reminders/messages.ts:137` | Manuel Hatırlatma | AI ile Taslak Üret Pro pakette. Yükseltmek için bizimle iletişime geç. | INGILIZCE, TUTARSIZ | Yapay Zekâ ile Taslak Üret Pro pakette. … | |
| 40 | `apps/web/src/features/reminders/messages.ts:139` | Manuel Hatırlatma | Bugünkü AI hakkın doldu. Yarın tekrar deneyebilirsin. | INGILIZCE, TUTARSIZ | Bugünkü yapay zekâ hakkın doldu. … | |
| 41 | `apps/web/src/features/official-letter/messages.ts:162` | Resmî Yazı Modalı (/fees içinden) | AI ile Üret | INGILIZCE, TUTARSIZ | Yapay Zekâ ile Üret | Hemen üstteki başlık (satır 160) "Yapay Zekâ ile Açıklama Metni" diyor. |
| 42 | `apps/web/src/features/official-letter/messages.ts:164` | Resmî Yazı Modalı | Bugün kalan AI hakkın: ${adet} (sohbet asistanıyla ORTAK günlük kota) | INGILIZCE, YAZIM | Bugün kalan yapay zekâ hakkın: ${adet} (… ortak günlük kota) | |
| 43 | `apps/web/src/features/official-letter/messages.ts:166` | Resmî Yazı Modalı | AI ile üret veya buraya elle yaz… | INGILIZCE, TUTARSIZ | Yapay zekâ ile üret veya buraya elle yaz… | |
| 44 | `apps/web/src/features/official-letter/messages.ts:242` | Resmî Yazı Modalı | AI ile Üret Pro pakette. Yükseltmek için bizimle iletişime geç. | INGILIZCE, TUTARSIZ | Yapay Zekâ ile Üret Pro pakette. … | |
| 45 | `apps/web/src/features/official-letter/messages.ts:244` | Resmî Yazı Modalı | Bugünkü AI hakkın doldu. Yarın tekrar deneyebilirsin. | INGILIZCE, TUTARSIZ | Bugünkü yapay zekâ hakkın doldu. … | |
| 46 | `apps/web/src/features/finance/messages.ts:63` | Gelir-Gider Analizi (/finance/analytics) — istatistik kartı | TOPLAM TAHSİLAT (GELİR) | YAZIM | Toplam tahsilat (gelir) | `stat.tsx` etiketi CSS ile büyütmüyor — ekranda harfiyen tamamı büyük görünüyor. |
| 47 | `apps/web/src/features/finance/messages.ts:64` | Gelir-Gider Analizi | TOPLAM OKUL GİDERLERİ | YAZIM | Toplam okul giderleri | |
| 48 | `apps/web/src/features/finance/messages.ts:65` | Gelir-Gider Analizi | NET NAKİT AKIŞI (BAKİYE) | YAZIM | Net nakit akışı (bakiye) | |
| 49 | `apps/web/src/features/finance/messages.ts:69` | Gelir-Gider Analizi | TAHSİLAT BAŞARI ORANI | YAZIM | Tahsilat başarı oranı | |
| 50 | `apps/web/src/features/official-letter/messages.ts:199` | Resmî Yazı — Öğrenci Kayıt Formu | Kayıt Şubesi: | TUTARSIZ | Kayıt Sınıfı: | Belgeler dışında uygulama "Sınıf" diyor. |
| 51 | `apps/web/src/features/official-letter/messages.ts:202` | Resmî Yazı — Öğrenci Kayıt Formu | Şubeye atanmadı | TUTARSIZ | Sınıfa atanmadı | |
| 52 | `apps/web/src/features/official-letter/messages.ts:209` | Resmî Yazı — Sağlık Bilgi Formu | Kayıt Şubesi: | TUTARSIZ | Kayıt Sınıfı: | |
| 53 | `apps/web/src/features/official-letter/messages.ts:225` | Resmî Yazı — Aidat Makbuzu | Kayıt Şubesi / Sınıfı: | TUTARSIZ | Kayıt Sınıfı: | İki terim yan yana. |

### 1.7 Kura, evrak ve sağlık ekranları

| # | Konum (dosya:satır) | Ekran | Mevcut metin | Sorun tipi | Önerilen metin | Not |
|---|---|---|---|---|---|---|
| 54 | `apps/web/src/features/lottery/messages.ts:277` | Kura Doğrulama (/dogrula — herkese açık) | Bu kura, sonucun sonradan değiştirilemeyeceğini kanıtlayan bir "taahhüt-aç" (commit-reveal) yöntemiyle çekildi: … SHA-256 tabanlı bir rastgelelik akışıyla beslenen Fisher–Yates karıştırma algoritmasıyla üretilir … | TEKNIK_JARGON, INGILIZCE | Bu kura, sonucun sonradan değiştirilemeyeceğini garanti eden bir yöntemle çekildi: önce başvuru listesi kilitlenir ve gizli bir sayının özeti kayda geçirilir; ardından bu sayı açıklanır ve sıralama hesaplanır. Aynı sayı ve aynı listeyle sıralama her zaman birebir aynı çıkar; okul dahil hiç kimse çekilişten sonra sonucu değiştiremez. | Velilere açık güven sayfasında kriptografi jargonu (commit-reveal, SHA-256, Fisher–Yates) açıklamasız. Teknik ayrıntı istenirse "ayrıntılı teknik açıklama" bölümüne ayrılabilir. |
| 55 | `apps/web/src/features/lottery/messages.ts:271` | Kura Doğrulama | Aşağıdaki tohum (seed) ve tohum özeti (seed hash), tarayıcında BAĞIMSIZ olarak yeniden hesaplanır — sunucuya hiçbir veri gönderilmez. | TEKNIK_JARGON, INGILIZCE, YAZIM | Aşağıdaki tohum ve tohum özeti, tarayıcında bağımsız olarak yeniden hesaplanır — sunucuya hiçbir veri gönderilmez. | İngilizce parantezler + gereksiz tamamı büyük vurgu. |
| 56 | `apps/web/src/features/lottery/messages.ts:189` | Kura Çekimi (/lottery/draw) | Tohum Özeti (seed hash) | INGILIZCE, TEKNIK_JARGON | Tohum Özeti | |
| 57 | `apps/web/src/features/lottery/messages.ts:190` | Kura Çekimi | Tohum (seed) | INGILIZCE, TEKNIK_JARGON | Tohum | |
| 58 | `apps/web/src/features/lottery/messages.ts:191` | Kura Çekimi | Sonuç Özeti (result hash) | INGILIZCE, TEKNIK_JARGON | Sonuç Özeti | |
| 59 | `apps/web/src/features/lottery/messages.ts:266` | Kura Doğrulama | Havuz Özeti (payload hash) | INGILIZCE, TEKNIK_JARGON | Havuz Özeti | |
| 60 | `apps/web/src/features/lottery/messages.ts:272` | Kura Doğrulama | Tohum bütünlüğü: DOĞRULANDI ✅ | YAZIM | Tohum bütünlüğü doğrulandı ✅ | |
| 61 | `apps/web/src/features/lottery/messages.ts:273` | Kura Doğrulama | Tohum bütünlüğü: UYUŞMUYOR | YAZIM | Tohum bütünlüğü uyuşmuyor | |
| 62 | `apps/web/src/features/lottery/messages.ts:187` | Kura Çekimi — sayaç etiketi | Listede Bekleyen | BELIRSIZ | Sırada Kalan | "Yedek" kavramıyla karışabilir. |
| 63 | `apps/web/src/features/health/messages.ts:108` | Sağlık & Özel Durum (/health) — filtre etiketi | Şube | TUTARSIZ | Sınıf | Aynı ekranın tablo sütunu "Sınıf / Şube" (satır 127). |
| 64 | `apps/web/src/features/health/messages.ts:127` | Sağlık & Özel Durum — tablo sütunu | Sınıf / Şube | TUTARSIZ | Sınıf | |

### 1.8 Personel ve servis ekranları

| # | Konum (dosya:satır) | Ekran | Mevcut metin | Sorun tipi | Önerilen metin | Not |
|---|---|---|---|---|---|---|
| 65 | `apps/web/src/features/leave/messages.ts:84` | İzin Yönetimi (/leave) — boş durum | Org'da aktif personel kaydı yok — önce Personel & Vardiya ekranından personel ekle. | TEKNIK_JARGON | Okulda aktif personel kaydı yok — önce Personel & Vardiya ekranından personel ekle. | "Org" İngilizce kısaltma. |
| 66 | `apps/web/src/features/transport/messages.ts:59` | Servis & Taşıma (/transport) — bilgi notu | Org'da aktif "Servis" rolünde personel yok — şoför alanı boş kalacak. Personel & Vardiya ekranından ekleyebilirsin. | TEKNIK_JARGON | Okulda aktif "Servis" rolünde personel yok — … | |
| 67 | `apps/web/src/features/staff/messages.ts:166` | Hesaplar & Davetler (/settings/members) — hata | Aktif abonelik yok. Abonelik durumunu kontrol edin. | TUTARSIZ | Bu özellik için okulunun aktif bir aboneliği olması gerekiyor. | Kardeş modüller (staff-members, leave, transport) ortak kalıbı kullanıyor; burada hem metin hem hitap farklı. |
| 68 | `apps/web/src/features/staff/messages.ts:157` | Hesaplar & Davetler — hata | Okulun son kurucusu düşürülemez. | BELIRSIZ | Okulun son kurucusunun rolü değiştirilemez. | "Düşürülemez" bağlamsız anlaşılmıyor. |
| 69 | `apps/web/src/features/leave/messages.ts:113` | İzin Yönetimi — reddet diyaloğu | İptal | TUTARSIZ | Vazgeç | Eşdeğer diyaloglar (staff, fees) "Vazgeç" kullanıyor (bkz. sözlük). |
| 70 | `apps/web/src/features/leave/messages.ts:92` | İzin Yönetimi — boş durum | İzin kaydı yok. | BELIRSIZ | İzin kaydı yok. Yukarıdaki formdan ilk izin talebini oluşturabilirsin. | Boş durum eyleme davet etmiyor (kart kuralı). |
| 71 | `apps/web/src/features/transport/messages.ts:65` | Servis & Taşıma — boş durum | Henüz güzergah tanımlanmadı. | BELIRSIZ | Henüz güzergah tanımlanmadı. Yukarıdaki formdan ilk güzergahı ekleyebilirsin. | Boş durum eyleme davet etmiyor. |
| 72 | `apps/web/src/features/staff/messages.ts:138` | Hesaplar & Davetler — yetkisiz başlığı | Bu sayfayı görme yetkin yok | TUTARSIZ | Bu sayfayı görüntüleme yetkin yok | Diğer ekranların yetkisiz başlıkları "görüntüleme" diyor; aynı objenin açıklaması da "görüntüleyebilir". |

### 1.9 İletişim ve takvim ekranları

| # | Konum (dosya:satır) | Ekran | Mevcut metin | Sorun tipi | Önerilen metin | Not |
|---|---|---|---|---|---|---|
| 73 | `apps/web/src/routes/messages/index.tsx:158` | Mesaj Merkezi (/messages) | (metin değil ham veri) çocuk adı bulunamazsa konuşma başlığında ham kayıt kimliği (UUID) gösteriliyor | SIZINTI | Yedek metin: Bilinmeyen konuşma | Kod: `cocukAdiByThreadId.get(mesaj.threadId) ?? mesaj.threadId` — ikinci dal teknik kimliği ekrana basar. |
| 74 | `apps/web/src/features/messages/messages.ts:79` | Ortak — mesajlaşma hata sözlüğü | Şube ataması yapılınca mesajlaşma açılır. | TUTARSIZ, PASIF | Öğrenci bir sınıfa atandığında mesajlaşma açılacak. | "Şube" aykırı terim + edilgen kuruluş. |
| 75 | `apps/web/src/features/calendar/messages.ts:89` | Eğitim Takvimi (/calendar) — hata | Aktif aboneliğin yok — iletişime geç. | TUTARSIZ, BELIRSIZ | Bu özellik için okulunun aktif bir aboneliği olması gerekiyor. | Ortak kalıptan sapma; muhatap belirsiz. |
| 76 | `apps/web/src/features/media/messages.ts:37` | Ortak — Medya/Galeri hata sözlüğü | Aktif aboneliğin yok — iletişime geç. | TUTARSIZ, BELIRSIZ | Bu özellik için okulunun aktif bir aboneliği olması gerekiyor. | #75 ile aynı. |
| 77 | `apps/web/src/features/calendar/messages.ts:90` | Eğitim Takvimi — bağlantı hatası | İnternet bağlantısı yok görünüyor. Lütfen tekrar deneyin. | TUTARSIZ | İnternet bağlantısı yok görünüyor. Etkinlik kaydedilmedi — bağlantı gelince tekrar dene. | Kardeş modüller işlemin kaydedilmediğini de söylüyor; ayrıca hitap kayması. |
| 78 | `apps/web/src/features/media/messages.ts:43` | Ortak — Medya/Galeri — bağlantı hatası | İnternet bağlantısı yok görünüyor. Lütfen tekrar deneyin. | TUTARSIZ | İnternet bağlantısı yok görünüyor. Yükleme tamamlanmadı — bağlantı gelince tekrar dene. | #77 ile aynı kalıp. |
| 79 | `apps/web/src/features/media/messages.ts:38` | Ortak — Medya/Galeri — hata | Bu öğrenci için fotoğraf rızası verilmemiş | YAZIM | Bu öğrenci için fotoğraf rızası verilmemiş. | Sözlükteki diğer hata metinlerinin aksine nokta eksik. |
| 80 | `apps/web/src/features/media/messages.ts:39` | Ortak — Medya/Galeri — hata | KVKK beyanını işaretleyin | YAZIM, TUTARSIZ | KVKK beyanını işaretle. | Nokta eksik + sizli çekim (sözlük senli). |

### 1.10 Öğretmen Portalı

| # | Konum (dosya:satır) | Ekran | Mevcut metin | Sorun tipi | Önerilen metin | Not |
|---|---|---|---|---|---|---|
| 81 | `apps/web/src/features/teacher-portal/messages.ts:31` | Öğretmen Portalı — sekme çubuğu | GÜNLÜK YOKLAMA | YAZIM, TUTARSIZ | Günlük Yoklama | Diğer 5 sekme normal yazımda; dosya başındaki yorum "literal içerik kasıtlı korunuyor" diyor (İlkadım klon sadakati) — bilinçli olabilir, ürün kararı gerekir. |
| 82 | `apps/web/src/features/teacher-portal/messages.ts:36` | Öğretmen Portalı — sekme çubuğu | Gelişim Raporu (AI) | INGILIZCE | Gelişim Raporu (Yapay Zekâ) | |
| 83 | `apps/web/src/features/teacher-portal/messages.ts:51` | Öğretmen Portalı — taşınmamış modül yer tutucusu | Bu modül sırayla portala taşınıyor — hazır olduğunda bu sekmeye bağlanacak. | GELISTIRICI_NOTU, BELIRSIZ | Bu bölüm yakında kullanıma açılacak. | İç geliştirme süreci anlatımı. |
| 84 | `apps/web/src/features/teacher-portal/messages.ts:79` | Öğretmen Portalı — Mesajlar (yönetici salt-okunur notu) | Mesaj gönderimi öğretmenlere özeldir — okul akışını buradan izleyebilirsin. | BELIRSIZ | Mesaj gönderme yalnızca öğretmenlere açıktır — okuldaki mesajlaşmaları buradan takip edebilirsin. | "Okul akışı" neyin izlendiğini söylemiyor. |
| 85 | `apps/web/src/features/teacher-portal/messages.ts:57` | Öğretmen Portalı — Mesajlar boş durumu | Henüz konuşma yok. | BELIRSIZ | Henüz konuşma yok. Bir veli sana mesaj gönderdiğinde burada görünecek. | Boş durum bağlam vermiyor. |
| 86 | `apps/web/src/features/teacher-portal/messages.ts:125` | Öğretmen Portalı — Galeri, KVKK beyanı | Görseldeki diğer çocukların yüzleri maskelendi / görünmüyor (KVKK) | TUTARSIZ | Görseldeki diğer öğrencilerin yüzleri maskelendi ya da görünmüyor (KVKK) | Aynı formun hedef seçimi "öğrenci" diyor. |
| 87 | `apps/web/src/features/teacher-portal/messages.ts:127` | Öğretmen Portalı — Galeri, başarı toast'u | Paylaşım yayınlandı. | TUTARSIZ | Paylaşıldı. | Buton "Paylaş" (satır 126) → bildirim aynı kökten olmalı (kart kuralı: Yayınla→Yayınlandı örüntüsü). |
| 88 | `apps/web/src/features/teacher-portal/messages.ts:135` | Öğretmen Portalı — Galeri, silme onayı | Bu paylaşımı silmek istediğinize emin misiniz? | TUTARSIZ | Bu paylaşımı silmek istediğine emin misin? | Ekranın geri kalanı senli; onay diyaloğu sizliye geçiyor. |

### 1.11 Veli Portalı

Veli portalının baskın hitabı "siz"dir; hata sözlüğündeki senli metinler bu yüzeyde aykırıdır
(personel yüzeylerinde tersi geçerli — bkz. sözlük "Hitap dili").

| # | Konum (dosya:satır) | Ekran | Mevcut metin | Sorun tipi | Önerilen metin | Not |
|---|---|---|---|---|---|---|
| 89 | `apps/web/src/features/parent-portal/messages.ts:142` | Verilerim (KVKK) Kartı | KVKK/GDPR kapsamında erişim, taşınabilirlik, düzeltme ve silme haklarınız vardır. … | TEKNIK_JARGON, INGILIZCE | KVKK kapsamında verilerinize erişme, verilerinizi aktarma, düzeltme ve silme haklarınız vardır. Silme talebi, yasal olarak saklanması zorunlu mali kayıtları (makbuzlar) kapsamaz. | "GDPR" ve "taşınabilirlik" veli kitlesi için açıklamasız jargon. |
| 90 | `apps/web/src/features/parent-portal/messages.ts:301` | Acil Kişiler Kartı | Çocuğunuzu teslim alabilecek veya acil durumda ulaşılacak kişiler. | TUTARSIZ | Öğrencinizi teslim alabilecek veya acil durumda ulaşılacak kişiler. | Portalın geri kalanı "öğrenci" diyor. |
| 91 | `apps/web/src/features/parent-portal/messages.ts:406` | Verilerim (KVKK) Kartı — hata sözlüğü | Bu işlem için yetkin yok. | TUTARSIZ | Bu işlem için yetkiniz yok. | Veli yüzeyinde senli hitap aykırı. |
| 92 | `apps/web/src/features/parent-portal/messages.ts:407` | Verilerim (KVKK) Kartı — hata sözlüğü | Girdiğin bilgileri kontrol et. | TUTARSIZ | Girdiğiniz bilgileri kontrol edin. | |
| 93 | `apps/web/src/features/parent-portal/messages.ts:416` | Verilerim (KVKK) Kartı — genel hata | Bir şeyler ters gitti. Lütfen tekrar dene. | TUTARSIZ | Bir şeyler ters gitti. Lütfen tekrar deneyin. | |
| 94 | `apps/web/src/features/parent-portal/messages.ts:176` | Verilerim (KVKK) Kartı — indirme hatası | Veri paketi indirilemedi. Lütfen tekrar dene. | TUTARSIZ | Veri paketi indirilemedi. Lütfen tekrar deneyin. | |
| 95 | `apps/web/src/features/parent-portal/messages.ts:188` | Verilerim (KVKK) Kartı | Bekleyen talebiniz işlendikten sonra yeni talep açabilirsiniz | YAZIM | Bekleyen talebiniz işlendikten sonra yeni talep açabilirsiniz. | Nokta eksik. |
| 96 | `apps/web/src/features/parent-portal/messages.ts:184` | Verilerim (KVKK) Kartı — form etiketi | Not (opsiyonel) | INGILIZCE | Not (isteğe bağlı) | |

### 1.12 Ayarlar ve platform yönetimi

| # | Konum (dosya:satır) | Ekran | Mevcut metin | Sorun tipi | Önerilen metin | Not |
|---|---|---|---|---|---|---|
| 97 | `apps/web/src/features/privacy/messages.ts:86` | KVKK & Onaylar (/settings/privacy) | … bu ekrandan yapılamaz (bu işlev v1.1'de eklenecek). Bunun yerine okulun KVKK başvuru sürecini kullan — başvuru formu ve süreç adımları için repodaki legal/kvkk-basvuru.md dosyasına bak. | SIZINTI, TEKNIK_JARGON, TUTARSIZ | Bir veli ya da personel verisi için dışa aktarma veya silme talebi bu ekrandan şu an yapılamıyor. Okulunun KVKK başvuru sürecini izle; başvuru formu ve adımlar için okul yönetimine danış. | "repodaki … dosyasına bak" kod deposu yolu; "v1.1" sürüm jargonu; "çalışan" yerine uygulama terimi "personel". |
| 98 | `apps/web/src/features/platform-admin/messages.ts:116` | Platform admin — Okullar (/admin/organizations) | İnternet bağlantısı yok görünüyor. Lütfen tekrar deneyin. | TUTARSIZ | İnternet bağlantısı yok görünüyor. Lütfen tekrar dene. | Aynı dosyanın diğer metinleri senli. |
| 99 | `apps/web/src/features/platform-admin/messages.ts:11` | Platform admin — üst çubuk başlığı | Platform Admin | INGILIZCE | Platform Yönetimi | Tek İngilizce kalan başlık (yalnız platform yöneticisi görür). |

### 1.13 Ortak paket (packages/shared)

| # | Konum (dosya:satır) | Ekran | Mevcut metin | Sorun tipi | Önerilen metin | Not |
|---|---|---|---|---|---|---|
| 100 | `packages/shared/src/lottery.ts:190` | Kura — Başvuru Formu | Geçerli bir e-posta girin | TUTARSIZ | Geçerli bir e-posta adresi girin | Ortak şema (`auth.ts:11`) "e-posta adresi" diyor. |
| 101 | `packages/shared/src/announcement-templates.ts:121` | Duyurular — hazır şablon içeriği | … en geç saat [Saat]'te giriş yapılması rica olunur. | YAZIM | … en geç saat [Saat]'te giriş yapılması rica olunur. (kıvrık kesme: ') | Düz kesme (') kullanılmış; dosyanın diğer şablonları kıvrık kesme (') kullanıyor (satır 31, 46, 119). |

---

## §2 · Tutarsız terim sözlüğü

Aynı kavramın uygulamada birden çok adla geçtiği yerler ve önerilen tek standart:

| Kavram | Kullanılan adlar (temsilci konumlar) | Önerilen tek ad |
|---|---|---|
| Sınıf | **Sınıf** (baskın: `classes/messages.ts:9`, `nav-items.ts:40`, `dashboard/messages.ts:25`) · **Şube** (`nav-items.ts:41`, `absence/messages.ts:32`, `health/messages.ts:108`, `official-letter/messages.ts:199-225`, `messages/messages.ts:79`) · **Sınıf / Şube** (`health/messages.ts:127`) | **Sınıf** — "şube" yalnız /branches'ın kampüs kavramına, o da yeniden adlandırılarak (bkz. #7) |
| Öğrenci | **Öğrenci** (baskın: `children/messages.ts` geneli, `dashboard/messages.ts:24`, `media/messages.ts:38`) · **çocuk** (`contacts/messages.ts:70`, `teacher-portal/messages.ts:125`, `parent-portal/messages.ts:301`) · **Aday** (kura ekranları — bilinçli ve doğru: henüz kayıt değil) | **Öğrenci** (kura tarafında "Aday" korunur) |
| Aidat / fatura / tahsilat | Menü **"Aidat Yönetimi"** (`nav-items.ts:59`) ↔ sayfa H1 **"Faturalar"** (`fees/messages.ts:80`, G01 Bulgu 6.4/6) · dashboard "Geciken Fatura"/"Bu Ay Tahsilat" (`dashboard/messages.ts:76,78`) · veli "Aidat Ödeme Takvimi" + "Henüz fatura oluşturulmadı" (`parent-portal/messages.ts:106,108`) | Rol ayrımı: ekran/kavram adı **aidat**, belge **fatura**, para alma işlemi **tahsilat**; menü ↔ H1 "Aidat Yönetimi" olarak hizalanır |
| Fatura durum etiketleri | **Beklemede / Gecikmiş / Kısmi** (`components/ui/fee-status-badge.tsx:24-30` — dosya yorumu kendini "tek kaynak" ilan ediyor) ↔ **Bekliyor / Gecikti** (`parent-portal/messages.ts:118-122` yerel kopya) | `FEE_STATUS_LABEL` tek kaynak; veli kartı da oradan okur |
| Yoklama "late" etiketi | **Geç** (`attendance/messages.ts:70`, `dashboard/messages.ts:17`, `ui/attendance-toggle.tsx:25`) ↔ **Geç geldi** (`parent-portal/messages.ts:61`) | **Geç geldi** |
| Diyalogdan vazgeçme butonu | **Vazgeç** (`children/messages.ts:169`, `staff/messages.ts:41,59`, `fees/messages.ts:167`) · **İptal** (`ui/confirm-dialog.tsx:53` varsayılanı, `leave/messages.ts:113`, `bekleyen-mazeretler.tsx:225`, `privacy.tsx:480`) · **Kapat** (`documents/messages.ts:153`) | **Vazgeç** (diyalogdan çıkış); **İptal Et** yalnız bir kaydı iptal eden onay eylemi (`fees/messages.ts:166`); **İptal** yalnız durum rozeti |
| Silme ailesi | **Sil** · **Kaldır** · **Arşivle** (`staff-members/messages.ts:98`) · **Çıkar** (`transport/messages.ts:93`) · açıklamada "arşivlenir" (`children/messages.ts:167`, `announcements/messages.ts:58`) | Anlama göre: kalıcı silme **Sil** · bağlantıyı koparma **Kaldır** · pasifleştirme (geri alınabilir) **Arşivle** — buton, yaptığı işi söylemeli (öğrenci "Sil" butonu aslında arşivliyor → "Arşivle") |
| Hesap oluşturma eylemi | **Hesap Aç** (`auth/messages.ts:32`) · **Hesabını oluştur** (`auth/messages.ts:81`) | **Hesap Oluştur** |
| Panele dönüş | **Panele Git** (`onboarding/messages.ts:57`) · **Panele Dön** (`route-messages.ts:23`) · ekran adı **Genel Durum** ↔ H1 **Panel** | Ekran adı **Genel Durum**; butonlar "Genel Durum'a dön" (`yakinda.tsx:18` zaten böyle) |
| Yeniden deneme | **Tekrar dene** (yaygın) · **Yeniden Dene** (`subscription/messages.ts:30`) · **tekrar deneyin** (çeşitli) | **Tekrar dene** (çekim, yüzeyin hitap diline uyar) |
| Yapay zekâ | **AI** (`nav-items.ts:107`, `development/messages.ts:35+`, `reminders/messages.ts:94+`, `official-letter/messages.ts:162+`, `teacher-portal/messages.ts:36`) · **yapay zekâ** (`development/messages.ts:18`, `official-letter/messages.ts:160`) | **Yapay zekâ** |
| Okul | **okul** (baskın) · **Org** (`leave/messages.ts:84`, `transport/messages.ts:59`) | **okul** |
| Personel | **Personel** (baskın) · **Üye** (`staff/messages.ts:17`) · **çalışan** (`privacy/messages.ts:86`) · **Hesap** (`staff/messages.ts:11` — giriş hesabı kavramı, G01 6.7b'ye göre bilinçli ayrım) | Operasyonel kişi **Personel**; giriş hesabı **Hesap**; "Üye" ve "çalışan" kullanılmaz |
| E-posta doğrulama mesajı | **Geçerli bir e-posta adresi girin** (`shared/auth.ts:11`) · **Geçerli bir e-posta girin** (`shared/lottery.ts:190`) | **Geçerli bir e-posta adresi girin** |
| Hitap dili (sen/siz) | Personel yüzeyleri baskın **sen**; veli portalı baskın **siz**; karışık ekranlar: `/login` (#11), 404 (#14), öğretmen portalı silme onayı (#88), veli hata sözlüğü (#91-94), platform-admin (#98), yoklama/rapor bağlantı hataları (#28-29) | Ürün kararı gerekli — öneri: **personel yüzeyleri "sen", veli yüzeyi ve veliye giden belgeler "siz"**; her ekran kendi içinde tek hitap |
| Ürün adı | **Anaokulu Yönetimi** (`lib/brand.ts:2`) · **Anaokulu Yönetim Platformu** (`index.html:9`) · **Kayıt & Kura Sistemi** (`layout/messages.ts:21`) · **Anaokulu Kayıt Portalı** (`layout/messages.ts:27`) | **İlk Adım Portal** (alt başlık: Okul Yönetim Sistemi) — CLAUDE.md sabitine uyum |

---

## §3 · Koda gömülü metinler (i18n kataloğuna taşınması gerekenler)

Toplam 251 gömülü metin bulundu. Katalog dışında kalan her kullanıcı metni CLAUDE.md kuralının
("hardcoded string yasak") ihlalidir; aşağıda öncelik sırasına göre gruplandı.

### 3.1 Uygulama içi (apps/web) — taşınması gerekenler

**Kimlik doğrulama form etiketleri** (ekran gövdesi katalogdan geliyor, yalnız form etiketleri gömülü):

- `apps/web/src/routes/auth/login.tsx` — :36 «E-posta», :48 «Şifre»
- `apps/web/src/routes/auth/register.tsx` — :71 «Ad Soyad», :83 «E-posta», :98 «Şifre», :99 «Şifre en az ${PASSWORD_MIN} karakter olmalı»
- `apps/web/src/routes/auth/forgot-password.tsx` — :54 «E-posta»
- `apps/web/src/routes/auth/reset-password.tsx` — :68 «Yeni Şifre», :80 «Şifre (Tekrar)»
- `apps/web/src/routes/auth/invite.tsx` — :203 «Ad Soyad», :214 «Şifre»

**Kabuk ve gezinme:**

- `apps/web/src/components/layout/nav-items.ts` — :28-109 arası **33 menü etiketi** («Genel Durum», «Öğretmen Portalı», «Veli Portalı & Durum», 6 kategori başlığı, 24 öğe etiketi). Merkezî tek dosya ama `LAYOUT_METIN` kataloğunun dışında.
- `apps/web/src/components/layout/sidebar.tsx` — :276 «Ana menü» (aria; `LAYOUT_METIN.menu.anaMenu` tanımlı ama kullanılmıyor — Kapsam dışı bulgu 2)
- `apps/web/src/components/layout/topbar.tsx` — :114 «Menüyü aç» (aria; katalogda karşılığı var, kullanılmamış), :120 «Ana menü» (görünür SheetTitle)
- `apps/web/src/components/layout/sidebar-badge.tsx` — :16 «99+»
- `apps/web/src/routes/router.tsx` — :248 «Otomatik Hatırlatma Kuralları», :266 «Şube Karşılaştırma» (YakindaPage prop'ları)
- `apps/web/src/routes/yakinda.tsx` — :17-18 `YAKINDA_METIN` sabiti (yer tutucu gövdesi + «Genel Durum'a dön»)
- `apps/web/src/routes/guards.tsx` — :17 «Yükleniyor» (aria)
- `apps/web/index.html` — :9 «Anaokulu Yönetim Platformu» (statik `<title>`)
- `apps/web/src/lib/brand.ts` — :2 «Anaokulu Yönetimi» (`URUN_ADI` — merkezî ama katalog dışı; ayrıca bkz. bulgu #2)

**Ortak UI kitaplığı** (35 adet — çoğu erişilebilirlik etiketi ya da varsayılan metin; bileşenler
katalog import edemediği için prop-varsayılanı olarak taşınması tasarım kararı gerektirir):

- `attendance-toggle.tsx` — :23-26 «Geldi», «Gelmedi», «Geç», «İzinli»
- `fee-status-badge.tsx` — :25-29 «Ödendi», «Gecikmiş», «Beklemede», «Kısmi», «İptal»
- `role-badge.tsx` — :19-23 «Kurucu», «Yönetici», «Öğretmen», «Veli», «Muhasebe»
- `mood-picker.tsx` — :17-20 «Mutlu», «Normal», «Üzgün», «Hasta» (aria), :30 «Duygu durumu» (aria)
- `consent-badge.tsx` — :20-22 «Rıza var», «Geri çekildi», «Rıza yok»
- `data-table.tsx` — :71 «İşlemler» (sr-only), :102 «Ara», :183 «Aramanızla eşleşen sonuç bulunamadı.»
- `pagination.tsx` — :59 «Sayfalama», :64 «Önceki sayfa», :95 «Sonraki sayfa» (aria)
- `confirm-dialog.tsx` — :53 «İptal» · `dialog.tsx` — :45 «Kapat» (aria) · `sheet.tsx` — :51 «Kapat» (aria)
- `label.tsx` — :24 «(zorunlu)» (sr-only) · `button.tsx` — :55 «Yükleniyor» (sr-only)
- `date-picker.tsx` — :84 «Tarih seç» · `lottery-ticket.tsx` — :38 «Sıra»

**Ekran içi tekil kaçaklar:**

- `apps/web/src/features/attendance/components/bekleyen-mazeretler.tsx` — :225 «İptal» (diyaloğun diğer tüm metinleri katalogdan geliyor)
- `apps/web/src/features/reports/components/report-photos.tsx` — :85 «?» · `apps/web/src/routes/reports/view.tsx` — :184 «?» (avatar yedek metni)
- `apps/web/src/features/official-letter/components/belge-govde.tsx` — :150 «KVKK Aydınlatma Notu:», :190 «— Birincil»
- `apps/web/src/routes/settings/members.tsx` — :50-53 yerel `ROL_ETIKET` («Kurucu», «Yönetici», «Öğretmen», «Muhasebe») — `role-badge.tsx:19-23` ile **mükerrer tanım** (Kapsam dışı bulgu 3)
- `apps/web/src/routes/settings/privacy.tsx` — :480 «İptal»
- `apps/web/src/features/parent-portal/components/` — `kunye-karti.tsx:78` «yaş», `gelisim-karti.tsx:65` «·» (yazdırma penceresi), ayırıcı «:» kalıpları (`kvkk-karti.tsx:266`, `kisiler-karti.tsx:206`, `mazeret-karti.tsx:278`)

### 3.2 Sınırda — kullanıcıya normal akışta ulaşmayanlar (taşıma önceliği düşük)

- `apps/web/src/lib/supabase.ts` — :9, :12 ortam değişkeni hataları (`.env` yolu içerir; bir hata sınırı ekrana yansıtırsa SIZINTI olur)
- `apps/web/src/hooks/use-organization.tsx:110`, `use-session.tsx:40` — React invariant hataları (yalnız yanlış bileşen ağacında tetiklenir)
- `apps/web/src/features/documents/components/tebligat-modal.tsx:66` — «1 veli — …» öneki `communication_logs.target_summary`'ye yazılıyor; bugün ekranda gösterilmiyor, ileride gösterilirse görünür olur
- `apps/web/src/components/layout/sidebar.tsx:335` — «Showcase (dev)» (yalnız DEV derlemesi)
- `packages/shared/src/lottery-shuffle.ts:23,29` — İngilizce `throw` metinleri (`hexToBytes: …`); `/dogrula` çağıranında Türkçeye çevriliyor (`features/lottery/verify-api.ts:65`), ham hali kullanıcıya ulaşmıyor

### 3.3 packages/shared — Zod doğrulama mesajları (~120 adet)

Form hatası olarak ekranda birebir görünürler. Merkezî dosyalarda toplulaşmış durumdalar (fiilen
birer katalog); yine de `messages.ts` düzeninin dışındalar. Toplu taşıma kararı mimariyle birlikte
verilmeli (şemalar Edge Function'larda da kullanılıyor — çeviri katmanı eklenirse iki taraf ayrışır):

- `auth.ts` — :11, :13, :15, :19, :30 (e-posta/şifre/ad-soyad/eşleşme)
- `onboarding.ts` — :5, :6, :12, :14, :18 · `settings.ts` — :8 · `classes.ts` — :7, :9, :10
- `absence.ts` — :34, :58, :62, :76, :87, :98 · `attendance.ts` — :13, :14, :17, :33, :38, :53
- `children.ts` — :32, :37, :46, :50, :52, :60, :61, :77, :79, :87 · `contacts.ts` — :17, :18, :22, :23, :27
- `announcements.ts` — :10, :11, :12, :25 · `announcement-templates.ts` — :150-153 (şablon kaydetme)
- `communication.ts` — :66, :67, :71, :72, :76, :77, :78 · `documents.ts` — :58
- `development.ts` — :16, :25, :38 · `health.ts` — :83, :90, :95 · `medication.ts` — :14, :15, :19
- `fees.ts` — :27, :28, :31, :32, :33, :70, :75, :86, :128, :132 · `finance.ts` — :49, :50, :53, :54, :55, :56
- `leave.ts` — :37, :66, :67, :73, :88 · `staff-members.ts` — :75, :92, :93, :94, :98 · `staff.ts` — :13
- `lottery.ts` — :54, :58, :62, :66, :80, :86, :92, :97, :98, :99, :101, :103, :104, :141, :146, :150, :163, :169, :173, :176, :180, :185, :194
- `reports.ts` — :29, :33, :40, :44, :55, :62, :68, :77, :89, :113, :127 · `transport.ts` — :34, :35, :39, :42, :46, :49
- `messages.ts` — :23, :24 · `meb-calendar.ts` — :144, :148, :149

### 3.4 Statik içerik (veri niteliğinde — taşıma kararı ayrı)

- `packages/shared/src/announcement-templates.ts` — :26-140 `HAZIR_SABLONLAR`: 8 hazır duyuru şablonu (kategori/başlık/uzun gövde)
- `packages/shared/src/meb-calendar.ts` — :48-133 `MEB_TAKVIMI_2026_2027`: 14 kayıtlık resmî takvim başlıkları

Bunlar arayüz metni değil içerik verisidir; i18n anahtarına bölmek yerine "içerik kataloğu" olarak
kalmaları savunulabilir — karar, çok dillilik hedefiyle birlikte verilmelidir.

---

## §4 · Kapsam dışı bulgular

Görev kartı gereği hiçbir dosya değiştirilmedi; tarama sırasında fark edilen, metin envanteri
kapsamına girmeyen gözlemler:

1. **G01 raporu §3 güncelliğini yitirdi** — "muhasebe rolü kodda yok" tespiti, sonradan eklenen
   `accounting` rolüyle (`packages/shared/src/roles.ts:3`) geçersizleşti; G01'e güncelleme notu düşülebilir.
2. **Ölü katalog anahtarı** — `LAYOUT_METIN.menu.anaMenu` tanımlı ama hiçbir yerde kullanılmıyor;
   `sidebar.tsx:276` ve `topbar.tsx:120` aynı metni literal yazıyor.
3. **Mükerrer rol etiketi tanımı** — `routes/settings/members.tsx:49-54` yerel `ROL_ETIKET` nesnesi,
   `components/ui/role-badge.tsx:17-23` etiketlerinin kopyası (tek-kaynak ihlali; biri değişirse öbürü unutulur).
4. **Kırılgan hata-çeviri deseni** — `/dogrula` akışında İngilizce hata metinleri `includes` kalıbıyla
   Türkçeye eşleniyor (`features/lottery/verify-api.ts:65`); eşleşmeyen yeni bir hata ham İngilizce sızar.
5. **MEB rozeti tüm kiracılarda sabit** — `topbar.tsx:157-159` her okulda "T.C. MİLLÎ EĞİTİM BAKANLIĞI"
   şeridi basıyor; çok kiracılı özel SaaS'ta bu, metin düzeltmesini aşan ürün/yasal bir karardır (bulgu #5).
6. **Veli hata sözlüğü kopyası** — `parent-portal/messages.ts` içindeki KVKK tür/kanal etiketleri,
   dosya yorumuna göre `privacy/messages.ts`'ten bilinçli kopya; metin düzeltmeleri iki dosyada da yapılmalı.

---

## Kabul kriterleri durumu

- [x] **Dört rolün ekranları da tarandı** — yönetici (13 grubun tamamı), öğretmen (portal + ortak
      ekranlar), muhasebe (finans grubu — rol artık kodda gerçek, `roles.ts:3`), veli (portal grubu);
      ek olarak oturumsuz ekranlar ve platform-admin yüzeyi (§0 tablosu).
- [x] **Her satırda dosya:satır bilgisi var** — §1'deki 101 satırın tamamında; doğrulayıcı ajanlar +
      7 satırlık elle örneklem (7/7) + 3 yeni bulgunun tamamı elle teyitli.
- [x] **Terim sözlüğü bölümü mevcut** — §2, 16 kavram.
- [x] **Hiçbir kaynak dosya değişmedi** — çıktı yalnız bu rapor; kapanışta `git status` ile kanıtlandı
      (görev öncesinden gelen `CLAUDE.md` değişikliği ve `docs/gorev-kartlari/` bu görevin dışındadır).
