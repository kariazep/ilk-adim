import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FileText, Paperclip } from 'lucide-react';
import { MAX_RECEIPT_BYTES, RECEIPT_MIME_TYPES, type ReceiptMimeType } from '@shared/receipts';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '../../../components/ui/dialog';
import { Button } from '../../../components/ui/button';
import { ConfirmDialog } from '../../../components/ui/confirm-dialog';
import { EmptyState } from '../../../components/ui/empty-state';
import { ErrorState } from '../../../components/ui/error-state';
import { FileTrigger } from '../../../components/ui/file-trigger';
import { Skeleton } from '../../../components/ui/skeleton';
import { toast } from '../../../components/ui/toast';
import {
  deleteInvoiceDocument,
  feeKeys,
  fetchInvoiceDocuments,
  signReceiptView,
  uploadInvoiceDocument,
  type InvoiceDocument,
  type InvoiceRow,
} from '../api';
import { FEES_METIN, belgeTarihi, mapBelgeError, mapFeeError } from '../messages';

// features/fees/components/odeme-belgeleri-dialog.tsx — Y4-4: aidat satırındaki
// "Belge ekle" düğmesiyle açılan Ödeme Belgeleri penceresi. Yönetici aidata dekont
// ya da makbuz ekler, görüntüler, kaldırır; onay adımı yoktur ve belge eklemek
// tahsilat kaydı oluşturmaz.
//
// Tür ve boyut ön kontrolü dosya seçildiği anda, ağa çıkmadan yapılır
// (FileTrigger'ın `accept`i sürükle-bırak ve "tüm dosyalar" seçimini durdurmaz).
// "Kaldır" yalnız sunucu programının da izin verdiği satırda görünür: belge
// bekliyor ya da tahsilata bağlanmamış onaylı belge. Gerçek kapı
// manage-payment-receipts EF'indedir.
export interface OdemeBelgeleriDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  orgId: string;
  invoice: InvoiceRow | null;
}

function dosyaOnKontrol(file: File): string | null {
  if (!RECEIPT_MIME_TYPES.includes(file.type as ReceiptMimeType)) return FEES_METIN.belgeler.turHatasi;
  if (file.size > MAX_RECEIPT_BYTES) return FEES_METIN.belgeler.boyutHatasi;
  return null;
}

function turEtiketi(mime: string): string {
  const etiketler: Record<string, string> = FEES_METIN.belgeler.turEtiketleri;
  return etiketler[mime] ?? FEES_METIN.belgeler.turBilinmeyen;
}

export function OdemeBelgeleriDialog({ open, onOpenChange, orgId, invoice }: OdemeBelgeleriDialogProps) {
  const queryClient = useQueryClient();
  const [silinecek, setSilinecek] = useState<InvoiceDocument | null>(null);
  const [goruntulenenId, setGoruntulenenId] = useState<string | null>(null);
  const metin = FEES_METIN.belgeler;

  const invoiceId = invoice?.id ?? 'yok';
  const anahtar = feeKeys.invoiceDocuments(orgId, invoiceId);
  const belgelerQuery = useQuery({
    queryKey: anahtar,
    queryFn: () => fetchInvoiceDocuments(orgId, invoiceId),
    enabled: open && invoice !== null,
  });

  const ekleMutation = useMutation({
    mutationFn: (file: File) => uploadInvoiceDocument(orgId, invoiceId, file),
    onSuccess: () => {
      toast.success(metin.eklendi);
      void queryClient.invalidateQueries({ queryKey: anahtar });
    },
    onError: (error) => toast.error(mapBelgeError(error)),
  });

  const kaldirMutation = useMutation({
    mutationFn: (belge: InvoiceDocument) => deleteInvoiceDocument(belge.filePath),
    onSuccess: () => {
      toast.success(metin.kaldirildi);
      setSilinecek(null);
      void queryClient.invalidateQueries({ queryKey: anahtar });
    },
    onError: (error) => toast.error(mapFeeError(error)),
  });

  function kaldirilabilir(belge: InvoiceDocument): boolean {
    return belge.status === 'bekliyor' || (belge.status === 'onaylandi' && belge.paymentId === null);
  }

  function dosyaSecildi(file: File) {
    const hata = dosyaOnKontrol(file);
    if (hata) {
      toast.error(hata);
      return;
    }
    ekleMutation.mutate(file);
  }

  async function goruntule(belge: InvoiceDocument) {
    setGoruntulenenId(belge.id);
    try {
      const url = await signReceiptView(belge.filePath);
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch (error) {
      toast.error(mapFeeError(error));
    } finally {
      setGoruntulenenId(null);
    }
  }

  const adSoyad = invoice ? `${invoice.childFirstName} ${invoice.childLastName}` : '';
  const belgeler = belgelerQuery.data ?? [];

  let govde;
  if (belgelerQuery.isPending) {
    govde = (
      <div className="flex flex-col gap-2" aria-busy="true">
        <Skeleton className="h-11 w-full" />
        <Skeleton className="h-11 w-full" />
      </div>
    );
  } else if (belgelerQuery.isError) {
    govde = (
      <ErrorState
        kucuk
        baslik={metin.hata.baslik}
        aciklama={metin.hata.aciklama}
        onTekrarDene={() => void belgelerQuery.refetch()}
      />
    );
  } else if (belgeler.length === 0) {
    govde = <EmptyState className="py-6" icon={<Paperclip className="size-6" />} title={metin.bos} />;
  } else {
    govde = (
      <ul aria-label={metin.listeAria} className="flex flex-col divide-y divide-natural-border-subtle">
        {belgeler.map((belge) => (
          <li key={belge.id} className="flex flex-wrap items-center gap-2 py-2">
            <FileText className="size-4 shrink-0 text-natural-text-muted" aria-hidden />
            <div className="flex min-w-0 grow flex-col">
              <span className="text-body text-natural-text">{turEtiketi(belge.fileMime)}</span>
              <span className="text-caption text-natural-text-muted tabular-nums">
                {metin.eklenme(belgeTarihi(belge.createdAt))}
              </span>
            </div>
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="md"
                loading={goruntulenenId === belge.id}
                onClick={() => void goruntule(belge)}
              >
                {metin.goruntule}
              </Button>
              {kaldirilabilir(belge) ? (
                <Button variant="ghost" size="md" onClick={() => setSilinecek(belge)}>
                  {metin.kaldir}
                </Button>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{metin.baslik}</DialogTitle>
          <DialogDescription>{metin.aciklama(adSoyad)}</DialogDescription>
        </DialogHeader>
        <div className="mt-4">{govde}</div>
        <DialogFooter className="flex-col items-stretch gap-2 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-caption text-natural-text-muted">{metin.ipucu}</p>
          <FileTrigger
            accept={RECEIPT_MIME_TYPES.join(',')}
            loading={ekleMutation.isPending}
            onFileSelect={dosyaSecildi}
          >
            <Paperclip className="size-4" aria-hidden />
            {metin.ekle}
          </FileTrigger>
        </DialogFooter>
        <ConfirmDialog
          open={silinecek !== null}
          onOpenChange={(next) => {
            if (!next) setSilinecek(null);
          }}
          title={metin.kaldirOnay.baslik}
          description={metin.kaldirOnay.aciklama}
          confirmLabel={metin.kaldirOnay.onayla}
          tone="danger"
          loading={kaldirMutation.isPending}
          onConfirm={() => {
            if (silinecek) kaldirMutation.mutate(silinecek);
          }}
        />
      </DialogContent>
    </Dialog>
  );
}
