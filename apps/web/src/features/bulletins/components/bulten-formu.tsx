import { useMemo, useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { bultenSchema, type BultenInput } from '@shared/bulletins';
import { FormField } from '../../../components/ui/form-field';
import { Label } from '../../../components/ui/label';
import { Input } from '../../../components/ui/input';
import { Textarea } from '../../../components/ui/textarea';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '../../../components/ui/select';
import { RadioGroup, RadioGroupItem } from '../../../components/ui/radio-group';
import { Button } from '../../../components/ui/button';
import { ConfirmDialog } from '../../../components/ui/confirm-dialog';
import { toast } from '../../../components/ui/toast';
import {
  bulletinKeys,
  saveBulletin,
  publishBulletin,
  deleteBulletin,
  fetchBulletinByDate,
  oncekiGun,
  type BulletinRow,
  type BulletinSettingsRow,
  type BultenSinifCocukRow,
  type BulletinChildNoteRow,
} from '../api';
import { gorunurBolumler, temizleIcerik, gizliBolumleriKoru, kopyalanacakIcerik } from '../icerik';
import { BULTEN_METIN, BULTEN_OGUN_METIN, BULTEN_PORSIYON_METIN, mapBulletinError } from '../messages';

// features/bulletins/components/bulten-formu.tsx — G23 Faz 6: bölümlü RHF+zod
// formu (kart §7.4). `gunluk-akis-sekmesi.tsx` sınıf/tarih seçimini KENDİ
// üstünde tutar, bu bileşeni `key={classId+bulletinDate}` ile REMOUNT eder
// (fee-plan-dialog.tsx'teki AYNI "farklı kayıt = yeni mount" kalıbı) — sınıf/
// tarih değişince form TAMAMEN sıfırdan kurulur, eski taslağın dirty alanları
// yeni kayda SIZMAZ (kart §7.4 "Sınıf/tarih değişiminde form reset edilir").
//
// content'in İKİ AYRI temsili var (§3.6 hükmünün gerekçesi): form state'i
// yalnız GÖRÜNÜR bölümlerin verisini taşır (`kopyalanacakIcerik` ile mevcut
// bültenin içeriğinden süzülür) — gizli bölümlerin verisi form'a HİÇ
// girmez, `bulten.content`'te (closure'da) saklı kalır. Gönderimde
// `temizleIcerik` (boş/dokunulmamış alanları düşürür) → `gizliBolumleriKoru`
// (gizli bölümlerin mevcut değerini geri ekler) sırasıyla uygulanır — bu
// yüzden ikinci adım YAPISAL OLARAK gereklidir (yalnız savunma amaçlı değil).
export interface BultenFormuProps {
  orgId: string;
  classId: string;
  bulletinDate: string;
  bulten: BulletinRow | null;
  // İnceleme düzeltmesi (I-2) — `gunluk-akis-sekmesi.tsx`nin "editingId HEMEN
  // set" state'i (`aktifBultenId`). `bulten` prop'u YALNIZ `bultenQuery`nin
  // (ağ turu gerektiren) refetch'i tamamlanınca güncellenir; kaydet/yayımla
  // BAŞARILI olur olmaz `onKaydedildi` üst bileşende `aktifBultenId`yi
  // GÜNCELLER ama bu prop set'i o anki `defaultValues.id`yi ETKİLEMEZ —
  // araya bir ikinci Kaydet / Hazır Olarak Kaydet tıklaması girerse (refetch henüz
  // dönmediyse) `id` hâlâ `undefined` giderdi ve `save_daily_bulletin`
  // İKİNCİ bir INSERT'e düşüp `mukerrer_bulten`e çarpardı. `aktifBultenId`
  // burada geri beslenerek (`bulten?.id ?? aktifBultenId`) bu pencere kapatılır.
  aktifBultenId: string | null;
  ayar: BulletinSettingsRow;
  cocuklar: BultenSinifCocukRow[];
  childNotes: BulletinChildNoteRow[];
  onKaydedildi: (id: string) => void;
  onSilindi: () => void;
}

export function BultenFormu({
  orgId,
  classId,
  bulletinDate,
  bulten,
  aktifBultenId,
  ayar,
  cocuklar,
  childNotes,
  onKaydedildi,
  onSilindi,
}: BultenFormuProps) {
  const queryClient = useQueryClient();
  const gorunur = useMemo(() => gorunurBolumler(ayar), [ayar]);
  const childNoteByChildId = useMemo(() => new Map(childNotes.map((n) => [n.childId, n.note])), [childNotes]);
  // İnceleme düzeltmesi (final tur, madde 1 — I-2'nin SİLME simetriği) —
  // `onSilindi` üst bileşende `aktifBultenId`yi null'lar ama `bulten` prop'u
  // `bultenQuery`nin (ağ turu gerektiren) refetch'i tamamlanana dek SİLİNMİŞ
  // satırı taşımaya devam eder; `bulten?.id ?? aktifBultenId` bu pencerede
  // hâlâ BAYAT id'yi seçerdi (Kaydet artık var olmayan bir satırı UPDATE
  // etmeye çalışıp `gecersiz_girdi`ye çarpardı). `silinenId` az önce
  // silinenin id'sini TAŞIR — `bulten` o id'yle EŞLEŞTİĞİ sürece bayat sayılır
  // ve göz ardı edilir, `aktifBultenId`ye (null → undefined, yeni kayıt)
  // düşülür. `bulten` refetch ile GERÇEKTEN değişince (null ya da FARKLI bir
  // id) karşılaştırma otomatik olarak tazeye döner — ayrı bir reset GEREKMEZ.
  const [silinenId, setSilinenId] = useState<string | null>(null);
  const etkinBultenId = bulten && bulten.id !== silinenId ? bulten.id : (aktifBultenId ?? undefined);

  const defaultValues = useMemo<BultenInput>(
    () => ({
      id: etkinBultenId,
      classId,
      bulletinDate,
      title: bulten?.title ?? '',
      content: bulten ? kopyalanacakIcerik(bulten.content, gorunur) : {},
      childNotes: cocuklar.map((c) => ({ childId: c.id, note: childNoteByChildId.get(c.id) ?? '' })),
    }),
    [etkinBultenId, bulten, cocuklar, childNoteByChildId, gorunur, classId, bulletinDate],
  );

  const form = useForm<BultenInput>({
    resolver: zodResolver(bultenSchema),
    defaultValues,
    values: defaultValues,
    // Arka plan invalidate'i (kaydet/yayımla sonrası) kullanıcının o an
    // yazdığı alanları SİLMESİN — okul/bilgiler.tsx'teki `resetOptions: { keepDirtyValues: true }` emsali BİREBİR.
    resetOptions: { keepDirtyValues: true },
  });

  const [silDialogOpen, setSilDialogOpen] = useState(false);
  const [dunSonucBos, setDunSonucBos] = useState(false);

  function invalidateBulten() {
    void queryClient.invalidateQueries({ queryKey: bulletinKeys.byDate(orgId, classId, bulletinDate) });
    void queryClient.invalidateQueries({ queryKey: bulletinKeys.list(orgId, classId) });
  }

  const saveMutation = useMutation({
    mutationFn: (input: BultenInput) => saveBulletin(orgId, input),
    onSuccess: (id) => {
      onKaydedildi(id);
      invalidateBulten();
      toast.success(BULTEN_METIN.basari.kaydedildi);
    },
    onError: (error: unknown) => toast.error(mapBulletinError(error)),
  });

  // gelisim-sekmesi.tsx'teki `publishMutation` kalıbı BİREBİR — kaydet BAŞARILI olur olmaz
  // (publish'ten BAĞIMSIZ) id HEMEN yukarı bildirilir + sorgular invalidate
  // edilir; publish ayrı bir adım olarak SONRA denenir (save OK + publish
  // FAIL senaryosunda taslak-tekilliği bozulmasın diye).
  const publishMutation = useMutation({
    mutationFn: async (input: BultenInput) => {
      const id = await saveBulletin(orgId, input);
      onKaydedildi(id);
      invalidateBulten();
      await publishBulletin(orgId, id);
      return id;
    },
    onSuccess: () => {
      invalidateBulten();
      toast.success(BULTEN_METIN.basari.yayimlandi);
    },
    onError: (error: unknown) => toast.error(mapBulletinError(error)),
  });

  const deleteMutation = useMutation({
    mutationFn: () => deleteBulletin(orgId, bulten?.id as string),
    onSuccess: () => {
      setSilDialogOpen(false);
      setSilinenId(bulten?.id ?? null);
      onSilindi();
      invalidateBulten();
      toast.success(BULTEN_METIN.basari.silindi);
    },
    onError: (error: unknown) => {
      setSilDialogOpen(false);
      toast.error(mapBulletinError(error));
    },
  });

  // karar d — "Dünü kopyala": istemcide önceki günü çeker, forma ön-doldurur.
  // RPC'ye kopya aksiyonu EKLENMEZ. `childNotes`/`id`/`bulletinDate`/`status`
  // KOPYALANMAZ (çocuğa özel not o günün gözlemidir).
  const kopyalaMutation = useMutation({
    mutationFn: () => fetchBulletinByDate(orgId, classId, oncekiGun(bulletinDate)),
    onSuccess: (onceki) => {
      if (!onceki) {
        setDunSonucBos(true);
        return;
      }
      setDunSonucBos(false);
      form.reset({ ...form.getValues(), title: onceki.title, content: kopyalanacakIcerik(onceki.content, gorunur) });
    },
    onError: (error: unknown) => toast.error(mapBulletinError(error)),
  });

  // §3.7 (Task 5 minor-4) — `data` handleSubmit'in verdiği, resolver'ın parse
  // ÇIKTISIDIR (.trim() dönüşümleri uygulanmış). Ham useState/getValues()
  // değerlerinden elle payload İNŞA EDİLMEZ.
  function normalizeEt(data: BultenInput): BultenInput {
    const temiz = temizleIcerik(data.content);
    const icerik = gizliBolumleriKoru(temiz, bulten?.content ?? null, gorunur);
    return { ...data, content: icerik };
  }

  const onTaslakKaydet = form.handleSubmit((data) => {
    saveMutation.mutate(normalizeEt(data));
  });

  const onYayimla = form.handleSubmit((data) => {
    publishMutation.mutate(normalizeEt(data));
  });

  const isBusy = saveMutation.isPending || publishMutation.isPending;
  const taslakVeyaYeni = !bulten || bulten.status === 'draft';

  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-natural-border-subtle bg-natural-surface-raised p-5 sm:p-6">
      <form onSubmit={(e) => void onTaslakKaydet(e)} noValidate className="flex flex-col gap-5">
        <FormField control={form.control} name="title" label={BULTEN_METIN.form.baslikEtiketi} required>
          {(field, meta) => (
            <Input {...field} id={meta.id} error={meta.invalid} aria-describedby={meta.describedBy} maxLength={120} />
          )}
        </FormField>

        {gorunur.has('etkinlikler') ? (
          <FormField control={form.control} name="content.etkinlikler" label={BULTEN_METIN.form.etkinliklerEtiketi}>
            {(field, meta) => (
              <Textarea
                {...field}
                value={field.value ?? ''}
                id={meta.id}
                rows={3}
                maxLength={2000}
                error={meta.invalid}
                aria-describedby={meta.describedBy}
              />
            )}
          </FormField>
        ) : null}

        {gorunur.has('beslenme') ? (
          <fieldset className="flex flex-col gap-2">
            <Label>{BULTEN_METIN.form.beslenmeEtiketi}</Label>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {(['kahvalti', 'ogle', 'ikindi'] as const).map((ogun) => (
                <Controller
                  key={ogun}
                  control={form.control}
                  name={`content.beslenme.${ogun}`}
                  render={({ field }) => (
                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor={`bulten-beslenme-${ogun}`}>{BULTEN_OGUN_METIN[ogun]}</Label>
                      <Select value={field.value ?? ''} onValueChange={field.onChange}>
                        <SelectTrigger id={`bulten-beslenme-${ogun}`} aria-label={BULTEN_OGUN_METIN[ogun]}>
                          <SelectValue placeholder={BULTEN_METIN.form.porsiyonYerTutucu} />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">{BULTEN_PORSIYON_METIN.all}</SelectItem>
                          <SelectItem value="some">{BULTEN_PORSIYON_METIN.some}</SelectItem>
                          <SelectItem value="none">{BULTEN_PORSIYON_METIN.none}</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                />
              ))}
            </div>
          </fieldset>
        ) : null}

        {gorunur.has('uyku') ? (
          // İnceleme düzeltmesi (I-1) — önceden `content.uyku` TEK bir
          // Controller'da çıplak taşınıyordu: zod'un refine hatası
          // (`path:['sure_dakika']`) tam yol `content.uyku.sure_dakika`de
          // oturuyor, o tek Controller'ın KENDİ `fieldState.error`ı (yalnız
          // `content.uyku` yoluna bakar) bu hatayı HİÇ GÖRMÜYORDU — 700/-5/1.5
          // girip Kaydet'e basınca form sessizce reddediliyordu (ne toast ne
          // satır-içi hata). Şimdi İKİ AYRI Controller — her biri KENDİ
          // yoluna bağlı, FormField'ın diğer alanlardaki AYNI hata-gösterim
          // kalıbını (`text-caption text-semantic-danger`) taşıyor.
          <Controller
            control={form.control}
            name="content.uyku.uyudu"
            render={({ field: uyuduField, fieldState: uyuduState }) => (
              <fieldset className="flex flex-col gap-2">
                <Label>{BULTEN_METIN.form.uykuEtiketi}</Label>
                <RadioGroup
                  value={uyuduField.value === undefined ? undefined : uyuduField.value ? 'uyudu' : 'uyumadi'}
                  onValueChange={(v) => {
                    const uyudu = v === 'uyudu';
                    uyuduField.onChange(uyudu);
                    // Uyumadı'ya dönülünce eski süre değeri form state'inde
                    // ASILI KALMASIN (RPC'nin gecersiz_girdi dalının aynası —
                    // uyudu=false iken sure_dakika YASAK).
                    if (!uyudu) form.setValue('content.uyku.sure_dakika', undefined, { shouldDirty: true });
                  }}
                  className="flex flex-row gap-6"
                >
                  <div className="flex items-center gap-2">
                    <RadioGroupItem id="bulten-uyku-evet" value="uyudu" />
                    <Label htmlFor="bulten-uyku-evet">{BULTEN_METIN.form.uykuUyuduSecenegi}</Label>
                  </div>
                  <div className="flex items-center gap-2">
                    <RadioGroupItem id="bulten-uyku-hayir" value="uyumadi" />
                    <Label htmlFor="bulten-uyku-hayir">{BULTEN_METIN.form.uykuUyumadiSecenegi}</Label>
                  </div>
                </RadioGroup>
                {uyuduState.error ? (
                  <p className="text-caption text-semantic-danger">{uyuduState.error.message}</p>
                ) : null}
                {uyuduField.value ? (
                  <Controller
                    control={form.control}
                    name="content.uyku.sure_dakika"
                    render={({ field: sureField, fieldState: sureState }) => (
                      <div className="flex max-w-xs flex-col gap-1.5">
                        <Label htmlFor="bulten-uyku-suresi">{BULTEN_METIN.form.uykuSuresiEtiketi}</Label>
                        <Input
                          id="bulten-uyku-suresi"
                          type="number"
                          min={0}
                          max={600}
                          value={sureField.value ?? ''}
                          onChange={(e) =>
                            sureField.onChange(e.target.value === '' ? undefined : Number(e.target.value))
                          }
                          onBlur={sureField.onBlur}
                          error={Boolean(sureState.error)}
                          aria-describedby={sureState.error ? 'bulten-uyku-suresi-hata' : undefined}
                        />
                        {sureState.error ? (
                          <p id="bulten-uyku-suresi-hata" className="text-caption text-semantic-danger">
                            {sureState.error.message}
                          </p>
                        ) : null}
                      </div>
                    )}
                  />
                ) : null}
              </fieldset>
            )}
          />
        ) : null}

        {gorunur.has('ruh_hali') ? (
          <FormField control={form.control} name="content.ruh_hali" label={BULTEN_METIN.form.ruhHaliEtiketi}>
            {(field, meta) => (
              <Textarea
                {...field}
                value={field.value ?? ''}
                id={meta.id}
                rows={2}
                maxLength={2000}
                error={meta.invalid}
                aria-describedby={meta.describedBy}
              />
            )}
          </FormField>
        ) : null}

        {gorunur.has('yarin_notlari') ? (
          <FormField control={form.control} name="content.yarin_notlari" label={BULTEN_METIN.form.yarinNotlariEtiketi}>
            {(field, meta) => (
              <Textarea
                {...field}
                value={field.value ?? ''}
                id={meta.id}
                rows={2}
                maxLength={2000}
                error={meta.invalid}
                aria-describedby={meta.describedBy}
              />
            )}
          </FormField>
        ) : null}

        {cocuklar.length > 0 ? (
          <fieldset className="flex flex-col gap-2">
            <Label>{BULTEN_METIN.form.ogrenciNotuEtiketi}</Label>
            <p className="text-caption text-natural-text-muted">{BULTEN_METIN.form.ogrenciNotuAciklamasi}</p>
            <div className="flex flex-col gap-2">
              {cocuklar.map((cocuk, index) => (
                <Controller
                  key={cocuk.id}
                  control={form.control}
                  name={`childNotes.${index}.note`}
                  render={({ field }) => (
                    <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
                      <Label htmlFor={`bulten-ogrenci-not-${cocuk.id}`} className="sm:w-40 sm:shrink-0">
                        {cocuk.firstName} {cocuk.lastName}
                      </Label>
                      <Input id={`bulten-ogrenci-not-${cocuk.id}`} {...field} maxLength={500} className="flex-1" />
                    </div>
                  )}
                />
              ))}
            </div>
          </fieldset>
        ) : null}

        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" variant="secondary" loading={saveMutation.isPending} disabled={isBusy}>
            {BULTEN_METIN.form.taslakKaydetButonu}
          </Button>
          {taslakVeyaYeni ? (
            <Button
              type="button"
              onClick={() => void onYayimla()}
              loading={publishMutation.isPending}
              disabled={isBusy}
            >
              {BULTEN_METIN.form.yayimlaButonu}
            </Button>
          ) : null}
          {taslakVeyaYeni ? (
            <Button
              type="button"
              variant="secondary"
              onClick={() => kopyalaMutation.mutate()}
              loading={kopyalaMutation.isPending}
              disabled={isBusy}
            >
              {BULTEN_METIN.form.duenuKopyalaButonu}
            </Button>
          ) : null}
          {bulten && bulten.status === 'draft' ? (
            // §5 tasarım hükmü — danger tonu yalnız rıza-engel uyarısında VE
            // silme ONAYINDA kullanılır (ConfirmDialog aşağıda tone="danger"
            // taşır); tetikleyici düğme galeri-sekmesi.tsx'teki `onClick={onSil}` düğmesiyle
            // AYNI (secondary/ghost) — kırmızı yalnız gerçek onay adımında.
            <Button type="button" variant="secondary" onClick={() => setSilDialogOpen(true)} disabled={isBusy}>
              {BULTEN_METIN.form.taslakSilButonu}
            </Button>
          ) : null}
        </div>

        {dunSonucBos ? <p className="text-caption text-natural-text-muted">{BULTEN_METIN.form.dunKopyalandiBos}</p> : null}
      </form>

      <ConfirmDialog
        open={silDialogOpen}
        onOpenChange={setSilDialogOpen}
        title={BULTEN_METIN.onay.silBaslik}
        description={BULTEN_METIN.onay.silAciklama}
        confirmLabel={BULTEN_METIN.onay.silOnayla}
        tone="danger"
        loading={deleteMutation.isPending}
        onConfirm={() => deleteMutation.mutate()}
      />
    </div>
  );
}
