// apps/web/src/routes/dev/showcase/domain-section.tsx
// Grup 5 — Uygulamaya özel komponentler (teknik-mimari.md §9.4, Görev 13).
// Kategori-kimlik ilkesi: ClassBadge KİMLİK → accent pill, ASLA
// semantic tone almaz; FeeStatusBadge/AttendanceToggle/LotteryTicket DURUM →
// Badge/semantic token tüketir.
import { useState } from 'react';
import { ClassBadge, type ClassColorIndex } from '../../../components/ui/class-badge';
import { Badge } from '../../../components/ui/badge';
import { FeeStatusBadge, type FeeStatus } from '../../../components/ui/fee-status-badge';
import { AttendanceToggle, type AttendanceStatus } from '../../../components/ui/attendance-toggle';
import { MoodPicker, type Mood } from '../../../components/ui/mood-picker';
import { LotteryTicket } from '../../../components/ui/lottery-ticket';
import { ConsentBadge } from '../../../components/ui/consent-badge';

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

const CLASS_COLORS: ClassColorIndex[] = [1, 2, 3, 4, 5, 6];
const CLASS_NAMES = ['Arı Sınıfı', 'Kelebek Sınıfı', 'Papatya Sınıfı', 'Yıldız Sınıfı', 'Deniz Sınıfı', 'Orman Sınıfı'];

function ClassBadgeExamples() {
  return (
    <ControlGroup title="ClassBadge — sınıf KİMLİĞİ (accent pill, 6 renk)">
      <ExampleCard title="colorIndex 1-6 → literal bg-class-N/10 + text-class-N (dinamik string YOK)">
        <div className="flex flex-wrap gap-2">
          {CLASS_COLORS.map((idx, i) => (
            <ClassBadge key={idx} colorIndex={idx} name={CLASS_NAMES[i]} />
          ))}
        </div>
      </ExampleCard>
    </ControlGroup>
  );
}

function BadgeExamples() {
  return (
    <ControlGroup title="Badge — DURUM (semantic), kimlik değil">
      <ExampleCard title="Badge — ClassBadge ile aynı görsel dil (pill), ama DURUM anlamı taşır (§9.4 karşılaştırma notu)">
        <div className="flex flex-wrap gap-2">
          <Badge tone="success">Aktif</Badge>
          <Badge tone="warning">Beklemede</Badge>
          <Badge tone="danger">Pasif</Badge>
          <Badge tone="info">Taslak</Badge>
          <Badge tone="neutral">Arşiv</Badge>
        </div>
      </ExampleCard>
    </ControlGroup>
  );
}

// Görev 9 devri — 'cancelled' EKLENDİ (5. durum, tone neutral/'İptal') —
// @shared/fees FEE_STATUSES ile birebir aynı literal küme.
const FEE_STATUSES: FeeStatus[] = ['paid', 'overdue', 'pending', 'partial', 'cancelled'];

function FeeStatusBadgeExamples() {
  return (
    <ControlGroup title="FeeStatusBadge — aidat DURUMU (Badge'i TÜKETİR, yeni stil İCAT ETMEZ)">
      <ExampleCard title="5 durum">
        <div className="flex flex-wrap gap-2">
          {FEE_STATUSES.map((status) => (
            <FeeStatusBadge key={status} status={status} />
          ))}
        </div>
      </ExampleCard>
    </ControlGroup>
  );
}

function AttendanceToggleExample() {
  const [value, setValue] = useState<AttendanceStatus | undefined>('present');
  return (
    <ControlGroup title="AttendanceToggle — canlı örnek (4'lü segment, ≥44px dokunma hedefi)">
      <ExampleCard title="Geldi / Gelmedi / Geç / İzinli — role=radiogroup">
        <div className="max-w-md">
          <AttendanceToggle aria-label="Örnek öğrenci yoklaması" value={value} onChange={setValue} />
        </div>
        <p className="mt-3 text-caption text-natural-text-muted">Seçili durum: {value ?? '(yok)'}</p>
      </ExampleCard>
    </ControlGroup>
  );
}

function MoodPickerExample() {
  const [mood, setMood] = useState<Mood | undefined>();
  return (
    <ControlGroup title="MoodPicker — canlı örnek (4 emoji-buton)">
      <ExampleCard title="Türkçe aria-label; seçili halka outline-natural-accent">
        <MoodPicker value={mood} onChange={setMood} />
        <p className="mt-3 text-caption text-natural-text-muted">Seçili duygu: {mood ?? '(yok)'}</p>
      </ExampleCard>
    </ControlGroup>
  );
}

function LotteryTicketExamples() {
  return (
    <ControlGroup title="LotteryTicket — kura sonucu (Card + Badge kompozisyonu)">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <LotteryTicket childName="Elif Aydın" outcome="placed" outcomeLabel="Asil" rankLabel="Sıra 4" />
        <LotteryTicket childName="Emre Öztürk" outcome="waitlist" outcomeLabel="Yedek" rankLabel="Sıra 12" />
      </div>
    </ControlGroup>
  );
}

// Görev 8 (§11.1 #36) — ConsentBadge: rıza DURUMU (Badge'i TÜKETİR, FeeStatusBadge
// İLE AYNI kalıp). Üç durum: granted=true → 'Rıza var' (success) ·
// granted=false+revokedAt dolu → 'Geri çekildi' (warning) · granted=false+
// revokedAt null → 'Rıza yok' (danger, hiç verilmemiş).
function ConsentBadgeExamples() {
  return (
    <ControlGroup title="ConsentBadge — KVKK rıza DURUMU (üç hâl)">
      <ExampleCard title="granted / revoked / hiç verilmemiş">
        <div className="flex flex-wrap gap-2">
          <ConsentBadge granted revokedAt={null} />
          <ConsentBadge granted={false} revokedAt="2026-08-01T10:00:00Z" />
          <ConsentBadge granted={false} revokedAt={null} />
        </div>
      </ExampleCard>
    </ControlGroup>
  );
}

export default function DomainSection() {
  return (
    <div>
      <p className="text-body text-natural-text-secondary">
        Grup 5: alan komponentleri — ClassBadge · FeeStatusBadge · AttendanceToggle ·
        MoodPicker · LotteryTicket · ConsentBadge (teknik-mimari.md §9.4). Ürünün
        kimlik/durum ayrımı burada vücut bulur: kimlik (sınıf) accent pill; durum (aidat,
        yoklama, kura, KVKK rızası) semantic token/Badge kullanır.
      </p>
      <div className="mt-6">
        <ClassBadgeExamples />
        <BadgeExamples />
        <FeeStatusBadgeExamples />
        <AttendanceToggleExample />
        <MoodPickerExample />
        <LotteryTicketExamples />
        <ConsentBadgeExamples />
      </div>
    </div>
  );
}
