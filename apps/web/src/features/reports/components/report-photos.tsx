import { useMutation, useQuery } from '@tanstack/react-query';
import { Avatar } from '../../../components/ui/avatar';
import { FileTrigger } from '../../../components/ui/file-trigger';
import { Button } from '../../../components/ui/button';
import { Label } from '../../../components/ui/label';
import { toast } from '../../../components/ui/toast';
import { uploadReportPhoto, getReportPhotoUrl, REPORT_PHOTO_TYPES } from '../api';
import { REPORTS_METIN, mapReportError } from '../messages';

// features/reports/components/report-photos.tsx — Görev 7 (/reports/new)
// kart başına ≤3 fotoğraf bölümü. children/photo-section.tsx'teki KENDİ
// KENDİNE YETEN mutasyon kalıbının AYNISI (yükleme İÇERİDE, invalidation
// GEREKMEZ — brief §3 "yükleme ANINDA... PATH state'e"): storage'a yazım
// hemen olur ama DB'ye asıl yazım saveDailyReports'un (route seviyesi) işi,
// bu yüzden bu bileşen react-query cache'ine DOKUNMAZ — yalnız `onChange`
// callback'iyle üst kartın YEREL photoUrls dizisini günceller. Sil = YALNIZ
// diziden çıkarma (brief: "storage temizliği YAGNI").
export interface ReportPhotosProps {
  orgId: string;
  childId: string;
  photoUrls: string[];
  onChange: (photoUrls: string[]) => void;
}

export function ReportPhotos({ orgId, childId, photoUrls, onChange }: ReportPhotosProps) {
  const maxReached = photoUrls.length >= 3;

  const uploadMutation = useMutation({
    mutationFn: (file: File) => uploadReportPhoto(orgId, childId, file),
    onSuccess: (path) => {
      onChange([...photoUrls, path]);
      toast.success(REPORTS_METIN.basari.fotoYuklendi);
    },
    onError: (error: unknown) => {
      toast.error(mapReportError(error));
    },
  });

  return (
    <div className="flex flex-col gap-2">
      <Label>{REPORTS_METIN.alanlar.fotograflar}</Label>
      {photoUrls.length > 0 ? (
        // `<ul>/<li>` KULLANILMAZ (bilinçli) — routes/reports/new.tsx sınıf
        // kartlarının kendisini TEK bir `<ul>/<li>` listesiyle render eder
        // (screen.getAllByRole('listitem') testlerin kart-seçme kalıbı);
        // burada da liste semantiği kullanılsaydı iç içe `listitem` sayısı
        // foto sayısına göre değişip o kalıbı KIRARDI.
        <div className="flex flex-col gap-2">
          {photoUrls.map((path) => (
            <ReportPhotoRow
              key={path}
              path={path}
              onRemove={() => onChange(photoUrls.filter((p) => p !== path))}
            />
          ))}
        </div>
      ) : null}
      <div>
        <FileTrigger
          variant="secondary"
          accept={REPORT_PHOTO_TYPES.join(',')}
          disabled={maxReached}
          loading={uploadMutation.isPending}
          onFileSelect={(file) => uploadMutation.mutate(file)}
        >
          {REPORTS_METIN.foto.ekle}
        </FileTrigger>
      </div>
      {maxReached ? <p className="text-caption text-natural-text-secondary">{REPORTS_METIN.foto.maksimum}</p> : null}
    </div>
  );
}

// Tek fotoğraf satırı — PRIVATE bucket (§8.5): gösterim createSignedUrl(3600)
// İLE (api.ts getReportPhotoUrl), publicUrl YOK. children/photo-section.tsx'teki
// AYNI ['…-signed-url', path] anahtar kalıbı (path değiştiğinde yeniden alınır).
function ReportPhotoRow({ path, onRemove }: { path: string; onRemove: () => void }) {
  const signedUrlQuery = useQuery({
    queryKey: ['report-photo-signed-url', path],
    queryFn: () => getReportPhotoUrl(path),
  });

  return (
    <div className="flex items-center gap-3 rounded-lg border border-natural-border-subtle p-2">
      <Avatar
        size="md"
        src={signedUrlQuery.data ?? undefined}
        alt={REPORTS_METIN.alanlar.fotograflar}
        fallback={REPORTS_METIN.foto.yukleniyorYedek}
      />
      <Button type="button" variant="ghost" onClick={onRemove}>
        {REPORTS_METIN.foto.kaldir}
      </Button>
    </div>
  );
}
