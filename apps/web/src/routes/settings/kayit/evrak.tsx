import { useQuery } from '@tanstack/react-query';
import { SettingsShell } from '../../../features/settings/components/settings-shell';
import { Button } from '../../../components/ui/button';
import { EmptyState } from '../../../components/ui/empty-state';
import { Skeleton } from '../../../components/ui/skeleton';
import { documentKeys, fetchDocumentCatalog } from '../../../features/documents/api';
import { EvrakKatalogListesi } from '../../../features/settings/components/evrak-katalog-listesi';
import { SozlesmeOzelHususlarKarti } from '../../../features/settings/components/sozlesme-ozel-hususlar-karti';
import { SETTINGS_METIN } from '../../../features/settings/messages';
import { useOrganization } from '../../../hooks/use-organization';

// routes/settings/kayit/evrak.tsx (eski /settings/evrak, G55 Dalga 1
// taşıması) — G45 Faz 2 Görev 9: Ayarlar > "Evrak" sekmesi.
// İskelet: SettingsShell sarmalayıcısı +
// üç durum (yükleniyor/hata/hazır).
//
// "Boş" durum (dokuz varsayılan tür bir trigger'la HER org'da tohumlandığı
// için pratikte imkânsız — Görev 1) ayrı bir rota-seviyesi dal DEĞİL,
// EvrakKatalogListesi'nin İÇİNDE yaşar (brief Adım 4'ün iskelet yorumu:
// "data → SettingsShell + EvrakKatalogListesi" — tek dal).
export default function EvrakSettingsPage() {
  const { organization } = useOrganization();
  const orgId = organization?.organizationId;

  const query = useQuery({
    queryKey: documentKeys.catalog(orgId ?? 'yok'),
    queryFn: () => fetchDocumentCatalog(orgId as string),
    enabled: Boolean(orgId),
  });

  const S = SETTINGS_METIN.evrak;

  if (query.isPending) {
    return (
      <SettingsShell>
        <div className="flex max-w-3xl flex-col gap-3">
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
      </SettingsShell>
    );
  }

  if (query.isError) {
    return (
      <SettingsShell>
        <EmptyState
          title={S.hata.baslik}
          description={S.hata.aciklama}
          action={<Button onClick={() => void query.refetch()}>{S.hata.tekrarDene}</Button>}
        />
      </SettingsShell>
    );
  }

  return (
    <SettingsShell>
      <div id="ayar-belge-katalogu" className="max-w-3xl scroll-mt-24">
        <EvrakKatalogListesi orgId={orgId as string} rows={query.data} />
      </div>
      {/* G46 Dalga B — sözleşme ek maddeleri (contract_terms), spec §6.5. Kart kendi sorgusunu taşır. */}
      <SozlesmeOzelHususlarKarti orgId={orgId as string} />
    </SettingsShell>
  );
}
