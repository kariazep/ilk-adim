// apps/web/src/routes/dev/showcase/group2-section.tsx
// Grup 2 — Card · PageHeader · Tabs · Separator · Badge · Avatar · FileTrigger
// (teknik-mimari.md §9.3/§9.4).
import { useState } from 'react';
import { ClipboardList, MessageCircle, Camera, Info } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '../../../components/ui/card';
import { PageHeader } from '../../../components/ui/page-header';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '../../../components/ui/tabs';
import { Separator } from '../../../components/ui/separator';
import { Badge, type BadgeTone } from '../../../components/ui/badge';
import { Avatar } from '../../../components/ui/avatar';
import { Button } from '../../../components/ui/button';
import { FileTrigger } from '../../../components/ui/file-trigger';
import { SekmeCubugu, sekmePanelOzellikleri, type SekmeTanimi } from '../../../components/ui/sekme-cubugu';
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

const BADGE_TONES: BadgeTone[] = ['success', 'warning', 'danger', 'info', 'neutral'];

function BadgeExamples() {
  return (
    <ControlGroup title="Badge — TAM 5 tone (genişletilmez)">
      <p className="mb-3 text-caption text-natural-text-secondary">
        Badge YALNIZ durum içindir (yükleniyor/başarılı/uyarı/hata gibi); kategori veya kimlik
        etiketleri (sınıf, rol vb.) semantic tone ALMAZ — bunlar Görev 13&apos;te ayrı bir accent
        pill ile gelecek.
      </p>
      <div className="flex flex-wrap items-center gap-3">
        {BADGE_TONES.map((tone) => (
          <Badge key={tone} tone={tone}>
            {tone}
          </Badge>
        ))}
      </div>
      {/* G113 T3 (D18) — durum ikonu: danger ve warning varsayılanda ikon taşır
          (renk tek başına anlam taşımasın); kapatılabilir ya da özel bir düğümle
          değiştirilebilir. success / info / neutral ikonsuzdur. */}
      <p className="mb-3 mt-5 text-caption text-natural-text-secondary">
        İkon: danger ve warning varsayılanda durum ikonu taşır; ikon kapatılabilir ya da özel bir
        düğümle değiştirilebilir.
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <Badge tone="danger">Gecikmiş</Badge>
        <Badge tone="warning">Bekliyor</Badge>
        <Badge tone="danger" ikon={false}>
          İkonsuz hata
        </Badge>
        <Badge tone="warning" ikon={false}>
          İkonsuz uyarı
        </Badge>
        <Badge tone="info" ikon={<Info className="size-3.5 shrink-0" aria-hidden />}>
          Özel ikon
        </Badge>
      </div>
    </ControlGroup>
  );
}

function CardExamples() {
  return (
    <ControlGroup title="Card">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Arı Sınıfı</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-body text-natural-text-secondary">18 kayıtlı öğrenci · 2 öğretmen</p>
          </CardContent>
          <CardFooter>
            <Button size="sm" variant="secondary" onClick={() => toast.info(ORNEK_BUTON_TOAST)}>
              Detay
            </Button>
          </CardFooter>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Bekleyen Başvurular</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-body text-natural-text-secondary">
              Kura sonucu bekleyen 7 başvuru var.
            </p>
          </CardContent>
        </Card>
      </div>
      {/* G93-B (teknik-mimari.md §9.4 md.13) — CardTitle varsayılanı h2;
          `as="h3"` iç içe kart/bölüm hiyerarşisinde başlık kademesini düşürür. */}
      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <ExampleCard title="CardTitle — varsayılan (h2)">
          <Card>
            <CardHeader>
              <CardTitle>Varsayılan başlık</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-body text-natural-text-secondary">Sayfa H1&apos;inin altındaki ilk kademe.</p>
            </CardContent>
          </Card>
        </ExampleCard>
        <ExampleCard title="CardTitle as=&quot;h3&quot; — iç içe hiyerarşi">
          <Card>
            <CardHeader>
              <CardTitle as="h3">Alt kademe başlık</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-body text-natural-text-secondary">Başka bir h2 bölümünün İÇİNDE kullanılır.</p>
            </CardContent>
          </Card>
        </ExampleCard>
      </div>
    </ControlGroup>
  );
}

function PageHeaderExamples() {
  return (
    <ControlGroup title="PageHeader">
      <div className="flex flex-col gap-4">
        <ExampleCard title="Başlık + açıklama + eylem">
          <PageHeader
            title="Kayıtlar"
            description="Tüm başvurular ve kayıt durumları burada listelenir."
            actions={
              <Button size="sm" onClick={() => toast.info(ORNEK_BUTON_TOAST)}>
                Yeni Kayıt
              </Button>
            }
          />
        </ExampleCard>
        <ExampleCard title="Yalnız başlık">
          <PageHeader title="Ayarlar" />
        </ExampleCard>
      </div>
    </ControlGroup>
  );
}

function TabsExamples() {
  return (
    <ControlGroup title="Tabs">
      <Tabs defaultValue="genel" className="max-w-md">
        <TabsList aria-label="Ayarlar bölümleri">
          <TabsTrigger value="genel">Genel</TabsTrigger>
          <TabsTrigger value="gizlilik">Gizlilik</TabsTrigger>
          <TabsTrigger value="kvkk">KVKK</TabsTrigger>
        </TabsList>
        <TabsContent value="genel">Genel ayarlar — okul adı, dönem, iletişim bilgileri.</TabsContent>
        <TabsContent value="gizlilik">Gizlilik ayarları — veri paylaşım tercihleri.</TabsContent>
        <TabsContent value="kvkk">KVKK onam metni ve geçmiş onaylar.</TabsContent>
      </Tabs>
    </ControlGroup>
  );
}

function SeparatorExamples() {
  return (
    <ControlGroup title="Separator">
      <div className="flex flex-col gap-4">
        <div>
          <p className="text-body text-natural-text">Yatay</p>
          <Separator className="my-3" />
          <p className="text-body text-natural-text">İçerik devam eder</p>
        </div>
        <div className="flex h-12 items-center gap-4">
          <span className="text-body text-natural-text">Sol</span>
          <Separator orientation="vertical" decorative={false} />
          <span className="text-body text-natural-text">Sağ</span>
        </div>
      </div>
    </ControlGroup>
  );
}

// G21 Devir kapanışı B ADIM 2 — `components/ui/sekme-cubugu.tsx` (teacher-
// portal/transport'un ortak jenerik bileşeni) örneği; üç sekme, biri aktif.
type OrnekSekmeId = 'birinci' | 'ikinci' | 'ucuncu';

const ORNEK_SEKMELER: SekmeTanimi<OrnekSekmeId>[] = [
  { id: 'birinci', etiket: 'Yoklama', icon: ClipboardList },
  { id: 'ikinci', etiket: 'Mesajlar', icon: MessageCircle },
  { id: 'ucuncu', etiket: 'Galeri', icon: Camera },
];

// G93-B (spec §1.2 B1, teknik-mimari.md §9.4 md.13) — 8 sekmelik taşma
// demosu: dar (`max-w-sm`) bir sarmalayıcıda çubuk taşar, kenar solması +
// aktif sekmeyi görünür alana kaydırma bu demoyla gözlemlenir; G113 T3'ten beri
// çubuğun iki ucundaki "önceki / sonraki" ok düğmeleri de burada görünür. Ayrı bir
// `panelIdOneki` ("showcase-tasma") — aynı sayfadaki İKİNCİ SekmeCubugu
// örneğiyle (varsayılan öneki 'sekme') tab/panel id'leri ÇAKIŞMASIN diye.
type TasmaSekmeId = 'bir' | 'iki' | 'uc' | 'dort' | 'bes' | 'alti' | 'yedi' | 'sekiz';

const TASMA_SEKMELERI: SekmeTanimi<TasmaSekmeId>[] = [
  { id: 'bir', etiket: 'Bir', icon: ClipboardList },
  { id: 'iki', etiket: 'İki', icon: MessageCircle },
  { id: 'uc', etiket: 'Üç', icon: Camera },
  { id: 'dort', etiket: 'Dört', icon: ClipboardList },
  { id: 'bes', etiket: 'Beş', icon: MessageCircle },
  { id: 'alti', etiket: 'Altı', icon: Camera },
  { id: 'yedi', etiket: 'Yedi', icon: ClipboardList },
  { id: 'sekiz', etiket: 'Sekiz', icon: MessageCircle },
];

const TASMA_ONEKI = 'showcase-tasma';

function SekmeCubuguExamples() {
  const [aktif, setAktif] = useState<OrnekSekmeId>('ikinci');
  const [tasmaAktif, setTasmaAktif] = useState<TasmaSekmeId>('yedi');

  return (
    <ControlGroup title="SekmeCubugu — ortak sekme çubuğu (servis + duyurular + veliler + devamsızlık uyarıları + kayıt formu)">
      <ExampleCard title="Üç sekme, biri aktif (rol=tab/tabpanel, ok tuşlarıyla gezinme)">
        <SekmeCubugu
          sekmeler={ORNEK_SEKMELER}
          aktif={aktif}
          onSecim={setAktif}
          ariaLabel="Örnek sekmeler"
          panelIdOneki="showcase-ornek"
        />
        <div {...sekmePanelOzellikleri('showcase-ornek', aktif)} className="mt-3 text-body text-natural-text-secondary">
          Seçili sekme: {ORNEK_SEKMELER.find((s) => s.id === aktif)?.etiket}
        </div>
      </ExampleCard>
      <ExampleCard title="8 sekme — dar sarmalayıcıda taşma (ok düğmeleri + kenar solması + aktifi görünür kılma)">
        <div className="max-w-sm">
          <SekmeCubugu
            sekmeler={TASMA_SEKMELERI}
            aktif={tasmaAktif}
            onSecim={setTasmaAktif}
            ariaLabel="Taşma örneği"
            panelIdOneki={TASMA_ONEKI}
          />
          <div {...sekmePanelOzellikleri(TASMA_ONEKI, tasmaAktif)} className="mt-3 text-body text-natural-text-secondary">
            Seçili sekme: {TASMA_SEKMELERI.find((s) => s.id === tasmaAktif)?.etiket}
          </div>
        </div>
      </ExampleCard>
    </ControlGroup>
  );
}

function AvatarExamples() {
  return (
    <ControlGroup title="Avatar">
      <div className="flex flex-wrap items-end gap-4">
        <ExampleCard title="sm">
          <Avatar size="sm" alt="Ayşe Yılmaz" fallback="AY" />
        </ExampleCard>
        <ExampleCard title="md (varsayılan)">
          <Avatar alt="Mehmet Kaya" fallback="MK" />
        </ExampleCard>
        <ExampleCard title="lg">
          <Avatar size="lg" alt="Zeynep Demir" fallback="ZD" />
        </ExampleCard>
        <ExampleCard title="src ile (görsel yüklenemezse baş harfe düşer)">
          <Avatar size="lg" src="/eksik-gorsel.jpg" alt="Deniz Şahin" fallback="DŞ" />
        </ExampleCard>
      </div>
    </ControlGroup>
  );
}

function FileTriggerExamples() {
  // showcase feature/Supabase import ETMEZ — burada yalnız seçilen dosyanın
  // adını gösteren yerel bir durum satırı var (Görev 10 düzeltmesi); gerçek
  // yükleme akışı /settings/okul/bilgiler'de (okul/bilgiler.tsx).
  const [dosyaAdi, setDosyaAdi] = useState<string | null>(null);

  return (
    <ControlGroup title="FileTrigger — Button + gizli dosya girdisi">
      <ExampleCard title="Seçim örneği (yükleme yok, yalnız dosya adı gösterilir)">
        <div className="flex items-center gap-3">
          {/* G19 Karar 2 — showcase örneği gerçek LOGO_TYPES'i (PNG/JPG,
              webp çıkarıldı) aynalar; bkz. features/settings/api.ts. */}
          <FileTrigger
            variant="secondary"
            accept="image/png,image/jpeg"
            onFileSelect={(file) => setDosyaAdi(file.name)}
          >
            Logo Yükle
          </FileTrigger>
          <span className="text-caption text-natural-text-secondary">
            {dosyaAdi ? `Seçilen dosya: ${dosyaAdi}` : 'Henüz dosya seçilmedi'}
          </span>
        </div>
      </ExampleCard>
    </ControlGroup>
  );
}

export default function Group2Section() {
  return (
    <div>
      <p className="text-body text-natural-text-secondary">
        Grup 2: Card · PageHeader · Tabs · Separator · Badge · Avatar · FileTrigger
        (teknik-mimari.md §9.3/§9.4).
      </p>
      <div className="mt-6">
        <BadgeExamples />
        <CardExamples />
        <PageHeaderExamples />
        <TabsExamples />
        <SeparatorExamples />
        <SekmeCubuguExamples />
        <AvatarExamples />
        <FileTriggerExamples />
      </div>
    </div>
  );
}
