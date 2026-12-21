# Rota Yönlendirmeleri

G15 (bilgi mimarisi) Görev 1 kapsamında menüden kalkan iki eski rota,
kullanıcıyı boş sayfada bırakmamak için yönlendirilir (`react-router`
`<Navigate replace />`, `apps/web/src/routes/router.tsx`).

| Eski rota | Yeni hedef | Gerekçe |
|---|---|---|
| `/reminders/rules` | `/reminders/manual` | Hatırlatmalar tek menüde birleştirildi (bkz. task-1-brief.md §"Eski → yeni ad tablosu" — "Otomatik Hatırlatma Kuralları" menüden kalktı). |
| `/fees/receipts` | `/fees` | Y4-4 (2026-11-22): velinin yüklediği dekontu onaylama kuyruğu ("Dekont onayları" sekmesi) kalktı; ödeme belgesi artık Aidatlar › Faturalar satırındaki "Belge ekle" ile aidata eklenir. |
| `/branches` | — (yönlendirme YOK; gerçek sayfa) | G15'te (o tarihte) `/`'a yönlendirilen bir yer tutucuydu. **G66'dan (2026-09-17) beri gerçek sayfadır:** Şube Dağıtımı sihirbazı (`apps/web/src/routes/branches.tsx`, izin `class.manage`); yönlendirme kaldırıldı, satır tarihçe olarak kalır. |
| `/settings` | Ayarlar ana sayfası (hub) — görünür grubu ≤1 olduğunda ilk erişilebilir ayar sayfasına yönlendirir | G16 — sidebar'daki tek "Ayarlar" öğesi çıplak `/settings`'e gider. **G55 Dalga 2'den beri `/settings` gerçek bir sayfadır** (`apps/web/src/routes/settings/index.tsx`): kabuğa yalnız kurucu ve yönetici (owner, admin) girer (`routes/guards.tsx` `RequireYonetim`); ikisi de birden çok grup gördüğü için dört grubu kart olarak listeleyen hub'ı görür. Görünür grup 1 ya da 0 olursa hub çizilmez, `ilkErisilebilirRota(can)` ile koşullu `<Navigate replace />` döner. O tarihte bu dal öğretmen ve muhasebe rolleri içindi; o roller kabuğa giremediği için dal bu rollere işlemez (kaldırıldı — Y4-9b). **Dalga 1'in sıralaması bilgi olarak korunur** — sıra `features/settings/ayar-rotalari.ts`'teki `AYAR_ROTALARI` dizisinden (`ilkErisilebilirRota(can)`) TÜRETİLİR: `/settings/okul/bilgiler` → `/settings/okul/kampusler` → `/settings/okul/egitim-yili` → `/settings/kayit/evrak` → `/settings/kayit/kvkk` → `/settings/isleyis/gunluk-akis` → `/settings/isleyis/devamsizlik` → `/settings/hesabim` (herkes erişir, hep-erişilebilir düşüş noktası). `/settings/*` altında bugün **8** sayfa var (Y4-9c, 2026-11-29: Hesaplar ve Davetler sayfası kalktı, 9 → 8; `grep -c "path: '/settings/" apps/web/src/routes/router.tsx` 10 verir: 8 sayfa + elle yazılmış iki yönlendirme) — dört grup klasörü (`okul/kayit/isleyis/hesabim`). |

Her iki eski rota da daha önce `YakindaPage` ("hazırlanıyor") yer
tutucusuna bağlıydı; bileşen (`apps/web/src/routes/yakinda.tsx`) G15
kapanışında kullanıcı onayıyla SİLİNDİ (`c239dfa`).

## G96 — Asistan → Yardım Merkezi

G96'da (2026-09-28) yalnız kurucu ve yöneticiye açık "Asistan" ekranı kaldırıldı;
içeriği, beş role açık Yardım Merkezi'nin "Yazı taslağı" sekmesine taşındı
(`apps/web/src/routes/help.tsx`). Y3-5a'da (2026-11-16) o sekme ve dosyası da
kaldırıldı; Yardım Merkezi bugün tek görünümdür.

| Eski rota | Yeni hedef | Gerekçe |
|---|---|---|
| `/assistant` | `/help` | Yer imleri ve eski bağlantılar boşa düşmesin. Yönlendirme eski konumunda kalır (Y4-9b'den beri tek rol kapısı `RequireYonetim` içinde — `RequireStaff` ve `RequireNotAccounting` kaldırıldı; öğretmen, muhasebe ve veli bu adreste kapalı hesap ekranını görür). Öğretmen eski ekranda "yetkiniz yok" görüyordu; şimdi Yardım Merkezi'ne düşer (tek görünüm, izin anahtarı yok). |

`/help` rotası AppShell'in doğrudan çocuğudur (Y4-9b'ye dek `RequireStaff` DIŞINDAYDI; bugün AppShell'in
bütün çocukları gibi `RequireYonetim` kapısının arkasında) — `/settings/hesabim` ile aynı konum.
Sayfa içi adresler: `?konu=<konu kimliği>` ve `?ekran=<kodlanmış yol>` (üst
çubuktaki "Bu ekranda yardım" düğmesi üretir); sayfa `sekme` parametresini
okumaz — eski `?sekme=konular&ekran=…` yer imi aynı konuyu açmaya devam eder.

## Y4-6 — Öğretmen Odası dağıtıldı

Y4-6'da (2026-11-23) `/portal/teacher` (Öğretmen Odası) sayfası kaldırıldı; Günlük Akış ve Galeri
kendi sayfalarına taşındı (`/daily-flow`, `/gallery`). Eski adres ve `?sekme=` değerleri
`apps/web/src/routes/portal/ogretmen-odasi-yonlendirmesi.tsx` ile `<Navigate replace />` olarak
yönlenir; rota öğesi eski konumunda kalır (Y4-9b'den beri `RequireYonetim` içinde — `RequireStaff`
kaldırıldı; yönetim dışı hesap bu adreste kapalı hesap ekranını görür).

| Eski rota | Yeni hedef | Gerekçe |
|---|---|---|
| `/portal/teacher?sekme=gunluk-akis` | `/daily-flow` | Günlük Akış kendi sayfasında. |
| `/portal/teacher?sekme=galeri` | `/gallery` | Galeri kendi sayfasında. |
| `/portal/teacher?sekme=ilac` | `/health?sekme=ilac` | İlaç kayıtları Y4-1'den beri Sağlık sayfasının sekmesi. |
| `/portal/teacher?sekme=yoklama` | `/attendance` | Sekme zaten Yoklama ekranına yönlendiren bir karttı. |
| `/portal/teacher` (parametresiz) | `/` | Sayfa kalktı; Genel Durum'a düşer. |
| `/portal/teacher?sekme=mesajlar` | `/` | Öğretmenin Mesajlar ekranı kalktı (bileşen Y4-9'a dek kullanılmayan kod). |
| `/portal/teacher?sekme=gelisim` | `/` | Öğretmenin Gelişim Raporu ekranı kalktı (bileşen Y4-9'a dek kullanılmayan kod). |
| `/portal/teacher?sekme=taslaklar` | `/` | "Şube Taslakları" sekmesi kalktı. |
| `/portal/teacher?sekme=<bilinmeyen>` | `/` | Tabloda olmayan her değer Genel Durum'a düşer. |

## Y4-9a — veli portalı ve Mesaj Merkezi kalktı

Y4-9a'da (2026-11-24) veli portalı (`/portal/parent` ve 11 alt sayfası), Mesaj Merkezi (`/messages`) ve
Gelişim Raporu ekranları kaldırıldı. Eski adresler `<Navigate replace />` ile yönlenir
(`apps/web/src/routes/router.tsx`). `/portal/parent` öğeleri eski konumlarında kalır: AppShell'in doğrudan
çocuğu, `RequireStaff` DIŞINDA — personel Genel Durum'a düşer; veli hesabı ise yönlenen `/` adresinde
`RequireStaff`'ın "Bu hesap türü artık kullanılmıyor" durumunu görür (yalnız "Çıkış yap"). `/messages`
öğesi `RequireStaff` + `RequireNotAccounting` içindedir (muhasebe ve veli bu adrese guard yüzünden
ulaşamaz). **Y4-9b (2026-11-24):** `RequireStaff` ve `RequireNotAccounting` kaldırıldı; bu öğelerin hepsi
tek rol kapısı `RequireYonetim`in arkasındadır — kurucu ve yönetici yönlenir, öğretmen, muhasebe ve veli
hesabı kabuk çizilmeden "Bu hesap türü artık kullanılmıyor" ekranını görür (yalnız "Çıkış yap").

| Eski rota | Yeni hedef | Gerekçe |
|---|---|---|
| `/portal/parent` | `/` | Veli portalı kalktı; Genel Durum'a düşer. |
| `/portal/parent/*` (her alt adres, bilinmeyen dahil) | `/` | Veli portalının alt sayfaları (`gunluk-akis`, `mesajlar`, `duyurular`, `devamsizlik`, `odemeler`, `gelisim`, `saglik`, `evraklar`, `onaylar`, `servis`, `galeri`) kalktı. |
| `/messages` | `/meeting-notes` | Mesaj Merkezi kalktı; veliyle yapılan konuşmanın karşılığı Görüşme Notları'dır (Y4-2). |

Aşağıdaki "G30 ARA GÖREV P1" bölümü TARİHÇEDİR: `#çıpa` köprüsü (`routes/portal/parent/bugun.tsx`,
`features/parent-portal/rotalar.ts`) Y4-9a'da silindi; çıpalı eski bağlantılar da yukarıdaki joker
yönlendirmeyle `/` adresine düşer.

## Y4-9c — davet ve Hesaplar ve Davetler sayfası kalktı

Y4-9c'de (2026-11-29) Hesaplar ve Davetler ayar sayfası ile davet kabul ekranı kaldırıldı. Üç eski adres
`apps/web/src/routes/router.tsx`te elle yazılmış düz `<Navigate replace />` ile yönlenir; `search` ve `hash`
TAŞINMAZ. İki ayar adresi tek rol kapısı `RequireYonetim`in arkasındadır (yönetim dışı hesap kapalı hesap
ekranını görür, oturumsuz kişi `/login`e düşer). `/invite/:token` kapıların DIŞINDADIR: oturumsuz kişi
giriş ekranını görür, oturumu açık kişiyi `/login`deki `RedirectIfAuth` `/` adresine taşır.

| Eski rota | Yeni hedef | Gerekçe |
|---|---|---|
| `/settings/okul/hesaplar` | `/settings` | Sayfa kalktı; Ayarlar ana sayfasına düşer. |
| `/settings/members` | `/settings` | Sayfanın G55 öncesi adresi (önceki hedefi `/settings/okul/hesaplar` idi). |
| `/invite/:token` | `/login` — kaldırıldı (Y7-7) | Uygulamada davet kalmadı; eski davet bağlantıları boşa düşmesin. Y7-7'den beri yönlendirme yok, adres "Sayfa bulunamadı" gösterir. |

## Y7-7 — giriş ekranı ve tarayıcı kipi kalktı

Y7-7'de (2026-12-15) arayüz yalnız masaüstü penceresinde çalışır hale geldi; giriş ekranı ve arkasındaki sayfalar
kaldırıldı. Aşağıdaki adresler için yönlendirme YAZILMADI: masaüstünde yer imi ya da paylaşılmış bağlantı yoktur, adres
çubuğu da yoktur. Hepsi bugün "Sayfa bulunamadı" ekranını gösterir. Oturum kurulamazsa ekran "Oturum açılamadı" der ve
kapı sayfasına (`/acilis.html`) bağlantı verir (teknik-mimari §21.11).

| Eski rota | Durum | Eskiden |
|---|---|---|
| `/login` | kaldırıldı (Y7-7) | Giriş ekranı |
| `/onboarding` | kaldırıldı (Y7-7) | Web okul kurulum sihirbazı; okul kurulumu masaüstünde kapı sayfasındadır |
| `/no-organization` | kaldırıldı (Y7-7) | Okulsuz hesap ekranı |
| `/auth/hukuki-onay` | kaldırıldı (Y7-7) | Hukuki metin onay kapısı |
| `/invite/:token` | kaldırıldı (Y7-7) | Y4-9c'den beri `/login`e yönlenirdi |

## G30 ARA GÖREV P1 — veli portalı `#çıpa` → alt-rota köprüsü

`/portal/parent` G30 Faz 1-4b boyunca TEK sayfaydı, 9 kart `#çıpa` ile
(`/portal/parent#aidat` gibi) işaretlenmişti (`location.hash` + `scrollIntoView`).
G30 ARA GÖREV P1'de kullanıcı kararıyla alt-rota modeline geçildi
(`?sekme=`/`#çıpa` REDDEDİLDİ) — her kart artık KENDİ `/portal/parent/<slug>`
rotasında. Eski `#çıpa` bağlantıları (yer imleri, paylaşılmış linkler) hâlâ
çalışır: `routes/portal/parent/bugun.tsx` (index rotası) mount olduğunda
`window.location.hash`'i okur ve eşleşen alt-rotaya `navigate(…, {replace:true})`
eder (tablo + kod: `apps/web/src/features/parent-portal/rotalar.ts`
`ESKI_CIPA_HARITASI`).

| Eski çıpa | Yeni hedef | Gerekçe |
|---|---|---|
| `/portal/parent#gunluk-akis` | `/portal/parent/gunluk-akis` | Slug DEĞİŞMEDİ (yeniden adlandırma yok). |
| `/portal/parent#mesajlar` | `/portal/parent/mesajlar` | Slug DEĞİŞMEDİ. |
| `/portal/parent#galeri` | `/portal/parent/galeri` | Slug DEĞİŞMEDİ. |
| `/portal/parent#mazeret` | `/portal/parent/devamsizlik` | Mazeret Bildir + Devamsızlık kartları birleşik "Devamsızlık & Mazeret" rotasına taşındı. |
| `/portal/parent#aidat` | `/portal/parent/odemeler` | Menü adı "Aidat" → "Ödemeler". |
| `/portal/parent#gelisim` | `/portal/parent/gelisim` | Menü adı "Gelişim & Karne" → "Gelişim Raporları"; slug KISALTILDI (`gelisim`). |
| `/portal/parent#ilac` | `/portal/parent/saglik` | Menü adı "İlaç Takibi" → "Sağlık". |
| `/portal/parent#servis` | `/portal/parent/servis` | Slug DEĞİŞMEDİ. |
| `/portal/parent#onaylar` | `/portal/parent/onaylar` | Slug DEĞİŞMEDİ; rota artık KVKK+Bilgilerim+Kişiler kartlarının ÜÇÜNÜ birden taşıyor. |

Ayrıca menüye YENİ bir rota eklendi: `/portal/parent/duyurular` (Duyurular +
Etkinlikler kartları — eskiden `/portal/parent`'ın alt sütununda gömülüydü,
kendi menü öğesi yoktu; eski bir çıpası olmadığından yukarıdaki köprü
tablosunda YOK).

## G55 — Ayarlar grup rotaları

G55 Dalga 1'de Ayarlar'ın tek yatay 11-sekmelik şeridi 5 gruplu iki seviyeli
bir rota ağacına (`/settings/<grup>/<sayfa>`, Türkçe dizinler) dönüştürüldü.
8 eski adres (Y4-9c'den önce 9) `features/settings/ayar-rotalari.ts` sözleşmesinden (`eskiRota`
alanı) VERİDEN üretilen kalıcı `<Navigate replace />` yönlendirmeleriyle
korunur (`apps/web/src/routes/settings/eski-rota-yonlendirmesi.tsx`) — `search`
ve `hash` KORUNUR (ör. `/settings/privacy?k=1#ayar-saklama` →
`/settings/kayit/kvkk?k=1#ayar-saklama`). Ayrıca 3 grup kökü (`/settings/okul`,
`/settings/kayit`, `/settings/isleyis` — `hesabim` hariç,
kökü tek sayfasının kendisidir) sayfa DEĞİLDİR: rolün o gruptaki ilk
erişilebilir sayfasına, hiçbiri yoksa hub'a yönlendirir
(`apps/web/src/routes/settings/grup-yonlendirmesi.tsx`).

| Eski rota | Yeni rota | Gerekçe |
|---|---|---|
| `/settings/organization` | `/settings/okul/bilgiler` | "Okul" grubu — okulun kimliği (ad/adres/logo). |
| `/settings/locations` | `/settings/okul/kampusler` | "Okul" grubu — şubeler ve şube personeli. |
| `/settings/members` | `/settings` | Y4-9c (2026-11-29): Hesaplar ve Davetler sayfası kalktı; sözleşmeden üretilmez, `router.tsx`te elle yazılıdır (yukarıdaki "Y4-9c" bölümü). |
| `/settings/academic-year` | `/settings/okul/egitim-yili` | "Okul" grubu — cari eğitim yılı ve yıl devri sihirbazı. |
| `/settings/evrak` | `/settings/kayit/evrak` | "Kayıt" grubu — kayıtta istenen belgeler. |
| `/settings/privacy` | `/settings/kayit/kvkk` | "Kayıt" grubu — rızalar, hukuki metinler, veli talepleri. |
| `/settings/bulletins` | `/settings/isleyis/gunluk-akis` | "İşleyiş" grubu — günlük bülten bölümleri. |
| `/settings/attendance-alerts` | `/settings/isleyis/devamsizlik` | "İşleyiş" grubu — devamsızlık uyarı kuralları. |
| `/settings/profile` | `/settings/hesabim` | "Hesabım" grubu tek sayfalı — kökü sayfanın kendisi (RequireStaff DIŞINDA kalmaya devam eder, spec §6.2; Y4-9b: `RequireStaff` kaldırıldı, sayfa `RequireYonetim` arkasında). |

Y2-1 (2026-11-12): abonelik plan sayfası kaldırıldı; eski ve yeni adresi yönlendirilmez (bulunamadı sayfasına düşer).

Y2-5a (2026-11-12): "Abonelik ve Destek" grubu "Destek" olarak yeniden adlandırıldı (slug `destek`, sayfa `/settings/destek`); eski adresler `/settings/abonelik/destek`, `/settings/abonelik/destek/:id` ve grup kökü `/settings/abonelik` yönlendirilmez (bulunamadı sayfasına düşer).

Y3-2b (2026-11-13): "Destek" grubu (destek talepleri) tamamen kaldırıldı; `/settings/destek` ve eski destek adresleri yönlendirilmez (bulunamadı sayfasına düşer). Ayarlar bugün dört grupludur.

Y3-3 (2026-11-14): "Kayıt" grubundaki ön kayıt ayar sayfası kaldırıldı; eski adresi ve yeni adresi yönlendirilmez (bulunamadı sayfasına düşer). Ayarlar bugün dört gruplu, dokuz sayfalıdır.

Y3-4b (2026-11-16): kimlik sayfaları (kayıt, şifre sıfırlama, e-posta doğrulama, dönüş, giriş doğrulama ve şifre yenileme) kaldırıldı; adresleri yönlendirilmez (bulunamadı sayfasına düşer).

Y3-5a (2026-11-16): eski `/assistant` adresi artık `/help` adresine yönlenir; Yardım Merkezi'nde sekme kalmadı (tek görünüm).

Y4-9c (2026-11-29): "Okul" grubundaki Hesaplar ve Davetler sayfası kaldırıldı; iki adresi `/settings`e yönlenir. Ayarlar bugün dört gruplu, sekiz sayfalıdır.

Guard ağacı DEĞİŞMEDİ (aşağıdaki sayılar o günkü dokuz sayfalık sözleşmenindir): `/settings/hesabim` (+ eski `/settings/profile`
yönlendirmesi) `RequireStaff` DIŞINDA; `/settings` hub'ı `RequireStaff` içinde
`RequireNotAccounting` dışında; diğer 8 sayfa + grup kökleri +
8 eski-yol yönlendirmesi `RequireNotAccounting` İÇİNDE (Y4-9b, 2026-11-24: iki kapı da kaldırıldı — Ayarlar
sayfalarının hepsi, `/settings/hesabim` dahil, tek rol kapısı `RequireYonetim`in arkasındadır). Y2-1'den (2026-11-12) beri
arayüzde abonelik süre kapısı ve ona bağlı muafiyet listesi yoktur; ayar
sayfalarına erişim yalnız rol iznine bağlıdır.

## G113 — menüden düşen 12 öğe (yönlendirme DEĞİL)

G113 dalga 1'de (K-G113-3 ve K-G113-11, 2026-10-21…26) kurucu / yönetici menüsü 31 → 21 öğeye indi (Y3-3, 2026-11-14:
ön kayıt öğesi sayfasıyla birlikte kalktığı için 32 → 31 ve 13 → 12). Menüden düşen
12 öğe — Yoklama Geçmişi, Devamsızlık Uyarıları, Hatırlatmalar, Aidat Planları, Dekont Onayları, İzinler,
Başvurular, Kura, Şube Dağıtımı, Analitik, Personel ve Sınıf Özeti ve Veli ve Aidat Takibi (iki özetin adı Y4-8'de,
2026-11-23, yenilendi) — bu belgedeki türden
**yönlendirme DEĞİLDİR**: adresleri AYNI kalır (`/attendance/history`, `/attendance/alerts`, `/reminders/manual`,
`/fees/plans`, `/leave`, `/lottery/applications`, `/lottery/draw`, `/branches`,
`/reports/analytics`, `/ozet/ogretmen`, `/ozet/veli`) ve sayfa, grup sayfasının **rota sekmesi** olarak açılır
(`SayfaSekmeleri`; kaynak `apps/web/src/components/layout/sekme-katalogu.ts` — beş grup: Yoklama, Aidatlar,
Personel, Kayıt ve Kura, Raporlar; 16 sekme). Bu yüzden yukarıdaki tablolara satır eklenmez; öğeler komut
kutusunda "Sayfalar" bölümünde bulunur. Tek istisna Dekont Onayları'dır: Y4-4'te (2026-11-22) sekme olmaktan da
çıktı, `/fees/receipts` artık yukarıdaki tablodaki `/fees` yönlendirmesidir (Aidatlar 4 → 3 sekme; Y4-3'ün eklediği
Mazeret Kayıtları sekmesiyle toplam 17 → 16).

Eski adreslerin (yer imleri, paylaşılmış ve e-posta bağlantıları) kalıcı yönlendirme bekçisi
`apps/web/tests/routes/eski-yol-yonlendirme.test.tsx`'tir: 29 çift (`/settings/profile` 1 + ayar sayfaları 7 +
`/settings/<grup>` kökleri 3 + `/assistant`, `/reminders/rules`, `/fees/receipts`, `/messages`, `/portal/parent`,
`/settings/members` ve `/settings/okul/hesaplar` 7 +
Öğretmen Odası 9 + veli portalı alt adresleri 2; Y7-7'den önce 30 — `/invite/:token` kaldırıldı —, Y4-9c'den önce 28,
Y4-9a'dan önce 24).
