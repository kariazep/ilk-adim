# P12 — Abonelik ve destek, okul kurulum sihirbazı, giriş/kayıt/şifre/doğrulama/davet/Google dönüş/hukuki onay akışları, platform girişi, kapı ekranları (üyelik yok, abonelik bitti, okul askıda)

> G113 keşif envanteri · 2026-10-19 · Sonnet 5.5 (max efor) salt-okuma denetimi, Opus 5.5 sentezi ayrı (tasarım belgesi §2.3). Okunan dosya: 118 · bakılan görüntü: 22 · ekran: 20 · bulgu: 95. Bu belge tarihli bir kayıttır (bulgular doğrulanmadan plana girmez; çürütme aşaması tasarım belgesinde).

## Ortak desenler

- [KÖTÜ · erişilebilirlik] Form kontrol sınırları açık temada 1.24:1, koyu temada 1.20:1: Input, Textarea, SelectTrigger, Checkbox, RadioGroupItem hepsi border-natural-border (#DCEAE0/#22302A); WCAG 1.4.11 3:1 ister. G101 yalnız Button secondary ve araç çubuğu Select'ini güçlendirdi. Etki: giriş/kayıt/diyalog formlarında alanlar ve yasal onay kutuları ekran görüntülerinde neredeyse görünmüyor (login, register). Öneri: yeni --color-natural-field-border (açık #748B7D → 3.66:1, koyu #68786C → 3.54:1 — natural-border-strong değerleri zaten ölçülü) + kontrast.test.ts kapısı; kart/ayraç kenarlıkları değişmez. Kural/karar notu: §9.2 token seti genişler; Tema v2 'prototip bire bir' kararının bilinçli AA-altı kabulü kullanıcıya aittir.
- [KÖTÜ · erişilebilirlik] Birincil düğme beyaz etiket / #12A150 = 3.37:1 (button.tsx notu 'marka kimliği bilinçli korunur'); SekmeCubugu aktif sekmesi de aynı çift. Rol rengiyle boyanan giriş düğmesi 5.2–6.7:1, koyu tema 8.62:1: yani en az erişilebilir durum varsayılan durum. Öneri: dolguyu natural-accent (#047857, 5.48:1) ya da koyulaştırılmış sage yap. Karar notu: K1 (palet bire bir) istisnası kullanıcıya ait.
- [KÖTÜ · görsel] Metin renk hiyerarşisi çökmüş: natural-text #45534B ile natural-text-secondary #44544A arası 1.01:1 (pratikte aynı renk), muted #5D6F64 yalnız 1.51:1 uzakta; hiyerarşi yalnız boyut/ağırlıkla kuruluyor. Üstüne tipografide 12px baskın: register metin düğümlerinin %70'i (19/27), admin girişi %70 (14/20), plan sayfası %54 (101/188) — Label bileşeni 12px/600. Öneri: secondary'yi gözle ayırt edilir kadar açıklaştır; etiket/yardım 13–14 px (yeni text-label ölçeği). Kural notu: §9.2 'taban 12px, 5 ölçek' değişir.
- [KÖTÜ · görsel] Açık temada warning (#BF360C) ile danger (#D32F2F) arası 1.13:1: %90 dolu kullanım çubuğu kırmızı okunuyor; koyu temada aynı durum amber (#FFB74D) — iki temada anlam sapması. Badge 5-tone kilidi değişmez, yalnız açık tema warning değeri amber ailesine çekilmeli.
- [KÖTÜ · tutarlılık] Giriş ailesi iki kabukta: /login iki sütun marka paneli, diğer 11 ön-giriş/kapı ekranı 384 px kart (64 px logo bloğu ≈200 px yer tutar, dikey ortalı olduğundan sayfalar arası içerik zıplar). Platform duyuru şeridi yalnız /login kabuğunda var; /register, /invite gibi sayfalarda bakım duyurusu görünmez. Öneri: tek AuthShell (≥lg iki sütun kısaltılmış panel, <lg ince şerit; 'kapı' ve 'platform' varyantları).
- [KÖTÜ · metin] Hitap artıkları (G93 'siz/hitapsız' kararından): 'Okulunu Kur' (onboarding H1 ve no-organization düğmesi), 'Talebin alındı.', 'Yanıtın gönderildi.', 'Devam etmek için onaylamalısın' (packages/shared/src/auth.ts), 'Okul bilgin yüklenemedi' ve 'Aradığın sayfa…' (route-messages.ts). Çıplak emir kipi düğmeler ('Tekrar dene') hitapsız sayılır, sorun değil.
- [KÖTÜ · metin] Yazım tutarsızlıkları: 'Çıkış Yap' (6 kapı/auth sözlüğünde) vs 'Çıkış yap' (sifre-yenile, hukuki-onay); 'Talebi Gönder' (abonelik) vs 'Talebi gönder' (destek); H1 'Şifremi Unuttum' vs bağlantı 'Şifremi unuttum'; 'Not (opsiyonel)' vs 'isteğe bağlı'; Title Case başlık ('Deneme Hatırlatmaları') vs cümle düzeni ('Sık sorulan sorular'). Öneri: sözlükte tek yazım kuralı + G107 benzeri küçük bekçi testi.
- [KÖTÜ · ux] Hata bildirimi tutarsız: G42/G61 'kalıcı FormHata' kuralı 9 formda uygulanmış; dogrulama kurtarma modu, onboarding gönderimi, MFA kurulum doğrulaması ve verify-email yeniden gönderme hatası hâlâ toast. Toast'tan hemen sonra yönlendirme/çıkış olan yerde (kurtarma kodu başarısı) mesaj yayından düşüyor (onboarding.tsx'te G48'de belgelenen sonner davranışı).
- [KÖTÜ · ux] Çıkmaz ekranlar ve zayıf iletişim: destek yalnız mailto ve adres kişisel bir Gmail hesabı (lib/destek.ts 'geçici adres' notu), tüm giriş altbilgilerindeki 'Destek' bağlantısı da ona gidiyor; subscription-expired'da owner dışı rollere tek eylem 'Çıkış Yap'; guard hata ekranlarında ve onboarding'de çıkış yok; organization-suspended rol-körü. Öneri: tek KapiEkrani bileşeni (durum çipi, rol-farkında metin ve eylem, iletişim bloğu: adres metin + kopyala, ghost çıkış).
- [KÖTÜ · erişilebilirlik] Hedef boyutları: bağımsız metin bağlantıları 23 px yüksek (min-h-touch yok: 'Şifremi unuttum', 'Girişe dön', 'Okul girişine dön'), onay kutuları 20×20, 1280'de 'Oku' 47×32; §9.4 md.8 ≥44 px ister (etiket alanı hedefi yalnız kutuları kurtarıyor).
- [KÖTÜ · tutarlılık] Aynı bilgi birden çok kez: bekleyen talep cümlesi ×3 (plan), 'Deneme  Ücretsiz deneme', 'Platform Yönetimi' pil + H1, onboarding adım etiketi + H2 + açıklama, ön kayıt bağlantısı iki kopya, admin giriş reddinde iki 'okul girişi' bağlantısı.
- [KÖTÜ · erişilebilirlik] H1 boşlukları: invite önizleme hata dalı ve SubscriptionGuardError EmptyState'inde titleAs='h1' verilmemiş (sayfada h1 yok); §9.4 md.11 'her rota tam bir h1' sözleşmesinin kalan iki deliği. Ayrıca PublicTemaDugmesi görünür metin ile erişilebilir ad uyuşmazlığı (WCAG 2.5.3) tüm ön-giriş sayfalarında.
- [KÖTÜ · metin] Doğrulanamaz/bayatlayan pazarlama sabitleri: koda gömülü '2026–2027 EĞİTİM–ÖĞRETİM YILI', 'Kayıtlar açık', 'KVKK uyumlu', 'Yüzlerce aile, onlarca personel'. Hukuki iddialar için hukukçu onayı, yıl için dinamik üretim gerekir.
- [KÖTÜ · erişilebilirlik] Rota başına sayfa başlığı yok: tüm rotalar index.html'deki tek <title>'ı ('İLK ADIM PORTAL — Okul Yönetim Sistemi') taşıyor; document.title yalnız yazdırmada değişiyor. Etki: çok sekmeli kullanımda sekmeler ayırt edilemiyor, ekran okuyucu rota değişimini başlıktan duyamıyor, geçmişte/yer imlerinde 'Giriş Yap', 'Abonelik' gibi adlar yok (WCAG 2.4.2). Öneri: rota H1'inden türeyen küçük bir belge başlığı kancası ('Giriş Yap · İLK ADIM PORTAL').
- [İYİ] Sunucu hata kalıbı: FormHata (role=alert, ana düğmenin üstünde) + hata sonrası odak iadesi; hız sınırı mesajları süre söylüyor; ağ hatası kimlik hatasından ayrı; Google'ın ham hata metni ve teknik kodlar sızmıyor (map*Error); doğrulanmamış e-postada girişten /verify-email yönlendirmesi.
- [İYİ] Kapı mimarisi: fail-closed (hata 'okul yok' sayılmaz), ters guard (bayat ekran tuzağı yok), güvenli 'from'/'next' süzgeci, abonelik muafiyet listesinin tek kaynaktan türetilmesi, MFA → giriş-sonrası kapı sıralaması, ekran dallarında titleAs ile h1.
- [İYİ] Abonelik: bölüm bazlı hata izolasyonu, kapasiteyi karşılamayan satırın gerekçeli devre dışılığı, sunucuda tek bekleyen talep, 'KDV dahil · kurulum ücreti yok · iade' güven satırı, deneme/ücretli/satışta-değil durum matrisi, süresi dolmuş okulda da erişim.
- [İYİ] Güvenlik/gizlilik: şifre sıfırlamada hesap var/yok sızdırmama, kayıtta bilinçli dürüst mesaj, Turnstile'ın tembel/inert yüklenmesi ve tek kullanımlık token ele alınışı, 'Beni hatırla'nın yalnız e-posta saklaması, destek oturumunda yazma kilidinin görünür gerekçesi, şeffaflık kartının hatada kaybolmaması.
- [İYİ] Ekran okuyucu işçiliği: Label'da sr-only '(zorunlu)', iki parola alanı için ayrı göster/gizle aria-label'ları, okunmamış yanıt noktasının sr-only metni, role=alert hata satırları, aria-current='step', role=progressbar.

## Modül notu

Genel kanaat: Kapı mantığı ve doğruluk/güvenlik disiplini çok güçlü (fail-closed guard'lar, ters guard, hata kodu eşleme, sunucu kapıları, tek bekleyen talep); eksik olan ürün cilası ve tutarlılık. En büyük sorunlar: (1) form kontrol sınırları ve birincil düğme kontrastı (tüm ön-giriş formlarında görünürlük ve erişilebilirlik); (2) iki ayrı giriş kabuğu ve /login'deki işlevsiz rol kartı ara adımı; (3) kapı/çıkmaz ekranlarında rol-körü metin ve zayıf iletişim yolu (geçici kişisel destek adresi, subscription-expired'da çıkmaz, guard hatalarında çıkış yok); (4) onboarding: Geri'de veri kaybı, çıkış yok, özet yok, zayıf başarı ekranı; (5) abonelik sayfasında fiyat hiyerarşisi, ≈220 px gezinme katmanı ve talep bilgisinin dağınıklığı, denemede kapasite dolarken sessizlik; (6) hitap ve yazım tutarsızlıkları. Önerilen yön: tek AuthShell (≥lg iki sütun, <lg ince şerit) + tek KapiEkrani bileşeni + token seti (alan kenarlığı, AA birincil dolgu, ayrışan secondary metin ve warning rengi, 13–14 px label ölçeği) + abonelik sayfasında kapasite merdiveni ve büyük fiyat/dönem anahtarı + destek iki-bölmeli yerleşim ve 'Platform erişim kaydı'nın taleplerin altına inmesi + onboarding'de iki sütun/özet/başarı sonrası adımlar. İyileştirmelerin hiçbiri yeni npm bağımlılığı gerektirmez, rota adlarını ve DB enum değerlerini değiştirmez; yeni metinler giriş paketi bütçesi için entry'deki SUBSCRIPTION_METIN yerine lazy messages dosyalarına yazılmalıdır. KULLANICIYA DÜŞEN KARARLAR: (a) 2026-08 'İlkadım klonu' ve 2026-08-19 'Tema v2 paleti bire bir' kararları — birincil düğme AA, alan kenarlığı, secondary metin rengi, warning rengi ve 12px taban bu kararların bilinçli AA-altı kabullerini değiştirir; (b) /login rol kartları (G14/G30-B1.3/G51); (c) DESTEK_EPOSTA geçici adresi (2026-09-01 kararı; alan adı + Resend tamamlanınca); (d) 'KVKK uyumlu' vb. hukuki iddialar için hukukçu görüşü; (e) hitap kararı artıkları (G15 'sen' → G93 'siz'). Tarihçe doğrulaması: G93 — 768 px'te kalıcı yan menü yok, 375'te '‹ Ayarlar' geri bağlantısı ve satır içi öğeler alt alta (plan/destek görüntüleri); G101 — secondary düğme kenarlığı güçlü ('Deneme süresini uzatma talebi'), ama form alanları kapsam dışı kaldı; G109 — bu bölümde liste dışa aktarma yok (uygulanmaz); G111/G112 — '+ Yeni' menüsü üst çubukta; kalıntılar yukarıdaki maddelerde.

## Ekranlar

- /settings/abonelik/plan — Abonelik ve Destek (owner (Kurucu) — org.subscription; yalnız kurucu görür, admin/teacher: sayfa 'yetkisiz' durumunu basar (admin'de sekme şeridinde 'Abonelik' görünmez), accounting → '/' (RequireNotAccounting); parent → '/portal/parent' (RequireStaff), Abonelik süresi dolmuş okulda da açılır (RequireActiveSubscription muafiyeti)) · 14 eylem · 3 alan · 3 liste · 11 bulgu
- /settings/abonelik/destek — Abonelik ve Destek (owner (Kurucu) ve admin (Yönetici) — org.settings, teacher: 'yetkisiz' ekranı; accounting → '/'; parent → '/portal/parent', Süresi dolmuş okulda da açılır (muaf; open_support_ticket abonelik kapısızdır)) · 9 eylem · 5 alan · 2 liste · 7 bulgu
- /settings/abonelik/destek/:id — Abonelik ve Destek (owner (Kurucu) ve admin (Yönetici) — org.settings, teacher: yetkisiz; accounting/parent guard ile yönlenir, Süresi dolmuş okulda da açılır (önek muafiyeti)) · 7 eylem · 2 alan · 1 liste · 4 bulgu
- /onboarding — Okulunu Kur (Oturumlu, hiçbir okula üye olmayan kullanıcı (yeni okul sahibi adayı); üyeliği olan kullanıcı '/' adresine döner (G48 tek okul kuralı), AppShell/AuthLayout dışı tam sayfa; MfaChallengeGate ve giriş sonrası kapının içinde) · 11 eylem · 9 alan · 3 liste · 10 bulgu
- /login — Giriş Yap (anonim (oturumsuz) — oturumlu kullanıcı RedirectIfAuth ile 'from' ya da '/' adresine atılır, Rol kartları: Yönetici (owner+admin) · Öğretmen · Muhasebe · Veli — yalnız arayüz bağlamı, yetki organization_members'tan gelir) · 10 eylem · 5 alan · 1 liste · 13 bulgu
- /register — Okul Hesabı Aç (anonim — oturumlu kullanıcı RedirectIfAuth ile '/' adresine atılır, Hedef kitle: okul sahibi (owner adayı); veli/öğretmen davetle gelir) · 6 eylem · 6 alan · 0 liste · 8 bulgu
- /forgot-password — Şifremi Unuttum (anonim — oturumlu kullanıcı '/' adresine atılır, Platform ekibi de /admin/login'den buraya gelir) · 3 eylem · 2 alan · 0 liste · 3 bulgu
- /reset-password — Yeni Şifre Belirle (Sıfırlama e-postasındaki bağlantıyla gelen (recovery oturumu açılmış) herkes, Oturumsuz ziyaretçi: 'Bağlantı geçersiz veya süresi dolmuş' dalı) · 3 eylem · 3 alan · 0 liste · 3 bulgu
- /verify-email — E-postanızı doğrulayın (Oturumdan bağımsız (AuthLayout dalı); kayıt sonrası ya da doğrulanmamış girişte state ile e-posta taşınır; doğrudan URL'de e-posta yok) · 2 eylem · 0 alan · 0 liste · 2 bulgu
- /invite/:token — Okul Daveti (Oturumsuz ya da oturumlu herkes (AuthLayout dalı); davet rolleri: admin, teacher, accounting, parent (kurucu davetle gelmez)) · 6 eylem · 3 alan · 0 liste · 5 bulgu
- /auth/dogrulama — Kimliğinizi Doğrulayın (Doğrulanmış TOTP faktörü olan, aal1 oturumundaki herkes (okul rolleri + platform ekibi); gerek yoksa '/' adresine döner) · 6 eylem · 2 alan · 0 liste · 5 bulgu
- /auth/callback — Google ile giriş (Oturumdan bağımsız; Google OAuth dönüşü ya da kayıt sonrası e-posta doğrulama bağlantısı (tur=eposta)) · 2 eylem · 0 alan · 0 liste · 2 bulgu
- /auth/sifre-yenile — Yeni şifre belirleyin (Daha önce e-posta+şifre kimliği olan ve ilk kez Google bağlayan oturumlu hesap (giriş sonrası kapı yönlendirir)) · 3 eylem · 2 alan · 0 liste · 2 bulgu
- /auth/hukuki-onay — Güncel metinleri onaylayın (Güncel Aydınlatma/Kullanım Koşulları sürümünü onaylamamış oturumlu okul kullanıcısı (giriş sonrası kapı yönlendirir; destek oturumu ve bakım duyurusu muaf)) · 3 eylem · 2 alan · 1 liste · 3 bulgu
- /admin/login — Platform Yönetimi Girişi (Oturumdan bağımsız (AuthLayout dalı; RedirectIfAuth DIŞI): platform ekibi adayları; platform_admin bayrağı olmayan hesap 'Bu giriş yalnız platform ekibine açıktır.' alır) · 4 eylem · 3 alan · 0 liste · 3 bulgu
- /no-organization — Henüz bir okula üyeliğiniz yok (Oturumlu ama aktif üyeliği olmayan kullanıcı (askıda okul değil, platform admin değil); üyelik gelirse '/' adresine döner (ters guard)) · 3 eylem · 0 alan · 0 liste · 2 bulgu
- /subscription-expired — Aboneliğiniz sona erdi (Süresi geçmiş (ya da iptal edilmiş) abonelikli okulun TÜM üyeleri: owner, admin, teacher, accounting, parent — RequireActiveSubscription burada toplar, 'Aboneliği Görüntüle' yalnız owner'a görünür) · 3 eylem · 0 alan · 0 liste · 3 bulgu
- /organization-suspended — Okul hesabına erişim durduruldu (Tek üyeliği platform tarafından askıya alınmış (suspended) ya da kapatılmış (cancelled) okulda olan oturumlu herkes (rol ayrımı yok); askı kalkarsa '/' adresine döner) · 3 eylem · 0 alan · 0 liste · 3 bulgu
- /admin (gömülü ekran — RequirePlatformAdmin 'kurulum' dalı; ayrı rota değil, URL /admin kalır) — İki Aşamalı Doğrulama gerekli (Yalnız platform_admin bayraklı ama doğrulanmış TOTP faktörü OLMAYAN hesap (faktörü varsa MfaChallengeGate kod ekranına yollar)) · 4 eylem · 1 alan · 1 liste · 2 bulgu
- (guard ekranları — rota değil) FullPageLoading · UyelikGuardHatasi · SubscriptionGuardError · OnayDurumuHatasi · MfaChallengeGate yüklemesi — Okul bilgin yüklenemedi (UyelikGuardHatasi) · Onay durumu okunamadı (OnayDurumuHatasi) · Abonelik durumu doğrulanamadı (SubscriptionGuardError — h1 yok, başlık <p>) · yüklemede başlık yok (Her oturumlu rol; guard zincirinin (RequireOrg → GirisSonrasiKapi → RequireActiveSubscription) erken dönüşleri) · 1 eylem · 0 alan · 0 liste · 4 bulgu

### /settings/abonelik/plan — Abonelik ve Destek

**Roller:** owner (Kurucu) — org.subscription; yalnız kurucu görür, admin/teacher: sayfa 'yetkisiz' durumunu basar (admin'de sekme şeridinde 'Abonelik' görünmez), accounting → '/' (RequireNotAccounting); parent → '/portal/parent' (RequireStaff), Abonelik süresi dolmuş okulda da açılır (RequireActiveSubscription muafiyeti) · **Amaç:** Kurucunun okulun paketini, kalan süresini, öğrenci/personel kullanımını görüp paket seçme / süre uzatma / iptal / teklif TALEBİ açtığı ekran. Ödeme çevrimdışıdır (havale/EFT); talep platform ekibince sonuçlandırılır ve sonuç aynı sayfada görünür.

**Dosyalar:** `apps/web/src/routes/settings/abonelik/plan.tsx`, `apps/web/src/features/subscription/components/abonelik-ozeti.tsx`, `apps/web/src/features/subscription/components/fiyat-merdiveni.tsx`, `apps/web/src/features/subscription/components/paket-icerigi.tsx`, `apps/web/src/features/subscription/components/odeme-adimlari.tsx`, `apps/web/src/features/subscription/components/talep-karti.tsx`, `apps/web/src/features/subscription/components/talep-olustur-dialog.tsx`, `apps/web/src/features/subscription/components/sik-sorulanlar.tsx`, `apps/web/src/features/subscription/api.ts`, `apps/web/src/features/subscription/messages.ts`, `apps/web/src/features/subscription/paket-mantik.ts`, `apps/web/src/features/settings/components/settings-shell.tsx`, `apps/web/src/features/settings/components/grup-seridi.tsx`, `apps/web/src/features/settings/components/sayfa-seridi.tsx`, `apps/web/src/features/settings/components/konum-cubugu.tsx`, `apps/web/src/features/settings/ayar-rotalari.ts`, `apps/web/src/features/settings/ayar-gruplari.ts`, `apps/web/src/routes/guards.tsx`, `apps/web/src/routes/router.tsx`, `packages/shared/src/abonelik.ts`

**Başlık şeridi:** açıklama yok; eylemler: —

**Gezinme:** sekmeler Abonelik (bu sayfa) · Destek (SayfaSeridi (alt çizgili NavLink) + üstte GrupSeridi (Okul · Kayıt ve Onaylar · Günlük İşleyiş · Abonelik ve Destek · Hesabım; md+); KonumCubugu breadcrumb ('Ayarlar › Abonelik ve Destek', mobilde '‹ Ayarlar')); alt gezinme: Sayfa içi çıpalar #ayar-abonelik, #paketler, #paket-icerigi, #sik-sorulanlar (ayar araması bunlara gider; katlı bölümleri kabuk açar).

**Bölümler (sırayla):**

1. KonumCubugu + H1 'Abonelik ve Destek' + ayar arama kutusu ('Ayar adı ya da açıklaması yaz') + GrupSeridi + SayfaSeridi — 1280 px'te başlıktan ilk karta ≈220 px dikey
2. Durum kartı (AbonelikOzeti): 'Aboneliğiniz' etiketi + durum Badge (Deneme info · Aktif success · Ödeme Gecikti danger · İptal Edildi neutral · Süresi doldu danger), paket adı (H2) + dönem etiketi ('Ücretsiz deneme' / Aylık / Yıllık), 'Bitiş dd.mm.yyyy · N gün kaldı' (≤14 gün uyarı, ≤3 tehlike rengi), kart açıklaması, Öğrenci/Personel kullanım çubukları (IlerlemeCubugu), UyariKutusu'lar (süresi doldu · satışta değil · sınır yaklaştı/doldu · bekleyen talep), eylem düğmeleri
3. Paketler (FiyatMerdiveni): H2 + 'Öğrenci sayınıza göre tek fiyat. Tüm özellikler her pakette.' + satır listesi (demo veri: Başlangıç 25 · Standart 50 · Gelişmiş 100 · Pro 150 · Kurumsal sınırsız/teklif) + 'Size uygun' vurgulu satır + güven satırı (KDV dahil · Kurulum ücreti yok · Yıllıkta kullanılmayan aylar iade)
4. Her pakette neler var? (KatlanirBolum, kapalı): 4 grup × madde listesi; bayraklı modüller (aidat, kura, yapay zekâ) + paket başına günlük yapay zekâ sınırı
5. Ödeme nasıl yapılır? (Card): 3 adımlı numaralı liste
6. Talepler (TalepKarti): bekleyen talep bandı + tüm talepler listesi
7. Deneme Hatırlatmaları (Card; yalnız status=trialing): '7 gün kala' / '1 gün kala' e-posta durumu
8. Sık sorulan sorular (KatlanirBolum, kapalı): 5 soru/yanıt (dl)
9. TalepOlusturDialog (beş giriş noktasından açılır)

**Eylemler:**

- **Paket seç** (primary; Durum kartı (deneme ya da paketi satıştan kalkmış)): Paketler başlığına kaydırır ve odaklar — koşul: Bekleyen talep yoksa
- **Deneme süresini uzatma talebi** (secondary; Durum kartı (deneme)): Talep diyaloğu (extend, dönemsiz, başlık = etiket) — koşul: Bekleyen talep yoksa
- **Süreyi uzat** (primary; Durum kartı (ücretli paket) ve mevcut paket satırı): extend talebi; dönem seçilir (teklif usulü pakette dönemsiz) — koşul: Bekleyen talep yoksa
- **Paketi değiştir** (secondary; Durum kartı (ücretli paket)): Paketler başlığına kaydırır — koşul: Bekleyen talep yoksa
- **İptal talebi** (secondary; Durum kartı (ücretli paket)): cancel talebi diyaloğu — koşul: Bekleyen talep yoksa
- **Seç (aria-label '<Paket> paketini seç')** (secondary; Paket satırı (önerilen satırda primary)): upgrade/downgrade talebi; tür kapasiteden türetilir — koşul: Satır kapasitesi kayıtlı öğrenciyi karşılamıyorsa disabled (neden satırda yazılı); bekleyen talepte disabled
- **Teklif isteyin** (secondary; Kurumsal (teklif usulü) satır): upgrade talebi, dönemsiz — koşul: Bekleyen talep yoksa
- **Her pakette neler var? / Sık sorulan sorular** (ikon; KatlanirBolum başlık düğmeleri): Aç/kapa (aria-expanded); durum hatırlanmaz
- **Tekrar dene** (primary; Tam sayfa hata / paket merdiveni hatası (secondary)): Sorguları yeniler — koşul: Sorgu hatasında
- **Talebi Gönder** (primary; TalepOlusturDialog altbilgisi): create_subscription_request RPC; toast 'Talebiniz alındı — sonucu bu sayfadan takip edebilirsiniz.'; talepler yenilenir — koşul: Dönem seçilebilirse seçili olmalı; yıllıkta hedefin yıllık fiyatı olmalı
- **Kapat (X)** (ikon; Dialog sağ üst): Diyaloğu kapatır ('Vazgeç' düğmesi yok)
- **Ayarlarda ara** (ikon; Başlık altı arama kutusu): Ayar dizininde arar; sonuç listesi sayfanın yerine geçer
- **Okul · Kayıt ve Onaylar · Günlük İşleyiş · Abonelik ve Destek · Hesabım** (sekme; GrupSeridi (md+)): Grubun ilk görünür sayfasına gider — koşul: İzinle süzülür
- **Abonelik · Destek** (sekme; SayfaSeridi): Grup içi sayfa geçişi — koşul: Yalnız ≥2 görünür sayfa varsa (kurucu)

**Veri giriş alanları:**

- Talep diyaloğu › **Dönem (Aylık / Yıllık)** (radio, zorunlu): Seçilebilir girişlerde zorunlu; yıllık seçenek hedef paketin yıllık fiyatı yoksa disabled + 'Bu paketin yıllık fiyatı yok.'; sunucu gecersiz_girdi — Deneme uzatma, teklif, iptal ve teklif usulü mevcut pakette hiç gösterilmez; varsayılan yıllık
- Talep diyaloğu › **Not (opsiyonel)** (textarea): maxLength 500 — Sayaç yok; özet pill'i seçimi 'Standart · Yıllık · ₺15.900, KDV dahil' olarak gösterir
- Ayar araması › **Ayarlarda ara** (metin): — — type=search; ad+açıklama araması; sonuç satırı 'Okul › Kampüsler' konumunu gösterir

**Listeler:**

- **Paket merdiveni** — sütunlar: Paket adı + kapasite (+ 'Mevcut paketiniz' Badge), Aylık fiyat, Yıllık fiyat + 'N ay bizden / %N indirim' accent pili + 'Aylık karşılığı', Uygunluk/sınır notları, Eylem düğmesi; süzgeçler: —; sıralama: plans.sort_order (platform belirler), eşitlikte ad (tr); deneme paketi listelenmez; sayfalama: yok; kart dönüşümü: Tablo değil satır listesi; <sm içeride öğeler alt alta (flex-col), eylem düğmesi satır altına iner; satır eylemleri: Seç, Süreyi uzat, Teklif isteyin
- **Talepler** — sütunlar: Tür etiketi, Hedef paket · dönem, Tarih, 'Yanıt: …' notu, Durum Badge (Bekliyor/Sonuçlandı/Reddedildi); süzgeçler: —; sıralama: created_at azalan; bekleyen ayrıca üstte bantta; sayfalama: yok; kart dönüşümü: Satırlar zaten kart (rounded-xl border); satır eylemleri: —
- **Deneme hatırlatmaları** — sütunlar: Aşama (7 gün kala / 1 gün kala), Durum (Gönderildi (tarih) / Bekliyor / Gönderilemedi / Kayıt yok); süzgeçler: —; sıralama: Sabit iki aşama; sayfalama: yok; kart dönüşümü: dl satırları; satır eylemleri: —

**Dört durum:** yükleniyor — Abonelik+kullanım sorguları beklenirken 2 Skeleton bloğu (h-28, h-20); paket merdiveni kendi 3 Skeleton'ı, talepler 2, hatırlatmalar 1 (bölüm bazlı); boş — Abonelik kaydı yoksa EmptyState 'Abonelik kaydı bulunamadı' (eylemsiz); talep yoksa 'Henüz bir talebiniz yok.' düz metin; paket listesi boşsa EmptyState 'Karşılaştırılacak paket yok'; hata — Tam sayfa EmptyState 'Abonelik bilgileri yüklenemedi' + Tekrar dene; paket/talep/hatırlatma/dönem hataları sayfayı kilitlemez, bölümde statik metin ('Paketler yüklenemedi.' + Tekrar dene · 'Talepler yüklenemedi.' · 'Hatırlatma durumu okunamadı.'); diyalog hataları toast (zaten_var / yetkisiz / genel); yetkisiz — UnauthorizedState 'Bu sayfayı görme yetkiniz yok — Abonelik bilgilerini yalnızca okulun kurucusu görüntüleyebilir.' (sorgular hiç atılmaz)

**Bulgular:**

- [orta · bilgi-mimarisi] H1 ile ilk kart arasında ≈220 px gezinme katmanı: ayar arama kutusu + grup hapları + alt çizgili sekmeler üst üste; destek sayfasında kart içi Tabs filtresi, GrupSeridi ile aynı krem 'segment' görünümünü paylaşıyor (gezinme ile filtre karışıyor). — kanıt: apps/web/src/features/settings/components/settings-shell.tsx; grup-seridi.tsx (bg-natural-cream p-1) ve components/ui/tabs.tsx TabsList; tarama-acik/yonetici/settings_abonelik_plan-1280.jpeg, settings_abonelik_destek-1280.jpeg — öneri: Aramayı komut kutusuna (Ctrl K) bırak ya da başlık satırına küçült; GrupSeridi'ni alt çizgili tek düzeye indir; filtre Tabs'ı farklı görünümde (çip/underline) tut.
- [orta · gorsel] Fiyat hiyerarşisi yok: karar verilen tutar 15px kalın, paket adı 18px, dönem etiketleri 12px; bir satırda dört veri (aylık, yıllık, avantaj pili, aylık karşılık). Satırlar taranırken göz çapası fiyat değil. — kanıt: apps/web/src/features/subscription/components/fiyat-merdiveni.tsx · PaketSatiri; tarama-acik/yonetici/settings_abonelik_plan-1280.jpeg — öneri: Seçili dönemin fiyatı text-title Nunito tabular-nums; Aylık\|Yıllık kart içi Tabs; 'aylık karşılığı' ikincil satır; avantaj pili tek yerde.
- [orta · ux] 'Seç' belirsiz ve beş farklı etiket var: 'Paket seç', 'Seç', 'Süreyi uzat', 'Teklif isteyin', 'Deneme süresini uzatma talebi'. Hiçbiri satın alma değil, talep açıyor; diyalog başlığı 'Paket değişikliği talebi'. Kullanıcı 'Seç'in anında geçiş yaptığını sanabilir. — kanıt: features/subscription/messages.ts · merdiven.sec, ozet.eylem; components/fiyat-merdiveni.tsx — öneri: 'Bu paketi talep et' / 'Talep oluştur'; satır/durum kartı altına tek cümle: 'Talebiniz ekibimize iletilir, ödeme bilgisi e-postayla gelir.'
- [orta · ux] Deneme kapasitesi dolarken açıklama yok: %90 dolu çubuk görünüyor ama 'sınıra yaklaştınız' uyarısı yalnız ücretli pakette üretiliyor (denemede bir üst paket hesaplanmıyor); 30/30'da öğrenci eklenemez fakat durum kartı sessiz — açıklama yalnız 'Standart' satırının içinde. — kanıt: apps/web/src/features/subscription/components/abonelik-ozeti.tsx · ustPaket (planlarHazir && !denemede), sinirUyarisi — öneri: Denemede de 'Öğrenci sınırına yaklaştınız: Standart'a geçin' UyariKutusu + 'Standart için talep oluştur' düğmesi.
- [orta · gorsel] Açık temada uyarı tonu tehlikeden ayırt edilemiyor: semantic-warning #BF360C ile danger #D32F2F arası 1.13:1; %90'lık 'warning' çubuğu kırmızı okunuyor. Koyu temada aynı durum amber (#FFB74D): iki temada farklı anlam. — kanıt: apps/web/src/styles/app.css · --color-semantic-warning / --color-semantic-danger; tarama-acik/yonetici/settings_abonelik_plan-1280.jpeg vs tarama-koyu/yonetici/settings_abonelik_plan-1280.jpeg — öneri: Açık tema warning'i amber ailesine (AA koruyarak) taşı; çubukta %80 amber, %100 kırmızı; kontrast testi. Kural notu: K1 'v2 paleti bire bir' kararı etkilenir.
- [orta · bilgi-mimarisi] Talepler kartı 'Ödeme nasıl yapılır?'ın altında (≈1650 px aşağıda); bekleyen talep en acil bilgi. Aynı 'Bekleyen bir talebiniz var…' cümlesi üç yerde (durum kartı, Talepler bandı, liste satırı) ve bekleyen talep Talepler kartında hem bantta hem listede yer alıyor. — kanıt: apps/web/src/features/subscription/components/talep-karti.tsx (bekleyen bandı + liste TÜM talepler); abonelik-ozeti.tsx (talep.bekleyenVar) — öneri: Bekleyen talebi durum kartının hemen altında tek kart yap; geçmişi katlı 'Geçmiş talepler (N)'.
- [orta · bilgi-mimarisi] Faturalandırma kaydı yok: fatura listesi, ödeme alındı bilgisi, ödeme talimatı ekranda değil; SSS 'Her ödeme için fatura düzenlenir' diyor ama nerede görüleceği yazmıyor; ödeme bilgisi yalnız e-postayla. — kanıt: features/subscription/messages.ts · sss, odeme; plan.tsx (fatura bölümü yok) — öneri: 'Faturalar ve ödemeler' bölümü (tarih, tutar, durum, indir) — veri modeli işi; o güne dek SSS'ye 'Faturalar e-postayla gönderilir' netliği.
- [düşük · ux] 'Deneme Hatırlatmaları' kartı müşteri için iç operasyon bilgisi: iki satır 'Kayıt yok' (henüz gönderilmedi mi, gönderilemedi mi belirsiz), ≈230 px. — kanıt: plan.tsx · hatirlatmalar-karti; SUBSCRIPTION_EKRAN_METIN.hatirlatmalar.durum.yok — öneri: Tek cümle ('Bitişten 7 ve 1 gün önce kurucuya e-posta gönderilir') ve yalnız 'Gönderilemedi' durumunda uyarı.
- [düşük · metin] Durum kartı başlığında 'Deneme  Ücretsiz deneme' yan yana (paket adı + dönem etiketi aynı kavramı tekrarlıyor); başlık düzeni karışık: 'Deneme Hatırlatmaları' (Title) vs 'Sık sorulan sorular' / 'Ödeme nasıl yapılır?' (cümle); 'Not (opsiyonel)' vs diğer ekranlarda 'isteğe bağlı'. — kanıt: abonelik-ozeti.tsx · donemEtiketi; features/subscription/messages.ts · hatirlatmalar.baslik, talep.alanlar.not.etiket; features/support/messages.ts · dialog.alanlar.ek.etiket — öneri: Denemede yalnız 'Ücretsiz deneme'; başlıklarda cümle düzeni; 'isteğe bağlı'.
- [düşük · erisilebilirlik] Durum kartının başlığı (H2) yalnız paket adı: başlık gezinmesinde 'Deneme' duyuluyor; 'Aboneliğiniz' etiketi <p>. Bekleyen talepte tüm 'Seç' düğmeleri disabled iken nedeni aria-describedby ile bağlı değil (yalnız sınır aşımında bağlı). — kanıt: abonelik-ozeti.tsx (CardTitle = info.planName); fiyat-merdiveni.tsx (aria-describedby yalnız sinirAsilir) — öneri: H2 'Aboneliğiniz', paket adı strong; devre dışı nedeni bağla.
- [düşük · ux] Karar için kritik 'Her pakette neler var?' (24 madde) kapalı; 'Tüm özellikler her pakette' iddiası kanıtsız kalıyor. Diyalogda 'Vazgeç' düğmesi yok (yalnız X), not alanında sayaç yok. — kanıt: components/paket-icerigi.tsx (KatlanirBolum kapalı); talep-olustur-dialog.tsx (DialogFooter yalnız gönder) — öneri: İlk 5 madde görünür + 'Tümünü gör'; diyalogda 'Vazgeç' + 500 karakter sayacı.

**Yeniden düzenleme fırsatları:**

- Durum kartını iki sütun yap: solda 'Aboneliğiniz' H2 + paket + Badge + bitiş/kalan gün; sağda kullanım (27/30 Nunito text-title) ve tek birincil eylem; 'İptal talebi' gibi seyrek eylemleri 'Diğer işlemler' menüsüne taşı.
- Kapasite merdiveni görseli: 25-50-100-150-sınırsız kademelerini tek yatay ölçekte göster, okulun 27 öğrencisini iğneyle işaretle; hangi paketin yetmediği satırlardan önce tek bakışta görünsün (IlerlemeCubugu'nun bölmeli varyantı; yeni bağımlılık gerekmez).
- Fiyat satırı: Aylık\|Yıllık segment anahtarı (kart içi Tabs), seçili dönem fiyatı büyük, 'N ay bizden' tek pil; masaüstünde VeriTablosu (sticky mevcut paket), mobilde mevcut kart satırı.
- Talep akışını tek diyalogda adımlandır: paket+dönem özeti → not → 'Sonra ne olacak' (ödeme bilgisi e-postayla, onay, etkinleşme); 'Ödeme nasıl yapılır?' kartı diyalog ve SSS'ye taşınıp sayfa kısalsın.
- Bekleyen talep kartı durum kartının altında (tür, paket·dönem, tarih, durum rozeti); geçmiş katlı bölümde.
- Faturalar ve ödemeler bölümü; deneme hatırlatmaları kartı kaldırılıp tek cümleye insin.
- Gezinme: arama komut kutusuna, GrupSeridi tek düzeyli alt çizgili sekme (kural notu: settings kabuğunda ayrı 'GrupSeridi' dili zaten SekmeCubugu/Tabs/SayfaSeridi üçlüsünün dışında).

**Görüntü notları:** 1280 açık: beyaz kartlar nane zeminde, yeşil birincil düğme, 'Standart' satırı açık yeşil zemin + sol 4px çizgi; fiyatlar küçük ve satır içinde dağınık; sayfa 2150 px. Durum kartında 'Deneme' info rozeti, kullanım çubuğu kiremit kırmızısı (aslında warning), personel çubuğu yeşil. 768: aynı düzen, grup şeridi görünür, kalıcı yan menü yok (G93 doğrulandı). 375: grup şeridi gizli, '‹ Ayarlar' geri bağlantısı; satır içi öğeler alt alta, 'Seç' düğmeleri satır altında; sayfa 2792 px. Koyu 1280/375: kartlar yüzey farkıyla ayrışıyor (kenarlık 1.20:1 görünmez), warning çubuğu amber, devre dışı 'Seç' zor seçiliyor, koyu temada seçili/pasif segment farkı çok zayıf (krem 1.07:1). KORUNACAKLAR: sunucu-gerçek tek bekleyen talep kuralı, bölüm bazlı hata izolasyonu, 'KDV dahil / kurulum ücreti yok / iade' güven satırı, yetersiz kapasiteli satırın gerekçeli devre dışılığı, SSS ve talep akışında dürüst dil, deneme/ücretli/satışta değil durum matrisi, süresi dolmuş okulda da erişilebilirlik.

### /settings/abonelik/destek — Abonelik ve Destek

**Roller:** owner (Kurucu) ve admin (Yönetici) — org.settings, teacher: 'yetkisiz' ekranı; accounting → '/'; parent → '/portal/parent', Süresi dolmuş okulda da açılır (muaf; open_support_ticket abonelik kapısızdır) · **Amaç:** Okulun platform ekibine sorun, istek, şikayet ya da soru ilettiği, yanıtları ve eski talepleri izlediği ekran. Üstte platform destek oturumu şeffaflık kartı ve son 90 günlük erişim geçmişi bulunur.

**Dosyalar:** `apps/web/src/routes/settings/abonelik/destek.tsx`, `apps/web/src/features/support/api.ts`, `apps/web/src/features/support/messages.ts`, `apps/web/src/features/support/zaman.ts`, `apps/web/src/features/support/attachment-api.ts`, `apps/web/src/features/support/components/yeni-talep-dialog.tsx`, `apps/web/src/features/support-session/api.ts`, `apps/web/src/features/support-session/messages.ts`, `apps/web/src/features/support-session/use-destek-oturumu-eylemleri.ts`, `apps/web/src/features/support-session/components/platform-destek-karti.tsx`, `apps/web/src/features/support-session/components/gecmis-oturumlar-karti.tsx`, `packages/shared/src/support.ts`, `apps/web/src/features/settings/components/settings-shell.tsx`

**Başlık şeridi:** açıklama yok; eylemler: —

**Gezinme:** sekmeler Abonelik · Destek (bu sayfa) · Kart içi: Açık · Kapalı · Tümü (SayfaSeridi + GrupSeridi (rota); kart içi Tabs (liste filtresi)); alt gezinme: Talep satırı → /settings/abonelik/destek/:id; çıpa #ayar-destek

**Bölümler (sırayla):**

1. KonumCubugu + H1 + ayar arama + GrupSeridi (+ SayfaSeridi yalnız kurucuda)
2. PlatformDestekKarti (yalnız aktif platform destek oturumu varken): 'Platform desteği okulunuzu görüntülüyor' + mod Badge (Salt-okuma · Düzenleme onayı bekleniyor · Düzenleme açık · Düzenleme reddedildi) + dl Başlangıç/Bitiş/Gerekçe + gizlilik notu + eylemler
3. GecmisOturumlarKarti: 'Geçmiş destek oturumları · Son 90 gün'; satır: zaman aralığı + bitiş nedeni Badge + dl Yetkili (e-posta) / Gerekçe / Yazma izni
4. 'Destek talepleri' kartı: başlık + açıklama + 'Yeni destek talebi'; destek oturumunda 'Önce açık destek oturumunuzu kapatın' notu; Tabs (Açık/Kapalı/Tümü); talep listesi
5. YeniTalepDialog

**Eylemler:**

- **Yeni destek talebi** (primary; Destek talepleri kartı başlığı (sm+ sağda; mobilde açıklama altında)): YeniTalepDialog'u açar; kayıttan sonra detay sayfasına gider — koşul: Platform destek oturumu açıkken disabled + görünür gerekçe metni
- **Açık · Kapalı · Tümü** (sekme; Kart içi Tabs): Liste filtresi (açık = open+answered)
- **Talep satırı (başlık, kategori pili, öncelik, zaman, durum)** (link; Liste): /settings/abonelik/destek/:id
- **Düzenleme izni ver** (primary; PlatformDestekKarti (sm düğme)): ConfirmDialog → decide_support_write(onay=true) — koşul: Yazma istendi ve karar bekliyor; kartı gören platform adminin kendisi değilse
- **Reddet** (secondary; PlatformDestekKarti): decide_support_write(onay=false) — koşul: Aynı
- **Oturumu sonlandır** (dangerSecondary; PlatformDestekKarti): ConfirmDialog → end_support_session — koşul: Aktif oturum varken
- **Tekrar dene** (primary; Liste hatası (kartlarda secondary sm)): İlgili sorguyu yeniler — koşul: Hatada
- **Talebi gönder** (primary; YeniTalepDialog altbilgisi): open_support_ticket → (varsa) ek yükleme → detaya yönlendirme; ek düşerse talep açık kalır, toast uyarır — koşul: Konu türü + başlık + açıklama dolu
- **Görsel ekle (isteğe bağlı) / Görseli kaldır** (secondary; YeniTalepDialog): FileTrigger (PNG/JPG ≤2 MB) / seçimi temizle (ghost sm)

**Veri giriş alanları:**

- Yeni destek talebi › **Konu türü** (select, zorunlu): Sorun · İstek · Şikayet · Soru — Varsayılan yok; placeholder etiketle aynı ('Konu türü')
- Yeni destek talebi › **Öncelik** (select): Düşük · Normal (varsayılan) · Yüksek — Anlamları yazılı değil
- Yeni destek talebi › **Başlık** (metin, zorunlu): Boş olamaz; maxLength 120 — Sayaç yok
- Yeni destek talebi › **Açıklama** (textarea, zorunlu): Boş olamaz; maxLength 4000 — Sayaç/yönlendirici ipucu yok
- Yeni destek talebi › **Görsel ekle** (dosya): image/png ya da image/jpeg, ≤2 MB (istemci+EF); tek ek — Sunucu: gecersiz_girdi; açık talep sınırı 20 (limit_asildi — gönderimden sonra bildirilir)

**Listeler:**

- **Destek talepleri** — sütunlar: Başlık (+ okunmamış yanıt noktası + ataç ikonu), Kategori accent pili, Öncelik (düz metin), Son hareket zamanı (gg.aa.yyyy ss:dd), Durum Badge (Açık info · Yanıt geldi warning · Kapalı neutral); süzgeçler: Açık, Kapalı, Tümü; sıralama: last_message_at azalan (sabit); sayfalama: yok (tüm satırlar çekilir); kart dönüşümü: Satırlar zaten kart (rounded-xl border); flex-wrap; satır eylemleri: Satırın tamamı bağlantı
- **Geçmiş destek oturumları** — sütunlar: Zaman aralığı, Bitiş nedeni Badge, Yetkili (e-posta), Gerekçe, Yazma izni (İstenmedi / Karar verilmedi / Verildi / Reddedildi); süzgeçler: —; sıralama: started_at azalan; sunucu son 90 gün, en çok 50; sayfalama: yok; kart dönüşümü: Satır kartı + dl; satır eylemleri: —

**Dört durum:** yükleniyor — Liste 2 Skeleton; aktif oturum kartı 2 Skeleton; geçmiş kartı 3 Skeleton (kart başına); boş — Liste: 'Henüz destek talebiniz yok — sorun, istek ya da şikayetinizi buradan iletebilirsiniz.' (filtrede 'Bu filtrede talep yok.') düz EmptyState; geçmiş: 'Son 90 günde destek oturumu olmadı.'; aktif oturum yoksa kart hiç çizilmez; hata — Liste: EmptyState 'Destek talepleri yüklenemedi.' + Tekrar dene; kartlarda dar kalıp (metin + Tekrar dene sm); yetkisiz — UnauthorizedState 'Bu sayfayı görme yetkiniz yok — Destek taleplerini yalnızca kurucu ve yöneticiler görüntüleyebilir.'

**Bulgular:**

- [orta · bilgi-mimarisi] Sayfanın asıl işi (destek talepleri) 'Geçmiş destek oturumları' denetim kartının altında: çoğu zaman boş ('Son 90 günde destek oturumu olmadı.') bir güvenlik kaydı ilk ≈140 px'i ve ilk bakışı alıyor; 'Yeni destek talebi' düğmesi ikinci kartta. — kanıt: apps/web/src/routes/settings/abonelik/destek.tsx (PlatformDestekKarti, GecmisOturumlarKarti, sonra Card); tarama-acik/yonetici/settings_abonelik_destek-1280.jpeg, destek-375.jpeg — öneri: Geçmiş kartını 'Platform erişim kaydı' katlı bölümü olarak taleplerin ALTINA al; aktif oturum varken PlatformDestekKarti üstte kalsın.
- [orta · gorsel] 768 px'te 'Yeni destek talebi' düğmesi iki satıra sarılıyor ('Yeni destek / talebi'): flex satırında uzun açıklama düğmeyi sıkıştırıyor. — kanıt: tarama-acik/yonetici/settings_abonelik_destek-768.jpeg; destek.tsx · CardHeader flex-col sm:flex-row — öneri: Düğmeye shrink-0 whitespace-nowrap; açıklamaya max-w.
- [orta · ux] Boş durum yalnız kalın bir cümle: ikon ve satır içi birincil eylem yok; kullanıcı başlıktaki düğmeyi aramak zorunda. Yeni talep formu da yönlendirmiyor: 'Öncelik' kullanıcıya bırakılmış ve anlamı yazmıyor ('Yüksek' her talepte seçilebilir), 'Konu türü' placeholder'ı etiketin kopyası, açıklama alanında ne yazılacağına dair ipucu, yanıt süresi beklentisi ve alternatif kanal yok; tek görsel. — kanıt: destek.tsx · EmptyState; features/support/components/yeni-talep-dialog.tsx; SUPPORT_METIN.dialog — öneri: Boş durumda ikon + birincil 'Yeni destek talebi'; öncelik yerine 'Okul işleyişi durdu mu?' kutusu; açıklama ipucu ('Hangi ekran, ne yapıyordunuz, ne bekliyordunuz?'); 'Ortalama yanıt süresi' satırı.
- [orta · metin] Hitap karışık: 'Talebin alındı.' ve 'Yanıtın gönderildi.' (sen) aynı ekranda 'yanıt gelince zilden haber alırsınız' (siz). Terimler: 'Şikayet' ile 'Sorun' ayrımı kullanıcıya açıklanmıyor. — kanıt: features/support/messages.ts · dialog.basarili, detay.yanit.basarili, aciklama — öneri: 'Talebiniz alındı.' / 'Yanıtınız gönderildi.'; kategori seçeneklerine tek satır açıklama.
- [orta · tutarlilik] Gizlilik politikası tutarsız: canlı kart operatör kimliğini bilerek göstermiyor (spec §6.6, admin_id inmez) ama geçmiş kartı her satırda 'Yetkili: <e-posta>' yazıyor. — kanıt: features/support-session/api.ts · OKUL_KOLONLARI yorumu vs GecmisOturum.yetkiliEmail; components/gecmis-oturumlar-karti.tsx — öneri: Tek karar: okula operatör kimliği gösterilecek mi? Gösterilecekse canlı kartta da; gösterilmeyecekse 'Platform ekibi'.
- [düşük · gorsel] PlatformDestekKarti'nda en güvenli durum ('Salt-okuma') warning (turuncu) tonunda; riskli 'Düzenleme izni ver' ise yeşil birincil düğme, 'Reddet' ikincil — ağırlık yanlış tarafta. — kanıt: components/platform-destek-karti.tsx · modRozeti, düğmeler — öneri: Salt-okuma = neutral/info; iki karar düğmesi eşit ağırlıkta, 'izin ver' secondary + onay diyalogu.
- [düşük · gorsel] Öncelik düz metin ('Düşük/Normal/Yüksek'): 'Yüksek' bir talep listede diğerlerinden ayrışmıyor; taranırken acil talep fark edilmiyor, satırdaki tek meta bilgi aynı gri 12px. — kanıt: apps/web/src/routes/settings/abonelik/destek.tsx · M.oncelikEtiketi satırı — öneri: 'Yüksek' için ikon + vurgulu metin (ya da öncelik yerine 'işleyiş durdu' etiketi).

**Yeniden düzenleme fırsatları:**

- ≥lg'de iki bölmeli düzen: solda talep listesi + Açık/Kapalı filtresi, sağda seçili talebin yazışması (mobilde liste → detay mevcut rotalarla; bunun için settings kabuğunda layout route gerekir — SettingsShell notundaki 'layout route AÇILMADI' kararı güncellenmeli).
- 'Platform erişim kaydı' katlı bölümü talebin altında; aktif oturum varken otomatik açık.
- Boş durum: ikon + 'Sorununuzu birkaç cümleyle anlatın' + örnek başlık çipleri (tıklayınca diyaloğun başlığı dolar) + birincil düğme.
- Yeni talep: Konu türü dört açıklamalı radyo-kart; öncelik yerine 'işleyiş durdu' kutusu; en çok 3 görsel + yapıştır; sayfa adresi ve tarayıcı bilgisi otomatik eklensin.
- Talep başlığında yanıt süresi beklentisi ve kanal listesi (e-posta adresi metin olarak + kopyala).
- Durum zaman çizgisi: Açıldı → Yanıt geldi → Kapandı.

**Görüntü notları:** 1280 açık: üstte 'Geçmiş destek oturumları' kartı (boş), altında 'Destek talepleri' kartı: yeşil 'Yeni destek talebi', krem segment 'Açık\|Kapalı\|Tümü', ortada kalın tek cümlelik boş durum; GrupSeridi ile Tabs aynı krem segment görünümünde. 768: düğme iki satıra sarıyor. 375: açıklama, düğme, filtre, boş durum alt alta, sayfa 950 px. Koyu: kart kenarlıkları görünmez, seçili sekme ('Açık') ile pasifler arasında fark neredeyse yok, birincil düğme açık yeşil (8.62:1 iyi). KORUNACAKLAR: okunmamış yanıt noktasının sr-only metinle verilmesi, kategori etiketinin accent pil (durum tonu değil), canlı oturum kartının hata durumunda kaybolmaması, destek oturumunda yazma kilidinin görünür gerekçesi, tek h1.

### /settings/abonelik/destek/:id — Abonelik ve Destek

**Roller:** owner (Kurucu) ve admin (Yönetici) — org.settings, teacher: yetkisiz; accounting/parent guard ile yönlenir, Süresi dolmuş okulda da açılır (önek muafiyeti) · **Amaç:** Tek destek talebinin yazışmasını okuma, yanıt yazma, görsel ekleme ve talebi kapatma ekranı. Açılışta okundu damgası vurulur; sorgu 30 sn'de bir tazelenir (Realtime yok).

**Dosyalar:** `apps/web/src/routes/settings/abonelik/destek-detay.tsx`, `apps/web/src/features/support/api.ts`, `apps/web/src/features/support/messages.ts`, `apps/web/src/features/support/attachment-api.ts`, `apps/web/src/features/support/components/yazisma-listesi.tsx`, `apps/web/src/features/support/components/ek-onizleme.tsx`, `apps/web/src/features/support/zaman.ts`, `apps/web/src/features/settings/components/settings-shell.tsx`, `packages/shared/src/support.ts`

**Başlık şeridi:** açıklama yok; eylemler: —

**Gezinme:** sekmeler Abonelik · Destek (aktif) (SayfaSeridi + GrupSeridi (rota alt gezinmesi; alt rotada 'Destek' aktif kalır)); alt gezinme: 'Destek taleplerine dön' (ArrowLeft bağlantısı)

**Bölümler (sırayla):**

1. KonumCubugu + H1 + arama + şeritler
2. 'Destek taleplerine dön' bağlantısı
3. Talep kartı: başlık (H2), kategori accent pili, öncelik, 'Açılış: gg.aa.yyyy ss:dd', durum Badge, 'Talebi kapat'; ek yoksa ve açıksa 'Görsel ekle'
4. Ekli görsel kartı (imzalı URL önizleme, yeni sekmede aç)
5. Yazışma kartı: YazismaListesi (okul sağda krem, platform solda mor-tonlu) + kapalı notu ya da yanıt formu + destek oturumu kilit notu
6. ConfirmDialog 'Talebi kapat'

**Eylemler:**

- **Destek taleplerine dön** (link; Üst): Liste
- **Talebi kapat** (secondary; Talep kartı başlığı sağı (sm)): ConfirmDialog ('Evet, kapat') → close_support_ticket — koşul: Talep açıksa; destek oturumunda disabled
- **Görsel ekle** (secondary; Talep kartı içeriği (sm)): request-upload → yükleme → finalize (EF manage-support) — koşul: Ek yoksa, talep açıksa; destek oturumunda disabled
- **Görseli yeni sekmede aç** (link; Ekli görsel kartı): İmzalı URL (50 dk önbellek) — koşul: Ek varsa
- **Gönder** (primary; Yanıt formu (sağa hizalı)): reply_support_ticket; toast 'Yanıtın gönderildi.' — koşul: Boşluk dışı metin; kapalı talepte form yok; destek oturumunda disabled
- **Vazgeç / Evet, kapat** (danger; ConfirmDialog): Kapatmayı onayla/iptal
- **Tekrar dene** (primary; Hata durumu): Talebi yeniden çeker — koşul: Sorgu hatasında (bulunamadı dahil)

**Veri giriş alanları:**

- Yanıt › **Yanıt** (textarea, zorunlu): Kırpılmış boş olamaz; maxLength 4000 — Sayaç yok; kapalı talepte alan yok
- Ek › **Görsel ekle** (dosya): PNG/JPG ≤2 MB; tek ek, silme yok — Yanıta ek eklenemez

**Listeler:**

- **Yazışma** — sütunlar: Mesaj gövdesi (balon), Gönderen ('Siz' / 'Destek ekibi') · zaman; süzgeçler: —; sıralama: created_at artan; sayfalama: yok; kart dönüşümü: Balon listesi (max-w-xl); satır eylemleri: —

**Dört durum:** yükleniyor — 3 Skeleton (h-6, h-28, h-64); boş — Uygulanmaz (talep en az bir mesaj içerir); hata — EmptyState 'Talep yüklenemedi' + eşlenmiş hata metni + Tekrar dene ('Talep bulunamadı.' dahil); yetkisiz — UnauthorizedState (aynı destek metni)

**Bulgular:**

- [orta · ux] 'Talep bulunamadı' (yanlış/silinmiş bağlantı) yeniden denenebilir hata gibi sunuluyor: tek eylem 'Tekrar dene', listeye dönüş bağlantısı yalnız yüklü durumda. — kanıt: apps/web/src/routes/settings/abonelik/destek-detay.tsx · detayQuery.isError dalı; features/support/api.ts (bulunamadi) — öneri: Hata ekranına 'Destek taleplerine dön' ekle; bulunamadıda 'Tekrar dene' gizle.
- [orta · gorsel] Mor iki farklı anlamda: kategori pili (accent-purple, 'Sorun') ve platform ekibinin mesaj balonu aynı mor tonda. Okulun kendi balonu krem (#FAF8F5) beyaz kartta neredeyse seçilmiyor; gönderen ayrımı yalnız konum ve küçük etikette. — kanıt: features/support/components/yazisma-listesi.tsx · TARAF_SINIFI; routes/settings/abonelik/destek-detay.tsx · kategori pili — öneri: Balonlarda gönderen baş harfli avatar + nötr/kenarlıklı iki ton; mor yalnız kimlik için kalsın.
- [orta · ux] Ek kısıtları dar: tek görsel, yanıta ek yok, silme yok, yalnız PNG/JPG; destek talebinde ekran görüntüsü çoğu zaman birkaç tane gerekir. Yanıt alanında karakter sayacı yok (4000'de sessiz kesilir). — kanıt: SUPPORT_ATTACHMENT_TYPES, SUPPORT_BODY_MAX (packages/shared/src/support.ts); destek-detay.tsx — öneri: Yanıta ek, birden çok görsel (üst sınır 3), yapıştırma, 3500+ karakterde sayaç.
- [düşük · islev] Okundu damgası yalnız açılışta (mount) vurulur; sayfa açıkken 30 sn'lik yoklamayla gelen yeni platform yanıtı okunmuş sayılmaz, liste ve zilde okunmamış kalır (olası). — kanıt: destek-detay.tsx · useEffect okunduIsaretle (hazir, ticketId); refetchInterval 30_000 — öneri: Yeni mesaj gelince (messages.length artınca) markSupportTicketRead çağır; 'Yeni yanıt geldi' ince bandı göster.

**Yeniden düzenleme fırsatları:**

- Üst başlık: talep başlığı + durum zaman çizgisi (Açıldı · Yanıt geldi · Kapandı) + 'Tahmini yanıt' satırı; kapatma kebap menüsünde.
- Sohbet balonları: avatar baş harfi ('Siz', 'Destek'), okul sağda kenarlıklı nötr, platform solda hafif accent; zaman gruplama.
- Yapışık yanıt çubuğu + ek ekleme (sürükle/yapıştır, en çok 3 görsel) + karakter sayacı.
- ≥lg'de liste-detay iki bölme (destek sayfası önerisiyle birlikte).

**Görüntü notları:** Görüntü yok (veri gerekir). Kod: üç kart (talep, ek, yazışma) tek sütunda max-w-3xl; balonlar max-w-xl. KORUNACAKLAR: kapatmada ConfirmDialog, ek yüklemenin talep açıldıktan sonra yapılıp düşerse talebin açık kalması, destek oturumunda yazma kilidinin görünür notu, ek için imzalı URL, okundu damgası + zil invalidasyonu.

### /onboarding — Okulunu Kur

**Roller:** Oturumlu, hiçbir okula üye olmayan kullanıcı (yeni okul sahibi adayı); üyeliği olan kullanıcı '/' adresine döner (G48 tek okul kuralı), AppShell/AuthLayout dışı tam sayfa; MfaChallengeGate ve giriş sonrası kapının içinde · **Amaç:** Üç adımda okulu kurar: Okul Bilgileri → İlk Sınıflar → Öğretmen Davetleri; son adımda tek Edge Function çağrısıyla okul, eğitim yılı, sınıflar ve davetler oluşturulur, 30 günlük deneme başlar. Başarı ekranı davet bağlantılarını kopyalatır.

**Dosyalar:** `apps/web/src/routes/onboarding.tsx`, `apps/web/src/features/onboarding/components/stepper.tsx`, `apps/web/src/features/onboarding/components/organization-step.tsx`, `apps/web/src/features/onboarding/components/classes-step.tsx`, `apps/web/src/features/onboarding/components/invitations-step.tsx`, `apps/web/src/features/onboarding/components/success-step.tsx`, `apps/web/src/features/onboarding/api.ts`, `apps/web/src/features/onboarding/messages.ts`, `packages/shared/src/onboarding.ts`, `apps/web/src/components/layout/public-tema-dugmesi.tsx`, `apps/web/src/routes/giris-sonrasi-kapi.tsx`, `apps/web/src/routes/router.tsx`

**Başlık şeridi:** açıklama yok; eylemler: —

**Gezinme:** sekmeler 1 Okul Bilgileri · 2 İlk Sınıflar · 3 Öğretmen Davetleri (yok (Stepper salt görsel; tıklanamaz; Geri/Devam düğmeleri)); alt gezinme: Yok; çıkış/oturum kapatma bağlantısı da yok. Başarıda 'Genel Durum’a git' ('/').

**Bölümler (sırayla):**

1. Dış iskelet: tema pili (sağ üst) + max-w-2xl kart + yerel Toaster
2. Karar bekleme/yükleme: aynı kart içinde 3 Skeleton ya da üyelik hatası EmptyState
3. Stepper: üç yuvarlak numara (aktif sage, biten accent, bekleyen çerçeveli) + etiket + ara çizgi
4. Adım 1 — Okul Bilgileri: H2 + açıklama; Okul Adı*, Şehir*, Telefon, Adres; Devam
5. Adım 2 — İlk Sınıflar: H2 + açıklama; Eğitim Yılı*; sınıf satırları (Sınıf Adı*, Yaş Grubu, Kapasite, 'Sınıfı Kaldır'); 'Sınıf Ekle'; Geri · Devam
6. Adım 3 — Öğretmen Davetleri: H2 + açıklama; davet satırları (E-posta, 'Daveti Kaldır'); 'Davet Ekle'; Geri · Atla · Okulu Kur
7. Başarı: H2 'Okulunuz hazır. 30 günlük deneme başladı.'; davet varsa 'Davet bağlantıları' + açıklama + e-posta/bağlantı satırları + 'Bağlantıyı Kopyala'; 'Genel Durum’a git'
8. 'zaten-uye' durumu: EmptyState 'Bu hesap zaten bir okula bağlı' + 'Genel Durum’a git'

**Eylemler:**

- **Devam** (primary; Adım 1 ve 2 sağ alt): Adım verisini üst durumda tutar, sonraki adıma geçer — koşul: Zod geçerliyse
- **Geri** (secondary; Adım 2 ve 3 sol alt): Önceki adım (o adımda henüz 'Devam'lanmamış girişler atılır) — koşul: Gönderim sürerken disabled
- **Sınıf Ekle** (secondary; Adım 2 liste altı): Boş sınıf satırı ekler
- **Sınıfı Kaldır** (secondary; Her sınıf satırı altı): Satırı siler (onaysız)
- **Davet Ekle / Daveti Kaldır** (secondary; Adım 3): E-posta satırı ekler/siler
- **Atla** (secondary; Adım 3 sağ alt): Davetsiz KURULUMU başlatır (create-organization çağrısı) — koşul: Gönderim sürerken loading
- **Okulu Kur** (primary; Adım 3 sağ alt): Davetlerle birlikte create-organization; başarıda üyelik sorgusu invalidate + başarı ekranı — koşul: E-postalar geçerliyse
- **Bağlantıyı Kopyala** (secondary; Başarı ekranı, her davet satırı (sm)): Davet bağlantısını panoya kopyalar; toast — koşul: Davet varsa
- **Genel Durum’a git** (primary; Başarı ekranı / 'zaten-uye' (tam genişlik)): navigate('/')
- **Tekrar dene** (primary; Üyelik hatası EmptyState): Üyelik sorgusunu yeniler — koşul: Hatada
- **Gündüz / Gece (tema pili)** (ghost; Sağ üst): Tema

**Veri giriş alanları:**

- Adım 1 › **Okul Adı** (metin, zorunlu): kırp, min 3 ('Okul adı en az 3 karakter olmalı') — Açıklama: 'Panelde ve davet e-postalarında görünecek ad.'
- Adım 1 › **Şehir** (metin, zorunlu): kırp, min 2 ('Şehir gerekli') — Serbest metin (il listesi yok)
- Adım 1 › **Telefon** (telefon): Yok — type=tel; biçim/uzunluk denetimi yok
- Adım 1 › **Adres** (metin): Yok — Tek satır Input
- Adım 2 › **Eğitim Yılı** (metin, zorunlu): Yalnız en az bir sınıf varken YYYY-YYYY zorunlu ('Eğitim yılı 2026-2027 biçiminde olmalı') — Etiket 'zorunlu' işaretli ama sınıf yoksa doğrulanmaz; varsayılan Ağustos eşiğiyle hesaplanır
- Adım 2 › **Sınıf Adı** (metin, zorunlu): kırp, min 1 ('Sınıf adı gerekli') — Satır başına
- Adım 2 › **Yaş Grubu** (metin): Yok — Serbest metin ('örn. 3-4 yaş'); shared yas-grubu seçenekleri kullanılmıyor
- Adım 2 › **Kapasite** (sayı): Pozitif tam sayı ('Kapasite pozitif olmalı'); boş = undefined — Metin kutusu: inputMode/type=number yok (mobilde harf klavyesi)
- Adım 3 › **E-posta (öğretmen)** (e-posta): emailSchema; satır eklenmişse geçerli olmalı — Satır başına; rol sabit öğretmen

**Listeler:**

- **Sınıf satırları** — sütunlar: Sınıf Adı, Yaş Grubu, Kapasite; süzgeçler: —; sıralama: Ekleme sırası; sayfalama: yok; kart dönüşümü: Her sınıf kendi kartı; üç alan HER genişlikte alt alta (≈280 px/sınıf); satır eylemleri: Sınıfı Kaldır
- **Davet satırları** — sütunlar: E-posta; süzgeçler: —; sıralama: Ekleme sırası; sayfalama: yok; kart dönüşümü: Satır kartı: alan + 'Daveti Kaldır' yan yana (items-end); satır eylemleri: Daveti Kaldır
- **Oluşturulan davet bağlantıları** — sütunlar: E-posta + ham bağlantı, Bağlantıyı Kopyala; süzgeçler: —; sıralama: Gönderim sırası; sayfalama: yok; kart dönüşümü: <sm alt alta, sm+ yan yana; satır eylemleri: Bağlantıyı Kopyala

**Dört durum:** yükleniyor — Üyelik kararı verilene dek kart içinde 3 Skeleton (role=status); gönderimde düğmeler loading; boş — Sınıf ve davet adımları isteğe bağlıdır (boş listeyle geçilir); davetsiz kurulumda başarı ekranında davet bölümü hiç çizilmez; hata — Üyelik okunamazsa EmptyState 'Okul bilgisi yüklenemedi' + Tekrar dene (fail-closed); gönderim hatası YALNIZ toast (gecersiz_girdi / yetkisiz / genel); zaten_uye sayfa içi EmptyState; yetkisiz — Uygulanmaz (üyelikli kullanıcı '/' adresine yönlenir; oturumsuz → /login)

**Bulgular:**

- [yüksek · ux] Sihirbazda çıkış/oturum kapatma yolu yok (yalnız tema pili): yanlış hesapla (ör. Google'da yanlış hesap) girmiş kullanıcı sihirbazın içinde mahsur; /no-organization'da bulunan 'Çıkış Yap' burada yok. — kanıt: apps/web/src/routes/onboarding.tsx (yalnız PublicTemaDugmesi); features/auth/messages.ts · noOrganization.cikis — öneri: Sağ üstte 'Hesap: x@y · Çıkış yap' bağlantısı.
- [orta · islev] 'Geri' girilmiş veriyi siliyor: adım verisi yalnız 'Devam'da üst duruma yazılıyor. Adım 2'de eklenen sınıf satırları ve adım 3'te yazılan e-postalar Geri'ye basınca yok oluyor (adım 3 değerleri üstte hiç tutulmuyor); sayfa yenilemede tüm giriş kaybı. — kanıt: apps/web/src/routes/onboarding.tsx · handleClassesNext / InvitationsStep onBack (defaultValues verilmiyor); classes-step.tsx — öneri: Her adımın değerini form.watch ile anlık üst duruma yaz; oturum süresince sessionStorage taslağı.
- [orta · ux] Geri dönüşsüz gönderim son adımda özetsiz: 'Atla' ile 'Okulu Kur' aynı kurulumu başlatıyor ('Atla' etiketi kurulumu başlattığını söylemiyor); adım 2 metni 'atlayabilirsiniz' dese de orada 'Atla' yok, adım 3'te iki düğme var. — kanıt: apps/web/src/features/onboarding/components/invitations-step.tsx · atla / okuluKur; classes-step.tsx; ONBOARDING_METIN.siniflar.aciklama — öneri: Adım 4 'Özet' (okul, şehir, sınıflar, davetler) + tek 'Okulu kur'; adım 3'te 'Şimdilik davet göndermeden kur' ikincil bağlantısı.
- [orta · ux] Eğitim Yılı alanı 'zorunlu' işaretli ama sınıf eklenmediğinde doğrulanmıyor; sınıf yokken de ekranın tepesinde duruyor ve ne işe yaradığı anlaşılmıyor. — kanıt: packages/shared/src/onboarding.ts · classesStepSchema superRefine; classes-step.tsx · required — öneri: Alanı yalnız ≥1 sınıf varken göster ya da 'Eğitim yılı 2026–2027 · Değiştir' çipine indir.
- [orta · ux] Sınıf satırı üç alanı alt alta yığıyor (≈280 px/sınıf): beş sınıf ≈1400 px; yaş grubu serbest metin (shared yas-grubu seçenekleri var), kapasite metin kutusu (sayısal klavye açılmıyor), hazır sınıf adı önerisi yok. — kanıt: apps/web/src/features/onboarding/components/classes-step.tsx; packages/shared/src/yas-grubu.ts — öneri: Satır ızgarası (ad \| yaş grubu Select \| kapasite number) + 'Papatyalar, Kelebekler…' hızlı ekleme çipleri; kapasite inputMode='numeric'.
- [orta · ux] Başarı ekranı davetleri ham URL listesiyle veriyor: 'Davet bağlantıları — e-posta gönderimi yakında; şimdilik bağlantıyı kopyalayıp öğretmeninize iletin.' (başlığın aynı sözcükleriyle başlıyor), tüm bağlantıları tek seferde kopyalama/WhatsApp paylaşımı yok; sonraki adım önerisi yok, tek düğme 'Genel Durum’a git'. — kanıt: apps/web/src/features/onboarding/components/success-step.tsx; ONBOARDING_METIN.basari.davetAciklama — öneri: 'Tümünü kopyala' + 'WhatsApp ile paylaş' (wa.me metin bağlantısı); 'Sonraki adımlar' (öğrenci ekle, veli davet et, yoklama al) üç kısayol.
- [orta · metin] Hitap karışık: H1 ve düğme 'Okulunu Kur' (sen) ile 'Okulunuzun temel bilgilerini girin', 'Okulunuz hazır' (siz). Başarı ekranında sayfa H1'i hâlâ 'Okulunu Kur'; adım H2'leri stepper etiketleriyle aynı ('Okul Bilgileri' ×2). — kanıt: features/onboarding/messages.ts · baslik, adimlar, organizasyon.baslik; routes/onboarding.tsx — öneri: H1 'Okulunuzu kuralım' (başarıda 'Okulunuz hazır'); adım H2'sini kaldır ya da stepper etiketini kısalt.
- [orta · erisilebilirlik] Stepper dar ekranda: ol flex, etiketler kırılabilir ve bağlantı çizgileri sıkışabilir; 375 px'te kart içi genişlik ≈295 px'e karşılık üç etiket + çizgiler (kod üzerinden çıkarım — görüntü yok). Liste adı/'Adım 2/3' metni yok; aria-current var. — kanıt: apps/web/src/features/onboarding/components/stepper.tsx — öneri: <sm'de 'Adım 2/3 · İlk Sınıflar' tek satır + ilerleme çubuğu; ol'a aria-label.
- [orta · islev] Gönderim hatası yalnız toast ile bildiriliyor (G42 K3: mobilde kayboluyor); okul oluşturma gibi kritik adımda inline hata yok. — kanıt: apps/web/src/routes/onboarding.tsx · handleInvitationsNext catch → toast.error(mapOnboardingError) — öneri: Son adımda FormHata benzeri kalıcı hata alanı + 'Tekrar dene'.
- [düşük · ux] Şehir serbest metin ('İstanbul/istanbul/İst.') → ileride raporlama ve arama tutarsızlığı; telefon alanında biçim/uzunluk denetimi yok. — kanıt: packages/shared/src/onboarding.ts · organizationStepSchema; organization-step.tsx — öneri: 81 il seçimi (aranabilir Select), telefon için 10–11 hane maskesi.

**Yeniden düzenleme fırsatları:**

- ≥lg iki sütun: solda dikey adım listesi (biten adımda girilen değerin özeti ve 'Düzenle'), sağda form; <lg üstte 'Adım 2/3' + ilerleme çubuğu. Sağ üstte hesap e-postası ve 'Çıkış yap'.
- Adım 1: Şehir aranabilir il seçici, telefon maskesi; sağda canlı 'Okulunuz böyle görünecek' önizleme kartı (okul adı, şehir, sınıf sayısı).
- Adım 2: hızlı sınıf çipleri, satır ızgarası (ad \| yaş grubu seçici \| kapasite), eğitim yılı çipi; sınıf sayısı özeti.
- Adım 3: çoklu e-posta yapıştırma (virgül/satır), 'Şimdilik davet göndermeden kur' ikincil bağlantısı; sonra 'Özet' adımı ve tek 'Okulu kur'.
- Başarı: büyük 'Okulunuz hazır' + deneme bitiş tarihi çipi, davet bağlantıları için 'Tümünü kopyala/WhatsApp', üç sonraki adım kartı (Öğrenci ekle, Veli davet et, Yoklama al).
- Girişler üst durumda anlık saklanır; Geri veri kaybettirmez; hata kalıcı alanda gösterilir.

**Görüntü notları:** Görüntü yok (oturumlu üyeliksiz kullanıcı gerekir). Kod ve token'lardan: 672 px'lik beyaz kart nane zeminde, Stepper'da aktif adım sage (beyaz numara 3.37:1), her adımın H2'si stepper etiketini tekrar ediyor, alanlar tek sütun ve 12px etiketli; 375'te sınıf satırları uzun dikey yığın. KORUNACAKLAR: G48 tek okul kuralı ve sayfa içi 'zaten üye' ekranı (yönlendirme + kaybolan toast hatası giderildi), üyelik okunamazsa fail-closed hata, çift gönderimi önleyen tek loading bayrağı, bağlantı kopyalama hata toast'ı, tek h1, davetsiz kurulumda boş davet kartının hiç çizilmemesi.

### /login — Giriş Yap

**Roller:** anonim (oturumsuz) — oturumlu kullanıcı RedirectIfAuth ile 'from' ya da '/' adresine atılır, Rol kartları: Yönetici (owner+admin) · Öğretmen · Muhasebe · Veli — yalnız arayüz bağlamı, yetki organization_members'tan gelir · **Amaç:** Okul personeli ve velilerin e-posta + şifre (ya da Google) ile girdiği tek kapı. Sol/alt marka paneli ürünü tanıtır; sağdaki form sütunu rol kartı, Google, e-posta/şifre, 'Beni hatırla', Turnstile ve yasal altbilgiyi taşır. Platform ekibi /admin/login'i kullanır.

**Dosyalar:** `apps/web/src/routes/auth/login.tsx`, `apps/web/src/components/layout/auth-split-layout.tsx`, `apps/web/src/components/layout/public-tema-dugmesi.tsx`, `apps/web/src/components/layout/platform-duyuru-seridi.tsx`, `apps/web/src/features/auth/messages.ts`, `apps/web/src/features/auth/giris-rolleri.ts`, `apps/web/src/features/auth/api.ts`, `apps/web/src/features/auth/components/sifre-alani.tsx`, `apps/web/src/features/auth/components/form-hata.tsx`, `apps/web/src/features/auth/components/sosyal-giris.tsx`, `apps/web/src/features/auth/components/turnstile-widget.tsx`, `apps/web/src/features/legal/components/hukuk-altbilgi.tsx`, `packages/shared/src/auth.ts`, `apps/web/src/routes/router.tsx`, `apps/web/src/routes/guards.tsx`

**Başlık şeridi:** açıklama var — "PageHeader yok. H1 'Giriş Yap' + 'Rolünüzü seçin; panel size göre şekillenir.'; rol seçilince H1 yanında küçük renkli nokta."; eylemler: —

**Gezinme:** sekmeler — (yok); alt gezinme: Bağlantılar: 'Şifremi unuttum' (/forgot-password), 'Okul hesabı aç' (/register), ön kayıt cümlesi (/on-kayit; form sütununda lg altında, panelde lg üstünde — hep tek kopya görünür), altbilgi: Aydınlatma Metni (/hukuki/aydinlatma, yeni sekme), Kullanım Koşulları (/hukuki/kosullar, yeni sekme), Destek (mailto). Üstte tema düğmesi.

**Bölümler (sırayla):**

1. [<lg] Mobil marka şeridi: logo + 'İLK ADIM PORTAL / OKUL YÖNETİM SİSTEMİ' + tema pili
2. [AuthSplitLayout] Platform duyuru şeridi (PlatformDuyuruSeridi hedef='giris'; yalnız aktif duyuru varken) — yalnız /login'de bulunur
3. [lg+] Form sütunu sağ üstte tema pili ('Gündüz'/'Gece')
4. H1 + açıklama + seçili rol noktası
5. Rol kartları (2×2 ızgara, 4 aria-pressed düğme): ikon rozeti + ad + tek satır açıklama
6. [VITE_GOOGLE_GIRIS=1] 'Google ile devam et' + ayırıcı 'veya e-postanızla giriş yapın' (formun dışında)
7. Form: E-posta*, Şifre* (göster/gizle), 'Beni hatırla' + 'Şifremi unuttum', [Turnstile + durum satırı], FormHata, ana düğme
8. [<lg] Ön kayıt cümlesi bağlantısı
9. 'Hesabınız yok mu? Okul hesabı aç'
10. Güven satırı 'KVKK uyumlu · Kimlik verileri şifreli'
11. HukukAltbilgi (lazy)
12. Marka paneli (aside; <lg'de formun ALTINDA, lg+'da solda): [lg+] logo satırı; altın yıl etiketi '2026–2027 EĞİTİM–ÖĞRETİM YILI' + 'Kayıtlar açık' çipi; H2 'Kayıttan kuraya, kuradan günlük takibe — hepsi tek panelde'; iki paragraf; 'NASIL ÇALIŞIR?' 4 adım (Başvuru · Kura · Kayıt · Günlük Takip); [lg+] ön kayıt bağlantısı

**Eylemler:**

- **Yönetici / Öğretmen / Muhasebe / Veli (rol kartı)** (ghost; Rol kartı ızgarası): Rolü aç/kapa (aynı karta tekrar tıklamak seçimi kaldırır); localStorage'a yazılır; ana düğmenin etiketi ve rengi değişir; sunucuya GİTMEZ — koşul: Her zaman; seçim zorunlu değil
- **Google ile devam et** (secondary; Rol kartları ile form arası): signInWithOAuth(google, prompt=select_account); bekleyen rol işareti sessionStorage'a — koşul: VITE_GOOGLE_GIRIS=1
- **Şifreyi göster / Şifreyi gizle** (ikon; Şifre alanı içi (ham button, design-guard istisnası)): Parolayı aç/kapa
- **Beni hatırla** (ghost; Form, şifre altı (checkbox)): Yalnız e-postayı localStorage'a yazar/siler; oturum kalıcılığı ayrıdır
- **Şifremi unuttum** (link; Beni hatırla satırının sağı): /forgot-password
- **Giriş Yap / <Rol> Olarak Giriş Yap** (primary; Form sonu (tam genişlik; rol seçiliyse rol rengiyle dolu)): signInWithPassword; başarıda from ?? '/'; doğrulanmamış e-postada /verify-email; hatada FormHata + şifreye odak — koşul: Turnstile açıksa token gelene dek disabled
- **Okul hesabı aç** (link; Form altı): /register
- **Henüz kayıtlı öğrenciniz yok mu? Ön kayıt başvurunuzu buradan yapabilirsiniz.** (link; Form sütunu (<lg) / marka paneli (lg+)): /on-kayit
- **Gündüz / Gece (tema pili)** (ghost; Sağ üst / mobil şerit): Açık-koyu tema; aria-pressed + aria-label 'Temayı değiştir'
- **Aydınlatma Metni · Kullanım Koşulları · Destek** (link; Altbilgi): İki yasal sayfa yeni sekmede; Destek mailto

**Veri giriş alanları:**

- Giriş formu › **E-posta** (e-posta, zorunlu): emailSchema: kırp+küçük harf+geçerli e-posta ('Geçerli bir e-posta adresi girin'); gönderimde doğrulanır — autoComplete=username; Beni hatırla ile ön-dolu gelir; boşsa autoFocus
- Giriş formu › **Şifre** (özel, zorunlu): min 1 karakter ('Şifre gerekli'); sunucu: invalid_credentials → 'E-posta veya şifre hatalı.' — SifreAlani (göster/gizle), autoComplete=current-password, enterKeyHint=go; e-posta ön-doluysa autoFocus şifrede
- Giriş formu › **Beni hatırla** (checkbox): — — Etiket oturum izlenimi verir ama yalnız e-posta saklanır
- Giriş formu › **Rol kartı** (radio): — — Toggle düğmeler (aria-pressed); localStorage anaokulu.secilen-giris-rolu; güvenlik sınırı değil
- Giriş formu › **Turnstile doğrulaması** (özel, zorunlu): Token olmadan gönderilemez; tek kullanımlık, her hatada sıfırlanır; yüklenemezse ayrı hata metni — Yalnız VITE_TURNSTILE_SITE_KEY varken; 'theme' parametresi verilmiyor

**Listeler:**

- **Rol kartları** — sütunlar: İkon rozeti, Rol adı, Tek satır açıklama; süzgeçler: —; sıralama: Sabit: Yönetici, Öğretmen, Muhasebe, Veli; sayfalama: yok; kart dönüşümü: 2×2 ızgara her genişlikte; satır eylemleri: Seç / seçimi kaldır

**Dört durum:** yükleniyor — Sayfa düzeyi iskelet yok (G28 Kart A istisnası); ana düğme loading (Loader2 + sr-only 'Yükleniyor'); Turnstile beklerken 'Güvenlik doğrulaması tamamlandığında düğme aktifleşir.'; boş — Uygulanmaz; hata — FormHata (role=alert) ana düğmenin üstünde: yanlış bilgi, ağ ('Sunucuya ulaşılamadı…'), hız sınırı ('5 dakika bekleyin'), bakım/destek oturumu kilidi; Google hatası düğme altında; doğrulama aracı hataları kırmızı satır; şifre alanına odak iadesi; yetkisiz — Uygulanmaz (oturumlu kullanıcı yönlendirilir)

**Bulgular:**

- [yüksek · ux] Rol kartları, kimlik doğrulamaya hiç girmeyen işlevsiz bir ara adım olarak formun önüne konmuş: dört büyük kart sütunun üst yarısını kaplıyor, e-posta alanı 1280 px'te y≈480'de başlıyor. Seçimin tek sonucu düğme rengi/etiketi ve yanlış kart seçilirse çıkan 'Hesabınız Kurucu olarak kayıtlı; size ait panel açıldı' mesajı — yani adımın kendi yarattığı sorun. 'Yönetici' kartı Kurucu+Yönetici'yi tek kartta topluyor; hesabı olmayan veli ise kartlardan hesap açmanın yolunu öğrenemiyor. — kanıt: apps/web/src/routes/auth/login.tsx · GIRIS_ROL_KARTLARI ızgarası; features/auth/giris-rolleri.ts başlık yorumu; AUTH_METIN.rolSecimi.uyusmazlik; tarama-acik/anonim/login-1280.jpeg, login-375.jpeg — öneri: Kartları kaldır; e-posta+şifre formu ilk sıraya gelsin. Rol bilgisine gerçekten ihtiyaç duyulan yer 'Hesabım yok / ilk kez giriyorum' bölümüdür: Veli ve öğretmen için 'Okulunuzun e-postayla gönderdiği davet bağlantısını açın', okul sahibi için 'Okul hesabı aç'. NOT: G14/G30-B1.3/G51 kullanıcı kararlarıyla eklendi; değiştirmek kullanıcıya düşer.
- [yüksek · erisilebilirlik] Form alanı ve onay kutusu kenarlığı beyaz kartta 1.24:1 (WCAG 1.4.11 için 3:1 gerekir): şifre alanı ve 'Beni hatırla' kutusu ekran görüntüsünde neredeyse görünmüyor. G101 yalnız düğme/araç çubuğu kenarlığını güçlendirdi; giriş formunun asıl kontrolleri kapsam dışı kaldı. — kanıt: apps/web/src/components/ui/input.tsx (inputVariants error:false → border-natural-border); checkbox.tsx; select.tsx; textarea.tsx; radio-group.tsx; tarama-acik/anonim/login-1280.jpeg — öneri: Alan kontrolleri için ≥3:1 yeni token (ör. --color-natural-field-border, açık #748B7D civarı / koyu #68786C — natural-border-strong değerleri zaten ölçülü); kart ve ayraç kenarlıkları değişmez; tests/kontrast.test.ts'e kapı eklenir. Kural notu: §9.2 token seti genişler.
- [yüksek · tutarlilik] Giriş ailesi iki farklı kabukta: /login tam-bleed iki sütun marka paneliyle, /register /forgot-password /reset-password /verify-email /invite ve /auth/* ise 384 px kartla boş nane zeminde. 'Okul hesabı aç'a tıklayan kullanıcı başka bir ürüne geçmiş gibi hissediyor; 1280 px'te kart ekranın üçte birini kaplıyor. — kanıt: apps/web/src/components/layout/auth-split-layout.tsx vs auth-layout.tsx; tarama-acik/anonim/register-1280.jpeg — öneri: Tek AuthShell: ≥lg iki sütun (kısaltılmış panel), <lg ince marka şeridi; kart genişliği ~448 px.
- [orta · erisilebilirlik] Uygulamanın en görünür düğmesi (birincil, açık tema) beyaz etiketle #12A150 üstünde 3.37:1 (15px/600 etiket için 4.5:1 gerekir). Rol kartı seçilince düğme 5.2–6.7:1 değer alıyor; yani varsayılan durum seçilmiş durumdan daha az erişilebilir. — kanıt: apps/web/src/components/ui/button.tsx · buttonVariants primary + kontrast notu; features/auth/giris-rolleri.ts dolguSinifi; hesap: scratchpad kontrast-p12.js — öneri: Birincil dolguyu natural-accent (#047857, 5.48:1) ya da yeni bir koyu sage ile değiştir; koyu tema (8.62:1) zaten uygun. Kural notu: K1 'prototip paleti bire bir' ve bilinçli AA-altı kararı kullanıcıya aittir.
- [orta · gorsel] Marka panelindeki gerçek içerik (eğitim yılı) altın renkte, 12px, aralıklı mono büyük harfle ve zeminle 1.92:1 kontrastta; yıl koda gömülü ('2026–2027') ve Eylül 2027'de bayatlayacak. 'Kayıtlar açık' çipi tenant-bağımsız bir platform girişinde hangi okulun kaydı olduğunu söylemiyor. — kanıt: apps/web/src/features/auth/messages.ts · marka.egitimYili, marka.canliCip; routes/auth/login.tsx · yil-golge; styles/app.css yil-golge yorumu — öneri: Etiketi kaldır ya da shared defaultAcademicYear ile üret ve okunur renge çek; 'Kayıtlar açık' çipini kaldır (okul kaydı bilgisi /on-kayit'e aittir).
- [orta · metin] Doğrulanamaz ya da bağlamsız iddialar: 'KVKK uyumlu · Kimlik verileri şifreli' (hukuki iddia; G31 notu eksik/yanıltıcı bilgi riskini anıyor), 'Yüzlerce aile, onlarca personel — tek okul paneli.', 'veliniz de gelişmeleri anında görsün'. — kanıt: apps/web/src/features/auth/messages.ts · login.guvenSeridi, marka.govde2, marka.govde1 — öneri: Kanıtlanabilir somut ifadeler (ör. 'Veriler AB'de, şifreli saklanır' hukuk onayıyla) ya da kaldırma.
- [orta · gorsel] 375 px'te mobil marka şeridinde alt başlık kesiliyor: 'OKUL YÖNETİM SİSTE…' (truncate + tema pilinin genişliği). — kanıt: apps/web/src/routes/auth/login.tsx · data-testid=giris-marka-seridi; tarama-acik/anonim/login-375.jpeg — öneri: Tema pili <sm'de ikon-only (metin sr-only), alt başlığa iki satır izni ya da kaldırma.
- [orta · ux] <1024 px'te pazarlama paneli (~740 px, 4 adımlı 'Nasıl çalışır?') formun VE yasal altbilginin altında duruyor; sayfa 375 px'te 1754 px'e uzuyor ve görev odaklı kullanıcıya değer katmıyor; ön kayıt bağlantısı iki kopya olarak yaşıyor. — kanıt: apps/web/src/routes/auth/login.tsx · MarkaPaneli; tarama-acik/anonim/login-375.jpeg, login-768.jpeg — öneri: lg altında paneli gösterme (şerit yeter) ya da tek paragrafa indir; ön kayıt bağlantısı tek yerde.
- [orta · erisilebilirlik] Tema düğmesinin görünür metni ('Gündüz'/'Gece' — mevcut durum) ile erişilebilir adı ('Temayı değiştir') uyuşmuyor (WCAG 2.5.3); aria-pressed ile eylem/durum karışıyor. — kanıt: apps/web/src/components/layout/public-tema-dugmesi.tsx; LAYOUT_METIN.tema — öneri: Görünür metni eylem yap ('Koyu tema'), adı onunla başlat; ya da anahtar (switch) semantiği.
- [orta · ux] 'Beni hatırla' yalnız e-postayı hatırlıyor; oturum zaten kalıcı. Etiket 'oturumda kal' sözü veriyor. — kanıt: apps/web/src/routes/auth/login.tsx · yazHatirlananEposta; features/auth/giris-rolleri.ts — öneri: Etiket 'E-postamı hatırla'.
- [düşük · gorsel] 'Yönetici' kartında ikon rozeti diğerlerinden büyük (size-10/size-9): aynı satırdaki iki kartın başlığı hizasız (Yönetici ≈4 px aşağıda). — kanıt: apps/web/src/routes/auth/login.tsx · buyuk = kart.id === 'yonetici'; tarama-acik/anonim/login-1280.jpeg — öneri: Tüm rozetler aynı boyut.
- [düşük · gorsel] Yasal altbilgi 375 px'te sarılınca ikinci satır '· Destek' diye başlıyor (sarkan ayırıcı nokta). Aynı kusur /forgot-password ve /register altbilgisinde de var. — kanıt: apps/web/src/features/legal/components/hukuk-altbilgi.tsx; tarama-acik/anonim/login-375.jpeg, forgot-password-375.jpeg — öneri: Ayırıcıyı kaldır, bağlantıları boşlukla ayır ya da dikey liste.
- [düşük · gorsel] Turnstile 'theme' parametresi verilmiyor (auto): uygulama koyu, işletim sistemi açıksa widget beyaz kutu olarak yapışık görünür. — kanıt: apps/web/src/features/auth/components/turnstile-widget.tsx · window.turnstile.render seçenekleri — öneri: theme: tema==='koyu' ? 'dark' : 'light' (useTheme).

**Yeniden düzenleme fırsatları:**

- Giriş formunu sütunun tepesine al: e-posta, şifre, tek birincil düğme ve altında 'Google ile devam et'; rol kartları yerine 'İlk kez mi giriyorsunuz?' açılır bölümü (veli/öğretmen: davet bağlantısı, okul sahibi: hesap aç).
- Marka panelini tek cümlelik değer önerisi + üç kısa madde + güven satırıyla daralt; 'Nasıl çalışır' 4 adımını ön kayıt/tanıtım sayfasına taşı; yılı dinamik yap ya da kaldır.
- Bütün ön-giriş sayfaları aynı AuthShell'i kullansın (≥lg iki sütun, <lg ince şerit); rota ağacı ve guard'lar değişmez.
- Form alanı için güçlü kenarlık token'ı ve birincil düğme için AA geçen dolgu (kural değişikliği: §9.2 token seti + kontrast kapıları).
- Etiketler 13–14 px: Label bileşeni 12px/600 yerine yeni bir text-label ölçeği (kural değişikliği: tipografi ölçeği 12px taban).
- Turnstile teması uygulama temasını izlesin; mobilde autofocus yalnız ince işaretçide.

**Görüntü notları:** 1280 açık: sol panel doygun yeşil (#0F8743) üstüne yaprak deseni, altın mono yıl etiketi ve 4 adımlı cam kart; sağda 24px başlık, 2×2 rol kartı, e-posta alanı odak halkasıyla çift çizgili, şifre alanı ve onay kutusu soluk. 768 ve 375: şerit→form→panel sırası; 375'te sayfa 1754 px (panel ~740 px), alt başlık kesik, altbilgi 'sarkan nokta'. Koyu tema anonim ekran görüntüsü yok; marka paneli koyu temada --color-sidebar #020617 üstüne ışıma katmanları alacağından AppShell koyu yan menüsünde görülen turkuaz→kahverengi geçişin burada da beklenmesi çıkarımdır. KORUNACAKLAR: satır içi sunucu hatası + odak iadesi, Google düğmesinin formun dışında olması, Turnstile'ın tembel/inert yüklenmesi, hız sınırı mesajlarının süre söylemesi, güvenli 'from' süzgeci, doğrulanmamış e-postada /verify-email yönlendirmesi, ağ/kimlik hatası ayrımı.

### /register — Okul Hesabı Aç

**Roller:** anonim — oturumlu kullanıcı RedirectIfAuth ile '/' adresine atılır, Hedef kitle: okul sahibi (owner adayı); veli/öğretmen davetle gelir · **Amaç:** Yeni okul sahibinin ad, e-posta ve şifreyle hesap açtığı ekran; hukuki iki onay (Aydınlatma okundu, Kullanım Koşulları kabul) formun parçasıdır. Başarıda hesap açılır, e-posta doğrulama sayfasına gidilir; okul bilgileri doğrulamadan sonra /onboarding'de toplanır.

**Dosyalar:** `apps/web/src/routes/auth/register.tsx`, `apps/web/src/components/layout/auth-layout.tsx`, `apps/web/src/features/auth/api.ts (signUpOwner)`, `apps/web/src/features/auth/messages.ts`, `apps/web/src/features/auth/components/sifre-alani.tsx`, `apps/web/src/features/auth/components/sosyal-giris.tsx`, `apps/web/src/features/auth/components/turnstile-widget.tsx`, `apps/web/src/features/legal/components/hukuk-onay-kutulari.tsx`, `apps/web/src/features/legal/components/platform-metin-modal.tsx`, `packages/shared/src/auth.ts`

**Başlık şeridi:** açıklama var — "'30 gün ücretsiz deneme — kredi kartı gerekmez.' (PageHeader yok; H1 + açıklama kartın içinde)"; eylemler: —

**Gezinme:** sekmeler — (yok); alt gezinme: 'Zaten hesabınız var mı? Giriş yap' (/login); AuthLayout altbilgisi: Aydınlatma Metni, Kullanım Koşulları, Destek; tema pili.

**Bölümler (sırayla):**

1. AuthLayout: tema pili, 64 px logo + ürün adı/alt başlığı (~200 px dikey)
2. H1 + açıklama
3. [VITE_GOOGLE_GIRIS=1] Google ile devam et + 'veya e-postayla hesap açın'
4. Form: Ad Soyad*, E-posta*, Şifre* (+ 'Şifre en az 10 karakter olmalı')
5. HukukOnayKutulari: 2 onay kutusu + her birinin yanında 'Oku' (modal)
6. [Turnstile + durum satırı]
7. FormHata
8. 'Hesap Oluştur' düğmesi
9. 'Zaten hesabınız var mı? Giriş yap'
10. Yasal altbilgi (main dışında)

**Eylemler:**

- **Hesap Oluştur** (primary; Form sonu (tam genişlik)): signUp (metaveri: ad, hukuki sürümler, kanal=register; emailRedirectTo → /auth/callback?tur=eposta&next=/onboarding); başarıda /verify-email — koşul: Turnstile açıksa token gelene dek disabled
- **Oku (Platform Aydınlatma Metni)** (ghost; Onay satırı sağı): Metni modalda açar (aria-label 'Platform Aydınlatma Metni metnini aç')
- **Oku (Kullanım Koşulları)** (ghost; Onay satırı sağı): Metni modalda açar
- **Google ile devam et** (secondary; Başlık altı): Google ile hesap açma/giriş — koşul: VITE_GOOGLE_GIRIS=1
- **Şifreyi göster / gizle** (ikon; Şifre alanı içi): Parolayı aç/kapa
- **Giriş yap** (link; Form altı): /login

**Veri giriş alanları:**

- Kayıt formu › **Ad Soyad** (metin, zorunlu): kırp, min 3 ('Ad Soyad en az 3 karakter olmalı') — autoComplete=name, spellCheck kapalı; autoCapitalize yok
- Kayıt formu › **E-posta** (e-posta, zorunlu): emailSchema; sunucu: user_already_exists → 'Bu e-posta ile bir hesap zaten var.' — autoComplete=username
- Kayıt formu › **Şifre** (özel, zorunlu): min 10 karakter; açıklama satırı sürekli görünür — autoComplete=new-password; güç göstergesi yok
- Kayıt formu › **Platform Aydınlatma Metni'ni okudum** (checkbox, zorunlu): true olmalı ('Devam etmek için onaylamalısın') — Etiket dışında 'Oku' düğmesi; hata satırı role=alert
- Kayıt formu › **Kullanım Koşulları'nı kabul ediyorum** (checkbox, zorunlu): true olmalı (aynı mesaj) — Sürümler istemciden metaveriye yazılır
- Kayıt formu › **Turnstile doğrulaması** (özel, zorunlu): Token yoksa gönderilemez — Yalnız site anahtarı varken

**Dört durum:** yükleniyor — Sayfa iskeleti yok (G28 istisnası); düğme loading; boş — Uygulanmaz; hata — FormHata: hesap zaten var, captcha reddi, hız sınırı (5 dk), ağ, e-posta gönderim sınırı (1 dk); e-postaya odak iadesi; Turnstile sıfırlanır; yetkisiz — Uygulanmaz

**Bulgular:**

- [yüksek · ux] Davetli veli/öğretmen girişteki 'Hesabınız yok mu? Okul hesabı aç' bağlantısına basıp buraya düşebilir; formda 'Okul sahibi değilseniz davet bağlantısını kullanın' uyarısı yok. Sonuç: yetim 'sahip' hesabı → /onboarding 'Okulunu Kur' ve G48'de belgelenen mükerrer okul örüntüsü. — kanıt: apps/web/src/routes/auth/register.tsx (yönlendirme metni yok); features/auth/messages.ts · register — öneri: H1 altına tek satır: 'Bu form okul sahipleri içindir. Davet aldıysanız e-postanızdaki bağlantıyı açın.' + davet bağlantısı yoksa destek yolu.
- [yüksek · erisilebilirlik] Hukuki onay kutuları 1.24:1 kenarlıkla neredeyse görünmez; etiket 'Oku' düğmesi yüzünden iki satıra sarıyor; 'Oku' ghost düğmesi altı çizili değil, etiket gibi okunuyor; erişilebilir ad 'Platform Aydınlatma Metni metnini aç' (metin/metni tekrarı); 1280'de hedef 47×32. — kanıt: apps/web/src/features/legal/components/hukuk-onay-kutulari.tsx; LEGAL_METIN.onay.okuAria; tarama-acik/anonim/register-768.jpeg; tarama-acik/metrics.json /register @1280 — öneri: Alan kenarlığı token'ı; etiket tek satır ('Aydınlatma Metni'ni okudum'), 'Metni oku' görünür bağlantı-düğme (altı çizili); aria-label '<başlık> aç'.
- [orta · ux] Akışın sonraki adımları görünmüyor: kayıt → e-posta doğrulama → okul kurulumu (3 adım) yazmıyor; kullanıcı 'Hesap Oluştur'dan sonra neyle karşılaşacağını bilmiyor. — kanıt: apps/web/src/routes/auth/register.tsx; tarama-acik/anonim/register-1280.jpeg — öneri: Düğme altında üç maddelik 'Sırada ne var?' (e-postanı doğrula · okul bilgilerini gir · 30 günlük denemeyi başlat) ya da ortak ilerleme göstergesi.
- [orta · metin] Onay hatası 'Devam etmek için onaylamalısın' ('sen' hitabı, ürün 'siz'/hitapsız) ve iki kutuda da aynı; hangi metnin eksik olduğunu söylemiyor. — kanıt: packages/shared/src/auth.ts · onayZorunlu — öneri: Kutuya özgü: 'Aydınlatma Metni'ni okuduğunuzu işaretleyin' / 'Kullanım Koşulları'nı kabul etmelisiniz'.
- [orta · ux] Parola kuralı yalnız tek cümle ('en az 10 karakter'); yazarken canlı kontrol/güç göstergesi yok, hata gönderimden sonra çıkıyor. 10 karakter alt sınırı teknik olmayan kullanıcı için sürpriz. — kanıt: apps/web/src/routes/auth/register.tsx · sifreAciklama; packages/shared/src/auth.ts · PASSWORD_MIN — öneri: Yazarken ilerleyen '10 karakter' işareti; üç sözcüklü parola ipucu; yapıştırmaya izin (zaten var).
- [orta · gorsel] AuthLayout'un 64 px logo + iki satır marka bloğu kartın üstünde ~200 px yer tutuyor: 375×667 ekranda H1 y≈281'de, 'Hesap Oluştur' düğmesi y≈817'de (katlama çizgisinin altında); 1280'de kart sayfanın üçte biri. — kanıt: apps/web/src/components/layout/auth-layout.tsx; tarama-acik/anonim/register-375.jpeg — öneri: <sm'de 32 px logo + ürün adı tek satır; kart üst boşluğu azalt.
- [düşük · tutarlilik] Aynı eylemin üç adı: link 'Okul hesabı aç', H1 'Okul Hesabı Aç', düğme 'Hesap Oluştur'. — kanıt: features/auth/messages.ts · login.kayitLink, register.baslik, register.submit — öneri: Link ve H1 'Okul hesabı aç', düğme 'Hesabı oluştur'.
- [düşük · gorsel] Açıklama satırı yetim kelimeyle kırılıyor ('… kredi kartı / gerekmez.'). — kanıt: tarama-acik/anonim/register-1280.jpeg — öneri: text-balance.

**Yeniden düzenleme fırsatları:**

- Kartı iki bölmeli yap: solda 'Hesabınızla neler yapacaksınız' kısa özet, sağda form (AuthShell).
- Formun üstüne kayıt-akış ilerlemesi: 1 Hesap · 2 E-posta · 3 Okul bilgileri.
- Tek onay satırı: 'Aydınlatma Metni'ni okudum, Kullanım Koşulları'nı kabul ediyorum' + iki metin bağlantısı (hukukçu onayı gerekir); aksi halde iki kutu ama tek satır etiketli.
- Parola alanında canlı kural işareti; 'Parola yöneticisi önerilen parolayı kullanabilir' ipucu.
- Okul sahibi olmayanlar için görünür çıkış: 'Davetiniz var mı?' bağlantısı.

**Görüntü notları:** 1280/768/375 açık: 384 px beyaz kart nane zeminde, üstte logo bloğu; etiketler 12px kalın, alanlar tek renk beyaz ve sınırsız gibi; iki onay kutusu soluk, etiketler iki satır, 'Oku' sade metin; birincil yeşil düğme tam genişlik. Google düğmesi bu çekimde bayrak kapalı olduğundan görünmüyor. Koyu tema görüntüsü yok. KORUNACAKLAR: kayıt sonrası otomatik giriş yapılmaması + e-posta doğrulama, kayıtta 'hesap zaten var' dürüst mesajı (K-G42-2), tek kullanımlık captcha sıfırlama, hukuki sürümlerin metaveriyle kaydı.

### /forgot-password — Şifremi Unuttum

**Roller:** anonim — oturumlu kullanıcı '/' adresine atılır, Platform ekibi de /admin/login'den buraya gelir · **Amaç:** E-posta adresini alıp şifre sıfırlama bağlantısı gönderir; hesap var/yok bilgisini sızdırmaz (her durumda aynı nötr başarı mesajı).

**Dosyalar:** `apps/web/src/routes/auth/forgot-password.tsx`, `apps/web/src/components/layout/auth-layout.tsx`, `apps/web/src/features/auth/api.ts (sendPasswordReset)`, `apps/web/src/features/auth/messages.ts`, `apps/web/src/features/auth/components/turnstile-widget.tsx`, `apps/web/src/features/auth/components/form-hata.tsx`, `packages/shared/src/auth.ts`

**Başlık şeridi:** açıklama var — "'E-posta adresinizi girin; şifre sıfırlama bağlantısı gönderelim.'"; eylemler: —

**Gezinme:** sekmeler — (yok); alt gezinme: 'Girişe dön' (/login) — form dalında ve başarı dalında

**Bölümler (sırayla):**

1. AuthLayout kabuğu
2. Form dalı: H1 + açıklama, E-posta*, [Turnstile], FormHata, 'Bağlantı Gönder', 'Girişe dön'
3. Başarı dalı: MailCheck ikonlu EmptyState (H1 'Bağlantı gönderildi') + 'Farklı bir adresle tekrar dene' + 'Girişe dön'

**Eylemler:**

- **Bağlantı Gönder** (primary; Form sonu): resetPasswordForEmail(redirectTo=/reset-password); başarıda nötr başarı ekranı — koşul: Turnstile açıksa token gelene dek disabled
- **Girişe dön** (link; Düğme altı (iki dalda)): /login
- **Farklı bir adresle tekrar dene** (secondary; Başarı ekranı): Forma döner (e-posta korunur, captcha sıfırlanır) — koşul: Başarı dalında

**Veri giriş alanları:**

- Şifre sıfırlama › **E-posta** (e-posta, zorunlu): emailSchema ('Geçerli bir e-posta adresi girin') — autoFocus, autoComplete=email
- Şifre sıfırlama › **Turnstile doğrulaması** (özel, zorunlu): Token olmadan gönderilemez — Yalnız site anahtarı varken

**Dört durum:** yükleniyor — Sayfa iskeleti yok (Kü12 istisnası); düğme loading; boş — Uygulanmaz; hata — FormHata: hız sınırı ('1 dakika bekleyin'), ağ, captcha; e-postaya odak; yetkisiz — Uygulanmaz

**Bulgular:**

- [orta · ux] Başarı ekranı yönlendirici bilgiden yoksun: girilen adres tekrar gösterilmiyor, bağlantının geçerlilik süresi ve 'spam klasörünü kontrol edin' yok, yeniden gönderme geri sayımı yok (verify-email'de var). 'Farklı bir adresle tekrar dene' yeniden gönderme ile adres düzeltmeyi tek düğmeye sıkıştırıyor. — kanıt: apps/web/src/routes/auth/forgot-password.tsx (gonderildi dalı); AUTH_METIN.forgot.gonderildiAciklama — öneri: 'a***@gmail.com adresine gönderildi (nötr: kayıtlıysa)'; 'Gelen kutusunu aç' kısayolları; 'Yeniden gönder (60 sn)' ve 'Adresi düzelt' ayrı eylemler.
- [düşük · metin] Büyük/küçük harf tutarsız: H1 'Şifremi Unuttum', aynı eylemin bağlantısı 'Şifremi unuttum'; düğme 'Bağlantı Gönder' (Title Case) iken yeni metinler cümle düzeninde. — kanıt: features/auth/messages.ts · forgot.baslik, login.sifreLink — öneri: Tek kural: düğme/başlıkta cümle düzeni ya da Title Case — sözlükte standartlaştır.
- [düşük · gorsel] AuthLayout dikey ortalı: sayfa kısaldıkça logo ve kart konumu değişiyor (tema pili register'da y≈37, forgot'ta y≈97); login→forgot→login gezintisinde içerik zıplıyor. — kanıt: tarama-acik/anonim/forgot-password-1280.jpeg vs register-1280.jpeg — öneri: Üstten hizalı sabit kabuk (AuthShell).

**Yeniden düzenleme fırsatları:**

- Başarı ekranını kısa bir durum kartına çevir: gönderilen adres (maskeli), geçerlilik süresi, 'Yeniden gönder' geri sayımı, posta sağlayıcısı kısayolları, 'Adresi düzelt'.
- Form dalında tek alan + tek düğme kalsın; 'Girişe dön' ikincil metin bağlantısı olarak sağ üstte (AuthShell başlık satırında).
- Nötr mesaj kararı korunur; yalnız kopya zenginleşir.

**Görüntü notları:** 1280/768/375 açık: kısa kart (≈330 px), e-posta alanı otomatik odak halkasıyla çift çizgili, yeşil tam genişlik düğme, altında 'Girişe dön'. 375'te altbilgi '· Destek' sarkan nokta. Başarı dalı ve koyu tema görüntüsü yok. KORUNACAKLAR: hesap var/yok sızdırmayan nötr mesaj, başarı sonrası formdan dönüş (e-posta korunur), captcha token'ının tek kullanımlık ele alınması.

### /reset-password — Yeni Şifre Belirle

**Roller:** Sıfırlama e-postasındaki bağlantıyla gelen (recovery oturumu açılmış) herkes, Oturumsuz ziyaretçi: 'Bağlantı geçersiz veya süresi dolmuş' dalı · **Amaç:** Şifre sıfırlama bağlantısından gelen kullanıcının yeni şifresini belirlemesi; başarıda toast ve '/' yönlendirmesi (oturum açık kalır).

**Dosyalar:** `apps/web/src/routes/auth/reset-password.tsx`, `apps/web/src/components/layout/auth-layout.tsx`, `apps/web/src/features/auth/api.ts (updatePassword)`, `apps/web/src/features/auth/messages.ts`, `apps/web/src/features/auth/components/sifre-alani.tsx`, `packages/shared/src/auth.ts`

**Başlık şeridi:** açıklama yok; eylemler: —

**Gezinme:** sekmeler — (yok); alt gezinme: Geçersiz bağlantı dalında 'Yeni bağlantı iste' (/forgot-password)

**Bölümler (sırayla):**

1. AuthLayout kabuğu
2. Yükleniyor: kart içi 3 Skeleton
3. Oturumsuz: EmptyState (H1 'Bağlantı geçersiz veya süresi dolmuş') + 'Yeni bağlantı iste'
4. Form: gizli username alanı (sr-only), Yeni Şifre* (+ kural), Şifre (Tekrar)*, FormHata, 'Şifreyi Güncelle'

**Eylemler:**

- **Şifreyi Güncelle** (primary; Form sonu): updateUser({password}); toast 'Şifreniz güncellendi.'; navigate('/') — koşul: Recovery oturumu varken
- **Yeni şifreyi göster / gizle · Şifre tekrarını göster / gizle** (ikon; İki alanın içi (ayrı aria-label)): Parolayı aç/kapa
- **Yeni bağlantı iste** (link; Geçersiz bağlantı dalı): /forgot-password — koşul: Oturum yoksa

**Veri giriş alanları:**

- Yeni şifre › **Yeni Şifre** (özel, zorunlu): min 10 karakter — autoComplete=new-password; açıklama 'Şifre en az 10 karakter olmalı'
- Yeni şifre › **Şifre (Tekrar)** (özel, zorunlu): Eşleşmeli ('Şifreler eşleşmiyor') — Etiket başka ekranlarda 'Yeni şifre (tekrar)'
- Yeni şifre › **Gizli kullanıcı adı** (e-posta): — — sr-only, aria-hidden; parola yöneticileri için

**Dört durum:** yükleniyor — Kart içi 3 Skeleton (oturum çözülürken); boş — Uygulanmaz; hata — FormHata (aynı şifre, zayıf şifre, ağ) + şifre alanına odak; geçersiz bağlantı ayrı EmptyState; yetkisiz — Oturumsuz = 'Bağlantı geçersiz veya süresi dolmuş'

**Bulgular:**

- [orta · ux] Hangi hesabın şifresinin değiştiği ekranda yok (e-posta yalnız sr-only alanda). Paylaşılan okul bilgisayarında başka bir oturum açıkken yanlış hesaba şifre yazma riski. — kanıt: apps/web/src/routes/auth/reset-password.tsx (gizli username alanı) — öneri: 'ornek@okul.com için yeni şifre belirleyin' satırı.
- [orta · ux] Sıfırlama sonrası diğer cihazlardaki oturumlar açık kalıyor; oysa G108'de Google ile ilk bağlanmada 'diğer oturumlar kapatılır'. Şifre sıfırlama çoğu zaman ele geçirme şüphesidir; koruma tutarsız. — kanıt: routes/auth/reset-password.tsx vs routes/auth/sifre-yenile.tsx · digerOturumlariKapat — öneri: Başarıda signOut({scope:'others'}) (ya da işaretli 'Diğer cihazlardan çıkış yap' seçeneği).
- [düşük · metin] Alan etiketleri sayfalar arasında farklı: 'Yeni Şifre' / 'Şifre (Tekrar)' burada; /auth/sifre-yenile'de 'Yeni şifre' / 'Yeni şifre (tekrar)'. — kanıt: features/auth/messages.ts · reset.yeniSifreEtiket, reset.sifreTekrarEtiket, sifreYenile.yeniSifreTekrar — öneri: Tek sözlük girdisi: 'Yeni şifre' / 'Yeni şifre (tekrar)'.

**Yeniden düzenleme fırsatları:**

- Başlık altına hesap satırı ve 'Şifreniz en az 10 karakter' canlı kural işareti; güç göstergesi.
- Başarı: 'Şifreniz güncellendi' ara durumu + 'Diğer cihazlardaki oturumları kapat' varsayılan işaretli kutu; ardından panele geçiş.
- Geçersiz bağlantı ekranında tek tıkla 'Yeni bağlantı gönder' (adres alanı ön-dolu).

**Görüntü notları:** Görüntü yok (anonim akışta recovery oturumu gerekir). Kod ve register ekranına benzerlikten çıkarım: iki şifre alanı, her biri kendi gözlük düğmesiyle, 12px etiket ve 1.24:1 kenarlık. KORUNACAKLAR: iki alan için ayrı aria-label'lı göster/gizle düğmeleri, parola yöneticisi için gizli kullanıcı adı alanı, hata sonrası odak iadesi.

### /verify-email — E-postanızı doğrulayın

**Roller:** Oturumdan bağımsız (AuthLayout dalı); kayıt sonrası ya da doğrulanmamış girişte state ile e-posta taşınır; doğrudan URL'de e-posta yok · **Amaç:** Kayıt sonrası 'doğrulama bağlantısı gönderdik' bilgisi ve 60 sn geri sayımlı yeniden gönderme; doğrulanmamış hesapla girişte de aynı sayfaya düşülür (G110).

**Dosyalar:** `apps/web/src/routes/auth/verify-email.tsx`, `apps/web/src/components/layout/auth-layout.tsx`, `apps/web/src/features/auth/api.ts (resendSignupEmail, dogrulamaDonusAdresi)`, `apps/web/src/features/auth/messages.ts`, `apps/web/src/features/auth/components/sosyal-giris.tsx (googleGirisAcikMi)`

**Başlık şeridi:** açıklama var — "EmptyState açıklaması: '<e-posta> adresine bir doğrulama bağlantısı gönderdik. Gelen kutunuzu (ve spam klasörünüzü) kontrol edin.' (e-posta yoksa genel cümle)"; eylemler: —

**Gezinme:** sekmeler — (yok); alt gezinme: 'Girişe dön' (/login): e-posta varken metin bağlantı, yokken ikincil düğme

**Bölümler (sırayla):**

1. AuthLayout kabuğu
2. EmptyState: MailCheck ikonu, H1, açıklama
3. [Google bayrağı] 'E-posta gelmiyorsa … Google ile devam et' ipucu
4. 'Doğrulama e-postasını tekrar gönder' / 'Tekrar gönder (N sn)'
5. 'Girişe dön'

**Eylemler:**

- **Doğrulama e-postasını tekrar gönder** (secondary; EmptyState eylem alanı): auth.resend(type=signup, emailRedirectTo=/auth/callback?tur=eposta&next=/onboarding); başarıda toast + 60 sn geri sayım — koşul: E-posta state'te varsa; geri sayımda disabled
- **Girişe dön** (link; EmptyState altı (e-posta varken) / eylem alanı düğmesi (yokken)): /login

**Dört durum:** yükleniyor — Düğme loading; boş — E-posta state'te yoksa genel açıklama + 'Girişe dön' düğmesi; hata — Yeniden gönderme hatası toast (hız sınırı: 'Çok sık e-posta istendi. 1 dakika bekleyip tekrar deneyin.'); yetkisiz — Uygulanmaz

**Bulgular:**

- [orta · ux] E-posta yanlış yazıldıysa çıkış yolu yok: 'tekrar gönder' hep aynı adrese gider; düzeltmek için yeniden kayıt gerekir ve yanlış adresli yetim hesap kalır. — kanıt: apps/web/src/routes/auth/verify-email.tsx (adres değiştirme eylemi yok) — öneri: 'Adres yanlış mı? Düzelt' bağlantısı (/register, e-posta ön-dolu).
- [orta · ux] Teknik olmayan okul yöneticisi için kritik adım düz metinle geçiyor: posta sağlayıcısına kısayol, doğrulandığında otomatik ilerleme ya da başka sekmeden doğrulama sonrası bildirim yok. — kanıt: apps/web/src/routes/auth/verify-email.tsx — öneri: Alan adına göre 'Gmail'i aç / Outlook'u aç / Yandex Mail'i aç' düğmeleri; aynı tarayıcıda oturum kurulunca sayfa kendiliğinden ilerlesin.

**Yeniden düzenleme fırsatları:**

- Ortak kayıt ilerlemesinin 2. adımı olarak göster: Hesap ✓ · E-posta · Okul bilgileri.
- Büyük 'Gelen kutunuzu açın' kartı: sağlayıcı kısayolu, gönderilen adres, geri sayım halkası, 'Adresi düzelt'.
- Doğrulama başka sekmede tamamlanınca BroadcastChannel/auth olayı ile sayfa 'Doğrulandı' durumuna geçsin.

**Görüntü notları:** Görüntü yok. Kod: EmptyState bileşeni (ikon, H1, açıklama, ortalı düğme) kart içinde. KORUNACAKLAR: spam klasörü uyarısı, istemci tarafı 60 sn nezaket geri sayımı, e-posta state'i yokken çıkmaz sokağı önleyen 'Girişe dön', Google e-postası için koşullu ipucu.

### /invite/:token — Okul Daveti

**Roller:** Oturumsuz ya da oturumlu herkes (AuthLayout dalı); davet rolleri: admin, teacher, accounting, parent (kurucu davetle gelmez) · **Amaç:** Personel/veli davetini kabul akışı: davet önizlemesi, yeni hesap oluşturma (ad + şifre + iki yasal onay) ya da mevcut hesapla kabul; e-posta eşleşmiyorsa çıkış yönlendirmesi.

**Dosyalar:** `apps/web/src/routes/auth/invite.tsx`, `apps/web/src/components/layout/auth-layout.tsx`, `apps/web/src/features/auth/api.ts (fetchInvitePreview, registerInvitee, acceptInvite)`, `apps/web/src/features/auth/messages.ts`, `apps/web/src/features/auth/components/sosyal-giris.tsx`, `apps/web/src/features/legal/components/hukuk-onay-kutulari.tsx`, `packages/shared/src/auth.ts (inviteAcceptSchema)`

**Başlık şeridi:** açıklama var — "'<Okul> okuluna <Rol> olarak davet edildiniz.'"; eylemler: —

**Gezinme:** sekmeler — (yok); alt gezinme: Geçersiz davet dallarında 'Girişe dön' (/login); mevcut hesap dalında 'Giriş Yap' (state.from=/invite/<token>)

**Bölümler (sırayla):**

1. AuthLayout kabuğu
2. Yükleniyor: 3 Skeleton (önizleme ya da oturum çözülürken)
3. Sorgu hatası EmptyState ('Davet geçersiz' + 'Tekrar dene')
4. Geçersiz davet EmptyState'leri ×3 (bulunamadı / kullanılmış / süresi dolmuş) + 'Girişe dön'
5. Geçerli davet: H1 + davet cümlesi, ardından dört dal: (1) oturumlu+eşleşen → 'Daveti Kabul Et'; (2) oturumlu+eşleşmeyen → açıklama + 'Çıkış yapıp doğru hesapla gir'; (3) mevcut hesap (sunucu 'kullanici_zaten_var' dedikten sonra) → Google + giriş bağlantısı; (4) oturumsuz → hesap oluşturma formu

**Eylemler:**

- **Daveti Kabul Et** (primary; Oturumlu+eşleşen dal): accept-invite(accept); toast 'Davet kabul edildi — hoş geldiniz.'; '/' — koşul: Oturum e-postası davet e-postasıyla aynı
- **Hesap Oluştur** (primary; Form sonu): register → signIn → accept zinciri; 'kullanici_zaten_var'da mevcut hesap dalı — koşul: Oturumsuz
- **Çıkış yapıp doğru hesapla gir** (secondary; Eşleşmeyen dal): signOut → /login (state.from=/invite/<token>) — koşul: Oturumlu+farklı e-posta
- **Giriş Yap** (link; Mevcut hesap dalı): /login (state.from=/invite/<token>) — koşul: Yalnız sunucu 'kullanici_zaten_var' döndürdükten SONRA
- **Google ile devam et** (secondary; Form üstü / mevcut hesap dalı): OAuth; dönüşte davete gelinir — koşul: VITE_GOOGLE_GIRIS=1
- **Girişe dön / Tekrar dene** (secondary; Geçersiz davet / sorgu hatası): /login ya da önizlemeyi yeniden çek

**Veri giriş alanları:**

- Davet kabul › **Ad Soyad** (metin, zorunlu): min 3 — autoComplete=name
- Davet kabul › **Şifre** (özel, zorunlu): min 10; açıklama satırı — autoComplete=new-password; gizli username alanı davet e-postasını taşır
- Davet kabul › **Aydınlatma okundu / Kullanım Koşulları kabul** (checkbox, zorunlu): true olmalı ('Devam etmek için onaylamalısın') — HukukOnayKutulari ortak bileşeni

**Dört durum:** yükleniyor — 3 Skeleton; boş — Davet bulunamadı EmptyState (H1); hata — Önizleme sorgu hatası: EmptyState ('Davet geçersiz' başlığı + 'Tekrar dene'); form hataları FormHata (davet kullanılmış/süresi dolmuş/e-posta eşleşmiyor); yetkisiz — E-posta eşleşmiyorsa açıklama + çıkış yönlendirmesi

**Bulgular:**

- [yüksek · ux] Zaten hesabı olan davetli için giriş yolu, yalnız form doldurulup gönderildikten ve sunucu 'kullanici_zaten_var' döndükten sonra görünüyor; varsayılan oturumsuz dalda 'Zaten hesabınız var mı? Giriş yapın' bağlantısı yok. Kullanıcı ad, şifre ve iki onayı doldurup reddedilmeden yolu öğrenemiyor. — kanıt: apps/web/src/routes/auth/invite.tsx · existingAccount yalnız onSubmit catch'inde set edilir — öneri: Form başlığının altına baştan 'Zaten hesabınız var mı? Giriş yapın' (state.from ile).
- [yüksek · erisilebilirlik] Yasal onay kutuları 1.24:1 kenarlık ve iki satırlı etiket (register ile aynı bileşen). — kanıt: features/legal/components/hukuk-onay-kutulari.tsx — öneri: Alan kenarlığı token'ı (ortak desen).
- [orta · ux] Davetin gittiği e-posta formda görünür alan değil (yalnız açıklama cümlesinde ve sr-only gizli alanda); hangi adresle hesap açıldığı ve bunun değiştirilemeyeceği net değil. — kanıt: apps/web/src/routes/auth/invite.tsx · gizli username input; AUTH_METIN.invite.hesapOlusturAciklama — öneri: Kilit simgeli salt-okunur e-posta alanı.
- [orta · ux] Sorgu hatası dalı (bağlantı kopması) 'Davet geçersiz' başlığını gösteriyor — kullanıcı geçerli daveti kaybettiğini sanır — ve bu dalda sayfanın h1'i yok (titleAs verilmemiş). — kanıt: apps/web/src/routes/auth/invite.tsx · preview.isError EmptyState; AUTH_METIN.invite.gecersizBaslik — öneri: 'Davet yüklenemedi' başlığı + titleAs='h1' + 'Tekrar dene'.
- [düşük · ux] Davet güven sinyali taşımıyor: okul logosu, davet eden kişi, rolün ne yapacağı ('Veli olarak çocuğunuzun günlük raporlarını göreceksiniz') yok; tek cümle. — kanıt: AUTH_METIN.invite.davetMetni — öneri: Okul adı H1'e, rol açıklaması altına; logo varsa göster.

**Yeniden düzenleme fırsatları:**

- Üstte davet kartı: okul adı + logo + rol rozeti (accent pill) + tek cümle 'Ne yapacaksınız'.
- Oturumsuz dal: 'Hesabım var' / 'Yeni hesap açacağım' iki sekmeli (kart içi Tabs) seçim; mevcut hesap yolu baştan görünür.
- E-posta salt-okunur alan; şifre alanında canlı kural işareti.
- Başarıda kısa 'Hoş geldiniz' ara ekranı (rolüne göre ilk adım: veli → çocuğunuzun günlük raporu, öğretmen → yoklama).

**Görüntü notları:** Görüntü yok (geçerli token gerekir). Kod: oturumsuz dalda ad+şifre+iki onay+düğme; dört dal arasındaki geçiş kullanıcıya görünmüyor. KORUNACAKLAR: davet bağlamının 'from' ile korunması, e-posta eşleşmezse çıkış kurtarma yolu, geçersiz davet türlerinin ayrı metinleri ve 'Girişe dön' çıkışı, hata kodlarının Türkçeleştirilmesi.

### /auth/dogrulama — Kimliğinizi Doğrulayın

**Roller:** Doğrulanmış TOTP faktörü olan, aal1 oturumundaki herkes (okul rolleri + platform ekibi); gerek yoksa '/' adresine döner · **Amaç:** İki aşamalı doğrulaması açık hesabın girişte 6 haneli uygulama kodunu (ya da kurtarma kodunu) girerek aal2'ye yükseldiği ekran; MfaChallengeGate buraya yönlendirir.

**Dosyalar:** `apps/web/src/routes/auth/dogrulama.tsx`, `apps/web/src/routes/mfa-gate.tsx`, `apps/web/src/features/mfa/api.ts`, `apps/web/src/features/mfa/messages.ts`, `apps/web/src/features/auth/components/form-hata.tsx`, `apps/web/src/routes/yonlendirme.ts`, `apps/web/src/components/layout/auth-layout.tsx`

**Başlık şeridi:** açıklama var — "'Doğrulayıcı uygulamanızdaki 6 haneli kodu girin.' (kurtarma modunda 'Kurtarma Koduyla Gir' + 2FA'nın kapanacağı uyarısı)"; eylemler: —

**Gezinme:** sekmeler — (yok); alt gezinme: İki mod: kod ile kurtarma (ghost düğmeyle geçiş); 'Çıkış Yap' (giriş kapısına: /login ya da /admin/login)

**Bölümler (sırayla):**

1. AuthLayout kabuğu
2. Yükleniyor: 3 Skeleton
3. Hata EmptyState (H1) + 'Tekrar dene'
4. Faktör yok EmptyState (H1) + 'Çıkış Yap'
5. Kod modu: H1, açıklama, 'Doğrulama Kodu' alanı, FormHata, 'Doğrula', 'Kurtarma kodu kullan', 'Çıkış Yap'
6. Kurtarma modu: H1, açıklama, 'Kurtarma Kodu' alanı, 'Kurtarma Kodunu Kullan', 'Doğrulama koduna dön'

**Eylemler:**

- **Doğrula** (primary; Kod formu): mfaDogrula(factorId, kod); başarıda ['user'] sorguları resetQueries, from ?? '/'; 6. hanede otomatik gönderilir — koşul: 6 hane girilince aktif
- **Kurtarma kodu kullan** (ghost; Form altı): Kurtarma moduna geçer (hata temizlenir)
- **Kurtarma Kodunu Kullan** (primary; Kurtarma formu): Kodu tüketir, 2FA kapanır, toast, signOut, giriş kapısına yönlendirir — koşul: Alan boş değilse
- **Doğrulama koduna dön** (ghost; Kurtarma modu altı): Kod moduna döner
- **Çıkış Yap** (ghost; Kod modu altı / faktör yok dalı (secondary)): signOut → /login ya da /admin/login (from /admin altıysa)
- **Tekrar dene** (primary; Yükleme hatası): AAL+faktör sorgusunu yeniler

**Veri giriş alanları:**

- Kod › **Doğrulama Kodu** (sayı, zorunlu): Yalnız rakam, en çok 6; 6 hanede otomatik gönderim; yanlışsa alan temizlenir — inputMode=numeric, autoComplete=one-time-code, tek düz metin kutusu
- Kurtarma › **Kurtarma Kodu** (metin, zorunlu): Boş olamaz; sunucu tek kullanımlık kodu doğrular — autoComplete=off

**Dört durum:** yükleniyor — 3 Skeleton (AAL + faktör sorgusu); boş — Faktör bulunamadı EmptyState: 'Güvenlik için çıkış yapmanız gerekiyor.' + Çıkış Yap; hata — Kod modu: FormHata; kurtarma modu: yalnız toast; yükleme hatası: EmptyState + Tekrar dene; yetkisiz — Rol/izin ekseni yok (aal gerekmiyorsa '/' adresine yönlendirir)

**Bulgular:**

- [yüksek · ux] Kurtarma kodu başarısında 'İki aşamalı doğrulamanız kapatıldı…' toast'ı, hemen ardından signOut + /login yönlendirmesiyle kaybolabilir: toast, yönlendirmede Toaster sökülürken yayından kalkıyor (onboarding.tsx'te G48'de belgelenen aynı kalıp). Güvenlik durumunun değiştiği bilgisi sessizce yitiyor. — kanıt: apps/web/src/routes/auth/dogrulama.tsx · kurtarmaGonder (toast.success → signOut → navigate); routes/onboarding.tsx başlık yorumu (sonner Observer) — öneri: Bilgiyi kalıcı bir ekranda/EmptyState'te göster ('2FA kapatıldı; Profilim → Güvenlik'ten yeniden açın') ya da giriş sayfasında bir kez gösterilen kalıcı bant.
- [orta · ux] Kurtarma modunda hata yalnız toast; kod modunda FormHata. G42/G61'in 'toast mobilde kayboluyor' kararı bu modda uygulanmamış. — kanıt: apps/web/src/routes/auth/dogrulama.tsx · kurtarmaGonder catch; tek FormHata kod modunda — öneri: Kurtarma formuna da FormHata + odak iadesi.
- [orta · ux] Kod alanı sade tek metin kutusu (15px): altı rakamı doğrulamak, yapıştırmak ve hatayı fark etmek zor; modern OTP girişi büyük, aralıklı, mono rakam ya da altı hücre kullanır. — kanıt: apps/web/src/routes/auth/dogrulama.tsx · mfa-kod Input — öneri: font-mono text-title tracking-widest text-center (yeni bağımlılık gerekmez) ya da altı hücreli bileşen.
- [düşük · ux] Hangi hesap için kod istendiği görünmüyor; paylaşılan bilgisayarda yanlış hesaba kod girme riski. 'Çıkış Yap' ghost, kurtarma bağlantısıyla aynı ağırlıkta. — kanıt: apps/web/src/routes/auth/dogrulama.tsx — öneri: 'ornek@okul.com olarak giriş yapıyorsunuz · Hesap sizin değil mi?' satırı.
- [düşük · metin] Kod ekranında kodun 30 sn'de yenilendiği ya da hangi uygulamadan alınacağı yazmıyor; kurtarma kodunu nerede bulacağı belirsiz. — kanıt: MFA_METIN.kodEkrani.aciklama — öneri: 'Google Authenticator, Microsoft Authenticator vb. uygulamadaki güncel kod' + 'Kurtarma kodlarınızı kurulumda kaydettiniz'.

**Yeniden düzenleme fırsatları:**

- AuthShell içinde tek odaklı kart: hesap satırı, büyük aralıklı OTP alanı, 'Doğrula' ve ikincil 'Kurtarma kodu kullan'.
- Kurtarma sonrası: oturumu atmadan 2FA'nın kapandığını söyleyen onay + 'Güvenliği yeniden aç' kısayolu (güvenlik kararı: oturumun düşürülmesi şu an bilinçli — G32).
- Platform ekibi için aynı kart, ayırt edici üst şerit.

**Görüntü notları:** Görüntü yok (TOTP'li hesap gerekir). Kod: kod ve kurtarma iki ayrı yerel görünüm; hata/boş/yükleme EmptyState/Skeleton. KORUNACAKLAR: otomatik gönderim + inputMode numeric + one-time-code, hata sonrası odak iadesi (kod modu), kurtarma kodunun 2FA'yı kapatacağının önceden yazılması, güvenli giriş kapısı seçimi (/admin altı için platform kapısı), aal2 sonrası önbellek sıfırlama.

### /auth/callback — Google ile giriş

**Roller:** Oturumdan bağımsız; Google OAuth dönüşü ya da kayıt sonrası e-posta doğrulama bağlantısı (tur=eposta) · **Amaç:** Dış kimlik dönüş sayfası: oturum kurulana dek bekletir, başarıda 'next' (varsayılan '/') adresine yollar, hatada Türkçe açıklama ve geri dönüş eylemi gösterir. Google'ın ham hata metni ekrana yazılmaz. Başlık moda göre değişir: Google ile giriş / E-posta doğrulama (tur=eposta); hata dalında Giriş tamamlanamadı / Doğrulama tamamlanamadı.

**Dosyalar:** `apps/web/src/routes/auth/callback.tsx`, `apps/web/src/features/auth/messages.ts (callback)`, `apps/web/src/features/auth/sosyal-giris-isareti.ts`, `apps/web/src/features/auth/api.ts (signInWithGoogle, dogrulamaDonusAdresi)`, `apps/web/src/components/layout/auth-layout.tsx`, `apps/web/src/routes/yonlendirme.ts`

**Başlık şeridi:** açıklama yok; eylemler: —

**Gezinme:** sekmeler — (yok); alt gezinme: Hata dalında tek eylem: 'Girişe dön' (/login) ya da 'Davete dön' (next /invite/ ise)

**Bölümler (sırayla):**

1. AuthLayout kabuğu
2. loading: H1 + 2 Skeleton + canlı durum metni
3. authenticated: Navigate (next ?? '/')
4. anonymous: EmptyState (H1: Giriş tamamlanamadı / Doğrulama tamamlanamadı) + neden metni + eylem

**Eylemler:**

- **Girişe dön** (primary; Hata EmptyState): /login — koşul: next bir davet değilse
- **Davete dön** (primary; Hata EmptyState): next=/invite/<token> — koşul: next /invite/ ile başlıyorsa

**Dört durum:** yükleniyor — H1 + iskelet + 'Girişiniz tamamlanıyor…' / 'E-posta adresiniz doğrulanıyor…'; boş — Uygulanmaz; hata — Adres hata parametrelerinden: iptal, e-posta doğrulanmamış, süresi dolmuş/kullanılmış bağlantı (yalnız e-posta modunda), genel; yetkisiz — Uygulanmaz

**Bulgular:**

- [orta · ux] E-posta doğrulama başarısı sessiz: oturum kurulunca sayfa doğrudan /onboarding'e atıyor; kullanıcıya 'E-posta adresiniz doğrulandı' onayı verilmiyor, sihirbaz ilk adımda açılıyor. — kanıt: apps/web/src/routes/auth/callback.tsx · authenticated dalı Navigate; features/auth/api.ts · dogrulamaDonusAdresi (next=/onboarding) — öneri: Yönlendirmeden önce kısa onay (toast ya da sihirbaz üstünde tek satır 'E-postanız doğrulandı').
- [düşük · metin] Süresi dolmuş doğrulama bağlantısı hatası çok koşullu bir cümle ve tek eylem 'Girişe dön'; kullanıcı giriş → doğrulanmamış uyarısı → /verify-email → yeniden gönder zincirini kendisi çıkarmak zorunda. — kanıt: AUTH_METIN.callback.eposta.suresiDolmus; routes/auth/callback.tsx · eylem — öneri: Hata ekranına doğrudan 'Doğrulama e-postasını yeniden gönder' (adres alanı) ekle.

**Yeniden düzenleme fırsatları:**

- Dönüş sayfasını 'Doğrulanıyor → Hazır' iki aşamalı kısa ara ekran yap; e-posta modunda başarı mesajı ve 'Okul kurulumuna geç' birincil düğmesi (otomatik yönlendirme 2 sn).
- Hata ekranında nedene göre tek tıkla çözüm: süresi dolmuş → yeniden gönder, iptal → tekrar dene, e-posta doğrulanmamış → Google hesabı ayarına yönlendirme.

**Görüntü notları:** Görüntü yok (geçici dönüş sayfası). KORUNACAKLAR: ham sağlayıcı hata metninin gösterilmemesi, 'next' için güvenli süzgeç, davet bağlamına 'Davete dön', adres parçasının hata yolunda temizlenmesi, tek h1 sözleşmesi.

### /auth/sifre-yenile — Yeni şifre belirleyin

**Roller:** Daha önce e-posta+şifre kimliği olan ve ilk kez Google bağlayan oturumlu hesap (giriş sonrası kapı yönlendirir) · **Amaç:** Hesabı Google ile ilk bağlayan kullanıcıya zorunlu yeni şifre belirletir ve bu oturum dışındaki oturumları kapatır (eski şifreyi bilen kişinin erişimini düşürmek için).

**Dosyalar:** `apps/web/src/routes/auth/sifre-yenile.tsx`, `apps/web/src/routes/giris-sonrasi-kapi.tsx`, `apps/web/src/features/auth/sifre-yenileme.ts`, `apps/web/src/features/auth/api.ts (yeniSifreBelirle, digerOturumlariKapat)`, `apps/web/src/features/auth/messages.ts (sifreYenile)`, `apps/web/src/features/auth/components/sifre-alani.tsx`, `apps/web/src/components/layout/auth-layout.tsx`

**Başlık şeridi:** açıklama var — "Tek paragraf: 'Hesabınız Google ile ilk kez bağlandı. Bu hesapta daha önce belirlenmiş bir şifre var. Şifreyi siz belirlemediyseniz başkası hesabınıza girebilir; güvenlik için şimdi yeni bir şifre belirleyin. Diğer cihazlardaki oturumlar kapatılacak.'"; eylemler: —

**Gezinme:** sekmeler — (yok); alt gezinme: Kaçış yalnız 'Çıkış yap' (/login)

**Bölümler (sırayla):**

1. AuthLayout kabuğu
2. H1 + uzun açıklama
3. Yeni şifre* (+ kural), Yeni şifre (tekrar)*
4. FormHata
5. 'Yeni şifreyi kaydet'
6. 'Çıkış yap'

**Eylemler:**

- **Yeni şifreyi kaydet** (primary; Form sonu): Adım 1: updateUser(şifre + işaret) · Adım 2: diğer oturumları kapat; başarıda from ?? '/'. Adım 2 düşerse alanlar kilitlenir, yeniden basış yalnız oturumları kapatmayı dener
- **Çıkış yap** (secondary; Form altı): signOut → /login
- **Yeni şifreyi göster / gizle (×2)** (ikon; Alan içi): Parolayı aç/kapa

**Veri giriş alanları:**

- Yeni şifre › **Yeni şifre** (özel, zorunlu): min 10; aynı şifre → 'Yeni şifre eskisiyle aynı olamaz.' — Adım 2 hatasında HTML disabled ile kilitlenir
- Yeni şifre › **Yeni şifre (tekrar)** (özel, zorunlu): Eşleşmeli — —

**Dört durum:** yükleniyor — Düğme loading; boş — Uygulanmaz (ters guard bilinçli YOK); hata — FormHata: genel hata ya da 'Yeni şifreniz kaydedildi ama diğer cihazlardaki oturumlar kapatılamadı…' (alanlar kilitli); yetkisiz — Uygulanmaz

**Bulgular:**

- [orta · metin] Gerekçe 31 sözcüklük, dört cümlelik tek paragraf; Google düğmesine basmış teknik olmayan kullanıcı neden şifre belirletildiğini ve ne yapması gerektiğini bu duvardan çıkaramıyor. Hangi Google hesabının bağlandığı da yazmıyor. — kanıt: AUTH_METIN.sifreYenile.aciklama; routes/auth/sifre-yenile.tsx — öneri: İki kısa cümle ('Google hesabınız bağlandı. Güvenliğiniz için yeni bir şifre belirleyin.') + 'Neden soruluyor?' açılır bölümü + bağlanan Google e-postası.
- [orta · ux] Atlanamıyor ve alternatif kanıt yok: şifresini hatırlayan sahip için tek yol yeni şifre ya da çıkış. (Güvenlik gereği bilinçli; yine de sürtünme yüksek.) — kanıt: routes/auth/sifre-yenile.tsx; features/auth/sifre-yenileme.ts başlık yorumu — öneri: İsteğe bağlı: mevcut şifreyi girerek doğrulama seçeneği (güvenlik kararı kullanıcıya/hukuka ait).

**Yeniden düzenleme fırsatları:**

- Üstte güvenlik simgeli kısa başlık kartı; gerekçe iki cümle, ayrıntı 'Neden?' ile açılır.
- Alanlarla birlikte canlı kural işareti; kilit durumunda net 'Şifreniz kaydedildi' onayı + tek 'Oturumları kapat' düğmesi.

**Görüntü notları:** Görüntü yok (özel Google bağlama durumu). KORUNACAKLAR: iki adımlı hata yönetimi (alan kilidi + yeniden denemede yalnız oturum kapatma), parola yöneticisi yardımı için ham input kullanmama kararı, ters guard'ın bilinçli yokluğu (adım 2'yi kesmemek için).

### /auth/hukuki-onay — Güncel metinleri onaylayın

**Roller:** Güncel Aydınlatma/Kullanım Koşulları sürümünü onaylamamış oturumlu okul kullanıcısı (giriş sonrası kapı yönlendirir; destek oturumu ve bakım duyurusu muaf) · **Amaç:** Hukuki metinler güncellendiğinde panele girmeden önce iki zorunlu onayı alır (RPC hukuki_onay_ver) ve kullanıcıyı geldiği adrese döndürür.

**Dosyalar:** `apps/web/src/routes/auth/hukuki-onay.tsx`, `apps/web/src/routes/giris-sonrasi-kapi.tsx`, `apps/web/src/features/legal/messages.ts`, `apps/web/src/features/legal/api.ts`, `apps/web/src/features/legal/surumler.ts`, `apps/web/src/features/legal/components/hukuk-onay-kutulari.tsx`, `apps/web/src/features/legal/components/platform-metin-modal.tsx`, `packages/shared/src/auth.ts (legalAcceptSchema)`

**Başlık şeridi:** açıklama var — "'Devam etmeden önce Platform Aydınlatma Metni'ni okumanız ve Kullanım Koşulları'nı kabul etmeniz gerekiyor. Metinler güncellendiğinde bu ekran bir kez daha görünür.'"; eylemler: —

**Gezinme:** sekmeler — (yok); alt gezinme: Kaçış yalnız 'Çıkış yap'

**Bölümler (sırayla):**

1. AuthLayout kabuğu
2. H1 + açıklama
3. İki satırlı statik liste: belge adı · 'Sürüm v0.3-2026-10'
4. Onay kutuları (aynı HukukOnayKutulari) + 'Oku' modalları
5. FormHata
6. 'Devam et'
7. 'Çıkış yap'

**Eylemler:**

- **Devam et** (primary; Form sonu): hukuki_onay_ver RPC → onay sorgusu resetQueries → from ?? '/' — koşul: İki kutu işaretliyken
- **Oku (×2)** (ghost; Onay satırı sağı): Metin modalı
- **Çıkış yap** (secondary; Form altı): signOut → /login

**Veri giriş alanları:**

- Hukuki onay › **Platform Aydınlatma Metni'ni okudum** (checkbox, zorunlu): true olmalı — Hata sonrası odak bu kutuya
- Hukuki onay › **Kullanım Koşulları'nı kabul ediyorum** (checkbox, zorunlu): true olmalı — —

**Listeler:**

- **Güncel metin sürümleri** — sütunlar: Belge adı, Sürüm; süzgeçler: —; sıralama: Sabit (HUKUKI_METIN_TURLERI); sayfalama: yok; kart dönüşümü: Satır içi (flex-wrap); satır eylemleri: —

**Dört durum:** yükleniyor — Düğme loading (kapı, sorgu beklerken tam sayfa iskelet gösterir); boş — Uygulanmaz; hata — FormHata: destek/bakım kilidi metni ya da genel hata; kapı düzeyinde 'Onay durumu okunamadı' ekranı; yetkisiz — Uygulanmaz

**Bulgular:**

- [orta · ux] Aynı iki belge hem üstteki statik listede hem onay satırlarında 'Oku' düğmesiyle yineleniyor; üstteki liste tıklanamaz. — kanıt: apps/web/src/routes/auth/hukuki-onay.tsx · HUKUKI_METIN_TURLERI listesi + HukukOnayKutulari — öneri: Listeyi kaldır; belge adları onay satırının içinde bağlantı olsun.
- [orta · erisilebilirlik] Onay kutuları 1.24:1 kenarlık, 20×20 görsel kutu, 'Oku' düğmesi altı çizgisiz (register ile aynı bileşen). — kanıt: features/legal/components/hukuk-onay-kutulari.tsx — öneri: Alan kenarlığı token'ı (ortak desen).
- [düşük · metin] 'Sürüm v0.3-2026-10' teknik sürüm dizesi son kullanıcıya gösteriliyor; neyin değiştiği yazmıyor. — kanıt: apps/web/src/routes/auth/hukuki-onay.tsx · LEGAL_METIN.modal.surum(HUKUKI_METIN_SURUMLERI) — öneri: 'Ekim 2026 güncellemesi' + 'Ne değişti?' iki-üç maddelik özet bağlantısı.

**Yeniden düzenleme fırsatları:**

- Tek kart: 'Metinler güncellendi · Ekim 2026' + değişiklik özeti + iki belge bağlantısı + tek onay cümlesi (hukukçu onayı gerekir) + 'Kabul ediyorum, devam et'.
- Geri bildirim: reddetme yolu 'Çıkış yap' yerine 'Şimdi değil — çıkış yap' ve sonuç açıklaması.

**Görüntü notları:** Görüntü yok. Kod: iki satırlı sürüm listesi + register ile aynı onay kutuları + tam genişlik düğme. KORUNACAKLAR: resetQueries ile kapının bayat 'eksik' verisine takılmaması, destek oturumu/bakım muafiyetinin açık belgelenmesi, hata sonrası odak iadesi.

### /admin/login — Platform Yönetimi Girişi

**Roller:** Oturumdan bağımsız (AuthLayout dalı; RedirectIfAuth DIŞI): platform ekibi adayları; platform_admin bayrağı olmayan hesap 'Bu giriş yalnız platform ekibine açıktır.' alır · **Amaç:** Platform yönetim paneline ayrı giriş kapısı: şifre girişi → AAL kontrolü (MFA gerekiyorsa /auth/dogrulama) → platform_admin bayrağı sorgusu → /admin; bayraksız hesap oturumu kapatılıp açık mesajla reddedilir.

**Dosyalar:** `apps/web/src/routes/auth/admin-login.tsx`, `apps/web/src/components/layout/auth-layout.tsx`, `apps/web/src/features/auth/api.ts (signInPlatform)`, `apps/web/src/features/auth/messages.ts (adminGiris)`, `apps/web/src/hooks/use-platform-admin-self.ts`, `apps/web/src/routes/yonlendirme.ts (adminGirisHedefi)`, `apps/web/src/features/auth/components/turnstile-widget.tsx`

**Başlık şeridi:** açıklama var — "Mor 'Platform Yönetimi' kimlik pili + H1 + 'Yalnız platform ekibi içindir.'"; eylemler: —

**Gezinme:** sekmeler — (yok); alt gezinme: 'Okul girişine dön' (/login), 'Şifremi unuttum' (/forgot-password); reddedilince ek 'Okul girişini kullan'

**Bölümler (sırayla):**

1. AuthLayout kabuğu (okul logosu ve yasal altbilgi dahil)
2. Kimlik pili + H1 + açıklama
3. E-posta*, Şifre*
4. [Turnstile + durum]
5. FormHata (+ reddedilince 'Okul girişini kullan')
6. 'Giriş Yap'
7. 'Okul girişine dön' · 'Şifremi unuttum'

**Eylemler:**

- **Giriş Yap** (primary; Form sonu): signInWithPassword → AAL (aal1+aal2 gerekirse /auth/dogrulama) → bayrak sorgusu → /admin ya da signOut + red — koşul: Turnstile açıksa token gelene dek disabled
- **Okul girişine dön** (link; Form altı): /login
- **Şifremi unuttum** (link; Form altı): /forgot-password (okul sıfırlama akışı)
- **Okul girişini kullan** (link; FormHata altı): /login — koşul: Bayraksız hesap reddedildiğinde

**Veri giriş alanları:**

- Platform girişi › **E-posta** (e-posta, zorunlu): emailSchema — autoFocus
- Platform girişi › **Şifre** (özel, zorunlu): min 1 — Göster/gizle
- Platform girişi › **Turnstile doğrulaması** (özel, zorunlu): Token olmadan gönderilemez — Yalnız site anahtarı varken

**Dört durum:** yükleniyor — Oturum çözülürken kart içi 3 Skeleton (role=status); gönderimde düğme loading; boş — Uygulanmaz; hata — FormHata: kimlik hatası, 'Bu giriş yalnız platform ekibine açıktır.', 'Yetki doğrulanamadı. Tekrar deneyin.'; yetkisiz — Bayraksız hesap: açık mesaj + oturum kapatma (fail-closed)

**Bulgular:**

- [orta · tutarlilik] Yüksek ayrıcalıklı yüzey okul girişiyle aynı kart ve aynı okul markasıyla duruyor; ayırt edici tek öğe küçük mor pil. Operatörün 'doğru kapıdayım' güvencesi ve 'işlemler kayda alınır' bilgisi yok. — kanıt: apps/web/src/routes/auth/admin-login.tsx; tarama-acik/anonim/admin_login-1280.jpeg — öneri: Kartın üstüne koyu/nötr başlık bandı + 'Tüm işlemler denetim kaydına yazılır' satırı.
- [düşük · metin] Pil 'Platform Yönetimi' ile H1 'Platform Yönetimi Girişi' aynı iki sözcüğü ardışık tekrarlıyor. — kanıt: AUTH_METIN.adminGiris.pil, baslik — öneri: Pil 'Yalnız platform ekibi', H1 'Platform girişi'.
- [düşük · tutarlilik] Okul yasal altbilgisi (Aydınlatma Metni · Kullanım Koşulları · Destek) ve okul destek adresi platform girişinde de görünüyor; operatör için anlamsız. — kanıt: apps/web/src/components/layout/auth-layout.tsx · HukukAltbilgi — öneri: AuthShell'de altbilgiyi kapsama göre değiştir.

**Yeniden düzenleme fırsatları:**

- AuthShell'in 'platform' varyantı: koyu başlık bandı + kilit ikonu, operatör odaklı kısa metin, okul altbilgisi yerine 'Güvenlik olayı bildir' bağlantısı.
- Hesap aal2 gerektiriyorsa kod adımı aynı kart içinde (sayfa değiştirmeden) görünsün.

**Görüntü notları:** 1280/768/375 açık: okul girişiyle aynı 384 px kart; üstte mor 'Platform Yönetimi' pili, H1 24px, iki alan, tam genişlik yeşil düğme, altta iki metin bağlantısı (375'te 23 px yüksek). Koyu tema görüntüsü yok. KORUNACAKLAR: fail-closed bayrak kapısı + açık mesaj, AAL kontrolünün bayrak sorgusundan önce yapılması (G53), güvenli /admin hedef süzgeci, platform kimliği için accent pil (durum tonu değil).

### /no-organization — Henüz bir okula üyeliğiniz yok

**Roller:** Oturumlu ama aktif üyeliği olmayan kullanıcı (askıda okul değil, platform admin değil); üyelik gelirse '/' adresine döner (ters guard) · **Amaç:** Hiçbir okula bağlı olmayan hesabı ('okul kurabilir ya da davet bağlantısıyla katılabilirsiniz') yönlendiren kapı ekranı; oturum e-postasını gösterir, 'Okulunu Kur' ve çıkış sunar.

**Dosyalar:** `apps/web/src/routes/no-organization.tsx`, `apps/web/src/routes/guards.tsx (RequireOrg)`, `apps/web/src/features/auth/messages.ts (noOrganization)`, `apps/web/src/components/layout/auth-layout.tsx`, `apps/web/src/routes/router.tsx`

**Başlık şeridi:** açıklama var — "'Yeni bir okul kurabilir ya da davet bağlantısıyla bir okula katılabilirsiniz.' (EmptyState açıklaması)"; eylemler: —

**Gezinme:** sekmeler — (yok); alt gezinme: 'Okulunu Kur' (/onboarding), 'Çıkış Yap' (/login)

**Bölümler (sırayla):**

1. AuthLayout kabuğu
2. Yükleniyor: 3 Skeleton
3. Hata EmptyState (H1) + Tekrar dene
4. Ana: School ikonlu EmptyState (H1), 'Oturum açık hesap: <e-posta>' + davet ipucu (12px), iki düğme

**Eylemler:**

- **Okulunu Kur** (primary; EmptyState eylem alanı (sol)): /onboarding
- **Çıkış Yap** (secondary; EmptyState eylem alanı (sağ)): signOut → /login
- **Tekrar dene** (primary; Hata dalı): Üyelik sorgusunu yeniler — koşul: Hatada

**Dört durum:** yükleniyor — 3 Skeleton; boş — Ekranın kendisi boş-üyelik durumudur; hata — EmptyState 'Üyelik bilgileri yüklenemedi' + Tekrar dene; yetkisiz — Uygulanmaz

**Bulgular:**

- [yüksek · ux] Birincil eylem 'Okulunu Kur'; oysa buraya düşenlerin önemli bölümü yanlış e-postayla/Google hesabıyla giren davetli veli ve öğretmenler. Davet ipucu ve oturum e-postası 12px soluk metin olarak en altta; yanlış tıklama yetim sahip hesabı ve mükerrer okul üretir (G48'de canlıda aynı hesapta 4 okul). — kanıt: apps/web/src/routes/no-organization.tsx · eylem bloğu; AUTH_METIN.noOrganization.davetIpucu — öneri: İki eşit seçenek: 'Okulumu ben kuracağım' / 'Okulumdan davet aldım' (hesabın e-postasını büyük göster, 'Davet başka adrese mi geldi? Çıkış yapıp o hesapla girin', 'Okul yöneticinizden davetin yeniden gönderilmesini isteyin').
- [orta · metin] 'Okulunu Kur' (sen) sayfanın geri kalanında 'siz' hitabıyla çelişiyor; 'Çıkış Yap' Title Case iken G108 ekranlarında 'Çıkış yap'. — kanıt: features/auth/messages.ts · noOrganization.okulKur, cikis — öneri: 'Okulumu kur' (ya da 'Okul hesabı kur') ve tek 'Çıkış yap' yazımı.

**Yeniden düzenleme fırsatları:**

- Kapı ekranı bileşeni (KapiEkrani): tinted ikon, başlık, rol/durum bağlamı, birincil eylem, 'Başka ne yapabilirim?' liste, iletişim bloğu, ghost 'Çıkış yap'.
- İki seçenekli karşılama: 'Yeni okul kur' ve 'Davet bağlantım var' kartları; davet e-postası gelmediyse 'Yeniden gönderilmesini iste' yönergesi.

**Görüntü notları:** Görüntü yok. Kod: ikon + H1 + açıklama + 12px ipucu + yan yana iki düğme (375'te sığar). KORUNACAKLAR: ters guard (üyelik gelirse '/'), oturum e-postasının gösterilmesi (G108), hata dalının fail-closed olması, 'Çıkış Yap' çıkışı.

### /subscription-expired — Aboneliğiniz sona erdi

**Roller:** Süresi geçmiş (ya da iptal edilmiş) abonelikli okulun TÜM üyeleri: owner, admin, teacher, accounting, parent — RequireActiveSubscription burada toplar, 'Aboneliği Görüntüle' yalnız owner'a görünür · **Amaç:** Abonelik süresi dolunca panelin kapandığını bildiren kapı ekranı. Veri kaybı olmadığını söyler; owner'ı abonelik sayfasına, herkesi çıkışa götürür. Abonelik yeniden geçerli olursa '/' adresine döner (ters guard).

**Dosyalar:** `apps/web/src/routes/subscription-expired.tsx`, `apps/web/src/routes/guards.tsx (RequireActiveSubscription, muafiyet listesi)`, `apps/web/src/features/subscription/messages.ts (SUBSCRIPTION_METIN)`, `apps/web/src/features/subscription/api.ts (isExpired)`, `apps/web/src/features/settings/ayar-rotalari.ts (abonelikMuaf)`, `apps/web/src/components/layout/auth-layout.tsx`

**Başlık şeridi:** açıklama var — "'Okulunuzun aboneliği sona erdiği için bazı özelliklere erişim geçici olarak kapatıldı. Aboneliğinizi yenilemek için okulunuzun yöneticisiyle ya da bizimle iletişime geçin.'"; eylemler: —

**Gezinme:** sekmeler — (yok); alt gezinme: 'Aboneliği Görüntüle' (/settings/abonelik/plan; yalnız owner), 'Çıkış Yap'

**Bölümler (sırayla):**

1. AuthLayout kabuğu
2. Yükleniyor: 3 Skeleton
3. Hata EmptyState (H1) 'Abonelik bilgisi yüklenemedi' + Tekrar dene
4. Ana: CalendarX ikonlu EmptyState (H1) + açıklama + kalın 'Hiçbir kaydınız silinmedi; verileriniz güvende.' + düğmeler

**Eylemler:**

- **Aboneliği Görüntüle** (primary; EmptyState eylem alanı): /settings/abonelik/plan (talep açılabilir) — koşul: Yalnız owner
- **Çıkış Yap** (secondary; EmptyState eylem alanı): signOut → /login — koşul: Herkes
- **Tekrar dene** (primary; Hata dalı): Abonelik sorgusunu yeniler — koşul: Hatada

**Dört durum:** yükleniyor — 3 Skeleton (üyelik ve abonelik sorgusu); boş — Üyelik yoksa /no-organization'a; abonelik aktifse '/'a yönlenir; hata — EmptyState (üyelik ya da abonelik sorgu hatası) + Tekrar dene; yetkisiz — Uygulanmaz (rol bazlı yalnız düğme görünürlüğü)

**Bulgular:**

- [yüksek · ux] Owner dışındaki her rol için çıkmaz sokak: tek eylem 'Çıkış Yap'. Metin 'okulunuzun yöneticisiyle ya da bizimle iletişime geçin' diyor ama ne e-posta ne telefon ne bağlantı var. Admin /settings/abonelik/destek sayfasına girebildiği (muaf) halde ona bağlantı verilmiyor. — kanıt: apps/web/src/routes/subscription-expired.tsx · aboneligiGorebilir; guards.tsx · SUBSCRIPTION_EXEMPT_PATHS — öneri: Rol-farkında eylemler: owner → 'Aboneliği yenile' + 'Destek talebi aç'; admin → 'Destek talebi aç' + 'Kurucuya iletin'; teacher/parent → 'Okul yönetimiyle görüşün' + okul iletişimi.
- [orta · metin] H1 'Aboneliğiniz sona erdi' veliye/öğretmene yanlış hitap (abonelik okulun). Açıklama 'bazı özelliklere erişim' diyor; oysa guard muaf sayfalar dışında TÜM paneli (veli portalı dahil) kapatıyor — kullanıcı çocuğunun günlük raporunu da göremiyor. — kanıt: features/subscription/messages.ts · suresiBitti; routes/guards.tsx · RequireActiveSubscription — öneri: 'Okulunuzun aboneliği sona erdi'; 'panel erişimi geçici olarak durduruldu' + velilere 'okul yönetimiyle görüşün'.
- [orta · ux] Bağlam yok: hangi paket, ne zaman bitti, verilerin ne kadar saklanacağı yazmıyor; birincil düğme pasif ('Aboneliği Görüntüle') iken amaç yenileme. — kanıt: features/subscription/messages.ts · suresiBitti.aboneligiGoruntule — öneri: Özet satırı ('Standart paket · 17.11.2026'da sona erdi'), düğme 'Aboneliği yenile', saklama süresi bağlantısı ve 'Verilerimi indir' (KVKK sayfası muaf).

**Yeniden düzenleme fırsatları:**

- Ortak kapı ekranı bileşeni: durum çipi ('Süresi doldu · 17.11.2026'), rol-farkında açıklama ve birincil eylem, iletişim bloğu (adres metin + kopyala), 'Verilerinizi güvende tutuyoruz' güvence satırı + saklama süresi, ghost 'Çıkış yap'.
- Owner için ödeme adımlarının üç satırlık özeti ve doğrudan 'Talep oluştur' kısayolu; admin için destek sayfası bağlantısı.

**Görüntü notları:** Görüntü yok. Kod: ikon + başlık + açıklama + kalın güvence cümlesi + en çok iki düğme. KORUNACAKLAR: 'Hiçbir kaydınız silinmedi' güvencesi, ters guard (abonelik yenilenirse '/'), admin'e ölü link verilmemesi (owner-only düğme), fail-closed abonelik hatası.

### /organization-suspended — Okul hesabına erişim durduruldu

**Roller:** Tek üyeliği platform tarafından askıya alınmış (suspended) ya da kapatılmış (cancelled) okulda olan oturumlu herkes (rol ayrımı yok); askı kalkarsa '/' adresine döner · **Amaç:** Platform yöneticisinin askıya aldığı/kapattığı okulun kullanıcısına erişimin durdurulduğunu, okul adıyla birlikte bildirir; yeniden dene, çıkış ve destek e-postası eylemleri sunar.

**Dosyalar:** `apps/web/src/routes/organization-suspended.tsx`, `apps/web/src/routes/guards.tsx (RequireOrg · get_my_suspended_orgs)`, `apps/web/src/features/auth/messages.ts (askidaOkul)`, `apps/web/src/lib/destek.ts`, `apps/web/src/components/layout/auth-layout.tsx`

**Başlık şeridi:** açıklama var — "Durum ve okul adına göre: '<Okul> okulunun hesabı platform tarafından geçici olarak askıya alındı / kapatıldı. … İlk Adım Portal ekibiyle iletişime geçin.'"; eylemler: —

**Gezinme:** sekmeler — (yok); alt gezinme: 'Tekrar dene', 'Çıkış Yap', 'Destek ekibine yaz' (mailto)

**Bölümler (sırayla):**

1. AuthLayout kabuğu
2. Yükleniyor: 3 Skeleton
3. Hata EmptyState (H1) (noOrganization hata metni) + Tekrar dene
4. Ana: ShieldAlert ikonlu EmptyState (H1) + duruma göre açıklama + üç düğme

**Eylemler:**

- **Tekrar dene** (primary; EmptyState eylem alanı): Üyelik sorgusunu yeniler (askı kalktıysa '/'a geçilir); ekran açılışta da bir kez yeniler
- **Çıkış Yap** (secondary; EmptyState eylem alanı): signOut → /login
- **Destek ekibine yaz** (secondary; EmptyState eylem alanı): mailto: destek adresi, konu 'Okul — hesap erişimi hakkında'

**Dört durum:** yükleniyor — 3 Skeleton; boş — Üyelik gelmişse '/' yönlendirmesi; hata — Üyelik hatası EmptyState + Tekrar dene; askı sorgusu hatasında genel hata cümlesi; yetkisiz — Uygulanmaz

**Bulgular:**

- [orta · ux] Birincil düğme 'Tekrar dene' (sayfayı yenile) iken sorun idari: asıl eylem iletişim ('Destek ekibine yaz' ikincil). Kapatılmış (cancelled) okulda 'Tekrar dene'nin anlamı yok. — kanıt: apps/web/src/routes/organization-suspended.tsx · eylem alanı — öneri: Birincil 'Destek ekibine yaz'; 'Tekrar dene' ikincil ve yalnız askıda (suspended) görünsün.
- [orta · ux] Metin rol-körü: veli/öğretmene de 'İlk Adım Portal ekibiyle iletişime geçin' deniyor; asıl muhatabı okul yönetimi. get_my_suspended_orgs rol döndürmediği için ekran ayrım yapamıyor. — kanıt: features/auth/messages.ts · askidaOkul.aciklamaAskida; guards.tsx · get_my_suspended_orgs satırı (organization_id, name, status) — öneri: RPC'ye role ekle; owner/admin → platform ekibi, teacher/parent → okul yönetimi.
- [orta · islev] İletişim yalnız mailto: bağlantısı — web posta kullanan okul bilgisayarlarında hiçbir şey açmayabilir; adres metin olarak görünmüyor. Üstelik destek adresi kişisel bir Gmail hesabı (kodda 'Geçici adres — domain+Resend kurulunca değişecek' notuyla); hem bu ekranda hem tüm giriş altbilgilerinin 'Destek' bağlantısında müşteriye görünüyor. — kanıt: apps/web/src/lib/destek.ts · DESTEK_EPOSTA; features/legal/components/hukuk-altbilgi.tsx — öneri: Adresi düğmenin altında metin + 'Kopyala' olarak göster; alan adı/Resend (açık kullanıcı adımı) tamamlanınca marka adresine geç — kullanıcı kararı.

**Yeniden düzenleme fırsatları:**

- Ortak kapı ekranı bileşeni: durum çipi ('Askıda' warning / 'Kapatıldı' neutral — Badge tonları), role göre muhatap cümlesi, iletişim bloğu (adres metin + kopyala + mailto), ghost 'Çıkış yap'.
- 'Tekrar dene' ikincil metin bağlantısı; askı kalkınca otomatik yoklama (30 sn).

**Görüntü notları:** Görüntü yok. Kod: ikon + H1 + açıklama + üç düğme flex-wrap. KORUNACAKLAR: ters guard tek kaynağı (yalnız memberships; döngü riski bilinçli kapatıldı), okul adının cümleye gömülmesi, açılışta üyelik yenileme (askı kalkışı F5'siz fark edilir), destek e-postası konu satırının okul adını taşıması.

### /admin (gömülü ekran — RequirePlatformAdmin 'kurulum' dalı; ayrı rota değil, URL /admin kalır) — İki Aşamalı Doğrulama gerekli

**Roller:** Yalnız platform_admin bayraklı ama doğrulanmış TOTP faktörü OLMAYAN hesap (faktörü varsa MfaChallengeGate kod ekranına yollar) · **Amaç:** Platform yönetici hesabının panele girmeden önce iki aşamalı doğrulamayı kurmasını zorunlu kılan tam sayfa ekran; Profilim → Güvenlik'teki kurulum sihirbazını (QR → kod → kurtarma kodları) gömer. Kurulum bitince AAL yeniden sorgulanır.

**Dosyalar:** `apps/web/src/routes/mfa-zorunlu.tsx`, `apps/web/src/routes/guards.tsx (RequirePlatformAdmin)`, `apps/web/src/features/mfa/components/kurulum-sihirbazi.tsx`, `apps/web/src/features/mfa/components/kurtarma-kodlari.tsx`, `apps/web/src/features/mfa/messages.ts`, `apps/web/src/features/auth/messages.ts (mfaZorunlu)`

**Başlık şeridi:** açıklama var — "'Platform yönetici hesapları İki Aşamalı Doğrulama olmadan panele giremez. Devam etmek için aşağıdaki kurulumu tamamlayın.'"; eylemler: —

**Gezinme:** sekmeler — (yok); alt gezinme: 'Çıkış Yap' (ghost, sol; /admin/login'e döner)

**Bölümler (sırayla):**

1. max-w-sm Card: H1 + açıklama
2. KurulumSihirbazi: Uygulamayı Bağla (QR + 'Kod taranamıyor mu?' anahtar göster/kopyala) → Kodu Doğrula (6 hane) → Kurtarma Kodlarınızı Saklayın (10 kod; Kopyala · Yazdır · İndir (.txt) · 'Kaydettim, Devam Et' + onay diyaloğu)
3. 'Çıkış Yap'
4. Yerel Toaster

**Eylemler:**

- **Devam Et / Doğrula / Geri** (primary; Sihirbaz adımları): QR → kod doğrulama → kurtarma kodları — koşul: Adıma göre
- **Anahtarı göster / Kopyala** (ikon; QR adımı): TOTP anahtarını aç/kapa, panoya kopyala
- **Kopyala · Yazdır · İndir (.txt) · Kaydettim, Devam Et** (secondary; Kurtarma kodları adımı): Kodları saklama ve onay
- **Çıkış Yap** (ghost; Kart altı (sol)): signOut → /admin/login

**Veri giriş alanları:**

- Kod doğrulama › **Doğrulama Kodu** (sayı, zorunlu): 6 hane; hatalıysa toast — Hata yalnız toast

**Listeler:**

- **Kurtarma kodları** — sütunlar: 10 tek kullanımlık kod; süzgeçler: —; sıralama: Sunucu sırası; sayfalama: yok; kart dönüşümü: Izgara; satır eylemleri: —

**Dört durum:** yükleniyor — Sihirbaz 'Kod hazırlanıyor…' ve 'Kurtarma kodlarınız hazırlanıyor…' iskeleti; guard AAL beklerken FullPageLoading; boş — Uygulanmaz; hata — Kurulum başlatılamadı EmptyState + Tekrar dene; kurtarma üretimi düşerse 'Tekrar dene' + 'Yine de devam et'; yetkisiz — Bayraksız kullanıcı '/' adresine yönlenir (bu ekran görünmez)

**Bulgular:**

- [düşük · gorsel] QR, anahtar ve 10 kurtarma kodu 384 px'lik tek sütunlu kartın içine sıkıştırılmış; ekran 1280 px'te boş zeminde küçük bir kart, kurtarma kodları ızgarası dar. — kanıt: apps/web/src/routes/mfa-zorunlu.tsx · Card max-w-sm — öneri: AuthShell 'platform' varyantında max-w-md/lg; QR solda, adım açıklaması sağda.
- [düşük · ux] Kod doğrulama hatası yalnız toast (mobilde kaybolur); sihirbazın yerel Toaster'ı ayrıca mount ediliyor. — kanıt: features/mfa/components/kurulum-sihirbazi.tsx (toast.error) ; routes/mfa-zorunlu.tsx (Toaster) — öneri: Kod alanı altında kalıcı hata satırı (dogrulama.tsx FormHata kalıbı).

**Yeniden düzenleme fırsatları:**

- Platform AuthShell varyantında iki sütun: solda neden zorunlu olduğu ve 3 adım özeti, sağda adım kartı; kurtarma kodları için 'Yazdırdım/İndirdim' işareti zorunlu kutusu.

**Görüntü notları:** Görüntü yok (platform admin dışında erişilemez). KORUNACAKLAR: rotasız gömme kararı (döngü kilidi önlenir), kurulum sonrası AAL'in sunucudan yeniden sorgulanması, kurtarma kodu üretimi düşerse bilinçli 'Yine de devam et' seçimi, 'Çıkış Yap' kaçışı.

### (guard ekranları — rota değil) FullPageLoading · UyelikGuardHatasi · SubscriptionGuardError · OnayDurumuHatasi · MfaChallengeGate yüklemesi — Okul bilgin yüklenemedi (UyelikGuardHatasi) · Onay durumu okunamadı (OnayDurumuHatasi) · Abonelik durumu doğrulanamadı (SubscriptionGuardError — h1 yok, başlık <p>) · yüklemede başlık yok

**Roller:** Her oturumlu rol; guard zincirinin (RequireOrg → GirisSonrasiKapi → RequireActiveSubscription) erken dönüşleri · **Amaç:** Guard'ların veri sorguları yüklenirken ya da başarısız olurken gösterdiği tam sayfa iskelet ve hata ekranları; fail-closed (hata 'okul yok' sayılmaz, mükerrer okul kapısı kapalı).

**Dosyalar:** `apps/web/src/routes/guards.tsx`, `apps/web/src/routes/giris-sonrasi-kapi.tsx`, `apps/web/src/routes/mfa-gate.tsx`, `apps/web/src/routes/route-messages.ts`, `apps/web/src/features/subscription/messages.ts (guardHata)`, `apps/web/src/features/legal/messages.ts (kapi)`

**Başlık şeridi:** açıklama var — "EmptyState açıklamaları: 'Bağlantıda bir sorun oldu, bu yüzden okul bilgin yüklenemedi.' · 'Bağlantınızı kontrol edip tekrar deneyin.' · 'Hukuki onay kayıtlarınıza ulaşılamadı. Bağlantınızı kontrol edip tekrar deneyin.'"; eylemler: —

**Gezinme:** sekmeler — (yok); alt gezinme: Yok — çıkış/destek bağlantısı yok; tek eylem 'Tekrar dene'

**Bölümler (sırayla):**

1. FullPageLoading: min-h-dvh ortada max-w-sm üç çubuk Skeleton (role=status, aria-label 'Yükleniyor'); her tembel rota Suspense'i ve tüm guard bekleme dalları AYNI iskeleti kullanır
2. UyelikGuardHatasi: EmptyState (H1) 'Okul bilgin yüklenemedi' + 'Tekrar dene'
3. SubscriptionGuardError: EmptyState 'Abonelik durumu doğrulanamadı' + 'Tekrar dene' (muaf rotalar bu hatada da serbest)
4. OnayDurumuHatasi: EmptyState (H1) 'Onay durumu okunamadı' + 'Tekrar dene'

**Eylemler:**

- **Tekrar dene** (primary; Her üç hata ekranı): İlgili guard sorgusunu yeniler — koşul: Hatada

**Dört durum:** yükleniyor — FullPageLoading (jenerik üç çubuk); boş — Uygulanmaz; hata — Üç ayrı EmptyState (üyelik / abonelik / onay); yetkisiz — Uygulanmaz

**Bulgular:**

- [orta · ux] Guard hata ekranlarında çıkış ve destek yolu yok: AppShell/Topbar henüz mount olmadığından kullanıcı yalnız 'Tekrar dene'ye basabilir; kalıcı bir hata (askıdaki oturum, bozuk üyelik) halinde ekranda kalır. Kodun kendi notu 'yapılamayan yönerge verilmez' diyor, oysa signOut kabuktan bağımsız çalışır. — kanıt: apps/web/src/routes/guards.tsx · UyelikGuardHatasi, SubscriptionGuardError; route-messages.ts · uyelikHatasi.aciklama yorumu — öneri: Üç ekrana da ghost 'Çıkış yap' ve destek e-postası ekle (signOut + mailto kabuksuz çalışır).
- [orta · metin] 'Okul bilgin yüklenemedi' ve 'Aradığın sayfa…' (404) 'sen' hitabında; diğer kapı ve guard metinleri 'siz'. G93'ün 'siz/hitapsız' kararından kalan artık. — kanıt: apps/web/src/routes/route-messages.ts · uyelikHatasi, bulunamadi.aciklama — öneri: 'Okul bilgileriniz yüklenemedi' / 'Aradığınız sayfa…'.
- [düşük · erisilebilirlik] SubscriptionGuardError EmptyState'inde titleAs='h1' verilmemiş: bu tam sayfa ekranda hiç h1 yok (UyelikGuardHatasi ve OnayDurumuHatasi h1 üretiyor); §9.4 md.11 tek-h1 sözleşmesinin deliği. — kanıt: apps/web/src/routes/guards.tsx · SubscriptionGuardError (EmptyState titleAs yok) vs UyelikGuardHatasi (titleAs=h1) — öneri: titleAs='h1' ekle.
- [düşük · performans-algisi] Her tembel rota ve her guard bekleme dalı aynı jenerik üç çubuk iskeleti gösteriyor; ilk girişte (AppShell chunk'ı + dashboard chunk'ı seri) bu iskelet iki kez art arda çıkıp yerleşim sıçraması yaratıyor. (Sayfa iskeletlerinin konsolide edilmemesi kararı sayfa içi iskeletler içindir; rota düzeyi fallback jenerik kalmaya devam eder.) — kanıt: routes/guards.tsx · FullPageLoading; routes/router.tsx · suspended() — öneri: AppShell fallback'i kabuk-biçimli iskelet (yan menü + üst çubuk bloğu) olsun.

**Yeniden düzenleme fırsatları:**

- Üç hata ekranı için ortak 'KapiEkrani' bileşeni: ikon, başlık, açıklama, 'Tekrar dene', ghost 'Çıkış yap', iletişim bloğu; hata kodunu Sentry'ye yollayan kısa referans numarası ('Destek için: #AB12').
- AppShell fallback'ine sabit kabuk iskeleti; içerik alanında jenerik üç çubuk.

**Görüntü notları:** Görüntü yok (geçici ekranlar). KORUNACAKLAR: fail-closed ilke (hata = 'okul yok' değil), muaf rotaların hata durumunda da erişilebilir kalması, spinner yerine iskelet, h1 paritesi için titleAs='h1'.

