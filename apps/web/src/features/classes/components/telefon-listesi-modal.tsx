import { useEffect, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Button } from '../../../components/ui/button';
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
import { EmptyState } from '../../../components/ui/empty-state';
import { Skeleton } from '../../../components/ui/skeleton';
import { toast } from '../../../components/ui/toast';
import { YazdirmaTablosu } from '../../../components/ui/yazdirma-tablosu';
import type { ExcelKolon } from '../../../lib/excel';
import { belgeAdiylaYazdir } from '../../../lib/print';
import { logOrganizationExport } from '../../data-export/api';
import { veliHataMetni } from '../../guardians/disa-aktarim';
import { classKeys, fetchSinifTelefonListesi, type SinifTelefonSatiri } from '../api';
import { CLASSES_METIN } from '../messages';

// features/classes/components/telefon-listesi-modal.tsx — Y4-5b F5: sınıf telefon listesi.
// Önizleme Dialog'da; yazdırma kopyası Dialog'un KARDEŞİ ve yalnız pencere açıkken, "Yazdır / PDF"
// anında DOM'da (F8 / print-alanlari bekçisi: koşulsuz yazdırma alanı YASAK; sayfadaki öbür
// çıktılara — ör. "Dışa aktar" PDF raporu — karışmaz). Telefon maskelenmez (arama listesi), bu
// yüzden Veliler dışa aktarmasının kuralı aynen uygulanır (guardians/disa-aktarim.ts): yazdırmadan
// ÖNCE dışa aktarma kaydı (paket `veliler`); kayıt reddedilirse yazdırma BAŞLAMAZ ve aynı hata
// metni gösterilir.
const M = CLASSES_METIN.telefonListesi;

const KOLONLAR: ExcelKolon<SinifTelefonSatiri>[] = [
  { baslik: M.kolonlar.ogrenci, deger: (s) => s.ogrenci, tip: 'metin' },
  { baslik: M.kolonlar.veliAdi, deger: (s) => s.veliAdi, tip: 'metin' },
  { baslik: M.kolonlar.telefon, deger: (s) => s.telefon, tip: 'metin' },
];

export interface TelefonListesiModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  orgId: string;
  classId: string;
  sinifAdi: string;
  okulAdi: string;
  logoUrl: string | null;
  kampusEtiketi?: string;
}

export function TelefonListesiModal({
  open,
  onOpenChange,
  orgId,
  classId,
  sinifAdi,
  okulAdi,
  logoUrl,
  kampusEtiketi,
}: TelefonListesiModalProps) {
  const [yazdiriliyor, setYazdiriliyor] = useState(false);

  const query = useQuery({
    queryKey: classKeys.telefonListesi(orgId, classId),
    queryFn: () => fetchSinifTelefonListesi(orgId, classId),
    enabled: open,
  });
  const satirlar = query.data ?? [];

  // Kayıt yazılmadan yazdırma alanı DOM'a girmez (fail-closed).
  const kayit = useMutation({
    mutationFn: () =>
      logOrganizationExport({
        organizationId: orgId,
        paketler: ['veliler'],
        hassas: { tckn: false, saglik: false },
      }),
    onSuccess: () => setYazdiriliyor(true),
    onError: (hata) => toast.error(veliHataMetni(hata)),
  });

  useEffect(() => {
    if (!yazdiriliyor) return;
    belgeAdiylaYazdir(M.belgeAdi);
    setYazdiriliyor(false);
  }, [yazdiriliyor]);

  const tablo = (
    <YazdirmaTablosu
      okulAdi={okulAdi}
      logoUrl={logoUrl}
      belgeAdi={M.belgeAdi}
      kampusEtiketi={kampusEtiketi}
      filtreOzeti={`${M.sinif}: ${sinifAdi}`}
      kolonlar={KOLONLAR}
      satirlar={satirlar}
    />
  );

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent size="lg" data-testid="telefon-listesi-penceresi">
          <DialogHeader>
            <DialogTitle>{M.pencereBaslik}</DialogTitle>
            <DialogDescription>{M.pencereAciklama}</DialogDescription>
          </DialogHeader>
          <DialogBody>
            <div
              data-testid="telefon-listesi-onizleme"
              className="max-h-96 overflow-y-auto rounded-lg border border-natural-border-subtle bg-natural-surface-raised text-natural-text"
            >
              {query.isPending ? (
                <div className="flex flex-col gap-3 p-6">
                  <Skeleton className="h-8 w-1/2" />
                  <Skeleton className="h-40 w-full" />
                </div>
              ) : query.isError ? (
                <EmptyState
                  title={M.hata}
                  action={
                    <Button type="button" variant="secondary" onClick={() => void query.refetch()}>
                      {M.tekrarDene}
                    </Button>
                  }
                />
              ) : satirlar.length === 0 ? (
                <EmptyState title={M.bos} />
              ) : (
                tablo
              )}
            </div>
          </DialogBody>
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="secondary">
                {M.kapat}
              </Button>
            </DialogClose>
            <Button
              type="button"
              disabled={!query.isSuccess || satirlar.length === 0}
              loading={kayit.isPending}
              onClick={() => kayit.mutate()}
            >
              {M.yazdir}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {open && yazdiriliyor ? (
        <div className="hidden print:block" data-print-area data-testid="telefon-listesi-yazdirma">
          {tablo}
        </div>
      ) : null}
    </>
  );
}
