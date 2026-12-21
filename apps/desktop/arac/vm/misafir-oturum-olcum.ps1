param(
    [string]$Komut = '',
    [string]$Aday = '',
    [string]$Kok = '',
    [string]$PgKoku = ''
)
# misafir-oturum-olcum.ps1 -- Y7-6 card, Evre A (A3): runs IN THE GUEST (or, for the card's P1-4 check, on the host in a
# throw-away ASCII folder under %TEMP%; it never logs off). The host runner vm-oturum-olcum.ps1 sends "kur" and "durum" over
# PowerShell Direct (positional arguments: Komut, Aday, Kok, PgKoku) and starts "nobetci" in the interactive session from a
# scheduled task.
# Usage: -Komut kur | nobetci | durum  -Aday <candidate>  -Kok <work folder>  -PgKoku <folder holding bin, lib and share>
#   kur      creates the cluster <Kok>\pg (C locale, UTF8, listens on 127.0.0.1 only) or, when it exists, starts it once with
#            pg_ctl (acilisMs, kurtarma: the next opening after a measurement) and stops it with "pg_ctl stop -m fast"; then
#            checks that pg_controldata reads "shut down". For the "pencereli" candidates it prepares <Kok>\pgpencereli, a copy
#            of bin, lib and share whose postgres.exe has its PE subsystem field set to 2 (the original is never written).
#   nobetci  the watcher that stands in for the product's main process: starts PostgreSQL the way the candidate says, writes
#            <Kok>\hazir once the port is open and waits behind a hidden top-level window for WM_QUERYENDSESSION and
#            WM_ENDSESSION. The window, the signal pipe write and every CreateProcess call live in the C# class below
#            (compiled with Add-Type); no PowerShell script block is used as an event handler. Every event goes to
#            <Kok>\nobetci.log at once, one line each, with a UTC millisecond stamp. Test hook: when <Kok>\oturum-sonu-dene
#            appears the watcher does its session-end work exactly as on a real session end, then exits.
#   durum    one JSON line: kumeDurumu (pg_controldata "Database cluster state"), hizliKapanis, temizKapanis, kurtarma (lines
#            in pg.log since the last "starting PostgreSQL"), postmasterPid (file exists), nobetci (watcher log lines).
# Output: every command prints ONE JSON line (komut, hatalar included); errors never reach the error stream (the runner reads
# the output with Receive-Job -ErrorAction Stop).
Set-StrictMode -Version 2
$ErrorActionPreference = 'Stop'
[System.Threading.Thread]::CurrentThread.CurrentCulture = [System.Globalization.CultureInfo]::InvariantCulture
try { [Console]::OutputEncoding = [System.Text.Encoding]::UTF8 } catch { }
$ProgressPreference = 'SilentlyContinue'

# Candidates (card A1). "bugun" only logs; every other candidate writes 2 (fast shutdown) to the signal pipe.
$Adaylar = @('bugun', 'boru', 'oncelik-boru', 'konsolsuz-boru', 'pencereli-boru', 'pencereli-oncelik-boru')
$Port = 54496
$hatalar = New-Object System.Collections.Generic.List[string]

$CsKaynak = @'
using System;
using System.Diagnostics;
using System.Globalization;
using System.IO;
using System.Net.Sockets;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;

public static class IlkAdimOlcum
{
    const uint CREATE_NEW_CONSOLE = 0x00000010;
    const uint DETACHED_PROCESS = 0x00000008;
    const int STARTF_USESHOWWINDOW = 0x00000001;
    const int STARTF_USESTDHANDLES = 0x00000100;
    const uint FILE_APPEND_DATA = 0x00000004;
    const uint FILE_READ_ATTRIBUTES = 0x00000080;
    const uint SYNCHRONIZE = 0x00100000;
    const uint GENERIC_READ = 0x80000000;
    const uint OPEN_EXISTING = 3;
    const uint OPEN_ALWAYS = 4;
    const uint WM_DESTROY = 0x0002;
    const uint WM_QUERYENDSESSION = 0x0011;
    const uint WM_ENDSESSION = 0x0016;
    const uint WM_TIMER = 0x0113;
    const uint WS_OVERLAPPEDWINDOW = 0x00CF0000;

    [StructLayout(LayoutKind.Sequential)]
    struct SECURITY_ATTRIBUTES { public int nLength; public IntPtr lpSecurityDescriptor; public int bInheritHandle; }

    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    struct STARTUPINFO
    {
        public int cb; public string lpReserved; public string lpDesktop; public string lpTitle;
        public int dwX; public int dwY; public int dwXSize; public int dwYSize; public int dwXCountChars; public int dwYCountChars;
        public int dwFillAttribute; public int dwFlags; public short wShowWindow; public short cbReserved2; public IntPtr lpReserved2;
        public IntPtr hStdInput; public IntPtr hStdOutput; public IntPtr hStdError;
    }

    [StructLayout(LayoutKind.Sequential)]
    struct PROCESS_INFORMATION { public IntPtr hProcess; public IntPtr hThread; public int dwProcessId; public int dwThreadId; }

    delegate IntPtr PencereIslevi(IntPtr hWnd, uint msg, IntPtr wParam, IntPtr lParam);

    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    struct WNDCLASS
    {
        public uint style; public PencereIslevi lpfnWndProc; public int cbClsExtra; public int cbWndExtra; public IntPtr hInstance;
        public IntPtr hIcon; public IntPtr hCursor; public IntPtr hbrBackground; public string lpszMenuName; public string lpszClassName;
    }

    [StructLayout(LayoutKind.Sequential)]
    struct MSG { public IntPtr hwnd; public uint message; public IntPtr wParam; public IntPtr lParam; public uint time; public int x; public int y; }

    [DllImport("kernel32.dll", SetLastError = true, CharSet = CharSet.Unicode)]
    static extern bool CreateProcess(string app, StringBuilder cmd, IntPtr pa, IntPtr ta, bool inherit, uint flags, IntPtr env, string dir, ref STARTUPINFO si, out PROCESS_INFORMATION pi);
    [DllImport("kernel32.dll", SetLastError = true, CharSet = CharSet.Unicode)]
    static extern IntPtr CreateFile(string name, uint access, uint share, ref SECURITY_ATTRIBUTES sa, uint disposition, uint flags, IntPtr template);
    [DllImport("kernel32.dll", SetLastError = true)]
    static extern bool CloseHandle(IntPtr handle);
    [DllImport("kernel32.dll", SetLastError = true)]
    static extern uint WaitForSingleObject(IntPtr handle, uint ms);
    [DllImport("kernel32.dll", SetLastError = true)]
    static extern bool GetExitCodeProcess(IntPtr handle, out uint code);
    [DllImport("kernel32.dll", SetLastError = true, CharSet = CharSet.Unicode)]
    static extern bool CallNamedPipe(string name, byte[] inBuffer, int inSize, byte[] outBuffer, int outSize, out int read, int timeout);
    [DllImport("kernel32.dll", SetLastError = true)]
    static extern bool SetProcessShutdownParameters(uint level, uint flags);
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode)]
    static extern IntPtr GetModuleHandle(string name);
    [DllImport("user32.dll", SetLastError = true, CharSet = CharSet.Unicode)]
    static extern ushort RegisterClass(ref WNDCLASS wc);
    [DllImport("user32.dll", SetLastError = true, CharSet = CharSet.Unicode)]
    static extern IntPtr CreateWindowEx(uint exStyle, string cls, string title, uint style, int x, int y, int w, int h, IntPtr parent, IntPtr menu, IntPtr instance, IntPtr param);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    static extern IntPtr DefWindowProc(IntPtr hWnd, uint msg, IntPtr wParam, IntPtr lParam);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    static extern int GetMessage(out MSG msg, IntPtr hWnd, uint min, uint max);
    [DllImport("user32.dll")]
    static extern bool TranslateMessage(ref MSG msg);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    static extern IntPtr DispatchMessage(ref MSG msg);
    [DllImport("user32.dll")]
    static extern void PostQuitMessage(int code);
    [DllImport("user32.dll")]
    static extern IntPtr SetTimer(IntPtr hWnd, IntPtr id, uint ms, IntPtr callback);
    [DllImport("user32.dll")]
    static extern bool DestroyWindow(IntPtr hWnd);

    public static int SonHata;
    public static long CikisKodu;

    // Starts exe with standard output and error appended to ciktiYolu (inherited handle; standard input is NUL). gizli: the
    // window is hidden (SW_HIDE). bekleMs >= 0 waits for the exit (CikisKodu; -1 when still running at the deadline).
    // Returns the process id, 0 on failure (SonHata).
    public static int Baslat(string exe, string argumanlar, uint bayraklar, bool gizli, string ciktiYolu, int bekleMs)
    {
        SonHata = 0;
        CikisKodu = -1;
        SECURITY_ATTRIBUTES sa = new SECURITY_ATTRIBUTES();
        sa.nLength = Marshal.SizeOf(typeof(SECURITY_ATTRIBUTES));
        sa.bInheritHandle = 1;
        IntPtr cikti = CreateFile(ciktiYolu, FILE_APPEND_DATA | FILE_READ_ATTRIBUTES | SYNCHRONIZE, 7, ref sa, OPEN_ALWAYS, 0x80, IntPtr.Zero);
        if (cikti == new IntPtr(-1)) { SonHata = Marshal.GetLastWin32Error(); return 0; }
        IntPtr girdi = CreateFile("NUL", GENERIC_READ, 3, ref sa, OPEN_EXISTING, 0, IntPtr.Zero);
        try
        {
            STARTUPINFO si = new STARTUPINFO();
            si.cb = Marshal.SizeOf(typeof(STARTUPINFO));
            si.dwFlags = STARTF_USESTDHANDLES;
            si.hStdInput = girdi;
            si.hStdOutput = cikti;
            si.hStdError = cikti;
            if (gizli) { si.dwFlags |= STARTF_USESHOWWINDOW; si.wShowWindow = 0; }
            PROCESS_INFORMATION pi;
            StringBuilder satir = new StringBuilder("\"" + exe + "\" " + argumanlar);
            if (!CreateProcess(exe, satir, IntPtr.Zero, IntPtr.Zero, true, bayraklar, IntPtr.Zero, null, ref si, out pi))
            {
                SonHata = Marshal.GetLastWin32Error();
                return 0;
            }
            try
            {
                if (bekleMs >= 0 && WaitForSingleObject(pi.hProcess, (uint)bekleMs) == 0)
                {
                    uint kod;
                    if (GetExitCodeProcess(pi.hProcess, out kod)) { CikisKodu = kod; }
                }
            }
            finally
            {
                CloseHandle(pi.hThread);
                CloseHandle(pi.hProcess);
            }
            return pi.dwProcessId;
        }
        finally
        {
            CloseHandle(cikti);
            if (girdi != new IntPtr(-1)) { CloseHandle(girdi); }
        }
    }

    // ---- Watcher ----
    static readonly object kilit = new object();
    static string gunlukYolu = "";
    static string denemeYolu = "";
    static string pidYolu = "";
    static bool boru;
    static bool isYapildi;
    static int postmaster;
    static PencereIslevi islev;

    static void Kaydet(string olay)
    {
        string satir = DateTime.UtcNow.ToString("yyyy-MM-dd'T'HH:mm:ss.fff'Z'", CultureInfo.InvariantCulture) + " " + olay + "\r\n";
        lock (kilit)
        {
            try { File.AppendAllText(gunlukYolu, satir, new UTF8Encoding(false)); } catch { }
        }
    }

    static int PidOku()
    {
        try
        {
            using (FileStream akis = new FileStream(pidYolu, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete))
            using (StreamReader okuyucu = new StreamReader(akis))
            {
                int no;
                if (int.TryParse((okuyucu.ReadLine() ?? "").Trim(), NumberStyles.Integer, CultureInfo.InvariantCulture, out no)) { return no; }
            }
        }
        catch { }
        return 0;
    }

    static bool PortAcik(int port)
    {
        using (TcpClient istemci = new TcpClient())
        {
            try
            {
                IAsyncResult r = istemci.BeginConnect("127.0.0.1", port, null, null);
                if (!r.AsyncWaitHandle.WaitOne(500)) { return false; }
                istemci.EndConnect(r);
                return true;
            }
            catch { return false; }
        }
    }

    // The session-end work (card A1): "bugun" only logs; the pipe candidates write 2 (SIGINT, fast shutdown) to the
    // postmaster's signal pipe and hold the answer until postmaster.pid is gone, at most 4 s. Runs once.
    static void Is()
    {
        if (isYapildi) { return; }
        isYapildi = true;
        if (!boru) { return; }
        int hedef = postmaster > 0 ? postmaster : PidOku();
        byte[] giden = new byte[] { 2 };
        byte[] gelen = new byte[1];
        int okunan;
        Stopwatch saat = Stopwatch.StartNew();
        if (CallNamedPipe("\\\\.\\pipe\\pgsignal_" + hedef.ToString(CultureInfo.InvariantCulture), giden, 1, gelen, 1, out okunan, 1000))
        {
            Kaydet("boru-yazildi postmaster=" + hedef + " yanit=" + gelen[0] + " ms=" + saat.ElapsedMilliseconds);
        }
        else
        {
            Kaydet("boru-hatasi postmaster=" + hedef + " kod=" + Marshal.GetLastWin32Error());
        }
        while (saat.ElapsedMilliseconds < 4000)
        {
            if (!File.Exists(pidYolu)) { Kaydet("pid-kalkti ms=" + saat.ElapsedMilliseconds); return; }
            Thread.Sleep(50);
        }
        Kaydet("sure-asildi ms=" + saat.ElapsedMilliseconds);
    }

    static string Onaltilik(IntPtr deger)
    {
        return "0x" + deger.ToInt64().ToString("X", CultureInfo.InvariantCulture);
    }

    static IntPtr Pencere(IntPtr hWnd, uint msg, IntPtr wParam, IntPtr lParam)
    {
        try
        {
            if (msg == WM_QUERYENDSESSION)
            {
                Kaydet("soru ileti=WM_QUERYENDSESSION lParam=" + Onaltilik(lParam));
                Is();
                return new IntPtr(1);
            }
            if (msg == WM_ENDSESSION)
            {
                Kaydet("soru ileti=WM_ENDSESSION wParam=" + wParam.ToInt64() + " lParam=" + Onaltilik(lParam));
                if (wParam != IntPtr.Zero)
                {
                    Is();
                    Kaydet("bitis neden=oturum-sonu");
                }
                return IntPtr.Zero;
            }
            if (msg == WM_TIMER)
            {
                if (!isYapildi && File.Exists(denemeYolu))
                {
                    Kaydet("soru ileti=deneme");
                    Is();
                    Kaydet("bitis neden=deneme");
                    DestroyWindow(hWnd);
                }
                return IntPtr.Zero;
            }
            if (msg == WM_DESTROY)
            {
                PostQuitMessage(0);
                return IntPtr.Zero;
            }
        }
        catch (Exception e)
        {
            Kaydet("hata " + e.GetType().Name);
        }
        return DefWindowProc(hWnd, msg, wParam, lParam);
    }

    static string Tirnak(string yol)
    {
        return "\"" + yol + "\"";
    }

    // Runs the watcher until the session ends (or the test hook fires). Returns 0, or 2 / 3 / 4 when PostgreSQL did not start,
    // did not become ready or the window could not be created.
    public static int Nobetci(string aday, string kok, string pgKoku, int port)
    {
        gunlukYolu = Path.Combine(kok, "nobetci.log");
        denemeYolu = Path.Combine(kok, "oturum-sonu-dene");
        pidYolu = Path.Combine(kok, "pg\\postmaster.pid");
        boru = aday != "bugun";
        string ek = "";
        if (aday.Contains("oncelik"))
        {
            bool ok = SetProcessShutdownParameters(0x3FF, 0);
            ek = ok ? " oncelik=0x3FF" : " oncelik=hata kod=" + Marshal.GetLastWin32Error();
        }
        Kaydet("basladi aday=" + aday + " surec=" + Process.GetCurrentProcess().Id + ek);

        // A real top-level window (not a message-only one): only those get WM_QUERYENDSESSION. Never shown.
        islev = new PencereIslevi(Pencere);
        WNDCLASS wc = new WNDCLASS();
        wc.lpfnWndProc = islev;
        wc.hInstance = GetModuleHandle(null);
        wc.lpszClassName = "IlkAdimOlcumNobetci";
        if (RegisterClass(ref wc) == 0) { Kaydet("bitis neden=sinif-yok kod=" + Marshal.GetLastWin32Error()); return 4; }
        IntPtr pencere = CreateWindowEx(0, wc.lpszClassName, "IlkAdimOlcumNobetci", WS_OVERLAPPEDWINDOW, 0, 0, 100, 100, IntPtr.Zero, IntPtr.Zero, wc.hInstance, IntPtr.Zero);
        if (pencere == IntPtr.Zero) { Kaydet("bitis neden=pencere-yok kod=" + Marshal.GetLastWin32Error()); return 4; }
        SetTimer(pencere, new IntPtr(1), 250, IntPtr.Zero);

        string kume = Path.Combine(kok, "pg");
        string pgLog = Path.Combine(kok, "pg.log");
        int baslatilan;
        if (aday == "bugun" || aday == "boru" || aday == "oncelik-boru")
        {
            // The product's way: pg_ctl start in a new hidden console (Electron has no console; windowsHide).
            string pgCtl = Path.Combine(pgKoku, "bin\\pg_ctl.exe");
            baslatilan = Baslat(pgCtl, "-D " + Tirnak(kume) + " -l " + Tirnak(pgLog) + " -o \"-p " + port + "\" -w -t 60 start", CREATE_NEW_CONSOLE, true, Path.Combine(kok, "pg_ctl.log"), 90000);
            if (baslatilan == 0 || CikisKodu != 0) { Kaydet("bitis neden=baslatilamadi kod=" + SonHata + " cikis=" + CikisKodu); return 2; }
        }
        else
        {
            // postgres.exe directly; its output goes to the inherited pg.log handle (no logging_collector).
            bool konsolsuz = aday == "konsolsuz-boru";
            string exe = konsolsuz ? Path.Combine(pgKoku, "bin\\postgres.exe") : Path.Combine(kok, "pgpencereli\\bin\\postgres.exe");
            baslatilan = Baslat(exe, "-D " + Tirnak(kume) + " -p " + port, konsolsuz ? DETACHED_PROCESS : 0, true, pgLog, -1);
            if (baslatilan == 0) { Kaydet("bitis neden=baslatilamadi kod=" + SonHata); return 2; }
        }

        Stopwatch saat = Stopwatch.StartNew();
        bool hazir = false;
        while (saat.ElapsedMilliseconds < 90000)
        {
            postmaster = PidOku();
            if (postmaster > 0 && PortAcik(port)) { hazir = true; break; }
            Thread.Sleep(200);
        }
        if (!hazir) { Kaydet("bitis neden=hazir-degil baslatilan=" + baslatilan); return 3; }
        File.WriteAllText(Path.Combine(kok, "hazir"), postmaster.ToString(CultureInfo.InvariantCulture));
        Kaydet("hazir postmaster=" + postmaster + " baslatilan=" + baslatilan + " pencere=" + Onaltilik(pencere) + " ms=" + saat.ElapsedMilliseconds);

        MSG m;
        while (GetMessage(out m, IntPtr.Zero, 0, 0) > 0)
        {
            TranslateMessage(ref m);
            DispatchMessage(ref m);
        }
        return 0;
    }
}
'@

function Tip-Yukle {
    if (-not ('IlkAdimOlcum' -as [type])) { Add-Type -TypeDefinition $CsKaynak -Language CSharp }
}

function Arac-Kos([string]$ExeAdi, [string]$Argumanlar, [string]$CiktiAdi, [int]$BekleMs) {
    # A PostgreSQL tool from <PgKoku>\bin in a new hidden console (as the product starts pg_ctl); output appended to
    # <Kok>\<CiktiAdi>. Waits at most BekleMs; Kod -1 = still running.
    $exe = Join-Path $PgKoku ('bin\' + $ExeAdi)
    $no = [IlkAdimOlcum]::Baslat($exe, $Argumanlar, [uint32]16, $true, (Join-Path $Kok $CiktiAdi), $BekleMs)
    if ($no -eq 0) { throw ($ExeAdi + ' baslatilamadi kod=' + [IlkAdimOlcum]::SonHata) }
    return [pscustomobject]@{ Kod = [long][IlkAdimOlcum]::CikisKodu; Surec = $no }
}

function Kume-Durumu {
    # pg_controldata's "Database cluster state" (the binaries carry no message translations: the text is English).
    $ciktiYolu = Join-Path $Kok 'controldata.txt'
    if ([System.IO.File]::Exists($ciktiYolu)) { [System.IO.File]::Delete($ciktiYolu) }
    $r = Arac-Kos 'pg_controldata.exe' ('-D "' + (Join-Path $Kok 'pg') + '"') 'controldata.txt' 30000
    if ($r.Kod -ne 0) { [void]$hatalar.Add('pg_controldata kod=' + $r.Kod); return $null }
    $eslesme = [regex]::Match([System.IO.File]::ReadAllText($ciktiYolu), 'Database cluster state:\s*([^\r\n]+)')
    if (-not $eslesme.Success) { [void]$hatalar.Add('pg_controldata durum-satiri-yok'); return $null }
    return $eslesme.Groups[1].Value.Trim()
}

function Gunluk-Sayim {
    # Counts in <Kok>\pg.log from the last "starting PostgreSQL" line on (the last start).
    $sayim = [ordered]@{ hizliKapanis = 0; temizKapanis = 0; kurtarma = 0; baslatma = 0 }
    $yol = Join-Path $Kok 'pg.log'
    if (-not [System.IO.File]::Exists($yol)) { return $sayim }
    $akis = New-Object System.IO.FileStream($yol, [System.IO.FileMode]::Open, [System.IO.FileAccess]::Read, [System.IO.FileShare]::ReadWrite)
    try {
        $metin = (New-Object System.IO.StreamReader($akis)).ReadToEnd()
    } finally {
        $akis.Dispose()
    }
    $satirlar = @($metin -split "`r?`n")
    $bas = 0
    for ($i = 0; $i -lt $satirlar.Count; $i++) {
        if ($satirlar[$i] -match 'starting PostgreSQL') { $bas = $i; $sayim['baslatma'] = [int]$sayim['baslatma'] + 1 }
    }
    for ($i = $bas; $i -lt $satirlar.Count; $i++) {
        if ($satirlar[$i] -match 'received fast shutdown request') { $sayim['hizliKapanis'] = [int]$sayim['hizliKapanis'] + 1 }
        if ($satirlar[$i] -match 'database system is shut down') { $sayim['temizKapanis'] = [int]$sayim['temizKapanis'] + 1 }
        if ($satirlar[$i] -match 'automatic recovery in progress') { $sayim['kurtarma'] = [int]$sayim['kurtarma'] + 1 }
    }
    return $sayim
}

function Pe-Alt-Sistem([string]$ExeYolu, [int]$YeniDeger) {
    # Reads (YeniDeger 0) or rewrites the PE subsystem field: the 4 bytes at 0x3C give the PE signature's offset, the optional
    # header starts 24 bytes after it (magic 0x20B = PE32+), the field is 2 bytes at offset 68 of that header. Only a 3
    # (console) is rewritten. Returns { sihirli, altSistem }.
    $erisim = [System.IO.FileAccess]::Read
    if ($YeniDeger -gt 0) { $erisim = [System.IO.FileAccess]::ReadWrite }
    $akis = [System.IO.File]::Open($ExeYolu, [System.IO.FileMode]::Open, $erisim, [System.IO.FileShare]::Read)
    try {
        $okuyucu = New-Object System.IO.BinaryReader($akis)
        $akis.Position = 0x3C
        $peKonumu = [long]$okuyucu.ReadInt32()
        $akis.Position = $peKonumu
        if ($okuyucu.ReadUInt32() -ne 0x4550) { return [ordered]@{ sihirli = -1; altSistem = -1 } }
        $baslik = $peKonumu + 24
        $akis.Position = $baslik
        $sihirli = [int]$okuyucu.ReadUInt16()
        $akis.Position = $baslik + 68
        $alan = [int]$okuyucu.ReadUInt16()
        if (($sihirli -eq 0x20B) -and ($YeniDeger -gt 0) -and ($alan -eq 3)) {
            $akis.Position = $baslik + 68
            $yazici = New-Object System.IO.BinaryWriter($akis)
            $yazici.Write([uint16]$YeniDeger)
            $yazici.Flush()
            $akis.Position = $baslik + 68
            $alan = [int]$okuyucu.ReadUInt16()
        }
        return [ordered]@{ sihirli = $sihirli; altSistem = $alan }
    } finally {
        $akis.Dispose()
    }
}

function Pencereli-Hazirla {
    # <Kok>\pgpencereli: bin, lib and share copied from PgKoku (postgres.exe finds share and lib next to its own folder), then
    # the copy's postgres.exe gets subsystem 2. PgKoku is only read.
    $kopya = Join-Path $Kok 'pgpencereli'
    $kopyaExe = Join-Path $kopya 'bin\postgres.exe'
    if (-not [System.IO.File]::Exists($kopyaExe)) {
        if ([System.IO.Directory]::Exists($kopya)) { [System.IO.Directory]::Delete($kopya, $true) }
        [void][System.IO.Directory]::CreateDirectory($kopya)
        foreach ($altKlasor in @('bin', 'lib', 'share')) {
            Copy-Item -LiteralPath (Join-Path $PgKoku $altKlasor) -Destination (Join-Path $kopya $altKlasor) -Recurse -Force
        }
    }
    return (Pe-Alt-Sistem $kopyaExe 2)
}

function Komut-Kur {
    $kurSonucu = [ordered]@{ aday = $Aday; kumeVardi = $false; kuruldu = $false; acilisMs = $null; kurtarma = $null; kumeDurumu = $null; altSistem = $null; olculemedi = $false; neden = '' }
    [void][System.IO.Directory]::CreateDirectory($Kok)
    foreach ($eski in @('nobetci.log', 'hazir', 'oturum-sonu-dene')) {
        $eskiYol = Join-Path $Kok $eski
        if ([System.IO.File]::Exists($eskiYol)) { [System.IO.File]::Delete($eskiYol) }
    }
    $kume = Join-Path $Kok 'pg'
    $pgLog = Join-Path $Kok 'pg.log'
    if ([System.IO.File]::Exists((Join-Path $kume 'PG_VERSION'))) {
        # Start once (the opening after the previous measurement: time and recovery lines), then a clean stop.
        $kurSonucu['kumeVardi'] = $true
        $saat = [System.Diagnostics.Stopwatch]::StartNew()
        $b = Arac-Kos 'pg_ctl.exe' ('-D "' + $kume + '" -l "' + $pgLog + '" -o "-p ' + $Port + '" -w -t 60 start') 'pg_ctl.log' 90000
        $kurSonucu['acilisMs'] = [long]$saat.ElapsedMilliseconds
        if ($b.Kod -ne 0) { throw ('kur-baslatma cikis=' + $b.Kod) }
        $kurSonucu['kurtarma'] = [int](Gunluk-Sayim)['kurtarma']
        $d = Arac-Kos 'pg_ctl.exe' ('-D "' + $kume + '" -m fast -w -t 60 stop') 'pg_ctl.log' 90000
        if ($d.Kod -ne 0) { throw ('kur-durdurma cikis=' + $d.Kod) }
    } else {
        $i = Arac-Kos 'initdb.exe' ('-D "' + $kume + '" -U postgres -A trust -E UTF8 --locale=C') 'initdb.log' 180000
        if ($i.Kod -ne 0) { throw ('initdb cikis=' + $i.Kod) }
        [System.IO.File]::AppendAllText((Join-Path $kume 'postgresql.conf'), "`r`nlisten_addresses = '127.0.0.1'`r`n", [System.Text.Encoding]::ASCII)
        $kurSonucu['kuruldu'] = $true
    }
    $kurSonucu['kumeDurumu'] = Kume-Durumu
    if ($kurSonucu['kumeDurumu'] -cne 'shut down') { $kurSonucu['olculemedi'] = $true; $kurSonucu['neden'] = 'kume-temiz-degil' }
    if ($Aday -like 'pencereli*') {
        $pe = Pencereli-Hazirla
        $kurSonucu['altSistem'] = $pe['altSistem']
        if ($pe['sihirli'] -ne 0x20B) { $kurSonucu['olculemedi'] = $true; $kurSonucu['neden'] = 'pe-sihirli-deger' }
        elseif ($pe['altSistem'] -ne 2) { $kurSonucu['olculemedi'] = $true; $kurSonucu['neden'] = 'alt-sistem-degismedi' }
    }
    return $kurSonucu
}

function Komut-Durum {
    $sayim = Gunluk-Sayim
    $gunluk = Join-Path $Kok 'nobetci.log'
    $satirlar = @()
    if ([System.IO.File]::Exists($gunluk)) { $satirlar = @([System.IO.File]::ReadAllLines($gunluk) | Where-Object { $_ -ne '' }) }
    return [ordered]@{
        aday          = $Aday
        kumeDurumu    = Kume-Durumu
        hizliKapanis  = [int]$sayim['hizliKapanis']
        temizKapanis  = [int]$sayim['temizKapanis']
        kurtarma      = [int]$sayim['kurtarma']
        baslatma      = [int]$sayim['baslatma']
        postmasterPid = [System.IO.File]::Exists((Join-Path $Kok 'pg\postmaster.pid'))
        nobetci       = [object[]]$satirlar
    }
}

$sonuc = $null
try {
    if ($Adaylar -cnotcontains $Aday) { throw 'bilinmeyen-aday' }
    if ((-not [System.IO.Path]::IsPathRooted($Kok)) -or (-not [System.IO.Path]::IsPathRooted($PgKoku))) { throw 'yol-gecersiz' }
    Tip-Yukle
    switch -CaseSensitive ($Komut) {
        'kur' { $sonuc = Komut-Kur }
        'durum' { $sonuc = Komut-Durum }
        'nobetci' { $sonuc = [ordered]@{ kod = [IlkAdimOlcum]::Nobetci($Aday, $Kok, $PgKoku, $Port) } }
        default { throw 'bilinmeyen-komut' }
    }
} catch {
    [void]$hatalar.Add(('{0}: {1}' -f $Komut, (($_.Exception.Message -replace '\s+', ' ').Trim())))
}
if ($null -eq $sonuc) { $sonuc = [ordered]@{} }
$sonuc['komut'] = $Komut
$sonuc['hatalar'] = [object[]]$hatalar.ToArray()
ConvertTo-Json -InputObject $sonuc -Depth 6 -Compress
