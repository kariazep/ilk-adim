// Sanal makine betiklerinin bekçisi (Y6-8 kartı P2, G7, G8, G9, G10; kabul 2): `arac/vm/*.ps1` tuş ya da fare benzetimi
// içermez; yeni betikler yalnız ASCII'dir; taşınan dört betik UTF-8 BOM ile başlar (Windows PowerShell 5.1 BOM'suz dosyayı
// ANSI okur); iki koşucu (`vm-kabul.ps1`, Y7-6 kartı A4'teki `vm-oturum-olcum.ps1`) kontrol noktasına dönüşü yalnız
// `finally` bloğunda yapar ve makineyi tek işlevde başlatır; hiçbir betik denemenin (`spike`) yoluna başvurmaz; ekrana yazan
// satır parola değişkeni taşımaz. Y7-6 kartı Evre B (G14, P5): K-5 ve K-9'da temiz duruş, yardımcının ("nöbetçi") kaydı ve
// kurtarmasız açılış geçme koşuludur ve program yeniden açılmadan önce ölçülür; süreç adı listeleri `ilkadim-nobetci`yi içerir.
// Y7-10 kartı P3: kabul koşucusu on üç senaryo tanır; K-5 ve K-9'da açılış süresi geçme koşuludur; K-10 … K-13'ün adım ve
// ölçüt sırası çözümleyiciyle (AST) ölçülür (G5, G6, "onaydan önce evrak diskte"); saf ölçüt işlevleri sahte girdiyle
// koşulur; saati ve ağı değiştiren komutlar yalnız misafir betiğinde ve misafir ölçütünün arkasındadır (G4).
// Y8-6 kartı P2 (VB-1 … VB-8): denemeden taşınan dört kurulum aracı (KURULUM) ve yanıt dosyası şablonu; kabul koşucusu on yedi
// senaryo tanır ve kurucu adını package.json'dan üretir; K-14 … K-17'nin akışı çözümleyiciyle, geçme koşulları sahte girdiyle
// ölçülür; kurucuyu ya da kaldırıcıyı çalıştıran, veri köküne yazan ve bağlantı kuran misafir komutları misafir ölçütünün
// arkasındadır; sürücünün tanıdığı adım türleri adım üreticisinin listesiyle aynıdır.
// Y8-10 kartı P2: K-18 … K-20 (migration'lı güncelleme, bozuk migration'dan dönüş, yedekten temiz makineye) listededir;
// süre sınırı senaryoya göre verilir, deneme kurucuları ön koşuldur, `kapat` süresini adımdan alır.
// Y8-10 kartı P3: K-21 … K-23 listededir, K-24 yalnız adıyla çağrılır; `okul-gecici` kontrol noktası yalnız K-21'de alınır,
// yalnız kendisi silinir; disk şifrelemesini açan komut yalnız misafir betiğinde ve misafir ölçütünün arkasındadır.
// Y9-1c kartı P1: K-25 (istek yükü altında Windows kapanışı) yalnız adıyla ve isteğe bağlı `-Tur` sayısıyla çağrılır; akışı
// sahte misafirle koşulur: yük kapanıştan önce yanıt alır, duruş program açılmadan önce okunur, günlükler tur numarasıyla iner.
import { describe, expect, it } from 'vitest';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { SESSIZ_ISLER } from '../src/cekirdek/zamanlayici/isler.ts';
import { denemeSurumu, sonrakiSurum } from '../arac/paket-kurallari.ts';
import { ISLEMLER, MISAFIR_YEDEK, kapatmaAdimlari, metinleriOku, turAdimlari } from '../arac/vm/adim-uret.ts';

const VM = path.resolve(import.meta.dirname, '..', 'arac', 'vm');
const BETIKLER = fs.readdirSync(VM).filter((ad) => ad.endsWith('.ps1')).sort();
const YENI = ['misafir-oturum-olcum.ps1', 'misafir-surucu.ps1', 'vm-kabul.ps1', 'vm-oturum-olcum.ps1'];
const TASINAN = ['misafir-senaryo.ps1', 'vm-durum.ps1', 'vm-geri-al.ps1', 'vm-ortak.ps1'];
const KURULUM = ['iso-yaz.ps1', 'misafir-taban.ps1', 'vm-kur.ps1', 'vm-sil.ps1'];
const KOSUCULAR = ['vm-kabul.ps1', 'vm-oturum-olcum.ps1'];

const oku = (ad: string): string => fs.readFileSync(path.join(VM, ad), 'utf8');

// PowerShell'in kendi ayrıştırıcısının bir dosyada bulduğu hata sayısı.
const ayristirmaHatasi = (dosya: string): number =>
  Number(
    execFileSync(
      'powershell.exe',
      ['-NoProfile', '-Command', '& { $h = $null; $e = $null; [void][System.Management.Automation.Language.Parser]::ParseFile($args[0], [ref]$h, [ref]$e); Write-Output $e.Count }', dosya],
      { encoding: 'utf8' },
    ).trim(),
  );

describe('sanal makine betikleri', () => {
  it('beklenen on iki betik vardır', () => {
    expect(BETIKLER).toEqual([...YENI, ...TASINAN, ...KURULUM].sort());
  });

  it.each(BETIKLER)('%s tuş ya da fare benzetimi içermez', (ad) => {
    expect(oku(ad)).not.toMatch(/SendKeys|mouse_event|SetCursorPos|keybd_event|SendInput|SetForegroundWindow|BringWindowToTop/i);
  });

  // Y8-6 kartı VB-1 (kullanıcı onayı, tek istisna): sanal makinenin klavyesine tuş yalnız sıfırdan kuran vm-kur.ps1 gönderir
  // (Windows kurulumunun "bir tuşa basın" ekranı); öbür on bir betik göndermez.
  it.each(BETIKLER.filter((ad) => ad !== 'vm-kur.ps1'))('VB-1 %s sanal makinenin klavyesine tuş göndermez', (ad) => {
    expect(oku(ad)).not.toMatch(/TypeKey|TypeScancodes|Msvm_Keyboard/i);
  });

  it('VB-1 vm-kur.ps1 sanal makinenin klavyesini yalnız Tus-Bas işlevinin gövdesinde anar', () => {
    const betik = [
      '$h = $null; $e = $null',
      '$ast = [System.Management.Automation.Language.Parser]::ParseFile($args[0], [ref]$h, [ref]$e)',
      "$islevler = @($ast.FindAll({ param($d) ($d -is [System.Management.Automation.Language.FunctionDefinitionAst]) -and ($d.Name -eq 'Tus-Bas') }, $true))",
      "$eslesmeler = @([regex]::Matches($ast.Extent.Text, 'TypeKey|TypeScancodes|Msvm_Keyboard', 'IgnoreCase'))",
      '$disarida = 0',
      'foreach ($m in $eslesmeler) {',
      '  $icinde = $false',
      '  foreach ($f in $islevler) { if (($m.Index -ge $f.Body.Extent.StartOffset) -and ($m.Index -lt $f.Body.Extent.EndOffset)) { $icinde = $true } }',
      '  if (-not $icinde) { $disarida++ }',
      '}',
      "$yorum = ''",
      "if ($islevler.Count -eq 1) { $yorum = (($islevler[0].Body.Extent.Text -split \"`n\")[1]).Trim() }",
      'ConvertTo-Json -Compress -InputObject ([ordered]@{ hata = $e.Count; islev = $islevler.Count; eslesme = ($eslesmeler.Count -gt 0); disarida = $disarida; yorum = $yorum.StartsWith(\'#\') })',
    ].join('\n');
    const cikti = execFileSync('powershell.exe', ['-NoProfile', '-Command', `& { ${betik} }`, path.join(VM, 'vm-kur.ps1')], {
      encoding: 'utf8',
    }).trim();
    expect(JSON.parse(cikti)).toEqual({ hata: 0, islev: 1, eslesme: true, disarida: 0, yorum: true });
  });

  it.each(YENI)('%s yalnız ASCII karakter içerir', (ad) => {
    const bayt = fs.readFileSync(path.join(VM, ad));
    expect(bayt.findIndex((b) => b > 0x7f)).toBe(-1);
  });

  it.each([...TASINAN, ...KURULUM])('%s UTF-8 BOM ile başlar', (ad) => {
    expect([...fs.readFileSync(path.join(VM, ad)).subarray(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
  });

  it.each([...KURULUM, 'misafir-surucu.ps1', 'misafir-senaryo.ps1', 'vm-kabul.ps1'])('VB-1 %s ayrıştırıcıda hata vermez', (ad) => {
    expect(ayristirmaHatasi(path.join(VM, ad))).toBe(0);
  });

  it('VB-1 yanıt dosyası şablonunun SHA-256 özeti denemeden taşınan dosyanın özetidir', () => {
    // Özet, deneme klasörü silinmeden önce iki dosyada da ölçüldü (Y8-10 kartı P4, 2026-12-23).
    const ozet = createHash('sha256').update(fs.readFileSync(path.join(VM, 'autounattend.sablon.xml'))).digest('hex');
    expect(ozet).toBe('e6173dd7e2c70d441e92eccf620198e4b8b407f566266e07f0ff767370ed1165');
  });

  it('VB-1 vm-kur.ps1 dokuz kurulum sabiti denemeden taşınan değerlerdedir; VmKok vm-sil.ps1 ile aynıdır', () => {
    // Lider kararı (2026-12-18): ürünün vm-ortak.ps1 dosyasına dokunulmaz; denemenin vm-ortak.ps1 sabitleri taşınan betiğin içine
    // yazılır. Ölçüm dosyası .bin/vm altına taşındı; öbür dokuz değer deneme klasörü silinmeden önce ölçüldü (Y8-10 kartı P4).
    const sabitler = (metin: string): Map<string, string> =>
      new Map([...metin.matchAll(/^\$script:(\w+) = (.+)$/gm)].map((m) => [m[1], m[2]] as [string, string]));
    const deneme: Record<string, string> = {
      VmKok: "'E:\\SanalMakineler\\IlkAdimDeneme'",
      IsoYolu: "'E:\\SanalMakineler\\iso\\Windows11_Client_x64_tr-tr_26300_9457.iso'",
      GoruntuIndeksi: '4',
      BellekBayt: '[long]8GB',
      IslemciSayisi: '4',
      DiskBayt: '[uint64]64GB',
      AnahtarAdi: "'Default Switch'",
      GeciciHesapAdi: "'ilkadim-kurulum'",
      HyperVGrupSid: "'S-1-5-32-578'",
    };
    const kur = sabitler(oku('vm-kur.ps1'));
    const sil = sabitler(oku('vm-sil.ps1'));
    for (const [ad, deger] of Object.entries(deneme)) expect(kur.get(ad), ad).toBe(deger);
    expect(kur.get('OlcumDosyasi')).toBe("Join-Path $script:CalismaDizini 'd5-vm.json'");
    expect(sil.get('VmKok')).toBe(kur.get('VmKok'));
    expect(oku('vm-sil.ps1')).toContain(`if ($script:VmKok -ne ${kur.get('VmKok')}) {`);
    // Ürünün vm-ortak.ps1 dosyasında olanlar yeniden tanımlanmaz.
    const ortak = sabitler(oku('vm-ortak.ps1'));
    for (const ad of kur.keys()) expect(ortak.has(ad), ad).toBe(false);
    expect(oku('vm-kur.ps1')).toMatch(/^function Yaz-Olcum \{$/m);
    expect(oku('vm-ortak.ps1')).not.toMatch(/^function Yaz-Olcum/m);
  });

  it('VB-1 vm-sil.ps1 -Onay olmadan silme komutuna ulaşmaz', () => {
    // Her Remove-* komutu, gövdesi "exit 1" taşıyan `if (-not $Onay)` deyiminden SONRA ve onunla aynı blokta (ya da altında).
    const betik = [
      '$h = $null; $e = $null',
      '$ast = [System.Management.Automation.Language.Parser]::ParseFile($args[0], [ref]$h, [ref]$e)',
      "$onay = @($ast.FindAll({ param($d) ($d -is [System.Management.Automation.Language.IfStatementAst]) -and ($d.Clauses[0].Item1.Extent.Text -eq '-not $Onay') -and (@($d.Clauses[0].Item2.FindAll({ param($x) ($x -is [System.Management.Automation.Language.ExitStatementAst]) -and ($x.Pipeline.Extent.Text -eq '1') }, $true)).Count -eq 1) }, $true))",
      "$silen = @($ast.FindAll({ param($d) ($d -is [System.Management.Automation.Language.CommandAst]) -and ([string]$d.GetCommandName() -like 'Remove-*') }, $true))",
      '$korumali = 0',
      'if ($onay.Count -eq 1) {',
      '  foreach ($k in $silen) {',
      '    $a = $k.Parent; $altinda = $false',
      '    while ($null -ne $a) { if ($a -eq $onay[0].Parent) { $altinda = $true; break }; $a = $a.Parent }',
      '    if ($altinda -and ($k.Extent.StartOffset -gt $onay[0].Extent.EndOffset)) { $korumali++ }',
      '  }',
      '}',
      "Write-Output ('hata=' + $e.Count + ' onay=' + $onay.Count + ' sil=' + $silen.Count + ' korumali=' + $korumali)",
    ].join('\n');
    const cikti = execFileSync('powershell.exe', ['-NoProfile', '-Command', `& { ${betik} }`, path.join(VM, 'vm-sil.ps1')], { encoding: 'utf8' }).trim();
    expect(cikti).toBe('hata=0 onay=1 sil=2 korumali=2');
  });

  it.each([...BETIKLER, 'adim-uret.ts'])('%s deneme (spike) yoluna başvurmaz', (ad) => {
    expect(oku(ad)).not.toMatch(/spike/i);
  });

  it.each(BETIKLER)('%s içinde ekrana yazan satır parola değişkeni taşımaz', (ad) => {
    const ihlaller = oku(ad)
      .split(/\r?\n/)
      .filter((satir) => /Write-(Output|Host)|Yaz-Satir/.test(satir) && /\$[A-Za-z:]*parola/i.test(satir));
    expect(ihlaller).toEqual([]);
  });

  it.each(KOSUCULAR)('%s kontrol noktasına dönüşü yalnız finally bloğunda yapar', (ad) => {
    // PowerShell'in kendi ayrıştırıcısı: her Restore-VMSnapshot komutunun atası bir try deyiminin finally bloğu mu?
    const betik = [
      '$h = $null; $e = $null',
      '$ast = [System.Management.Automation.Language.Parser]::ParseFile($args[0], [ref]$h, [ref]$e)',
      "$komutlar = @($ast.FindAll({ param($d) ($d -is [System.Management.Automation.Language.CommandAst]) -and ($d.GetCommandName() -eq 'Restore-VMSnapshot') }, $true))",
      '$finally = 0',
      'foreach ($k in $komutlar) {',
      '  $ata = $k.Parent; $ic = $k',
      '  while ($null -ne $ata) {',
      '    if (($ata -is [System.Management.Automation.Language.TryStatementAst]) -and ($ata.Finally -eq $ic)) { $finally++; break }',
      '    $ic = $ata; $ata = $ata.Parent',
      '  }',
      '}',
      "Write-Output ('hata=' + $e.Count + ' komut=' + $komutlar.Count + ' finally=' + $finally)",
    ].join('\n');
    const cikti = execFileSync(
      'powershell.exe',
      ['-NoProfile', '-Command', `& { ${betik} }`, path.join(VM, ad)],
      { encoding: 'utf8' },
    ).trim();
    const [, komut] = /komut=(\d+)/.exec(cikti) ?? [];
    expect(Number(komut)).toBeGreaterThan(0);
    expect(cikti).toBe(`hata=0 komut=${komut} finally=${komut}`);
  });

  it('vm-kabul.ps1 makineyi tek yerde başlatır ve ekran çözünürlüğünü hemen önce, aynı işlevde verir', () => {
    // Restore-VMSnapshot çözünürlüğü varsayılana döndürür: ayar her Start-VM'den önce verilmeli, finally'de değil.
    const betik = [
      '$h = $null; $e = $null',
      '$ast = [System.Management.Automation.Language.Parser]::ParseFile($args[0], [ref]$h, [ref]$e)',
      "$bul = { param($ad) @($ast.FindAll({ param($d) ($d -is [System.Management.Automation.Language.CommandAst]) -and ($d.GetCommandName() -eq $ad) }.GetNewClosure(), $true)) }",
      "$basla = & $bul 'Start-VM'; $ekran = & $bul 'Set-VMVideo'",
      "$islev = { param($k) $a = $k.Parent; while (($null -ne $a) -and -not ($a -is [System.Management.Automation.Language.FunctionDefinitionAst])) { $a = $a.Parent }; if ($null -eq $a) { '' } else { $a.Name } }",
      '$finally = 0',
      'foreach ($k in $ekran) { $ata = $k.Parent; $ic = $k; while ($null -ne $ata) { if (($ata -is [System.Management.Automation.Language.TryStatementAst]) -and ($ata.Finally -eq $ic)) { $finally++; break }; $ic = $ata; $ata = $ata.Parent } }',
      "$once = (($basla.Count -eq 1) -and ($ekran.Count -eq 1) -and ($ekran[0].Extent.StartOffset -lt $basla[0].Extent.StartOffset))",
      "$ayni = (($basla.Count -eq 1) -and ($ekran.Count -eq 1) -and ((& $islev $basla[0]) -eq (& $islev $ekran[0])))",
      "Write-Output ('hata=' + $e.Count + ' baslat=' + $basla.Count + ' ekran=' + $ekran.Count + ' once=' + $once + ' ayniIslev=' + $ayni + ' finally=' + $finally)",
    ].join('\n');
    const cikti = execFileSync(
      'powershell.exe',
      ['-NoProfile', '-Command', `& { ${betik} }`, path.join(VM, 'vm-kabul.ps1')],
      { encoding: 'utf8' },
    ).trim();
    expect(cikti).toBe('hata=0 baslat=1 ekran=1 once=True ayniIslev=True finally=0');
  });

  it('vm-oturum-olcum.ps1 makineyi tek işlevde başlatır ve ekran ayarını değiştirmez', () => {
    // Y7-6 kartı A4: Start-VM dosyada tek komut ve bir işlevin içinde ("kapat" tetiğinden sonraki başlatma da o işlevi çağırır).
    const betik = [
      '$h = $null; $e = $null',
      '$ast = [System.Management.Automation.Language.Parser]::ParseFile($args[0], [ref]$h, [ref]$e)',
      "$bul = { param($ad) @($ast.FindAll({ param($d) ($d -is [System.Management.Automation.Language.CommandAst]) -and ($d.GetCommandName() -eq $ad) }.GetNewClosure(), $true)) }",
      "$basla = & $bul 'Start-VM'; $ekran = & $bul 'Set-VMVideo'",
      "$islev = { param($k) $a = $k.Parent; while (($null -ne $a) -and -not ($a -is [System.Management.Automation.Language.FunctionDefinitionAst])) { $a = $a.Parent }; if ($null -eq $a) { '' } else { $a.Name } }",
      "$islevde = (($basla.Count -eq 1) -and ((& $islev $basla[0]) -ne ''))",
      "Write-Output ('hata=' + $e.Count + ' baslat=' + $basla.Count + ' islevde=' + $islevde + ' ekran=' + $ekran.Count)",
    ].join('\n');
    const cikti = execFileSync(
      'powershell.exe',
      ['-NoProfile', '-Command', `& { ${betik} }`, path.join(VM, 'vm-oturum-olcum.ps1')],
      { encoding: 'utf8' },
    ).trim();
    expect(cikti).toBe('hata=0 baslat=1 islevde=True ekran=0');
  });

  it.each(KOSUCULAR)('%s betik düzeyindeki değişken adlarını işlevlerde yeniden bağlamaz (harf ayırmadan)', (ad) => {
    // PowerShell değişken adlarında harf ayırmaz ve çağrılan işlev çağıranın yerel değişkenini görür (dinamik kapsam): betik
    // düzeyindeki bir sabitle aynı adlı yerel, o yerelin işlevinden çağrılan her işlevde sabitin yerine geçer. Bağlama:
    // atama hedefi, foreach değişkeni, parametre; `$script:` önekli atama betik değişkenini kendisi yazar, sayılmaz.
    const betik = [
      '$h = $null; $e = $null',
      '$ast = [System.Management.Automation.Language.Parser]::ParseFile($args[0], [ref]$h, [ref]$e)',
      "$islev = { param($d) $a = $d.Parent; while (($null -ne $a) -and -not ($a -is [System.Management.Automation.Language.FunctionDefinitionAst])) { $a = $a.Parent }; $a }",
      '$baglayan = @($ast.FindAll({ param($x) ($x -is [System.Management.Automation.Language.AssignmentStatementAst]) -or ($x -is [System.Management.Automation.Language.ForEachStatementAst]) -or ($x -is [System.Management.Automation.Language.ParameterAst]) }, $true))',
      '$betikAdlari = @{}; $yereller = New-Object System.Collections.Generic.List[object]',
      'foreach ($d in $baglayan) {',
      '  if ($d -is [System.Management.Automation.Language.AssignmentStatementAst]) { $degiskenler = @($d.Left.FindAll({ param($x) $x -is [System.Management.Automation.Language.VariableExpressionAst] }, $true)) }',
      '  elseif ($d -is [System.Management.Automation.Language.ForEachStatementAst]) { $degiskenler = @($d.Variable) }',
      '  else { $degiskenler = @($d.Name) }',
      '  $f = & $islev $d',
      '  foreach ($v in $degiskenler) {',
      "    $adi = ($v.VariablePath.UserPath -replace '^(script|global|local|private):', '').ToLowerInvariant()",
      '    if ($null -eq $f) { $betikAdlari[$adi] = $true }',
      '    elseif (-not $v.VariablePath.IsScript -and -not $v.VariablePath.IsGlobal) { $yereller.Add(@($adi, $f.Name)) }',
      '  }',
      '}',
      "$cakisan = @($yereller | Where-Object { $betikAdlari.ContainsKey($_[0]) } | ForEach-Object { $_[0] + '@' + $_[1] } | Sort-Object -Unique)",
      "Write-Output ('hata=' + $e.Count + ' betikAdi=' + $betikAdlari.Count + ' cakisan=' + ($cakisan -join ','))",
    ].join('\n');
    const cikti = execFileSync(
      'powershell.exe',
      ['-NoProfile', '-Command', `& { ${betik} }`, path.join(VM, ad)],
      { encoding: 'utf8' },
    ).trim();
    const [, sayi] = /betikAdi=(\d+)/.exec(cikti) ?? [];
    expect(Number(sayi)).toBeGreaterThan(10);
    expect(cikti).toBe(`hata=0 betikAdi=${sayi} cakisan=`);
  });

  // Y8-6 kartı VB-1: makineyi yalnız iki koşucu ve sıfırdan kuran vm-kur.ps1 başlatır.
  it.each(BETIKLER.filter((ad) => !KOSUCULAR.includes(ad) && ad !== 'vm-kur.ps1'))('%s makineyi başlatmaz ve ekran ayarını değiştirmez', (ad) => {
    expect(oku(ad)).not.toMatch(/Start-VM|Set-VMVideo/);
  });

  it('VB-3 vm-kabul.ps1 yirmi üç senaryo adını (K-1 … K-23) sırayla tanır ve her birini çalıştırır', () => {
    // Y7-10 kartı P3, Y8-6 kartı P2, Y8-10 kartı P2, P3: `hepsi` listeyi bu sırayla koşar; her senaryo tek tek de seçilebilir.
    const metin = oku('vm-kabul.ps1');
    const [, liste = ''] = /^\$Senaryolar = @\(([^)]*)\)/m.exec(metin) ?? [];
    const adlar = liste.split(',').map((ad) => ad.trim().replace(/'/g, ''));
    const beklenen = Array.from({ length: 23 }, (_, i) => `K-${i + 1}`);
    expect(adlar).toEqual(beklenen);
    for (const ad of beklenen) {
      expect(metin).toContain(`'${ad}' { Senaryo-${ad.replace('-', '')} }`);
      expect(metin).toMatch(new RegExp(`^function Senaryo-${ad.replace('-', '')} \\{`, 'm'));
    }
    expect(metin).toContain('-Senaryo <K-1 ... K-23 | hepsi>');
  });

  it('Y8-10 vm-kabul.ps1 K-24 `hepsi` listesinde yoktur, yalnız adıyla ve iki parametresiyle çağrılır; yanlış çift makineye dokunmadan durur', () => {
    const metin = oku('vm-kabul.ps1');
    const [liste = ''] = /^\$Senaryolar = @\([^)]*\)/m.exec(metin) ?? [];
    expect(liste).not.toBe('');
    expect(liste).not.toContain('K-24');
    expect(metin).toMatch(/^if \(\(\$Senaryolar -cnotcontains \$Senaryo\) -and \(\$Senaryo -cne 'hepsi'\) -and \(\$Senaryo -cne 'K-24'\)\) \{$/m);
    expect(metin).toContain("'K-24' { Senaryo-K24 }");
    expect(metin).toMatch(/^function Senaryo-K24 \{/m);
    // Başka senaryoyla verilen parametre de reddedilir; denetim ortak betik yüklenmeden önce biter.
    expect(metin).toMatch(/^\$k24Uygun = \(\(\$TabanKurucu -eq ''\) -and \(\$HedefSurum -eq ''\)\)$/m);
    const [, kurucuDeseni = '', surumDeseni = ''] = /\$TabanKurucu -match '([^']+)'\) -and \(\$HedefSurum -match '([^']+)'\)/.exec(metin) ?? [];
    const kurucular = ['C:\\Paket\\IlkAdim-Kurulum-0.9.0.exe', 'IlkAdim-Kurulum-1.2.30.exe', '', 'C:\\Paket\\Baska.exe', 'IlkAdim-Kurulum-0.9.exe'];
    expect(kurucular.map((ad) => new RegExp(kurucuDeseni, 'i').test(ad))).toEqual([true, true, false, false, false]);
    expect(['0.9.1', '', '0.9', 'v0.9.1'].map((ad) => new RegExp(surumDeseni).test(ad))).toEqual([true, false, false, false]);
    const ret = metin.indexOf("Write-Output 'KABUL_HATA k24-parametreleri'");
    expect(ret).toBeGreaterThan(0);
    expect(ret).toBeLessThan(metin.indexOf(". (Join-Path $PSScriptRoot 'vm-ortak.ps1')"));
  });

  it('Y8-10 L-5 vm-kabul.ps1 süre sınırı senaryoya göredir: varsayılan 25 dakika, K-21 40, K-22 45; hepsi 300 dakika', () => {
    const metin = oku('vm-kabul.ps1');
    expect(metin).toMatch(/^\$SenaryoSiniriSn = 25 \* 60$/m);
    expect(metin).toMatch(/^\$HepsiSiniriSn = 300 \* 60$/m);
    const [ozel = ''] = /^\$OzelSinirlarSn = @\{.*\}$/m.exec(metin) ?? [];
    expect(ozel).not.toBe('');
    const sinirlar = islevKos(
      'vm-kabul.ps1',
      ['Senaryo-Siniri'],
      `$SenaryoSiniriSn = 25 * 60; ${ozel}\nConvertTo-Json -Compress -InputObject @(@($veri) | ForEach-Object { Senaryo-Siniri $_ })`,
      ['K-1', 'K-17', 'K-18', 'K-19', 'K-20', 'K-21', 'K-22', 'K-23', 'K-24'],
    );
    expect(sinirlar).toEqual([1500, 1500, 1500, 1500, 1500, 2400, 2700, 1500, 1500]);
    // Koşu döngüsü sınırı bu işlevden alır; `hepsi`de kalan toplam süreyi aşamaz.
    expect(metin).toContain('$sinir = Senaryo-Siniri $siradaki');
    expect(metin).toContain('$sinir = [int][Math]::Min($sinir, ($HepsiSiniriSn - $genelSaat.Elapsed.TotalSeconds))');
  });

  it('Y8-10 vm-kabul.ps1 ekran turunun sayısını tur.json ile aynı yazar', () => {
    const adimlar = turAdimlari(metinleriOku());
    const ekran = adimlar.filter((a) => a.islem === 'git').length;
    expect(oku('vm-kabul.ps1')).toContain(`the ${ekran}-screen tour (tur.json, ${adimlar.length} steps)`);
  });

  // Senaryo işlevindeki her `Olc '<ad>' …` çağrısı: geçme argümanı (üçüncü argüman) sabit `$true` mı, çağrıdan önce kaç
  // `Kilit-Ac` (programın yeniden açılışı) ve kaç `shutdown.exe` dizesi (kapanış tetiği) geçiyor.
  type OlcKaydi = { ad: string; kosul: boolean; kilit: number; kapanis: number };
  const olcumleriOku = (islevAdi: string): { hata: number; islev: number; kapanislar: string[]; olcumler: OlcKaydi[] } => {
    const betik = [
      '$h = $null; $e = $null; $hedef = $args[1]',
      '$ast = [System.Management.Automation.Language.Parser]::ParseFile($args[0], [ref]$h, [ref]$e)',
      '$islev = @($ast.FindAll({ param($d) ($d -is [System.Management.Automation.Language.FunctionDefinitionAst]) -and ($d.Name -eq $hedef) }.GetNewClosure(), $true))',
      '$olcumler = New-Object System.Collections.Generic.List[object]; $kapanislar = @()',
      'if ($islev.Count -eq 1) {',
      '  $govde = $islev[0].Body',
      "  $kilitler = @($govde.FindAll({ param($d) ($d -is [System.Management.Automation.Language.CommandAst]) -and ($d.GetCommandName() -eq 'Kilit-Ac') }, $true))",
      "  $kapanisAst = @($govde.FindAll({ param($d) ($d -is [System.Management.Automation.Language.StringConstantExpressionAst]) -and ($d.Value -like 'shutdown.exe*') }, $true))",
      '  $kapanislar = @($kapanisAst | ForEach-Object { $_.Value })',
      "  foreach ($k in @($govde.FindAll({ param($d) ($d -is [System.Management.Automation.Language.CommandAst]) -and ($d.GetCommandName() -eq 'Olc') }, $true))) {",
      '    $el = $k.CommandElements',
      '    if (($el.Count -lt 4) -or -not ($el[1] -is [System.Management.Automation.Language.StringConstantExpressionAst])) { continue }',
      '    $bas = $k.Extent.StartOffset',
      '    $olcumler.Add([ordered]@{ ad = $el[1].Value; kosul = ($el[3].Extent.Text -ne \'$true\'); kilit = @($kilitler | Where-Object { $_.Extent.StartOffset -lt $bas }).Count; kapanis = @($kapanisAst | Where-Object { $_.Extent.StartOffset -lt $bas }).Count })',
      '  }',
      '}',
      'ConvertTo-Json -Compress -Depth 4 -InputObject ([ordered]@{ hata = $e.Count; islev = $islev.Count; kapanislar = @($kapanislar); olcumler = @($olcumler.ToArray()) })',
    ].join('\n');
    const cikti = execFileSync(
      'powershell.exe',
      ['-NoProfile', '-Command', `& { ${betik} }`, path.join(VM, 'vm-kabul.ps1'), islevAdi],
      { encoding: 'utf8' },
    ).trim();
    return JSON.parse(cikti);
  };

  it('vm-kabul.ps1 K-5: temiz duruş, yardımcının kaydı ve kurtarmasız açılış geçme koşuludur, sıra doğrudur', () => {
    const { hata, islev, kapanislar, olcumler } = olcumleriOku('Senaryo-K5');
    expect([hata, islev]).toEqual([0, 1]);
    expect(kapanislar).toEqual(['shutdown.exe /l']);
    const bul = (ad: string): OlcKaydi | undefined => olcumler.find((o) => o.ad === ad);
    // Oturum kapanmadan önce yardımcı çalışıyor; kapandıktan sonra, program yeniden açılmadan önce temiz duruş ve kayıt;
    // yeniden açılıştan sonra kurtarmasız açılış.
    expect(bul('nobetci-calisiyor')).toEqual({ ad: 'nobetci-calisiyor', kosul: true, kilit: 0, kapanis: 0 });
    expect(bul('temiz-durus')).toEqual({ ad: 'temiz-durus', kosul: true, kilit: 0, kapanis: 1 });
    expect(bul('nobetci-kaydi')).toEqual({ ad: 'nobetci-kaydi', kosul: true, kilit: 0, kapanis: 1 });
    expect(bul('kurtarmasiz-acildi')).toEqual({ ad: 'kurtarmasiz-acildi', kosul: true, kilit: 1, kapanis: 1 });
    // Y7-10 kartı K-Y7-40 (a): yeniden açılışın süresi (< 5000 ms) geçme koşuludur.
    expect(bul('acilis-suresi-ms')).toEqual({ ad: 'acilis-suresi-ms', kosul: true, kilit: 1, kapanis: 1 });
    expect(bul('kurtarmayla-acildi')).toBeUndefined();
    // Yalnız iki bilgi ölçütü geçme koşulu değildir.
    expect(olcumler.filter((o) => !o.kosul).map((o) => o.ad).sort()).toEqual(['arka-uc-durdu', 'surec-izle']);
  });

  it('vm-kabul.ps1 K-9: yeniden başlatma ve kapatmadan sonra aynı üç ölçüt geçme koşuludur, sıra doğrudur', () => {
    const { hata, islev, kapanislar, olcumler } = olcumleriOku('Senaryo-K9');
    expect([hata, islev]).toEqual([0, 1]);
    expect(kapanislar).toEqual(['shutdown.exe /r /t 0', 'shutdown.exe /s /t 0']);
    const beklenen: OlcKaydi[] = [
      { ad: 'yeniden-temiz-durus', kosul: true, kilit: 0, kapanis: 1 },
      { ad: 'yeniden-nobetci-kaydi', kosul: true, kilit: 0, kapanis: 1 },
      { ad: 'yeniden-kurtarmasiz-acildi', kosul: true, kilit: 1, kapanis: 1 },
      { ad: 'yeniden-acilis-suresi-ms', kosul: true, kilit: 1, kapanis: 1 },
      { ad: 'kapat-temiz-durus', kosul: true, kilit: 1, kapanis: 2 },
      { ad: 'kapat-nobetci-kaydi', kosul: true, kilit: 1, kapanis: 2 },
      { ad: 'kapat-kurtarmasiz-acildi', kosul: true, kilit: 2, kapanis: 2 },
      { ad: 'kapat-acilis-suresi-ms', kosul: true, kilit: 2, kapanis: 2 },
    ];
    for (const kayit of beklenen) expect(olcumler.find((o) => o.ad === kayit.ad)).toEqual(kayit);
    expect(olcumler.filter((o) => !o.kosul)).toEqual([]);
  });

  it('süreç adı listeleri ilkadim-nobetci içerir', () => {
    // misafir-senaryo.ps1: uygulama-bitti koşulu, dis-olcum ve surec-izle varsayılanı (K-6 zorla sonlandırmada yetim kalmaz).
    const misafir = oku('misafir-senaryo.ps1');
    expect(misafir).not.toMatch(/'IlkAdim', 'postgres', 'postgrest'\)/);
    expect(misafir.match(/'IlkAdim', 'ilkadim-nobetci', 'postgres', 'postgrest'\)/g)?.length).toBe(3);
    // vm-kabul.ps1: "surec-kalmadi" ölçütlerinin açıklaması.
    const kalmadi = oku('vm-kabul.ps1')
      .split(/\r?\n/)
      .filter((satir) => /Olc 'surec-kalmadi'/.test(satir));
    expect(kalmadi.length).toBeGreaterThanOrEqual(2);
    for (const satir of kalmadi) expect(satir).toContain("'IlkAdim, ilkadim-nobetci, postgres ve postgrest yok'");
  });

  it('misafir-senaryo.ps1 kume-durumu komutunu tanır', () => {
    const misafir = oku('misafir-senaryo.ps1');
    expect(misafir).toContain("'kume-durumu' { $sonuc = Komut-KumeDurumu }");
    expect(misafir).toMatch(/^#\s+kume-durumu\s/m);
  });

  it('kume-durumu yalnız yardımcının son açılışının (son basladi satırından itibaren) kaydını döndürür', () => {
    // Komut yalnız okur: geçici klasördeki sahte nobetci.log ile koşulur (küme, pg.log ve pg_controldata yok).
    const kok = fs.mkdtempSync(path.join(os.tmpdir(), 'ilkadimbekci'));
    try {
      const gunluk = path.join(kok, 'nobetci.log');
      const parametre = path.join(kok, 'parametre.json');
      fs.writeFileSync(
        parametre,
        JSON.stringify({ pgControldata: path.join(kok, 'yok.exe'), kume: path.join(kok, 'pg'), pgLog: path.join(kok, 'pg.log'), nobetciLog: gunluk }),
      );
      const kos = (satirlar: string[]): string[] => {
        fs.writeFileSync(gunluk, satirlar.map((s) => `${s}\n`).join(''));
        const cikti = execFileSync(
          'powershell.exe',
          ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', "& { & $args[0] 'kume-durumu' ([System.IO.File]::ReadAllText($args[1])) }", path.join(VM, 'misafir-senaryo.ps1'), parametre],
          { encoding: 'utf8' },
        ).trim();
        const son = cikti.split(/\r?\n/).filter((s) => s.startsWith('{')).at(-1) ?? '{}';
        return (JSON.parse(son) as { nobetci: string[] }).nobetci;
      };
      const birinci = [
        '2026-12-15T10:00:00.000Z basladi ust=100 oncelik=evet',
        '2026-12-15T10:05:00.000Z soru',
        '2026-12-15T10:05:00.001Z boru-yazildi ms=0',
        '2026-12-15T10:05:00.061Z pid-kalkti ms=60',
      ];
      const ikinci = ['2026-12-15T11:00:00.000Z basladi ust=200 oncelik=evet', '2026-12-15T11:05:00.000Z soru'];
      expect(kos([...birinci, ...ikinci])).toEqual(ikinci);
      expect(kos(['2026-12-15T11:05:00.000Z soru', '2026-12-15T11:05:00.001Z boru-yazildi ms=0'])).toEqual([]);
      const tamam = [...ikinci, '2026-12-15T11:05:00.001Z boru-yazildi ms=0', '2026-12-15T11:05:00.050Z pid-kalkti ms=50'];
      expect(kos([...birinci, ...tamam])).toEqual(tamam);
    } finally {
      fs.rmSync(kok, { recursive: true, force: true });
    }
  });

  // ---- Y7-10 kartı P3 ----

  // Senaryo işlevinin akışı, kaynaktaki sırayla: `kos:<adım dosyası>` (Surucu-Kos; `+sayim` = -TurSayim), `surucu:<ad>`
  // (Surucu-Olc, hep geçme koşulu), `olc:<ad>` (Olc, geçme koşulu), `bilgi:<ad>` (Olc, geçme argümanı sabit `$true`; ad
  // dinamikse `?`), `saat:<argüman>`, `ag-kapat`, `ag-ac`, `kapat-ve-bekle`, `kilit:<ad>`, `bekle:<argüman>`, `ilk-acilis`,
  // `misafir:<komut>`, `bosta-kilidi-sayisi`, `bosta-kilidi-bekle`. Y8-6 kartı P2: `ek` izlenecek başka işlevlerdir
  // (`Kurulum-Baslat` → `baslat:<tür>`, `Klasor-Ozeti` → `ozet:<argüman>`, öbürleri küçük harfli adıyla); `Surucu-Kos`
  // `-SurecAdi` alırsa adım dosyasının ardına `@<argüman>` eklenir.
  const akisOku = (islevAdi: string, ek: string[] = []): { hata: number; islev: number; akis: string[] } => {
    const betik = [
      '$h = $null; $e = $null; $hedef = $args[1]',
      '$ast = [System.Management.Automation.Language.Parser]::ParseFile($args[0], [ref]$h, [ref]$e)',
      '$islev = @($ast.FindAll({ param($d) ($d -is [System.Management.Automation.Language.FunctionDefinitionAst]) -and ($d.Name -eq $hedef) }.GetNewClosure(), $true))',
      "$izle = @('Surucu-Kos', 'Surucu-Olc', 'Olc', 'Saat-Ilerlet', 'Ag-Kapat', 'Ag-Ac', 'Kapat-Ve-Bekle', 'Kilit-Ac', 'Gercek-Bekle', 'Ilk-Acilis', 'Misafir', 'Bosta-Kilidi-Sayisi', 'Bosta-Kilidi-Bekle') + @(@($args[2]) | ForEach-Object { ([string]$_) -split ',' } | Where-Object { $_ -ne '' })",
      "$deger = { param($x) if ($x -is [System.Management.Automation.Language.StringConstantExpressionAst]) { $x.Value } else { '?' } }",
      '$akis = New-Object System.Collections.Generic.List[string]',
      'if ($islev.Count -eq 1) {',
      '  $komutlar = @($islev[0].Body.FindAll({ param($d) ($d -is [System.Management.Automation.Language.CommandAst]) -and ($izle -contains $d.GetCommandName()) }.GetNewClosure(), $true) | Sort-Object { $_.Extent.StartOffset })',
      '  foreach ($k in $komutlar) {',
      '    $el = $k.CommandElements',
      '    switch ($k.GetCommandName()) {',
      "      'Surucu-Kos' { $s = 'kos:' + (& $deger $el[2]); if (@($el | Where-Object { ($_ -is [System.Management.Automation.Language.CommandParameterAst]) -and ($_.ParameterName -eq 'TurSayim') }).Count -gt 0) { $s += '+sayim' }; for ($i = 0; $i -lt ($el.Count - 1); $i++) { if (($el[$i] -is [System.Management.Automation.Language.CommandParameterAst]) -and ($el[$i].ParameterName -eq 'SurecAdi')) { $s += '@' + $el[$i + 1].Extent.Text } } }",
      "      'Kurulum-Baslat' { $s = 'baslat:' + (& $deger $el[1]) }",
      "      'Klasor-Ozeti' { $s = 'ozet:' + $el[1].Extent.Text }",
      "      'Surucu-Olc' { $s = 'surucu:' + (& $deger $el[1]) }",
      "      'Olc' { if (($el.Count -ge 4) -and ($el[3].Extent.Text -eq '$true')) { $s = 'bilgi:' } else { $s = 'olc:' }; $s += (& $deger $el[1]) }",
      "      'Saat-Ilerlet' { $s = 'saat:' + $el[1].Extent.Text }",
      "      'Kilit-Ac' { $s = 'kilit:' + (& $deger $el[1]) }",
      "      'Gercek-Bekle' { $s = 'bekle:' + $el[1].Extent.Text }",
      "      'Misafir' { $s = 'misafir:' + (& $deger $el[1]) }",
      "      'Kapat-Ve-Bekle' { $s = 'kapat-ve-bekle' }",
      "      default { $s = $k.GetCommandName().ToLowerInvariant() }",
      '    }',
      '    $akis.Add($s)',
      '  }',
      '}',
      'ConvertTo-Json -Compress -InputObject ([ordered]@{ hata = $e.Count; islev = $islev.Count; akis = @($akis.ToArray()) })',
    ].join('\n');
    const cikti = execFileSync(
      'powershell.exe',
      ['-NoProfile', '-Command', `& { ${betik} }`, path.join(VM, 'vm-kabul.ps1'), islevAdi, ek.join(',')],
      { encoding: 'utf8' },
    ).trim();
    return JSON.parse(cikti);
  };

  // Bir betikteki adı verilen işlevleri (yalnız tanımlarını; betiğin kendisi koşmaz) yükler ve `govde`yi koşar. Girdi
  // `veri` ortam değişkeniyle JSON olarak verilir ($veri); gövde tek satır JSON yazar.
  const islevKos = (dosya: string, islevler: string[], govde: string, veri: unknown = null): unknown => {
    const yukleyici = [
      '$h = $null; $e = $null',
      '$ast = [System.Management.Automation.Language.Parser]::ParseFile($args[0], [ref]$h, [ref]$e)',
      "$adlar = @($env:ILKADIM_BEKCI_ISLEVLER -split ',')",
      '$yuklenen = 0',
      'foreach ($f in @($ast.FindAll({ param($d) $d -is [System.Management.Automation.Language.FunctionDefinitionAst] }, $true))) { if ($adlar -contains $f.Name) { . ([scriptblock]::Create($f.Extent.Text)); $yuklenen++ } }',
      "if (($e.Count -ne 0) -or ($yuklenen -ne $adlar.Count)) { Write-Output ('YUKLENEMEDI hata=' + $e.Count + ' yuklenen=' + $yuklenen); return }",
      '$veri = $env:ILKADIM_BEKCI_VERI | ConvertFrom-Json',
      '. ([scriptblock]::Create($env:ILKADIM_BEKCI_GOVDE))',
    ].join('\n');
    const cikti = execFileSync('powershell.exe', ['-NoProfile', '-Command', `& { ${yukleyici} }`, path.join(VM, dosya)], {
      encoding: 'utf8',
      env: {
        ...process.env,
        ILKADIM_BEKCI_ISLEVLER: islevler.join(','),
        ILKADIM_BEKCI_GOVDE: govde,
        ILKADIM_BEKCI_VERI: JSON.stringify(veri),
      },
    }).trim();
    const son = cikti.split(/\r?\n/).at(-1) ?? '';
    if (!son.startsWith('{') && !son.startsWith('[')) throw new Error(cikti);
    return JSON.parse(son);
  };

  it('vm-kabul.ps1 K-10: dosya, PDF ve tanılama adımları ve geçme koşulları bu sırayla', () => {
    const { hata, islev, akis } = akisOku('Senaryo-K10');
    expect([hata, islev]).toEqual([0, 1]);
    expect(akis).toEqual([
      'ilk-acilis',
      'surucu:ogrenci-kur', 'kos:ogrenci-kur.json',
      'surucu:dosya-yukle', 'kos:dosya-yukle.json',
      'olc:evrak-veri-kokunde',
      'surucu:dosya-ac', 'kos:dosya-ac.json',
      'olc:goruntule-kopyasi-pdf',
      'surucu:pdf-uret', 'kos:pdf-uret.json',
      'bilgi:?',
      'surucu:pdf-kaydet', 'kos:pdf-kaydet.json',
      'olc:liste-pdf',
      'surucu:dosya-sil', 'kos:dosya-sil.json',
      'olc:silinen-dosya-diskte-yok',
      'surucu:tanilama', 'kos:tanilama.json',
      'olc:tanilama-ilk-satir', 'olc:tanilama-kisi-bilgisi',
      'kapat-ve-bekle',
      'olc:gecici-klasor-bos', 'olc:beklenmeyen-hata', 'olc:konsol-hata',
    ]);
  });

  // Program 10 dakika kullanılmayınca kilitlenir ve Sahne penceresini kapatır: tören beklemesi kilidi kesin aşar, kilit
  // günlükte görülür (boşta kilidi +1), kilit bulunulan sayfada açılır (kilit-ac-yerinde.json; panele dönülmez, bu yüzden
  // Kilit-Ac kullanılmaz), Sahne ondan SONRA açılır.
  it('vm-kabul.ps1 K-11: internet açık kura, töreni gerçek zamanda bekler, boşta kilidini açıp Sahne açar; saate ve ağa dokunmaz (G5)', () => {
    const { hata, islev, akis } = akisOku('Senaryo-K11');
    expect([hata, islev]).toEqual([0, 1]);
    expect(akis).toEqual([
      'ilk-acilis',
      'kos:kura-kur.json', 'surucu:kura-kur',
      'bosta-kilidi-sayisi',
      'bekle:$bekleme', 'bilgi:toren-bekleme-sn',
      'bosta-kilidi-bekle', 'olc:bosta-kilidi',
      'surucu:kilit-ac-yerinde', 'kos:kilit-ac-yerinde.json',
      'surucu:sahne-ikinci-pencere', 'kos:sahne-ac.json',
      'surucu:cekim-ve-sahne-sonucu', 'kos:toren-cevrimici.json',
      'surucu:tutanak', 'kos:tutanak.json',
      'olc:tutanak-pdf',
      'misafir:dis-olcum', 'olc:dinleme-adresleri',
      'misafir:guvenlik-olcum', 'olc:guvenlik-duvari-kurali',
    ]);
    expect(akis.filter((adim) => /^(saat:|ag-)/.test(adim))).toEqual([]);
  });

  // Her saat sıçraması boşta kilidini hemen tetikler: önce yeni kilit satırı beklenir, kilit bulunulan sayfada açılır
  // (kilit-ac-yerinde.json), sonra tören adımı koşar.
  it('vm-kabul.ps1 K-12: önce ağ kapalı tur, sonra ağ açık tur (G6); kura ağ kapalıyken saat ileri alınarak sürer, her sıçramadan sonra kilit açılır', () => {
    const { hata, islev, akis } = akisOku('Senaryo-K12');
    expect([hata, islev]).toEqual([0, 1]);
    expect(akis).toEqual([
      'ilk-acilis',
      'ag-kapat', 'olc:ag-kapali',
      'kos:tur.json+sayim', 'surucu:tur-cevrimdisi',
      'ag-ac', 'olc:ag-acik',
      'kos:tur.json+sayim', 'surucu:tur-cevrimici',
      'olc:turlar-ayni', 'olc:tur-hata-durumu', 'olc:cevrimdisi-sure-orani',
      'kos:kura-kur.json', 'surucu:kura-kur',
      'ag-kapat', 'olc:toren-ag-kapali',
      'bosta-kilidi-sayisi',
      'saat:$TorenIleriDk', 'olc:saat-ileri-toren',
      'bosta-kilidi-bekle', 'olc:toren-bosta-kilidi',
      'surucu:toren-kilit-ac-yerinde', 'kos:kilit-ac-yerinde.json',
      'surucu:ulasilamadi-iletisi', 'kos:toren-cevrimdisi.json',
      'bosta-kilidi-sayisi',
      'saat:$SalonIleriDk', 'olc:saat-ileri-salon',
      'bosta-kilidi-bekle', 'olc:salon-bosta-kilidi',
      'surucu:salon-kilit-ac-yerinde', 'kos:kilit-ac-yerinde.json',
      'surucu:salon-cekimi', 'kos:toren-salon.json',
      'surucu:tutanak', 'kos:tutanak.json',
      'olc:tutanak-pdf',
    ]);
  });

  it('vm-kabul.ps1 K-13: program kapalıyken saat ileri; evrak onaydan ÖNCE diskte, sonra yok; ikinci açılışta gece işi yok', () => {
    const { hata, islev, akis } = akisOku('Senaryo-K13');
    expect([hata, islev]).toEqual([0, 1]);
    expect(akis).toEqual([
      'ilk-acilis',
      'surucu:ogrenci-kur', 'kos:ogrenci-kur.json',
      'surucu:dosya-yukle', 'kos:dosya-yukle.json',
      'surucu:saklama-kur', 'kos:saklama-kur.json',
      'kapat-ve-bekle',
      'ag-kapat', 'olc:saat-ag-kapali',
      'saat:(Saklama-Ileri-Dakika $SaklamaAy)', 'olc:saat-ileri',
      'surucu:ileri-kilit-panel', 'kilit:ileri',
      'olc:gece-isleri-bir-kez', 'bilgi:zamanlayici-hata',
      'olc:onaydan-once-evrak-diskte',
      'misafir:oturum', 'olc:saat-hala-ileri',
      'surucu:imha-onay', 'kos:imha-onay.json',
      'olc:onaydan-sonra-evrak-yok', 'olc:imha-onay-kaydi',
      'kapat-ve-bekle',
      'surucu:ikinci-kilit-panel', 'kilit:ikinci',
      'bekle:60',
      'olc:ikinci-acilista-gece-isi-yok',
    ]);
    expect(akis.indexOf('olc:onaydan-once-evrak-diskte')).toBeLessThan(akis.indexOf('kos:imha-onay.json'));
    // Saat ölçüm provası: saati geri alan, internetten eşitleyen w32time'dı (Windows onu kendisi yeniden açar). Ağ saat
    // ilerletilmeden önce kapanır ve senaryo sonuna dek açılmaz; saat imha onayından hemen önce bir kez daha ölçülür.
    expect(akis.filter((adim) => adim.startsWith('ag-'))).toEqual(['ag-kapat']);
    expect(akis.indexOf('ag-kapat')).toBeLessThan(akis.indexOf('saat:(Saklama-Ileri-Dakika $SaklamaAy)'));
    const govde = /^function Senaryo-K13 \{[\s\S]*?^\}$/m.exec(oku('vm-kabul.ps1'))?.[0] ?? '';
    expect(govde).toContain(
      "$hala = Saat-Kalici-Olcutu $ileri['sonra'] $simdi $ileri['sayac'].Elapsed.TotalSeconds $SaatKaymaSiniriSn",
    );
  });

  it('vm-kabul.ps1 sabitleri ürünle uyumludur: gece işleri, en kısa saklama süresi, açılış sınırı, tören saat sıçramaları', () => {
    const metin = oku('vm-kabul.ps1');
    const [, isler = ''] = /^\$GeceIsleri = @\(([^)]*)\)$/m.exec(metin) ?? [];
    expect(isler.split(',').map((ad) => ad.trim().replace(/'/g, ''))).toEqual(SESSIZ_ISLER.map((is) => is.ad));
    // KVKK ekranındaki saklama süresi alanının en küçük değeri (ay).
    const kvkk = fs.readFileSync(path.resolve(import.meta.dirname, '..', '..', 'web', 'src', 'routes', 'settings', 'kayit', 'kvkk.tsx'), 'utf8');
    const [, enAz] = /id="saklama-sure"[^>]*?min=\{(\d+)\}/s.exec(kvkk) ?? [];
    expect(metin).toMatch(new RegExp(`^\\$SaklamaAy = ${enAz}$`, 'm'));
    expect(metin).toMatch(/^\$AcilisSuresiSiniriMs = 5000$/m);
    // K-12: kura-kur'un tören dakikası (en çok 11) ilk sıçramayla geçer; ikinci sıçrama salon yolunu açar (+10 dk sonrası).
    expect(metin).toMatch(/^\$TorenIleriDk = 12$/m);
    expect(metin).toMatch(/^\$SalonIleriDk = 11$/m);
    expect(metin).toContain("if (($dakika -lt 0) -or ($dakika -ge $TorenIleriDk)) { throw ('toren-dakikasi-uymuyor ' + $dakika) }");
    // K-11: boşta kilidinin varsayılan süresi (ürün) saniye olarak; tören beklemesi onu aşmıyorsa senaryo açık hatayla durur.
    const bosta = fs.readFileSync(path.resolve(import.meta.dirname, '..', 'src', 'cekirdek', 'kilit', 'bosta.ts'), 'utf8');
    const [, dakika = ''] = /^export const VARSAYILAN_BOSTA = (\d+);$/m.exec(bosta) ?? [];
    expect(metin).toMatch(new RegExp(`^\\$BostaKilitSn = ${Number(dakika) * 60}$`, 'm'));
    expect(metin).toContain("if ($bekleme -le $BostaKilitSn) { throw ('bekleme-kilitten-kisa bekleme={0} kilit={1}' -f $bekleme, $BostaKilitSn) }");
  });

  it('vm-kabul.ps1 Bosta-Kilidi-Bekle yeni boşta kilidi satırını bekler; tam bir artışta geçer', () => {
    const sonuc = islevKos(
      'vm-kabul.ps1',
      ['Bosta-Kilidi-Bekle'],
      [
        // Günlük sayımı sırayla verilen değerleri döner; bekleme anlık geçer.
        '$script:sira = @(); $script:i = 0',
        'function Bosta-Kilidi-Sayisi { $d = $script:sira[[Math]::Min($script:i, $script:sira.Count - 1)]; $script:i++; return $d }',
        'function Start-Sleep { }',
        'function Kos($s, $sn) { $script:sira = $s; $script:i = 0; $r = Bosta-Kilidi-Bekle 3 $sn; return @($r.gecti, $r.olculen, $script:i) }',
        'ConvertTo-Json -Compress -InputObject @((Kos @(3, 3, 4) 60), (Kos @(3) 0), (Kos @(5) 60), (Kos @(4) 0))',
      ].join('\n'),
    );
    expect(sonuc).toEqual([
      [true, 'artis=1', 3],
      [false, 'artis=0', 1],
      [false, 'artis=2', 1],
      [true, 'artis=1', 1],
    ]);
  });

  it('vm-kabul.ps1 Pdf-Mi PDF başını ve sonunu ölçer, bozuk girdide düşer', () => {
    const sonuc = islevKos(
      'vm-kabul.ps1',
      ['Pdf-Mi'],
      [
        "$a = Pdf-Mi ([System.Text.Encoding]::ASCII.GetBytes('%PDF-1.7' + [char]10 + '1 0 obj' + [char]10 + '%%EOF' + [char]10))",
        "$b = Pdf-Mi ([System.Text.Encoding]::ASCII.GetBytes('<html></html>'))",
        "$c = Pdf-Mi ([System.Text.Encoding]::ASCII.GetBytes('%PDF-1.7 yarim kalmis'))",
        '$d = Pdf-Mi $null',
        'ConvertTo-Json -Compress -InputObject @(@($a.bas, $a.eof), @($b.bas, $b.eof), @($c.bas, $c.eof), @($d.bas, $d.eof, $d.olculen))',
      ].join('\n'),
    );
    expect(sonuc).toEqual([[true, true], [false, false], [true, false], [false, false, 'dosya-yok']]);
  });

  it('vm-kabul.ps1 Tanilama-Denetle ilk satırı ve kişi bilgisini ölçer, aranan değeri çıktıya yazmaz', () => {
    const ilk = 'İLK ADIM tanılama dosyası';
    expect(fs.readFileSync(path.resolve(import.meta.dirname, '..', 'src', 'cekirdek', 'tanilama', 'paket.ts'), 'utf8')).toContain(`'${ilk}'`);
    const sonuc = islevKos(
      'vm-kabul.ps1',
      ['Tanilama-Ilk-Satiri', 'Tanilama-Denetle'],
      [
        '$aranan = [ordered]@{ bilgisayar = @($veri.bilgisayar); kullanici = @($veri.kullanici, $veri.kisa); okul = @($veri.okul, $veri.parola); ogrenci = @($veri.ogrenci) }',
        '$n = [string][char]10',
        "$temiz = Tanilama-Denetle ($veri.ilk + $n + 'surum=0.0.1' + $n + 'kayit=12' + $n + 'ab') $aranan",
        "$bom = Tanilama-Denetle ([string][char]0xFEFF + $veri.ilk + [char]13 + $n + 'surum=0.0.1') $aranan",
        "$sizinti = Tanilama-Denetle ($veri.ilk + $n + 'makine=' + $veri.bilgisayar.ToLowerInvariant() + $n + 'not=' + $veri.ogrenci.ToUpperInvariant()) $aranan",
        "$yanlis = Tanilama-Denetle ('ILK ADIM tanilama dosyasi' + $n + 'x') $aranan",
        '$ilkAyni = ((Tanilama-Ilk-Satiri) -ceq $veri.ilk)',
        'ConvertTo-Json -Compress -Depth 4 -InputObject ([ordered]@{ ilkAyni = $ilkAyni; temiz = $temiz; bom = $bom; sizinti = $sizinti; yanlis = $yanlis })',
      ].join('\n'),
      { ilk, bilgisayar: 'ILKADIM-DENEME', kullanici: 'Çağlar Şimşek', kisa: 'ab', okul: 'Deneme Anaokulu', parola: 'Gizli-Deneme-Parola-7', ogrenci: 'Ayşe Yılmaz' },
    ) as Record<string, { ilkSatir: boolean; bulunan: string[]; olculen: string } | boolean>;
    expect(sonuc.ilkAyni).toBe(true);
    expect(sonuc.temiz).toMatchObject({ ilkSatir: true, bulunan: [] });
    expect(sonuc.bom).toMatchObject({ ilkSatir: true, bulunan: [] });
    expect(sonuc.sizinti).toMatchObject({ ilkSatir: true, bulunan: ['bilgisayar', 'ogrenci'] });
    expect(sonuc.yanlis).toMatchObject({ ilkSatir: false, bulunan: [] });
    const metin = JSON.stringify(sonuc).toLowerCase();
    for (const deger of ['ilkadim-deneme', 'çağlar', 'deneme anaokulu', 'gizli-deneme-parola-7', 'ayşe']) expect(metin).not.toContain(deger);
  });

  it('vm-kabul.ps1 Yazi-Degerleri ve Toren-Dakikasi adım dosyasını doğru okur', () => {
    const sonuc = islevKos(
      'vm-kabul.ps1',
      ['Al', 'Yazi-Degerleri', 'Toren-Dakikasi'],
      [
        'ConvertTo-Json -Compress -InputObject ([ordered]@{',
        '  yazi = @(Yazi-Degerleri $veri.adimlar)',
        '  dakika = Toren-Dakikasi $veri.adimlar',
        '  yok = Toren-Dakikasi $veri.yok',
        '  coklu = Toren-Dakikasi $veri.coklu',
        '})',
      ].join('\n'),
      {
        adimlar: [
          { islem: 'yaz', deger: 'Deneme Anaokulu' },
          { islem: 'yaz', deger: '2026-09-01' },
          { islem: 'tikla', deger: 'Kaydet' },
          { islem: 'yaz', deger: '{saat+7}' },
          { islem: 'yaz', deger: '{tarih+0}' },
          { islem: 'bekle' },
        ],
        yok: [{ islem: 'yaz', deger: 'Ankara' }],
        // Y7-10 kartı P2: tören saati alanı `saat` adım türüyle doldurulur; değer yine `{saat+N}`.
        coklu: [{ islem: 'yaz', deger: '{tarih+0} {saat+3}' }, { islem: 'saat', deger: '{saat+11}' }],
      },
    );
    expect(sonuc).toEqual({ yazi: ['Deneme Anaokulu'], dakika: 7, yok: -1, coklu: 11 });
  });

  it('vm-kabul.ps1 süre hesapları: tören beklemesi, süre oranı, saklama sıçraması, saat farkı, açılış süresi', () => {
    const sonuc = islevKos(
      'vm-kabul.ps1',
      ['Al', 'Toren-Bekleme-Sn', 'Sure-Orani', 'Saklama-Ileri-Dakika', 'Saat-Farki-Olcutu', 'Acilis-Suresi-Olcutu'],
      [
        "$t = '2026-12-16T10:00:00.000Z'",
        'ConvertTo-Json -Compress -InputObject ([ordered]@{',
        '  bekleme = @((Toren-Bekleme-Sn 11 100 90), (Toren-Bekleme-Sn 0 1000 90), (Toren-Bekleme-Sn 11 0.5 90))',
        '  oran = @((Sure-Orani 30 20), (Sure-Orani 20 20), (Sure-Orani 5 0), (Sure-Orani -1 5))',
        '  saklama = Saklama-Ileri-Dakika 1',
        "  saat = @(@((Saat-Farki-Olcutu $t '2026-12-16T10:12:00.400Z' 12 $true), (Saat-Farki-Olcutu $t '2026-12-16T10:11:56.000Z' 12 $true), (Saat-Farki-Olcutu $t '2026-12-16T10:12:00.400Z' 12 $false), (Saat-Farki-Olcutu $t '2026-12-16T10:11:00.000Z' 12 $true), (Saat-Farki-Olcutu $t '2026-12-16T10:14:30.000Z' 12 $true), (Saat-Farki-Olcutu 'x' 'y' 12 $true)) | ForEach-Object { $_['gecti'] })",
        '  acilis = @(@($veri.hazir | ForEach-Object { Acilis-Suresi-Olcutu $_ 5000 }) + @(Acilis-Suresi-Olcutu $null 5000) | ForEach-Object { $_[\'gecti\'] })',
        '})',
      ].join('\n'),
      { hazir: [{ kurulum: 'mevcut', sureMs: 4200 }, { kurulum: 'mevcut', sureMs: 5000 }, { kurulum: 'mevcut' }] },
    );
    expect(sonuc).toEqual({
      bekleme: [650, 0, 750],
      oran: [1.5, 1, -1, -1],
      saklama: 89280,
      saat: [true, true, false, false, false, false],
      acilis: [true, false, false, false],
    });
  });

  it('vm-kabul.ps1 Tur-Karsilastir aynı turu eşit, her farkı ve hata durumunu ayrı sayar', () => {
    const kayit = [
      { adres: '/panel', baslik: 'Genel Durum', hataDurumu: false, metinSayisi: 40 },
      { adres: '/ogrenciler', baslik: 'Öğrenciler', hataDurumu: false, metinSayisi: 12 },
    ];
    const sonuc = islevKos(
      'vm-kabul.ps1',
      ['Al', 'Tur-Karsilastir'],
      [
        "$ozet = { param($r) '{0}/{1}' -f $r['esit'], $r['hatali'] }",
        'ConvertTo-Json -Compress -InputObject @(',
        '  (& $ozet (Tur-Karsilastir $veri.a $veri.a)),',
        '  (& $ozet (Tur-Karsilastir $veri.a $veri.metin)),',
        '  (& $ozet (Tur-Karsilastir $veri.a $veri.eksik)),',
        '  (& $ozet (Tur-Karsilastir $veri.a $veri.kisa)),',
        '  (& $ozet (Tur-Karsilastir $veri.bos $veri.bos)),',
        '  (& $ozet (Tur-Karsilastir $veri.hatali $veri.hatali))',
        ')',
      ].join('\n'),
      {
        a: kayit,
        metin: [kayit[0], { ...kayit[1], metinSayisi: 11 }],
        eksik: [kayit[0], { adres: '/ogrenciler', baslik: 'Öğrenciler', hataDurumu: false }],
        kisa: [kayit[0]],
        bos: [],
        hatali: [kayit[0], { ...kayit[1], hataDurumu: true }],
      },
    );
    expect(sonuc).toEqual(['True/0', 'False/0', 'False/0', 'False/0', 'False/0', 'True/2']);
  });

  it('vm-kabul.ps1 gece işi farkı, kova sayımı, silinme ve evrak karşılaştırması bozuk girdide düşer', () => {
    const adlar = ['child-photos\\ef\\3', 'documents\\ab\\1', 'documents\\cd\\2', '.gecici\\x', 'generated\\gh\\4'];
    const sonuc = islevKos(
      'vm-kabul.ps1',
      ['Is-Farki-Olcutu', 'Kova-Sayilari', 'Ad-Farki', 'Silinme-Olcutu', 'Evrak-Adlari', 'Evrak-Karsilastir'],
      [
        '$once = [ordered]@{ a = 1; b = 0; c = 2 }',
        '$sonra = [ordered]@{ a = 2; b = 1; c = 3 }',
        '$eksik = [ordered]@{ a = 2; b = 1; c = 2 }',
        '$fazla = [ordered]@{ a = 3; b = 1; c = 3 }',
        '$kova = Kova-Sayilari $veri.adlar',
        '$evrak = @(Evrak-Adlari $veri.adlar)',
        '$var = Evrak-Karsilastir $evrak $veri.adlar',
        "$yok = Evrak-Karsilastir $evrak @('generated\\gh\\4')",
        'ConvertTo-Json -Compress -InputObject ([ordered]@{',
        '  is = @(@((Is-Farki-Olcutu $once $sonra 1), (Is-Farki-Olcutu $once $eksik 1), (Is-Farki-Olcutu $once $fazla 1), (Is-Farki-Olcutu $sonra $sonra 0), (Is-Farki-Olcutu ([ordered]@{}) $sonra 0)) | ForEach-Object { $_[\'gecti\'] })',
        "  kova = (@($kova.Keys | Sort-Object | ForEach-Object { $_ + '=' + $kova[$_] }) -join ' ')",
        "  silinme = @(@((Silinme-Olcutu @('a', 'b', 'c') @('a', 'b') @('c')), (Silinme-Olcutu @('a', 'b', 'c') @('a') @('c')), (Silinme-Olcutu @('a', 'b', 'c') @('a', 'b') @('b', 'c')), (Silinme-Olcutu @('a', 'b', 'c') @('a', 'b', 'd') @('c')), (Silinme-Olcutu @('a', 'b', 'c') @('a', 'b') @())) | ForEach-Object { $_['gecti'] })",
        "  evrak = ('{0} {1}' -f $var['olculen'], $yok['olculen'])",
        '})',
      ].join('\n'),
      { adlar },
    );
    expect(sonuc).toEqual({
      is: [true, false, false, true, false],
      kova: 'child-photos=1 documents=2 generated=1',
      silinme: [true, false, false, false, false],
      evrak: 'evrak=3 belge=2 diskte=3 evrak=3 belge=2 diskte=0',
    });
  });

  it('misafir-senaryo.ps1 misafir ölçütü üç koşulu birlikte ister; bu bilgisayar misafir sayılmaz', () => {
    // Misafir-Engeli yalnız okur (bilgisayar adı, donanım modeli, Hyper-V misafir anahtarı); saat ya da ağ komutu koşulmaz.
    const sonuc = islevKos(
      'misafir-senaryo.ps1',
      ['Misafir-Engeli-Hesapla', 'Misafir-Engeli', 'Izinli-Yol'],
      [
        "$kokler = @('C:\\ProgramData\\IlkAdim', 'C:\\IlkAdimDeneme')",
        'ConvertTo-Json -Compress -InputObject ([ordered]@{',
        "  engel = @((Misafir-Engeli-Hesapla 'ILKADIM-DENEME' 'Virtual Machine' $true), (Misafir-Engeli-Hesapla 'GELISTIRME-PC' 'Virtual Machine' $true), (Misafir-Engeli-Hesapla 'ILKADIM-DENEME' 'Precision 7960 Tower' $true), (Misafir-Engeli-Hesapla 'ILKADIM-DENEME' 'Virtual Machine' $false), (Misafir-Engeli-Hesapla '' '' $false))",
        '  buBilgisayar = Misafir-Engeli',
        "  yol = @((Izinli-Yol 'C:\\ProgramData\\IlkAdim\\dosyalar' $kokler), (Izinli-Yol 'c:\\programdata\\ilkadim\\' $kokler), (Izinli-Yol 'C:\\IlkAdimDeneme\\durum\\..\\adim' $kokler), (Izinli-Yol 'C:\\ProgramData\\IlkAdim\\..\\..\\Windows\\System32' $kokler), (Izinli-Yol 'C:\\ProgramData\\IlkAdimBaska' $kokler), (Izinli-Yol 'C:\\Users' $kokler), (Izinli-Yol '' $kokler))",
        '})',
      ].join('\n'),
    ) as { engel: string[]; buBilgisayar: string; yol: (string | null)[] };
    expect(sonuc.engel).toEqual(['', 'misafir-degil ad', 'misafir-degil model', 'misafir-degil kvp', 'misafir-degil ad,model,kvp']);
    expect(sonuc.buBilgisayar).toMatch(/^misafir-degil /);
    expect(sonuc.yol).toEqual([
      'C:\\ProgramData\\IlkAdim\\dosyalar',
      'c:\\programdata\\ilkadim',
      'C:\\IlkAdimDeneme\\adim',
      null,
      null,
      null,
      null,
    ]);
  });

  it('saati ve ağı değiştiren komutlar yalnız misafir betiğinde, misafir ölçütünün arkasındadır (G4)', () => {
    // Her betikte bu komutların hangi işlevde geçtiği ve işlevin ilk iki deyiminin misafir engeli olup olmadığı.
    const betik = [
      "$yasak = @('Set-Date', 'Set-Service', 'Stop-Service', 'Start-Service', 'Restart-Service', 'Enable-NetAdapter', 'Disable-NetAdapter', 'Restart-NetAdapter', 'Set-NetAdapter', 'w32tm', 'w32tm.exe', 'netsh', 'netsh.exe')",
      '$satirlar = New-Object System.Collections.Generic.List[string]; $hata = 0',
      'foreach ($dosya in $args) {',
      '  $h = $null; $e = $null',
      '  $ast = [System.Management.Automation.Language.Parser]::ParseFile($dosya, [ref]$h, [ref]$e); $hata += $e.Count',
      '  foreach ($k in @($ast.FindAll({ param($d) ($d -is [System.Management.Automation.Language.CommandAst]) -and ($yasak -contains $d.GetCommandName()) }.GetNewClosure(), $true))) {',
      '    $f = $k.Parent; while (($null -ne $f) -and -not ($f -is [System.Management.Automation.Language.FunctionDefinitionAst])) { $f = $f.Parent }',
      "    $islevAdi = ''; $korumali = $false",
      '    if ($null -ne $f) {',
      '      $islevAdi = $f.Name; $d = @($f.Body.EndBlock.Statements)',
      "      $korumali = (($d.Count -ge 3) -and ($d[0].Extent.Text -eq '$engel = Misafir-Engeli') -and ($d[1] -is [System.Management.Automation.Language.IfStatementAst]) -and ($d[1].Clauses[0].Item1.Extent.Text -eq '$engel -ne ''''') -and (@($d[1].Clauses[0].Item2.FindAll({ param($x) $x -is [System.Management.Automation.Language.ReturnStatementAst] }, $true)).Count -ge 1) -and ($k.Extent.StartOffset -gt $d[1].Extent.EndOffset))",
      '    }',
      "    $satirlar.Add(([System.IO.Path]::GetFileName($dosya) + ':' + $islevAdi + ':' + $k.GetCommandName() + ':' + $korumali))",
      '  }',
      '}',
      'ConvertTo-Json -Compress -InputObject ([ordered]@{ hata = $hata; komutlar = @($satirlar.ToArray() | Sort-Object) })',
    ].join('\n');
    const cikti = execFileSync('powershell.exe', ['-NoProfile', '-Command', `& { ${betik} }`, ...BETIKLER.map((ad) => path.join(VM, ad))], {
      encoding: 'utf8',
    }).trim();
    expect(JSON.parse(cikti)).toEqual({
      hata: 0,
      komutlar: [
        'misafir-senaryo.ps1:Komut-Ag:Disable-NetAdapter:True',
        'misafir-senaryo.ps1:Komut-Ag:Enable-NetAdapter:True',
        'misafir-senaryo.ps1:Komut-SaatIlerlet:Set-Date:True',
        'misafir-senaryo.ps1:Komut-SaatIlerlet:Set-Service:True',
        'misafir-senaryo.ps1:Komut-SaatIlerlet:Stop-Service:True',
      ],
    });
    // Komut satırı dizesi içinde de (görev dosyası, cmd) geçmez: yalnız misafir betiği bu adları anar.
    for (const ad of BETIKLER.filter((b) => b !== 'misafir-senaryo.ps1')) {
      expect(oku(ad)).not.toMatch(/Set-Date|Set-Service|Stop-Service|NetAdapter|w32tm|netsh|w32time|vmictimesync|\bdate \/|\btime \//i);
    }
  });

  it('vm-kabul.ps1 saat ve ağ komutunu yalnız tek işlevden, tek denemeyle çağırır', () => {
    // Misafir 'saat-ilerlet' yalnız Saat-Ilerlet'te, Misafir 'ag' yalnız Ag-Ayarla'da; yeniden deneme saati iki kez ileri alabilir.
    const betik = [
      '$h = $null; $e = $null',
      '$ast = [System.Management.Automation.Language.Parser]::ParseFile($args[0], [ref]$h, [ref]$e)',
      '$satirlar = New-Object System.Collections.Generic.List[string]',
      "foreach ($k in @($ast.FindAll({ param($d) ($d -is [System.Management.Automation.Language.CommandAst]) -and ($d.GetCommandName() -eq 'Misafir') -and ($d.CommandElements.Count -ge 2) -and ($d.CommandElements[1] -is [System.Management.Automation.Language.StringConstantExpressionAst]) -and (@('saat-ilerlet', 'ag') -contains $d.CommandElements[1].Value) }, $true))) {",
      '  $f = $k.Parent; while (($null -ne $f) -and -not ($f -is [System.Management.Automation.Language.FunctionDefinitionAst])) { $f = $f.Parent }',
      "  $islevAdi = ''; if ($null -ne $f) { $islevAdi = $f.Name }",
      "  $satirlar.Add(($k.CommandElements[1].Value + ':' + $islevAdi + ':' + (@($k.CommandElements | Select-Object -Skip 2 | ForEach-Object { $_.Extent.Text }) -join ' ')))",
      '}',
      "$metin = [System.IO.File]::ReadAllText($args[0]); $ham = ([regex]::Matches($metin, '''(saat-ilerlet|ag)''')).Count",
      'ConvertTo-Json -Compress -InputObject ([ordered]@{ hata = $e.Count; ham = $ham; cagrilar = @($satirlar.ToArray() | Sort-Object) })',
    ].join('\n');
    const cikti = execFileSync('powershell.exe', ['-NoProfile', '-Command', `& { ${betik} }`, path.join(VM, 'vm-kabul.ps1')], {
      encoding: 'utf8',
    }).trim();
    expect(JSON.parse(cikti)).toEqual({
      hata: 0,
      ham: 2,
      cagrilar: ["ag:Ag-Ayarla:@{ acik = $Acik } 90 1", "saat-ilerlet:Saat-Ilerlet:@{ dakika = $Dakika } 120 1"],
    });
    expect(oku('vm-oturum-olcum.ps1')).not.toMatch(/'(saat-ilerlet|ag)'/);
  });

  // K-13 provası: büyük sıçrama birkaç saniye içinde geri alındı. Her sıçramadan en az SaatKaliciSn sonra misafir saati
  // ana makinenin geçen süresiyle karşılaştırılır; kalmadıysa senaryo `saat-geri-dondu` hatasıyla durur (K-12, K-13).
  it('vm-kabul.ps1 Saat-Ilerlet sıçramanın kalıcılığını ölçer, geri dönüşte senaryoyu durdurur', () => {
    const metin = oku('vm-kabul.ps1');
    expect(metin).toMatch(/^\$SaatKaliciSn = 15$/m);
    expect(metin).toMatch(/^\$SaatKaymaSiniriSn = 60$/m);
    const [govde = ''] = /^function Saat-Ilerlet\([^)]*\) \{[\s\S]*?^\}$/m.exec(metin) ?? [];
    const sira = [
      '$m = Misafir ',
      '$gecen = [System.Diagnostics.Stopwatch]::StartNew()',
      'Start-Sleep -Seconds $SaatKaliciSn',
      "$simdi = [string](Al (Misafir 'oturum' $null 30) 'saat')",
      "$kalici = Saat-Kalici-Olcutu ([string](Al $m 'sonra')) $simdi $gecen.Elapsed.TotalSeconds $SaatKaymaSiniriSn",
      "if (-not $kalici['gecti']) { throw ('saat-geri-dondu ' + $kalici['olculen']) }",
    ].map((parca) => govde.indexOf(parca));
    expect(sira.every((konum) => konum >= 0)).toBe(true);
    expect([...sira].sort((a, b) => a - b)).toEqual(sira);
    // Üç sıçrama da Saat-Ilerlet'ten geçer (K-12 iki, K-13 bir).
    expect(akisOku('Senaryo-K12').akis.filter((adim) => adim.startsWith('saat:'))).toEqual(['saat:$TorenIleriDk', 'saat:$SalonIleriDk']);
    expect(akisOku('Senaryo-K13').akis.filter((adim) => adim.startsWith('saat:'))).toEqual(['saat:(Saklama-Ileri-Dakika $SaklamaAy)']);
  });

  it('vm-kabul.ps1 Saat-Kalici-Olcutu kalan sıçramayı geçirir, büyük ve küçük geri dönüşü ve bozuk girdiyi düşürür', () => {
    const sonuc = islevKos(
      'vm-kabul.ps1',
      ['Saat-Kalici-Olcutu'],
      [
        "$s = '2027-02-15T10:00:00.000Z'",
        '$r = @(',
        "  (Saat-Kalici-Olcutu $s '2027-02-15T10:00:17.000Z' 16.2 60),",
        "  (Saat-Kalici-Olcutu $s '2026-12-16T12:43:59.000Z' 16 60),",
        "  (Saat-Kalici-Olcutu $s '2027-02-15T09:48:16.000Z' 16 60),",
        "  (Saat-Kalici-Olcutu $s '2027-02-15T10:01:30.000Z' 16 60),",
        "  (Saat-Kalici-Olcutu 'x' 'y' 16 60)",
        ')',
        "ConvertTo-Json -Compress -InputObject ([ordered]@{ gecti = @($r | ForEach-Object { $_['gecti'] }); ilk = $r[0]['olculen']; geri = $r[2]['olculen'] })",
      ].join('\n'),
    );
    expect(sonuc).toEqual({
      gecti: [true, false, false, false, false],
      ilk: 'kaymaSn=0.8 gecenSn=16.2',
      geri: 'kaymaSn=-720 gecenSn=16',
    });
  });

  it('vm-kabul.ps1 Eski-Surec-Olcutu süreci numara ve başlama zamanıyla tanır; okunamayan başlama zamanı geçirmez (K-6)', () => {
    // Girdi dis-olcum yanıtının surecBaslangiclari alanı; baslangic UTC tick (metin), okunamazsa null.
    const olcum = (postgres: [number, string | null][], postgrest: [number, string | null][] = []) => ({
      surecBaslangiclari: {
        postgres: postgres.map(([numara, baslangic]) => ({ numara, baslangic })),
        postgrest: postgrest.map(([numara, baslangic]) => ({ numara, baslangic })),
      },
    });
    const sonuc = islevKos(
      'vm-kabul.ps1',
      ['Al', 'Eski-Surec-Olcutu'],
      "ConvertTo-Json -Compress -InputObject @(@($veri) | ForEach-Object { $r = Eski-Surec-Olcutu $_.once $_.sonra; [ordered]@{ gecti = $r['gecti']; olculen = $r['olculen'] } })",
      [
        // Aynı numara, farklı başlama zamanı: numara yeni kümenin sürecine yeniden verilmiş.
        { once: olcum([[11100, '100'], [9328, '90']]), sonra: olcum([[11100, '200']]) },
        // Aynı numara, aynı başlama zamanı: eski süreç gerçekten yaşıyor.
        { once: olcum([[11100, '100']]), sonra: olcum([[11100, '100'], [9000, '300']]) },
        { once: olcum([], [[9400, '110']]), sonra: olcum([], [[9400, '110']]) },
        // Farklı numaralar.
        { once: olcum([[9328, '100']], [[9400, '110']]), sonra: olcum([[11100, '200']], [[9500, '210']]) },
        // Okunamayan başlama zamanı, önce ya da sonra.
        { once: olcum([[9328, null]]), sonra: olcum([[11100, '200']]) },
        { once: olcum([[9328, '100']]), sonra: olcum([[11100, null]]) },
        // Boş ölçüm: önce süreç yok, alan eksik ya da sonra süreç yok (yeni küme çalışmıyor).
        { once: olcum([]), sonra: olcum([[11100, '200']]) },
        { once: {}, sonra: olcum([[11100, '200']]) },
        { once: olcum([[9328, '100']]), sonra: olcum([]) },
      ],
    );
    expect(sonuc).toEqual([
      { gecti: true, olculen: 'eski=2 kalan=0 okunamayan=0' },
      { gecti: false, olculen: 'eski=1 kalan=1 okunamayan=0' },
      { gecti: false, olculen: 'eski=1 kalan=1 okunamayan=0' },
      { gecti: true, olculen: 'eski=2 kalan=0 okunamayan=0' },
      { gecti: false, olculen: 'eski=1 kalan=0 okunamayan=1' },
      { gecti: false, olculen: 'eski=1 kalan=0 okunamayan=1' },
      { gecti: false, olculen: 'eski=0 kalan=0 okunamayan=0' },
      { gecti: false, olculen: 'eski=0 kalan=0 okunamayan=0' },
      { gecti: false, olculen: 'eski=1 kalan=0 okunamayan=0' },
    ]);
    const govde = /^function Senaryo-K6 \{[\s\S]*?^\}$/m.exec(oku('vm-kabul.ps1'))?.[0] ?? '';
    expect(govde).toContain("$kalan = Eski-Surec-Olcutu $once $sonra");
    expect(govde).toContain("Olc 'eski-postgres-postgrest' $kalan['olculen'] $kalan['gecti'] '0'");
    expect(oku('vm-kabul.ps1')).not.toContain('surecNumaralari');
  });

  it('misafir-senaryo.ps1 dis-olcum süreçlerin başlama zamanını döndürür; okunamazsa null', () => {
    const misafir = oku('misafir-senaryo.ps1');
    const govde = /^function Komut-DisOlcum \{[\s\S]*?^\}$/m.exec(misafir)?.[0] ?? '';
    expect(govde).toContain('$baslangiclar[$ad] = [object[]]@($liste | ForEach-Object { [ordered]@{ numara = [int]$_.Id; baslangic = (Surec-Baslangici $_) } })');
    expect(govde).toContain('surecBaslangiclari = $baslangiclar');
    expect(misafir).not.toContain('surecNumaralari');
    expect(govde).not.toContain('$numaralar');
    const sonuc = islevKos(
      'misafir-senaryo.ps1',
      ['Surec-Baslangici'],
      [
        '$okunur = [pscustomobject]@{ StartTime = [DateTime]::new(2026, 12, 16, 18, 14, 39, 998, [DateTimeKind]::Utc) }',
        '$bos = [pscustomobject]@{ StartTime = $null }',
        "$yasak = New-Object psobject; Add-Member -InputObject $yasak -MemberType ScriptProperty -Name StartTime -Value { throw 'Access is denied' }",
        'ConvertTo-Json -Compress -InputObject @((Surec-Baslangici $okunur), (Surec-Baslangici $bos), (Surec-Baslangici $yasak))',
      ].join('\n'),
    );
    expect(sonuc).toEqual([String(new Date(Date.UTC(2026, 11, 16, 18, 14, 39, 998)).getTime() * 10000 + 621355968000000000), null, null]);
  });

  it('misafir-senaryo.ps1 klasor-ozet, saat-ilerlet ve ag komutlarını tanır; dosya-oku bütün dosya özetini verir', () => {
    const misafir = oku('misafir-senaryo.ps1');
    for (const [komut, islev] of [['klasor-ozet', 'Komut-KlasorOzet'], ['saat-ilerlet', 'Komut-SaatIlerlet'], ['ag', 'Komut-Ag']]) {
      expect(misafir).toContain(`'${komut}' { $sonuc = ${islev} }`);
      expect(misafir).toMatch(new RegExp(`^#\\s+${komut}\\s`, 'm'));
    }
    // Y8-6 kartı P2: kurulum klasörü, güncelleme önbelleği ve nişan klasörü de okunur (VB-5).
    expect(misafir).toMatch(/^\$OzetKokleri = @\(\$VeriKoku, \$Kok, \$KurulumKoku, \$OnbellekKoku, \$BaskaKok\)$/m);
    expect(misafir).toMatch(/^\$EsitlemeHizmetleri = @\('vmictimesync', 'w32time'\)$/m);
  });

  it('klasor-ozet izinli köklerin dışını okumaz', () => {
    // Yalnız okuyan komut: geçici klasör izinli köklerin dışındadır, komut "yol-izinsiz" döner.
    const kok = fs.mkdtempSync(path.join(os.tmpdir(), 'ilkadimbekci'));
    try {
      fs.writeFileSync(path.join(kok, 'a.txt'), 'x');
      const parametre = path.join(kok, 'parametre.json');
      fs.writeFileSync(parametre, JSON.stringify({ yol: kok }));
      const cikti = execFileSync(
        'powershell.exe',
        ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', "& { & $args[0] 'klasor-ozet' ([System.IO.File]::ReadAllText($args[1])) }", path.join(VM, 'misafir-senaryo.ps1'), parametre],
        { encoding: 'utf8' },
      ).trim();
      const son = cikti.split(/\r?\n/).filter((s) => s.startsWith('{')).at(-1) ?? '{}';
      expect(JSON.parse(son)).toMatchObject({ komut: 'klasor-ozet', var: false, dosyaSayisi: 0, hata: 'yol-izinsiz' });
    } finally {
      fs.rmSync(kok, { recursive: true, force: true });
    }
  });

  // ---- Y8-6 kartı P2 (VB-2 … VB-7) ----

  it('VB-2 vm-kabul.ps1 kurucu adını package.json sürümünden üretir; elle yazılmış sürüm yoktur', () => {
    const metin = oku('vm-kabul.ps1');
    expect(metin).not.toMatch(/IlkAdim-Kurulum-\d/);
    expect(metin).toMatch(/^\$KurucuAdi = Kurucu-Adi \$PaketJson$/m);
    expect(metin).toMatch(/^\$SonrakiSurum = Sonraki-Surum \(Paket-Surumu \$PaketJson\)$/m);
    expect(metin).toMatch(/^\$SonrakiKurucuAdi = Kurucu-Dosya-Adi \$SonrakiSurum$/m);
    const sonuc = islevKos(
      'vm-kabul.ps1',
      ['Paket-Surumu', 'Kurucu-Dosya-Adi', 'Kurucu-Adi'],
      "ConvertTo-Json -Compress -InputObject @(@($veri) | ForEach-Object { try { Kurucu-Adi $_ } catch { 'HATA ' + $_.Exception.Message } })",
      ['{"name":"@anaokulu/desktop","version":"0.9.0"}', '{"version":"1.2.30"}', '{bozuk', '{"name":"x"}', '{"version":"1.2"}', '{"version":"v1.2.3"}'],
    );
    expect(sonuc).toEqual([
      'IlkAdim-Kurulum-0.9.0.exe',
      'IlkAdim-Kurulum-1.2.30.exe',
      'HATA paket-json-bozuk',
      'HATA surum-gecersiz',
      'HATA surum-gecersiz',
      'HATA surum-gecersiz',
    ]);
  });

  it('VB-2 Sonraki-Surum ile sonrakiSurum aynı beş girdide aynı sonucu verir', () => {
    const girdiler = ['0.9.0', '0.9.9', '1.0.41', '1.2', 'v1.2.3'];
    const tsSonucu = girdiler.map((girdi) => {
      try {
        return sonrakiSurum(girdi);
      } catch (hata) {
        return `HATA ${(hata as Error).message}`;
      }
    });
    const psSonucu = islevKos(
      'vm-kabul.ps1',
      ['Sonraki-Surum'],
      "ConvertTo-Json -Compress -InputObject @(@($veri) | ForEach-Object { try { Sonraki-Surum $_ } catch { 'HATA ' + $_.Exception.Message } })",
      girdiler,
    );
    expect(tsSonucu).toEqual(['0.9.1', '0.9.10', '1.0.42', 'HATA surum-gecersiz', 'HATA surum-gecersiz']);
    expect(psSonucu).toEqual(tsSonucu);
  });

  it('Y8-10 A3 Deneme-Surumu ile denemeSurumu aynı girdide aynı sonucu verir (goclu +3, bozuk +2, yavas +1)', () => {
    const girdiler = ['0.9.0', '0.9.1', '1.0.41', '1.2'].flatMap((surum) =>
      (['goclu', 'bozuk', 'yavas'] as const).map((tur) => ({ surum, tur })),
    );
    const tsSonucu = girdiler.map(({ surum, tur }) => {
      try {
        return denemeSurumu(surum, tur);
      } catch (hata) {
        return `HATA ${(hata as Error).message}`;
      }
    });
    const psSonucu = islevKos(
      'vm-kabul.ps1',
      ['Sonraki-Surum', 'Deneme-Surumu'],
      "ConvertTo-Json -Compress -InputObject @(@($veri) | ForEach-Object { try { Deneme-Surumu $_.surum $_.tur } catch { 'HATA ' + $_.Exception.Message } })",
      girdiler,
    );
    expect(tsSonucu.slice(0, 3)).toEqual(['0.9.3', '0.9.2', '0.9.1']);
    expect(psSonucu).toEqual(tsSonucu);
  });

  it('Y8-10 A3 eksik deneme kurucusu ön koşuldur: goclu-kurucu-yok, bozuk-kurucu-yok, yavas-kurucu-yok; yalnız onu isteyen senaryoda', () => {
    const kok = fs.mkdtempSync(path.join(os.tmpdir(), 'ilkadimbekci'));
    try {
      const kos = (): unknown =>
        islevKos(
          'vm-kabul.ps1',
          ['Paket-Surumu', 'Kurucu-Dosya-Adi', 'Sonraki-Surum', 'Deneme-Surumu', 'Deneme-Kurucusu', 'Deneme-Onkosulu'],
          [
            '$script:MasaustuKoku = $veri.kok; $PaketJson = $veri.paket',
            "ConvertTo-Json -Compress -InputObject @(@($veri.secimler) | ForEach-Object { try { Deneme-Onkosulu @([string]$_ -split ','); 'tamam' } catch { $_.Exception.Message } })",
          ].join('\n'),
          { kok, paket: '{"version":"0.9.1"}', secimler: ['K-18', 'K-19', 'K-23', 'K-17,K-20', 'K-17,K-19'] },
        );
      expect(kos()).toEqual([
        'onkosul goclu-kurucu-yok',
        'onkosul bozuk-kurucu-yok',
        'onkosul yavas-kurucu-yok',
        'tamam',
        'onkosul bozuk-kurucu-yok',
      ]);
      // Kart A1'in yolları: .bin/paket-<tür>/IlkAdim-Kurulum-<sürüm>.exe
      for (const [tur, surum] of [['goclu', '0.9.4'], ['bozuk', '0.9.3'], ['yavas', '0.9.2']]) {
        fs.mkdirSync(path.join(kok, '.bin', `paket-${tur}`), { recursive: true });
        fs.writeFileSync(path.join(kok, '.bin', `paket-${tur}`, `IlkAdim-Kurulum-${surum}.exe`), '');
      }
      expect(kos()).toEqual(['tamam', 'tamam', 'tamam', 'tamam', 'tamam']);
    } finally {
      fs.rmSync(kok, { recursive: true, force: true });
    }
    expect(oku('vm-kabul.ps1')).toMatch(/^ {4}Deneme-Onkosulu \$secilen$/m);
  });

  // K-14 … K-20'de izlenen ek işlevler (akisOku `ek`).
  const KURULUM_AKISI = [
    'Kurulum-Baslat',
    'Kurulum-Sonucu',
    'Kurulum-Izleri',
    'Klasor-Ozeti',
    'Program-Acildi',
    'Kur',
    'Sonraki-Hazirla',
    'Surucu-Iletileri',
    'Son-Acilis-Surumu',
  ];

  it('VB-3 vm-kabul.ps1 K-14: elle kurulum, lisans sayfası kimlikle okunur ve kabul edilir, sonra geçme koşulları', () => {
    const { hata, islev, akis } = akisOku('Senaryo-K14', KURULUM_AKISI);
    expect([hata, islev]).toEqual([0, 1]);
    expect(akis).toEqual([
      'baslat:kur-etkilesimli',
      'surucu:lisans-sayfasi', 'kos:lisans.json@$KurucuSurecAdi',
      'kurulum-sonucu',
      'program-acildi',
      'kurulum-izleri',
      'olc:lisans-kurulumu',
      'olc:uac-istemi',
    ]);
  });

  it('VB-3 vm-kabul.ps1 K-15: açıkken ret kaldırmadan önce; özetler kaldırmadan önce ve sonra; yeniden kurulumda veri yerinde', () => {
    const { hata, islev, akis } = akisOku('Senaryo-K15', KURULUM_AKISI);
    expect([hata, islev]).toEqual([0, 1]);
    expect(akis).toEqual([
      'ilk-acilis',
      'surucu:ogrenci-kur', 'kos:ogrenci-kur.json',
      // Program açıkken: özetler, kaldırıcı (şablon sorusu, M2-1), çıkış kodu 2, kurulum klasörü aynı, veri silinmedi.
      'ozet:$KurulumKlasoru', 'ozet:$VeriKoku',
      'baslat:kaldir',
      'surucu:acikken-kaldirma', 'kos:kaldir-acik.json@$KaldiriciSurecAdi',
      'kurulum-sonucu', 'olc:acikken-cikis-kodu',
      'ozet:$KurulumKlasoru', 'olc:acikken-kurulum-klasoru-ayni',
      'ozet:$VeriKoku', 'olc:acikken-veri-ust-duzey-ayni',
      // Program kapalıyken: özet ve önbellek, kaldırıcı (şablon sorusu, M2-2 Hayır, M2-4), sonra ölçütler.
      'kapat-ve-bekle',
      'ozet:$VeriKoku',
      'kurulum-izleri', 'olc:onbellek-dolu',
      'baslat:kaldir',
      'surucu:kaldirma-veri-kalsin', 'kos:kaldir-veri-kalsin.json@$KaldiriciSurecAdi',
      'kurulum-sonucu', 'kurulum-izleri', 'olc:kaldirma',
      'ozet:$VeriKoku', 'olc:veri-koku-ayni',
      'surucu-iletileri', 'olc:son-ileti-veri-koku',
      // Yeniden sessiz kurulum ve açılış: aynı parola, kayıt yerinde, kurtarmasız.
      'kur', 'olc:yeniden-kurulum-kodu',
      'kilit:yeniden', 'surucu:yeniden-kilit',
      'surucu:kayit-yerinde', 'kos:ogrenci-denetim.json',
      'olc:kurtarmasiz-acildi',
      'olc:uac-istemi',
    ]);
  });

  it('VB-3 vm-kabul.ps1 K-16: bağlantı ve nişan kaldırmadan önce; ek tur (Evet, Hayır) veriyi korur; iki onayla veri silinir', () => {
    const { hata, islev, akis } = akisOku('Senaryo-K16', KURULUM_AKISI);
    expect([hata, islev]).toEqual([0, 1]);
    expect(akis).toEqual([
      'ilk-acilis',
      'surucu:ogrenci-kur', 'kos:ogrenci-kur.json',
      'kapat-ve-bekle',
      'misafir:baglanti-kur', 'olc:baglanti-kuruldu',
      'ozet:$YedeklerDizini', 'ozet:$NisanDizini',
      // Ek tur önce (veri yerindeyken): şablon sorusu, M2-2 Evet, M2-3 Hayır, M2-4.
      'ozet:$VeriKoku',
      'baslat:kaldir',
      'surucu:kaldirma-vazgec', 'kos:kaldir-vazgec.json@$KaldiriciSurecAdi',
      'kurulum-sonucu', 'olc:vazgec-cikis-kodu',
      'ozet:$VeriKoku', 'olc:vazgec-veri-koku-ayni',
      // Yeniden kurulum, sonra şablon sorusu, M2-2 Evet, M2-3 Evet, M2-5.
      'kur', 'olc:yeniden-kurulum-kodu',
      'baslat:kaldir',
      'surucu:kaldirma-veri-sil', 'kos:kaldir-veri-sil.json@$KaldiriciSurecAdi',
      'kurulum-sonucu', 'kurulum-izleri', 'olc:kaldirma',
      'ozet:$VeriKoku', 'ozet:$YedeklerDizini', 'ozet:$NisanDizini', 'olc:veri-silindi-yedek-ve-nisan-kaldi',
      'olc:uac-istemi',
    ]);
  });

  it('VB-3 vm-kabul.ps1 K-17: güncelleme kurucusu, kendiliğinden açılış, sürüm ve veri; sonra sessiz kaldırma', () => {
    const { hata, islev, akis } = akisOku('Senaryo-K17', KURULUM_AKISI);
    expect([hata, islev]).toEqual([0, 1]);
    expect(akis).toEqual([
      'sonraki-hazirla',
      'ilk-acilis',
      'surucu:ogrenci-kur', 'kos:ogrenci-kur.json',
      'surucu:dosya-yukle', 'kos:dosya-yukle.json',
      'kapat-ve-bekle',
      'ozet:$DosyalarDizini', 'ozet:$YedeklerDizini',
      'baslat:guncelle',
      'kurulum-sonucu',
      'program-acildi', 'olc:kendiliginden-acildi',
      'surucu:guncel-kilit', 'kos:kilit-panel.json',
      'son-acilis-surumu', 'olc:guncelleme',
      'surucu:kayit-yerinde', 'kos:ogrenci-denetim.json',
      'olc:kurtarmasiz-acildi',
      'kurulum-izleri', 'olc:onbellek-duruyor',
      'kapat-ve-bekle',
      'ozet:$DosyalarDizini', 'olc:dosyalar-korundu',
      'ozet:$YedeklerDizini', 'olc:yedekler-korundu',
      'ozet:$VeriKoku',
      'baslat:kaldir-sessiz',
      'kurulum-sonucu', 'kurulum-izleri', 'olc:sessiz-kaldirma',
      'ozet:$VeriKoku', 'olc:veri-koku-ayni',
      'olc:uac-istemi',
    ]);
  });

  const DONUS_AKISI = [...KURULUM_AKISI, 'Deneme-Hazirla', 'Uygulama-Ac', 'Acilis-Kaydi', 'Goc-Yedegi-Durumlari', 'Ikili-Indir', 'Temize-Don', 'Kurulum-Kimligi'];

  it('Y8-10 vm-kabul.ps1 K-18: goclu kurucuyla güncelleme, göç öncesi yedek, üç migration, veri ve dosyalar; ikinci açılışta migration yok', () => {
    const { hata, islev, akis } = akisOku('Senaryo-K18', DONUS_AKISI);
    expect([hata, islev]).toEqual([0, 1]);
    expect(akis).toEqual([
      'deneme-hazirla',
      'ilk-acilis',
      'surucu:ogrenci-kur', 'kos:ogrenci-kur.json',
      'surucu:dosya-yukle', 'kos:dosya-yukle.json',
      'kapat-ve-bekle',
      'ozet:$DosyalarDizini', 'ozet:$YedeklerDizini',
      'baslat:guncelle',
      'kurulum-sonucu',
      'program-acildi', 'olc:kendiliginden-acildi',
      'surucu:guncel-kilit', 'kos:kilit-panel.json',
      'son-acilis-surumu', 'olc:guncelleme',
      'acilis-kaydi', 'olc:goc-uygulandi',
      'surucu:kayit-yerinde', 'kos:ogrenci-denetim.json',
      'kapat-ve-bekle',
      'ozet:$DosyalarDizini', 'olc:dosyalar-ayni',
      'ozet:$YedeklerDizini', 'goc-yedegi-durumlari', 'olc:goc-yedegi',
      'olc:yedekler-korundu',
      'surucu:yeniden-kilit', 'kilit:yeniden',
      'acilis-kaydi', 'olc:goc-kalmadi',
      'olc:uac-istemi',
    ]);
  });

  it('Y8-10 vm-kabul.ps1 K-19: hata ekranı iki açılışta, tanılama dosyası, taban kurucuyla yine hata ekranı, göç öncesi yedekten dönüş', () => {
    const { hata, islev, akis } = akisOku('Senaryo-K19', DONUS_AKISI);
    expect([hata, islev]).toEqual([0, 1]);
    expect(akis).toEqual([
      'deneme-hazirla',
      'ilk-acilis',
      'surucu:ogrenci-kur', 'kos:ogrenci-kur.json',
      'surucu:dosya-yukle', 'kos:dosya-yukle.json',
      'kapat-ve-bekle',
      'ozet:$DosyalarDizini',
      'baslat:guncelle',
      'kurulum-sonucu',
      'program-acildi', 'olc:kendiliginden-acildi',
      'surucu:hata-ekrani', 'kos:hata-ekrani.json',
      'son-acilis-surumu', 'olc:guncelleme',
      // Kapatılıp yeniden açılınca aynı ekran; tanılama dosyası oradan kaydedilir.
      'kapat-ve-bekle',
      'uygulama-ac',
      'surucu:hata-ekrani-yeniden', 'kos:hata-ekrani.json',
      'surucu:hata-tanilama', 'kos:hata-tanilama.json',
      'ikili-indir', 'olc:tanilama-dosyasi',
      'kapat-ve-bekle',
      // Taban sürüm: veri programdan yeni olduğu için yine hata ekranı.
      'kur', 'olc:taban-kurulum-kodu',
      'uygulama-ac',
      'surucu:hata-ekrani-taban', 'kos:hata-ekrani.json',
      'son-acilis-surumu', 'olc:taban-surumu',
      'goc-yedegi-durumlari', 'ozet:$YedeklerDizini', 'olc:donus-yedegi',
      'surucu:geri-yukle', 'kos:geri-yukle.json',
      'surucu:geri-yukleme-kilit', 'kos:kilit-panel.json',
      'acilis-kaydi', 'olc:goc-kalmadi',
      'surucu:kayit-yerinde', 'kos:ogrenci-denetim.json',
      'kapat-ve-bekle',
      'ozet:$DosyalarDizini', 'olc:dosyalar-ayni',
      'olc:uac-istemi',
    ]);
  });

  it('Y8-10 vm-kabul.ps1 K-20: yedek ana makineye alınır, temize dönülür, ikinci makinede "Elimde yedek var" ile kurulur', () => {
    const { hata, islev, akis } = akisOku('Senaryo-K20', DONUS_AKISI);
    expect([hata, islev]).toEqual([0, 1]);
    expect(akis).toEqual([
      'ilk-acilis',
      'surucu:ogrenci-kur', 'kos:ogrenci-kur.json',
      'surucu:dosya-yukle', 'kos:dosya-yukle.json',
      'surucu:yedek-al', 'kos:yedek-al.json',
      // Kapanış yedeği klasörde günün son yedeğinin yerine geçebilir (saklama.ts): elle alınan yedek önce indirilir.
      'ozet:$MisafirYedek', 'olc:yedek-boyutu',
      'ikili-indir',
      'kapat-ve-bekle',
      'ozet:$DosyalarDizini', 'kurulum-kimligi',
      'temize-don',
      'ozet:$MisafirYedek', 'olc:yedek-ozeti-ayni',
      'kur', 'olc:ikinci-kurulum-kodu',
      'uygulama-ac',
      'surucu:parola-ekrani-devamsiz', 'kos:elimde-yedek.json',
      'surucu:yedekten-kur', 'kos:elimde-yedek-kur.json',
      'surucu:yedek-klasoru-soruldu', 'kos:elimde-yedek-kilit.json',
      'surucu:kayit-yerinde', 'kos:ogrenci-denetim.json',
      'kurulum-kimligi', 'olc:kurulum-kimligi-farkli',
      'kapat-ve-bekle',
      'ozet:$DosyalarDizini', 'olc:dosyalar-ayni',
      'olc:uac-istemi',
    ]);
  });

  it('Y8-10 vm-kabul.ps1 yeni ölçütler doğru girdide geçer, bozuk girdide düşer', () => {
    const oge = (ad: string): string => `${ad}|100|${'a'.repeat(64)}`;
    const goc = oge('ILKADIM-2026-12-22-100000-goc.ilkyedek');
    const kapanis = oge('ILKADIM-2026-12-22-095900-kapanis.ilkyedek');
    const guncelleme = oge('ILKADIM-2026-12-22-100100-guncelleme.ilkyedek');
    const sonuc = islevKos(
      'vm-kabul.ps1',
      ['Al', 'Alan', 'Goc-Olcutu', 'Nedenli-Yedekler', 'Kimlik-Farki-Olcutu'],
      [
        "$goc = @(@($veri.goc) | ForEach-Object { (Goc-Olcutu $_[0] ([int]$_[1]))['gecti'] })",
        "$yedek = @(@($veri.yedek) | ForEach-Object { (Nedenli-Yedekler $_[0] ([string]$_[1])) -join ',' })",
        "$kimlik = @(@($veri.kimlik) | ForEach-Object { (Kimlik-Farki-Olcutu ([string]$_[0]) ([string]$_[1]))['gecti'] })",
        "ConvertTo-Json -Compress -InputObject ([ordered]@{ goc = $goc; yedek = $yedek; kimlik = $kimlik; olculen = (Goc-Olcutu $veri.goc[0][0] 3)['olculen'] })",
      ].join('\n'),
      {
        goc: [
          [{ kurulum: 'mevcut', uygulanan: 3 }, 3],
          [{ kurulum: 'mevcut', uygulanan: 0 }, 0],
          [{ kurulum: 'mevcut', uygulanan: 1 }, 3],
          [{ kurulum: 'yeni', uygulanan: 3 }, 3],
          [{ kurulum: 'mevcut' }, 0],
          [null, 0],
        ],
        yedek: [
          [{ ogeler: [guncelleme, kapanis, goc] }, 'goc'],
          [{ ogeler: [guncelleme, kapanis, goc] }, 'guncelleme'],
          [{ ogeler: [kapanis, oge('baska-goc.ilkyedek')] }, 'goc'],
          [null, 'goc'],
        ],
        kimlik: [
          ['0a3b8a52-1111-4a4a-8b8b-000000000001', '0a3b8a52-1111-4a4a-8b8b-000000000002'],
          ['0a3b8a52-1111-4a4a-8b8b-000000000001', '0a3b8a52-1111-4a4a-8b8b-000000000001'],
          ['', '0a3b8a52-1111-4a4a-8b8b-000000000002'],
          ['0a3b8a52-1111-4a4a-8b8b-000000000001', ''],
        ],
      },
    );
    expect(sonuc).toEqual({
      goc: [true, true, false, false, false, false],
      yedek: [goc, guncelleme, '', ''],
      kimlik: [true, false, false, false],
      olculen: 'kurulum=mevcut uygulanan=3',
    });
  });

  it('Y8-10 K-20 yedek klasörü adım üreticisiyle, vm-kabul.ps1 ve misafir-senaryo.ps1 hazirlik komutunda aynıdır', () => {
    const kabul = oku('vm-kabul.ps1');
    expect(MISAFIR_YEDEK.klasor).toBe('C:\\IlkAdimDeneme\\yedek');
    expect(kabul).toMatch(/^\$MisafirKok = 'C:\\IlkAdimDeneme'$/m);
    expect(kabul).toMatch(/^\$MisafirYedek = \$MisafirKok \+ '\\yedek'$/m);
    expect(kabul).toMatch(/^\$ElimdekiYedek = \$MisafirYedek \+ '\\elimdeki\.ilkyedek'$/m);
    expect(MISAFIR_YEDEK.dosya).toBe('C:\\IlkAdimDeneme\\yedek\\elimdeki.ilkyedek');
    expect(oku('misafir-senaryo.ps1')).toContain("foreach ($ad in @('besleme', 'adim', 'durum', 'yedek')) {");
  });

  it('Y8-10 misafir-surucu.ps1 kapat işlemi süresini adımın sureSn değerinden alır, verilmemişse 60; koşucu ondan uzun bekler', () => {
    const surucu = oku('misafir-surucu.ps1');
    expect(surucu).toContain('if ($null -ne $adim.sureSn) { $sn = [int]$adim.sureSn }');
    expect(surucu).toMatch(/'kapat' \{\n\s+if \(\$null -eq \$adim\.sureSn\) \{ \$sn = 60 \}\n\s+\$neden = Kapat \$ad \$sn \$gunluk\n/);
    const [adim] = kapatmaAdimlari();
    expect(adim.sureSn).toBe(180);
    const [, kosucu] = /^ {4}\$s = Surucu-Kos 'kapat' 'kapat\.json' (\d+)$/m.exec(oku('vm-kabul.ps1')) ?? [];
    expect(Number(kosucu)).toBeGreaterThan(180);
  });

  it('Y8-10 misafir-surucu.ps1 dosya-ac klasör penceresini de yürütür; "secenek" adı içeren seçenek düğmesidir', () => {
    const surucu = oku('misafir-surucu.ps1');
    // Klasör penceresinin ad kutusu 1152'dir (ana makine ölçümü 2026-12-22); yalnız `deger` var olan bir klasörse aranır.
    expect(surucu).toContain("$kimlikler = @('1148', '1001')");
    expect(surucu).toContain("if ($Klasor) { $kimlikler = @('1152') }");
    expect(surucu).toContain('$klasor = [System.IO.Directory]::Exists($Yol)');
    expect(surucu).toContain("if ((-not [System.IO.File]::Exists($deger)) -and (-not [System.IO.Directory]::Exists($deger))) { Bitir-Hata 'dosya-yok' }");
    expect(surucu).toContain("'secenek' { return ($t -eq $Tip::RadioButton) }");
    expect(surucu).toContain("if (($Tur -eq 'metin') -or ($Tur -eq '') -or ($Tur -eq 'secenek')) { $uyar = $n.Contains($Ad) }");
  });

  // ---- Y8-10 kartı P3 ----

  const ZINCIR_AKISI = [
    ...DONUS_AKISI,
    'Gecici-Nokta-Al',
    'Gecici-Nokta-Sil',
    'Noktaya-Don',
    'Vm-Baslat',
    'Yedek-Koy',
    'Elektrik-Kes',
    'Kesinti-Sonrasi-Ac',
    'Gorev-Kos',
    'Kurulum-Diski-Cikar',
    'Sifreleme-Bekle',
    'Disk-Degeri',
  ];

  // Adı verilen komutların her betikte geçtiği yer: `<dosya>:<işlev>:<komut>:<argümanlar>` ("" = işlev dışı).
  const komutYerleri = (komutlar: string[], dosyalar: string[]): { hata: number; yerler: string[] } => {
    const betik = [
      "$aranan = @($args[0] -split ',')",
      '$satirlar = New-Object System.Collections.Generic.List[string]; $hata = 0',
      'foreach ($dosya in @($args | Select-Object -Skip 1)) {',
      '  $h = $null; $e = $null',
      '  $ast = [System.Management.Automation.Language.Parser]::ParseFile($dosya, [ref]$h, [ref]$e); $hata += $e.Count',
      '  foreach ($k in @($ast.FindAll({ param($d) ($d -is [System.Management.Automation.Language.CommandAst]) -and ($aranan -contains $d.GetCommandName()) }.GetNewClosure(), $true))) {',
      '    $f = $k.Parent; while (($null -ne $f) -and -not ($f -is [System.Management.Automation.Language.FunctionDefinitionAst])) { $f = $f.Parent }',
      "    $islevAdi = ''; if ($null -ne $f) { $islevAdi = $f.Name }",
      "    $satirlar.Add(([System.IO.Path]::GetFileName($dosya) + ':' + $islevAdi + ':' + $k.GetCommandName() + ':' + (@($k.CommandElements | Select-Object -Skip 1 | ForEach-Object { $_.Extent.Text }) -join ' ')))",
      '  }',
      '}',
      'ConvertTo-Json -Compress -InputObject ([ordered]@{ hata = $hata; yerler = @($satirlar.ToArray()) })',
    ].join('\n');
    const cikti = execFileSync(
      'powershell.exe',
      ['-NoProfile', '-Command', `& { ${betik} }`, komutlar.join(','), ...dosyalar.map((ad) => path.join(VM, ad))],
      { encoding: 'utf8' },
    ).trim();
    return JSON.parse(cikti);
  };

  it('Y8-10 L-4 okul-gecici yalnız K-21’de alınır; K-21’in finally bloğunda ve koşu başında yalnız o silinir, temiz silinmez', () => {
    const metin = oku('vm-kabul.ps1');
    expect(metin).toMatch(/^\$GeciciNokta = 'okul-gecici'$/m);
    // Kuran (vm-kur.ps1) ve silen (vm-sil.ps1) betikler dışında kontrol noktası alan ya da silen tek yer bu iki işlevdir.
    const { hata, yerler } = komutYerleri(
      ['Checkpoint-VM', 'Remove-VMSnapshot', 'Remove-VMCheckpoint', 'Rename-VMSnapshot', 'Gecici-Nokta-Al', 'Gecici-Nokta-Sil'],
      BETIKLER.filter((ad) => !KURULUM.includes(ad)),
    );
    expect(hata).toBe(0);
    expect(yerler.filter((y) => !y.includes('Gecici-Nokta-Al:Gecici') && /:(Checkpoint|Remove|Rename)-/.test(y))).toEqual([
      'vm-kabul.ps1:Gecici-Nokta-Al:Checkpoint-VM:-Name $script:VmAdi -SnapshotName $GeciciNokta -ErrorAction Stop',
      'vm-kabul.ps1:Gecici-Nokta-Sil:Remove-VMSnapshot:-VMName $script:VmAdi -Name $GeciciNokta -Confirm:$false -ErrorAction Stop',
    ]);
    expect(yerler.filter((y) => /:Gecici-Nokta-(Al|Sil):$/.test(y))).toEqual([
      'vm-kabul.ps1:Senaryo-K21:Gecici-Nokta-Al:',
      'vm-kabul.ps1:Senaryo-Kos:Gecici-Nokta-Sil:',
      'vm-kabul.ps1::Gecici-Nokta-Sil:',
    ]);
    for (const ad of BETIKLER.filter((b) => b !== 'vm-kabul.ps1')) expect(oku(ad)).not.toContain('okul-gecici');
    // Senaryo sonu: temize dönüşten sonra, finally bloğunda ve yalnız K-21'de.
    const sonu = metin.slice(metin.indexOf('function Senaryo-Kos'), metin.indexOf('# ---- Preconditions ----'));
    const finali = sonu.slice(sonu.indexOf('    } finally {'), sonu.indexOf('$sureSn = '));
    expect(finali).toMatch(/if \(\$Ad -ceq 'K-21'\) \{\n\s+try \{ Gecici-Nokta-Sil \} catch \{ \$hata = /);
    expect(finali.indexOf('Gecici-Nokta-Sil')).toBeGreaterThan(finali.indexOf('Restore-VMSnapshot -VMName $script:VmAdi -Name $KontrolNoktasi'));
    // Koşu başı: ilk senaryodan önce.
    expect(metin).toMatch(/^ {4}Gecici-Nokta-Sil\n {4}foreach \(\$siradaki in \$secilen\) \{$/m);
  });

  it('Y8-10 L-4 Gecici-Nokta-Sil: kalıntı yoksa hiçbir şeye dokunmaz, makine açıksa durur, kalıntıda önce temize döner', () => {
    // Hyper-V komutları sahte işlevlerle gölgelenir; makine adı da uydurmadır.
    const kos = (noktalar: string[], durum: string): unknown =>
      islevKos(
        'vm-kabul.ps1',
        ['Al', 'Nokta-Adlari', 'Noktaya-Don', 'Gecici-Nokta-Sil'],
        [
          "$script:VmAdi = 'sahte-makine'; $KontrolNoktasi = 'temiz'; $GeciciNokta = 'okul-gecici'",
          '$script:noktalar = @($veri.noktalar); $script:cagri = New-Object System.Collections.Generic.List[string]',
          'function Get-VM { return (New-Object psobject -Property @{ State = [string]$veri.durum; SecondaryOperationalStatus = $null }) }',
          'function Get-VMSnapshot { foreach ($n in $script:noktalar) { New-Object psobject -Property @{ Name = $n } } }',
          "function Stop-VM { $script:cagri.Add('durdur') }",
          "function Restore-VMSnapshot { param($VMName, $Name, [switch]$Confirm, $ErrorAction) $script:cagri.Add('don:' + $Name) }",
          "function Remove-VMSnapshot { param($VMName, $Name, [switch]$Confirm, $ErrorAction) $script:cagri.Add('sil:' + $Name); $script:noktalar = @($script:noktalar | Where-Object { $_ -cne $Name }) }",
          'function Bekle-Durum { return $true }',
          'function Yaz-Satir { }',
          "$sorun = ''; try { Gecici-Nokta-Sil } catch { $sorun = $_.Exception.Message }",
          'ConvertTo-Json -Compress -InputObject ([ordered]@{ cagri = @($script:cagri.ToArray()); kalan = @($script:noktalar); hata = $sorun })',
        ].join('\n'),
        { noktalar, durum },
      );
    expect(kos(['temiz'], 'Off')).toEqual({ cagri: [], kalan: ['temiz'], hata: '' });
    expect(kos(['temiz', 'okul-gecici'], 'Off')).toEqual({ cagri: ['don:temiz', 'sil:okul-gecici'], kalan: ['temiz'], hata: '' });
    expect(kos(['temiz', 'okul-gecici'], 'Running')).toEqual({
      cagri: [],
      kalan: ['temiz', 'okul-gecici'],
      hata: 'gecici-nokta-silinemedi vm-kapali-degil Running',
    });
  });

  it('Y8-10 disk şifrelemesi durumunu değiştiren komut yalnız misafir betiğinde, misafir ölçütünün arkasındadır', () => {
    // Bu bilgisayarda hiçbiri koşulmaz: yalnız ayrıştırıcı ve metin.
    const { hata, yerler } = komutYerleri(
      ['Enable-BitLocker', 'Disable-BitLocker', 'Suspend-BitLocker', 'Resume-BitLocker', 'Lock-BitLocker', 'Unlock-BitLocker', 'Add-BitLockerKeyProtector', 'Remove-BitLockerKeyProtector', 'Backup-BitLockerKeyProtector', 'Enable-BitLockerAutoUnlock', 'Disable-BitLockerAutoUnlock', 'Clear-BitLockerAutoUnlock', 'manage-bde', 'manage-bde.exe'],
      BETIKLER,
    );
    expect(hata).toBe(0);
    expect(yerler).toEqual([
      "misafir-senaryo.ps1:Komut-DiskSifrele:Enable-BitLocker:-MountPoint 'C:' -EncryptionMethod XtsAes128 -UsedSpaceOnly -TpmProtector -SkipHardwareTest -Confirm:$false -ErrorAction Stop",
      "misafir-senaryo.ps1:Komut-DiskSifrele:Add-BitLockerKeyProtector:-MountPoint 'C:' -TpmProtector -Confirm:$false -ErrorAction Stop",
      "misafir-senaryo.ps1:Komut-DiskKorumasiAc:Resume-BitLocker:-MountPoint 'C:' -Confirm:$false -ErrorAction Stop",
    ]);
    // Üç disk işlevinin ilk iki deyimi misafir ölçütüdür: sağlanmıyorsa işlev komuta (okumaya da) ulaşmadan döner.
    const misafir = oku('misafir-senaryo.ps1');
    for (const islev of ['Komut-DiskSifrele', 'Komut-DiskKorumasiAc', 'Komut-DiskSifrelemeDurumu']) {
      const govde = misafir.slice(misafir.indexOf(`function ${islev} {`));
      const deyimler = govde.split('\n').slice(1).filter((s) => !/^\s*#/.test(s));
      expect(deyimler[0]).toBe('    $engel = Misafir-Engeli');
      expect(deyimler[1]).toMatch(/^ {4}if \(\$engel -ne ''\) \{ return \[ordered\]@\{ .*hata = \$engel \} \}$/);
    }
    // Metni de (yorum, dize) yalnız misafir betiğinde geçer; öbür betiklerde disk komutlarının hiçbiri (okuyanı da) anılmaz.
    expect(misafir.match(/\b[A-Za-z]+-BitLocker[A-Za-z]*|manage-bde|Win32_EncryptableVolume/gi)?.sort()).toEqual([
      'Add-BitLockerKeyProtector', 'Enable-BitLocker', 'Get-BitLockerVolume', 'Resume-BitLocker',
    ]);
    for (const ad of BETIKLER.filter((b) => b !== 'misafir-senaryo.ps1')) {
      expect(oku(ad)).not.toMatch(/\b[A-Za-z]+-BitLocker|manage-bde|Win32_EncryptableVolume/i);
    }
    // Koşucu ikisini de tek yerden, tek denemeyle ister.
    const istekler = komutYerleri(['Misafir'], ['vm-kabul.ps1']).yerler.filter((y) => /'disk-(sifrele|korumasi-ac)'/.test(y));
    expect(istekler).toEqual([
      "vm-kabul.ps1:Sifreleme-Bekle:Misafir:'disk-sifrele' $null 180 1",
      "vm-kabul.ps1:Sifreleme-Bekle:Misafir:'disk-korumasi-ac' $null 180 1",
    ]);
  });

  // Disk komutları burada yalnız sahte işlevdir (gerçeklerini gölgeler); misafir engeli de sahte değerle verilir.
  const SAHTE_DISK = [
    '$script:cagri = New-Object System.Collections.Generic.List[string]; $script:durum = $veri.durum',
    'function Misafir-Engeli { return [string]$veri.engel }',
    "function Get-BitLockerVolume { $script:cagri.Add('oku'); return $script:durum }",
    "function Enable-BitLocker { $script:cagri.Add('sifrele') }",
    "function Add-BitLockerKeyProtector { $script:cagri.Add('koruyucu'); if ($veri.ret -ne '') { throw $veri.ret }; $script:durum = $veri.sonra }",
    "function Resume-BitLocker { $script:cagri.Add('ac'); if ($veri.ret -ne '') { throw $veri.ret } }",
  ];
  const DISK_ISLEVLERI = ['Komut-DiskSifrele', 'Komut-DiskKorumasiAc', 'Komut-DiskSifrelemeDurumu', 'Metin-Kisalt'];

  it('Y8-10 misafir ölçütü sağlanmayınca disk işlevlerinin hiçbiri bir disk komutuna ulaşmaz', () => {
    const sonuc = islevKos(
      'misafir-senaryo.ps1',
      DISK_ISLEVLERI,
      [
        ...SAHTE_DISK,
        '$hatalar = @((Komut-DiskSifrele).hata, (Komut-DiskKorumasiAc).hata, (Komut-DiskSifrelemeDurumu).hata)',
        'ConvertTo-Json -Compress -InputObject ([ordered]@{ cagri = @($script:cagri.ToArray()); hatalar = $hatalar })',
      ].join('\n'),
      { engel: 'misafir-degil ad', durum: null, sonra: null, ret: '' },
    );
    expect(sonuc).toEqual({ cagri: [], hatalar: ['misafir-degil ad', 'misafir-degil ad', 'misafir-degil ad'] });
  });

  it('Y8-10 Komut-DiskSifrele: Windows’un şifrelediği birime yalnız koruyucu ekler, şifresiz birimi şifreler; koruyucunun yalnız türü döner', () => {
    const birim = (durum: string, koruma: string, yuzde: number, koruyucular: unknown): unknown => ({
      VolumeStatus: durum,
      ProtectionStatus: koruma,
      EncryptionPercentage: yuzde,
      KeyProtector: koruyucular,
    });
    const tpm = { KeyProtectorType: 'Tpm', KeyProtectorId: 'kimlik-ornegi', RecoveryPassword: '' };
    const kurtarma = { KeyProtectorType: 'RecoveryPassword', KeyProtectorId: 'kimlik-ornegi', RecoveryPassword: 'deger-ornegi' };
    const kos = (veri: unknown): unknown =>
      islevKos(
        'misafir-senaryo.ps1',
        DISK_ISLEVLERI,
        [
          ...SAHTE_DISK,
          '$r = Komut-DiskSifrele; $ac = Komut-DiskKorumasiAc',
          'ConvertTo-Json -Compress -Depth 8 -InputObject ([ordered]@{ cagri = ($script:cagri.ToArray() -join ","); yanit = $r; ac = $ac.hata })',
        ].join('\n'),
        veri,
      );
    const taban = birim('FullyEncrypted', 'Off', 100, []);
    const okunan = (durum: string, koruma: string, yuzde: number, koruyucu: string): unknown => ({ birim: durum, koruma, yuzde, koruyucu, hata: '' });
    const eklendi = kos({ engel: '', durum: taban, sonra: birim('FullyEncrypted', 'Off', 100, [tpm, kurtarma]), ret: '' });
    expect(eklendi).toEqual({
      cagri: 'oku,koruyucu,oku,ac',
      yanit: {
        islem: 'koruyucu-ekle',
        once: okunan('FullyEncrypted', 'Off', 100, 'yok'),
        sonra: okunan('FullyEncrypted', 'Off', 100, 'Tpm+RecoveryPassword'),
        hata: '',
      },
      ac: '',
    });
    expect(JSON.stringify(eklendi)).not.toContain('ornegi');
    expect(kos({ engel: '', durum: birim('FullyDecrypted', 'Off', 0, null), sonra: null, ret: '' })).toMatchObject({
      cagri: 'oku,sifrele,oku,ac',
      yanit: { islem: 'sifrele', hata: '' },
    });
    // Reddedilen komut: neden yazılır, önceki ve sonraki durum yine döner.
    expect(kos({ engel: '', durum: taban, sonra: null, ret: 'ret 0x80310030' })).toMatchObject({
      yanit: { once: { koruyucu: 'yok' }, sonra: { koruyucu: 'yok' }, hata: 'koruyucu-ekle: ret 0x80310030' },
      ac: 'koruma-acilmadi: ret 0x80310030',
    });
  });

  it('Y8-10 Sifreleme-Bekle: koruma yalnız birim tam şifrelenince ve bir kez açılır; olculen önceki durumu, koruyucuyu ve süreyi taşır', () => {
    const okunan = (birim: string, koruma: string, yuzde: number, koruyucu: string, hata = ''): unknown => ({ birim, koruma, yuzde, koruyucu, hata });
    const kos = (veri: { sn?: number; baslatma: unknown; durumlar: unknown[]; ac?: string }): { komutlar: string; gecti: boolean; olculen: string } =>
      islevKos(
        'vm-kabul.ps1',
        ['Al', 'Alan', 'Durum-Metni', 'Sifreleme-Olcutu', 'Sifreleme-Bekle'],
        [
          '$script:komutlar = New-Object System.Collections.Generic.List[string]; $script:sira = 0; $durumlar = @($veri.durumlar)',
          'function Start-Sleep { }',
          'function Misafir([string]$Komut) {',
          "  if ($Komut -eq 'disk-sifrele') { $script:komutlar.Add($Komut); return $veri.baslatma }",
          "  if ($Komut -eq 'disk-korumasi-ac') { $script:komutlar.Add(('{0}@{1}' -f $Komut, $script:sira)); return (New-Object psobject -Property @{ hata = [string]$veri.ac }) }",
          '  $d = $durumlar[[Math]::Min($script:sira, $durumlar.Count - 1)]; $script:sira++; return $d',
          '}',
          '$r = Sifreleme-Bekle ([int]$veri.sn)',
          "ConvertTo-Json -Compress -InputObject ([ordered]@{ komutlar = ($script:komutlar.ToArray() -join ','); gecti = $r['gecti']; olculen = $r['olculen'] })",
        ].join('\n'),
        { sn: 1500, ac: '', ...veri },
      ) as { komutlar: string; gecti: boolean; olculen: string };
    const kapali = okunan('FullyEncrypted', 'Off', 100, 'Tpm');
    const acik = okunan('FullyEncrypted', 'On', 100, 'Tpm');
    const eklendi = { islem: 'koruyucu-ekle', once: okunan('FullyEncrypted', 'Off', 100, 'yok'), sonra: kapali, hata: '' };

    // Temiz makine: Windows birimi kurulumda şifrelemiş (tamSn=0).
    const temiz = kos({ baslatma: eklendi, durumlar: [kapali, acik] });
    expect([temiz.komutlar, temiz.gecti]).toEqual(['disk-sifrele,disk-korumasi-ac@1', true]);
    expect(temiz.olculen).toMatch(
      /^birim=FullyEncrypted koruma=On yuzde=100 koruyucu=Tpm sureSn=\d+ tamSn=0 hata= once=FullyEncrypted\/Off\/100\/yok islem=koruyucu-ekle sonra=FullyEncrypted\/Off\/100\/Tpm islemHata= acma=tamam$/,
    );
    // Şifresiz birim: şifreleme sürerken koruma istenmez.
    const suruyor = okunan('EncryptionInProgress', 'Off', 40, 'Tpm');
    const sifresiz = kos({
      baslatma: { islem: 'sifrele', once: okunan('FullyDecrypted', 'Off', 0, 'yok'), sonra: suruyor, hata: '' },
      durumlar: [suruyor, suruyor, kapali, acik],
    });
    expect([sifresiz.komutlar, sifresiz.gecti]).toEqual(['disk-sifrele,disk-korumasi-ac@3', true]);
    // Reddedilen komut beklemeyi bitirir; koruma açılmazsa komut yinelenmez.
    const eklenmedi = kos({ baslatma: { ...eklendi, hata: 'koruyucu-ekle: ret' }, durumlar: [kapali] });
    expect([eklenmedi.komutlar, eklenmedi.gecti]).toEqual(['disk-sifrele', false]);
    expect(eklenmedi.olculen).toContain('islemHata=koruyucu-ekle: ret acma=-');
    const acilmadi = kos({ baslatma: eklendi, durumlar: [kapali], ac: 'koruma-acilmadi: ret' });
    expect([acilmadi.komutlar, acilmadi.gecti]).toEqual(['disk-sifrele,disk-korumasi-ac@1', false]);
    expect(acilmadi.olculen).toContain('acma=koruma-acilmadi: ret');
    const kapaliKaldi = kos({ sn: 1, baslatma: eklendi, durumlar: [kapali] });
    expect([kapaliKaldi.komutlar, kapaliKaldi.gecti]).toEqual(['disk-sifrele,disk-korumasi-ac@1', false]);
  });

  it('Y8-10 misafir-senaryo.ps1 disk komutlarını tanır; okunan Windows değeri ürünün okuduğuyla aynıdır', () => {
    const misafir = oku('misafir-senaryo.ps1');
    for (const [komut, islev] of [['disk-sifrele', 'Komut-DiskSifrele'], ['disk-korumasi-ac', 'Komut-DiskKorumasiAc'], ['disk-sifreleme-durumu', 'Komut-DiskSifrelemeDurumu'], ['disk-degeri', 'Komut-DiskDegeri']]) {
      expect(misafir).toContain(`'${komut}' { $sonuc = ${islev} }`);
      expect(misafir).toMatch(new RegExp(`^#\\s+${komut}\\s`, 'm'));
    }
    const ozellik = ".Self.ExtendedProperty('System.Volume.BitLockerProtection')";
    expect(misafir).toContain(ozellik);
    expect(fs.readFileSync(path.resolve(VM, '../../src/cekirdek/disk-sifreleme/oku.ts'), 'utf8')).toContain(ozellik);
  });

  it('Y8-10 vm-kabul.ps1 K-21: okul yedeği evde açılır, ev kopyası kapanır, okulda güvenlik yedeğinden sonra geri yüklenir', () => {
    const { hata, islev, akis } = akisOku('Senaryo-K21', ZINCIR_AKISI);
    expect([hata, islev]).toEqual([0, 1]);
    expect(akis).toEqual([
      'vm-baslat', 'ilk-acilis',
      'surucu:ogrenci-kur', 'kos:ogrenci-kur.json',
      'surucu:dosya-yukle', 'kos:dosya-yukle.json',
      'surucu:yedek-al', 'kos:yedek-al.json',
      'ozet:$MisafirYedek', 'olc:okul-yedegi', 'ikili-indir',
      'kapat-ve-bekle',
      'ozet:$DosyalarDizini',
      'gecici-nokta-al', 'noktaya-don',
      // Ev.
      'vm-baslat', 'yedek-koy', 'olc:okul-yedegi-evde-ayni',
      'kur', 'olc:ev-kurulum-kodu', 'uygulama-ac',
      'surucu:ev-elimde-yedek', 'kos:elimde-yedek.json',
      'surucu:ev-yedekten-kur', 'kos:elimde-yedek-kur.json',
      'surucu:ev-kilit-ve-klasor', 'kos:ev-kilit-klasor.json',
      'surucu:ev-okul-verisi', 'kos:ogrenci-denetim.json',
      'surucu:ev-ikinci-ogrenci', 'kos:ikinci-ogrenci-kur.json',
      'surucu:ev-kopya-kapat', 'kos:kopya-kapat.json',
      'ozet:$MisafirYedek', 'olc:ev-yedegi', 'ikili-indir',
      'kapat-ve-bekle',
      'uygulama-ac', 'surucu:ev-kopya-kapali-ekrani', 'kos:kopya-kapali.json', 'olc:ev-kopya-kullanilamaz',
      'noktaya-don',
      // Okul.
      'vm-baslat', 'yedek-koy', 'olc:ev-yedegi-okulda-ayni',
      'surucu:okul-kilit', 'kilit:okul',
      'ozet:$YedeklerDizini',
      'surucu:ev-yedegi-yukle', 'kos:ev-yedegi-yukle.json',
      'surucu:geri-yukleme-kilit', 'kos:kilit-panel.json',
      'ozet:$YedeklerDizini', 'olc:guvenlik-yedegi-once',
      'olc:geri-yukleme-tamam',
      'surucu:okulda-iki-ogrenci', 'kos:iki-ogrenci-denetim.json',
      'kapat-ve-bekle',
      'ozet:$DosyalarDizini', 'olc:dosyalar-ayni',
      'olc:uac-istemi',
    ]);
    // Önce temiz makine (ev), sonra okulun geçici noktası.
    expect(komutYerleri(['Noktaya-Don'], ['vm-kabul.ps1']).yerler).toEqual([
      'vm-kabul.ps1:Gecici-Nokta-Sil:Noktaya-Don:$KontrolNoktasi',
      'vm-kabul.ps1:Senaryo-K21:Noktaya-Don:$KontrolNoktasi',
      'vm-kabul.ps1:Senaryo-K21:Noktaya-Don:$GeciciNokta',
    ]);
  });

  it('Y8-10 vm-kabul.ps1 K-22: disk kurulumdan önce şifrelenir, Windows değeri okunur, sağlık sayfaları gezilir', () => {
    const { hata, islev, akis } = akisOku('Senaryo-K22', ZINCIR_AKISI);
    expect([hata, islev]).toEqual([0, 1]);
    expect(akis).toEqual([
      'kurulum-diski-cikar', 'vm-baslat',
      'sifreleme-bekle', 'olc:disk-sifrelendi',
      'disk-degeri', 'olc:windows-degeri',
      'ilk-acilis',
      'surucu:ogrenci-kur', 'kos:ogrenci-kur.json',
      'surucu:saglik-gir', 'kos:saglik-gir.json',
      'surucu:saglik-sayfalari-kilitsiz', 'kos:saglik-gez.json',
      'olc:gunluk-disk-durumu',
      'kapat-ve-bekle',
      'olc:uac-istemi',
    ]);
  });

  it('Y8-10 vm-kabul.ps1 K-23: iki kesinti de fişi çeker; göçte ve geri yüklemede; sonra veri ve artık klasör ölçülür', () => {
    const { hata, islev, akis } = akisOku('Senaryo-K23', [...ZINCIR_AKISI, 'Kesinti-Kilidi-Ac']);
    expect([hata, islev]).toEqual([0, 1]);
    expect(akis).toEqual([
      'vm-baslat', 'deneme-hazirla', 'ilk-acilis',
      'surucu:ogrenci-kur', 'kos:ogrenci-kur.json',
      'surucu:dosya-yukle', 'kos:dosya-yukle.json',
      'kapat-ve-bekle',
      'ozet:$DosyalarDizini',
      'baslat:guncelle', 'kurulum-sonucu', 'olc:guncelleme-cikis-kodu',
      'olc:goc-yedegi-alindi',
      'olc:kurulum-dosyalari-diske-yazildi',
      'ozet:$arayuz',
      'elektrik-kes', 'olc:kesinti-goc-icinde',
      'vm-baslat',
      'ozet:$arayuz', 'olc:kesinti-sonrasi-program-dosyalari',
      'uygulama-ac', 'olc:goc-sonrasi-acildi',
      'kesinti-kilidi-ac', 'surucu:goc-sonrasi-kilit', 'olc:goc-sonrasi-yedek-sorusu',
      'olc:goc-uygulandi', 'olc:yeni-surum',
      'surucu:goc-sonrasi-kayit', 'kos:ogrenci-denetim.json',
      'ozet:$DosyalarDizini', 'olc:goc-sonrasi-dosyalar-ayni',
      'surucu:yedek-al', 'kos:yedek-al.json',
      'ozet:$DosyalarDizini',
      'surucu:ikinci-ogrenci-kur', 'kos:ikinci-ogrenci-kur.json',
      'surucu:dosya-sil', 'kos:dosya-sil.json',
      'ozet:$DosyalarDizini', 'olc:iki-veri-farkli',
      // Elle alınan yedekten kesintiye dek program kapatılmaz (kapanış yedeği onun yerine geçerdi).
      'gorev-kos', 'elektrik-kes', 'olc:geri-yukleme-basladi',
      'vm-baslat', 'olc:kesinti-geri-yukleme-icinde',
      'kesinti-sonrasi-ac', 'olc:kesinti-sonrasi-acildi',
      'kesinti-kilidi-ac', 'surucu:kesinti-sonrasi-kilit', 'olc:kesinti-sonrasi-yedek-sorusu',
      'kos:iki-ogrenci-denetim.json', 'kos:tek-ogrenci-denetim.json',
      'kapat-ve-bekle',
      'ozet:$DosyalarDizini', 'olc:veri-karismadi',
      'ozet:$VeriKoku', 'olc:yarim-klasor-yok',
      'olc:uac-istemi',
    ]);
    expect(komutYerleri(['Stop-VM'], ['vm-kabul.ps1']).yerler).toContain(
      'vm-kabul.ps1:Elektrik-Kes:Stop-VM:-Name $script:VmAdi -TurnOff -Force -ErrorAction Stop',
    );
    expect(akisOku('Kesinti-Sonrasi-Ac', ZINCIR_AKISI).akis).toEqual(['uygulama-ac', 'kos:onceki-veriye-don.json']);
    // Bozulan yedek ayarı yüzünden gelen klasör sorusu geçilir; ana ekran her iki yolda da ayrıca beklenir.
    expect(akisOku('Kesinti-Kilidi-Ac', ZINCIR_AKISI).akis).toEqual(['kos:kilit-acilir.json', 'kos:yedek-sorusu.json', 'kos:panel-bekle.json']);
  });

  it('Y8-10 vm-kabul.ps1 K-24: internet açıkken güncelleme, programın kendi yedeği, ikinci denetim, reddedilen istek yok', () => {
    const { hata, islev, akis } = akisOku('Senaryo-K24', ZINCIR_AKISI);
    expect([hata, islev]).toEqual([0, 1]);
    expect(akis).toEqual([
      'vm-baslat', 'ilk-acilis',
      'ag-ac', 'olc:ag-acik',
      'surucu:ogrenci-kur', 'kos:ogrenci-kur.json',
      'surucu:dosya-yukle', 'kos:dosya-yukle.json',
      'ozet:$DosyalarDizini',
      'ozet:$YedeklerDizini',
      'surucu:guncelleme-kur', 'kos:guncelleme-kur.json',
      'olc:kendiliginden-acildi',
      'surucu:guncel-kilit', 'kos:kilit-panel.json',
      'olc:guncelleme-kurulum-adimlari',
      'ozet:$YedeklerDizini', 'olc:guncelleme-yedegi',
      'olc:kurtarmasiz-acildi',
      'surucu:kayit-yerinde', 'kos:ogrenci-denetim.json',
      'son-acilis-surumu', 'olc:acilis-surumu',
      'surucu:denetle-guncel', 'kos:guncelleme-guncel.json',
      'olc:denetim-sonucu-guncel',
      'olc:reddedilen-istek-yok',
      'kapat-ve-bekle',
      'ozet:$DosyalarDizini', 'olc:dosyalar-ayni',
      'olc:uac-istemi',
    ]);
  });

  // ---- Y9-1c kartı P1: K-25 ----

  it('Y9-1c vm-kabul.ps1 K-25 `hepsi` listesinde yoktur, yalnız adıyla çağrılır; süre sınırı 60 dakikadır', () => {
    const metin = oku('vm-kabul.ps1');
    const [liste = ''] = /^\$Senaryolar = @\([^)]*\)/m.exec(metin) ?? [];
    expect(liste).not.toBe('');
    expect(liste).not.toContain('K-25');
    expect(metin).toContain("'K-25' { Senaryo-K25 }");
    expect(metin).toMatch(/^function Senaryo-K25 \{/m);
    expect(metin).toContain('-Senaryo K-25 [-Tur <1 ... 20>]');
    const [ozel = ''] = /^\$OzelSinirlarSn = @\{.*\}$/m.exec(metin) ?? [];
    const sinir = islevKos(
      'vm-kabul.ps1',
      ['Senaryo-Siniri'],
      `$SenaryoSiniriSn = 25 * 60; ${ozel}\nConvertTo-Json -Compress -InputObject @(Senaryo-Siniri 'K-25')`,
    );
    expect(sinir).toEqual([3600]);
  });

  it('Y9-1c vm-kabul.ps1 -Tur yalnız K-25 ile ve 1 … 20 arasında geçer; yanlışı ortak betik yüklenmeden durur', () => {
    // Betiğin yalnız ortak betikten (makineye dokunan ilk satırdan) önceki bölümü koşar: geçici kopya kabul edilen sayıyı yazar.
    const metin = oku('vm-kabul.ps1');
    const son = metin.indexOf(". (Join-Path $PSScriptRoot 'vm-ortak.ps1')");
    expect(son).toBeGreaterThan(0);
    const kok = fs.mkdtempSync(path.join(os.tmpdir(), 'ilkadimbekci'));
    try {
      const bas = path.join(kok, 'bas.ps1');
      fs.writeFileSync(bas, `${metin.slice(0, son)}\nWrite-Output ('UYGUN ' + $K25TurSayisi)\nexit 0\n`);
      const kos = (...argumanlar: string[]): string => {
        const { stdout, status } = spawnSync(
          'powershell.exe',
          ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', bas, ...argumanlar],
          { encoding: 'utf8' },
        );
        return `${status} ${stdout.trim()}`;
      };
      expect(kos('-Senaryo', 'K-25')).toBe('0 UYGUN 5');
      for (const tur of ['1', '9', '10', '20']) expect(kos('-Senaryo', 'K-25', '-Tur', tur), tur).toBe(`0 UYGUN ${tur}`);
      for (const tur of ['0', '21', '-1', '05', '2.5', 'bes']) {
        expect(kos('-Senaryo', 'K-25', '-Tur', tur), tur).toBe('1 KABUL_HATA k25-parametreleri');
      }
      for (const ad of ['K-9', 'hepsi']) expect(kos('-Senaryo', ad, '-Tur', '5'), ad).toBe('1 KABUL_HATA k25-parametreleri');
      expect(kos('-Senaryo', 'K-9')).toBe('0 UYGUN 5');
      expect(kos('-Senaryo', 'K-26')).toBe('1 KABUL_HATA bilinmeyen-senaryo');
      expect(kos('-Senaryo', 'K-25', '-HedefSurum', '0.9.2')).toBe('1 KABUL_HATA k24-parametreleri');
    } finally {
      fs.rmSync(kok, { recursive: true, force: true });
    }
  }, 60_000);

  it('Y9-1c vm-kabul.ps1 K-25 akışı: yük kapanıştan önce yanıt alır, duruş açılıştan önce okunur, günlükler tur numarasıyla iner', () => {
    // Sahte misafir: ilk turda duruş kirli (alt süreç 0xC000026B ile öldü), ikinci turda temizdir; kirli tur koşuyu kesmez.
    const kok = fs.mkdtempSync(path.join(os.tmpdir(), 'ilkadimbekci'));
    try {
      const sonuc = islevKos(
        'vm-kabul.ps1',
        ['Al', 'Olc', 'Surucu-Olc', 'Dosya-Indir', 'Cokme-Sayisi', 'Senaryo-K25'],
        [
          "$script:SenaryoAdi = 'K-25'; $script:Olcumler = New-Object System.Collections.Generic.List[object]; $K25TurSayisi = 2",
          "$SonucDizini = [string]$veri; $PgGunlugu = 'C:\\g\\pg.log'; $NobetciGunlugu = 'C:\\g\\nobetci.log'",
          '$akis = New-Object System.Collections.ArrayList; $durum = @{ tur = 0 }',
          'function Kaydet($Metin) { [void]$akis.Add($Metin) }',
          "function Yaz-Satir($Metin) { Kaydet ($Metin -replace '^K-25 ', '') }",
          "function Vm-Baslat { Kaydet 'vm-baslat' }",
          'function Hazirla { }',
          "function Ilk-Acilis { Kaydet 'ilk-acilis' }",
          'function Kalan-Sn { return 1000 }',
          "function Istek-Yuku { $durum.tur++; Kaydet 'istek-yuku'; return @{ gecti = $true; olculen = 'yanit=40 sonKod=401' } }",
          "function Kapanis-Tetikle($Ad, $KapanisKomutu) { Kaydet ('tetik ' + $KapanisKomutu) }",
          "function Bekle-Durum($Durum, $ZamanAsimiSn) { Kaydet ('bekle ' + $Durum); return $true }",
          "function Durus-Oku { Kaydet 'durus-oku'; $t = ($durum.tur -ne 1); return @{ temiz = $t; temizOlculen = 'd'; kayit = $t; kayitOlculen = @() } }",
          "function Kilit-Ac($Ad) { Kaydet 'kilit-ac'; return @{ tamam = $true; satir = 'SURUCU_OK' } }",
          "function Kurtarmasiz-Oku($Sira) { Kaydet ('kurtarmasiz-oku ' + $Sira); return @{ gecti = $true; olculen = 'k' } }",
          'function Misafir($Komut, $Parametre) {',
          "  if ($Komut -eq 'dosya-oku') { return [pscustomobject]@{ var = $true; base64 = [Convert]::ToBase64String([System.Text.Encoding]::ASCII.GetBytes($Parametre.yol + ' ' + $durum.tur)) } }",
          "  $satirlar = @('1 LOG:  starting PostgreSQL 17'); if ($durum.tur -eq 1) { $satirlar += '2 LOG:  server process (PID 9) was terminated by exception 0xC000026B' }",
          '  return [pscustomobject]@{ satirlar = $satirlar }',
          '}',
          'Senaryo-K25',
          "$dosyalar = @([System.IO.Directory]::GetFiles($SonucDizini) | Sort-Object | ForEach-Object { [System.IO.Path]::GetFileName($_) + '=' + [System.IO.File]::ReadAllText($_) })",
          "$cokme = @($script:Olcumler | Where-Object { $_['ad'] -like '*cokme-kodu' } | ForEach-Object { [string]$_['olculen'] })",
          'ConvertTo-Json -Compress -InputObject ([ordered]@{ akis = @($akis); dosyalar = $dosyalar; cokme = $cokme })',
        ].join('\n'),
        kok,
      );
      const tur = (i: number, durus: string): string[] => [
        'istek-yuku', `tur${i}-yuk-ulasti: gecti`,
        'tetik shutdown.exe /s /t 0', 'bekle Off', 'vm-baslat',
        'durus-oku', `tur${i}-temiz-durus: ${durus}`, `tur${i}-nobetci-kaydi: ${durus}`, `tur${i}-cokme-kodu: ${durus}`,
        'kilit-ac', `tur${i}-kilit-panel: gecti`,
        `kurtarmasiz-oku ${i + 1}`, `tur${i}-kurtarmasiz-acildi: gecti`,
      ];
      expect(sonuc).toEqual({
        akis: ['vm-baslat', 'ilk-acilis', ...tur(1, 'kaldi'), ...tur(2, 'gecti')],
        dosyalar: [
          'K-25-tur1-nobetci.log=C:\\g\\nobetci.log 1', 'K-25-tur1-pg.log=C:\\g\\pg.log 1',
          'K-25-tur2-nobetci.log=C:\\g\\nobetci.log 2', 'K-25-tur2-pg.log=C:\\g\\pg.log 2',
        ],
        cokme: ['1', '0'],
      });
    } finally {
      fs.rmSync(kok, { recursive: true, force: true });
    }
    // Günlükler program yeniden açılmadan önce iner; ölçütler K-9'unkilerle aynı metinlerdir.
    const metin = oku('vm-kabul.ps1');
    const govde = /\nfunction Senaryo-K25 \{[\s\S]*?\n\}\n/.exec(metin)?.[0] ?? '';
    expect(govde.lastIndexOf('Dosya-Indir')).toBeLessThan(govde.indexOf('Kilit-Ac'));
    expect(govde).toContain("'shut down, hizliKapanis >= 1, temizKapanis >= 1, postmaster.pid yok'");
    expect(govde).toContain("'boru-yazildi ve pid-kalkti'");
    expect(metin).toMatch(/^\$NobetciGunlugu = \$VeriKoku \+ '\\gunluk\\nobetci\.log'$/m);
  });

  it('Y9-1c vm-kabul.ps1 Istek-Yuku: kapı misafirde ölçülür, kimliksiz istek 50 ms’den sık yinelenir, yanıtlar sayılır', () => {
    const kos = (yanitlar: string[]): unknown =>
      islevKos(
        'vm-kabul.ps1',
        ['Al', 'Postgrest-Kapisi', 'Istek-Yuku'],
        [
          '$komut = @{ satirlar = @() }; $beklenen = @{ yol = [string]::Empty }',
          "function Sonuc-Dosyasi($Ad) { return ('C:\\d\\' + $Ad + '-1.txt') }",
          'function Gorev-Kos($Ad, $Satirlar, $Kullanici) { $komut.satirlar = @($Satirlar); $komut.kullanici = [string]$Kullanici }',
          'function Olay-Bekle($Kosullar, $Sn) { $beklenen.yol = $Kosullar[0].yol; $beklenen.desen = $Kosullar[0].desen; return [pscustomobject]@{ tetiklenen = $Kosullar[0].etiket } }',
          'function Misafir($Komut, $Parametre) {',
          "  if ($Komut -eq 'dis-olcum') { return [pscustomobject]@{ surecBaslangiclari = [pscustomobject]@{ postgres = @([pscustomobject]@{ numara = 7 }); postgrest = @([pscustomobject]@{ numara = 8 }) }; dinleyenler = @([pscustomobject]@{ port = 54480; surec = 7 }, [pscustomobject]@{ port = 61234; surec = 8 }) } }",
          '  $s = @(@($veri) | Where-Object { [regex]::IsMatch([string]$_, $Parametre.desen) }); $sonuncu = @($s | Select-Object -Last $Parametre.enFazla)',
          '  return [pscustomobject]@{ eslesen = $s.Count; satirlar = $sonuncu }',
          '}',
          '$y = Istek-Yuku',
          "$canli = [regex]::IsMatch(('000' + [char]13 + [char]10 + '401' + [char]13 + [char]10), $beklenen.desen); $bos = [regex]::IsMatch(('000' + [char]13 + [char]10), $beklenen.desen)",
          'ConvertTo-Json -Compress -InputObject ([ordered]@{ gecti = $y.gecti; olculen = $y.olculen; komut = $komut.satirlar[-1]; kullanici = $komut.kullanici; yol = $beklenen.yol; canli = $canli; bos = $bos })',
        ].join('\n'),
        yanitlar,
      );
    const sonuc = kos(['000', '503', '401', '401']) as Record<string, unknown>;
    expect(sonuc).toMatchObject({ gecti: true, olculen: 'yanit=3 sonKod=401', kullanici: '', yol: 'C:\\d\\istek-yuku-1.txt', canli: true, bos: false });
    const komut = String(sonuc.komut);
    // Tek ve uzun ömürlü curl süreci: oturum kapanırken istek başına yeni süreç gerekmez.
    expect(komut).toMatch(/^%SystemRoot%\\System32\\curl\.exe /);
    expect(komut).toContain('"http://127.0.0.1:61234/organizations?select=id&limit=[1-1000000]"');
    expect(komut).toMatch(/ 2> C:\\d\\istek-yuku-1\.txt$/);
    expect(komut).not.toMatch(/Authorization|Bearer|apikey| -H /i);
    expect(1000 / Number(/ --rate (\d+)\/s /.exec(komut)?.[1])).toBeLessThanOrEqual(50);
    // Yanıt gelmemişse (yalnız bağlantı hatası) ölçüt düşer.
    expect(kos(['000', '000'])).toMatchObject({ gecti: false, olculen: 'yanit=0 sonKod=' });
  });

  it('Y9-1c vm-kabul.ps1 Postgrest-Kapisi, Cokme-Sayisi ve Acilis-Kaydi doğru okur; kapı tek değilse durur', () => {
    const olcum = (numaralar: number[], dinleyenler: [number, number][]): unknown => ({
      surecBaslangiclari: { postgrest: numaralar.map((numara) => ({ numara })) },
      dinleyenler: dinleyenler.map(([surec, port]) => ({ surec, port })),
    });
    const baslama = '1 LOG:  starting PostgreSQL 17.12';
    const cokme = '2 LOG:  server process (PID 9904) was terminated by exception 0xC000026B';
    const sonuc = islevKos(
      'vm-kabul.ps1',
      ['Al', 'Postgrest-Kapisi', 'Cokme-Sayisi', 'Acilis-Kaydi'],
      [
        "$Gunluk = 'g'",
        'function Misafir($Komut, $Parametre) { return [pscustomobject]@{ satirlar = @(@($veri.gunluk) | Select-Object -Last $Parametre.enFazla) } }',
        '$kapi = @(@($veri.olcum) | ForEach-Object { try { [string](Postgrest-Kapisi $_) } catch { $_.Exception.Message } })',
        '$cokme = @(@($veri.cokme) | ForEach-Object { Cokme-Sayisi @($_.s) })',
        "$acilis = @(1, 5, 6, 21, 22 | ForEach-Object { [string](Al (Acilis-Kaydi $_) 'sureMs') })",
        'ConvertTo-Json -Compress -InputObject ([ordered]@{ kapi = $kapi; cokme = $cokme; acilis = $acilis })',
      ].join('\n'),
      {
        olcum: [olcum([8], [[7, 54480], [8, 61234]]), olcum([], [[7, 54480]]), olcum([8], [[8, 1], [8, 2]])],
        cokme: [{ s: [baslama, cokme] }, { s: [baslama, cokme, baslama] }, { s: [baslama, cokme, baslama, cokme, cokme] }, { s: [] }],
        gunluk: Array.from({ length: 21 }, (_, i) => JSON.stringify({ o: 'arka-uc-hazir', a: { sureMs: i + 1 } })),
      },
    );
    expect(sonuc).toEqual({
      kapi: ['61234', 'postgrest-kapisi-okunamadi sayi=0', 'postgrest-kapisi-okunamadi sayi=2'],
      cokme: [1, 0, 2, 0],
      // Yirmi turluk koşu yirmi birinci açılışın kaydını ister.
      acilis: ['1', '5', '6', '21', ''],
    });
  });

  it('Y8-10 K-21 … K-24 ölçütleri doğru girdide geçer, bozuk girdide düşer', () => {
    const oge = (ad: string, bayt = 100): string => `${ad}|${bayt}|${'a'.repeat(64)}`;
    const ozet = (harf: string): unknown => ({ var: true, dosyaSayisi: 2, ozet: harf.repeat(64) });
    const kayit = (olay: string, a: unknown): string => JSON.stringify({ z: 'x', d: 'bilgi', o: olay, a });
    const yedekSatiri = kayit('yedek-alindi', { neden: 'geri-yukleme' });
    const yukleme = kayit('geri-yukleme-basliyor', { tur: 'bu-bilgisayar' });
    const adimKaydi = (adim: string, durum = 'tamam'): string => kayit('guncelleme-kurulum', { adim, durum });
    const sonuc = islevKos(
      'vm-kabul.ps1',
      ['Al', 'Alan', 'Ozet-Ayni', 'Nedenli-Yedekler', 'Durum-Metni', 'Sifreleme-Olcutu', 'Disk-Kaydi-Olcutu', 'Yedek-Bilgisi', 'Guvenlik-Yedegi-Olcutu', 'Veri-Durumu', 'Artik-Klasor-Olcutu', 'Guncelleme-Yolu', 'Kurulum-Adimlari-Olcutu', 'Yeni-Kayit-Deseni'],
      [
        '$IkiliSiniriBayt = 1000',
        "$sifreleme = @(@($veri.sifreleme) | ForEach-Object { (Sifreleme-Olcutu $_ 12 $null)['gecti'] })",
        "$disk = @(@($veri.disk) | ForEach-Object { (Disk-Kaydi-Olcutu $_.s)['gecti'] })",
        "$yedek = @(@($veri.yedek) | ForEach-Object { $b = Yedek-Bilgisi $_ 'elle'; ('{0} {1} {2}' -f $b['ad'], $b['bayt'], $b['uygun']) })",
        "$guvenlik = @(@($veri.guvenlik) | ForEach-Object { (Guvenlik-Yedegi-Olcutu $_.once $_.sonra $_.s)['gecti'] })",
        "$durum = @(@($veri.durum) | ForEach-Object { (Veri-Durumu $_.iki $_.tek $veri.eski $veri.yeni $_.simdi)['durum'] })",
        "$artik = @(@($veri.artik) | ForEach-Object { (Artik-Klasor-Olcutu $_)['gecti'] })",
        '$yol = @(@($veri.yol) | ForEach-Object { try { Guncelleme-Yolu $_[0] $_[1] } catch { $_.Exception.Message } })',
        "$adim = @(@($veri.adim) | ForEach-Object { (Kurulum-Adimlari-Olcutu $_.s)['gecti'] })",
        "$desen = @(0, 1, 2 | ForEach-Object { [regex]::IsMatch([string]$veri.gunluk, (Yeni-Kayit-Deseni 'arka-uc-hazir' $_), 'IgnoreCase') })",
        'ConvertTo-Json -Compress -InputObject ([ordered]@{ sifreleme = $sifreleme; disk = $disk; yedek = $yedek; guvenlik = $guvenlik; durum = $durum; artik = $artik; yol = $yol; adim = $adim; desen = $desen })',
      ].join('\n'),
      {
        sifreleme: [
          { birim: 'FullyEncrypted', koruma: 'On', yuzde: 100, hata: '' },
          { birim: 'EncryptionInProgress', koruma: 'Off', yuzde: 40, hata: '' },
          { birim: 'FullyEncrypted', koruma: 'Off', yuzde: 100, hata: '' },
          { birim: 'FullyEncrypted', koruma: 'On', yuzde: 100, hata: 'durum-okunamadi' },
          { birim: '' },
        ],
        disk: [
          { s: [kayit('disk-sifreleme', { durum: 'acik', ham: '1' })] },
          { s: [kayit('disk-sifreleme', { durum: 'kilitli', ham: '2' }), kayit('disk-sifreleme', { durum: 'acik', ham: '1' })] },
          { s: [] },
          { s: ['{bozuk'] },
        ],
        yedek: [
          { ogeler: [oge('ILKADIM-2026-12-22-100000-elle.ilkyedek'), oge('ILKADIM-2026-12-22-110000-elle.ilkyedek', 200)] },
          { ogeler: [oge('ILKADIM-2026-12-22-100000-elle.ilkyedek', 1000)] },
          { ogeler: [oge('ILKADIM-2026-12-22-100000-kapanis.ilkyedek')] },
        ],
        guvenlik: [
          { once: 0, sonra: 1, s: [yedekSatiri, yukleme] },
          { once: 0, sonra: 1, s: [yukleme, yedekSatiri] },
          { once: 1, sonra: 1, s: [yedekSatiri, yukleme] },
          { once: 0, sonra: 1, s: [yukleme] },
        ],
        eski: ozet('a'),
        yeni: ozet('b'),
        durum: [
          { iki: true, tek: false, simdi: ozet('a') },
          { iki: false, tek: true, simdi: ozet('b') },
          { iki: true, tek: false, simdi: ozet('b') },
          { iki: false, tek: true, simdi: ozet('a') },
          { iki: false, tek: false, simdi: ozet('a') },
          { iki: true, tek: false, simdi: ozet('c') },
        ],
        artik: [{ ustDuzey: ['pg', 'dosyalar'] }, { ustDuzey: ['pg', 'geri-yukleme'] }, { ustDuzey: ['pg', 'kenara-alinan'] }, { ustDuzey: [] }],
        yol: [['0.9.1', '0.9.1'], ['0.9.0', '0.9.1'], ['0.9.9', '0.9.10'], ['0.9.1', '0.9.0']],
        adim: [
          { s: [adimKaydi('yedek'), adimKaydi('durdurma'), adimKaydi('kurucu')] },
          { s: [adimKaydi('yedek'), adimKaydi('durdurma')] },
          { s: [adimKaydi('yedek', 'hata')] },
          { s: [] },
        ],
        // Kesintiden sonra günlüğün sonunda sıfır baytlar kalabilir: yeni kayıt yine sayılır.
        gunluk: `${kayit('arka-uc-hazir', { sureMs: 1 })}\n\0\0\0${kayit('arka-uc-hazir', { sureMs: 2 })}\n`,
      },
    );
    expect(sonuc).toEqual({
      sifreleme: [true, false, false, false, false],
      disk: [true, false, false, false],
      yedek: ['ILKADIM-2026-12-22-110000-elle.ilkyedek 200 True', 'ILKADIM-2026-12-22-100000-elle.ilkyedek 1000 False', ' 0 False'],
      guvenlik: [true, false, false, false],
      durum: ['eski', 'yeni', 'karisik', 'karisik', 'karisik', 'karisik'],
      artik: [true, false, false, false],
      yol: ['guncel', 'yeni', 'yeni', 'hedef-surum-eski'],
      adim: [true, false, false, false],
      desen: [true, true, false],
    });
  });

  it('VB-3 misafir-senaryo.ps1 kurucu bayrakları: güncelleme tam --updated /S --force-run, sessiz kaldırma /S; süreç ağacı', () => {
    const sonuc = islevKos(
      'misafir-senaryo.ps1',
      ['Kurulum-Argumanlari', 'Surec-Agaci'],
      [
        "$k = 'C:\\Users\\u\\AppData\\Local\\Programs\\IlkAdim'",
        "$r = @(); foreach ($t in @('kur-etkilesimli', 'guncelle', 'kaldir', 'kaldir-sessiz', 'baska')) { try { $r += ('[' + (Kurulum-Argumanlari $t $k) + ']') } catch { $r += ('HATA ' + $_.Exception.Message) } }",
        '$s = @([pscustomobject]@{ ProcessId = 10; ParentProcessId = 1 }, [pscustomobject]@{ ProcessId = 11; ParentProcessId = 10 }, [pscustomobject]@{ ProcessId = 12; ParentProcessId = 11 }, [pscustomobject]@{ ProcessId = 20; ParentProcessId = 1 }, [pscustomobject]@{ ProcessId = 13; ParentProcessId = 10 })',
        'ConvertTo-Json -Compress -InputObject ([ordered]@{ arguman = $r; agac = @(Surec-Agaci 10 $s); yalniz = @(Surec-Agaci 20 $s); yok = @(Surec-Agaci 99 $s) })',
      ].join('\n'),
    );
    expect(sonuc).toEqual({
      arguman: [
        '[]',
        '[--updated /S --force-run]',
        '[/currentuser _?=C:\\Users\\u\\AppData\\Local\\Programs\\IlkAdim]',
        '[/currentuser /S _?=C:\\Users\\u\\AppData\\Local\\Programs\\IlkAdim]',
        'HATA tur-gecersiz',
      ],
      agac: [10, 11, 12, 13],
      yalniz: [20],
      yok: [99],
    });
  });

  it('VB-4 vm-kabul.ps1 kaldırma, veri silme, güncelleme ve lisans ölçütleri doğru girdide geçer, bozuk girdide düşer', () => {
    const A = 'a'.repeat(64);
    const B = 'b'.repeat(64);
    const ozet = (o: string, ogeler: string[], ustDuzey: string[] = []) => ({ var: true, dosyaSayisi: ogeler.length, ozet: o, ogeler, ustDuzey });
    const tamam = { kod: 0, iletiSayisi: 3, sureMs: 10, hata: '' };
    const sessiz = { kod: 0, iletiSayisi: 0, sureMs: 10, hata: '' };
    const temiz = { kurulumKlasoru: false, kaldirici: false, baslatKisayolu: false, onbellek: false, onbellekBayt: 0, lisansNotuBayt: -1 };
    const kurulu = { kurulumKlasoru: true, kaldirici: true, baslatKisayolu: true, onbellek: true, onbellekBayt: 5, lisansNotuBayt: 250000 };
    const yedek = ozet(A, [`ilkadim-2026-12-18.ilkyedek|100|${A}`]);
    const nisan = ozet(B, [`nisan.txt|5|${B}`]);
    const silinmis = ozet(A, [`yedekler\\ilkadim-2026-12-18.ilkyedek|100|${A}`], ['yedekler']);
    const veri = {
      kaldirma: [
        [tamam, temiz, 0, false],
        [sessiz, temiz, 0, true],
        [tamam, temiz, 0, true],
        [{ kod: 0, iletiSayisi: 0, sureMs: 1 }, temiz, 0, false],
        [{ ...tamam, kod: 2 }, temiz, 0, false],
        [tamam, { ...temiz, onbellek: true }, 0, false],
        [tamam, { kurulumKlasoru: false, baslatKisayolu: false }, 0, false],
        [{ ...tamam, hata: 'misafir-degil ad' }, temiz, 0, false],
        [null, null, 0, false],
      ],
      silme: [
        [silinmis, yedek, yedek, nisan, nisan],
        [{ ...silinmis, ustDuzey: ['yedekler', 'pg'] }, yedek, yedek, nisan, nisan],
        [silinmis, yedek, yedek, nisan, ozet(A, [`nisan.txt|6|${A}`])],
        [silinmis, ozet('', []), ozet('', []), nisan, nisan],
        [silinmis, ozet(A, [`notlar.txt|1|${A}`]), ozet(A, [`notlar.txt|1|${A}`]), nisan, nisan],
        [silinmis, yedek, yedek, nisan, { var: false, dosyaSayisi: 0, ozet: '', ogeler: [], ustDuzey: [] }],
        [null, null, null, null, null],
      ],
      guncelleme: [
        [sessiz, '0.9.1', '0.9.1'],
        [tamam, '0.9.1', '0.9.1'],
        [sessiz, '0.9.0', '0.9.1'],
        [{ ...sessiz, kod: 1 }, '0.9.1', '0.9.1'],
        [sessiz, '', ''],
        [null, '0.9.1', '0.9.1'],
      ],
      lisans: [
        [tamam, kurulu, false],
        [tamam, kurulu, true],
        [tamam, { ...kurulu, lisansNotuBayt: 102400 }, false],
        [tamam, { kurulumKlasoru: true }, false],
        [{ ...tamam, kod: 1 }, kurulu, false],
        [null, null, false],
      ],
      ayni: [
        [ozet(A, ['a|1|x']), ozet(A, ['a|1|x'])],
        [ozet(A, ['a|1|x']), ozet(B, ['a|1|x'])],
        [ozet('', []), ozet('', [])],
        [{ var: false }, { var: false }],
        [null, null],
      ],
      kapsar: [
        [ozet(A, ['a|1|x', 'b|2|y']), ozet(B, ['a|1|x', 'b|2|y', 'c|3|z']), false],
        [ozet(A, ['a|1|x', 'b|2|y']), ozet(B, ['a|1|x']), false],
        [ozet(A, ['a|1|x']), ozet(B, ['a|9|q']), false],
        [ozet(A, ['a|1|x']), ozet(B, ['a|9|q']), true],
        [ozet('', []), ozet(B, ['a|1|x']), false],
        [{ ...ozet(A, ['a|1|x']), dosyaSayisi: 3 }, ozet(B, ['a|1|x']), false],
        [null, null, false],
      ],
      // K-17 yedekleri: bilgisayarda her günün son yedeği tutulur (saklama.ts `silinecekler`); eksilen yedeğin yerinde daha yeni
      // bir yedek olmalıdır.
      yedek: [
        [ozet(A, [`ILKADIM-2026-12-21-030827-kapanis.ilkyedek|100|${A}`]), ozet(A, [`ILKADIM-2026-12-21-030827-kapanis.ilkyedek|100|${A}`])],
        [
          ozet(A, [`ILKADIM-2026-12-21-030827-kapanis.ilkyedek|100|${A}`]),
          ozet(B, [`ILKADIM-2026-12-21-030827-kapanis.ilkyedek|100|${A}`, `ILKADIM-2026-12-22-090000-gun-ici.ilkyedek|120|${B}`]),
        ],
        [ozet(A, [`ILKADIM-2026-12-21-030827-kapanis.ilkyedek|100|${A}`]), ozet(B, [`ILKADIM-2026-12-21-030955-kapanis.ilkyedek|110|${B}`])],
        [ozet(B, [`ILKADIM-2026-12-21-030955-kapanis.ilkyedek|110|${B}`]), ozet(A, [`ILKADIM-2026-12-21-030827-kapanis.ilkyedek|100|${A}`])],
        [ozet(A, [`ILKADIM-2026-12-21-030827-kapanis.ilkyedek|100|${A}`]), ozet('', [])],
        [ozet(A, [`ILKADIM-2026-12-21-030827-kapanis.ilkyedek|100|${A}`]), ozet(B, [`ILKADIM-2026-12-21-030827-kapanis.ilkyedek|100|${B}`])],
        [ozet(A, [`ILKADIM-2026-12-21-030827-kapanis.ilkyedek|100|${A}`]), ozet(B, [`ilkadim-2026-12-21-030955.ilkyedek|110|${B}`])],
        [
          { ...ozet(A, [`ILKADIM-2026-12-21-030827-kapanis.ilkyedek|100|${A}`]), dosyaSayisi: 2 },
          ozet(A, [`ILKADIM-2026-12-21-030827-kapanis.ilkyedek|100|${A}`]),
        ],
        [null, null],
      ],
    };
    const sonuc = islevKos(
      'vm-kabul.ps1',
      ['Al', 'Alan', 'Sonuc-Tamam', 'Ozet-Ayni', 'Kapsar-Olcutu', 'Yedek-Korundu-Olcutu', 'Kaldirma-Olcutu', 'Veri-Silme-Olcutu', 'Guncelleme-Olcutu', 'Lisans-Olcutu'],
      [
        "$kaldirma = @(@($veri.kaldirma) | ForEach-Object { Kaldirma-Olcutu $_[0] $_[1] ([int]$_[2]) ([bool]$_[3]) })",
        '$silme = @(@($veri.silme) | ForEach-Object { Veri-Silme-Olcutu $_[0] $_[1] $_[2] $_[3] $_[4] })',
        '$guncelleme = @(@($veri.guncelleme) | ForEach-Object { Guncelleme-Olcutu $_[0] ([string]$_[1]) ([string]$_[2]) })',
        '$lisans = @(@($veri.lisans) | ForEach-Object { Lisans-Olcutu $_[0] $_[1] ([bool]$_[2]) })',
        '$ayni = @(@($veri.ayni) | ForEach-Object { Ozet-Ayni $_[0] $_[1] })',
        "$sozluk = Ozet-Ayni @{ var = $true; dosyaSayisi = 1; ozet = ('c' * 64) } @{ var = $true; dosyaSayisi = 1; ozet = ('c' * 64) }",
        '$kapsar = @(@($veri.kapsar) | ForEach-Object { Kapsar-Olcutu $_[0] $_[1] ([bool]$_[2]) })',
        '$yedek = @(@($veri.yedek) | ForEach-Object { Yedek-Korundu-Olcutu $_[0] $_[1] })',
        "$g = { param($l) @($l | ForEach-Object { $_['gecti'] }) }",
        'ConvertTo-Json -Compress -InputObject ([ordered]@{',
        '  kaldirma = (& $g $kaldirma); silme = (& $g $silme); guncelleme = (& $g $guncelleme); lisans = (& $g $lisans); ayni = (& $g $ayni); sozluk = $sozluk["gecti"]; kapsar = (& $g $kapsar)',
        "  olculen = @($kaldirma[0]['olculen'], $silme[0]['olculen'], $guncelleme[0]['olculen'], $lisans[0]['olculen'], $ayni[0]['olculen'], $kapsar[1]['olculen'])",
        "  eksilen = @(@($kapsar[0]['eksilen']).Count, (@($kapsar[1]['eksilen']) -join ','), (@($kapsar[3]['eksilen']) -join ','))",
        "  yedek = (& $g $yedek); yedekOlculen = @($yedek[0]['olculen'], $yedek[1]['olculen'], $yedek[2]['olculen']); yedekEksilen = (@($yedek[2]['eksilen']) -join ',')",
        '})',
      ].join('\n'),
      veri,
    );
    expect(sonuc).toEqual({
      kaldirma: [true, true, false, false, false, false, false, false, false],
      silme: [true, false, false, false, false, false, false],
      guncelleme: [true, false, false, false, false, false],
      lisans: [true, false, false, false, false, false],
      ayni: [true, false, false, false, false],
      sozluk: true,
      kapsar: [true, false, false, true, false, false, false],
      olculen: [
        'kod=0 ileti=3 kurulumKlasoru=False kisayol=False onbellek=False hata=',
        'ustDuzey=yedekler yedekler=(dosya=1/1 ozetAyni=True) ilkyedek=1 nisan=(dosya=1/1 ozetAyni=True)',
        'kod=0 ileti=0 surum=0.9.1',
        'kod=0 programAcildi=False lisansNotuBayt=250000',
        'dosya=1/1 ozetAyni=True',
        'once=2 sonra=1 eksik=1',
      ],
      // Y8-6 kartı K-15 netleştirmesi: ölçüt eksilen adları döndürür; tek eksik ad ölçütü düşürür.
      eksilen: [0, 'b', ''],
      // Sıra: aynı · yeni yedek eklendi · ölçülen durum (2026-12-21) · daha eski damga · boş · aynı ad başka sha256 · kalıp dışı
      // ad · eksik liste · girdi yok.
      yedek: [true, true, true, false, false, false, false, false, false],
      yedekOlculen: [
        'once=1 sonra=1 eksik=0 yeni=0 yerineGecti=False',
        'once=1 sonra=2 eksik=0 yeni=1 yerineGecti=False',
        'once=1 sonra=1 eksik=1 yeni=1 yerineGecti=True',
      ],
      yedekEksilen: 'ILKADIM-2026-12-21-030827-kapanis.ilkyedek',
    });
    // K-17: yedekler saklama kuralına göre (Yedek-Korundu-Olcutu), dosyalar birebir (Kapsar-Olcutu) ölçülür.
    const kabul = oku('vm-kabul.ps1');
    expect(kabul).toContain('$yedek = Yedek-Korundu-Olcutu $yedekOnce $yedekSonra');
    expect(kabul).toContain('$dosya = Kapsar-Olcutu $dosyaOnce $dosyaSonra $false');
    expect(kabul).not.toContain('Kapsar-Olcutu $yedekOnce');
  });

  it('VB-5 misafir-senaryo.ps1 yeni komutları tanır; nişan klasörü iki betikte aynıdır', () => {
    const misafir = oku('misafir-senaryo.ps1');
    for (const tur of ['kur-etkilesimli', 'kaldir', 'kaldir-sessiz', 'guncelle']) {
      expect(misafir).toContain(`'${tur}' { $sonuc = Komut-KurulumCalistir '${tur}' }`);
      expect(misafir).toMatch(new RegExp(`^#\\s+${tur}\\s`, 'm'));
    }
    for (const [komut, islev] of [['baglanti-kur', 'Komut-BaglantiKur'], ['kurulum-izleri', 'Komut-KurulumIzleri']]) {
      expect(misafir).toContain(`'${komut}' { $sonuc = ${islev} }`);
      expect(misafir).toMatch(new RegExp(`^#\\s+${komut}\\s`, 'm'));
    }
    const baska = /^\$BaskaKok = '([^']+)'$/m;
    expect(baska.exec(misafir)?.[1]).toBe('C:\\Users\\Public\\baska');
    expect(baska.exec(oku('vm-kabul.ps1'))?.[1]).toBe('C:\\Users\\Public\\baska');
  });

  it('VB-5 kurucuyu ya da kaldırıcıyı çalıştıran, bağlantı kuran ve veri köküne yazan komutlar misafir ölçütünün arkasındadır', () => {
    // misafir-senaryo.ps1: Start-Process, New-Item -ItemType Junction ve veri köküne yazma (dosya / klasör oluşturma, kopyalama,
    // silme) hangi işlevde; işlevin ilk iki deyimi misafir engeli mi ve yazma ondan sonra mı. Veri köküne yazma: yazma çağrısının
    // metni $VeriKoku'yu ya da işlev içinde $VeriKoku'dan türetilmiş bir değişkeni anar (atamalar üç tur izlenir).
    const betik = [
      '$h = $null; $e = $null',
      '$ast = [System.Management.Automation.Language.Parser]::ParseFile($args[0], [ref]$h, [ref]$e)',
      "$yazma = @('CreateDirectory', 'WriteAllText', 'WriteAllBytes', 'AppendAllText', 'Copy', 'Move', 'Delete')",
      "$yazmaKomutu = @('New-Item', 'Set-Content', 'Add-Content', 'Out-File', 'Remove-Item', 'Copy-Item', 'Move-Item')",
      '$satirlar = New-Object System.Collections.Generic.List[string]',
      'foreach ($f in @($ast.FindAll({ param($d) $d -is [System.Management.Automation.Language.FunctionDefinitionAst] }, $true))) {',
      '  $d = @($f.Body.EndBlock.Statements)',
      "  $engelli = (($d.Count -ge 3) -and ($d[0].Extent.Text -eq '$engel = Misafir-Engeli') -and ($d[1] -is [System.Management.Automation.Language.IfStatementAst]) -and ($d[1].Clauses[0].Item1.Extent.Text -eq '$engel -ne ''''') -and (@($d[1].Clauses[0].Item2.FindAll({ param($x) $x -is [System.Management.Automation.Language.ReturnStatementAst] }, $true)).Count -ge 1))",
      '  $sinir = [int]::MaxValue; if ($engelli) { $sinir = $d[1].Extent.EndOffset }',
      "  foreach ($k in @($f.Body.FindAll({ param($x) ($x -is [System.Management.Automation.Language.CommandAst]) -and ($x.GetCommandName() -eq 'Start-Process') }, $true))) { $satirlar.Add($f.Name + ':Start-Process:' + ($k.Extent.StartOffset -gt $sinir)) }",
      "  foreach ($k in @($f.Body.FindAll({ param($x) ($x -is [System.Management.Automation.Language.CommandAst]) -and ($x.GetCommandName() -eq 'New-Item') -and ($x.Extent.Text -match '-ItemType\\s+Junction') }, $true))) { $satirlar.Add($f.Name + ':Junction:' + ($k.Extent.StartOffset -gt $sinir)) }",
      "  $kirli = New-Object System.Collections.Generic.HashSet[string]([System.StringComparer]::OrdinalIgnoreCase); [void]$kirli.Add('VeriKoku')",
      '  $anar = { param($oge) foreach ($x in @($oge.FindAll({ param($y) $y -is [System.Management.Automation.Language.VariableExpressionAst] }, $true))) { if ($kirli.Contains($x.VariablePath.UserPath)) { return $true } }; return $false }',
      '  $atamalar = @($f.Body.FindAll({ param($x) $x -is [System.Management.Automation.Language.AssignmentStatementAst] }, $true))',
      '  foreach ($tur in 1..3) { foreach ($a in $atamalar) { if (& $anar $a.Right) { foreach ($v in @($a.Left.FindAll({ param($x) $x -is [System.Management.Automation.Language.VariableExpressionAst] }, $true))) { [void]$kirli.Add($v.VariablePath.UserPath) } } } }',
      '  foreach ($k in @($f.Body.FindAll({ param($x) (($x -is [System.Management.Automation.Language.InvokeMemberExpressionAst]) -and ($yazma -contains [string]$x.Member.Value)) -or (($x -is [System.Management.Automation.Language.CommandAst]) -and ($yazmaKomutu -contains $x.GetCommandName())) }.GetNewClosure(), $true))) {',
      "    if (& $anar $k) { $satirlar.Add($f.Name + ':veri-koku-yazma:' + ($k.Extent.StartOffset -gt $sinir)) }",
      '  }',
      '}',
      'ConvertTo-Json -Compress -InputObject ([ordered]@{ hata = $e.Count; satirlar = @($satirlar.ToArray() | Sort-Object -Unique) })',
    ].join('\n');
    const cikti = execFileSync('powershell.exe', ['-NoProfile', '-Command', `& { ${betik} }`, path.join(VM, 'misafir-senaryo.ps1')], {
      encoding: 'utf8',
    }).trim();
    expect(JSON.parse(cikti)).toEqual({
      hata: 0,
      satirlar: [
        'Komut-BaglantiKur:Junction:True',
        'Komut-BaglantiKur:veri-koku-yazma:True',
        'Komut-KurulumCalistir:Start-Process:True',
        'Komut-YenidenBaslat:Start-Process:False',
      ],
    });
    // Kurucu ve kaldırıcı yalnız misafir betiğinden başlar; vm-kabul.ps1 yalnız var olan sessiz kurulumu (Kur) çalıştırır.
    expect(oku('vm-kabul.ps1')).not.toMatch(/Uninstall IlkAdim|_\?=|--updated|--force-run/);
  });

  it('VB-5 bu bilgisayarda yeni yazan komutlar reddeder ve hiçbir dosya oluşturmaz', () => {
    // Komutların yolları geçici klasöre çevrilir: ölçüt yanlış olsa bile hiçbir şey veri köküne, kurulum klasörüne yazılmaz.
    const kok = fs.mkdtempSync(path.join(os.tmpdir(), 'ilkadimbekci'));
    try {
      const sonuc = islevKos(
        'misafir-senaryo.ps1',
        ['Misafir-Engeli-Hesapla', 'Misafir-Engeli', 'Komut-KurulumCalistir', 'Komut-BaglantiKur'],
        [
          '$k = [string]$veri',
          "$Kok = $k + '\\kok'; $VeriKoku = $k + '\\veri'; $BaskaKok = $k + '\\baska'; $KurulumKoku = $k + '\\kurulum'; $OnbellekKoku = $k + '\\onbellek'",
          '$Girdi = $null',
          "$env:ILKADIM_SONUC = 'bekci'",
          '$r = @()',
          "foreach ($t in @('kur-etkilesimli', 'kaldir', 'kaldir-sessiz', 'guncelle')) { $s = Komut-KurulumCalistir $t; $r += ($t + ' ' + [string]$s['kod'] + ' ' + [string]$s['hata']) }",
          "$s = Komut-BaglantiKur; $r += ('baglanti-kur ' + [string]$s['hata'])",
          'ConvertTo-Json -Compress -InputObject @($r)',
        ].join('\n'),
        kok,
      ) as string[];
      expect(sonuc).toHaveLength(5);
      for (const satir of sonuc) expect(satir).toMatch(/^[a-z-]+ +misafir-degil [a-z,]+$/);
      expect(fs.readdirSync(kok)).toEqual([]);
    } finally {
      fs.rmSync(kok, { recursive: true, force: true });
    }
  });

  it('VB-5 klasor-ozet dosya özetini, toplam boyutu ve üst düzeyi verir; bağlantının içine inmez; %LOCALAPPDATA% misafirin klasörüdür', () => {
    // Geçici kök uzun adla verilir: GitHub'ın koşucusunda os.tmpdir() kısa adla gelir (`RUNNER~1`); Izinli-Yol yolu
    // GetFullPath ile uzun ada açar ve kısa adlı kökle eşleşmez → `yol-izinsiz` (Y8-7b bulgu 5).
    const geciciUzun = fs.realpathSync.native(os.tmpdir());
    const kok = fs.mkdtempSync(path.join(geciciUzun, 'ilkadimbekci'));
    const hedef = fs.mkdtempSync(path.join(geciciUzun, 'ilkadimbekcihedef'));
    const baglanti = path.join(kok, 'bag');
    try {
      fs.writeFileSync(path.join(kok, 'a.txt'), 'abc');
      fs.mkdirSync(path.join(kok, 'alt'));
      fs.writeFileSync(path.join(kok, 'alt', 'b.txt'), 'de');
      fs.writeFileSync(path.join(hedef, 'c.txt'), 'disarida');
      fs.symlinkSync(hedef, baglanti, 'junction');
      const sonuc = islevKos(
        'misafir-senaryo.ps1',
        ['Dene', 'Ozellik', 'Izinli-Yol', 'Yol-Coz', 'Dosya-Sha256', 'Klasor-Dosyalari', 'Komut-KlasorOzet'],
        [
          '$hatalar = New-Object System.Collections.Generic.List[string]',
          "$OzetKokleri = @([string]$veri); $YerelVeri = 'C:\\Users\\u\\AppData\\Local'",
          '$Girdi = [pscustomobject]@{ yol = [string]$veri }',
          '$o = Komut-KlasorOzet',
          "$coz = @((Yol-Coz '%LOCALAPPDATA%\\ilkadim-updater' 'C:\\Y'), (Yol-Coz '%localappdata%\\x' 'C:\\Y\\'), (Yol-Coz 'C:\\ProgramData\\IlkAdim' 'C:\\Y'), (Yol-Coz '%LOCALAPPDATA%\\x' ''))",
          'ConvertTo-Json -Compress -Depth 4 -InputObject ([ordered]@{ o = $o; coz = $coz; hatalar = @($hatalar) })',
        ].join('\n'),
        kok,
      );
      const sha = (metin: string) => createHash('sha256').update(metin).digest('hex');
      const ogeler = [`a.txt|3|${sha('abc')}`, `alt\\b.txt|2|${sha('de')}`];
      expect(sonuc).toEqual({
        o: {
          var: true,
          dosyaSayisi: 2,
          adlar: ['a.txt', 'alt\\b.txt'],
          toplamBayt: 5,
          ozet: sha(ogeler.join('\n')),
          ustDuzey: ['a.txt', 'alt', 'bag'],
          ogeler,
          hata: '',
        },
        coz: ['C:\\Y\\ilkadim-updater', 'C:\\Y\\x', 'C:\\ProgramData\\IlkAdim', '%LOCALAPPDATA%\\x'],
        hatalar: [],
      });
    } finally {
      // Önce bağlantı (hedefin içine dokunmadan), sonra iki geçici klasör.
      fs.rmSync(baglanti, { force: true });
      expect(fs.readdirSync(hedef)).toEqual(['c.txt']);
      fs.rmSync(kok, { recursive: true, force: true });
      fs.rmSync(hedef, { recursive: true, force: true });
    }
  });

  it('VB-5 kurulum-izleri kurulum klasörünü, kısayolu, önbelleği ve lisans notunu yalnız okur', () => {
    const kok = fs.mkdtempSync(path.join(os.tmpdir(), 'ilkadimbekci'));
    try {
      fs.mkdirSync(path.join(kok, 'kurulum'));
      fs.writeFileSync(path.join(kok, 'kurulum', 'Uninstall IlkAdim.exe'), 'x');
      fs.writeFileSync(path.join(kok, 'kurulum', 'UCUNCU-TARAF-LISANSLARI.txt'), Buffer.alloc(150000, 0x61));
      fs.mkdirSync(path.join(kok, 'onbellek'));
      fs.writeFileSync(path.join(kok, 'onbellek', 'installer.exe'), Buffer.alloc(10, 0x62));
      const sonuc = islevKos(
        'misafir-senaryo.ps1',
        ['Klasor-Olc', 'Komut-KurulumIzleri'],
        [
          '$k = [string]$veri',
          "$KurulumKoku = $k + '\\kurulum'; $OnbellekKoku = $k + '\\onbellek'; $BaslatKisayolu = $k + '\\IlkAdim.lnk'; $KaldiriciKaynagi = 'Uninstall IlkAdim.exe'",
          '$i = Komut-KurulumIzleri',
          "$KurulumKoku = $k + '\\yok'; $OnbellekKoku = $k + '\\yok2'",
          '$j = Komut-KurulumIzleri',
          'ConvertTo-Json -Compress -InputObject @($i, $j)',
        ].join('\n'),
        kok,
      );
      expect(sonuc).toMatchObject([
        { kurulumKlasoru: true, kaldirici: true, baslatKisayolu: false, onbellek: true, onbellekBayt: 10, lisansNotuBayt: 150000 },
        { kurulumKlasoru: false, kaldirici: false, baslatKisayolu: false, onbellek: false, onbellekBayt: 0, lisansNotuBayt: -1 },
      ]);
    } finally {
      fs.rmSync(kok, { recursive: true, force: true });
    }
  });

  it('VB-7 misafir-surucu.ps1 adım türleri adım üreticisinin listesiyle aynıdır', () => {
    const betik = [
      '$h = $null; $e = $null',
      '$ast = [System.Management.Automation.Language.Parser]::ParseFile($args[0], [ref]$h, [ref]$e)',
      "$s = @($ast.FindAll({ param($d) ($d -is [System.Management.Automation.Language.SwitchStatementAst]) -and ($d.Condition.Extent.Text -eq '$script:Islem') }, $true))",
      '$adlar = @(); foreach ($c in $s[0].Clauses) { $adlar += [string]$c.Item1.Value }',
      'ConvertTo-Json -Compress -InputObject ([ordered]@{ hata = $e.Count; switch = $s.Count; adlar = @($adlar) })',
    ].join('\n');
    const cikti = execFileSync('powershell.exe', ['-NoProfile', '-Command', `& { ${betik} }`, path.join(VM, 'misafir-surucu.ps1')], {
      encoding: 'utf8',
    }).trim();
    const { hata, switch: sayi, adlar } = JSON.parse(cikti) as { hata: number; switch: number; adlar: string[] };
    expect([hata, sayi]).toEqual([0, 1]);
    expect([...adlar].sort()).toEqual([...ISLEMLER].sort());
  });

  it('VB-7 misafir-surucu.ps1 beklenen dizgileri boşlukları teke indirerek arar; yalnız kurucu adımları web belgesini beklemez', () => {
    const metin = oku('misafir-surucu.ps1');
    expect(metin).toMatch(/^\$PencereIslemleri = @\('ileti', 'metin-oku', 'kimlik-bas'\)$/m);
    expect(metin).toContain("if ((-not $belgesiz) -and ($null -eq (Belge-Bekle $PencereSn))) { Bitir-Hata 'pencere-yok' }");
    const sonuc = islevKos(
      'misafir-surucu.ps1',
      ['Metin-Normal', 'Parcalar-Eksik'],
      'ConvertTo-Json -Compress -InputObject @(@($veri) | ForEach-Object { Parcalar-Eksik ([string]$_.metin) $_.parcalar })',
      [
        { metin: 'İLK ADIM — Okul\r\n  Yönetim Sistemi', parcalar: ['İLK ADIM — Okul Yönetim'] },
        { metin: 'abc', parcalar: ['ab', 'x', ''] },
        { metin: 'a  b\tc', parcalar: ['a b c'] },
        { metin: 'ABC', parcalar: ['abc'] },
        { metin: '', parcalar: ['a'] },
        { metin: 'x', parcalar: null },
      ],
    );
    expect(sonuc).toEqual([0, 1, 0, 1, 1, 0]);
  });

  it('VB-4 vm-kabul.ps1 program açıkken veri kökünün üst düzey girdileri aynı kalır (ad kümesi, sıra önemsiz)', () => {
    // Y8-6 kartı K-15 (kullanıcı onayı 2026-12-18): açık program veri kökünde dosya devreder; yalnız üst düzey ad kümesi ölçülür.
    const sonuc = islevKos(
      'vm-kabul.ps1',
      ['Al', 'Alan', 'Ust-Duzey-Olcutu'],
      [
        '$s = @(@($veri) | ForEach-Object { Ust-Duzey-Olcutu $_[0] $_[1] })',
        "ConvertTo-Json -Compress -InputObject ([ordered]@{ gecti = @($s | ForEach-Object { $_['gecti'] }); olculen = @($s[0]['olculen'], $s[1]['olculen'], $s[2]['olculen']) })",
      ].join('\n'),
      [
        [{ ustDuzey: ['dosyalar', 'pg', 'yedekler'] }, { ustDuzey: ['yedekler', 'dosyalar', 'pg'] }],
        [{ ustDuzey: ['dosyalar', 'pg', 'yedekler'] }, { ustDuzey: ['dosyalar', 'pg'] }],
        [{ ustDuzey: ['dosyalar', 'pg'] }, { ustDuzey: ['dosyalar', 'pg', 'yeni'] }],
        [{ ustDuzey: [] }, { ustDuzey: [] }],
        [null, { ustDuzey: ['pg'] }],
        [{ ustDuzey: ['pg'] }, null],
      ],
    );
    expect(sonuc).toEqual({
      gecti: [true, false, false, false, false, false],
      olculen: ['once=3 sonra=3 eksilen= eklenen=', 'once=3 sonra=2 eksilen=yedekler eklenen=', 'once=2 sonra=3 eksilen= eklenen=yeni'],
    });
  });

  it('VB-5 kaldir ve kaldir-sessiz kaldırıcıyı kopyalamadan önce önceki adımdan kalan kaldırıcı kopyasını (yalnız o adı) sonlandırır', () => {
    const metin = oku('misafir-senaryo.ps1');
    const govde = /\nfunction Komut-KurulumCalistir \{[\s\S]*?\n\}\n/.exec(metin)?.[0] ?? '';
    const engel = govde.indexOf("if ($engel -ne '')");
    const durdur = govde.indexOf('Stop-Process');
    const kopya = govde.indexOf('[System.IO.File]::Copy(');
    expect([engel > 0, durdur > engel, kopya > durdur]).toEqual([true, true, true]);
    expect(govde).toContain('Get-Process -Name ([System.IO.Path]::GetFileNameWithoutExtension($KaldiriciKopyasi))');
    expect(govde.split('\n').filter((s) => s.includes('Stop-Process'))).toHaveLength(1);
  });

  it('VB-7 misafir-surucu.ps1 dönüş değeri yakalanan işlevler günlüğe yazmaz (çıktı dönüş değerine karışmaz) ve sürücüyü bitirmez', () => {
    // K-15 sanal makine koşusu (2026-12-18): Ileti-Yurut'un ILETI satırı dönüş değerine karıştı, sürücü basıştan sonra düştü.
    // Bir işlev çağrısı tek başına deyim değilse (atama, koşul, argüman) dönüş değeri yakalanır; yakalanan işlevin deyim olarak
    // çağırdığı işlevler de yakalanır. Bu işlevlerin gövdesinde Write-Output ya da Bitir-Hata olmaz.
    const betik = [
      '$h = $null; $e = $null',
      '$ast = [System.Management.Automation.Language.Parser]::ParseFile($args[0], [ref]$h, [ref]$e)',
      '$islevler = @{}',
      'foreach ($f in @($ast.FindAll({ param($d) $d -is [System.Management.Automation.Language.FunctionDefinitionAst] }, $true))) { $islevler[$f.Name] = $f }',
      '$cagrilar = @($ast.FindAll({ param($d) ($d -is [System.Management.Automation.Language.CommandAst]) -and $islevler.ContainsKey([string]$d.GetCommandName()) }.GetNewClosure(), $true))',
      '$yakalanan = New-Object System.Collections.Generic.HashSet[string]',
      '$icerden = @{}',
      'foreach ($c in $cagrilar) {',
      '  $boru = $c.Parent',
      '  $deyim = ($boru -is [System.Management.Automation.Language.PipelineAst]) -and ($boru.PipelineElements.Count -eq 1) -and (($boru.Parent -is [System.Management.Automation.Language.NamedBlockAst]) -or ($boru.Parent -is [System.Management.Automation.Language.StatementBlockAst]))',
      '  $ust = $c.Parent; while (($null -ne $ust) -and -not ($ust -is [System.Management.Automation.Language.FunctionDefinitionAst])) { $ust = $ust.Parent }',
      "  $sahip = ''; if ($null -ne $ust) { $sahip = $ust.Name }",
      "  if ($deyim) { if ($sahip -ne '') { if (-not $icerden.ContainsKey($sahip)) { $icerden[$sahip] = @() }; $icerden[$sahip] += $c.GetCommandName() } }",
      '  else { [void]$yakalanan.Add($c.GetCommandName()) }',
      '}',
      '$degisti = $true',
      'while ($degisti) { $degisti = $false; foreach ($y in @($yakalanan)) { foreach ($g in @($icerden[$y])) { if (($null -ne $g) -and $yakalanan.Add($g)) { $degisti = $true } } } }',
      '$kotu = @()',
      'foreach ($y in @($yakalanan | Sort-Object)) {',
      "  $n = @($islevler[$y].Body.FindAll({ param($d) ($d -is [System.Management.Automation.Language.CommandAst]) -and (@('Write-Output', 'Bitir-Hata') -contains [string]$d.GetCommandName()) }, $true)).Count",
      '  if ($n -gt 0) { $kotu += $y }',
      '}',
      "ConvertTo-Json -Compress -InputObject ([ordered]@{ hata = $e.Count; ornek = @(@('Ileti-Yurut', 'Kapat', 'Ekran-Png') | Where-Object { $yakalanan.Contains($_) }); kotu = @($kotu) })",
    ].join('\n');
    const cikti = execFileSync('powershell.exe', ['-NoProfile', '-Command', `& { ${betik} }`, path.join(VM, 'misafir-surucu.ps1')], {
      encoding: 'utf8',
    }).trim();
    expect(JSON.parse(cikti)).toEqual({ hata: 0, ornek: ['Ileti-Yurut', 'Kapat', 'Ekran-Png'], kotu: [] });
  });

  it('VB-7 misafir-surucu.ps1 ekran görüntüsünü yalnız Ekran-Png alır: metin doğrulandıktan sonra, düğmeye basılmadan önce', () => {
    // Kanıt, ölçüt değil. K-15 koşusu (2026-12-20): tam ekranda ileti kutusu başka pencerenin arkasında kaldı; yalnız ilgili
    // pencerenin kendi çizimi okunur (PrintWindow). Odak ve pencere sırası değiştirilmez.
    const metin = oku('misafir-surucu.ps1');
    const govde = (ad: string): string => new RegExp(`\\nfunction ${ad}\\([\\s\\S]*?\\n\\}\\n`).exec(metin)?.[0] ?? '';
    const ekran = govde('Ekran-Png');
    expect(metin).not.toMatch(/CopyFromScreen|SetForegroundWindow|BringWindowToTop|ShowWindow/);
    const satirlar = metin.split('\n').filter((s) => s.includes('PrintWindow') && !s.trim().startsWith('#'));
    const tanim = '    [DllImport("user32.dll")] public static extern bool PrintWindow(IntPtr h, IntPtr hdc, uint bayrak);';
    expect(satirlar.filter((s) => !ekran.includes(s))).toEqual([tanim]);
    expect(satirlar.filter((s) => s.includes('::PrintWindow('))).toHaveLength(1);
    expect(ekran).toMatch(/::PrintWindow\(\$Pencere, \$hdc, 2\)/);
    expect(ekran).toContain('::GetWindowRect($Pencere, ');
    expect(ekran).toContain("if (-not $cizildi) { return ('EKRAN ad=' + $Ad + ' hata=PrintWindow') }");
    expect(metin).toMatch(/^\s+\[string\]\$EkranKlasoru = '',$/m);
    expect(metin).toContain("if ($ekran -cnotmatch '^[a-z0-9-]{1,40}$') { Bitir-Hata 'ekran-adi' }");
    const ileti = govde('Ileti-Yurut');
    const sira = ['Parcalar-Eksik', 'Ekran-Png', 'Kimlikle-Bas'].map((s) => ileti.indexOf(s));
    expect(sira.every((n, i) => n > 0 && (i === 0 || n > sira[i - 1]))).toBe(true);
    const dalBasi = metin.indexOf("'metin-oku' {");
    const dal = metin.slice(dalBasi, metin.indexOf('\n            }', dalBasi));
    expect(dal.indexOf('Ekran-Png')).toBeGreaterThan(dal.indexOf('Parcalar-Eksik'));
    // Ekran klasörü verilmezse (geliştirme bilgisayarındaki provalar) görüntü alınmaz.
    expect(metin.match(/\(\$EkranKlasoru -ne ''\)/g)).toHaveLength(2);
  });

  it('VB-3 vm-kabul.ps1 kurucu ve kaldırıcı sürücü koşularının ekran görüntülerini indirir; indirilemezse senaryo düşmez', () => {
    const metin = oku('vm-kabul.ps1');
    const kos = /\nfunction Surucu-Kos\([\s\S]*?\n\}\n/.exec(metin)?.[0] ?? '';
    expect(kos).toContain("if ($SurecAdi -ne 'IlkAdim') { $komut = $komut + ' -EkranKlasoru ' + $MisafirEkran + '\\' + $Ad }");
    expect(kos.indexOf('Ekran-Indir $Ad')).toBeGreaterThan(kos.indexOf('Olay-Bekle'));
    const indir = /\nfunction Ekran-Indir\([\s\S]*?\n\}\n/.exec(metin)?.[0] ?? '';
    expect(indir).toMatch(/try \{[\s\S]*Dosya-Indir[\s\S]*\} catch \{[\s\S]*Yaz-Satir/);
    expect(indir).toContain("('ekran-' + $Ad + '-' + $dosya)");
    expect(metin).toMatch(/^\$MisafirEkran = \$MisafirDurum \+ '\\ekran'$/m);
    // Dosya-Indir büyük dosyanın yalnız son 4 MiB'ını alır: o boydan büyük PNG bozuk ineceği için indirilmez, günlüğe yazılır.
    const sonuc = islevKos(
      'vm-kabul.ps1',
      ['Ekran-Indir'],
      [
        "$MisafirEkran = 'C:\\d\\ekran'; $inen = New-Object System.Collections.ArrayList; $gunlukte = New-Object System.Collections.ArrayList",
        'function Klasor-Ozeti($Yol) { return @{ adlar = @($veri | ForEach-Object { ([string]$_).Split([char]124)[0] }); ogeler = @($veri) } }',
        'function Dosya-Indir($Yol, $Ad) { [void]$inen.Add($Ad) }',
        'function Yaz-Satir($Metin) { [void]$gunlukte.Add($Metin) }',
        "Ekran-Indir 'kaldir'",
        'ConvertTo-Json -Compress -InputObject ([ordered]@{ inen = @($inen); gunluk = @($gunlukte) })',
      ].join('\n'),
      ['kucuk.png|100|aa', 'sinir.png|4194304|bb', 'buyuk.png|4194305|cc', 'not.txt|5|dd'],
    );
    expect(sonuc).toEqual({
      inen: ['ekran-kaldir-kucuk.png', 'ekran-kaldir-sinir.png'],
      gunluk: ['ekran indirilmedi (4 MiB ustu): kaldir buyuk.png 4194305'],
    });
  });

  it('VB-3 vm-kabul.ps1 Kur ve Surucu-Kos her çağrıda kendi sonuç dosyasını bekler: önceki çağrının dosyası beklemeyi bitiremez', () => {
    // K-15 koşusu (2026-12-20): ikinci Kur ilk kurulumdan kalan kurulum-kod.txt ile hemen bitti, program kurulmadan açıldı.
    // Sahte misafirde ilk çağrının dosyası diskte kalır; beklenen dosya komut başlatılırken diskte olmamalıdır.
    const sonuc = islevKos(
      'vm-kabul.ps1',
      ['Al', 'Uac-Kosulu', 'Sonuc-Dosyasi', 'Kur', 'Surucu-Kos', 'Surucu-Iletileri'],
      [
        "$script:SonucSayaci = 0; $script:SurucuCiktilari = @{}; $MisafirDurum = 'C:\\d'; $MisafirEkran = 'C:\\d\\ekran'; $MisafirBesleme = 'C:\\b'; $MisafirAdim = 'C:\\a'; $KurucuAdi = 'k.exe'",
        '$diskte = @{}; $eskiydi = New-Object System.Collections.ArrayList; $komutta = New-Object System.Collections.ArrayList; $sonKomut = @{ metin = [string]::Empty }; $okunan = @{ yol = [string]::Empty }',
        'function Start-Sleep { }',
        'function Dosya-Indir { }',
        'function Ekran-Indir { }',
        "function Dosya-Metni { return 'KOD=0' }",
        'function Gorev-Kos($Ad, $Satirlar, $Kullanici) { $sonKomut.metin = ($Satirlar -join [char]10) }',
        "function Misafir($Komut, $Parametre) { $okunan.yol = $Parametre.yol; return [pscustomobject]@{ satirlar = @('SURUCU_OK adim=1') } }",
        "function Olay-Bekle($Kosullar, $Sn) { $yol = [string]$Kosullar[0].yol; [void]$eskiydi.Add($diskte.ContainsKey($yol)); [void]$komutta.Add($sonKomut.metin.Contains('> ' + $yol + ' ')); $diskte[$yol] = 1; return [pscustomobject]@{ tetiklenen = 'bitti'; gecenMs = 1000 } }",
        "[void](Kur ''); [void](Kur '')",
        "[void](Surucu-Kos 'kapat' 'kapat.json' 120); [void](Surucu-Kos 'kapat' 'kapat.json' 120)",
        '$son = $okunan.yol',
        "[void](Surucu-Iletileri 'kapat')",
        'ConvertTo-Json -Compress -InputObject ([ordered]@{ eskiydi = @($eskiydi); komutta = @($komutta); iletiAyniDosyadan = ($okunan.yol -eq $son) })',
      ].join('\n'),
    );
    expect(sonuc).toEqual({ eskiydi: [false, false, false, false], komutta: [true, true, true, true], iletiAyniDosyadan: true });
    // Sabit adlı sonuç dosyası beklenmez; tek istisna süreç örnekleyicisi (misafir-senaryo.ps1 sabit yola yazar; yalnız K-5, bir kez).
    const metin = oku('vm-kabul.ps1');
    expect(metin).not.toMatch(/\$MisafirDurum \+ '\\(kurulum-kod|yasak-kod|surucu-)/);
    expect(metin.match(/^ +Izleyici-Baslat$/gm)).toHaveLength(1);
  });

  it('VB-7 misafir-surucu.ps1 PostMessage yalnız iki onaylı istisnada geçer: saat adımı (WM_CHAR) ve kurucu düğmesi (WM_COMMAND)', () => {
    // Kullanıcı onayları 2026-12-16 ve 2026-12-18: tam üç satır (sınıftaki tanım, Saat-Yaz, Kimlikle-Bas); e2e testSonu ile aynı sınır.
    const govde = (metin: string, ad: string): string => new RegExp(`\\nfunction ${ad}\\([\\s\\S]*?\\n\\}\\n`).exec(metin)?.[0] ?? '';
    const denetle = (metin: string): { toplam: number; yerinde: number; komut: number } => {
      const satirlar = metin.split('\n').filter((s) => s.includes('PostMessage'));
      const sinif = /public static class IlkAdimSaatAlani \{[\s\S]*?\n\}\n/.exec(metin)?.[0] ?? '';
      const yerler = [sinif, govde(metin, 'Saat-Yaz'), govde(metin, 'Kimlikle-Bas')];
      const komut = govde(metin, 'Kimlikle-Bas').split('\n').filter((s) => /::PostMessage\(\$ust, \$WmCommand, /.test(s)).length;
      return { toplam: satirlar.length, yerinde: satirlar.filter((s) => yerler.some((y) => y.includes(s))).length, komut };
    };
    const metin = oku('misafir-surucu.ps1');
    expect(denetle(metin)).toEqual({ toplam: 3, yerinde: 3, komut: 1 });
    expect(metin).toMatch(/^\$WmCommand = 0x0111$/m);
    // Kırmızı örnek: başka bir işleve eklenen dördüncü PostMessage satırı sınırı bozar.
    const bozuk = metin.replace('\nfunction Ogenin-Metni($Oge) {\n', '\nfunction Ogenin-Metni($Oge) {\n    [void][IlkAdimSaatAlani]::PostMessage([IntPtr]::Zero, 0x0100, [IntPtr]13, [IntPtr]0)\n');
    expect(bozuk).not.toBe(metin);
    expect(denetle(bozuk)).toEqual({ toplam: 4, yerinde: 3, komut: 1 });
  });

  it('VB-7 misafir-surucu.ps1 klasik pencerenin düğmesini sınıfıyla tanır, metni desen yoksa ya da boşsa pencere iletisiyle okur', () => {
    // Lider ölçümü: ileti kutusunun düğmesi UI Automation'da ControlType.Pane gelir ve desen sunmaz; pencere sınıfı Button'dır.
    const sonuc = islevKos(
      'misafir-surucu.ps1',
      ['Dugme-Mi', 'Metin-Sec'],
      [
        '$dugme = @(@($veri.dugme) | ForEach-Object { Dugme-Mi ([string]$_[0]) ([bool]$_[1]) })',
        '$metin = @(@($veri.metin) | ForEach-Object { Metin-Sec $_ })',
        'ConvertTo-Json -Compress -InputObject ([ordered]@{ dugme = $dugme; metin = $metin })',
      ].join('\n'),
      {
        dugme: [['Button', true], ['Button', false], ['Static', true], ['', true], ['button', true]],
        metin: [['desen', 'pencere', 'ad'], ['', 'pencere', 'ad'], [null, '  ', 'ad'], [null, null, null]],
      },
    );
    expect(sonuc).toEqual({ dugme: [true, false, false, false, false], metin: ['desen', 'pencere', 'ad', ''] });
    const metin = oku('misafir-surucu.ps1');
    const govde = (ad: string): string => new RegExp(`^function ${ad}\\b[\\s\\S]*?^\\}`, 'm').exec(metin)?.[0] ?? '';
    for (const ad of ['Kimlikli-Oge', 'Ileti-Yurut']) {
      expect(govde(ad)).toContain('Dugme-Mi');
      expect(govde(ad)).not.toContain('ControlType');
    }
    expect(govde('Ileti-Bekle')).toContain('PencereMetni');
    expect(govde('Ogenin-Metni')).toContain('PencereMetni');
    // Yalnız okuma: WM_GETTEXTLENGTH (0x000E) ve WM_GETTEXT (0x000D), en çok 1 MB karakter.
    expect(metin).toMatch(/public static string PencereMetni\(IntPtr h\)/);
    expect(metin).toContain('0x000E');
    expect(metin).toContain('0x000D');
    expect(metin).toContain('1048576');
  });
});
