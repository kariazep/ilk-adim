# vm-ortak.ps1 - IlkAdimDeneme sanal makinesi araçlarının ortak sabitleri ve yardımcıları (D5a-A).
# Dot-source edilir: . (Join-Path $PSScriptRoot 'vm-ortak.ps1'). Tek başına koşturulmaz, hiçbir şey yapmaz.
# Windows PowerShell 5.1. Dosya UTF-8 BOM'ludur: BOM'suz dosyayı 5.1 ANSI okur ve Türkçe karakterler bozulur.
# Hata kuralı: araçlar hatada stdout'a "VM_HATA <aşama> <kısa mesaj>" yazar ve 1 ile çıkar. Parola hiçbir çıktıya yazılmaz.
Set-StrictMode -Version 2
$ErrorActionPreference = 'Stop'
[System.Threading.Thread]::CurrentThread.CurrentCulture = [System.Globalization.CultureInfo]::InvariantCulture
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

# ---- Sabitler ----
$script:VmAdi = 'IlkAdimDeneme'
# Sanal makinenin klasörü. Disk notu (ölçüldü 2026-11-10): standart "temiz" kontrol noktası (14:58:14) sanal makineyi bu klasördeki
# IlkAdimDeneme_F02940FA-BCF8-4720-A774-E1EA0C1CB3F5.avhdx farklılaştırma diskine bağladı; (Get-VMHardDiskDrive).Path ve
# BootOrder[0].Device.Path bu .avhdx yolunu döndürdü, Get-VHD ile okunan ParentPath temel IlkAdimDeneme.vhdx dosyasıydı (Dynamic,
# 24 901 582 848 bayt). vm-geri-al.ps1 ile Restore-VMSnapshot temiz (15:00:40) yeni GUID'li
# IlkAdimDeneme_F6D64FD8-7938-402D-822E-C6C623B39B68.avhdx açtı ve öncekini kaldırdı; üst disk (temel VHDX) ve ParentPath değişmedi.
# K-YW-31: vm-kur.ps1 -Yeniden YALNIZ bu temel IlkAdimDeneme.vhdx dosyasını siler ve aynı yolda boş 64 GB dinamik disk yaratıp bağlar;
# herhangi bir kontrol noktası ya da klasörün üst düzeyinde başka bir .vhdx/.avhdx dosyası varsa hiçbir şey silinmez ("VM_HATA onkosul ...").
$script:VmKok = 'E:\SanalMakineler\IlkAdimDeneme'
$script:IsoYolu = 'E:\SanalMakineler\iso\Windows11_Client_x64_tr-tr_26300_9457.iso'
$script:GoruntuIndeksi = 4
$script:BellekBayt = [long]8GB
$script:IslemciSayisi = 4
$script:DiskBayt = [uint64]64GB
$script:AnahtarAdi = 'Default Switch'
$script:BilgisayarAdi = 'ILKADIM-DENEME'
# Kalıcı yönetici hesabı: "temiz" kontrol noktasında TEK hesap budur (profil C:\Users\Çağlar Şimşek). Yanıt dosyasına YAZILMAZ (aşağıya bak);
# kurulumdan sonra PowerShell Direct ile açılır, otomatik oturum açma ona çevrilir ve yeniden başlatmadan sonra etkileşimli oturum ona açılır.
$script:KullaniciAdi = 'Çağlar Şimşek'
# Windows Setup (WinPE) yanıt dosyasındaki ASCII dışı karakterleri "?" ile bozar. Ölçüldü (D5a-A, ilk gerçek koşu): kullanıcı adı
# "Çağlar Şimşek" yanıt dosyasının Setup'ın kaydettiği kopyasında "?a?lar ?im?ek" oldu (kopya 16 bayt kısaldı), oobeSystem aşamasında
# UserAccounts 0x8007089a (ERROR_BAD_USERNAME) verdi ve kurulum "Windows yüklemeyi tamamlayamadı" ile durdu. Bu yüzden yanıt
# dosyasında YALNIZ ASCII bulunur (K-YW-29): kurulum bu geçici yönetici hesabıyla biter; Türkçe adlı hesap kurulumdan SONRA PowerShell
# Direct ile açılır. Sanal makine yeniden başlatılıp Türkçe adlı hesabın etkileşimli oturumu görüldükten sonra bu geçici hesap ve profili
# SİLİNİR: "temiz" kontrol noktasında geçici hesap YOKTUR. K-YW-30: ikinci gerçek koşuda yanıt dosyasının specialize aşamasına iki ilke daha
# yazılır (DisablePrivacyExperience, LocalAccountTokenFilterPolicy; gerekçe autounattend.sablon.xml başında); geçici hesap adı bu desene uyar
# (silme betiği adı ^[A-Za-z0-9][A-Za-z0-9._-]{2,19}$ ile denetler).
$script:GeciciHesapAdi = 'ilkadim-kurulum'
$script:SaatDilimi = 'Turkey Standard Time'
$script:GuestServisId = '6C09BB55-D683-4DA0-8931-C9BF705F6480'
$script:HyperVGrupSid = 'S-1-5-32-578'
$script:OobeIsaretDosyasi = 'C:\Users\Public\ilkadim-oobe-bitti.txt'

# ---- Yollar (yalnız burada, dosyanın en üst düzeyinde hesaplanır) ----
$script:VmAracDizini = $PSScriptRoot
$script:DenemeKoku = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..'))
$script:OlcumDosyasi = Join-Path $script:DenemeKoku 'olcum\d5-vm.json'
$script:CalismaDizini = Join-Path $script:DenemeKoku 'veri\vm'
$script:EkranDizini = Join-Path $script:CalismaDizini 'ekran'
$script:ParolaDosyasi = Join-Path $script:CalismaDizini '.parola-vm'

# ---- Oturum durumu ----
$script:KlavyeNesnesi = $null
$script:KimlikTercihleri = @{}
$script:SonEkranHatasi = ''
$script:SonTusHatasi = ''

function Yaz-Satir {
    param([string]$Mesaj)
    Write-Host ('[{0}] {1}' -f (Get-Date).ToString('HH:mm:ss'), $Mesaj)
}

function Parola-Oku {
    # Var olan parolayı döndürür, yoksa boş dize. Üretmez.
    if (Test-Path -LiteralPath $script:ParolaDosyasi -PathType Leaf) {
        return ([System.IO.File]::ReadAllText($script:ParolaDosyasi)).Trim()
    }
    return ''
}

function Hata-Metni {
    # Hata kaydını tek satırlık, parolası maskelenmiş, kısa bir metne çevirir.
    param($Kayit)
    $metin = ''
    if ($null -ne $Kayit) {
        if ($Kayit -is [System.Management.Automation.ErrorRecord]) { $metin = [string]$Kayit.Exception.Message }
        else { $metin = [string]$Kayit }
    }
    $metin = ($metin -replace '\s+', ' ').Trim()
    try {
        $parola = Parola-Oku
        if ($parola.Length -ge 8) { $metin = $metin.Replace($parola, '***') }
    } catch { }
    if ($metin.Length -gt 240) { $metin = $metin.Substring(0, 240) }
    return $metin
}

function Parola-Al {
    # veri/vm/.parola-vm yoksa 24 karakterlik rastgele parola üretir ve YALNIZ dosyaya yazar.
    # Karakter kümesi yalnız [A-Za-z0-9]: XML'de ve PowerShell'de kaçış gerektirmez. Değer hiçbir çıktıya yazılmaz.
    $mevcut = Parola-Oku
    if ($mevcut.Length -ge 20) { return $mevcut }
    New-Item -ItemType Directory -Force -Path $script:CalismaDizini | Out-Null
    $karakterler = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
    $uretec = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    try {
        $tampon = New-Object byte[] 1
        do {
            $olusturucu = New-Object System.Text.StringBuilder
            while ($olusturucu.Length -lt 24) {
                $uretec.GetBytes($tampon)
                # 248 = 62 * 4: sapmasız örnekleme
                if ($tampon[0] -lt 248) { [void]$olusturucu.Append($karakterler[$tampon[0] % 62]) }
            }
            $aday = $olusturucu.ToString()
        } until (($aday -cmatch '[A-Z]') -and ($aday -cmatch '[a-z]') -and ($aday -match '[0-9]'))
    } finally {
        $uretec.Dispose()
    }
    [System.IO.File]::WriteAllText($script:ParolaDosyasi, $aday, (New-Object System.Text.UTF8Encoding($false)))
    return $aday
}

function Yaz-Olcum {
    # Ölçüm nesnesini olcum/d5-vm.json dosyasına BOM'suz UTF-8 yazar. Derin birleştirme yok: tek koşu, tek dosya.
    # ConvertTo-Json varsayılan derinliği 2'dir ve daha derin nesneleri dizgiye çevirir; bu yüzden -Depth 10.
    param($Nesne)
    $klasor = Split-Path -Parent $script:OlcumDosyasi
    New-Item -ItemType Directory -Force -Path $klasor | Out-Null
    $json = ConvertTo-Json -InputObject $Nesne -Depth 10
    [System.IO.File]::WriteAllText($script:OlcumDosyasi, ($json + "`n"), (New-Object System.Text.UTF8Encoding($false)))
}

function Sanal-Sistem-Al {
    # VM'nin Msvm_ComputerSystem örneği (yoksa $null).
    $kume = @(Get-CimInstance -Namespace 'root\virtualization\v2' -ClassName Msvm_ComputerSystem -Filter ("ElementName='{0}'" -f $script:VmAdi))
    if ($kume.Count -eq 0) { return $null }
    return $kume[0]
}

function Tus-Bas {
    # VM konsoluna tuş basar (varsayılan 13 = Enter) ve başarıyı döndürür. Msvm_Keyboard.TypeKey; olmazsa tarama kodu.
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

function Kucuk-Resim-Al {
    # Msvm_VirtualSystemManagementService.GetVirtualSystemThumbnailImage: RGB565 bayt dizisi döndürür.
    # Önce CIM, olmazsa WMI yöntemi denenir; ikisi de düşerse hata fırlatır.
    param([int]$En, [int]$Boy)
    $hatalar = New-Object System.Collections.Generic.List[string]
    try {
        $sistem = Sanal-Sistem-Al
        if ($null -eq $sistem) { throw 'sanal-sistem-yok' }
        $ayar = @(Get-CimAssociatedInstance -InputObject $sistem -Association Msvm_SettingsDefineState -ResultClassName Msvm_VirtualSystemSettingData)
        if ($ayar.Count -eq 0) { throw 'ayar-verisi-yok' }
        $yonetim = @(Get-CimInstance -Namespace 'root\virtualization\v2' -ClassName Msvm_VirtualSystemManagementService)[0]
        $sonuc = Invoke-CimMethod -InputObject $yonetim -MethodName GetVirtualSystemThumbnailImage -Arguments @{ TargetSystem = $ayar[0]; WidthPixels = [uint16]$En; HeightPixels = [uint16]$Boy }
        $alan = $sonuc.PSObject.Properties['ImageData']
        if (($null -ne $alan) -and ($null -ne $alan.Value)) { return ,([byte[]]$alan.Value) }
        throw ('goruntu-yok donus={0}' -f $sonuc.ReturnValue)
    } catch {
        [void]$hatalar.Add('cim: ' + (Hata-Metni $_))
    }
    try {
        $yonetim = Get-WmiObject -Namespace 'root\virtualization\v2' -Class Msvm_VirtualSystemManagementService
        $sistem = Get-WmiObject -Namespace 'root\virtualization\v2' -Class Msvm_ComputerSystem -Filter ("ElementName='{0}'" -f $script:VmAdi)
        $ayar = @($sistem.GetRelated('Msvm_VirtualSystemSettingData', 'Msvm_SettingsDefineState', $null, $null, 'SettingData', 'ManagedElement', $false, $null))[0]
        $sonuc = $yonetim.GetVirtualSystemThumbnailImage($ayar, $En, $Boy)
        if ($null -ne $sonuc.ImageData) { return ,([byte[]]$sonuc.ImageData) }
        throw 'goruntu-yok'
    } catch {
        [void]$hatalar.Add('wmi: ' + (Hata-Metni $_))
    }
    throw ($hatalar -join ' | ')
}

function Ekran-Kaydet {
    # VM ekranının küçük resmini veri/vm/ekran/<Ad>.png olarak yazar; yolu döndürür, başaramazsa $null (neden SonEkranHatasi).
    # VM kapalıyken çağrılmaz. Görüntü RGB565'tir: System.Drawing Bitmap (Format16bppRgb565) + LockBits ile PNG'ye çevrilir.
    param([string]$Ad)
    $script:SonEkranHatasi = ''
    try {
        Add-Type -AssemblyName System.Drawing
        New-Item -ItemType Directory -Force -Path $script:EkranDizini | Out-Null
        $yol = Join-Path $script:EkranDizini ($Ad + '.png')
        $en = 640
        $boy = 480
        $veri = Kucuk-Resim-Al -En $en -Boy $boy
        # Ölçüldü (D5a-A, gerçek koşu): dönen veri piksel verisinden 4 bayt uzundur ve 4 baytlık bir başlıkla başlar
        # (640x480 için 614404 bayt; son bayt çiftleri piksel verisidir). Başlık atlanır; başka bir fark hata sayılır.
        $baslikBayt = $veri.Length - ($en * $boy * 2)
        if (($baslikBayt -ne 0) -and ($baslikBayt -ne 4)) { throw ('beklenmeyen-boyut {0}' -f $veri.Length) }
        $bitmap = New-Object System.Drawing.Bitmap($en, $boy, [System.Drawing.Imaging.PixelFormat]::Format16bppRgb565)
        try {
            $dikdortgen = New-Object System.Drawing.Rectangle(0, 0, $en, $boy)
            $kilit = $bitmap.LockBits($dikdortgen, [System.Drawing.Imaging.ImageLockMode]::WriteOnly, [System.Drawing.Imaging.PixelFormat]::Format16bppRgb565)
            try {
                for ($y = 0; $y -lt $boy; $y++) {
                    $hedef = [IntPtr]($kilit.Scan0.ToInt64() + ([long]$y * $kilit.Stride))
                    [System.Runtime.InteropServices.Marshal]::Copy($veri, ($baslikBayt + $y * $en * 2), $hedef, ($en * 2))
                }
            } finally {
                $bitmap.UnlockBits($kilit)
            }
            $bitmap.Save($yol, [System.Drawing.Imaging.ImageFormat]::Png)
        } finally {
            $bitmap.Dispose()
        }
        return $yol
    } catch {
        $script:SonEkranHatasi = Hata-Metni $_
        return $null
    }
}

function Misafirde-Kos {
    # PowerShell Direct: Invoke-Command -VMName ... -AsJob + Wait-Job -Timeout. Betik (scriptblock) ya da Dosya (.ps1) verilir;
    # Arguman betiğin param() bloğuna gider. Hesap boşsa Türkçe adlı kullanıcı (KullaniciAdi) kullanılır, doluysa o hesap (ör. geçici
    # ASCII hesap). Kimlik adayları sırayla denenir: .\ad, çıplak ad, ILKADIM-DENEME\ad. Zaman aşımı bir kimlik sorunu değil,
    # bağlantı sorunudur: o turda kalan adaylar atlanır. Döner: Ok, Veri (dizi), Deneme, Hata, Kimlik. Dönen Kimlik hangi biçimin
    # tuttuğunu söyler (vm-kur.ps1 Türkçe adlı hesap için bunu psDirect.kimlikBicimi olarak ölçüm dosyasına yazar).
    param(
        [scriptblock]$Betik = $null,
        [string]$Dosya = '',
        [object[]]$Arguman = @(),
        [string]$Hesap = '',
        [int]$ZamanAsimiSn = 60,
        [int]$Deneme = 1,
        [int]$BeklemeSn = 5
    )
    if (($null -eq $Betik) -and [string]::IsNullOrEmpty($Dosya)) { throw 'Misafirde-Kos: betik ya da dosya verilmeli' }
    if ([string]::IsNullOrEmpty($Hesap)) { $Hesap = $script:KullaniciAdi }
    $parola = Parola-Al
    $adaylar = New-Object System.Collections.Generic.List[string]
    if ($script:KimlikTercihleri.ContainsKey($Hesap)) { [void]$adaylar.Add([string]$script:KimlikTercihleri[$Hesap]) }
    foreach ($aday in @(('.\' + $Hesap), $Hesap, ($script:BilgisayarAdi + '\' + $Hesap))) {
        if (-not $adaylar.Contains($aday)) { [void]$adaylar.Add($aday) }
    }
    $sonHata = ''
    for ($i = 1; $i -le $Deneme; $i++) {
        foreach ($aday in $adaylar) {
            $is = $null
            $zamanAsimi = $false
            try {
                $kimlik = New-Object System.Management.Automation.PSCredential($aday, (ConvertTo-SecureString -String $parola -AsPlainText -Force))
                if ([string]::IsNullOrEmpty($Dosya)) {
                    $is = Invoke-Command -VMName $script:VmAdi -Credential $kimlik -ScriptBlock $Betik -ArgumentList $Arguman -AsJob
                } else {
                    $is = Invoke-Command -VMName $script:VmAdi -Credential $kimlik -FilePath $Dosya -ArgumentList $Arguman -AsJob
                }
                $bitti = Wait-Job -Job $is -Timeout $ZamanAsimiSn
                if ($null -eq $bitti) {
                    $zamanAsimi = $true
                    throw ('zaman-asimi ({0} sn)' -f $ZamanAsimiSn)
                }
                $cikti = @(Receive-Job -Job $is -ErrorAction Stop)
                $script:KimlikTercihleri[$Hesap] = $aday
                return [pscustomobject]@{ Ok = $true; Veri = $cikti; Deneme = $i; Hata = ''; Kimlik = $aday }
            } catch {
                $sonHata = Hata-Metni $_
            } finally {
                if ($null -ne $is) {
                    Stop-Job -Job $is -ErrorAction SilentlyContinue
                    Remove-Job -Job $is -Force -ErrorAction SilentlyContinue
                }
            }
            if ($zamanAsimi) { break }
        }
        if ($i -lt $Deneme) { Start-Sleep -Seconds $BeklemeSn }
    }
    return [pscustomobject]@{ Ok = $false; Veri = @(); Deneme = $Deneme; Hata = $sonHata; Kimlik = '' }
}

function Bekle-Durum {
    # VM istenen duruma (Off, Running...) gelene dek zaman aşımlı yoklar; geldiyse $true.
    param([string]$Durum, [int]$ZamanAsimiSn = 300, [int]$AralikMs = 1000)
    $saat = [System.Diagnostics.Stopwatch]::StartNew()
    while ($saat.Elapsed.TotalSeconds -lt $ZamanAsimiSn) {
        $vm = Get-VM -Name $script:VmAdi
        if ($vm.State.ToString() -eq $Durum) { return $true }
        Start-Sleep -Milliseconds $AralikMs
    }
    return $false
}

function Ilk-Ipv4 {
    # VM'nin ağ bağdaştırıcısındaki ilk IPv4 adresi (169.254 hariç); yoksa boş dize.
    $adresler = @()
    foreach ($kart in @(Get-VMNetworkAdapter -VMName $script:VmAdi)) {
        foreach ($adres in @($kart.IPAddresses)) {
            if (($adres -match '^\d{1,3}(\.\d{1,3}){3}$') -and ($adres -notlike '169.254.*')) { $adresler += [string]$adres }
        }
    }
    if ($adresler.Count -gt 0) { return [string]$adresler[0] }
    return ''
}

function Entegrasyon-Hizmeti-Bul {
    # Tümleştirme hizmetini dilden bağımsız, kimliğin (GUID) sonekiyle seçer; ana makine Türkçe olduğundan adlar yerelleşmiş olabilir.
    param([string]$Guid)
    return @(Get-VMIntegrationService -VMName $script:VmAdi | Where-Object { $_.Id -like ('*' + $Guid) })
}

function Klavye-Nesnesi-Al {
    # Msvm_Keyboard nesnesini Tus-Bas ile aynı yoldan bulur (önce Msvm_Keyboard süzgeci, olmazsa sanal sisteme bağlı örnek) ve
    # $script:KlavyeNesnesi önbelleğine yazar; önbellek doluysa onu kullanır. Bulunursa $true döner; bulunamazsa $false döner ve neden
    # $script:SonTusHatasi içine yazılır. (D5b-1: Tus-Kombinasyonu için; Tus-Bas kendi bulma kodunu korur.)
    if ($null -ne $script:KlavyeNesnesi) { return $true }
    $sistem = Sanal-Sistem-Al
    if ($null -eq $sistem) { $script:SonTusHatasi = 'sanal-sistem-yok'; return $false }
    $klavye = @(Get-CimInstance -Namespace 'root\virtualization\v2' -ClassName Msvm_Keyboard -Filter ("SystemName='{0}'" -f $sistem.Name) -ErrorAction SilentlyContinue)
    if ($klavye.Count -eq 0) {
        $klavye = @(Get-CimAssociatedInstance -InputObject $sistem -ResultClassName Msvm_Keyboard -ErrorAction SilentlyContinue)
    }
    if ($klavye.Count -eq 0) { $script:SonTusHatasi = 'klavye-nesnesi-yok'; return $false }
    $script:KlavyeNesnesi = $klavye[0]
    return $true
}

function Tus-Kombinasyonu {
    # Bir değiştirici tuşu (Shift 16, Alt 18) basılı tutarken başka bir tuşa basar: PressKey(Degistirici) -> TypeKey(TusKodu) -> ReleaseKey(Degistirici).
    # Üç çağrının ReturnValue değeri 0 ise $true döner; değilse $false döner ve neden $script:SonTusHatasi içine yazılır. Değiştirici basıldıysa
    # ReleaseKey HER ZAMAN denenir (finally): basılı kalan bir Shift ya da Alt sonraki tuşları bozar. İstisnada klavye önbelleği sıfırlanır.
    # Sanal tuş kodları: Shift 16, Alt (VK_MENU) 18, Tab 9, Sol ok 37, E 69, Enter 13.
    param([int]$Degistirici, [int]$TusKodu)
    $klavye = $null
    $basildi = $false
    $tamam = $true
    try {
        if (-not (Klavye-Nesnesi-Al)) { return $false }
        $klavye = $script:KlavyeNesnesi
        $bas = Invoke-CimMethod -InputObject $klavye -MethodName PressKey -Arguments @{ KeyCode = [uint32]$Degistirici }
        if ([uint32]$bas.ReturnValue -ne 0) {
            $script:SonTusHatasi = ('PressKey donus={0}' -f $bas.ReturnValue)
            return $false
        }
        $basildi = $true
        $yaz = Invoke-CimMethod -InputObject $klavye -MethodName TypeKey -Arguments @{ KeyCode = [uint32]$TusKodu }
        if ([uint32]$yaz.ReturnValue -ne 0) {
            $script:SonTusHatasi = ('TypeKey donus={0}' -f $yaz.ReturnValue)
            $tamam = $false
        }
    } catch {
        $script:KlavyeNesnesi = $null
        $script:SonTusHatasi = Hata-Metni $_
        $tamam = $false
    } finally {
        if ($basildi) {
            try {
                $birak = Invoke-CimMethod -InputObject $klavye -MethodName ReleaseKey -Arguments @{ KeyCode = [uint32]$Degistirici }
                if ([uint32]$birak.ReturnValue -ne 0) {
                    $script:SonTusHatasi = ('ReleaseKey donus={0}' -f $birak.ReturnValue)
                    $tamam = $false
                }
            } catch {
                $script:KlavyeNesnesi = $null
                $script:SonTusHatasi = Hata-Metni $_
                $tamam = $false
            }
        }
    }
    return $tamam
}
