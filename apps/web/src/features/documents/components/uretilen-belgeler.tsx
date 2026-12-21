import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { URETILEN_BELGE_ETIKET } from '@shared/documents';
import { Button } from '../../../components/ui/button';
import { EmptyState } from '../../../components/ui/empty-state';
import { Skeleton } from '../../../components/ui/skeleton';
import { toast } from '../../../components/ui/toast';
import { documentKeys, fetchGeneratedDocuments, signGeneratedDocumentView, type GeneratedDocument } from '../api';
import { DOCUMENTS_METIN, formatEvrakTarihiKisa, mapDocumentsError } from '../messages';

// features/documents/components/uretilen-belgeler.tsx — G89-D. Sunucu
// tarafında `document-pdf` EF'inin ürettiği/kaydettiği PDF'lerin listesi
// (`generated_documents`, G89-C). İKİ export:
//
// - `UretilenBelgeListesi` — SAF bileşen (hook YOK), showcase (routes/dev/
//   showcase/kayit-formu-section.tsx) dahil her yerde dosya-içi/sabit
//   fikstürle mount edilebilir (fee-adjustments-karti.tsx'in AYNI ikili
//   ihracat kalıbı).
// - `UretilenBelgeler` — kartın KENDİSİ (useQuery), cocuk-evrak-karti.tsx
//   içinde mount edilir. Bölüm
//   sarmalayıcısı `data-testid="uretilen-belgeler"` DÖRT DURUMDA DA (yükleniyor/
//   hata/boş/liste) DOM'da olacak şekilde tüm dalların DIŞINDA tutulur — e2e
//   çapası SABİT (görev kartı arayüz sözleşmesi).
//
// Tür etiketi (§9.4) Badge/semantic tone ALMAZ — KATEGORİ etiketidir, accent
// pill kullanılır (routes/classes/index.tsx KampusRozeti / fee-adjustments-
// karti.tsx KATEGORI_PILL_SINIF İLE BİREBİR AYNI sınıf dizesi).
const TUR_PILL_SINIF =
  'inline-flex h-6 items-center rounded-lg bg-natural-accent/10 px-2 text-caption font-semibold text-natural-accent';

export interface UretilenBelgeListesiProps {
  belgeler: GeneratedDocument[];
  onIndir?: (id: string) => void;
  indirilenId?: string | null;
}

export function UretilenBelgeListesi({ belgeler, onIndir, indirilenId }: UretilenBelgeListesiProps) {
  const U = DOCUMENTS_METIN.uretilen;

  return (
    <ul className="flex flex-col gap-2">
      {belgeler.map((belge) => {
        const etiket = URETILEN_BELGE_ETIKET[belge.tur];
        return (
          <li
            key={belge.id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-natural-border-subtle p-3"
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className={TUR_PILL_SINIF}>{etiket}</span>
              <span className="text-caption text-natural-text-muted">
                {formatEvrakTarihiKisa(new Date(belge.createdAt))}
              </span>
              <span className="text-caption text-natural-text-muted">
                {U.boyut(Math.max(1, Math.round(belge.byteSize / 1024)))}
              </span>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-label={U.indirAria(etiket)}
              loading={indirilenId === belge.id}
              onClick={() => onIndir?.(belge.id)}
            >
              {U.indir}
            </Button>
          </li>
        );
      })}
    </ul>
  );
}

export interface UretilenBelgelerProps {
  orgId: string;
  childId: string;
}

export function UretilenBelgeler({ orgId, childId }:UretilenBelgelerProps) {
  const U = DOCUMENTS_METIN.uretilen;
  const [indirilenId, setIndirilenId] = useState<string | null>(null);

  const query = useQuery({
    queryKey: documentKeys.generated(orgId, childId),
    queryFn: () => fetchGeneratedDocuments(orgId, childId),
    enabled: Boolean(orgId && childId),
  });

  // Yerel indirilenId state'i + try/catch → toast.error + finally sıfırlama.
  async function handleIndir(id: string) {
    setIndirilenId(id);
    try {
      const url = await signGeneratedDocumentView(orgId, id);
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch (error) {
      toast.error(mapDocumentsError(error));
    } finally {
      setIndirilenId(null);
    }
  }

  const belgeler = query.data ?? [];

  return (
    <section
      aria-label={U.baslik}
      data-testid="uretilen-belgeler"
      className="flex flex-col gap-3"
    >
      <p className="text-body font-semibold text-natural-text">{U.baslik}</p>
      {query.isPending ? (
        <div className="flex flex-col gap-2">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </div>
      ) : query.isError ? (
        <EmptyState
          title={U.hata.baslik}
          description={U.hata.aciklama}
          action={<Button onClick={() => void query.refetch()}>{U.hata.tekrarDene}</Button>}
        />
      ) : belgeler.length === 0 ? (
        <EmptyState title={U.bos.baslik} description={U.bos.aciklama} />
      ) : (
        <UretilenBelgeListesi
          belgeler={belgeler}
          onIndir={(id) => void handleIndir(id)}
          indirilenId={indirilenId}
        />
      )}
    </section>
  );
}
