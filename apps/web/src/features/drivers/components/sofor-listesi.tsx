import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle } from 'lucide-react';
import { DRIVER_STATUS_VALUES } from '@shared/drivers';
import { Card, CardHeader, CardTitle, CardContent } from '../../../components/ui/card';
import { Badge } from '../../../components/ui/badge';
import { Button } from '../../../components/ui/button';
import { VeriTablosu, VeriKarti } from '../../../components/ui/veri-tablosu';
import { ConfirmDialog } from '../../../components/ui/confirm-dialog';
import { toast } from '../../../components/ui/toast';
import { kampusKolonuGorunur } from '../../locations/filter';
import type { LocationRow } from '../../locations/api';
import type { ServiceRouteRow } from '../../transport/api';
import { driverKeys, setDriverStatus, soforBelgeOzeti, yasUyarisi, type DriverRow } from '../api';
import { DRIVERS_METIN, mapDriversError, DRIVER_STATUS_TONE, BELGE_DURUM_TONE } from '../messages';
import { SoforDetayDialog } from './sofor-detay-dialog';
import { AtamaDialog } from './atama-dialog';

// features/drivers/components/sofor-listesi.tsx — G21 Faz 5-A: Şoförler
// sekmesinin listesi. Elle yazılmış tablo (settings/okul/kampusler.tsx
// emsali; DataTable ÜRÜNDE KULLANILMIYOR), G93-C-2'den beri `VeriTablosu`
// ile sarılı (≥768px tablo / <768px kart). Kampüs kolonu yalnız
// kampusKolonuGorunur(...) true iken görünür (locations/filter.ts §10.7) ve
// bir KİMLİK etiketi olduğundan accent pill'dir (Badge/semantic tone ASLA —
// settings/okul/kampusler.tsx'teki DurumPill gerekçesi AYNEN). Durum + Belge durumu ise
// birer DURUM olduğundan Badge (5 tone) MEŞRUDUR (messages.ts:DRIVER_STATUS_
// TONE/BELGE_DURUM_TONE).
const DRIVER_STATUS_ETIKET: Record<string, string> = Object.fromEntries(
  DRIVER_STATUS_VALUES.map((v) => [v.slug, v.etiket]),
);

const KAMPUS_PILL_SINIF = 'inline-flex h-6 items-center rounded-lg bg-natural-accent/10 px-2 text-caption font-semibold text-natural-accent';

export interface SoforListesiProps {
  orgId: string;
  rows: DriverRow[];
  locations: LocationRow[];
  activeLocationId: string;
  onDuzenle: (row: DriverRow) => void;
  // G21 Faz 5-B eki — atama-dialog.tsx'in Rota Select'ini besler (routes/
  // transport/index.tsx'in ZATEN çektiği routesQuery'den, YENİ sorgu YOK).
  routes: ServiceRouteRow[];
}

export function SoforListesi({ orgId, rows, locations, activeLocationId, onDuzenle, routes }: SoforListesiProps) {
  const queryClient = useQueryClient();
  const [statusTarget, setStatusTarget] = useState<DriverRow | null>(null);
  // G21 Faz 5-B eki — Detay/Ata butonlarının açtığı diyalogların hedefi.
  const [detayTarget, setDetayTarget] = useState<DriverRow | null>(null);
  const [atamaTarget, setAtamaTarget] = useState<DriverRow | null>(null);
  const kampusGorunur = kampusKolonuGorunur(locations, activeLocationId);

  const statusMutation = useMutation({
    mutationFn: ({ driver, nextStatus }: { driver: DriverRow; nextStatus: 'active' | 'inactive' }) =>
      setDriverStatus(orgId, driver.id, nextStatus),
    onSuccess: () => {
      toast.success(DRIVERS_METIN.durumDegistir.basarili);
      void queryClient.invalidateQueries({ queryKey: driverKeys.list(orgId) });
      setStatusTarget(null);
    },
    onError: (error) => {
      toast.error(mapDriversError(error));
      setStatusTarget(null);
    },
  });

  function kampusAdi(row: DriverRow): string {
    return locations.find((l) => l.id === row.locationId)?.name ?? DRIVERS_METIN.liste.bosHucre;
  }

  return (
    <Card data-testid="sofor-listesi-karti">
      <CardHeader>
        <CardTitle>
          {DRIVERS_METIN.liste.baslik} ({rows.length})
        </CardTitle>
      </CardHeader>
      <CardContent>
        {/* G93-C-2 — tablo (≥768px) / kart listesi (<768px), `VeriTablosu`.
            Bu bileşen zaten dış bir Card+CardHeader+CardContent içinde
            (üstte); `VeriTablosu`'nun tablo modundaki KENDİ `Card` sarmalı
            (iç içe kart — plan §Mimari BİLİNÇLİ kabul) burada eskisi gibi
            yalnız yatay kaydırma sağlayan düz `overflow-x-auto` div'in
            YERİNİ alır. Sütunlar/satır eylemleri/`data-testid` DEĞİŞMEDİ. */}
        <VeriTablosu
          etiket={DRIVERS_METIN.liste.baslik}
          kolonlar={[
            DRIVERS_METIN.liste.kolonlar.ad,
            DRIVERS_METIN.liste.kolonlar.telefon,
            DRIVERS_METIN.liste.kolonlar.rotalar,
            DRIVERS_METIN.liste.kolonlar.tc,
            DRIVERS_METIN.liste.kolonlar.belgeler,
            DRIVERS_METIN.liste.kolonlar.durum,
            ...(kampusGorunur ? [DRIVERS_METIN.liste.kolonlar.kampus] : []),
            DRIVERS_METIN.liste.kolonlar.islemler,
          ]}
          kartlar={rows.map((row) => {
            const belgeDurum = soforBelgeOzeti(row);
            const yasBilgisi = yasUyarisi(row.birthDate);
            const aktifMi = row.status === 'active';
            const satirYukleniyor = statusMutation.isPending && statusMutation.variables?.driver.id === row.id;
            return (
              <VeriKarti
                key={row.id}
                baslik={
                  <span className="flex items-center gap-1.5">
                    {row.name}
                    {yasBilgisi ? (
                      <span title={DRIVERS_METIN.yas[yasBilgisi]} aria-label={DRIVERS_METIN.yas[yasBilgisi]}>
                        <AlertTriangle size={13} aria-hidden className="text-semantic-warning" />
                      </span>
                    ) : null}
                  </span>
                }
                ariaLabel={row.name}
                rozet={<Badge tone={DRIVER_STATUS_TONE[row.status]}>{DRIVER_STATUS_ETIKET[row.status] ?? row.status}</Badge>}
                alanlar={[
                  { etiket: DRIVERS_METIN.liste.kolonlar.telefon, deger: row.phone || DRIVERS_METIN.liste.bosHucre },
                  {
                    etiket: DRIVERS_METIN.liste.kolonlar.rotalar,
                    deger: row.routeNames.length > 0 ? row.routeNames.join(', ') : DRIVERS_METIN.liste.bosHucre,
                  },
                  { etiket: DRIVERS_METIN.liste.kolonlar.tc, deger: row.nationalIdMasked ?? DRIVERS_METIN.liste.bosHucre },
                  {
                    etiket: DRIVERS_METIN.liste.kolonlar.belgeler,
                    deger: <Badge tone={BELGE_DURUM_TONE[belgeDurum]}>{DRIVERS_METIN.belgeDurumu[belgeDurum]}</Badge>,
                  },
                  ...(kampusGorunur
                    ? [
                        {
                          etiket: DRIVERS_METIN.liste.kolonlar.kampus,
                          deger: <span className={KAMPUS_PILL_SINIF}>{kampusAdi(row)}</span>,
                        },
                      ]
                    : []),
                ]}
                islemler={
                  <>
                    <Button variant="ghost" size="md" onClick={() => setDetayTarget(row)}>
                      {DRIVERS_METIN.liste.detay}
                    </Button>
                    <Button variant="ghost" size="md" onClick={() => setAtamaTarget(row)}>
                      {DRIVERS_METIN.atama.ata}
                    </Button>
                    <Button variant="ghost" size="md" onClick={() => onDuzenle(row)}>
                      {DRIVERS_METIN.liste.duzenle}
                    </Button>
                    <Button variant="ghost" size="md" loading={satirYukleniyor} onClick={() => setStatusTarget(row)}>
                      {aktifMi ? DRIVERS_METIN.durumDegistir.pasifeAl : DRIVERS_METIN.durumDegistir.aktifYap}
                    </Button>
                  </>
                }
              />
            );
          })}
        >
          {rows.map((row) => {
            const belgeDurum = soforBelgeOzeti(row);
            // G21 Devir kapanışı C — yaş UYARISI (ENGEL DEĞİL): mevzuat
            // 26-66 aralığı; 2026 düzenlemesi 69'a kadar esneme tanır,
            // karar okulda — satır hiçbir şekilde devre dışı bırakılmaz.
            const yasBilgisi = yasUyarisi(row.birthDate);
            const aktifMi = row.status === 'active';
            const satirYukleniyor =
              statusMutation.isPending && statusMutation.variables?.driver.id === row.id;
            return (
              <tr key={row.id} className="border-b border-natural-border-subtle last:border-b-0">
                <td className="px-4 py-3 text-body font-semibold text-natural-text">
                  <span className="flex items-center gap-1.5">
                    {row.name}
                    {yasBilgisi ? (
                      <span title={DRIVERS_METIN.yas[yasBilgisi]} aria-label={DRIVERS_METIN.yas[yasBilgisi]}>
                        <AlertTriangle size={13} aria-hidden className="text-semantic-warning" />
                      </span>
                    ) : null}
                  </span>
                </td>
                <td className="px-4 py-3 text-body text-natural-text">
                  {row.phone || DRIVERS_METIN.liste.bosHucre}
                </td>
                <td className="px-4 py-3 text-body text-natural-text">
                  {row.routeNames.length > 0 ? row.routeNames.join(', ') : DRIVERS_METIN.liste.bosHucre}
                </td>
                <td className="px-4 py-3 text-body text-natural-text">
                  {row.nationalIdMasked ?? DRIVERS_METIN.liste.bosHucre}
                </td>
                <td className="px-4 py-3">
                  <Badge tone={BELGE_DURUM_TONE[belgeDurum]}>{DRIVERS_METIN.belgeDurumu[belgeDurum]}</Badge>
                </td>
                <td className="px-4 py-3">
                  <Badge tone={DRIVER_STATUS_TONE[row.status]}>{DRIVER_STATUS_ETIKET[row.status] ?? row.status}</Badge>
                </td>
                {kampusGorunur ? (
                  <td className="px-4 py-3">
                    <span className={KAMPUS_PILL_SINIF}>{kampusAdi(row)}</span>
                  </td>
                ) : null}
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <Button variant="ghost" size="md" onClick={() => setDetayTarget(row)}>
                      {DRIVERS_METIN.liste.detay}
                    </Button>
                    <Button variant="ghost" size="md" onClick={() => setAtamaTarget(row)}>
                      {DRIVERS_METIN.atama.ata}
                    </Button>
                    <Button variant="ghost" size="md" onClick={() => onDuzenle(row)}>
                      {DRIVERS_METIN.liste.duzenle}
                    </Button>
                    <Button
                      variant="ghost"
                      size="md"
                      loading={satirYukleniyor}
                      onClick={() => setStatusTarget(row)}
                    >
                      {aktifMi ? DRIVERS_METIN.durumDegistir.pasifeAl : DRIVERS_METIN.durumDegistir.aktifYap}
                    </Button>
                  </div>
                </td>
              </tr>
            );
          })}
        </VeriTablosu>
      </CardContent>

      <ConfirmDialog
        open={statusTarget !== null}
        onOpenChange={(open) => {
          if (!open) setStatusTarget(null);
        }}
        title={DRIVERS_METIN.durumDegistir.onayBaslik}
        description={statusTarget ? DRIVERS_METIN.durumDegistir.onayAciklama(statusTarget.name) : ''}
        confirmLabel={
          statusTarget?.status === 'active'
            ? DRIVERS_METIN.durumDegistir.pasifeAl
            : DRIVERS_METIN.durumDegistir.aktifYap
        }
        tone={statusTarget?.status === 'active' ? 'danger' : 'default'}
        loading={statusMutation.isPending}
        onConfirm={() => {
          if (statusTarget) {
            statusMutation.mutate({
              driver: statusTarget,
              nextStatus: statusTarget.status === 'active' ? 'inactive' : 'active',
            });
          }
        }}
      />

      {detayTarget ? (
        <SoforDetayDialog
          key={detayTarget.id}
          open={detayTarget !== null}
          onOpenChange={(open) => {
            if (!open) setDetayTarget(null);
          }}
          orgId={orgId}
          driver={detayTarget}
        />
      ) : null}

      {atamaTarget ? (
        <AtamaDialog
          key={atamaTarget.id}
          open={atamaTarget !== null}
          onOpenChange={(open) => {
            if (!open) setAtamaTarget(null);
          }}
          orgId={orgId}
          driver={atamaTarget}
          routes={routes}
        />
      ) : null}
    </Card>
  );
}
