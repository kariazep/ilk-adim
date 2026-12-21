# vm-durum.ps1 - IlkAdimDeneme sanal makinesinin durumunu yazar (salt okuma; hiçbir şeyi değiştirmez) (D5a-A).
# Kullanım: powershell -NoProfile -ExecutionPolicy Bypass -File arac/vm/vm-durum.ps1
# Son satır: VM_DURUM ad=IlkAdimDeneme durum=<State> kontrolNoktalari=<virgüllü adlar|yok> bellekMB=<n> dvd=<n> ipv4=<adres|yok> uptimeSn=<n>
# kontrolNoktalari'ndan sonra başka alan gelir (ölçüt, alanın sonunda boşluk bekler). VM yoksa durum=yok yazılır ve çıkış yine 0'dır.
Set-StrictMode -Version 2
$ErrorActionPreference = 'Stop'
[System.Threading.Thread]::CurrentThread.CurrentCulture = [System.Globalization.CultureInfo]::InvariantCulture
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
. (Join-Path $PSScriptRoot 'vm-ortak.ps1')

try {
    $vm = @(Get-VM -Name $script:VmAdi -ErrorAction SilentlyContinue)
    if ($vm.Count -eq 0) {
        Write-Output ('VM_DURUM ad={0} durum=yok kontrolNoktalari=yok bellekMB=0 dvd=0 ipv4=yok uptimeSn=0' -f $script:VmAdi)
        exit 0
    }
    $makine = $vm[0]
    $noktalar = @(Get-VMSnapshot -VMName $script:VmAdi -ErrorAction SilentlyContinue)
    $noktaAdlari = 'yok'
    if ($noktalar.Count -gt 0) { $noktaAdlari = (($noktalar | ForEach-Object { $_.Name }) -join ',') }
    $dvdler = @(Get-VMDvdDrive -VMName $script:VmAdi)
    foreach ($dvd in $dvdler) {
        $yol = [string]$dvd.Path
        if ([string]::IsNullOrEmpty($yol)) { $yol = '(boş)' }
        Write-Output ('DVD konum={0}:{1} yol={2}' -f $dvd.ControllerNumber, $dvd.ControllerLocation, $yol)
    }
    $ipv4 = Ilk-Ipv4
    if ([string]::IsNullOrEmpty($ipv4)) { $ipv4 = 'yok' }
    $bellekMB = [long][math]::Round($makine.MemoryStartup / 1MB)
    $calismaSn = [long][math]::Floor($makine.Uptime.TotalSeconds)
    Write-Output ('VM_DURUM ad={0} durum={1} kontrolNoktalari={2} bellekMB={3} dvd={4} ipv4={5} uptimeSn={6}' -f $script:VmAdi, $makine.State.ToString(), $noktaAdlari, $bellekMB, $dvdler.Count, $ipv4, $calismaSn)
    exit 0
} catch {
    Write-Output ('VM_HATA durum ' + (Hata-Metni $_))
    exit 1
}
