// apps/web/src/routes/dev/showcase/dagitim-section.tsx — G66 Dalga C Görev C
// (Sonnet-A). Adım 1-2 bileşenlerinin DOSYA-İÇİ sabit fikstürle sergilenmesi:
// `KapsamAdimi` iki modda (uyarı kutusu kapalı/açık), `SinifKarti` (bir
// kilitli `SelectItem` içeren — Kelebekler dolu, hedef listesinde kapasite
// ihlali) ve `YerlesemediListesi` (üç sebep: kapasite/yaş grubu/kardeş).
// Tüm handler'lar no-op — showcase dev-only'dir, hiçbir üretim rotasından
// import EDİLMEZ.
import { useState, type ReactElement } from 'react';
import { KapsamAdimi } from '../../../features/distribution/components/kapsam-adimi';
import { SinifKarti } from '../../../features/distribution/components/sinif-karti';
import { YerlesemediListesi } from '../../../features/distribution/components/yerlesemedi-listesi';
import type {
  DagitimSecimi,
  DagitimKurallar,
  DagitimSinif,
  SinifGorunumu,
  YerlesemediSatiri,
  TasimaHedefi,
} from '../../../features/distribution/tipler';

const REFERANS = '2026-09-01';

const SINIF_KELEBEKLER: DagitimSinif = {
  classId: 'showcase-c1',
  ad: 'Kelebekler',
  kapasite: 1,
  yasGrubu: null,
  mevcut: 1,
  academicYear: '2026-2027',
  locationId: 'showcase-loc1',
  shift: null,
};

const SINIF_PAPATYALAR: DagitimSinif = {
  classId: 'showcase-c2',
  ad: 'Papatyalar',
  kapasite: null,
  yasGrubu: '5-6 yaş',
  mevcut: 2,
  academicYear: '2026-2027',
  locationId: 'showcase-loc1',
  shift: null,
};

const NOOP = (): void => {};

function KapsamAdimiOrnek(): ReactElement {
  const [secim, setSecim] = useState<DagitimSecimi>({
    academicYear: '2026-2027',
    locationId: null,
    mod: 'sinifsizlar',
    classIds: ['showcase-c1'],
  });
  const [kurallar, setKurallar] = useState<DagitimKurallar>({
    cinsiyet: true,
    yas: true,
    kardes: true,
    ozelEgitimTavan: null,
  });

  return (
    <KapsamAdimi
      siniflar={[SINIF_KELEBEKLER, SINIF_PAPATYALAR]}
      secim={secim}
      kurallar={kurallar}
      yillar={['2026-2027', '2025-2026']}
      kampusler={[{ id: 'showcase-loc1', ad: 'Merkez Kampüs' }]}
      onSecim={(yama) => setSecim((onceki) => ({ ...onceki, ...yama }))}
      onKurallar={(yama) => setKurallar((onceki) => ({ ...onceki, ...yama }))}
      onOneriUret={NOOP}
      uretiliyor={false}
    />
  );
}

// Kelebekler dolu (kapasite 1, mevcut 1) — bu satırın Select'i açıldığında
// "Kelebekler" seçeneği kilitli (kapasite ihlali) görünür.
const SINIF_KARTI_GORUNUM: SinifGorunumu = {
  sinif: SINIF_PAPATYALAR,
  satirlar: [
    {
      cocuk: {
        childId: 'showcase-child-1',
        ad: 'Zeynep',
        soyad: 'Kara',
        dogumTarihi: '2020-05-01',
        cinsiyet: 'female',
        classId: 'showcase-c2',
        ozelEgitim: false,
        aileAnahtari: 'showcase-fam1',
      },
      classId: 'showcase-c2',
      yas: 6,
      kova: '6 yaş',
      kardes: true,
      sabit: false,
    },
    {
      cocuk: {
        childId: 'showcase-child-2',
        ad: 'Mehmet',
        soyad: 'Demir',
        dogumTarihi: '2020-06-01',
        cinsiyet: 'male',
        classId: 'showcase-c2',
        ozelEgitim: true,
        aileAnahtari: null,
      },
      classId: 'showcase-c2',
      yas: 6,
      kova: '6 yaş',
      kardes: false,
      sabit: true,
    },
  ],
  ozet: { sayi: 2, kiz: 1, erkek: 1, ozelEgitim: 1, kovalar: { '6 yaş': 2 } },
};

const SINIF_KARTI_HEDEFLER: TasimaHedefi[] = [
  { sinif: SINIF_KELEBEKLER, sayi: 1 },
  { sinif: SINIF_PAPATYALAR, sayi: 2 },
];

const YERLESEMEYENLER: YerlesemediSatiri[] = [
  {
    cocuk: {
      childId: 'showcase-child-3',
      ad: 'Deniz',
      soyad: 'Şahin',
      dogumTarihi: '2022-05-01',
      cinsiyet: 'unspecified',
      classId: null,
      ozelEgitim: false,
      aileAnahtari: null,
    },
    sebep: 'kapasite',
    yas: 4,
  },
  {
    cocuk: {
      childId: 'showcase-child-4',
      ad: 'Ela',
      soyad: 'Aydın',
      dogumTarihi: '2024-05-01',
      cinsiyet: 'female',
      classId: null,
      ozelEgitim: false,
      aileAnahtari: null,
    },
    sebep: 'yas_grubu',
    yas: 2,
  },
  {
    cocuk: {
      childId: 'showcase-child-5',
      ad: 'Kaan',
      soyad: 'Çelik',
      dogumTarihi: '2021-05-01',
      cinsiyet: 'male',
      classId: null,
      ozelEgitim: false,
      aileAnahtari: 'showcase-fam2',
    },
    sebep: 'kardes',
    yas: 5,
  },
];

export default function DagitimSection(): ReactElement {
  return (
    <div className="flex flex-col gap-8">
      <div>
        <p className="mb-3 text-body text-natural-text-secondary">
          G66 — Şube dağıtımı sihirbazının adım 1'i (Kapsam ve kurallar). Mod "Seçili sınıfları yeniden
          dengele" seçilince uyarı kutusu görünür.
        </p>
        <KapsamAdimiOrnek />
      </div>
      <div>
        <p className="mb-3 text-body text-natural-text-secondary">
          Sınıf kartı — Papatyalar'daki Zeynep'in seçicisini açınca "Kelebekler" dolu olduğundan kilitli
          (kapasite) görünür; özel eğitimli Mehmet sabit satır olduğundan seçici TAŞIMAZ.
        </p>
        <div className="max-w-md">
          <SinifKarti gorunum={SINIF_KARTI_GORUNUM} hedefler={SINIF_KARTI_HEDEFLER} referans={REFERANS} onTasi={NOOP} />
        </div>
      </div>
      <div>
        <p className="mb-3 text-body text-natural-text-secondary">Yerleşemedi listesi — üç sebep örneği.</p>
        <YerlesemediListesi satirlar={YERLESEMEYENLER} hedefler={SINIF_KARTI_HEDEFLER} referans={REFERANS} onTasi={NOOP} />
      </div>
    </div>
  );
}
