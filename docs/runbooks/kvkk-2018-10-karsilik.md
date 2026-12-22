# Özel nitelikli veriler için güvenlik önlemleri — karşılık tablosu

Bu belge okulun yöneticisi ve programı geliştiren kişi içindir: Kişisel Verileri Koruma Kurulunun özel nitelikli veriler
(okulda en çok çocukların sağlık bilgileri) için istediği önlemleri sayan 2018/10 sayılı kararının her maddesine İLK ADIM
programının ve okulun ne karşılık verdiğini gösterir. Bu belge hukuki tavsiye değildir.

## Tablo nasıl okunur

`Ne istiyor` sütunu maddeyi kendi sözümüzle özetler; bağlayıcı olan kararın kendi metnidir. `Durum` sütunu şu altı
değerden birini taşır:

- `Karşılanıyor`: programda karşılığı var ve kanıtı gösterilebiliyor.
- `Kısmen`: karşılığın bir bölümü var; eksik kalan aynı satırda yazılı.
- `Eksik`: bugün karşılığı tamam değil; yapılacak iş belli.
- `Okulun işi`: programın yapamayacağı, okulun kendi düzeniyle sağlayacağı önlem.
- `Uygulanmaz`: maddenin konusu bu kurulumda yok.
- `Kullanıcı kabul etti`: karşılanmayan bölüm bilinerek kabul edildi; gerekçesi aşağıdaki açık maddelerde.

Tablo 2026-12-22 günündeki durumu gösterir.

## Karşılık tablosu

| Madde | Ne istiyor | Karşılık | Kanıt | Durum |
|---|---|---|---|---|
| 1 | Özel nitelikli verilerin güvenliği için yazılı, kuralları belli bir politika olmalı. | Politikayı okul yazar ve uygular; program yalnız yıllık kontrolde hatırlatır (açık madde 8). | `docs/runbooks/yillik-guvenlik-kontrolu.md` | Okulun işi |
| 2a | Bu verilerle çalışanlar veri güvenliği konusunda düzenli eğitim almalı. | Eğitimi okul verir; yıllık kontrolde sorulur (açık madde 8). | `docs/runbooks/yillik-guvenlik-kontrolu.md` | Okulun işi |
| 2b | Çalışanlarla gizlilik sözleşmesi yapılmalı. | Sözleşmeyi okul yapar; yıllık kontrolde sorulur (açık madde 8). | `docs/runbooks/yillik-guvenlik-kontrolu.md` | Okulun işi |
| 2c | Kimin hangi veriye, ne kadar süreyle erişeceği açıkça belirlenmeli. | Programda tek bir yönetici vardır ve programa tek bir uygulama parolasıyla girilir; kişi başına ayrı yetki ve süre tanımlanamaz (açık madde 4). | `apps/desktop/src/cekirdek/kilit/yonetici.ts`, `apps/web/tests/rol-kalinti-bekcisi.test.ts` | Kullanıcı kabul etti |
| 2ç | Yetkiler belirli aralıklarla gözden geçirilmeli. | Uygulama parolasını kimlerin bildiğini okul gözden geçirir; yıllık kontrolde sorulur (açık madde 8). | `docs/runbooks/yillik-guvenlik-kontrolu.md` | Okulun işi |
| 2d | Görevi değişen ya da işten ayrılan kişinin erişimi hemen kaldırılmalı. | Okul, kişi ayrıldığı gün uygulama parolasını değiştirir; program bunu kendiliğinden yapmaz (açık madde 8). | `docs/runbooks/yillik-guvenlik-kontrolu.md` | Okulun işi |
| 3a | Veriler elektronik ortamda şifrelenmiş olarak saklanmalı. | Diskteki verinin şifrelenmesi Windows'un disk şifrelemesine (BitLocker) bırakılmıştır; şifreleme açık değilse program sağlık bilgilerini kilitler. Yedek dosyaları her durumda şifrelidir. BitLocker bilgisayarlarda henüz açılmadığı için madde bugün eksiktir (açık madde 1 ve 9). | `apps/desktop/src/cekirdek/disk-sifreleme/esle.ts`, `apps/desktop/src/cekirdek/gecit/saglik-kapisi.ts`, `apps/desktop/tests/saglik-katalog-bekcisi.test.ts`, `apps/desktop/src/cekirdek/yedek/kapsayici.ts`, `apps/desktop/tests/yedek-kapsayici.test.ts` | Eksik |
| 3b | Şifreleme anahtarları güvenli biçimde ve veriden ayrı bir yerde tutulmalı. | Yedeği açan parola ve kurtarma anahtarı yedek dosyasına açık hâlde yazılmaz; kurtarma anahtarı bir kez gösterilir ve kâğıtta saklanır. BitLocker'ın kurtarma anahtarı Microsoft hesabında ve kâğıtta duracaktır; BitLocker açılana dek bu bölüm eksiktir (açık madde 2 ve 9). | `apps/desktop/src/cekirdek/yedek/anahtar.ts`, `apps/desktop/src/cekirdek/kilit/kurtarma-anahtari.ts`, `apps/desktop/tests/yedek-kapsayici.test.ts` | Kısmen |
| 3c | Veriler üzerinde yapılan bütün işlemlerin kaydı güvenli biçimde tutulmalı. | Program işlem kaydı tutar, ama bu kayıt her işlemi kapsamaz. Öğrenci ve veli kaydı, sağlık bilgisi, rıza, ödeme, personel ve veri paketi işlemleri gibi kayda düşenler "İşlem ve Erişim Kayıtları" bölümünde görünür ve yazılan satır sonradan değiştirilemez. Yoklama girişi, günlük rapor, duyuru, takvim, sınıf ve kampüs değişiklikleriyle liste ekranlarından alınan çıktıların çoğu kayda düşmez. Kayıt işi yapan kişiyi de ayırt etmez (açık madde 4 ve 10). | `packages/shared/src/audit-actions.ts` (kayda düşebilecek işlem adlarının listesi), `apps/web/src/features/privacy/components/erisim-kayitlari.tsx`, `apps/desktop/arac/pgtap-kos.ts` (veritabanı testlerini koşar; `74_g26_erisim_logu.sql` satırın değiştirilemediğini sınar) | Kısmen |
| 3ç | Güvenlik güncellemeleri izlenmeli, güvenlik testleri düzenli yapılıp sonuçları kaydedilmeli. | Program yeni sürümü günde bir kez arar ve indirir; bileşenler yıllık kontroldeki güncelleme takvimiyle izlenir. Otomatik testler kaynak depoya gönderilen her kod değişikliğinde koşar; bağımsız bir kuruluşa sızma testi yaptırılmaz (açık madde 7). | `apps/desktop/src/cekirdek/guncelleme/yonetici.ts`, `apps/desktop/tests/guncelleme-yonetici.test.ts`, `.github/workflows/saas-ci.yml`, `docs/runbooks/yillik-guvenlik-kontrolu.md` | Kısmen |
| 3d | Verilere bir yazılımla erişiliyorsa kullanıcı yetkileri düzenlenmeli ve yazılımın güvenliği düzenli sınanmalı. | Program parolayla açılır, art arda yanlış denemede bekletir ve kullanılmadığında kendiliğinden kilitlenir; kilit ve veritabanının erişim kuralları otomatik testlerle sınanır. Kişi başına yetki yoktur (açık madde 4) ve bağımsız test yapılmaz (açık madde 7). | `apps/desktop/src/cekirdek/kilit/yonetici.ts`, `apps/desktop/tests/kilit-yonetici.test.ts`, `apps/desktop/arac/pgtap-kos.ts` (veritabanı testlerini koşar; `95_g40_grant_paritesi.sql` erişim haklarını sınar) | Kısmen |
| 3e | Verilere uzaktan erişiliyorsa en az iki adımlı kimlik doğrulama kullanılmalı. | Programın uzaktan erişim yolu yoktur; veritabanı ve ağ geçidi yalnız aynı bilgisayardan gelen bağlantıyı kabul eder. Bilgisayara bir uzaktan erişim programı kurulursa bu madde geçerli olur ve o programda iki adımlı doğrulama açılır. | `apps/desktop/src/cekirdek/surec/postgres.ts`, `apps/desktop/src/cekirdek/gecit/gecit.ts` | Uygulanmaz |
| 4a | Verilerin bulunduğu yer yangın, su baskını, elektrik arızası ve hırsızlık gibi tehlikelere karşı korunmalı. | Bilgisayarın ve kâğıt arşivin bulunduğu odayı okul korur; yıllık kontrolde sorulur (açık madde 3 ve 8). | `docs/runbooks/yillik-guvenlik-kontrolu.md` | Okulun işi |
| 4b | Verilerin bulunduğu yere yetkisiz kişilerin girip çıkması önlenmeli. | Odanın ve dolabın kilidini okul sağlar; yıllık kontrolde sorulur (açık madde 3 ve 8). | `docs/runbooks/yillik-guvenlik-kontrolu.md` | Okulun işi |
| 5a | Veri e-postayla gönderilecekse şifreli olarak kurumsal e-posta ya da kayıtlı elektronik posta (KEP) kullanılmalı. | Program e-posta göndermez; okul kendi e-postasıyla gönderiyorsa kurala okul uyar (açık madde 8). | `docs/runbooks/yillik-guvenlik-kontrolu.md` | Okulun işi |
| 5b | Veri taşınabilir bellek gibi bir ortamla taşınacaksa şifrelenmeli ve anahtarı ayrı yerde tutulmalı. | Yedek dosyası şifrelidir; onu açan parola ve kurtarma anahtarı dosyada açık hâlde bulunmaz (açık madde 2). Programdan alınan Excel, CSV ve PDF dosyaları şifreli değildir; taşınabilir belleğe konursa korumasını okul sağlar. | `apps/desktop/src/cekirdek/yedek/kapsayici.ts`, `apps/desktop/tests/yedek-kapsayici.test.ts` | Kısmen |
| 5c | Veri farklı yerlerdeki sunucular arasında aktarılıyorsa bağlantı güvenli olmalı. | Sunucular arası aktarım yoktur; program internete yalnız kura rastgeleliği ve yeni sürüm için çıkar, okul verisi göndermez. Yedek klasörü Google Drive içindeyse şifreli yedek dosyasını Google'ın kendi programı gönderir; bu bilinerek kabul edildi (açık madde 2). | `apps/web/tests/bulut-bekcisi.test.ts`, `apps/desktop/src/ana/kurallar/erisim.ts` | Kullanıcı kabul etti |
| 5ç | Veri kâğıtla taşınıyorsa kaybolma, çalınma ve yetkisiz kişilerce görülmeye karşı önlem alınmalı. | İmzalı rıza formları ve yazdırılan belgeler kâğıttır; dolabı, taşınması ve imhası okulundur (açık madde 3). | `docs/runbooks/yillik-guvenlik-kontrolu.md` | Okulun işi |
| 6 | Kurumun yayımladığı veri güvenliği rehberindeki önlemler de göz önünde tutulmalı. | Olay planı, yıllık kontrol ve bu tablo önlemlerin yazılı düzenidir; Kurumun rehberiyle madde madde karşılaştırma yapılmadı. | `docs/runbooks/ihlal-olay-plani.md`, `docs/runbooks/yillik-guvenlik-kontrolu.md` | Kısmen |

## Açık maddeler

Aşağıdaki on madde programın bugün karşılamadığı ya da varsayıma dayandığı yerlerdir. Onunu da kullanıcı 2026-12-22
günü bilerek kabul etti (K-Y8-44); ilk dördü daha önce, 2026-11-11 günü de kabul edilmişti.

1. **Disk şifrelemesi yeterli sayılıyor (3a).** BitLocker'ın, verinin şifreli saklanması şartını karşıladığı varsayılır.
   Program sağlık alanlarını ayrıca kendisi şifrelemez.
2. **Şifreli yedek Google Drive klasöründe durabilir (3b, 5b, 5c).** Dosya şifrelidir; onu açan parola ve kurtarma anahtarı
   dosyada açık hâlde bulunmaz.
3. **Rıza formu ıslak imzalı kâğıttır (4a, 4b, 5ç).** Kâğıt arşivin güvenliği okulundur.
4. **İşlem kaydı kişiyi ayırt etmez (2c, 3c).** Bilgisayarda tek Windows hesabı, programda tek uygulama parolası vardır; kayıt
   işin ne zaman yapıldığını gösterir, kimin yaptığını göstermez.
5. **Yarım kalan kura başvurusu kendiliğinden silinmez.** Başvuru formu doldurulurken tutulan taslak 24 saati geçse de aynı
   form yeniden açılana dek bilgisayarda kalır; form açılınca silinir. Düzeltmesi ayrı bir iştir.
6. **İmha edilen kayıt eski yedeklerde bir süre daha durur.** Silinen kayıt, o günden önce alınmış yedekler saklama süresini
   doldurana dek o yedeklerin içinde kalır. Yedek klasöründe önceki dört haftanın birer yedeği durur; 35 günden eski yedekler
   silinir. En yeni yedek, eski de olsa kendiliğinden silinmez.
7. **Bağımsız sızma testi yaptırılmaz (3ç, 3d).** Güvenlik testlerinin düzenli yapılması şartının karşılığı otomatik testler
   ve yıllık kontrol listesidir.
8. **İdari ve fiziksel önlemler okulundur (1, 2a, 2b, 2ç, 2d, 4a, 4b, 5a).** Politika, eğitim, gizlilik sözleşmesi, yetki ve
   görev değişikliği, fiziksel güvenlik ve e-posta kuralı okulun kendi işidir; program yalnız yıllık kontrol listesinde
   hatırlatır.
9. **BitLocker henüz açılmadı (3a).** Açılana dek 3a maddesi eksiktir. Programa gerçek veri girilmeden önce BitLocker'ı
   açmak kullanıcının adımıdır.
10. **İşlem kaydı her işlemi kapsamaz (3c).** Yoklama girişi, günlük rapor, duyuru, takvim, sınıf ve kampüs değişiklikleri
    ile liste ekranlarından alınan çıktıların çoğu kayda düşmez. Eksik işlemlerin kayda bağlanması ayrı bir iştir.

## İlgili rehberler

- `ihlal-olay-plani.md` — kişisel veri ihlalinde yapılacaklar
- `yillik-guvenlik-kontrolu.md` — yılda bir yapılan kontrol ve güncelleme takvimi
- `yedek-ve-geri-yukleme.md` — yedek alma ve yedekten dönme
- `acil-durum-provasi.md` — yedekten dönmenin denenmesi
- `kurulum.md` — programın kurulması
