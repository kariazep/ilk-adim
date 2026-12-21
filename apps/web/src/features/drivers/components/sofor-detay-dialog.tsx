import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, X, AlertTriangle } from 'lucide-react';
import { DRIVER_DOC_TYPES, DRIVER_STATUS_VALUES, type DriverDocTypeSlug } from '@shared/drivers';
import { cn } from '../../../lib/cn';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogBody } from '../../../components/ui/dialog';
import { Avatar } from '../../../components/ui/avatar';
import { Badge } from '../../../components/ui/badge';
import { Button } from '../../../components/ui/button';
import { FileTrigger } from '../../../components/ui/file-trigger';
import { Skeleton } from '../../../components/ui/skeleton';
import { toast } from '../../../components/ui/toast';
import {
  driverKeys,
  revealDriverNationalId,
  signDriverFileView,
  uploadDriverDocumentFile,
  uploadDriverPhoto,
  deleteDriverFile,
  setDriverDocument,
  belgeDurumu,
  soforBelgeOzeti,
  biryilSonrasi,
  yasUyarisi,
  fetchDriverDocuments,
  fetchDriverAssignments,
  DRIVER_DOC_ACCEPT_TYPES,
  DRIVER_PHOTO_ACCEPT_TYPES,
  type DriverRow,
  type DriverDocumentRow,
} from '../api';
import { DRIVERS_METIN, mapDriversError, DRIVER_STATUS_TONE, BELGE_DURUM_TONE } from '../messages';

// features/drivers/components/sofor-detay-dialog.tsx — G21 Faz 5-B Adım 1:
// "Şoför Detayı" salt-okunur görünüm + TC göster/gizle + belge/foto yükleme +
// açık atama listesi. Kalıp: nakil-dialog.tsx (kontrollü Dialog + kendi
// mutation/invalidation'ı) + evrak-yukleme-widget.tsx (EvrakYuklemeWidget
// klonu, belge upload/görüntüle/kaldır) + photo-section.tsx PhotoSection (Avatar +
// imzalı-URL sorgusu + FileTrigger).
//
// ⚠ TC KİMLİK NO GÜVENLİĞİ (Adım 1 açık talimatı) — `revealMutation`'ın
// döndürdüğü ham değer YALNIZ bu bileşenin `revealed` state'inde durur.
// Panoya kopyalama butonu/tarayıcı pano API'si/hata-günlüğü yazımı/kalıcı
// tarayıcı depolaması BİLİNÇLİ OLARAK EKLENMEZ — her
// "TC'yi Göster" tıklaması sunucuda `driver.national_id_viewed` audit kaydı
// ile ZATEN denetlenir
// (reveal_driver_national_id RPC'si, 20260813120000_g21_sofor_rpc.sql:
// 119-151); istemci bunun ÜZERİNE ikinci bir iz BIRAKMAZ — "Gizle" (veya
// dialog kapanışı, bileşen unmount) değeri state'ten SİLER, kalıcı hiçbir
// yere yazılmaz.
//
// Belge dosya yolu (file_path) DriverRow'da YOK — get_drivers RPC'si
// (Faz 2-A) yalnız toplu `submitted_doc_types` (slug dizisi) döner, tek tek
// dosya yolunu DEĞİL. G21 Faz 5-B düzeltme turu (Opus KARAR 2) — bu sorgu
// artık features/drivers/api.ts:fetchDriverDocuments'ta TEK KAYNAK (önceki
// tur burada doğrudan `supabase` ile kurmuştu, api.ts'in o fazdaki dar
// kapsamı yüzünden — artık gerek kalmadı).
//
// DRIVER_STATUS_VALUES'tan türetilmiş etiket haritası — sofor-listesi.tsx/
// sofor-ozet-kartlari.tsx'teki AYNI yerel-türetim kalıbı (tek kaynak
// @shared/drivers, burada bir Türkçe KOPYA AÇILMAZ).
const DRIVER_STATUS_ETIKET: Record<string, string> = Object.fromEntries(
  DRIVER_STATUS_VALUES.map((v) => [v.slug, v.etiket]),
);

// ISO 'YYYY-AA-GG' → 'GG.AA.YYYY' — SAF METİN dönüşümü, `new Date(isoString)`
// KULLANILMAZ (date-utils.ts başlık uyarısı: saat dilimine göre bir gün
// kayabilir) — bu alanlar salt-OKUNUR gösterim olduğundan Date nesnesine hiç
// gerek yok.
function trTarih(value: string | null): string {
  if (!value) return DRIVERS_METIN.liste.bosHucre;
  const [year, month, day] = value.split('-');
  return `${day}.${month}.${year}`;
}

// G21 Devir kapanışı A — `driver_route_assignments.unassigned_at` bir TAKVİM
// GÜNÜ değil bir ANLIK (timestamptz) — trTarih'in bare 'YYYY-AA-GG'
// dilimlemesi burada YANLIŞ olur (UTC parçası İstanbul takvim gününden
// farklı olabilir). `bugunTarihIstanbul()` (api.ts) İLE AYNI Europe/Istanbul
// `Intl.DateTimeFormat` deseni — `new Date(value)` BURADA GÜVENLİDİR çünkü
// `value` saat-dilimi bilgisi TAŞIYAN tam bir ISO damgadır (bare takvim
// tarihi DEĞİL, date-utils.ts uyarısının hedeflediği durum bu değil).
function timestampTarihIstanbul(value: string): string {
  const parts = new Intl.DateTimeFormat('tr-TR', {
    timeZone: 'Europe/Istanbul',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).formatToParts(new Date(value));
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${get('day')}.${get('month')}.${get('year')}`;
}

function AlanGoster({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-caption text-natural-text-muted">{label}</span>
      <span className="text-body text-natural-text">{value}</span>
    </div>
  );
}

// G21 Devir kapanışı C — sağlık raporu/adli sicil VERİLİŞ tarihi olarak
// tutuluyor (mevzuat dayanağı için api.ts:soforBelgeOzeti yorumuna bkz.);
// bu alan hem veriliş tarihini hem `biryilSonrasi()`den türetilmiş son-
// geçerlilik gününü + o günün KENDİ `belgeDurumu` rozetini gösterir.
// `ipucu` metni (messages.ts) sağlık raporunda mevzuat, adli sicilde
// "okul politikası" ibaresini TAŞIR — ikisi farklı dayanaklı olduğundan
// AYRI metin (aynı bileşen, farklı prop).
function SaglikAdliSicilAlani({
  label,
  verilisTarihi,
  ipucu,
}: {
  label: string;
  verilisTarihi: string | null;
  ipucu: (gecerlilikTarihi: string) => string;
}) {
  const gecerlilikTarihi = verilisTarihi ? biryilSonrasi(verilisTarihi) : null;
  const durum = gecerlilikTarihi ? belgeDurumu(gecerlilikTarihi) : null;
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-caption text-natural-text-muted">{label}</span>
      <span className="text-body text-natural-text">{trTarih(verilisTarihi)}</span>
      {gecerlilikTarihi && durum ? (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-caption text-natural-text-secondary">{ipucu(trTarih(gecerlilikTarihi))}</span>
          <Badge tone={BELGE_DURUM_TONE[durum]}>{DRIVERS_METIN.belgeDurumu[durum]}</Badge>
        </div>
      ) : null}
    </div>
  );
}

export interface SoforDetayDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  orgId: string;
  driver: DriverRow;
}

export function SoforDetayDialog({ open, onOpenChange, orgId, driver }: SoforDetayDialogProps) {
  const queryClient = useQueryClient();
  const { form: F } = DRIVERS_METIN;
  const [revealed, setRevealed] = useState<string | null>(null);

  function invalidateListe() {
    void queryClient.invalidateQueries({ queryKey: driverKeys.list(orgId) });
  }

  const revealMutation = useMutation({
    mutationFn: () => revealDriverNationalId(orgId, driver.id),
    onSuccess: (value) => setRevealed(value),
    onError: (error: unknown) => toast.error(mapDriversError(error)),
  });

  function tcToggle() {
    if (revealed !== null) {
      setRevealed(null);
      return;
    }
    revealMutation.mutate();
  }

  const belgelerQuery = useQuery({
    queryKey: driverKeys.belgeler(orgId, driver.id),
    queryFn: () => fetchDriverDocuments(orgId, driver.id),
    enabled: open,
  });

  // G21 Devir kapanışı A — TAM atama geçmişi (açık + kapanmış), en yeniden
  // eskiye. Eskiden bu bölüm `driver.routeNames`i (yalnız İSİM dizisi, get_
  // drivers RPC'sinin `unassigned_at is null` süzgeciyle ürettiği) okuyordu
  // — o alan ne kapanış tarihini ne açık/kapalı ayrımını taşıyordu. Artık
  // `fetchDriverAssignments` (aynı sorgu atama-dialog.tsx ile PAYLAŞILIR,
  // `driverKeys.atamalar` anahtarı sayesinde aynı cache girdisini kullanır).
  const assignmentsQuery = useQuery({
    queryKey: driverKeys.atamalar(orgId, driver.id),
    queryFn: () => fetchDriverAssignments(orgId, driver.id),
    enabled: open,
  });

  const photoSignedUrlQuery = useQuery({
    // photo-section.tsx signedUrlQuery anahtarı ('child-photo-signed-url') İLE AYNI kalıp — org-kapsamlı §10.2 anahtar
    // sözleşmesinin DIŞINDA (bir depolama imzası, alan varlığı değil).
    queryKey: driverKeys.imzaliUrl(driver.photoPath ?? ''),
    queryFn: () => signDriverFileView(driver.photoPath as string),
    enabled: Boolean(driver.photoPath),
  });

  const photoUploadMutation = useMutation({
    mutationFn: (file: File) => uploadDriverPhoto(orgId, driver.id, file),
    onSuccess: () => {
      toast.success(DRIVERS_METIN.belge.yuklendi);
      invalidateListe();
    },
    onError: (error: unknown) => toast.error(mapDriversError(error)),
  });

  const photoRemoveMutation = useMutation({
    mutationFn: () => deleteDriverFile(driver.photoPath as string),
    onSuccess: () => {
      toast.success(DRIVERS_METIN.belge.kaldirildi);
      invalidateListe();
    },
    onError: (error: unknown) => toast.error(mapDriversError(error)),
  });

  const belgeDurum = soforBelgeOzeti(driver);
  // G21 Devir kapanışı C — yaş UYARISI (ENGEL DEĞİL): bkz. api.ts:yasUyarisi
  // yorumu (2026 düzenlemesi 69'a kadar esneme tanır, karar okulda).
  const yasBilgisi = yasUyarisi(driver.birthDate);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{DRIVERS_METIN.detay.baslik}</DialogTitle>
          <p className="text-body text-natural-text-secondary">{driver.name}</p>
        </DialogHeader>

        <DialogBody className="flex flex-col gap-5">
          {/* Fotoğraf — photo-section.tsx PhotoSection'ın Avatar + FileTrigger gövdesi AYNEN, KVKK onay kapısı YOK
              (şoför fotoğrafı çocuk verisi değil, driver_photo tables'ının
              hiçbir consent kolonu yok — Faz 1 şeması). */}
          <div className="flex items-center gap-4">
            <Avatar size="lg" src={photoSignedUrlQuery.data ?? undefined} alt={driver.name} fallback="?" />
            <div className="flex flex-col gap-2">
              <FileTrigger
                variant="secondary"
                accept={DRIVER_PHOTO_ACCEPT_TYPES.join(',')}
                loading={photoUploadMutation.isPending}
                onFileSelect={(file) => photoUploadMutation.mutate(file)}
              >
                {DRIVERS_METIN.belge.fotoYukle}
              </FileTrigger>
              {driver.photoPath ? (
                <Button
                  type="button"
                  variant="ghost"
                  loading={photoRemoveMutation.isPending}
                  onClick={() => photoRemoveMutation.mutate()}
                >
                  {DRIVERS_METIN.belge.fotoKaldir}
                </Button>
              ) : null}
            </div>
          </div>

          <fieldset className="flex flex-col gap-3 rounded-xl border border-natural-border-subtle p-4">
            <legend className="px-1 text-caption font-semibold text-natural-text-muted">{F.fieldsetler.kimlik}</legend>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <AlanGoster label={F.alanlar.name.etiket} value={driver.name} />
              <AlanGoster label={F.alanlar.phone.etiket} value={driver.phone || DRIVERS_METIN.liste.bosHucre} />
              <AlanGoster label={F.alanlar.birthDate.etiket} value={trTarih(driver.birthDate)} />
              <div className="flex flex-col gap-0.5">
                <span className="text-caption text-natural-text-muted">{F.alanlar.status.etiket}</span>
                <Badge tone={DRIVER_STATUS_TONE[driver.status]}>
                  {DRIVER_STATUS_ETIKET[driver.status] ?? driver.status}
                </Badge>
              </div>
              <div className="flex flex-col gap-0.5 sm:col-span-2">
                <span className="text-caption text-natural-text-muted">{F.alanlar.nationalId.etiket}</span>
                <div className="flex items-center gap-2">
                  <span className="text-body text-natural-text">
                    {revealed ?? driver.nationalIdMasked ?? DRIVERS_METIN.liste.bosHucre}
                  </span>
                  <Button type="button" variant="ghost" size="sm" loading={revealMutation.isPending} onClick={tcToggle}>
                    {revealed !== null ? DRIVERS_METIN.detay.tcGizle : DRIVERS_METIN.detay.tcGoster}
                  </Button>
                </div>
              </div>
              <AlanGoster label={F.alanlar.address.etiket} value={driver.address || DRIVERS_METIN.liste.bosHucre} />
            </div>
            {yasBilgisi ? (
              <p
                data-testid="sofor-detay-yas-uyarisi"
                className="flex items-center gap-1.5 rounded-xl border border-semantic-warning/30 bg-semantic-warning-bg px-3 py-2 text-caption font-semibold text-semantic-warning"
              >
                <AlertTriangle size={13} aria-hidden /> {DRIVERS_METIN.yas[yasBilgisi]}
              </p>
            ) : null}
          </fieldset>

          <fieldset className="flex flex-col gap-3 rounded-xl border border-natural-border-subtle p-4">
            <legend className="px-1 text-caption font-semibold text-natural-text-muted">{F.fieldsetler.belgeler}</legend>
            <div className="flex items-center gap-2">
              <Badge tone={BELGE_DURUM_TONE[belgeDurum]}>{DRIVERS_METIN.belgeDurumu[belgeDurum]}</Badge>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <AlanGoster label={F.alanlar.licenseClass.etiket} value={driver.licenseClass || DRIVERS_METIN.liste.bosHucre} />
              <AlanGoster label={F.alanlar.licenseNo.etiket} value={driver.licenseNo || DRIVERS_METIN.liste.bosHucre} />
              <AlanGoster label={F.alanlar.licenseExpiresAt.etiket} value={trTarih(driver.licenseExpiresAt)} />
              <AlanGoster label={F.alanlar.srcNo.etiket} value={driver.srcNo || DRIVERS_METIN.liste.bosHucre} />
              <AlanGoster label={F.alanlar.srcExpiresAt.etiket} value={trTarih(driver.srcExpiresAt)} />
              <AlanGoster label={F.alanlar.psychoExpiresAt.etiket} value={trTarih(driver.psychoExpiresAt)} />
              <SaglikAdliSicilAlani
                label={F.alanlar.healthReportDate.etiket}
                verilisTarihi={driver.healthReportDate}
                ipucu={DRIVERS_METIN.belge.saglikGecerlilikIpucu}
              />
              <SaglikAdliSicilAlani
                label={F.alanlar.criminalRecordDate.etiket}
                verilisTarihi={driver.criminalRecordDate}
                ipucu={DRIVERS_METIN.belge.adliSicilGecerlilikIpucu}
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {belgelerQuery.isPending
                ? DRIVER_DOC_TYPES.map((d) => <Skeleton key={d.slug} className="h-24 w-full" />)
                : DRIVER_DOC_TYPES.map((d) => (
                    <BelgeSatiri
                      key={d.slug}
                      orgId={orgId}
                      driver={driver}
                      docSlug={d.slug}
                      docLabel={d.etiket}
                      row={belgelerQuery.data?.find((row) => row.docType === d.slug) ?? null}
                    />
                  ))}
            </div>
          </fieldset>

          <fieldset className="flex flex-col gap-3 rounded-xl border border-natural-border-subtle p-4">
            <legend className="px-1 text-caption font-semibold text-natural-text-muted">{F.fieldsetler.sozlesme}</legend>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <AlanGoster label={F.alanlar.company.etiket} value={driver.company || DRIVERS_METIN.liste.bosHucre} />
              <div />
              <AlanGoster label={F.alanlar.contractStart.etiket} value={trTarih(driver.contractStart)} />
              <AlanGoster label={F.alanlar.contractEnd.etiket} value={trTarih(driver.contractEnd)} />
              <AlanGoster label={F.alanlar.notes.etiket} value={driver.notes || DRIVERS_METIN.liste.bosHucre} />
            </div>
          </fieldset>

          {/* Atama bölümü — G21 Devir kapanışı A: TAM geçmiş (açık + kapanmış),
              en yeniden eskiye (fetchDriverAssignments'ın `.order('assigned_at',
              {ascending:false})`si). Açık satırlar normal, kapanmış satırlar
              soluk (`text-natural-text-muted` + `opacity-60` — token tabanlı,
              ham hex/koyu-tema öneki YOK) + kapanış tarihi gösterilir. */}
          <div className="flex flex-col gap-2">
            <h3 className="text-body font-semibold text-natural-text">{DRIVERS_METIN.detay.atamaGecmisi}</h3>
            {assignmentsQuery.isPending ? (
              <Skeleton className="h-11 w-full" />
            ) : assignmentsQuery.data && assignmentsQuery.data.length > 0 ? (
              <ul className="flex flex-col gap-1">
                {assignmentsQuery.data.map((assignment) => {
                  const acikMi = assignment.unassignedAt === null;
                  return (
                    <li
                      key={assignment.id}
                      className={cn('text-body text-natural-text', !acikMi && 'text-natural-text-muted opacity-60')}
                    >
                      {assignment.routeName || DRIVERS_METIN.liste.bosHucre} (
                      {assignment.role === 'asil' ? DRIVERS_METIN.atama.asil : DRIVERS_METIN.atama.yedek})
                      {!acikMi ? ` — ${DRIVERS_METIN.detay.atamaKapandi(timestampTarihIstanbul(assignment.unassignedAt as string))}` : null}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-caption text-natural-text-secondary">{DRIVERS_METIN.detay.atamaGecmisiBos}</p>
            )}
          </div>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}

interface BelgeSatiriProps {
  orgId: string;
  driver: DriverRow;
  docSlug: DriverDocTypeSlug;
  docLabel: string;
  row: DriverDocumentRow | null;
}

// evrak-matrisi.tsx EvrakHucre (işaret toggle'ı) + evrak-yukleme-widget.tsx'in
// (EvrakYuklemeWidget, dosya yönetimi) İKİSİNİN TEK bileşende birleşimi —
// detay dialoğu bir tablo DEĞİL, satır-başına iki ayrı hücre yerine tek kart
// yeterli. Checkbox-dosya BAĞIMSIZLIĞI (evrak-matrisi başlık yorumu AYNEN)
// KORUNUR: "teslim edildi" toggle'ı `setDriverDocument`i, dosya yükleme
// TAMAMEN AYRI `uploadDriverDocumentFile`'ı çağırır — ikisi birbirinin cache
// güncellemesini TETİKLEMEZ, yalnız İKİSİ DE ortak `invalidate()` ile aynı
// iki sorguyu (driverKeys.list + driverKeys.belgeler) tazeler.
function BelgeSatiri({ orgId, driver, docSlug, docLabel, row }: BelgeSatiriProps) {
  const queryClient = useQueryClient();
  const [goruntuleniyor, setGoruntuleniyor] = useState(false);
  const filePath = row?.filePath ?? null;
  const submitted = row?.isSubmitted ?? false;

  function invalidate() {
    void queryClient.invalidateQueries({ queryKey: driverKeys.list(orgId) });
    void queryClient.invalidateQueries({ queryKey: driverKeys.belgeler(orgId, driver.id) });
  }

  const uploadMutation = useMutation({
    mutationFn: (file: File) => uploadDriverDocumentFile(orgId, driver.id, docSlug, file),
    onSuccess: () => {
      toast.success(DRIVERS_METIN.belge.yuklendi);
      invalidate();
    },
    onError: (error: unknown) => toast.error(mapDriversError(error)),
  });

  const deleteMutation = useMutation({
    mutationFn: () => deleteDriverFile(filePath as string),
    onSuccess: () => {
      toast.success(DRIVERS_METIN.belge.kaldirildi);
      invalidate();
    },
    onError: (error: unknown) => toast.error(mapDriversError(error)),
  });

  const toggleMutation = useMutation({
    mutationFn: (next: boolean) => setDriverDocument(orgId, driver.id, docSlug, next),
    onSuccess: () => invalidate(),
    onError: (error: unknown) => toast.error(mapDriversError(error)),
  });

  async function handleGoruntule() {
    if (!filePath) return;
    setGoruntuleniyor(true);
    try {
      const url = await signDriverFileView(filePath);
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch (error) {
      toast.error(mapDriversError(error));
    } finally {
      setGoruntuleniyor(false);
    }
  }

  return (
    <div
      data-testid={`sofor-belge-${docSlug}`}
      className="flex flex-col gap-1.5 rounded-xl border border-natural-border-subtle bg-natural-surface-raised p-3"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="truncate text-caption font-semibold text-natural-text" title={docLabel}>
          {docLabel}
        </span>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          loading={toggleMutation.isPending}
          onClick={() => toggleMutation.mutate(!submitted)}
          aria-pressed={submitted}
          aria-label={DRIVERS_METIN.belge.toggleAria(docLabel)}
          title={submitted ? DRIVERS_METIN.belge.teslimEdildi : DRIVERS_METIN.belge.teslimEdilmedi}
          className={cn(
            'flex size-7 items-center justify-center rounded-full p-0',
            // G28 Adım 4 Tur 2 · C5b — bg-semantic-danger/10 (AA-altı 4.28) →
            // -bg (4.52); success kolu zaten -bg kullanıyordu.
            submitted
              ? 'bg-semantic-success-bg text-semantic-success hover:bg-semantic-success-bg'
              : 'bg-semantic-danger-bg text-semantic-danger hover:bg-semantic-danger-bg',
          )}
        >
          {submitted ? <Check size={14} strokeWidth={2.5} aria-hidden /> : <X size={14} strokeWidth={2.5} aria-hidden />}
        </Button>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        {filePath ? (
          <Button type="button" variant="ghost" size="sm" onClick={() => void handleGoruntule()} loading={goruntuleniyor}>
            {DRIVERS_METIN.belge.goruntule}
          </Button>
        ) : null}
        {filePath ? (
          <Button type="button" variant="ghost" size="sm" loading={deleteMutation.isPending} onClick={() => deleteMutation.mutate()}>
            {DRIVERS_METIN.belge.kaldir}
          </Button>
        ) : null}
        <FileTrigger
          variant="secondary"
          size="sm"
          accept={DRIVER_DOC_ACCEPT_TYPES.join(',')}
          loading={uploadMutation.isPending}
          onFileSelect={(file) => uploadMutation.mutate(file)}
        >
          {DRIVERS_METIN.belge.yukle}
        </FileTrigger>
      </div>
    </div>
  );
}
