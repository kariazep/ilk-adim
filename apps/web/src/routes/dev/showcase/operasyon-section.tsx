// apps/web/src/routes/dev/showcase/operasyon-section.tsx
// Aşama 16 Dalga 4 (operasyon) Görev 16 — teknik-mimari.md §9.3 notu
// (saglik-kayit-section.tsx İLE AYNI ilke): bu modülün ekran-özel bileşenleri
// (`features/*/components`) `components/ui/` envanterinin DIŞINDA yaşar;
// showcase yine de görsel dillerini tek yerde gösterir (§9.5). Örnekler canlı
// org-context'e bağlı TanStack Query çağırmadığından (showcase'te gerçek org
// yok) kaynak bileşenlerin (personel-listesi.tsx/izin-listesi.tsx/
// gider-listesi.tsx) className/etiket kalıplarını BİREBİR statik olarak
// tekrar eder — canlı ekranla görsel fark YOK, yalnız veri kaynağı statik.
import { STAFF_MEMBER_ROLES } from '@shared/staff-members';
import { EXPENSE_CATEGORIES, type ExpenseCategory } from '@shared/finance';
import { Badge, type BadgeTone } from '../../../components/ui/badge';
import { cn } from '../../../lib/cn';
import { EXPENSE_CATEGORY_ACCENT_CLASSES, FINANCE_METIN } from '../../../features/finance/messages';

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

// personel-listesi.tsx:RolRozeti İLE AYNI accent-pill — rol bir KİMLİK'tir
// DURUM değil, Badge (tone) KULLANILMAZ (§9.4 md.7). 6 rol tek accent tonunu
// (natural-accent) paylaşır — etiketin kendisi ayrımı taşır (dosyanın kendi
// yorumu: "6 rol > 5 accent tonu, rol-başına-farklı-ton UYGULANAMAZ").
function RolRozeti({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex h-6 items-center rounded-lg bg-natural-accent/10 px-2 text-caption font-semibold text-natural-accent">
      {children}
    </span>
  );
}

function RolRozetleriExamples() {
  return (
    <ControlGroup title="Rol rozetleri — PersonelListesi RolRozeti (Dalga 4 Görev 2/3)">
      <ExampleCard title="6 rol — tek accent tonu, etiket ayrımı taşır (accent-pill, semantic tone DEĞİL)">
        <div className="flex flex-wrap gap-2">
          {STAFF_MEMBER_ROLES.map((rol) => (
            <RolRozeti key={rol.slug}>{rol.etiket}</RolRozeti>
          ))}
        </div>
      </ExampleCard>
    </ControlGroup>
  );
}

// izin-listesi.tsx:LEAVE_STATUS_TONE İLE AYNI eşleme — pending/approved/
// rejected GERÇEK bir DURUM'dur (kategori-kimlik istisnası değil, mazeret-
// karti.tsx:MAZERET_DURUM_TONE İLE AYNI ilke), Badge semantic tone KULLANILIR.
const LEAVE_DURUM_TONE: Record<'pending' | 'approved' | 'rejected', BadgeTone> = {
  pending: 'warning',
  approved: 'success',
  rejected: 'danger',
};
const LEAVE_DURUM_ETIKET: Record<'pending' | 'approved' | 'rejected', string> = {
  pending: 'Beklemede',
  approved: 'Onaylandı',
  rejected: 'Reddedildi',
};

function IzinDurumRozetleriExamples() {
  return (
    <ControlGroup title="İzin durum rozetleri — IzinListesi (Dalga 4 Görev 4/5)">
      <ExampleCard title="pending / approved / rejected — resolve_staff_leave durum-makinesi">
        <div className="flex flex-wrap gap-2">
          {(['pending', 'approved', 'rejected'] as const).map((durum) => (
            <Badge key={durum} tone={LEAVE_DURUM_TONE[durum]}>
              {LEAVE_DURUM_ETIKET[durum]}
            </Badge>
          ))}
        </div>
      </ExampleCard>
    </ControlGroup>
  );
}

// gider-listesi.tsx:EXPENSE_CATEGORY_ACCENT_CLASSES İLE AYNI accent-pill —
// kategori bir KİMLİK'tir, Badge semantic tone ASLA almaz (§9.4 md.7).
// G99 ile gider grubu 14'e çıktı (EXPENSE_CATEGORIES, @shared/finance); accent
// eşlemesi EXPENSE_CATEGORY_ACCENT_CLASSES'tadır (fark: temizlik-hijyen'in
// kaynak teal'i token setinde yok, accent-pink'e düştü — G10 raporunda belgeli).
function GiderKategoriPilleriExamples() {
  return (
    <ControlGroup title="Gider kategori pill'leri — GiderListesi (Dalga 4 Görev 9/10)">
      <ExampleCard title="Gider grupları — accent-pill, semantic tone DEĞİL">
        <div className="flex flex-wrap gap-2">
          {EXPENSE_CATEGORIES.map((kategori: { slug: ExpenseCategory; etiket: string }) => (
            <span
              key={kategori.slug}
              className={cn(
                'inline-flex h-6 items-center rounded-lg px-2 text-caption font-semibold',
                EXPENSE_CATEGORY_ACCENT_CLASSES[kategori.slug],
              )}
            >
              {kategori.etiket}
            </span>
          ))}
        </div>
        <p className="mt-3 text-caption text-natural-text-muted">{FINANCE_METIN.sayfa.aciklama}</p>
      </ExampleCard>
    </ControlGroup>
  );
}

export default function OperasyonSection() {
  return (
    <div>
      <p className="text-body text-natural-text-secondary">
        Aşama 16 Dalga 4 (operasyon, 2026-08-06) — personel & vardiya, izin yönetimi,
        servis & taşıma ve gider yönetimi modüllerinin ekran-özel parçaları
        (teknik-mimari.md §9.3 notu: bu bileşenler <code>components/ui/</code>{' '}
        envanterinin DIŞINDA, <code>features/*</code> altında yaşar). Rol rozeti
        kategori-kimlik (accent-pill) ilkesini izler; izin durum rozeti gerçek bir
        DURUM olduğundan Badge semantic tone kullanır — ikisi arasındaki fark aşağıda yan
        yana görünür.
      </p>
      <div className="mt-6">
        <RolRozetleriExamples />
        <IzinDurumRozetleriExamples />
        <GiderKategoriPilleriExamples />
      </div>
    </div>
  );
}
