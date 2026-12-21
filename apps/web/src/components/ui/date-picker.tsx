import { forwardRef, useId, useRef, useState } from 'react';
import type * as React from 'react';
import * as PopoverPrimitive from '@radix-ui/react-popover';
import { DayPicker } from 'react-day-picker';
import { tr } from 'react-day-picker/locale';
import { endOfMonth, format, isAfter, isBefore, isValid, parse, startOfMonth } from 'date-fns';
import { CalendarDays } from 'lucide-react';
import { cn } from '../../lib/cn';
import { Input } from './input';
import { UI_METIN } from './messages';

// teknik-mimari.md §9.3 — Radix Popover + react-day-picker (tr locale)
// sarmalayıcısı. Kontrollü bileşen: value/onChange dışarıdan yönetilir, iç
// state yalnız popover açık/kapalı durumunu tutar. `classNames` prop'uyla
// token'lı stil veriyoruz — react-day-picker'ın varsayılan CSS'i
// (`react-day-picker/style.css`) KULLANILMAZ (brief Görev 12 §3).
//
// Locale `react-day-picker/locale`'den alınır (date-fns/locale'den DEĞİL):
// bu paket date-fns'in tr locale'ini kendi ekran-okuyucu `labels` setiyle
// (labelPrevious/labelNext/labelDayButton vb. TÜRKÇE) birlikte veriyor —
// bkz. `getLabels` (react-day-picker/dist/esm/helpers/getLabels.js): özel
// `labels` prop'u VERİLMEZSE `locale.labels` otomatik varsayılan olur.
// Kütüphanenin dahili varsayılan `labelDayButton`'ı locale'den bağımsız
// İngilizce "Today,"/"...selected" ekleri üretirdi (ekran okuyucuda karışık
// dil); `react-day-picker/locale`'in tr seti bunun yerine "Bugün, …"/
// "…, seçili" üretir — elle `labels` override'ı YAZMAYA gerek yok
// (düzeltme turu 1, incelemeci bulgusu).
//
// Seçili/bugün/devre-dışı durum sınıfları react-day-picker tarafından `day`
// (td) hücresine uygulanır, DayButton'a DEĞİL (bkz. getClassNamesForModifiers
// — react-day-picker/dist/esm/helpers/getClassNamesForModifiers.js: `day` +
// aktif modifier sınıfı AYNI td'de birleştirilir). Bu yüzden `day_button`
// kendi text-color sınıfını TAŞIMAZ: Tailwind preflight <button>'a
// `color: inherit` verdiğinden metin rengi td'den miras alınır. Aksi halde
// (ör. day_button'a `text-natural-text` yazılırsa) seçili günde td'nin
// `text-natural-surface-raised`'ı ile buton'un kendi rengi AYNI td üzerinde
// iki ayrı sınıf olarak çakışır — kazanan Tailwind'in üretim sırasına bağlı
// kırılgan bir sonuç olurdu.
//
// G113 T4 — v2: başlık satırı ay / yıl açılır listeleridir (captionLayout dropdown). rdp bu düzende her
// liste için yerel bir select öğesi çizer; yerel görünüm saydam bırakılıp kapsayıcıya oturtulur, görünen
// etiket token'lı `caption_label`dır — seçim yerel listeyle yapılır (dokunmatikte işletim sistemi
// seçicisi). Gezinme çubuğu (`nav`) başlık satırının ÜSTÜNE oturan mutlak konumlu bir kapsayıcıdır:
// fare olaylarını geçirmezse açılır listeleri örter ve tıklanamaz kılar; bu yüzden kapsayıcı
// `pointer-events-none`, yalnız iki düğme `pointer-events-auto`dur (disabled ve aria-disabled
// durumunda düğme yine olay almaz). rdp gezinme sınırında düğmeye `disabled` değil `aria-disabled` yazar.
const NAV_DUGMESI =
  'pointer-events-auto inline-flex size-8 items-center justify-center rounded-lg text-natural-text-secondary ' +
  'transition-colors hover:bg-natural-hover hover:text-natural-text ' +
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-natural-accent ' +
  'disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50';
// Açılır listenin metin boyutu: dokunmatikte 16 px (K-G113-10) — iOS seçici odaklanınca yakınlaştırmaz.
const LISTE_YAZISI = 'text-body pointer-coarse:text-dokunmatik';

const dayPickerClassNames = {
  months: 'relative',
  month: 'flex flex-col gap-3',
  nav: 'pointer-events-none absolute inset-x-0 top-0 z-10 flex h-9 items-center justify-between',
  button_previous: NAV_DUGMESI,
  button_next: NAV_DUGMESI,
  chevron: 'size-4 fill-current',
  month_caption: 'flex h-9 items-center justify-center text-body font-semibold text-natural-text',
  dropdowns: 'flex items-center justify-center gap-1',
  dropdown_root:
    'relative inline-flex h-8 items-center rounded-md px-2 hover:bg-natural-hover ' +
    'focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-natural-accent',
  dropdown:
    'absolute inset-0 size-full cursor-pointer appearance-none bg-natural-surface-raised text-natural-text opacity-0',
  months_dropdown: LISTE_YAZISI,
  years_dropdown: LISTE_YAZISI,
  caption_label: 'inline-flex items-center gap-1 text-body font-semibold text-natural-text',
  month_grid: 'w-full border-collapse',
  weekday: 'w-9 pb-2 text-center text-caption font-normal text-natural-text-secondary',
  day: 'p-0 text-center align-middle',
  day_button:
    'inline-flex size-9 items-center justify-center rounded-md text-body transition-colors ' +
    'hover:bg-natural-hover focus-visible:outline-2 focus-visible:outline-offset-2 ' +
    'focus-visible:outline-natural-accent disabled:pointer-events-none disabled:opacity-50',
  selected: 'rounded-md bg-natural-sage text-natural-surface-raised',
  today: 'rounded-md border border-natural-accent',
  disabled: 'pointer-events-none opacity-50',
};

// Yazarak giriş: iOS sayısal klavyesi nokta vermediğinden `/`, `-`, `,` ve boşluk ayırıcıları noktaya
// çevrilir; yalnız 8 rakam yazıldıysa (12042022) gg.aa.yyyy biçimine açılır.
function girdiyiDuzenle(ham: string): string {
  const girdi = ham.trim();
  if (/^\d{8}$/.test(girdi)) return `${girdi.slice(0, 2)}.${girdi.slice(2, 4)}.${girdi.slice(4)}`;
  return girdi.replace(/[\s./,-]+/g, '.').replace(/^\.+|\.+$/g, '');
}

interface YazarakGirisProps {
  /** Ayrıştırılan tarihin seçilebilir olup olmadığı (gezinme aralığı + disabled + disableFuture). */
  secilebilirMi: (tarih: Date) => boolean;
  onSec: (tarih: Date) => void;
}

// Takvimin ÜSTÜNDEKİ yazma kutusu. Popover içeriğinin içinde çizilir: portal kapanınca unmount olur,
// girdi ve hata durumu her açılışta sıfırlanır. Enter'da gg.aa.yyyy ayrıştırılır; geçerli ve seçilebilirse
// `onSec` çağrılır, değilse alan hata gösterir ve hiçbir şey seçilmez.
function YazarakGiris({ secilebilirMi, onSec }: YazarakGirisProps) {
  const [girdi, setGirdi] = useState('');
  const [hata, setHata] = useState(false);
  const hataId = useId();

  const dene = () => {
    const tarih = parse(girdiyiDuzenle(girdi), 'dd.MM.yyyy', new Date());
    if (isValid(tarih) && secilebilirMi(tarih)) onSec(tarih);
    else setHata(true);
  };

  return (
    <div className="flex flex-col gap-1">
      <Input
        inputMode="numeric"
        autoComplete="off"
        value={girdi}
        placeholder={UI_METIN.datePicker.bicim}
        aria-label={UI_METIN.datePicker.yazarakGir}
        aria-describedby={hata ? hataId : undefined}
        error={hata}
        onChange={(olay) => {
          setGirdi(olay.target.value);
          setHata(false);
        }}
        onKeyDown={(olay) => {
          if (olay.key !== 'Enter') return;
          olay.preventDefault();
          dene();
        }}
      />
      {hata ? (
        <p id={hataId} role="alert" className="text-caption text-semantic-danger">
          {UI_METIN.datePicker.gecersiz}
        </p>
      ) : null}
    </div>
  );
}

export interface DatePickerProps
  extends Omit<
    React.ComponentPropsWithoutRef<typeof PopoverPrimitive.Trigger>,
    'value' | 'onChange' | 'children' | 'disabled'
  > {
  value?: Date;
  onChange: (date?: Date) => void;
  disabled?: (date: Date) => boolean;
  /** Yarından itibaren tüm günleri kapatır (bugün DAHİL seçilebilir kalır) —
   * Aşama 9 Görev 5 (/attendance) kararı: save_attendance RPC'siyle AYNI sınır
   * (gelecek tarihli yoklama alınamaz). `disabled` İLE BİRLİKTE verilirse
   * ikisi de uygulanır (VEYA mantığı — ikisinden biri true'ysa gün kapalı). */
  disableFuture?: boolean;
  error?: boolean;
  placeholder?: string;
  /** G113 T4 — gezinmenin ve yıl listesinin ilk ayı. Varsayılan: 1900 Ocak. */
  startMonth?: Date;
  /** G113 T4 — gezinmenin ve yıl listesinin son ayı. Varsayılan: `disableFuture` iken bu ay, değilse
   * bugünden 10 yıl sonrası. */
  endMonth?: Date;
}

export const DatePicker = forwardRef<HTMLButtonElement, DatePickerProps>(
  (
    {
      value,
      onChange,
      disabled,
      disableFuture = false,
      error = false,
      placeholder = UI_METIN.datePicker.sec,
      startMonth,
      endMonth,
      className,
      ...props
    },
    ref,
  ) => {
    const [open, setOpen] = useState(false);
    const icerikRef = useRef<HTMLDivElement>(null);
    const gunKapaliMi = (date: Date): boolean => {
      if (disableFuture) {
        const gunSonu = new Date();
        gunSonu.setHours(23, 59, 59, 999);
        if (date.getTime() > gunSonu.getTime()) return true;
      }
      return disabled ? disabled(date) : false;
    };

    // G113 T4 — gezinme ve yıl listesi sınırları. Yazılan tarih de aynı aralıkta ve seçilebilir olmak
    // zorundadır (yıl listesinde bulunmayan bir yıl yazarak seçilemez).
    const bugun = new Date();
    const ilkAy = startMonth ?? new Date(1900, 0);
    const sonAy = endMonth ?? new Date(bugun.getFullYear() + (disableFuture ? 0 : 10), bugun.getMonth());
    const yazilanSecilebilirMi = (tarih: Date): boolean =>
      !isBefore(tarih, startOfMonth(ilkAy)) && !isAfter(tarih, endOfMonth(sonAy)) && !gunKapaliMi(tarih);

    return (
      <PopoverPrimitive.Root open={open} onOpenChange={setOpen}>
        <PopoverPrimitive.Trigger
          ref={ref}
          className={cn(
            // G113 K-G113-9 / K-G113-10: tetik bir form kontrolüdür — varsayılan
            // kenarlık natural-border-strong, dokunmatikte 16 px. Takvim kutusunun
            // (popover) kenarlığı kontrol sınırı DEĞİLDİR, aşağıda aynen kalır.
            'flex h-11 w-full items-center gap-2 rounded-lg border bg-natural-surface-raised px-3 text-body ' +
              'pointer-coarse:text-dokunmatik ' +
              'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-natural-accent ' +
              'disabled:pointer-events-none disabled:opacity-50',
            error ? 'border-semantic-danger' : 'border-natural-border-strong',
            className,
          )}
          aria-invalid={error ? 'true' : undefined}
          {...props}
        >
          <CalendarDays className="size-4 shrink-0 text-natural-text-muted" aria-hidden />
          <span className={value ? 'text-natural-text' : 'text-natural-text-muted'}>
            {value ? format(value, 'dd.MM.yyyy') : placeholder}
          </span>
        </PopoverPrimitive.Trigger>
        <PopoverPrimitive.Portal>
          <PopoverPrimitive.Content
            ref={icerikRef}
            align="start"
            sideOffset={4}
            // Yazma kutusu içeriğin ilk odaklanabilir öğesidir: Radix açılışta onu odaklasaydı dokunmatik
            // cihazlarda sanal klavye HER açılışta açılırdı. Odak takvimde kalır (DayPicker `autoFocus`
            // seçili / bugünkü günü odaklar; odak içerikteyse Radix bu olayı hiç göndermez). Bu işleyici
            // yalnız odağın içerikte OLMADIĞI nadir durumda (odaklanabilir gün yok) odağı içerik kabına
            // alır ve yazma kutusuna düşmesini engeller.
            onOpenAutoFocus={(olay) => {
              olay.preventDefault();
              icerikRef.current?.focus({ preventScroll: true });
            }}
            className="z-50 flex flex-col gap-3 rounded-lg border border-natural-border bg-natural-surface-raised p-3 shadow-popover"
          >
            <YazarakGiris
              secilebilirMi={yazilanSecilebilirMi}
              onSec={(tarih) => {
                onChange(tarih);
                setOpen(false);
              }}
            />
            <DayPicker
              mode="single"
              locale={tr}
              weekStartsOn={1}
              captionLayout="dropdown"
              startMonth={ilkAy}
              endMonth={sonAy}
              autoFocus
              // defaultMonth verilmezse react-day-picker SEÇİLİ DEĞERE değil
              // BUGÜNE açılır (getInitialMonth) — ör. doğum tarihi düzenlerken
              // takvim değerin ayında açılmalı. Popover her kapanışta portal
              // içeriğini unmount ettiğinden bu varsayılan her açılışta tazelenir.
              defaultMonth={value}
              selected={value}
              onSelect={(date) => {
                onChange(date);
                setOpen(false);
              }}
              disabled={disabled || disableFuture ? gunKapaliMi : undefined}
              classNames={dayPickerClassNames}
            />
          </PopoverPrimitive.Content>
        </PopoverPrimitive.Portal>
      </PopoverPrimitive.Root>
    );
  },
);
DatePicker.displayName = 'DatePicker';
