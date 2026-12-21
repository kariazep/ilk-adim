// Tema tercihi — İlkadım'ın Sun/Moon anahtarının karşılığı (§9, Aşama 16).
// Token tabanlı: `dark` sınıfı <html>'e eklenir, app.css'teki .dark bloğu
// token değerlerini değiştirir; bileşenler `dark` sınıf öneki KULLANMAZ
// (design-guard kilitli).
export type Tema = 'acik' | 'koyu';

export const TEMA_ANAHTARI = 'anaokulu_tema';

export function okuTema(): Tema {
  try {
    const kayit = localStorage.getItem(TEMA_ANAHTARI);
    if (kayit === 'koyu' || kayit === 'acik') return kayit;
    // Kayıt VARSA ama geçersizse: fail-safe açık tema (public/theme-init.js ile
    // birebir aynı karar — iki kaynak ayrışırsa ilk boyama ile React devralması
    // farklı sonuca varır ve bir kare flicker oluşur). Sistem tercihine YALNIZ
    // kayıt hiç yokken (kayit === null) bakılır.
    if (
      kayit === null &&
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-color-scheme: dark)').matches
    ) {
      return 'koyu';
    }
  } catch {
    // localStorage erişilemezse (gizli sekme kısıtı) sessizce açık temaya düş.
  }
  return 'acik';
}

export function uygulaTema(tema: Tema): void {
  document.documentElement.classList.toggle('dark', tema === 'koyu');
  // G17 T41 — mobil tarayıcı çubuğu (theme-color meta) temayla birlikte
  // güncellenir. Değer sınıf değişiminden SONRA sidebar token'ından okunur
  // (ham hex YASAK — design-guard); ilk boyama için public/theme-init.js
  // aynı güncellemeyi sabit değerlerle yapar (CSS henüz yüklü olmayabilir).
  // jsdom'da (test) getComputedStyle boş döner — sessizce atlanır.
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    const renk = getComputedStyle(document.documentElement)
      .getPropertyValue('--color-sidebar')
      .trim();
    if (renk) meta.setAttribute('content', renk);
  }
  try {
    localStorage.setItem(TEMA_ANAHTARI, tema);
  } catch {
    // Yazılamazsa tema yine de bu oturumda uygulanır.
  }
}
