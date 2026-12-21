import { CalendarClock } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '../../../components/ui/card';
import { Badge } from '../../../components/ui/badge';
import { STAFF_MEMBERS_METIN, formatIzinTarihAraligi } from '../messages';

// features/staff-members/components/bugun-izinli-karti.tsx — "Bugün İzinli
// Personel" kartı (StaffSection.tsx :566-598 klonu; eski uygulama, silindi). staff_leaves TABLOSU BU
// GÖREVDE (G3) YOK — G4 (staff_leaves durum-makinesi) + G5 (/leave ekranı) BU
// PROP'U DOLDURUR. Rozet kablosu ÖNCEDEN kurulur: `leaves` BOŞ-DİZİ
// varsayılanıyla mount edilir (brief Adım 1 AYNEN), bu görevde HER ZAMAN boş
// gelir ("Bugün izinli personel yok." boş durumu render edilir) — G5 kendi
// staff_leaves sorgusundan bu şekle (TodayLeaveEntry) eşleyip prop'u DOLDURUR.
export interface TodayLeaveEntry {
  staffId: string;
  staffName: string;
  /** İzin türü etiketi — @shared/staff-leaves (G4) HENÜZ YOK, bu yüzden
   *  şablon değeri ÖNCEDEN taahhüt ETMEZ; çağıran taraf (G5) kendi enum'unun
   *  Türkçe etiketini burada hazır string olarak verir. */
  leaveTypeLabel: string;
  /** ISO gün, "YYYY-MM-DD". */
  startDate: string;
  endDate: string;
}

export interface BugunIzinliKartiProps {
  leaves?: TodayLeaveEntry[];
  /** leaveQuery.isError — hata boş-durumdan ayrışır (D4-G5 yanlış-pozitif notu). */
  hata?: boolean;
}

export function BugunIzinliKarti({ leaves = [], hata = false }: BugunIzinliKartiProps) {
  return (
    <Card data-testid="bugun-izinli-karti">
      <CardHeader>
        {/* G30 Faz 4c (§0.B) — kart başlığı v2 diline geçti. */}
        <CardTitle className="flex items-center gap-2 font-display font-bold">
          <CalendarClock size={16} aria-hidden className="text-natural-sage" />
          {STAFF_MEMBERS_METIN.izinliKarti.baslik}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {hata ? (
          // G28 Adım 5 Kart B · B2 — "dar alan hata kalıbı" (§10.3):
          // role="alert" + text-semantic-danger (öncesinde boş-durumla AYNI
          // nötr renkte basılıyordu, hata/boş ayrışmıyordu). "Tekrar dene"
          // EKLENMEDİ — bu bileşenin refetch/callback prop'u YOK (`hata`
          // yalnız bir boolean bayrak, G5 kendi sorgusunu yönetir); prop
          // sözleşmesi (leaves/hata) BOZULMADI, yeni prop AÇILMADI.
          <p role="alert" className="py-4 text-center text-body text-semantic-danger">
            {STAFF_MEMBERS_METIN.izinliKarti.hata}
          </p>
        ) : leaves.length === 0 ? (
          <p className="py-4 text-center text-body text-natural-text-secondary">
            {STAFF_MEMBERS_METIN.izinliKarti.bos}
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {leaves.map((leave) => (
              <li
                key={leave.staffId}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-natural-border-subtle bg-natural-cream p-3"
              >
                <span className="text-body font-semibold text-natural-text">{leave.staffName}</span>
                <Badge tone="warning">{leave.leaveTypeLabel}</Badge>
                <span className="tabular-nums text-caption text-natural-text-secondary">
                  {formatIzinTarihAraligi(leave.startDate, leave.endDate)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
