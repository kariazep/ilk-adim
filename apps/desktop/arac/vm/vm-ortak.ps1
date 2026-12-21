# vm-ortak.ps1 - IlkAdimDeneme sanal makinesi araçlarının ortak sabitleri ve yardımcıları (D5a-A; Y6-8 kartı P2'de denemeden
# taşındı: çalışma dizini apps/desktop/.bin/vm (G10), ölçüm dosyası ve klavye yardımcıları kaldırıldı (G7, G9)).
# Dot-source edilir: . (Join-Path $PSScriptRoot 'vm-ortak.ps1'). Tek başına koşturulmaz, hiçbir şey yapmaz.
# Windows PowerShell 5.1. Dosya UTF-8 BOM'ludur: BOM'suz dosyayı 5.1 ANSI okur ve Türkçe karakterler bozulur.
# Hata kuralı: araçlar hatada stdout'a "VM_HATA <aşama> <kısa mesaj>" yazar ve 1 ile çıkar. Parola hiçbir çıktıya yazılmaz.
Set-StrictMode -Version 2
$ErrorActionPreference = 'Stop'
[System.Threading.Thread]::CurrentThread.CurrentCulture = [System.Globalization.CultureInfo]::InvariantCulture
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

# ---- Sabitler ----
$script:VmAdi = 'IlkAdimDeneme'
$script:BilgisayarAdi = 'ILKADIM-DENEME'
# Kalıcı yönetici hesabı: "temiz" kontrol noktasında TEK hesap budur (profil C:\Users\Çağlar Şimşek); otomatik oturum açma bu
# hesaba ayarlıdır. Sanal makine kurulumu bu klasöre taşınmadı (G9); Türkçe adın neden yanıt dosyasına yazılmadığı: K-YW-29.
$script:KullaniciAdi = 'Çağlar Şimşek'
# K-8 (G11): yönetici OLMAYAN, Türkçe adlı hesap. vm-kabul.ps1 temiz kontrol noktasından açar (misafir-senaryo.ps1 hesap-ac) ve otomatik
# oturumu ona çevirir; parolası sanal makine hesabınınkiyle aynıdır (.parola-vm), yeni sır üretilmez. Temiz noktaya dönüş hesabı siler.
$script:StandartHesapAdi = 'Gülşen Öztürk'
$script:GuestServisId = '6C09BB55-D683-4DA0-8931-C9BF705F6480'

# ---- Yollar (yalnız burada, dosyanın en üst düzeyinde hesaplanır) ----
$script:VmAracDizini = $PSScriptRoot
$script:MasaustuKoku = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..'))
$script:CalismaDizini = Join-Path $script:MasaustuKoku '.bin\vm'
$script:EkranDizini = Join-Path $script:CalismaDizini 'ekran'
$script:ParolaDosyasi = Join-Path $script:CalismaDizini '.parola-vm'

# ---- Oturum durumu ----
$script:KimlikTercihleri = @{}
$script:SonEkranHatasi = ''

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
    # Sanal makine hesabının parolası: .bin/vm/.parola-vm dosyasını lider yerleştirir (G10). Dosya yoksa ya da kısaysa ÜRETMEZ
    # (yeni parola misafirdeki hesabı açmaz), hata fırlatır. Değer hiçbir çıktıya yazılmaz.
    $mevcut = Parola-Oku
    if ($mevcut.Length -ge 20) { return $mevcut }
    throw 'parola-dosyasi-yok'
}

function Sanal-Sistem-Al {
    # VM'nin Msvm_ComputerSystem örneği (yoksa $null).
    $kume = @(Get-CimInstance -Namespace 'root\virtualization\v2' -ClassName Msvm_ComputerSystem -Filter ("ElementName='{0}'" -f $script:VmAdi))
    if ($kume.Count -eq 0) { return $null }
    return $kume[0]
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
    # VM ekranının küçük resmini <Dizin>/<Ad>.png olarak yazar (varsayılan .bin/vm/ekran); yolu döndürür, başaramazsa $null
    # (neden SonEkranHatasi). VM kapalıyken çağrılmaz. Görüntü RGB565'tir: System.Drawing Bitmap (Format16bppRgb565) + LockBits
    # ile PNG'ye çevrilir.
    param([string]$Ad, [string]$Dizin = $script:EkranDizini)
    $script:SonEkranHatasi = ''
    try {
        Add-Type -AssemblyName System.Drawing
        New-Item -ItemType Directory -Force -Path $Dizin | Out-Null
        $yol = Join-Path $Dizin ($Ad + '.png')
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
    # tuttuğunu söyler.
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
