import { PageContainer } from '../../components/layout/page-container';
import { GaleriSekmesi } from '../../features/media/components/galeri-sekmesi';
import { MEDIA_METIN } from '../../features/media/messages';
import { useOrganization } from '../../hooks/use-organization';

// routes/gallery/index.tsx — Y4-6 (F1, F4): /gallery (Galeri). Öğretmen Odası'nın "Galeri" sekmesi
// kendi sayfasına taşındı; gövde AYNEN `GaleriSekmesi`dir (features/media/components). Sil düğmesi
// her paylaşımda görünür.
export default function GalleryPage() {
  const { organization } = useOrganization();
  const metin = MEDIA_METIN.galeriSayfasi;

  return (
    <PageContainer title={metin.baslik} description={metin.aciklama}>
      <GaleriSekmesi orgId={organization?.organizationId ?? ''} />
    </PageContainer>
  );
}
