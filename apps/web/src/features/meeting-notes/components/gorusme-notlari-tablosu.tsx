import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Badge } from '../../../components/ui/badge';
import { ConfirmDialog } from '../../../components/ui/confirm-dialog';
import { SatirMenusu, type SatirMenusuOgesi } from '../../../components/ui/satir-menusu';
import { toast } from '../../../components/ui/toast';
import { TABLO_HUCRE, VeriKarti, VeriTablosu } from '../../../components/ui/veri-tablosu';
import { deleteGorusmeNotu, meetingNoteKeys, saveGorusmeNotu, takipDurumu, type GorusmeNotuRow } from '../api';
import {
  GORUSME_METIN,
  KANAL_ETIKETI,
  TAKIP_ETIKETI,
  TAKIP_TONU,
  formatGorusmeTarihi,
  mapGorusmeError,
} from '../messages';

// features/meeting-notes/components/gorusme-notlari-tablosu.tsx — Y4-2: görüşme notları listesi.
// Geniş görünümde tablo, dar görünümde kart (VeriTablosu). Satır eylemleri tek menüde:
// Düzenle · Takip tamamlandı (yalnız takip günü olan ve tamamlanmamış notta) · Sil (onay
// penceresiyle; silme kalıcıdır, kart F4). "Takip tamamlandı" ayrı bir RPC değildir: aynı notu
// `follow_up_done: true` ile yeniden kaydeder.
export interface GorusmeNotlariTablosuProps {
  orgId: string;
  notlar: GorusmeNotuRow[];
  bugunIso: string;
  onDuzenle: (not: GorusmeNotuRow) => void;
}

export function GorusmeNotlariTablosu({ orgId, notlar, bugunIso, onDuzenle }: GorusmeNotlariTablosuProps) {
  const queryClient = useQueryClient();
  const [silinecek, setSilinecek] = useState<GorusmeNotuRow | null>(null);
  const { tablo } = GORUSME_METIN;

  function listeyiYenile() {
    void queryClient.invalidateQueries({ queryKey: meetingNoteKeys.list(orgId) });
  }

  function hataGoster(error: unknown) {
    toast.error(mapGorusmeError(error));
    if (error instanceof Error && error.message.includes('bulunamadi')) listeyiYenile();
  }

  const tamamla = useMutation({
    mutationFn: (not: GorusmeNotuRow) =>
      saveGorusmeNotu({
        organizationId: orgId,
        id: not.id,
        childId: not.childId,
        meetingDate: not.meetingDate,
        channel: not.channel,
        summary: not.summary,
        followUpDate: not.followUpDate,
        followUpDone: true,
      }),
    onSuccess: () => {
      toast.success(GORUSME_METIN.basari.takipTamamlandi);
      listeyiYenile();
    },
    onError: hataGoster,
  });

  const sil = useMutation({
    mutationFn: (not: GorusmeNotuRow) => deleteGorusmeNotu(orgId, not.id),
    onSuccess: () => {
      toast.success(GORUSME_METIN.basari.silindi);
      setSilinecek(null);
      listeyiYenile();
    },
    onError: (error: unknown) => {
      setSilinecek(null);
      hataGoster(error);
    },
  });

  function eylemler(not: GorusmeNotuRow): SatirMenusuOgesi[] {
    const ogeler: SatirMenusuOgesi[] = [{ id: 'duzenle', etiket: tablo.duzenle, onSelect: () => onDuzenle(not) }];
    if (not.followUpDate && !not.followUpDoneAt) {
      ogeler.push({ id: 'tamamla', etiket: tablo.takipTamamla, onSelect: () => tamamla.mutate(not) });
    }
    ogeler.push({ id: 'sil', etiket: tablo.sil, yikici: true, onSelect: () => setSilinecek(not) });
    return ogeler;
  }

  function takipHucresi(not: GorusmeNotuRow) {
    const durum = takipDurumu(not, bugunIso);
    if (durum === 'yok' || !not.followUpDate) {
      return <span className="text-natural-text-muted">{tablo.takipYok}</span>;
    }
    return (
      <span className="flex flex-wrap items-center gap-2">
        <span className="tabular-nums">{formatGorusmeTarihi(not.followUpDate)}</span>
        <Badge tone={TAKIP_TONU[durum]}>{TAKIP_ETIKETI[durum]}</Badge>
      </span>
    );
  }

  const K = tablo.kolonlar;

  return (
    <>
      <VeriTablosu
        etiket={tablo.etiket}
        data-testid="gorusme-notlari-tablosu"
        kolonlar={[K.tarih, K.cocuk, K.kanal, K.ozet, K.takip, { anahtar: 'eylemler', icerik: <span className="sr-only">{K.eylemler}</span>, hizala: 'sag' }]}
        kartlar={notlar.map((not) => (
          <VeriKarti
            key={not.id}
            data-testid="gorusme-notu-karti"
            baslik={not.childName}
            alanlar={[
              { etiket: K.tarih, deger: formatGorusmeTarihi(not.meetingDate) },
              { etiket: K.kanal, deger: KANAL_ETIKETI[not.channel] },
              { etiket: K.ozet, deger: <span className="line-clamp-3">{not.summary}</span> },
              { etiket: K.takip, deger: takipHucresi(not) },
            ]}
            islemler={<SatirMenusu ad={not.childName} ogeler={eylemler(not)} />}
          />
        ))}
      >
        {notlar.map((not) => (
          <tr key={not.id} data-testid="gorusme-notu-satiri" className="border-b border-natural-border-subtle last:border-b-0">
            <td className={`${TABLO_HUCRE} whitespace-nowrap tabular-nums`}>{formatGorusmeTarihi(not.meetingDate)}</td>
            <td className={`${TABLO_HUCRE} whitespace-nowrap font-semibold`}>{not.childName}</td>
            <td className={`${TABLO_HUCRE} whitespace-nowrap`}>{KANAL_ETIKETI[not.channel]}</td>
            <td className={`${TABLO_HUCRE} max-w-md`}>
              <span className="line-clamp-2 text-natural-text-secondary" title={not.summary}>
                {not.summary}
              </span>
            </td>
            <td className={TABLO_HUCRE}>{takipHucresi(not)}</td>
            <td className={`${TABLO_HUCRE} text-right`}>
              <SatirMenusu ad={not.childName} ogeler={eylemler(not)} />
            </td>
          </tr>
        ))}
      </VeriTablosu>

      <ConfirmDialog
        open={silinecek !== null}
        onOpenChange={(acik) => {
          if (!acik) setSilinecek(null);
        }}
        title={GORUSME_METIN.silOnay.baslik}
        description={silinecek ? GORUSME_METIN.silOnay.aciklama(silinecek.childName) : ''}
        confirmLabel={GORUSME_METIN.silOnay.onayla}
        tone="danger"
        loading={sil.isPending}
        onConfirm={() => {
          if (silinecek) sil.mutate(silinecek);
        }}
      />
    </>
  );
}
