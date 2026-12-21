import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Button } from '../../../components/ui/button';
import { toast } from '../../../components/ui/toast';
// features/fees/components/makbuz-dugmesi.tsx — G89-D Sonnet-B. Çocuk
// detayının Aidat sekmesindeki "Son Tahsilatlar" tablosunun her satırına
// eklenen tek eylem: `document-pdf` Edge Function'ının `receipt` eylemini
// (generateReceiptPdf) tetikler → dönen kaydı `sign-view` ile 60 sn'lik bir
// imzalı URL'ye çevirir (signGeneratedDocumentView) → yeni sekmede açar.
// İkisi de Sonnet-A'nın `features/documents/api.ts` dosyasından İTHAL EDİLİR
// (routes/children/detail.tsx zaten bu modülü documentKeys/fetchDocument-
// Compliance için import ediyor — AYNI kalıp, kopya bir istemci YOK).
// Metinler YALNIZ features/fees/messages.ts'ten (FEES_METIN.makbuz) —
// documents/messages.ts cross-feature import EDİLMEZ (kart yasağı AYNEN).
import { generateReceiptPdf, signGeneratedDocumentView, documentKeys } from '../../documents/api';
import { FEES_METIN, mapFeeError } from '../messages';

export interface MakbuzDugmesiProps {
  orgId: string;
  // documentKeys.generated(orgId, childId) invalidasyonu childId ister —
  // fatura/tahsilat satırı kendisi childId taşımadığından (ChildFeeSummary
  // zaten TEK çocuğun verisi) bu prop ayrıca geçirilir.
  childId: string;
  paymentId: string;
  ariaEtiket?: string;
}

// `mevcut: true` dalı — aynı tahsilat için makbuz DAHA ÖNCE üretilmişse EF
// yeniden PDF üretmez (unique (payment_id) kısıtı), var olan belgeyi açar.
// Kullanıcı "neden yeni bir şey olmadı" diye şaşırmasın diye AYRI bir başarı
// metni gösterilir (FEES_METIN.makbuz.mevcutBasarili) — davranış AYNI
// (indirme yine gerçekleşir), yalnız metin farklı.
export function MakbuzDugmesi({ orgId, childId, paymentId, ariaEtiket }: MakbuzDugmesiProps) {
  const queryClient = useQueryClient();
  const [loading, setLoading] = useState(false);

  async function tikla() {
    setLoading(true);
    try {
      const sonuc = await generateReceiptPdf(orgId, paymentId);
      const url = await signGeneratedDocumentView(orgId, sonuc.id);
      window.open(url, '_blank', 'noopener,noreferrer');
      toast.success(sonuc.mevcut ? FEES_METIN.makbuz.mevcutBasarili : FEES_METIN.makbuz.basarili);
      void queryClient.invalidateQueries({ queryKey: documentKeys.generated(orgId, childId) });
    } catch (error) {
      toast.error(mapFeeError(error));
    } finally {
      setLoading(false);
    }
  }

  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      data-testid="makbuz-pdf"
      aria-label={ariaEtiket}
      loading={loading}
      onClick={() => void tikla()}
    >
      {FEES_METIN.makbuz.dugme}
    </Button>
  );
}
