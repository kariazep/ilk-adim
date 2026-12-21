// apps/web/src/routes/dev/showcase/acilir-satir-section.tsx
// G96 Koşu D1 (plan §6 D1.6) — AcilirSatir vitrini: DENETİMLİ iki satır
// (useState ile) — katlanir-bolum-section.tsx İLE AYNI ExampleCard/
// ControlGroup kalıbı, ama AcilirSatir'in durumu dışarıdan geldiğinden
// (konu-listesi.tsx'teki gibi) burada elle useState taşınır.
import { useState } from 'react';
import { AcilirSatir } from '../../../components/ui/acilir-satir';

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

function IkiSatir() {
  const [acik1, setAcik1] = useState(false);
  const [acik2, setAcik2] = useState(true);
  return (
    <ControlGroup title="Denetimli iki satır">
      <ExampleCard title="Kapalı başlangıç + h3 başlık">
        <AcilirSatir id="showcase-acilir-1" baslik="Dekont nasıl yüklenir?" acik={acik1} onAcikDegisti={setAcik1} baslikSeviyesi="h3">
          <p className="text-body text-natural-text-secondary">Ödemeler ekranından ilgili faturayı bulun ve Dekont Yükle düğmesine basın.</p>
        </AcilirSatir>
      </ExampleCard>
      <div className="mt-4">
        <ExampleCard title="Açık başlangıç (varsayılan h4)">
          <AcilirSatir id="showcase-acilir-2" baslik="Yoklama nasıl alınır?" acik={acik2} onAcikDegisti={setAcik2}>
            <p className="text-body text-natural-text-secondary">Menüden Yoklama ekranını açın ve sınıfı seçin.</p>
          </AcilirSatir>
        </ExampleCard>
      </div>
    </ControlGroup>
  );
}

export default function AcilirSatirSection() {
  return (
    <div>
      <p className="text-body text-natural-text-secondary">
        AcilirSatir — Yardım Merkezi (G96) konu listesindeki hafif aç-kapa satırı. KatlanirBolum'dan
        farklı olarak durumunu KENDİ TUTMAZ (denetimli); açık satır adres parametresinden gelir.
      </p>
      <div className="mt-6">
        <IkiSatir />
      </div>
    </div>
  );
}
