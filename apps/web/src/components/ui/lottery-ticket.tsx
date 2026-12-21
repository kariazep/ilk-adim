import { forwardRef } from 'react';
import type * as React from 'react';
import { Card } from './card';
import { Badge, type BadgeTone } from './badge';
import { cn } from '../../lib/cn';

// teknik-mimari.md §9.4 — kura sonucu DURUMDUR: Badge + Card kompozisyonu
// (Görev 13 brief — "makul" olarak işaretli istisna, kategori-kimlik ilkesini
// bozmaz çünkü outcome bir DURUM'dur, kimlik değil).
export type LotteryOutcome = 'placed' | 'waitlist';

const OUTCOME_TONE: Record<LotteryOutcome, BadgeTone> = {
  placed: 'success',
  waitlist: 'warning',
};

export interface LotteryTicketProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'children'> {
  childName: string;
  outcome: LotteryOutcome;
  // Final düzeltme turu (Aşama 12 dal-geneli inceleme F4): etiket metni
  // (ör. "Asil"/"Yedek") BİLEREK component-local sabit DEĞİL, ÇAĞIRANDAN
  // prop'la gelir — components/ui feature messages.ts'i İMPORT ETMEZ (§9
  // bağlayıcı); ekranda görünen metin tek kaynak olarak LOTTERY_METIN'den
  // gelir (bkz. routes/lottery/results.tsx). Önceki component-local
  // "Yerleşti" sabiti başvuru rozetinden ("Asil") sapmıştı — bu prop o
  // drift'i mimari olarak imkansız kılar.
  outcomeLabel: string;
  // G41 Kura v2 Görev 16 — ÖNCEDEN `rank: number` + component-local " · Sıra
  // {rank}" gömülü metni. Görev 13'ün outcomeLabel düzeltmesiyle AYNI ilke
  // (dosya başı yorumu): bu component `messages.ts`i İMPORT ETMEZ, "Sıra"
  // sözcüğü de ekranda görünen bir metindir — çağıran (results.tsx/showcase)
  // TAM biçimlendirilmiş etiketi (`LOTTERY_METIN.sonuclar.siraEtiketi(rank)`
  // → "Sıra 4") besler, component yalnız onu render eder.
  rankLabel: string;
}

export const LotteryTicket = forwardRef<HTMLDivElement, LotteryTicketProps>(
  ({ className, childName, outcome, outcomeLabel, rankLabel, ...props }, ref) => (
    <Card ref={ref} className={cn('p-6', className)} {...props}>
      <div className="flex items-center justify-between gap-4">
        <p className="text-body font-semibold text-natural-text">{childName}</p>
        <Badge tone={OUTCOME_TONE[outcome]}>
          {outcomeLabel} · {rankLabel}
        </Badge>
      </div>
    </Card>
  ),
);
LotteryTicket.displayName = 'LotteryTicket';
