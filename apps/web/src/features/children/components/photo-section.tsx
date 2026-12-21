import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Avatar } from '../../../components/ui/avatar';
import { FileTrigger } from '../../../components/ui/file-trigger';
import { Button } from '../../../components/ui/button';
import { toast } from '../../../components/ui/toast';
import { childrenKeys, uploadChildPhoto, setChildPhoto, getChildPhotoUrl, CHILD_PHOTO_TYPES } from '../api';
import { CHILDREN_METIN, mapChildError } from '../messages';
import { useOrganization } from '../../../hooks/use-organization';

// features/children/components/photo-section.tsx — Görev 7: KVKK foto
// bölümü. Kendi kendine yeten (mutasyon + invalidation + toast İÇERİDE) —
// task-7-brief kararı gereği hem BU görevin form.tsx'inde (edit modu) hem de
// Görev 8'in /children/:childId detay sayfasında AYNEN yeniden kullanılacak
// (okul/bilgiler.tsx'teki logoMutation kalıbından FARKLI: orada mutasyon
// ROTADA kurulur çünkü tek tüketici var — burada iki tüketici olduğundan
// mutasyon bileşenin İÇİNE taşındı, tekrar yazılmasın diye).
//
// childId null (create modu — kayıt henüz yok) → consent'ten BAĞIMSIZ bilgi
// notu (brief: "Fotoğraf, kayıt oluşturulduktan sonra eklenebilir"; create
// akışı zaten kaydet→detaya git'tir, foto oradan/edit'ten yüklenir). childId
// VARSA (edit/detay): consent false → FileTrigger disabled + KVKK metni;
// consent true → yükle + (foto varsa) kaldır.
//
// PRIVATE bucket (§8.5) — gösterim createSignedUrl(3600) İLE (api.ts
// getChildPhotoUrl), publicUrl YOK. Signed URL sorgusu photoUrl (storage
// path) değiştiğinde yeniden alınır — org-kapsamlı §10.2 anahtar
// sözleşmesinin DIŞINDA (bu bir depolama imzası, alan varlığı değil).
export interface PhotoSectionProps {
  childId: string | null;
  photoUrl: string | null;
  photoConsent: boolean;
  onUploaded?: () => void;
}

export function PhotoSection({ childId, photoUrl, photoConsent, onUploaded }: PhotoSectionProps) {
  const { organization } = useOrganization();
  const orgId = organization?.organizationId;
  const queryClient = useQueryClient();
  const { foto } = CHILDREN_METIN;

  const signedUrlQuery = useQuery({
    queryKey: ['child-photo-signed-url', photoUrl],
    queryFn: () => getChildPhotoUrl(photoUrl as string),
    enabled: Boolean(photoUrl),
  });

  function invalidateAfterChange() {
    if (orgId && childId) {
      void queryClient.invalidateQueries({ queryKey: childrenKeys.detail(orgId, childId) });
    }
    onUploaded?.();
  }

  const uploadMutation = useMutation({
    mutationFn: (file: File) => uploadChildPhoto(orgId as string, childId as string, file),
    onSuccess: () => {
      toast.success(foto.basariliYukleme);
      invalidateAfterChange();
    },
    onError: (error: unknown) => {
      toast.error(mapChildError(error));
    },
  });

  const removeMutation = useMutation({
    mutationFn: () => setChildPhoto(childId as string, null),
    onSuccess: () => {
      toast.success(foto.basariliKaldirma);
      invalidateAfterChange();
    },
    onError: (error: unknown) => {
      toast.error(mapChildError(error));
    },
  });

  if (childId === null) {
    return (
      <div className="flex flex-col gap-2">
        <p className="text-body text-natural-text-secondary">{foto.olusturulduktanSonra}</p>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-4">
      <Avatar size="lg" src={signedUrlQuery.data ?? undefined} alt={foto.baslik} fallback="?" />
      <div className="flex flex-col gap-2">
        <FileTrigger
          variant="secondary"
          accept={CHILD_PHOTO_TYPES.join(',')}
          disabled={!photoConsent}
          loading={uploadMutation.isPending}
          onFileSelect={(file) => uploadMutation.mutate(file)}
        >
          {foto.yukle}
        </FileTrigger>
        {!photoConsent ? <p className="text-caption text-semantic-warning">{foto.kvkkMetni}</p> : null}
        {/* İnceleme düzeltmesi (Important) — KVKK onayı yalnız EKLEME/kullanımı
            kısıtlar, SİLMEYİ değil (§16 mantığı ters okunmuştu): consent geri
            alınırsa ama eski photo_url DB'de kalırsa (upsert bu alana
            dokunmuyor), "Kaldır" `photoConsent && photoUrl` koşuluyla
            KAYBOLUYORDU — kullanıcı kalıcı fotoğrafı silemez hale gelirdi.
            Koşul artık YALNIZ `photoUrl` (consent'ten bağımsız). */}
        {photoUrl ? (
          <Button type="button" variant="ghost" loading={removeMutation.isPending} onClick={() => removeMutation.mutate()}>
            {foto.kaldir}
          </Button>
        ) : null}
      </div>
    </div>
  );
}
