import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocation, useNavigate, useParams } from 'react-router';
import type { ChildFormInput } from '@shared/children';
import { PageContainer } from '../../components/layout/page-container';
import { EmptyState } from '../../components/ui/empty-state';
import { Skeleton } from '../../components/ui/skeleton';
import { Button } from '../../components/ui/button';
import { toast } from '../../components/ui/toast';
import { ChildForm, type ChildFormClassOption } from '../../features/children/components/child-form';
import { VasiBelgeAdimiDialog } from '../../features/children/components/vasi-belge-adimi-dialog';
import { childrenKeys, fetchChildDetail, upsertChild, type UpsertChildPayload } from '../../features/children/api';
import { CHILDREN_METIN, mapChildError } from '../../features/children/messages';
import { classKeys, fetchClasses } from '../../features/classes/api';
import { useOrganization } from '../../hooks/use-organization';

// routes/children/form.tsx — Görev 7: /children/new + /children/:childId/edit
// AYNI bileşen (childId varlığına göre create/edit ayrımı — tam sayfa rota,
// classes/detail.tsx'teki dialog-içi düzenlemeden FARKLI: veli listesi +
// foto bölümü dialog'a sığmayacak kadar büyük, brief kararı).
//
// KARAR (görev üstündeki orkestra notu — brief taslağının "kaydet → edit
// sayfasına yönlen" cümlesini EZER): create başarısında DETAYA
// (`/children/:id`) gidilir, `/children/:id/edit`'e DEĞİL. photo-section
// (KVKK foto bölümü) bu formun edit modunda zaten kullanılabilir; Görev 8
// AYNI bileşeni /children/:childId detay sayfasında yeniden monte eder.
//
// Üç durum (§10.3): yükleniyor (yalnız edit modu — fetchChildDetail;
// create modunda statik defaultValues olduğundan sorgu YOK) / hata (yalnız
// edit modu, + Tekrar dene) / form. classesQuery ChildrenPage'teki AYNI
// gerekçeyle KENDİ durumunu BLOKLAMAZ (sınıf seçenekleri boş gelirse Select
// boş açılır, form yine kullanılabilir).
//
// classId önseçimi (Görev 9 — sınıf detayından "Çocuk Ekle", henüz
// yazılmadı): `location.state?.classId`, login.tsx'teki `location.state?.from`
// İLE AYNI kalıp (yalnız create modunda okunur).
export default function ChildFormPage() {
  const { organization } = useOrganization();
  const navigate = useNavigate();
  const location = useLocation();
  const { childId } = useParams<{ childId: string }>();
  const queryClient = useQueryClient();

  const orgId = organization?.organizationId;
  const isEdit = Boolean(childId);
  const preselectedClassId = (location.state as { classId?: string } | null)?.classId;

  // G22 Faz 5 (task-5-brief §2) — kayıt (create/edit) başarılı olduktan
  // sonra, payload'da bir vasi satırı varsa, belge yükleme adımı SUNULUR
  // (VasiBelgeAdimiDialog KENDİSİ dolu/eksik ayrımını tazeden veriyle
  // YAPAR — burada yalnız "sorulmalı mı" kapısı: gönderilen satırlar
  // arasında relation==='vasi' var mı). null = adım kapalı/gösterilmiyor.
  const [belgeAdimiChildId, setBelgeAdimiChildId] = useState<string | null>(null);

  const classesQuery = useQuery({
    queryKey: classKeys.list(orgId ?? 'yok'),
    queryFn: () => fetchClasses(orgId as string),
    enabled: Boolean(orgId),
  });

  const detailQuery = useQuery({
    queryKey: childrenKeys.detail(orgId ?? 'yok', childId ?? 'yok'),
    queryFn: () => fetchChildDetail(orgId as string, childId as string),
    enabled: Boolean(orgId) && isEdit,
  });

  const mutation = useMutation({
    mutationFn: async (values: ChildFormInput) => {
      const payload: UpsertChildPayload = { ...values, organizationId: orgId as string, childId };
      const id = await upsertChild(payload);
      return { id, guardians: payload.guardians };
    },
    onSuccess: ({ id, guardians }) => {
      toast.success(isEdit ? CHILDREN_METIN.form.basariliGuncelle : CHILDREN_METIN.form.basariliOlustur);
      if (orgId) {
        // childrenKeys.list(orgId, filters) filtrelere göre değişir — bu
        // rotada aktif filtre YOK, bu yüzden ÖNEK (prefix) anahtarla
        // invalidate edilir: TanStack Query varsayılanı (`exact` verilmezse)
        // verilen diziyle BAŞLAYAN tüm sorguları eşler — /children'daki her
        // filtre kombinasyonu tek çağrıyla tazelenir.
        void queryClient.invalidateQueries({ queryKey: ['org', orgId, 'children', 'list'] });
        if (isEdit && childId) {
          void queryClient.invalidateQueries({ queryKey: childrenKeys.detail(orgId, childId) });
        }
      }
      // G22 Faz 5 (task-5-brief §2) — vasi satırı VARSA belge adımı açılır
      // (navigasyon ERTELENİR, dialog kapanınca/atlanınca yapılır aşağıda);
      // yoksa AYNEN eski davranış (doğrudan detaya git).
      const hadVasi = guardians.some((g) => g.relation === 'vasi');
      if (hadVasi) {
        setBelgeAdimiChildId(id);
      } else {
        navigate(`/children/${id}`);
      }
    },
    onError: (error: unknown) => {
      toast.error(mapChildError(error));
    },
  });

  if (isEdit && detailQuery.isPending) {
    return (
      <PageContainer title={CHILDREN_METIN.form.baslikDuzenle}>
        <div className="flex flex-col gap-3">
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-11 w-full" />
        </div>
      </PageContainer>
    );
  }

  if (isEdit && detailQuery.isError) {
    return (
      <PageContainer title={CHILDREN_METIN.form.baslikDuzenle}>
        <EmptyState
          title={CHILDREN_METIN.hata.baslik}
          description={CHILDREN_METIN.hata.aciklama}
          action={<Button onClick={() => void detailQuery.refetch()}>{CHILDREN_METIN.hata.tekrarDene}</Button>}
        />
      </PageContainer>
    );
  }

  const classOptions: ChildFormClassOption[] = (classesQuery.data ?? []).map((sinif) => ({
    id: sinif.id,
    name: sinif.name,
    childCount: sinif.childCount,
    capacity: sinif.capacity,
  }));

  const detail = detailQuery.data;

  const defaultValues: Partial<ChildFormInput> =
    isEdit && detail
      ? {
          firstName: detail.firstName,
          lastName: detail.lastName,
          birthDate: detail.birthDate,
          gender: (detail.gender ?? undefined) as ChildFormInput['gender'],
          classId: detail.classId ?? '',
          status: detail.status,
          photoConsent: detail.photoConsent,
          // G45 Faz 3 Görev 3 düzeltme turu 1 (K-G45-13) — C1 KAPISI: form
          // artık `specialEducation`'ı HER ZAMAN gönderiyor (child-form.tsx),
          // bu yüzden mevcut değer BURADAN yüklenmezse her kayıt true bayrağını
          // sessizce false'a çekerdi (ChildDetail.specialEducation yorumu AYNEN).
          specialEducation: detail.specialEducation,
          // G22 Faz 5 — guardians-form.tsx artık gerçek alanları render
          // ediyor; prefill ChildGuardianDetail'in TÜM karşılık gelen
          // alanlarını taşımalı (ÖNCEDEN yalnız isLegalRepresentative/
          // receivesNotifications aktarılıyordu — task-4-report.md'nin
          // "mekanik zorunlu dokunuş"u, o zaman form alanları YOKTU).
          // emergencyPriority/notes/address/mahkeme üçlüsü EKSİK BIRAKILIRSA:
          // (a) mevcut bir vasi'nin mahkeme bilgisi düzenleme ekranında BOŞ
          // görünürdü (veri VAR ama gösterilmiyor — yanıltıcı) VE (b) submit
          // anında relation==='vasi' + boş courtDecisionDate → "gerekli"
          // hatasına DÜŞERDİ (childFormSchema superRefine dalı c) — kullanıcı
          // hiç dokunmadığı bir satırda ENGELLENIRDİ. `?? ''`/`?? undefined`
          // — email/classId'deki AYNI "raw '' girdisi kalıbı" (guardianItemSchema
          // .optional().or(z.literal(''))).
          guardians: detail.guardians.map((g) => ({
            guardianId: g.guardianId,
            fullName: g.fullName,
            phone: g.phone,
            email: g.email ?? '',
            relation: g.relation,
            isPrimary: g.isPrimary,
            canPickup: g.canPickup,
            isEmergencyContact: g.isEmergencyContact,
            isLegalRepresentative: g.isLegalRepresentative,
            receivesNotifications: g.receivesNotifications,
            emergencyPriority: g.emergencyPriority ?? undefined,
            notes: g.notes ?? '',
            address: g.address ?? '',
            courtDecisionDate: g.courtOrder?.courtDecisionDate ?? '',
            courtDecisionNo: g.courtOrder?.courtDecisionNo ?? '',
            courtName: g.courtOrder?.courtName ?? '',
          })),
        }
      : {
          classId: preselectedClassId ?? '',
          status: 'active',
          photoConsent: false,
          // Yeni çocukta consents.subject_id henüz atanmamış bir children.id'ye
          // bağlı OLAMAZ — rıza asla bulunamaz, bu yüzden switch YARATILIŞTA
          // hep false + disabled (migration başlığındaki "kapsam YALNIZ UPDATE
          // dalı" gerekçesiyle AYNI).
          specialEducation: false,
          guardians: [
            {
              fullName: '',
              phone: '',
              email: '',
              relation: 'anne',
              isPrimary: true,
              canPickup: false,
              isEmergencyContact: false,
              // G22 Faz 5 (task-5-brief §0 kapanışı) — Faz 4'ün GEÇİCİ aynası
              // (isPrimary=true İKEN isLegalRepresentative'i de true VARSAYAN
              // "mekanik zorunlu dokunuş") BURADA SÖKÜLDÜ: guardians-form.tsx'in
              // AYNI G22 Faz 5 yorumu — form değeri artık TEK kaynak, kullanıcı
              // "Yasal Temsilci" kutusunu BİLEREK işaretler (velayet birincil
              // olmaktan AYRI bir hukuki statüdür).
              isLegalRepresentative: false,
              receivesNotifications: true,
              // address/notes/courtDecisionDate/courtDecisionNo/courtName —
              // guardians-form.tsx:bosVeli İLE AYNI "uncontrolled→controlled
              // uyarısını önler" gerekçesi (`{...rowField}` DOĞRUDAN spread).
              address: '',
              notes: '',
              courtDecisionDate: '',
              courtDecisionNo: '',
              courtName: '',
            },
          ],
        };

  return (
    <PageContainer title={isEdit ? CHILDREN_METIN.form.baslikDuzenle : CHILDREN_METIN.form.baslikYeni}>
      <ChildForm
        defaultValues={defaultValues}
        onSubmit={(values) => mutation.mutate(values)}
        submitLabel={CHILDREN_METIN.form.kaydet}
        submitting={mutation.isPending}
        classOptions={classOptions}
        childId={isEdit ? (childId as string) : null}
        photoUrl={isEdit ? (detail?.photoUrl ?? null) : null}
      />
      {orgId && belgeAdimiChildId ? (
        <VasiBelgeAdimiDialog
          orgId={orgId}
          childId={belgeAdimiChildId}
          onDone={() => navigate(`/children/${belgeAdimiChildId}`)}
        />
      ) : null}
    </PageContainer>
  );
}
