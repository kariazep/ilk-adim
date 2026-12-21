// apps/web/src/routes/dev/showcase/kayit-formu-section.tsx
// G46 Dalga C Görev C1 Adım 5 — EK-1 ve EK-2 sözleşme bileşenlerinin A4
// önizlemesi. Sabit fikstür yalnız bu dosyaya özeldir; showcase dev-only'dir,
// hiçbir üretim rotasından import EDİLMEZ.
import { Ek1Form } from '../../../features/registration-forms/components/ek1-form';
import { VeliSozlesmesi } from '../../../features/registration-forms/components/veli-sozlesmesi';
import { BOS_ELLE_ALANLAR } from '../../../features/registration-forms/sozlesme-metin';
import type { KayitFormuCocuk, KayitFormuVeli, KayitFormuVerisi } from '../../../features/registration-forms/api';
import { UretilenBelgeListesi } from '../../../features/documents/components/uretilen-belgeler';
import type { GeneratedDocument } from '../../../features/documents/api';

function ExampleCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-natural-border-subtle bg-natural-surface-raised p-4">
      <p className="text-caption font-semibold text-natural-text-muted">{title}</p>
      {children}
    </div>
  );
}

const ANNE: KayitFormuVeli = {
  id: 'showcase-veli-anne',
  adSoyad: 'Ayşe Demir',
  yakinlik: 'anne',
  birincil: true,
  yasalTemsilci: true,
  acilSira: 1,
  telefon: '0555 111 22 33',
  eposta: 'ayse.demir@example.com',
  adres: 'Örnek Mahallesi No:1, İstanbul',
  meslek: 'Öğretmen',
};

const BABA: KayitFormuVeli = {
  id: 'showcase-veli-baba',
  adSoyad: 'Mehmet Demir',
  yakinlik: 'baba',
  birincil: false,
  yasalTemsilci: false,
  acilSira: 2,
  telefon: '0555 222 33 44',
  eposta: null,
  adres: 'Örnek Mahallesi No:1, İstanbul',
  meslek: 'Mühendis',
};

const COCUK: KayitFormuCocuk = {
  id: 'showcase-cocuk-elif',
  ad: 'Elif',
  soyad: 'Demir',
  dogumTarihi: '2021-05-10',
  cinsiyet: 'female',
  sinif: 'Kelebekler',
  kayitTarihi: '2026-09-01',
  gelisDonus: 'servis',
  servisGuzergahi: 'Sabah Hattı 1',
  ozelEgitim: false,
  veliler: [ANNE, BABA],
  teslimYetkilileri: [{ ad: 'Zeynep Yılmaz', yakinlik: 'Teyze', telefon: '0555 333 44 55' }],
  kardesler: [],
  ucret: {
    plan: { ad: 'Aylık Plan', tutar: '5000.00', paraBirimi: 'TRY', donem: 'monthly' },
    aylik: '5000.00',
    taksitler: [
      { vade: '2026-09-15', tutar: '5000.00', durum: 'paid' },
      { vade: '2026-10-15', tutar: '5000.00', durum: 'pending' },
      { vade: '2026-11-15', tutar: '5000.00', durum: 'pending' },
    ],
    toplam: '15000.00',
    // G89-B — plan satırının ALTINDA görünen örnek indirim/ek kalem tanımları.
    duzeltmeler: [
      { tur: 'indirim', ad: 'Kardeş İndirimi', hesap: 'yuzde', deger: '10' },
      { tur: 'ek_kalem', ad: 'Yemek Ücreti', hesap: 'tutar', deger: '500.00' },
    ],
  },
};

const VERI: KayitFormuVerisi = {
  form: 'veli-sozlesmesi',
  uretimTarihi: '2026-09-12',
  egitimYili: '2026-2027',
  okul: {
    ad: 'Demo Anaokulu',
    telefon: '0212 000 00 00',
    adres: 'Örnek Mahallesi, İstanbul',
    sehir: 'İstanbul',
    logoUrl: null,
  },
  cocuklar: [COCUK],
  sozlesmeOzelHususlar: {
    surum: 'v1',
    icerik: 'Okul forması zorunludur.\nYemekhane ücreti ayrıca faturalandırılır.',
    yayinlandiAt: '2026-09-01',
  },
};

// G89-D — `UretilenBelgeler` (useQuery'li sarmalayıcı) BURADA MOUNT EDİLMEZ:
// `tests/ui/showcase.test.tsx` ShowcasePage'i QueryClientProvider OLMADAN
// render eder ve tüm bölümler EAGER mount edilir — SAF `UretilenBelgeListesi`
// sabit fikstürle sergilenir.
const URETILEN_BELGELER: GeneratedDocument[] = [
  {
    id: 'showcase-belge-sozlesme',
    childId: 'showcase-cocuk-elif',
    tur: 'veli-sozlesmesi',
    paymentId: null,
    surum: 'v1',
    byteSize: 245000,
    createdAt: '2026-09-12T10:00:00Z',
  },
  {
    id: 'showcase-belge-ek1',
    childId: 'showcase-cocuk-elif',
    tur: 'acil-durum-formu',
    paymentId: null,
    surum: 'v1',
    byteSize: 128000,
    createdAt: '2026-09-10T09:30:00Z',
  },
  {
    id: 'showcase-belge-makbuz',
    childId: 'showcase-cocuk-elif',
    tur: 'tahsilat-makbuzu',
    paymentId: 'showcase-payment-1',
    surum: 'v1',
    byteSize: 51200,
    createdAt: '2026-09-08T14:15:00Z',
  },
];

export default function KayitFormuSection() {
  return (
    <div>
      <p className="text-body text-natural-text-secondary">
        G46 — Kayıt sürecinde önceden doldurulmuş EK-1 (Acil Durumlarda Başvuru Formu) ve EK-2
        (Okul Öncesi Veli Sözleşmesi) A4 önizlemeleri. Sabit örnek veriyle sergilenir.
      </p>
      <div className="mt-6 flex flex-col gap-6">
        <ExampleCard title="EK-1 — Acil Durumlarda Başvuru Formu">
          <Ek1Form veri={VERI} cocuk={COCUK} />
        </ExampleCard>
        <ExampleCard title="EK-2 — Okul Öncesi Veli Sözleşmesi">
          <VeliSozlesmesi veri={VERI} cocuk={COCUK} elleAlanlar={BOS_ELLE_ALANLAR} />
        </ExampleCard>
        <ExampleCard title="Üretilen Belgeler (personel görünümü)">
          <UretilenBelgeListesi belgeler={URETILEN_BELGELER} />
        </ExampleCard>
      </div>
    </div>
  );
}
