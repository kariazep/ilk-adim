import { forwardRef } from 'react';
import type * as React from 'react';
import * as RadioGroupPrimitive from '@radix-ui/react-radio-group';
import { cn } from '../../lib/cn';
import { UI_METIN } from './messages';

// teknik-mimari.md §9.4 — DB check kısıtıyla birebir (migration
// 20260727223254_operations.sql: status text — present|absent|late|excused).
// DEĞİŞTİRME. Radix RadioGroup Root/Item, role="radiogroup"/role="radio" +
// aria-checked'i KENDİLİĞİNDEN sağlar (öz-test: node_modules kaynağı
// "radiogroup" + "aria-checked" atadığını doğrular) — elle eklemeye gerek yok.
export type AttendanceStatus = 'present' | 'absent' | 'late' | 'excused';

interface AttendanceOption {
  value: AttendanceStatus;
  label: string;
  // Seçili durum zemin/metin sınıfları — REVİZYON G28 Adım 2 Cephe 2:
  // Badge'in 4 tone'uyla AYNI desen İDİ, artık DEĞİL. Kompozisyon yönü C
  // "Avuç"nın dolu-blok dili: `attendance-*` ailesi (Adım 1'de eklendi, DB
  // enum'uyla birebir ad) + beyaz etiket (`natural-on-accent`) — dolu blok
  // + beyaz etiket İKİ temada da doygun kalmalı diye bu ailenin `.dark`
  // karşılığı BİLİNÇLİ YOK (natural-on-accent/danger-solid kalıbı,
  // kontrast.test.ts'te ölçülü doğrulanır). Badge KOMPOZE edilmez (segment
  // bütünü vurgulanır, pill değil).
  checkedClass: string;
}

const OPTIONS: AttendanceOption[] = [
  { value: 'present', label: UI_METIN.yoklama.present, checkedClass: 'bg-attendance-present text-natural-on-accent' },
  { value: 'absent', label: UI_METIN.yoklama.absent, checkedClass: 'bg-attendance-absent text-natural-on-accent' },
  { value: 'late', label: UI_METIN.yoklama.late, checkedClass: 'bg-attendance-late text-natural-on-accent' },
  { value: 'excused', label: UI_METIN.yoklama.excused, checkedClass: 'bg-attendance-excused text-natural-on-accent' },
];

export interface AttendanceToggleProps
  extends Omit<React.ComponentPropsWithoutRef<typeof RadioGroupPrimitive.Root>, 'value' | 'onChange' | 'aria-label'> {
  value?: AttendanceStatus;
  onChange: (value: AttendanceStatus) => void;
  /** G113 T4 — erişilebilir ad ZORUNLU: ad olmadan ekran okuyucu seçenekleri hangi çocuğa ait
   * olduğunu söylemeden okur. Tüketici çocuğun adını verir; değer Root'a (radiogroup) geçer. */
  'aria-label': string;
}

export const AttendanceToggle = forwardRef<HTMLDivElement, AttendanceToggleProps>(
  ({ className, value, onChange, ...props }, ref) => (
    <RadioGroupPrimitive.Root
      ref={ref}
      value={value}
      onValueChange={(next) => onChange(next as AttendanceStatus)}
      className={cn('grid grid-cols-4 gap-2', className)}
      {...props}
    >
      {OPTIONS.map((option) => {
        const selected = value === option.value;
        return (
          // Dokunma hedefi ≥48px — h-12 (Yön 3 "Avuç" imza hedefi, G28
          // Adım 2; §9.1'in genel ≥44px tabanından bilinçli daha büyük).
          <RadioGroupPrimitive.Item
            key={option.value}
            value={option.value}
            className={cn(
              'flex h-12 items-center justify-center rounded-lg border text-body font-semibold transition-colors',
              'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-natural-accent',
              selected
                ? cn('border-transparent', option.checkedClass)
                : 'border-natural-border-subtle bg-natural-surface-raised text-natural-text-secondary',
            )}
          >
            {option.label}
          </RadioGroupPrimitive.Item>
        );
      })}
    </RadioGroupPrimitive.Root>
  ),
);
AttendanceToggle.displayName = 'AttendanceToggle';
