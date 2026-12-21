import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import { summarizeAttendance } from '@shared/attendance';
import { PageContainer } from '../../components/layout/page-container';
import { SEKME_GRUPLARI, grupSekmeleri } from '../../components/layout/sekme-katalogu';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import { Card } from '../../components/ui/card';
import { DisaAktarMenusu } from '../../components/ui/disa-aktar-menusu';
import { EmptyState } from '../../components/ui/empty-state';
import { UI_METIN } from '../../components/ui/messages';
import { SayfaSekmeleri } from '../../components/ui/sayfa-sekmeleri';
import { Skeleton } from '../../components/ui/skeleton';
import { Label } from '../../components/ui/label';
import { DatePicker } from '../../components/ui/date-picker';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '../../components/ui/select';
import { Avatar } from '../../components/ui/avatar';
import { basHarfler } from '../../components/layout/topbar';
import { classKeys, fetchClasses } from '../../features/classes/api';
import { attendanceKeys, fetchDailySheet, fetchGuardianNames, fetchContactNames } from '../../features/attendance/api';
import { ATTENDANCE_METIN, ATTENDANCE_DURUM_TONE, formatOzetEtiketi } from '../../features/attendance/messages';
import { yoklamaTanimiOlustur } from '../../features/attendance/disa-aktarim';
import { kampusCiktiEtiketi } from '../../features/locations/filter';
import { useLocations } from '../../hooks/use-locations';
import { useOrganization } from '../../hooks/use-organization';

// routes/attendance/history.tsx — Görev 6: /attendance/history, SALT-OKUNUR
// yoklama geçmişi. Sınıf Select + DatePicker (`disableFuture` —
// "max bugün") + özet çipleri /attendance (Görev 5) ile GÖRSEL TUTARLILIK
// için AYNI kalıp (aynı `attendanceKeys.daily` sorgusu, `summarizeAttendance`).
// Satırlar toggle/Detay YOK — Avatar+ad+durum Badge (`isaretsiz`→neutral) +
// geliş/çıkış saati + teslim alan KİŞİ ADI (öncelik: veli `fetchGuardianNames`
// → onaylı kişi `fetchContactNames`, G22 Faz 5 fix turu 2 bulgu 1 — İKİSİ DE
// toplu eşleme) + not, hepsi düz metin. Üç durum (§10.3): yükleniyor
// (sınıf listesi iskeleti) / hata (+Tekrar dene, İKİ katman: sınıf listesi VE
// günlük liste) / içerik — `bos.sinifYok` YERİNE kendi `gecmisSayfa.
// sinifSecilmedi` metni (o metin "yoklama ALMAK" fiiliyle kurulu, salt-okunur
// bu ekranda YANLIŞ olurdu). Durum→Badge tone eşlemesi (`ATTENDANCE_DURUM_TONE`)
// artık features/attendance/messages.ts'te (Görev 7 çocuk-detayı "Devam"
// sekmesiyle PAYLAŞILAN tek doğru kaynak — bu dosya kendi kopyasını TUTMAZ).

// ISO → "HH:mm" — attendance-detail-sheet.tsx'teki `isoToSaat`'ın AYNI kalıbı
// (dosya-yerel, export edilmiyor — kopyalanamaz). Boş/null değerde em-dash
// yer tutucu (children/routes/detail.tsx'teki '—' kalıbıyla AYNI, çeviri
// GEREKTİRMEZ).
function formatSaat(iso: string | null): string {
  return iso ? format(new Date(iso), 'HH:mm') : '—';
}

export default function AttendanceHistoryPage() {
  const { organization } = useOrganization();
  // G109 T7 — "Dışa aktar" çıktısının kampüs etiketi; hook'lar erken dönüşlerden ÖNCE çağrılır.
  const { locations } = useLocations();

  const orgId = organization?.organizationId;

  const [classId, setClassId] = useState<string | null>(null);
  const [date, setDate] = useState<Date>(() => new Date());

  const classesQuery = useQuery({
    queryKey: classKeys.list(orgId ?? 'yok'),
    queryFn: () => fetchClasses(orgId as string),
    enabled: Boolean(orgId),
  });

  const classes = useMemo(() => classesQuery.data ?? [], [classesQuery.data]);

  // /attendance (Görev 5) ile AYNI kalıp: tek sınıf varsa otomatik seçili.
  useEffect(() => {
    if (classId === null && classes.length === 1) {
      setClassId(classes[0].id);
    }
  }, [classes, classId]);

  const dateStr = format(date, 'yyyy-MM-dd');

  const dailyQuery = useQuery({
    queryKey: attendanceKeys.daily(orgId ?? 'yok', classId ?? 'yok', dateStr),
    queryFn: () => fetchDailySheet(orgId as string, classId as string, dateStr),
    enabled: Boolean(orgId) && Boolean(classId),
  });

  const rows = dailyQuery.data ?? [];
  const summary = summarizeAttendance(rows.map((row) => row.status));

  // Toplu veli adı çözümü — yalnız BU sayfadaki satırların GERÇEKTEN teslim
  // alınmış (pickedUpBy dolu) olanları için. `.sort()`: query-key hash'i
  // Set'in ekleme sırasına değil İÇERİĞE bağlı stabil kalsın diye (aynı id
  // kümesi hep AYNI anahtarı üretir).
  const guardianIds = Array.from(
    new Set(rows.map((row) => row.pickedUpBy).filter((id): id is string => id !== null)),
  ).sort();

  const guardianNamesQuery = useQuery({
    queryKey: ['org', orgId ?? 'yok', 'attendance', 'guardian-names', classId ?? 'yok', dateStr, guardianIds] as const,
    queryFn: () => fetchGuardianNames(orgId as string, guardianIds),
    // api.ts sözleşmesi ("boş ids sorgu atmaz") burada bir adım öteye
    // taşınır: hiç teslim-alan veli YOKSA sorgu hiç TETİKLENMEZ.
    enabled: Boolean(orgId) && Boolean(classId) && guardianIds.length > 0,
  });

  const guardianNames = guardianNamesQuery.data ?? {};

  // G22 Faz 5 fix turu 2 (bulgu 1) — guardianIds İLE AYNI kalıp, yalnız
  // `pickedUpByContact` (onaylı-kişi teslimi) için. ÖNCEDEN bu alan hiç
  // toplanmıyordu — contact-bazlı teslimler geçmişte '—' görünüyordu (devir
  // tutanağı EKSİK bildiriyordu).
  const contactIds = Array.from(
    new Set(rows.map((row) => row.pickedUpByContact).filter((id): id is string => id !== null)),
  ).sort();

  const contactNamesQuery = useQuery({
    queryKey: ['org', orgId ?? 'yok', 'attendance', 'contact-names', classId ?? 'yok', dateStr, contactIds] as const,
    queryFn: () => fetchContactNames(orgId as string, contactIds),
    enabled: Boolean(orgId) && Boolean(classId) && contactIds.length > 0,
  });

  const contactNames = contactNamesQuery.data ?? {};

  // G113 T8 — grup sayfası: H1 grup adıdır ("Yoklama"), sekme satırı hemen altında; "Geçmiş" sekmesi
  // bu sayfadır. Satır kancalardan SONRA, ilk erken dönüşten ÖNCE bir kez kurulur. Eski sayfa
  // başlığı anahtarı (`gecmisSayfa.baslik`) mesaj dosyasında kalır.
  const grupEtiketi = SEKME_GRUPLARI.yoklama.grupEtiket;
  const grupSekmeSatiri = (
    <SayfaSekmeleri
      sekmeler={grupSekmeleri('yoklama')}
      ariaLabel={UI_METIN.sayfaSekmeleri.aria(grupEtiketi)}
    />
  );

  if (classesQuery.isPending) {
    return (
      <PageContainer title={grupEtiketi} sekmeler={grupSekmeSatiri}>
        <div className="flex flex-col gap-3">
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-11 w-full" />
        </div>
      </PageContainer>
    );
  }

  if (classesQuery.isError) {
    return (
      <PageContainer title={grupEtiketi} sekmeler={grupSekmeSatiri}>
        <EmptyState
          title={ATTENDANCE_METIN.hata.baslik}
          description={ATTENDANCE_METIN.hata.aciklama}
          action={<Button onClick={() => void classesQuery.refetch()}>{ATTENDANCE_METIN.hata.tekrarDene}</Button>}
        />
      </PageContainer>
    );
  }

  if (classes.length === 0) {
    return (
      <PageContainer title={grupEtiketi} sekmeler={grupSekmeSatiri}>
        <EmptyState
          title={ATTENDANCE_METIN.gecmisSayfa.sinifSecilmedi.baslik}
          description={ATTENDANCE_METIN.gecmisSayfa.sinifSecilmedi.aciklama}
        />
      </PageContainer>
    );
  }

  // G109 T7 — "Dışa aktar" menüsünün tanımı: hook'suz düz nesne (erken dönüşlerden sonra kurulur,
  // hook sırasını bozmaz). Bu ekran kampüse göre SÜZÜLMEZ (tüm sınıflar gelir), bu yüzden çıktının
  // kampüs etiketi seçili sınıfın kampüsüdür; tarih, sorgulanan `dateStr` günüdür (UTC gece
  // yarısı olarak geçer, İstanbul takvim günü olarak biçimlenir — cihazın saat diliminden bağımsız).
  const seciliSinif = classes.find((c) => c.id === classId);
  const disaAktarimTanimi = yoklamaTanimiOlustur({
    okulAdi: organization?.organization.name ?? '',
    logoUrl: organization?.organization.logoUrl ?? null,
    kampusEtiketi: seciliSinif?.locationId ? kampusCiktiEtiketi(locations, seciliSinif.locationId) : undefined,
    rows,
    guardianNames,
    contactNames,
    sinifAdi: seciliSinif?.name ?? '',
    tarih: new Date(`${dateStr}T00:00:00Z`),
  });

  return (
    <PageContainer
      title={grupEtiketi}
      description={ATTENDANCE_METIN.gecmisSayfa.aciklama}
      sekmeler={grupSekmeSatiri}
      actions={
        <>
          {/* Başlıkta tek eylem 'Dışa aktar' menüsüdür (bugünkü yoklama sekme satırındaki Bugün sekmesidir — K-G113-15).
              Çıktı teslim alan veli / kişi adlarını da taşır; bu ad sorguları
              çözülmeden tetik açılmaz. Burada `isLoading` kullanılır, `isPending` DEĞİL: teslim alan
              yokken ad sorgusu `enabled: false` olur ve TanStack Query v5'te böyle bir sorgu kalıcı
              `isPending: true` (ama `isLoading: false`) döner — `isPending` menüyü sonsuza dek
              kapatırdı. Yoklama ya da ad sorgularından biri hata verirse tetik kapalı kalır ve
              ipucu "Veriler yüklenemedi" olur ("kayıt yok" yanıltıcı olurdu: kayıt var olabilir,
              okunamadı). */}
          <DisaAktarMenusu
            tanim={disaAktarimTanimi}
            disabled={
              !classId ||
              dailyQuery.isPending ||
              rows.length === 0 ||
              guardianNamesQuery.isLoading ||
              contactNamesQuery.isLoading ||
              dailyQuery.isError ||
              guardianNamesQuery.isError ||
              contactNamesQuery.isError
            }
            disabledNedeni={
              !classId
                ? ATTENDANCE_METIN.disaAktar.sinifSecilmedi
                : dailyQuery.isPending || guardianNamesQuery.isLoading || contactNamesQuery.isLoading
                  ? UI_METIN.disaAktar.yukleniyor
                  : dailyQuery.isError || guardianNamesQuery.isError || contactNamesQuery.isError
                    ? UI_METIN.disaAktar.yuklenemedi
                    : UI_METIN.disaAktar.bos
            }
          />
        </>
      }
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end sm:gap-4">
        <div className="flex flex-col gap-1">
          <Label htmlFor="gecmis-sinif">{ATTENDANCE_METIN.kontroller.sinif}</Label>
          {/* value hep TANIMLI — /attendance/index.tsx'teki AYNI gerekçe
              (Radix controlled/uncontrolled geçişi, boş sentinel ''). */}
          <Select value={classId ?? ''} onValueChange={setClassId}>
            <SelectTrigger id="gecmis-sinif" aria-label={ATTENDANCE_METIN.kontroller.sinif} className="w-full sm:w-56">
              <SelectValue placeholder={ATTENDANCE_METIN.kontroller.sinifSecEtiket} />
            </SelectTrigger>
            <SelectContent>
              {classes.map((sinif) => (
                <SelectItem key={sinif.id} value={sinif.id}>
                  {sinif.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-col gap-1">
          <Label htmlFor="gecmis-tarih">{ATTENDANCE_METIN.kontroller.tarih}</Label>
          <DatePicker
            id="gecmis-tarih"
            value={date}
            onChange={(next) => {
              if (next) setDate(next);
            }}
            disableFuture
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge tone="success">{formatOzetEtiketi(ATTENDANCE_METIN.durum.present, summary.present)}</Badge>
          <Badge tone="danger">{formatOzetEtiketi(ATTENDANCE_METIN.durum.absent, summary.absent)}</Badge>
          <Badge tone="warning">{formatOzetEtiketi(ATTENDANCE_METIN.durum.late, summary.late)}</Badge>
          <Badge tone="info">{formatOzetEtiketi(ATTENDANCE_METIN.durum.excused, summary.excused)}</Badge>
          <Badge tone="neutral">{formatOzetEtiketi(ATTENDANCE_METIN.durum.isaretsiz, summary.unmarked)}</Badge>
        </div>
      </div>

      {!classId ? (
        <EmptyState
          title={ATTENDANCE_METIN.gecmisSayfa.sinifSecilmedi.baslik}
          description={ATTENDANCE_METIN.gecmisSayfa.sinifSecilmedi.aciklama}
        />
      ) : dailyQuery.isPending ? (
        <div className="flex flex-col gap-2">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      ) : dailyQuery.isError ? (
        <EmptyState
          title={ATTENDANCE_METIN.hata.baslik}
          description={ATTENDANCE_METIN.hata.aciklama}
          action={<Button onClick={() => void dailyQuery.refetch()}>{ATTENDANCE_METIN.hata.tekrarDene}</Button>}
        />
      ) : rows.length === 0 ? (
        <EmptyState title={ATTENDANCE_METIN.bos.cocukYok.baslik} description={ATTENDANCE_METIN.bos.cocukYok.aciklama} />
      ) : (
        <ul className="flex flex-col gap-2">
          {rows.map((row) => {
            const fullName = `${row.firstName} ${row.lastName}`;
            // G22 Faz 5 fix turu 2 (bulgu 1) — düşme zinciri: veli adı →
            // onaylı-kişi adı → '—'. `pickedUpBy`/`pickedUpByContact` save_
            // attendance RPC'sinde KARŞILIKLI DIŞLAMALI (ikisi birden DOLU
            // olamaz, features/attendance/api.ts `SaveAttendanceEntryInput` yorum notu) — zincir yine de İKİSİNİ DE
            // sırayla dener (savunmacı, veri bütünlüğü varsayımına BAĞIMLI
            // KALMAZ).
            const veliAdi = row.pickedUpBy
              ? (guardianNames[row.pickedUpBy] ?? '—')
              : row.pickedUpByContact
                ? (contactNames[row.pickedUpByContact] ?? '—')
                : '—';
            return (
              // G28 Adım 4 Tur 2 · C2 — liste semantiği (<li>) BOZULMADAN
              // korunur; kart-kroması <li>'nin TEK çocuğu olan Card'a taşındı.
              <li key={row.childId}>
                <Card className="flex flex-wrap items-center gap-4 p-3">
                  <div className="flex min-w-0 items-center gap-3 sm:w-52">
                    <Avatar size="sm" alt={fullName} fallback={basHarfler(fullName)} />
                    <span className="truncate text-body text-natural-text">{fullName}</span>
                  </div>
                  <Badge tone={row.status ? ATTENDANCE_DURUM_TONE[row.status] : 'neutral'}>
                    {ATTENDANCE_METIN.durum[row.status ?? 'isaretsiz']}
                  </Badge>
                  <Alan label={ATTENDANCE_METIN.detay.gelisSaati} value={formatSaat(row.checkInAt)} />
                  <Alan label={ATTENDANCE_METIN.detay.cikisSaati} value={formatSaat(row.checkOutAt)} />
                  <Alan label={ATTENDANCE_METIN.detay.teslimVeli} value={veliAdi} />
                  <Alan label={ATTENDANCE_METIN.detay.not} value={row.note ?? '—'} />
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </PageContainer>
  );
}

// Satırdaki tek bir alan (etiket + değer) — children/detail.tsx'teki
// BilgiSatiri'nin AYNI kalıbı, bu listeye özgü daha kompakt ölçekle (o
// bileşen tam sayfa detay kartı için, bu bir liste satırının İÇİNDE).
function Alan({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-caption text-natural-text-muted">{label}</span>
      <span className="text-caption font-semibold text-natural-text">{value}</span>
    </div>
  );
}
