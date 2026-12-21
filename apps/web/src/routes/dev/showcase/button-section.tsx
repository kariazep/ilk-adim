// apps/web/src/routes/dev/showcase/button-section.tsx
// Button (kanonik cva/forwardRef kalıbı) + Label — teknik-mimari.md §9.4/§9.5.
// Bu bölüm sonraki TÜM komponentlerin showcase şablonunu izler: varyant × boyut
// matrisi, durum örnekleri (loading/disabled), erişilebilirlik örnekleri ve —
// varsa — kontrast istisnası notu.
import { Button, type ButtonProps } from '../../../components/ui/button';
import { ConfirmDialog } from '../../../components/ui/confirm-dialog';
import { Label } from '../../../components/ui/label';

const VARIANTS: NonNullable<ButtonProps['variant']>[] = [
  'primary',
  'secondary',
  'ghost',
  'danger',
  'dangerSecondary',
];
const SIZES: NonNullable<ButtonProps['size']>[] = ['sm', 'md', 'lg'];

function VariantSizeMatrix() {
  return (
    <div className="mb-8">
      <h3 className="text-body font-semibold text-natural-text">Varyant × boyut matrisi</h3>
      <div className="mt-3 space-y-4">
        {VARIANTS.map((variant) => (
          <div
            key={variant}
            className="rounded-lg border border-natural-border-subtle bg-natural-surface-raised p-4"
          >
            <p className="text-caption font-semibold text-natural-text-muted">{variant}</p>
            <div className="mt-3 flex flex-wrap items-center gap-4">
              {SIZES.map((size) => (
                <Button key={size} variant={variant} size={size}>
                  {size}
                </Button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function StateExamples() {
  return (
    <div className="mb-8">
      <h3 className="text-body font-semibold text-natural-text">Durumlar</h3>
      <div className="mt-3 flex flex-wrap items-center gap-4 rounded-lg border border-natural-border-subtle bg-natural-surface-raised p-4">
        <Button loading>Kaydediliyor</Button>
        <Button variant="secondary" disabled>
          Devre dışı
        </Button>
        <Button variant="danger" loading>
          Siliniyor
        </Button>
        <Button asChild variant="ghost">
          <a href="#button-baslik">asChild → &lt;a&gt;</a>
        </Button>
      </div>
    </div>
  );
}

function ContrastNote() {
  return (
    <p className="mb-8 rounded-lg border border-natural-border-subtle bg-natural-cream p-4 text-caption text-natural-text-secondary">
      <strong className="font-semibold text-natural-text">Kontrast istisnası: </strong>
      primary: bg-natural-sage üstünde beyaz etiket 3.37:1 — V3 marka kimliği bilinçli korunur
      (15px/600 etiket); AA-sıkı akan metin linkleri natural-accent kullanır (beyaz 5.48:1).
      dangerSecondary: metin semantic-danger / zemin natural-surface-raised (açık ~4.98, koyu ≥
      4.5 — kontrast.test.ts).
      secondary: kenarlık natural-border-strong — beyaz kartta 3.66:1 / koyu kartta 3.54:1 (WCAG 1.4.11 ≥ 3:1, G101).
    </p>
  );
}

function YikiciHiyerarsi() {
  return (
    <div className="mb-8">
      <h3 className="text-body font-semibold text-natural-text">Yıkıcı eylem hiyerarşisi (G93-B)</h3>
      <p className="mt-1 text-caption text-natural-text-secondary">
        Liste/kart satırındaki yıkıcı düğme dolgusuz <code>dangerSecondary</code> ile açılır; yıkıcı
        mutasyonu gerçekten çalıştıran onay ise <code>danger</code> (dolu kırmızı) kalır.
      </p>
      <div className="mt-3 flex items-center justify-between rounded-lg border border-natural-border-subtle bg-natural-surface-raised p-4">
        <span className="text-body text-natural-text">Örnek satır</span>
        <ConfirmDialog
          tone="danger"
          trigger={
            <Button variant="dangerSecondary" size="sm">
              Sil
            </Button>
          }
          title="Kaydı sil"
          description="Bu işlem geri alınamaz."
          confirmLabel="Sil"
          onConfirm={() => {}}
        />
      </div>
    </div>
  );
}

function LabelExamples() {
  return (
    <div>
      <h3 className="text-body font-semibold text-natural-text">Label</h3>
      <div className="mt-3 flex flex-wrap items-center gap-8 rounded-lg border border-natural-border-subtle bg-natural-surface-raised p-4">
        <div className="flex flex-col gap-1">
          <Label>Ad</Label>
          <p className="text-caption text-natural-text-muted">Varsayılan (zorunlu değil)</p>
        </div>
        <div className="flex flex-col gap-1">
          <Label required>Soyad</Label>
          <p className="text-caption text-natural-text-muted">
            required: görsel yıldız aria-hidden, ekran okuyucuya sr-only "(zorunlu)" eklenir
          </p>
        </div>
      </div>
    </div>
  );
}

export default function ButtonSection() {
  return (
    <div>
      <p className="text-body text-natural-text-secondary">
        Kanonik cva/forwardRef kalıbı (teknik-mimari.md §9.4): tek dosya, varyantlar cva ile,
        <code> className</code> her zaman <code>cn()</code> ile birleştirilir. Sonraki tüm
        <code> components/ui/</code> komponentleri bu şablonu izler.
      </p>
      <div className="mt-6">
        <VariantSizeMatrix />
        <StateExamples />
        <ContrastNote />
        <YikiciHiyerarsi />
        <LabelExamples />
      </div>
    </div>
  );
}
