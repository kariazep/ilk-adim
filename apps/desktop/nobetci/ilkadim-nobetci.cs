// ilkadim-nobetci.cs -- the session-end helper ("nobetci") of the desktop app (Y7-6 card, Evre B, A5; decisions G8, G11).
//
// Windows ends a logon session by asking every top-level window WM_QUERYENDSESSION, in the order of the processes'
// shutdown levels, and terminates the PostgreSQL processes about 200 ms after asking the program. This helper raises its
// own shutdown level to the highest application level (0x3FF), so Windows asks it first; on the question it stops PostgREST,
// writes 2 (fast shutdown) to the postmaster's signal pipe and holds the answer until postmaster.pid is gone (at most 4 s
// in all). The answer is always TRUE: the helper never blocks the session end.
//
// PostgREST goes first (Y9-1c card, P2): a connection it opens during the shutdown makes PostgreSQL start a child process,
// which Windows kills with 0xC000026B while the session ends; PostgreSQL takes that for a crash and may exit without the
// shutdown checkpoint. Not covered (K-Y9-38): a connection opened just before the question, and the program's own psql calls.
//
// Command line: ilkadim-nobetci.exe <parentPid> <clusterDir> <logFile> <postgrestPidFile>. Exit code 2 when the argument
// count is not four, parentPid is not a number or the parent process cannot be opened; 0 when the parent exits (the helper
// then exits too and never touches the database). It does nothing else: no network, no registry, no child process; the only
// file it writes is its own log, the only process it ends is the postgrest.exe named by <postgrestPidFile>.
//
// Log: one line per event, "<UTC ISO time with milliseconds> <event> [key=value ...]", written through at once. Events:
// basladi, soru, kume-calismiyor, postgrest-durdu, postgrest-yok, postgrest-baska, postgrest-hatasi, boru-yazildi,
// boru-hatasi, pid-kalkti, sure-asildi, bitis, ust-cikti; ms counts from the start of the session-end work. A log larger
// than 256 KB is emptied at start. No path, environment variable or secret is written to the log.
//
// Built by arac/nobetci-derle.ts with the C# 5 compiler of .NET Framework 4 (csc.exe /target:winexe /platform:x64).
using System;
using System.Diagnostics;
using System.Globalization;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;

public static class IlkAdimNobetci
{
    const uint SYNCHRONIZE = 0x00100000;
    const uint PROCESS_TERMINATE = 0x0001;
    const uint PROCESS_QUERY_LIMITED_INFORMATION = 0x1000;
    const uint WAIT_OBJECT_0 = 0;
    const int ERROR_INVALID_PARAMETER = 87;
    const uint INFINITE = uint.MaxValue;
    const uint WM_DESTROY = 0x0002;
    const uint WM_CLOSE = 0x0010;
    const uint WM_QUERYENDSESSION = 0x0011;
    const uint WM_ENDSESSION = 0x0016;
    const uint WS_OVERLAPPEDWINDOW = 0x00CF0000;
    const long GUNLUK_SINIRI = 256 * 1024;
    const int POSTGREST_SURESI_MS = 500;
    const int BORU_SURESI_MS = 1000;
    const int BEKLEME_SINIRI_MS = 4000;
    const int BEKLEME_ADIMI_MS = 50;

    public delegate IntPtr PencereIslevi(IntPtr hWnd, uint msg, IntPtr wParam, IntPtr lParam);

    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    public struct WNDCLASS
    {
        public uint style; public PencereIslevi lpfnWndProc; public int cbClsExtra; public int cbWndExtra; public IntPtr hInstance;
        public IntPtr hIcon; public IntPtr hCursor; public IntPtr hbrBackground; public string lpszMenuName; public string lpszClassName;
    }

    [StructLayout(LayoutKind.Sequential)]
    public struct MSG { public IntPtr hwnd; public uint message; public IntPtr wParam; public IntPtr lParam; public uint time; public int x; public int y; }

    [DllImport("kernel32.dll", SetLastError = true)]
    static extern IntPtr OpenProcess(uint access, bool inherit, int pid);
    [DllImport("kernel32.dll", SetLastError = true)]
    static extern uint WaitForSingleObject(IntPtr handle, uint ms);
    [DllImport("kernel32.dll", SetLastError = true)]
    static extern bool TerminateProcess(IntPtr process, uint exitCode);
    [DllImport("kernel32.dll", SetLastError = true, CharSet = CharSet.Unicode)]
    static extern bool QueryFullProcessImageName(IntPtr process, uint flags, StringBuilder name, ref uint size);
    [DllImport("kernel32.dll")]
    static extern bool CloseHandle(IntPtr handle);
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
    [DllImport("user32.dll", SetLastError = true, CharSet = CharSet.Unicode)]
    static extern bool PostMessage(IntPtr hWnd, uint msg, IntPtr wParam, IntPtr lParam);
    [DllImport("user32.dll")]
    static extern void PostQuitMessage(int code);

    static readonly object kilit = new object();
    static string gunlukYolu = "";
    static string pidYolu = "";
    static string postgrestPidYolu = "";
    static PencereIslevi islev;
    static IntPtr pencere = IntPtr.Zero;

    static void Kaydet(string olay)
    {
        string satir = DateTime.UtcNow.ToString("yyyy-MM-dd'T'HH:mm:ss.fff'Z'", CultureInfo.InvariantCulture) + " " + olay + "\r\n";
        byte[] bayt = Encoding.ASCII.GetBytes(satir);
        lock (kilit)
        {
            try
            {
                using (FileStream akis = new FileStream(gunlukYolu, FileMode.Append, FileAccess.Write, FileShare.ReadWrite | FileShare.Delete, 4096, FileOptions.WriteThrough))
                {
                    akis.Write(bayt, 0, bayt.Length);
                }
            }
            catch { }
        }
    }

    static void GunluguSinirla()
    {
        try
        {
            FileInfo bilgi = new FileInfo(gunlukYolu);
            if (bilgi.Exists && bilgi.Length > GUNLUK_SINIRI)
            {
                using (new FileStream(gunlukYolu, FileMode.Truncate, FileAccess.Write, FileShare.ReadWrite | FileShare.Delete)) { }
            }
        }
        catch { }
    }

    // First line of a pid file (postmaster.pid, postgrest.pid): the process id. -1 when the file is missing, 0 when it
    // cannot be read.
    static int PidOku(string yol)
    {
        try
        {
            using (FileStream akis = new FileStream(yol, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete))
            using (StreamReader okuyucu = new StreamReader(akis))
            {
                int no;
                string ilk = (okuyucu.ReadLine() ?? "").Trim();
                if (int.TryParse(ilk, NumberStyles.None, CultureInfo.InvariantCulture, out no) && no > 0) { return no; }
                return 0;
            }
        }
        catch (FileNotFoundException) { return -1; }
        catch (DirectoryNotFoundException) { return -1; }
        catch { return 0; }
    }

    // Ends the process in postgrest.pid if it is alive and named postgrest.exe (the number may have been given to another
    // program), then waits for its exit, at most 500 ms. One handle serves the name check and the end, so the number cannot
    // change hands in between. Every outcome is logged and none stops the session-end work.
    static void PostgrestDurdur(Stopwatch saat)
    {
        int no = PidOku(postgrestPidYolu);
        if (no <= 0) { Kaydet("postgrest-yok"); return; }
        IntPtr surec = OpenProcess(PROCESS_TERMINATE | PROCESS_QUERY_LIMITED_INFORMATION | SYNCHRONIZE, false, no);
        if (surec == IntPtr.Zero)
        {
            int kod = Marshal.GetLastWin32Error();
            Kaydet(kod == ERROR_INVALID_PARAMETER ? "postgrest-yok" : "postgrest-hatasi kod=" + kod.ToString(CultureInfo.InvariantCulture));
            return;
        }
        try
        {
            // An ended process can still be opened while someone holds a handle to it.
            if (WaitForSingleObject(surec, 0) == WAIT_OBJECT_0) { Kaydet("postgrest-yok"); return; }
            StringBuilder ad = new StringBuilder(1024);
            uint boy = (uint)ad.Capacity;
            int kod = 0;
            if (!QueryFullProcessImageName(surec, 0, ad, ref boy)) { kod = Marshal.GetLastWin32Error(); }
            else if (!ad.ToString().EndsWith("\\postgrest.exe", StringComparison.OrdinalIgnoreCase)) { Kaydet("postgrest-baska"); return; }
            else if (!TerminateProcess(surec, 1)) { kod = Marshal.GetLastWin32Error(); }
            else
            {
                uint bekleme = WaitForSingleObject(surec, POSTGREST_SURESI_MS);
                if (bekleme == WAIT_OBJECT_0) { Kaydet("postgrest-durdu ms=" + saat.ElapsedMilliseconds.ToString(CultureInfo.InvariantCulture)); return; }
                kod = (int)bekleme; // 258: still alive after the wait
            }
            Kaydet("postgrest-hatasi kod=" + kod.ToString(CultureInfo.InvariantCulture));
        }
        finally { CloseHandle(surec); }
    }

    // The session-end work (A5), on every question: no postmaster.pid, nothing to do (PostgREST is left alone too);
    // otherwise PostgREST is stopped, 2 (SIGINT, fast shutdown) goes to the postmaster's signal pipe, then wait until
    // postmaster.pid is gone, at most 4 s from the start.
    static void OturumSonu()
    {
        int postmaster = PidOku(pidYolu);
        if (postmaster < 0) { Kaydet("kume-calismiyor"); return; }
        Stopwatch saat = Stopwatch.StartNew();
        PostgrestDurdur(saat);
        byte[] giden = new byte[] { 2 };
        byte[] gelen = new byte[1];
        int okunan;
        if (postmaster > 0 && CallNamedPipe("\\\\.\\pipe\\pgsignal_" + postmaster.ToString(CultureInfo.InvariantCulture), giden, 1, gelen, 1, out okunan, BORU_SURESI_MS))
        {
            Kaydet("boru-yazildi ms=" + saat.ElapsedMilliseconds.ToString(CultureInfo.InvariantCulture));
        }
        else
        {
            int kod = postmaster > 0 ? Marshal.GetLastWin32Error() : -1;
            Kaydet("boru-hatasi kod=" + kod.ToString(CultureInfo.InvariantCulture));
        }
        while (saat.ElapsedMilliseconds < BEKLEME_SINIRI_MS)
        {
            if (PidOku(pidYolu) < 0) { Kaydet("pid-kalkti ms=" + saat.ElapsedMilliseconds.ToString(CultureInfo.InvariantCulture)); return; }
            Thread.Sleep(BEKLEME_ADIMI_MS);
        }
        Kaydet("sure-asildi ms=" + saat.ElapsedMilliseconds.ToString(CultureInfo.InvariantCulture));
    }

    static IntPtr Pencere(IntPtr hWnd, uint msg, IntPtr wParam, IntPtr lParam)
    {
        try
        {
            if (msg == WM_QUERYENDSESSION)
            {
                Kaydet("soru");
                OturumSonu();
                return new IntPtr(1);
            }
            if (msg == WM_ENDSESSION)
            {
                Kaydet("bitis oturum-sonu=" + (wParam != IntPtr.Zero ? "evet" : "hayir"));
                return IntPtr.Zero;
            }
            if (msg == WM_DESTROY)
            {
                PostQuitMessage(0);
                return IntPtr.Zero;
            }
        }
        catch { }
        return DefWindowProc(hWnd, msg, wParam, lParam);
    }

    public static int Main(string[] args)
    {
        if (args.Length != 4) { return 2; }
        int ustPid;
        if (!int.TryParse(args[0], NumberStyles.None, CultureInfo.InvariantCulture, out ustPid) || ustPid <= 0) { return 2; }
        IntPtr ust = OpenProcess(SYNCHRONIZE, false, ustPid);
        if (ust == IntPtr.Zero) { return 2; }
        pidYolu = Path.Combine(args[1], "postmaster.pid");
        gunlukYolu = args[2];
        postgrestPidYolu = args[3];
        GunluguSinirla();

        bool oncelik = SetProcessShutdownParameters(0x3FF, 0);

        // A real top-level window (not a message-only one): only those are asked WM_QUERYENDSESSION. Never shown.
        islev = new PencereIslevi(Pencere);
        WNDCLASS wc = new WNDCLASS();
        wc.lpfnWndProc = islev;
        wc.hInstance = GetModuleHandle(null);
        wc.lpszClassName = "IlkAdimNobetci";
        if (RegisterClass(ref wc) == 0) { Kaydet("bitis neden=sinif-yok kod=" + Marshal.GetLastWin32Error()); return 1; }
        pencere = CreateWindowEx(0, wc.lpszClassName, "IlkAdimNobetci", WS_OVERLAPPEDWINDOW, 0, 0, 100, 100, IntPtr.Zero, IntPtr.Zero, wc.hInstance, IntPtr.Zero);
        if (pencere == IntPtr.Zero) { Kaydet("bitis neden=pencere-yok kod=" + Marshal.GetLastWin32Error()); return 1; }
        Kaydet("basladi ust=" + ustPid.ToString(CultureInfo.InvariantCulture) + " oncelik=" + (oncelik ? "evet" : "hayir"));

        // The parent's exit closes the window; a question being answered is finished first (the close is queued).
        Thread izleyici = new Thread(delegate ()
        {
            WaitForSingleObject(ust, INFINITE);
            Kaydet("ust-cikti");
            PostMessage(pencere, WM_CLOSE, IntPtr.Zero, IntPtr.Zero);
        });
        izleyici.IsBackground = true;
        izleyici.Start();

        MSG m;
        while (GetMessage(out m, IntPtr.Zero, 0, 0) > 0)
        {
            TranslateMessage(ref m);
            DispatchMessage(ref m);
        }
        return 0;
    }
}
