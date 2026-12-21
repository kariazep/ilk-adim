import { forwardRef, useLayoutEffect, useRef } from 'react';
import type * as React from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { cva } from 'class-variance-authority';
import { X } from 'lucide-react';
import { cn } from '../../lib/cn';
import { UI_METIN } from './messages';

// teknik-mimari.md §9.3/§9.4 — Radix Dialog sarmalayıcıları. Ortalanmış modal:
// portal + karartma (bg-natural-text/40 — ham renk YOK) + panel (raised yüzey,
// shadow-popover). Radix Title/Description otomatik olarak Content'e
// aria-labelledby/aria-describedby bağlar; kapatma ikon-butonu sağ üstte
// (lucide X; erişilebilir adı `UI_METIN.kapat`).
export const Dialog = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;
export const DialogClose = DialogPrimitive.Close;

// G45 Faz 2 Görev 3 (spec §7) — `size` katalog dialogu için eklendi
// (varsayılan `md`, bugünkü `max-w-md` ile birebir). Yalnız `max-w-md`
// varyanta çıkarıldı; print:hidden sınıfı bilerek bu cva tanımının DIŞINDA,
// aşağıdaki JSX içine ayrı bir literal olarak eklendi — tests/design-guard.test.ts
// içindeki "yazdirma katmani" bloğu, Content etiketinin açılışıyla prop
// yayılımı arasındaki METNİ taradığından, o sınıf adı bu cva'nın tabanına
// taşınırsa tarama alanının dışında kalır ve test kırmızı düşer.
// G74 K2 (2026-09-21, rapor 74 §5) — 375 px kenar boşluğu: eski
// `left-1/2 w-full -translate-x-1/2` + `max-w-*` kalıbı dar ekranda paneli
// ekran kenarına yapıştırıyordu (kenar boşluğu 0). `inset-x-4` (16 px,
// spacing token — rastgele ölçü YOK) + `mx-auto`: sol/sağ sabitken panel
// `max-w-*` sınırına ulaşınca auto kenar boşlukları eşit paylaşılır (CSS 2.1
// §10.3.7, left+right+width belirli). Bu kalıp `sm:` ve üstünde (≥ 640 px)
// aynen sürer; `md` için 448 + 32, `lg` için 704 px'ten itibaren panel kendi
// azami genişliğinde ortalanır. `altSayfa={false}` iken bu 16 px kenar boşluğu
// 640 px altında da sürer (`max-sm:inset-x-4`).
//
// G113 Dalga 1 · T3 — Dialog v2 (§12 S8):
//  - 640 px ALTINDA panel ALT SAYFA olur (`altSayfa` varyantı, varsayılan
//    `true`; `max-sm:` sınıfları: iki kenara yaslı, alta çıpalı, yalnız üst
//    köşeler yuvarlak). Radix Dialog ile — Sheet DEĞİL: tek bileşen, odak /
//    Esc / `aria-*` sözleşmesi aynı kalır. `altSayfa={false}`: bu sınıfların
//    hiçbiri gelmez, panel 640 px altında da alt sayfaya dönüşmez ve iki yanda
//    16 px boşluk (`max-sm:inset-x-4`) kalır; üst çıpalı tüketiciler (komut
//    kutusu, okul arama) `altSayfa={false}` geçer.
//  - Panel sütun düzenli bir kutudur ve `max-h-diyalog-azami` (app.css
//    `--spacing-diyalog-azami`: görünüm alanından 2rem kısa) ile sınırlıdır.
//    Uzun içeriğin kaydırması `DialogBody`dedir; başlık ve altlık görünür kalır.
//    Kök `overflow-y-auto` bir GÜVENLİK AĞIDIR: DialogBody kullanmayan uzun bir
//    tüketicide panel kendi içinde kayar (içerik ekran dışına taşmaz).
//  - DialogBody (ve SheetBody) `relative`dir: Radix Checkbox / Switch / Select
//    form içinde `position: absolute` gizli ayna öğeleri çizer
//    (`input[aria-hidden]`, `select[aria-hidden]`). Gövde konumsuz (static)
//    olsaydı bu öğelerin kapsayıcı bloğu kök olurdu; gövdenin kaydırma alanına
//    girmeden kökü taşırır, güvenlik ağını ikinci bir kaydırma kabına
//    çevirirlerdi (1b-2 denetimi 2026-10-21, gerçek tarayıcı: Belge Ekle
//    375×667'de kök scrollHeight 804, clientHeight 633). Gövde `relative` iken
//    DialogBody'li panelde kök taşmaz, görünüm değişmez.
//  - Kök dolgu (`p-6`) BİLEREK KALDI: kalksaydı, DialogBody kullanmayan çok
//    sayıdaki mevcut diyalog (2026-10-21 ölçümü: 67 DialogContent tüketicisi)
//    dolgusuz kalırdı. DialogBody bu yüzden `-mx-6 px-6` ile kaydırma alanını
//    diyalog genişliğine yayar ve iç dolguyu geri verir.
//  - DialogBody alt dolgusu `pb-1` (4 px): kaydırma kabının alt kenarındaki son
//    alanın odak çizgisi (`outline-offset-2` ile kutunun dışına taşar) kırpılmasın
//    diye; altlıkla ara yine DialogFooter'ın `mt-6`sıdır.
//  - Tüketici override'ları (`top-24 translate-y-0`, `max-w-*`) ≥ 640 px'te
//    etkilenmez; 640 px altında alt sayfa sınıfları (`altSayfa` varsayılanı) da
//    geçerlidir — üst çıpalı bir tüketici bu yüzden `altSayfa={false}` geçer.
const icerikBicim = cva(
  'fixed top-1/2 z-50 mx-auto flex max-h-diyalog-azami -translate-y-1/2 flex-col overflow-y-auto ' +
    'rounded-2xl border border-natural-border-subtle bg-natural-surface-raised p-6 shadow-popover ' +
    'focus-visible:outline-none ' +
    'sm:inset-x-4',
  {
    variants: {
      size: { md: 'max-w-md', lg: 'max-w-2xl' },
      altSayfa: {
        true:
          'max-sm:inset-x-0 max-sm:bottom-0 max-sm:top-auto max-sm:translate-y-0 ' +
          'max-sm:rounded-b-none max-sm:rounded-t-2xl',
        false: 'max-sm:inset-x-4',
      },
    },
    defaultVariants: { size: 'md', altSayfa: true },
  },
);

// G113 Dalga 1 · T15 / K-G113-20 — Radix modal içerik kapanışta odağı yalnız
// `DialogTrigger` referansına taşır; tetikleyicisiz, durumla açılan diyaloglarda
// (Fatura Üret, formlar, Ctrl+K komut kutusu) odak body'ye düşüyordu (WCAG 2.4.3).
// Açan öğe `onOpenAutoFocus`'ta (Radix odağı içeriğe taşımadan ÖNCE) hatırlanır.
// İçerikte `autoFocus` taşıyan bir alan varsa Radix `onOpenAutoFocus`'u hiç çağırmaz
// (odak zaten içeridedir); bu yüzden içeriğin İLK çocuğu `AcanOgeKaydedici` aynı
// kaydı yerleşim etkisinde, kardeşlerin `autoFocus`'undan ÖNCE yapar; StrictMode'un
// ikinci etki çağrısında odak artık içeride olduğundan yalnız ilk çağrı kaydeder.
// Kapanışta önce tüketicinin kancası çağrılır; tüketici `preventDefault` ettiyse,
// açan öğe DOM'dan düştüyse (kayıt sonrası yönlendirme) ya da odağı o ana dek başka
// bir öğe aldıysa (yönlendirme sonrası yeni sayfanın H1'i) Radix varsayılanı kalır;
// aksi hâlde odak kaydırmasız açan öğeye döner. `DialogTrigger` ile açılanlarda açan
// öğe zaten tetikleyicidir.
function odakliOge(): HTMLElement | null {
  const oge = document.activeElement;
  return oge instanceof HTMLElement ? oge : null;
}

function AcanOgeKaydedici({ acanRef }: { acanRef: React.RefObject<HTMLElement | null> }) {
  const kaydedildi = useRef(false);
  useLayoutEffect(() => {
    if (kaydedildi.current) return;
    kaydedildi.current = true;
    acanRef.current = odakliOge();
  }, [acanRef]);
  return null;
}

export interface DialogContentProps extends React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content> {
  size?: 'md' | 'lg';
  /**
   * Varsayılan `true`: 640 px altında panel alt sayfa olur (iki kenara yaslı, alta çıpalı,
   * yalnız üst köşeler yuvarlak). `false` → alt sayfaya dönüşmez; 640 px altında da iki
   * yanda 16 px boşlukla ortada ya da tüketicinin üst çıpalı konumunda kalır (komut kutusu).
   */
  altSayfa?: boolean;
  /** `false` → sağ üst kapatma düğmesi çizilmez; tüketici kendi kapatma eylemini verir (komut kutusu). */
  kapatDugmesi?: boolean;
}

export const DialogContent = forwardRef<HTMLDivElement, DialogContentProps>(
  ({ className, children, size, altSayfa, kapatDugmesi = true, onOpenAutoFocus, onCloseAutoFocus, ...props }, ref) => {
    const acanRef = useRef<HTMLElement | null>(null);
    return (
      <DialogPrimitive.Portal>
        {/* print:hidden — Dalga 3 Görev 14 (tebligat-modal.tsx) eklentisi: bir
            modal AÇIKKEN window.print() çağrılırsa (data-print-area BİR ÜST
            seviyede, Dialog'un KARDEŞİ olarak render edilir — Radix Portal zaten
            body'ye taşır) karartma katmanı sayfanın geri kalanını basılı çıktıda
            gölgelemesin diye. Hiçbir mevcut ekran modal-içi yazdırmaya
            DAYANMIYORDU — bu ekleme yalnız İYİLEŞTİRME, davranış REGRESYONU yok. */}
        {/* G17 T19 — karartma bg-natural-text/40 → bg-natural-overlay/40:
            natural-text koyu temada AÇIK renge döndüğünden karartma tersine
            dönüyordu (sayfayı 2.89:1 AÇIYORDU); overlay token'ı tema-bağımsız
            koyu (app.css). */}
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-natural-overlay/40 print:hidden" />
        {/* G19 Görev 4 (A3) — panel de Overlay gibi varsayılan print:hidden:
            modal-içi yazdırma tüketicileri (tebligat-modal.tsx, resmi-yazi-
            modal.tsx) data-print-area'yı Dialog'un DIŞINA (body'ye kardeş)
            render eder — panelin kendisi hiçbir zaman basılmamalı; elle ekleme
            unutulursa bile sözleşme artık bileşende garanti altında. */}
        <DialogPrimitive.Content
          ref={ref}
          className={cn(icerikBicim({ size, altSayfa }), 'print:hidden', className)}
          {...props}
          onOpenAutoFocus={(olay) => {
            acanRef.current = odakliOge();
            onOpenAutoFocus?.(olay);
          }}
          onCloseAutoFocus={(olay) => {
            onCloseAutoFocus?.(olay);
            if (olay.defaultPrevented) return;
            const acan = acanRef.current;
            if (!acan || !acan.isConnected || acan === document.body) return;
            if (document.activeElement && document.activeElement !== document.body) return;
            olay.preventDefault();
            acan.focus({ preventScroll: true });
          }}
        >
          <AcanOgeKaydedici acanRef={acanRef} />
          {children}
          {kapatDugmesi ? (
            <DialogPrimitive.Close
              className={cn(
                // G28 Adım 2 Cephe 1 — 44px dokunma hedefi: size-8 → size-11
                // (ikon boyutu size-4 DEĞİŞMEDİ, yalnız dokunma kutusu büyüdü).
                'absolute right-4 top-4 inline-flex size-11 items-center justify-center rounded-lg ' +
                  'text-natural-text-secondary transition-colors hover:bg-natural-hover hover:text-natural-text ' +
                  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-natural-accent',
              )}
              aria-label={UI_METIN.kapat}
            >
              <X className="size-4" aria-hidden />
            </DialogPrimitive.Close>
          ) : null}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    );
  },
);
DialogContent.displayName = 'DialogContent';

export const DialogHeader = forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div ref={ref} className={cn('flex flex-col gap-1.5 pr-8', className)} {...props} />
  ),
);
DialogHeader.displayName = 'DialogHeader';

export const DialogTitle = forwardRef<
  HTMLHeadingElement,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Title>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Title
    ref={ref}
    className={cn('text-subtitle font-semibold text-natural-text', className)}
    {...props}
  />
));
DialogTitle.displayName = 'DialogTitle';

export const DialogDescription = forwardRef<
  HTMLParagraphElement,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Description>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Description
    ref={ref}
    className={cn('text-body text-natural-text-secondary', className)}
    {...props}
  />
));
DialogDescription.displayName = 'DialogDescription';

// Dialog v2 kaydırma kabı: panel `max-h-diyalog-azami`ya ulaştığında başlık ile
// altlık yerinde kalır, yalnız bu kap kayar (`min-h-0 flex-1`: flex öğesi
// içeriğinin altına küçülebilsin). Negatif yatay kenar boşluğu kök dolgusunu geri
// alır (kaydırma çubuğu panelin kenarına oturur), `px-6` iç dolguyu yeniden verir;
// `pt-4` açıklama ile gövde arasında ≥ 16 px bırakır. `pb-1` (4 px alt dolgu),
// kaydırma kabının alt kenarındaki son alanın odak çizgisi (`outline-offset-2` ile
// kutunun dışına taşar) kırpılmasın diye vardır; altlıkla ara yine DialogFooter'ın
// `mt-6`sıdır. Form diyaloglarında `<form>` `flex min-h-0 flex-1 flex-col` olur,
// DialogBody formun ilk çocuğudur ve DialogFooter onun DIŞINDA, form içinde kalır.
// `relative`: gövde, içindeki Radix denetimlerinin `position: absolute` gizli ayna
// öğelerinin kapsayıcı bloğudur (gerekçe dosya başındaki Dialog v2 notunda).
export const DialogBody = forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div ref={ref} className={cn('relative -mx-6 min-h-0 flex-1 overflow-y-auto px-6 pt-4 pb-1', className)} {...props} />
  ),
);
DialogBody.displayName = 'DialogBody';

export const DialogFooter = forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div ref={ref} className={cn('mt-6 flex items-center justify-end gap-3', className)} {...props} />
  ),
);
DialogFooter.displayName = 'DialogFooter';
