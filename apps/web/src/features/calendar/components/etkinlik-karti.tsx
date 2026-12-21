import { Edit2, MapPin, Trash2 } from 'lucide-react';
import { Card } from '../../../components/ui/card';
import { Button } from '../../../components/ui/button';
import { cn } from '../../../lib/cn';
import type { EventRow } from '../api';
import {
  CALENDAR_METIN,
  EVENT_TYPE_ACCENT_CLASSES,
  EVENT_TYPE_LABELS,
  formatEtkinlikRozet,
  formatEtkinlikTarihUzun,
} from '../messages';

// features/calendar/components/etkinlik-karti.tsx — Görev 11 Adım 2:
// CalendarPanel klonunun (4ff0a4c) sol sütun etkinlik kartı. Görsel: sol
// tarih rozeti (gün/ay/yıl) + sağ içerik (tip accent-pill + MEB pili +
// başlık + açıklama + konum + düzenle/sil). source='meb' satırlarda DÜZENLE
// YOK (brief AYNEN: "kartında accent 'MEB' pili + düzenle YOK") — sil HER
// satırda (source ne olursa olsun) gösterilir.
export interface EtkinlikKartiProps {
  event: EventRow;
  onEdit: (event: EventRow) => void;
  onDelete: (event: EventRow) => void;
}

export function EtkinlikKarti({ event, onEdit, onDelete }: EtkinlikKartiProps) {
  const rozet = formatEtkinlikRozet(event.eventDate);
  const duzenlenebilir = event.source === 'school';

  return (
    <Card className="flex gap-4 p-4" data-testid="etkinlik-karti">
      <div className="flex h-20 w-16 shrink-0 flex-col items-center justify-center rounded-xl border border-natural-border-subtle bg-natural-surface-raised text-center">
        <span className="text-caption font-semibold text-natural-text-muted">{rozet.ay}</span>
        <span className="text-title font-bold text-natural-text">{rozet.gun}</span>
        <span className="text-caption text-natural-text-muted">{rozet.yil}</span>
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={cn(
              'inline-flex h-6 items-center rounded-lg px-2 text-caption font-semibold',
              EVENT_TYPE_ACCENT_CLASSES[event.type],
            )}
          >
            {EVENT_TYPE_LABELS[event.type]}
          </span>
          {event.source === 'meb' ? (
            <span className="inline-flex h-6 items-center rounded-lg bg-natural-cream px-2 text-caption font-semibold text-natural-text-secondary">
              {CALENDAR_METIN.kart.mebRozeti}
            </span>
          ) : null}
        </div>

        <h3 className="text-body font-semibold text-natural-text">{event.title}</h3>
        <p className="text-caption text-natural-text-muted">{formatEtkinlikTarihUzun(event.eventDate)}</p>
        {event.description ? <p className="text-body text-natural-text-secondary">{event.description}</p> : null}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <span className="flex items-center gap-1 text-caption text-natural-text-muted">
            {event.location ? (
              <>
                <MapPin size={12} aria-hidden />
                {event.location}
              </>
            ) : (
              CALENDAR_METIN.kart.konumYok
            )}
          </span>
          <div className="flex items-center gap-2">
            {duzenlenebilir ? (
              <Button variant="ghost" size="sm" onClick={() => onEdit(event)}>
                <Edit2 size={13} aria-hidden /> {CALENDAR_METIN.kart.duzenle}
              </Button>
            ) : null}
            <Button variant="ghost" size="sm" onClick={() => onDelete(event)}>
              <Trash2 size={13} aria-hidden /> {CALENDAR_METIN.kart.sil}
            </Button>
          </div>
        </div>
      </div>
    </Card>
  );
}
