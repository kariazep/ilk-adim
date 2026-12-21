// apps/web/src/routes/dev/showcase/disa-aktar-section.tsx
// G109 T5 — DisaAktarMenusu + YazdirmaTablosu vitrini: hazır, kapalı (boş ve yükleniyor),
// ek öğeli ve hatalı örnek + "PDF raporu" çıktısının ekranda görünür önizlemesi
// (yol-tarifi-section.tsx İLE AYNI ExampleCard/ControlGroup kalıbı). Sayfanın tek Toaster'ı
// overlay-section.tsx'te durur — hata örneğinin toast'ı onunla görünür, burada ikinci bir
// Toaster mount EDİLMEZ. Bölüm sarmalayıcısını (başlık) showcase.tsx verir.
import { Printer } from 'lucide-react';
import { DisaAktarMenusu } from '../../../components/ui/disa-aktar-menusu';
import { UI_METIN } from '../../../components/ui/messages';
import { YazdirmaTablosu } from '../../../components/ui/yazdirma-tablosu';
import { parayiBicimle, type DisaAktarimOzetSatiri, type DisaAktarimTanimi } from '../../../lib/disa-aktarim';
import type { ExcelKolon } from '../../../lib/excel';

interface OrnekSatir {
  ogrenci: string;
  sinif: string;
  taksit: number;
  tutar: number;
  vade: Date;
}

const ORNEK_SATIRLAR: OrnekSatir[] = [
  { ogrenci: 'Ayşe Çelik', sinif: 'Papatya', taksit: 1, tutar: 4500, vade: new Date('2026-10-05T00:00:00Z') },
  { ogrenci: 'Mehmet Yıldız', sinif: 'Gökkuşağı', taksit: 1, tutar: 4500, vade: new Date('2026-10-05T00:00:00Z') },
  { ogrenci: 'Zeynep Kaya', sinif: 'Papatya', taksit: 2, tutar: 3200.5, vade: new Date('2026-11-05T00:00:00Z') },
];

// Kolon tipleri (K-G109-7): 'Taksit' tam sayıdır (tip: 'sayi' — Excel'de tam sayı biçimi, PDF'te
// sağa hizalı tr-TR sayı); 'Tutar' para tutarıdır (tip: 'para' — Excel'de iki ondalık, CSV'de
// 4500,00, PDF'te 4.500,00 ₺).
const ORNEK_KOLONLAR: ExcelKolon<OrnekSatir>[] = [
  { baslik: 'Öğrenci', deger: (s) => s.ogrenci, tip: 'metin' },
  { baslik: 'Sınıf', deger: (s) => s.sinif, tip: 'metin' },
  { baslik: 'Taksit', deger: (s) => s.taksit, tip: 'sayi' },
  { baslik: 'Tutar', deger: (s) => s.tutar, tip: 'para' },
  { baslik: 'Vade tarihi', deger: (s) => s.vade, tip: 'tarih' },
];

function ornekOzet(satirlar: OrnekSatir[]): DisaAktarimOzetSatiri[] {
  return [{ etiket: 'Toplam tutar', deger: parayiBicimle(satirlar.reduce((toplam, s) => toplam + s.tutar, 0)) }];
}

// ~1 sn gecikme: menü tetiğinin yükleme durumu (spinner + kilit) gözle görülebilsin.
function gecikmeliSatirlar() {
  return new Promise<{ satirlar: OrnekSatir[] }>((coz) => {
    setTimeout(() => coz({ satirlar: ORNEK_SATIRLAR }), 1000);
  });
}

function ornekTanim(ek: Partial<DisaAktarimTanimi<OrnekSatir>> = {}): DisaAktarimTanimi<OrnekSatir> {
  return {
    dosyaAdiGovdesi: 'ornek-aidat-listesi',
    belgeAdi: 'Örnek Aidat Listesi',
    okulAdi: 'Örnek Anaokulu',
    kampusEtiketi: 'Merkez Kampüs',
    filtreOzeti: 'Durum: Gecikmiş',
    kolonlar: ORNEK_KOLONLAR,
    satirlariGetir: gecikmeliSatirlar,
    ozetOlustur: ornekOzet,
    ...ek,
  };
}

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

function MenuOrnekleri() {
  return (
    <ControlGroup title="Menü durumları">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ExampleCard title="Hazır (veri 1 sn gecikmeyle gelir: yükleme durumu görünür)">
          <div>
            <DisaAktarMenusu tanim={ornekTanim()} data-testid="showcase-disa-aktar-hazir" />
          </div>
        </ExampleCard>
        <ExampleCard title="Kapalı: kayıt yok (üzerine gelince neden görünür)">
          <div>
            <DisaAktarMenusu
              tanim={ornekTanim()}
              disabled
              disabledNedeni={UI_METIN.disaAktar.bos}
              data-testid="showcase-disa-aktar-kapali-bos"
            />
          </div>
        </ExampleCard>
        <ExampleCard title="Kapalı: veriler yükleniyor (üzerine gelince neden görünür)">
          <div>
            <DisaAktarMenusu
              tanim={ornekTanim()}
              disabled
              disabledNedeni={UI_METIN.disaAktar.yukleniyor}
              data-testid="showcase-disa-aktar-kapali-yukleniyor"
            />
          </div>
        </ExampleCard>
        <ExampleCard title="Ek öğeli (ayraçtan sonra ekranın kendi eylemi)">
          <div>
            <DisaAktarMenusu
              tanim={ornekTanim()}
              ekOgeler={[
                {
                  id: 'ornek-ek-eylem',
                  etiket: 'Örnek ek eylem (yazdır)',
                  ikon: <Printer size={14} aria-hidden />,
                  onSelect: () => undefined,
                },
              ]}
              data-testid="showcase-disa-aktar-ek-ogeli"
            />
          </div>
        </ExampleCard>
        <ExampleCard title="Hata (veri alınamaz: hata bildirimi)">
          <div>
            <DisaAktarMenusu
              tanim={ornekTanim({ satirlariGetir: () => Promise.reject(new Error('ornek-hata')) })}
              data-testid="showcase-disa-aktar-hata"
            />
          </div>
        </ExampleCard>
      </div>
    </ControlGroup>
  );
}

function PdfOnizleme() {
  return (
    <ControlGroup title="PDF raporu önizlemesi">
      <div className="rounded-lg border border-natural-border-subtle bg-natural-surface-raised">
        <YazdirmaTablosu
          okulAdi="Örnek Anaokulu"
          belgeAdi="Örnek Aidat Listesi"
          kampusEtiketi="Merkez Kampüs"
          filtreOzeti="Durum: Gecikmiş"
          kolonlar={ORNEK_KOLONLAR}
          satirlar={ORNEK_SATIRLAR}
          ozet={ornekOzet(ORNEK_SATIRLAR)}
        />
      </div>
    </ControlGroup>
  );
}

export default function DisaAktarSection() {
  return (
    <div>
      <p className="text-body text-natural-text-secondary">
        DisaAktarMenusu — her listenin başlığındaki tek "Dışa aktar" menüsü: Excel, CSV ve PDF raporu aynı
        kolon tanımından üretilir. PDF raporu tarayıcının yazdırma penceresini açar; menü yalnız yazdırma
        anında sayfaya bir rapor alanı ekler.
      </p>
      <div className="mt-6">
        <MenuOrnekleri />
        <PdfOnizleme />
      </div>
    </div>
  );
}
