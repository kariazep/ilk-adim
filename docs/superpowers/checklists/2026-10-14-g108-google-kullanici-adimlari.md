# G108 — Google ile giriş: 🔒 Kullanıcı Adımları (2026-10-14)

**Durum (2026-10-14):** Google ile giriş kodu `dev` dalında hazır; canlıya çıkış 5. adımdadır ve yalnız sizin onayınızla yapılır.
Aşağıdaki adımları kod yapamaz — Google, Supabase ve GitHub hesaplarınızda sizin yapmanız gerekir. Belgede iki Supabase projesi geçer:
**dev** = deneme (geliştirme) projesi `anaokulu-dev`, **prod** = canlı proje `anaokulu-prod`. Canlı site: `https://ilkadimportal.netlify.app`.

## Sıra uyarısı

**3. adım (Supabase panelinde Google'ın açılması) bitmeden `VITE_GOOGLE_GIRIS` ayarı AÇILMAZ (4. adım).** Bu ayar, "Google ile devam et"
düğmesini siteye koyan anahtardır; bir **GitHub Variable**'dır (GitHub deposunda saklanan, yayın sırasında okunan ayar değeri — şifre
değildir). Ayar açılmadıkça düğme canlıda görünmez; yani 1–3. adımlar bitmeden hiçbir kullanıcı yarım kurulmuş bir düğmeye basamaz.
Düğme, **sağlayıcı** (provider: Supabase'in giriş yollarından her biri — e-posta, Google gibi) panelde açılmadan canlıya çıkarsa
basan kullanıcı Google yerine bir hata sayfası görürdü. Yayın (5. adım) da yalnız sizin onayınızla yapılır.

## 1. Google Cloud

**Google Cloud**, Google'ın geliştirici konsoludur; bir "proje" bir uygulamaya ait ayarların durduğu kutudur.

1. `https://console.cloud.google.com` adresine Google hesabınızla girin. Sayfanın üstündeki proje seçiciye (proje adının yazdığı düğme)
   tıklayın → **New project** (Yeni proje) → ad: `ilk-adim-portal-giris` → **Create**. **Ayrı proje öneriyoruz:** Yardım Merkezi'nin kullandığı
   Gemini (yapay zekâ) anahtarı da bir Google projesinde durur; ikisi karışmasın.
2. Yeni proje seçiliyken `https://console.cloud.google.com/auth/overview` adresini açın (**Google Auth Platform** — Google ile giriş
   ayarlarının toplandığı bölüm; menüde de aynı adla aranabilir). İlk açılışta **Get started** düğmesi çıkar: uygulama adı `İLK ADIM PORTAL`,
   destek e-postası olarak kendi adresiniz; **Audience** sorusunda (kitle: uygulamayı kimlerin kullanabileceği) **External** (harici: herhangi
   bir Google hesabı) seçin; iletişim e-postasını yazıp sözleşmeyi onaylayın → **Create**.
3. Sol menüde **Branding** (markalama): Google'ın "bu uygulama hesabınızla giriş yapmak istiyor" dediği **rıza ekranında** (consent screen)
   görünen ad, logo ve bağlantılar burada girilir. Şunları yazın:
   - Uygulama adı: `İLK ADIM PORTAL`
   - Kullanıcı destek e-postası: sizin ya da okulun destek adresi
   - Logo: kare bir PNG (en az 120 × 120 piksel)
   - Uygulama ana sayfası: `https://ilkadimportal.netlify.app`
   - Gizlilik politikası bağlantısı: `https://ilkadimportal.netlify.app/hukuki/aydinlatma`
   - Hizmet şartları bağlantısı: `https://ilkadimportal.netlify.app/hukuki/kosullar`
   - **Authorized domains** (yetkili alan adları): `ilkadimportal.netlify.app`, `<dev-ref>.supabase.co` ve `<prod-ref>.supabase.co`.
     `<dev-ref>` ve `<prod-ref>` iki Supabase projesinin kimliğidir (20 harflik dizi): `https://supabase.com/dashboard` → ilgili proje →
     **Project Settings** → **General** → **Reference ID**.
   - Geliştirici iletişim e-postası

   Sonra **Save**. **Not:** marka doğrulaması yetkili alan adlarının TAMAMININ sahipliğini ister; `<ref>.supabase.co` adresleri size ait bir
   alan adı olmadığından doğrulanamaz — logonun ve adın rıza ekranında görünmesi özel alan adı olmadan geçmeyebilir (6. adım, kapanış
   dumanı (10)).
4. Sol menüde **Audience**: **User type** (kullanıcı türü) **External** olmalı. **Publishing status** (yayın durumu) "Testing" ise **Publish
   app** (uygulamayı yayınla) ile "In production" durumuna alın; aksi hâlde yalnız "Test users" listesine eklediğiniz hesaplar Google ile
   girebilir. Yalnız temel izinler istendiği için Google'ın ayrıca inceleme yapması gerekmez.
5. Sol menüde **Data Access** (veri erişimi) → **Add or remove scopes** (kapsam: uygulamanın Google hesabından isteyeceği izin). Şu üçünü
   seçin: `openid`, `.../auth/userinfo.email`, `.../auth/userinfo.profile` → **Update** → **Save**.

## 2. İki OAuth istemcisi

Bir **OAuth istemcisi**, Google'a "şu uygulama kullanıcılar adına Google ile giriş isteyebilir" diyen kayıttır. **Dev ve prod için AYRI iki
istemci** açılır — anahtarları karışmasın. Her istemcide iki adres türü vardır: **yetkili JavaScript kaynağı** (girişin başlatılabileceği
site adresi) ve **yönlendirme adresi** (redirect URI: Google'ın girişten sonra kullanıcıyı geri gönderdiği adres). Yönlendirme adresi her
Supabase projesi için `https://<proje-ref>.supabase.co/auth/v1/callback` biçimindedir; doğru adresi kopyalamanın en kolay yolu: Supabase paneli
(`https://supabase.com/dashboard`) → ilgili proje → **Authentication** → **Providers** (menüde "Sign In / Providers" adıyla da görünebilir) →
**Google** → **Callback URL (for OAuth)** satırındaki kopyala düğmesi.

Google Cloud'da sol menü **Clients** (istemciler) → **Create client** → **Application type: Web application**:

1. **dev istemcisi** — Name: `İLK ADIM PORTAL — dev`
   - **Authorized JavaScript origins**: `http://localhost:5173` ve `http://localhost:4173`
   - **Authorized redirect URIs**: `https://<dev-ref>.supabase.co/auth/v1/callback`
2. **prod istemcisi** — Name: `İLK ADIM PORTAL — prod`
   - **Authorized JavaScript origins**: `https://ilkadimportal.netlify.app` (**localhost EKLENMEZ**)
   - **Authorized redirect URIs**: `https://<prod-ref>.supabase.co/auth/v1/callback`

Her istemci için **Create**'e basınca bir pencere açılır: **Client ID** (istemcinin kimliği) ve **Client secret** (gizli anahtar — şifre gibi
saklanır, kimseyle paylaşılmaz, sohbete ya da e-postaya yazılmaz). **İki çift Client ID + Secret'ı şifre yöneticinize** "dev" ve "prod"
etiketiyle kaydedin. Secret'ı pencere kapanmadan kopyalayın ya da JSON dosyasını indirin; sonradan yeniden görüntülenemeyebilir.

## 3. Supabase paneli (önce dev, sonra prod)

1. `https://supabase.com/dashboard` → **önce `anaokulu-dev`** projesi → sol menü **Authentication** → **Providers** → **Google** → **Enable
   Sign in with Google** düğmesini açın → **Client IDs** kutusuna dev istemcisinin Client ID'sini, **Client Secret** kutusuna dev
   Client secret'ını yapıştırın → **Save**. Diğer seçeneklere ("Skip nonce checks", "Allow users without an email") dokunmayın; kapalı kalsın.
2. Aynısını **`anaokulu-prod`** projesinde, **prod** Client ID + Secret ile yapın.
3. Kontrol: **Authentication** → **URL Configuration** → **Redirect URLs** (Google'dan dönüşte izin verilen site adresleri). Canlı projede
   `https://ilkadimportal.netlify.app/**` zaten bulunmalı; dev projesinde deneme yapacaksanız `http://localhost:5173/**` (ve yalnız
   `http://localhost:4173` üzerinden deneyecekseniz `http://localhost:4173/**`) bulunsun. Eksik olanı ekleyin.

## 4. GitHub Variable

**3. adımdan SONRA.** `https://github.com/kariazep/Anaokulu-Kay-t-ve-Kura-Y-netim-Sistemi` → **Settings** → soldan **Secrets and variables** →
**Actions** → **Variables** sekmesi (doğrudan adres: `.../settings/variables/actions`) → **New repository variable** → Name:
`VITE_GOOGLE_GIRIS` → Value: `1` → **Add variable**.

Ayar yalnız bir sonraki yayında siteye girer (düğme o zamana kadar görünmez); tek başına canlıyı değiştirmez. Ayarı sonradan silmek ya da
boşaltmak, düğmeyi bir sonraki yayında canlıdan kaldırır.

## 5. Yayın

1. **PR** (pull request: `dev` dalındaki değişikliklerin canlı `main` dalına alınması için açılan istek) yalnız sizin onayınızla açılır ve
   birleştirilir. Onayınızı vermeden canlıya hiçbir şey çıkmaz.
2. Birleştirmeden sonra **Actions** (GitHub'ın otomatik çalışan yayın işlemleri) devreye girer; veritabanı değişikliği dosyası (**migration**)
   `20261013100000_g108_hukuki_onay_oturum.sql` canlı veritabanına OTOMATİK uygulanır. **Elle uygulanmaz**; Supabase paneline elle SQL yazılmaz.
3. Takip: `https://github.com/kariazep/Anaokulu-Kay-t-ve-Kura-Y-netim-Sistemi/actions` → "deploy" iş akışı yeşil bitmelidir (yaklaşık 3 dakika).

## 6. Marka doğrulaması (isteğe bağlı)

Google'ın rıza ekranında uygulama adının ve logonun görünmesi için marka doğrulaması gerekir; birkaç iş günü sürer. Google Cloud →
**Google Auth Platform** → **Verification Center** (doğrulama merkezi) → doğrulama başvurusunu başlatın ve ekrandaki yönergeleri izleyin.

**Önemli:** doğrulama, 1. adımda yazdığınız yetkili alan adlarının TAMAMININ sahipliğini ister (Google Search Console ile).
`<ref>.supabase.co` adresleri size ait olmadığından doğrulanamaz; özel alan adı olmadan bu doğrulama geçmeyebilir. Doğrulama geçmese de
Google ile giriş ÇALIŞIR — yalnız rıza ekranında uygulama adı yerine Supabase proje adresi görünebilir. Kapanış dumanının (10) maddesi buna göre
değerlendirilir.

## 7. Kapanış dumanı

Yayın bittikten sonra, canlıda (`https://ilkadimportal.netlify.app`) ve **gerçek bir Google hesabıyla** denenir:

- (1) `/login` → "Google ile devam et" → Google hesap seçici ekranı görünür (Google her seferinde hesap sorar) → hesabı seçince okul paneli açılır.
- (2) `/register` → Google (daha önce hiç kullanılmamış bir Google adresiyle) → hukuki onay ekranı → "okul yok" sayfası (oturum açık hesabın e-postası görünür) → "Okulunu Kur" → okul kurulur; profil adı dolu gelir.
- (3) Veli daveti → Google (davetin gönderildiği e-postayla eşleşen hesap) → daveti kabul → veli portalı açılır.
- (4) Davet → Google (davetle eşleşmeyen farklı bir e-posta) → "farklı hesap" uyarısı → "Çıkış yapıp doğru hesapla gir" → hesap seçici yine çıkar → doğru hesap → daveti kabul.
- (5) Şifreyle açılmış mevcut bir hesap + aynı e-postalı Google → aynı hesaba girilir, okul üyeliği korunur.
- (6) E-postasını doğrulamamış şifreli bir hesap + aynı e-postalı Google → Google girişi çalışır; eski şifreyle giriş artık reddedilir.
- (7) Google ekranında iptal → "Giriş tamamlanamadı" ekranı; adres çubuğunda `#access_token…` gibi uzun bir parça (token) kalmaz.
- (8) İki aşamalı doğrulaması (TOTP) açık hesap + Google → kod ekranı → kod girilince panel.
- (9) Mevcut bir okul kullanıcısı yayından sonraki ilk girişinde hukuki onay ekranını bir kez görür; "Devam et"e TEK basış yeter; ikinci girişte ekran çıkmaz.
- (10) Google rıza ekranında uygulama adı ve logo görünür (6. adımdaki marka doğrulaması geçtiyse; geçmediyse Supabase adresi görünebilir — bilinen, kabul edilen durum).
- (11) `/hukuki/aydinlatma` ve `/hukuki/kosullar` adresleri oturum açmadan açılır; `/login` sayfasının altındaki "Aydınlatma Metni" ve "Kullanım Koşulları" bağlantılarından ulaşılır (bağlantı yeni sekmede açılır).
- (12) Telefonda `/login`: Google düğmesi ve "veya e-postanızla giriş yapın" ayırıcısı düzgün görünür.
- (13) Destek oturumu başlatılınca (platform yönetiminden, okul adına) okul paneli açılır; hukuki onay ekranı ÇIKMAZ.
- (14) Google ile açılmış hesaba Hesabım → "Giriş yöntemi" bölümünden şifre belirlenir; sonra e-posta + şifreyle de giriş çalışır.
- (15) Şifreli mevcut hesap ile ilk Google girişi → "Yeni şifre belirleyin" ekranı ZORUNLU çıkar → yeni şifre belirlenir → eski şifre reddedilir, başka cihazdaki açık oturum kapanmıştır; ikinci Google girişinde bu ekran ÇIKMAZ.

## K-G108-7 ve K-G108-3 notu

Yayından sonra kullanıcıları iki şey etkiler; okullara **önceden duyuru** yapmanız önerilir:

- **K-G108-7 — yeni şifre:** şifreyle açılmış hesabına ilk kez Google bağlayan her kullanıcı bir kez zorunlu olarak yeni bir şifre belirler ve
  diğer cihazlarındaki oturumları kapanır. Amaç, sızan bir davet bağlantısıyla açılmış hesapta eski şifreyi tutan kişinin erişimini düşürmektir.
  Yeni Google hesapları ve Hesabım'dan sonradan şifre belirleyenler etkilenmez.
- **K-G108-3 — hukuki onay:** her okul kullanıcısı (kurucu, yönetici, öğretmen, muhasebe, veli) yayından sonraki ilk girişinde güncel Platform
  Aydınlatma Metni ve Kullanım Koşulları için "Güncel metinleri onaylayın" ekranını bir kez görür; iki kutuyu işaretleyip "Devam et"e basmak
  yeterlidir. Duyuru önerisi: "Giriş yaptığınızda bir kez çıkan onay ekranında iki kutuyu işaretleyip Devam et'e basmanız yeterli." Destek
  oturumundaki platform operatörü ve bakım duyurusu açıkken bu ekran çıkmaz.
