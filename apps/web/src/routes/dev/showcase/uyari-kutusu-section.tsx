// apps/web/src/routes/dev/showcase/uyari-kutusu-section.tsx
// G45 Faz 2 Görev 3 (spec §7) — UyariKutusu vitrini: dört tone, biri icon ve
// baslik ile (mevcut ControlGroup/ExampleCard kalıbı).
import { ShieldAlert } from 'lucide-react';
import { UyariKutusu } from '../../../components/ui/uyari-kutusu';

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

function ToneExamples() {
  return (
    <ControlGroup title="Dört tone">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ExampleCard title='tone="info" (sessiz — role="alert" YOK)'>
          <UyariKutusu tone="info">Tarama yüklenirse sağlık verisi açık rızası aranır.</UyariKutusu>
        </ExampleCard>
        <ExampleCard title='tone="success"'>
          <UyariKutusu tone="success">Evrak uyumu tamamlandı.</UyariKutusu>
        </ExampleCard>
        <ExampleCard title='tone="warning" — icon + baslik ile'>
          <UyariKutusu tone="warning" icon={<ShieldAlert size={16} aria-hidden />} baslik="Düzeltme istendi">
            Aşı kartının fotoğrafı bulanık görünüyor, yeniden yükleyin.
          </UyariKutusu>
        </ExampleCard>
        <ExampleCard title='tone="danger" (role="alert" — gerçek alarm)'>
          <UyariKutusu tone="danger">Belge süresi doldu.</UyariKutusu>
        </ExampleCard>
      </div>
    </ControlGroup>
  );
}

export default function UyariKutusuSection() {
  return (
    <div>
      <p className="text-body text-natural-text-secondary">
        UyariKutusu — dört tone (info/success/warning/danger); yalnız `danger` ekran okuyucuya
        `role="alert"` ile bildirilir (spec §7).
      </p>
      <div className="mt-6">
        <ToneExamples />
      </div>
    </div>
  );
}
