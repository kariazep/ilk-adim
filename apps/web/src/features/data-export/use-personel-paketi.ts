import { useMutation } from '@tanstack/react-query';
import { format } from 'date-fns';
import { toast } from '../../components/ui/toast';
import { workbookIndir } from '../../lib/excel';
import { logStaffExport, okuPersonelVerisi } from './api';
import { personelPaketiUret, dosyaAdiSlugla } from './uret';
import { DATA_EXPORT_METIN, mapDataExportError } from './messages';

// features/data-export/use-personel-paketi.ts — G69-C/B Görev 2(a) (Sonnet-B;
// spec docs/superpowers/specs/2026-09-18-g69-veri-disa-aktarma-design.md §3
// K5). `usePersonelPaketi` — personel veri paketi indirme mutasyonu; tüketicisi
// personel listesi eylemidir. SORGU İÇERMEZ, yalnız `useMutation`. (Y5-3b:
// hesabı personel kaydına bağlayan kolon kalktığı için profil sayfasındaki
// "Verilerim" kartı ve onun kendi-kayıt sorgusu kalktı.)

export type PersonelPaketiBicimi = 'xlsx' | 'json';

export interface UsePersonelPaketiSonuc {
  indir: (staffId: string, ad: string, bicim: PersonelPaketiBicimi) => void;
  indiriliyor: boolean;
  aktifStaffId: string | null;
}

interface IndirGirdi {
  staffId: string;
  ad: string;
  bicim: PersonelPaketiBicimi;
}

// lib/indir.ts `blobIndir` İLE AYNI Blob + `a[download]`
// indirme kalıbı — o tarihte (G69) `lib/`e YENİ bir yardımcı dosya AÇILMADI (görev kartı
// yasağı), bu yüzden hook-İÇİ küçük bir fonksiyon olarak kalır.
function jsonIndir(json: string, dosyaAdiGovdesi: string): void {
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${dosyaAdiGovdesi}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

// ════════════════════════════════════════════════════════════════════
// usePersonelPaketi — fail-closed sıra (G26 D3/D4 kalıbı, spec §1 AYNEN):
// (1) `logStaffExport` (denetim) — REDDEDİLİRSE burada durur,
//     `okuPersonelVerisi`/`personelPaketiUret`/indirme HİÇ ÇAĞRILMAZ (await
//     zinciri kendiliğinden fail-closed'dır); (2) `okuPersonelVerisi`;
// (3) `personelPaketiUret`; (4) bicime göre xlsx (`workbookIndir`) ya da
// json (yukarıdaki `jsonIndir`) indirilir.
// ════════════════════════════════════════════════════════════════════
export function usePersonelPaketi(organizationId: string, okulAdi: string): UsePersonelPaketiSonuc {
  const mutation = useMutation({
    mutationFn: async ({ staffId, ad, bicim }: IndirGirdi) => {
      await logStaffExport({ organizationId, staffId });

      const veri = await okuPersonelVerisi(organizationId, staffId);
      // G69 Dalga D-1 (F-2) — ham "YYYY-MM-DD" DEĞİL, Türkçe okunur biçim
      // (yalnız Kapak sayfasındaki `tarih` içindir — dosya adı eki
      // `workbookIndir` tarafında AYRI üretilir, buraya DOKUNULMADI).
      const tarih = format(new Date(), 'dd.MM.yyyy HH:mm');
      const { workbook, json } = await personelPaketiUret(veri, { okulAdi, tarih, personelAdi: ad });
      // G69 Dalga D-1 (F-4) — dosya adı artık Türkçe karakter/boşluk TAŞIMAZ.
      const dosyaAdiGovdesi = DATA_EXPORT_METIN.personelPaketi.dosyaAdi(dosyaAdiSlugla(ad));

      if (bicim === 'xlsx') {
        await workbookIndir(workbook, dosyaAdiGovdesi);
      } else {
        jsonIndir(json, dosyaAdiGovdesi);
      }
    },
    onSuccess: () => {
      toast.success(DATA_EXPORT_METIN.personelPaketi.basari);
    },
    onError: (error) => {
      toast.error(mapDataExportError(error));
    },
  });

  return {
    indir: (staffId, ad, bicim) => mutation.mutate({ staffId, ad, bicim }),
    indiriliyor: mutation.isPending,
    // Personel listesinde AYNI anda görünen birden çok satırdan yalnız
    // TIKLANAN satırın düğmesi kilitlensin diye (görev kartı adım 5 kabulü) —
    // `mutation.variables` yalnız istek sürerken doludur.
    aktifStaffId: mutation.isPending ? (mutation.variables?.staffId ?? null) : null,
  };
}
