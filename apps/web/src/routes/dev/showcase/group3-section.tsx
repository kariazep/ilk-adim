// apps/web/src/routes/dev/showcase/group3-section.tsx
// Grup 3 — Veri yardımcıları (teknik-mimari.md §9.3/§10.3).
// REVİZYON 2026-08-21 (G33 P-4, K4): Pagination/DataTable ölü bileşen olarak kaldırıldı.
import { Users, Info, AlertTriangle } from 'lucide-react';
import { Skeleton } from '../../../components/ui/skeleton';
import { EmptyState } from '../../../components/ui/empty-state';
import { UnauthorizedState } from '../../../components/ui/unauthorized-state';
import { Stat, type StatTone } from '../../../components/ui/stat';
import { Button } from '../../../components/ui/button';
import { Badge } from '../../../components/ui/badge';
import { VeriTablosu, VeriKarti } from '../../../components/ui/veri-tablosu';
import { toast } from '../../../components/ui/toast';

const ORNEK_BUTON_TOAST = 'Bu bir örnek buton — showcase demosunda gerçek işlem yapılmaz.';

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

function SkeletonExamples() {
  return (
    <ControlGroup title="Skeleton — liste satırı iskeleti">
      <ExampleCard title="Yükleniyor durumu (spinner değil, içerik iskeleti)">
        <div className="flex flex-col gap-3">
          {[0, 1, 2].map((row) => (
            <div key={row} className="flex items-center gap-3">
              <Skeleton className="size-11 rounded-full" />
              <div className="flex flex-1 flex-col gap-2">
                <Skeleton className="h-4 w-1/3" />
                <Skeleton className="h-3 w-1/2" />
              </div>
            </div>
          ))}
        </div>
      </ExampleCard>
    </ControlGroup>
  );
}

function EmptyStateExamples() {
  return (
    <ControlGroup title="EmptyState">
      <ExampleCard title={'§10.3 örneği: "Henüz öğrenci kaydı yok" + "Öğrenci Ekle"'}>
        <EmptyState
          icon={<Users size={32} aria-hidden />}
          title="Henüz öğrenci kaydı yok"
          description="Yeni bir kayıt oluşturarak başlayın."
          action={
            <Button size="sm" onClick={() => toast.info(ORNEK_BUTON_TOAST)}>
              Öğrenci Ekle
            </Button>
          }
        />
      </ExampleCard>
      {/* G113 T3 — `tone`: ikon sarmalayıcısının rengi (varsayılan soluk; 'info'
          bilgi, 'warning' dikkat gerektiren boş durum). Renk tek başına anlam
          taşımaz — başlık ve açıklama metni anlamı zaten verir. */}
      <div className="my-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <ExampleCard title='tone="info" — bilgi amaçlı boş durum'>
          <EmptyState
            tone="info"
            icon={<Info size={32} aria-hidden />}
            title="Henüz bildirim yok"
            description="Yeni bir gelişme olduğunda burada görünür."
          />
        </ExampleCard>
        <ExampleCard title='tone="warning" — dikkat gerektiren boş durum'>
          <EmptyState
            tone="warning"
            icon={<AlertTriangle size={32} aria-hidden />}
            title="Öğrenci bir sınıfa atanmamış"
            description="Devam etmek için önce bir sınıf seçin."
          />
        </ExampleCard>
      </div>
      {/* Y5-5b (2026-12-08) — "yetkisiz" çeşidi kalktı; bileşenin tek çeşidi "kilitli". */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {/* Y4-11a — başlık ve açıklama verilmez: ortak metinden gelir. */}
        <ExampleCard title='UnauthorizedState tur="kilitli" — disk şifrelemesi kapalı (kalkanlı kilit, uyarı tonu)'>
          <UnauthorizedState tur="kilitli" />
        </ExampleCard>
      </div>
    </ControlGroup>
  );
}

const STAT_TONES: { tone: StatTone; label: string; value: string; hint?: string }[] = [
  { tone: 'default', label: 'Toplam Öğrenci', value: '128', hint: 'Bu dönem' },
  { tone: 'success', label: 'Tahsil Edilen', value: '₺84.200' },
  { tone: 'warning', label: 'Bekleyen Ödeme', value: '₺6.400' },
  { tone: 'danger', label: 'Gecikmiş Ödeme', value: '₺1.150' },
];

function StatExamples() {
  return (
    <ControlGroup title="Stat — dashboard kartı (4 tone)">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {STAT_TONES.map(({ tone, label, value, hint }) => (
          <Stat key={tone} label={label} value={value} hint={hint} tone={tone} />
        ))}
      </div>
      {/* G28 Adım 2 Cephe 1 — action yuvası demosu; mevcut 4-tone örneklerin
          YANINA eklendi, onlar değişmedi. Aksiyon ham <button> DEĞİL, ui/
          button.tsx'in ghost varyantı (§9.4 md.3). D-1 (2026-09-15) — ikinci
          örnek EKLENDİ: uzun etiket ("Yanıt Bekleyen Destek", ürün sahibi
          panelindeki gerçek kullanım örnek alındı; panel Y3-1'de söküldü) +
          uzun aksiyon metni,
          action yuvasının kart altbilgisine taşınmasıyla etiketin artık HER
          ZAMAN tek satır kaldığını gösterir. */}
      <p className="mt-4 text-caption text-natural-text-muted">action yuvası (isteğe bağlı) — G28 Adım 2</p>
      <div className="mt-2 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat
          label="Bekleyen Başvuru"
          value="24"
          hint="Bu hafta"
          action={
            <Button variant="ghost" size="sm" onClick={() => toast.info(ORNEK_BUTON_TOAST)}>
              Detay
            </Button>
          }
        />
        <Stat
          label="Yanıt Bekleyen Destek"
          value="7"
          tone="warning"
          action={
            <Button variant="ghost" size="sm" onClick={() => toast.info(ORNEK_BUTON_TOAST)}>
              Destek taleplerini gör
            </Button>
          }
        />
      </div>
    </ControlGroup>
  );
}

// G28 Adım 5 Kart B · B3 (madde 2) — tek bileşenin (DataTable'ın render
// ettiği ALAN) dört durumu YAN YANA: yükleniyor · boş · hata · kilitli
// (UnauthorizedState mevcut bileşen; Y5-5b'de "yetkisiz" çeşidi kalktı, dördüncü durum "kilitli"dir).
function DortDurumVitrini() {
  return (
    <ControlGroup title="Dört durum — yan yana (§10.3 sözleşmesi)">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-4">
        <ExampleCard title="Yükleniyor">
          <div className="flex flex-col gap-2">
            {[0, 1, 2].map((r) => (
              <Skeleton key={r} className="h-8 w-full" />
            ))}
          </div>
        </ExampleCard>
        <ExampleCard title="Boş">
          <EmptyState
            icon={<Users size={28} aria-hidden />}
            title="Henüz öğrenci kaydı yok"
            description="Yeni bir kayıt oluşturarak başlayın."
          />
        </ExampleCard>
        <ExampleCard title="Hata">
          <EmptyState
            title="Öğrenciler yüklenemedi"
            description="Bağlantıda bir sorun oldu."
            action={
              <Button size="sm" onClick={() => toast.info(ORNEK_BUTON_TOAST)}>
                Tekrar dene
              </Button>
            }
          />
        </ExampleCard>
        <ExampleCard title="Kilitli (yalnız sağlık ekranları)">
          <UnauthorizedState tur="kilitli" />
        </ExampleCard>
      </div>
    </ControlGroup>
  );
}

// G93-C Görev A2 — VeriTablosu/VeriKarti örneği (teknik-mimari.md §9.3, Grup
// 3 — veri). 3 örnek satır, en az bir sağa-hizalı kolon (Tutar) + VeriKarti
// kartı (baslik + Badge rozet + 2 alan + Button işlem). `esik="lg"`
// verilmesi bu örneğin 1023.98px altına inildiğinde kart görünümüne
// geçeceğini gösterir — showcase'in KENDİSİ genişlik simüle ETMEZ, gerçek
// tarayıcı penceresi daraltılınca (ya da matchMedia mock'landığında, bkz.
// tests/ui/veri-tablosu-kart.test.tsx) tabloyla YER DEĞİŞTİRİR.
const VERI_TABLOSU_ORNEK_SATIRLAR = [
  { id: 'p1', ad: 'Tam Gün', tutar: '₺5.000', donem: 'Aylık', durum: 'aktif' as const },
  { id: 'p2', ad: 'Yarım Gün', tutar: '₺3.000', donem: 'Aylık', durum: 'aktif' as const },
  { id: 'p3', ad: 'Yaz Dönemi', tutar: '₺1.200', donem: 'Tek Seferlik', durum: 'pasif' as const },
];

function VeriTablosuExamples() {
  return (
    <ControlGroup title="VeriTablosu / VeriKarti — tablo ↔ kart listesi">
      <ExampleCard title="esik=&quot;lg&quot; — 1023.98px altında kart listesine döner (role=list/listitem)">
        <VeriTablosu
          etiket="Aidat Planları (örnek)"
          esik="lg"
          kolonlar={['Ad', { anahtar: 'tutar', icerik: 'Tutar', hizala: 'sag' }, 'Dönem', 'Durum']}
          kartlar={VERI_TABLOSU_ORNEK_SATIRLAR.map((satir) => (
            <VeriKarti
              key={satir.id}
              baslik={satir.ad}
              rozet={<Badge tone={satir.durum === 'aktif' ? 'success' : 'neutral'}>{satir.durum === 'aktif' ? 'Aktif' : 'Pasif'}</Badge>}
              alanlar={[
                { etiket: 'Tutar', deger: <span className="tabular-nums">{satir.tutar}</span> },
                { etiket: 'Dönem', deger: satir.donem },
              ]}
              islemler={
                <Button variant="ghost" size="md" onClick={() => toast.info(ORNEK_BUTON_TOAST)}>
                  Düzenle
                </Button>
              }
            />
          ))}
        >
          {VERI_TABLOSU_ORNEK_SATIRLAR.map((satir) => (
            <tr key={satir.id} className="border-b border-natural-border-subtle last:border-b-0">
              <td className="px-4 py-3 text-body text-natural-text">{satir.ad}</td>
              <td className="px-4 py-3 text-right text-body text-natural-text tabular-nums">{satir.tutar}</td>
              <td className="px-4 py-3 text-body text-natural-text">{satir.donem}</td>
              <td className="px-4 py-3">
                <Badge tone={satir.durum === 'aktif' ? 'success' : 'neutral'}>{satir.durum === 'aktif' ? 'Aktif' : 'Pasif'}</Badge>
              </td>
            </tr>
          ))}
        </VeriTablosu>
      </ExampleCard>
    </ControlGroup>
  );
}

export default function Group3Section() {
  return (
    <div>
      <p className="text-body text-natural-text-secondary">
        Grup 3: Veri yardımcıları — Skeleton · EmptyState · Stat · VeriTablosu
        (teknik-mimari.md §9.3/§10.3).
      </p>
      <div className="mt-6">
        <SkeletonExamples />
        <EmptyStateExamples />
        <StatExamples />
        <VeriTablosuExamples />
        <DortDurumVitrini />
      </div>
    </div>
  );
}
