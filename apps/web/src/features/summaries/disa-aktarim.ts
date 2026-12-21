// apps/web/src/features/summaries/disa-aktarim.ts — G109 T14 + T15: Personel ve Sınıf Özeti ile
// Veli ve Aidat Takibi ekranlarının "Dışa aktar" tanımları. Tek tanım → Excel / CSV / PDF raporu
// (components/ui/disa-aktar-menusu.tsx üç çıktıyı bu tanımdan türetir); rotalar yalnız
// `ogretmenOzetTanimiOlustur` / `veliOzetTanimiOlustur`u çağırır, menü üretimi yönetir.
//
// Personel ve Sınıf Özeti: ekrandaki "Sınıf Durumu" tablosuyla aynı satırlar (sınıf başına
// öğretmen, geldi / izinli / yok sayıları, günlük rapor durumu); kadro ve bekleyen mazeret
// sayıları PDF özet bloğuna girer. Veli ve Aidat Takibi: ekrandaki ölçüt kartları (kayıtlı veli,
// fotoğraf izni, aidat) ölçüt / değer çiftleri olarak dökülür — ekranda zaten görünen sayılar,
// ek sorgu yok. İki tanım da satırları ekrandan HAZIR alır; satır kaynağı ağ çağrısı yapmaz.
//
// Kişisel veri sınırı: bu dosyada kişiye ait iletişim bilgisi hiçbir sütunda yoktur; Personel ve
// Sınıf Özeti yalnız öğretmen adını, Veli ve Aidat Takibi yalnız toplam sayıları ve oranları
// dışarı çıkarır.
import type { ExcelKolon } from '../../lib/excel';
import { bugunGgAaYyyy, type DisaAktarimTanimi } from '../../lib/disa-aktarim';
import type { SinifSatiri } from './hesaplar';
import { SUMMARIES_METIN } from './messages';

export interface OgretmenOzetTanimArgs {
  okulAdi: string;
  logoUrl: string | null;
  kampusEtiketi: string | undefined;
  satirlar: SinifSatiri[];
  gorevdeSayisi: number;
  bekleyenMazeret: number;
}

// Sütun sırası ekrandaki tabloyla aynıdır (Öğretmen · Sınıf · Geldi · İzinli · Yok · Günlük
// Rapor). Başlıklar, "öğretmen atanmamış" metni ve rapor durumu etiketleri ekranla tek kaynaktan
// gelir (SUMMARIES_METIN.ogretmen.tablo).
export function ogretmenOzetKolonlari(): ExcelKolon<SinifSatiri>[] {
  const T = SUMMARIES_METIN.ogretmen.tablo;
  return [
    { baslik: T.kolonlar.ogretmen, deger: (s) => s.ogretmenAdi || T.ogretmenYok, tip: 'metin' },
    { baslik: T.kolonlar.sinif, deger: (s) => s.className, tip: 'metin' },
    { baslik: T.kolonlar.geldi, deger: (s) => s.gelenSayisi, tip: 'sayi' },
    { baslik: T.kolonlar.izinli, deger: (s) => s.izinliSayisi, tip: 'sayi' },
    { baslik: T.kolonlar.yok, deger: (s) => s.yokSayisi, tip: 'sayi' },
    {
      baslik: T.kolonlar.gunlukRapor,
      deger: (s) => (s.raporYazildiMi ? T.raporYazildi : T.raporYazilmadi),
      tip: 'metin',
    },
  ];
}

// Ekran BUGÜN odaklıdır (tarih seçici yok): süzgeç özeti raporun hangi güne ait olduğunu söyler,
// kampüs seçiliyse (ya da çok kampüslü okulda "Tüm kampüsler") kapsamı da ekler.
export function ogretmenOzetTanimiOlustur(args: OgretmenOzetTanimArgs): DisaAktarimTanimi<SinifSatiri> {
  const M = SUMMARIES_METIN.disaAktar.ogretmen;
  const tarih = `${M.filtre.tarih}: ${bugunGgAaYyyy()}`;
  return {
    belgeAdi: M.belgeAdi,
    dosyaAdiGovdesi: M.dosyaAdiGovdesi,
    okulAdi: args.okulAdi,
    logoUrl: args.logoUrl,
    kampusEtiketi: args.kampusEtiketi,
    filtreOzeti: args.kampusEtiketi ? `${tarih} · ${M.filtre.kampus}: ${args.kampusEtiketi}` : tarih,
    kolonlar: ogretmenOzetKolonlari(),
    satirlariGetir: async () => ({ satirlar: args.satirlar }),
    ozetOlustur: () => [
      { etiket: M.ozet.gorevde, deger: String(args.gorevdeSayisi) },
      { etiket: M.ozet.bekleyenMazeret, deger: String(args.bekleyenMazeret) },
    ],
  };
}

// Veli ve Aidat Takibi'nin tek tablosu: bir ölçüt adı ve onun ekrandaki değeri.
export interface OlcutSatiri {
  olcut: string;
  deger: string;
}

export interface VeliOzetSatirlariArgs {
  veliSayisi: number;
  kvkkBekleyenSayisi: number;
  aidatGuncelOrani: number | null;
}

// Üç satır, ekrandaki kart sırasıyla (Y4-5a: okuma oranı satırı, Y4-8 F11: davet satırı kalktı).
// Oran ekrandaki ölçüt kartıyla (veli-ozet-bloklari.tsx) BİREBİR yazılır: hesaplanamıyorsa (null)
// "—", değilse `%N` — `sayiyiBicimle` kullanılmaz.
export function veliOzetSatirlari(args: VeliOzetSatirlariArgs): OlcutSatiri[] {
  const M = SUMMARIES_METIN.disaAktar.veli;
  const oran = (deger: number | null) => (deger === null ? M.hesaplanamadi : `%${deger}`);
  return [
    { olcut: M.olcut.veliSayisi, deger: String(args.veliSayisi) },
    { olcut: M.olcut.kvkkBekleyen, deger: String(args.kvkkBekleyenSayisi) },
    { olcut: M.olcut.aidatGuncel, deger: oran(args.aidatGuncelOrani) },
  ];
}

export function veliOzetKolonlari(): ExcelKolon<OlcutSatiri>[] {
  const K = SUMMARIES_METIN.disaAktar.veli.kolonlar;
  return [
    { baslik: K.olcut, deger: (s) => s.olcut, tip: 'metin' },
    { baslik: K.deger, deger: (s) => s.deger, tip: 'metin' },
  ];
}

export interface VeliOzetTanimArgs {
  okulAdi: string;
  logoUrl: string | null;
  kampusEtiketi: string | undefined;
  satirlar: OlcutSatiri[];
}

export function veliOzetTanimiOlustur(args: VeliOzetTanimArgs): DisaAktarimTanimi<OlcutSatiri> {
  const M = SUMMARIES_METIN.disaAktar.veli;
  return {
    belgeAdi: M.belgeAdi,
    dosyaAdiGovdesi: M.dosyaAdiGovdesi,
    okulAdi: args.okulAdi,
    logoUrl: args.logoUrl,
    kampusEtiketi: args.kampusEtiketi,
    filtreOzeti: args.kampusEtiketi ? `${M.filtre.kampus}: ${args.kampusEtiketi}` : null,
    kolonlar: veliOzetKolonlari(),
    satirlariGetir: async () => ({ satirlar: args.satirlar }),
  };
}
