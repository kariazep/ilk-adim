import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../../../components/ui/dialog';
import { Button } from '../../../components/ui/button';
import { Input } from '../../../components/ui/input';
import { Label } from '../../../components/ui/label';
import { RadioGroup, RadioGroupItem } from '../../../components/ui/radio-group';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../../components/ui/select';
import { Skeleton } from '../../../components/ui/skeleton';
import { Textarea } from '../../../components/ui/textarea';
import { toast } from '../../../components/ui/toast';
import { fetchGuardiansPage, type GuardianRow } from '../../guardians/api';
import {
  KVKK_TALEP_NOT_EN_FAZLA,
  privacyKeys,
  recordKvkkRequest,
  type KvkkRequestKonusu,
  type KvkkRequestType,
} from '../api';
import { PRIVACY_METIN, mapKvkkTalepKaydiError } from '../messages';

// features/privacy/components/kvkk-talep-kaydi-dialog.tsx — Y4-3 F6: yönetici, velinin
// ilettiği silme / düzeltme talebini kaydeder. Veli okulun veli listesinde aranarak
// seçilir (guardians/api.ts `fetchGuardiansPage`, 300 ms gecikmeli arama —
// gorusme-notu-dialog.tsx kalıbı); öğrenci seçimi YALNIZ seçilen velinin çocuklarıdır.
// Pencere her açılışta yeniden kurulur (rota yalnız açıkken render eder), bu yüzden
// durum bir önceki açılıştan sızmaz.
const M = PRIVACY_METIN.veliTalepleri.talepKaydi;
const ARAMA_GECIKME_MS = 300;
// Radix Select boş dize değer kabul etmez — "seçim yok" için nöbetçi değerler.
const VELININ_KENDISI = 'velinin-kendisi';
const KONU_YOK = 'belirtilmedi';
const TURLER: readonly KvkkRequestType[] = ['silme', 'duzeltme'];
const KONULAR: readonly KvkkRequestKonusu[] = ['iletisim', 'kimlik', 'saglik', 'diger'];

export interface KvkkTalepKaydiDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  orgId: string;
}

export function KvkkTalepKaydiDialog({ open, onOpenChange, orgId }: KvkkTalepKaydiDialogProps) {
  const queryClient = useQueryClient();

  const [aranan, setAranan] = useState('');
  const [gecikmeliAranan, setGecikmeliAranan] = useState('');
  useEffect(() => {
    const zamanlayici = setTimeout(() => setGecikmeliAranan(aranan.trim()), ARAMA_GECIKME_MS);
    return () => clearTimeout(zamanlayici);
  }, [aranan]);

  const [veli, setVeli] = useState<GuardianRow | null>(null);
  const [cocuk, setCocuk] = useState(VELININ_KENDISI);
  const [tur, setTur] = useState<KvkkRequestType | null>(null);
  const [konu, setKonu] = useState(KONU_YOK);
  const [not, setNot] = useState('');

  const veliSorgu = useQuery({
    queryKey: privacyKeys.veliAra(orgId, gecikmeliAranan),
    queryFn: () =>
      fetchGuardiansPage(orgId, { search: gecikmeliAranan, classId: null, cokCocuk: false }, null),
    enabled: open,
  });
  const veliler = veliSorgu.data?.rows ?? [];

  const kaydet = useMutation({
    mutationFn: () =>
      recordKvkkRequest({
        organizationId: orgId,
        guardianId: (veli as GuardianRow).id,
        childId: cocuk === VELININ_KENDISI ? null : cocuk,
        requestType: tur as KvkkRequestType,
        note: not.trim() === '' ? null : not.trim(),
        topic: konu === KONU_YOK ? null : (konu as KvkkRequestKonusu),
      }),
    onSuccess: () => {
      toast.success(M.basari);
      void queryClient.invalidateQueries({ queryKey: privacyKeys.kvkkTalepleri(orgId) });
      onOpenChange(false);
    },
    onError: (error: unknown) => toast.error(mapKvkkTalepKaydiError(error)),
  });

  function veliSec(id: string) {
    const secilen = veliler.find((v) => v.id === id) ?? null;
    setVeli(secilen);
    setCocuk(VELININ_KENDISI);
  }

  const kaydedilebilir = veli !== null && tur !== null && not.length <= KVKK_TALEP_NOT_EN_FAZLA;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="lg" data-testid="kvkk-talep-kaydi-dialog">
        <DialogHeader>
          <DialogTitle>{M.baslik}</DialogTitle>
          <DialogDescription>{M.aciklama}</DialogDescription>
        </DialogHeader>

        <form
          noValidate
          className="flex min-h-0 flex-1 flex-col"
          onSubmit={(e) => {
            e.preventDefault();
            if (kaydedilebilir) kaydet.mutate();
          }}
        >
          <DialogBody className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="kvkk-talep-veli-ara">{M.veliAra}</Label>
              <Input
                id="kvkk-talep-veli-ara"
                type="search"
                value={aranan}
                onChange={(e) => setAranan(e.target.value)}
                placeholder={M.veliAraYerTutucu}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label id="kvkk-talep-veli-etiket" required>
                {M.veli}
              </Label>
              {veliSorgu.isPending ? (
                <div className="flex flex-col gap-2">
                  <Skeleton className="h-11 w-full" />
                  <Skeleton className="h-11 w-full" />
                </div>
              ) : veliler.length === 0 ? (
                <p className="text-body text-natural-text-secondary">{M.veliYok}</p>
              ) : (
                <RadioGroup
                  aria-labelledby="kvkk-talep-veli-etiket"
                  value={veli?.id}
                  onValueChange={veliSec}
                  className="max-h-48 gap-2 overflow-y-auto"
                >
                  {veliler.map((v) => (
                    <label
                      key={v.id}
                      htmlFor={`kvkk-talep-veli-${v.id}`}
                      className="flex cursor-pointer items-center gap-2 rounded-lg border border-natural-border-subtle p-2 text-body text-natural-text"
                    >
                      <RadioGroupItem id={`kvkk-talep-veli-${v.id}`} value={v.id} />
                      <span>{v.fullName}</span>
                    </label>
                  ))}
                </RadioGroup>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="kvkk-talep-cocuk">{M.cocuk}</Label>
              <Select value={cocuk} onValueChange={setCocuk} disabled={veli === null}>
                <SelectTrigger id="kvkk-talep-cocuk" aria-label={M.cocuk}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={VELININ_KENDISI}>{M.cocukYok}</SelectItem>
                  {(veli?.cocuklar ?? []).map((c) => (
                    <SelectItem key={c.childId} value={c.childId}>
                      {c.ad}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-caption text-natural-text-muted">{M.cocukAciklama}</p>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label id="kvkk-talep-tur-etiket" required>
                {M.tur}
              </Label>
              <RadioGroup
                aria-labelledby="kvkk-talep-tur-etiket"
                value={tur ?? undefined}
                onValueChange={(deger) => setTur(deger as KvkkRequestType)}
                className="grid grid-cols-2 gap-2"
              >
                {TURLER.map((t) => (
                  <label
                    key={t}
                    htmlFor={`kvkk-talep-tur-${t}`}
                    className="flex h-11 cursor-pointer items-center gap-2 rounded-lg border border-natural-border-subtle px-3 text-body text-natural-text"
                  >
                    <RadioGroupItem id={`kvkk-talep-tur-${t}`} value={t} />
                    {PRIVACY_METIN.veliTalepleri.turler[t]}
                  </label>
                ))}
              </RadioGroup>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="kvkk-talep-konu">{M.konu}</Label>
              <Select value={konu} onValueChange={setKonu}>
                <SelectTrigger id="kvkk-talep-konu" aria-label={M.konu}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={KONU_YOK}>{M.konuYok}</SelectItem>
                  {KONULAR.map((k) => (
                    <SelectItem key={k} value={k}>
                      {PRIVACY_METIN.veliTalepleri.konular[k]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="kvkk-talep-not">{M.not}</Label>
              <Textarea
                id="kvkk-talep-not"
                rows={3}
                maxLength={KVKK_TALEP_NOT_EN_FAZLA}
                value={not}
                onChange={(e) => setNot(e.target.value)}
                aria-describedby="kvkk-talep-not-sayac"
              />
              <p id="kvkk-talep-not-sayac" className="text-caption text-natural-text-muted">
                {M.notSayac(not.length, KVKK_TALEP_NOT_EN_FAZLA)}
              </p>
            </div>
          </DialogBody>

          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="secondary">
                {M.vazgec}
              </Button>
            </DialogClose>
            <Button type="submit" disabled={!kaydedilebilir} loading={kaydet.isPending}>
              {M.kaydet}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
