// apps/web/src/routes/dev/showcase/aidat-kalemler-section.tsx — G89-B.
// `yil-devri-section.tsx`/`veliler-section.tsx` kalıbı: dosya-içi sabit
// fikstür, hiçbir hook/sorgu yok, tüm handler'lar no-op — showcase dev-only'
// dir, hiçbir üretim rotasından import EDİLMEZ.
//
// `FeeAdjustmentsKarti` (useQuery/useMutation/useQueryClient) VE
// `FeeAdjustmentDialog` (useMutation/useQueryClient/useCariYil) BİLEREK
// KONMAZ — veliler-section.tsx'in `CocukBaglaDialog` istisna yorumu İLE
// AYNI gerekçe: showcase sayfasında (routes/dev/showcase.tsx) QueryClient-
// Provider YOK, bu iki bileşen mount edilirse sorgu/mutasyon context'siz
// patlar. Bu bölümde yalnız SAF iki bileşen sergilenir: `FeeAdjustmentListesi`
// (hook YOK) ve `InvoiceKalemler` (hook YOK).
import { FeeAdjustmentListesi } from '../../../features/fees/components/fee-adjustments-karti';
import { InvoiceKalemler } from '../../../features/fees/components/invoice-kalemler';
import type { FeeAdjustment, InvoiceItem } from '../../../features/fees/api';

const NOOP = (): void => {};

function ExampleCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-natural-border-subtle bg-natural-surface-raised p-4">
      <p className="text-caption font-semibold text-natural-text-muted">{title}</p>
      {children}
    </div>
  );
}

const TANIMLAR: FeeAdjustment[] = [
  {
    id: 'showcase-tanim-1',
    childId: 'showcase-cocuk-1',
    tur: 'indirim',
    ad: 'Kardeş İndirimi',
    hesap: 'yuzde',
    deger: 10,
    academicYear: '2026-2027',
    isActive: true,
    note: null,
  },
  {
    id: 'showcase-tanim-2',
    childId: 'showcase-cocuk-1',
    tur: 'ek_kalem',
    ad: 'Yemek Ücreti',
    hesap: 'tutar',
    deger: 500,
    academicYear: null,
    isActive: true,
    note: 'Her yıl geçerli servis + yemek bedeli.',
  },
  {
    id: 'showcase-tanim-3',
    childId: 'showcase-cocuk-1',
    tur: 'indirim',
    ad: 'Personel İndirimi',
    hesap: 'yuzde',
    deger: 20,
    academicYear: '2025-2026',
    isActive: false,
    note: null,
  },
];

const TEK_KALEM: InvoiceItem[] = [{ sira: 1, tur: 'aidat', ad: 'Tam Gün Aidat', tutar: 5000 }];

const UC_KALEM: InvoiceItem[] = [
  { sira: 1, tur: 'aidat', ad: 'Tam Gün Aidat', tutar: 5000 },
  { sira: 2, tur: 'ek_kalem', ad: 'Yemek Ücreti', tutar: 500 },
  { sira: 3, tur: 'indirim', ad: 'Kardeş İndirimi', tutar: 550 },
];

export default function AidatKalemlerSection() {
  return (
    <div className="flex flex-col gap-6">
      <p className="text-body text-natural-text-secondary">
        G89 — Aidat indirim/ek kalem tanım listesi ve fatura kalem listesi (yalnız SAF, hook'suz
        bileşenler; kart/dialog'un kendisi bu sayfada sorgu/mutasyon context'i olmadığından
        mount EDİLMEZ, açıklama yukarıda).
      </p>
      <ExampleCard title="Tanım listesi">
        <FeeAdjustmentListesi tanimlar={TANIMLAR} onDuzenle={NOOP} onSil={NOOP} />
      </ExampleCard>
      <ExampleCard title="Fatura kalemleri — tek kalemli fatura (bileşen HİÇ render etmez, aşağıda boş görünür)">
        <InvoiceKalemler kalemler={TEK_KALEM} />
        <p className="text-caption text-natural-text-muted">↑ Bu alan bilerek boş — tek kalemli faturada liste yok.</p>
      </ExampleCard>
      <ExampleCard title="Fatura kalemleri — üç kalemli fatura (aidat + ek kalem + indirim)">
        <InvoiceKalemler kalemler={UC_KALEM} />
      </ExampleCard>
    </div>
  );
}
