import { useEffect, useMemo } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Copy } from 'lucide-react';
import {
  alertTemplateSchema,
  bilinmeyenBelirtecler,
  renderSablon,
  SABLON_DEGISKENLERI,
  type SablonTip,
  type AlertTemplateInput,
} from '@shared/attendance-alerts';
import { FormField } from '../../../components/ui/form-field';
import { Textarea } from '../../../components/ui/textarea';
import { Button } from '../../../components/ui/button';
import { toast } from '../../../components/ui/toast';
import { panoyaKopyala } from '../../../lib/clipboard';
import { attendanceAlertKeys, saveAlertTemplate, type AlertTemplateRow } from '../api';
import { ATTENDANCE_ALERT_METIN, mapAttendanceAlertError, formatBilinmeyenBelirtecHatasi, ORNEK_DEGERLER } from '../messages';

// features/attendance-alerts/components/sablon-duzenleyici.tsx — G24 Faz 4
// (Görev 4) §3.B.4: resmî yazı şablon düzenleyicisi. Ürünün tek şablonu resmî
// yazıdır; bileşen bir kez render edilir (routes/settings/isleyis/devamsizlik.tsx).
//
// [D6] Bilinmeyen belirteç KENDİ HAKEMİDİR — `bilinmeyenBelirtecler` her
// tuş vuruşunda (useWatch üzerinden, RHF'nin submit/blur-zamanlı doğrulama
// döngüsünden BAĞIMSIZ) çalışır: bulunan belirteçler alan-hatası olarak
// gösterilir VE Kaydet düğmesi disabled olur. zodResolver'ın KENDİ
// `superRefine`'ı (@shared/attendance-alerts:alertTemplateSchema) AYNI
// kuralı submit anında TEKRAR uygular — iki kapı birlikte durur (RPC son
// sigortadır, `gecersiz_girdi`).
const K = ATTENDANCE_ALERT_METIN;

// Kayıt işlevinin kabul ettiği tek şablon tipi (@shared/attendance-alerts:SABLON_TIP_SLUGS).
const TIP: SablonTip = 'resmi_yazi';

export interface SablonDuzenleyiciProps {
  orgId: string;
  template: AlertTemplateRow | undefined;
  onDirtyChange: (dirty: boolean) => void;
  // G55 Dalga 3 (spec §5.4) — `true` iken bileşenin KENDİ <h2>'si render
  // edilmez (çağıran, ör. bir KatlanirBolum başlığı zaten aynı metni
  // gösteriyorsa çift başlık oluşmasın diye). Başka hiçbir davranış değişmez.
  baslikGizli?: boolean;
}

export function SablonDuzenleyici({ orgId, template, onDirtyChange, baslikGizli }: SablonDuzenleyiciProps) {
  const queryClient = useQueryClient();

  const formValues = useMemo<AlertTemplateInput>(
    () => ({ organizationId: orgId, tip: TIP, icerik: template?.icerik ?? '' }),
    [orgId, template],
  );

  const form = useForm<AlertTemplateInput>({
    values: formValues,
    resetOptions: { keepDirtyValues: true },
    resolver: zodResolver(alertTemplateSchema),
  });
  const { control } = form;

  const icerik = useWatch({ control, name: 'icerik' }) ?? '';
  const bilinmeyen = useMemo(() => bilinmeyenBelirtecler(icerik, TIP), [icerik]);
  const onizleme = useMemo(() => renderSablon(icerik, ORNEK_DEGERLER), [icerik]);

  const kirli = form.formState.isDirty;
  useEffect(() => onDirtyChange(kirli), [kirli, onDirtyChange]);

  const mutation = useMutation({
    mutationFn: (values: AlertTemplateInput) => saveAlertTemplate(values),
    onSuccess: () => {
      toast.success(K.ayarlar.sablon.kaydedildiBildirimi);
      void queryClient.invalidateQueries({ queryKey: attendanceAlertKeys.templates(orgId) });
    },
    onError: (error: unknown) => toast.error(mapAttendanceAlertError(error)),
  });

  const onSubmit = form.handleSubmit((values) => mutation.mutate(values));

  const baslik = K.ayarlar.sablon.resmiYaziBaslik;
  const aciklama = K.ayarlar.sablon.resmiYaziAciklama;
  const degiskenler = SABLON_DEGISKENLERI[TIP];

  return (
    <div className="flex flex-col gap-4">
      <div>
        {baslikGizli ? null : <h2 className="text-title font-semibold text-natural-text">{baslik}</h2>}
        <p className="mt-1 text-body text-natural-text-secondary">{aciklama}</p>
      </div>

      <form onSubmit={(e) => void onSubmit(e)} noValidate className="flex flex-col gap-4">
        <FormField control={control} name="icerik" label={baslik}>
          {(field, meta) => (
            <Textarea
              {...field}
              id={meta.id}
              rows={10}
              error={meta.invalid || bilinmeyen.length > 0}
              aria-describedby={meta.describedBy}
            />
          )}
        </FormField>
        {bilinmeyen.length > 0 ? (
          <p className="text-caption text-semantic-danger">{formatBilinmeyenBelirtecHatasi(bilinmeyen)}</p>
        ) : null}

        <div className="rounded-lg border border-natural-border-subtle p-4">
          <p className="text-caption font-semibold text-natural-text">{K.ayarlar.sablon.degiskenlerBaslik}</p>
          <ul className="mt-2 flex flex-col gap-2">
            {degiskenler.map((token) => (
              <li key={token} className="flex items-center justify-between gap-3">
                <div>
                  <span className="text-body font-semibold text-natural-text">{token}</span>{' '}
                  <span className="text-caption text-natural-text-secondary">
                    {K.ayarlar.degiskenAciklamalari[token]}
                  </span>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    void panoyaKopyala(token, K.ayarlar.sablon.kopyalandiBildirimi, K.ayarlar.sablon.kopyalanamadiBildirimi)
                  }
                >
                  <Copy size={14} aria-hidden />
                  {K.ayarlar.sablon.kopyalaButonu}
                </Button>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <p className="text-caption font-semibold text-natural-text">{K.ayarlar.sablon.onizlemeBaslik}</p>
          <div className="mt-2 whitespace-pre-wrap rounded-lg border border-natural-border-subtle bg-natural-cream p-4 text-body text-natural-text">
            {onizleme}
          </div>
        </div>

        <div className="flex justify-end">
          {/* KÜÇÜK-5 (Oturum 3 Opus): görünür metin ("Kaydet") kurallar
              bölümündeki düğmeyle AYNI kalır — aria-label ekran okuyucuda
              ikisini AYRIŞTIRIR. */}
          <Button
            type="submit"
            loading={mutation.isPending}
            disabled={bilinmeyen.length > 0}
            aria-label={K.ayarlar.sablon.kaydetAriaEtiketiResmiYazi}
          >
            {K.ayarlar.sablon.kaydetButonu}
          </Button>
        </div>
      </form>
    </div>
  );
}
