import { lazy, Suspense, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FileText } from 'lucide-react';
import { saglikProfiliSchema, HEALTH_ALLERGIES, HEALTH_ILLNESSES, type SaglikProfili } from '@shared/health';
import { Card, CardHeader, CardTitle, CardContent } from '../../../components/ui/card';
import { FormField } from '../../../components/ui/form-field';
import { Checkbox } from '../../../components/ui/checkbox';
import { Textarea } from '../../../components/ui/textarea';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '../../../components/ui/select';
import { Button } from '../../../components/ui/button';
import { Skeleton } from '../../../components/ui/skeleton';
import { EmptyState } from '../../../components/ui/empty-state';
import { toast } from '../../../components/ui/toast';
import { useOrganization } from '../../../hooks/use-organization';
import { healthKeys, fetchHealthProfile, saveHealthProfile, EMPTY_HEALTH_PROFILE, type HealthProfileRow } from '../../health/api';
import { HEALTH_METIN, mapHealthError } from '../../health/messages';
import { privacyKeys, fetchChildConsents, consentStatusFor, grantConsent, revokeConsent } from '../../privacy/api';
import { PRIVACY_METIN } from '../../privacy/messages';
import { useSaglikKilidi } from '../../masaustu/saglik-kilidi';
import { SaglikKilitliDurum } from '../../masaustu/disk-sifreleme-bildirimi';

// G26 Bölüm 4 Görev 7 (M2) — ortak hukuki metin modalı, child-form.tsx'in
// Görev 5'te yazdığı kalıbın BİREBİR 4. kopyası: `lazy(() => import(...))` +
// `Suspense` (kart §3.4 zorunluluğu AYNEN) — giriş chunk'ına statik import
// YASAK, bu yüzden `HealthCard`/`HealthConsentCheckbox`'ın bulunduğu `form`
// chunk'ında (routes/children/form.tsx lazy rotası) kalır, GİRİŞ paketine
// GİRMEZ. Görev 5'te photoConsent checkbox'ı bu bağlantıyı taşıyordu, AYNI
// karttaki sağlık checkbox'ı taşımıyordu (o görevin kapsam listesi
// health-card.tsx'i İÇERMİYORDU) — kullanıcı yarım kalmış bir bölüm
// görüyordu, bu görev o boşluğu kapatır.
const HukukiMetinModal = lazy(() => import('../../privacy/components/hukuki-metin-modal'));

// features/children/components/health-card.tsx — Dalga 3 (sağlık & kayıt)
// Görev 3: child-form.tsx'in "Sağlık" kartı + KVKK bölümündeki health_data
// rıza checkbox'ı. photo-section.tsx İLE AYNI kalıp (kendi query+mutation+
// toast'ı İÇİNDE, çağıran bileşen yalnız `childId` verir) — G2'nin RPC'leri
// (save_health_profile/get_child_health_summary) ve G1'in privacy/api.ts
// (set_consent çağrı kalıbı, consents SELECT) BURADA TÜKETİLİR.
//
// childId===null (create modu — kayıt henüz yok): hem rıza checkbox'ı hem
// Sağlık kartının alanları PhotoSection'ın "kayıt oluşturulduktan sonra
// eklenebilir" kalıbıyla AYNI gerekçeyle disabled/bilgilendirici kalır —
// save_health_profile/set_consent ikisi de var olan bir children.id
// gerektirir (G2 migration: "children where id=p_child ... yoksa
// yetkisiz/bulunamadi"). rizaVar bu durumda consentStatusFor([], ...) ile
// zaten `false` döner (ayrı bir dallanma GEREKMEZ).
//
// Checkbox (Fotoğraf/KVKK kartı) ile alan kartı (Sağlık) AYRI React
// bileşenleri ama AYNI React Query anahtarını (privacyKeys.consents)
// okur — TanStack Query'nin cache paylaşımı sayesinde ikisi arasında prop
// drilling GEREKMEZ.

export interface HealthConsentCheckboxProps {
  childId: string | null;
}

export function HealthConsentCheckbox({ childId }: HealthConsentCheckboxProps) {
  const { organization } = useOrganization();
  const orgId = organization?.organizationId;
  const queryClient = useQueryClient();

  const consentsQuery = useQuery({
    queryKey: privacyKeys.consents(orgId ?? 'yok', childId ?? 'yok'),
    queryFn: () => fetchChildConsents(orgId as string, childId as string),
    enabled: Boolean(orgId) && Boolean(childId),
  });
  const rizaVar = consentStatusFor(consentsQuery.data ?? [], 'health_data').granted;

  // M2 — hukuki metin modalı açık/kapalı durumu (child-form.tsx'teki
  // `metinModalAcik` state'iyle AYNI kalıp, yalnız bu bileşene YEREL).
  const [metinModalAcik, setMetinModalAcik] = useState(false);

  // Fail-closed'un form yüzü: işaretlenir işaretlenmez set_consent ANINDA
  // çağrılır (kayit/kvkk.tsx'teki grantConsent/revokeConsent çağrı kalıbı
  // AYNEN) — photoConsent gibi childFormSchema'nın bir alanı DEĞİL, ana
  // "Kaydet" submit'ini BEKLEMEZ.
  const mutation = useMutation({
    mutationFn: (checked: boolean) =>
      checked
        ? grantConsent({ organizationId: orgId as string, childId: childId as string, consentType: 'health_data' })
        : revokeConsent({ organizationId: orgId as string, childId: childId as string, consentType: 'health_data' }),
    onSuccess: (_data, checked) => {
      toast.success(checked ? HEALTH_METIN.riza.basariliVerildi : HEALTH_METIN.riza.basariliGeriCekildi);
      if (orgId && childId) {
        void queryClient.invalidateQueries({ queryKey: privacyKeys.consents(orgId, childId) });
      }
    },
    onError: (error: unknown) => {
      toast.error(mapHealthError(error));
    },
  });

  if (childId === null) {
    return (
      <div className="flex flex-col gap-1">
        <span className="text-body text-natural-text">{HEALTH_METIN.riza.etiket}</span>
        <p className="text-caption text-natural-text-muted">{HEALTH_METIN.riza.olusturulduktanSonra}</p>
      </div>
    );
  }

  return (
    <>
      <div className="flex flex-col gap-1">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="inline-flex items-center gap-2 text-body text-natural-text">
            <Checkbox
              checked={rizaVar}
              disabled={consentsQuery.isPending || mutation.isPending}
              onCheckedChange={(checked) => mutation.mutate(checked === true)}
            />
            {HEALTH_METIN.riza.etiket}
          </label>
          {/* M2 — hukuki metin bağlantısı (G08 #2'nin gösterim ayağı,
              child-form.tsx'teki photoConsent satırıyla AYNI kalıp). */}
          <Button type="button" variant="ghost" size="sm" onClick={() => setMetinModalAcik(true)}>
            <FileText size={13} aria-hidden /> {PRIVACY_METIN.hukukiMetin.metniOkuButonu}
          </Button>
        </div>
        {!rizaVar ? <p className="text-caption text-natural-text-muted">{HEALTH_METIN.riza.kapaliAciklama}</p> : null}
      </div>

      {metinModalAcik ? (
        <Suspense fallback={null}>
          <HukukiMetinModal consentType="health_data" open={metinModalAcik} onOpenChange={setMetinModalAcik} />
        </Suspense>
      ) : null}
    </>
  );
}

export interface HealthCardProps {
  childId: string | null;
}

export function HealthCard({ childId }: HealthCardProps) {
  const { organization } = useOrganization();
  const orgId = organization?.organizationId;

  // AYNI queryKey/queryFn — HealthConsentCheckbox'ın sorgusuyla PAYLAŞILIR
  // (yukarıdaki başlık yorumu).
  const consentsQuery = useQuery({
    queryKey: privacyKeys.consents(orgId ?? 'yok', childId ?? 'yok'),
    queryFn: () => fetchChildConsents(orgId as string, childId as string),
    enabled: Boolean(orgId) && Boolean(childId),
  });
  const rizaVar = consentStatusFor(consentsQuery.data ?? [], 'health_data').granted;

  // Y6-7 envanter 5 (G8) — disk şifrelemesi açık değilken sağlık profili hiç okunmaz, kartın içi "kilitli"
  // durumunu gösterir (sağlık alanları ve sağlık "Kaydet"i çizilmez). Formun öbür alanları ve rıza kutusu
  // (`HealthConsentCheckbox`) bu kilide bağlı değildir.
  const saglikKilidi = useSaglikKilidi();

  const profileQuery = useQuery({
    queryKey: healthKeys.profile(orgId ?? 'yok', childId ?? 'yok'),
    queryFn: () => fetchHealthProfile(orgId as string, childId as string),
    enabled: Boolean(orgId) && Boolean(childId) && !saglikKilidi.yukleniyor && !saglikKilidi.kilitli,
  });

  const isLoading =
    saglikKilidi.yukleniyor || (Boolean(childId) && (consentsQuery.isPending || profileQuery.isPending));
  const isError = Boolean(childId) && (consentsQuery.isError || profileQuery.isError);

  return (
    <Card>
      <CardHeader>
        <CardTitle>{HEALTH_METIN.kart.baslik}</CardTitle>
      </CardHeader>
      <CardContent>
        {saglikKilidi.kilitli ? (
          <SaglikKilitliDurum />
        ) : isLoading ? (
          <div className="flex flex-col gap-3">
            <Skeleton className="h-11 w-full sm:max-w-xs" />
            <Skeleton className="h-11 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
        ) : isError ? (
          <EmptyState
            title={HEALTH_METIN.hata.baslik}
            description={HEALTH_METIN.hata.aciklama}
            action={
              <Button
                type="button"
                onClick={() => {
                  void consentsQuery.refetch();
                  void profileQuery.refetch();
                }}
              >
                {HEALTH_METIN.hata.tekrarDene}
              </Button>
            }
          />
        ) : (
          <HealthCardForm
            orgId={orgId ?? null}
            childId={childId}
            profile={profileQuery.data ?? EMPTY_HEALTH_PROFILE}
            rizaVar={rizaVar}
          />
        )}
      </CardContent>
    </Card>
  );
}

interface HealthCardFormProps {
  orgId: string | null;
  childId: string | null;
  profile: HealthProfileRow;
  rizaVar: boolean;
}

// Yalnız childId+orgId İKİSİ DE dolu VE ilk yükleme bittiğinde monte edilir
// (HealthCard'daki isLoading/isError dallanması) — bu yüzden `profile`
// defaultValues'a GÜVENLE bir kez aktarılır (routes/children/form.tsx'in
// detailQuery.isPending dalıyla ChildForm'u hiç monte etmediği kalıbıyla
// AYNI ilke, RHF'in `values` senkron-prop'una GEREK YOK).
function HealthCardForm({ orgId, childId, profile, rizaVar }: HealthCardFormProps) {
  const queryClient = useQueryClient();
  const [banner, setBanner] = useState<string | null>(null);

  const form = useForm<SaglikProfili>({
    resolver: zodResolver(saglikProfiliSchema),
    defaultValues: {
      bloodType: profile.bloodType ?? '',
      allergies: profile.allergies ?? [],
      allergyNotes: profile.allergyNotes ?? '',
      illnesses: profile.illnesses ?? [],
      dietNotes: profile.dietNotes ?? '',
      medicationNotes: profile.medicationNotes ?? '',
      emergencyNotes: profile.emergencyNotes ?? '',
      specialCondition: profile.specialCondition ?? '',
    },
  });

  // saveHealthProfile — upsert_child'dan AYRI bir RPC çağrısı (G2 devir
  // notu AYNEN); başarısızlık çocuk kaydını GERİ ALMAZ (zaten ayrı bir
  // tablo/RPC), yalnız BU kartta kalıcı bir hata bandı gösterir (toast
  // DEĞİL — brief AYNEN "hata bandı gösterir", sağlık verisinin PHI
  // hassasiyeti nedeniyle geçici bir toast'tan daha görünür kalması
  // istenir).
  const saveMutation = useMutation({
    mutationFn: (values: SaglikProfili) => saveHealthProfile(orgId as string, childId as string, values),
    onSuccess: () => {
      setBanner(null);
      toast.success(HEALTH_METIN.basariliKaydet);
      if (orgId && childId) {
        void queryClient.invalidateQueries({ queryKey: healthKeys.profile(orgId, childId) });
      }
    },
    onError: (error: unknown) => {
      setBanner(mapHealthError(error));
    },
  });

  const handleSubmit = form.handleSubmit((values) => {
    saveMutation.mutate(values);
  });

  return (
    <div
      role="group"
      aria-label={HEALTH_METIN.kart.baslik}
      className="flex flex-col gap-4"
      onKeyDown={(e) => {
        // Enter, dış ChildForm'u DEĞİL sağlık kartını kaydeder (eski <form> davranışı korunur).
        if (e.key === 'Enter' && (e.target as HTMLElement).tagName === 'INPUT') {
          e.preventDefault();
          void handleSubmit();
        }
      }}
    >
      {!rizaVar ? <p className="text-caption text-semantic-warning">{HEALTH_METIN.riza.kapaliAciklama}</p> : null}
      {banner ? (
        <p role="alert" className="rounded-lg bg-semantic-danger-bg p-3 text-caption text-semantic-danger">
          {banner}
        </p>
      ) : null}

      <FormField
        control={form.control}
        name="bloodType"
        label={HEALTH_METIN.alanlar.bloodType.etiket}
        className="sm:max-w-xs"
      >
        {(field, meta) => (
          <Select disabled={!rizaVar} value={field.value ?? ''} onValueChange={field.onChange}>
            <SelectTrigger id={meta.id} error={meta.invalid} aria-describedby={meta.describedBy} onBlur={field.onBlur}>
              <SelectValue placeholder={HEALTH_METIN.alanlar.bloodType.etiket} />
            </SelectTrigger>
            <SelectContent>
              {HEALTH_METIN.kanGrubuSecenekleri.map((kanGrubu) => (
                <SelectItem key={kanGrubu} value={kanGrubu}>
                  {kanGrubu}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </FormField>

      <FormField control={form.control} name="allergies" label={HEALTH_METIN.alanlar.allergies.etiket}>
        {(field, meta) => (
          <div className="flex flex-wrap gap-3" id={meta.id} aria-describedby={meta.describedBy}>
            {HEALTH_ALLERGIES.map((item) => {
              const current = field.value ?? [];
              const checked = current.includes(item.slug);
              return (
                <label key={item.slug} className="inline-flex items-center gap-2 text-body text-natural-text">
                  <Checkbox
                    checked={checked}
                    disabled={!rizaVar}
                    onCheckedChange={(isChecked) => {
                      field.onChange(
                        isChecked === true ? [...current, item.slug] : current.filter((slug) => slug !== item.slug),
                      );
                    }}
                  />
                  {item.etiket}
                </label>
              );
            })}
          </div>
        )}
      </FormField>

      <FormField control={form.control} name="allergyNotes" label={HEALTH_METIN.alanlar.allergyNotes.etiket}>
        {(field, meta) => (
          <Textarea
            {...field}
            value={field.value ?? ''}
            id={meta.id}
            disabled={!rizaVar}
            error={meta.invalid}
            aria-describedby={meta.describedBy}
          />
        )}
      </FormField>

      <FormField control={form.control} name="illnesses" label={HEALTH_METIN.alanlar.illnesses.etiket}>
        {(field, meta) => (
          <div className="flex flex-wrap gap-3" id={meta.id} aria-describedby={meta.describedBy}>
            {HEALTH_ILLNESSES.map((item) => {
              const current = field.value ?? [];
              const checked = current.includes(item.slug);
              return (
                <label key={item.slug} className="inline-flex items-center gap-2 text-body text-natural-text">
                  <Checkbox
                    checked={checked}
                    disabled={!rizaVar}
                    onCheckedChange={(isChecked) => {
                      field.onChange(
                        isChecked === true ? [...current, item.slug] : current.filter((slug) => slug !== item.slug),
                      );
                    }}
                  />
                  {item.etiket}
                </label>
              );
            })}
          </div>
        )}
      </FormField>

      <FormField control={form.control} name="dietNotes" label={HEALTH_METIN.alanlar.dietNotes.etiket}>
        {(field, meta) => (
          <Textarea
            {...field}
            value={field.value ?? ''}
            id={meta.id}
            disabled={!rizaVar}
            error={meta.invalid}
            aria-describedby={meta.describedBy}
          />
        )}
      </FormField>

      <FormField control={form.control} name="medicationNotes" label={HEALTH_METIN.alanlar.medicationNotes.etiket}>
        {(field, meta) => (
          <Textarea
            {...field}
            value={field.value ?? ''}
            id={meta.id}
            disabled={!rizaVar}
            error={meta.invalid}
            aria-describedby={meta.describedBy}
          />
        )}
      </FormField>

      <FormField control={form.control} name="emergencyNotes" label={HEALTH_METIN.alanlar.emergencyNotes.etiket}>
        {(field, meta) => (
          <Textarea
            {...field}
            value={field.value ?? ''}
            id={meta.id}
            disabled={!rizaVar}
            error={meta.invalid}
            aria-describedby={meta.describedBy}
          />
        )}
      </FormField>

      <FormField control={form.control} name="specialCondition" label={HEALTH_METIN.alanlar.specialCondition.etiket}>
        {(field, meta) => (
          <Textarea
            {...field}
            value={field.value ?? ''}
            id={meta.id}
            disabled={!rizaVar}
            error={meta.invalid}
            aria-describedby={meta.describedBy}
          />
        )}
      </FormField>

      <Button
        type="button"
        onClick={() => void handleSubmit()}
        disabled={!rizaVar}
        loading={saveMutation.isPending}
        className="self-start"
      >
        {HEALTH_METIN.kaydet}
      </Button>
    </div>
  );
}
