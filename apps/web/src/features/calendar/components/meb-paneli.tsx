import { useState } from 'react';
import { BookOpen, CheckCircle2, RefreshCw } from 'lucide-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { MEB_TAKVIMI_2026_2027, type MebCalendarEntry } from '@shared/meb-calendar';
import { Card } from '../../../components/ui/card';
import { Button } from '../../../components/ui/button';
import { toast } from '../../../components/ui/toast';
import { eventKeys, aktarMeb, type EventRow } from '../api';
import { CALENDAR_METIN, EVENT_TYPE_LABELS, mapEventError } from '../messages';

// features/calendar/components/meb-paneli.tsx — Görev 11 Adım 2: sağ 1/3
// MEB Resmi İş Takvimi Entegrasyon Paneli (CalendarPanel klonu — eski uygulama, silindi —, 4ff0a4c satır
// 834+ — kaynak krem zemin rengi → `bg-natural-cream` token'ı, envanter AYNEN).
// MEB_TAKVIMI_2026_2027'nin (@shared/meb-calendar, Görev 10) TAMAMI (14 kayıt
// — brief/spec'in "13" notu HATALIYDI, Görev 10'da düzeltildi, meb-calendar.ts
// başlık yorumu) listelenir; "aktarılmış" durumu events listesindeki
// `mebKey`lerle KARŞILAŞTIRILARAK türetilir (DB'de ikinci bir MEB kopyası
// YOK — import_meb_event migration başlığı AYNEN).
export interface MebPaneliProps {
  orgId: string;
  events: EventRow[];
}

export function MebPaneli({ orgId, events }: MebPaneliProps) {
  const queryClient = useQueryClient();
  const [tumunuAktarilirken, setTumunuAktarilirken] = useState(false);
  const importedKeys = new Set(events.map((e) => e.mebKey).filter((key): key is string => key !== null));

  const invalidate = () => void queryClient.invalidateQueries({ queryKey: eventKeys.list(orgId) });

  const tekliMutation = useMutation({
    mutationFn: (kayit: MebCalendarEntry) => aktarMeb(orgId, kayit),
    onSuccess: invalidate,
    onError: (error: unknown) => toast.error(mapEventError(error)),
  });

  const kalanlar = MEB_TAKVIMI_2026_2027.filter((kayit) => !importedKeys.has(kayit.key));

  // Brief AYNEN: "'Tümünü Aktar' hepsini sırayla çağırır" — Promise.all
  // DEĞİL, `for...of` + `await` (sıralı) — import_meb_event zaten idempotent
  // (Görev 10) ama sıralı çağrı, aynı `meb_key` çakışmasında bile öngörülebilir
  // bir çağrı sırası garantiler.
  //
  // Düzeltme turu 1 (Important) — `invalidate()` ÖNCEDEN yalnız döngü
  // hatasız biterse çalışıyordu (try bloğunun SONUNDA): ortada bir çağrı
  // reddedilirse ONA KADAR başarıyla yazılmış kayıtlar React Query
  // önbelleğinde "Aktar" (aktarılmamış) olarak GÖRÜNMEYE devam ederdi
  // (staleTime içinde bayat kalırdı) — kullanıcı gerçekte takvimde olan bir
  // etkinliği TEKRAR aktarmaya çalışabilirdi. `invalidate()` `finally`ye
  // taşındı: başarı/kısmi-başarı/tam-başarısızlık FARK ETMEKSİZİN listeye
  // NE YAZILDIYSA yansısın diye her zaman çalışır.
  async function tumunuAktar() {
    setTumunuAktarilirken(true);
    try {
      for (const kayit of kalanlar) {
        await aktarMeb(orgId, kayit);
      }
    } catch (error) {
      toast.error(mapEventError(error));
    } finally {
      invalidate();
      setTumunuAktarilirken(false);
    }
  }

  return (
    <Card className="flex flex-col gap-4 bg-natural-cream p-6" data-testid="meb-paneli">
      <div className="flex items-center gap-2">
        <BookOpen size={16} className="text-natural-text-secondary" aria-hidden />
        <h3 className="text-body font-semibold text-natural-text">{CALENDAR_METIN.meb.baslik}</h3>
      </div>
      <p className="text-caption text-natural-text-secondary">{CALENDAR_METIN.meb.aciklama}</p>

      <Button
        variant="secondary"
        onClick={() => void tumunuAktar()}
        disabled={kalanlar.length === 0}
        loading={tumunuAktarilirken}
      >
        <RefreshCw size={14} aria-hidden /> {CALENDAR_METIN.meb.tumunuAktar}
      </Button>
      {kalanlar.length === 0 ? (
        <p className="text-caption text-natural-text-muted">{CALENDAR_METIN.meb.hepsiAktarildi}</p>
      ) : null}

      <ul className="flex flex-col gap-2">
        {MEB_TAKVIMI_2026_2027.map((kayit) => {
          const aktarilmis = importedKeys.has(kayit.key);
          const buAktariliyor = tekliMutation.isPending && tekliMutation.variables?.key === kayit.key;
          return (
            <li
              key={kayit.key}
              className="flex items-center justify-between gap-2 rounded-lg border border-natural-border-subtle bg-natural-surface-raised p-3"
            >
              <div className="min-w-0">
                <p className="truncate text-caption font-semibold text-natural-text">{kayit.title}</p>
                <p className="text-caption text-natural-text-muted">{EVENT_TYPE_LABELS[kayit.type]}</p>
              </div>
              {aktarilmis ? (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-natural-accent/10 px-2 py-0.5 text-caption font-semibold text-natural-accent">
                  <CheckCircle2 size={12} aria-hidden /> {CALENDAR_METIN.meb.aktarilan}
                </span>
              ) : (
                <Button variant="ghost" size="sm" onClick={() => tekliMutation.mutate(kayit)} loading={buAktariliyor}>
                  {CALENDAR_METIN.meb.aktar}
                </Button>
              )}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
