import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { organizationSettingsSchema, type OrganizationSettingsInput } from '@shared/settings';
import { SettingsShell } from '../../../features/settings/components/settings-shell';
import { KaydedilmemisUyari } from '../../../features/settings/components/kaydedilmemis-uyari';
import { FormField } from '../../../components/ui/form-field';
import { Input } from '../../../components/ui/input';
import { Button } from '../../../components/ui/button';
import { Avatar } from '../../../components/ui/avatar';
import { FileTrigger } from '../../../components/ui/file-trigger';
import { EmptyState } from '../../../components/ui/empty-state';
import { Skeleton } from '../../../components/ui/skeleton';
import { toast } from '../../../components/ui/toast';
import {
  organizationKeys,
  fetchOrganization,
  updateOrganization,
  uploadOrganizationLogo,
  LOGO_TYPES,
} from '../../../features/settings/api';
import { SETTINGS_METIN } from '../../../features/settings/messages';
import { useOrganization, membershipKeys } from '../../../hooks/use-organization';
import { useSession } from '../../../hooks/use-session';

// Paylaşımlı util YOK (küçük saf fonksiyonlar dosya başına yerelde tutulur)
// — okul adından Avatar fallback baş harfleri.
function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

// uploadOrganizationLogo'nun fırlattığı kod (Error.message) Türkçe mesaja
// eşlenir; tanınmayan/beklenmeyen hata hata.genel'e düşer.
function logoHataMesaji(error: unknown): string {
  const kod = error instanceof Error ? error.message : '';
  if (kod === 'gecersiz_tip') return SETTINGS_METIN.organizasyon.logo.gecersizTip;
  if (kod === 'boyut_asimi') return SETTINGS_METIN.organizasyon.logo.boyutAsimi;
  return SETTINGS_METIN.hata.genel;
}

// routes/settings/okul/bilgiler.tsx (eski /settings/organization, G55 Dalga 1
// taşıması) — G16: birleşik "Ayarlar" sayfasının
// Okul Bilgileri sekmesi (H1 artık kabukta — SettingsShell). Üç durum
// (§10.3): yükleniyor (form iskeleti) / hata (mesaj + Tekrar dene) / form. Form değerleri TanStack
// `useQuery` + RHF `values` prop'u (v5) ile sunucudan gelir; başarılı
// submit membershipKeys.all(userId) invalidate eder (Topbar'daki okul adı
// tazelensin). G16 eklemeleri: alan-altı açıklamalar (07 raporu §4 onaylı
// metinler — FormField `description`), arama çıpaları (`ayar-*` id'leri)
// ve kaydedilmemiş-değişiklik uyarısı (KaydedilmemisUyari).
export default function OrganizationSettingsPage() {
  const { organization } = useOrganization();
  const { session } = useSession();
  const queryClient = useQueryClient();

  const orgId = organization?.organizationId;
  const userId = session?.user.id;

  const query = useQuery({
    queryKey: organizationKeys.detail(orgId ?? 'yok'),
    queryFn: () => fetchOrganization(orgId as string),
    enabled: Boolean(orgId),
  });

  const form = useForm<OrganizationSettingsInput>({
    // `defaultValues` boş string'lerle (undefined DEĞİL) — Controller'ın
    // `field.value`'su hiçbir render'da undefined olmasın diye. `values`
    // sunucu verisi gelince aynı alanları GERÇEK değerlerle ezer (TanStack
    // v5 kalıbı); başarılı submit sonrası refetch formu senkron tutar ve
    // isDirty sıfırlanır (KaydedilmemisUyari bu yüzden yanlış uyarmaz).
    defaultValues: { name: '', city: '', phone: '', address: '', principalName: '' },
    // Arka plan refetch'i (eşzamanlı düzenleme + staleTime aşımı) values
    // resync'ini tetiklerse kullanıcının o an yazdığı alanlar korunur —
    // aksi halde hem yazılan silinir hem isDirty sıfırlanıp uyarı susardı
    // (inceleme ÖNEMLİ 4). Kayıt sonrası kendi refetch'inde alan değeri yeni
    // varsayılana eşit olduğundan dirty doğal olarak temizlenir.
    resetOptions: { keepDirtyValues: true },
    resolver: zodResolver(organizationSettingsSchema),
    values: query.data
      ? {
          name: query.data.name,
          city: query.data.city ?? '',
          phone: query.data.phone ?? '',
          address: query.data.address ?? '',
          principalName: query.data.principalName ?? '',
        }
      : undefined,
  });

  const mutation = useMutation({
    mutationFn: (values: OrganizationSettingsInput) => updateOrganization(orgId as string, values),
    onSuccess: () => {
      toast.success(SETTINGS_METIN.organizasyon.basarili);
      if (orgId) void queryClient.invalidateQueries({ queryKey: organizationKeys.detail(orgId) });
      if (userId) void queryClient.invalidateQueries({ queryKey: membershipKeys.all(userId) });
    },
    onError: () => {
      toast.error(SETTINGS_METIN.hata.genel);
    },
  });

  const onSubmit = form.handleSubmit((values) => {
    mutation.mutate(values);
  });

  // G8 dersi (spy-test kilidi) — logo yüklemesi AYNI invalidation kalıbını
  // izler: organizationKeys.detail(orgId) yeniden çekilince Avatar'ın `src`'i
  // (query.data.logoUrl) taze cache-bust URL'iyle güncellenir.
  const logoMutation = useMutation({
    mutationFn: (file: File) => uploadOrganizationLogo(orgId as string, file),
    onSuccess: () => {
      toast.success(SETTINGS_METIN.organizasyon.logo.basarili);
      if (orgId) void queryClient.invalidateQueries({ queryKey: organizationKeys.detail(orgId) });
    },
    onError: (error) => {
      toast.error(logoHataMesaji(error));
    },
  });

  if (query.isPending) {
    return (
      <SettingsShell>
        <div className="flex max-w-lg flex-col gap-3">
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-11 w-full" />
        </div>
      </SettingsShell>
    );
  }

  if (query.isError) {
    return (
      <SettingsShell>
        <EmptyState
          title={SETTINGS_METIN.hata.baslik}
          description={SETTINGS_METIN.hata.aciklama}
          action={<Button onClick={() => void query.refetch()}>{SETTINGS_METIN.hata.tekrarDene}</Button>}
        />
      </SettingsShell>
    );
  }

  const { alanlar } = SETTINGS_METIN.organizasyon;

  return (
    <SettingsShell>
      <KaydedilmemisUyari kirli={form.formState.isDirty} />
      <div id="ayar-logo" className="mb-6 flex max-w-lg scroll-mt-24 flex-col gap-2">
        <div className="flex items-center gap-4">
          <Avatar
            size="lg"
            src={query.data.logoUrl ?? undefined}
            alt={query.data.name}
            fallback={initials(query.data.name)}
          />
          <FileTrigger
            variant="secondary"
            accept={LOGO_TYPES.join(',')}
            loading={logoMutation.isPending}
            onFileSelect={(file) => logoMutation.mutate(file)}
          >
            {SETTINGS_METIN.organizasyon.logo.yukle}
          </FileTrigger>
        </div>
        <p className="text-caption text-natural-text-muted">{SETTINGS_METIN.organizasyon.logo.aciklama}</p>
      </div>
      <form onSubmit={(e) => void onSubmit(e)} noValidate className="flex max-w-lg flex-col gap-6">
        <div id="ayar-okul-adi" className="scroll-mt-24">
          <FormField
            control={form.control}
            name="name"
            label={alanlar.name.etiket}
            description={alanlar.name.aciklama}
            required
          >
            {(field, meta) => (
              <Input {...field} id={meta.id} error={meta.invalid} aria-describedby={meta.describedBy} />
            )}
          </FormField>
        </div>
        <div id="ayar-sehir" className="scroll-mt-24">
          <FormField
            control={form.control}
            name="city"
            label={alanlar.city.etiket}
            description={alanlar.city.aciklama}
            required
          >
            {(field, meta) => (
              <Input {...field} id={meta.id} error={meta.invalid} aria-describedby={meta.describedBy} />
            )}
          </FormField>
        </div>
        <div id="ayar-okul-telefonu" className="scroll-mt-24">
          <FormField
            control={form.control}
            name="phone"
            label={alanlar.phone.etiket}
            description={alanlar.phone.aciklama}
          >
            {(field, meta) => (
              <Input {...field} id={meta.id} type="tel" error={meta.invalid} aria-describedby={meta.describedBy} />
            )}
          </FormField>
        </div>
        <div id="ayar-adres" className="scroll-mt-24">
          <FormField
            control={form.control}
            name="address"
            label={alanlar.address.etiket}
            description={alanlar.address.aciklama}
          >
            {(field, meta) => (
              <Input {...field} id={meta.id} error={meta.invalid} aria-describedby={meta.describedBy} />
            )}
          </FormField>
        </div>
        <div id="ayar-okul-muduru" className="scroll-mt-24">
          <FormField
            control={form.control}
            name="principalName"
            label={alanlar.principalName.etiket}
            description={alanlar.principalName.aciklama}
          >
            {(field, meta) => (
              <Input {...field} id={meta.id} maxLength={120} error={meta.invalid} aria-describedby={meta.describedBy} />
            )}
          </FormField>
        </div>
        <div>
          <Button type="submit" loading={mutation.isPending}>
            {SETTINGS_METIN.organizasyon.kaydet}
          </Button>
        </div>
      </form>
    </SettingsShell>
  );
}
