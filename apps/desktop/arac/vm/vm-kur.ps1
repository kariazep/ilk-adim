# vm-kur.ps1 - IlkAdimDeneme Hyper-V sanal makinesini UÇTAN UCA kurar (D5a-A). Her aşamanın süresi .bin/vm/d5-vm.json dosyasına yazılır.
# Kullanım: powershell -NoProfile -ExecutionPolicy Bypass -File arac/vm/vm-kur.ps1 [-Yeniden] [-Devam] [-YalnizHazirla]
#
# Akış: önkoşullar -> parola + dolu autounattend.xml (YALNIZ ASCII) + autounattend.iso -> New-VM (Gen 2, 8 GB statik, 4 işlemci, 64 GB VHDX)
#       (-Yeniden'de New-VM yerine K-YW-31: eski disk sanal makineden ayrılır ve silinir, aynı yolda boş 64 GB VHDX yaratılıp bağlanır)
#       -> vTPM ve Secure Boot -> iki DVD (Windows ISO + autounattend ISO) -> Start-VM -> "Press any key" için Enter -> katılımsız kurulum
#       (ASCII adlı geçici yönetici hesabıyla) -> PowerShell Direct ile OOBE bitiş işareti -> hesap geçişi (Türkçe adlı yönetici hesabı açılır,
#       otomatik oturum açma ona çevrilir) -> düzgün yeniden başlatma, Türkçe adlı hesabın etkileşimli oturumunu bekleme -> geçici hesabın ve
#       profilinin silinmesi -> misafir taban ölçümü (Türkçe adlı hesapla) -> düzgün kapanış -> autounattend DVD'sini çıkar -> ilk önyükleme
#       aygıtı sabit disk -> "temiz" kontrol noktası.
#       (-Devam, K-YW-32: kurulum ve hesap geçişi atlanır; akış kayıtlı ölçümün yüklenmesiyle ve yeniden başlatma yoklamasıyla başlar)
# Hesap geçişi neden var (K-YW-29): Windows Setup yanıt dosyasındaki ASCII dışı karakterleri bozar (bkz. aşağıdaki sabitler, GeciciHesapAdi); kurulum
# ASCII adlı geçici yönetici hesabıyla biter. "Çağlar Şimşek" hesabı kurulumdan sonra PowerShell Direct ile açılır, yeniden başlatmadan sonra
# etkileşimli oturumu görülür ve ANCAK ondan sonra geçici hesap ve profili silinir: "temiz" kontrol noktasında TEK yönetici "Çağlar Şimşek"
# kalır ve otomatik oturum açma ona çevrilmiş olur. Winlogon'daki düz metin parola değeri (Setup'ın otomatik oturum açması da aynı değeri
# yazar) atılabilir deneme makinesi için kabul edilmiştir; misafirden OKUNMAZ.
# K-YW-30 (ikinci gerçek -Yeniden koşusu): yanıt dosyasının specialize aşamasına iki misafir ilkesi eklendi, ikisi de YALNIZ bu deneme
# sanal makinesi içindir ve ürünle ilgisizdir. DisablePrivacyExperience: yeni hesabın ilk oturumunda açılan gizlilik ayarları sayfası
# otomatik oturumu ve UserName sinyalini bekletebilir, ilke sayfayı kapatır. LocalAccountTokenFilterPolicy: PowerShell Direct oturumu
# yerleşik olmayan yerel yöneticinin jetonunu süzerse hesap işlemleri reddedilirdi, ilke uzak oturumda tam jeton verir (sigorta) ve
# etkileşimli UAC'yi değiştirmez. Sayılma kuralı: Start-VM çağrısı başarılı olup günlüğe başlatma satırı yazılan koşu TEK sayılan
# koşudur; Start-VM'den ÖNCE (yapılandırma adımında) düşen koşu sayılmaz (en çok 2 ek deneme); Start-VM'den SONRA düşen koşunun
# ardından -Yeniden TEKRAR koşulmaz, sanal makine olduğu gibi bırakılır.
# K-YW-31 (üçüncü sayılan gerçek -Yeniden koşusu): K-YW-30 koşusunda diskte yarım kalan ilk kurulum, Windows Kurulumu'nu diskin
# sıfırlanmasından ÖNCE bir iletişim kutusunda ("yükseltmeye devam mı?") bekletti. -Yeniden bu yüzden eski sanal diski siler ve boş diskle
# kurar (aşağıda -Yeniden açıklaması ve bölüm 3). Sayılma kuralı aynıdır.
# K-YW-32 (üçüncü sayılan gerçek -Yeniden koşusunun kesintisi): kurulum ve hesap geçişi BAŞARIYLA bitti, sanal makine yeniden başlatıldı; betik
# yeniden başlatma yoklamasının ilk saniyesinde, onu başlatan arka plan aracının 10 dakikalık süre sınırıyla öldürüldü. Ölçüm dosyası adım adım
# kaydedildiği için kesinti anına kadarki ölçümler dosyada duruyor. -Devam bu kurulumu yeniden yapmadan kaldığı yerden sürdürür (aşağıda
# -Devam açıklaması ve bölüm 1, 6, 10). Sayılma kuralı -Yeniden içindir; -Devam için yeniden koşu sınırı yoktur ama her koşu günlüğüyle raporlanır.
#
# -YalnizHazirla : yalnız önkoşul + parola + dolu autounattend.xml + autounattend.iso + ISO görüntü adı. VM OLUŞTURMAZ, JSON yazmaz.
# -Yeniden       : VM/klasör zaten varsa devam eder: yapılandırmayı idempotent yeniden uygular ve kurulumu DVD'den baştan başlatır.
#                  K-YW-31: sanal makine ve klasörü SİLİNMEZ, vTPM ve Secure Boot ayarı korunur; ama IlkAdimDeneme.vhdx sanal makineden
#                  ayrılıp silinir ve aynı yolda boş 64 GB dinamik VHDX yaratılıp bağlanır. Neden: yarım kurulumlu diskte Windows Kurulumu
#                  "yükseltmeye devam mı?" kutusunda kalır (K-YW-30 koşusu) ve yanıt dosyası bu soruyu yanıtlayamaz. Herhangi bir kontrol
#                  noktası ya da klasörde başka .vhdx/.avhdx dosyası varsa hiçbir şey silinmez ve koşu "VM_HATA onkosul ..." ile durur.
#                  "temiz" kontrol noktası varsa her durumda DURUR. vTPM zaten açıksa anahtar koruyucusuna ve TPM'e dokunulmaz
#                  (onkosul.tpmZatenAcik).
# -Devam         : K-YW-32. Kesilen bir koşuyu kaldığı yerden sürdürür: .bin/vm/d5-vm.json dosyasındaki kayıtlı ölçümü yükler, kurulumu ve hesap
#                  geçişini (bölüm 2-5) ile yeniden başlatma adımının düzgün kapanış ve başlatma kısmını ATLAR; bölüm 6'nın etkileşimli oturum
#                  yoklamasından başlayıp kuyruğu koşar (etkileşimli oturumun görülmesi, geçici hesabın ve profilinin silinmesi, taban ölçümü,
#                  düzgün kapanış, autounattend DVD'sinin çıkarılması, ilk önyükleme aygıtı, "temiz" kontrol noktası) ve AYNI ölçüm dosyasını
#                  tamamlar. Ön koşullar: sanal makine Running, hiç kontrol noktası yok, kayıtlı ölçümde bayraklar.kurulum, hesapGecisi.olustu
#                  ve yenidenBaslatma.kapanisDuzgun true, geciciHesap.silindi ve bayraklar.temiz false, vm.ad bu sanal makine. Ön koşul
#                  hatasında ölçüm dosyası YAZILMAZ ("VM_HATA onkosul ..."). -Yeniden ve -YalnizHazirla ile birleşmez. Devam koşusunda acilisMs,
#                  psDirectIlkMs ve oturumKaydiMs ÖLÇÜLMEZ (null kalır); yerlerine yenidenBaslatma.devamGozlemUptimeMs yazılır: kullanıcı
#                  görüldüğü anda sanal makinenin Uptime değeri. sureMs = kayıtlı süre + Devam süresi; onkosul.devam bu koşuda true olur.
#
# Çıkış: son satır "VM_OK kurulum=<0|1> psdirect=<0|1> temiz=<0|1> sureMs=<n>" (çıkış 0 yalnız üçü 1 ise) ya da "VM_HATA <aşama> <mesaj>" (çıkış 1).
# Parola .bin/vm/.parola-vm dosyasındadır (lider yerleştirir; ürünün vm-ortak.ps1 Parola-Al işlevi dosya yoksa parola üretmez,
# durur); hiçbir çıktıya, JSON'a ya da günlüğe yazılmaz.
[CmdletBinding()]
param(
    [switch]$Yeniden,
    [switch]$Devam,
    [switch]$YalnizHazirla
)
Set-StrictMode -Version 2
$ErrorActionPreference = 'Stop'
[System.Threading.Thread]::CurrentThread.CurrentCulture = [System.Globalization.CultureInfo]::InvariantCulture
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
. (Join-Path $PSScriptRoot 'vm-ortak.ps1')

# ---- Kurulum sabitleri (Y8-6 kartı P2: ürünün vm-ortak.ps1 dosyasında yoklar; denemedeki değerlerle aynı) ----
# vm-ortak.ps1'den gelenler: VmAdi, BilgisayarAdi, KullaniciAdi, GuestServisId, CalismaDizini (.bin\vm), EkranDizini,
# ParolaDosyasi, SonEkranHatasi ve yardımcı işlevler. VmKok vm-sil.ps1'de de yazılıdır; iki değer aynıdır (bekçi testi).
# K-YW-31: vm-kur.ps1 -Yeniden YALNIZ VmKok altındaki temel IlkAdimDeneme.vhdx dosyasını siler.
$script:VmKok = 'E:\SanalMakineler\IlkAdimDeneme'
$script:IsoYolu = 'E:\SanalMakineler\iso\Windows11_Client_x64_tr-tr_26300_9457.iso'
$script:GoruntuIndeksi = 4
$script:BellekBayt = [long]8GB
$script:IslemciSayisi = 4
$script:DiskBayt = [uint64]64GB
$script:AnahtarAdi = 'Default Switch'
# K-YW-29, K-YW-30: Windows Setup (WinPE) yanıt dosyasındaki ASCII dışı karakterleri bozar; kurulum bu ASCII adlı geçici yönetici
# hesabıyla biter, Türkçe adlı hesap kurulumdan SONRA açılır ve geçici hesap silinir (silme betiği adı
# ^[A-Za-z0-9][A-Za-z0-9._-]{2,19}$ ile denetler).
$script:GeciciHesapAdi = 'ilkadim-kurulum'
$script:HyperVGrupSid = 'S-1-5-32-578'
$script:OlcumDosyasi = Join-Path $script:CalismaDizini 'd5-vm.json'

function Yaz-Olcum {
    # Ölçüm nesnesini .bin/vm/d5-vm.json dosyasına BOM'suz UTF-8 yazar. Derin birleştirme yok: tek koşu, tek dosya.
    # ConvertTo-Json varsayılan derinliği 2'dir ve daha derin nesneleri dizgiye çevirir; bu yüzden -Depth 10.
    param($Nesne)
    $klasor = Split-Path -Parent $script:OlcumDosyasi
    New-Item -ItemType Directory -Force -Path $klasor | Out-Null
    $json = ConvertTo-Json -InputObject $Nesne -Depth 10
    [System.IO.File]::WriteAllText($script:OlcumDosyasi, ($json + "`n"), (New-Object System.Text.UTF8Encoding($false)))
}

# Tus-Bas denemenin vm-ortak.ps1 dosyasından davranışı değişmeden alındı (Y8-6 kartı P2, kullanıcı onayı: tek istisna; bekçi
# VB-1 bu çağrıları yalnız bu işlevin gövdesinde kabul eder). Son hatanın nedeni $script:SonTusHatasi içine yazılır.
$script:KlavyeNesnesi = $null
$script:SonTusHatasi = ''

function Tus-Bas {
    # Tuş bu bilgisayarın klavyesine değil, yalnız $script:VmAdi sanal makinesinin açılış ekranına gider (Windows kurulumunun "bir tuşa basın" ekranı); Msvm_Keyboard.TypeKey (varsayılan 13 = Enter), olmazsa tarama kodu; başarıyı döndürür.
    param([int]$TusKodu = 13)
    try {
        if ($null -eq $script:KlavyeNesnesi) {
            $sistem = Sanal-Sistem-Al
            if ($null -eq $sistem) { return $false }
            $klavye = @(Get-CimInstance -Namespace 'root\virtualization\v2' -ClassName Msvm_Keyboard -Filter ("SystemName='{0}'" -f $sistem.Name) -ErrorAction SilentlyContinue)
            if ($klavye.Count -eq 0) {
                $klavye = @(Get-CimAssociatedInstance -InputObject $sistem -ResultClassName Msvm_Keyboard -ErrorAction SilentlyContinue)
            }
            if ($klavye.Count -eq 0) { $script:SonTusHatasi = 'klavye-nesnesi-yok'; return $false }
            $script:KlavyeNesnesi = $klavye[0]
        }
        $sonuc = Invoke-CimMethod -InputObject $script:KlavyeNesnesi -MethodName TypeKey -Arguments @{ KeyCode = [uint32]$TusKodu }
        if ([uint32]$sonuc.ReturnValue -eq 0) { return $true }
        $script:SonTusHatasi = ('TypeKey donus={0}' -f $sonuc.ReturnValue)
        if ($TusKodu -eq 13) {
            # Enter: tarama kodu 0x1C (bas) ve 0x9C (bırak)
            $ikinci = Invoke-CimMethod -InputObject $script:KlavyeNesnesi -MethodName TypeScancodes -Arguments @{ Scancodes = [byte[]](0x1C, 0x9C) }
            return ([uint32]$ikinci.ReturnValue -eq 0)
        }
        return $false
    } catch {
        $script:KlavyeNesnesi = $null
        $script:SonTusHatasi = Hata-Metni $_
        return $false
    }
}

$genelSaat = [System.Diagnostics.Stopwatch]::StartNew()
$asamalar = [ordered]@{}
$notlar = New-Object System.Collections.Generic.List[string]
# K-YW-32 (-Devam): kayıtlı ölçümün süresi Olcumu-Kaydet'te Devam süresine eklenir (normal kipte 0); $devamYuklendi kayıtlı ölçüm yüklenene dek
# $false kalır ve dış catch'in kayıtlı ölçümü taze iskeletle ezmesini engeller.
$kayitliSureMs = [long]0
$devamYuklendi = $false

# ---- Ölçüm nesnesi (sözleşme: .bin/vm/d5-vm.json) ----
$isletimSistemi = Get-CimInstance -ClassName Win32_OperatingSystem
$islemciBilgisi = @(Get-CimInstance -ClassName Win32_Processor)[0]
$sistemBilgisi = Get-CimInstance -ClassName Win32_ComputerSystem
$olcum = [ordered]@{
    tarih          = (Get-Date).ToUniversalTime().ToString("yyyy-MM-dd'T'HH:mm:ss.fff'Z'")
    makine         = [ordered]@{
        os               = ([string]$isletimSistemi.Caption) -replace '^Microsoft\s+', ''
        surum            = [string]$isletimSistemi.Version
        cpu              = ([string]$islemciBilgisi.Name).Trim()
        ramGb            = [math]::Round([double]$sistemBilgisi.TotalPhysicalMemory / 1GB, 1)
        mantikselIslemci = [int]$sistemBilgisi.NumberOfLogicalProcessors
        ansiKodSayfasi   = [string][System.Text.Encoding]::Default.CodePage
    }
    onkosul        = [ordered]@{ diskYenilendi = $false; eskiDiskBayt = $null; devam = $false }
    vm             = [ordered]@{
        ad                 = $script:VmAdi
        nesil              = 0
        bellekMB           = 0
        statikBellek       = $false
        islemci            = 0
        diskGB             = 0
        tpm                = $false
        secureBoot         = $false
        secureBootSablonu  = ''
        anahtar            = ''
        yol                = ''
        kontrolNoktasiTuru = ''
    }
    iso            = [ordered]@{
        dosya          = $script:IsoYolu
        bayt           = 0
        goruntuIndeksi = $script:GoruntuIndeksi
        goruntuAdi     = $null
    }
    kurulum        = [ordered]@{
        yontem         = ''
        tusBasmaSayisi = 0
        ilkIpMs        = $null
        heartbeatMs    = $null
        oobeBittiMs    = $null
        psDirectMs     = $null
        toplamMs       = $null
        ekranKaresi    = 0
    }
    hesapGecisi    = [ordered]@{ geciciHesap = $script:GeciciHesapAdi; olustu = $false; sureMs = $null; hata = '' }
    yenidenBaslatma = [ordered]@{ kapanisDuzgun = $false; kapanisMs = $null; acilisMs = $null; etkilesimliKullanici = $null; psDirectIlkMs = $null; oturumKaydiMs = $null }
    geciciHesap    = [ordered]@{ ad = $script:GeciciHesapAdi; silindi = $false; profilSilindi = $false; hata = '' }
    misafir        = $null
    psDirect       = [ordered]@{ ok = $false; denemeSayisi = 0; sureMs = $null; kimlikBicimi = '' }
    kontrolNoktasi = [ordered]@{ ad = 'temiz'; vmDurumu = ''; olusturmaMs = $null }
    kapanis        = [ordered]@{ duzgun = $false; sureMs = $null }
    bayraklar      = [ordered]@{ kurulum = $false; psdirect = $false; temiz = $false }
    asamalar       = $asamalar
    notlar         = @()
    sureMs         = 0
}

function Olcumu-Kaydet {
    $olcum['notlar'] = @($notlar)
    $olcum['sureMs'] = [long]$kayitliSureMs + [long]$genelSaat.ElapsedMilliseconds
    Yaz-Olcum $olcum
}

function Gizli-Temizle {
    # Ölçüm dosyasına ve günlüğe giren hata/not metinlerinde Winlogon'un parola değerinin ADI da geçmez (misafirden gelen hata metni adı taşıyabilir).
    param([string]$Metin)
    return $Metin.Replace('DefaultPassword', 'winlogon-parola-degeri')
}

function Bitir-Hata {
    param([string]$Asama, [string]$Mesaj, [bool]$KayitYaz = $true)
    $metin = Gizli-Temizle (Hata-Metni $Mesaj)
    Yaz-Satir ('HATA ({0}): {1}' -f $Asama, $metin)
    if ($KayitYaz -and (-not $YalnizHazirla)) {
        # Hata ölçümünde de sanal makinenin gerçek durumu görünsün (salt okuma; başarısız olursa alanlar olduğu gibi kalır)
        try { if (@(Get-VM -Name $script:VmAdi -ErrorAction SilentlyContinue).Count -gt 0) { Vm-Bilgisi-Doldur } } catch { $notlar.Add('Vm-Bilgisi-Doldur hata yolunda basarisiz: ' + (Hata-Metni $_)) }
        $olcum['hata'] = [ordered]@{ asama = $Asama; mesaj = $metin }
        Olcumu-Kaydet
    }
    Write-Output ('VM_HATA {0} {1}' -f $Asama, $metin)
    exit 1
}

function Wim-Goruntu-Adi {
    # ISO salt okunur bağlanır, sources\install.wim başlığındaki XML kaynağı (UTF-16LE) okunur ve INDEX için NAME döndürülür.
    # Okunamazsa ad $null, neden dolu; değer UYDURULMAZ. ISO her durumda hemen çıkarılır.
    param([string]$IsoYolu, [int]$Indeks)
    $sonuc = [ordered]@{ ad = $null; neden = '' }
    $baglandi = $false
    try {
        Mount-DiskImage -ImagePath $IsoYolu -Access ReadOnly | Out-Null
        $baglandi = $true
        $hacim = Get-DiskImage -ImagePath $IsoYolu | Get-Volume
        $harf = [string]$hacim.DriveLetter
        if ([string]::IsNullOrEmpty($harf)) { throw 'surucu-harfi-yok' }
        $wim = $harf + ':\sources\install.wim'
        if (-not (Test-Path -LiteralPath $wim)) { throw 'install.wim-yok' }
        $akis = [System.IO.File]::Open($wim, [System.IO.FileMode]::Open, [System.IO.FileAccess]::Read, [System.IO.FileShare]::ReadWrite)
        try {
            $baslik = New-Object byte[] 208
            $okunan = $akis.Read($baslik, 0, 208)
            if ($okunan -lt 208) { throw 'wim-basligi-kisa' }
            if ([System.Text.Encoding]::ASCII.GetString($baslik, 0, 5) -ne 'MSWIM') { throw 'wim-degil' }
            # XML veri kaynağı başlığı 0x48 ofsetindedir: 7 bayt boyut, 1 bayt bayrak, 8 bayt ofset, 8 bayt özgün boyut.
            [long]$boyut = 0
            for ($i = 6; $i -ge 0; $i--) { $boyut = ($boyut -shl 8) -bor [long]$baslik[0x48 + $i] }
            $bayrak = [int]$baslik[0x48 + 7]
            $ofset = [BitConverter]::ToInt64($baslik, 0x50)
            if (($bayrak -band 0x04) -ne 0) { throw 'xml-sikistirilmis' }
            if (($boyut -le 0) -or ($boyut -gt 16MB)) { throw ('xml-boyutu-gecersiz {0}' -f $boyut) }
            [void]$akis.Seek($ofset, [System.IO.SeekOrigin]::Begin)
            $xmlBaytlari = New-Object byte[] ([int]$boyut)
            $toplamOkunan = 0
            while ($toplamOkunan -lt $boyut) {
                $n = $akis.Read($xmlBaytlari, $toplamOkunan, ([int]$boyut - $toplamOkunan))
                if ($n -le 0) { throw 'xml-kisa' }
                $toplamOkunan += $n
            }
        } finally {
            $akis.Dispose()
        }
        $metin = [System.Text.Encoding]::Unicode.GetString($xmlBaytlari).TrimStart([char]0xFEFF).Trim([char]0)
        $belge = New-Object System.Xml.XmlDocument
        $belge.LoadXml($metin)
        $dugum = $belge.SelectSingleNode(('/WIM/IMAGE[@INDEX="{0}"]/NAME' -f $Indeks))
        if ($null -eq $dugum) { throw ('indeks-yok {0}' -f $Indeks) }
        $sonuc['ad'] = [string]$dugum.InnerText
    } catch {
        $sonuc['neden'] = Hata-Metni $_
    } finally {
        if ($baglandi) {
            try { Dismount-DiskImage -ImagePath $IsoYolu | Out-Null } catch { }
        }
    }
    return $sonuc
}

function Vm-Bilgisi-Doldur {
    # Sanal makinenin gerçek durumunu ÖLÇER ve olcum.vm alanlarına yazar (sabit yazılmaz).
    $vm = Get-VM -Name $script:VmAdi
    $kayit = $olcum['vm']
    $kayit['ad'] = [string]$vm.Name
    $kayit['nesil'] = [int]$vm.Generation
    $kayit['bellekMB'] = [long][math]::Round($vm.MemoryStartup / 1MB)
    $kayit['statikBellek'] = (-not [bool]$vm.DynamicMemoryEnabled)
    $kayit['islemci'] = [int]$vm.ProcessorCount
    $kayit['yol'] = [string]$vm.Path
    $kayit['kontrolNoktasiTuru'] = $vm.CheckpointType.ToString()
    $guvenlik = Get-VMSecurity -VMName $script:VmAdi
    $kayit['tpm'] = [bool]$guvenlik.TpmEnabled
    $yazilim = Get-VMFirmware -VMName $script:VmAdi
    $kayit['secureBoot'] = ($yazilim.SecureBoot.ToString() -eq 'On')
    $kayit['secureBootSablonu'] = [string]$yazilim.SecureBootTemplate
    $kartlar = @(Get-VMNetworkAdapter -VMName $script:VmAdi)
    if ($kartlar.Count -gt 0) { $kayit['anahtar'] = [string]$kartlar[0].SwitchName }
    $diskler = @(Get-VMHardDiskDrive -VMName $script:VmAdi)
    if ($diskler.Count -gt 0) {
        try {
            $kayit['diskGB'] = [long][math]::Round((Get-VHD -Path $diskler[0].Path).Size / 1GB)
        } catch {
            $kayit['diskGB'] = [long]($script:DiskBayt / 1GB)
            $notlar.Add('diskGB Get-VHD ile okunamadi, yapilandirma degeri yazildi: ' + (Hata-Metni $_))
        }
    }
}

function Json-Sozluge {
    # K-YW-32 (yalnız -Devam): ConvertFrom-Json çıktısını (PSCustomObject, dizi, skaler) iç içe [ordered] sözlüğe çevirir; böylece kayıtlı ölçüm
    # taze iskeletle AYNI biçimde ($olcum['bolum']['alan']) okunur ve yazılır. $null korunur, sayılar ve dizgiler olduğu gibi döner (tarih dizgi kalır).
    # Diziler dizi kalır: 5.1'de dönüşteki boş dizi $null'a, tek öğeli dizi skalere açılırdı; bu yüzden dönüş virgül işleciyle yapılır.
    # Tür sınaması tam adla yapılır: [pscustomobject] kısaltması System.Management.Automation.PSObject türüne çözülür (5.1'de ölçüldü).
    param($Deger)
    if ($null -eq $Deger) { return $null }
    if ($Deger -is [System.Management.Automation.PSCustomObject]) {
        $sozluk = [ordered]@{}
        foreach ($ozellik in $Deger.PSObject.Properties) {
            $sozluk[[string]$ozellik.Name] = Json-Sozluge $ozellik.Value
        }
        return $sozluk
    }
    if (($Deger -is [System.Collections.IEnumerable]) -and ($Deger -isnot [string])) {
        $liste = New-Object System.Collections.Generic.List[object]
        foreach ($oge in $Deger) { $liste.Add((Json-Sozluge $oge)) }
        return ,($liste.ToArray())
    }
    return $Deger
}

# =====================================================================================
# 1) Önkoşullar
# =====================================================================================
$saat = [System.Diagnostics.Stopwatch]::StartNew()
Yaz-Satir 'Önkoşullar denetleniyor.'
try {
    # K-YW-32: -Devam kayıtlı ölçümü sürdürür; -Yeniden (taze disk) ve -YalnizHazirla (yalnız hazırlık) ile anlamlı bir birleşimi yoktur.
    if ($Devam -and ($Yeniden -or $YalnizHazirla)) { Bitir-Hata 'onkosul' 'devam-baska-anahtarla-birlesmez' $false }
    $kimlik = [System.Security.Principal.WindowsIdentity]::GetCurrent()
    $asil = New-Object System.Security.Principal.WindowsPrincipal($kimlik)
    $grupEtkin = $asil.IsInRole((New-Object System.Security.Principal.SecurityIdentifier($script:HyperVGrupSid)))
    $yukseltilmis = $asil.IsInRole([System.Security.Principal.WindowsBuiltInRole]::Administrator)
    $olcum['onkosul']['grupSid'] = $script:HyperVGrupSid
    $olcum['onkosul']['grupEtkin'] = [bool]$grupEtkin
    $olcum['onkosul']['yukseltilmis'] = [bool]$yukseltilmis
    if (-not ($grupEtkin -or $yukseltilmis)) { Bitir-Hata 'onkosul' 'hyper-v-yoneticileri-grubu-etkin-degil' $false }

    if (-not (Test-Path -LiteralPath $script:IsoYolu -PathType Leaf)) { Bitir-Hata 'onkosul' 'windows-iso-yok' $false }
    $olcum['iso']['bayt'] = [long](Get-Item -LiteralPath $script:IsoYolu).Length

    # UntrustedGuardian: vTPM yerel anahtar koruyucusu için gerekir. Varlığı ölçülür; yoksa Set-VMKeyProtector kendisi üretmeyi dener.
    $hgsVar = $false
    $hgsNeden = ''
    try {
        $koruyucular = @(Get-HgsGuardian -Name 'UntrustedGuardian' -ErrorAction Stop)
        $hgsVar = ($koruyucular.Count -gt 0)
    } catch {
        $hgsNeden = Hata-Metni $_
    }
    $olcum['onkosul']['hgsKoruyucu'] = [ordered]@{ ad = 'UntrustedGuardian'; var = $hgsVar; neden = $hgsNeden }
    $olcum['onkosul']['yerelSertifikaDeposu'] = [bool](Test-Path -LiteralPath 'Cert:\LocalMachine\Shielded VM Local Certificates')

    $anahtar = @(Get-VMSwitch -Name $script:AnahtarAdi -ErrorAction SilentlyContinue)
    $olcum['onkosul']['anahtarVar'] = ($anahtar.Count -gt 0)
    if ($anahtar.Count -eq 0) { Bitir-Hata 'onkosul' ('sanal-anahtar-yok ' + $script:AnahtarAdi) $false }

    $surucu = New-Object System.IO.DriveInfo([System.IO.Path]::GetPathRoot($script:VmKok))
    $bosGB = [long][math]::Floor($surucu.AvailableFreeSpace / 1GB)
    $olcum['onkosul']['bosAlanGB'] = $bosGB
    if ($bosGB -lt 100) { Bitir-Hata 'onkosul' ('bos-alan-yetersiz {0} GB' -f $bosGB) $false }

    $mevcutVm = @(Get-VM -Name $script:VmAdi -ErrorAction SilentlyContinue)
    $klasorVar = [bool](Test-Path -LiteralPath $script:VmKok)
    $olcum['onkosul']['vmVar'] = ($mevcutVm.Count -gt 0)
    $olcum['onkosul']['klasorVar'] = $klasorVar
    if ($mevcutVm.Count -gt 0) {
        $temizVar = @(Get-VMSnapshot -VMName $script:VmAdi -Name 'temiz' -ErrorAction SilentlyContinue)
        if ($temizVar.Count -gt 0) { Bitir-Hata 'onkosul' 'temiz-var' $false }
    }
    if ((($mevcutVm.Count -gt 0) -or $klasorVar) -and (-not ($Yeniden -or $Devam))) { Bitir-Hata 'onkosul' 'vm-ya-da-klasor-var -Yeniden-gerekli' $false }
    if ($Devam) {
        # K-YW-32 -Devam: kesilen koşuyu sürdür. Bu dalın TÜM ön koşul hataları Bitir-Hata ... $false ile biter: kayıtlı ölçüm dosyası bu yollarda
        # YAZILMAZ (üzerine yazılmaz). Ölçüm yüklendikten sonraki hatalar (kuyruk) ise dosyaya yazılır ve o ana dek ilerleme korunur.
        if ($mevcutVm.Count -eq 0) { Bitir-Hata 'onkosul' 'devam-vm-calismiyor yok' $false }
        if ($mevcutVm.Count -gt 1) { Bitir-Hata 'onkosul' 'devam-vm-calismiyor birden-fazla' $false }
        $devamDurum = $mevcutVm[0].State.ToString()
        if ($devamDurum -ne 'Running') { Bitir-Hata 'onkosul' ('devam-vm-calismiyor ' + $devamDurum) $false }
        if (@(Get-VMSnapshot -VMName $script:VmAdi).Count -gt 0) { Bitir-Hata 'onkosul' 'kontrol-noktasi-var' $false }
        if (-not (Test-Path -LiteralPath $script:OlcumDosyasi -PathType Leaf)) { Bitir-Hata 'onkosul' 'devam-olcum-dosyasi-yok' $false }
        # Kayıtlı ölçüm UTF-8 olarak okunur (5.1'de Get-Content BOM'suz dosyayı ANSI okur ve Türkçe karakterler bozulur). Okuma, çözümleme ve
        # sözlüğe çevirme tek try/catch içindedir; hata ya da sözlük olmayan sonuç bir ön koşul hatasıdır.
        $devamYuklenen = $null
        $devamOkumaHatasi = ''
        try {
            $devamMetin = [System.IO.File]::ReadAllText($script:OlcumDosyasi, [System.Text.Encoding]::UTF8)
            $devamYuklenen = Json-Sozluge ($devamMetin | ConvertFrom-Json)
        } catch {
            $devamOkumaHatasi = Hata-Metni $_
        }
        if ($devamYuklenen -isnot [System.Collections.Specialized.OrderedDictionary]) {
            Bitir-Hata 'onkosul' ('devam-olcum-uygun-degil json-okunamadi ' + $devamOkumaHatasi) $false
        }
        # Uygunluk koşulları SIRAYLA ve null-güvenli değerlendirilir: ara düğüm yoksa ya da sözlük değilse koşul sağlanmamış sayılır; değerlendirme
        # hiçbir koşulda atmaz (5.1'de $null['x'] "Cannot index into a null array." hatası verir). İleti ilk sağlanmayan koşulun adını taşır.
        $devamDugum = { param($Ust, [string]$Anahtar) if (($Ust -is [System.Collections.IDictionary]) -and $Ust.Contains($Anahtar) -and ($Ust[$Anahtar] -is [System.Collections.IDictionary])) { $Ust[$Anahtar] } }
        $devamBayraklar = & $devamDugum $devamYuklenen 'bayraklar'
        $devamGecis = & $devamDugum $devamYuklenen 'hesapGecisi'
        $devamYb = & $devamDugum $devamYuklenen 'yenidenBaslatma'
        $devamGeciciHesap = & $devamDugum $devamYuklenen 'geciciHesap'
        $devamVmKaydi = & $devamDugum $devamYuklenen 'vm'
        $devamUygunsuz = ''
        if (($null -eq $devamBayraklar) -or ($devamBayraklar['kurulum'] -ne $true)) { $devamUygunsuz = 'bayraklar.kurulum' }
        elseif (($null -eq $devamGecis) -or ($devamGecis['olustu'] -ne $true)) { $devamUygunsuz = 'hesapGecisi.olustu' }
        elseif (($null -eq $devamYb) -or ($devamYb['kapanisDuzgun'] -ne $true)) { $devamUygunsuz = 'yenidenBaslatma.kapanisDuzgun' }
        elseif (($null -eq $devamGeciciHesap) -or ($devamGeciciHesap['silindi'] -eq $true)) { $devamUygunsuz = 'geciciHesap.silindi' }
        elseif (($null -eq $devamBayraklar) -or ($devamBayraklar['temiz'] -eq $true)) { $devamUygunsuz = 'bayraklar.temiz' }
        elseif (($null -eq $devamVmKaydi) -or ($devamVmKaydi['ad'] -ne $script:VmAdi)) { $devamUygunsuz = 'vm.ad' }
        if ($devamUygunsuz -ne '') { Bitir-Hata 'onkosul' ('devam-olcum-uygun-degil ' + $devamUygunsuz) $false }

        # Uygun: kayıtlı ölçüm taze iskeletin YERİNE geçer. Yüklenen alanlar (tarih, makine, onkosul.*, vm, iso, kurulum.*, hesapGecisi.*, asamalar.*)
        # DEĞİŞTİRİLMEZ; kuyruk bunların üstüne yazar. Kuyruğun yazacağı bölümlerden biri sözlük değilse (elle bozulmuş dosya) boş sözlükle kurulur.
        $kayitliSureMs = [long]$devamYuklenen['sureMs']
        $olcum = $devamYuklenen
        $devamYuklendi = $true
        foreach ($devamBolum in @('onkosul', 'kurulum', 'psDirect', 'kontrolNoktasi', 'kapanis', 'asamalar')) {
            if ($null -eq (& $devamDugum $olcum $devamBolum)) { $olcum[$devamBolum] = [ordered]@{} }
        }
        $asamalar = $olcum['asamalar']
        $notlar.Clear()
        foreach ($yuklenenNot in @($olcum['notlar'])) {
            if ($null -ne $yuklenenNot) { $notlar.Add([string]$yuklenenNot) }
        }
        if ($olcum.Contains('hata')) {
            # Önceki başarısız bir -Devam koşusundan kalan hata: bu koşu başarıyla biterse dosyada eski hata kalmasın; bilgi nota taşınır.
            $oncekiHata = $olcum['hata']
            $oncekiAsama = ''
            $oncekiMesaj = ''
            if ($oncekiHata -is [System.Collections.IDictionary]) {
                if ($oncekiHata.Contains('asama')) { $oncekiAsama = [string]$oncekiHata['asama'] }
                if ($oncekiHata.Contains('mesaj')) { $oncekiMesaj = [string]$oncekiHata['mesaj'] }
            } elseif ($null -ne $oncekiHata) {
                $oncekiMesaj = [string]$oncekiHata
            }
            $olcum.Remove('hata')
            $notlar.Add((Gizli-Temizle ('Onceki kosunun hatasi (K-YW-32 Devam oncesi): ' + $oncekiAsama + ' ' + $oncekiMesaj)))
        }
        $ekranSayisi = [int]$olcum['kurulum']['ekranKaresi']
        $psDenemeSayisi = [int]$olcum['psDirect']['denemeSayisi']
        $olcum['onkosul']['devam'] = $true
        $olcum['onkosul']['devamTarihi'] = (Get-Date).ToUniversalTime().ToString("yyyy-MM-dd'T'HH:mm:ss.fff'Z'")
        $notlar.Add('Devam (K-YW-32): kesilen kosu kaldigi yerden surduruldu (yeniden baslatma yoklamasindan itibaren); acilisMs, psDirectIlkMs ve oturumKaydiMs olculmedi, devamGozlemUptimeMs sanal makine Uptime degeridir.')
        Yaz-Satir ('Devam (K-YW-32): kayıtlı ölçüm yüklendi (sureMs={0}, kurulum={1}, hesapGecisi.olustu={2}); kurulum ve hesap geçişi atlanıyor.' -f $kayitliSureMs, $olcum['bayraklar']['kurulum'], $olcum['hesapGecisi']['olustu'])
        # Ana makinenin boşta uykuya geçmesi kuyruğu (kapanış, kontrol noktası) kesmesin: bölüm 4'teki blokla AYNI (kalıcı ayar DEĞİL).
        $uykuEngeli = $false
        try {
            if (-not ('IlkAdimGuc' -as [type])) {
                Add-Type -TypeDefinition 'public static class IlkAdimGuc { [System.Runtime.InteropServices.DllImport("kernel32.dll")] public static extern uint SetThreadExecutionState(uint esFlags); }'
            }
            [void][IlkAdimGuc]::SetThreadExecutionState([uint32]2147483649)
            $uykuEngeli = $true
        } catch {
            $notlar.Add('Uyku engeli konulamadi: ' + (Hata-Metni $_))
        }
        $asamalar['devamOnkosulMs'] = [long]$saat.ElapsedMilliseconds
    }
    if (-not $Devam) {
    $olcum['onkosul']['yeniden'] = [bool]$Yeniden
    $asamalar['onkosulMs'] = [long]$saat.ElapsedMilliseconds
    }
    Yaz-Satir ('Önkoşullar tamam: grup={0} yukseltilmis={1} hgsKoruyucu={2} bosAlanGB={3} vmVar={4}' -f $grupEtkin, $yukseltilmis, $hgsVar, $bosGB, ($mevcutVm.Count -gt 0))

    # Devam'da atlanır (K-YW-32) — başı
    if (-not $Devam) {
    # =================================================================================
    # 2) Hazırlık: parola, dolu autounattend.xml, autounattend.iso, ISO görüntü adı
    # =================================================================================
    $saat = [System.Diagnostics.Stopwatch]::StartNew()
    if (($mevcutVm.Count -gt 0) -and $Yeniden -and (-not $YalnizHazirla)) {
        if ($mevcutVm[0].State.ToString() -ne 'Off') {
            Yaz-Satir '-Yeniden: çalışan sanal makine kapatılıyor (silinmez).'
            Stop-VM -Name $script:VmAdi -TurnOff -Force
            if (-not (Bekle-Durum -Durum 'Off' -ZamanAsimiSn 120)) { Bitir-Hata 'hazirlik' 'vm-kapanmadi' $false }
        }
    }

    $parola = Parola-Al
    New-Item -ItemType Directory -Force -Path $script:CalismaDizini | Out-Null
    $sablonYolu = Join-Path $PSScriptRoot 'autounattend.sablon.xml'
    $sablon = [System.IO.File]::ReadAllText($sablonYolu, [System.Text.Encoding]::UTF8)
    $dolu = $sablon.Replace('__KULLANICI__', $script:GeciciHesapAdi).Replace('__PAROLA__', $parola).Replace('__BILGISAYAR__', $script:BilgisayarAdi)
    if ($dolu -match '__[A-Z]+__') { Bitir-Hata 'hazirlik' 'sablonda-doldurulmamis-yer-tutucu-kaldi' $false }
    # Setup (WinPE) ASCII dışı karakterleri bozar (bkz. dosya başındaki sabitler, GeciciHesapAdi): dolu yanıt dosyası YALNIZ ASCII olmalıdır.
    if ($dolu -match '[^\x00-\x7F]') { Bitir-Hata 'hazirlik' 'yanit-dosyasinda-ascii-disi-karakter-var' $false }
    $doluYol = Join-Path $script:CalismaDizini 'autounattend.xml'
    [System.IO.File]::WriteAllText($doluYol, $dolu, (New-Object System.Text.UTF8Encoding($false)))
    $xmlSinama = New-Object System.Xml.XmlDocument
    $xmlSinama.Load($doluYol)

    $isoKlasoru = Join-Path $script:CalismaDizini 'autounattend-klasor'
    New-Item -ItemType Directory -Force -Path $isoKlasoru | Out-Null
    Copy-Item -LiteralPath $doluYol -Destination (Join-Path $isoKlasoru 'autounattend.xml') -Force
    $unattendIso = Join-Path $script:CalismaDizini 'autounattend.iso'
    $global:LASTEXITCODE = 0
    & (Join-Path $PSScriptRoot 'iso-yaz.ps1') -Klasor $isoKlasoru -Cikti $unattendIso | ForEach-Object { Yaz-Satir ('iso-yaz: ' + $_) }
    $isoKodu = $LASTEXITCODE
    if (($isoKodu -ne 0) -or (-not (Test-Path -LiteralPath $unattendIso -PathType Leaf))) { Bitir-Hata 'hazirlik' ('iso-yaz-basarisiz kod=' + $isoKodu) }
    $olcum['onkosul']['autounattendIsoBayt'] = [long](Get-Item -LiteralPath $unattendIso).Length

    $goruntu = Wim-Goruntu-Adi -IsoYolu $script:IsoYolu -Indeks $script:GoruntuIndeksi
    $olcum['iso']['goruntuAdi'] = $goruntu['ad']
    if ($null -eq $goruntu['ad']) {
        $olcum['iso']['goruntuAdiNeden'] = $goruntu['neden']
        $notlar.Add('ISO goruntu adi okunamadi: ' + $goruntu['neden'])
    }
    $asamalar['hazirlikMs'] = [long]$saat.ElapsedMilliseconds
    Yaz-Satir ('Hazırlık tamam: goruntuIndeksi={0} goruntuAdi={1}' -f $script:GoruntuIndeksi, $goruntu['ad'])

    if ($YalnizHazirla) {
        Write-Output ('VM_HAZIR onkosul=1 xml=1 iso=1 goruntu={0}' -f $(if ($null -ne $goruntu['ad']) { 1 } else { 0 }))
        exit 0
    }

    # =================================================================================
    # 3) Sanal makine: oluştur, vTPM, yapılandır, DVD'ler
    # =================================================================================
    $saat = [System.Diagnostics.Stopwatch]::StartNew()
    New-Item -ItemType Directory -Force -Path $script:VmKok | Out-Null
    $vhdxYolu = Join-Path $script:VmKok ($script:VmAdi + '.vhdx')
    if ($mevcutVm.Count -eq 0) {
        Yaz-Satir 'Sanal makine oluşturuluyor (New-VM).'
        # Yeni sanal makinede disk New-VM ile yaratılır; K-YW-31 disk yenileme bloğu YALNIZ -Yeniden dalındadır.
        $olcum['onkosul']['diskYenilendi'] = $false
        $olcum['onkosul']['eskiDiskBayt'] = $null
        try {
            if (Test-Path -LiteralPath $vhdxYolu) {
                New-VM -Name $script:VmAdi -Generation 2 -MemoryStartupBytes $script:BellekBayt -Path $script:VmKok -VHDPath $vhdxYolu -SwitchName $script:AnahtarAdi | Out-Null
            } else {
                New-VM -Name $script:VmAdi -Generation 2 -MemoryStartupBytes $script:BellekBayt -Path $script:VmKok -NewVHDPath $vhdxYolu -NewVHDSizeBytes $script:DiskBayt -SwitchName $script:AnahtarAdi | Out-Null
            }
        } catch {
            Bitir-Hata 'olustur' (Hata-Metni $_)
        }
    } else {
        Yaz-Satir '-Yeniden: var olan sanal makine yeniden yapılandırılıyor.'

        # K-YW-31 taze disk. Ölçüldü (K-YW-30 koşusu): diskte yarım kalan ilk kurulum varken DVD'den başlayan Windows Kurulumu, diskin
        # sıfırlanmasından ÖNCE "yükseltmeye devam mı?" kutusunda kalır ve yanıt dosyası bu soruyu yanıtlayamaz. Bu yüzden -Yeniden eski
        # diski sanal makineden ayırır, eski disk dosyasını siler ve aynı yolda boş bir 64 GB dinamik VHDX yaratıp bağlar. Sanal makine,
        # klasörü, vTPM ve Secure Boot ayarı korunur. Silinecek dosya YALNIZ $script:VmKok altındaki IlkAdimDeneme.vhdx dosyasıdır
        # (özyinelemesiz, tek dosya). Herhangi bir kontrol noktası ya da klasörün üst düzeyinde başka bir .vhdx/.avhdx dosyası varsa
        # hiçbir şey silinmez, sürücü de ayrılmaz ve koşu Start-VM'den önce durur. Yeni disk, ayrılan diskin SCSI 0:0 konumunu alır;
        # DVD'ler aşağıda yeniden eklenir.
        if (@(Get-VMSnapshot -VMName $script:VmAdi).Count -gt 0) { Bitir-Hata 'onkosul' 'kontrol-noktasi-var' }
        $baskaDiskler = @(Get-ChildItem -LiteralPath $script:VmKok -File | Where-Object { (($_.Extension -ieq '.vhdx') -or ($_.Extension -ieq '.avhdx')) -and ($_.Name -ine ($script:VmAdi + '.vhdx')) } | ForEach-Object { $_.Name })
        if ($baskaDiskler.Count -gt 0) { Bitir-Hata 'onkosul' ('beklenmeyen-disk-dosyasi ' + ($baskaDiskler -join ',')) }
        foreach ($eskiSurucu in @(Get-VMHardDiskDrive -VMName $script:VmAdi)) { Remove-VMHardDiskDrive -VMHardDiskDrive $eskiSurucu }
        $eskiDiskBayt = $null
        if (Test-Path -LiteralPath $vhdxYolu -PathType Leaf) {
            if (([System.IO.Path]::GetExtension($vhdxYolu) -ine '.vhdx') -or ([System.IO.Path]::GetDirectoryName($vhdxYolu) -ine $script:VmKok)) { Bitir-Hata 'onkosul' 'disk-yolu-beklenmedik' }
            $eskiDiskBayt = [long](Get-Item -LiteralPath $vhdxYolu).Length
            $olcum['onkosul']['eskiDiskBayt'] = $eskiDiskBayt
            $silmeHatasi = ''
            # Sanal makine az önce kapandığı için dosya tanıtıcısı kısa süre tutulabilir: en çok 3 deneme, 2 sn arayla.
            for ($silmeDenemesi = 1; $silmeDenemesi -le 3; $silmeDenemesi++) {
                try {
                    Remove-Item -LiteralPath $vhdxYolu -Force
                    break
                } catch {
                    $silmeHatasi = Hata-Metni $_
                    if ($silmeDenemesi -lt 3) { Start-Sleep -Seconds 2 }
                }
            }
            if (Test-Path -LiteralPath $vhdxYolu -PathType Leaf) { Bitir-Hata 'onkosul' ('eski-disk-silinemedi ' + $silmeHatasi) }
            # NTFS dosya tünellemesi: silinen bir dosyanın adıyla 15 sn içinde yaratılan dosya, eski dosyanın oluşturulma zamanını
            # (CreationTime) devralır. Ölçüldü (K-YW-31 hazırlığı, scratchpad sondası, C: NTFS): silindikten 3 sn sonra aynı adla yaratılan
            # dosya eski CreationTime değerini aldı, 17 sn sonra yaratılan yeni değeri aldı. Beklenmezse yeni boş disk eski diskin tarihini
            # taşır ve "disk bu koşuda yenilendi" ölçümü (CreationTime) yanıltıcı olur.
            Yaz-Satir '-Yeniden: NTFS dosya tünellemesi için 20 sn bekleniyor (yeni diskin oluşturulma zamanı eski diskinkini devralmasın).'
            Start-Sleep -Seconds 20
        }
        New-VHD -Path $vhdxYolu -SizeBytes $script:DiskBayt -Dynamic | Out-Null
        Add-VMHardDiskDrive -VMName $script:VmAdi -ControllerType SCSI -ControllerNumber 0 -ControllerLocation 0 -Path $vhdxYolu
        $olcum['onkosul']['diskYenilendi'] = $true
        if ($null -ne $eskiDiskBayt) {
            Yaz-Satir ('-Yeniden: eski disk silindi ({0} bayt), boş 64 GB VHDX yaratıldı ve bağlandı.' -f $eskiDiskBayt)
        } else {
            Yaz-Satir '-Yeniden: eski disk yoktu, boş 64 GB VHDX yaratıldı ve bağlandı.'
        }
    }

    # vTPM: başka hiçbir şeyden önce yerel anahtar koruyucusu ve TPM. Windows 11 kurulumu TPM 2.0 ister.
    $tpmAcik = $false
    try {
        $guvenlikDurumu = Get-VMSecurity -VMName $script:VmAdi
        $tpmAcik = [bool]$guvenlikDurumu.TpmEnabled
    } catch {
        $tpmAcik = $false
    }
    # Zaten açıksa anahtar koruyucusu (ana makinedeki UntrustedGuardian) yeniden üretilmez ve TPM'e dokunulmaz.
    $olcum['onkosul']['tpmZatenAcik'] = [bool]$tpmAcik
    if (-not $tpmAcik) {
        try {
            Set-VMKeyProtector -VMName $script:VmAdi -NewLocalKeyProtector
            Enable-VMTPM -VMName $script:VmAdi
        } catch {
            $tpmMesaji = Hata-Metni $_
            Vm-Bilgisi-Doldur
            $notlar.Add('vTPM kurulamadi (yukseltme denenmedi): ' + $tpmMesaji)
            Yaz-Satir 'KULLANICI ADIMI (bir kez, Yönetici PowerShell): New-HgsGuardian -Name UntrustedGuardian -GenerateCertificates'
            Yaz-Satir 'Sonra: powershell -NoProfile -ExecutionPolicy Bypass -File arac/vm/vm-kur.ps1 -Yeniden'
            Bitir-Hata 'tpm' $tpmMesaji
        }
    }

    Set-VM -Name $script:VmAdi -StaticMemory -MemoryStartupBytes $script:BellekBayt -ProcessorCount $script:IslemciSayisi -CheckpointType Standard -AutomaticCheckpointsEnabled $false -AutomaticStopAction ShutDown
    # Secure Boot: ayar zaten istenen değerdeyse çağrı ATLANIR. Ölçüldü (K-YW-29 koşusu): vTPM'i bir kez başlatılmış (kurulum denenmiş) var olan
    # sanal makinede -SecureBootTemplate AYNI değerle bile reddedilir (Hyper-V: sanal TPM sıfırlandıktan sonra güvenli önyükleme şablonu
    # kimliği değiştirilemez); -Yeniden bu yüzden yapılandırma adımında düşmüştü. Karar numaralandırma ve metin değerine bağlanır.
    $yazilimOnce = Get-VMFirmware -VMName $script:VmAdi
    $guvenliOnyuklemeUygun = ($yazilimOnce.SecureBoot.ToString() -eq 'On') -and ([string]$yazilimOnce.SecureBootTemplate -eq 'MicrosoftWindows')
    $olcum['onkosul']['secureBootZatenUygun'] = [bool]$guvenliOnyuklemeUygun
    if (-not $guvenliOnyuklemeUygun) {
        Set-VMFirmware -VMName $script:VmAdi -EnableSecureBoot On -SecureBootTemplate MicrosoftWindows
    }

    foreach ($eski in @(Get-VMDvdDrive -VMName $script:VmAdi)) { Remove-VMDvdDrive -VMDvdDrive $eski }
    $dvd1 = Add-VMDvdDrive -VMName $script:VmAdi -Path $script:IsoYolu -Passthru
    $unattendYontemi = 'depo-yolu'
    try {
        Add-VMDvdDrive -VMName $script:VmAdi -Path $unattendIso -Passthru | Out-Null
    } catch {
        # Hyper-V "ı" içeren yolu reddederse ISO kopyası VM klasörüne alınır; depodaki dosya da kalır.
        $kopyaYolu = Join-Path $script:VmKok 'autounattend.iso'
        Copy-Item -LiteralPath $unattendIso -Destination $kopyaYolu -Force
        $notlar.Add('autounattend.iso depo yolundan eklenemedi, VM klasorune kopyalandi: ' + (Hata-Metni $_))
        Add-VMDvdDrive -VMName $script:VmAdi -Path $kopyaYolu -Passthru | Out-Null
        $unattendYontemi = 'vm-klasoru-kopyasi'
    }
    Set-VMFirmware -VMName $script:VmAdi -FirstBootDevice $dvd1

    $konukHizmeti = @(Entegrasyon-Hizmeti-Bul -Guid $script:GuestServisId)
    if ($konukHizmeti.Count -gt 0) {
        $konukHizmeti | Enable-VMIntegrationService
    } else {
        $notlar.Add('Guest Service Interface tumlestirme hizmeti kimlikle bulunamadi.')
    }

    Vm-Bilgisi-Doldur
    $olcum['onkosul']['autounattendDvdYontemi'] = $unattendYontemi
    $asamalar['olusturMs'] = [long]$saat.ElapsedMilliseconds
    Olcumu-Kaydet
    Yaz-Satir ('Sanal makine hazır: nesil={0} bellekMB={1} islemci={2} tpm={3} secureBoot={4}' -f $olcum['vm']['nesil'], $olcum['vm']['bellekMB'], $olcum['vm']['islemci'], $olcum['vm']['tpm'], $olcum['vm']['secureBoot'])

    # =================================================================================
    # 4) Kurulum: başlat, "Press any key" için Enter, ilerleme yoklaması
    # =================================================================================
    # Ana makinenin boşta uykuya geçmesi yüklemeyi durdurabilir: bu iş parçacığı için "sistem gerekli" bayrağı (kalıcı ayar DEĞİL;
    # iş parçacığı bitince kendiliğinden sıfırlanır).
    $uykuEngeli = $false
    try {
        if (-not ('IlkAdimGuc' -as [type])) {
            Add-Type -TypeDefinition 'public static class IlkAdimGuc { [System.Runtime.InteropServices.DllImport("kernel32.dll")] public static extern uint SetThreadExecutionState(uint esFlags); }'
        }
        [void][IlkAdimGuc]::SetThreadExecutionState([uint32]2147483649)
        $uykuEngeli = $true
    } catch {
        $notlar.Add('Uyku engeli konulamadi: ' + (Hata-Metni $_))
    }

    $kurulumSaati = [System.Diagnostics.Stopwatch]::StartNew()
    try {
        Start-VM -Name $script:VmAdi
    } catch {
        $ilkHata = Hata-Metni $_
        $kopyaYolu = Join-Path $script:VmKok 'autounattend.iso'
        $dvd2 = @(Get-VMDvdDrive -VMName $script:VmAdi | Where-Object { ([string]$_.Path) -like '*autounattend*' })
        if (($dvd2.Count -gt 0) -and (([string]$dvd2[0].Path) -ne $kopyaYolu)) {
            Copy-Item -LiteralPath $unattendIso -Destination $kopyaYolu -Force
            Set-VMDvdDrive -VMDvdDrive $dvd2[0] -Path $kopyaYolu
            $notlar.Add('Start-VM depo yolundaki autounattend.iso ile basarisiz oldu, VM klasorundeki kopyayla yeniden denendi: ' + $ilkHata)
            $kurulumSaati = [System.Diagnostics.Stopwatch]::StartNew()
            Start-VM -Name $script:VmAdi
        } else {
            Bitir-Hata 'baslat' $ilkHata
        }
    }
    Yaz-Satir 'Sanal makine başlatıldı. İlk 40 sn Enter gönderilir ("Press any key to boot from CD or DVD").'

    $tusSayisi = 0
    $tusHataSayisi = 0
    $ekranSayisi = 0
    $ilkEkranAlindi = $false
    while ($kurulumSaati.Elapsed.TotalSeconds -lt 40) {
        if (Tus-Bas -TusKodu 13) { $tusSayisi++ } else { $tusHataSayisi++ }
        if ((-not $ilkEkranAlindi) -and ($kurulumSaati.Elapsed.TotalSeconds -ge 20)) {
            $ilkEkranAlindi = $true
            $kare = Ekran-Kaydet -Ad 'kurulum-0'
            if ($null -ne $kare) { $ekranSayisi++; Yaz-Satir 'Ekran kaydedildi: kurulum-0.png' } else { Yaz-Satir ('Ekran kaydedilemedi: ' + $script:SonEkranHatasi) }
        }
        Start-Sleep -Milliseconds 400
    }
    $olcum['kurulum']['tusBasmaSayisi'] = [int]$tusSayisi
    Yaz-Satir ('Enter gönderimi bitti: basarili={0} basarisiz={1} sonHata={2}' -f $tusSayisi, $tusHataSayisi, $script:SonTusHatasi)

    $ilkIpMs = $null
    $heartbeatMs = $null
    $psDirectMs = $null
    $oobeBittiMs = $null
    $psDenemeSayisi = 0
    $psIlkSureMs = $null
    $kapaliSayaci = 0
    $sonEkranSn = 0.0
    $zamanAsimi = $false
    $sonPsHata = ''
    $ustSinirSn = 3600

    while ($true) {
        $turBasi = $kurulumSaati.Elapsed.TotalSeconds
        if ($turBasi -ge $ustSinirSn) { $zamanAsimi = $true; break }

        $vm = Get-VM -Name $script:VmAdi
        $durum = $vm.State.ToString()
        $kalp = [string]$vm.Heartbeat
        $ip = ''
        if ($durum -eq 'Running') { $ip = Ilk-Ipv4 }
        if (($null -eq $heartbeatMs) -and ($kalp -like 'Ok*')) { $heartbeatMs = [long]$kurulumSaati.ElapsedMilliseconds }
        if (($null -eq $ilkIpMs) -and (-not [string]::IsNullOrEmpty($ip))) { $ilkIpMs = [long]$kurulumSaati.ElapsedMilliseconds }
        $ipYazi = $ip
        if ([string]::IsNullOrEmpty($ipYazi)) { $ipYazi = 'yok' }
        Yaz-Satir ('kurulum {0} sn | durum={1} | heartbeat={2} | ip={3} | psDirectDeneme={4}' -f [int]$turBasi, $durum, $kalp, $ipYazi, $psDenemeSayisi)

        if ($durum -eq 'Off') {
            $kapaliSayaci++
            if ($kapaliSayaci -ge 3) { Bitir-Hata 'kurulum' 'vm-beklenmedik-sekilde-kapandi' }
        } else {
            $kapaliSayaci = 0
        }

        # Ekran görüntüsü: yaklaşık her 60 sn, en çok 60 kare
        if (($durum -eq 'Running') -and (($turBasi - $sonEkranSn) -ge 60) -and ($ekranSayisi -lt 60)) {
            $sonEkranSn = $turBasi
            $dakika = [int][math]::Floor($turBasi / 60)
            $ad = 'kurulum-{0}' -f $dakika
            if (Test-Path -LiteralPath (Join-Path $script:EkranDizini ($ad + '.png'))) { $ad = '{0}-{1}' -f $ad, [int]$turBasi }
            $kare = Ekran-Kaydet -Ad $ad
            if ($null -ne $kare) { $ekranSayisi++ } else { Yaz-Satir ('Ekran kaydedilemedi: ' + $script:SonEkranHatasi) }
        }

        # PowerShell Direct yoklaması: kurulumun ilk dakikalarında bir şey beklenmez
        if (($durum -eq 'Running') -and ($turBasi -ge 300)) {
            $psDenemeSayisi++
            $deneme0 = [long]$kurulumSaati.ElapsedMilliseconds
            $adSorgusu = Misafirde-Kos -Hesap $script:GeciciHesapAdi -Betik { $env:COMPUTERNAME } -ZamanAsimiSn 25 -Deneme 1
            if ($adSorgusu.Ok) {
                if ($null -eq $psDirectMs) {
                    $psDirectMs = [long]$kurulumSaati.ElapsedMilliseconds
                    $psIlkSureMs = $psDirectMs - $deneme0
                    Yaz-Satir ('PowerShell Direct ilk kez çalıştı (kimlik biçimi: {0}).' -f $adSorgusu.Kimlik)
                }
                $isaret = Misafirde-Kos -Hesap $script:GeciciHesapAdi -Betik { Test-Path 'C:\Users\Public\ilkadim-oobe-bitti.txt' } -ZamanAsimiSn 25 -Deneme 1
                if ($isaret.Ok -and (@($isaret.Veri).Count -gt 0) -and (@($isaret.Veri)[-1] -eq $true)) {
                    $oobeBittiMs = [long]$kurulumSaati.ElapsedMilliseconds
                    Yaz-Satir 'OOBE bitiş işareti görüldü.'
                    break
                }
            } else {
                if ($adSorgusu.Hata -ne $sonPsHata) {
                    $sonPsHata = $adSorgusu.Hata
                    Yaz-Satir ('PowerShell Direct henüz hazır değil: ' + $sonPsHata)
                }
            }
        }

        $gecen = $kurulumSaati.Elapsed.TotalSeconds - $turBasi
        $bekle = 30 - $gecen
        if ($bekle -lt 5) { $bekle = 5 }
        Start-Sleep -Milliseconds ([int]($bekle * 1000))
    }

    $kur = $olcum['kurulum']
    $kur['ilkIpMs'] = $ilkIpMs
    $kur['heartbeatMs'] = $heartbeatMs
    $kur['psDirectMs'] = $psDirectMs
    $kur['oobeBittiMs'] = $oobeBittiMs
    $kur['ekranKaresi'] = [int]$ekranSayisi
    $olcum['psDirect']['denemeSayisi'] = [int]$psDenemeSayisi
    if ($null -ne $psDirectMs) { $olcum['psDirect']['ok'] = $true; $olcum['psDirect']['sureMs'] = $psIlkSureMs }
    $asamalar['kurulumMs'] = [long]$kurulumSaati.ElapsedMilliseconds

    if ($zamanAsimi -or ($null -eq $oobeBittiMs)) {
        # Kullanıcı elle tamamlayabilsin diye sanal makine AÇIK bırakılır; silinmez.
        $kur['yontem'] = ''
        $kur['toplamMs'] = [long]$kurulumSaati.ElapsedMilliseconds
        Bitir-Hata 'kurulum' 'zaman-asimi-60-dk OOBE-isareti-gorulmedi'
    }
    $kur['yontem'] = 'otomatik'
    $kur['toplamMs'] = $oobeBittiMs
    $olcum['bayraklar']['kurulum'] = $true
    Olcumu-Kaydet

    # =================================================================================
    # 5) Hesap geçişi (PowerShell Direct, geçici hesapla)
    # =================================================================================
    $saat = [System.Diagnostics.Stopwatch]::StartNew()
    Yaz-Satir 'OOBE sonrası oturumun oturması için 45 sn bekleniyor.'
    Start-Sleep -Seconds 45

    # Hesap geçişi (K-YW-29): yanıt dosyası yalnız ASCII olabildiğinden kurulum geçici ASCII hesapla biter. Türkçe adlı yönetici hesabı burada
    # geçici hesabın PowerShell Direct oturumuyla açılır ve otomatik oturum açma (D5b'de etkileşimli masaüstü) ona çevrilir. Etkisi sanal
    # makine yeniden başlayınca görülür (bölüm 6). Geçici hesap şimdi silinmez (açık oturumu vardır); bölüm 7'de, yeniden başlatmadan sonra
    # ve Türkçe adlı hesapla silinir. Türkçe hesabın profili (C:\Users\<ad>) ilk oturumunda oluşur.
    $hesapBetigi = {
        param([string]$Ad, [string]$Parola)
        $ErrorActionPreference = 'Stop'
        $guvenli = ConvertTo-SecureString -String $Parola -AsPlainText -Force
        if (@(Get-LocalUser -Name $Ad -ErrorAction SilentlyContinue).Count -eq 0) {
            New-LocalUser -Name $Ad -Password $guvenli -FullName $Ad -Description 'IlkAdimDeneme' -PasswordNeverExpires -AccountNeverExpires | Out-Null
        }
        $yoneticiSid = 'S-1-5-32-544'
        $uyeler = @(Get-LocalGroupMember -SID $yoneticiSid | ForEach-Object { [string]$_.Name })
        if (@($uyeler | Where-Object { $_ -like ('*\' + $Ad) }).Count -eq 0) { Add-LocalGroupMember -SID $yoneticiSid -Member $Ad }
        $yol = 'HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion\Winlogon'
        Set-ItemProperty -Path $yol -Name 'AutoAdminLogon' -Value '1' -Type String
        Set-ItemProperty -Path $yol -Name 'DefaultUserName' -Value $Ad -Type String
        Set-ItemProperty -Path $yol -Name 'DefaultDomainName' -Value $env:COMPUTERNAME -Type String
        Set-ItemProperty -Path $yol -Name 'DefaultPassword' -Value $Parola -Type String
        if (@(Get-LocalUser -Name $Ad).Count -ne 1) { throw 'hesap-dogrulanamadi' }
        'tamam'
    }
    $gecis = $olcum['hesapGecisi']
    $gecisSaati = [System.Diagnostics.Stopwatch]::StartNew()
    Yaz-Satir 'Türkçe adlı yönetici hesabı açılıyor (geçici hesabın PowerShell Direct oturumuyla).'
    $gecisSonucu = Misafirde-Kos -Hesap $script:GeciciHesapAdi -Betik $hesapBetigi -Arguman @($script:KullaniciAdi, $parola) -ZamanAsimiSn 180 -Deneme 3 -BeklemeSn 20
    $gecis['sureMs'] = [long]$gecisSaati.ElapsedMilliseconds
    $gecisVeri = @($gecisSonucu.Veri)
    $gecisSonSatir = ''
    if ($gecisVeri.Count -gt 0) { $gecisSonSatir = [string]$gecisVeri[$gecisVeri.Count - 1] }
    if ($gecisSonucu.Ok -and ($gecisSonSatir -eq 'tamam')) {
        $gecis['olustu'] = $true
        Yaz-Satir 'Türkçe adlı yönetici hesabı açıldı ve otomatik oturum açma ona çevrildi.'
        $asamalar['hesapGecisiMs'] = [long]$saat.ElapsedMilliseconds
        Olcumu-Kaydet
    } else {
        $gecisNedeni = Gizli-Temizle ([string]$gecisSonucu.Hata)
        if ($gecisSonucu.Ok -and [string]::IsNullOrEmpty($gecisNedeni)) { $gecisNedeni = 'betik-tamam-dondurmedi' }
        $gecis['hata'] = $gecisNedeni
        $notlar.Add('Turkce adli hesap acilamadi: ' + $gecisNedeni)
        $asamalar['hesapGecisiMs'] = [long]$saat.ElapsedMilliseconds
        # Taban ölçümü Türkçe adlı hesapla alınmak ZORUNDADIR (kabul ölçütü): geçici hesapla devam EDİLMEZ, sanal makine açık bırakılır, silinmez.
        Bitir-Hata 'hesap-gecisi' $gecisNedeni
    }
    }
    # Devam'da atlanır (K-YW-32) — sonu

    # =================================================================================
    # 6) Yeniden başlatma: düzgün kapat, yeniden başlat, Türkçe adlı hesabın etkileşimli oturumunu bekle
    # =================================================================================
    # Otomatik oturum açma artık Türkçe adlı hesaba çevrili; bu adım hem bunu hem de PowerShell Direct'in Türkçe adlı kimlikle çalıştığını doğrular.
    # Misafir ekranına tuş GÖNDERİLMEZ: ilk oturumda bir sayfa beklerse yalnız tanı (süreç adları, son kare) yazılır.
    $yb = $olcum['yenidenBaslatma']
    $ybSaati = [System.Diagnostics.Stopwatch]::StartNew()
    # Devam'da atlanır (K-YW-32) — başı
    if (-not $Devam) {
    Yaz-Satir 'Yeniden başlatma: sanal makine düzgün kapatılıyor (Stop-VM, en çok 5 dk).'
    $ybKapatmaIsi = Stop-VM -Name $script:VmAdi -Force -AsJob
    $ybKapandi = Bekle-Durum -Durum 'Off' -ZamanAsimiSn 300
    Remove-Job -Job $ybKapatmaIsi -Force -ErrorAction SilentlyContinue
    if (-not $ybKapandi) {
        $notlar.Add('Yeniden baslatma: duzgun kapanis 5 dk icinde bitmedi; Stop-VM -TurnOff uygulandi.')
        Stop-VM -Name $script:VmAdi -TurnOff -Force
        if (-not (Bekle-Durum -Durum 'Off' -ZamanAsimiSn 60)) {
            $asamalar['yenidenBaslatmaMs'] = [long]$ybSaati.ElapsedMilliseconds
            Bitir-Hata 'yeniden-baslatma' 'vm-kapanmadi'
        }
    }
    $yb['kapanisDuzgun'] = [bool]$ybKapandi
    $yb['kapanisMs'] = [long]$ybSaati.ElapsedMilliseconds
    Yaz-Satir ('Yeniden başlatma: kapanış tamam (düzgün={0}, {1} ms). Sanal makine başlatılıyor.' -f $ybKapandi, $yb['kapanisMs'])
    Olcumu-Kaydet

    $acilisSaati = [System.Diagnostics.Stopwatch]::StartNew()
    # Kapanıştan hemen sonra başlatma geçici bir durum hatası verebilir: en çok 3 deneme, 5 sn arayla.
    $ybBasladi = $false
    $ybBaslatHatasi = ''
    for ($ybBaslatDenemesi = 1; $ybBaslatDenemesi -le 3; $ybBaslatDenemesi++) {
        try {
            Start-VM -Name $script:VmAdi
            $ybBasladi = $true
            break
        } catch {
            $ybBaslatHatasi = Hata-Metni $_
            Start-Sleep -Seconds 5
        }
    }
    if (-not $ybBasladi) {
        $asamalar['yenidenBaslatmaMs'] = [long]$ybSaati.ElapsedMilliseconds
        Bitir-Hata 'yeniden-baslatma' ('vm-baslatilamadi ' + $ybBaslatHatasi)
    }
    Yaz-Satir 'Sanal makine başlatıldı; Türkçe adlı hesabın etkileşimli oturumu bekleniyor (en çok 10 dk).'
    }
    # Devam'da atlanır (K-YW-32) — sonu
    if ($Devam) {
        # K-YW-32: sanal makine zaten çalışıyor (ön koşul); düzgün kapanış ve başlatma atlandı. 600 sn zaman aşımı Devam başlangıcından sayılır
        # (taze kronometre). Döngüden ÖNCE bir kare alınır: yoklamanın başladığı andaki ekran, görülmezse tanı için kalır.
        $acilisSaati = [System.Diagnostics.Stopwatch]::StartNew()
        Yaz-Satir 'Devam (K-YW-32): yeniden başlatma atlandı; sanal makine zaten çalışıyor, Türkçe adlı hesabın etkileşimli oturumu yoklanıyor (en çok 10 dk).'
        $devamKare = Ekran-Kaydet -Ad 'yeniden-devam'
        if ($null -ne $devamKare) { $ekranSayisi++ } else { Yaz-Satir ('Ekran kaydedilemedi: ' + $script:SonEkranHatasi) }
    }
    $ybGoruldu = $false
    $ybSonKullanici = ''
    $ybSonPsHata = ''
    $ybSonKare = ''
    $ybSonEkranSn = 0.0
    $ybDeneme = 0
    $ybSonOturumKaydi = $false
    # Yoklama bloğu (misafirde, Türkçe adlı hesapla; Türkçe ad param ile gelir) tek bir JSON dizgisi döndürür:
    # (1) kullanici = Win32_ComputerSystem.UserName; etkileşimli oturum kararının TEK ölçütü budur ve okuması bugünkü gibi korumasızdır
    #     (okunamazsa yoklama başarısız sayılır, döngü sürer).
    # (2) oturumKaydi (K-YW-30, YALNIZ tanı, ölçüt DEĞİL) = hesabın bir etkileşimli (LogonType 2) oturum kaydı var mı. Bu kısım hiçbir koşulda hata
    #     kaydı üretmez: Misafirde-Kos Receive-Job -ErrorAction Stop kullanır ve hata akışına düşen tek kayıt bütün yoklamayı (UserName dahil)
    #     başarısız sayar; bu yüzden tanı try/catch içindedir ve catch hiçbir şey yazmaz.
    $ybYoklamaBetigi = {
        param([string]$Ad)
        $kullanici = ''
        $bilgisayar = Get-CimInstance -ClassName Win32_ComputerSystem
        if ($null -ne $bilgisayar.UserName) { $kullanici = [string]$bilgisayar.UserName }
        $oturumKaydi = $false
        try {
            foreach ($iliski in @(Get-CimInstance -ClassName Win32_LoggedOnUser -ErrorAction Stop)) {
                if ([string]$iliski.Antecedent.Name -ne $Ad) { continue }
                $oturumNo = [string]$iliski.Dependent.LogonId
                $oturum = @(Get-CimInstance -ClassName Win32_LogonSession -Filter ("LogonId='{0}'" -f $oturumNo) -ErrorAction Stop)
                if (($oturum.Count -gt 0) -and ([int]$oturum[0].LogonType -eq 2)) { $oturumKaydi = $true; break }
            }
        } catch { }
        ConvertTo-Json -InputObject ([ordered]@{ kullanici = $kullanici; oturumKaydi = $oturumKaydi }) -Compress
    }
    while ($acilisSaati.Elapsed.TotalSeconds -lt 600) {
        $ybTurBasi = $acilisSaati.Elapsed.TotalSeconds
        $ybVm = Get-VM -Name $script:VmAdi
        $ybDurum = $ybVm.State.ToString()
        $ybKalp = [string]$ybVm.Heartbeat
        Yaz-Satir ('yeniden başlatma {0} sn | durum={1} | heartbeat={2} | psDirectDeneme={3}' -f [int]$ybTurBasi, $ybDurum, $ybKalp, $ybDeneme)

        # Ekran görüntüsü: yaklaşık her 60 sn (yeniden-<dk>.png); sayaç kurulum.ekranKaresi içinde toplanır
        if (($ybDurum -eq 'Running') -and (($ybTurBasi - $ybSonEkranSn) -ge 60) -and ($ekranSayisi -lt 60)) {
            $ybSonEkranSn = $ybTurBasi
            $ybKareAdi = 'yeniden-{0}' -f [int][math]::Floor($ybTurBasi / 60)
            $ybKare = Ekran-Kaydet -Ad $ybKareAdi
            if ($null -ne $ybKare) { $ekranSayisi++; $ybSonKare = $ybKareAdi } else { Yaz-Satir ('Ekran kaydedilemedi: ' + $script:SonEkranHatasi) }
        }

        # PowerShell Direct yoklaması: önyükleme bitmeden (heartbeat Ok olmadan) deneme yapılmaz; 4 dk sonra heartbeat'e bakılmaksızın denenir
        if (($ybDurum -eq 'Running') -and (($ybKalp -like 'Ok*') -or ($ybTurBasi -ge 240))) {
            $ybDeneme++
            $ybSorgu = Misafirde-Kos -Hesap $script:KullaniciAdi -Betik $ybYoklamaBetigi -Arguman @($script:KullaniciAdi) -ZamanAsimiSn 25 -Deneme 1
            if ($ybSorgu.Ok) {
                $ybSonPsHata = ''
                if ($null -eq $yb['psDirectIlkMs']) {
                    # K-YW-32: Devam'da psDirectIlkMs, oturumKaydiMs ve acilisMs YAZILMAZ (kronometre açılıştan değil Devam başlangıcından sayar; null
                    # kalırlar). Bu yüzden psDirectIlkMs Devam'da dolmaz ve kimlik biçimi her başarılı yoklamada aynı değerle yeniden yazılır (kabul).
                    if (-not $Devam) {
                    $yb['psDirectIlkMs'] = [long]$acilisSaati.ElapsedMilliseconds
                    }
                    $olcum['psDirect']['kimlikBicimi'] = [string]$ybSorgu.Kimlik
                    Yaz-Satir ('PowerShell Direct Türkçe adlı hesapla çalıştı (kimlik biçimi: {0}).' -f $ybSorgu.Kimlik)
                }
                # Yanıtın çözümlenmesi ana makinede HİÇBİR koşulda atmaz (aksi hâlde dış catch koşuyu Start-VM'den sonra bitirirdi):
                # çözülemezse bu turda UserName boş ve oturum kaydı yok sayılır, döngü sürer.
                $ybDeger = ''
                $ybOturumKaydi = $false
                try {
                    $ybMetin = @(@($ybSorgu.Veri) | Where-Object { ($_ -is [string]) -and $_.TrimStart().StartsWith('{') }) | Select-Object -Last 1
                    if ($null -ne $ybMetin) {
                        $ybYanit = ([string]$ybMetin) | ConvertFrom-Json
                        $ybDeger = [string]$ybYanit.kullanici
                        $ybOturumKaydi = [bool]$ybYanit.oturumKaydi
                    }
                } catch {
                    $ybDeger = ''
                    $ybOturumKaydi = $false
                }
                $ybSonKullanici = $ybDeger
                $ybSonOturumKaydi = $ybOturumKaydi
                if (-not $Devam) {
                if ($ybOturumKaydi -and ($null -eq $yb['oturumKaydiMs'])) { $yb['oturumKaydiMs'] = [long]$acilisSaati.ElapsedMilliseconds }
                }
                if ($ybDeger -like ('*\' + $script:KullaniciAdi)) {
                    if (-not $Devam) {
                    $yb['acilisMs'] = [long]$acilisSaati.ElapsedMilliseconds
                    }
                    if ($Devam) {
                        # K-YW-32: açılış süresi ölçülemez; yerine kullanıcının görüldüğü andaki sanal makine Uptime değeri (son açılıştan bu yana) yazılır.
                        $yb['devamGozlemUptimeMs'] = [long](Get-VM -Name $script:VmAdi).Uptime.TotalMilliseconds
                    }
                    $yb['etkilesimliKullanici'] = $ybDeger
                    $ybGoruldu = $true
                    Yaz-Satir ('Etkileşimli oturum görüldü: ' + $ybDeger)
                    break
                }
            } else {
                if ($ybSorgu.Hata -ne $ybSonPsHata) {
                    $ybSonPsHata = [string]$ybSorgu.Hata
                    Yaz-Satir ('PowerShell Direct henüz hazır değil: ' + $ybSonPsHata)
                }
            }
        }

        $ybGecen = $acilisSaati.Elapsed.TotalSeconds - $ybTurBasi
        $ybBekle = 20 - $ybGecen
        if ($ybBekle -lt 5) { $ybBekle = 5 }
        Start-Sleep -Milliseconds ([int]($ybBekle * 1000))
    }

    if (-not $ybGoruldu) {
        # Tanı (salt okuma): son UserName değeri, oturum 1'deki süreç adları (ilk oturumda bir sayfa beklenip beklenmediğini gösterir) ve son kare.
        # Kararı Fable verir; misafire tuş gönderilmez.
        if ((Get-VM -Name $script:VmAdi).State.ToString() -eq 'Running') {
            $ybKareAdi = 'yeniden-son'
            $ybKare = Ekran-Kaydet -Ad $ybKareAdi
            if ($null -ne $ybKare) { $ekranSayisi++; $ybSonKare = $ybKareAdi }
        }
        $ybTani = New-Object System.Collections.Generic.List[string]
        $ybTaniKullanici = $ybSonKullanici
        if ([string]::IsNullOrEmpty($ybTaniKullanici)) { $ybTaniKullanici = '(bos)' }
        [void]$ybTani.Add('son UserName=' + $ybTaniKullanici)
        [void]$ybTani.Add('etkilesimli oturum kaydi (LogonType 2) son yoklamada=' + $(if ($ybSonOturumKaydi) { 'var' } else { 'yok' }))
        if (-not [string]::IsNullOrEmpty($ybSonPsHata)) { [void]$ybTani.Add('son PowerShell Direct hatasi=' + $ybSonPsHata) }
        if (-not [string]::IsNullOrEmpty($ybSonKare)) { [void]$ybTani.Add('son kare=' + $ybSonKare + '.png') }
        $ybSurecBetigi = { Get-Process | Where-Object { $_.SessionId -eq 1 } | Select-Object -ExpandProperty ProcessName | Sort-Object -Unique }
        foreach ($ybTaniHesabi in @($script:KullaniciAdi, $script:GeciciHesapAdi)) {
            $ybSurec = Misafirde-Kos -Hesap $ybTaniHesabi -Betik $ybSurecBetigi -ZamanAsimiSn 30 -Deneme 1
            if ($ybSurec.Ok) {
                [void]$ybTani.Add(('oturum 1 surecleri ({0}): {1}' -f $ybTaniHesabi, ((@($ybSurec.Veri) | ForEach-Object { [string]$_ }) -join ',')))
                break
            }
            [void]$ybTani.Add(('PowerShell Direct tani cagrisi basarisiz ({0}): {1}' -f $ybTaniHesabi, $ybSurec.Hata))
        }
        $notlar.Add((Gizli-Temizle ('Yeniden baslatma: 10 dk icinde ' + $script:KullaniciAdi + ' etkilesimli oturumu gorulmedi. Tani: ' + ($ybTani -join ' | '))))
        $olcum['kurulum']['ekranKaresi'] = [int]$ekranSayisi
        $asamalar['yenidenBaslatmaMs'] = [long]$ybSaati.ElapsedMilliseconds
        if ($Devam) { $asamalar['yenidenBaslatmaMs'] = [long]$yb['kapanisMs'] }
        Bitir-Hata 'yeniden-baslatma' 'oturum-acilmadi'
    }
    # Yeni hesabın ilk oturum hazırlığı (profil, "Merhaba" ekranı) bitsin diye kullanıcı görüldükten sonra 30 sn beklenir.
    Yaz-Satir 'İlk oturum hazırlığı için 30 sn bekleniyor.'
    Start-Sleep -Seconds 30
    $olcum['kurulum']['ekranKaresi'] = [int]$ekranSayisi
    $asamalar['yenidenBaslatmaMs'] = [long]$ybSaati.ElapsedMilliseconds
    if ($Devam) { $asamalar['yenidenBaslatmaMs'] = [long]$yb['kapanisMs'] }
    Olcumu-Kaydet

    # =================================================================================
    # 7) Geçici hesabın ve profilinin silinmesi (PowerShell Direct, Türkçe adlı hesapla)
    # =================================================================================
    $saat = [System.Diagnostics.Stopwatch]::StartNew()
    # Yinelenebilir: hesap daha önce silinmişse yalnız profil kaydına bakar. Tek bir JSON dizgisi döndürür.
    # K-YW-30: profil klasörü ayrıca silinmeye ÇALIŞILMAZ; profil YALNIZ Win32_UserProfile kaydının silinmesiyle gider. Ad desene uymuyorsa
    # (boş dize dahil) blok hiçbir şeye dokunmadan 'gecersiz-ad' fırlatır ve ana makine "gecici-hesap" aşamasında durur.
    $silmeBetigi = {
        param([string]$Ad)
        $ErrorActionPreference = 'Stop'
        if ($Ad -cnotmatch '^[A-Za-z0-9][A-Za-z0-9._-]{2,19}$') { throw 'gecersiz-ad' }
        $sonuc = [ordered]@{ silindi = $false; profilSilindi = $false; profilYolu = ''; hata = '' }
        try {
            # Hesabın SID'i silmeden ÖNCE alınır: profil kaydı SID ile bulunur ve hesap silinse de kaydı kalır.
            $hesap = @(Get-LocalUser -Name $Ad -ErrorAction SilentlyContinue)
            $sid = ''
            if ($hesap.Count -gt 0) {
                $sid = [string]$hesap[0].SID.Value
                Remove-LocalUser -Name $Ad
            }
            $sonuc['silindi'] = (@(Get-LocalUser -Name $Ad -ErrorAction SilentlyContinue).Count -eq 0)
            $profiller = @()
            if ($sid -ne '') { $profiller = @(Get-CimInstance -ClassName Win32_UserProfile -Filter ("SID='{0}'" -f $sid)) }
            if ($profiller.Count -eq 0) { $profiller = @(Get-CimInstance -ClassName Win32_UserProfile | Where-Object { ([string]$_.LocalPath) -like ('*\' + $Ad) }) }
            $yol = 'C:\Users\' + $Ad
            if ($profiller.Count -gt 0) { $yol = [string]$profiller[0].LocalPath }
            $sonuc['profilYolu'] = $yol
            # Profil "kullanımda" hatası verebilir: en çok 3 deneme, 10 sn arayla.
            for ($deneme = 1; ($deneme -le 3) -and ($profiller.Count -gt 0); $deneme++) {
                try {
                    $profiller | Remove-CimInstance
                    break
                } catch {
                    if ($deneme -ge 3) { throw }
                    Start-Sleep -Seconds 10
                    $profiller = @(Get-CimInstance -ClassName Win32_UserProfile | Where-Object { ([string]$_.LocalPath) -eq $yol })
                }
            }
            # Kayıt silinse de klasör kalmışsa (kilitli dosya vb.) bayrak false kalır; ana makine not düşer ve koşu sürer.
            $sonuc['profilSilindi'] = (-not (Test-Path -LiteralPath $yol))
        } catch {
            $sonuc['hata'] = (([string]$_.Exception.Message) -replace '\s+', ' ').Trim()
        }
        ConvertTo-Json -InputObject $sonuc -Compress
    }
    $gh = $olcum['geciciHesap']
    Yaz-Satir ('Geçici hesap ve profili siliniyor (Türkçe adlı hesabın PowerShell Direct oturumuyla): {0}' -f $script:GeciciHesapAdi)
    $silme = Misafirde-Kos -Hesap $script:KullaniciAdi -Betik $silmeBetigi -Arguman @($script:GeciciHesapAdi) -ZamanAsimiSn 180 -Deneme 2 -BeklemeSn 15
    $silmeJson = $null
    if ($silme.Ok) {
        $silmeMetni = @(@($silme.Veri) | Where-Object { ($_ -is [string]) -and $_.TrimStart().StartsWith('{') }) | Select-Object -Last 1
        if ($null -ne $silmeMetni) { $silmeJson = ($silmeMetni | ConvertFrom-Json) }
    }
    if ($null -eq $silmeJson) {
        $silmeNedeni = Gizli-Temizle ([string]$silme.Hata)
        if ([string]::IsNullOrEmpty($silmeNedeni)) { $silmeNedeni = 'silme-betigi-json-dondurmedi' }
        $gh['hata'] = $silmeNedeni
        $asamalar['temizlikMs'] = [long]$saat.ElapsedMilliseconds
        Bitir-Hata 'gecici-hesap' $silmeNedeni
    }
    $gh['silindi'] = [bool]$silmeJson.silindi
    $gh['profilSilindi'] = [bool]$silmeJson.profilSilindi
    $gh['hata'] = Gizli-Temizle ([string]$silmeJson.hata)
    $asamalar['temizlikMs'] = [long]$saat.ElapsedMilliseconds
    if (-not $gh['silindi']) { Bitir-Hata 'gecici-hesap' ('hesap-silinemedi ' + $gh['hata']) }
    if (-not $gh['profilSilindi']) { $notlar.Add((Gizli-Temizle ('Gecici hesabin profil klasoru silinemedi: ' + [string]$silmeJson.profilYolu + ' ' + $gh['hata']))) }
    Yaz-Satir ('Geçici hesap silindi (hesap={0} profil={1}).' -f $gh['silindi'], $gh['profilSilindi'])
    Olcumu-Kaydet

    # =================================================================================
    # 8) Misafir taban ölçümü (PowerShell Direct, YALNIZ Türkçe adlı hesapla; geçici hesaba düşülmez)
    # =================================================================================
    $saat = [System.Diagnostics.Stopwatch]::StartNew()
    $tabanDosyasi = Join-Path $PSScriptRoot 'misafir-taban.ps1'
    $taban = Misafirde-Kos -Hesap $script:KullaniciAdi -Dosya $tabanDosyasi -ZamanAsimiSn 240 -Deneme 3 -BeklemeSn 30
    if ($taban.Ok) {
        $jsonMetni = @($taban.Veri | Where-Object { ($_ -is [string]) -and $_.TrimStart().StartsWith('{') }) | Select-Object -Last 1
        if ($null -eq $jsonMetni) {
            $notlar.Add('misafir-taban.ps1 JSON dondurmedi.')
        } else {
            $olcum['misafir'] = ($jsonMetni | ConvertFrom-Json)
            $olcum['bayraklar']['psdirect'] = $true
            $olcum['psDirect']['ok'] = $true
            $olcum['psDirect']['denemeSayisi'] = [int]($psDenemeSayisi + $taban.Deneme)
            Yaz-Satir 'Misafir taban ölçümü alındı.'
        }
    } else {
        $notlar.Add('Misafir taban olcumu alinamadi: ' + $taban.Hata)
        Yaz-Satir ('Misafir taban ölçümü alınamadı: ' + $taban.Hata)
    }
    $asamalar['tabanMs'] = [long]$saat.ElapsedMilliseconds
    Olcumu-Kaydet

    # Son ekran görüntüsü (masaüstü); kurulum.ekranKaresi kurulum, yeniden başlatma ve bitiş karelerinin toplamıdır
    if (($ekranSayisi -lt 60) -and ((Get-VM -Name $script:VmAdi).State.ToString() -eq 'Running')) {
        $kare = Ekran-Kaydet -Ad 'kurulum-bitis'
        if ($null -ne $kare) { $ekranSayisi++; $olcum['kurulum']['ekranKaresi'] = [int]$ekranSayisi }
    }

    # =================================================================================
    # 9) Düzgün kapanış, autounattend DVD'sini çıkar, ilk önyükleme aygıtı sabit disk, "temiz" kontrol noktası
    # =================================================================================
    $kapanisSaati = [System.Diagnostics.Stopwatch]::StartNew()
    Yaz-Satir 'Sanal makine düzgün kapatılıyor (Stop-VM, en çok 5 dk).'
    $kapatmaIsi = Stop-VM -Name $script:VmAdi -Force -AsJob
    $kapandi = Bekle-Durum -Durum 'Off' -ZamanAsimiSn 300
    Remove-Job -Job $kapatmaIsi -Force -ErrorAction SilentlyContinue
    if (-not $kapandi) {
        $notlar.Add('Duzgun kapanis 5 dk icinde bitmedi; Stop-VM -TurnOff uygulandi.')
        Stop-VM -Name $script:VmAdi -TurnOff -Force
        if (-not (Bekle-Durum -Durum 'Off' -ZamanAsimiSn 60)) { Bitir-Hata 'kapanis' 'vm-kapanmadi' }
    }
    $olcum['kapanis']['duzgun'] = [bool]$kapandi
    $olcum['kapanis']['sureMs'] = [long]$kapanisSaati.ElapsedMilliseconds
    $asamalar['kapanisMs'] = [long]$kapanisSaati.ElapsedMilliseconds
    if ($uykuEngeli) { try { [void][IlkAdimGuc]::SetThreadExecutionState([uint32]2147483648) } catch { } }

    # Gen 2'de çalışırken DVD/ürün yazılımı değişimi güvenilir değildir; bu yüzden makine KAPALIYKEN yapılır.
    foreach ($yanit in @(Get-VMDvdDrive -VMName $script:VmAdi | Where-Object { ([string]$_.Path) -like '*autounattend*' })) { Remove-VMDvdDrive -VMDvdDrive $yanit }
    $sabitDisk = @(Get-VMHardDiskDrive -VMName $script:VmAdi)[0]
    Set-VMFirmware -VMName $script:VmAdi -FirstBootDevice $sabitDisk

    $noktaSaati = [System.Diagnostics.Stopwatch]::StartNew()
    Checkpoint-VM -Name $script:VmAdi -SnapshotName 'temiz'
    $olcum['kontrolNoktasi']['olusturmaMs'] = [long]$noktaSaati.ElapsedMilliseconds
    $sonDurum = (Get-VM -Name $script:VmAdi).State.ToString()
    $olcum['kontrolNoktasi']['vmDurumu'] = $sonDurum
    $noktalar = @(Get-VMSnapshot -VMName $script:VmAdi -Name 'temiz' -ErrorAction SilentlyContinue)
    $olcum['bayraklar']['temiz'] = (($noktalar.Count -eq 1) -and ($sonDurum -eq 'Off'))
    $asamalar['kontrolNoktasiMs'] = [long]$noktaSaati.ElapsedMilliseconds
    Vm-Bilgisi-Doldur

    # =================================================================================
    # 10) Sonuç
    # =================================================================================
    if ($Devam) { $asamalar['devamMs'] = [long]$genelSaat.ElapsedMilliseconds }
    Olcumu-Kaydet
    $b = $olcum['bayraklar']
    $kurulumB = [int][bool]$b['kurulum']
    $psB = [int][bool]$b['psdirect']
    $temizB = [int][bool]$b['temiz']
    Write-Output ('VM_OK kurulum={0} psdirect={1} temiz={2} sureMs={3}' -f $kurulumB, $psB, $temizB, [long]$olcum['sureMs'])
    if (($kurulumB -eq 1) -and ($psB -eq 1) -and ($temizB -eq 1)) { exit 0 }
    exit 1
} catch {
    # K-YW-32: -Devam'da kayıtlı ölçüm yüklenmeden düşen beklenmeyen hata ölçüm dosyasını YAZMAZ (varsayılan KayitYaz taze iskeletle ezerdi).
    if ($Devam -and (-not $devamYuklendi)) { Bitir-Hata 'beklenmeyen' (Hata-Metni $_) $false }
    Bitir-Hata 'beklenmeyen' (Hata-Metni $_)
}
