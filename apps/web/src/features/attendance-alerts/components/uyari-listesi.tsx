import { useState } from 'react';
import { Link } from 'react-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { FileText, X, RefreshCw, Download } from 'lucide-react';
import type { AlertDurum, AlertKanal } from '@shared/attendance-alerts';
import { Card } from '../../../components/ui/card';
import { Badge } from '../../../components/ui/badge';
import { Button } from '../../../components/ui/button';
import { EmptyState } from '../../../components/ui/empty-state';
import { toast } from '../../../components/ui/toast';
import { cn } from '../../../lib/cn';
import { generateAlertLetter, signAlertLetterUrl, type AttendanceAlertDetayRow } from '../api';
import {
  ATTENDANCE_ALERT_METIN,
  ALERT_DURUM_TONE,
  mapAttendanceAlertError,
  mapAlertHataMesaji,
  formatKuralOzeti,
  formatAlertGonderimHatasi,
  formatUyariTarihi,
  formatGonderimZamani,
} from '../messages';
import { IptalDialog } from './iptal-dialog';
import { YaziOnizlemeDialog } from './yazi-onizleme-dialog';

// features/attendance-alerts/components/uyari-listesi.tsx — G24 Faz 5
// (Görev 5): `/attendance/alerts` ekranının satır dökümü + aksiyonları.
// `rows` ÇAĞIRANDA (routes/attendance/alerts.tsx) zaten sekmeye göre
// süzülmüş gelir (durum + kampüs) — bu bileşen yalnız GÖRÜNTÜLER/aksiyon
// tetikler, kendi veri sorgusunu AÇMAZ.
export type AlertSekmeId = 'bekleyen' | 'gonderilen' | 'hatali';

export const ALERT_SEKME_DURUMLARI: Record<AlertSekmeId, AlertDurum[]> = {
  bekleyen: ['bekliyor'],
  gonderilen: ['gonderildi'],
  hatali: ['hata', 'iptal'],
};

// Kanal ETİKETİ accent-pill'dir (kategori/kimlik, DURUM değil — §9.4,
// messages.ts başlık yorumu AYNEN) — announcements/HedefRozet ve children/
// detail.tsx VeliRozet İLE AYNI ekran-yerel desen (tek tüketici, yeni bir
// ui/ komponenti AÇILMAZ).
const KANAL_PILL_SINIFLARI: Record<AlertKanal, string> = {
  eposta: 'bg-accent-sky-bg text-accent-sky',
  resmi_yazi: 'bg-accent-amber-bg text-accent-amber',
  uygulama_ici: 'bg-accent-blue-bg text-accent-blue',
};

function KanalPill({ kanal }: { kanal: AlertKanal }) {
  return (
    <span
      className={cn(
        'inline-flex h-6 shrink-0 items-center rounded-lg px-2 text-caption font-semibold',
        KANAL_PILL_SINIFLARI[kanal],
      )}
    >
      {ATTENDANCE_ALERT_METIN.kanalEtiketleri[kanal]}
    </span>
  );
}

export interface UyariListesiProps {
  orgId: string;
  sekme: AlertSekmeId;
  rows: AttendanceAlertDetayRow[];
}

export function UyariListesi({ orgId, sekme, rows }: UyariListesiProps) {
  const queryClient = useQueryClient();
  const K = ATTENDANCE_ALERT_METIN.uyariEkrani;

  const [onizlemeHedefi, setOnizlemeHedefi] = useState<AttendanceAlertDetayRow | null>(null);
  const [iptalHedefi, setIptalHedefi] = useState<AttendanceAlertDetayRow | null>(null);
  const [indirilenId, setIndirilenId] = useState<string | null>(null);

  // Bekleyen→Hatalı geçişi (ya da tersi, iptal-sonrası yeniden dene başarısı)
  // UX'te SESSİZCE kaybolmasın diye HER iki sekmenin sorgusu (ve dolaylı
  // olarak üçü de — 'detay' öneki `durumlar` dizisinden BAĞIMSIZ tüm liste
  // anahtarlarını kapsar) invalidate edilir. Rozet sayacının anahtarı
  // `notificationKeys.pending`dir ve topbar zili ile kenar çubuğunda
  // ORTAKTIR (hooks/use-bekleyen-sayaclar.ts); burada invalidate EDİLMEZ —
  // 60 sn yoklamayla kendiliğinden tazelenir.
  function tumSekmeleriTazele() {
    void queryClient.invalidateQueries({ queryKey: ['org', orgId, 'attendance-alerts', 'detay'] });
  }

  const generateMutation = useMutation({
    mutationFn: (alertId: string) => generateAlertLetter(orgId, alertId),
    onSuccess: () => {
      toast.success(K.basari.yaziUretildi);
      setOnizlemeHedefi(null);
      tumSekmeleriTazele();
    },
    onError: (error: unknown) => {
      toast.error(formatAlertGonderimHatasi(mapAttendanceAlertError(error)));
      setOnizlemeHedefi(null);
      tumSekmeleriTazele();
    },
  });

  async function handleIndir(row: AttendanceAlertDetayRow) {
    setIndirilenId(row.id);
    try {
      const url = await signAlertLetterUrl(orgId, row.id);
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch (error) {
      toast.error(mapAttendanceAlertError(error));
    } finally {
      setIndirilenId(null);
    }
  }

  if (rows.length === 0) {
    return <EmptyState title={K.bos[sekme].baslik} description={K.bos[sekme].aciklama} />;
  }

  return (
    <>
      <ul className="flex flex-col gap-3">
        {rows.map((row) => (
          <UyariSatiri
            key={row.id}
            row={row}
            indirPending={indirilenId === row.id}
            onYaziOnizlemeAc={() => setOnizlemeHedefi(row)}
            onIptalAc={() => setIptalHedefi(row)}
            onIndir={() => void handleIndir(row)}
          />
        ))}
      </ul>

      <YaziOnizlemeDialog
        orgId={orgId}
        alert={onizlemeHedefi}
        onOpenChange={(open) => {
          if (!open) setOnizlemeHedefi(null);
        }}
        onUret={() => {
          if (onizlemeHedefi) generateMutation.mutate(onizlemeHedefi.id);
        }}
        uretPending={generateMutation.isPending}
      />

      <IptalDialog
        orgId={orgId}
        alert={iptalHedefi}
        onOpenChange={(open) => {
          if (!open) setIptalHedefi(null);
        }}
      />
    </>
  );
}

interface UyariSatiriProps {
  row: AttendanceAlertDetayRow;
  indirPending: boolean;
  onYaziOnizlemeAc: () => void;
  onIptalAc: () => void;
  onIndir: () => void;
}

// `cancel_attendance_alert` RPC'sinin durum-makinesi YALNIZ 'bekliyor' →
// 'iptal' geçişine izin verir (20260816120000_g24_uyari_rpc.sql:235-240,
// "gonderildi/hata/iptal'den geçiş YOKTUR") — İptal düğmesi bu yüzden
// SADECE 'bekliyor' satırında görünür (Hatalı sekmesindeki 'hata'
// satırlarında YOK, yalnız "Yeniden dene").
function UyariSatiri({ row, indirPending, onYaziOnizlemeAc, onIptalAc, onIndir }: UyariSatiriProps) {
  const K = ATTENDANCE_ALERT_METIN.uyariEkrani;
  const adSoyad = `${row.cocukAdi} ${row.cocukSoyadi}`.trim() || '—';
  const kanalAktif = row.kanal === 'resmi_yazi';
  const yenidenDeneme = row.durum === 'hata';

  return (
    <li>
      <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to={`/children/${row.childId}`}
              className="text-body font-semibold text-natural-accent hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-natural-accent"
            >
              {adSoyad}
            </Link>
            <KanalPill kanal={row.kanal} />
            <Badge tone={ALERT_DURUM_TONE[row.durum]}>{ATTENDANCE_ALERT_METIN.durumEtiketleri[row.durum]}</Badge>
            {row.durum === 'gonderildi' && row.kanal === 'resmi_yazi' ? (
              <span className="text-caption text-natural-text-muted">{ATTENDANCE_ALERT_METIN.uretildiEldenTeslim}</span>
            ) : null}
          </div>

          <p className="text-caption text-natural-text-secondary">
            {formatKuralOzeti(row.kuralEsik, row.kuralSayimTipi)} · {row.devamsizlikGunSayisi} gün · {row.aliciAdi ?? '—'}
          </p>

          <p className="text-caption text-natural-text-muted">
            {row.durum === 'gonderildi' && row.gonderimTarihi
              ? formatGonderimZamani(row.gonderimTarihi)
              : formatUyariTarihi(row.tetiklenmeTarihi)}
          </p>

          {!kanalAktif ? <p className="text-caption text-natural-text-muted">{K.kanalYakinda.aciklama}</p> : null}
          {row.durum === 'hata' ? (
            // KÜÇÜK-1 (Oturum 3 Opus): `title={row.hataMesaji}` KALDIRILDI —
            // ham EF literali tooltip KANALIYLA bile ekrana sızmamalı; yalnız
            // eşlenmiş Türkçe metin (`mapAlertHataMesaji`) gösterilir.
            <p className="text-caption text-semantic-danger">{mapAlertHataMesaji(row.hataMesaji)}</p>
          ) : null}
          {row.durum === 'iptal' && row.iptalNotu ? (
            <p className="text-caption text-natural-text-secondary">{row.iptalNotu}</p>
          ) : null}
        </div>

        <div className="flex shrink-0 flex-wrap gap-2">
          {!kanalAktif ? (
            <Badge tone="neutral">{K.kanalYakinda.rozet}</Badge>
          ) : (
            <>
              {(row.durum === 'bekliyor' || yenidenDeneme) && row.kanal === 'resmi_yazi' ? (
                <Button size="sm" onClick={onYaziOnizlemeAc}>
                  {yenidenDeneme ? <RefreshCw size={12} aria-hidden /> : <FileText size={12} aria-hidden />}
                  {yenidenDeneme ? K.aksiyon.yenidenDene : K.aksiyon.yaziUret}
                </Button>
              ) : null}
              {row.durum === 'gonderildi' && row.kanal === 'resmi_yazi' && row.belgePath ? (
                <Button size="sm" variant="secondary" loading={indirPending} onClick={onIndir}>
                  <Download size={12} aria-hidden />
                  {K.aksiyon.yaziIndir}
                </Button>
              ) : null}
            </>
          )}
          {row.durum === 'bekliyor' ? (
            <Button size="sm" variant="ghost" onClick={onIptalAc}>
              <X size={12} aria-hidden />
              {K.aksiyon.iptal}
            </Button>
          ) : null}
        </div>
      </Card>
    </li>
  );
}
