param(
    [Parameter(Mandatory = $true)][string]$AdimDosyasi,
    [string]$SurecAdi = '',
    [int]$SurecNo = 0,
    [string]$TurCikti = '',
    [string]$EkranKlasoru = '',
    [int]$PencereSn = 300,
    [int]$OturmaMs = 2500,
    [switch]$TurSayim
)
# misafir-surucu.ps1 -- Y6-8 card P2 (A6, A7, G7, G8), Y7-10 card P2. Drives the ILK ADIM window through UI Automation:
# ValuePattern (write), InvokePattern / TogglePattern / SelectionItemPattern / ExpandCollapsePattern (press),
# WindowPattern (close). No keyboard or mouse input (G7). Window messages go only to windows of the application's own
# process set, found through UI Automation, by window handle: the file dialog (class #32770) gets WM_SETTEXT and the
# change notifications WM_COMMAND (EN_CHANGE, CBN_EDITCHANGE) on the file name box and BM_CLICK on its OK button (Y7-10
# lead decision 2); the time field gets its digits as WM_CHAR, one message per digit, posted to the application's
# render window after UI Automation focused the field's first part (the only exception to G7, approved 2026-12-16; see
# Saat-Yaz). The file is ASCII only (G8): every element name comes from the step file (arac/vm/adim-uret.ts), which
# reads the application's own text constants.
#
# Step file (A6): UTF-8 JSON array of { islem, ad, deger?, tur?, sureSn?, sira? }.
#   bekle  wait until the element is present        yok    wait until the element is NOT present
#   yaz    write deger through ValuePattern          bas    press a button, checkbox, select or link
#   git    press a link and record a tour entry      kapat  close the window; press button "ad" on a close prompt; wait
#                                                           sureSn seconds (60 when absent) until the window is gone:
#                                                           it stays open while the closing backup runs
#   sec    open the list "ad" (combo box), select the item named deger, close the list; the value must read deger
#   pencere  later steps run in the top-level window whose document holds element "ad" (main window <-> Sahne)
#   kucult   minimize the current window (WindowPattern); later steps pick their window again (Sahne becomes visible)
#   geri     restore the minimized top-level windows of the application's own process set (WindowPattern)
#   dosya-ac      the file open dialog of the application: write path deger, press OK, wait until it closes; the
#                 file must exist before; when deger is an existing folder, the dialog is the folder dialog
#   dosya-kaydet  the save dialog: write path deger, press OK, wait until it closes; the file must not exist before
#                 and must exist after (a save to another folder or name fails the step)
#   saat   the time field "ad" (its label): deger {saat+<min>} gives the time; the window is restored if minimized, the
#          field's first part is focused, the four digits are sent (see Saat-Yaz) and the field must then read them
# Y8-6 card P2: the installer's and the uninstaller's own windows (NSIS dialogs, no web document). Elements are found by
# their control id (UI Automation AutomationId), never by name: button names follow the Windows display language (card
# decision L-10). A button is pressed by posting WM_COMMAND (its id, BN_CLICKED) to its dialog: UI Automation Invoke
# would wait while the next modal message box of the same process is open.
#   ileti       a message box (top-level #32770 with the text control 65535) of the process set: its text must contain
#               every string of "parcalar" (whitespace collapsed); the line ILETI kimlik=<ad> metin=<text> is printed;
#               button "ad" (OK 1 in a two-button box, OK 2 in a one-button box, 6 Yes, 7 No) is pressed and the box must close
#   metin-oku   the element with control id "ad" (the license text, 1000): its text must contain every string of
#               "parcalar"; the line METIN kimlik=<ad> uzunluk=<n> is printed (the text itself is not)
#   kimlik-bas  the enabled button with control id "ad" (the license page's accept button, 1) is pressed
#   A classic dialog's button is a Pane without patterns in UI Automation: buttons are recognised by window class
#   (Dugme-Mi); a text with no pattern or a blank one is read with WM_GETTEXT (read only, PencereMetni).
#   ekran (optional on ileti and metin-oku, [a-z0-9-] only): with -EkranKlasoru, after the text matched and before any
#   press, that window alone (the message box; the license page's top-level window) is saved as
#   <EkranKlasoru>\<ekran>.png, even behind other windows (Ekran-Png; evidence only, never fails the step).
#   Functions whose result is captured never print: their log lines go to a list the caller prints (K-15 run 2026-12-18).
#   A step file made only of these three steps does not wait for the application's web document.
# tur: baslik (heading) | alan (edit, combo box) | dugme (button, checkbox, combo box, radio, menu item)
#      | baglanti (hyperlink) | metin (any element). Name match: exact first; fields, links and buttons then accept a
#      name that starts with "ad " (a required field's name ends with the screen reader mark "(zorunlu)", a card link's
#      name carries its description); metin then accepts a name that contains "ad".
#      secenek (radio button): exact, then a name that contains "ad" (a backup row's name also holds its date and size).
# sira (optional, from 1): among the matching elements of the document, the one at this place in document order (an
#      element scrolled out of view counts; hidden ones are not in the tree); the step fails when there is no such
#      element. Without sira: elements on screen first, document order otherwise.
# deger placeholders: {saat+<min>} and {tarih+<min>} become this computer's local time HH:mm and date yyyy-MM-dd, that
#      many minutes from the moment the step runs, rounded up to the next whole minute (the field holds no seconds:
#      the time written is never less than <min> minutes ahead and less than <min> + 1).
# Tour output (A7, -TurCikti): one record per git step: { adres, baslik, hataDurumu }. adres is the path of the
# document address, baslik the first level-1 heading inside element "icerik" (main#icerik), hataDurumu whether an
# alert element exists in the document (see Hata-Durumu). With -TurSayim the record also carries metinSayisi: the
# number of text elements inside "icerik", once two reads in a row agree.
# Last line: SURUCU_OK adim=<n> or SURUCU_HATA adim=<index> islem=<islem> neden=<short>. The value of "deger" is
# never printed.
#
# Window: -SurecNo <pid> (the process and its descendants; host test) or -SurecAdi <name> (VM: IlkAdim; the installer
# IlkAdim-Kurulum-<version>; the uninstaller's copy IlkAdimKaldirici).
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false)
Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public static class IlkAdimDosyaPenceresi {
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern IntPtr SendMessage(IntPtr h, uint m, IntPtr w, string l);
    [DllImport("user32.dll")] public static extern IntPtr SendMessage(IntPtr h, uint m, IntPtr w, IntPtr l);
    [DllImport("user32.dll")] public static extern IntPtr SendMessageTimeout(IntPtr h, uint m, IntPtr w, IntPtr l, uint bayrak, uint ms, out IntPtr sonuc);
    [DllImport("user32.dll")] public static extern IntPtr GetParent(IntPtr h);
    [DllImport("user32.dll")] public static extern int GetDlgCtrlID(IntPtr h);
    [DllImport("user32.dll")] public static extern bool IsWindow(IntPtr h);
    [DllImport("user32.dll")] public static extern IntPtr GetAncestor(IntPtr h, uint tur);
    [StructLayout(LayoutKind.Sequential)] public struct Dikdortgen { public int Sol, Ust, Sag, Alt; }
    [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out Dikdortgen d);
    [DllImport("user32.dll")] public static extern bool PrintWindow(IntPtr h, IntPtr hdc, uint bayrak);
    [DllImport("user32.dll", EntryPoint = "SendMessageW")] static extern IntPtr UzunlukIletisi(IntPtr h, uint m, IntPtr w, IntPtr l);
    [DllImport("user32.dll", CharSet = CharSet.Unicode, EntryPoint = "SendMessageW")] static extern IntPtr MetinIletisi(IntPtr h, uint m, IntPtr w, System.Text.StringBuilder l);
    // Read only: WM_GETTEXTLENGTH (0x000E), then WM_GETTEXT (0x000D); at most 1048576 characters.
    public static string PencereMetni(IntPtr h) {
        if (h == IntPtr.Zero) return "";
        long n = UzunlukIletisi(h, 0x000E, IntPtr.Zero, IntPtr.Zero).ToInt64();
        if (n <= 0) return "";
        if (n > 1048576) n = 1048576;
        var s = new System.Text.StringBuilder((int)n + 1);
        MetinIletisi(h, 0x000D, (IntPtr)(n + 1), s);
        return s.ToString();
    }
}
public static class IlkAdimSaatAlani {
    [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr h, uint m, IntPtr w, IntPtr l);
    public delegate bool Gezgin(IntPtr h, IntPtr l);
    [DllImport("user32.dll")] static extern bool EnumChildWindows(IntPtr ust, Gezgin g, IntPtr l);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr h, System.Text.StringBuilder s, int n);
    // The render widget of the application window (Chromium draws the page and takes its input there).
    public static IntPtr Cizim(IntPtr ust) {
        IntPtr bulunan = IntPtr.Zero;
        EnumChildWindows(ust, (h, l) => {
            var s = new System.Text.StringBuilder(64);
            GetClassName(h, s, 64);
            if (s.ToString() == "Chrome_RenderWidgetHostHWND") { bulunan = h; return false; }
            return true;
        }, IntPtr.Zero);
        return bulunan;
    }
}
'@

$A = [System.Windows.Automation.AutomationElement]
$Kapsam = [System.Windows.Automation.TreeScope]
$Tip = [System.Windows.Automation.ControlType]
$BaslikYok = 80050

$script:Pencere = $null
$script:Sira = 0
$script:Islem = ''

function Bitir-Hata([string]$Neden) {
    Write-Output ('SURUCU_HATA adim=' + $script:Sira + ' islem=' + $script:Islem + ' neden=' + $Neden)
    exit 1
}

function Surec-Kumesi {
    $kume = New-Object 'System.Collections.Generic.HashSet[int]'
    if ($SurecNo -gt 0) {
        [void]$kume.Add($SurecNo)
        $tumu = @(Get-CimInstance -ClassName Win32_Process | Select-Object ProcessId, ParentProcessId)
        $degisti = $true
        while ($degisti) {
            $degisti = $false
            foreach ($s in $tumu) {
                if ($kume.Contains([int]$s.ParentProcessId) -and $kume.Add([int]$s.ProcessId)) { $degisti = $true }
            }
        }
    }
    if ($SurecAdi -ne '') {
        foreach ($s in @(Get-Process -Name $SurecAdi -ErrorAction SilentlyContinue)) { [void]$kume.Add([int]$s.Id) }
    }
    return ,$kume
}

function Ust-Pencereler($Kume) {
    $sonuc = New-Object System.Collections.Generic.List[object]
    foreach ($p in @($A::RootElement.FindAll($Kapsam::Children, [System.Windows.Automation.Condition]::TrueCondition))) {
        try { if ($Kume.Contains([int]$p.Current.ProcessId)) { [void]$sonuc.Add($p) } } catch { }
    }
    return ,$sonuc
}

function Belge-Bul($Pencere) {
    $kosul = New-Object System.Windows.Automation.PropertyCondition($A::AutomationIdProperty, 'RootWebArea')
    try { return $Pencere.FindFirst($Kapsam::Descendants, $kosul) } catch { return $null }
}

function Pencere-Al {
    if ($null -ne $script:Pencere) {
        try { [void]$script:Pencere.Current.ProcessId; return $script:Pencere } catch { $script:Pencere = $null }
    }
    foreach ($p in (Ust-Pencereler (Surec-Kumesi))) {
        try {
            if (($p.Current.ClassName -eq 'Chrome_WidgetWin_1') -and ($null -ne (Belge-Bul $p))) { $script:Pencere = $p; return $p }
        } catch { }
    }
    return $null
}

# Chromium builds its accessibility tree lazily: the document appears only after a client asks for it.
function Belge-Al {
    $p = Pencere-Al
    if ($null -eq $p) { return $null }
    return Belge-Bul $p
}

function Belge-Bekle([int]$Sn) {
    $saat = [System.Diagnostics.Stopwatch]::StartNew()
    while ($saat.Elapsed.TotalSeconds -lt $Sn) {
        $b = Belge-Al
        if ($null -ne $b) { return $b }
        Start-Sleep -Milliseconds 500
    }
    return $null
}

# Heading level 0 (none) ... 9. The managed client returns an internal enumeration (no PropertyCondition can be built
# for it) whose text is "Level<n>" or the raw identifier (80050 + n).
function Baslik-Duzeyi($Oge) {
    try { $v = $Oge.GetCurrentPropertyValue($A::HeadingLevelProperty) } catch { return 0 }
    $m = [regex]::Match([string]$v, 'Level(\d)')
    if ($m.Success) { return [int]$m.Groups[1].Value }
    try { $n = [int]$v } catch { return 0 }
    if (($n -gt $BaslikYok) -and ($n -le ($BaslikYok + 9))) { return ($n - $BaslikYok) }
    return 0
}

function Tur-Uyar($Oge, [string]$Tur) {
    $t = $Oge.Current.ControlType
    switch ($Tur) {
        'baslik' { return ((Baslik-Duzeyi $Oge) -gt 0) }
        'alan' { return (($t -eq $Tip::Edit) -or ($t -eq $Tip::ComboBox) -or ($t -eq $Tip::Spinner)) }
        'dugme' { return (($t -eq $Tip::Button) -or ($t -eq $Tip::CheckBox) -or ($t -eq $Tip::ComboBox) -or ($t -eq $Tip::RadioButton) -or ($t -eq $Tip::MenuItem)) }
        'baglanti' { return ($t -eq $Tip::Hyperlink) }
        'secenek' { return ($t -eq $Tip::RadioButton) }
        default { return $true }
    }
}

function Ogeleri-Bul($Belge, [string]$Ad, [string]$Tur, [bool]$BelgeSirasi = $false) {
    $bulunan = New-Object System.Collections.Generic.List[object]
    $adKosulu = New-Object System.Windows.Automation.PropertyCondition($A::NameProperty, $Ad)
    foreach ($o in @($Belge.FindAll($Kapsam::Descendants, $adKosulu))) {
        try { if (Tur-Uyar $o $Tur) { [void]$bulunan.Add($o) } } catch { }
    }
    if (($bulunan.Count -eq 0) -and ($Tur -ne 'baslik')) {
        foreach ($o in @($Belge.FindAll($Kapsam::Descendants, [System.Windows.Automation.Condition]::TrueCondition))) {
            try {
                $n = [string]$o.Current.Name
                $uyar = $false
                if (($Tur -eq 'metin') -or ($Tur -eq '') -or ($Tur -eq 'secenek')) { $uyar = $n.Contains($Ad) } else { $uyar = $n.StartsWith($Ad + ' ') }
                if ($uyar -and (Tur-Uyar $o $Tur)) { [void]$bulunan.Add($o) }
            } catch { }
        }
    }
    if ($BelgeSirasi) { return ,($bulunan.ToArray()) }
    # Elements on screen first; document order otherwise.
    $gorunen = @($bulunan | Where-Object { try { -not $_.Current.IsOffscreen } catch { $false } })
    $gizli = @($bulunan | Where-Object { try { $_.Current.IsOffscreen } catch { $false } })
    return ,(@($gorunen) + @($gizli))
}

function Gorunur-Mu($Oge) {
    try { return (-not $Oge.Current.IsOffscreen) } catch { return $false }
}

# With $Sira > 0 the element is the match at that place in document order (lead decision 3).
function Oge-Bekle([string]$Ad, [string]$Tur, [int]$Sn, [bool]$EtkinOlsun, [int]$Sira = 0) {
    $saat = [System.Diagnostics.Stopwatch]::StartNew()
    do {
        $b = Belge-Al
        if ($null -ne $b) {
            # Ogeleri-Bul returns its list as one object (unary comma); @() here would wrap it once more.
            $adaylar = Ogeleri-Bul $b $Ad $Tur ($Sira -gt 0)
            if ($Sira -gt 0) {
                if ($adaylar.Count -ge $Sira) { $adaylar = @($adaylar[$Sira - 1]) } else { $adaylar = @() }
            }
            foreach ($o in $adaylar) {
                try { if ((-not $EtkinOlsun) -or $o.Current.IsEnabled) { return $o } } catch { }
            }
        }
        Start-Sleep -Milliseconds 250
    } while ($saat.Elapsed.TotalSeconds -lt $Sn)
    return $null
}

function Desen-Al($Oge, $Desen) {
    $d = $null
    if ($Oge.TryGetCurrentPattern($Desen, [ref]$d)) { return $d }
    return $null
}

function Bas($Oge) {
    $t = $Oge.Current.ControlType
    if ($t -eq $Tip::CheckBox) {
        $g = Desen-Al $Oge ([System.Windows.Automation.TogglePattern]::Pattern)
        if ($null -ne $g) {
            if ($g.Current.ToggleState -ne [System.Windows.Automation.ToggleState]::On) { $g.Toggle() }
            return $true
        }
    }
    $i = Desen-Al $Oge ([System.Windows.Automation.InvokePattern]::Pattern)
    if ($null -ne $i) { $i.Invoke(); return $true }
    $g = Desen-Al $Oge ([System.Windows.Automation.TogglePattern]::Pattern)
    if ($null -ne $g) { $g.Toggle(); return $true }
    $s = Desen-Al $Oge ([System.Windows.Automation.SelectionItemPattern]::Pattern)
    if ($null -ne $s) { $s.Select(); return $true }
    $e = Desen-Al $Oge ([System.Windows.Automation.ExpandCollapsePattern]::Pattern)
    if ($null -ne $e) { $e.Expand(); return $true }
    return $false
}

function Adres-Al {
    $b = Belge-Al
    if ($null -eq $b) { return '' }
    $v = Desen-Al $b ([System.Windows.Automation.ValuePattern]::Pattern)
    if ($null -eq $v) { return '' }
    try { return [string]$v.Current.Value } catch { return '' }
}

function Yol([string]$Adres) {
    try { return ([Uri]$Adres).AbsolutePath } catch { return '' }
}

function Sayfa-Basligi {
    $b = Belge-Al
    if ($null -eq $b) { return $null }
    $ana = $b.FindFirst($Kapsam::Descendants, (New-Object System.Windows.Automation.PropertyCondition($A::AutomationIdProperty, 'icerik')))
    if ($null -eq $ana) { return $null }
    $kosul = New-Object System.Windows.Automation.PropertyCondition($A::ControlTypeProperty, $Tip::Text)
    foreach ($h in @($ana.FindAll($Kapsam::Descendants, $kosul))) {
        try { if ((Baslik-Duzeyi $h) -eq 1) { return ([string]$h.Current.Name).Trim() } } catch { }
    }
    return $null
}

# The managed UIA client cannot read AriaRole, LiveSetting or LegacyIAccessibleRole ("unsupported property", measured).
# Chromium exposes role="alert" as a Text element that is not a heading and has no TextPattern; ordinary text has a
# TextPattern, headings have a heading level. That signature is the error state here; the host test compares it with
# Playwright's own criterion on every tour page.
function Hata-Durumu {
    $b = Belge-Al
    if ($null -eq $b) { return $false }
    $kosul = New-Object System.Windows.Automation.AndCondition(
        (New-Object System.Windows.Automation.PropertyCondition($A::ControlTypeProperty, $Tip::Text)),
        (New-Object System.Windows.Automation.PropertyCondition($A::IsTextPatternAvailableProperty, $false)))
    foreach ($o in @($b.FindAll($Kapsam::Descendants, $kosul))) {
        try { if ((Baslik-Duzeyi $o) -eq 0) { return $true } } catch { }
    }
    return $false
}

# After a link press: the address changes (a client-side route changes it at once; a link to the page already open
# leaves it as it is, so after 5 s the same page counts), then the level-1 heading must read the same twice in a row
# (the router may keep the previous page on screen while the next one loads). The tour record shows the address.
function Gezinti-Bekle([string]$Onceki, [int]$Sn) {
    $saat = [System.Diagnostics.Stopwatch]::StartNew()
    while (((Adres-Al) -eq $Onceki) -and ($saat.Elapsed.TotalSeconds -lt 5)) {
        Start-Sleep -Milliseconds 200
    }
    Start-Sleep -Milliseconds $OturmaMs
    $sonBaslik = $null
    $sonAdres = $null
    while ($saat.Elapsed.TotalSeconds -lt ($Sn + ($OturmaMs / 1000))) {
        $adres = Adres-Al
        $baslik = Sayfa-Basligi
        if (($null -ne $baslik) -and ($baslik -eq $sonBaslik) -and ($adres -eq $sonAdres)) {
            $kayit = [ordered]@{ adres = (Yol $adres); baslik = $baslik; hataDurumu = (Hata-Durumu) }
            if ($TurSayim) {
                $sayi = Metin-Sayisi-Bekle ($Sn + ($OturmaMs / 1000) - $saat.Elapsed.TotalSeconds)
                if ($sayi -lt 0) { return $null }
                $kayit.metinSayisi = $sayi
            }
            return $kayit
        }
        $sonBaslik = $baslik
        $sonAdres = $adres
        Start-Sleep -Milliseconds 500
    }
    return $null
}

function Metin-Sayisi {
    $b = Belge-Al
    if ($null -eq $b) { return -1 }
    $ana = $b.FindFirst($Kapsam::Descendants, (New-Object System.Windows.Automation.PropertyCondition($A::AutomationIdProperty, 'icerik')))
    if ($null -eq $ana) { return -1 }
    $kosul = New-Object System.Windows.Automation.PropertyCondition($A::ControlTypeProperty, $Tip::Text)
    return @($ana.FindAll($Kapsam::Descendants, $kosul)).Count
}

# -TurSayim: the text element count of "icerik", once two reads 500 ms apart agree; -1 when they never do.
function Metin-Sayisi-Bekle([double]$Sn) {
    $saat = [System.Diagnostics.Stopwatch]::StartNew()
    $onceki = -2
    do {
        $sayi = Metin-Sayisi
        if (($sayi -ge 0) -and ($sayi -eq $onceki)) { return $sayi }
        $onceki = $sayi
        Start-Sleep -Milliseconds 500
    } while ($saat.Elapsed.TotalSeconds -lt [Math]::Max($Sn, 2))
    return -1
}

# {saat+<min>} -> HH:mm, {tarih+<min>} -> yyyy-MM-dd of this computer's local time, that many minutes ahead, rounded up
# to the next whole minute.
function Deger-Doldur([string]$Deger) {
    $simdi = Get-Date
    $kalan = $simdi.Ticks % [TimeSpan]::TicksPerMinute
    if ($kalan -gt 0) { $simdi = $simdi.AddTicks([TimeSpan]::TicksPerMinute - $kalan) }
    return [regex]::Replace($Deger, '\{(saat|tarih)\+(\d+)\}', {
        param($m)
        $an = $simdi.AddMinutes([int]$m.Groups[2].Value)
        if ($m.Groups[1].Value -eq 'saat') { return $an.ToString('HH:mm', [System.Globalization.CultureInfo]::InvariantCulture) }
        return $an.ToString('yyyy-MM-dd', [System.Globalization.CultureInfo]::InvariantCulture)
    })
}

function Pencere-Sec([string]$Ad, [string]$Tur, [int]$Sn) {
    $saat = [System.Diagnostics.Stopwatch]::StartNew()
    do {
        foreach ($p in (Ust-Pencereler (Surec-Kumesi))) {
            try {
                if ($p.Current.ClassName -ne 'Chrome_WidgetWin_1') { continue }
                $b = Belge-Bul $p
                if ($null -eq $b) { continue }
                if ((Ogeleri-Bul $b $Ad $Tur).Count -gt 0) { $script:Pencere = $p; return $true }
            } catch { }
        }
        Start-Sleep -Milliseconds 250
    } while ($saat.Elapsed.TotalSeconds -lt $Sn)
    return $false
}

function Deger-Oku($Oge) {
    $v = Desen-Al $Oge ([System.Windows.Automation.ValuePattern]::Pattern)
    if ($null -eq $v) { return $null }
    try { return [string]$v.Current.Value } catch { return $null }
}

# Native select: the items are children of the combo box once it is expanded. Radix select: the list is a separate
# element of the document (portal). The list is closed after the selection; the value must then read $Secenek.
function Sec($Kutu, [string]$Secenek, [int]$Sn) {
    $ac = Desen-Al $Kutu ([System.Windows.Automation.ExpandCollapsePattern]::Pattern)
    if ($null -eq $ac) { return 'desen-yok' }
    $ac.Expand()
    $adKosulu = New-Object System.Windows.Automation.AndCondition(
        (New-Object System.Windows.Automation.PropertyCondition($A::NameProperty, $Secenek)),
        (New-Object System.Windows.Automation.PropertyCondition($A::ControlTypeProperty, $Tip::ListItem)))
    $saat = [System.Diagnostics.Stopwatch]::StartNew()
    $liste = $null
    do {
        $liste = $Kutu.FindFirst($Kapsam::Descendants, $adKosulu)
        if ($null -eq $liste) {
            $b = Belge-Al
            if ($null -ne $b) { $liste = @($b.FindAll($Kapsam::Descendants, $adKosulu) | Where-Object { Gorunur-Mu $_ }) | Select-Object -First 1 }
        }
        if ($null -eq $liste) { Start-Sleep -Milliseconds 250 }
    } while (($null -eq $liste) -and ($saat.Elapsed.TotalSeconds -lt $Sn))
    if ($null -eq $liste) { return 'secenek-yok' }
    $s = Desen-Al $liste ([System.Windows.Automation.SelectionItemPattern]::Pattern)
    if ($null -ne $s) { $s.Select() } elseif (-not (Bas $liste)) { return 'desen-yok' }
    try { if ($ac.Current.ExpandCollapseState -eq [System.Windows.Automation.ExpandCollapseState]::Expanded) { $ac.Collapse() } } catch { }
    $saat.Restart()
    while ($saat.Elapsed.TotalSeconds -lt 5) {
        $deger = Deger-Oku $Kutu
        if (($null -eq $deger) -or ($deger -eq $Secenek)) { return '' }
        Start-Sleep -Milliseconds 250
    }
    return 'secilmedi'
}

# The file dialog (#32770) of the application: a top-level window of the process set, or one owned by such a window.
function Dosya-Penceresi([int]$Sn) {
    $sinif = New-Object System.Windows.Automation.PropertyCondition($A::ClassNameProperty, '#32770')
    $saat = [System.Diagnostics.Stopwatch]::StartNew()
    do {
        $kume = Surec-Kumesi
        foreach ($p in (Ust-Pencereler $kume)) {
            try {
                $adaylar = @()
                if ($p.Current.ClassName -eq '#32770') { $adaylar += $p }
                $adaylar += @($p.FindAll($Kapsam::Children, $sinif))
                foreach ($d in $adaylar) { if ($kume.Contains([int]$d.Current.ProcessId)) { return $d } }
            } catch { }
        }
        Start-Sleep -Milliseconds 250
    } while ($saat.Elapsed.TotalSeconds -lt $Sn)
    return $null
}

# Open dialog: file name box 1148 (ComboBoxEx32 > ComboBox > Edit); save dialog: 1001 (ComboBox > Edit); folder dialog:
# 1152, a plain Edit that is a child of the dialog itself (measured 2026-12-22, Y8-10 card P2).
function Dosya-Adi-Kutusu($Pencere, [int]$Sn, [bool]$Klasor = $false) {
    $kimlikler = @('1148', '1001')
    if ($Klasor) { $kimlikler = @('1152') }
    $saat = [System.Diagnostics.Stopwatch]::StartNew()
    do {
        foreach ($kimlik in $kimlikler) {
            $kosul = New-Object System.Windows.Automation.AndCondition(
                (New-Object System.Windows.Automation.PropertyCondition($A::AutomationIdProperty, $kimlik)),
                (New-Object System.Windows.Automation.PropertyCondition($A::ClassNameProperty, 'Edit')))
            $e = $Pencere.FindFirst($Kapsam::Descendants, $kosul)
            if ($null -ne $e) { return $e }
        }
        Start-Sleep -Milliseconds 250
    } while ($saat.Elapsed.TotalSeconds -lt $Sn)
    return $null
}

function Dosya-Penceresini-Yurut([string]$Yol, [int]$Sn) {
    $d = Dosya-Penceresi $Sn
    if ($null -eq $d) { return 'dosya-penceresi-yok' }
    $klasor = [System.IO.Directory]::Exists($Yol)
    $kutu = Dosya-Adi-Kutusu $d $Sn $klasor
    if ($null -eq $kutu) { return 'dosya-adi-yok' }
    $tamam = $d.FindFirst($Kapsam::Children, (New-Object System.Windows.Automation.PropertyCondition($A::AutomationIdProperty, '1')))
    if ($null -eq $tamam) { return 'tamam-yok' }
    $W = [IlkAdimDosyaPenceresi]
    $pencereNo = [IntPtr]$d.Current.NativeWindowHandle
    $kutuNo = [IntPtr]$kutu.Current.NativeWindowHandle
    [void]$W::SendMessage($kutuNo, 0x000C, [IntPtr]::Zero, $Yol)
    $ust = $W::GetParent($kutuNo)
    $ustUst = $W::GetParent($ust)
    # WM_COMMAND: EN_CHANGE (0x0300) to the combo box, CBN_EDITCHANGE (5) to its parent: the dialog reads the new name.
    # In the folder dialog the box has no combo box: EN_CHANGE goes to the dialog, there is no second message.
    [void]$W::SendMessage($ust, 0x0111, [IntPtr](0x03000000 -bor ($W::GetDlgCtrlID($kutuNo) -band 0xFFFF)), $kutuNo)
    if (-not $klasor) { [void]$W::SendMessage($ustUst, 0x0111, [IntPtr](0x00050000 -bor ($W::GetDlgCtrlID($ust) -band 0xFFFF)), $ust) }
    # BM_CLICK; SMTO_ABORTIFHUNG (2): the call returns at the latest after 5 s, the dialog is then watched below.
    $sonuc = [IntPtr]::Zero
    [void]$W::SendMessageTimeout([IntPtr]$tamam.Current.NativeWindowHandle, 0x00F5, [IntPtr]::Zero, [IntPtr]::Zero, 2, 5000, [ref]$sonuc)
    $saat = [System.Diagnostics.Stopwatch]::StartNew()
    while ($W::IsWindow($pencereNo)) {
        if ($saat.Elapsed.TotalSeconds -ge $Sn) { return 'dosya-penceresi-kapanmadi' }
        Start-Sleep -Milliseconds 250
    }
    return ''
}

function Dosya-Bekle([string]$Yol, [int]$Sn) {
    $saat = [System.Diagnostics.Stopwatch]::StartNew()
    $onceki = -1
    while ($saat.Elapsed.TotalSeconds -lt $Sn) {
        if ([System.IO.File]::Exists($Yol)) {
            $boy = (New-Object System.IO.FileInfo($Yol)).Length
            if (($boy -gt 0) -and ($boy -eq $onceki)) { return $true }
            $onceki = $boy
        }
        Start-Sleep -Milliseconds 500
    }
    return $false
}

# The time field (Chromium <input type=time>) has one part per unit and neither ValuePattern.SetValue nor RangeValue
# writes it. Its first part is focused through UI Automation and each digit is posted as one WM_CHAR to the
# application's own render window; the part moves on to the minutes by itself. The digits read back from the parts
# must equal the four digits of $Saat (HH:mm). A minimized window takes no input, so it is restored first.
function Saat-Parcalari($Alan) {
    $odakli = New-Object System.Windows.Automation.PropertyCondition($A::IsKeyboardFocusableProperty, $true)
    return ,@($Alan.FindAll($Kapsam::Descendants, $odakli))
}

# The element named $Ad (any type; the label carries the same name) that holds the time parts.
function Saat-Alani-Bekle([string]$Ad, [int]$Sn) {
    $sure = [System.Diagnostics.Stopwatch]::StartNew()
    do {
        $b = Belge-Al
        if ($null -ne $b) {
            foreach ($o in (Ogeleri-Bul $b $Ad '')) {
                try { if ((Saat-Parcalari $o).Count -ge 2) { return $o } } catch { }
            }
        }
        Start-Sleep -Milliseconds 250
    } while ($sure.Elapsed.TotalSeconds -lt $Sn)
    return $null
}

function Saat-Yaz($Alan, [string]$Saat) {
    $rakamlar = $Saat -replace '\D', ''
    if ($rakamlar.Length -ne 4) { return 'saat-bicimi' }
    $p = Pencere-Al
    if ($null -eq $p) { return 'pencere-yok' }
    $w = Desen-Al $p ([System.Windows.Automation.WindowPattern]::Pattern)
    if (($null -ne $w) -and ($w.Current.WindowVisualState -eq [System.Windows.Automation.WindowVisualState]::Minimized)) {
        $w.SetWindowVisualState([System.Windows.Automation.WindowVisualState]::Normal)
        Start-Sleep -Milliseconds 500
    }
    $parcalar = Saat-Parcalari $Alan
    if ($parcalar.Count -lt 2) { return 'saat-parcasi-yok' }
    $cizim = [IlkAdimSaatAlani]::Cizim([IntPtr]$p.Current.NativeWindowHandle)
    if ($cizim -eq [IntPtr]::Zero) { return 'cizim-penceresi-yok' }
    $parcalar[0].SetFocus()
    Start-Sleep -Milliseconds 150
    foreach ($r in $rakamlar.ToCharArray()) {
        [void][IlkAdimSaatAlani]::PostMessage($cizim, 0x0102, [IntPtr][int]$r, [IntPtr]1)
        Start-Sleep -Milliseconds 30
    }
    $sure = [System.Diagnostics.Stopwatch]::StartNew()
    do {
        Start-Sleep -Milliseconds 250
        $okunan = ''
        foreach ($parca in @($parcalar[0], $parcalar[1])) {
            $d = (Deger-Oku $parca) -replace '\D', ''
            if ($d.Length -eq 1) { $d = '0' + $d }
            $okunan += $d
        }
        if ($okunan -eq $rakamlar) { return '' }
    } while ($sure.Elapsed.TotalSeconds -lt 5)
    return 'saat-okunamadi'
}

function Kucult([int]$Sn) {
    $p = Pencere-Al
    if ($null -eq $p) { return 'pencere-yok' }
    $w = Desen-Al $p ([System.Windows.Automation.WindowPattern]::Pattern)
    if ($null -eq $w) { return 'desen-yok' }
    $w.SetWindowVisualState([System.Windows.Automation.WindowVisualState]::Minimized)
    $script:Pencere = $null
    $saat = [System.Diagnostics.Stopwatch]::StartNew()
    do {
        try { if ($w.Current.WindowVisualState -eq [System.Windows.Automation.WindowVisualState]::Minimized) { return '' } } catch { }
        Start-Sleep -Milliseconds 250
    } while ($saat.Elapsed.TotalSeconds -lt $Sn)
    return 'kuculmedi'
}

# Only top-level windows of the application's own process set (Ust-Pencereler) are restored.
function Geri([int]$Sn) {
    $minik = [System.Windows.Automation.WindowVisualState]::Minimized
    $sayi = 0
    foreach ($p in (Ust-Pencereler (Surec-Kumesi))) {
        try {
            $w = Desen-Al $p ([System.Windows.Automation.WindowPattern]::Pattern)
            if (($null -ne $w) -and ($w.Current.WindowVisualState -eq $minik)) {
                $w.SetWindowVisualState([System.Windows.Automation.WindowVisualState]::Normal)
                $sayi++
            }
        } catch { }
    }
    if ($sayi -eq 0) { return 'kucuk-pencere-yok' }
    $saat = [System.Diagnostics.Stopwatch]::StartNew()
    do {
        $kalan = 0
        foreach ($p in (Ust-Pencereler (Surec-Kumesi))) {
            try {
                $w = Desen-Al $p ([System.Windows.Automation.WindowPattern]::Pattern)
                if (($null -ne $w) -and ($w.Current.WindowVisualState -eq $minik)) { $kalan++ }
            } catch { }
        }
        if ($kalan -eq 0) { $script:Pencere = $null; return '' }
        Start-Sleep -Milliseconds 250
    } while ($saat.Elapsed.TotalSeconds -lt $Sn)
    return 'geri-gelmedi'
}

# ---- Y8-6 card P2: installer and uninstaller dialogs ----

$IletiMetniKimligi = '65535'
$WmCommand = 0x0111
$PencereIslemleri = @('ileti', 'metin-oku', 'kimlik-bas')

function Metin-Normal([string]$Metin) {
    return (($Metin -replace '\s+', ' ').Trim())
}

# Pure: how many of the expected strings the text does not contain (whitespace collapsed on both sides; exact case).
function Parcalar-Eksik([string]$Metin, $Parcalar) {
    $metinNormal = Metin-Normal $Metin
    $eksik = 0
    foreach ($parca in @($Parcalar)) {
        $p = Metin-Normal ([string]$parca)
        if (($p -ne '') -and ($metinNormal.IndexOf($p, [System.StringComparison]::Ordinal) -lt 0)) { $eksik++ }
    }
    return $eksik
}

# Pure: the window class decides (a classic dialog's button is a Pane without patterns in UI Automation); a disabled one is not.
function Dugme-Mi([string]$Sinif, [bool]$Etkin) {
    return (($Sinif -ceq 'Button') -and $Etkin)
}

# Pure: the first candidate whose text is not blank, in order; '' when none.
function Metin-Sec($Adaylar) {
    foreach ($a in @($Adaylar)) { if (([string]$a).Trim() -ne '') { return [string]$a } }
    return ''
}

function Kimlik-Kosulu([string]$Kimlik) {
    return (New-Object System.Windows.Automation.PropertyCondition($A::AutomationIdProperty, $Kimlik))
}

# A message box of the process set: a top-level dialog (#32770) holding the text control 65535.
function Ileti-Bekle([int]$Sn) {
    $saat = [System.Diagnostics.Stopwatch]::StartNew()
    do {
        foreach ($p in (Ust-Pencereler (Surec-Kumesi))) {
            try {
                if ($p.Current.ClassName -ne '#32770') { continue }
                $metin = $p.FindFirst($Kapsam::Descendants, (Kimlik-Kosulu $IletiMetniKimligi))
                if ($null -ne $metin) {
                    $okunan = Metin-Sec @([string]$metin.Current.Name, [IlkAdimDosyaPenceresi]::PencereMetni([IntPtr]$metin.Current.NativeWindowHandle))
                    return @{ pencere = $p; metin = $okunan }
                }
            } catch { }
        }
        Start-Sleep -Milliseconds 250
    } while ($saat.Elapsed.TotalSeconds -lt $Sn)
    return $null
}

# The first element with this control id in a top-level window of the process set; Dugme: an enabled button only.
function Kimlikli-Oge([string]$Kimlik, [bool]$Dugme, [int]$Sn) {
    $saat = [System.Diagnostics.Stopwatch]::StartNew()
    do {
        foreach ($p in (Ust-Pencereler (Surec-Kumesi))) {
            try {
                foreach ($o in @($p.FindAll($Kapsam::Descendants, (Kimlik-Kosulu $Kimlik)))) {
                    if (-not $Dugme) { return $o }
                    if (Dugme-Mi ([string]$o.Current.ClassName) ([bool]$o.Current.IsEnabled)) { return $o }
                }
            } catch { }
        }
        Start-Sleep -Milliseconds 250
    } while ($saat.Elapsed.TotalSeconds -lt $Sn)
    return $null
}

# WM_COMMAND (control id, BN_CLICKED = 0) posted to the button's dialog; lParam is the button's window.
function Kimlikle-Bas($Dugme) {
    $h = [IntPtr]$Dugme.Current.NativeWindowHandle
    if ($h -eq [IntPtr]::Zero) { return 'tutamac-yok' }
    $ust = [IlkAdimDosyaPenceresi]::GetParent($h)
    if ($ust -eq [IntPtr]::Zero) { return 'ust-yok' }
    $kimlik = [IlkAdimDosyaPenceresi]::GetDlgCtrlID($h)
    if (-not [IlkAdimSaatAlani]::PostMessage($ust, $WmCommand, [IntPtr]$kimlik, $h)) { return 'gonderilemedi' }
    return ''
}

function Ogenin-Metni($Oge) {
    # TextPattern, then ValuePattern; with neither, or a blank text, the window's own text (WM_GETTEXT), then the name.
    $desen = ''
    $t = Desen-Al $Oge ([System.Windows.Automation.TextPattern]::Pattern)
    if ($null -ne $t) { $desen = [string]$t.DocumentRange.GetText(-1) }
    else {
        $v = Desen-Al $Oge ([System.Windows.Automation.ValuePattern]::Pattern)
        if ($null -ne $v) { $desen = [string]$v.Current.Value }
    }
    return (Metin-Sec @($desen, [IlkAdimDosyaPenceresi]::PencereMetni([IntPtr]$Oge.Current.NativeWindowHandle), [string]$Oge.Current.Name))
}

# The window Pencere alone as PNG into EkranKlasoru\<Ad>.png. PrintWindow (2 = PW_RENDERFULLCONTENT) reads the window's own
# drawing, so a window behind others is complete; no input, no focus or window order change.
# Returns the log line; a failure is reported in that line and never fails the step.
function Ekran-Png([string]$Ad, [IntPtr]$Pencere) {
    try {
        Add-Type -AssemblyName System.Drawing
        $alan = New-Object 'IlkAdimDosyaPenceresi+Dikdortgen'
        if (-not [IlkAdimDosyaPenceresi]::GetWindowRect($Pencere, [ref]$alan)) { return ('EKRAN ad=' + $Ad + ' hata=GetWindowRect') }
        $yol = Join-Path $EkranKlasoru ($Ad + '.png')
        $resim = New-Object System.Drawing.Bitmap(($alan.Sag - $alan.Sol), ($alan.Alt - $alan.Ust))
        try {
            $g = [System.Drawing.Graphics]::FromImage($resim)
            try {
                $hdc = $g.GetHdc()
                try { $cizildi = [IlkAdimDosyaPenceresi]::PrintWindow($Pencere, $hdc, 2) } finally { $g.ReleaseHdc($hdc) }
            } finally { $g.Dispose() }
            if (-not $cizildi) { return ('EKRAN ad=' + $Ad + ' hata=PrintWindow') }
            [void][System.IO.Directory]::CreateDirectory($EkranKlasoru)
            $resim.Save($yol, [System.Drawing.Imaging.ImageFormat]::Png)
        } finally { $resim.Dispose() }
        return ('EKRAN ad=' + $Ad + ' bayt=' + ([System.IO.FileInfo]$yol).Length)
    } catch {
        return ('EKRAN ad=' + $Ad + ' hata=' + $_.Exception.GetType().Name)
    }
}

# Returns only the reason ('' = done); log lines go to Gunluk, which the caller prints.
function Ileti-Yurut([string]$Kimlik, $Parcalar, [int]$Sn, [string]$Ekran, $Gunluk) {
    $i = Ileti-Bekle $Sn
    if ($null -eq $i) { return 'ileti-yok' }
    $Gunluk.Add('ILETI kimlik=' + $Kimlik + ' metin=' + (Metin-Normal $i.metin))
    if ((Parcalar-Eksik $i.metin $Parcalar) -gt 0) { return 'metin-eksik' }
    $h = [IntPtr]$i.pencere.Current.NativeWindowHandle
    if (($Ekran -ne '') -and ($EkranKlasoru -ne '')) { $Gunluk.Add((Ekran-Png $Ekran $h)) }
    $d = $i.pencere.FindFirst($Kapsam::Descendants, (Kimlik-Kosulu $Kimlik))
    if (($null -eq $d) -or (-not (Dugme-Mi ([string]$d.Current.ClassName) ([bool]$d.Current.IsEnabled)))) { return 'dugme-yok' }
    $neden = Kimlikle-Bas $d
    if ($neden -ne '') { return $neden }
    $saat = [System.Diagnostics.Stopwatch]::StartNew()
    while ($saat.Elapsed.TotalSeconds -lt $Sn) {
        if (-not [IlkAdimDosyaPenceresi]::IsWindow($h)) { return '' }
        Start-Sleep -Milliseconds 250
    }
    return 'kapanmadi'
}

# Returns only the reason ('' = closed); log lines go to Gunluk, which the caller prints.
function Kapat([string]$CikisDugmesi, [int]$Sn, $Gunluk) {
    $p = Pencere-Al
    if ($null -eq $p) { return 'pencere-yok' }
    $w = Desen-Al $p ([System.Windows.Automation.WindowPattern]::Pattern)
    if ($null -eq $w) { return 'desen-yok' }
    $w.Close()
    $saat = [System.Diagnostics.Stopwatch]::StartNew()
    while ($saat.Elapsed.TotalSeconds -lt $Sn) {
        Start-Sleep -Milliseconds 500
        $kume = Surec-Kumesi
        $pencereler = Ust-Pencereler $kume
        $anaVar = $false
        foreach ($u in $pencereler) {
            try {
                if ($null -ne $script:Pencere -and [System.Windows.Automation.Automation]::Compare($u, $script:Pencere)) { $anaVar = $true; continue }
                # A close prompt (message box) is a separate top-level window of the same process.
                $kosul = New-Object System.Windows.Automation.PropertyCondition($A::NameProperty, $CikisDugmesi)
                $d = $u.FindFirst($Kapsam::Descendants, $kosul)
                if (($null -ne $d) -and ($d.Current.ControlType -eq $Tip::Button)) {
                    $i = Desen-Al $d ([System.Windows.Automation.InvokePattern]::Pattern)
                    if ($null -ne $i) { $i.Invoke(); $Gunluk.Add('SURUCU_ONAY basildi') }
                }
            } catch { }
        }
        if (-not $anaVar) { return '' }
    }
    return 'kapanmadi'
}

try {
    $metin = [System.IO.File]::ReadAllText($AdimDosyasi, [System.Text.Encoding]::UTF8)
    # Windows PowerShell 5.1 returns a JSON array as one object; foreach below enumerates it.
    $adimlar = ConvertFrom-Json -InputObject $metin
} catch {
    Bitir-Hata 'adim-dosyasi'
}
if (($SurecNo -le 0) -and ($SurecAdi -eq '')) { Bitir-Hata 'surec-yok' }

$tur = New-Object System.Collections.Generic.List[object]
$belgesiz = (@($adimlar | Where-Object { $PencereIslemleri -notcontains [string]$_.islem }).Count -eq 0)
if ((-not $belgesiz) -and ($null -eq (Belge-Bekle $PencereSn))) { Bitir-Hata 'pencere-yok' }

foreach ($adim in $adimlar) {
    $script:Sira++
    $script:Islem = [string]$adim.islem
    $ad = [string]$adim.ad
    $turAdi = ''
    if ($null -ne $adim.tur) { $turAdi = [string]$adim.tur }
    $sn = 30
    if ($null -ne $adim.sureSn) { $sn = [int]$adim.sureSn }
    $adimSirasi = 0
    if ($null -ne $adim.sira) { $adimSirasi = [int]$adim.sira }
    $deger = ''
    if ($null -ne $adim.deger) { $deger = Deger-Doldur ([string]$adim.deger) }
    $ekran = ''
    if ($null -ne $adim.ekran) {
        $ekran = [string]$adim.ekran
        if ($ekran -cnotmatch '^[a-z0-9-]{1,40}$') { Bitir-Hata 'ekran-adi' }
    }
    $gunluk = New-Object System.Collections.Generic.List[string]
    $adimSirasiYazisi = ''
    if ($adimSirasi -gt 0) { $adimSirasiYazisi = ' sira=' + $adimSirasi }
    Write-Output ('ADIM sira=' + $script:Sira + ' islem=' + $script:Islem + ' tur=' + $turAdi + ' ad=' + (ConvertTo-Json -InputObject $ad -Compress) + $adimSirasiYazisi)
    try {
        switch ($script:Islem) {
            'bekle' {
                if ($null -eq (Oge-Bekle $ad $turAdi $sn $false $adimSirasi)) { Bitir-Hata 'bulunamadi' }
            }
            'yok' {
                # The document can be missing for a moment (lock screen to application): that is not "gone"; retry.
                $saat = [System.Diagnostics.Stopwatch]::StartNew()
                while ($true) {
                    $b = Belge-Al
                    if (($null -ne $b) -and ((Ogeleri-Bul $b $ad $turAdi).Count -eq 0)) { break }
                    if ($saat.Elapsed.TotalSeconds -ge $sn) {
                        if ($null -eq $b) { Bitir-Hata 'belge-yok' }
                        Bitir-Hata 'gorunuyor'
                    }
                    Start-Sleep -Milliseconds 250
                }
            }
            'saat' {
                $o = Saat-Alani-Bekle $ad $sn
                if ($null -eq $o) { Bitir-Hata 'bulunamadi' }
                $neden = Saat-Yaz $o $deger
                if ($neden -ne '') { Bitir-Hata $neden }
            }
            'yaz' {
                $o = Oge-Bekle $ad $turAdi $sn $true $adimSirasi
                if ($null -eq $o) { Bitir-Hata 'bulunamadi' }
                $v = Desen-Al $o ([System.Windows.Automation.ValuePattern]::Pattern)
                if ($null -eq $v) { Bitir-Hata 'deger-deseni-yok' }
                $v.SetValue($deger)
            }
            'bas' {
                $o = Oge-Bekle $ad $turAdi $sn $true $adimSirasi
                if ($null -eq $o) { Bitir-Hata 'bulunamadi' }
                if (-not (Bas $o)) { Bitir-Hata 'desen-yok' }
            }
            'sec' {
                $o = Oge-Bekle $ad $turAdi $sn $true $adimSirasi
                if ($null -eq $o) { Bitir-Hata 'bulunamadi' }
                $neden = Sec $o $deger $sn
                if ($neden -ne '') { Bitir-Hata $neden }
            }
            'pencere' {
                if (-not (Pencere-Sec $ad $turAdi $sn)) { Bitir-Hata 'pencere-yok' }
            }
            'dosya-ac' {
                if ((-not [System.IO.File]::Exists($deger)) -and (-not [System.IO.Directory]::Exists($deger))) { Bitir-Hata 'dosya-yok' }
                $neden = Dosya-Penceresini-Yurut $deger $sn
                if ($neden -ne '') { Bitir-Hata $neden }
            }
            'dosya-kaydet' {
                if ([System.IO.File]::Exists($deger)) { Bitir-Hata 'dosya-var' }
                $neden = Dosya-Penceresini-Yurut $deger $sn
                if ($neden -ne '') { Bitir-Hata $neden }
                if (-not (Dosya-Bekle $deger $sn)) { Bitir-Hata 'kaydedilmedi' }
            }
            'git' {
                $o = Oge-Bekle $ad $turAdi $sn $true $adimSirasi
                if ($null -eq $o) { Bitir-Hata 'bulunamadi' }
                $onceki = Adres-Al
                if (-not (Bas $o)) { Bitir-Hata 'desen-yok' }
                $kayit = Gezinti-Bekle $onceki $sn
                if ($null -eq $kayit) { Bitir-Hata 'gezinti-yok' }
                [void]$tur.Add($kayit)
                Write-Output ('TUR adres=' + $kayit.adres + ' hataDurumu=' + $kayit.hataDurumu)
            }
            'kucult' {
                $neden = Kucult $sn
                if ($neden -ne '') { Bitir-Hata $neden }
            }
            'geri' {
                $neden = Geri $sn
                if ($neden -ne '') { Bitir-Hata $neden }
            }
            'kapat' {
                if ($null -eq $adim.sureSn) { $sn = 60 }
                $neden = Kapat $ad $sn $gunluk
                foreach ($satir in $gunluk) { Write-Output $satir }
                if ($neden -ne '') { Bitir-Hata $neden }
            }
            'ileti' {
                $neden = Ileti-Yurut $ad $adim.parcalar $sn $ekran $gunluk
                foreach ($satir in $gunluk) { Write-Output $satir }
                if ($neden -ne '') { Bitir-Hata $neden }
            }
            'metin-oku' {
                $o = Kimlikli-Oge $ad $false $sn
                if ($null -eq $o) { Bitir-Hata 'bulunamadi' }
                $okunan = Ogenin-Metni $o
                Write-Output ('METIN kimlik=' + $ad + ' uzunluk=' + $okunan.Length)
                if ((Parcalar-Eksik $okunan $adim.parcalar) -gt 0) { Bitir-Hata 'metin-eksik' }
                # 2 = GA_ROOT: the top-level window that holds the element (the installer).
                if (($ekran -ne '') -and ($EkranKlasoru -ne '')) { Write-Output (Ekran-Png $ekran ([IlkAdimDosyaPenceresi]::GetAncestor([IntPtr]$o.Current.NativeWindowHandle, 2))) }
            }
            'kimlik-bas' {
                $o = Kimlikli-Oge $ad $true $sn
                if ($null -eq $o) { Bitir-Hata 'bulunamadi' }
                $neden = Kimlikle-Bas $o
                if ($neden -ne '') { Bitir-Hata $neden }
            }
            default { Bitir-Hata 'bilinmeyen-islem' }
        }
    } catch {
        # The message names the failing call; it never carries a "deger" value.
        $ileti = ([string]$_.Exception.Message -replace '\s+', ' ')
        if ($ileti.Length -gt 200) { $ileti = $ileti.Substring(0, 200) }
        Write-Output ('SURUCU_ISTISNA ' + $ileti)
        Bitir-Hata ('istisna-' + $_.Exception.GetType().Name)
    }
}

if ($TurCikti -ne '') {
    $json = ConvertTo-Json -InputObject @($tur.ToArray()) -Depth 4
    [System.IO.File]::WriteAllText($TurCikti, $json, (New-Object System.Text.UTF8Encoding($false)))
}
Write-Output ('SURUCU_OK adim=' + $script:Sira)
exit 0
