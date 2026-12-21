import { useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { ClassFormInput } from '@shared/classes';
import { PageContainer } from '../../components/layout/page-container';
import { Card, CardHeader, CardTitle, CardContent } from '../../components/ui/card';
import { ClassBadge } from '../../components/ui/class-badge';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import { EmptyState } from '../../components/ui/empty-state';
import { Skeleton } from '../../components/ui/skeleton';
import { ConfirmDialog } from '../../components/ui/confirm-dialog';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '../../components/ui/select';
import { toast } from '../../components/ui/toast';
import { DisaAktarMenusu } from '../../components/ui/disa-aktar-menusu';
import { UI_METIN } from '../../components/ui/messages';
import {
  classKeys,
  fetchClassDetail,
  deleteClass,
  assignTeacher,
  removeTeacher,
  fetchTeacherOptions,
} from '../../features/classes/api';
import { ClassFormDialog } from '../../features/classes/components/class-form-dialog';
import { TelefonListesiModal } from '../../features/classes/components/telefon-listesi-modal';
import { CLASSES_METIN, formatDoluluk, isKapasiteAsimi, mapClassError } from '../../features/classes/messages';
import { sinifTanimiOlustur } from '../../features/classes/disa-aktarim';
// Görev 9 — "Sınıfın Çocukları" bölümü features/children'ın okuma katmanını
// (fetchChildrenPage/childrenKeys/childAge) ve yaş biçimleyicisini
// (formatYas) tüketir; bölüm metinleri (başlık/boş durum/eylemler) yine de
// CLASSES_METIN'de kalır (mesaj dosyasındaki karar notuyla AYNI gerekçe).
import { childrenKeys, fetchChildrenPage, childAge } from '../../features/children/api';
import { formatYas } from '../../features/children/messages';
import { kampusCiktiEtiketi } from '../../features/locations/filter';
import { useLocations } from '../../hooks/use-locations';
import { useOrganization } from '../../hooks/use-organization';

// routes/classes/detail.tsx — Görev 6: /classes/:classId. Üç durum
// (§10.3): yükleniyor (iskelet) / hata (+ Tekrar dene) / içerik (bilgi
// kartları + öğretmenler + işlem butonları). Tek kayıt ekranı olduğundan
// classes/index.tsx'teki gibi ayrı bir "boş" dalı YOK — satır bulunamazsa
// (silinmiş/yanlış id) fetchClassDetail zaten hata fırlatır (`.single()`),
// bu da hata dalına düşer.
export default function ClassDetailPage() {
  const { classId } = useParams<{ classId: string }>();
  const { organization } = useOrganization();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  // G109 T10 — "Dışa aktar" raporundaki kampüs etiketi. Hook'lar erken dönüşlerden ÖNCE
  // çağrılır (yükleniyor / hata dalları aşağıdadır).
  const { locations } = useLocations();

  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [telefonListesiOpen, setTelefonListesiOpen] = useState(false);
  const [selectedTeacherId, setSelectedTeacherId] = useState<string | undefined>(undefined);

  const orgId = organization?.organizationId;
  const varOlanKosullar = Boolean(orgId) && Boolean(classId);

  const query = useQuery({
    queryKey: classKeys.detail(orgId ?? 'yok', classId ?? 'yok'),
    queryFn: () => fetchClassDetail(orgId as string, classId as string),
    enabled: varOlanKosullar,
  });

  const teacherOptionsQuery = useQuery({
    queryKey: classKeys.teacherOptions(orgId ?? 'yok'),
    queryFn: () => fetchTeacherOptions(orgId as string),
    enabled: varOlanKosullar,
  });

  // "Sınıfın Çocukları" bölümü — İLK sayfa (25), cursor YOK: G4 keyset
  // sayfalamasının burada tam infinite-scroll'a gerek yok, 25'ten fazlası
  // için "Tümünü çocuk listesinde gör" düz linki (nextCursor doluysa)
  // yeterli — orkestra kararı (task-9 context notu, brief'teki "/children?
  // class=..." linkini EZER: /children listesi filtresi URL'den okumuyor).
  const childrenFilters = { search: '', classId: classId ?? null, status: null };
  const childrenQuery = useQuery({
    queryKey: childrenKeys.list(orgId ?? 'yok', childrenFilters),
    queryFn: () => fetchChildrenPage(orgId as string, childrenFilters, null),
    enabled: varOlanKosullar,
  });

  const deleteMutation = useMutation({
    mutationFn: () => deleteClass(orgId as string, classId as string),
    onSuccess: () => {
      toast.success(CLASSES_METIN.sil.basarili);
      void queryClient.invalidateQueries({ queryKey: classKeys.list(orgId as string) });
      navigate('/classes');
    },
    onError: () => {
      toast.error(CLASSES_METIN.hata.genel);
    },
  });

  const assignMutation = useMutation({
    mutationFn: (staffId: string) => assignTeacher(orgId as string, classId as string, staffId),
    onSuccess: () => {
      // İnceleme düzeltmesi (Important) — /classes liste kartı da öğretmen
      // adlarını gösterir (ClassCard); yalnız detail invalidate edilirse
      // atama sonrası listeye dönüşte ad bir sonraki doğal refetch'e kadar
      // BAYAT kalır. HEM detail HEM list invalidate edilir (global kısıt:
      // "ilgili key'ler invalidate edilir + SPY-kilitli").
      void queryClient.invalidateQueries({ queryKey: classKeys.detail(orgId as string, classId as string) });
      void queryClient.invalidateQueries({ queryKey: classKeys.list(orgId as string) });
      setSelectedTeacherId(undefined);
    },
    onError: (error) => {
      toast.error(mapClassError(error));
    },
  });

  const removeMutation = useMutation({
    mutationFn: (staffId: string) => removeTeacher(orgId as string, classId as string, staffId),
    onSuccess: () => {
      // assignMutation'daki AYNI gerekçe — kaldırma da liste kartındaki
      // öğretmen adını değiştirir.
      void queryClient.invalidateQueries({ queryKey: classKeys.detail(orgId as string, classId as string) });
      void queryClient.invalidateQueries({ queryKey: classKeys.list(orgId as string) });
    },
    onError: (error) => {
      toast.error(mapClassError(error));
    },
  });

  if (query.isPending) {
    return (
      <PageContainer title={CLASSES_METIN.liste.baslik}>
        <div className="flex flex-col gap-4">
          <Skeleton className="h-9 w-48" />
          <div className="grid gap-4 sm:grid-cols-3">
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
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

  const sinif = query.data;
  const asimi = isKapasiteAsimi(sinif.childCount, sinif.capacity);
  const editDefaultValues: ClassFormInput = {
    name: sinif.name,
    ageGroup: sinif.ageGroup ?? '',
    capacity: sinif.capacity ?? undefined,
    academicYear: sinif.academicYear,
    shift: sinif.shift,
    locationId: sinif.locationId ?? null,
  };
  // Y4-7 F6 — açılır liste: sınıfın kampüsündeki (sınıfın kampüsü biliniyorsa) ve henüz
  // atanmamış öğretmen personel.
  const atananIdSeti = new Set(sinif.teachers.map((t) => t.staffId));
  const atanmamisOgretmenler = (teacherOptionsQuery.data ?? []).filter(
    (t) => !atananIdSeti.has(t.staffId) && (!sinif.locationId || t.locationId === sinif.locationId),
  );
  // G109 T10 — Excel / CSV / PDF tanımı DÜZ nesnedir (useMemo yok: hook'lar erken dönüşlerden önce
  // çağrılır, tanım yalnız hazır dalda kurulur; menü tanımı tıklama anında okur). Rapora ekrandaki
  // ilk sayfa değil sınıfın TÜM öğrencileri girer; kampüs etiketi sınıfın kendi kampüsüdür.
  const disaAktarimTanimi = sinifTanimiOlustur({
    orgId: orgId as string,
    okulAdi: organization?.organization.name ?? '',
    logoUrl: organization?.organization.logoUrl ?? null,
    kampusEtiketi: sinif.locationId ? kampusCiktiEtiketi(locations, sinif.locationId) : undefined,
    sinif,
  });

  return (
    <PageContainer
      title={<ClassBadge colorIndex={sinif.colorIndex} name={sinif.name} className="h-8 px-3 text-body" />}
      belgeBasligi={CLASSES_METIN.detay.belgeBasligi}
      actions={
        <>
          <Button variant="secondary" onClick={() => setEditOpen(true)}>
            {CLASSES_METIN.detay.duzenle}
          </Button>
          <Button variant="dangerSecondary" onClick={() => setDeleteOpen(true)}>
            {CLASSES_METIN.detay.sinifiSil}
          </Button>
          <Button variant="secondary" onClick={() => setTelefonListesiOpen(true)}>
            {CLASSES_METIN.telefonListesi.dugme}
          </Button>
          {/* G109 T10 — Başlıkta primary eylem yok: menü Düzenle ve Sınıfı Sil düğmelerinin SAĞINDA, en sondadır. Öğrenci
              sorgusu hata verirse tetik kapalı kalır ve ipucu "Veriler yüklenemedi" olur ("kayıt
              yok" yanıltıcı olurdu: öğrenci var olabilir, okunamadı). */}
          <DisaAktarMenusu
            tanim={disaAktarimTanimi}
            disabled={childrenQuery.isPending || childrenQuery.isError || (childrenQuery.data?.rows.length ?? 0) === 0}
            disabledNedeni={
              childrenQuery.isPending
                ? UI_METIN.disaAktar.yukleniyor
                : childrenQuery.isError
                  ? UI_METIN.disaAktar.yuklenemedi
                  : UI_METIN.disaAktar.bos
            }
          />
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="flex flex-col gap-1 p-6">
          <p className="text-caption text-natural-text-muted">{CLASSES_METIN.detay.bilgi.yasGrubu}</p>
          <p className="text-body font-semibold text-natural-text">{sinif.ageGroup ?? '—'}</p>
        </Card>
        <Card className="flex flex-col gap-1 p-6">
          <p className="text-caption text-natural-text-muted">{CLASSES_METIN.detay.bilgi.egitimYili}</p>
          <p className="text-body font-semibold text-natural-text">{sinif.academicYear}</p>
        </Card>
        <Card className="flex flex-col gap-1 p-6">
          <p className="text-caption text-natural-text-muted">{CLASSES_METIN.detay.bilgi.doluluk}</p>
          <div className="flex items-center gap-2">
            <p className="text-body font-semibold text-natural-text">
              {formatDoluluk(sinif.childCount, sinif.capacity)}
            </p>
            {asimi ? <Badge tone="warning">{CLASSES_METIN.kapasiteAsimi}</Badge> : null}
          </div>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="font-display font-bold">{CLASSES_METIN.detay.ogretmenler.baslik}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {sinif.teachers.length === 0 ? (
            <p className="text-body text-natural-text-muted">{CLASSES_METIN.detay.ogretmenler.atanmadi}</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {sinif.teachers.map((teacher) => (
                <li key={teacher.staffId} className="flex items-center justify-between gap-2">
                  <span className="text-body text-natural-text">{teacher.fullName}</span>
                  <Button
                    variant="ghost"
                    size="md"
                    loading={removeMutation.isPending && removeMutation.variables === teacher.staffId}
                    onClick={() => removeMutation.mutate(teacher.staffId)}
                  >
                    {CLASSES_METIN.detay.ogretmenler.kaldir}
                  </Button>
                </li>
              ))}
            </ul>
          )}

          {teacherOptionsQuery.isSuccess ? (
            atanmamisOgretmenler.length === 0 ? (
              <p className="text-caption text-natural-text-muted">
                {CLASSES_METIN.detay.ogretmenler.secBos}{' '}
                <Link
                  to="/staff"
                  className="text-natural-accent underline-offset-4 hover:underline"
                >
                  {CLASSES_METIN.detay.ogretmenler.secBosLink}
                </Link>
              </p>
            ) : (
              <div className="flex items-center gap-2">
                <Select value={selectedTeacherId} onValueChange={setSelectedTeacherId}>
                  <SelectTrigger
                    aria-label={CLASSES_METIN.detay.ogretmenler.secEtiket}
                    className="max-w-xs"
                  >
                    <SelectValue placeholder={CLASSES_METIN.detay.ogretmenler.secEtiket} />
                  </SelectTrigger>
                  <SelectContent>
                    {atanmamisOgretmenler.map((teacher) => (
                      <SelectItem key={teacher.staffId} value={teacher.staffId}>
                        {teacher.fullName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button
                  size="md"
                  disabled={!selectedTeacherId}
                  loading={assignMutation.isPending}
                  onClick={() => {
                    if (selectedTeacherId) assignMutation.mutate(selectedTeacherId);
                  }}
                >
                  {CLASSES_METIN.detay.ogretmenler.ata}
                </Button>
              </div>
            )
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle className="font-display font-bold">{CLASSES_METIN.detay.cocuklar.baslik}</CardTitle>
          <Button size="sm" onClick={() => navigate('/children/new', { state: { classId } })}>
            {CLASSES_METIN.detay.cocuklar.ekle}
          </Button>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {childrenQuery.data && childrenQuery.data.rows.length === 0 ? (
            <p className="text-body text-natural-text-muted">{CLASSES_METIN.detay.cocuklar.bos}</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {(childrenQuery.data?.rows ?? []).map((child) => (
                <li key={child.id} className="flex items-center justify-between gap-2">
                  <Link
                    to={`/children/${child.id}`}
                    className="text-body text-natural-text underline-offset-4 hover:underline"
                  >
                    {child.firstName} {child.lastName}
                  </Link>
                  <span className="text-caption text-natural-text-muted">
                    {formatYas(childAge(child.birthDate))}
                  </span>
                </li>
              ))}
            </ul>
          )}

          {childrenQuery.data?.nextCursor ? (
            <Link to="/children" className="text-caption text-natural-accent underline-offset-4 hover:underline">
              {CLASSES_METIN.detay.cocuklar.tumunuGor}
            </Link>
          ) : null}
        </CardContent>
      </Card>

      {orgId && classId ? (
        <TelefonListesiModal
          open={telefonListesiOpen}
          onOpenChange={setTelefonListesiOpen}
          orgId={orgId}
          classId={classId}
          sinifAdi={sinif.name}
          okulAdi={organization?.organization.name ?? ''}
          logoUrl={organization?.organization.logoUrl ?? null}
          kampusEtiketi={sinif.locationId ? kampusCiktiEtiketi(locations, sinif.locationId) : undefined}
        />
      ) : null}

      {orgId && classId ? (
        <>
          <ClassFormDialog
            open={editOpen}
            onOpenChange={setEditOpen}
            orgId={orgId}
            classId={classId}
            defaultValues={editDefaultValues}
          />
          <ConfirmDialog
            open={deleteOpen}
            onOpenChange={setDeleteOpen}
            title={CLASSES_METIN.sil.baslik}
            description={CLASSES_METIN.sil.aciklama}
            confirmLabel={CLASSES_METIN.sil.onayla}
            tone="danger"
            loading={deleteMutation.isPending}
            onConfirm={() => deleteMutation.mutate()}
          />
        </>
      ) : null}
    </PageContainer>
  );
}
