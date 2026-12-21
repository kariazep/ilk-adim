import { useState } from 'react';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router';
import { PageContainer } from '../../components/layout/page-container';
import { Card } from '../../components/ui/card';
import { ClassBadge } from '../../components/ui/class-badge';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import { EmptyState } from '../../components/ui/empty-state';
import { Skeleton } from '../../components/ui/skeleton';
import { Label } from '../../components/ui/label';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '../../components/ui/select';
import { classKeys, fetchClasses, type ClassSummary } from '../../features/classes/api';
import { CLASSES_METIN, formatDoluluk, isKapasiteAsimi } from '../../features/classes/messages';
import { ClassFormDialog } from '../../features/classes/components/class-form-dialog';
import { useOrganization } from '../../hooks/use-organization';
import { useLocations } from '../../hooks/use-locations';
import { useCariYil } from '../../features/academic-year/use-cari-yil';
import { kampusFiltresi, kampusAnahtari, kampusKolonuGorunur } from '../../features/locations/filter';
import { cn } from '../../lib/cn';

// G88 Dalga D — "Tüm yıllar" sentineli: Radix Select'te BOŞ DİZE sentinel
// KULLANILMAZ (G66 dersi, kampus-secici.tsx'teki 'all' kampüs sentineli İLE
// AYNI fikir).
const TUM_YILLAR = 'all';

// routes/classes/index.tsx — Görev 5: /classes. Üç durum (§10.3):
// yükleniyor (iskelet kartlar) / hata (+ Tekrar dene) / kart grid (boşsa
// eylemli boş durum). Başlık eylemi VE boş-durum eylemi AYNI ClassFormDialog örneğine
// (kontrollü open/onOpenChange) bağlanır. G15 Görev 4 (03 rapor Bulgu #25)
// — ikisi de "Sınıf Ekle" metnine birleşti (children/index.tsx İLE AYNI
// terminoloji); routes/children/index.tsx'teki AYNI desen tekrarlanır:
// başlık eylemi yalnız liste DOLUYKEN render edilir, aksi halde ekranda
// aynı isimli iki buton (erişilebilirlik ismi çakışması) birden görünürdü.
export default function ClassesPage() {
  const { organization } = useOrganization();
  const { locations, activeLocationId } = useLocations();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();

  const orgId = organization?.organizationId;

  // G88 Dalga D — hook KOŞULSUZ (erken dönüşlerden ÖNCE); `isPending`
  // sayfanın 4 durumunu ETKİLEMEZ, `yil` DAİMA gerçek bir değerdir (ayar
  // satırı yoksa bugünden türetilir — bkz. use-cari-yil.ts).
  const { yil: cariYil } = useCariYil(orgId);
  const yilParam = searchParams.get('yil');
  const seciliYil = yilParam ?? cariYil;
  const yilYazilabilir = seciliYil === TUM_YILLAR || seciliYil === cariYil;

  // G88 Dalga D — `placeholderData: keepPreviousData`: `seciliYil` (cari yıl
  // ayar satırı GEÇ gelip `useCariYil`in fallback'ten güncellendiği C1 yarışı
  // DAHİL) değişince queryKey de değişir; BUNUNSUZ TanStack anlık `isPending`e
  // döner ve sayfa İSKELET DALINA (`if (query.isPending)`) düşüp o an AÇIK olan
  // ClassFormDialog'u DA birlikte söker — `keepPreviousData` eski listeyi
  // ekranda tutar, yeni veri gelince yerini alır (
  // use-imlecli-liste.ts'teki AYNI kalıp, filtre değişince flicker önler).
  const query = useQuery({
    queryKey: classKeys.list(orgId ?? 'yok', kampusAnahtari(activeLocationId), seciliYil),
    queryFn: () =>
      fetchClasses(orgId as string, kampusFiltresi(activeLocationId), seciliYil === TUM_YILLAR ? undefined : seciliYil),
    enabled: Boolean(orgId),
    placeholderData: keepPreviousData,
  });

  // G88 Dalga D — yıl Select'inin seçenek listesi: TÜM yılları (academicYear
  // filtresiz) çeken AYRI, hafif bir sorgu. `isPending`/`isError` durumu
  // sayfanın 4 durumunu (iskelet/hata/boş/liste) ETKİLEMEZ — seçenekler
  // gelene dek Select yalnız cari yıl + "Tüm yıllar" gösterir (aşağıdaki
  // `yilSecenekleri` `cariYil`i DAİMA içerir). AYNI `keepPreviousData`
  // gerekçesi (yukarı) — kampüs değişince seçenek listesi de flicker'sız kalır.
  const yillarQuery = useQuery({
    queryKey: classKeys.yillar(orgId ?? 'yok', kampusAnahtari(activeLocationId)),
    queryFn: () => fetchClasses(orgId as string, kampusFiltresi(activeLocationId)),
    enabled: Boolean(orgId),
    placeholderData: keepPreviousData,
  });

  if (query.isPending) {
    return (
      <PageContainer title={CLASSES_METIN.liste.baslik}>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      </PageContainer>
    );
  }

  if (query.isError) {
    return (
      <PageContainer title={CLASSES_METIN.liste.baslik}>
        <EmptyState
          title={CLASSES_METIN.hata.baslik}
          description={CLASSES_METIN.hata.aciklama}
          action={<Button onClick={() => void query.refetch()}>{CLASSES_METIN.hata.tekrarDene}</Button>}
        />
      </PageContainer>
    );
  }

  const classes = query.data;
  // brief §Görev 5: mevcut sınıf sayısı % 6 + 1 → hep 1..6 aralığında.
  const colorIndex = (classes.length % 6) + 1;
  // G20 Faz 5A — kampüs kimlik pill'i YALNIZ "Tüm kampüsler" + 2+ kampüste
  // (belirli bir kampüs zaten seçiliyken tüm satırlar aynı kampüste olur,
  // pill GEREKSİZ — kampusKolonuGorunur, Faz 4C'nin salt `length > 1`
  // kuralından daha sıkı).
  const kampusGorunur = kampusKolonuGorunur(locations, activeLocationId);
  const kampusAdi = new Map(locations.map((l) => [l.id, l.name] as const));

  // G88 Dalga D — yıl Select'inin seçenekleri: cari yıl DAİMA dahil (sorgu
  // henüz çözülmemişken bile Select boş kalmasın), yillarQuery çözülünce
  // görülen TÜM akademik yıllarla birleşir (tekilleştirilip azalan sırada).
  const yilSecenekleri = Array.from(
    new Set([cariYil, ...(yillarQuery.data ?? []).map((c) => c.academicYear)]),
  )
    .sort()
    .reverse();

  function yilSec(deger: string) {
    const p = new URLSearchParams(searchParams);
    p.set('yil', deger);
    setSearchParams(p);
  }

  return (
    <PageContainer
      title={CLASSES_METIN.liste.baslik}
      description={CLASSES_METIN.liste.aciklama}
      actions={
        yilYazilabilir && classes.length > 0 ? (
          <Button onClick={() => setDialogOpen(true)}>{CLASSES_METIN.liste.yeniSinif}</Button>
        ) : undefined
      }
    >
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="classes-yil-secici">{CLASSES_METIN.yil.etiket}</Label>
        <Select value={seciliYil} onValueChange={yilSec}>
          <SelectTrigger id="classes-yil-secici" className="w-52">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={TUM_YILLAR}>{CLASSES_METIN.yil.tumYillar}</SelectItem>
            {yilSecenekleri.map((yil) => (
              <SelectItem key={yil} value={yil}>
                {yil}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {classes.length === 0 ? (
        <EmptyState
          title={CLASSES_METIN.liste.bos.baslik}
          description={CLASSES_METIN.liste.bos.aciklama}
          action={
            yilYazilabilir ? (
              <Button onClick={() => setDialogOpen(true)}>{CLASSES_METIN.liste.bos.eylem}</Button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {classes.map((sinif) => (
            <ClassCard
              key={sinif.id}
              sinif={sinif}
              locationName={kampusGorunur && sinif.locationId ? kampusAdi.get(sinif.locationId) : undefined}
              gecmisYil={sinif.academicYear !== cariYil}
            />
          ))}
        </div>
      )}
      {yilYazilabilir && orgId ? (
        <ClassFormDialog open={dialogOpen} onOpenChange={setDialogOpen} orgId={orgId} colorIndex={colorIndex} />
      ) : null}
    </PageContainer>
  );
}

// G20 Faz 4C — kampüs bir KİMLİK etiketidir (§9.4), Badge (semantic tone)
// KULLANILMAZ; accent pill sınıfları burada EKRAN-YEREL yazılır
// (YAGNI, kampus-secici.tsx'teki AYNI ilke).
// G20 Faz 5A — export EDİLDİ: kart açık gereği ("onu yeniden kullan, yeni
// ui/ bileşeni AÇMA") 5 liste ekranı (children/staff-members/fees/finance/
// lottery) bu AYNI bileşeni buradan İTHAL EDER — yeni bir components/ui/
// bileşeni AÇILMADI, tek kaynak burada kalır.
export function KampusRozeti({ children }: { children: string }) {
  return (
    <span className="inline-flex h-6 items-center rounded-lg bg-natural-accent/10 px-2 text-caption font-semibold text-natural-accent">
      {children}
    </span>
  );
}

function ClassCard({
  sinif,
  locationName,
  gecmisYil,
}: {
  sinif: ClassSummary;
  locationName?: string;
  gecmisYil: boolean;
}) {
  const asimi = isKapasiteAsimi(sinif.childCount, sinif.capacity);
  const ogretmenMetni =
    sinif.teachers.length > 0
      ? sinif.teachers.map((t) => t.fullName).join(', ')
      : CLASSES_METIN.detay.ogretmenler.atanmadi;

  return (
    <Link to={`/classes/${sinif.id}`} className="block">
      <Card interactive className="flex h-full flex-col gap-3 p-6 hover:bg-natural-cream">
        <div className="flex items-start justify-between gap-2">
          <ClassBadge colorIndex={sinif.colorIndex} name={sinif.name} />
          <div className="flex items-center gap-2">
            {locationName ? <KampusRozeti>{locationName}</KampusRozeti> : null}
            {gecmisYil ? <Badge tone="neutral">{CLASSES_METIN.yil.gecmisYil}</Badge> : null}
            {asimi ? <Badge tone="warning">{CLASSES_METIN.kapasiteAsimi}</Badge> : null}
          </div>
        </div>
        {sinif.ageGroup ? <p className="text-caption text-natural-text-secondary">{sinif.ageGroup}</p> : null}
        <p className="text-body text-natural-text">{formatDoluluk(sinif.childCount, sinif.capacity)}</p>
        <p
          className={cn(
            'text-caption',
            sinif.teachers.length === 0 ? 'text-natural-text-muted' : 'text-natural-text-secondary',
          )}
        >
          {ogretmenMetni}
        </p>
      </Card>
    </Link>
  );
}
