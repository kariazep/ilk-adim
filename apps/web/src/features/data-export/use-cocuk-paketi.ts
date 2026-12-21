import { useMutation } from '@tanstack/react-query';
import { format } from 'date-fns';
import { toast } from '../../components/ui/toast';
import { workbookIndir } from '../../lib/excel';
import { useSaglikKilidi } from '../masaustu/saglik-kilidi';
import { MASAUSTU_METIN } from '../masaustu/messages';
import { logCocukExport, okuCocukVerisi } from './api';
import { cocukPaketiUret, dosyaAdiSlugla } from './uret';
import { DATA_EXPORT_METIN, mapDataExportError } from './messages';

// features/data-export/use-cocuk-paketi.ts — Y4-1. Çocuk veri paketi (KVKK)
// indirme mutasyonu; çocuk detayının başlık eylemi tüketir. `usePersonelPaketi`
// kalıbı, yalnız Excel.

export interface UseCocukPaketiSonuc {
  indir: (childId: string, ad: string) => void;
  indiriliyor: boolean;
  // Y6-7 envanter 9 — disk şifrelemesi açık değilken (ya da durum henüz okunmadan) `true`: paket sağlık
  // okunmadan iner ve "sağlık bölümü eklenmedi" bildirimi çıkar.
  saglikKilitli: boolean;
}

interface IndirGirdi {
  childId: string;
  ad: string;
  saglikAtla: boolean;
}

// Fail-closed sıra: (1) `logCocukExport` (denetim) — reddedilirse burada
// durur, hiçbir tablo okunmaz ve dosya üretilmez; (2) `okuCocukVerisi`;
// (3) `cocukPaketiUret`; (4) `workbookIndir` (dosya adı eki İstanbul günü).
export function useCocukPaketi(organizationId: string, okulAdi: string): UseCocukPaketiSonuc {
  const saglikKilidi = useSaglikKilidi();
  const saglikKilitli = saglikKilidi.yukleniyor || saglikKilidi.kilitli;
  const mutation = useMutation({
    mutationFn: async ({ childId, ad, saglikAtla }: IndirGirdi) => {
      await logCocukExport({ organizationId, childId });

      const veri = saglikAtla
        ? await okuCocukVerisi(organizationId, childId, { saglikAtla: true })
        : await okuCocukVerisi(organizationId, childId);
      const tarih = format(new Date(), 'dd.MM.yyyy HH:mm');
      const kapak = { okulAdi, tarih, cocukAdi: ad };
      const workbook = saglikAtla
        ? await cocukPaketiUret(veri, kapak, { saglikAtla: true })
        : await cocukPaketiUret(veri, kapak);
      await workbookIndir(workbook, DATA_EXPORT_METIN.cocukPaketi.dosyaAdi(dosyaAdiSlugla(ad)));
    },
    onSuccess: (_sonuc, { saglikAtla }) => {
      toast.success(DATA_EXPORT_METIN.cocukPaketi.basari);
      if (saglikAtla) toast.info(MASAUSTU_METIN.diskSifreleme.saglikEklenmedi);
    },
    onError: (error) => {
      toast.error(mapDataExportError(error));
    },
  });

  return {
    indir: (childId, ad) => mutation.mutate({ childId, ad, saglikAtla: saglikKilitli }),
    indiriliyor: mutation.isPending,
    saglikKilitli,
  };
}
