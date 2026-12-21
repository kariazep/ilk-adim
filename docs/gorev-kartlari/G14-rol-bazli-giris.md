## G14 · Rol bazlı giriş ekranı

**TİP:** Uygulama · **Senin maddin:** 1 · **Oturum:** 2

```
GÖREV: Giriş ekranını rol bazlı hale getir.

İSTENEN
Yönetici, öğretmen, muhasebe ve veli için ayrı ayrı giriş noktaları. Kullanıcı
kendine ait butondan giriş yapsın.

KRİTİK GÜVENLİK KURALI — buna mutlaka uy
Giriş ekranındaki rol seçimi SADECE arayüz kolaylığıdır, güvenlik sınırı
DEĞİLDİR. Kullanıcının gerçek rolü her zaman veritabanından / JWT claim'inden
gelir.
- Seçilen rolü doğrulama isteğine yetki bilgisi olarak GÖNDERME.
- Kullanıcı "Yönetici" butonundan girip aslında veli hesabıysa: giriş başarılı
  olur ama kullanıcı kendi gerçek rolünün paneline yönlendirilir. Bilgilendirici
  bir mesaj göster.
- Rol seçimi hiçbir koşulda yetki vermemeli.

İKİNCİ GÜVENLİK KURALI — hesap sızdırma (enumeration)
Hata mesajları rol bazlı bilgi sızdırmamalı.
- "Bu e-posta yönetici değil" YANLIŞ — hesabın varlığını ve rolünü açık eder.
- "E-posta veya parola hatalı" DOĞRU — her durumda aynı mesaj.

TASARIM
1. Giriş sayfası açıldığında dört kart:
   Yönetici | Öğretmen | Muhasebe | Veli
   Her kartta: ikon, rol adı, tek cümlelik açıklama
   ("Okul yönetimi ve raporlar", "Sınıf, yoklama ve veli iletişimi",
    "Aidat ve ödeme takibi", "Çocuğunuza ait bilgiler")
2. Karta tıklanınca o role ait giriş formu açılır. Üstte hangi rolü seçtiği
   yazılı, yanında geri butonu.
3. Seçilen rol localStorage'a yazılır, bir sonraki girişte o rol önden seçili
   gelir ama değiştirilebilir.
4. Mobilde dört kart alt alta, dokunma hedefi en az 44x44px.
5. Her rolün formu aynı bileşeni kullansın, sadece görsel bağlam değişsin.
   Dört ayrı form bileşeni yazma.

EK
- "Parolamı unuttum" bağlantısı her formda
- Giriş sırasında buton devre dışı + yükleniyor göstergesi
- Enter tuşuyla gönderim
- Klavye ile kartlar arasında gezinilebilir

KAPSAM
- Giriş sayfası bileşeni
- Kimlik doğrulama (auth) yardımcı fonksiyonları — sadece yönlendirme mantığı
- Rota koruması (route guard) — sadece giriş sonrası yönlendirme
- i18n dosyaları

KABUL KRİTERLERİ
- [ ] Dört rol kartı görünüyor ve çalışıyor
- [ ] Yanlış rolden giren kullanıcı kendi gerçek paneline yönlendiriliyor
- [ ] Hata mesajı hiçbir durumda rol/hesap bilgisi sızdırmıyor
- [ ] Seçilen rol istemciden yetki olarak gönderilmiyor (kodda doğrula)
- [ ] Mobilde kullanılabiliyor
- [ ] Klavye ile tamamen kullanılabiliyor
- [ ] npm run build hatasız

YAPMA
- Rol bilgisini istemci tarafında yetki kaynağı olarak kullanma
- Dört ayrı giriş formu bileşeni yazma
- Kayıt olma (signup) akışına dokunma
- Parola politikasını değiştirme (o G27'de)
```
