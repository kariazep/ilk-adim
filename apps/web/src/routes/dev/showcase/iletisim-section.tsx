// apps/web/src/routes/dev/showcase/iletisim-section.tsx
// Aşama 16 Dalga 2 (iletişim) Görev 15 — teknik-mimari.md §9.3 notu: bu
// modülün ekran-özel bileşenleri (`features/*/components`) `components/ui/`
// envanterinin DIŞINDA yaşar; showcase yine de görsel dillerini tek yerde
// gösterir (§9.5). `EtkinlikKarti`/`GaleriKarti`'nin kendisi org-context'e
// bağlı TanStack Query çağırdığından (showcase'te gerçek org yok) buradaki tip
// şeridi/galeri rozeti örnekleri o bileşenlerin className/etiket kalıplarını
// BİREBİR statik olarak tekrar eder — canlı ekranla görsel fark YOK, yalnız
// veri kaynağı statik. Y4-9a: mesaj balonu ve öğretmen sekme çubuğu örnekleri
// bileşenleriyle birlikte kalktı.
import type { EventType } from '@shared/meb-calendar';
import { cn } from '../../../lib/cn';
import { EVENT_TYPE_LABELS, EVENT_TYPE_ACCENT_CLASSES } from '../../../features/calendar/messages';
import { MEDIA_METIN } from '../../../features/media/messages';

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

const EVENT_TYPES_ORDERED: EventType[] = [
  'veli_toplantisi',
  'kayit_yenileme',
  'okul_etkinligi',
  'resmi_tatil',
  'diger',
];

// EtkinlikKarti'nin tip accent-pill'i (features/calendar/messages.ts) —
// kategori/kimlik etiketi, Badge semantic tone ASLA almaz (§9.4 md.7).
function EtkinlikTipSeridiExamples() {
  return (
    <ControlGroup title="Etkinlik tip şeridi — EtkinlikKarti accent-pill (Dalga 2 Görev 11)">
      <ExampleCard title="5 tip — kategori/kimlik (Badge semantic tone DEĞİL)">
        <div className="flex flex-wrap gap-2">
          {EVENT_TYPES_ORDERED.map((type) => (
            <span
              key={type}
              className={cn(
                'inline-flex h-6 items-center rounded-lg px-2 text-caption font-semibold',
                EVENT_TYPE_ACCENT_CLASSES[type],
              )}
            >
              {EVENT_TYPE_LABELS[type]}
            </span>
          ))}
        </div>
      </ExampleCard>
    </ControlGroup>
  );
}

// GaleriKarti rozetleri (features/media/messages.ts:MEDIA_METIN.rozetler) —
// video (görsel/video önizlemesi ÜZERİNE biner, yarı-saydam dolu zemin) +
// maskeli/özel (kartın nötr gövdesi üstünde, açık -bg varyantı) — Görev 8/9.
function GaleriRozetiExamples() {
  const { rozetler } = MEDIA_METIN;
  return (
    <ControlGroup title="Galeri rozeti — video/KVKK-maskeli/özel (Dalga 2 Görev 8/9)">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <ExampleCard title="Video — önizleme ÜZERİNE biner (dolu zemin + natural-on-accent)">
          <div className="relative flex h-24 w-full items-center justify-center rounded-xl bg-natural-cream">
            <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-md bg-accent-orange/85 px-2 py-0.5 text-caption font-semibold text-natural-on-accent">
              {rozetler.video}
            </span>
          </div>
        </ExampleCard>
        <ExampleCard title="Özel paylaşım + KVKK Maskeli — kart gövdesi üstü (açık -bg varyantı)">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-md bg-accent-purple-bg px-2 py-0.5 text-caption font-semibold text-accent-purple">
              {rozetler.ozel}
            </span>
            <span className="inline-flex items-center gap-1 rounded-md bg-natural-accent/10 px-2 py-0.5 text-caption font-semibold text-natural-accent">
              {rozetler.kvkkMaskeli}
            </span>
          </div>
        </ExampleCard>
      </div>
    </ControlGroup>
  );
}

export default function IletisimSection() {
  return (
    <div>
      <p className="text-body text-natural-text-secondary">
        Aşama 16 Dalga 2 (iletişim, 2026-08-05) — mesajlaşma, öğretmen portalı, medya
        galerisi ve eğitim takviminin ekran-özel parçaları (teknik-mimari.md §9.3 notu: bu
        bileşenler <code>components/ui/</code> envanterinin DIŞINDA, <code>features/*</code>{' '}
        altında yaşar). Kategori-kimlik ilkesi (§9.4 md.7) yine bağlayıcı: rozetler/tip
        şeridi bir DURUM değil KATEGORİ'dir, Badge semantic tone hiçbirinde KULLANILMAZ.
      </p>
      <div className="mt-6">
        <EtkinlikTipSeridiExamples />
        <GaleriRozetiExamples />
      </div>
    </div>
  );
}
