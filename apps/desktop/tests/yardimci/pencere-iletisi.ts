// Oturum sonu sorusunu oturumu kapatmadan sınamak için (Y7-6 kartı Evre B, A6, G15).
//
// oturumSonuSorusuGonder verilen süreç numarasının üst düzey penceresini bulur (EnumWindows + GetWindowThreadProcessId;
// Windows'un her arayüz iş parçacığına kendiliğinden açtığı giriş yöntemi pencereleri "IME" ve "MSCTFIME UI" sayılmaz)
// ve WM_QUERYENDSESSION iletisini YALNIZ o pencereye gönderir (SendMessageTimeout, 10 sn). Başka hiçbir pencereye,
// sürece ya da yayın adresine ileti gitmez; oturum kapanmaz. Pencere yoksa ya da birden çoksa hata fırlatılır.
// Döner: pencerenin yanıtı (sıfırdan farklı = "kapanabilir") ve iletinin yanıtlanma süresi (ms).
// Windows çağrıları, yeni npm paketi gerekmesin diye Windows PowerShell 5.1'in derlediği küçük bir C# sınıfındadır.
import { execFile } from 'node:child_process';
import path from 'node:path';

const PS_SURESI_MS = 60_000;

const BETIK = `
$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @'
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Text;

public static class IlkAdimPencereIletisi
{
    const uint WM_QUERYENDSESSION = 0x0011;
    const uint SMTO_ABORTIFHUNG = 0x0002;
    delegate bool PencereSay(IntPtr hWnd, IntPtr lParam);
    [DllImport("user32.dll")]
    static extern bool EnumWindows(PencereSay cb, IntPtr lParam);
    [DllImport("user32.dll")]
    static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint pid);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    static extern int GetClassName(IntPtr hWnd, StringBuilder ad, int boy);
    [DllImport("user32.dll", SetLastError = true)]
    static extern IntPtr SendMessageTimeout(IntPtr hWnd, uint msg, IntPtr wParam, IntPtr lParam, uint flags, uint ms, out UIntPtr sonuc);

    public static string Gonder(uint hedef)
    {
        List<IntPtr> bulunan = new List<IntPtr>();
        EnumWindows(delegate (IntPtr h, IntPtr l)
        {
            uint pid;
            GetWindowThreadProcessId(h, out pid);
            if (pid != hedef) { return true; }
            StringBuilder ad = new StringBuilder(256);
            GetClassName(h, ad, ad.Capacity);
            string sinif = ad.ToString();
            if (sinif != "IME" && sinif != "MSCTFIME UI") { bulunan.Add(h); }
            return true;
        }, IntPtr.Zero);
        if (bulunan.Count != 1) { return "PENCERE " + bulunan.Count; }
        UIntPtr yanit;
        Stopwatch saat = Stopwatch.StartNew();
        IntPtr tamam = SendMessageTimeout(bulunan[0], WM_QUERYENDSESSION, IntPtr.Zero, IntPtr.Zero, SMTO_ABORTIFHUNG, 10000, out yanit);
        long ms = saat.ElapsedMilliseconds;
        if (tamam == IntPtr.Zero) { return "HATA " + Marshal.GetLastWin32Error() + " " + ms; }
        return "YANIT " + yanit.ToUInt64() + " " + ms;
    }
}
'@
[IlkAdimPencereIletisi]::Gonder([uint32]$args[0])
`;

export async function oturumSonuSorusuGonder(pid: number): Promise<{ yanit: number; ms: number }> {
  if (!Number.isInteger(pid) || pid <= 0) throw new Error(`geçersiz süreç numarası: ${pid}`);
  const sistem = process.env.SystemRoot ?? 'C:\\Windows';
  const powershell = path.join(sistem, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
  // Numara yukarıda tam sayı olarak denetlendi ve betik bloğuna argüman olarak verilir; komut base64 ile gider
  // (tırnak kaçışı yok).
  const komut = `& { ${BETIK} } ${pid}`;
  const cikti = await new Promise<string>((coz, reddet) => {
    execFile(
      powershell,
      ['-NoProfile', '-NonInteractive', '-EncodedCommand', Buffer.from(komut, 'utf16le').toString('base64')],
      { timeout: PS_SURESI_MS, windowsHide: true },
      (hata, stdout, stderr) => {
        if (hata) reddet(new Error(`pencere iletisi gönderilemedi: ${hata.message} ${String(stderr).trim()}`));
        else coz(String(stdout).trim());
      },
    );
  });
  const yanit = /^YANIT (\d+) (\d+)$/.exec(cikti);
  if (yanit === null) throw new Error(`${pid} numaralı sürecin penceresine ileti gönderilemedi (${cikti})`);
  return { yanit: Number(yanit[1]), ms: Number(yanit[2]) };
}
