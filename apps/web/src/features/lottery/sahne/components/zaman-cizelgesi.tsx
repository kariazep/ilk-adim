// features/lottery/sahne/components/zaman-cizelgesi.tsx — G41 Görev 18. Faz 0
// ("zaman çizelgesi (kilit → kilit açıldı: gerekçe kodu)") ve Faz A/C'de
// (§6.2) tekrar kullanılır — `lottery_events` (PII'siz, 20260829110000
// migration) dizisinin sade bir zaman çizgisi gösterimi.
import { EmptyState } from '../../../../components/ui/empty-state';
import type { KuraPublicEvent } from '../api';
import { KURA_OLAY_BASLIKLARI, KURA_PUBLIC_METIN, olayGerekceMetni } from '../messages';

function formatIstanbul(iso: string): string {
  const parts = new Intl.DateTimeFormat('tr-TR', {
    timeZone: 'Europe/Istanbul',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).formatToParts(new Date(iso));
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${get('day')}.${get('month')}.${get('year')} ${get('hour')}:${get('minute')}`;
}

export interface ZamanCizelgesiProps {
  events: readonly KuraPublicEvent[];
}

export function ZamanCizelgesi({ events }: ZamanCizelgesiProps) {
  const t = KURA_PUBLIC_METIN.zamanCizelgesi;

  if (events.length === 0) {
    return <EmptyState title={t.bos} />;
  }

  const siraliOlaylar = [...events].sort((a, b) => a.seq - b.seq);

  return (
    <ol className="flex flex-col gap-3">
      {siraliOlaylar.map((olay) => {
        const gerekce = olayGerekceMetni(olay.kind, olay.payload);
        return (
          <li key={olay.seq} className="flex items-start gap-3">
            <span aria-hidden className="mt-1.5 size-2 shrink-0 rounded-full bg-natural-sage" />
            <div className="flex flex-col">
              <p className="text-body font-semibold text-natural-text">
                {KURA_OLAY_BASLIKLARI[olay.kind] ?? olay.kind}
                {gerekce ? <span className="font-normal text-natural-text-secondary"> — {gerekce}</span> : null}
              </p>
              <p className="text-caption text-natural-text-muted">{formatIstanbul(olay.createdAt)}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
