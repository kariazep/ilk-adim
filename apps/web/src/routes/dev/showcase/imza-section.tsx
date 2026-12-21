// apps/web/src/routes/dev/showcase/imza-section.tsx
// G28 Adım 2 Cephe 2 — üç tasarım yönünün imza bileşenleri: Adım-patikası
// (B "Patika"), Mühür-rozet (A "Mühürlü Defter"), Dolu-blok yoklama
// (C "Avuç", AttendanceToggle zaten bağlı). Ekran bağlaması Adım 4'te — bu
// dosya YALNIZ showcase'te sergiler, hiçbir üretim rotasından import EDİLMEZ.
import { useState } from 'react';
import { AdimPatikasi, type AdimTanimi } from '../../../components/ui/adim-patikasi';
import { MuhurRozet } from '../../../components/ui/muhur-rozet';
import { AttendanceToggle, type AttendanceStatus } from '../../../components/ui/attendance-toggle';
import { type BadgeTone } from '../../../components/ui/badge';
import { YoklamaEylemKarti } from '../../../features/dashboard/components/yoklama-eylem-karti';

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
      <p className="mt-1 text-caption text-natural-text-muted">
        Sayfa başındaki tema düğmesiyle koyu temaya geçip doğrulayın.
      </p>
      <div className="mt-3">{children}</div>
    </div>
  );
}

const HEPSI_BEKLIYOR: AdimTanimi[] = [
  { id: 'kayit', etiket: 'Kayıt', durum: 'bekliyor' },
  { id: 'kura', etiket: 'Kura', durum: 'bekliyor' },
  { id: 'evrak', etiket: 'Evrak', durum: 'bekliyor' },
  { id: 'saglik', etiket: 'Sağlık', durum: 'bekliyor' },
  { id: 'sinif', etiket: 'Sınıf', durum: 'bekliyor' },
];

const KARISIK: AdimTanimi[] = [
  { id: 'kayit', etiket: 'Kayıt', durum: 'tamam' },
  { id: 'kura', etiket: 'Kura', durum: 'tamam' },
  { id: 'evrak', etiket: 'Evrak', durum: 'sirada' },
  { id: 'saglik', etiket: 'Sağlık', durum: 'bekliyor' },
  { id: 'sinif', etiket: 'Sınıf', durum: 'bekliyor' },
];

const HEPSI_TAMAM: AdimTanimi[] = [
  { id: 'kayit', etiket: 'Kayıt', durum: 'tamam' },
  { id: 'kura', etiket: 'Kura', durum: 'tamam' },
  { id: 'evrak', etiket: 'Evrak', durum: 'tamam' },
  { id: 'saglik', etiket: 'Sağlık', durum: 'tamam' },
  { id: 'sinif', etiket: 'Sınıf', durum: 'tamam' },
];

function AdimPatikasiExamples() {
  return (
    <ControlGroup title="Adım-patikası — Kompozisyon yönü B &quot;Patika&quot; imzası">
      <div className="flex flex-col gap-6">
        <ExampleCard title="Hepsi bekliyor — henüz başlanmadı">
          <AdimPatikasi ariaLabel="Ayşe'nin yolculuğu — henüz başlanmadı" adimlar={HEPSI_BEKLIYOR} />
        </ExampleCard>
        <ExampleCard title="Karışık — 2 tamam + 1 sırada + 2 bekliyor">
          <AdimPatikasi ariaLabel="Ayşe'nin yolculuğu — devam ediyor" adimlar={KARISIK} />
        </ExampleCard>
        <ExampleCard title="Hepsi tamam — yolculuk bitti">
          <AdimPatikasi ariaLabel="Ayşe'nin yolculuğu — tamamlandı" adimlar={HEPSI_TAMAM} />
        </ExampleCard>
      </div>
    </ControlGroup>
  );
}

const MUHUR_ORNEKLERI: { tone: BadgeTone; label: string }[] = [
  { tone: 'success', label: 'ÖDENDİ' },
  { tone: 'danger', label: 'GECİKTİ' },
  { tone: 'warning', label: 'BEKLEMEDE' },
  { tone: 'info', label: 'KISMİ' },
  { tone: 'neutral', label: 'İPTAL' },
];

function MuhurRozetExamples() {
  return (
    <ControlGroup title="Mühür-rozet — Kompozisyon yönü A &quot;Mühürlü Defter&quot; imzası">
      <ExampleCard title="5 tone — Badge'in ZORUNLU tone sözleşmesi aynen (metinler showcase demo verisi)">
        <div className="flex flex-wrap items-center gap-4">
          {MUHUR_ORNEKLERI.map(({ tone, label }) => (
            <MuhurRozet key={tone} tone={tone}>
              {label}
            </MuhurRozet>
          ))}
        </div>
      </ExampleCard>
    </ControlGroup>
  );
}

function AttendanceToggleExamples() {
  const [durum1, setDurum1] = useState<AttendanceStatus | undefined>(undefined);
  const [durum2, setDurum2] = useState<AttendanceStatus | undefined>('present');
  const [durum3, setDurum3] = useState<AttendanceStatus | undefined>('absent');
  const [durum4, setDurum4] = useState<AttendanceStatus | undefined>('late');
  const [durum5, setDurum5] = useState<AttendanceStatus | undefined>('excused');
  return (
    <ControlGroup title="Dolu-blok yoklama — Kompozisyon yönü C &quot;Avuç&quot; imzası (AttendanceToggle)">
      <div className="flex flex-col gap-4">
        <ExampleCard title="Hiçbiri seçili değil">
          <AttendanceToggle aria-label="Yoklama örneği: hiçbiri seçili değil" value={durum1} onChange={setDurum1} />
        </ExampleCard>
        <ExampleCard title="Geldi seçili">
          <AttendanceToggle aria-label="Yoklama örneği: Geldi seçili" value={durum2} onChange={setDurum2} />
        </ExampleCard>
        <ExampleCard title="Gelmedi seçili">
          <AttendanceToggle aria-label="Yoklama örneği: Gelmedi seçili" value={durum3} onChange={setDurum3} />
        </ExampleCard>
        <ExampleCard title="Geç geldi seçili">
          <AttendanceToggle aria-label="Yoklama örneği: Geç geldi seçili" value={durum4} onChange={setDurum4} />
        </ExampleCard>
        <ExampleCard title="İzinli seçili">
          <AttendanceToggle aria-label="Yoklama örneği: İzinli seçili" value={durum5} onChange={setDurum5} />
        </ExampleCard>
      </div>
    </ControlGroup>
  );
}

// G28 Adım 4 Tur 3 · C1 — dördüncü blok: yoklama-eylem-karti.tsx'in AYNI
// bileşeni (kopya JSX YASAK) statik props'la sergilenir. dashboard.tsx
// oturum/rol gerektirdiğinden bu kartı gerçek ekranda görmek KULLANICI
// oturumu ister; showcase dev-only'dir (yalnız `import.meta.env.DEV`'de
// route'a bağlanır, prod build'de elenir — K4-C'nin AYNI kanıtı) ve
// dashboard'a hiç girmeyen bir bundle payına sahiptir; Tur 3 onayında
// kullanıcı gerçek pikselleri burada da görür.
function YoklamaEylemKartiExamples() {
  return (
    <ControlGroup title="Yoklama eylem kartı — Kompozisyon yönü C &quot;Avuç&quot;, dashboard öğretmen dalı">
      <div className="flex flex-col gap-6">
        <ExampleCard title="Hiçbiri işaretlenmemiş — 0 / 24">
          <YoklamaEylemKarti isaretlenen={0} toplam={24} />
        </ExampleCard>
        <ExampleCard title="Kısmi işaretli — 18 / 24">
          <YoklamaEylemKarti isaretlenen={18} toplam={24} />
        </ExampleCard>
      </div>
    </ControlGroup>
  );
}

export default function ImzaSection() {
  return (
    <div>
      <p className="text-body text-natural-text-secondary">
        G28 Adım 2 Cephe 2 — üç tasarım yönünün imza bileşenleri (docs/audit/10-tasarim-denetimi.md
        §4). Ekran bağlaması Adım 4'te; burada yalnız sergileniyor.
      </p>
      <div className="mt-6">
        <AdimPatikasiExamples />
        <MuhurRozetExamples />
        <AttendanceToggleExamples />
        <YoklamaEylemKartiExamples />
      </div>
    </div>
  );
}
