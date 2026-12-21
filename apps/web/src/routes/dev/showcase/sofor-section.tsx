// apps/web/src/routes/dev/showcase/sofor-section.tsx
// G21 Faz 6 — kampus-section.tsx anatomisi AYNEN: yerel ExampleCard/
// ControlGroup yardımcıları (o dosyadan KOPYALANDI, cross-import EDİLMEDİ —
// showcase bölümleri birbirinden İZOLE kalır), sahte DriverRow fikstürleri,
// gerçek üretim bileşenleri/haritaları sahte veriyle gösterilir (ayrı bir
// görsel kopya İNŞA EDİLMEZ — SoforOzetKartlari GERÇEK kendisidir).
//
// TC KİMLİK NO GÜVENLİĞİ — bu dosyada (ve tükettiği hiçbir bileşende) ham
// 11 haneli bir TC ASLA yazılmaz; yalnız sunucunun ürettiği maskeli biçim
// ('123*****01', get_drivers RPC'sinin `substr(...,1,3)||'*****'||right(...,2)`
// çıktısıyla BİREBİR) örnek olarak kullanılır — pgTAP 55_driver_rpc.sql'in
// "maske biçimi TAM eşleşir" assert'iyle AYNI literal.
import { AlertTriangle } from 'lucide-react';
import { addDays, format } from 'date-fns';
import { DRIVER_STATUS_VALUES } from '@shared/drivers';
import { Badge } from '../../../components/ui/badge';
import { belgeDurumu, soforBelgeOzeti, yasUyarisi, type DriverRow, type BelgeDurum } from '../../../features/drivers/api';
import { DRIVERS_METIN, BELGE_DURUM_TONE, DRIVER_STATUS_TONE } from '../../../features/drivers/messages';
import { SoforOzetKartlari } from '../../../features/drivers/components/sofor-ozet-kartlari';
import type { LocationRow } from '../../../features/locations/api';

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

// Blok 1 — süre rozetleri: `belgeDurumu` doğrudan sabit bir `bugun` ile
// çağrılır ki showcase gerçek takvim tarihine göre KAYMASIN (Adım 1 açık
// talimatı) — üç örnek tarih, TEK sabit "bugün" karşısında değerlendirilir.
const BUGUN_SABIT = '2026-08-13';
const SURE_ORNEKLERI: { baslik: string; tarih: string }[] = [
  { baslik: 'Geçerli (30 günden uzak)', tarih: '2027-06-01' },
  { baslik: 'Yaklaşıyor (30 gün içinde)', tarih: '2026-08-25' },
  { baslik: 'Süresi dolmuş (geçmiş tarih)', tarih: '2026-06-01' },
];

// G21 Devir kapanışı C — `soforBelgeOzeti` artık BEŞ alanı kapsıyor;
// sağlık raporu/adli sicil burada VERİLİŞ tarihi olarak girilir (fonksiyonun
// KENDİSİ `biryilSonrasi()`den geçirip türetir — showcase ham tarihi
// DOĞRUDAN vermez, gerçek çağıranların davranışını AYNALAR).
const BES_ALAN_ORNEKLERI: {
  baslik: string;
  driver: Pick<
    DriverRow,
    'licenseExpiresAt' | 'srcExpiresAt' | 'psychoExpiresAt' | 'healthReportDate' | 'criminalRecordDate'
  >;
}[] = [
  {
    baslik: 'Sağlık raporu 13 ay önce verilmiş (süresi dolmuş — mevzuat)',
    driver: {
      licenseExpiresAt: null,
      srcExpiresAt: null,
      psychoExpiresAt: null,
      healthReportDate: '2025-07-01',
      criminalRecordDate: null,
    },
  },
  {
    baslik: 'Adli sicil ~11.5 ay önce verilmiş (yaklaşıyor — okul politikası)',
    driver: {
      licenseExpiresAt: null,
      srcExpiresAt: null,
      psychoExpiresAt: null,
      healthReportDate: null,
      criminalRecordDate: '2025-09-03',
    },
  },
  {
    baslik: 'İkisi de 2 ay önce verilmiş (geçerli)',
    driver: {
      licenseExpiresAt: null,
      srcExpiresAt: null,
      psychoExpiresAt: null,
      healthReportDate: '2026-06-13',
      criminalRecordDate: '2026-06-13',
    },
  },
];

// G21 Devir kapanışı C — yaş uyarısı üç hâli, AYNI BUGUN_SABIT ile (takvime
// göre KAYMASIN). Mevzuat 26-66 aralığı; 2026 düzenlemesi 69'a kadar esneme
// tanır — UI hiçbir hâlde ENGEL olmaz.
const YAS_ORNEKLERI: { baslik: string; birthDate: string }[] = [
  { baslik: 'Genç (26 yaş altı)', birthDate: '2005-06-01' },
  { baslik: 'Yaşlı (66+, esneme mevcut)', birthDate: '1955-03-01' },
  { baslik: 'Uyarı yok (26-65 arası)', birthDate: '1985-05-01' },
];

// Blok 2 — SoforOzetKartlari GERÇEK bileşeni `ozetSayilari`yı KENDİ İÇİNDE
// çağırır (gerçek "bugün", Europe/Istanbul) — bileşen bir `bugun` prop'u
// almadığından fikstür tarihleri GERÇEK "bugün"e göre `date-fns` ile
// ANLIK hesaplanır (sabit bir tarih YAZILMAZSA showcase yıllar sonra da
// doğru sayaçlar göstermeye devam eder — sabitleme YALNIZ Blok 1'in
// doğrudan `belgeDurumu` çağrısı için gerekliydi, o bileşen dışı bir hesaptı).
function gunFarkliTarih(gun: number): string {
  return format(addDays(new Date(), gun), 'yyyy-MM-dd');
}

function ornekSofor(overrides: Partial<DriverRow> & Pick<DriverRow, 'id' | 'name'>): DriverRow {
  return {
    locationId: 'loc-demo-1',
    staffId: null,
    nationalIdMasked: null,
    birthDate: null,
    phone: null,
    address: null,
    photoPath: null,
    licenseClass: null,
    licenseNo: null,
    licenseExpiresAt: null,
    srcNo: null,
    srcExpiresAt: null,
    psychoExpiresAt: null,
    healthReportDate: null,
    criminalRecordDate: null,
    company: null,
    contractStart: null,
    contractEnd: null,
    status: 'active',
    notes: null,
    routeNames: [],
    submittedDocTypes: [],
    ...overrides,
  };
}

const OZET_SOFORLERI: DriverRow[] = [
  ornekSofor({
    id: 'sofor-demo-1',
    name: 'Ahmet Yılmaz',
    licenseExpiresAt: gunFarkliTarih(-40),
    nationalIdMasked: '123*****01',
  }),
  ornekSofor({
    id: 'sofor-demo-2',
    name: 'Mehmet Demir',
    srcExpiresAt: gunFarkliTarih(10),
    nationalIdMasked: '456*****23',
  }),
  ornekSofor({ id: 'sofor-demo-3', name: 'Ayşe Kaya', psychoExpiresAt: gunFarkliTarih(400) }),
  ornekSofor({ id: 'sofor-demo-4', name: 'Fatma Şahin', status: 'on_leave' }),
];

const TEK_KAMPUS_LOKASYON: LocationRow[] = [
  {
    id: 'loc-demo-1',
    organizationId: 'org-demo',
    name: 'Merkez',
    code: null,
    city: null,
    district: null,
    address: null,
    phone: null,
    email: null,
    capacity: null,
    isActive: true,
  },
];

export default function SoforSection() {
  return (
    <>
      <ControlGroup title="Belge süre rozetleri — üç durum (G21)">
        <p className="mb-3 text-caption text-natural-text-secondary">
          `belgeDurumu` sabit bir "bugün" (2026-08-13) ile çağrılır ki bu blok takvime göre
          KAYMASIN — eşik: kalan &lt;0 gün süresi dolmuş, 0-30 gün yaklaşıyor, &gt;30 gün geçerli.
        </p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {SURE_ORNEKLERI.map(({ baslik, tarih }) => {
            const durum: BelgeDurum | null = belgeDurumu(tarih, BUGUN_SABIT);
            return (
              <ExampleCard key={baslik} title={baslik}>
                {durum ? <Badge tone={BELGE_DURUM_TONE[durum]}>{DRIVERS_METIN.belgeDurumu[durum]}</Badge> : null}
              </ExampleCard>
            );
          })}
        </div>

        <p className="mb-3 mt-6 text-caption text-natural-text-secondary">
          `soforBelgeOzeti` — BEŞ alan üzerinden en-kötü öncelik (§2 kararı: sağlık raporu
          mevzuat dayanaklı, adli sicil okul politikası varsayımı). Sağlık raporu/adli sicil
          burada VERİLİŞ tarihidir, fonksiyon `biryilSonrasi()`yle türetir.
        </p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {BES_ALAN_ORNEKLERI.map(({ baslik, driver }) => {
            const durum = soforBelgeOzeti(driver, BUGUN_SABIT);
            return (
              <ExampleCard key={baslik} title={baslik}>
                <Badge tone={BELGE_DURUM_TONE[durum]}>{DRIVERS_METIN.belgeDurumu[durum]}</Badge>
              </ExampleCard>
            );
          })}
        </div>
      </ControlGroup>

      <ControlGroup title='Yaş uyarısı — üç hâl (G21 Devir kapanışı C, ENGEL DEĞİL)'>
        <p className="mb-3 text-caption text-natural-text-secondary">
          `yasUyarisi` sabit "bugün" (2026-08-13) ile çağrılır — mevzuat 26-66 aralığını
          öngörür, 2026 düzenlemesi mevcut sürücülere güncel sağlık + psikoteknik raporuyla
          69 yaşına kadar esneme tanır; UI hiçbir zaman ENGEL OLMAZ, yalnız amber bir bilgi
          bandı gösterir.
        </p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {YAS_ORNEKLERI.map(({ baslik, birthDate }) => {
            const uyari = yasUyarisi(birthDate, BUGUN_SABIT);
            return (
              <ExampleCard key={baslik} title={baslik}>
                {uyari ? (
                  <p className="flex items-center gap-1.5 rounded-xl border border-semantic-warning/30 bg-semantic-warning-bg px-3 py-2 text-caption font-semibold text-semantic-warning">
                    <AlertTriangle size={13} aria-hidden /> {DRIVERS_METIN.yas[uyari]}
                  </p>
                ) : (
                  <p className="text-caption text-natural-text-secondary">Uyarı yok.</p>
                )}
              </ExampleCard>
            );
          })}
        </div>
      </ControlGroup>

      <ControlGroup title="Şoför durum rozetleri (aktif / izinde / pasif)">
        <div className="flex flex-wrap gap-3">
          {DRIVER_STATUS_VALUES.map((durum) => (
            <Badge key={durum.slug} tone={DRIVER_STATUS_TONE[durum.slug]}>
              {durum.etiket}
            </Badge>
          ))}
        </div>
      </ControlGroup>

      <ControlGroup title="Özet kartları — SoforOzetKartlari (gerçek bileşen)">
        <p className="mb-3 text-caption text-natural-text-secondary">
          Tek kampüslü demo verisi — Excel butonu görünür ama bu sayfada tıklanmaz (indirme akışı
          gerçek bir org bağlamı gerektirir).
        </p>
        <SoforOzetKartlari
          rows={OZET_SOFORLERI}
          locations={TEK_KAMPUS_LOKASYON}
          activeLocationId="loc-demo-1"
          orgAdi="Demo Anaokulu"
        />
      </ControlGroup>

      <ControlGroup title="Maskeli TC hücresi — liste biçimi">
        <p className="mb-3 text-caption text-natural-text-secondary">
          Ham TC kimlik no istemciye HİÇ gelmez — yalnız sunucunun ürettiği maskeli biçim
          (sofor-listesi.tsx'in tablo hücresiyle BİREBİR aynı sınıflar).
        </p>
        <div className="flex flex-wrap gap-6">
          <ExampleCard title="TC girilmiş">
            <span className="text-body text-natural-text">123*****01</span>
          </ExampleCard>
          <ExampleCard title="TC girilmemiş">
            <span className="text-body text-natural-text">{DRIVERS_METIN.liste.bosHucre}</span>
          </ExampleCard>
        </div>
      </ControlGroup>

      <ControlGroup title='Amber banner — "uyar ama engelleme"'>
        <p className="mb-3 text-caption text-natural-text-secondary">
          Süresi dolmuş belge rotaya atamayı ENGELLEMEZ — yalnız bir bilgi notu (guzergah-listesi.tsx'in
          kapasite-dolu bandıyla AYNI sınıf dizisi).
        </p>
        <ExampleCard title="Atama diyaloğunda gösterilen bant">
          <p className="flex items-center gap-1.5 rounded-xl border border-semantic-warning/30 bg-semantic-warning-bg px-3 py-2 text-caption font-semibold text-semantic-warning">
            <AlertTriangle size={13} aria-hidden /> {DRIVERS_METIN.atama.belgeUyarisi('Ehliyet, SRC Belgesi')}
          </p>
        </ExampleCard>
      </ControlGroup>
    </>
  );
}
