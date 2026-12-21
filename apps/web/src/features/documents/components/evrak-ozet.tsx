import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Printer, Copy, FileSpreadsheet, FileText } from 'lucide-react';
import { maskeleTelefon } from '@shared/mask';
import { Card, CardContent } from '../../../components/ui/card';
import { Stat } from '../../../components/ui/stat';
import { IlerlemeCubugu } from '../../../components/ui/ilerleme-cubugu';
import { Button } from '../../../components/ui/button';
import { toast } from '../../../components/ui/toast';
import { panoyaKopyala } from '../../../lib/clipboard';
import { belgeAdiylaYazdir } from '../../../lib/print';
import { xlsxIndir, type ExcelKolon } from '../../../lib/excel';
import { YazdirmaAnteti } from '../../../components/ui/yazdirma-anteti';
import { missingDocs, type DocumentComplianceOzet, type DocumentMatrixRow, type DocumentBelgeHucresi } from '../api';
import { DOCUMENTS_METIN, buildTopluRaporMetni, buildTebligatMetni, formatEvrakTarihi } from '../messages';
import { enYakinSonTarih, enBuyukGecikmeGun } from '../gecikme';
// G45 Faz 3 Görev 12 (K-G45-11, E34) — toplu tebligat: log_communication'a
// TEK satır (nötr modül, tebligat-modal.tsx İLE AYNI çağrı) + resmi-yazı
// sayfa düzeninin YENİDEN KULLANIMI (evrak-matrisi.tsx'in TebligatModal'ı
// AYNI dosyadan import etmesiyle AYNI kalıp).
import { logCommunication } from '../../communication/api';
import { TebligatYazisiPrint } from './tebligat-modal';

// features/documents/components/evrak-ozet.tsx — G45 E13 (Görev 10) uyarlaması:
// eskiden `rows` (TAM roster) üzerinden istemcide `computeComplianceStats`
// hesaplıyordu; artık okul geneli özet SQL'de (get_document_compliance'ın
// `ozet` alanı, Görev 4 sözleşmesi) hazır gelir — bu bileşen bir daha ikinci
// bir "toplam/oran" hesabı YAPMAZ (tek doğru kaynak RPC). `oran` 0-1 arası
// (4 ondalık) döner, ekran %XX (tam sayı) gösterdiğinden yuvarlanır.
//
// G45 E13 — "Grup" (sabah/öğle) sütunu hem Excel'den hem basılı rapordan
// KALDIRILDI: DocumentMatrixRow shift TAŞIMAZ (api.ts başlık yorumu).
export interface EvrakOzetProps {
  ozet: DocumentComplianceOzet;
  orgAdi: string;
  filtreliSatirlar: DocumentMatrixRow[];
  filtreOzeti: string | null;
  // G20 Faz 5C — features/locations/filter.ts:kampusCiktiEtiketi'nin dönüşü:
  // tek kampüslü okulda undefined (Excel'e satır EKLENMEZ, print antetine
  // hiçbir şey EKLENMEZ — mevcut çıktı BİREBİR); çok kampüslü okulda "Tüm
  // kampüsler" veya seçili kampüsün adı.
  kampusEtiketi?: string;
  // G45 Faz 3 Görev 12 (K-G45-11, E34) — toplu tebligat düğmesi log_
  // communication'a yazarken org kimliğini gerektirir (EvrakMatrisi'ne AYNI
  // amaçla geçilen orgId İLE AYNI değer, routes/documents/index.tsx). OPSİYONEL:
  // bu bileşeni orgId VERMEDEN doğrudan render eden mevcut testler (excel.
  // test.tsx, print-alanlari.test.tsx) kırılmasın diye — o testler yeni
  // düğmeye HİÇ tıklamıyor, ekranda orgId zaten HER ZAMAN dolu gelir. inceleme
  // düzeltmesi (Minor #3) — düğme orgId YOKKEN artık FAIL-CLOSED devre dışı
  // (aşağıda `disabled`), bu yüzden `orgId?: string` (opsiyonel tip) "orgId'siz
  // kullanım meşru" ANLAMINA gelmez — yalnız var olan iki testin yeni bir
  // zorunlu prop hatasıyla KIRILMAMASI için opsiyonel.
  orgId?: string;
  // G45 Faz 3 Görev 12 inceleme düzeltmesi (Important #1, KVKK) — toplu
  // tebligatın communication_logs'a yazdığı targetSummary İÇİN, arama TERİMİ
  // MASKELİ ayrı bir özet (routes/documents/index.tsx:buildFiltreOzeti'nin
  // `aramaTerimiGizle` seçeneği). `filtreOzeti` prop'u (yukarıda) İLE
  // KARIŞTIRILMAZ — o hâlâ ekran/basılı-rapor/Excel/kopyala için arama
  // terimini TAŞIR (geçici, kullanıcının elindeki çıktılar); bu, kalıcı ve
  // silinemez (APPEND-ONLY) denetim kaydı içindir. OPSİYONEL — orgId İLE AYNI
  // gerekçe (mevcut orgId'siz testler kırılmasın).
  logFiltreOzeti?: string | null;
  // G46 Dalga E Görev E1 (P4) — çağıranın (routes/documents/index.tsx) bu
  // araç şeridine ek düğme eklemesi için nötr slot; bu dosya `registration-
  // forms`'u İTHAL ETMEZ (P3), yalnız hazır bir ReactNode render eder.
  ekEylemler?: ReactNode;
}

interface EksikSatir {
  row: DocumentMatrixRow;
  eksikler: DocumentBelgeHucresi[];
}

function eksiklilerListesi(rows: DocumentMatrixRow[]): EksikSatir[] {
  return rows.map((row) => ({ row, eksikler: missingDocs(row) })).filter((item) => item.eksikler.length > 0);
}

// Excel sütunları. Dışa aktarılır (davranış aynı): "En Yakın Son Tarih" sütununun tipi ve değeri
// tests/features/documents/evrak-excel-kolonlari.test.ts'te doğrudan ölçülür.
export const EXCEL_KOLONLARI: ExcelKolon<EksikSatir>[] = [
  {
    baslik: DOCUMENTS_METIN.raporYazdir.thAd,
    tip: 'metin',
    deger: (s) => `${s.row.ad} ${s.row.soyad}`,
  },
  { baslik: DOCUMENTS_METIN.excelRapor.kolonEksikSayisi, tip: 'sayi', deger: (s) => s.eksikler.length },
  {
    baslik: DOCUMENTS_METIN.excelRapor.kolonEksikListesi,
    tip: 'metin',
    deger: (s) => s.eksikler.map((d) => d.etiket).join(', '),
  },
  // G45 Faz 2 Görev 6 (spec §6.1) — durum/son tarih/gecikme günü kolonları.
  // Gecikme günü hesabı features/documents/gecikme.ts'in TEK kaynağından
  // gelir (Görev 7/8 AYNI formülü buradan okuyacak). Son tarih sütunu tarih
  // tipindedir; en yakın son tarih yoksa hücre BOŞ kalır (K-G109-13: eski P4
  // kararındaki "belirtilmemiş" metni tarih sütununa karışık metin katıp Excel
  // sıralamasını ve süzmesini bozardı; "null" dizesi ise hiçbir zaman yazılmaz).
  {
    baslik: DOCUMENTS_METIN.excelRapor.kolonDurum,
    tip: 'metin',
    deger: (s) => s.eksikler.map((d) => DOCUMENTS_METIN.durumEtiketi[d.durum]).join(', '),
  },
  {
    baslik: DOCUMENTS_METIN.excelRapor.kolonSonTarih,
    tip: 'tarih',
    // K-G109-13 (Koşu 0 F2) — sütun gerçek bir tarih hücresidir: Excel'de sıralama ve süzme
    // tarih gibi çalışır (eski I-2 çözümü dd.MM.yyyy METNİ yazıyordu). `Z` BİLİNÇLİ:
    // lib/excel.ts `hucreDegeri` tarih hücresini anın İstanbul takvim gününe çevirir (G99-H) ve
    // UTC gece yarısı (00:00Z = 03:00 İstanbul) her tarayıcı saat diliminde aynı günde kalır.
    // `Z`siz kurucu YEREL gece yarısını verirdi; o an saat dilimine göre kayar (İstanbul'da
    // önceki günün 21:00 UTC'si) ve UTC+3'ün doğusundaki bir makinede hücre bir gün geri
    // yazılırdı (finans-excel.ts takvimGunuUtc ile aynı ilke). En yakın son tarih yoksa null
    // döner: hücre boş yazılır.
    deger: (s) => {
      const t = enYakinSonTarih(s.eksikler);
      return t ? new Date(`${t}T00:00:00Z`) : null;
    },
  },
  {
    baslik: DOCUMENTS_METIN.excelRapor.kolonGecikmeGun,
    tip: 'sayi',
    deger: (s) => enBuyukGecikmeGun(s.eksikler),
  },
];

export function EvrakOzet({
  ozet,
  orgAdi,
  filtreliSatirlar,
  filtreOzeti,
  kampusEtiketi,
  orgId,
  logFiltreOzeti,
  ekEylemler,
}: EvrakOzetProps) {
  const O = DOCUMENTS_METIN.ozet;
  const oranYuzde = Math.round(ozet.oran * 100);
  const [raporYazdir, setRaporYazdir] = useState(false);
  const [excelIndiriliyor, setExcelIndiriliyor] = useState(false);
  // G45 Faz 3 Görev 12 — toplu tebligat yazdırma alanının state kapısı
  // (raporYazdir İLE AYNI kalıp — print-alanlari.test.tsx'in KVKK bekçisi:
  // koşulsuz render edilseydi ekrandaki HERHANGİ bir window.print() bu N
  // tebligatı da basardı).
  const [topluTebligatYazdir, setTopluTebligatYazdir] = useState(false);

  // Seçim kümesi (E34 AYNEN): ekranda FİLTRELENMİŞ ve EKSİK EVRAKI OLAN
  // satırlar — checkbox kolonu YOK, kullanıcı zaten kurduğu filtreyi seçim
  // aracı olarak kullanır. `eksiklilerListesi` bu dosyanın TEK kaynağı
  // (TopluRapor + Excel export'un AYNEN kullandığı yardımcı).
  const eksikliler = eksiklilerListesi(filtreliSatirlar);

  // G45 Faz 3 Görev 12 inceleme düzeltmesi (Important #1, KVKK) —
  // communication_logs.target_summary'nin TAM şekli: tekil tebligat
  // modalının adsız "1 veli — <başlık>" kalıbının ÇOĞUL hâli BAŞTA
  // (tebligat-modal.tsx:hedefOzeti İLE AYNI ilke — kişi adı TAŞIMAZ), arkasına
  // (varsa) arama-terimi-MASKELİ filtre özeti eklenir. `filtreOzeti` (ekran/
  // basılı-rapor/Excel için, arama terimini TAŞIYAN sürüm) BURADA BİLEREK
  // KULLANILMAZ.
  const hedefOzeti = logFiltreOzeti
    ? `${eksikliler.length} veli — ${DOCUMENTS_METIN.modal.baslik} — ${logFiltreOzeti}`
    : `${eksikliler.length} veli — ${DOCUMENTS_METIN.modal.baslik}`;

  const kopyala = () =>
    panoyaKopyala(
      buildTopluRaporMetni(filtreliSatirlar, orgAdi, oranYuzde, filtreOzeti),
      O.kopyalandi,
      O.kopyalanamadi,
    );

  async function excelIndir() {
    setExcelIndiriliyor(true);
    try {
      await xlsxIndir({
        dosyaAdiGovdesi: 'evrak-raporu',
        sayfaAdi: DOCUMENTS_METIN.excelRapor.sayfaAdi,
        baslikSatirlari: [
          DOCUMENTS_METIN.raporYazdir.baslik,
          orgAdi,
          ...(kampusEtiketi ? [kampusEtiketi] : []),
          filtreOzeti ?? DOCUMENTS_METIN.filtreOzeti.yok,
          DOCUMENTS_METIN.raporYazdir.tarihEtiketi(formatEvrakTarihi()),
        ],
        kolonlar: EXCEL_KOLONLARI,
        satirlar: eksiklilerListesi(filtreliSatirlar),
      });
    } catch {
      toast.error(O.excelHata);
    } finally {
      setExcelIndiriliyor(false);
    }
  }

  useEffect(() => {
    if (raporYazdir) {
      belgeAdiylaYazdir(O.belgeAdi);
      setRaporYazdir(false);
    }
  }, [raporYazdir, O.belgeAdi]);

  // G45 Faz 3 Görev 12 — toplu tebligat: yazdırma tetiklenir, ARDINDAN TEK
  // bir log_communication çağrısı atılır (recipientCount=N, targetSummary=
  // yukarıdaki `hedefOzeti` — inceleme düzeltmesi Important #1: kişi adı
  // TAŞIMAZ). N ayrı satır YAZILMAZ. Log hatası ana eylemi (yazdırma zaten
  // gerçekleşti) BLOKLAMAZ — tebligat-modal.tsx'in loglaVeYut'u İLE AYNI
  // "çağıranın sorumluluğu" ilkesi (features/communication/api.ts başlık yorumu).
  useEffect(() => {
    if (topluTebligatYazdir) {
      belgeAdiylaYazdir(O.topluTebligatBelgeAdi);
      setTopluTebligatYazdir(false);
      void logCommunication(
        orgId ?? '',
        'tebligat',
        'yazdirildi',
        DOCUMENTS_METIN.modal.baslik,
        hedefOzeti,
        eksikliler.length,
      ).catch(() => toast.error(DOCUMENTS_METIN.modal.logHata));
    }
    // `topluTebligatYazdir` false→true olunca tetiklenir; gövde sonunda
    // false'a çektiği için yeniden tetiklense de koşul kendini kapatır.
  }, [topluTebligatYazdir, O.topluTebligatBelgeAdi, eksikliler.length, hedefOzeti, orgId]);

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-4" data-print-govde data-testid="evrak-ozet">
        <Card className="flex flex-col justify-between gap-3 p-5">
          <div className="flex flex-col gap-1">
            <span className="text-caption font-semibold text-natural-text-secondary">{O.oranEtiket}</span>
            <div className="flex items-baseline gap-1">
              <span className="text-display tabular-nums font-bold text-natural-sage">%{oranYuzde}</span>
              <span className="text-caption text-natural-text-muted">{O.oranSonEk}</span>
            </div>
          </div>
          <IlerlemeCubugu
            deger={oranYuzde}
            tone={oranYuzde >= 90 ? 'success' : oranYuzde >= 60 ? 'default' : 'warning'}
            etiket={O.oranAriaEtiket}
          />
          <p className="text-caption text-natural-text-muted">{O.oranAciklama}</p>
        </Card>

        <Stat
          label={O.tamEtiket}
          value={ozet.eksiksiz}
          hint={`${O.ofTotal(ozet.toplam)} — ${O.tamAciklama}`}
          tone="success"
        />
        <Stat
          label={O.eksikEtiket}
          value={ozet.eksik}
          hint={`${O.ofTotal(ozet.toplam)} — ${O.eksikAciklama}`}
          tone="danger"
        />
        <Stat
          data-testid="evrak-ozet-geciken"
          label={O.gecikenEtiket}
          value={ozet.geciken}
          hint={O.gecikenAciklama}
          tone="danger"
        />
      </div>

      <Card data-print-hidden>
        <CardContent className="flex flex-col justify-between gap-3 pt-6 sm:flex-row sm:items-center">
          <div className="flex flex-col gap-1">
            <p className="text-caption font-semibold text-natural-text-secondary">{O.araclarEtiket}</p>
            <p className="text-caption text-natural-text-muted">{O.araclarAciklama}</p>
          </div>
          <div className="flex flex-col flex-wrap gap-2 sm:flex-row">
            <Button type="button" onClick={() => setRaporYazdir(true)}>
              <Printer size={14} aria-hidden /> {O.yazdirButon}
            </Button>
            <Button type="button" variant="secondary" onClick={() => void kopyala()}>
              <Copy size={14} aria-hidden /> {O.kopyalaButon}
            </Button>
            <Button type="button" variant="secondary" onClick={() => void excelIndir()} loading={excelIndiriliyor}>
              <FileSpreadsheet size={14} aria-hidden /> {O.excelButon}
            </Button>
            {/* G45 Faz 3 Görev 12 (K-G45-11, E34) — matrise checkbox kolonu
                EKLENMEDİ; seçim kümesi eksikliler'in KENDİSİ (yukarıda
                hesaplandı). Eksiği olan öğrenci yoksa düğme devre dışı.
                İnceleme düzeltmesi (Minor #3) — `!orgId` de KAPATIR
                (fail-closed): orgId'siz bir kullanım N tebligatı bassın ama
                log_communication'a hiç yazamasın diye SESSİZCE denetim izi
                bırakmasın. */}
            <Button
              type="button"
              variant="secondary"
              onClick={() => setTopluTebligatYazdir(true)}
              disabled={eksikliler.length === 0 || !orgId}
            >
              <FileText size={14} aria-hidden /> {O.topluTebligatButon(eksikliler.length)}
            </Button>
            {ekEylemler}
          </div>
        </CardContent>
      </Card>

      {raporYazdir ? (
        <div className="hidden print:block" data-print-area>
          <TopluRapor rows={filtreliSatirlar} orgAdi={orgAdi} oran={oranYuzde} filtreOzeti={filtreOzeti} kampusEtiketi={kampusEtiketi} />
        </div>
      ) : null}

      {topluTebligatYazdir ? (
        <div className="hidden print:block" data-print-area>
          {/* Her öğrenci için buildTebligatMetni AYRI çağrılır — metinler
              BİRLEŞTİRİLMEZ, resmi yazı biçimi bozulmaz (brief AYNEN).
              Sondaki sayfa hariç her sayfadan sonra sayfa sonu. */}
          {eksikliler.map(({ row, eksikler }, index) => {
            const isim = `${row.ad} ${row.soyad}`;
            const veliAdi = row.guardianName ?? DOCUMENTS_METIN.modal.belirtilmemis;
            const metin = buildTebligatMetni(orgAdi, veliAdi, isim, eksikler, row.childId);
            return (
              <div
                key={row.childId}
                data-testid="toplu-tebligat-sayfa"
                className={index < eksikliler.length - 1 ? 'break-after-page' : undefined}
              >
                <TebligatYazisiPrint orgAdi={orgAdi} isim={isim} metin={metin} kampusEtiketi={kampusEtiketi} />
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

interface TopluRaporProps {
  rows: DocumentMatrixRow[];
  orgAdi: string;
  oran: number;
  filtreOzeti: string | null;
  kampusEtiketi?: string;
}

function TopluRapor({ rows, orgAdi, oran, filtreOzeti, kampusEtiketi }: TopluRaporProps) {
  const R = DOCUMENTS_METIN.raporYazdir;
  const eksikliler = eksiklilerListesi(rows);

  return (
    <div className="flex flex-col gap-4 p-8">
      <YazdirmaAnteti
        okulAdi={orgAdi}
        belgeAdi={R.baslik}
        kampusEtiketi={kampusEtiketi}
        tarih={formatEvrakTarihi()}
        filtreOzeti={filtreOzeti ?? DOCUMENTS_METIN.filtreOzeti.yok}
      />
      <div className="flex flex-wrap justify-between gap-2 text-caption font-semibold">
        <span>{R.oranEtiketi(oran)}</span>
        <span>{R.toplamEtiketi(eksikliler.length)}</span>
      </div>
      <table className="w-full border-collapse text-left text-caption">
        <thead>
          <tr className="border-b-2 border-natural-border">
            <th className="p-2" scope="col">{R.thSira}</th>
            <th className="p-2" scope="col">{R.thAd}</th>
            <th className="p-2" scope="col">{R.thVeli}</th>
            <th className="p-2" scope="col">{R.thTel}</th>
            <th className="p-2" scope="col">{R.thEksik}</th>
          </tr>
        </thead>
        <tbody>
          {eksikliler.length === 0 ? (
            <tr>
              <td colSpan={5} className="p-4 text-center">
                {R.tumuTamam}
              </td>
            </tr>
          ) : (
            eksikliler.map((item, index) => (
              <tr key={item.row.childId} className="border-b border-natural-border">
                <td className="p-2 font-bold">{index + 1}</td>
                <td className="p-2 font-bold">
                  {item.row.ad} {item.row.soyad}
                </td>
                <td className="p-2">{item.row.guardianName ?? R.belirtilmemis}</td>
                <td className="p-2">{item.row.guardianPhone ? maskeleTelefon(item.row.guardianPhone) : R.belirtilmemis}</td>
                <td className="p-2">{item.eksikler.map((d) => d.etiket).join(', ')}</td>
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
