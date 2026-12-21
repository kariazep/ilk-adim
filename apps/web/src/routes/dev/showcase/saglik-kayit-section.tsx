// apps/web/src/routes/dev/showcase/saglik-kayit-section.tsx
// Aşama 16 Dalga 3 (sağlık & kayıt) Görev 20 — teknik-mimari.md §9.3 notu
// (iletisim-section.tsx İLE AYNI ilke): bu modülün ekran-özel bileşenleri
// (`features/*/components`) `components/ui/` envanterinin DIŞINDA yaşar;
// showcase yine de görsel dillerini tek yerde gösterir (§9.5). Örnekler
// canlı org-context'e bağlı TanStack Query çağırmadığından (showcase'te
// gerçek org yok) kaynak bileşenlerin (saglik-tablosu.tsx/evrak-matrisi.tsx/
// mazeret-karti.tsx/kisiler-bolumu.tsx) className/etiket kalıplarını BİREBİR
// statik olarak tekrar eder — canlı ekranla görsel fark YOK, yalnız veri
// kaynağı statik.
import { useState } from 'react';
import { Check, X } from 'lucide-react';
import { HEALTH_ALLERGIES, HEALTH_ILLNESSES } from '@shared/health';
import { Badge, type BadgeTone } from '../../../components/ui/badge';
import { Button } from '../../../components/ui/button';
import { cn } from '../../../lib/cn';
import { allergyEtiket, illnessEtiket } from '../../../features/health/messages';
import { CONTACTS_METIN, CONTACT_DURUM_TONE } from '../../../features/contacts/messages';
import { ABSENCE_METIN } from '../../../features/absence/messages';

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

// saglik-tablosu.tsx'in alerji/hastalık pill'lerinin BİREBİR statik örneği —
// istisnai semantic-tone kullanımı: bir alerjinin/hastalığın varlığı bir
// KİMLİK etiketi değil gerçek bir SAĞLIK RİSKİ/UYARI durumudur (§9.4 md.7'nin
// "kategori/kimlik asla semantic tone almaz" kuralı salt KATEGORİ
// göstergeleri — mesaj/galeri/etkinlik rozetleri gibi — için bağlayıcıdır).
function SaglikVurguExamples() {
  const ornekAlerjiler = HEALTH_ALLERGIES.slice(0, 3);
  const ornekHastaliklar = HEALTH_ILLNESSES.slice(0, 2);
  return (
    <ControlGroup title="Sağlık vurgu span'ları — SaglikTablosu görsel dili (Dalga 3 Görev 4)">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <ExampleCard title="Alerji — Badge tone=&quot;danger&quot; (rose→semantic-danger çevirisi)">
          <div className="flex flex-wrap gap-1">
            {ornekAlerjiler.map((item) => (
              <Badge key={item.slug} tone="danger">
                {allergyEtiket(item.slug)}
              </Badge>
            ))}
          </div>
        </ExampleCard>
        <ExampleCard title="Kronik hastalık — Badge tone=&quot;warning&quot; (amber→semantic-warning çevirisi)">
          <div className="flex flex-wrap gap-1">
            {ornekHastaliklar.map((item) => (
              <Badge key={item.slug} tone="warning">
                {illnessEtiket(item.slug)}
              </Badge>
            ))}
          </div>
        </ExampleCard>
      </div>
      <ExampleCard title="Rıza yok satırı — health_data rızası olmayan öğrenci (get_org_health_roster)">
        <p className="text-caption text-semantic-warning">Rıza yok</p>
      </ExampleCard>
    </ControlGroup>
  );
}

// evrak-matrisi.tsx:HucreToggle İLE AYNI dairesel toggle — canlı örnek
// (Görev 12/14): tıklanabilir, submitted/boş iki durumu gösterir. Checkbox
// ile dosya BAĞIMSIZ sinyaldir (bu toggle yalnız `durum`un teslim_edildi/
// bekleniyor ikiliğini temsil eder; is_submitted G59'da düşürüldü).
function EvrakMatrisHucresiExample() {
  const [submitted, setSubmitted] = useState(false);
  return (
    <ControlGroup title="Evrak matris hücresi — EvrakMatrisi toggle (Dalga 3 Görev 12/14, canlı örnek)">
      <ExampleCard title="Tek-tık toggle — dolu yeşil (semantic-success) / boş kırmızı (semantic-danger)">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => setSubmitted((v) => !v)}
          aria-pressed={submitted}
          aria-label="Aşı Kartı Fotokopisi teslim edildi olarak işaretle/kaldır"
          title="Aşı Kartı Fotokopisi teslim edildi olarak işaretle/kaldır"
          className={cn(
            'mx-auto flex size-7 items-center justify-center rounded-full p-0',
            // G28 Adım 4 Tur 2 · C5b — kaynağıyla (evrak-matrisi.tsx) birebir
            // aynı kalsın diye ayna güncellendi.
            submitted
              ? 'bg-semantic-success-bg text-semantic-success hover:bg-semantic-success-bg'
              : 'bg-semantic-danger-bg text-semantic-danger hover:bg-semantic-danger-bg',
          )}
        >
          {submitted ? <Check size={14} strokeWidth={2.5} aria-hidden /> : <X size={14} strokeWidth={2.5} aria-hidden />}
        </Button>
        <p className="mt-3 text-caption text-natural-text-muted">
          Tıkla — checkbox ile dosya yükleme WIDGET'ı BAĞIMSIZDIR (İlkadım kuralı: dosya
          yüklemek <code>durum</code>'u otomatik değiştirmez).
        </p>
      </ExampleCard>
    </ControlGroup>
  );
}

// mazeret-karti.tsx:DURUM_TONE İLE AYNI eşleme — pending/approved/rejected
// GERÇEK bir DURUM'dur (kategori-kimlik istisnası değil), Badge semantic
// tone burada KULLANILABİLİR (Görev 16/18).
const MAZERET_DURUM_TONE: Record<'pending' | 'approved' | 'rejected', BadgeTone> = {
  pending: 'warning',
  approved: 'success',
  rejected: 'danger',
};

function MazeretDurumRozetleriExamples() {
  return (
    <ControlGroup title="Mazeret durum rozetleri — MazeretKarti/BekleyenMazeretler (Dalga 3 Görev 16/18)">
      <ExampleCard title="pending / approved / rejected — resolve_absence_notice durum-makinesi">
        <div className="flex flex-wrap gap-2">
          {(['pending', 'approved', 'rejected'] as const).map((durum) => (
            <Badge key={durum} tone={MAZERET_DURUM_TONE[durum]}>
              {ABSENCE_METIN.durum[durum]}
            </Badge>
          ))}
        </div>
      </ExampleCard>
    </ControlGroup>
  );
}

// kisiler-bolumu.tsx:YakinlikRozet İLE AYNI accent-pill — bir kişinin
// yakınlığı bir KATEGORİ/KİMLİK etiketidir, Badge semantic tone ASLA
// almaz (§9.4 md.7). "Teslim Alabilir"/durum rozetleri İSE gerçek bir
// DURUM'dur — aynı satırda İKİSİ birlikte, kategori-kimlik ayrımını
// somut gösterir.
function YakinlikRozet({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex h-6 items-center rounded-lg bg-accent-pink-bg px-2 text-caption font-semibold text-accent-pink">
      {children}
    </span>
  );
}

function KisiKartiSatiriExamples() {
  return (
    <ControlGroup title="Kişi kartı satırı — KisiSatiri (children/kisiler-bolumu.tsx, Dalga 3 Görev 18)">
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-natural-border-subtle p-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-body font-semibold text-natural-text">Ayşe Yılmaz</p>
              <YakinlikRozet>Anneanne</YakinlikRozet>
              <Badge tone="success">{CONTACTS_METIN.teslimAlabilir}</Badge>
            </div>
            <p className="text-caption text-natural-text-muted">0532 000 00 00</p>
          </div>
        </div>
        <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-natural-border-subtle p-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-body font-semibold text-natural-text">Mehmet Demir</p>
              <YakinlikRozet>Dayı</YakinlikRozet>
              <Badge tone={CONTACT_DURUM_TONE.pending}>{CONTACTS_METIN.durum.pending}</Badge>
            </div>
            <p className="text-caption text-natural-text-muted">0533 000 00 00</p>
          </div>
        </div>
      </div>
      <p className="mt-3 text-caption text-natural-text-muted">
        Yakınlık (accent-pink) bir KATEGORİ — "Teslim Alabilir"/durum ise bir DURUM,
        yalnız `approved` satırda "Teslim Alabilir" görünür (bekleyen/reddedilen kayıt
        teslim yetkili SANILMAMALI).
      </p>
    </ControlGroup>
  );
}

export default function SaglikKayitSection() {
  return (
    <div>
      <p className="text-body text-natural-text-secondary">
        Aşama 16 Dalga 3 (sağlık & kayıt, 2026-08-06) — sağlık profili, evrak takibi,
        mazeret bildirimi ve acil-kişi/teslim-yetkisi modüllerinin ekran-özel parçaları
        (teknik-mimari.md §9.3 notu: bu bileşenler <code>components/ui/</code>{' '}
        envanterinin DIŞINDA, <code>features/*</code> altında yaşar). Sağlık
        alerji/hastalık pill'leri İSTİSNAİ olarak semantic tone kullanır (gerçek bir
        risk/uyarı durumu); kişi kartındaki yakınlık rozeti İSE kategori-kimlik
        ilkesine (§9.4 md.7) uyan bir accent-pill'dir — ikisi arasındaki fark aşağıda
        yan yana görünür.
      </p>
      <div className="mt-6">
        <SaglikVurguExamples />
        <EvrakMatrisHucresiExample />
        <MazeretDurumRozetleriExamples />
        <KisiKartiSatiriExamples />
      </div>
    </div>
  );
}
