# Yıllık güvenlik kontrolü

Bu belge okulun yöneticisi içindir: İLK ADIM programının, kurulu olduğu bilgisayarın ve okulun kendi düzeninin güvenliğini
yılda bir gözden geçirmek için sorulacak soruları sıralar. Bu belge hukuki tavsiye değildir.

Her soru evet ya da hayır ile yanıtlanır. Yanıt hayırsa sorunun altında yazanı yapın ve sonucu en alttaki tabloya işleyin.

## Ne zaman yapılır

- Yılda bir kez, her yıl aynı dönemde. Seçilen ay: ……………… (kâğıt kopyada doldurulur).
- Bir veri ihlali şüphesinden sonra, `ihlal-olay-plani.md` tamamlanınca bir kez daha.
- Bilgisayar değiştiğinde ya da programı kullanan kişi değiştiğinde bir kez daha.

## Bilgisayar ve Windows

- **Disk şifrelemesi (BitLocker) açık mı?** Windows'un arama kutusuna BitLocker yazıp **BitLocker'ı yönet** ekranını açın;
  C: sürücüsünün yanında şifrelemenin açık olduğu yazmalıdır. Şifreleme kapalıysa program da ekranın üstünde uyarı gösterir
  ve sağlık bilgilerini kilitler.
  - Hayırsa: programdaki uyarının yanında bulunan "Nasıl açılır?" düğmesine basıp adımları izleyin, sonra "Yeniden denetle"
    düğmesine basın. BitLocker'ın verdiği kurtarma anahtarını bilgisayarda saklamayın; Microsoft hesabınıza kaydedin ve
    kâğıda yazdırıp kilitli bir yere koyun. Bu anahtar kaybolursa ve Windows onu isterse diskteki veriler açılamaz.
- **Windows güncel mi?** Windows'ta **Ayarlar** içindeki **Windows Update** ekranını açın; bekleyen güncelleme olmamalıdır.
  - Hayırsa: İLK ADIM'ı kapatın, güncellemeleri kurun ve bilgisayarı yeniden başlatın.
- **Windows hesabının parolası var mı?** Bilgisayar açılırken ya da kilitliyken parola ya da PIN istemelidir.
  - Hayırsa: Windows'ta **Ayarlar** içindeki **Hesaplar** bölümünden parola belirleyin. Parolasız hesapta bilgisayarı
    açan herkes Windows'a girer; disk şifrelemesi bunu engellemez.
- **Bilgisayar uzaktan erişim programlarından arınmış mı?** Yüklü programların listesinde başka bir yerden bağlanmayı sağlayan
  program bulunmamalıdır.
  - Hayırsa: gerekmiyorsa programı kaldırın. Gerekiyorsa o programda iki adımlı doğrulamayı açın ve
    `kvkk-2018-10-karsilik.md` tablosundaki 3e satırının güncellenmesini programı geliştiren kişiden isteyin.

## Program

Sayfa adları "Ayarlar" ekranındaki adlardır.

- **Programın sürümü güncel mi?** "Okul" grubunda "Güncelleme" sayfasını açın ve "Denetle" düğmesine basın; "Program güncel."
  yazmalıdır.
  - Hayırsa: yeni sürüm inince "Güncelle ve yeniden başlat" düğmesine basın. Program önce yedek alır; bu sırada bilgisayarı
    kapatmayın.
- **Son yedek yeni mi?** "Okul" grubunda "Yedekleme" sayfasını açın. "Son yedek" kartındaki tarih, programda en son değişiklik
  yaptığınız gün ya da daha yenisi olmalıdır.
  - Hayırsa: "Şimdi yedekle" düğmesine basın. Yedek alınamazsa ekranda yazan nedeni giderip yeniden deneyin.
- **Yedekler bilgisayarın dışına da çıkıyor mu?** Aynı sayfadaki "Yedek klasörü" kartında bir klasör seçili olmalı ve "Klasöre
  son kopya" tarihi son yedeğin tarihiyle aynı olmalıdır. Klasör Google Drive içindeyse gönderimin bittiğine Google Drive'ın
  kendi programından bakın; İLK ADIM bunu göremez.
  - Hayırsa: "Klasör seç" ya da "Klasörü değiştir" düğmesiyle bilgisayar bozulsa da kaybolmayacak bir klasör seçin.
- **Son yedek açılıyor mu?** Aynı sayfada "Yedekten geri yükle" düğmesine basın, listenin en üstündeki yedeği seçili bırakıp
  "Devam" düğmesine basın. "Geri yüklemeden önce okuyun" ekranı gelirse yedek açılmıştır; "Vazgeç" düğmesiyle çıkın. Buraya
  kadar hiçbir kayıt değişmez. **"Geri yükle" düğmesine basmayın:** bu düğme bilgisayardaki bütün kayıtların, belgelerin ve
  fotoğrafların yerine yedektekileri koyar; yedeğin alındığı andan sonra girilen kayıtlar silinir. Bu denetim, dosyanın
  okunduğunu ve bu bilgisayardaki anahtarın onu açtığını gösterir. Dosyanın tamamının sağlam olduğunu ya da geri yüklemenin
  sonuna kadar çalıştığını kanıtlamaz; parola sorulmadıysa parolanızın ya da kurtarma anahtarınızın yedeği açtığını da
  göstermez. Tam prova `acil-durum-provasi.md` rehberindedir ve gerçek kayıtlar programa girilmeden önce yapılır.
  - Yedek klasöründeki kopyayı da deneyin: aynı yedek iki yerde de duruyorsa listede yalnız bilgisayardaki görünür.
    "Yedekten geri yükle" düğmesine yeniden basın, "Başka dosya seç" düğmesine basın ve açılan pencerede yedek klasöründeki
    en yeni dosyayı seçin; yedeğin tarihi dosyanın adında yazar. Denetim, dosya seçilince kendiliğinden başlar.
    "Yedeğin parolasını girin" ekranı çıkarsa yedeği neyle açacağınızı seçin, yedeğin alındığı gün geçerli olan uygulama
    parolasını ya da kurtarma anahtarını yazıp "Yedeği aç" düğmesine basın. "Geri yüklemeden önce okuyun" ekranını görünce
    "Vazgeç" düğmesiyle çıkın. Bu adımda da hiçbir kayıt değişmez; "Geri yükle" düğmesine yine basmayın.
  - Hayırsa: "Vazgeç" ile çıkın, "Yedekleme" sayfasında "Şimdi yedekle" düğmesine basın ve denetimi yeni yedekle yineleyin.
    Yine açılmıyorsa `yedek-ve-geri-yukleme.md` rehberine bakın ve destek aldığınız kişiye haber verin.
- **Süresi dolan kayıtların silinmesi tamam mı?** "Kayıt ve Onaylar" grubunda "KVKK ve Onaylar" sayfasını açın; "Bekleyen imha"
  kartında "Süresi dolan kayıt yok." yazmalıdır.
  - Hayırsa: "Gözden geçir ve onayla" düğmesine basıp sayıları okuyun, doğruysa "Onayla ve sil" düğmesine basın. Silinen
    kayıtlar, öğrencilerin fotoğraf ve belgeleriyle birlikte kalıcı olarak silinir ve bu işlem geri alınamaz. Silinen kayıtlar
    daha önce alınmış yedeklerin içinde, o yedekler silinene dek durur.
- **Kurtarma anahtarının yazılı olduğu kâğıt yerinde mi?** Kâğıt kilitli bir yerde, bilgisayardan ve yedek dosyalarından ayrı
  durmalıdır.
  - Hayırsa: "Hesabım" grubundaki "Profilim" sayfasında "Uygulama kilidi" kartını bulun, "Kurtarma anahtarını yenile"
    düğmesine basın ve yeni anahtarı kâğıda yazın. Daha önce alınmış yedekler yeni anahtarla açılmaz; onlar alındıkları günkü
    parolayla ya da eski anahtarla açılır. Kâğıdın başkasının eline geçtiğinden şüpheleniyorsanız `ihlal-olay-plani.md`
    adımlarını uygulayın.

## Okulun kendi işleri

Bu sekiz soruyu program yanıtlayamaz. Soruların sonundaki numara, `kvkk-2018-10-karsilik.md` tablosundaki maddedir.

- **Okulun özel nitelikli verilerin güvenliği için yazılı bir politikası var mı ve bu yıl okundu mu?** (1)
  - Hayırsa: politikayı yazın ya da güncelleyin; kimin neyden sorumlu olduğu belli olsun.
- **Programı kullanan ve öğrenci dosyalarına bakan herkes son bir yılda veri güvenliği eğitimi aldı mı?** (2a)
  - Hayırsa: eğitim için gün belirleyin; katılanları ve tarihi yazın.
- **Bu kişilerin hepsinin imzalı gizlilik sözleşmesi var mı?** (2b)
  - Hayırsa: eksik olanlarla sözleşme yapın ve imzalı kâğıdı saklayın.
- **Uygulama parolasını yalnız bilmesi gereken kişiler mi biliyor?** (2ç)
  - Hayırsa: "Uygulama kilidi" kartında "Parolayı değiştir" düğmesiyle yeni parola belirleyin ve yalnız gereken kişilere
    söyleyin.
- **Son bir yılda görevi değişen ya da işten ayrılan her kişiden sonra uygulama parolası değiştirildi mi?** (2d)
  - Hayırsa: parolayı bugün değiştirin; o kişide kalan anahtar, kâğıt ve belgeleri geri alın.
- **Bilgisayar ve kâğıt arşiv yangına, su baskınına, elektrik arızasına ve hırsızlığa karşı korunuyor mu?** (4a)
  - Hayırsa: bilgisayarı ve imzalı formları daha güvenli bir odaya ya da dolaba taşıyın.
- **Bilgisayarın ve kâğıt arşivin bulunduğu yere yalnız yetkili kişiler mi girebiliyor?** (4b)
  - Hayırsa: odaya ya da dolaba kilit takın; anahtarın kimde olduğunu yazın.
- **Sağlık bilgisi içeren hiçbir belgenin sıradan e-postayla gönderilmediğinden emin misiniz?** (5a)
  - Hayırsa: göndermeyi durdurun. Gerekiyorsa belgeyi şifreleyip kurumsal e-postayla ya da kayıtlı elektronik postayla (KEP)
    gönderin. Yanlış kişiye giden bir belge varsa `ihlal-olay-plani.md` adımlarını uygulayın.

## Güncelleme takvimi

Programın içinde gelen üç bileşeni okul ayrıca güncellemez. Programı geliştiren kişi yenisini programın yeni sürümüne koyar;
okula düşen, yukarıdaki sürüm sorusudur. Bu tablo programı geliştiren kişi içindir.

| Bileşen | Ne işe yarar | Bugünkü sürüm (2026-12-22) | Kim günceller | Ne sıklıkla bakılır |
|---|---|---|---|---|
| Electron | Programın penceresi | 45.7.0 (`apps/desktop/package.json`) | Programı geliştiren kişi | Sekiz haftada bir ve her yeni program sürümünden önce |
| PostgreSQL | Kayıtların tutulduğu veritabanı | 17.12 (`apps/desktop/arac/surumler.json`) | Programı geliştiren kişi | Her yeni program sürümünden önce, en geç yıllık kontrolde |
| Visual C++ çalışma zamanı | Veritabanının ihtiyaç duyduğu Windows dosyaları | 14.51 ya da üstü (`apps/desktop/arac/paket-hazirla.ts` seçer) | Programı geliştiren kişi | Her yeni program sürümünden önce, en geç yıllık kontrolde |

- **Electron:** yaklaşık sekiz haftada bir yeni ana sürüm çıkar ve yalnız son üç ana sürüm desteklenir. Programdaki sürüm bu
  üçünün dışına düşmeden yükseltilir.
- **PostgreSQL:** 17 ana sürümünün desteği 8 Kasım 2029 günü biter. O güne dek yalnız küçük sürüm yükseltilir; ana sürüm
  değişikliği ayrı bir iştir.
- **Visual C++ çalışma zamanı:** kurucu hazırlanırken derlemenin yapıldığı bilgisayardaki en yeni sürüm alınır; 14.51'den
  eskisi kabul edilmez.

Yıllık kontrolde programı geliştiren kişiye tek soru sorulur: **üç bileşen de destekleniyor mu ve son güvenlik düzeltmelerini
taşıyor mu?** Yanıt hayırsa yeni bir program sürümü istenir. Yeni sürümün nasıl yayımlandığı `yayimlama.md` rehberindedir.

## Kontrol kaydı

Tablo kâğıt kopyada ya da okulun kendi dosyasında doldurulur; bu depoya yazılmaz. Kim baktı sütununa kişinin adı değil,
görevi yazılır.

| Tarih | Kim baktı | Bulgu | Yapılan iş |
|---|---|---|---|
| | | | |
| | | | |
| | | | |

## İlgili rehberler

- `kvkk-2018-10-karsilik.md` — alınan önlemlerin listesi
- `ihlal-olay-plani.md` — kişisel veri ihlalinde yapılacaklar
- `yedek-ve-geri-yukleme.md` — yedek alma ve yedekten dönme
- `acil-durum-provasi.md` — yedekten dönmenin denenmesi
- `kurulum.md` — programın kurulması
