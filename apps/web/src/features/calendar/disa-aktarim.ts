// apps/web/src/features/calendar/disa-aktarim.ts — G109 T13: takvimin "Dışa aktar" tanımı.
// Tek tanım → Excel / CSV / PDF raporu (components/ui/disa-aktar-menusu.tsx üç çıktıyı bu
// tanımdan türetir); rota yalnız `takvimTanimiOlustur`u çağırır, menü üretimi yönetir.
//
// Kapsam: ekranda o an görünen etkinlikler — tür sekmesinden ve aramadan geçenler, seçili
// kampüsün kayıtları. Etkinlikler tek sorguda ve sayfalamasız okunduğundan satırlar ekrandan
// HAZIR gelir; satır kaynağı ağ çağrısı yapmaz.
//
// Kişisel veri sınırı: bir etkinlik yalnız başlık, tarih, tür, yer, açıklama ve kaynak taşır;
// kişiye ait iletişim bilgisi bu dosyadaki hiçbir sütunda yoktur (kaydı oluşturanın kimliği de
// çıktıya girmez).
import type { ExcelKolon } from '../../lib/excel';
import type { DisaAktarimTanimi } from '../../lib/disa-aktarim';
import type { EventRow } from './api';
import { CALENDAR_METIN, EVENT_TYPE_LABELS } from './messages';

export interface TakvimTanimArgs {
  okulAdi: string;
  logoUrl: string | null;
  kampusEtiketi: string | undefined;
  events: EventRow[];
  turEtiketi: string | null;
  arama: string;
}

// Sütun sırası = CALENDAR_METIN.disaAktar.kolonlar anahtar sırası.
export function takvimKolonlari(): ExcelKolon<EventRow>[] {
  const M = CALENDAR_METIN.disaAktar;
  return [
    // 'YYYY-AA-GG' → UTC gece yarısı: Excel ve CSV bunu aynı takvim günü olarak yazar.
    { baslik: M.kolonlar.tarih, deger: (e) => new Date(e.eventDate), tip: 'tarih' },
    { baslik: M.kolonlar.baslik, deger: (e) => e.title, tip: 'metin' },
    { baslik: M.kolonlar.tur, deger: (e) => EVENT_TYPE_LABELS[e.type], tip: 'metin' },
    { baslik: M.kolonlar.yer, deger: (e) => e.location ?? '', tip: 'metin' },
    { baslik: M.kolonlar.aciklama, deger: (e) => e.description ?? '', tip: 'metin' },
    { baslik: M.kolonlar.kaynak, deger: (e) => (e.source === 'meb' ? M.kaynak.meb : M.kaynak.okul), tip: 'metin' },
  ];
}

// Seçili süzgeçler " · " ile birleşir: tür, arama, kampüs (yalnız dolu olanlar). Arama kırpılır
// ve tek tırnak içinde yazılır; yalnız boşluktan oluşan arama süzgeç sayılmaz.
export function takvimFiltreOzeti(
  args: Pick<TakvimTanimArgs, 'turEtiketi' | 'arama' | 'kampusEtiketi'>,
): string | null {
  const F = CALENDAR_METIN.disaAktar.filtre;
  const parcalar: string[] = [];
  if (args.turEtiketi) parcalar.push(`${F.tur}: ${args.turEtiketi}`);
  const arama = args.arama.trim();
  if (arama) parcalar.push(`${F.arama}: '${arama}'`);
  if (args.kampusEtiketi) parcalar.push(`${F.kampus}: ${args.kampusEtiketi}`);
  return parcalar.length > 0 ? parcalar.join(' · ') : null;
}

export function takvimTanimiOlustur(args: TakvimTanimArgs): DisaAktarimTanimi<EventRow> {
  const M = CALENDAR_METIN.disaAktar;
  return {
    belgeAdi: M.belgeAdi,
    dosyaAdiGovdesi: M.dosyaAdiGovdesi,
    okulAdi: args.okulAdi,
    logoUrl: args.logoUrl,
    kampusEtiketi: args.kampusEtiketi,
    filtreOzeti: takvimFiltreOzeti(args),
    kolonlar: takvimKolonlari(),
    satirlariGetir: async () => ({ satirlar: args.events }),
    ozetOlustur: (satirlar) => [{ etiket: M.ozet.toplam, deger: String(satirlar.length) }],
  };
}
