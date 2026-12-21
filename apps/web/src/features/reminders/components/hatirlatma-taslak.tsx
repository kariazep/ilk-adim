import { useEffect, useState } from 'react';
import { Copy, Printer, UserRound } from 'lucide-react';
import { formatTutar } from '@shared/fees';
import { Card, CardHeader, CardTitle, CardContent } from '../../../components/ui/card';
import { Button } from '../../../components/ui/button';
import { Label } from '../../../components/ui/label';
import { Textarea } from '../../../components/ui/textarea';
import { EmptyState } from '../../../components/ui/empty-state';
import { toast } from '../../../components/ui/toast';
import { panoyaKopyala } from '../../../lib/clipboard';
import { belgeAdiylaYazdir } from '../../../lib/print';
import { YazdirmaAnteti } from '../../../components/ui/yazdirma-anteti';
import { logCommunication } from '../../communication/api';
import type { OverdueReminderRow } from '../api';
import { REMINDERS_METIN, formatReminderTarih, formatHatirlatmaYazdirmaTarihi } from '../messages';

// features/reminders/components/hatirlatma-taslak.tsx — Görev 13 Adım 1:
// AidatReminderAssistant.tsx sağ panel klonu (kaynak `:299-459`, eski uygulama, silindi) — seçili
// öğrenci özeti + elle yazılan hatırlatma metni (Textarea HER ZAMAN açık) →
// **Kopyala + Yazdır GERÇEK** (tebligat-modal.tsx İLE AYNI `logCommunication`
// kablosu: kopyala→TEK log 'kopyalandi', yazdır→'yazdirildi', log hatası
// akışı BLOKLAMAZ). Gönderim kanalı satırı (devre dışı "Yakında" düğmeleri)
// Y3-5b'de kalktı: hatırlatma yalnız kopyalanır ya da yazdırılır (§19
// sahte-gönderim yasağı).
export interface HatirlatmaTaslakProps {
  orgId: string;
  orgAdi: string;
  row: OverdueReminderRow | null;
  // G20 Faz 5C — features/locations/filter.ts:kampusCiktiEtiketi'nin dönüşü.
  kampusEtiketi?: string;
}

export function HatirlatmaTaslak({ orgId, orgAdi, row, kampusEtiketi }: HatirlatmaTaslakProps) {
  const { taslak } = REMINDERS_METIN;

  const [draftText, setDraftText] = useState('');

  // Öğrenci değişince oturum sıfırlanır (aksi halde Kopyala/Yazdır yanlış
  // öğrencinin taslağını taşıyabilir).
  useEffect(() => {
    setDraftText('');
  }, [row?.childId]);

  async function logla(action: 'kopyalandi' | 'yazdirildi') {
    try {
      await logCommunication(orgId, 'hatirlatma', action, taslak.logBaslik, taslak.logHedefOzeti, 1);
    } catch {
      toast.error(taslak.logHata);
    }
  }

  async function handleKopyala() {
    const basarili = await panoyaKopyala(draftText, taslak.kopyalandiBanner, taslak.kopyalanamadi);
    if (basarili) void logla('kopyalandi');
  }

  if (!row) {
    return (
      <Card className="flex flex-col" data-print-govde data-testid="hatirlatma-taslak">
        <CardContent className="pt-6">
          <EmptyState icon={<UserRound size={32} aria-hidden />} title={taslak.bosBaslik} description={taslak.bosAciklama} />
        </CardContent>
      </Card>
    );
  }

  const isim = `${row.childFirstName} ${row.childLastName}`;

  // G19 Görev 6 (A4/B7) — PDF olarak kaydet önerisi anlamlı bir ad taşır;
  // isim'in tanımlı olması için handleYazdir BURADAN SONRA tanımlanır.
  function handleYazdir() {
    belgeAdiylaYazdir(taslak.belgeAdi(isim));
    void logla('yazdirildi');
  }

  return (
    <>
      <Card className="flex flex-col gap-0" data-print-govde data-testid="hatirlatma-taslak">
        <CardHeader>
          {/* G30 Faz 4c (§0.B) — kart başlığı v2 diline geçti. */}
          <CardTitle className="font-display font-bold">{isim}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-natural-border-subtle bg-natural-cream/40 p-3.5">
            <div className="flex flex-col gap-0.5">
              <span className="text-caption font-semibold text-natural-text-muted">{taslak.veliEtiket}</span>
              <span className="text-body text-natural-text">{row.guardianName ?? REMINDERS_METIN.liste.veliBelirtilmemis}</span>
              <span className="text-caption text-natural-text-muted">
                {taslak.vadeOzeti(formatReminderTarih(row.oldestDueDate), row.invoiceCount)}
              </span>
            </div>
            <div className="flex flex-col items-end gap-0.5">
              <span className="text-caption font-semibold text-natural-text-muted">
                {taslak.gecikmisToplamEtiket}
              </span>
              <span className="text-subtitle font-semibold text-semantic-danger">{formatTutar(row.totalOverdue)}</span>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="hatirlatma-editor">{taslak.editorEtiket}</Label>
            <Textarea
              id="hatirlatma-editor"
              value={draftText}
              onChange={(e) => setDraftText(e.target.value)}
              placeholder={taslak.editorYerTutucu}
              rows={6}
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button type="button" variant="secondary" onClick={handleYazdir} disabled={!draftText.trim()}>
              <Printer size={13} aria-hidden /> {taslak.yazdirButon}
            </Button>
            <Button type="button" onClick={() => void handleKopyala()} disabled={!draftText.trim()}>
              <Copy size={13} aria-hidden /> {taslak.kopyalaButon}
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="hidden print:block" data-print-area>
        <HatirlatmaYazdirmaAlani orgAdi={orgAdi} isim={isim} metin={draftText} kampusEtiketi={kampusEtiketi} />
      </div>
    </>
  );
}

interface HatirlatmaYazdirmaAlaniProps {
  orgAdi: string;
  isim: string;
  metin: string;
  kampusEtiketi?: string;
}

// print.css'in [data-print-area] kuralı KOYU temada BİLE beyaz-zemin/siyah-
// metin çıkışını zorlar (health/saglik-tablosu.tsx:SaglikKartiYazdir İLE AYNI
// gerekçe) — burada ayrıca renk sınıfı YAZILMAZ, print.css halleder.
//
// G93-E — G19 Görev 11 (A5)'in ayrı tarih satırı artık ortak `YazdirmaAnteti`nin
// KENDİ tarih satırına taşındı (aynı `formatHatirlatmaYazdirmaTarihi()` üretici
// AYNEN kullanılır — metin BİREBİR "Tarih: gg.aa.yyyy").
//
// G93-E DÜZELTME TURU 1 — ayrı `<p>{isim}</p>` satırı KALDIRILDI: `belgeAdi`
// (`REMINDERS_METIN.taslak.belgeAdi(isim)`) öğrenci adını ZATEN içeriyordu
// ("Evrak Hatırlatması — {isim}"), bu yüzden çıktıda isim İKİ KEZ basılıyordu.
// Tebligat yazısının (tebligat-modal.tsx) AKSİNE bu tekrar için görev
// kartında AÇIK bir "isim satırı korunur" talimatı YOKTU — burada tekilleştirildi.
function HatirlatmaYazdirmaAlani({ orgAdi, isim, metin, kampusEtiketi }: HatirlatmaYazdirmaAlaniProps) {
  return (
    <div className="flex flex-col gap-4 p-10" data-print-yazi="serif">
      <YazdirmaAnteti
        okulAdi={orgAdi}
        belgeAdi={REMINDERS_METIN.taslak.belgeAdi(isim)}
        kampusEtiketi={kampusEtiketi}
        tarih={formatHatirlatmaYazdirmaTarihi()}
      />
      <p className="whitespace-pre-wrap text-body leading-relaxed">{metin}</p>
    </div>
  );
}
