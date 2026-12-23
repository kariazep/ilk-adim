# Yedek ve geri yükleme

Bu rehber, İLK ADIM'ı okulda kullanan yönetici içindir. Yedeğin ne zaman alındığını, nerede durduğunu, bilgisayar bozulduğunda ya da yanlış bir işlem yapıldığında kayıtların nasıl geri getirileceğini anlatır. Teknik bilgi gerekmez; her adımda nereye tıklanacağı yazılıdır.

## Yedek ne zaman alınır

Yedek, okulun bütün kayıtlarının, belgelerinin ve fotoğraflarının tek dosyada toplanmış, parolayla şifrelenmiş kopyasıdır. İLK ADIM yedeği çoğu zaman kendiliğinden alır:

- **Program açılırken:** son yedekten beri kayıtlar değiştiyse.
- **Program açıkken:** kayıtlar değiştiyse ve o gün henüz yedek alınmadıysa.
- **Program kapatılırken:** kayıtlar değiştiyse. Ekranda "Yedek alınıyor" yazar; iş bitince program kendiliğinden kapanır.
- **Riskli işlerden önce:** güncellemeden, yeni sürümün ilk açılışındaki veri hazırlığından, süresi dolan kayıtların silinmesinden ve Ayarlar'dan yapılan geri yüklemeden önce. Bu yedek alınamazsa iş başlamaz.

Kapanışta yedek alınamazsa "Yedek alınamadı" ekranı çıkar. "Yeniden dene" düğmesine basın. Aceleniz varsa "Yedeklemeden kapat" düğmesiyle çıkabilirsiniz; program eksik kalan yedeği bir sonraki açılışta kendiliğinden alır. O zamana dek son değişiklikleriniz hiçbir yedekte bulunmaz.

Windows, program açıkken kapatılırsa kapanış yedeği alınmaz; bir sonraki açılışta alınır. Bu yüzden günün sonunda önce İLK ADIM'ı, sonra bilgisayarı kapatın.

## Yedekler nerede durur ve kaç tane saklanır

Yedekler iki yerde durur:

| Yer | Ne işe yarar | Ne kadar saklanır |
|---|---|---|
| Bu bilgisayar (`C:\ProgramData\IlkAdim\yedekler`) | Yanlış bir işlemden hızlıca dönmek için | Yedek alınan son 7 günün birer yedeği ve riskli işlerden önce alınan son 3 yedek |
| Seçtiğiniz yedek klasörü | Bilgisayar bozulur, çalınır ya da kaybolursa kayıtları kurtarmak için | Son 3 günün birer yedeği ve önceki 4 haftanın birer yedeği |

- 35 günden eski yedekler silinir. En yeni yedek hiçbir zaman kendiliğinden silinmez.
- Aynı gün alınan yeni yedek, o günün önceki yedeğinin yerine geçer.
- Riskli işlerden önce alınan yedekler yalnız bu bilgisayarda durur, yedek klasörüne kopyalanmaz.
- Dosya adı alındığı günü ve saati gösterir: `ILKADIM-2026-12-22-173000-kapanis.ilkyedek` gibi. Dosyanın adını değiştirmeyin.

Eski yedekleri elle silmeniz gerekmez; program yer açmayı kendisi yapar. Bir yedek dosyasını elle silerseniz o yedeğe bir daha dönemezsiniz. Bilgisayardaki ve klasördeki bütün yedekleri silerseniz, bilgisayar bozulduğunda okulun kayıtlarını geri getirmenin hiçbir yolu kalmaz.

## Yedek klasörünü seçme

Yedek klasörü seçilmezse yedekler yalnız bu bilgisayarda durur ve bilgisayar bozulursa kayıtlarla birlikte kaybolur. Klasörü ilk kurulumda seçmediyseniz ya da değiştirmek istiyorsanız:

1. Menüden "Ayarlar" sayfasını açın.
2. "Okul" grubunda "Yedekleme" satırına tıklayın.
3. "Yedek klasörü" kartında "Klasör seç" düğmesine basın. Daha önce klasör seçtiyseniz düğmenin adı "Klasörü değiştir" olur.
4. Açılan Windows penceresinde klasörü seçip onaylayın. Bilgisayarda Google Drive kuruluysa onun içinden bir klasör seçin; böylece yedeğin bir kopyası bilgisayarın dışında da durur.
5. "Yedek klasörü seçildi." yazısını görün. Program son yedeği bu klasöre kopyalar.

Aynı karttaki "Klasöre son kopya" satırı, klasöre en son ne zaman kopya konduğunu gösterir. İLK ADIM yalnız klasöre kopyalar; dosyanın Google Drive'a gönderildiğini göremez. Gönderimi Google Drive'ın kendi programı yapar. Bu yüzden İLK ADIM'ı kapattıktan sonra bilgisayarı bir süre açık bırakın ve ara sıra Google Drive'ın kendi programından gönderimin bittiğine bakın.

Ekranın üstünde yedekle ilgili bir uyarı çıkarsa "Yedekleme sayfasını aç" ya da "Yeniden dene" düğmesiyle nedenine bakın; uyarıyı bekletmeyin.

## Elle yedek alma

Çok sayıda kayıt girdikten sonra ya da önemli bir değişiklikten önce elle yedek alabilirsiniz:

1. "Ayarlar" sayfasında "Yedekleme" satırına tıklayın.
2. "Son yedek" kartında "Şimdi yedekle" düğmesine basın.
3. "Yedek alındı ve yedek klasörüne kopyalandı." yazısını bekleyin.

Yazı farklıysa okuyun: yedek alınmış ama klasöre kopyalanamamış olabilir. Program kopyalamayı kısa süre sonra yeniden dener. Sorun sürerse yedek klasörünün yerinde durduğunu denetleyin, gerekirse klasörü yeniden seçin.

## Yedekten geri yükleme

**Geri yükleme eski kayıtları siler.** Bu bilgisayardaki bütün kayıtların, belgelerin ve fotoğrafların yerini yedektekiler alır; yedeğin alındığı andan sonra girdiğiniz kayıtlar silinir. Tek bir öğrenciyi ya da tek bir belgeyi seçerek geri yüklemek mümkün değildir. İki bilgisayardaki kayıtlar da birleştirilemez.

Yalnız kendi aldığınız yedeği seçin. Başkasından gelen bir yedek dosyasını açmayın.

**Birinci yol: Ayarlar'dan.** Program açılıyorsa bu yolu kullanın.

1. "Ayarlar" sayfasında "Yedekleme" satırına tıklayın.
2. "Yedekten geri yükle" kartındaki aynı adlı düğmeye basın.
3. Listeden yedeği seçin; en yeni yedek en üsttedir. Sonra "Devam" düğmesine basın. Yedek listede yoksa "Başka dosya seç" düğmesiyle dosyayı gösterin; bu durumda "Devam" düğmesine basmanız gerekmez, program dosyayı hemen denetler ve dosya uygunsa sonraki ekran kendiliğinden açılır.
4. "Yedeğin parolasını girin" ekranı çıkarsa yedeğin alındığı gün geçerli olan parolayı yazın ya da "Kurtarma anahtarı" seçeneğini seçip anahtarı girin, sonra "Yedeği aç" düğmesine basın. Yedek bu bilgisayarın geçerli anahtarıyla açılıyorsa bu ekran çıkmaz.
5. "Geri yüklemeden önce okuyun" ekranında hangi tarihler arasındaki kayıtların silineceğini okuyun. Buraya kadar hiçbir şey değişmemiştir; "Vazgeç" düğmesiyle çıkabilirsiniz.
6. "Geri yükle" düğmesine basın. Bu düğme, yedeğin alındığı andan sonra girilmiş kayıtları siler. Program başlamadan önce bugünkü hâlin yedeğini alır; bu yedek alınamazsa geri yükleme başlamaz.
7. İşlem birkaç dakika sürebilir. Bilgisayarı kapatmayın. "Geri yükleme tamamlandı" ekranında "Devam" düğmesine basın.
8. Son girdiğiniz birkaç kaydın yerinde olup olmadığını denetleyin.

Yanlış yedeği yüklediyseniz aynı adımları yineleyin ve listeden "Geri yüklemeden önce alındı" yazan yedeği seçin.

**İkinci yol: açılış hata ekranından.** Program açılmıyor ve "İLK ADIM açılamadı" yazıyorsa bu yolu kullanın.

1. Önce ekrandaki açıklamayı uygulayın.
2. Sorun sürerse "Tanılama dosyası kaydet" düğmesiyle dosyayı kaydedin. Bu dosyada öğrenci, veli ya da okul bilgisi bulunmaz; destek aldığınız kişiye iletebilirsiniz.
3. Ekranda "Yedekten geri yükle" düğmesi varsa basın ve birinci yolun üçüncü adımından sürdürün. Düğme yalnız geri yüklemenin işe yarayacağı hatalarda görünür.

Bu yolda bilgisayardaki kayıtlar açılamadığı için önceden yedeği alınamaz. Yedeğin tarihinden sonra girilen kayıtlar kaybolur; eski veriler bir kenarda 30 gün saklanır, sonra kendiliğinden silinir. Geri yüklenen yedek de açılmazsa ekranda "Önceki verilere dön" düğmesi çıkar.

**Üçüncü yol: yeni bilgisayarda ilk açılışta.** Bilgisayar değiştiyse ya da okul bilgisayarı kullanılamıyorsa bu yolu kullanın.

1. Yeni bilgisayara İLK ADIM'ı kurun; adımlar [kurulum rehberinde](kurulum.md) yazılıdır.
2. Programı açın. Okul bilgilerini doldurmayın; "Elimde yedek var" düğmesine basın.
3. "Başka dosya seç" düğmesiyle yedek dosyasını gösterin; program dosyayı hemen denetler ve dosya uygunsa sonraki ekran kendiliğinden açılır. Dosya Google Drive'daysa önce bilgisayara tamamen inmesini bekleyin.
4. Yedeğin alındığı günkü parolayı ya da kurtarma anahtarını girip "Yedeği aç" düğmesine basın.
5. "Kurmadan önce okuyun" ekranını okuyun ve "Kur" düğmesine basın.
6. İş bitince "Devam" düğmesine basın ve programı yedeğin parolasıyla açın. Program bu bilgisayar için yedek klasörünü sorar; bir klasör seçin.

Eski bilgisayar hâlâ çalışıyorsa orada kayıt girmeyi bırakın. İki bilgisayara ayrı ayrı girilen kayıtlar sonradan birleştirilemez.

## Parola ve kurtarma anahtarı

Her yedek, alındığı gün geçerli olan uygulama parolasıyla ya da kurtarma anahtarıyla açılır. İkisinden biri yeterlidir. **Parolanızı da kurtarma anahtarınızı da bilmiyorsanız bu yedek açılamaz; destek de açamaz.**

- Kurtarma anahtarı 24 karakterdir ve ilk kurulumda bir kez gösterilir. Kâğıda yazın, okulda kilitli bir yerde saklayın. Yedek klasörüne ya da bilgisayara yazmayın.
- Parolayı değiştirseniz de önceki yedekler alındıkları günkü parolayla açılır. Eski parolayı unuttuysanız kurtarma anahtarını kullanın.
- Yedeği parola ya da kurtarma anahtarıyla açtıysanız, geri yüklemeden sonra yedeğin alındığı günkü parola ve kurtarma anahtarı geçerli olur. Parola sorulmadan açıldıysa parolanız da anahtarınız da değişmez. Sonuç ekranı hangisinin olduğunu yazar.
- Programın parolasını unuttuysanız kilit ekranında "Parolamı unuttum" düğmesine basın, kurtarma anahtarını ve yeni parolayı yazın, sonra "Parolayı yenile" düğmesine basın. Geri yükleme gerekmez.

## Kurtarma anahtarını yenileme

Kurtarma anahtarının yazılı olduğu kâğıt kaybolduysa ya da başkasının eline geçtiyse yeni anahtar oluşturun. Parolanız başkasının eline geçtiyse önce parolayı değiştirin, sonra kurtarma anahtarını da yenileyin; yalnız parolayı değiştirmek yetmez.

1. "Ayarlar" sayfasında "Hesabım" grubundaki "Profilim" satırına tıklayın.
2. "Uygulama kilidi" kartında "Kurtarma anahtarını yenile" düğmesine basın.
3. Uygulama parolasını yazın ve "Yeni anahtar oluştur" düğmesine basın.
4. Yeni anahtarı kâğıda yazın. Anahtar bir daha gösterilmez.
5. "Kurtarma anahtarını yazdım ve güvenli bir yere koydum." kutusunu işaretleyip "Devam" düğmesine basın. Yeni anahtar bu adımdan sonra geçerli olur.

Bugüne dek alınan yedekler eski kurtarma anahtarıyla açılır. Program yenilemeden sonra kendiliğinden yeni bir yedek alır. Eski kâğıt elinizdeyse ve başkasının eline geçmediğinden eminseniz onu atmayın; üzerine hangi tarihe kadar geçerli olduğunu yazın ve eski yedekler durdukça saklayın. Kâğıt kaybolduysa ya da anahtar ya da parola başkasının eline geçmiş olabilirse [İhlal olay planını](ihlal-olay-plani.md) izleyin: parola ve anahtar yenilendikten sonra yeni yedek alınır, eski yedekler silinir ve varsa eski kâğıt ancak ondan sonra imha edilir; silinen yedeklere bir daha dönülemez.

## Bozuk güncellemeden dönüş

Güncellemeden önce her zaman yedek alınır. Yeni sürüm açılmazsa program kendiliğinden eski sürüme dönmez; şu sırayı izleyin:

1. Bilgisayarı yeniden başlatın ve programı bir kez daha açın.
2. Yine açılmazsa hata ekranında "Tanılama dosyası kaydet" düğmesine basın ve dosyayı destek aldığınız kişiye iletin.
3. Önceki sürümün kurulum dosyasını [sürümler sayfasından](https://github.com/kariazep/ilk-adim-kurulum/releases) indirip kurun; adımlar [kurulum rehberinde](kurulum.md) yazılıdır. Kurulum kayıtlarınıza dokunmaz.
4. Program önceki sürümle açılırsa kayıtlarınız güncellemeden önceki hâlindedir. Çalışmayı sürdürebilirsiniz.
5. Yine açılmazsa hata ekranında "Yedekten geri yükle" düğmesine basın ve listeden yedeği seçin: güncellemeyi programın içinden yaptıysanız "Güncellemeden önce alındı", yeni sürümü kurulum dosyasıyla kendiniz kurduysanız "Yeni sürüm açılmadan önce alındı" yazan yedeği. Bu yedekten sonra girilmiş kayıt varsa silinir.

Daha yeni bir sürümle alınmış yedek eski sürümde açılmaz. Program bunu söylerse önce programı güncelleyin ya da daha eski tarihli bir yedek seçin.

## Sık sorulanlar

**Yedek dosyasını başkası açabilir mi?** Dosya şifrelidir; parola ya da kurtarma anahtarı olmadan içi okunamaz. Yine de dosyayı kimseyle paylaşmayın.

**Program yedeği Google Drive'a gönderdi mi, nasıl anlarım?** İLK ADIM bunu göremez. "Klasöre son kopya" satırı yalnız klasöre konduğunu gösterir. Gönderimin bitip bitmediğine Google Drive'ın kendi programından bakın.

**Yedek dosyası okunamıyor, neden?** Dosya Google Drive'dan bilgisayara henüz inmemiş olabilir. İnmesini bekleyip yeniden deneyin. Dosya bozuksa başka tarihli bir yedek seçin.

**Yanlışlıkla sildiğim bir kaydı yedekten alabilir miyim?** Yalnız o kaydı alamazsınız. Geri yükleme bütün programı yedeğin alındığı ana döndürür ve o andan sonra girilen kayıtları siler. Çoğu zaman o kaydı elle yeniden girmek daha kolaydır.

**Yedeği taşınabilir belleğe koyabilir miyim?** Evet, dosya şifrelidir. Yeni bilgisayarda "Başka dosya seç" düğmesiyle bellekteki dosyayı gösterebilirsiniz. Belleği kilitli bir yerde saklayın.

**Geri yüklemeden vazgeçebilir miyim?** Özet ekranında "Geri yükle" ya da "Kur" düğmesine basana kadar hiçbir şey değişmez.

## İlgili rehberler

- [Acil durum provası](acil-durum-provasi.md): okul bilgisayarı kullanılamadığında ne yapılacağı ve bunun denenmesi.
- [Kurulum](kurulum.md): programın kurulması, güncellenmesi ve kaldırılması.
- [Yıllık güvenlik kontrolü](yillik-guvenlik-kontrolu.md): yılda bir yapılacak denetimler.
- [İhlal olay planı](ihlal-olay-plani.md): bilgisayar ya da yedek başkasının eline geçerse yapılacaklar.
- [KVKK 2018/10 karşılık listesi](kvkk-2018-10-karsilik.md): güvenlik önlemlerinin programdaki karşılıkları.
