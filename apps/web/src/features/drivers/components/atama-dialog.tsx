import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle } from 'lucide-react';
import { DRIVER_DOC_TYPES } from '@shared/drivers';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '../../../components/ui/dialog';
import { Label } from '../../../components/ui/label';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '../../../components/ui/select';
import { Button } from '../../../components/ui/button';
import { Skeleton } from '../../../components/ui/skeleton';
import { toast } from '../../../components/ui/toast';
import {
  driverKeys,
  assignRouteDriver,
  unassignRouteDriver,
  belgeDurumu,
  biryilSonrasi,
  yasUyarisi,
  fetchDriverAssignments,
  type DriverRow,
} from '../api';
import { transportKeys, type ServiceRouteRow } from '../../transport/api';
import { DRIVERS_METIN, mapDriversError } from '../messages';

// features/drivers/components/atama-dialog.tsx — G21 Faz 5-B Adım 2:
// "Şoförü Rotaya Ata" diyaloğu. Kalıp: features/locations/components/
// nakil-dialog.tsx NakilDialog (kontrollü Dialog + kendi useState seçimi +
// mutation + kapanışta sıfırlama).
//
// Açık atama listesi (kaldırma için) — `unassign_route_driver(p_org,
// p_assignment)` bir ATAMA SATIRI id'si ister (rota/şoför id'si DEĞİL);
// DriverRow.routeNames yalnız İSİM taşır. G21 Faz 5-B düzeltme turu (Opus
// KARAR 2) — bu sorgu artık features/drivers/api.ts:fetchDriverAssignments'ta
// TEK KAYNAK (önceki tur burada doğrudan `supabase` ile kurmuştu, api.ts'in
// o fazdaki dar kapsamı yüzünden — artık gerek kalmadı; rota adı da JOIN'le
// doğrudan gelir, `routes` prop'unda ayrıca ARANMAZ).
//
// G21 Devir kapanışı A — `fetchDriverAssignments` artık TÜM atama geçmişini
// (açık + kapanmış) döner (RLS zaten owner/admin'e ikisini de veriyordu; bu
// diyaloğun kaldırma listesi İSTEMCİDE `unassignedAt === null` ile süzülür.
// ⚠ Bu süzgeç UNUTULURSA kapanmış (zaten `unassigned_at` dolu) bir atama
// için de "Kaldır" butonu görünür — tıklanırsa `unassign_route_driver`
// "Zaten kapalı bir satır tekrar kapatılamaz" kontrolüne takılıp
// `gecersiz_durum` döner (RPC'nin kendi savunması, ama İSTEMCİ bu butonu
// hiç GÖSTERMEMELİ — kapanmış bir satır için "kaldırılabilir" bir eylem
// sunmak yanıltıcıdır). Şoför detayının TAM geçmiş görünümü (açık+kapalı,
// soluk satır) `sofor-detay-dialog.tsx`ın işidir — BU diyalog yalnız
// AÇIK/kaldırılabilir olanları listeler.
export interface AtamaDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  orgId: string;
  driver: DriverRow;
  routes: ServiceRouteRow[];
}

// G21 Devir kapanışı C — süresi dolmuş belgelerin adlarını toplar; artık BEŞ
// türü kapsar (ehliyet/SRC/psikoteknik DOĞRUDAN geçerlilik tarihleriyle,
// sağlık raporu/adli sicil VERİLİŞ tarihinden `biryilSonrasi()`yle türetilmiş
// geçerlilikle — ham veriliş tarihi ASLA doğrudan `belgeDurumu`ya verilmez,
// api.ts:soforBelgeOzeti yorumundaki AYNI tuzak burada da geçerli). Amber
// banner metni için (DRIVERS_METIN.atama.belgeUyarisi). @shared/drivers'ın
// DRIVER_DOC_TYPES etiketleri kullanılır (belge türü etiketleri TEK KAYNAK,
// burada bir Türkçe kopya AÇILMAZ).
function suresiDolmusBelgeAdlari(driver: DriverRow): string[] {
  const adlar: string[] = [];
  if (belgeDurumu(driver.licenseExpiresAt) === 'suresi_dolmus') {
    adlar.push(DRIVER_DOC_TYPES.find((d) => d.slug === 'ehliyet')?.etiket ?? 'Ehliyet');
  }
  if (belgeDurumu(driver.srcExpiresAt) === 'suresi_dolmus') {
    adlar.push(DRIVER_DOC_TYPES.find((d) => d.slug === 'src-belgesi')?.etiket ?? 'SRC Belgesi');
  }
  if (belgeDurumu(driver.psychoExpiresAt) === 'suresi_dolmus') {
    adlar.push(DRIVER_DOC_TYPES.find((d) => d.slug === 'psikoteknik')?.etiket ?? 'Psikoteknik Raporu');
  }
  if (driver.healthReportDate && belgeDurumu(biryilSonrasi(driver.healthReportDate)) === 'suresi_dolmus') {
    adlar.push(DRIVER_DOC_TYPES.find((d) => d.slug === 'saglik-raporu')?.etiket ?? 'Sağlık Raporu');
  }
  if (driver.criminalRecordDate && belgeDurumu(biryilSonrasi(driver.criminalRecordDate)) === 'suresi_dolmus') {
    adlar.push(DRIVER_DOC_TYPES.find((d) => d.slug === 'adli-sicil')?.etiket ?? 'Adli Sicil Kaydı');
  }
  return adlar;
}

export function AtamaDialog({ open, onOpenChange, orgId, driver, routes }: AtamaDialogProps) {
  const queryClient = useQueryClient();
  const [routeId, setRouteId] = useState<string | undefined>(undefined);
  const [role, setRole] = useState<'asil' | 'yedek'>('asil');

  const openAssignmentsQuery = useQuery({
    queryKey: driverKeys.atamalar(orgId, driver.id),
    queryFn: () => fetchDriverAssignments(orgId, driver.id),
    enabled: open,
  });

  function invalidateSonrasi() {
    void queryClient.invalidateQueries({ queryKey: driverKeys.list(orgId) });
    void queryClient.invalidateQueries({ queryKey: transportKeys.list(orgId) });
    void queryClient.invalidateQueries({ queryKey: driverKeys.atamalar(orgId, driver.id) });
  }

  const assignMutation = useMutation({
    mutationFn: () => assignRouteDriver(orgId, routeId as string, driver.id, role),
    onSuccess: () => {
      toast.success(DRIVERS_METIN.atama.basariliAta);
      invalidateSonrasi();
      setRouteId(undefined);
      setRole('asil');
      onOpenChange(false);
    },
    onError: (error: unknown) => toast.error(mapDriversError(error)),
  });

  const unassignMutation = useMutation({
    mutationFn: (assignmentId: string) => unassignRouteDriver(orgId, assignmentId),
    onSuccess: () => {
      toast.success(DRIVERS_METIN.atama.basariliKaldir);
      invalidateSonrasi();
    },
    onError: (error: unknown) => toast.error(mapDriversError(error)),
  });

  const aktifRotalar = routes.filter((route) => route.active);
  const pasifSofor = driver.status !== 'active';
  const belgeler = suresiDolmusBelgeAdlari(driver);
  // G21 Devir kapanışı C — yaş UYARISI (ENGEL DEĞİL): atamayı engelleyen
  // TEK kapı `pasifSofor` (status='active' şartı, RPC'nin KENDİ guard'ı) —
  // yaş burada yalnız İKİNCİ bir amber bilgi satırıdır.
  const yasBilgisi = yasUyarisi(driver.birthDate);
  // G21 Devir kapanışı A — İSTEMCİ süzgeci: yalnız açık (unassignedAt===null)
  // atamalar "Kaldır" eylemine sahip olabilir (yukarıdaki başlık yorumu).
  const kaldirilabilirAtamalar = (openAssignmentsQuery.data ?? []).filter(
    (assignment) => assignment.unassignedAt === null,
  );

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          setRouteId(undefined);
          setRole('asil');
        }
        onOpenChange(next);
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{DRIVERS_METIN.atama.baslikDialog}</DialogTitle>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label>{DRIVERS_METIN.atama.acikAtamalar}</Label>
            {openAssignmentsQuery.isPending ? (
              <Skeleton className="h-11 w-full" />
            ) : kaldirilabilirAtamalar.length > 0 ? (
              <ul className="flex flex-col gap-1">
                {kaldirilabilirAtamalar.map((assignment) => (
                  <li key={assignment.id} className="flex items-center justify-between gap-2 text-body text-natural-text">
                    <span className="truncate">
                      {assignment.routeName || DRIVERS_METIN.liste.bosHucre} (
                      {assignment.role === 'asil' ? DRIVERS_METIN.atama.asil : DRIVERS_METIN.atama.yedek})
                    </span>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      loading={unassignMutation.isPending && unassignMutation.variables === assignment.id}
                      onClick={() => unassignMutation.mutate(assignment.id)}
                    >
                      {DRIVERS_METIN.atama.kaldir}
                    </Button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-caption text-natural-text-muted">{DRIVERS_METIN.atama.acikAtamaYok}</p>
            )}
          </div>

          {belgeler.length > 0 ? (
            <p
              data-testid="atama-belge-uyarisi"
              className="flex items-center gap-1.5 rounded-xl border border-semantic-warning/30 bg-semantic-warning-bg px-3 py-2 text-caption font-semibold text-semantic-warning"
            >
              <AlertTriangle size={13} aria-hidden /> {DRIVERS_METIN.atama.belgeUyarisi(belgeler.join(', '))}
            </p>
          ) : null}

          {yasBilgisi ? (
            <p
              data-testid="atama-yas-uyarisi"
              className="flex items-center gap-1.5 rounded-xl border border-semantic-warning/30 bg-semantic-warning-bg px-3 py-2 text-caption font-semibold text-semantic-warning"
            >
              <AlertTriangle size={13} aria-hidden /> {DRIVERS_METIN.yas[yasBilgisi]}
            </p>
          ) : null}

          {pasifSofor ? (
            <p className="text-caption text-semantic-warning">{DRIVERS_METIN.atama.pasifUyari}</p>
          ) : null}

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="atama-rota-secici">{DRIVERS_METIN.atama.rotaSec}</Label>
            <Select value={routeId} onValueChange={setRouteId}>
              <SelectTrigger id="atama-rota-secici" aria-label={DRIVERS_METIN.atama.rotaSec}>
                <SelectValue placeholder={DRIVERS_METIN.atama.rotaYerTutucu} />
              </SelectTrigger>
              <SelectContent>
                {aktifRotalar.map((route) => (
                  <SelectItem key={route.id} value={route.id}>
                    {route.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="atama-rol-secici">{DRIVERS_METIN.atama.rolSec}</Label>
            <Select value={role} onValueChange={(value) => setRole(value as 'asil' | 'yedek')}>
              <SelectTrigger id="atama-rol-secici" aria-label={DRIVERS_METIN.atama.rolSec}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="asil">{DRIVERS_METIN.atama.asil}</SelectItem>
                <SelectItem value="yedek">{DRIVERS_METIN.atama.yedek}</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <DialogFooter>
          <Button
            type="button"
            disabled={!routeId || pasifSofor}
            loading={assignMutation.isPending}
            onClick={() => assignMutation.mutate()}
          >
            {DRIVERS_METIN.atama.ata}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
