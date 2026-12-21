import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from '../../../components/ui/dialog';
import { Input } from '../../../components/ui/input';
import { Label } from '../../../components/ui/label';
import { Button } from '../../../components/ui/button';
import { Checkbox } from '../../../components/ui/checkbox';
import { RadioGroup, RadioGroupItem } from '../../../components/ui/radio-group';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '../../../components/ui/select';
import { Skeleton } from '../../../components/ui/skeleton';
import { fetchChildrenPage } from '../../children/api';
import { guardianKeys, type LinkGuardianChildInput } from '../api';
import { GUARDIANS_METIN } from '../messages';

// features/guardians/components/cocuk-bagla-dialog.tsx — G68-C1 Görev 2
// (Sonnet-B). Veli detay panelindeki "Çocuk bağla" eylemi — okulun çocuk
// listesinde (arama + `mevcutCocukIdleri` dışlaması) bir öğrenci seçip
// ilişki + beş bayrağı belirleyerek `link_guardian_child` RPC'sine (Dalga A)
// giden girdiyi üretir. Arama YEREL 300 ms debounce (react-hook-form YOK —
// bu dialog form doğrulaması DEĞİL, bir seçim akışı; children/api.ts'in
// `fetchChildrenPage` çağrısı `enabled: open` ile yalnız dialog AÇIKKEN
// çalışır).
//
// Bayrak varsayılanları — `link_guardian_child`nın coalesce'leriyle BİREBİR
// (supabase/migrations/20260918100000_g68_veliler_rpc.sql satır ~232-275
// doğrulandı): is_primary=false, can_pickup=true, is_emergency_contact=false,
// is_legal_representative=false, receives_notifications=true.
export type CocukBaglaDegerleri = Omit<LinkGuardianChildInput, 'organizationId' | 'guardianId'>;

export interface CocukBaglaDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  orgId: string;
  mevcutCocukIdleri: string[];
  loading: boolean;
  onBagla: (values: CocukBaglaDegerleri) => void;
}

const ARAMA_GECIKME_MS = 300;

const ILISKI_SECENEKLERI = GUARDIANS_METIN.cocukBagla.iliski.secenekler;
const VARSAYILAN_ILISKI = ILISKI_SECENEKLERI[0].deger;

export function CocukBaglaDialog({ open, onOpenChange, orgId, mevcutCocukIdleri, loading, onBagla }: CocukBaglaDialogProps) {
  const { cocukBagla } = GUARDIANS_METIN;

  const [aranan, setAranan] = useState('');
  const [gecikmeliAranan, setGecikmeliAranan] = useState('');
  const [seciliCocukId, setSeciliCocukId] = useState<string | null>(null);
  const [relation, setRelation] = useState<string>(VARSAYILAN_ILISKI);
  const [isPrimary, setIsPrimary] = useState(false);
  const [canPickup, setCanPickup] = useState(true);
  const [isEmergency, setIsEmergency] = useState(false);
  const [isLegal, setIsLegal] = useState(false);
  const [receivesNotifications, setReceivesNotifications] = useState(true);

  // Arama debounce — yerel setTimeout kalıbı
  // (use-veliler.ts'teki 300 ms veli araması İLE AYNI eşik).
  useEffect(() => {
    const zamanlayici = setTimeout(() => setGecikmeliAranan(aranan.trim()), ARAMA_GECIKME_MS);
    return () => clearTimeout(zamanlayici);
  }, [aranan]);

  // Açılışta TÜM seçim/arama/bayraklar varsayılana sıfırlanır — dialog
  // KONTROLLÜ (her açılışta remount edilmiyor), önceki oturumdan kalan bir
  // seçim yeni bir "Çocuk bağla" akışına SIZMAMALI.
  useEffect(() => {
    if (open) {
      setAranan('');
      setGecikmeliAranan('');
      setSeciliCocukId(null);
      setRelation(VARSAYILAN_ILISKI);
      setIsPrimary(false);
      setCanPickup(true);
      setIsEmergency(false);
      setIsLegal(false);
      setReceivesNotifications(true);
    }
  }, [open]);

  const cocukSorgu = useQuery({
    queryKey: [...guardianKeys.all(orgId), 'cocuk-ara', gecikmeliAranan],
    queryFn: () => fetchChildrenPage(orgId, { search: gecikmeliAranan, classId: null, status: null }, null),
    enabled: open,
  });

  const satirlar = (cocukSorgu.data?.rows ?? []).filter((row) => !mevcutCocukIdleri.includes(row.id));

  function bagla(): void {
    if (!seciliCocukId) return;
    onBagla({
      childId: seciliCocukId,
      relation,
      isPrimary,
      canPickup,
      isEmergency,
      isLegal,
      receivesNotifications,
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{cocukBagla.baslik}</DialogTitle>
          {/* G68-D-1 F-2 */}
          <DialogDescription>{cocukBagla.aciklama}</DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="cocuk-bagla-arama">{cocukBagla.cocukAra}</Label>
            <Input
              id="cocuk-bagla-arama"
              value={aranan}
              onChange={(e) => setAranan(e.target.value)}
              placeholder={cocukBagla.cocukAra}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label>{cocukBagla.cocukSec}</Label>
            {cocukSorgu.isPending ? (
              <div className="flex flex-col gap-2">
                <Skeleton className="h-11 w-full" />
                <Skeleton className="h-11 w-full" />
              </div>
            ) : satirlar.length === 0 && gecikmeliAranan === '' ? (
              // G68-D-1 F-3 — arama hiç yapılmadan (debounce boş) sonuç boşsa
              // "arama sonucu bulunamadı" YANLIŞ mesaj olur; kullanıcı henüz
              // aramadı, okulda bağlanabilecek başka öğrenci kalmamış.
              <p className="text-body text-natural-text-secondary">{cocukBagla.bosAday}</p>
            ) : satirlar.length === 0 ? (
              <p className="text-body text-natural-text-secondary">{GUARDIANS_METIN.bosDurum.aramaSonucYok}</p>
            ) : (
              <RadioGroup
                aria-label={cocukBagla.cocukSec}
                value={seciliCocukId ?? undefined}
                onValueChange={setSeciliCocukId}
                className="max-h-48 gap-2 overflow-y-auto"
              >
                {satirlar.map((cocuk) => (
                  <label
                    key={cocuk.id}
                    htmlFor={`cocuk-bagla-${cocuk.id}`}
                    className="flex cursor-pointer items-center gap-2 rounded-lg border border-natural-border-subtle p-2 text-body text-natural-text"
                  >
                    <RadioGroupItem id={`cocuk-bagla-${cocuk.id}`} value={cocuk.id} />
                    <span>
                      {cocuk.firstName} {cocuk.lastName}
                      {cocuk.className ? ` · ${cocuk.className}` : ''}
                    </span>
                  </label>
                ))}
              </RadioGroup>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="cocuk-bagla-iliski">{cocukBagla.iliski.etiket}</Label>
            <Select value={relation} onValueChange={setRelation}>
              <SelectTrigger id="cocuk-bagla-iliski">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ILISKI_SECENEKLERI.map((secenek) => (
                  <SelectItem key={secenek.deger} value={secenek.deger}>
                    {secenek.etiket}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* G68-D-1 F-4 — sm ve üstünde 2 sütun grid (dialog uzunluğu
              azalır); dokunma yüzeyi (h-11) KORUNUR. */}
          <div className="grid grid-cols-1 gap-x-6 gap-y-2 sm:grid-cols-2">
            <div className="flex h-11 items-center gap-2">
              <Checkbox
                id="cocuk-bagla-birincil"
                checked={isPrimary}
                onCheckedChange={(checked) => setIsPrimary(checked === true)}
              />
              <Label htmlFor="cocuk-bagla-birincil">{cocukBagla.bayraklar.birincil}</Label>
            </div>
            <div className="flex h-11 items-center gap-2">
              <Checkbox
                id="cocuk-bagla-yasal"
                checked={isLegal}
                onCheckedChange={(checked) => setIsLegal(checked === true)}
              />
              <Label htmlFor="cocuk-bagla-yasal">{cocukBagla.bayraklar.yasalTemsilci}</Label>
            </div>
            <div className="flex h-11 items-center gap-2">
              <Checkbox
                id="cocuk-bagla-teslim"
                checked={canPickup}
                onCheckedChange={(checked) => setCanPickup(checked === true)}
              />
              <Label htmlFor="cocuk-bagla-teslim">{cocukBagla.bayraklar.teslimAlabilir}</Label>
            </div>
            <div className="flex h-11 items-center gap-2">
              <Checkbox
                id="cocuk-bagla-acil"
                checked={isEmergency}
                onCheckedChange={(checked) => setIsEmergency(checked === true)}
              />
              <Label htmlFor="cocuk-bagla-acil">{cocukBagla.bayraklar.acilKisi}</Label>
            </div>
            <div className="flex h-11 items-center gap-2">
              <Checkbox
                id="cocuk-bagla-bildirim"
                checked={receivesNotifications}
                onCheckedChange={(checked) => setReceivesNotifications(checked === true)}
              />
              <Label htmlFor="cocuk-bagla-bildirim">{cocukBagla.bayraklar.bildirim}</Label>
            </div>
          </div>
        </div>

        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="secondary">
              {GUARDIANS_METIN.duzenle.vazgec}
            </Button>
          </DialogClose>
          <Button type="button" loading={loading} disabled={seciliCocukId === null} onClick={bagla}>
            {cocukBagla.bagla}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
