import { Bell, MapPin } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '../../../components/ui/dialog';
import { Button } from '../../../components/ui/button';
import { cn } from '../../../lib/cn';
import type { EventRow } from '../api';
import {
  CALENDAR_METIN,
  EVENT_TYPE_ACCENT_CLASSES,
  EVENT_TYPE_LABELS,
  formatEtkinlikTarihUzun,
  formatHatirlaticiAciklama,
} from '../messages';

// features/calendar/components/hatirlatici-modal.tsx — Görev 11 Adım 1:
// "Günün Hatırlatıcısı" (CalendarPanel klonu, 4ff0a4c satır 1117+ — eski uygulama, silindi) — bugünden
// itibaren 14 gün içindeki etkinlikleri listeler. Açılış/tekrar-gösterme
// mantığı BURADA DEĞİL, çağıran (routes/calendar/index.tsx) — bu bileşen
// SAF: yalnız `open`/`events` alır (ConfirmDialog'un kontrollü kullanım
// kalıbıyla AYNI). Radix Dialog Escape/odak-tuzağını KENDİLİĞİNDEN sağlar
// (components/ui/dialog.tsx başlık yorumu).
export interface HatirlaticiModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  events: EventRow[];
}

export function HatirlaticiModal({ open, onOpenChange, events }: HatirlaticiModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Bell size={16} aria-hidden /> {CALENDAR_METIN.hatirlatici.baslik}
          </DialogTitle>
          <DialogDescription>{formatHatirlaticiAciklama(events.length)}</DialogDescription>
        </DialogHeader>

        <ul className="flex max-h-80 flex-col gap-2 overflow-y-auto">
          {events.map((event) => (
            <li key={event.id} className="rounded-lg border border-natural-border-subtle p-3">
              <span
                className={cn(
                  'inline-flex h-6 items-center rounded-lg px-2 text-caption font-semibold',
                  EVENT_TYPE_ACCENT_CLASSES[event.type],
                )}
              >
                {EVENT_TYPE_LABELS[event.type]}
              </span>
              <p className="mt-1 text-body font-semibold text-natural-text">{event.title}</p>
              <p className="text-caption text-natural-text-muted">{formatEtkinlikTarihUzun(event.eventDate)}</p>
              {event.location ? (
                <p className="mt-1 flex items-center gap-1 text-caption text-natural-text-muted">
                  <MapPin size={11} aria-hidden /> {event.location}
                </p>
              ) : null}
            </li>
          ))}
        </ul>

        <DialogFooter>
          <Button onClick={() => onOpenChange(false)}>{CALENDAR_METIN.hatirlatici.tamam}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
