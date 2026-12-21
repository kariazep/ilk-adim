import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { FileCheck2 } from 'lucide-react';
import { istanbulBugun } from '@shared/date-utils';
import { trIcerir } from '@shared/turkish-search';
import { PageContainer } from '../../components/layout/page-container';
import { SEKME_GRUPLARI, grupSekmeleri } from '../../components/layout/sekme-katalogu';
import { AracCubugu } from '../../components/ui/arac-cubugu';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import { DisaAktarMenusu } from '../../components/ui/disa-aktar-menusu';
import { EmptyState } from '../../components/ui/empty-state';
import { ErrorState } from '../../components/ui/error-state';
import { UI_METIN } from '../../components/ui/messages';
import { SayfaSekmeleri } from '../../components/ui/sayfa-sekmeleri';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../components/ui/select';
import { Skeleton } from '../../components/ui/skeleton';
import { TABLO_HUCRE, VeriKarti, VeriTablosu } from '../../components/ui/veri-tablosu';
import {
  absenceKeys,
  fetchAbsenceNoticeList,
  type AbsenceStatus,
  type PendingAbsenceNotice,
} from '../../features/absence/api';
import { MazeretKaydiDialog } from '../../features/absence/components/mazeret-kaydi-dialog';
import { mazeretTanimiOlustur } from '../../features/absence/disa-aktarim';
import {
  ABSENCE_DURUM_TONU,
  ABSENCE_METIN,
  MAZERET_KAYIT_METIN,
  absenceReasonEtiket,
  formatMazeretTarihAraligi,
} from '../../features/absence/messages';
import { useOrganization } from '../../hooks/use-organization';

// routes/attendance/excuses.tsx — Y4-3: /attendance/excuses "Mazeret Kayıtları" (kart F2). Yoklama
// grubunun 4. sekmesi. Bütün mazeretler (bekleyen, onaylanan,
// reddedilen) tek listede; "Mazeret Kaydı Ekle" penceresi kaydı tek adımda onaylar (kart F1).
// Grup sayfası kalıbı (G113 T8, kardeş sekmeler gibi): H1 grup adıdır ("Yoklama"), rota sekme satırı
// altında. Üç durum: yükleniyor / hata (+ yeniden dene) / içerik (boşsa eylemli EmptyState).
const TUM_DURUMLAR = 'tumu';
type DurumSuzgeci = typeof TUM_DURUMLAR | AbsenceStatus;
const DURUMLAR: readonly AbsenceStatus[] = ['pending', 'approved', 'rejected'];

function bugunIsoHesapla(): string {
  return istanbulBugun().toISOString().slice(0, 10);
}

function cocukAdi(kayit: PendingAbsenceNotice): string {
  return `${kayit.childFirstName} ${kayit.childLastName}`.trim();
}

export default function AttendanceExcusesPage() {
  const { organization } = useOrganization();

  const orgId = organization?.organizationId;
  const bugunIso = useMemo(() => bugunIsoHesapla(), []);

  const [arama, setArama] = useState('');
  const [durum, setDurum] = useState<DurumSuzgeci>(TUM_DURUMLAR);
  const [pencere, setPencere] = useState({ acik: false, surum: 0 });

  function pencereyiAc() {
    setPencere((onceki) => ({ acik: true, surum: onceki.surum + 1 }));
  }

  // Y4-8 (F5) — hızlı eylem derin bağlantısı (`/attendance/excuses?ekle=1`, hizli-eylemler-katalog.ts):
  // routes/calendar/index.tsx ve routes/staff/index.tsx `?ekle=1` okuyucularının kalıbı. Pencere açılır ve
  // parametre silinir; yalnız kendi anahtarı silinir. `pencereyiAc()` efektte çağrılmaz
  // (gövde işlevi her render'da değişir, exhaustive-deps onu bağımlılık ister).
  const [searchParams, setSearchParams] = useSearchParams();
  useEffect(() => {
    if (searchParams.get('ekle') !== '1') return;
    setPencere((onceki) => ({ acik: true, surum: onceki.surum + 1 }));
    setSearchParams(
      (prev) => {
        prev.delete('ekle');
        return prev;
      },
      { replace: true },
    );
  }, [searchParams, setSearchParams]);

  const kayitSorgu = useQuery({
    queryKey: absenceKeys.list(orgId ?? 'yok'),
    queryFn: () => fetchAbsenceNoticeList(orgId as string),
    enabled: Boolean(orgId),
  });

  const M = MAZERET_KAYIT_METIN;
  const grupEtiketi = SEKME_GRUPLARI.yoklama.grupEtiket;
  const grupSekmeSatiri = (
    <SayfaSekmeleri
      sekmeler={grupSekmeleri('yoklama')}
      ariaLabel={UI_METIN.sayfaSekmeleri.aria(grupEtiketi)}
    />
  );

  if (kayitSorgu.isPending) {
    return (
      <PageContainer title={grupEtiketi} description={M.sayfa.aciklama} sekmeler={grupSekmeSatiri}>
        <div data-testid="mazeret-kayitlari-iskelet" className="flex flex-col gap-4">
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      </PageContainer>
    );
  }

  if (kayitSorgu.isError) {
    return (
      <PageContainer title={grupEtiketi} description={M.sayfa.aciklama} sekmeler={grupSekmeSatiri}>
        <ErrorState
          baslik={M.hata.baslik}
          aciklama={M.hata.aciklama}
          onTekrarDene={() => void kayitSorgu.refetch()}
        />
      </PageContainer>
    );
  }

  const kayitlar = kayitSorgu.data;
  const S = M.suzgec;
  const aranan = arama.trim();
  const suzulmus = kayitlar.filter(
    (k) =>
      (durum === TUM_DURUMLAR || k.status === durum) &&
      (aranan === '' || trIcerir(cocukAdi(k), aranan) || trIcerir(k.description, aranan)),
  );

  const filtreParcalari = [
    durum !== TUM_DURUMLAR ? `${M.disaAktar.filtre.durum}: ${ABSENCE_METIN.durum[durum]}` : null,
    aranan ? `${M.disaAktar.filtre.arama}: ${aranan}` : null,
  ].filter((p): p is string => p !== null);

  const disaAktarimTanimi = mazeretTanimiOlustur({
    okulAdi: organization?.organization.name ?? '',
    logoUrl: organization?.organization.logoUrl ?? null,
    filtreOzeti: filtreParcalari.length > 0 ? filtreParcalari.join(' · ') : null,
    kayitlar: suzulmus,
  });

  const K = M.tablo.kolonlar;
  const durumRozeti = (k: PendingAbsenceNotice) => (
    <Badge tone={ABSENCE_DURUM_TONU[k.status]}>{ABSENCE_METIN.durum[k.status]}</Badge>
  );
  const aciklamaMetni = (k: PendingAbsenceNotice) => (k.description.trim() === '' ? M.tablo.aciklamaYok : k.description);

  return (
    <PageContainer
      title={grupEtiketi}
      description={M.sayfa.aciklama}
      sekmeler={grupSekmeSatiri}
      actions={
        <>
          <DisaAktarMenusu
            tanim={disaAktarimTanimi}
            disabled={suzulmus.length === 0}
            disabledNedeni={UI_METIN.disaAktar.bos}
          />
          <Button onClick={pencereyiAc}>{M.sayfa.ekle}</Button>
        </>
      }
    >
      {kayitlar.length === 0 ? (
        <EmptyState
          icon={<FileCheck2 size={28} aria-hidden />}
          title={M.bos.baslik}
          description={M.bos.aciklama}
          action={<Button onClick={pencereyiAc}>{M.sayfa.ekle}</Button>}
        />
      ) : (
        <div className="flex flex-col gap-4">
          <AracCubugu
            arama={{ deger: arama, onChange: setArama, etiket: S.aramaEtiketi, placeholder: S.aramaYerTutucu }}
            suzgecler={
              <Select value={durum} onValueChange={(v) => setDurum(v as DurumSuzgeci)}>
                <SelectTrigger aria-label={S.durumEtiketi} className="w-full sm:w-48">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={TUM_DURUMLAR}>{S.tumDurumlar}</SelectItem>
                  {DURUMLAR.map((d) => (
                    <SelectItem key={d} value={d}>
                      {ABSENCE_METIN.durum[d]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            }
            sayac={S.sayac(suzulmus.length)}
          />
          {suzulmus.length === 0 ? (
            <p className="py-8 text-center text-body text-natural-text-secondary">{S.sonucYok}</p>
          ) : (
            <VeriTablosu
              etiket={M.tablo.etiket}
              data-testid="mazeret-kayitlari-tablosu"
              kolonlar={[K.tarih, K.cocuk, K.neden, K.aciklama, K.durum]}
              kartlar={suzulmus.map((k) => (
                <VeriKarti
                  key={k.id}
                  data-testid="mazeret-kaydi-karti"
                  baslik={cocukAdi(k)}
                  alanlar={[
                    { etiket: K.tarih, deger: formatMazeretTarihAraligi(k.dateFrom, k.dateTo) },
                    { etiket: K.neden, deger: absenceReasonEtiket(k.reasonType) },
                    { etiket: K.aciklama, deger: <span className="line-clamp-3">{aciklamaMetni(k)}</span> },
                    { etiket: K.durum, deger: durumRozeti(k) },
                  ]}
                />
              ))}
            >
              {suzulmus.map((k) => (
                <tr
                  key={k.id}
                  data-testid="mazeret-kaydi-satiri"
                  className="border-b border-natural-border-subtle last:border-b-0"
                >
                  <td className={`${TABLO_HUCRE} whitespace-nowrap tabular-nums`}>
                    {formatMazeretTarihAraligi(k.dateFrom, k.dateTo)}
                  </td>
                  <td className={`${TABLO_HUCRE} whitespace-nowrap font-semibold`}>{cocukAdi(k)}</td>
                  <td className={`${TABLO_HUCRE} whitespace-nowrap`}>{absenceReasonEtiket(k.reasonType)}</td>
                  <td className={`${TABLO_HUCRE} max-w-md`}>
                    <span className="line-clamp-2 text-natural-text-secondary" title={k.description || undefined}>
                      {aciklamaMetni(k)}
                    </span>
                  </td>
                  <td className={TABLO_HUCRE}>{durumRozeti(k)}</td>
                </tr>
              ))}
            </VeriTablosu>
          )}
        </div>
      )}

      <MazeretKaydiDialog
        key={pencere.surum}
        open={pencere.acik}
        onOpenChange={(acik) => setPencere((onceki) => ({ ...onceki, acik }))}
        orgId={orgId as string}
        bugunIso={bugunIso}
      />
    </PageContainer>
  );
}
