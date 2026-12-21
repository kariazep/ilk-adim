// apps/web/src/features/transport/disa-aktarim.ts — G109 T11: servis güzergâhları listesinin
// "Dışa aktar" tanımı (Servis Listesi). Tek tanım → Excel / CSV / PDF raporu
// (components/ui/disa-aktar-menusu.tsx üç çıktıyı bu tanımdan türetir); rota yalnız
// `servisTanimiOlustur`u çağırır, menü üretimi yönetir.
//
// Kapsam: ekrandaki güzergâhlar (seçili kampüs) ve onlara atanmış öğrenciler. Güzergâh listesi
// ve öğrenci havuzu iki ayrı sorguda ve sayfalamasız okunduğundan satırlar ekrandan HAZIR
// gelir; satır kaynağı ağ çağrısı yapmaz. Çıktı güzergâh × öğrenci düzleşmesidir: her atanmış
// öğrenci kendi satırında güzergâh bilgisini tekrarlar, öğrencisiz güzergâh tek satırdır.
//
// İletişim bilgisi sınırı: şoför telefonu ekranda maskesiz göründüğü için (spec D7) dosyada
// vardır. Öğrenci ve veli iletişim bilgisi bu dosyadaki HİÇBİR sütunda yoktur.
import type { ExcelKolon } from '../../lib/excel';
import type { DisaAktarimTanimi } from '../../lib/disa-aktarim';
import { rotayaAtanmisCocuklar, type ServiceRouteRow, type TransportChildRow } from './api';
import { TRANSPORT_METIN } from './messages';

export interface ServisSatiri {
  route: ServiceRouteRow;
  child: TransportChildRow | null;
}

export interface ServisTanimArgs {
  okulAdi: string;
  logoUrl: string | null;
  kampusEtiketi: string | undefined;
  routes: ServiceRouteRow[];
  children: TransportChildRow[];
}

// Düzleştirme girdi sırasını korur (sıralama yapılmaz): önce güzergâh sırası, sonra o
// güzergâha atanmış öğrencilerin sırası. Atanmamış (routeId null) ya da listede olmayan bir
// güzergâha bağlı öğrenci hiçbir satıra girmez; öğrencisi olmayan güzergâh `child: null` ile
// TEK satır olur (güzergâh raporda kaybolmaz).
export function servisSatirlariOlustur(routes: ServiceRouteRow[], children: TransportChildRow[]): ServisSatiri[] {
  return routes.flatMap((route): ServisSatiri[] => {
    const atananlar = rotayaAtanmisCocuklar(children, route.id);
    return atananlar.length === 0
      ? [{ route, child: null }]
      : atananlar.map((child) => ({ route, child }));
  });
}

// Sütun sırası = TRANSPORT_METIN.disaAktar.kolonlar anahtar sırası.
export function servisKolonlari(): ExcelKolon<ServisSatiri>[] {
  const M = TRANSPORT_METIN.disaAktar;
  return [
    { baslik: M.kolonlar.guzergah, deger: (s) => s.route.name, tip: 'metin' },
    { baslik: M.kolonlar.plaka, deger: (s) => s.route.plate ?? '', tip: 'metin' },
    { baslik: M.kolonlar.sofor, deger: (s) => s.route.driverName ?? TRANSPORT_METIN.liste.soforYok, tip: 'metin' },
    { baslik: M.kolonlar.soforTelefonu, deger: (s) => s.route.phone ?? '', tip: 'metin' },
    { baslik: M.kolonlar.kapasite, deger: (s) => s.route.capacity, tip: 'sayi' },
    {
      baslik: M.kolonlar.ogrenci,
      deger: (s) => (s.child ? `${s.child.firstName} ${s.child.lastName}` : ''),
      tip: 'metin',
    },
    {
      baslik: M.kolonlar.durum,
      deger: (s) => TRANSPORT_METIN.liste.durum[s.route.active ? 'active' : 'inactive'],
      tip: 'metin',
    },
  ];
}

export function servisTanimiOlustur(args: ServisTanimArgs): DisaAktarimTanimi<ServisSatiri> {
  const M = TRANSPORT_METIN.disaAktar;
  return {
    belgeAdi: M.belgeAdi,
    dosyaAdiGovdesi: M.dosyaAdiGovdesi,
    okulAdi: args.okulAdi,
    logoUrl: args.logoUrl,
    kampusEtiketi: args.kampusEtiketi,
    filtreOzeti: args.kampusEtiketi ? `${M.filtre.kampus}: ${args.kampusEtiketi}` : null,
    kolonlar: servisKolonlari(),
    satirlariGetir: async () => ({ satirlar: servisSatirlariOlustur(args.routes, args.children) }),
    // Özet, PDF tablosuyla çelişmesin diye KENDİ satırlarından hesaplanır: güzergâh = farklı
    // güzergâh sayısı (öğrenci başına tekrarlanan satırlar bir kez sayılır), taşınan = öğrenci
    // taşıyan satır sayısı.
    ozetOlustur: (satirlar) => [
      { etiket: M.ozet.guzergah, deger: String(new Set(satirlar.map((s) => s.route.id)).size) },
      { etiket: M.ozet.tasinan, deger: String(satirlar.filter((s) => s.child !== null).length) },
    ],
  };
}
