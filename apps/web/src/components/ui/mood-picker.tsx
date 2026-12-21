import { forwardRef } from 'react';
import type * as React from 'react';
import { cn } from '../../lib/cn';
import { UI_METIN } from './messages';

// teknik-mimari.md §9.4 — DB check kısıtıyla birebir (migration
// 20260727223254_operations.sql: daily_reports.mood — happy|normal|sad|sick).
// DEĞİŞTİRME.
export type Mood = 'happy' | 'normal' | 'sad' | 'sick';

interface MoodOption {
  value: Mood;
  emoji: string;
  label: string;
}

const OPTIONS: MoodOption[] = [
  { value: 'happy', emoji: '😊', label: UI_METIN.ruhHali.happy },
  { value: 'normal', emoji: '🙂', label: UI_METIN.ruhHali.normal },
  { value: 'sad', emoji: '😢', label: UI_METIN.ruhHali.sad },
  { value: 'sick', emoji: '🤒', label: UI_METIN.ruhHali.sick },
];

export interface MoodPickerProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'onChange'> {
  value?: Mood;
  onChange: (value: Mood) => void;
}

export const MoodPicker = forwardRef<HTMLDivElement, MoodPickerProps>(
  ({ className, value, onChange, ...props }, ref) => (
    <div ref={ref} role="group" aria-label={UI_METIN.ruhHaliGrubu} className={cn('flex gap-2', className)} {...props}>
      {OPTIONS.map((option) => {
        const selected = value === option.value;
        return (
          // Dokunma hedefi ≥44px — size-11 (tablet-kritik, §9.1). Ekranda ham
          // <button> yasağı yalnız feature ekranlarını bağlar — bu dosya
          // components/ui/ altında, bileşenin kendi gövdesidir.
          <button
            key={option.value}
            type="button"
            aria-label={option.label}
            aria-pressed={selected}
            onClick={() => onChange(option.value)}
            className={cn(
              'flex size-11 items-center justify-center rounded-full text-title outline outline-2 outline-offset-2',
              'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-natural-accent',
              selected ? 'outline-natural-accent' : 'outline-transparent',
            )}
          >
            <span aria-hidden>{option.emoji}</span>
          </button>
        );
      })}
    </div>
  ),
);
MoodPicker.displayName = 'MoodPicker';
