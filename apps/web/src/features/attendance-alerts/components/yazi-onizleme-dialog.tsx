import { useQuery } from '@tanstack/react-query';
import { renderSablon } from '@shared/attendance-alerts';
import { Button } from '../../../components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogBody,
  DialogFooter,
  DialogClose,
} from '../../../components/ui/dialog';
import { useOrganization } from '../../../hooks/use-organization';
import { attendanceAlertKeys, fetchAlertTemplates, type AttendanceAlertDetayRow } from '../api';
import { ATTENDANCE_ALERT_METIN, mapAttendanceAlertError } from '../messages';

// features/attendance-alerts/components/yazi-onizleme-dialog.tsx — G24 Faz 5
// (Görev 5): resmî yazı üretiminden ÖNCE yöneticinin imzalayacağı TAM metni
// gösteren zorunlu ara adım (Ö-1 devri) — `generateAlertLetter` yalnız bu
// diyaloğun "Yazıyı üret" düğmesinden (`onUret`) tetiklenir, PARENT
// (`uyari-listesi.tsx`) mutasyonu KENDİSİ taşır (Bekleyen sekmesinin "Yazıyı
// üret" DÜĞMESİ VE Hatalı sekmesinin "Yeniden dene" düğmesi AYNI diyaloğu/
// AYNI mutasyonu paylaşır — iki ayrı üretim yolu YOK).
//
// `renderSablon` (@shared/attendance-alerts) — İSTEMCİ İKİZİ, gerçek üretim
// EF'te olur (manage-attendance-alerts/index.ts:handleGenerateLetter). Gün
// sayısı KAYITTAN (`alert.devamsizlikGunSayisi`) okunur, CANLI YENİDEN
// HESAP YAPILMAZ (Ö-1 devri — kayıt üretim ANINDAKİ sayıyı donduruyor).
// Ö3-3 (Oturum 3 Opus) — [Sınıf]/[Kampüs Adı] artık GERÇEK değerle dolar:
// api.ts:ATTENDANCE_ALERT_DETAY_SELECT embed'i `classes(name)`/`locations
// (name)`'i EF'in kendi sorgusuyla (`handleGenerateLetter`) AYNI şekilde taşır, ek bir
// sorgu AÇILMADI. Yalnız [Devamsızlık Tarihleri] VE [Müdür Adı] hâlâ
// ORTAK bir yer-tutucuyla işaretlenir (K.otomatikDolanYerTutucu) — tarih
// listesi RLS yüzünden, müdür adı ise ikinci bir sorgu açmamak için
// istemcide çözülmez; "en iyi çaba" önizleme ikisi için de aynı ilkeyle kabul
// edilir (gerçek yazıda EF kendi sorgusuyla doldurur).
const K = ATTENDANCE_ALERT_METIN.yaziOnizleme;

export interface YaziOnizlemeDialogProps {
  orgId: string;
  /** null = kapalı. */
  alert: AttendanceAlertDetayRow | null;
  onOpenChange: (open: boolean) => void;
  onUret: () => void;
  uretPending: boolean;
}

export function YaziOnizlemeDialog({ orgId, alert, onOpenChange, onUret, uretPending }: YaziOnizlemeDialogProps) {
  const { organization } = useOrganization();

  const templatesQuery = useQuery({
    queryKey: attendanceAlertKeys.templates(orgId),
    queryFn: () => fetchAlertTemplates(orgId),
    enabled: alert !== null && Boolean(orgId),
  });

  const sablon = (templatesQuery.data ?? []).find((t) => t.tip === 'resmi_yazi');

  const metin =
    alert && sablon
      ? renderSablon(sablon.icerik, {
          '[Öğrenci Adı]': `${alert.cocukAdi} ${alert.cocukSoyadi}`.trim(),
          '[Gün Sayısı]': String(alert.devamsizlikGunSayisi),
          '[Okul Adı]': organization?.organization.name ?? '',
          '[Sınıf]': alert.sinifAdi ?? '',
          '[Veli Adı]': alert.aliciAdi ?? '',
          '[Devamsızlık Tarihleri]': K.otomatikDolanYerTutucu,
          '[Tarih]': new Date().toLocaleDateString('tr-TR', { timeZone: 'Europe/Istanbul' }),
          '[Kampüs Adı]': alert.kampusAdi ?? '',
          '[Müdür Adı]': K.otomatikDolanYerTutucu,
        })
      : '';

  const sablonHazir = !templatesQuery.isPending && !templatesQuery.isError && Boolean(sablon);
  const uretDisabled = !sablonHazir || uretPending;

  return (
    <Dialog
      open={alert !== null}
      onOpenChange={(open) => {
        if (!open) onOpenChange(false);
      }}
    >
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{K.baslik}</DialogTitle>
          <DialogDescription>{K.aciklama}</DialogDescription>
        </DialogHeader>

        {/* G113 T3 (Dialog v2) — açıklama, hata satırı ve önizleme kutusu TEK
            kaydırma kabında: yazı uzadığında başlık ve altlık görünür kalır,
            önizleme kutusunun kendi yükseklik sınırı / kaydırması yoktur. */}
        <DialogBody className="flex flex-col gap-3">
          <p className="text-caption text-natural-text-muted">{K.otomatikDolanAciklama}</p>

          {templatesQuery.isError ? (
            // G28 Adım 5 Kart B · B2 — "dar alan hata kalıbı" (§10.3):
            // role="alert" + metin merkezî map*Error'dan (statik yeniden-
            // kullanılan .aciklama yerine gerçek hatayı yansıtır) + geri
            // dönüşlü işlem olduğundan "Tekrar dene" EKLENDİ (mevcut
            // templatesQuery.refetch — yeni sorgu YOK).
            <div role="alert" className="flex items-center gap-2">
              <p className="text-caption text-semantic-danger">{mapAttendanceAlertError(templatesQuery.error)}</p>
              <Button type="button" variant="ghost" size="sm" onClick={() => void templatesQuery.refetch()}>
                {ATTENDANCE_ALERT_METIN.ayarlar.hata.tekrarDene}
              </Button>
            </div>
          ) : !templatesQuery.isPending && !sablon ? (
            <p className="text-caption text-semantic-danger">{K.sablonYok}</p>
          ) : null}

          <div className="flex flex-col rounded-lg border border-natural-border-subtle bg-natural-cream p-4">
            <p className="whitespace-pre-wrap text-body text-natural-text">{metin}</p>
          </div>
        </DialogBody>

        <DialogFooter>
          <DialogClose asChild>
            <Button variant="secondary">{K.vazgec}</Button>
          </DialogClose>
          <Button disabled={uretDisabled} loading={uretPending} onClick={onUret}>
            {K.uret}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
