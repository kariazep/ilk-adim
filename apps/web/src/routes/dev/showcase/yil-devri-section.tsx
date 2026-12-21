// routes/dev/showcase/yil-devri-section.tsx — G67-C Görev 1 (Sonnet-A).
// Sihirbaz adımlarının (plan/karar/önizleme/sonuç) DOSYA-İÇİ sabit fikstürle
// sergilenmesi: plan tablosu (bir hatalı satır + kilitli İleri), karar adımı
// (bir kilitli terfi seçeneği + mezun/sınıfsız bölümleri dolu, ayrıldı boş),
// önizleme (uyarılı) ve sonuç (sınıfsız > 0 — "Şube dağıtımına git" görünür).
// Tüm handler'lar no-op — showcase dev-only'dir, hiçbir üretim rotasından
// import EDİLMEZ. Hiçbir hook/sorgu yok (dagitim-section.tsx'in interaktif
// KapsamAdimiOrnek kalıbının AKSİNE, bu bölüm TAMAMEN statik).
import type { ReactElement } from 'react';
import { PlanAdimi } from '../../../features/academic-year/components/plan-adimi';
import { KararAdimi } from '../../../features/academic-year/components/karar-adimi';
import { OnizlemeAdimi } from '../../../features/academic-year/components/onizleme-adimi';
import { DevirSonucAdimi } from '../../../features/academic-year/components/devir-sonuc-adimi';
import { ACADEMIC_YEAR_METIN } from '../../../features/academic-year/messages';
import type {
  PlanSatiri,
  PlanHatalari,
  KararGorunumu,
  PlanSinifOzeti,
  KararKilidi,
  DevirKarari,
  YerlesemeSebebi,
} from '../../../features/academic-year/tipler';
import type { DevirOzeti } from '@shared/yil-devri';
import type { ApplyRolloverResult, RolloverChild } from '../../../features/academic-year/api';

const NOOP = (): void => {};

const TO_YEAR = '2027-2028';

// ── Plan tablosu — Kelebekler tam dolu bir satır, Papatyalar adı BOŞ (hata) ──
const PLAN_KELEBEKLER: PlanSatiri = {
  key: 'plan-kelebekler',
  name: 'Kelebekler',
  capacity: 15,
  ageGroup: '4-5 yaş',
  locationId: 'showcase-loc1',
  shift: 'sabah',
  color: null,
  sourceClassId: 'showcase-src-1',
  kaynakAd: 'Kelebekler (2026-2027)',
};

const PLAN_PAPATYALAR: PlanSatiri = {
  key: 'plan-papatyalar',
  name: '',
  capacity: 20,
  ageGroup: '5-6 yaş',
  locationId: null,
  shift: null,
  color: null,
  sourceClassId: null,
  kaynakAd: null,
};

const PLAN: PlanSatiri[] = [PLAN_KELEBEKLER, PLAN_PAPATYALAR];

const PLAN_HATALARI: PlanHatalari = {
  'plan-papatyalar': [ACADEMIC_YEAR_METIN.plan.dogrulama.adBos],
};

// ── Karar adımı — Kelebekler kartı iki çocuk (biri kardeş, biri özel eğitim);
// Papatyalar HER çocuk için kilitli görünsün diye kararKilidi sabit kapasite
// engeli döner (en az bir kilitli Select seçeneği şartı).
const COCUK_ZEYNEP: RolloverChild = {
  childId: 'showcase-child-1',
  firstName: 'Zeynep',
  lastName: 'Kara',
  birthDate: '2021-05-01',
  gender: 'female',
  specialEducation: false,
  status: 'active',
  classId: 'showcase-src-1',
  familyKey: 'showcase-fam-1',
};

const COCUK_MEHMET: RolloverChild = {
  childId: 'showcase-child-2',
  firstName: 'Mehmet',
  lastName: 'Demir',
  birthDate: '2021-06-01',
  gender: 'male',
  specialEducation: true,
  status: 'active',
  classId: 'showcase-src-1',
  familyKey: null,
};

const COCUK_DENIZ: RolloverChild = {
  childId: 'showcase-child-3',
  firstName: 'Deniz',
  lastName: 'Şahin',
  birthDate: '2020-03-01',
  gender: 'unspecified',
  specialEducation: false,
  status: 'active',
  classId: 'showcase-src-2',
  familyKey: null,
};

const COCUK_ELA: RolloverChild = {
  childId: 'showcase-child-4',
  firstName: 'Ela',
  lastName: 'Aydın',
  birthDate: '2021-01-01',
  gender: 'female',
  specialEducation: false,
  status: 'active',
  classId: null,
  familyKey: null,
};

const GORUNUM_ZEYNEP: KararGorunumu = {
  cocuk: COCUK_ZEYNEP,
  yas: 5,
  karar: 'terfi',
  classKey: 'plan-kelebekler',
  kardes: true,
  izinli: false,
};

const GORUNUM_MEHMET: KararGorunumu = {
  cocuk: COCUK_MEHMET,
  yas: 5,
  karar: 'terfi',
  classKey: 'plan-kelebekler',
  kardes: false,
  izinli: false,
};

const SINIF_OZETLERI: PlanSinifOzeti[] = [
  {
    sinif: PLAN_KELEBEKLER,
    satirlar: [GORUNUM_ZEYNEP, GORUNUM_MEHMET],
    ozet: { sayi: 2, kiz: 1, erkek: 1, ozelEgitim: 1 },
  },
];

const GORUNUM_DENIZ_MEZUN: KararGorunumu = {
  cocuk: COCUK_DENIZ,
  yas: 7,
  karar: 'mezun',
  classKey: null,
  kardes: false,
  izinli: true,
};

const GORUNUM_ELA_SINIFSIZ: KararGorunumu = {
  cocuk: COCUK_ELA,
  yas: 5,
  karar: 'sinifsiz',
  classKey: null,
  kardes: false,
  izinli: false,
};

// Papatyalar (plan-papatyalar) her çocuk için "dolu" gösterilir — karar
// adımının Select'lerinde en az bir kilitli seçenek şartını sağlar.
const showcaseKararKilidi: KararKilidi = (
  _childId: string,
  karar: DevirKarari,
  classKey: string | null,
): YerlesemeSebebi | null => {
  if (karar === 'terfi' && classKey === 'plan-papatyalar') return 'kapasite';
  return null;
};

// ── Önizleme — bir dolu-sınıf ve bir sınıfsız-sayısı uyarısı ──
const ONIZLEME_OZET: DevirOzeti = { terfi: 12, sinifsiz: 2, mezun: 4, ayrildi: 1 };
const ONIZLEME_UYARILARI: string[] = [
  ACADEMIC_YEAR_METIN.onizleme.uyarilar.doluSinif('Papatyalar'),
  ACADEMIC_YEAR_METIN.onizleme.uyarilar.sinifsizVar(2),
];

// ── Sonuç — sınıfsız > 0, "Şube dağıtımına git" görünür ──
// G67-D1 (Sonnet-B; B3) — `DevirSonucAdimiProps.sonuc` artık fromYear/toYear
// taşır (`toYear` PROP'U KALKTI, sonuç metni `sonuc.toYear`den gelir).
const SONUC: ApplyRolloverResult & { fromYear: string; toYear: string } = {
  yeniSinif: 3,
  terfi: 12,
  sinifsiz: 2,
  mezun: 4,
  ayrildi: 1,
  fromYear: '2026-2027',
  toYear: TO_YEAR,
};

export default function YilDevriSection(): ReactElement {
  return (
    <div className="flex flex-col gap-8">
      <div>
        <p className="mb-3 text-body text-natural-text-secondary">
          G67 — Akademik yıl devri sihirbazının 1. adımı (Sınıf planı). Papatyalar satırının adı boş
          bırakıldığından hata mesajı ve kilitli "İleri" görünür.
        </p>
        <PlanAdimi
          plan={PLAN}
          hatalar={PLAN_HATALARI}
          kampusler={[{ id: 'showcase-loc1', ad: 'Merkez Kampüs' }]}
          toYear={TO_YEAR}
          onEkle={NOOP}
          onSil={NOOP}
          onGuncelle={NOOP}
          onIleri={NOOP}
          ileriKilitli
        />
      </div>
      <div>
        <p className="mb-3 text-body text-natural-text-secondary">
          2. adım (Çocuk kararları) — Zeynep'in Select'ini açınca "Papatyalar" kapasite dolduğundan
          kilitli görünür; Mezun ve Sınıfsız bölümleri dolu, Ayrıldı bölümü boş olduğundan hiç render
          edilmez.
        </p>
        <KararAdimi
          plan={PLAN}
          kurallar={{ cinsiyet: true, yas: true, kardes: true, ozelEgitimTavan: null }}
          onKurallar={NOOP}
          sinifOzetleri={SINIF_OZETLERI}
          mezunlar={[GORUNUM_DENIZ_MEZUN]}
          ayrilanlar={[]}
          sinifsizlar={[GORUNUM_ELA_SINIFSIZ]}
          oneriVar
          uretiliyor={false}
          kaydediliyor={false}
          kirli={false}
          kararKilidi={showcaseKararKilidi}
          onOneriUret={NOOP}
          onYenidenUret={NOOP}
          onKarar={NOOP}
          onTaslakKaydet={NOOP}
          onPlanaDon={NOOP}
          onIleri={NOOP}
        />
      </div>
      <div>
        <p className="mb-3 text-body text-natural-text-secondary">3. adım (Önizleme) — uyarı kutulu örnek.</p>
        <OnizlemeAdimi
          ozet={ONIZLEME_OZET}
          yeniSinif={3}
          fromYear="2026-2027"
          toYear={TO_YEAR}
          uyarilar={ONIZLEME_UYARILARI}
          uygulaniyor={false}
          onGeri={NOOP}
          onUygula={NOOP}
        />
      </div>
      <div>
        <p className="mb-3 text-body text-natural-text-secondary">
          4. adım (Sonuç) — sınıfsız kalan öğrenci olduğundan "Şube dağıtımına git" düğmesi görünür.
        </p>
        <DevirSonucAdimi
          sonuc={SONUC}
          onSiniflaraGit={NOOP}
          onDagitimaGit={NOOP}
          onListeyeDon={NOOP}
          onYeniDevir={NOOP}
        />
      </div>
    </div>
  );
}
