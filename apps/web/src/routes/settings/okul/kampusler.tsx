import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { SettingsShell } from '../../../features/settings/components/settings-shell';
import { Button } from '../../../components/ui/button';
import { VeriTablosu, VeriKarti } from '../../../components/ui/veri-tablosu';
import { EmptyState } from '../../../components/ui/empty-state';
import { Skeleton } from '../../../components/ui/skeleton';
import { ConfirmDialog } from '../../../components/ui/confirm-dialog';
import { toast } from '../../../components/ui/toast';
import { KampusFormDialog } from '../../../features/locations/components/kampus-form-dialog';
import { locationKeys, fetchLocations, setLocationActive, type LocationRow } from '../../../features/locations/api';
import { LOCATIONS_METIN, mapLocationError } from '../../../features/locations/messages';
import { useOrganization } from '../../../hooks/use-organization';
import { cn } from '../../../lib/cn';

// routes/settings/okul/kampusler.tsx (eski /settings/locations, G55 Dalga 1
// taşıması) — G20 Faz 4B: Ayarlar > Kampüsler (6. sekme,
// Okul Bilgileri'nden SONRA). Üç durum (§10.3): yükleniyor (iskelet) / hata (+ Tekrar dene) / içerik. DataTable üründe
// KULLANILMIYOR — elle yazılmış tablo (G93-C-2'den beri `VeriTablosu` ile
// sarılı, ≥768px'te tablo/<768px'te kart), kalıp routes/children/index.tsx'in
// `VeriTablosu` + `ChildTableRow` listesi.
//
// Tek kampüslü okulda liste bölümü EmptyState'e döner ("Tek kampüsünüz var"
// + "Kampüs ekle" eylemi).
//
// "Durum" kolonu accent pill (Aktif/Pasif) — kampüs bir KİMLİK etiketi
// olduğundan (§9.4), Badge (semantic tone) KULLANILMAZ (kart açık gereği).
const DURUM_PILL_SINIFLARI = {
  aktif: 'bg-natural-accent/10 text-natural-accent',
  pasif: 'bg-accent-amber-bg text-accent-amber',
} as const;

function DurumPill({ aktif }: { aktif: boolean }) {
  return (
    <span
      className={cn(
        'inline-flex h-6 items-center rounded-lg px-2 text-caption font-semibold',
        aktif ? DURUM_PILL_SINIFLARI.aktif : DURUM_PILL_SINIFLARI.pasif,
      )}
    >
      {aktif ? LOCATIONS_METIN.liste.durum.aktif : LOCATIONS_METIN.liste.durum.pasif}
    </span>
  );
}

function ilIlce(location: LocationRow): string {
  const parcalar = [location.city, location.district].filter(Boolean);
  return parcalar.length > 0 ? parcalar.join(' / ') : '—';
}

export default function LocationsSettingsPage() {
  const { organization } = useOrganization();
  const queryClient = useQueryClient();

  const orgId = organization?.organizationId;

  const query = useQuery({
    queryKey: locationKeys.list(orgId ?? 'yok'),
    queryFn: () => fetchLocations(orgId as string),
    enabled: Boolean(orgId),
  });

  const [formTarget, setFormTarget] = useState<'yeni' | LocationRow | null>(null);
  const [statusTarget, setStatusTarget] = useState<LocationRow | null>(null);

  const statusMutation = useMutation({
    mutationFn: (location: LocationRow) => setLocationActive(orgId as string, location.id, !location.isActive),
    onSuccess: (_data, location) => {
      // `location.isActive` MUTASYONDAN ÖNCEKİ durumu taşır (onSuccess'in
      // ikinci argümanı — orijinal mutate() girdisi) — true ise pasife
      // alındı, false ise aktifleştirildi.
      toast.success(location.isActive ? LOCATIONS_METIN.pasifeAl.basarili : LOCATIONS_METIN.aktifEt.basarili);
      if (orgId) void queryClient.invalidateQueries({ queryKey: locationKeys.list(orgId) });
      setStatusTarget(null);
    },
    onError: (error) => {
      toast.error(mapLocationError(error));
      setStatusTarget(null);
    },
  });

  if (query.isPending) {
    return (
      <SettingsShell>
        <div className="flex flex-col gap-3">
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-11 w-full" />
        </div>
      </SettingsShell>
    );
  }

  if (query.isError) {
    return (
      <SettingsShell>
        <EmptyState
          title={LOCATIONS_METIN.hata.baslik}
          description={LOCATIONS_METIN.hata.aciklama}
          action={<Button onClick={() => void query.refetch()}>{LOCATIONS_METIN.hata.tekrarDene}</Button>}
        />
      </SettingsShell>
    );
  }

  const locations = query.data;
  const aktifSayisi = locations.filter((l) => l.isActive).length;
  const tekKampusMu = locations.length <= 1;

  return (
    <SettingsShell>
      <div id="ayar-kampus-liste" className="flex scroll-mt-24 flex-col gap-1">
        <h2 className="text-subtitle font-semibold text-natural-text">{LOCATIONS_METIN.liste.baslik}</h2>
        <p className="text-caption text-natural-text-muted">{LOCATIONS_METIN.liste.aciklama}</p>
      </div>

      {tekKampusMu ? (
        <EmptyState
          title={LOCATIONS_METIN.liste.bos.baslik}
          description={LOCATIONS_METIN.liste.bos.aciklama}
          action={<Button onClick={() => setFormTarget('yeni')}>{LOCATIONS_METIN.liste.bos.eylem}</Button>}
        />
      ) : (
        <>
          <div className="flex justify-end">
            <Button onClick={() => setFormTarget('yeni')}>{LOCATIONS_METIN.liste.yeniKampus}</Button>
          </div>
          {/* G93-C-2 — tablo (≥768px) / kart listesi (<768px), `VeriTablosu`.
              Sütunlar/satır eylemleri/`DurumPill`/son-aktif-kampüs disabled
              kuralı DOM'u DEĞİŞMEDİ; kart yolu aşağıda `kartlar`. */}
          <VeriTablosu
            etiket={LOCATIONS_METIN.liste.baslik}
            kolonlar={[
              LOCATIONS_METIN.liste.kolonlar.ad,
              LOCATIONS_METIN.liste.kolonlar.kod,
              LOCATIONS_METIN.liste.kolonlar.ilIlce,
              LOCATIONS_METIN.liste.kolonlar.kapasite,
              LOCATIONS_METIN.liste.kolonlar.durum,
              LOCATIONS_METIN.liste.kolonlar.islemler,
            ]}
            kartlar={locations.map((location) => {
              const sonAktifMi = location.isActive && aktifSayisi === 1;
              return (
                <VeriKarti
                  key={location.id}
                  baslik={location.name}
                  rozet={<DurumPill aktif={location.isActive} />}
                  alanlar={[
                    { etiket: LOCATIONS_METIN.liste.kolonlar.kod, deger: location.code || '—' },
                    { etiket: LOCATIONS_METIN.liste.kolonlar.ilIlce, deger: ilIlce(location) },
                    {
                      etiket: LOCATIONS_METIN.liste.kolonlar.kapasite,
                      deger: <span className="tabular-nums">{location.capacity ?? '—'}</span>,
                    },
                  ]}
                  islemler={
                    <div className="flex flex-col items-end gap-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Button variant="ghost" size="md" onClick={() => setFormTarget(location)}>
                          {LOCATIONS_METIN.liste.duzenle}
                        </Button>
                        <Button
                          variant="ghost"
                          size="md"
                          disabled={sonAktifMi}
                          title={sonAktifMi ? LOCATIONS_METIN.pasifeAl.sonAktifYardim : undefined}
                          onClick={() => setStatusTarget(location)}
                        >
                          {location.isActive ? LOCATIONS_METIN.pasifeAl.onayla : LOCATIONS_METIN.aktifEt.buton}
                        </Button>
                      </div>
                      {sonAktifMi ? (
                        <p className="text-caption text-natural-text-muted">
                          {LOCATIONS_METIN.pasifeAl.sonAktifYardim}
                        </p>
                      ) : null}
                    </div>
                  }
                />
              );
            })}
          >
            {locations.map((location) => {
              const sonAktifMi = location.isActive && aktifSayisi === 1;
              return (
                <tr key={location.id} className="border-b border-natural-border-subtle last:border-b-0">
                  <td className="px-4 py-3 text-body font-semibold text-natural-text">{location.name}</td>
                  <td className="px-4 py-3 text-body text-natural-text">{location.code || '—'}</td>
                  <td className="px-4 py-3 text-body text-natural-text">{ilIlce(location)}</td>
                  <td className="px-4 py-3 text-body text-natural-text">{location.capacity ?? '—'}</td>
                  <td className="px-4 py-3">
                    <DurumPill aktif={location.isActive} />
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-col gap-1">
                      <div className="flex items-center gap-2">
                        <Button variant="ghost" size="md" onClick={() => setFormTarget(location)}>
                          {LOCATIONS_METIN.liste.duzenle}
                        </Button>
                        <Button
                          variant="ghost"
                          size="md"
                          disabled={sonAktifMi}
                          title={sonAktifMi ? LOCATIONS_METIN.pasifeAl.sonAktifYardim : undefined}
                          onClick={() => setStatusTarget(location)}
                        >
                          {location.isActive ? LOCATIONS_METIN.pasifeAl.onayla : LOCATIONS_METIN.aktifEt.buton}
                        </Button>
                      </div>
                      {sonAktifMi ? (
                        <p className="text-caption text-natural-text-muted">
                          {LOCATIONS_METIN.pasifeAl.sonAktifYardim}
                        </p>
                      ) : null}
                    </div>
                  </td>
                </tr>
              );
            })}
          </VeriTablosu>
        </>
      )}

      {orgId ? (
        <KampusFormDialog
          // Liste sayfası TEK dialog örneğini farklı satırlar (Düzenle) VE
          // "Kampüs Ekle" arasında yeniden kullanır — class-form-dialog.tsx'in
          // mevcut kullanımlarının (routes/classes/index.tsx: yalnız oluşturma;
          // detail.tsx: TEK sabit kayıt) KARŞILAMADIĞI bir senaryo. `key`
          // hedef değişince (satır A → satır B, ya da oluşturma ↔ düzenleme)
          // bileşeni YENİDEN MOUNT eder — RHF `defaultValues`'ın yalnız İLK
          // mount'ta okunması (React Hook Form kalıbı) bu şekilde her hedef
          // için TAZE başlar.
          key={formTarget === null ? 'kapali' : formTarget === 'yeni' ? 'yeni' : formTarget.id}
          open={formTarget !== null}
          onOpenChange={(open) => {
            if (!open) setFormTarget(null);
          }}
          orgId={orgId}
          locationId={formTarget && formTarget !== 'yeni' ? formTarget.id : undefined}
          defaultValues={
            formTarget && formTarget !== 'yeni'
              ? {
                  name: formTarget.name,
                  code: formTarget.code ?? '',
                  city: formTarget.city ?? '',
                  district: formTarget.district ?? '',
                  address: formTarget.address ?? '',
                  phone: formTarget.phone ?? '',
                  email: formTarget.email ?? '',
                  capacity: formTarget.capacity ?? undefined,
                }
              : undefined
          }
        />
      ) : null}

      <ConfirmDialog
        open={statusTarget !== null}
        onOpenChange={(open) => {
          if (!open) setStatusTarget(null);
        }}
        title={statusTarget?.isActive ? LOCATIONS_METIN.pasifeAl.baslik : LOCATIONS_METIN.aktifEt.baslik}
        description={statusTarget?.isActive ? LOCATIONS_METIN.pasifeAl.aciklama : LOCATIONS_METIN.aktifEt.aciklama}
        confirmLabel={statusTarget?.isActive ? LOCATIONS_METIN.pasifeAl.onayla : LOCATIONS_METIN.aktifEt.buton}
        tone={statusTarget?.isActive ? 'danger' : 'default'}
        loading={statusMutation.isPending}
        onConfirm={() => {
          if (statusTarget) statusMutation.mutate(statusTarget);
        }}
      />
    </SettingsShell>
  );
}
