// apps/web/src/routes/dev/showcase/g113-duzen-section.tsx
// G113 Dalga 1 · Koşu 1c (T5) — ortak düzen bileşenleri sergisi. Durum tablosunun HER
// satırı ayrı, açıklamalı bir örnektir: KpiSeridi / KpiHucre · AracCubugu · IconButton ·
// SatirMenusu · SayfaSekmeleri · PageHeader (baglam + sekmeler) · FormBolumu ·
// KaydetCubugu · ErrorState · ParaGirisi / SayiGirisi.
// Bu dosya TAMAMEN STATİKTİR (hiçbir sorgu ya da hook'a bağlı veri yok):
// tests/ui/showcase.test.tsx tüm bölümleri sağlayıcısız birlikte render eder. Sekme
// bağlantıları yalnız GÖSTERİMDİR — rota ağacında /dev/showcase altı yoktur, bu yüzden
// tıklama engellenir ve sergiden çıkılmaz.
import { useState, type MouseEvent, type ReactNode } from 'react';
import { Archive, Pencil, Trash2, X } from 'lucide-react';
import { AracCubugu } from '../../../components/ui/arac-cubugu';
import { Badge } from '../../../components/ui/badge';
import { Button } from '../../../components/ui/button';
import { ClassBadge } from '../../../components/ui/class-badge';
import { ErrorState } from '../../../components/ui/error-state';
import { FormBolumu } from '../../../components/ui/form-bolumu';
import { IconButton } from '../../../components/ui/icon-button';
import { Input } from '../../../components/ui/input';
import { KaydetCubugu } from '../../../components/ui/kaydet-cubugu';
import { KpiHucre, KpiSeridi } from '../../../components/ui/kpi-seridi';
import { Label } from '../../../components/ui/label';
import { PageHeader } from '../../../components/ui/page-header';
import { ParaGirisi, SayiGirisi } from '../../../components/ui/para-girisi';
import { SatirMenusu } from '../../../components/ui/satir-menusu';
import { SayfaSekmeleri, type SayfaSekmesi } from '../../../components/ui/sayfa-sekmeleri';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../../components/ui/select';
import { toast } from '../../../components/ui/toast';

function ExampleCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-natural-border-subtle bg-natural-surface-raised p-4">
      <p className="text-caption font-semibold text-natural-text-muted">{title}</p>
      {children}
    </div>
  );
}

function ControlGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mb-8">
      <h3 className="text-body font-semibold text-natural-text">{title}</h3>
      <div className="mt-3 flex flex-col gap-4">{children}</div>
    </div>
  );
}

// Sekme bağlantılarını yalnız gösterim yapar: yakalama aşamasında tıklamayı engeller,
// böylece NavLink gezinmez ve dev sergisi başka bir rotaya düşmez.
function BaglantiyiEngelle({ children }: { children: ReactNode }) {
  function tiklamayiEngelle(olay: MouseEvent<HTMLDivElement>) {
    if (olay.target instanceof Element && olay.target.closest('a')) olay.preventDefault();
  }
  return <div onClickCapture={tiklamayiEngelle}>{children}</div>;
}

// ---------------------------------------------------------------------------
// KpiSeridi + KpiHucre
// ---------------------------------------------------------------------------
function KpiOrnekleri() {
  return (
    <ControlGroup title="KpiSeridi ve KpiHucre — tek kartta ayraçlı ölçüm hücreleri">
      <ExampleCard title="hazır · dört sütun (varsayılan): düz değer, ilerleme çubuklu, delta'lı ve uzun tutar">
        <KpiSeridi>
          <KpiHucre etiket="Kayıtlı öğrenci" deger={128} altBilgi="6 sınıfta" />
          <KpiHucre
            etiket="Kontenjan doluluğu"
            deger="%82"
            ilerleme={{ oran: 82, etiket: 'Kontenjan doluluk oranı' }}
          />
          <KpiHucre etiket="Bu hafta yeni kayıt" deger={9} delta={<Badge tone="success">+3</Badge>} />
          <KpiHucre etiket="Toplam gelir" deger="₺3.147.500,00" altBilgi="10 karakter ve üstü değer text-title kalır" />
        </KpiSeridi>
      </ExampleCard>
      <ExampleCard title="ton: success · warning · danger (üç sütun)">
        <KpiSeridi sutun={3}>
          <KpiHucre etiket="Tahsil edilen" deger="₺84.200" tone="success" />
          <KpiHucre etiket="Bekleyen" deger="₺12.750" tone="warning" />
          <KpiHucre etiket="Geciken" deger="₺4.300" tone="danger" />
        </KpiSeridi>
      </ExampleCard>
      <ExampleCard title="durum: hazır · yükleniyor · hata (üç sütun)">
        <KpiSeridi sutun={3}>
          <KpiHucre etiket="Hazır" deger={42} />
          <KpiHucre etiket="Yükleniyor" deger={0} durum="yukleniyor" />
          <KpiHucre etiket="Hata" deger={0} durum="hata" />
        </KpiSeridi>
      </ExampleCard>
      <ExampleCard title="durum: hata, özel hata metniyle (iki sütun)">
        <KpiSeridi sutun={2}>
          <KpiHucre etiket="Aidat" deger={0} durum="hata" hataMetni="Aidat verisi alınamadı" />
          <KpiHucre etiket="Yoklama" deger="%94" tone="success" />
        </KpiSeridi>
      </ExampleCard>
    </ControlGroup>
  );
}

// ---------------------------------------------------------------------------
// AracCubugu
// ---------------------------------------------------------------------------
const ARAC_CIPLERI = [
  { id: 'bu-ay', etiket: 'Bu ay' },
  { id: 'gecikmis', etiket: 'Gecikmiş' },
  { id: 'yeni-kayit', etiket: 'Yeni kayıt' },
];

function EtkilesimliAracCubugu() {
  const [arama, setArama] = useState('');
  const [sinif, setSinif] = useState('hepsi');
  const [seciliCipler, setSeciliCipler] = useState<string[]>(['bu-ay']);

  function cipDegistir(kimlik: string) {
    setSeciliCipler((onceki) =>
      onceki.includes(kimlik) ? onceki.filter((x) => x !== kimlik) : [...onceki, kimlik],
    );
  }

  return (
    <AracCubugu
      arama={{ deger: arama, onChange: setArama, etiket: 'Öğrenci ara', placeholder: 'Öğrenci ara' }}
      suzgecler={
        <Select value={sinif} onValueChange={setSinif}>
          <SelectTrigger aria-label="Sınıf süzgeci" className="sm:w-48">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="hepsi">Tüm sınıflar</SelectItem>
            <SelectItem value="ari">Arı Sınıfı</SelectItem>
            <SelectItem value="kelebek">Kelebek Sınıfı</SelectItem>
          </SelectContent>
        </Select>
      }
      cipler={ARAC_CIPLERI.map((cip) => ({
        ...cip,
        secili: seciliCipler.includes(cip.id),
        onToggle: () => cipDegistir(cip.id),
      }))}
      sayac="81 kayıt · 12 gösteriliyor"
    />
  );
}

function AracCubuguOrnekleri() {
  const [arama, setArama] = useState('');
  return (
    <ControlGroup title="AracCubugu — arama, süzgeçler, çipler ve sayaç">
      <ExampleCard title="arama + süzgeç + üç çip (biri seçili) + sayaç: çipler aria-pressed ile açılıp kapanır">
        <EtkilesimliAracCubugu />
        <p className="text-caption text-natural-text-secondary">
          Görünüm, tarayıcı penceresinin genişliğine bağlıdır (zorlayıcı özellik yoktur): 768 px ve üstünde
          süzgeç satırın içindedir, bunun altında "Süzgeçler" düğmesi süzgeçleri bir panelde açar. Çipler ve sayaç
          her iki görünümde satırda kalır.
        </p>
      </ExampleCard>
      <ExampleCard title="yalnız arama ve sayaç (süzgeç ile çip verilmemiş)">
        <AracCubugu
          arama={{ deger: arama, onChange: setArama, etiket: 'Personel ara', placeholder: 'Personel ara' }}
          sayac="14 kayıt"
        />
      </ExampleCard>
    </ControlGroup>
  );
}

// ---------------------------------------------------------------------------
// IconButton + SatirMenusu
// ---------------------------------------------------------------------------
function IconButtonOrnekleri() {
  return (
    <ControlGroup title="IconButton — adı zorunlu ikon düğmesi (ipucu klavye odağında da açılır)">
      <ExampleCard title="ghost (varsayılan) · secondary · size md · özel ipucu">
        <div className="flex flex-wrap items-center gap-3">
          <IconButton aria-label="Kapat">
            <X className="size-4" aria-hidden />
          </IconButton>
          <IconButton aria-label="Düzenle" variant="secondary">
            <Pencil className="size-4" aria-hidden />
          </IconButton>
          <IconButton aria-label="Sil" variant="secondary" size="md">
            <Trash2 className="size-4" aria-hidden />
          </IconButton>
          <IconButton aria-label="Arşivle" ipucu="Kaydı arşive taşır; geri alınabilir">
            <Archive className="size-4" aria-hidden />
          </IconButton>
        </div>
      </ExampleCard>
    </ControlGroup>
  );
}

function SatirMenusuOrnekleri() {
  return (
    <ControlGroup title="SatirMenusu — satır eylemleri">
      <ExampleCard title="yıkıcı öğe (ayraçlı) ve devre dışı öğe: menü kapalı gelir, düğmeye tıklayınca açılır">
        <div className="flex items-center justify-between gap-3 rounded-lg border border-natural-border-subtle p-3">
          <div className="flex min-w-0 flex-col">
            <p className="text-body font-semibold text-natural-text">Ayşe Yılmaz</p>
            <p className="text-caption text-natural-text-secondary">Arı Sınıfı</p>
          </div>
          <SatirMenusu
            ad="Ayşe Yılmaz"
            ogeler={[
              {
                id: 'duzenle',
                etiket: 'Düzenle',
                ikon: <Pencil className="size-4" />,
                onSelect: () => toast.info('Düzenle seçildi'),
              },
              {
                id: 'arsivle',
                etiket: 'Arşivle (devre dışı)',
                ikon: <Archive className="size-4" />,
                disabled: true,
                onSelect: () => undefined,
              },
              {
                id: 'sil',
                etiket: 'Kaydı sil',
                ikon: <Trash2 className="size-4" />,
                yikici: true,
                onSelect: () => toast.error('Kaydı sil seçildi'),
              },
            ]}
          />
        </div>
      </ExampleCard>
      <ExampleCard title="yalnız normal öğeler (ayraç çıkmaz), başa hizalı menü">
        <div className="flex items-center justify-between gap-3 rounded-lg border border-natural-border-subtle p-3">
          <p className="text-body font-semibold text-natural-text">Kelebek Sınıfı</p>
          <SatirMenusu
            ad="Kelebek Sınıfı"
            align="start"
            ogeler={[
              { id: 'ac', etiket: 'Sınıfı aç', onSelect: () => toast.info('Sınıfı aç seçildi') },
              { id: 'kopyala', etiket: 'Bağlantıyı kopyala', onSelect: () => toast.info('Bağlantı kopyalandı') },
            ]}
          />
        </div>
      </ExampleCard>
    </ControlGroup>
  );
}

// ---------------------------------------------------------------------------
// SayfaSekmeleri + PageHeader yuvaları
// ---------------------------------------------------------------------------
const YOKLAMA_SEKMELERI: SayfaSekmesi[] = [
  { id: 'bugun', etiket: 'Bugün', to: '/dev/showcase', end: true },
  { id: 'gecmis', etiket: 'Geçmiş', to: '/dev/showcase/gecmis' },
  { id: 'uyarilar', etiket: 'Devamsızlık uyarıları', to: '/dev/showcase/uyarilar' },
];

const TASMA_SEKMELERI: SayfaSekmesi[] = [
  { id: 'genel', etiket: 'Genel bakış', to: '/dev/showcase', end: true },
  ...['Öğrenciler', 'Sınıflar', 'Yoklama', 'Aidatlar', 'Duyurular', 'Raporlar', 'Ayarlar'].map((etiket, sira) => ({
    id: `sekme-${sira + 1}`,
    etiket,
    to: `/dev/showcase/sekme-${sira + 1}`,
  })),
];

function SayfaSekmeleriOrnekleri() {
  return (
    <ControlGroup title="SayfaSekmeleri — gerçek rotalara giden sekme şeridi">
      <BaglantiyiEngelle>
        <div className="flex flex-col gap-4">
          <ExampleCard title="aktif (alt çizgi + aria-current) ve pasif sekmeler; şeridin altında yalnız ekran okuyucuya görünen aktif başlık var">
            <SayfaSekmeleri sekmeler={YOKLAMA_SEKMELERI} ariaLabel="Yoklama bölümleri (örnek)" />
          </ExampleCard>
          <ExampleCard title="tek sekme: bileşen hiçbir şey çizmez (aşağıdaki çerçeve bilerek boş)">
            <div className="min-h-8 rounded-lg border border-dashed border-natural-border-strong">
              <SayfaSekmeleri sekmeler={[YOKLAMA_SEKMELERI[0]!]} ariaLabel="Tek sekmeli grup (örnek)" />
            </div>
            <p className="text-caption text-natural-text-secondary">
              Bir sekmeden oluşan şerit gezinti sayılmaz; kabuk yine de aynı çağrıyı yapabilir.
            </p>
          </ExampleCard>
          <ExampleCard title="taşma: sekiz sekme dar bir kapta, yatay kaydırma (aktif sekme görünür kalır)">
            <div className="max-w-xs">
              <SayfaSekmeleri sekmeler={TASMA_SEKMELERI} ariaLabel="Taşan sekmeler (örnek)" />
            </div>
          </ExampleCard>
        </div>
      </BaglantiyiEngelle>
    </ControlGroup>
  );
}

function PageHeaderYuvaOrnekleri() {
  return (
    <ControlGroup title="PageHeader — baglam ve sekmeler yuvaları">
      <ExampleCard title="baglam (başlıkla aynı satırda kimlik etiketi) + eylem + sekmeler (başlığın altında, tam genişlik)">
        <BaglantiyiEngelle>
          <PageHeader
            title="Yoklama"
            description="Günlük yoklama ve geçmiş kayıtlar."
            baglam={<ClassBadge colorIndex={1} name="Arı Sınıfı" />}
            actions={<Button size="sm">Yoklama Al</Button>}
            sekmeler={<SayfaSekmeleri sekmeler={YOKLAMA_SEKMELERI} ariaLabel="Yoklama bölümleri (başlık örneği)" />}
          />
        </BaglantiyiEngelle>
      </ExampleCard>
      <ExampleCard title="yuvasız: yalnız başlık ve açıklama (eski görünümle aynı)">
        <PageHeader title="Aidatlar" description="Bu dönemin aidat kayıtları." />
      </ExampleCard>
    </ControlGroup>
  );
}

// ---------------------------------------------------------------------------
// FormBolumu + KaydetCubugu
// ---------------------------------------------------------------------------
function FormBolumuOrnekleri() {
  return (
    <ControlGroup title="FormBolumu — adlandırılmış form bölümü">
      <ExampleCard title="tek sütun">
        <FormBolumu baslik="Veli bilgileri" aciklama="Velinin ad ve iletişim bilgilerini girin.">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="g113-veli-ad">Ad soyad</Label>
            <Input id="g113-veli-ad" placeholder="ör. Mehmet Yılmaz" />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="g113-veli-telefon">Telefon</Label>
            <Input id="g113-veli-telefon" placeholder="ör. 0532 000 00 00" />
          </div>
        </FormBolumu>
      </ExampleCard>
      <ExampleCard title="iki sütun (768 px ve üstünde yan yana, altında tek sütun)">
        <FormBolumu baslik="Adres" aciklama="Posta ve fatura adresi." ikiSutun>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="g113-adres-il">İl</Label>
            <Input id="g113-adres-il" placeholder="ör. Ankara" />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="g113-adres-ilce">İlçe</Label>
            <Input id="g113-adres-ilce" placeholder="ör. Çankaya" />
          </div>
        </FormBolumu>
      </ExampleCard>
    </ControlGroup>
  );
}

function KaydetCubuguOrnekleri() {
  return (
    <ControlGroup title="KaydetCubugu — form altı eylem çubuğu">
      <ExampleCard title="kirli: kaydedilmemiş değişiklik notu + Vazgeç + Kaydet">
        <KaydetCubugu kirli onVazgec={() => toast.info('Vazgeç seçildi')} />
      </ExampleCard>
      <ExampleCard title="temiz: yalnız Kaydet (Vazgeç verilmemiş)">
        <KaydetCubugu />
      </ExampleCard>
      <ExampleCard title="loading: Kaydet meşgul ve devre dışı">
        <KaydetCubugu loading onVazgec={() => toast.info('Vazgeç seçildi')} />
      </ExampleCard>
      <ExampleCard title="yapışık: uzun içerik kayarken çubuk kaydırma kabının altında sabit kalır">
        <div className="max-h-48 overflow-y-auto rounded-lg border border-natural-border-subtle bg-natural-surface-raised">
          <div className="flex flex-col gap-3 p-4">
            {Array.from({ length: 8 }, (_, sira) => (
              <p key={sira} className="text-body text-natural-text-secondary">
                Form satırı {sira + 1} — içerik kayarken alttaki çubuk görünür kalır.
              </p>
            ))}
          </div>
          <KaydetCubugu yapisik kirli className="px-4" onVazgec={() => toast.info('Vazgeç seçildi')} />
        </div>
      </ExampleCard>
    </ControlGroup>
  );
}

// ---------------------------------------------------------------------------
// ErrorState
// ---------------------------------------------------------------------------
function ErrorStateOrnekleri() {
  return (
    <ControlGroup title="ErrorState — ortak hata bloğu (role alert)">
      <div className="grid gap-4 md:grid-cols-2">
        <ExampleCard title="varsayılan: yeniden deneme düğmeli">
          <ErrorState onTekrarDene={() => toast.info('Yeniden deneme istendi')} />
        </ExampleCard>
        <ExampleCard title="destek kodlu">
          <ErrorState destekKodu="AB12" onTekrarDene={() => toast.info('Yeniden deneme istendi')} />
        </ExampleCard>
        <ExampleCard title="yeniden deneme düğmesiz">
          <ErrorState />
        </ExampleCard>
        <ExampleCard title="küçük: tek satır, açıklama çizilmez">
          <ErrorState kucuk baslik="Bildirimler yüklenemedi." onTekrarDene={() => toast.info('Yeniden deneme istendi')} />
        </ExampleCard>
      </div>
    </ControlGroup>
  );
}

// ---------------------------------------------------------------------------
// ParaGirisi + SayiGirisi
// ---------------------------------------------------------------------------
function ParaGirisiOrnekleri() {
  return (
    <ControlGroup title="ParaGirisi ve SayiGirisi — Türkçe ondalık yazımlı alanlar">
      <div className="grid gap-4 md:grid-cols-2">
        <ExampleCard title="boş: örnek yer tutucu ve ₺ eki">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="g113-para-bos">Aylık aidat</Label>
            <ParaGirisi id="g113-para-bos" />
          </div>
        </ExampleCard>
        <ExampleCard title="dolu">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="g113-para-dolu">Toplam tutar</Label>
            <ParaGirisi id="g113-para-dolu" defaultValue="3.147.500,00" />
          </div>
        </ExampleCard>
        <ExampleCard title="hata: aria-invalid ve açıklayan metin">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="g113-para-hata">Peşinat</Label>
            <ParaGirisi id="g113-para-hata" error defaultValue="12,5,3" aria-describedby="g113-para-hata-mesaji" />
            <p id="g113-para-hata-mesaji" className="text-caption text-semantic-danger">
              Geçerli bir tutar yazın (ör. 1.250,50).
            </p>
          </div>
        </ExampleCard>
        <ExampleCard title="devre dışı">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="g113-para-pasif">Kesinti</Label>
            <ParaGirisi id="g113-para-pasif" disabled defaultValue="1.250,50" />
          </div>
        </ExampleCard>
        <ExampleCard title="SayiGirisi: birimsiz boş · birimli dolu">
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="g113-sayi-bos">Kontenjan</Label>
              <SayiGirisi id="g113-sayi-bos" />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="g113-sayi-birimli">Çocuğun kilosu</Label>
              <SayiGirisi id="g113-sayi-birimli" birim="kg" defaultValue="14,5" />
            </div>
          </div>
        </ExampleCard>
        <ExampleCard title="SayiGirisi: hata ve devre dışı">
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="g113-sayi-hata">Boy</Label>
              <SayiGirisi id="g113-sayi-hata" birim="cm" error defaultValue="9x" />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="g113-sayi-pasif">Yaş</Label>
              <SayiGirisi id="g113-sayi-pasif" disabled defaultValue="5" />
            </div>
          </div>
        </ExampleCard>
      </div>
    </ControlGroup>
  );
}

export default function G113DuzenSection() {
  return (
    <div>
      <p className="text-body text-natural-text-secondary">
        Ortak düzen bileşenleri (G113 dalga 1) — KPI şeridi, araç çubuğu, ikon düğmesi, satır menüsü, sayfa
        sekmeleri, form bölümü, kaydet çubuğu, hata bloğu ve para / sayı alanları. Her örnek durum tablosunun bir
        satırıdır.
      </p>
      <div className="mt-6">
        <KpiOrnekleri />
        <AracCubuguOrnekleri />
        <IconButtonOrnekleri />
        <SatirMenusuOrnekleri />
        <SayfaSekmeleriOrnekleri />
        <PageHeaderYuvaOrnekleri />
        <FormBolumuOrnekleri />
        <KaydetCubuguOrnekleri />
        <ErrorStateOrnekleri />
        <ParaGirisiOrnekleri />
      </div>
    </div>
  );
}
