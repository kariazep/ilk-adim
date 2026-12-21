import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { formatTutar } from '@shared/fees';
import { Card, CardHeader, CardTitle, CardContent } from '../../../components/ui/card';
import { Button } from '../../../components/ui/button';
import { EmptyState } from '../../../components/ui/empty-state';
import { cn } from '../../../lib/cn';
import type { OverdueReminderRow } from '../api';
import { REMINDERS_METIN } from '../messages';

// features/reminders/components/hatirlatma-listesi.tsx — Görev 13 Adım 1:
// AidatReminderAssistant.tsx sol panel klonu (`overdueStudents` kart listesi,
// kaynak `:220-299`, eski uygulama, silindi) — çocuk KARTLARI seçilebilir Button'lar
// (bu bir liste SEÇİMİ, toggle DEĞİL — `aria-current` "şu an seçili öğe" a11y kalıbı
// kullanılır). Boş durum kaynağın "noOverdueTitle/noOverdueDesc" kutlama
// mesajının BİREBİR karşılığı (sayfa TAMAMEN kapanmaz — Geçmiş tablosu ayrı
// bir değer taşımaya devam eder, routes/reminders/manual.tsx bu yüzden
// gecikmiş liste boşluğunu SAYFA-düzeyi EmptyState'e ÇEVİRMEZ).
export interface HatirlatmaListesiProps {
  rows: OverdueReminderRow[];
  selectedChildId: string | null;
  onSelect: (row: OverdueReminderRow) => void;
}

export function HatirlatmaListesi({ rows, selectedChildId, onSelect }: HatirlatmaListesiProps) {
  const { liste } = REMINDERS_METIN;

  return (
    <Card className="flex flex-col gap-0" data-print-govde data-testid="hatirlatma-listesi">
      <CardHeader className="flex-row items-center justify-between gap-2">
        {/* G30 Faz 4c (§0.B) — kart başlığı v2 diline geçti. */}
        <CardTitle className="font-display font-bold">{liste.baslik}</CardTitle>
        {rows.length > 0 ? (
          <span className="rounded-md border border-natural-border-subtle bg-natural-surface-raised px-2.5 py-1 text-caption font-semibold text-natural-accent">
            {liste.sayacEtiket(rows.length)}
          </span>
        ) : null}
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? (
          <EmptyState
            icon={<CheckCircle2 size={32} aria-hidden />}
            title={liste.bos.baslik}
            description={liste.bos.aciklama}
          />
        ) : (
          <div className="flex max-h-[32rem] flex-col gap-2 overflow-y-auto pr-1">
            {rows.map((row) => {
              const isim = `${row.childFirstName} ${row.childLastName}`;
              const secili = row.childId === selectedChildId;
              return (
                <Button
                  key={row.childId}
                  type="button"
                  variant={secili ? 'primary' : 'secondary'}
                  aria-current={secili ? 'true' : undefined}
                  aria-label={liste.kartAria(isim)}
                  onClick={() => onSelect(row)}
                  className="h-auto flex-col items-stretch gap-1.5 whitespace-normal px-4 py-3 text-left"
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="truncate text-body font-semibold">{isim}</span>
                    <span className="shrink-0 text-body font-semibold">{formatTutar(row.totalOverdue)}</span>
                  </span>
                  <span className="flex items-center justify-between gap-2 text-caption">
                    <span className={cn('truncate', secili ? '' : 'text-natural-text-muted')}>
                      {row.guardianName ?? liste.veliBelirtilmemis}
                    </span>
                    <span className="flex shrink-0 items-center gap-1">
                      <AlertCircle size={11} aria-hidden />
                      {liste.gecikmeGunu(row.daysOverdue)}
                    </span>
                  </span>
                  <span className={cn('text-caption', secili ? '' : 'text-natural-text-muted')}>
                    {liste.faturaSayisi(row.invoiceCount)}
                  </span>
                </Button>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
