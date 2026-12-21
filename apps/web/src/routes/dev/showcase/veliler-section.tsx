// apps/web/src/routes/dev/showcase/veliler-section.tsx — G68-C2 Görev 2
// (Sonnet-B; spec docs/superpowers/specs/2026-09-18-g68-veliler-ekrani-design.md
// §3). `/guardians` ekranının bileşenlerinin DOSYA-İÇİ sabit fikstürle
// sergilenmesi (yil-devri-section.tsx kalıbı: hiçbir hook/sorgu yok, tüm
// handler'lar no-op — showcase dev-only'dir, hiçbir üretim rotasından import
// EDİLMEZ). `VeliDetaySheet`/`VeliDuzenleDialog` KAPALI bir Sheet/Dialog'u
// statik gösteremeyiz — dagitim-section.tsx'in `KapsamAdimiOrnek` kalıbı
// gibi YEREL useState + bir Button ile açılır (bu, "yerel state yok" kuralının
// TEK istisnası).
//
// `CocukBaglaDialog` BİLEREK showcase'e KONMAZ: bileşen içinde `useQuery`
// (fetchChildrenPage) çağrısı var (cocuk-bagla-dialog.tsx) — showcase
// sayfasında (routes/dev/showcase.tsx) QueryClientProvider YOK, dialog
// açılırsa sorgu context'siz patlar. Diğer dört bileşen SAF (hook/sorgu
// içermez), yalnız bu biri istisna.
import { useState, type ReactElement } from 'react';
import { Button } from '../../../components/ui/button';
import { VeliListesi } from '../../../features/guardians/components/veli-listesi';
import { KisiListesi } from '../../../features/guardians/components/kisi-listesi';
import { VeliDetaySheet } from '../../../features/guardians/components/veli-detay-sheet';
import { VeliDuzenleDialog } from '../../../features/guardians/components/veli-duzenle-dialog';
import type { ContactFilters, ContactRow, GuardianFilters, GuardianRow } from '../../../features/guardians/api';

const NOOP = (): void => {};

// ── Veliler sekmesi fikstürü — üç veli: tam iletişim bilgili, e-postasız ve
// adressiz, 3 çocuklu (+1 rozeti görünür) ──
const VELI_TAM: GuardianRow = {
  id: 'showcase-veli-1',
  fullName: 'Ayşe Yıldız',
  phone: '05551234567',
  email: 'ayse.yildiz@ornek.com',
  address: 'Merkez Mahallesi, Çiçek Sokak No:5',
  cocuklar: [
    {
      childId: 'showcase-cocuk-1',
      ad: 'Elif Yıldız',
      sinifAd: 'Papatya',
      status: 'active',
      relation: 'anne',
      isPrimary: true,
      isLegal: true,
      canPickup: true,
      isEmergency: false,
      receivesNotifications: true,
    },
  ],
  createdAt: '2026-09-01T10:00:00Z',
};

const VELI_EPOSTASIZ: GuardianRow = {
  id: 'showcase-veli-2',
  fullName: 'Mehmet Kaya',
  phone: '05559876543',
  email: null,
  address: null,
  cocuklar: [
    {
      childId: 'showcase-cocuk-2',
      ad: 'Can Kaya',
      sinifAd: 'Kelebek',
      status: 'active',
      relation: 'baba',
      isPrimary: true,
      isLegal: false,
      canPickup: true,
      isEmergency: false,
      receivesNotifications: true,
    },
  ],
  createdAt: '2026-09-02T10:00:00Z',
};

const VELI_COK_COCUKLU: GuardianRow = {
  id: 'showcase-veli-3',
  fullName: 'Zehra Demir',
  phone: '05551112233',
  email: 'zehra.demir@ornek.com',
  address: 'Bahçelievler, Gül Caddesi No:12',
  cocuklar: [
    {
      childId: 'showcase-cocuk-3',
      ad: 'Ela Demir',
      sinifAd: 'Papatya',
      status: 'active',
      relation: 'anne',
      isPrimary: true,
      isLegal: true,
      canPickup: true,
      isEmergency: false,
      receivesNotifications: true,
    },
    {
      childId: 'showcase-cocuk-4',
      ad: 'Kaan Demir',
      sinifAd: 'Papatya',
      status: 'active',
      relation: 'anne',
      isPrimary: false,
      isLegal: false,
      canPickup: true,
      isEmergency: true,
      receivesNotifications: true,
    },
    {
      childId: 'showcase-cocuk-5',
      ad: 'Su Demir',
      sinifAd: 'Kelebek',
      status: 'active',
      relation: 'anne',
      isPrimary: false,
      isLegal: false,
      canPickup: false,
      isEmergency: false,
      receivesNotifications: false,
    },
  ],
  createdAt: '2026-09-03T10:00:00Z',
};

const VELI_SATIRLARI: GuardianRow[] = [VELI_TAM, VELI_EPOSTASIZ, VELI_COK_COCUKLU];

const VELI_SUZGECLERI: GuardianFilters = { search: '', classId: null, cokCocuk: false };

const SINIFLAR = [
  { id: 'showcase-sinif-1', name: 'Papatya' },
  { id: 'showcase-sinif-2', name: 'Kelebek' },
];

// ── Kişiler sekmesi fikstürü — pending/approved/rejected (durum makinesi) ──
const KISI_PENDING: ContactRow = {
  id: 'showcase-kisi-1',
  childId: 'showcase-cocuk-1',
  cocukAd: 'Elif Yıldız',
  sinifAd: 'Papatya',
  name: 'Fatma Öz',
  relationship: 'Teyze',
  phone: '05553334455',
  canPickup: true,
  status: 'pending',
  resolutionNote: null,
  createdAt: '2026-09-04T10:00:00Z',
  talepEden: 'veli',
};

const KISI_APPROVED: ContactRow = {
  id: 'showcase-kisi-2',
  childId: 'showcase-cocuk-2',
  cocukAd: 'Can Kaya',
  sinifAd: 'Kelebek',
  name: 'Ahmet Kaya',
  relationship: 'Dede',
  phone: '05556667788',
  canPickup: true,
  status: 'approved',
  resolutionNote: null,
  createdAt: '2026-09-05T10:00:00Z',
  talepEden: 'personel',
};

const KISI_REJECTED: ContactRow = {
  id: 'showcase-kisi-3',
  childId: 'showcase-cocuk-3',
  cocukAd: 'Ela Demir',
  sinifAd: 'Papatya',
  name: 'Bilinmeyen Kişi',
  relationship: 'Komşu',
  phone: '05559990011',
  canPickup: false,
  status: 'rejected',
  resolutionNote: 'Yakınlık doğrulanamadı.',
  createdAt: '2026-09-06T10:00:00Z',
  talepEden: 'veli',
};

const KISI_SATIRLARI: ContactRow[] = [KISI_PENDING, KISI_APPROVED, KISI_REJECTED];

const KISI_SUZGECLERI: ContactFilters = { status: null, search: '' };

// Promise'li handler'lar (kisi-listesi.tsx C2 sözleşmesi) — showcase'te
// hiçbir gerçek mutasyon YOK, yalnız çözülen bir Promise döner.
const kisiPromiseNoop = (): Promise<void> => Promise.resolve();

function VeliDetaySheetOrnek(): ReactElement {
  const [acik, setAcik] = useState(false);
  return (
    <>
      <Button variant="secondary" onClick={() => setAcik(true)}>
        Detay panelini aç
      </Button>
      <VeliDetaySheet
        orgId="showcase-org"
        open={acik}
        onOpenChange={setAcik}
        veli={VELI_COK_COCUKLU}
        yukleniyor={false}
        hata={false}
        onTekrarDene={NOOP}
        onDuzenle={NOOP}
        onKvkkSil={NOOP}
        kvkkSiliniyor={false}
        onCocukBagla={NOOP}
        onBagiKaldir={NOOP}
        bagiKaldiriliyor={false}
      />
    </>
  );
}

function VeliDuzenleDialogOrnek(): ReactElement {
  const [acik, setAcik] = useState(false);
  return (
    <>
      <Button variant="secondary" onClick={() => setAcik(true)}>
        Düzenle dialogunu aç
      </Button>
      <VeliDuzenleDialog open={acik} onOpenChange={setAcik} veli={VELI_TAM} loading={false} onKaydet={NOOP} />
    </>
  );
}

export default function VelilerSection(): ReactElement {
  return (
    <div className="flex flex-col gap-8">
      <div>
        <p className="mb-3 text-body text-natural-text-secondary">
          G68 — Veliler sekmesi, dolu liste. Zehra Demir'in 3 çocuğu olduğundan "Çocuklar" sütununda
          +1 rozeti görünür.
        </p>
        <VeliListesi
          orgId="showcase-org"
          satirlar={VELI_SATIRLARI}
          yukleniyor={false}
          hata={false}
          onTekrarDene={NOOP}
          suzgecler={VELI_SUZGECLERI}
          onSuzgec={NOOP}
          onSifirla={NOOP}
          siniflar={SINIFLAR}
          dahaVar={false}
          dahaFazlaYukleniyor={false}
          onDahaFazla={NOOP}
          onAc={NOOP}
        />
      </div>
      <div>
        <p className="mb-3 text-body text-natural-text-secondary">Veliler sekmesi — boş durum örneği.</p>
        <VeliListesi
          orgId="showcase-org"
          satirlar={[]}
          yukleniyor={false}
          hata={false}
          onTekrarDene={NOOP}
          suzgecler={VELI_SUZGECLERI}
          onSuzgec={NOOP}
          onSifirla={NOOP}
          siniflar={SINIFLAR}
          dahaVar={false}
          dahaFazlaYukleniyor={false}
          onDahaFazla={NOOP}
          onAc={NOOP}
        />
      </div>
      <div>
        <p className="mb-3 text-body text-natural-text-secondary">
          Diğer kişiler sekmesi — durum makinesi: bekleyen (Onayla/Reddet), onaylı (Düzenle/Sil),
          reddedilen (işlem yok).
        </p>
        <KisiListesi
          orgId="showcase-org"
          satirlar={KISI_SATIRLARI}
          yukleniyor={false}
          hata={false}
          onTekrarDene={NOOP}
          suzgecler={KISI_SUZGECLERI}
          onSuzgec={NOOP}
          dahaVar={false}
          dahaFazlaYukleniyor={false}
          onDahaFazla={NOOP}
          onOnayla={NOOP}
          onReddet={kisiPromiseNoop}
          onGuncelle={kisiPromiseNoop}
          onSil={kisiPromiseNoop}
          islemde={false}
        />
      </div>
      <div>
        <p className="mb-3 text-body text-natural-text-secondary">
          Veli detay paneli — kapalı bir Sheet'i statik gösteremediğimizden bir düğmeyle açılır.
        </p>
        <VeliDetaySheetOrnek />
      </div>
      <div>
        <p className="mb-3 text-body text-natural-text-secondary">
          Veliyi düzenle dialogu — kapalı bir Dialog'u statik gösteremediğimizden bir düğmeyle açılır.
        </p>
        <VeliDuzenleDialogOrnek />
      </div>
    </div>
  );
}
