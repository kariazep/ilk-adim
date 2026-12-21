import { forwardRef, useRef } from 'react';
import { Button, type ButtonProps } from './button';

// teknik-mimari.md §9.5 ui/ kuralı — Supabase/Query/feature import ETMEZ;
// yalnız `onFileSelect(file: File)` callback'i alır (task-10-brief.md
// kararı). Görünmez `<input type="file">` (sr-only — Tailwind utility,
// design-guard'ın kısıtladığı ham renk/ölçü değil) + tetikleyici Button
// kalıbı: ekranlarda "ham <input>" yerine bu küçük sarmalayıcı kullanılır.
// forwardRef Button'daki `<button>` elemanına ulaşır (ui/ kalıbı — Button/
// Input gibi diğer komponentlerle tutarlı); dosya input'unun kendi ref'i
// yalnız iç tetikleme için (tüketiciye sızmaz).
export interface FileTriggerProps extends Omit<ButtonProps, 'onClick' | 'type'> {
  accept?: string;
  onFileSelect: (file: File) => void;
}

export const FileTrigger = forwardRef<HTMLButtonElement, FileTriggerProps>(
  ({ accept, onFileSelect, children, ...props }, ref) => {
    const inputRef = useRef<HTMLInputElement>(null);

    return (
      <>
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          className="sr-only"
          onChange={(event) => {
            const file = event.target.files?.[0];
            // Seçim iptal edilirse (Vazgeç) files boş kalır — callback
            // ÇAĞRILMAZ. Aynı dosya arka arkaya seçilebilsin diye (tarayıcı
            // aksi halde ikinci seçimde change tetiklemez) input değeri sıfırlanır.
            event.target.value = '';
            if (file) onFileSelect(file);
          }}
        />
        <Button ref={ref} type="button" onClick={() => inputRef.current?.click()} {...props}>
          {children}
        </Button>
      </>
    );
  },
);
FileTrigger.displayName = 'FileTrigger';
