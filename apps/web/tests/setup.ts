import '@testing-library/jest-dom/vitest';
import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';
import { toast } from 'sonner';

// vitest.config.ts'te `test.globals` KAPALI (kanonik: her dosya kendi import'unu
// yapar) — bu yüzden @testing-library/react'in global `afterEach`'e dayanan
// kendiliğinden temizliği devreye girmez; aynı dosyada birden fazla `it()` render
// ettiğinde DOM birikir (ör. aynı isimli birden çok buton). Açıkça bağlanır.
afterEach(cleanup);

// G116 K5 — sonner 2.0.8 `subscribe` etkin toast'ları yeni Toaster'a yeniden oynatır: süresi dolmadan
// unmount edilen Toaster'ın toast'ı etkin kalır ve sonraki testin Toaster'ında yeniden belirir. Etkin
// toast'lar kimlikle kapatılır — `dismiss(id)` her sürümde `dismissedToasts`'a ekler (kimliksiz
// `dismiss()` 2.0.7'de eklemiyordu); testler arası sızıntı önlenir (D-G116-5).
afterEach(() => { for (const t of toast.getToasts()) toast.dismiss(t.id); });

// jsdom ResizeObserver sağlamıyor; Radix primitive'leri (ör. Checkbox bir <form>
// içindeyken — tetikleyici `closest('form')`, `name` prop'u DEĞİL — ölçtüğü native
// "bubble input" aynası — @radix-ui/react-use-size) bunu bekliyor. Aşama 4 Grup 1b'de (form kontrolleri) ortaya çıktı; sonraki
// gruplarda (Tabs/Popover/Tooltip/DataTable) da gerekecek — test ortamı için
// zararsız, davranışsız bir polyfill.
if (typeof globalThis.ResizeObserver === 'undefined') {
  class ResizeObserverPolyfill {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  }
  globalThis.ResizeObserver = ResizeObserverPolyfill as unknown as typeof ResizeObserver;
}

// jsdom window.scrollTo'yu uygulamaz: her çağrı "Not implemented: Window's scrollTo() method" gürültüsü
// basar (ScrollRestoration ve PageContainer gezinmede çağırır; tek bir layout test dosyasında yüzlerce
// satır). Davranışsız, YALNIZ pencere düzeyi bir saplama yeter. Öğe düzeyi scrollTo (HTMLElement /
// Element prototipi) BİLEREK eklenmez: kaynak kod onu çağırmaz (yalnız window.scrollTo).
// vi.spyOn(window, 'scrollTo') kullanan testler (page-container, app-shell) saplamanın üstüne kurulur ve
// etkilenmez. Node ortamında (window yok) hiçbir şey yapılmaz.
if (typeof window !== 'undefined') {
  window.scrollTo = (() => {}) as typeof window.scrollTo;
}
