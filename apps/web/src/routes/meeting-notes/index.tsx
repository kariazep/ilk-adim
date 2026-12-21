import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router';
import { MessagesSquare } from 'lucide-react';
import { istanbulBugun } from '@shared/date-utils';
import { trIcerir } from '@shared/turkish-search';
import { PageContainer } from '../../components/layout/page-container';
import { AracCubugu } from '../../components/ui/arac-cubugu';
import { Button } from '../../components/ui/button';
import { DisaAktarMenusu } from '../../components/ui/disa-aktar-menusu';
import { EmptyState } from '../../components/ui/empty-state';
import { ErrorState } from '../../components/ui/error-state';
import { UI_METIN } from '../../components/ui/messages';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../components/ui/select';
import { Skeleton } from '../../components/ui/skeleton';
import { fetchGorusmeNotlari, meetingNoteKeys, takipDurumu, type GorusmeNotuRow } from '../../features/meeting-notes/api';
import { GorusmeNotlariTablosu } from '../../features/meeting-notes/components/gorusme-notlari-tablosu';
import { GorusmeNotuDialog } from '../../features/meeting-notes/components/gorusme-notu-dialog';
import { gorusmeTanimiOlustur } from '../../features/meeting-notes/disa-aktarim';
import { GORUSME_METIN } from '../../features/meeting-notes/messages';
import { useOrganization } from '../../hooks/use-organization';

// routes/meeting-notes/index.tsx — Y4-2: /meeting-notes (Görüşme Notları). Üç durum: yükleniyor /
// hata / içerik (boşsa eylemli EmptyState). Derin bağlantılar: `?yeni=1` ekleme penceresini açar (hızlı eylem), `?takip=bekleyen`
// "Takip bekleyenler" süzgecini açar (pano ve zil satırı). Parametre okununca URL'den silinir;
// sayfa zaten açıkken gelen bağlantı da aynı efektle işlenir (routes/calendar `?ekle=1` kalıbı).
const TUM_COCUKLAR = 'tumu';

function bugunIsoHesapla(): string {
  return istanbulBugun().toISOString().slice(0, 10);
}

export default function MeetingNotesPage() {
  const { organization } = useOrganization();
  const [searchParams, setSearchParams] = useSearchParams();

  const orgId = organization?.organizationId;
  const bugunIso = useMemo(() => bugunIsoHesapla(), []);

  const [arama, setArama] = useState('');
  const [cocukId, setCocukId] = useState<string>(TUM_COCUKLAR);
  const [takipBekleyen, setTakipBekleyen] = useState(false);
  const [pencere, setPencere] = useState<{ acik: boolean; duzenlenen: GorusmeNotuRow | null; surum: number }>({
    acik: false,
    duzenlenen: null,
    surum: 0,
  });

  function pencereyiAc(duzenlenen: GorusmeNotuRow | null) {
    setPencere((onceki) => ({ acik: true, duzenlenen, surum: onceki.surum + 1 }));
  }

  useEffect(() => {
    const yeni = searchParams.get('yeni') === '1';
    const takip = searchParams.get('takip') === 'bekleyen';
    if (!yeni && !takip) return;
    if (takip) setTakipBekleyen(true);
    if (yeni) setPencere((onceki) => ({ acik: true, duzenlenen: null, surum: onceki.surum + 1 }));
    setSearchParams(
      (prev) => {
        prev.delete('yeni');
        prev.delete('takip');
        return prev;
      },
      { replace: true },
    );
  }, [searchParams, setSearchParams]);

  const notlarSorgu = useQuery({
    queryKey: meetingNoteKeys.list(orgId ?? 'yok'),
    queryFn: () => fetchGorusmeNotlari(orgId as string),
    enabled: Boolean(orgId),
  });

  const baslik = GORUSME_METIN.sayfa.baslik;

  if (notlarSorgu.isPending) {
    return (
      <PageContainer title={baslik} description={GORUSME_METIN.sayfa.aciklama}>
        <div data-testid="gorusme-notlari-iskelet" className="flex flex-col gap-4">
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      </PageContainer>
    );
  }

  if (notlarSorgu.isError) {
    return (
      <PageContainer title={baslik} description={GORUSME_METIN.sayfa.aciklama}>
        <ErrorState
          baslik={GORUSME_METIN.hata.baslik}
          aciklama={GORUSME_METIN.hata.aciklama}
          onTekrarDene={() => void notlarSorgu.refetch()}
        />
      </PageContainer>
    );
  }

  const notlar = notlarSorgu.data;
  const S = GORUSME_METIN.suzgec;

  // Çocuk süzgecinin seçenekleri notların kendisinden gelir (yalnız notu olan çocuklar).
  const cocukSecenekleri = Array.from(new Map(notlar.map((n) => [n.childId, n.childName])).entries()).sort((a, b) =>
    a[1].localeCompare(b[1], 'tr'),
  );
  const seciliCocukAdi = cocukSecenekleri.find(([id]) => id === cocukId)?.[1];

  const aranan = arama.trim();
  const suzulmus = notlar.filter(
    (n) =>
      (cocukId === TUM_COCUKLAR || n.childId === cocukId) &&
      (!takipBekleyen || takipDurumu(n, bugunIso) === 'bekliyor') &&
      (aranan === '' || trIcerir(n.childName, aranan) || trIcerir(n.summary, aranan)),
  );

  const filtreParcalari = [
    seciliCocukAdi ? `${GORUSME_METIN.disaAktar.filtre.cocuk}: ${seciliCocukAdi}` : null,
    takipBekleyen ? GORUSME_METIN.disaAktar.filtre.takip : null,
    aranan ? `${GORUSME_METIN.disaAktar.filtre.arama}: ${aranan}` : null,
  ].filter((p): p is string => p !== null);

  const disaAktarimTanimi = gorusmeTanimiOlustur({
    okulAdi: organization?.organization.name ?? '',
    logoUrl: organization?.organization.logoUrl ?? null,
    bugunIso,
    filtreOzeti: filtreParcalari.length > 0 ? filtreParcalari.join(' · ') : null,
    notlar: suzulmus,
  });

  return (
    <PageContainer
      title={baslik}
      description={GORUSME_METIN.sayfa.aciklama}
      actions={
        <>
          <DisaAktarMenusu
            tanim={disaAktarimTanimi}
            disabled={suzulmus.length === 0}
            disabledNedeni={UI_METIN.disaAktar.bos}
          />
          <Button onClick={() => pencereyiAc(null)}>{GORUSME_METIN.sayfa.ekle}</Button>
        </>
      }
    >
      {notlar.length === 0 ? (
        <EmptyState
          icon={<MessagesSquare size={28} aria-hidden />}
          title={GORUSME_METIN.bos.baslik}
          description={GORUSME_METIN.bos.aciklama}
          action={<Button onClick={() => pencereyiAc(null)}>{GORUSME_METIN.sayfa.ekle}</Button>}
        />
      ) : (
        <div className="flex flex-col gap-4">
          <AracCubugu
            arama={{ deger: arama, onChange: setArama, etiket: S.aramaEtiketi, placeholder: S.aramaYerTutucu }}
            suzgecler={
              <Select value={cocukId} onValueChange={setCocukId}>
                <SelectTrigger aria-label={S.cocukEtiketi} className="w-full sm:w-56">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={TUM_COCUKLAR}>{S.tumCocuklar}</SelectItem>
                  {cocukSecenekleri.map(([id, ad]) => (
                    <SelectItem key={id} value={id}>
                      {ad}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            }
            cipler={[
              {
                id: 'takip-bekleyen',
                etiket: S.takipBekleyenler,
                secili: takipBekleyen,
                onToggle: () => setTakipBekleyen((v) => !v),
              },
            ]}
            sayac={S.sayac(suzulmus.length)}
          />
          {suzulmus.length === 0 ? (
            <p className="py-8 text-center text-body text-natural-text-secondary">{S.sonucYok}</p>
          ) : (
            <GorusmeNotlariTablosu
              orgId={orgId as string}
              notlar={suzulmus}
              bugunIso={bugunIso}
              onDuzenle={(not) => pencereyiAc(not)}
            />
          )}
        </div>
      )}

      <GorusmeNotuDialog
        key={pencere.surum}
        open={pencere.acik}
        onOpenChange={(acik) => setPencere((onceki) => ({ ...onceki, acik }))}
        orgId={orgId as string}
        duzenlenen={pencere.duzenlenen}
        bugunIso={bugunIso}
      />
    </PageContainer>
  );
}
