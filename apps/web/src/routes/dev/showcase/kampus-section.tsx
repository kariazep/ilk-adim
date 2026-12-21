// apps/web/src/routes/dev/showcase/kampus-section.tsx
// G20 Faz 4A — kampüs seçicisinin üç hali. KampusSecici hook-bağımlı
// (useLocations) olduğundan gerçek bileşeni sahte veriyle göstermek için
// LocationContext'i (use-locations.tsx'in TEK dışa açık istisnası) yerel
// olarak fabrikasyon değerleriyle sarmalıyoruz — showcase GERÇEK üretim
// bileşenini gösterir, ayrı bir görsel kopya İNŞA EDİLMEZ.
import { LocationContext, type LocationContextValue } from '../../../hooks/use-locations';
import KampusSecici from '../../../features/locations/components/kampus-secici';

function ExampleCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-natural-border-subtle bg-natural-surface-raised p-4">
      <p className="text-caption font-semibold text-natural-text-muted">{title}</p>
      {children}
    </div>
  );
}

function ControlGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mb-8">
      <h3 className="text-body font-semibold text-natural-text">{title}</h3>
      <div className="mt-3">{children}</div>
    </div>
  );
}

const TEK_KAMPUS: LocationContextValue = {
  status: 'ready',
  locations: [
    {
      id: 'loc-1',
      organizationId: 'org-demo',
      name: 'Merkez',
      code: null,
      city: null,
      district: null,
      address: null,
      phone: null,
      email: null,
      capacity: null,
      isActive: true,
    },
  ],
  activeLocationId: 'loc-1',
  canSelectAll: false,
  setActiveLocation: () => {},
  refetch: () => {},
};

const IKI_KAMPUS_SECILI: LocationContextValue = {
  status: 'ready',
  locations: [
    { ...TEK_KAMPUS.locations[0]!, id: 'loc-1', name: 'Merkez Kampüs' },
    { ...TEK_KAMPUS.locations[0]!, id: 'loc-2', name: 'Bahçelievler Kampüs' },
    { ...TEK_KAMPUS.locations[0]!, id: 'loc-3', name: 'Eski Şube', isActive: false },
  ],
  activeLocationId: 'loc-1',
  canSelectAll: true,
  setActiveLocation: () => {},
  refetch: () => {},
};

const TUM_KAMPUSLER_SECILI: LocationContextValue = {
  ...IKI_KAMPUS_SECILI,
  activeLocationId: 'all',
};

export default function KampusSection() {
  return (
    <ControlGroup title="Kampüs seçicisi (topbar) — G20 Faz 4A">
      <p className="mb-3 text-caption text-natural-text-secondary">
        Gizleme kuralı bileşenin İÇİNDE: tek kampüslü okulda seçici `null` döner (aşağıdaki ilk
        kart BOŞ görünür — bu BEKLENEN davranış, hata değil). Pasif kampüsler ("Eski Şube")
        listede accent pill ile işaretlenir — kimlik etiketi, Badge/semantic tone DEĞİL.
      </p>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <ExampleCard title="Tek kampüs → seçici GİZLİ (null)">
          <LocationContext.Provider value={TEK_KAMPUS}>
            <KampusSecici />
            <p className="text-caption text-natural-text-muted">(bileşen null döndürdü)</p>
          </LocationContext.Provider>
        </ExampleCard>
        <ExampleCard title="2+ kampüs, biri pasif">
          <LocationContext.Provider value={IKI_KAMPUS_SECILI}>
            <KampusSecici />
          </LocationContext.Provider>
        </ExampleCard>
        <ExampleCard title='"Tüm kampüsler" seçili'>
          <LocationContext.Provider value={TUM_KAMPUSLER_SECILI}>
            <KampusSecici />
          </LocationContext.Provider>
        </ExampleCard>
      </div>
    </ControlGroup>
  );
}
