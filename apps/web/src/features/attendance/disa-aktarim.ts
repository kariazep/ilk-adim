// apps/web/src/features/attendance/disa-aktarim.ts — G109 T7: /attendance/history (Yoklama Geçmişi)
// "Dışa aktar" menüsünün tanımı.
//
// Tek tanım → üç çıktı (Excel / CSV / PDF raporu): components/ui/disa-aktar-menusu.tsx üç çıktıyı bu
// tanımdan türetir. Bu dosya saf TS'tir (React ve components/ui YOK). Satırlar EKRANDA ZATEN
// YÜKLÜDÜR (seçili sınıf + gün, tek sorgu, sayfalama yok): `satirlariGetir` ağ çağrısı YAPMAZ,
// ekranın satırlarını olduğu gibi döner. Teslim alan adları ekranın toplu çözümünden gelir
// (`guardianNames` veli, `contactNames` onaylı kişi); veli iletişim bilgisi sütunu YOKTUR.
import { format } from 'date-fns';
import { summarizeAttendance } from '@shared/attendance';
import type { ExcelKolon } from '../../lib/excel';
import { tarihiBicimle, type DisaAktarimOzetSatiri, type DisaAktarimTanimi } from '../../lib/disa-aktarim';
import type { DailySheetRow } from './api';
import { ATTENDANCE_METIN } from './messages';

export interface YoklamaTanimArgs {
  okulAdi: string;
  logoUrl: string | null;
  kampusEtiketi: string | undefined;
  rows: DailySheetRow[];
  guardianNames: Record<string, string>;
  contactNames: Record<string, string>;
  sinifAdi: string;
  tarih: Date; // sorgulanan gün; İstanbul takvim günü olarak biçimlenir (cihaz saat diliminden bağımsız)
}

// ISO an → cihazın yerel saatiyle "HH:mm" (ekrandaki `formatSaat` ile aynı gösterim); boş değer boş metin.
export function saatMetni(iso: string | null): string {
  return iso ? format(new Date(iso), 'HH:mm') : '';
}

// Teslim alan: veli seçiliyse velinin adı, değilse onaylı kişinin adı; ikisi de yoksa ya da ad
// çözülemediyse boş metin (ham kimlik ASLA basılmaz).
function teslimAlanAdi(satir: DailySheetRow, args: Pick<YoklamaTanimArgs, 'guardianNames' | 'contactNames'>): string {
  if (satir.pickedUpBy) return args.guardianNames[satir.pickedUpBy] ?? '';
  if (satir.pickedUpByContact) return args.contactNames[satir.pickedUpByContact] ?? '';
  return '';
}

export function yoklamaKolonlari(
  args: Pick<YoklamaTanimArgs, 'guardianNames' | 'contactNames'>,
): ExcelKolon<DailySheetRow>[] {
  const { kolonlar } = ATTENDANCE_METIN.disaAktar;
  return [
    { baslik: kolonlar.ogrenci, tip: 'metin', deger: (s) => `${s.firstName} ${s.lastName}` },
    { baslik: kolonlar.durum, tip: 'metin', deger: (s) => ATTENDANCE_METIN.durum[s.status ?? 'isaretsiz'] },
    { baslik: kolonlar.giris, tip: 'metin', deger: (s) => saatMetni(s.checkInAt) },
    { baslik: kolonlar.cikis, tip: 'metin', deger: (s) => saatMetni(s.checkOutAt) },
    { baslik: kolonlar.teslimAlan, tip: 'metin', deger: (s) => teslimAlanAdi(s, args) },
    { baslik: kolonlar.not, tip: 'metin', deger: (s) => s.note ?? '' },
  ];
}

// PDF raporunun özet bloğu: durum başına öğrenci sayısı (ekrandaki özet çipleriyle aynı beş durum).
export function yoklamaOzeti(satirlar: DailySheetRow[]): DisaAktarimOzetSatiri[] {
  const ozet = summarizeAttendance(satirlar.map((s) => s.status));
  const { durum } = ATTENDANCE_METIN;
  return [
    { etiket: durum.present, deger: String(ozet.present) },
    { etiket: durum.absent, deger: String(ozet.absent) },
    { etiket: durum.late, deger: String(ozet.late) },
    { etiket: durum.excused, deger: String(ozet.excused) },
    { etiket: durum.isaretsiz, deger: String(ozet.unmarked) },
  ];
}

export function yoklamaTanimiOlustur(args: YoklamaTanimArgs): DisaAktarimTanimi<DailySheetRow> {
  const { kontroller } = ATTENDANCE_METIN;
  return {
    dosyaAdiGovdesi: ATTENDANCE_METIN.disaAktar.dosyaAdiGovdesi,
    belgeAdi: ATTENDANCE_METIN.disaAktar.belgeAdi,
    okulAdi: args.okulAdi,
    logoUrl: args.logoUrl,
    kampusEtiketi: args.kampusEtiketi,
    filtreOzeti: `${kontroller.sinif}: ${args.sinifAdi} · ${kontroller.tarih}: ${tarihiBicimle(args.tarih)}`,
    kolonlar: yoklamaKolonlari(args),
    satirlariGetir: async () => ({ satirlar: args.rows }),
    ozetOlustur: yoklamaOzeti,
  };
}
