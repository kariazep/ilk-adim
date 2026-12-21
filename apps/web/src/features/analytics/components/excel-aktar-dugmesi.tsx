import { useState } from 'react';
import { FileDown } from 'lucide-react';
import { Button } from '../../../components/ui/button';
import { toast } from '../../../components/ui/toast';
import { bosWorkbook, sayfaEkle, workbookIndir, type ExcelKolon } from '../../../lib/excel';
import { ANALYTICS_METIN } from '../messages';

// features/analytics/components/excel-aktar-dugmesi.tsx — G87 Dalga B
// Sonnet-A (plan "Arayüzler", spec §0 K12). `BlokKabugu`nun sağ üst köşesine
// yerleşen çok-sayfalı Excel dışa aktarma düğmesi — `lib/excel.ts`
// `bosWorkbook()` + `sayfaEkle()` × n + `workbookIndir()` bileşimi
// (`features/health/components/saglik-istatistik.tsx:excelIndir` İLE AYNI
// useState + try/catch/finally + `Button`'un `loading` prop'u kalıbı —
// asenkron indirme hatası SESSİZCE YUTULMAZ, çift tıklamaya KAPALIDIR).
export interface ExcelSayfa {
  sayfaAdi: string;
  baslikSatirlari: string[];
  kolonlar: ExcelKolon<Record<string, string | number | null>>[];
  satirlar: Record<string, string | number | null>[];
}

export interface ExcelAktarDugmesiProps {
  dosyaAdiGovdesi: string;
  sayfalar: ExcelSayfa[];
  etiket?: string;
}

export function ExcelAktarDugmesi({ dosyaAdiGovdesi, sayfalar, etiket }: ExcelAktarDugmesiProps) {
  const [calisiyor, setCalisiyor] = useState(false);

  async function indir() {
    setCalisiyor(true);
    try {
      const workbook = await bosWorkbook();
      sayfalar.forEach((sayfa) => sayfaEkle(workbook, sayfa));
      await workbookIndir(workbook, dosyaAdiGovdesi);
    } catch {
      toast.error(ANALYTICS_METIN.durum.hata);
    } finally {
      setCalisiyor(false);
    }
  }

  return (
    <Button type="button" variant="secondary" onClick={() => void indir()} loading={calisiyor}>
      <FileDown size={14} aria-hidden /> {etiket ?? ANALYTICS_METIN.excel.dugme}
    </Button>
  );
}
