import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Paperclip } from 'lucide-react';
import { FileTrigger } from '../../../components/ui/file-trigger';
import { toast } from '../../../components/ui/toast';
import { documentKeys, uploadChildDocumentFile, DOCUMENT_ACCEPT_TYPES, type DocumentBelgeHucresi } from '../api';
import { DOCUMENTS_METIN, mapDocumentsError } from '../messages';

// features/documents/components/evrak-yukleme-widget.tsx — G45 Faz 2 Görev 7,
// düzeltme turu 1 (Minor #2). `evrak-matrisi.tsx`'ten AYNEN taşındı (davranış
// SIFIR değişti, yalnız dosya konumu). Taşınma gerekçesi: `evrak-matrisi.tsx`
// ↔ `evrak-satir-detay.tsx` arasındaki ESM dairesel import'u (EvrakYükleme-
// Widget'ın önceki konumu evrak-matrisi.tsx'te olması, evrak-satir-detay.tsx
// onu geri import ediyordu) BUGÜN güvenliydi (yalnız render-zamanı kullanım,
// modül-seviyesi okuma YOK) ama gelecekteki bir refactor'ün (ör. tone
// haritasını dedupe etmek için evrak-matrisi.tsx'ten modül-seviyesinde bir
// sabit import etmek) TDZ'ye düşüp çalışma zamanında patlaması riskini
// taşıyordu. Widget'ı NÖTR bir üçüncü dosyaya taşımak çevrimi TAMAMEN
// ortadan kaldırır — evrak-matrisi.tsx ve evrak-satir-detay.tsx artık
// yalnız BU dosyayı import eder, birbirlerini DEĞİL.
//
// features/media/components/medya-yukleme-karti.tsx İLE AYNI
// üç-durumlu widget'ın SADELEŞMİŞ hâli. G45 E13 — "Görüntüle" düğmesi bu
// turda KALDIRILDI: get_document_compliance yalnız `dosyaVar: boolean`
// döner, gerçek `file_path` HİÇ dönmez. Widget artık yalnız "dosya var mı"
// rozetini gösterir + Yükle/Değiştir eylemini sunar — ayrı bir "Görüntüle"
// düğmesi çağıranın (evrak-satir-detay.tsx) sorumluluğundadır
// (features/documents/use-dosya-goruntule.ts üzerinden).
export interface EvrakYuklemeWidgetProps {
  orgId: string;
  childId: string;
  belge: DocumentBelgeHucresi;
}

export function EvrakYuklemeWidget({ orgId, childId, belge }: EvrakYuklemeWidgetProps) {
  const queryClient = useQueryClient();

  const uploadMutation = useMutation({
    mutationFn: (file: File) => uploadChildDocumentFile(orgId, childId, belge.docType, file),
    onSuccess: () => {
      // I-3 düzeltmesi (final bütün-dal incelemesi) — evrak-matrisi.tsx EvrakHucre onSettled'ının
      // P3 kontrolör kararıyla AYNI gerekçe: `dosyaVar` hem `matrix` hem
      // `compliance` sorgusunda yaşar, yalnız `matrix` invalidate edilirse
      // personel bu widget'la dosya yükledikten sonra çocuk detayının
      // Evraklar sekmesine geçince (30sn `staleTime` içinde) ESKİ "dosya yok"
      // durumunu görür. `documentKeys.all(orgId)` her iki anahtarın da öneki.
      void queryClient.invalidateQueries({ queryKey: documentKeys.all(orgId) });
      toast.success(DOCUMENTS_METIN.yukleme.basarili);
    },
    onError: (error: unknown) => toast.error(mapDocumentsError(error)),
  });

  return (
    <div
      data-testid={`evrak-widget-${belge.docType}`}
      className="flex flex-col gap-1.5 rounded-xl border border-natural-border-subtle bg-natural-surface-raised p-3"
    >
      <span className="truncate text-caption font-semibold text-natural-text" title={belge.kisaEtiket}>
        {belge.kisaEtiket}
      </span>
      <div className="flex flex-wrap items-center gap-1.5">
        {belge.dosyaVar ? (
          <span className="inline-flex items-center gap-1 rounded-lg border border-semantic-success/30 bg-semantic-success-bg px-2 py-1 text-caption font-semibold text-semantic-success">
            <Paperclip size={11} aria-hidden /> {DOCUMENTS_METIN.yukleme.dosyaYuklu}
          </span>
        ) : null}
        <FileTrigger
          variant="secondary"
          size="md"
          accept={DOCUMENT_ACCEPT_TYPES.join(',')}
          disabled={uploadMutation.isPending}
          onFileSelect={(file) => uploadMutation.mutate(file)}
        >
          {uploadMutation.isPending
            ? DOCUMENTS_METIN.yukleme.yukleniyor
            : belge.dosyaVar
              ? DOCUMENTS_METIN.yukleme.degistirButon
              : DOCUMENTS_METIN.yukleme.yukleButon}
        </FileTrigger>
      </div>
    </div>
  );
}
