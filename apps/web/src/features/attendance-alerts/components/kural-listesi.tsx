import { useEffect, useMemo, useState } from 'react';
import { useForm, useFieldArray, useWatch, type Control } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  alertRulesPayloadSchema,
  ALERT_KANAL_SLUGS,
  SAYIM_TIPI_SLUGS,
  PASIF_KANALLAR,
  type AlertKanal,
  type AlertRuleInput,
  type AlertRulesPayloadInput,
  type SablonTip,
} from '@shared/attendance-alerts';
import { FormField } from '../../../components/ui/form-field';
import { Input } from '../../../components/ui/input';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '../../../components/ui/select';
import { Switch } from '../../../components/ui/switch';
import { Button } from '../../../components/ui/button';
import { Badge } from '../../../components/ui/badge';
import { EmptyState } from '../../../components/ui/empty-state';
import { ConfirmDialog } from '../../../components/ui/confirm-dialog';
import { toast } from '../../../components/ui/toast';
import { attendanceAlertKeys, saveAlertRules, type AlertRuleRow, type AlertTemplateRow } from '../api';
import { ATTENDANCE_ALERT_METIN, mapAttendanceAlertError, formatPasifKuralUyari } from '../messages';
import { useLocations } from '../../../hooks/use-locations';

// features/attendance-alerts/components/kural-listesi.tsx — G24 Faz 4
// (Görev 4) §3.B.3: Ayarlar > Devamsızlık ekranının "Uyarı kuralları"
// bölümü. Form kalıbı isleyis/gunluk-akis.tsx'in `values:` + `keepDirtyValues`
// ilkesi AYNEN — burada `useFieldArray` ile genişler.
//
// Ö-3 TAM LİSTE SÖZLEŞMESİ (bağlayıcı, kart §3.B.3): `saveAlertRules` HER
// ZAMAN org'un TAM kural listesini taşır. Kampüs filtresi (`kampusFiltre`
// state'i) YALNIZ hangi satırların GÖSTERİLECEĞİNİ belirler — RHF'nin
// `rules` field array'i asla filtrelenmez, submit her zaman TÜM satırları
// içerir. "Kaldır" düğmesi de field array'den GERÇEKTEN `remove()` ÇAĞIRMAZ
// (mevcut/kayıtlı bir kural için) — yalnız `kaldirilanIds` yerel state'ine
// eklenir; submit anında bu id'ler payload'dan ÇIKARILIR (save_alert_rules
// PUT semantiği: listede olmayan kural sunucuda aktif=false'a çekilir,
// SİLİNMEZ). Henüz KAYDEDİLMEMİŞ (id'siz) yeni satırlar için "Kaldır"
// gerçekten `remove()` çağırır — o satırın DB'de hiç karşılığı yoktur,
// pasifleştirme kavramı geçerli değildir.
const TUM_KAMPUSLER = '__tum_kampusler__';

function toFormRules(rows: AlertRuleRow[]): AlertRuleInput[] {
  return rows.map((r) => ({
    id: r.id,
    esikGunSayisi: r.esikGunSayisi,
    sayimTipi: r.sayimTipi,
    bildirimTipi: r.bildirimTipi,
    locationId: r.locationId,
    sablonId: r.sablonId,
    aktif: r.aktif,
  }));
}

const K = ATTENDANCE_ALERT_METIN;

export interface KuralListesiProps {
  orgId: string;
  rules: AlertRuleRow[];
  templates: AlertTemplateRow[];
  onDirtyChange: (dirty: boolean) => void;
}

export function KuralListesi({ orgId, rules, templates, onDirtyChange }: KuralListesiProps) {
  const { locations } = useLocations();
  const queryClient = useQueryClient();

  // sablonTipleri — `alertRulesPayloadSchema`'nın şablon-tipi eşleşme
  // doğrulaması için gereken harita (RPC'nin `select tip into v_sablon_tip`
  // sorgusunun istemci-taraflı aynası, @shared/attendance-alerts başlık yorumu).
  const sablonTipleri = useMemo(
    () => Object.fromEntries(templates.map((t) => [t.id, t.tip])) as Record<string, SablonTip>,
    [templates],
  );

  // Stabil referans: React Query `rules`/`templates` verisi değişmediği
  // sürece AYNI nesneyi döner — isleyis/gunluk-akis.tsx'in `values: query.data`
  // kalıbının BURADAKİ karşılığı (aksi halde her render'da yeni bir dizi
  // üretilip RHF'nin `values` karşılaştırması gereksiz sıfırlamalar yapardı).
  const formRules = useMemo(() => toFormRules(rules), [rules]);
  const formValues = useMemo<AlertRulesPayloadInput>(
    () => ({ organizationId: orgId, rules: formRules }),
    [orgId, formRules],
  );

  const form = useForm<AlertRulesPayloadInput>({
    values: formValues,
    resetOptions: { keepDirtyValues: true },
    resolver: zodResolver(alertRulesPayloadSchema(sablonTipleri)),
  });
  const { control } = form;
  const { fields, append, remove } = useFieldArray({ control, name: 'rules' });
  const watchedRules = useWatch({ control, name: 'rules' }) ?? [];

  const [kampusFiltre, setKampusFiltre] = useState<string>('all');
  const [kaldirilanIds, setKaldirilanIds] = useState<Set<string>>(new Set());
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pendingPayload, setPendingPayload] = useState<AlertRulesPayloadInput | null>(null);

  const kirli = form.formState.isDirty || kaldirilanIds.size > 0;
  useEffect(() => onDirtyChange(kirli), [kirli, onDirtyChange]);

  const mutation = useMutation({
    mutationFn: (payload: AlertRulesPayloadInput) => saveAlertRules(payload),
    onSuccess: () => {
      toast.success(K.ayarlar.kurallar.kaydedildiBildirimi);
      setKaldirilanIds(new Set());
      setConfirmOpen(false);
      setPendingPayload(null);
      void queryClient.invalidateQueries({ queryKey: attendanceAlertKeys.rules(orgId) });
    },
    onError: (error: unknown) => toast.error(mapAttendanceAlertError(error)),
  });

  const onSubmit = form.handleSubmit((values) => {
    // Ö-3: kaldırılacak (id taşıyan, kaldirilanIds içindeki) kurallar
    // payload'dan çıkarılır — sunucu bunları "listede yok" sayıp aktif=false'a
    // çeker. Tüm DİĞER kurallar (filtre ne olursa olsun) AYNEN taşınır.
    const filtered = values.rules.filter((r) => !r.id || !kaldirilanIds.has(r.id));
    const payload: AlertRulesPayloadInput = { organizationId: values.organizationId, rules: filtered };
    if (kaldirilanIds.size > 0) {
      setPendingPayload(payload);
      setConfirmOpen(true);
    } else {
      mutation.mutate(payload);
    }
  });

  function kaldirToggle(id: string) {
    setKaldirilanIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function kuralEkle() {
    const varsayilanSablon = templates.find((t) => t.tip === 'resmi_yazi') ?? templates[0];
    append({
      esikGunSayisi: 1,
      sayimTipi: 'toplam',
      bildirimTipi: 'resmi_yazi',
      locationId: null,
      sablonId: varsayilanSablon?.id ?? '',
      aktif: true,
    });
  }

  const kampusGorunur = locations.length > 1; // G20 ilkesi — tek kampüslü okulda kolon hiç gösterilmez.
  const kampusFiltresiYardimGorunur = kampusGorunur && kampusFiltre !== 'all' && kaldirilanIds.size > 0;

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h2 className="text-title font-semibold text-natural-text">{K.ayarlar.kurallar.baslik}</h2>
        <p className="mt-1 text-body text-natural-text-secondary">{K.ayarlar.kurallar.aciklama}</p>
      </div>

      {kampusGorunur ? (
        <div className="max-w-xs">
          <label htmlFor="uyari-kampus-filtre" className="sr-only">
            {K.ayarlar.kurallar.kampusFiltresiEtiket}
          </label>
          <Select value={kampusFiltre} onValueChange={setKampusFiltre}>
            <SelectTrigger id="uyari-kampus-filtre" aria-label={K.ayarlar.kurallar.kampusFiltresiEtiket}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{K.ayarlar.kurallar.tumKampusler}</SelectItem>
              {locations.map((l) => (
                <SelectItem key={l.id} value={l.id}>
                  {l.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      ) : null}
      {kampusFiltresiYardimGorunur ? (
        <p className="text-caption text-natural-text-muted">{K.ayarlar.kurallar.kampusFiltresiYardim}</p>
      ) : null}

      <form onSubmit={(e) => void onSubmit(e)} noValidate className="flex flex-col gap-4">
        {fields.length === 0 ? (
          <EmptyState title={K.ayarlar.kurallar.bos.baslik} description={K.ayarlar.kurallar.bos.aciklama} />
        ) : (
          <div className="flex flex-col gap-3">
            {fields.map((rowField, index) => {
              const rowValue = watchedRules[index];
              const rowId = rowValue?.id;
              const kaldirilmisMi = Boolean(rowId && kaldirilanIds.has(rowId));
              // Kampüs filtresi YALNIZ görüntülemeyi daraltır — payload'a
              // ASLA yansımaz (yukarıdaki dosya-başı Ö-3 notu).
              const gorunur =
                !kampusGorunur || kampusFiltre === 'all' || (rowValue?.locationId ?? TUM_KAMPUSLER) === kampusFiltre;
              if (!gorunur) return null;

              return (
                <KuralSatiri
                  key={rowField.id}
                  index={index}
                  control={control}
                  rowValue={rowValue}
                  templates={templates}
                  locations={locations}
                  kampusGorunur={kampusGorunur}
                  kaldirilmisMi={kaldirilmisMi}
                  onKaldir={() => {
                    if (rowId) kaldirToggle(rowId);
                    else remove(index);
                  }}
                />
              );
            })}
          </div>
        )}

        <div className="flex items-center justify-between gap-3">
          <Button type="button" variant="secondary" onClick={kuralEkle}>
            {K.ayarlar.kurallar.kuralEkleButonu}
          </Button>
          <Button type="submit" loading={mutation.isPending} aria-label={K.ayarlar.kurallar.kaydetAriaEtiketi}>
            {K.ayarlar.kurallar.kaydetButonu}
          </Button>
        </div>
      </form>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={K.ayarlar.kurallar.pasifOnay.baslik}
        description={formatPasifKuralUyari(kaldirilanIds.size)}
        confirmLabel={K.ayarlar.kurallar.pasifOnay.onayla}
        tone="danger"
        loading={mutation.isPending}
        onConfirm={() => {
          if (pendingPayload) mutation.mutate(pendingPayload);
        }}
      />
    </div>
  );
}

interface KuralSatiriProps {
  index: number;
  control: Control<AlertRulesPayloadInput>;
  rowValue: AlertRuleInput | undefined;
  templates: AlertTemplateRow[];
  locations: { id: string; name: string }[];
  kampusGorunur: boolean;
  kaldirilmisMi: boolean;
  onKaldir: () => void;
}

// Tek bir kural satırı — soluk "kaldırılacak" özeti YA DA tam düzenlenebilir
// form. `PASIF_KANALLAR` (yalnız `eposta`) + `uygulama_ici` kanal
// seçicide DAİMA disabled + "Yakında" rozetli (bu ikinci muamele UI
// kararıdır — @shared/attendance-alerts:PASIF_KANALLAR yorumuna bakınız,
// ekran/bildirim yüzeyi bu MVP'de yok). Radix'in disabled SelectItem'ı
// MEVCUT seçili değeri GİZLEMEZ — yalnız YENİ seçimi engeller, bu yüzden
// var olan eposta/uygulama_ici kayıtları görünür/düzenlenebilir kalır.
function KuralSatiri({
  index,
  control,
  rowValue,
  templates,
  locations,
  kampusGorunur,
  kaldirilmisMi,
  onKaldir,
}: KuralSatiriProps) {
  if (kaldirilmisMi && rowValue) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-lg border border-natural-border-subtle bg-natural-cream p-4 opacity-60">
        <span className="text-body text-natural-text-secondary">
          {K.ayarlar.kurallar.alanlar.esik.etiket}: {rowValue.esikGunSayisi} ·{' '}
          {K.kanalEtiketleri[rowValue.bildirimTipi]}
        </span>
        <div className="flex items-center gap-2">
          <Badge tone="warning">{K.ayarlar.kurallar.kaldirilacakRozeti}</Badge>
          <Button type="button" variant="secondary" size="sm" onClick={onKaldir}>
            {K.ayarlar.kurallar.geriAlButonu}
          </Button>
        </div>
      </div>
    );
  }

  const kanalValue = rowValue?.bildirimTipi;
  const uygunSablonlar = kanalValue === 'resmi_yazi' ? templates.filter((t) => t.tip === kanalValue) : templates;

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-natural-border-subtle p-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <FormField
          control={control}
          name={`rules.${index}.esikGunSayisi`}
          label={K.ayarlar.kurallar.alanlar.esik.etiket}
          description={K.ayarlar.kurallar.alanlar.esik.aciklama}
        >
          {(field, meta) => (
            <Input
              id={meta.id}
              name={field.name}
              ref={field.ref}
              onBlur={field.onBlur}
              type="number"
              min={1}
              max={365}
              value={field.value === undefined ? '' : field.value}
              onChange={(e) => {
                const raw = e.target.value;
                field.onChange(raw === '' ? undefined : (raw as unknown as number));
              }}
              error={meta.invalid}
              aria-describedby={meta.describedBy}
            />
          )}
        </FormField>

        <FormField control={control} name={`rules.${index}.sayimTipi`} label={K.ayarlar.kurallar.alanlar.sayimTipi.etiket}>
          {(field, meta) => (
            <Select value={field.value} onValueChange={field.onChange}>
              <SelectTrigger id={meta.id} error={meta.invalid} aria-describedby={meta.describedBy} onBlur={field.onBlur}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {SAYIM_TIPI_SLUGS.map((slug) => (
                  <SelectItem key={slug} value={slug}>
                    {K.ayarlar.kurallar.sayimTipleri[slug]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </FormField>
      </div>
      <p className="text-caption text-natural-text-muted">
        {K.ayarlar.kurallar.sayimTipiAciklamalari.ardisik} · {K.ayarlar.kurallar.sayimTipiAciklamalari.toplam}
      </p>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <FormField control={control} name={`rules.${index}.bildirimTipi`} label={K.ayarlar.kurallar.alanlar.kanal.etiket}>
          {(field, meta) => (
            <Select value={field.value} onValueChange={field.onChange}>
              <SelectTrigger id={meta.id} error={meta.invalid} aria-describedby={meta.describedBy} onBlur={field.onBlur}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ALERT_KANAL_SLUGS.map((slug) => {
                  const pasif = isPasifKanal(slug);
                  return (
                    <SelectItem key={slug} value={slug} disabled={pasif}>
                      {K.kanalEtiketleri[slug]}
                      {pasif ? (
                        <>
                          {' '}
                          <Badge tone="neutral">{K.ayarlar.kurallar.yakindaRozeti}</Badge>
                        </>
                      ) : null}
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
          )}
        </FormField>

        {kampusGorunur ? (
          <FormField control={control} name={`rules.${index}.locationId`} label={K.ayarlar.kurallar.alanlar.kampus.etiket}>
            {(field, meta) => (
              <Select
                value={field.value ?? TUM_KAMPUSLER}
                onValueChange={(v) => field.onChange(v === TUM_KAMPUSLER ? null : v)}
              >
                <SelectTrigger id={meta.id} error={meta.invalid} aria-describedby={meta.describedBy} onBlur={field.onBlur}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={TUM_KAMPUSLER}>{K.ayarlar.kurallar.tumKampusler}</SelectItem>
                  {locations.map((l) => (
                    <SelectItem key={l.id} value={l.id}>
                      {l.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </FormField>
        ) : null}
      </div>

      <FormField
        control={control}
        name={`rules.${index}.sablonId`}
        label={K.ayarlar.kurallar.alanlar.sablon.etiket}
        description={
          kanalValue === 'eposta' || kanalValue === 'uygulama_ici'
            ? K.ayarlar.kurallar.uygulamaIciSablonSerbestligi
            : undefined
        }
      >
        {(field, meta) => (
          <Select value={field.value} onValueChange={field.onChange}>
            <SelectTrigger id={meta.id} error={meta.invalid} aria-describedby={meta.describedBy} onBlur={field.onBlur}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {uygunSablonlar.map((t) => (
                <SelectItem key={t.id} value={t.id}>
                  {K.ayarlar.sablon.resmiYaziBaslik}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </FormField>

      <div className="flex items-center justify-between gap-3">
        <FormField control={control} name={`rules.${index}.aktif`} label={K.ayarlar.kurallar.alanlar.aktif.etiket} className="flex-row items-center gap-2">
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
        <Button type="button" variant="secondary" size="sm" onClick={onKaldir}>
          {K.ayarlar.kurallar.kaldirButonu}
        </Button>
      </div>
    </div>
  );
}

function isPasifKanal(kanal: AlertKanal): boolean {
  // eposta -> @shared/attendance-alerts:PASIF_KANALLAR (D5). uygulama_ici ->
  // AYRI bir UI kararı (ekran/bildirim yüzeyi bu MVP'de yok) — kart §3.B.3.
  return (PASIF_KANALLAR as readonly string[]).includes(kanal) || kanal === 'uygulama_ici';
}
