import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { StaffImportRpcRow } from '@shared/staff-import';
import { staffKeys, importStaff } from '../api';
import { STAFF_MEMBERS_METIN, mapPersonelError } from '../messages';
import { toast } from '../../../components/ui/toast';
import type { AdimTanimi } from '../../../components/ui/adim-patikasi';
import { useLocations } from '../../../hooks/use-locations';
import type { LocationRow } from '../../locations/api';
import { kampusSecimiZorunlu, kampusVarsayilani } from '../../locations/filter';
import { dosyayiAyristir } from './ayristir';
import { satirlariDogrula, sunucuSonucunuBirlestir, ozetHesapla, iceAktarKilidi, type IceAktarOzeti, type IceAktarKilitSebebi } from './dogrula';
import type { IceAktarDurumu, StaffImportDenemeSonucu, StaffImportYazmaSonucu } from './tipler';

// features/staff-members/import/use-ice-aktar.ts — G85-B (Dalga B, görev
// kartı adım 5). children/import/use-ice-aktar.ts'in (G64/G85-A) SADELEŞTİRİLMİŞ
// ikizi — PARTİ YOK, GÜNCELLE YOK, İDEMPOTENCY-KEY YOK (import_staff
// RPC'si tek çağrıda hepsi-ya-hiç yazar, arayüz notunda idempotency anahtarı
// YOK). Sihirbazın DURUM MAKİNESİ: dosya seçimi → istemci doğrulaması
// (ayristir/dogrula, bu görev kartının kendi dosyaları) → sunucu önizlemesi
// (import_staff RPC, dry_run) → yazma → sonuç.
//
// KAMPÜS (G114 Koşu D, C15 / KK17): birden çok AKTİF kampüslü okulda içe aktarılan personelin
// kampüsü seçilir (`kampus`/`setKampus`) ve hem önizlemeye (dry_run) hem yazmaya `locationId` olarak
// gider; tek aktif kampüste seçim yoktur ve yüke anahtar konmaz. Kampüs kilidi (`kampusEksik`)
// dogrula.ts:iceAktarKilidi'nin DIŞINDA hesaplanır — o işlev yalnız satır özetine bakar, imzası
// ve anlamı DEĞİŞMEZ.

const BASLANGIC_DURUMU: IceAktarDurumu = { adim: 1, satirlar: [] };

export interface UseIceAktarSonucu {
  durum: IceAktarDurumu;
  dosyaSec(file: File): Promise<void>;
  sifirla(): void;
  iceAktar(): void;
  kilit: IceAktarKilitSebebi | null;
  ozet: IceAktarOzeti;
  kalanKota: number | null;
  denemeYukleniyor: boolean;
  denemeHatasi: boolean;
  denemeyiYenile(): void;
  yaziliyor: boolean;
  adimlar: AdimTanimi[];
  // G114 Koşu D — kampüs: seçici yalnız `kampusZorunlu` iken çizilir; `kampus` seçili kampüs ('' =
  // seçilmedi), `kampusSecenekleri` yalnız AKTİF kampüsler, `kampusEksik` zorunlu ama seçilmemiş.
  kampusZorunlu: boolean;
  kampus: string;
  setKampus(kampusId: string): void;
  kampusSecenekleri: LocationRow[];
  kampusEksik: boolean;
}

export function useIceAktar(organizationId: string): UseIceAktarSonucu {
  const queryClient = useQueryClient();
  const [durum, setDurum] = useState<IceAktarDurumu>(BASLANGIC_DURUMU);

  // Kampüs (G114 Koşu D, C15 / KK17): `null` = kullanıcı henüz seçmedi → seçili kampüs aktifse o
  // önerilir ('Tüm kampüsler' görünümünde öneri yok). Tek aktif kampüste her şey boş kalır.
  const { locations, activeLocationId } = useLocations();
  const kampusZorunlu = kampusSecimiZorunlu(locations);
  const kampusSecenekleri = locations.filter((l) => l.isActive);
  const [kampusSecimi, setKampusSecimi] = useState<string | null>(null);
  const kampus = kampusZorunlu ? (kampusSecimi ?? kampusVarsayilani(locations, activeLocationId)) : '';
  const kampusEksik = kampusZorunlu && kampus === '';
  // Yük parçası: kampüs yoksa anahtar HİÇ konmaz (importStaff de boş dizeyi atlar).
  const kampusYuku = kampus === '' ? {} : { locationId: kampus };

  // İstemci doğrulaması geçen (rpc üretilmiş) satırlar — yalnız bunlar
  // sunucuya (dry_run VE gerçek yazma) gönderilir.
  const gecerliSatirlar = durum.satirlar.filter((satir) => satir.rpc);

  const denemeQuery = useQuery({
    // DİKKAT — anahtar BİLİNÇLİ OLARAK `staffKeys.list(orgId)`
    // (`['org', orgId, 'staff-members', 'list']`) ÖNEKİYLE ÇAKIŞMAZ: 3.
    // parça 'staff-import-deneme' — children/import/use-ice-aktar.ts'teki
    // AYNI gerekçe (yazma başarısında invalidateQueries'in bu önizleme
    // sorgusunu YANLIŞLIKLA da geçersiz saymaması).
    // G114 Koşu D — seçili kampüs anahtara girer: sunucu dry_run'da da kampüs erişimini denetler
    // (erişilemeyen kampüs → yetkisiz), kampüs değişince önizleme yeni kampüsle yeniden istenir.
    queryKey: ['org', organizationId, 'staff-import-deneme', durum.dosyaAdi, durum.satirlar.length, kampus],
    queryFn: async (): Promise<StaffImportDenemeSonucu> => {
      const rows = gecerliSatirlar.map((satir) => satir.rpc as StaffImportRpcRow);
      return (await importStaff(organizationId, { dryRun: true, rows, ...kampusYuku })) as StaffImportDenemeSonucu;
    },
    enabled: gecerliSatirlar.length > 0,
    retry: false,
  });

  // Deneme (dry_run) başarıyla dönünce istemci satırlarıyla SUNUCUNUN sonucu
  // birleştirilir (dogrula.ts). `onceki.deneme` referans eşitliğiyle
  // korunur ki AYNI sorgu sonucu ikinci kez işlenip sonsuz render döngüsüne
  // girilmesin (children/import/use-ice-aktar.ts'teki AYNI gerekçe).
  useEffect(() => {
    if (!denemeQuery.data) return;
    setDurum((onceki) => {
      if (onceki.deneme === denemeQuery.data) return onceki;
      return {
        ...onceki,
        deneme: denemeQuery.data,
        satirlar: sunucuSonucunuBirlestir(onceki.satirlar, denemeQuery.data),
      };
    });
  }, [denemeQuery.data]);

  const yazmaMutasyonu = useMutation({
    mutationFn: async (): Promise<StaffImportYazmaSonucu> => {
      const rows = durum.satirlar
        .filter((satir) => satir.durum === 'hazir')
        .map((satir) => satir.rpc as StaffImportRpcRow);
      return (await importStaff(organizationId, { dryRun: false, rows, ...kampusYuku })) as StaffImportYazmaSonucu;
    },
    onSuccess: (sonuc) => {
      setDurum((onceki) => ({ ...onceki, adim: 3, sonuc }));
      void queryClient.invalidateQueries({ queryKey: staffKeys.list(organizationId) });
    },
    onError: (hata) => {
      toast.error(mapPersonelError(hata));
    },
  });

  async function dosyaSec(file: File): Promise<void> {
    const sonuc = await dosyayiAyristir(file);
    if (sonuc.tur === 'hata') {
      setDurum({
        adim: 2,
        dosyaAdi: file.name,
        dosyaHatasi: { kod: sonuc.kod, eksikBasliklar: sonuc.eksikBasliklar },
        satirlar: [],
      });
      return;
    }
    const satirlar = satirlariDogrula(sonuc.satirlar);
    setDurum({ adim: 2, dosyaAdi: file.name, satirlar });
  }

  function sifirla(): void {
    yazmaMutasyonu.reset();
    setDurum(BASLANGIC_DURUMU);
  }

  const ozet = ozetHesapla(durum.satirlar);
  const kalanKota = durum.deneme?.kota.kalan ?? null;
  const kilit = iceAktarKilidi(ozet);

  function iceAktar(): void {
    if (kilit !== null || kampusEksik) return;
    yazmaMutasyonu.mutate();
  }

  function denemeyiYenile(): void {
    void denemeQuery.refetch();
  }

  const M = STAFF_MEMBERS_METIN.iceAktar.adimlar;
  const adimlar: AdimTanimi[] = [
    { id: 'sablon', etiket: M.sablon, durum: durum.adim === 1 ? 'sirada' : 'tamam' },
    {
      id: 'yukle',
      etiket: M.yukle,
      durum: durum.adim === 2 ? 'sirada' : durum.adim === 3 ? 'tamam' : 'bekliyor',
    },
    { id: 'sonuc', etiket: M.sonuc, durum: durum.adim === 3 ? 'tamam' : 'bekliyor' },
  ];

  return {
    durum,
    dosyaSec,
    sifirla,
    iceAktar,
    kilit,
    ozet,
    kalanKota,
    denemeYukleniyor: denemeQuery.isLoading,
    denemeHatasi: denemeQuery.isError,
    denemeyiYenile,
    yaziliyor: yazmaMutasyonu.isPending,
    adimlar,
    kampusZorunlu,
    kampus,
    setKampus: setKampusSecimi,
    kampusSecenekleri,
    kampusEksik,
  };
}
