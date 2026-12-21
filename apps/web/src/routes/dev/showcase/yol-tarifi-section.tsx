// apps/web/src/routes/dev/showcase/yol-tarifi-section.tsx
// G96 Koşu D1 (plan §6 D1.6) — YolTarifi vitrini: varışlı ve varışsız örnek
// (katlanir-bolum-section.tsx İLE AYNI ExampleCard/ControlGroup kalıbı).
import { Button } from '../../../components/ui/button';
import { YolTarifi } from '../../../components/ui/yol-tarifi';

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

function IkiOrnek() {
  return (
    <ControlGroup title="İki örnek">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ExampleCard title="Varışlı (3 adım + Button)">
          <YolTarifi
            adimlar={[
              'Menüden Ödemeler ekranını açın.',
              'İlgili faturayı bulun.',
              'Dekont Yükle düğmesine basın.',
            ]}
            varisEtiketi="Varış"
            varis={<Button type="button">Ödemeler ekranını aç</Button>}
          />
        </ExampleCard>
        <ExampleCard title="Varışsız (yalnız adımlar)">
          <YolTarifi adimlar={['Menüden Ayarlar ekranını açın.', 'Okul Bilgileri sekmesine geçin.']} />
        </ExampleCard>
      </div>
    </ControlGroup>
  );
}

export default function YolTarifiSection() {
  return (
    <div>
      <p className="text-body text-natural-text-secondary">
        YolTarifi — Yardım Merkezi'nin (G96) tek cesur öğesi: numaralı dikey adım patikası + sonda
        altın işaretli varış yuvası. Mevcut Patika renkleri (path-done/path-next) kullanılır.
      </p>
      <div className="mt-6">
        <IkiOrnek />
      </div>
    </div>
  );
}
