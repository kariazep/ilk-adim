import { useState } from 'react';
import { FileSpreadsheet } from 'lucide-react';
import { DRIVER_STATUS_VALUES } from '@shared/drivers';
import { Card, CardContent } from '../../../components/ui/card';
import { Stat } from '../../../components/ui/stat';
import { Button } from '../../../components/ui/button';
import { toast } from '../../../components/ui/toast';
import { xlsxIndir, type ExcelKolon } from '../../../lib/excel';
import { kampusCiktiEtiketi } from '../../locations/filter';
import type { LocationRow } from '../../locations/api';
import { ozetSayilari, type DriverRow } from '../api';
import { DRIVERS_METIN } from '../messages';

// features/drivers/components/sofor-ozet-kartlari.tsx — G21 Faz 5-A:
// evrak-ozet.tsx EvrakOzet ızgarası (iki Stat + bir araçlar Card'ı, `md:grid-
// cols-3` — evrak-ozet'in dördüncü kartı burada YOK, TC arama alanı gibi
// yalnız iki sayaç + tek buton var). Yazdır/Kopyala YOK (kapsamda değil).
export interface SoforOzetKartlariProps {
  rows: DriverRow[];
  locations: LocationRow[];
  activeLocationId: string;
  orgAdi: string;
}

function bugunTarihMetni(): string {
  return new Intl.DateTimeFormat('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date());
}

// ISO 'YYYY-AA-GG' → UTC gece yarısı Date — YALNIZ Excel hücresi için: exceljs
// seri tarihi UTC'den hesaplar (25569 + getTime / 86400000); yerel gece yarısı
// İstanbul'da (UTC+3) önceki günün 21:00 UTC'sidir ve Excel'de BİR GÜN GERİ
// görünürdü. finans-excel.ts takvimGunuUtc İLE AYNI ilke. Ekran ve DatePicker
// tarafındaki date-utils.ts kuralı (ISO metin yerel bileşenlerle kurulur) DEĞİŞMEDİ.
export function toExcelTarih(value: string | null): Date | null {
  if (!value) return null;
  const [year, month, day] = value.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

// DRIVER_STATUS_VALUES'tan türetilmiş etiket haritası — @shared/drivers'ın
// slug/etiket üçlüsü TEK KAYNAK, burada ayrı bir Türkçe kopya AÇILMAZ.
const DRIVER_STATUS_ETIKET: Record<string, string> = Object.fromEntries(
  DRIVER_STATUS_VALUES.map((v) => [v.slug, v.etiket]),
);

const EXCEL_KOLONLARI: ExcelKolon<DriverRow>[] = [
  { baslik: DRIVERS_METIN.liste.kolonlar.ad, tip: 'metin', deger: (r) => r.name },
  { baslik: DRIVERS_METIN.liste.kolonlar.telefon, tip: 'metin', deger: (r) => r.phone },
  // TC kolonunda ham değer ASLA — nationalIdMasked sunucudan gelen maskeli
  // değerdir; revealDriverNationalId bu bileşende ÇAĞRILMAZ.
  { baslik: DRIVERS_METIN.liste.kolonlar.tc, tip: 'metin', deger: (r) => r.nationalIdMasked },
  {
    baslik: DRIVERS_METIN.liste.kolonlar.durum,
    tip: 'metin',
    deger: (r) => DRIVER_STATUS_ETIKET[r.status] ?? r.status,
  },
  { baslik: DRIVERS_METIN.excel.kolonEhliyet, tip: 'tarih', deger: (r) => toExcelTarih(r.licenseExpiresAt) },
  { baslik: DRIVERS_METIN.excel.kolonSrc, tip: 'tarih', deger: (r) => toExcelTarih(r.srcExpiresAt) },
  { baslik: DRIVERS_METIN.excel.kolonPsikoteknik, tip: 'tarih', deger: (r) => toExcelTarih(r.psychoExpiresAt) },
  { baslik: DRIVERS_METIN.liste.kolonlar.rotalar, tip: 'metin', deger: (r) => r.routeNames.join(', ') },
  { baslik: DRIVERS_METIN.excel.kolonFirma, tip: 'metin', deger: (r) => r.company },
  { baslik: DRIVERS_METIN.excel.kolonSozlesmeBitis, tip: 'tarih', deger: (r) => toExcelTarih(r.contractEnd) },
];

export function SoforOzetKartlari({ rows, locations, activeLocationId, orgAdi }: SoforOzetKartlariProps) {
  const [excelIndiriliyor, setExcelIndiriliyor] = useState(false);
  const { suresiDolmus, yaklasan } = ozetSayilari(rows);
  const O = DRIVERS_METIN.ozet;

  async function excelIndir() {
    setExcelIndiriliyor(true);
    try {
      const kampusEtiketi = kampusCiktiEtiketi(locations, activeLocationId);
      await xlsxIndir<DriverRow>({
        dosyaAdiGovdesi: 'sofor-listesi',
        sayfaAdi: DRIVERS_METIN.liste.baslik,
        baslikSatirlari: [DRIVERS_METIN.excel.raporAdi, orgAdi, kampusEtiketi, bugunTarihMetni()].filter(
          Boolean,
        ) as string[],
        kolonlar: EXCEL_KOLONLARI,
        satirlar: rows,
      });
    } catch {
      toast.error(DRIVERS_METIN.hata.genel);
    } finally {
      setExcelIndiriliyor(false);
    }
  }

  return (
    // G93-E (Görev B2) — `print:hidden` yerine `data-print-govde`: ekran
    // içeriği (istatistik kartları + Excel düğmesi), yazdırma alanı
    // mount'luyken print.css `:has` kuralı gizler; alan yokken basılır
    // (Excel düğmesi zaten ayrı bir `<button>` kuralıyla yazdırmada gizli).
    <div className="grid grid-cols-1 gap-4 md:grid-cols-3" data-print-govde data-testid="sofor-ozet-kartlari">
      <Stat label={O.suresiDolmus} value={suresiDolmus} tone="danger" />
      <Stat label={O.yaklasan} value={yaklasan} tone="warning" />
      <Card>
        <CardContent className="flex h-full flex-col justify-center gap-3 pt-6">
          <Button type="button" variant="secondary" onClick={() => void excelIndir()} loading={excelIndiriliyor}>
            <FileSpreadsheet size={14} aria-hidden /> {DRIVERS_METIN.excel.butonEtiketi}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
