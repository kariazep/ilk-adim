// apps/web/src/routes/dev/showcase/duzen-section.tsx
// G28 Adım 3 Kalem 5 — Düzen katmanı sergisi: PageContainer · PageHeader ·
// ThemeToggle (teknik-mimari.md §9.2/§10.1). Ekran/rota bağlaması YOK — bu
// bileşenler hiçbir üretim rotasından burada import EDİLMEZ, yalnız
// showcase'te sergilenir (bağlama Adım 4'ün işi).
import { PageContainer } from '../../../components/layout/page-container';
import { PageHeader } from '../../../components/ui/page-header';
import { ThemeToggle } from '../../../components/layout/theme-toggle';
import { Button } from '../../../components/ui/button';

function ControlGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mb-8">
      <h3 className="text-body font-semibold text-natural-text">{title}</h3>
      <div className="mt-3">{children}</div>
    </div>
  );
}

function DemoFrame({ caption, children }: { caption: string; children: React.ReactNode }) {
  return (
    <div className="mb-4">
      <p className="mb-2 text-caption text-natural-text-muted">{caption}</p>
      <div className="overflow-hidden rounded-lg border border-natural-border-subtle bg-natural-surface">
        {children}
      </div>
    </div>
  );
}

function PageContainerExamples() {
  return (
    <ControlGroup title="PageContainer — sayfa içerik genişlik/boşluk standardı (§10.1)">
      <DemoFrame caption="title verilmiş — üstte PageHeader kendiliğinden render edilir (G28 Adım 3: mobil dolgu p-4 md:p-6)">
        <PageContainer title="Öğrenciler" description="Kayıtlı tüm öğrenciler.">
          <p className="text-body text-natural-text-secondary">İçerik alanı.</p>
        </PageContainer>
      </DemoFrame>
      <DemoFrame caption="title + actions dolu — eylemler PageHeader'ın sağında">
        <PageContainer
          title="Aidatlar"
          actions={
            <Button variant="ghost" size="sm">
              Dışa Aktar
            </Button>
          }
        >
          <p className="text-body text-natural-text-secondary">İçerik alanı.</p>
        </PageContainer>
      </DemoFrame>
      <DemoFrame caption="title verilmemiş — yalnız içerik alanı (tam-genişlik akış için kaçış kapısı)">
        <PageContainer>
          <p className="text-body text-natural-text-secondary">Başlıksız içerik alanı.</p>
        </PageContainer>
      </DemoFrame>
    </ControlGroup>
  );
}

function PageHeaderExamples() {
  return (
    <ControlGroup title="PageHeader — başlık + açıklama + eylemler (§9.3)">
      <div className="flex flex-col gap-6 rounded-lg border border-natural-border-subtle bg-natural-surface-raised p-4">
        <div>
          <p className="mb-2 text-caption text-natural-text-muted">açıklamalı</p>
          <PageHeader title="Sınıflar" description="Aktif dönemin sınıf listesi." />
        </div>
        <div>
          <p className="mb-2 text-caption text-natural-text-muted">açıklamasız</p>
          <PageHeader title="Ayarlar" />
        </div>
      </div>
    </ControlGroup>
  );
}

function ThemeToggleExamples() {
  return (
    <ControlGroup title="ThemeToggle — sidebar footer anahtarı (G28 Adım 3: min-h-touch dokunma hedefi)">
      <div className="max-w-xs rounded-lg bg-sidebar p-4">
        <ThemeToggle />
      </div>
    </ControlGroup>
  );
}

export default function DuzenSection() {
  return (
    <div>
      <p className="text-body text-natural-text-secondary">
        Düzen katmanı — PageContainer · PageHeader · ThemeToggle (teknik-mimari.md
        §9.2/§10.1). Ekran/rota bağlaması YOK, bilgi mimarisi DEĞİŞMEDİ.
      </p>
      <div className="mt-6">
        <PageContainerExamples />
        <PageHeaderExamples />
        <ThemeToggleExamples />
      </div>
    </div>
  );
}
