import { Fragment } from 'react';
import { useParams, Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { MEAL_KEYS } from '@shared/reports';
import { PageContainer } from '../../components/layout/page-container';
import { Card, CardHeader, CardTitle, CardContent } from '../../components/ui/card';
import { Badge } from '../../components/ui/badge';
import { Avatar } from '../../components/ui/avatar';
import { Button } from '../../components/ui/button';
import { EmptyState } from '../../components/ui/empty-state';
import { Skeleton } from '../../components/ui/skeleton';
import {
  reportKeys,
  fetchChildReport,
  fetchChildReportList,
  getReportPhotoUrl,
  type ChildReportListItem,
} from '../../features/reports/api';
import { REPORTS_METIN, REPORT_DURUM_TONE } from '../../features/reports/messages';
import { RaporCikti } from '../../features/reports/components/rapor-cikti';
import { childrenKeys, fetchChildDetail } from '../../features/children/api';
import { formatTarih } from '../../features/children/messages';
import { useOrganization } from '../../hooks/use-organization';

// routes/reports/view.tsx — Görev 8: /reports/:childId/:date, salt-okunur
// günlük rapor görüntüleme (§11.2 #15). Erişim kontrolü RLS'tedir: satır
// gelmezse fetchChildReport `null` döner (api.ts: `.maybeSingle()` 0 satırı
// hataya çevirmez) ve bu, "rapor yok" EmptyState'ine düşer. Üç durum:
// yükleniyor (iskelet) / hata (+ Tekrar dene) / boş-veya-içerik.
export default function ReportViewPage() {
  const { childId, date } = useParams<{ childId: string; date: string }>();
  const { organization } = useOrganization();

  const orgId = organization?.organizationId;

  const query = useQuery({
    queryKey: reportKeys.childReport(orgId ?? 'yok', childId ?? 'yok', date ?? 'yok'),
    queryFn: () => fetchChildReport(orgId as string, childId as string, date as string),
    enabled: Boolean(orgId) && Boolean(childId) && Boolean(date),
  });

  // G30 Faz 4a BÖLÜM B (Opus kararı) — "Diğer Tarihler" arşivi. AYNI queryKey/
  // queryFn'i children/detail.tsx'in "Günlük Raporlar" sekmesiyle PAYLAŞIR
  // (reportKeys.childList, fetchChildReportList — TanStack cache ORTAK, iki
  // ekran arasında geçişte EK ağ isteği olmaz). Ana `query`'nin isPending/
  // isError gate'inin DIŞINDA (pano rol sorgularıyla AYNI "ikincil sorgu"
  // ilkesi) — sayfanın 3-durumu
  // (yükleniyor/hata/boş-veya-içerik) DEĞİŞMEDİ, bu blok kendi iç boş/dolu
  // durumunu KENDİ Card'ının içinde taşır.
  const archiveQuery = useQuery({
    queryKey: reportKeys.childList(orgId ?? 'yok', childId ?? 'yok'),
    queryFn: () => fetchChildReportList(orgId as string, childId as string),
    enabled: Boolean(orgId) && Boolean(childId),
  });
  // Y4-5b (F4) — çıktının sınıf satırı. Rapor verisi sınıf adı taşımaz; çocuk
  // detayının sorgusu (childrenKeys.detail — önbellek paylaşılır) ikincil sorgu
  // olarak okunur. Gelene dek / gelmezse çıktı sınıf satırı OLMADAN üretilir;
  // düğmeler bu sorguyu beklemez, hata iletisi çıkmaz.
  const childQuery = useQuery({
    queryKey: childrenKeys.detail(orgId ?? 'yok', childId ?? 'yok'),
    queryFn: () => fetchChildDetail(orgId as string, childId as string),
    enabled: Boolean(orgId) && Boolean(childId),
  });
  const sinifAdi = childQuery.data?.className ?? null;

  // Görüntülenen tarih zaten sayfanın ANA içeriği — arşiv listesi onu
  // TEKRARLAMAZ, yalnız "diğer" tarihleri gösterir.
  const digerTarihler = (archiveQuery.data ?? []).filter((item) => item.date !== date);

  if (query.isPending) {
    return (
      <PageContainer title={REPORTS_METIN.gorutuleme.baslik}>
        <div className="flex flex-col gap-4">
          <Skeleton className="h-9 w-full sm:w-64" />
          <Skeleton className="h-64 w-full" />
        </div>
      </PageContainer>
    );
  }

  if (query.isError) {
    return (
      <PageContainer title={REPORTS_METIN.gorutuleme.baslik}>
        <EmptyState
          title={REPORTS_METIN.hata.baslik}
          description={REPORTS_METIN.hata.aciklama}
          action={<Button onClick={() => void query.refetch()}>{REPORTS_METIN.hata.tekrarDene}</Button>}
        />
      </PageContainer>
    );
  }

  const report = query.data;

  if (!report) {
    return (
      <PageContainer title={REPORTS_METIN.gorutuleme.baslik}>
        <EmptyState
          title={REPORTS_METIN.gorutuleme.bos.baslik}
          description={REPORTS_METIN.gorutuleme.bos.aciklama}
        />
        <RaporArsivi
          childId={childId as string}
          digerTarihler={digerTarihler}
          yukleniyorMu={archiveQuery.isPending}
          hataMi={archiveQuery.isError}
        />
      </PageContainer>
    );
  }

  const { alanlar } = REPORTS_METIN;
  const fullName = `${report.firstName} ${report.lastName}`;
  const durum = report.publishedAt ? 'yayinlandi' : 'taslak';

  return (
    // Y4-5b (F8) — `data-print-govde`: "Yazdır / PDF" alanı (RaporCikti, body'ye
    // portal) DOM'dayken bu sayfanın tamamı kağıttan çekilir; düz Ctrl+P'de basılır.
    <PageContainer
      data-print-govde
      title={
        <span className="inline-flex items-center gap-3">
          {fullName}
          <Badge tone={REPORT_DURUM_TONE[durum]}>{REPORTS_METIN.rozet[durum]}</Badge>
        </span>
      }
      belgeBasligi={REPORTS_METIN.gorutuleme.baslik}
      description={formatTarih(report.date)}
      actions={
        <RaporCikti
          okulAdi={organization?.organization.name ?? ''}
          cocukAdi={fullName}
          sinif={sinifAdi}
          tarih={formatTarih(report.date)}
          rapor={report}
        />
      }
    >
      {!report.publishedAt ? (
        <p className="text-body text-semantic-warning">{REPORTS_METIN.gorutuleme.taslakUyarisi}</p>
      ) : null}

      <Card>
        <CardContent className="flex flex-col gap-6 p-6">
          <Alan
            label={alanlar.ruhHali}
            value={report.mood ? `${alanlar.ruhHaliEmoji[report.mood]} ${alanlar.ruhHaliSecenekleri[report.mood]}` : '—'}
          />

          <div className="flex flex-col gap-2">
            <p className="text-caption text-natural-text-muted">{alanlar.ogunler.baslik}</p>
            {/* G93-C-2 — küçük iki-sütunlu tablo yerine tanım listesi (`<dl>`):
                sabit satır/sütun yapısı taşımadığından her genişlikte AYNI
                işaretleme render edilir, kanca/kart dalı GEREKMEZ. */}
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 rounded-xl border border-natural-border-subtle p-4">
              {MEAL_KEYS.map((key) => {
                const level = report.meals[key];
                return (
                  <Fragment key={key}>
                    <dt className="text-body text-natural-text-muted">{alanlar.ogunler.etiketler[key]}</dt>
                    <dd className="text-body text-natural-text">
                      {level ? alanlar.ogunler.seviyeler[level] : alanlar.ogunler.secilmedi}
                    </dd>
                  </Fragment>
                );
              })}
            </dl>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Alan label={alanlar.uyku.baslik} value={formatUykuAraligi(report.napStart, report.napEnd)} />
            <Alan label={alanlar.tuvalet.sayi} value={report.toiletCount !== null ? String(report.toiletCount) : '—'} />
          </div>
          <Alan label={alanlar.tuvalet.not} value={report.toiletNotes ?? '—'} />
          <Alan label={alanlar.etkinlik} value={report.activities ?? '—'} />
          <Alan label={alanlar.ogretmenNotu} value={report.teacherNote ?? '—'} />

          <div className="flex flex-col gap-2">
            <p className="text-caption text-natural-text-muted">{alanlar.fotograflar}</p>
            {report.photoUrls.length > 0 ? (
              <div className="flex flex-wrap gap-3">
                {report.photoUrls.map((path, index) => (
                  <ReportPhotoThumb key={path} path={path} index={index} />
                ))}
              </div>
            ) : (
              <p className="text-body text-natural-text-secondary">—</p>
            )}
          </div>
        </CardContent>
      </Card>

      <RaporArsivi
        childId={childId as string}
        digerTarihler={digerTarihler}
        yukleniyorMu={archiveQuery.isPending}
        hataMi={archiveQuery.isError}
      />
    </PageContainer>
  );
}

// G30 Faz 4a BÖLÜM B (Opus kararı, §B0) — "Diğer Tarihler" arşivi. Veri
// KAYNAĞI mevcut fetchChildReportList (yeni API/rota/izin YOK, üstteki
// archiveQuery yorumuna bkz.) — çocuk detayının "Günlük Raporlar" sekmesiyle
// (routes/children/detail.tsx) AYNI satır kalıbı (mood emoji + tarih +
// yayın-durumu rozeti), bu ekranın tam-sayfa Card bağlamına taşınmış hali.
// Kendi durumlarını taşır: yükleniyor (iskelet) / hata (SESSİZCE gizlenir —
// `hataMi` true iken kart HİÇ render edilmez, "boş" mesajıyla KARIŞTIRILMAZ)
// / boş-veya-dolu — sayfanın ANA 3-durumuna (yükleniyor/hata/boş-ya-da-
// içerik) KARIŞMAZ (ikincil bir widget'ın hatası ana rapor içeriğinin önüne
// GEÇMEMELİ — Dikkat Gerektirenler İLE AYNI "ikincil sorgu
// asla bloklamaz" ilkesi).
function RaporArsivi({
  childId,
  digerTarihler,
  yukleniyorMu,
  hataMi,
}: {
  childId: string;
  digerTarihler: ChildReportListItem[];
  yukleniyorMu: boolean;
  hataMi: boolean;
}) {
  const K = REPORTS_METIN.gorutuleme.arsiv;
  if (hataMi) return null;
  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-display font-bold">{K.baslik}</CardTitle>
      </CardHeader>
      <CardContent>
        {yukleniyorMu ? (
          <div className="flex flex-col gap-2">
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
          </div>
        ) : digerTarihler.length === 0 ? (
          <EmptyState title={K.bos.baslik} description={K.bos.aciklama} />
        ) : (
          <ul className="flex flex-col gap-2">
            {digerTarihler.map((item) => {
              const durum = item.publishedAt ? 'yayinlandi' : 'taslak';
              return (
                <li key={item.date}>
                  <Link to={`/reports/${childId}/${item.date}`} className="block">
                    <Card interactive className="flex flex-row items-center justify-between gap-4 p-4 hover:bg-natural-cream">
                      <div className="flex items-center gap-3">
                        <span aria-hidden className="text-title">
                          {item.mood ? REPORTS_METIN.alanlar.ruhHaliEmoji[item.mood] : '—'}
                        </span>
                        <div className="flex flex-col">
                          <span className="text-body font-semibold text-natural-text">{formatTarih(item.date)}</span>
                          {item.mood ? (
                            <span className="text-caption text-natural-text-secondary">
                              {REPORTS_METIN.alanlar.ruhHaliSecenekleri[item.mood]}
                            </span>
                          ) : null}
                        </div>
                      </div>
                      <Badge tone={REPORT_DURUM_TONE[durum]}>{REPORTS_METIN.rozet[durum]}</Badge>
                    </Card>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

// Etiket + değer çifti — routes/attendance/history.tsx'teki `Alan`in AYNI
// kalıbı, bu ekranın tam-sayfa kart bağlamına ölçeklenmiş (children/detail.tsx
// `BilgiSatiri`yle AYNI ruh). `whitespace-pre-wrap` etkinlik/öğretmen notu
// gibi çok satırlı alanlarda satır sonlarını korur, tekil değerlerde
// (mood/uyku/tuvalet) etkisizdir.
function Alan({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-1">
      <p className="text-caption text-natural-text-muted">{label}</p>
      <p className="whitespace-pre-wrap text-body text-natural-text">{value}</p>
    </div>
  );
}

// "HH:MM - HH:MM" — her iki uç da boşsa "—" (uyku hiç kaydedilmemiş); tek uç
// boşsa o taraf yer tutucuya düşer (ör. yalnız başlangıç girilmiş).
function formatUykuAraligi(start: string | null, end: string | null): string {
  if (!start && !end) return '—';
  return `${start ?? '—'} - ${end ?? '—'}`;
}

// Tek fotoğraf küçük resmi — features/reports/components/report-photos.tsx'teki
// `ReportPhotoRow`la AYNI signed-url sorgu kalıbı (PRIVATE bucket, §8.5) ve
// AYNI query key (['report-photo-signed-url', path]) — yazma formuyla
// gösterim ekranı AYNI path için önbelleği PAYLAŞIR, gereksiz ikinci
// signed-url isteği çıkmaz. Salt-okunur: kaldırma aksiyonu YOK; "tıkla-büyüt"
// YOK (brief AYNEN — YAGNI).
function ReportPhotoThumb({ path, index }: { path: string; index: number }) {
  const signedUrlQuery = useQuery({
    queryKey: ['report-photo-signed-url', path],
    queryFn: () => getReportPhotoUrl(path),
  });

  return (
    <Avatar
      size="lg"
      src={signedUrlQuery.data ?? undefined}
      alt={`${REPORTS_METIN.alanlar.fotograflar} ${index + 1}`}
      fallback={REPORTS_METIN.foto.yukleniyorYedek}
    />
  );
}
