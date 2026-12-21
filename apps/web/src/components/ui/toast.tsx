import { forwardRef } from 'react';
import type * as React from 'react';
import { Toaster as SonnerToaster, toast as sonnerToast } from 'sonner';
import 'sonner/dist/styles.css';
import { cn } from '../../lib/cn';
import { useTheme } from '../../hooks/use-theme';

// teknik-mimari.md §9.3 — sonner sarmalayıcısı. Konumlandırma/animasyon
// katmanı sonner'ın kendi stylesheet'inden (yalnızca bu dosyada, yan etkili
// import) korunur; yalnız renk/tipografi katmanı token'larımızla eziliyor.
// richColors KAPALI — kendi semantic-* token'larımızı toastOptions.classNames
// ile veriyoruz. `toastOptions.unstyled` da bilinçli olarak KULLANILMIYOR:
// yalnız renkleri değil sonner'ın konum/animasyon/yerleşim katmanını da
// sıfırlar; biz sadece renk/tipografi katmanını ezmek istiyoruz. sonner AYNI elemana hem `classNames.toast` (temel) hem
// `classNames[tip]` (success/error/info) sınıflarını BİRLİKTE ekliyor;
// Tailwind'in ürettiği CSS sırası className içindeki sıralamayı YANSITMAZ ve
// sonner'ın kendi stylesheet'i (öznitelik bileşik seçici) tek sınıflı Tailwind
// seçicisinden daha yüksek özgüllükte varsayılan renk veriyor — bu yüzden
// hem sonner varsayılanını hem olası Tailwind sıralama belirsizliğini kesin
// olarak ezmek için tip'e özel sınıflar `!` (important) ile veriliyor.
// AppShell (Görev 14) tek bir <Toaster/> mount eder; showcase kendi örneği
// için burada YEREL mount eder — çift mount OLMAYACAK ŞEKİLDE (raporda not).
// `toast` sonner'ın çağrılabilir nesnesinin ince bir sarmalayıcısıdır; `toast.error`
// dahil tüm yöntemler doğrudan sonner'a gider.
export const toast: typeof sonnerToast = Object.assign(
  (...args: Parameters<typeof sonnerToast>) => sonnerToast(...args),
  sonnerToast,
);

export const Toaster = forwardRef<HTMLElement, React.ComponentPropsWithoutRef<typeof SonnerToaster>>(
  ({ className, toastOptions, ...props }, ref) => {
    // G17 T36 — sonner'a tema bildirilmiyordu (varsayılan 'light'): kapatma
    // düğmesi ve açıklama opaklığı gibi [data-sonner-theme='dark'] seçicisine
    // bağlı KENDİ stilleri koyu temada hiç devreye girmiyordu. useTheme
    // paylaşımlı depo (G16) — tema değişince açık toast'lar da güncellenir.
    const { tema } = useTheme();
    return (
    <SonnerToaster
      ref={ref}
      position="top-right"
      theme={tema === 'koyu' ? 'dark' : 'light'}
      richColors={false}
      className={cn(className)}
      toastOptions={{
        ...toastOptions,
        classNames: {
          toast:
            '!rounded-lg !border !border-natural-border-subtle !bg-natural-surface-raised !text-body !text-natural-text !shadow-popover',
          title: '!font-semibold',
          description: '!text-caption !text-natural-text-secondary',
          success: '!border-semantic-success/30 !bg-semantic-success-bg !text-semantic-success',
          // G28 Adım 4 Tur 2 · C5b — bg-semantic-danger/10 (AA-altı 4.28) →
          // -bg (4.52); success kardeşi zaten -bg kullanıyordu, danger'ın
          // %10 kompoziti bir kalıntıydı. Kenarlık /30 KORUNDU.
          error: '!border-semantic-danger/30 !bg-semantic-danger-bg !text-semantic-danger',
          info: '!border-semantic-info-border !bg-semantic-info-bg !text-semantic-info-text',
          // G28 Adım 2 Cephe 1 — sonner'ın varsayılan kapatma butonu deponun
          // odak dilini kullanmıyordu (hiç ezilmemişti); kanonik focus-visible
          // halkası + !rounded-lg (sonner'ın kendi köşe stiliyle çakışmasın).
          closeButton:
            'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-natural-accent !rounded-lg',
          ...toastOptions?.classNames,
        },
      }}
      {...props}
    />
    );
  },
);
Toaster.displayName = 'Toaster';
