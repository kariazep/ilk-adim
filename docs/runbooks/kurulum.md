# Kurulum

Bu rehber, İLK ADIM'ı okul bilgisayarına kuracak okul yöneticisi içindir. Kurulumdan önce yapılacakları, kurulum dosyasının indirilmesini, ilk açılışı, güncellemeyi ve kaldırmayı sırayla anlatır.

## Kurulumdan önce

- Bilgisayarda **Windows 11** olmalıdır.
- Kurulum yönetici izni istemez. Program yalnız kurulumu yapan Windows kullanıcısı için kurulur; hep aynı Windows kullanıcısıyla açın.
- Bilgisayarı prize takın ve internete bağlı olduğundan emin olun. İnternet yalnız kurulum dosyasını indirmek, yeni sürümleri almak ve kura çekilişinin rastgele sayısı için gerekir.

**Disk şifrelemesini açın.** Bilgisayar çalınır ya da kaybolursa kayıtların okunamaması için Windows'un disk şifrelemesi açık olmalıdır. Kapalıyken program çalışır ama sağlık bilgileri kilitli kalır.

1. **Başlat** menüsünü açın, **BitLocker** yazın ve **BitLocker'ı yönet** seçeneğini açın.
2. **C:** sürücüsünün yanındaki **BitLocker'ı aç** bağlantısına tıklayın.
3. Windows'un verdiği kurtarma anahtarını Microsoft hesabınıza kaydedin ya da yazdırıp okulda kilitli bir yerde saklayın. Anahtarı bu bilgisayarda saklamayın.
4. Şifreleme bitene dek bekleyin; bu sırada bilgisayarı kullanabilirsiniz.

BitLocker seçeneğini bulamıyorsanız Windows'ta **Ayarlar → Gizlilik ve güvenlik → Cihaz şifrelemesi** yolunu izleyip şifrelemeyi açın.

Windows'un kurtarma anahtarı ile İLK ADIM'ın kurtarma anahtarı iki ayrı şeydir. İkisini de saklayın ve kâğıtların üzerine hangisi olduğunu yazın.

## Kurucuyu indirme

1. Tarayıcıda [İLK ADIM sürümler sayfasını](https://github.com/kariazep/ilk-adim-kurulum/releases) açın. Kurulum dosyasını başka bir yerden indirmeyin, size gönderilen bir kopyayı kullanmayın.
2. En üstteki sürümün altında **Assets** başlığındaki dosya listesini bulun.
3. Adı `IlkAdim-Kurulum-` ile başlayıp `.exe` ile biten dosyaya tıklayın. Aradaki sayı sürüm numarasıdır, örneğin `IlkAdim-Kurulum-0.9.0.exe`. Listedeki öbür dosyalar programın kendi kullanımı içindir; indirmeniz gerekmez.
4. İndirme bitince dosyayı **İndirilenler** klasöründe bulun.

## Windows uyarısı (SmartScreen)

Kurulum dosyasını ilk çalıştırdığınızda Windows bir uyarı penceresi gösterebilir. Bunun nedeni kurulum dosyasının dijital imza taşımamasıdır: Windows dosyanın kimden geldiğini doğrulayamadığını söyler. Uyarı tek başına dosyanın zararlı olduğu anlamına gelmez, ama dosyanın doğru dosya olduğunu sizin denetlemeniz gerekir.

Uyarıyı geçmeden önce:

1. Dosyayı yukarıdaki sürümler sayfasından kendiniz indirdiğinizden emin olun.
2. **İndirilenler** klasöründe dosyaya sağ tıklayıp **Özellikler** seçeneğini açın. Dosyanın adını ve boyutunu sürümler sayfasında yazanlarla karşılaştırın.
3. Ad ya da boyut tutmuyorsa dosyayı çalıştırmayın; silin ve sayfadan yeniden indirin. Yine tutmuyorsa destek aldığınız kişiye haber verin.

Ad ve boyut tutuyorsa uyarı penceresinde önce **Daha fazla bilgi** yazısına, sonra **Yine de çalıştır** düğmesine tıklayın. Bu yolu yalnız İLK ADIM'ın kurulum dosyası için kullanın; başka programlarda çıkan aynı uyarıyı geçmeyin.

## Kurulum adımları

1. İndirdiğiniz kurulum dosyasına çift tıklayın. Windows uyarısı çıkarsa yukarıdaki bölümü izleyin.
2. Kullanım koşulları ekranı açılır. Metni okuyun ve kabul ediyorsanız **Kabul Ediyorum** düğmesine basın.
3. Kurulum başlar ve genellikle bir dakikadan kısa sürer.
4. Kurulum bitince program kendiliğinden açılmaz. **Başlat** menüsünü açın, **IlkAdim** yazın ve programı açın. Masaüstüne kısayol konmaz.

## İlk açılış

İlk açılışta program kendi veritabanını hazırlar; bu bir iki dakika sürebilir. Sonra sırayla şunlar sorulur:

1. **Okul bilgileri.** "Okul Bilgileri" adımında okulun adını ve şehrini girin. "İlk Sınıflar" adımında isterseniz birkaç sınıf ekleyin; bunları sonra da ekleyebilirsiniz. Okulun kayıtları daha önce İLK ADIM ile tutulduysa bilgileri doldurmayın, "Elimde yedek var" düğmesine basın ve [yedek rehberindeki](yedek-ve-geri-yukleme.md) üçüncü yolu izleyin.
2. **Uygulama parolası.** "Uygulama parolası belirleyin" ekranında en az 8 karakterlik bir parolayı iki kez yazın ve "Parolayı kaydet" düğmesine basın. Program her açılışta bu parolayı sorar. Parolayı yalnız yetkili kişilerle paylaşın.
3. **Kurtarma anahtarı.** "Kurtarma anahtarınız" ekranındaki 24 karakteri kâğıda yazın ve okulda kilitli bir yerde saklayın. Bu anahtar bir daha gösterilmez; parola da anahtar da kaybolursa program açılamaz. "Kurtarma anahtarını yazdım ve güvenli bir yere koydum." kutusunu işaretleyip "Devam" düğmesine basın.
4. **Yedek klasörü.** "Yedekler nereye kopyalansın?" ekranında "Klasör seç" düğmesine basın. Google Drive kuruluysa onun içinden bir klasör seçin. "Şimdilik geç" düğmesine basarsanız yedekler yalnız bu bilgisayarda kalır; bilgisayar bozulursa kayıtlarla birlikte kaybolur.

Ekranın üstünde disk şifrelemesi uyarısı görürseniz "Nasıl açılır?" düğmesine basın, adımları uygulayın ve "Yeniden denetle" düğmesiyle sonucu görün.

## Güncelleme

Program yeni sürümü günde bir kez kendiliğinden arar ve indirir. Kurulum yalnız siz istediğinizde başlar.

1. Yeni sürüm inince ekranın üstünde bir bildirim çıkar. "Güncelle ve yeniden başlat" düğmesine basın. Aynı düğme "Ayarlar" sayfasında "Güncelleme" satırının içinde de vardır; oradaki "Denetle" düğmesiyle yeni sürümü hemen aratabilirsiniz.
2. "Yeni sürüm kurulsun mu?" penceresini okuyup onaylayın.
3. Program önce yedek alır, sonra kapanır ve yeni sürümle yeniden açılır. Yedek alınamazsa güncelleme başlamaz. Bu sırada bilgisayarı kapatmayın.

Kura töreni ekranı açıkken ya da yedek alınırken güncelleme kurulamaz; bitmesini bekleyin.

Denemelerde, programın kendi indirdiği güncelleme dosyasında Windows'un yukarıdaki uyarıyı göstermesine yol açan internetten indirildi işareti bulunmadı. Bu yüzden güncellemede bu uyarı beklenmez.

Yeni sürüm açılmazsa [yedek rehberindeki](yedek-ve-geri-yukleme.md) Bozuk güncellemeden dönüş bölümünü izleyin.

## Kaldırma

Programı kaldırmadan önce güncel bir yedeğinizin olduğunu ve kurtarma anahtarının yanınızda bulunduğunu denetleyin. Sonra:

1. İLK ADIM'ı kapatın. Program açıkken kaldırma başlamaz.
2. Windows'ta **Ayarlar → Uygulamalar → Yüklü uygulamalar** sayfasını açın.
3. Listede **IlkAdim** satırını bulun, yanındaki üç noktaya ve **Kaldır** seçeneğine tıklayın. Çıkan kaldırma sorusunu onaylayın.
4. "Okul verileri de silinsin mi?" sorusuna yanıt verin. İki yol vardır:

**Yalnız programı kaldırma (önerilen): Hayır.** Program gider; kayıtlar, belgeler ve ayarlar `C:\ProgramData\IlkAdim` klasöründe kalır. Programı yeniden kurduğunuzda kaldığınız yerden sürdürürsünüz.

**Verileri de silme: Evet.** Bu bilgisayardaki bütün öğrenci kayıtları, belgeler, fotoğraflar ve ayarlar kalıcı olarak silinir ve geri getirilemez. Program bir kez daha sorar; emin değilseniz **Hayır** deyin. Bu yolu yalnız bilgisayar okuldan ayrılacaksa ya da kayıtlar başka bilgisayara taşındıysa kullanın. Önce yeni bilgisayarda kayıtların açıldığını görün.

Veriler silinse de `C:\ProgramData\IlkAdim\yedekler` klasörü ve seçtiğiniz yedek klasöründeki kopyalar yerinde kalır. Bilgisayar okuldan ayrılacaksa bu bilgisayardaki yedekler klasörünü elle silin. Sildiğiniz yedeklere bir daha dönemezsiniz; bu yüzden önce başka yerde açılabilen güncel bir yedeğiniz olduğundan emin olun.

## İlgili rehberler

- [Yedek ve geri yükleme](yedek-ve-geri-yukleme.md): yedekler, geri yükleme, kurtarma anahtarının yenilenmesi.
- [Acil durum provası](acil-durum-provasi.md): okul bilgisayarı kullanılamadığında yapılacaklar.
- [Yıllık güvenlik kontrolü](yillik-guvenlik-kontrolu.md): yılda bir yapılacak denetimler.
- [KVKK 2018/10 karşılık listesi](kvkk-2018-10-karsilik.md): güvenlik önlemlerinin programdaki karşılıkları.
