import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { bulletinSettingsSchema, type BulletinSettingsInput } from '@shared/bulletins';
import { SettingsShell } from '../../../features/settings/components/settings-shell';
import { KaydedilmemisUyari } from '../../../features/settings/components/kaydedilmemis-uyari';
import { FormField } from '../../../components/ui/form-field';
import { Switch } from '../../../components/ui/switch';
import { Button } from '../../../components/ui/button';
import { EmptyState } from '../../../components/ui/empty-state';
import { Skeleton } from '../../../components/ui/skeleton';
import { toast } from '../../../components/ui/toast';
import { bulletinKeys, fetchBulletinSettings, saveBulletinSettings } from '../../../features/bulletins/api';
import { BULTEN_METIN, BULTEN_BOLUM_METIN, mapBulletinError } from '../../../features/bulletins/messages';
import { useOrganization } from '../../../hooks/use-organization';

// routes/settings/isleyis/gunluk-akis.tsx (eski /settings/bulletins, G55
// Dalga 1 taşıması) — G23 Faz 6 (kart §7.7): Ayarlar "Günlük
// Akış" sekmesi, dördüncü dokunuş. `okul/bilgiler.tsx` kalıbı BİREBİR:
// SettingsShell sarmalayıcısı, üç durum, RHF `values` + `keepDirtyValues`
// TanStack v5 kalıbı, KaydedilmemisUyari. `save_bulletin_settings` RPC'sinin
// kendi kapısı owner/admin'dir.
const DEFAULT_VALUES: BulletinSettingsInput = {
  bolumEtkinlikler: true,
  bolumBeslenme: true,
  bolumUyku: true,
  bolumRuhHali: true,
  bolumYarinNotlari: true,
  bolumFotograflar: true,
};

export default function BulletinSettingsPage() {
  const { organization } = useOrganization();
  const queryClient = useQueryClient();

  const orgId = organization?.organizationId;

  const query = useQuery({
    queryKey: bulletinKeys.settings(orgId ?? 'yok'),
    queryFn: () => fetchBulletinSettings(orgId as string),
    enabled: Boolean(orgId),
  });

  const form = useForm<BulletinSettingsInput>({
    defaultValues: DEFAULT_VALUES,
    resetOptions: { keepDirtyValues: true },
    resolver: zodResolver(bulletinSettingsSchema),
    values: query.data,
  });

  const mutation = useMutation({
    mutationFn: (values: BulletinSettingsInput) => saveBulletinSettings(orgId as string, values),
    onSuccess: () => {
      toast.success(BULTEN_METIN.ayarlar.kaydedildiBildirimi);
      if (orgId) void queryClient.invalidateQueries({ queryKey: bulletinKeys.settings(orgId) });
    },
    onError: (error: unknown) => toast.error(mapBulletinError(error)),
  });

  const onSubmit = form.handleSubmit((values) => {
    mutation.mutate(values);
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
          title={BULTEN_METIN.hata.baslik}
          description={BULTEN_METIN.hata.aciklama}
          action={<Button onClick={() => void query.refetch()}>{BULTEN_METIN.hata.tekrarDene}</Button>}
        />
      </SettingsShell>
    );
  }

  const { bolumAciklamalari } = BULTEN_METIN.ayarlar;

  return (
    <SettingsShell>
      <KaydedilmemisUyari kirli={form.formState.isDirty} />
      <form onSubmit={(e) => void onSubmit(e)} noValidate className="flex max-w-lg flex-col gap-6">
        <div id="ayar-bulten-etkinlikler" className="scroll-mt-24">
          <FormField
            control={form.control}
            name="bolumEtkinlikler"
            label={BULTEN_BOLUM_METIN.etkinlikler}
            description={bolumAciklamalari.etkinlikler}
          >
            {(field, meta) => (
              <Switch
                id={meta.id}
                error={meta.invalid}
                aria-describedby={meta.describedBy}
                checked={field.value}
                onCheckedChange={field.onChange}
                onBlur={field.onBlur}
                ref={field.ref}
              />
            )}
          </FormField>
        </div>
        <div id="ayar-bulten-beslenme" className="scroll-mt-24">
          <FormField
            control={form.control}
            name="bolumBeslenme"
            label={BULTEN_BOLUM_METIN.beslenme}
            description={bolumAciklamalari.beslenme}
          >
            {(field, meta) => (
              <Switch
                id={meta.id}
                error={meta.invalid}
                aria-describedby={meta.describedBy}
                checked={field.value}
                onCheckedChange={field.onChange}
                onBlur={field.onBlur}
                ref={field.ref}
              />
            )}
          </FormField>
        </div>
        <div id="ayar-bulten-uyku" className="scroll-mt-24">
          <FormField
            control={form.control}
            name="bolumUyku"
            label={BULTEN_BOLUM_METIN.uyku}
            description={bolumAciklamalari.uyku}
          >
            {(field, meta) => (
              <Switch
                id={meta.id}
                error={meta.invalid}
                aria-describedby={meta.describedBy}
                checked={field.value}
                onCheckedChange={field.onChange}
                onBlur={field.onBlur}
                ref={field.ref}
              />
            )}
          </FormField>
        </div>
        <div id="ayar-bulten-ruh_hali" className="scroll-mt-24">
          <FormField
            control={form.control}
            name="bolumRuhHali"
            label={BULTEN_BOLUM_METIN.ruh_hali}
            description={bolumAciklamalari.ruh_hali}
          >
            {(field, meta) => (
              <Switch
                id={meta.id}
                error={meta.invalid}
                aria-describedby={meta.describedBy}
                checked={field.value}
                onCheckedChange={field.onChange}
                onBlur={field.onBlur}
                ref={field.ref}
              />
            )}
          </FormField>
        </div>
        <div id="ayar-bulten-yarin_notlari" className="scroll-mt-24">
          <FormField
            control={form.control}
            name="bolumYarinNotlari"
            label={BULTEN_BOLUM_METIN.yarin_notlari}
            description={bolumAciklamalari.yarin_notlari}
          >
            {(field, meta) => (
              <Switch
                id={meta.id}
                error={meta.invalid}
                aria-describedby={meta.describedBy}
                checked={field.value}
                onCheckedChange={field.onChange}
                onBlur={field.onBlur}
                ref={field.ref}
              />
            )}
          </FormField>
        </div>
        <div id="ayar-bulten-fotograflar" className="scroll-mt-24">
          <FormField
            control={form.control}
            name="bolumFotograflar"
            label={BULTEN_BOLUM_METIN.fotograflar}
            description={bolumAciklamalari.fotograflar}
          >
            {(field, meta) => (
              <Switch
                id={meta.id}
                error={meta.invalid}
                aria-describedby={meta.describedBy}
                checked={field.value}
                onCheckedChange={field.onChange}
                onBlur={field.onBlur}
                ref={field.ref}
              />
            )}
          </FormField>
        </div>
        <div>
          <Button type="submit" loading={mutation.isPending}>
            {BULTEN_METIN.ayarlar.kaydetButonu}
          </Button>
        </div>
      </form>
    </SettingsShell>
  );
}
