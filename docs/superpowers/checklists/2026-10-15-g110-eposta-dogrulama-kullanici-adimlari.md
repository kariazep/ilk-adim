# G110 — E-posta doğrulama: 🔒 Kullanıcı Adımları (2026-10-15)

**Durum (2026-10-15):** E-posta doğrulama zorunluluğunun kodu `dev` dalında hazır (yerel; canlıya çıkış ayrı karardır ve yalnız sizin onayınızla
yapılır). Bu işle birlikte yeni kayıt olan kurucu, e-postasındaki bağlantıya tıklamadan uygulamaya giremez; veritabanı da e-postasını doğrulamamış
hesabın okul verisini görmesini ayrıca engeller. Aşağıdaki adımları kod yapamaz — Supabase panelinde ve canlı sitede sizin yapmanız gerekir.
Belgede iki Supabase projesi geçer: **dev** = deneme (geliştirme) projesi `anaokulu-dev`, **prod** = canlı proje `anaokulu-prod`. Canlı site:
`https://ilkadimportal.netlify.app`. Bu belgeye şifre, erişim jetonu, gerçek proje kimliği ya da kişisel e-posta adresi YAZILMAZ; `<ref>` her
projenin kimliği için yer tutucudur.

## Sıra uyarısı

**1–4. adımlar YAYINDAN (`dev` → `main`) ÖNCE yapılır; 5. adım yayından SONRA yapılır.** Yayın, `dev` dalındaki değişikliklerin canlı `main`
dalına alınmasıdır (**PR** — pull request: değişiklikleri canlı dala almak için açılan istek; yalnız sizin onayınızla açılır ve birleştirilir).
Sebep: bu iş yayına çıkınca e-postasını doğrulamamış bir hesap okul verisini hiç göremez (4. adım bunun canlıda kimseyi etkileyip etkilemediğini
ölçer) ve e-posta gönderen servis yetersizse yeni kayıtlar doğrulama e-postası alamaz (3. adım).

## 1. "Confirm email" ve "Confirm phone" ayarları (dev + prod)

**GoTrue**, Supabase'in giriş (kimlik doğrulama) servisidir. **Confirm email** (e-posta onayı) açıkken yeni hesap, e-postadaki bağlantıya
tıklanmadan oturum açamaz. **Confirm phone** (telefon onayı) telefonla kayıt için aynı şeydir; bu ürün telefonla kayıt kabul etmez, ama iki onay
BİRLİKTE açıkken GoTrue, zaten kayıtlı bir e-postayla yapılan yeni kayıtta hata yerine "sahte başarılı" bir yanıt döner — uygulama bu yanıtı da
"Bu e-posta ile bir hesap zaten var." mesajına çevirir. Bu yüzden canlıdaki gerçek değer bilinmelidir. Önce **`anaokulu-dev`**, sonra
**`anaokulu-prod`** için:

1. `https://supabase.com/dashboard` → proje → sol menü **Authentication** → **Sign In / Providers** (eski panel sürümünde **Providers**) →
   **Email** satırına tıklayın → **Confirm email** düğmesi **AÇIK** olmalı. Kapalıysa açın → **Save**.
2. Aynı sayfada **Phone** satırına tıklayın → **Confirm phone** değerini (panel sürümüne göre "Enable phone confirmations" gibi bir adla
   görünebilir) olduğu gibi **not edin** (açık mı, kapalı mı). Bu değeri değiştirmeyin; yalnız 6. adımda bildirilecek.
3. Kontrol (önerilir): **Management API**, panelde gördüğünüz ayarları komutla okumanızı sağlayan Supabase arayüzüdür. Bunun için bir **kişisel
   erişim jetonu** (hesabınıza ait, şifre gibi saklanan anahtar) gerekir: `https://supabase.com/dashboard/account/tokens` → **Generate new
   token** → ad: `g110-kontrol` → oluşturup kopyalayın. **Jetonu sohbete, e-postaya ya da herhangi bir belgeye YAZMAYIN**; yalnız kendi
   terminalinize yapıştırın ve işiniz bitince aynı sayfadan silin. `<ref>` = o projenin **Reference ID**'si (20 harflik dizi):
   panel → proje → **Project Settings** → **General** → **Reference ID**. Windows PowerShell'de:

   ```powershell
   $env:SUPABASE_ACCESS_TOKEN = "<jetonu buraya yapıştırın>"
   Invoke-RestMethod -Uri "https://api.supabase.com/v1/projects/<ref>/config/auth" -Headers @{ Authorization = "Bearer $env:SUPABASE_ACCESS_TOKEN" } | Select-Object mailer_autoconfirm, sms_autoconfirm
   Remove-Item Env:SUPABASE_ACCESS_TOKEN
   ```

   Beklenen: `mailer_autoconfirm` **False** (False = e-posta onayı AÇIK; True = KAPALI, hesap onaysız açılır). `sms_autoconfirm` değerini not edin
   (False = telefon onayı AÇIK, True = KAPALI). Komutu iki projede de (`<ref>` değiştirerek) çalıştırın.

## 2. Redirect URLs

**Redirect URLs**, e-postadaki bir bağlantıya tıklandıktan sonra kullanıcıyı geri gönderebilecek site adresleri listesidir. Doğrulama bağlantısı
`https://ilkadimportal.netlify.app/auth/callback` sayfasına döner; bu adres listedeki bir kalıpla kapsanmalıdır.

1. `https://supabase.com/dashboard` → **`anaokulu-prod`** → **Authentication** → **URL Configuration** → **Redirect URLs** listesinde
   `https://ilkadimportal.netlify.app/**` satırı **var mı** bakın.
2. Yoksa **Add URL** → bu satırı yazın → **Save**. (Deneme projesinde deneme yapacaksanız `http://localhost:5173/**` de bulunsun.)

## 3. E-posta servisi (saatte 2 e-posta sınırı)

Supabase'in **yerleşik e-posta servisi** (kendi e-posta sağlayıcınızı bağlamadan kullanılan, deneme amaçlı servis) **saatte yalnızca 2 e-posta**
gönderebilir. Zorunlu doğrulamada her yeni kayıt ve her "tekrar gönder" bir e-posta demektir; yani yerleşik servisle saatte 2'den fazla yeni
kullanıcı doğrulama e-postası alamayabilir. Bu yüzden:

1. **Resend + alan adı kurulumu** (`teknik-mimari.md` §8.4: resend.com hesabı, alan adı doğrulaması — SPF + DKIM + DMARC kayıtları —, Supabase
   SMTP ayarı) bu işin önceliğidir. Henüz yapılmadıysa yayından önce tamamlanması önerilir; yapılmayacaksa bu sınırın bilinçli kabul edildiğini
   Fable'a bildirin.
2. Doğrulama e-postası şablonu panele kopyalanmalı (`emails/README.md` "🔒 Panele kopyalama talimatı"): `https://supabase.com/dashboard` →
   proje → **Authentication** → **Email Templates** → **Confirm signup** → **Subject** alanına `emails/dogrulama.html` dosyasının `<title>`
   metnini ("E-posta adresinizi doğrulayın"), **Message body** alanına dosyanın `<!DOCTYPE html>`'den `</html>`'e tam içeriğini yapıştırın →
   **Save**. Sonra gerçek bir test e-postası gönderip Gmail ve Outlook'ta spam klasörüne düşmediğini doğrulayın.

## 4. Doğrulanmamış hesap sayımı (salt okuma)

Bu iş yayına çıkınca e-postasını doğrulamamış hesaplar okul verisinden kesilir; canlıda böyle hesap olup olmadığı yayından ÖNCE bilinmelidir.

1. `https://supabase.com/dashboard` → **`anaokulu-prod`** → sol menü **SQL Editor** → **New query** (yeni sorgu).
2. Şu tek satırı yapıştırıp **Run**'a basın (yalnız sayar; hiçbir veriyi değiştirmez):

   ```sql
   select count(*) from auth.users where email_confirmed_at is null;
   ```

3. Beklenen sonuç **0**. Sonuç **0 DEĞİLSE yayından ÖNCE Fable'a bildirin** (G110 kapısı bu hesapları okul verisinden keser; yayından sonra
   okullarını göremezler). Hesapların listesini çıkarmaya çalışmayın; yalnız sayıyı bildirmeniz yeter.

## 5. Canlı duman (yayından SONRA)

Yayın bittikten sonra, canlıda (`https://ilkadimportal.netlify.app`) denenir. Deneme hesapları için kendi e-posta adresinizin "artı" biçimini
kullanabilirsiniz (örn. `kendi.adresiniz+g110a@ornek.com`; gelen kutusu aynıdır). 3. adımdaki yerleşik servis sınırı sürüyorsa denemeleri en az
iki ayrı saate bölün.

- (1) Yeni bir adresle `/register` → formu doldurup **Hesap Oluştur** → "E-postanızı doğrulayın" sayfası açılır → gelen e-postadaki doğrulama
  bağlantısına tıklayın → doğrudan okul kurulum sihirbazı (**Okul Bilgileri** adımı) açılır.
- (2) Zaten kayıtlı bir adresle `/register` → formda "Bu e-posta ile bir hesap zaten var." mesajı görünür; yeni bir e-posta GİTMEZ.
- (3) (1)'deki doğrulama bağlantısına ikinci kez tıklayın (gizli pencerede ya da başka tarayıcıda) → "Doğrulama tamamlanamadı" başlığı, bağlantının
  süresinin dolduğunu ya da daha önce kullanıldığını söyleyen açıklama ve **Girişe dön** bağlantısı görünür.
- (4) İkinci bir yeni adresle `/register` → kayıt olun ama e-postadaki bağlantıya TIKLAMAYIN (hesap doğrulanmamış kalır). Sonra aynı adres ve
  şifreyle `/login` → giriş yapılınca hata mesajı değil, "E-postanızı doğrulayın" sayfası açılır; **Doğrulama e-postasını tekrar gönder**
  düğmesi çalışır.
- (5) (4)'teki "tekrar gönder" ile gelen yeni e-postadaki bağlantıya tıklayın → doğrudan okul kurulum sihirbazı açılır (okul yok sayfasına DEĞİL).
  Not: "tekrar gönder"den önceki e-postanın bağlantısı artık geçersizdir; yalnız EN YENİ e-postadakini kullanın.

## 6. Sonuçları Fable'a bildirin

Fable'a şunları yazın (şifre, jeton, gerçek proje kimliği ya da kişisel e-posta adresi YAZMADAN): 1. adım — dev ve prod için **Confirm email** ve
**Confirm phone** değerleri (açık / kapalı; varsa `sms_autoconfirm` çıktısı); 2. adım — Redirect URLs satırı vardı / eklendi; 3. adım — e-posta
servisi durumu (yerleşik / Resend kuruldu); 4. adım — sayım sonucu; 5. adım — (1)–(5) denemelerinin her biri geçti / kaldı. Fable,
`teknik-mimari.md` §8.3 tablosundaki "Confirm phone" satırını canlıdaki gerçek değerle günceller.
