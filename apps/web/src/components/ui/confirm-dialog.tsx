import type * as React from 'react';
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from './dialog';
import { Button } from './button';
import { UI_METIN } from './messages';

// teknik-mimari.md §9.3/§10.3 — Dialog üzerine kurulu, tehlikeli/onay
// gerektiren eylemler için tek amaçlı bileşim (ör. "Öğrenci kaydını sil").
// Card/FormField gibi kompozisyon komponentleri tek bir DOM düğümüne
// eşlenmediğinden forwardRef ALMAZ (§9.4 kuralı primitive sarmalayıcılar
// içindir). description HER ZAMAN render edilir (zorunlu prop) — bu yüzden
// Radix'in "Content'e bağlı Description yok" a11y uyarısı asla tetiklenmez.
export interface ConfirmDialogProps {
  title: string;
  description: string;
  confirmLabel: string;
  tone?: 'danger' | 'default';
  loading?: boolean;
  onConfirm: () => void;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  trigger?: React.ReactNode;
}

export function ConfirmDialog({
  title,
  description,
  confirmLabel,
  tone = 'default',
  loading = false,
  onConfirm,
  open,
  onOpenChange,
  trigger,
}: ConfirmDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {trigger ? <DialogTrigger asChild>{trigger}</DialogTrigger> : null}
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="secondary">{UI_METIN.confirmDialog.vazgec}</Button>
          </DialogClose>
          <Button variant={tone === 'danger' ? 'danger' : 'primary'} loading={loading} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
