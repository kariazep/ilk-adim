# Yerel Windows denemesi — sanal makine için kullanıcı adımları (K-YW-22, 2026-11-09)

Bu adımlar yalnız sizin yapabileceğiniz işlerdir (yönetici izni ve tarayıcıdan indirme gerektirir). Amaç:
deneme kapıları DK-6, DK-7, DK-8, DK-10 ve DK-11'i temiz bir Windows 11 sanal makinesinde ölçmek
(`docs/superpowers/specs/2026-11-08-yerel-windows-arastirma/g-sentez-final.md`, bölüm 2.5). Sanal makine
(virtual machine, kısaca VM) bilgisayarınızın içinde çalışan ayrı bir "sanal bilgisayar"dır; okul bilgisayarını
taklit eder, kendi bilgisayarınıza dokunmaz.

Ölçülen durum (2026-11-09 sabah): Hyper-V rolü kurulu değil; işlemci sanallaştırmayı destekliyor ve zaten bir
hipervizör çalışıyor (Docker Desktop / WSL2); bellek 30,9 GB; `E:` sürücüsü Samsung 980 PRO NVMe ve 1,85 TB boş.
Docker Desktop çalışmaya devam eder; Hyper-V onunla çakışmaz.

Güncelleme (2026-11-09 akşam): 1. adım tamamlandı — Hyper-V kurulu, `vmms` servisi çalışıyor, `Get-VM` komutu var.
Windows dili Türkçe (tr-TR) olduğu için yerleşik grupların adı da Türkçedir: "Hyper-V Administrators" grubunun adı
bu makinede **`Hyper-V Yöneticileri`**dir (güvenlik kimliği, SID: `S-1-5-32-578`). 2. adımdaki komut bu yüzden
dile bağlı olmayan SID ile yeniden yazıldı.

## 1. Hyper-V'yi açın (yönetici PowerShell, bir kez, yeniden başlatma gerekir)

1. Başlat menüsüne `PowerShell` yazın, **Windows PowerShell**'e sağ tıklayın, **Yönetici olarak çalıştır** deyin.
2. Şu komutu yapıştırıp Enter'a basın:

   ```powershell
   Enable-WindowsOptionalFeature -Online -FeatureName Microsoft-Hyper-V-All -All
   ```

3. "Yeniden başlatmak istiyor musunuz?" sorusuna `Y` yazın. Bilgisayar bir ya da iki kez yeniden başlar.

## 2. Hesabınızı Hyper-V yöneticileri grubuna ekleyin (yönetici PowerShell, bir kez)

Bu adım, benim oturumumun (yönetici izni istemeden) deneme sanal makinesini oluşturup yönetmesini sağlar. Grup
yalnız sanal makine yönetimi hakkı verir; sistem yöneticisi yapmaz. İstemezseniz bu adımı atlayın; o zaman
hazırlayacağım betikleri her seferinde siz yönetici PowerShell'de çalıştırırsınız.

1. Yeniden başlatma bittikten sonra 1. adımdaki gibi yönetici PowerShell açın.
2. Şu komutu çalıştırın (kullanıcı adınız `karia\omrko` olarak ölçüldü; grup, adı yerine dile bağlı olmayan
   SID'siyle verilir — Türkçe Windows'ta grubun adı `Hyper-V Yöneticileri`dir, İngilizce ad "Group Hyper-V
   Administrators was not found" hatası verir):

   ```powershell
   Add-LocalGroupMember -SID "S-1-5-32-578" -Member "karia\omrko"
   ```

   Aynı işin ad ile biçimi: `Add-LocalGroupMember -Group "Hyper-V Yöneticileri" -Member "karia\omrko"`.
   Komut bir şey yazdırmaz; şu komutla doğrulayın (listede `KARIA\omrko` görünmeli):

   ```powershell
   Get-LocalGroupMember -SID "S-1-5-32-578"
   ```

3. Windows oturumunu kapatıp yeniden açın (üyelik ancak yeni oturumda geçerli olur).

## 3. Windows 11 kurulum dosyasını (ISO) indirin (tarayıcı, yaklaşık 7 GB)

1. `E:\SanalMakineler\iso` klasörünü oluşturun (Dosya Gezgini'nde `E:` sürücüsü → yeni klasör `SanalMakineler`,
   içine yeni klasör `iso`). Klasör adlarında Türkçe karakter OLMASIN.
2. Tarayıcıda şu adrese gidin: `https://www.microsoft.com/tr-tr/software-download/windows11`
3. Sayfanın altındaki **Windows 11 Disk Görüntüsünü (ISO) indirin** bölümünde açılır listeden
   **Windows 11 (x64 cihazlar için çoklu sürüm ISO)** seçin, **İndir** deyin.
4. Dil olarak **Türkçe** seçin, **Onayla** deyin, ardından **64-bit İndir** düğmesine basın.
5. Dosyayı `E:\SanalMakineler\iso\` klasörüne kaydedin; adını değiştirmeyin (ör. `Win11_25H2_Turkish_x64.iso`).
   İndirme bağlantısı 24 saat geçerlidir.

## 4. Bana haber verin

"Hyper-V açık, ISO indi" yazın ve ISO dosyasının tam yolunu ekleyin. Sonrası benim işim: sanal makineyi
oluşturan betikler (Gen 2, TPM + Secure Boot, 8 GB bellek, 4 işlemci, 64 GB disk, Türkçe Windows, yerel hesap
`Çağlar Şimşek`), "temiz" anlık görüntü (checkpoint) ve kapı ölçümleri bir görev kartıyla yazılır ve koşulur.
Sanal makine dosyaları `E:\SanalMakineler\IlkAdimDeneme\` altında kalır; deneme bitince silinmesi için onayınız
istenir.

## Ölçülecek kapılar (özet)

| Kapı | Ne ölçülür |
|---|---|
| DK-6 | Temiz Windows 11'de (Visual C++ çalışma zamanı kurulu değilken) kur → aç → güncelle → kaldır; yönetici izni ve güvenlik duvarı istemi çıkıyor mu; veri korunuyor mu |
| DK-7 | Türkçe karakterli kullanıcı adıyla (`Çağlar Şimşek`) kurulum; program `C:\Program Files\IlkAdim`, veri `C:\ProgramData\IlkAdim` (K-YW-20) |
| DK-8 | "Yönetici olarak çalıştır" ve UAC kapalı yönetici hesabıyla açılış (PostgreSQL `pg_ctl` yolu) |
| DK-10 | Defender + Akıllı Uygulama Denetimi (zorlayıcı kip) + SmartScreen ile imzasız sürüm; engellenen dosyalar ve imzalanacak dosya listesi |
| DK-11 | Açılış süresi ve bellek kullanımı (8 GB bellekli makine), kurulum boyutu |
