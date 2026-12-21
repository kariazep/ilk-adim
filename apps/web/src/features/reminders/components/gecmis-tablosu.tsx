import { Card, CardHeader, CardTitle, CardContent } from '../../../components/ui/card';
import { VeriTablosu, VeriKarti } from '../../../components/ui/veri-tablosu';
import { cn } from '../../../lib/cn';
import type { CommunicationLogRow } from '../../communication/api';
import {
  REMINDERS_METIN,
  REMINDER_LOG_TYPE_LABEL,
  REMINDER_LOG_ACTION_LABEL,
  REMINDER_LOG_TYPE_ACCENT,
  REMINDER_LOG_ACTION_ACCENT,
  formatGecmisTarihSaat,
} from '../messages';

// features/reminders/components/gecmis-tablosu.tsx — Görev 13 Adım 1: G11'in
// communication_logs'unu (features/communication/api.ts:fetchCommunicationLogs)
// TÜKETİR — kaynağın localStorage `dispatchLogs` tablosunun (AidatReminder
// Assistant.tsx `:433-...`, eski uygulama, silindi) YERİNE, tür-FİLTRELİ (log_type='hatirlatma') gerçek
// bir günlük. v1.1 G9: `fetchCommunicationLogs` artık opsiyonel bir `logType`
// parametresi ALIR — filtre artık SUNUCUDA uygulanır (manual.tsx çağrı
// yerinde `'hatirlatma'` geçirilir); bu bileşen artık kendi başına filtrelemez,
// `logs` prop'unu OLDUĞU GİBİ render eder (ÇAĞIRANIN sorgu filtresi sözleşmesi).
//
// Tür/eylem sütunları §9.4: kategori/kimlik etiketi, DURUM değil — Badge
// bileşeni KULLANILMAZ, accent-pill (Badge'in kendi başlık yorumundaki AYNI
// G13 örneği).
export interface GecmisTablosuProps {
  logs: CommunicationLogRow[];
}

export function GecmisTablosu({ logs }: GecmisTablosuProps) {
  const { gecmis } = REMINDERS_METIN;
  const rows = logs;

  return (
    <Card className="flex flex-col gap-0 overflow-hidden" data-print-govde data-testid="gecmis-tablosu">
      <CardHeader>
        {/* G30 Faz 4c (§0.B) — kart başlığı v2 diline geçti. */}
        <CardTitle className="font-display font-bold">{gecmis.baslik}</CardTitle>
        <p className="text-caption text-natural-text-muted">{gecmis.aciklama}</p>
      </CardHeader>
      <CardContent className="px-0 pb-0">
        {rows.length === 0 ? (
          <p className="px-6 pb-6 text-center text-caption text-natural-text-muted">{gecmis.bos}</p>
        ) : (
          // G93-C-2 — tablo (≥768px) / kart listesi (<768px), `VeriTablosu`.
          // Sütunlar/hücre içerikleri DEĞİŞMEDİ; kart baslik = başlık metni,
          // rozet = tür+eylem accent pill'leri (kategori etiketi — §9.4,
          // Badge YOK), alanlar = Tarih/Hedef/Kişi.
          <div className="px-6 pb-6">
            <VeriTablosu
              etiket={gecmis.baslik}
              className="min-w-3xl text-xs"
              kolonlar={[
                gecmis.kolonTarih,
                gecmis.kolonTur,
                gecmis.kolonEylem,
                gecmis.kolonBaslik,
                gecmis.kolonHedef,
                { anahtar: 'kisi', icerik: gecmis.kolonKisi, hizala: 'sag' },
              ]}
              kartlar={rows.map((log) => (
                <VeriKarti
                  key={log.id}
                  data-testid="gecmis-satiri"
                  baslik={log.title}
                  ariaLabel={log.title}
                  rozet={
                    <div className="flex flex-wrap justify-end gap-1">
                      <span
                        className={cn(
                          'inline-flex h-6 items-center rounded-lg px-2 text-caption font-semibold',
                          REMINDER_LOG_TYPE_ACCENT[log.logType],
                        )}
                      >
                        {REMINDER_LOG_TYPE_LABEL[log.logType]}
                      </span>
                      <span
                        className={cn(
                          'inline-flex h-6 items-center rounded-lg px-2 text-caption font-semibold',
                          REMINDER_LOG_ACTION_ACCENT[log.action],
                        )}
                      >
                        {REMINDER_LOG_ACTION_LABEL[log.action]}
                      </span>
                    </div>
                  }
                  alanlar={[
                    { etiket: gecmis.kolonTarih, deger: formatGecmisTarihSaat(log.createdAt) },
                    { etiket: gecmis.kolonHedef, deger: log.targetSummary },
                    { etiket: gecmis.kolonKisi, deger: <span className="tabular-nums">{log.recipientCount}</span> },
                  ]}
                />
              ))}
            >
              {rows.map((log) => (
                <tr
                  key={log.id}
                  className="border-b border-natural-border-subtle last:border-b-0"
                  data-testid="gecmis-satiri"
                >
                  <td className="px-4 py-3 text-natural-text-muted">{formatGecmisTarihSaat(log.createdAt)}</td>
                  <td className="px-2 py-3">
                    <span
                      className={cn(
                        'inline-flex h-6 items-center rounded-lg px-2 text-caption font-semibold',
                        REMINDER_LOG_TYPE_ACCENT[log.logType],
                      )}
                    >
                      {REMINDER_LOG_TYPE_LABEL[log.logType]}
                    </span>
                  </td>
                  <td className="px-2 py-3">
                    <span
                      className={cn(
                        'inline-flex h-6 items-center rounded-lg px-2 text-caption font-semibold',
                        REMINDER_LOG_ACTION_ACCENT[log.action],
                      )}
                    >
                      {REMINDER_LOG_ACTION_LABEL[log.action]}
                    </span>
                  </td>
                  <td className="px-2 py-3 text-natural-text">{log.title}</td>
                  <td className="px-2 py-3 text-natural-text-muted">{log.targetSummary}</td>
                  <td className="px-4 py-3 text-right font-semibold text-natural-text">{log.recipientCount}</td>
                </tr>
              ))}
            </VeriTablosu>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
