import { useEffect, useState } from 'react';
import { Printer, ShieldAlert, FileSpreadsheet } from 'lucide-react';
import { Card, CardContent } from '../../../components/ui/card';
import { Stat } from '../../../components/ui/stat';
import { Button } from '../../../components/ui/button';
import { Badge } from '../../../components/ui/badge';
import { ClassBadge } from '../../../components/ui/class-badge';
import { toast } from '../../../components/ui/toast';
import { cn } from '../../../lib/cn';
import { belgeAdiylaYazdir } from '../../../lib/print';
import { xlsxIndir, type ExcelKolon } from '../../../lib/excel';
import { YazdirmaAnteti } from '../../../components/ui/yazdirma-anteti';
import {
  hasHealthIssue,
  logHealthExport,
  summarizeHealthByClass,
  yemekhaneSatiri,
  type HealthProfileListRow,
} from '../api';
import { HEALTH_METIN, allergyEtiket, formatSaglikRaporuTarihi } from '../messages';

// features/health/components/saglik-istatistik.tsx — Görev 4 Adım 1/2:
// HealthPanel klonu (4ff0a4c :405-518; eski uygulama, silindi) üst özet — 4 istatistik kartı (Toplam
// Bildirimli / Gıda Alerjisi / Kronik Rahatsızlık / Yemekhane Çıktısı Yazdır — G114 T6 / T10
// butonu) + şube bazlı sağlık yoğunluk özeti. Renk çevirisi Global Kısıtlar
// sözlüğüyle: amber→warning, rose→danger, sky→default (Stat'ın 4'lü tone
// union'ında mavi karşılığı YOK — yeni token İCAT EDİLMEDİ, en yakın nötr
// seçildi, rapora not düşüldü).
//
// Yazdırma (brief AYNEN "window.print — kura tutanak emsali"): yazdir-
// onizleme.tsx'teki `data-print-area` + `window.print()` kalıbı — ayrı bir
// pencere/`document.write` YOK. Rapor düğümü `hidden print:block` ile
// EKRANDA gizli, yalnız yazdırmada görünür; G19 Görev 8'den (aşağıda) İTİBAREN
// `filtreliSatirlar`den (ekrandaki AKTİF filtreleri izleyen prop) üretilir —
// bu bölümün ÜSTÜNDEKİ 4 istatistik kartı/şube özeti ise kasıtlı olarak
// FULL `rows`tan hesaplanmaya devam eder (aşağıdaki G19 notuna bakınız).
//
// G19 Görev 1 (B1, KVKK) — rapor düğümü ÖNCEDEN KOŞULSUZ DOM'daydı: bu
// bileşen saglik-paneli.tsx'te SaglikTablosu İLE AYNI sayfada render edilir
// (`SaglikPaneli`'nin render'ında yan yana) ve o bileşenin satır-bazlı "Sağlık Kartı"
// yazdırması (saglik-tablosu.tsx'teki `printChildId` effect'i, TEK çocuk için) kendi window.print()'ini
// çağırıyordu — sızıntı CANLIYDI: tek çocuğun kartı basılırken TÜM okulun
// alerji/hastalık listesi de kağıda giriyordu. saglik-tablosu.tsx'teki `printChildId` effect'inin
// G18 kalıbıyla AYNI: rapor artık yalnız "Listeyi Yazdır" tıklanınca (listeYazdir=true)
// render edilir; effect DOM commit'ten SONRA window.print()'i çağırıp
// state'i hemen sıfırlar (rapor tekrar DOM'dan kalkar).
//
// G19 Görev 8 (B5, kullanıcı kararı) — yazdırma artık ekrandaki AKTİF
// filtreleri İZLER: `filtreliSatirlar` (saglik-paneli.tsx'in tek
// `filterHealthRows` çağrısının sonucu) + `filtreOzeti` (aynı panelin
// ürettiği okunabilir özet metni, filtre yokken null) iki YENİ prop. EKRAN
// istatistik KARTLARI (üstteki 4 kart + şube özeti) kasıtlı olarak TAM
// `rows`tan hesaplanmaya DEVAM eder — yalnız aşağıdaki YemekhaneRaporu
// (yazdırma çıktısı) `filtreliSatirlar`i kullanır.
export interface SaglikIstatistikProps {
  rows: HealthProfileListRow[];
  // G114 T6 (E1) — mutfak çıktısı (yazdırma ve Excel) erişim kaydı için okul kimliği
  // (api.ts:logHealthExport); saglik-paneli.tsx kendi orgId prop'unu geçirir.
  orgId: string;
  orgAdi: string;
  filtreliSatirlar: HealthProfileListRow[];
  filtreOzeti: string | null;
  // G20 Faz 5C — features/locations/filter.ts:kampusCiktiEtiketi'nin dönüşü
  // (documents/components/evrak-ozet.tsx:EvrakOzetProps İLE AYNI ilke).
  kampusEtiketi?: string;
}

// Düzeltme turu 1 (I3) — alan çıkarımları ÖNCEDEN EXCEL_KOLONLARI'nda
// (aşağıda) VE YemekhaneRaporu'nun <td> hücrelerinde (dosya sonu) karakter
// karakter KOPYALANMIŞTI: basılı rapor değişirse Excel SESSİZCE saparDI.
// Şimdi TEK KAYNAK — her iki tüketici de bu saf fonksiyonları çağırır
// (documents/components/evrak-ozet.tsx:eksiklilerListesi İLE AYNI ilke).
// G114 T6 (E1) — mutfak çıktısı beş alan taşır (Ad, Grup, Şube, Alerji, Diyet);
// kronik rahatsızlık ve diğer özel koşul çıkarımları kalktı.
function satirAdi(row: HealthProfileListRow): string {
  return `${row.firstName} ${row.lastName}`;
}

function satirGrubu(row: HealthProfileListRow): string {
  if (row.shift === 'sabah') return HEALTH_METIN.filtre.grupSabah;
  if (row.shift === 'ogle') return HEALTH_METIN.filtre.grupOgle;
  return HEALTH_METIN.yazdirRapor.belirtilmemis;
}

function satirSubesi(row: HealthProfileListRow): string {
  return row.className ?? HEALTH_METIN.yazdirRapor.belirtilmemis;
}

function satirAlerjileri(row: HealthProfileListRow): string {
  return row.allergies && row.allergies.length > 0
    ? row.allergies.map(allergyEtiket).join(', ')
    : HEALTH_METIN.yazdirRapor.belirtilmemis;
}

function satirDiyeti(row: HealthProfileListRow): string {
  return row.dietNotes || HEALTH_METIN.tablo.normalDiyet;
}

// G19 Görev 16 — Excel kolonları YemekhaneRaporu'nun basılı tablosunu AYNALAR
// (Sıra hariç — Excel'de satır sırası zaten doğal, yapay "Sıra" kolonu
// gerekmez): Ad, Grup, Şube, Alerji, Diyet. G114 T6 (E1) — mutfak çıktısı yalnız
// alerji + diyet taşır; kronik rahatsızlık ve diğer özel koşul sütunları kalktı.
// Düzeltme turu 1 (M2) — başlıklar (Şube dahil, G19 Karar 3'ten İTİBAREN)
// artık ayrı bir excelRapor.kolon* anahtarı DEĞİL, YemekhaneRaporu'nun
// `yazdirRapor.th*` anahtarlarının TEK KAYNAK kullanımı (etiket ikizleri
// silindi). G19 Karar 3 (2026-08-11) — `thSube` "Şube Sorumlusu"dan
// "Şube"ye düzeltildiği için eski `excelRapor.kolonSube` istisnası
// (kolon verisinin ÇIPLAK sınıf adı taşıdığı, bir SORUMLU KİŞİ adı
// olmadığı gerekçesiyle) ORTADAN KALKTI — `thSube` artık doğrudan kullanılır.
const EXCEL_KOLONLARI: ExcelKolon<HealthProfileListRow>[] = [
  { baslik: HEALTH_METIN.yazdirRapor.thAd, tip: 'metin', deger: satirAdi },
  { baslik: HEALTH_METIN.yazdirRapor.thGrup, tip: 'metin', deger: satirGrubu },
  { baslik: HEALTH_METIN.yazdirRapor.thSube, tip: 'metin', deger: satirSubesi },
  { baslik: HEALTH_METIN.yazdirRapor.thAlerji, tip: 'metin', deger: satirAlerjileri },
  { baslik: HEALTH_METIN.yazdirRapor.thDiyet, tip: 'metin', deger: satirDiyeti },
];

export function SaglikIstatistik({
  rows,
  orgId,
  orgAdi,
  filtreliSatirlar,
  filtreOzeti,
  kampusEtiketi,
}: SaglikIstatistikProps) {
  const totalCount = rows.length;
  const rowsWithIssue = rows.filter(hasHealthIssue);
  const withAllergy = rows.filter((row) => row.allergies && row.allergies.length > 0).length;
  const withIllness = rows.filter((row) => row.illnesses && row.illnesses.length > 0).length;
  const classSummary = summarizeHealthByClass(rows);
  const [listeYazdir, setListeYazdir] = useState(false);
  // Mutfak çıktısı (yazdırma ve Excel) FİLTRELENMİŞ satırlar içinden yalnız sağlık verisi
  // rızası olan ve alerjisi ya da diyet notu bulunan çocukları basar (api.ts:yemekhaneSatiri,
  // G114 T6 E1); kronik hastalık, ilaç ve özel durum mutfağa gitmez. Yukarıdaki `rowsWithIssue`
  // (EKRAN kartı için TAM listeden, hasHealthIssue ile) İLE KARIŞTIRILMAZ.
  const yazdirilacakSatirlar = filtreliSatirlar.filter(yemekhaneSatiri);
  // Düzeltme turu 1 (I1+M1) — xlsxIndir asenkron (exceljs dinamik import +
  // Blob üretimi ağdan/yürütmeden başarısız olabilir); önceden hata SESSİZCE
  // yutuluyordu (`void xlsxIndir(...)`) ve buton çift tıklamaya AÇIKTI. Kalıp
  // evrak-matrisi.tsx:handleGoruntule İLE AYNI (useState + try/catch/finally +
  // Button'un `loading` prop'u — disabled+aria-busy G18 kalıbı).
  const [excelIndiriliyor, setExcelIndiriliyor] = useState(false);
  // G114 T6 (E1) — "Listeyi Yazdır" da erişim kaydını yazarken meşguldür: aynı anda ikinci tıklama
  // ikinci bir kayıt ve ikinci bir yazdırma başlatmasın (Button `loading` = disabled + aria-busy).
  const [yazdirKaydiYaziliyor, setYazdirKaydiYaziliyor] = useState(false);

  // G114 T6 (E1) — mutfak çıktısı erişim kaydı olmadan VERİLMEZ: kayıt başarısız olursa (yetki,
  // ağ ya da sunucu hatası) kullanıcıya bildirilir ve çıktı alınmaz. Kayıt çıktıya giren satır
  // sayısını taşır; çocuk adı ya da sağlık değeri sunucuya gitmez.
  async function erisimKaydiYaz(kaynak: 'excel' | 'yazdir'): Promise<boolean> {
    try {
      await logHealthExport(orgId, kaynak, yazdirilacakSatirlar.length);
      return true;
    } catch {
      toast.error(HEALTH_METIN.istatistik.erisimKaydiHata);
      return false;
    }
  }

  async function excelIndir() {
    setExcelIndiriliyor(true);
    try {
      if (!(await erisimKaydiYaz('excel'))) return;
      await xlsxIndir({
        dosyaAdiGovdesi: 'saglik-listesi',
        sayfaAdi: HEALTH_METIN.istatistik.belgeAdi,
        baslikSatirlari: [
          HEALTH_METIN.yazdirRapor.baslik,
          orgAdi,
          // G20 Faz 5C — tek kampüslü okulda satır EKLENMEZ.
          ...(kampusEtiketi ? [kampusEtiketi] : []),
          filtreOzeti ?? HEALTH_METIN.filtreOzeti.yok,
          HEALTH_METIN.yazdirRapor.tarihEtiketi(formatSaglikRaporuTarihi()),
        ],
        kolonlar: EXCEL_KOLONLARI,
        satirlar: yazdirilacakSatirlar,
      });
    } catch {
      toast.error(HEALTH_METIN.istatistik.excelHata);
    } finally {
      setExcelIndiriliyor(false);
    }
  }

  // G114 T6 (E1) — yazdırma da kayıttan SONRA başlar: print alanı (setListeYazdir) yalnız kayıt
  // yazılırsa açılır; reddedilirse alan DOM'a hiç girmez ve window.print çağrılmaz.
  async function listeYazdirTiklandi() {
    setYazdirKaydiYaziliyor(true);
    try {
      if (await erisimKaydiYaz('yazdir')) setListeYazdir(true);
    } finally {
      setYazdirKaydiYaziliyor(false);
    }
  }

  useEffect(() => {
    if (listeYazdir) {
      // G19 Görev 6 (A4/B7) — PDF olarak kaydet önerisi anlamlı bir ad taşır
      // (belgeAdiylaYazdir); bu rapor sabit adlı (tek çocuğa özgü DEĞİL).
      belgeAdiylaYazdir(HEALTH_METIN.istatistik.belgeAdi);
      setListeYazdir(false);
    }
  }, [listeYazdir]);

  return (
    // data-print-govde BURADA yalnız EKRAN içeriğine (stat kartları + şube
    // özeti) uygulanır — yazdır raporu (aşağıda, `hidden print:block`) BU
    // div'in DIŞINDA bir KARDEŞ, aksi halde bir üst öğenin `display:none`'ı
    // İÇİNDEKİ HER ŞEYİ (raporun kendisi dahil) gizlerdi. G93-E — `print:hidden`
    // yerine `data-print-govde`: bir yazdırma alanı (aşağıda) mount OLMADIĞI
    // sürece (düz Ctrl+P) bu ekran içeriği KAĞIDA BASILIR (print.css `:has()`
    // kuralı).
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-6" data-print-govde>
      {/* G28 Adım 4 Tur 2 · C4 — evrak-ozet.tsx İLE AYNI ilke: ızgara YALNIZ
          metrik taşır. Eskiden dördüncü hücre "Yazdır/Excel" araç kartıydı;
          Stat'ın `action` yuvası tek küçük eylem içindir, iki butonluk araç
          çubuğu oraya SIĞMAZ. Izgara 4→3 daraldı (3 Stat = homojen metrik
          seti), araçlar aşağıya tam genişlikte bir eylem satırına taşındı. */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3" data-testid="saglik-istatistik">
        <Stat
          label={HEALTH_METIN.istatistik.toplamEtiket}
          value={rowsWithIssue.length}
          hint={`${HEALTH_METIN.istatistik.toplamBirim(totalCount)} — ${HEALTH_METIN.istatistik.toplamAciklama}`}
          tone="warning"
        />
        <Stat
          label={HEALTH_METIN.istatistik.alerjiEtiket}
          value={withAllergy}
          hint={`${HEALTH_METIN.istatistik.alerjiBirim} — ${HEALTH_METIN.istatistik.alerjiFooter}`}
          tone="danger"
        />
        <Stat
          label={HEALTH_METIN.istatistik.hastalikEtiket}
          value={withIllness}
          hint={`${HEALTH_METIN.istatistik.hastalikBirim} — ${HEALTH_METIN.istatistik.hastalikFooter}`}
        />
      </div>

      <Card>
        <CardContent className="flex flex-col justify-between gap-3 pt-6 sm:flex-row sm:items-center">
          <div className="flex flex-col gap-1">
            <p className="text-caption font-semibold text-natural-text-secondary">
              {HEALTH_METIN.istatistik.yazdirEtiket}
            </p>
            <p className="text-caption text-natural-text-muted">{HEALTH_METIN.istatistik.yazdirAciklama}</p>
          </div>
          <div className="flex flex-col flex-wrap gap-2 sm:flex-row">
            <Button type="button" onClick={() => void listeYazdirTiklandi()} loading={yazdirKaydiYaziliyor}>
              <Printer size={14} aria-hidden /> {HEALTH_METIN.istatistik.yazdirButon}
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => void excelIndir()}
              loading={excelIndiriliyor}
            >
              <FileSpreadsheet size={14} aria-hidden /> {HEALTH_METIN.istatistik.excelButon}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card className="flex flex-col gap-4 p-5">
        <div className="flex items-center gap-2">
          <ShieldAlert size={16} className="text-natural-accent" aria-hidden />
          <div>
            <h3 className="text-body font-semibold text-natural-text">{HEALTH_METIN.sinifOzeti.baslik}</h3>
            <p className="text-caption text-natural-text-muted">{HEALTH_METIN.sinifOzeti.aciklama}</p>
          </div>
        </div>

        {classSummary.length === 0 ? (
          <p className="text-caption text-natural-text-muted">{HEALTH_METIN.sinifOzeti.bos}</p>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3 xl:grid-cols-4" data-testid="saglik-sinif-ozeti">
            {classSummary.map((item) => (
              <div
                key={item.classId}
                className="flex flex-col gap-2 rounded-xl border border-natural-border-subtle bg-natural-surface-raised p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <ClassBadge colorIndex={item.classColorIndex} name={item.className} />
                  {item.shift ? (
                    <span
                      className={cn(
                        'inline-flex h-6 shrink-0 items-center rounded-lg px-2 text-caption font-semibold',
                        item.shift === 'sabah' ? 'bg-accent-amber-bg text-accent-amber' : 'bg-accent-sky-bg text-accent-sky',
                      )}
                    >
                      {item.shift === 'sabah' ? HEALTH_METIN.filtre.grupSabah : HEALTH_METIN.filtre.grupOgle}
                    </span>
                  ) : null}
                </div>

                {/* G28 Adım 4 Tur 2 · C4 — text-title (24px) burada bir bölüm
                    başlığı DEĞİL (depoda text-title neredeyse tamamen h1/h2
                    başlık ölçeği, bkz. ui/page-header.tsx'teki PageHeader h1 başlığı); bu bir metrik
                    DEĞERİdir (sınıf başına sorunlu öğrenci sayısı). "Stat'a
                    taşı" kararı BİREBİR <Stat> sarmalamak olarak
                    uygulanamadı — bu döşeme (rozet+vardiya pili+alerji
                    listesi) Stat'ın sabit kart şekline sığmaz ve ui/stat.tsx
                    bu tur DEĞİŞMEZ; bunun yerine Stat'ın KENDİ büyük-değer
                    tipografisi (text-display font-bold tabular-nums,
                    ui/stat.tsx'teki Stat değer paragrafı) birebir buraya taşındı — aynı görsel dil,
                    yeni bir üçüncü ölçek İCAT edilmedi. */}
                <div className="flex items-baseline gap-1.5">
                  <span
                    className={cn(
                      'text-display tabular-nums font-bold',
                      item.withIssue > 0 ? 'text-semantic-warning' : 'text-natural-text-muted',
                    )}
                  >
                    {item.withIssue}
                  </span>
                  <span className="text-caption text-natural-text-muted">{HEALTH_METIN.sinifOzeti.oran(item.total)}</span>
                </div>

                {item.allergySlugs.length > 0 ? (
                  <div className="flex flex-col gap-1 border-t border-dashed border-natural-border-subtle pt-2">
                    <p className="text-caption font-semibold text-natural-text-muted">
                      {HEALTH_METIN.sinifOzeti.alerjenlerEtiket}
                    </p>
                    <div className="flex flex-wrap gap-1">
                      {item.allergySlugs.map((slug) => (
                        <Badge key={slug} tone="danger">
                          {allergyEtiket(slug)}
                        </Badge>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </Card>
      </div>

      {/* Yemekhane raporu (alerji + diyet) — ekranda gizli, yalnız yazdırmada görünür,
          VE yalnız "Listeyi Yazdır" tıklanıp erişim kaydı yazılınca DOM'a girer
          (G19 B1 — KVKK; G114 T6 — kayıt yazılamazsa hiç girmez).
          Yukarıdaki print:hidden div'in KARDEŞİ (İÇİNDE DEĞİL). */}
      {listeYazdir ? (
        <div className="hidden print:block" data-print-area>
          <YemekhaneRaporu
            rowsWithIssue={yazdirilacakSatirlar}
            filtreOzeti={filtreOzeti}
            orgAdi={orgAdi}
            kampusEtiketi={kampusEtiketi}
          />
        </div>
      ) : null}
    </div>
  );
}

interface YemekhaneRaporuProps {
  rowsWithIssue: HealthProfileListRow[];
  filtreOzeti: string | null;
  orgAdi: string;
  kampusEtiketi?: string;
}

function YemekhaneRaporu({ rowsWithIssue, filtreOzeti, orgAdi, kampusEtiketi }: YemekhaneRaporuProps) {
  const R = HEALTH_METIN.yazdirRapor;
  return (
    <div className="flex flex-col gap-4 p-8">
      <YazdirmaAnteti
        okulAdi={orgAdi}
        belgeAdi={R.baslik}
        kampusEtiketi={kampusEtiketi}
        tarih={formatSaglikRaporuTarihi()}
        filtreOzeti={filtreOzeti ?? HEALTH_METIN.filtreOzeti.yok}
      />
      <div className="flex flex-wrap justify-between gap-2 text-caption font-semibold">
        <span>{R.toplamEtiketi(rowsWithIssue.length)}</span>
        <span>{R.gorevliEtiketi}</span>
      </div>
      <p className="text-caption italic">{R.aciklama}</p>
      <table className="w-full border-collapse text-left text-caption">
        <thead>
          <tr className="border-b-2 border-natural-border">
            <th className="p-2" scope="col">{R.thSira}</th>
            <th className="p-2" scope="col">{R.thAd}</th>
            <th className="p-2" scope="col">{R.thGrup}</th>
            <th className="p-2" scope="col">{R.thSube}</th>
            <th className="p-2" scope="col">{R.thAlerji}</th>
            <th className="p-2" scope="col">{R.thDiyet}</th>
          </tr>
        </thead>
        <tbody>
          {rowsWithIssue.length === 0 ? (
            <tr>
              <td colSpan={6} className="p-4 text-center">
                {R.bosSatir}
              </td>
            </tr>
          ) : (
            rowsWithIssue.map((row, index) => (
              <tr key={row.childId} className="border-b border-natural-border">
                <td className="p-2 font-bold">{index + 1}</td>
                <td className="p-2 font-bold">{satirAdi(row)}</td>
                <td className="p-2">{satirGrubu(row)}</td>
                <td className="p-2">{satirSubesi(row)}</td>
                <td className="p-2 font-bold">{satirAlerjileri(row)}</td>
                <td className="p-2">{satirDiyeti(row)}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>
      <div className="mt-6 text-right text-caption font-semibold">
        <p>{R.altBilgi(orgAdi)}</p>
        <p className="font-normal text-natural-text-muted">{R.altBilgiNot}</p>
      </div>
    </div>
  );
}
