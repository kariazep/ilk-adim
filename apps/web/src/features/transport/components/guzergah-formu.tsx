import { useState } from 'react';
import { useForm, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle } from 'lucide-react';
import { DRIVER_DOC_TYPES } from '@shared/drivers';
import { guzergahSchema, type GuzergahInput } from '@shared/transport';
import { FormField } from '../../../components/ui/form-field';
import { Input } from '../../../components/ui/input';
import { Label } from '../../../components/ui/label';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '../../../components/ui/select';
import { Button } from '../../../components/ui/button';
import { toast } from '../../../components/ui/toast';
import { belgeDurumu, type DriverRow } from '../../drivers/api';
import { DRIVERS_METIN } from '../../drivers/messages';
import type { LocationRow } from '../../locations/api';
import { transportKeys, saveServiceRoute, bosGuzergahDegerleri } from '../api';
import { TRANSPORT_METIN, mapTransportError } from '../messages';

// features/transport/components/guzergah-formu.tsx — Dalga 4 (operasyon)
// Görev 7 Adım 1: "Güzergah Ekle" kartı (eski uygulama, silindi — ServiceSection.tsx :172-260 klonu,
// personel-form.tsx'in Card+FormField iskeleti AYNEN). Kaynak add-formu
// `active`'i HİÇ toplamıyordu (handleAdd :107, eski uygulama, silindi — her zaman `active:true` sabit
// gönderiyordu) — personel-form.tsx'in "sabitleri BURADA da taşı" kalıbı
// AYNEN: form YALNIZ 5 alanı (name/plate/locationId/phone/capacity) toplar,
// `active` submit ANINDA true'ya sabitlenir.
// REVİZYON 2026-08-24 (G34 Görev D4): sayım "4 alan" idi, locationId'yi
// (G20 devir kapanışı B ADIM 1'de eklendi) atlıyordu — 5'e düzeltildi.
//
// G21 Faz 5-B — şoför Select'i ARTIK `drivers` tablosundan (fetchDrivers,
// status==='active' filtreli — routes/transport/index.tsx'te süzülüp
// `driverRows` prop'una taşınır; ESKİ StaffMemberRow[]/servisSoforleri()
// KAYNAĞININ YERİNE). REVİZYON 2026-08-24 (G34 Görev D3): eski
// `driverStaffId` alanı guzergahSchema'dan (@shared/transport) SÖKÜLDÜ —
// bu form ZATEN onu hiç render ETMİYORDU (her zaman '' kalırdı), söküm bu
// kartın DAVRANIŞINI DEĞİŞTİRMEDİ. Şoför seçimi RHF DIŞI bir `driverId`
// state'i ile yönetilir (guzergahSchema'da bu alan YOK, @shared şemasına
// DOKUNULMAZ — kart kapsamı) ve submit'te saveServiceRoute'a AYRI bir
// parametre olarak taşınır (transport/api.ts'in koşullu-anahtar 4.
// parametresi).
//
// Şoför seçilince telefon otomatik dolar (kaynak :83-89 AYNEN; eski uygulama, silindi) — driver.phone
// DOLUYSA `phone` alanına yazılır; driver'ın telefonu YOKSA veya "Şoför
// seçilmedi" seçilirse mevcut `phone` DEĞERİ KORUNUR (kaynağın `if (driver?.
// phone)` koşulunun BİREBİR karşılığı — boş driver telefonunu ASLA temizlemez).
const SOFOR_YOK = 'yok';

// atama-dialog.tsx:suresiDolmusBelgeAdlari İLE AYNI hesap — iki dosya AYRI
// bileşenler (birbirini import ETMEZ, ui/ bileşenleri arası çapraz fonksiyon
// ithali emsali YOK), bu yüzden küçük saf fonksiyon BURADA da türetilir
// (DRIVER_STATUS_ETIKET'in sofor-listesi.tsx/sofor-ozet-kartlari.tsx/sofor-
// detay-dialog.tsx'te ayrı ayrı türetilmesiyle AYNI kabul edilmiş kalıp — tek
// kaynak @shared/drivers'ın DRIVER_DOC_TYPES'ı, Türkçe kopya AÇILMAZ).
function suresiDolmusBelgeAdlari(driver: DriverRow): string[] {
  const adlar: string[] = [];
  if (belgeDurumu(driver.licenseExpiresAt) === 'suresi_dolmus') {
    adlar.push(DRIVER_DOC_TYPES.find((d) => d.slug === 'ehliyet')?.etiket ?? 'Ehliyet');
  }
  if (belgeDurumu(driver.srcExpiresAt) === 'suresi_dolmus') {
    adlar.push(DRIVER_DOC_TYPES.find((d) => d.slug === 'src-belgesi')?.etiket ?? 'SRC Belgesi');
  }
  if (belgeDurumu(driver.psychoExpiresAt) === 'suresi_dolmus') {
    adlar.push(DRIVER_DOC_TYPES.find((d) => d.slug === 'psikoteknik')?.etiket ?? 'Psikoteknik Raporu');
  }
  return adlar;
}

export interface GuzergahFormuProps {
  orgId: string;
  /** G21 Faz 5-B — fetchDrivers sonucundan status==='active' ile süzülmüş
   *  liste (routes/transport/index.tsx). */
  driverRows: DriverRow[];
  /** G21 Devir kapanışı B ADIM 1 — useLocations()'tan (routes/transport/
   *  index.tsx). `sofor-form-dialog.tsx`in AYNI `locations` prop'u/`cokluKampus`
   *  kalıbı: yalnız `locations.length > 1` iken kampüs Select'i render edilir. */
  locations: LocationRow[];
  /** G93-F — form artık `Sheet` içinde açılıyor (routes/transport/index.tsx);
   *  kayıt başarılı olunca Sheet'i kapatmak için çağrılır. */
  onBasari?: () => void;
}

export function GuzergahFormu({ orgId, driverRows, locations, onBasari }: GuzergahFormuProps) {
  const queryClient = useQueryClient();
  const { ekle } = TRANSPORT_METIN;
  const [driverId, setDriverId] = useState<string | null>(null);
  // sofor-form-dialog.tsx `cokluKampus` İLE AYNI isim/hesap.
  const cokluKampus = locations.length > 1;

  const form = useForm<GuzergahInput>({
    // classes/class-form-dialog.tsx İLE AYNI gerekçeli dar dönüşüm — capacity
    // trSayi(z.number(…)) (G114-A, @shared/sayi) alanıdır; z.preprocess giriş tipini
    // unknown'a düşürdüğünden zodResolver'ın statik çıkarımı ClassFormInput
    // benzeri satır satır uyuşmuyor (dolu girdide RHF'de ham metin durur).
    resolver: zodResolver(guzergahSchema) as Resolver<GuzergahInput>,
    // `bosGuzergahDegerleri()` (api.ts, bu karta göre YALNIZ saveServiceRoute
    // payload'ı değişebilir — bu fonksiyona DOKUNULMADI) `locationId` anahtarını
    // TAŞIMAZ; controlled Select'in `field.value` her zaman TANIMLI olsun diye
    // burada YEREL olarak '' ile TAMAMLANIR (RHF'nin kendi defaultValues'unun
    // ÜZERİNE — api.ts'teki fonksiyon KORUNUR).
    defaultValues: { ...bosGuzergahDegerleri(), locationId: '' },
  });

  const saveMutation = useMutation({
    // driverId YALNIZ gerçek bir seçim varken 4. parametre olarak taşınır —
    // bu form YALNIZ yeni rota OLUŞTURUR (routeId hep null), create dalında
    // driverId anahtarının VARLIĞI/YOKLUĞU aynı sonucu üretir (ikisi de
    // driver_id=null, 20260813130000_g21_sofor_rota_entegrasyon.sql:370-383
    // — v_has_driver_key create dalında OKUNMAZ). "Şoför seçilmedi" durumunda
    // 4. parametreyi TAMAMEN atlamak — tests/routes/transport.test.tsx'in
    // (KAPSAM DIŞI, DOKUNULMAZ) `toHaveBeenCalledWith(orgId, null, {...})`
    // ÜÇ-argümanlı sıkı assert'lerini regresyonsuz bırakır (dördüncü argüman
    // hiç YOK iken çağrı imzası eskisiyle BİREBİR aynı kalır).
    mutationFn: (values: GuzergahInput) =>
      driverId
        ? saveServiceRoute(orgId, null, { ...values, active: true }, driverId)
        : saveServiceRoute(orgId, null, { ...values, active: true }),
    onSuccess: () => {
      toast.success(ekle.basarili);
      form.reset({ ...bosGuzergahDegerleri(), locationId: '' });
      setDriverId(null);
      void queryClient.invalidateQueries({ queryKey: transportKeys.list(orgId) });
      onBasari?.();
    },
    onError: (error: unknown) => toast.error(mapTransportError(error)),
  });

  const onSubmit = form.handleSubmit((values) => saveMutation.mutate(values));

  function handleDriverChange(value: string) {
    const nextId = value === SOFOR_YOK ? null : value;
    setDriverId(nextId);
    const driver = driverRows.find((row) => row.id === nextId);
    if (driver?.phone) {
      form.setValue('phone', driver.phone);
    }
  }

  const seciliSofor = driverRows.find((row) => row.id === driverId) ?? null;
  const suresiDolmusBelgeler = seciliSofor ? suresiDolmusBelgeAdlari(seciliSofor) : [];

  return (
    // G93-F/B DÜZELTME TURU 1 — başlık artık YALNIZ SheetTitle'de
    // (routes/transport/index.tsx); Card+CardHeader kaldırıldı, kök testid'i
    // taşıyan sade bir kapsayıcıya geçildi (çift başlık + çift çerçeve
    // giderildi, Opus denetim bulgusu [düşük]).
    <div data-testid="guzergah-formu-karti" className="flex flex-col gap-4">
      {driverRows.length === 0 ? (
        <p data-testid="guzergah-formu-sofor-yok" className="text-caption text-natural-text-secondary">
          {ekle.soforYok}
        </p>
      ) : null}

      <form onSubmit={(e) => void onSubmit(e)} noValidate className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <FormField control={form.control} name="name" label={ekle.alanlar.name.etiket} required>
          {(field, meta) => (
            <Input {...field} id={meta.id} error={meta.invalid} aria-describedby={meta.describedBy} />
          )}
        </FormField>

        <FormField control={form.control} name="plate" label={ekle.alanlar.plate.etiket}>
          {(field, meta) => (
            <Input {...field} id={meta.id} error={meta.invalid} aria-describedby={meta.describedBy} />
          )}
        </FormField>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="guzergah-formu-sofor">{ekle.alanlar.driver.etiket}</Label>
          <Select value={driverId ?? SOFOR_YOK} onValueChange={handleDriverChange}>
            <SelectTrigger id="guzergah-formu-sofor" aria-label={ekle.alanlar.driver.etiket}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={SOFOR_YOK}>{ekle.alanlar.driver.yok}</SelectItem>
              {driverRows.map((row) => (
                <SelectItem key={row.id} value={row.id}>
                  {row.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {suresiDolmusBelgeler.length > 0 ? (
            <p
              data-testid="guzergah-formu-belge-uyarisi"
              className="flex items-center gap-1.5 rounded-xl border border-semantic-warning/30 bg-semantic-warning-bg px-3 py-2 text-caption font-semibold text-semantic-warning"
            >
              <AlertTriangle size={13} aria-hidden /> {DRIVERS_METIN.atama.belgeUyarisi(suresiDolmusBelgeler.join(', '))}
            </p>
          ) : null}
        </div>

        {cokluKampus ? (
          <FormField
            control={form.control}
            name="locationId"
            label={DRIVERS_METIN.form.alanlar.locationId.etiket}
          >
            {(field, meta) => (
              <Select value={field.value || undefined} onValueChange={field.onChange}>
                <SelectTrigger id={meta.id} error={meta.invalid} aria-describedby={meta.describedBy} onBlur={field.onBlur}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {locations.map((location) => (
                    <SelectItem key={location.id} value={location.id}>
                      {location.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </FormField>
        ) : null}

        <FormField control={form.control} name="phone" label={ekle.alanlar.phone.etiket}>
          {(field, meta) => (
            <Input {...field} id={meta.id} type="tel" error={meta.invalid} aria-describedby={meta.describedBy} />
          )}
        </FormField>

        <FormField control={form.control} name="capacity" label={ekle.alanlar.capacity.etiket}>
          {(field, meta) => (
            <Input
              id={meta.id}
              name={field.name}
              ref={field.ref}
              onBlur={field.onBlur}
              value={field.value === undefined ? '' : field.value}
              onChange={(e) => {
                const raw = e.target.value;
                // Form tuzağı (a, classes/class-form-dialog.tsx İLE AYNI):
                // boş → undefined (ham '' ön-işlemde undefined olup TAM_SAYI_HATA
                // ile submit'i engellerdi + api.ts'nin
                // CAPACITY LANDMINE önlemiyle uyumlu — undefined anahtar
                // JSON.stringify ile OMIT edilir, RPC'de gerçek SQL NULL
                // okunur, ham '0' değeri asla RPC'ye gitmez).
                field.onChange(raw === '' ? undefined : (raw as unknown as number));
              }}
              error={meta.invalid}
              aria-describedby={meta.describedBy}
            />
          )}
        </FormField>

        <div className="flex items-end sm:col-span-2 sm:justify-end">
          <Button type="submit" loading={saveMutation.isPending}>
            {ekle.kaydet}
          </Button>
        </div>
      </form>
    </div>
  );
}
