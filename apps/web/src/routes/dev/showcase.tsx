// apps/web/src/routes/dev/showcase.tsx
// teknik-mimari.md §9.5 — /dev/showcase, YALNIZ import.meta.env.DEV'de main.tsx
// tarafından kaydedilir. Bölüm dosyaları routes/dev/showcase/<ad>-section.tsx
// düzeninde default-export bileşen verir ve aşağıdaki SECTIONS dizisine eklenir.
import { type ReactNode } from 'react';
import TokensSection from './showcase/tokens-section';
import ButtonSection from './showcase/button-section';
import FormSection from './showcase/form-section';
import Group2Section from './showcase/group2-section';
import Group3Section from './showcase/group3-section';
import OverlaySection from './showcase/overlay-section';
import DatePickerSection from './showcase/date-picker-section';
import DomainSection from './showcase/domain-section';
import IletisimSection from './showcase/iletisim-section';
import SaglikKayitSection from './showcase/saglik-kayit-section';
import OperasyonSection from './showcase/operasyon-section';
import KampusSection from './showcase/kampus-section';
import SoforSection from './showcase/sofor-section';
import VasiSection from './showcase/vasi-section';
import BultenSection from './showcase/bulten-section';
import MaskeliDegerSection from './showcase/maskeli-deger-section';
import ImzaSection from './showcase/imza-section';
import DuzenSection from './showcase/duzen-section';
import TorenSection from './showcase/toren-section';
import IlerlemeCubuguSection from './showcase/ilerleme-cubugu-section';
import UyariKutusuSection from './showcase/uyari-kutusu-section';
import KatlanirBolumSection from './showcase/katlanir-bolum-section';
import KayitFormuSection from './showcase/kayit-formu-section';
import IceAktarSection from './showcase/ice-aktar-section';
import DagitimSection from './showcase/dagitim-section';
import YilDevriSection from './showcase/yil-devri-section';
import VelilerSection from './showcase/veliler-section';
import VeriPaketiSection from './showcase/veri-paketi-section';
import StatDeltaSection from './showcase/stat-delta-section';
import AidatKalemlerSection from './showcase/aidat-kalemler-section';
import YolTarifiSection from './showcase/yol-tarifi-section';
import AcilirSatirSection from './showcase/acilir-satir-section';
import DisaAktarSection from './showcase/disa-aktar-section';
import G113DuzenSection from './showcase/g113-duzen-section';
import AcilisSection from './showcase/acilis-section';
import { ThemeToggle } from '../../components/layout/theme-toggle';

export interface ShowcaseSectionProps {
  id: string;
  title: string;
  children: ReactNode;
}

export function ShowcaseSection({ id, title, children }: ShowcaseSectionProps) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-baslik`}
      className="scroll-mt-8 border-t border-natural-border-subtle pt-8 first:border-0 first:pt-0"
    >
      <h2 id={`${id}-baslik`} className="text-subtitle font-semibold text-natural-text">
        {title}
      </h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

interface ShowcaseSectionEntry {
  id: string;
  title: string;
  element: ReactNode;
}

const SECTIONS: ShowcaseSectionEntry[] = [
  { id: 'tokens', title: "Token'lar", element: <TokensSection /> },
  { id: 'button', title: 'Button + Label', element: <ButtonSection /> },
  { id: 'form', title: 'Form kontrolleri', element: <FormSection /> },
  { id: 'group2', title: 'Yapı komponentleri', element: <Group2Section /> },
  { id: 'group3', title: 'Veri yardımcıları', element: <Group3Section /> },
  { id: 'overlay', title: 'Katmanlar', element: <OverlaySection /> },
  { id: 'date-picker', title: 'Tarih Seçici', element: <DatePickerSection /> },
  { id: 'domain', title: 'Alan Komponentleri', element: <DomainSection /> },
  { id: 'iletisim', title: 'İletişim (Dalga 2)', element: <IletisimSection /> },
  { id: 'saglik-kayit', title: 'Sağlık & Kayıt (Dalga 3)', element: <SaglikKayitSection /> },
  { id: 'operasyon', title: 'Operasyon (Dalga 4)', element: <OperasyonSection /> },
  { id: 'kampus', title: 'Kampüs (G20)', element: <KampusSection /> },
  { id: 'sofor', title: 'Şoför Yönetimi (G21)', element: <SoforSection /> },
  { id: 'vasi', title: 'Vasi / Veli (G22)', element: <VasiSection /> },
  { id: 'bulten', title: 'Günlük Akış Bülteni (G23)', element: <BultenSection /> },
  { id: 'maskeli-deger', title: 'Maskeli Değer (G26)', element: <MaskeliDegerSection /> },
  { id: 'imza', title: 'İmza Bileşenleri (G28 Adım 2)', element: <ImzaSection /> },
  { id: 'duzen', title: 'Düzen (G28 Adım 3)', element: <DuzenSection /> },
  { id: 'toren', title: 'Tören Bileşenleri (G41 Görev 18)', element: <TorenSection /> },
  { id: 'ilerleme-cubugu', title: 'IlerlemeCubugu (G45 Faz 2 Görev 3)', element: <IlerlemeCubuguSection /> },
  { id: 'uyari-kutusu', title: 'UyariKutusu (G45 Faz 2 Görev 3)', element: <UyariKutusuSection /> },
  { id: 'katlanir-bolum', title: 'KatlanirBolum (G55 Dalga 3)', element: <KatlanirBolumSection /> },
  { id: 'kayit-formu', title: 'Kayıt Formu Sayfası (G46)', element: <KayitFormuSection /> },
  { id: 'ice-aktar', title: 'Öğrenci İçe Aktarma (G64)', element: <IceAktarSection /> },
  { id: 'sube-dagitimi', title: 'Şube Dağıtımı (G66)', element: <DagitimSection /> },
  { id: 'yil-devri', title: 'Akademik Yıl Devri (G67)', element: <YilDevriSection /> },
  { id: 'veliler', title: 'Veliler Ekranı (G68)', element: <VelilerSection /> },
  { id: 'veri-paketi', title: 'Veri Paketi (G69)', element: <VeriPaketiSection /> },
  { id: 'stat-delta', title: 'StatDelta (G87)', element: <StatDeltaSection /> },
  { id: 'aidat-kalemler', title: 'Aidat kalemleri (G89)', element: <AidatKalemlerSection /> },
  { id: 'yol-tarifi', title: 'Yol tarifi (G96)', element: <YolTarifiSection /> },
  { id: 'acilir-satir', title: 'Açılır satır (G96)', element: <AcilirSatirSection /> },
  { id: 'disa-aktar', title: 'Dışa Aktar Menüsü (G109)', element: <DisaAktarSection /> },
  { id: 'g113-duzen', title: 'Düzen bileşenleri (G113)', element: <G113DuzenSection /> },
  { id: 'acilis', title: 'Masaüstü kapı sayfası (Y6-5)', element: <AcilisSection /> },
];

// G28 Adım 3 Kalem 5 — tests/ui/showcase.test.tsx'in eskiden ELLE kopyaladığı
// bölüm başlığı listesi (`BOLUM_BASLIKLARI`) SECTIONS'tan TÜRETİLİR: sayı
// BİLEREK burada TEKRARLANMAZ (yorumdaki bir sayı da bayatlar) — test kendi
// uzunluğunu `SECTION_TITLES.length`'ten okur, SECTIONS büyüdükçe otomatik
// güncel kalır.
export const SECTION_TITLES = SECTIONS.map((section) => section.title);

export default function ShowcasePage() {
  return (
    <div className="mx-auto max-w-5xl p-8">
      {/* Aşama 16 Dalga 0 Görev 6 — iki temalı tarama: showcase'in kendisi
          açık/koyu geçişini burada gösterir, aşağıdaki tüm bölümler token
          kullandığından anında koyulaşır (bkz. "Koyu tema" token tablosu). */}
      <div className="mb-6 max-w-xs">
        <ThemeToggle />
      </div>
      <header className="mb-8">
        <h1 className="text-display font-semibold text-natural-text">Tasarım Sistemi Showcase</h1>
        <p className="mt-2 text-body text-natural-text-secondary">
          Yalnız geliştirmede — tüm token, komponent varyant ve durumlar tek sayfada
          (teknik-mimari.md §9.5).
        </p>
      </header>
      <nav aria-label="Bölümler" className="mb-8">
        <ul className="flex flex-wrap gap-4 text-body">
          {SECTIONS.map((section) => (
            <li key={section.id}>
              <a className="text-natural-accent underline-offset-4 hover:underline" href={`#${section.id}`}>
                {section.title}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <div className="space-y-8">
        {SECTIONS.map((section) => (
          <ShowcaseSection key={section.id} id={section.id} title={section.title}>
            {section.element}
          </ShowcaseSection>
        ))}
      </div>
    </div>
  );
}
