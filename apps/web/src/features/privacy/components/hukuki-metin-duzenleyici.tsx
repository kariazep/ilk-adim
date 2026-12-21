import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { z } from 'zod';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { FileText } from 'lucide-react';
import { FormField } from '../../../components/ui/form-field';
import { Textarea } from '../../../components/ui/textarea';
import { Input } from '../../../components/ui/input';
import { Button } from '../../../components/ui/button';
import { toast } from '../../../components/ui/toast';
import { privacyKeys, saveLegalText, type ConsentType, type LegalTextRow } from '../api';
import { PRIVACY_METIN, mapLegalTextError, formatIstanbul } from '../messages';

// features/privacy/components/hukuki-metin-modal.tsx — YALNIZ o çağrı yerinde
// lazy import edilir (kart §3.4 zorunluluğu, router.tsx'teki `lazy(() => import(...))` kalıbı AYNEN) —
// bu düzenleyici KENDİ önizleme (Metni Oku) eylemi için de AYNI ortak modalı
// kullanır, içerik render mantığını İKİNCİ KEZ YAZMAZ.
const HukukiMetinModal = lazy(() => import('./hukuki-metin-modal'));

// features/privacy/components/hukuki-metin-duzenleyici.tsx — G26 Bölüm 4
// Görev 5: /settings/kayit/kvkk sayfasının "Hukuki Metinler" bölümünde `tip` prop'una
// göre ÜÇ KEZ (photo/health_data/kvkk_aydinlatma) render edilir. Kalıp
// features/attendance-alerts/components/sablon-duzenleyici.tsx BİREBİR:
// useForm + zodResolver + useMutation + toast + invalidateQueries.
//
// ⚠ Zod şeması BURADA YEREL (packages/shared'a EKLENMEDİ — kart kararı):
// DB CHECK'lerinin aynası (20260819100000_g26_riza_sema.sql:83-84 —
// legal_texts_surum_check/legal_texts_icerik_check).
const hukukiMetinSchema = z.object({
  surum: z.string().trim().min(1, 'Sürüm etiketi gerekli').max(40, 'Sürüm etiketi en fazla 40 karakter olabilir'),
  icerik: z.string().trim().min(1, 'İçerik gerekli').max(20000, 'İçerik en fazla 20000 karakter olabilir'),
});
type HukukiMetinInput = z.infer<typeof hukukiMetinSchema>;

export interface HukukiMetinDuzenleyiciProps {
  tip: ConsentType;
  orgId: string;
  /** Bu `tip` için TÜM sürümler, `yayinlandi_at desc, id desc` sıralı — ilk eleman aktif. */
  metinler: LegalTextRow[];
  onDirtyChange: (dirty: boolean) => void;
}

export function HukukiMetinDuzenleyici({ tip, orgId, metinler, onDirtyChange }: HukukiMetinDuzenleyiciProps) {
  const queryClient = useQueryClient();
  const K = PRIVACY_METIN.hukukiMetin;
  const [modalAcik, setModalAcik] = useState(false);

  const aktif = metinler[0] ?? null;

  // ⚠ Mevcut satır DÜZENLENEMEZ (legal_texts immutable) — form her zaman
  // YENİ bir sürüm üretir: `icerik` aktif metnin İÇERİĞİYLE başlar (elle
  // yeniden yazmak yerine değiştir/genişlet), `surum` HER ZAMAN BOŞ başlar
  // (aktif sürümün adını yeniden kullanmak zaten legal_texts_surum_unique'i
  // ihlal eder — mapLegalTextError bunu "zaten kullanılmış" der).
  const formValues = useMemo<HukukiMetinInput>(() => ({ surum: '', icerik: aktif?.icerik ?? '' }), [aktif]);
  const form = useForm<HukukiMetinInput>({
    values: formValues,
    resetOptions: { keepDirtyValues: true },
    resolver: zodResolver(hukukiMetinSchema),
  });
  const { control } = form;

  const kirli = form.formState.isDirty;
  useEffect(() => onDirtyChange(kirli), [kirli, onDirtyChange]);

  const mutation = useMutation({
    mutationFn: (values: HukukiMetinInput) =>
      saveLegalText({ organizationId: orgId, consentType: tip, surum: values.surum, icerik: values.icerik }),
    onSuccess: (_data, values) => {
      toast.success(K.yayinlandiBildirimi);
      // Yeni sürüm az önce yayımlandı — form TEMİZ bir taban üzerine sıfırlanır
      // (icerik = az önce yayımlanan metin, surum = boş, isDirty=false). Refetch
      // (invalidateQueries) `metinler` prop'unu güncelleyecek, ama SENKRON
      // olmadığından burada BEKLENMEZ — kullanıcı "kaydedildi" durumunu ANINDA görür.
      form.reset({ surum: '', icerik: values.icerik });
      void queryClient.invalidateQueries({ queryKey: privacyKeys.legalTexts(orgId) });
    },
    onError: (error: unknown) => toast.error(mapLegalTextError(error)),
  });

  const onSubmit = form.handleSubmit((values) => mutation.mutate(values));

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h3 className="text-title font-semibold text-natural-text">{PRIVACY_METIN.turler[tip]}</h3>
        <div className="mt-1 flex flex-wrap items-center gap-3">
          <p className="text-body text-natural-text-secondary">
            {aktif ? K.aktifSurumBilgisi(aktif.surum, formatIstanbul(aktif.yayinlandiAt)) : K.hicYayimlanmadi}
          </p>
          <Button type="button" variant="ghost" size="sm" onClick={() => setModalAcik(true)}>
            <FileText size={14} aria-hidden /> {K.metniOkuButonu}
          </Button>
        </div>
      </div>

      <form onSubmit={(e) => void onSubmit(e)} noValidate className="flex flex-col gap-4">
        <p className="text-caption text-natural-text-muted">{K.duzenlenemezNotu}</p>
        <FormField control={control} name="icerik" label={K.icerikEtiketi}>
          {(field, meta) => (
            <Textarea {...field} id={meta.id} rows={10} error={meta.invalid} aria-describedby={meta.describedBy} />
          )}
        </FormField>
        <FormField control={control} name="surum" label={K.surumEtiketi}>
          {(field, meta) => (
            <Input {...field} id={meta.id} placeholder={K.surumYerTutucu} error={meta.invalid} aria-describedby={meta.describedBy} />
          )}
        </FormField>
        <div className="flex justify-end">
          <Button type="submit" loading={mutation.isPending}>
            {K.yayinlaButonu}
          </Button>
        </div>
      </form>

      <div>
        <p className="text-caption font-semibold text-natural-text">{K.tarihceBaslik}</p>
        {metinler.length === 0 ? (
          <p className="mt-1 text-caption text-natural-text-muted">{K.tarihceBos}</p>
        ) : (
          <ul className="mt-2 flex flex-col gap-1.5">
            {metinler.map((row) => (
              <li key={row.id} className="flex items-center justify-between gap-3 text-caption text-natural-text-secondary">
                <span>{row.surum}</span>
                <span>{formatIstanbul(row.yayinlandiAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {modalAcik ? (
        <Suspense fallback={null}>
          <HukukiMetinModal consentType={tip} open={modalAcik} onOpenChange={setModalAcik} />
        </Suspense>
      ) : null}
    </div>
  );
}
