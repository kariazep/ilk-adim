import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { AttendanceStatus } from '@shared/attendance';
import { AttendanceToggle } from '../../../components/ui/attendance-toggle';
import { Avatar } from '../../../components/ui/avatar';
import { Button } from '../../../components/ui/button';
import { basHarfler } from '../../../components/layout/topbar';
import { toast } from '../../../components/ui/toast';
import { attendanceKeys, saveAttendance, type DailySheetRow } from '../api';
import { ATTENDANCE_METIN, mapAttendanceError } from '../messages';

// features/attendance/components/attendance-row.tsx — /attendance (Görev 5)
// günlük listesinin TEK satırı. Dokunuşta ANINDA tek-entry `saveAttendance`
// mutasyonu — Kararlaştırılmış çözümler AYNEN: `onMutate` cancelQueries +
// snapshot + setQueryData (yalnız BU satırın status'u), `onError` snapshot
// geri + toast, `onSettled` invalidateQueries(attendanceKeys.daily(...)).
// Diğer alanlar (checkInAt/checkOutAt/pickedUpBy/pickedUpByContact/note)
// satırın MEVCUT değerleriyle korunur — toggle yalnız status'u değiştirir,
// "Detay" Sheet'i (attendance-detail-sheet.tsx) bunların dışında kalan tek
// yol.
export interface AttendanceRowProps {
  orgId: string;
  classId: string;
  /** yyyy-MM-dd — dailyQuery'nin queryKey'iyle AYNI (routes/attendance/index.tsx). */
  date: string;
  row: DailySheetRow;
  onDetay: (row: DailySheetRow) => void;
}

interface OptimisticContext {
  previous: DailySheetRow[] | undefined;
}

export function AttendanceRow({ orgId, classId, date, row, onDetay }: AttendanceRowProps) {
  const queryClient = useQueryClient();
  const queryKey = attendanceKeys.daily(orgId, classId, date);
  const fullName = `${row.firstName} ${row.lastName}`;

  const mutation = useMutation<number, Error, AttendanceStatus, OptimisticContext>({
    mutationFn: (status) =>
      saveAttendance({
        organizationId: orgId,
        classId,
        date,
        entries: [
          {
            childId: row.childId,
            status,
            checkInAt: row.checkInAt,
            checkOutAt: row.checkOutAt,
            pickedUpBy: row.pickedUpBy,
            // G22 Faz 5 fix turu 1 (Opus incelemesi CRITICAL 1) — status
            // toggle DİĞER alanları (checkInAt/checkOutAt/pickedUpBy/note)
            // korur, pickedUpByContact İSTİSNA DEĞİL: eklenmezse RPC'nin
            // "anahtar var → değeri yaz" davranışı bir contact seçimini
            // SESSİZCE null'a çekerdi.
            pickedUpByContact: row.pickedUpByContact,
            note: row.note,
          },
        ],
      }),
    onMutate: async (status) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<DailySheetRow[]>(queryKey);
      queryClient.setQueryData<DailySheetRow[]>(queryKey, (mevcut) =>
        mevcut?.map((satir) => (satir.childId === row.childId ? { ...satir, status } : satir)),
      );
      return { previous };
    },
    onError: (error, _status, context) => {
      if (context) queryClient.setQueryData(queryKey, context.previous);
      toast.error(mapAttendanceError(error));
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey });
    },
  });

  return (
    // <li> — index.tsx rows'u bir <ul> içinde döner; `within(getAllByRole('listitem')[n])`
    // testte satırı toggle/Detay'dan yalnızca isimle DEĞİL, konumla da ayırt eder
    // (children-list.test.tsx'teki <tr> scoping kalıbının liste karşılığı).
    <li className="flex flex-wrap items-center gap-3 rounded-xl border border-natural-border-subtle bg-natural-surface-raised p-3">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <Avatar size="sm" alt={fullName} fallback={basHarfler(fullName)} />
        <span className="truncate text-body text-natural-text">{fullName}</span>
      </div>
      <AttendanceToggle aria-label={ATTENDANCE_METIN.satir.yoklamaAria(fullName)}
        // `key`: Radix RadioGroup `value=undefined` iken UNCONTROLLED'a düşer
        // (kendi iç tıklama durumunu tutar) — optimistic→rollback aynı React
        // commit'inde (React 18 batching) birleşirse ARADAKİ "present" hiç
        // boyanmaz, prop dıştan hep `undefined` görünür ama Radix'in kendi iç
        // durumu tıklamadan kalma 'present'te TAKILI kalır (öz-test kanıtı).
        //
        // İnceleme düzeltmesi (Important) — İLK çözüm `mutation.submittedAt`
        // idi: bu, TanStack `dispatch({type:'pending'})`'de KOŞULSUZ HER
        // `mutate()` çağrısında (mutlu yol DAHİL) değişiyordu (query-core
        // kaynağı: mutation.js `pending` action'ı `submittedAt: Date.now()`
        // atıyor) — bu da "20 çocuk 1 dakikada" mutlu yolunda HER dokunuşta
        // gereksiz unmount+remount'a (fokus/CSS-transition kaybı) yol
        // açıyordu. `mutation.failureCount` bunun yerine kullanılır: aynı
        // kaynakta `pending` failureCount'u 0'a sıfırlar, `success` ASLA
        // artırmaz (0'da kalır — mutlu yolda remount YOK), yalnız TERMİNAL
        // `error` dispatch'i +1 artırır — TAM İHTİYACIMIZ olan "yalnız
        // rollback'te remount" sınırını verir (dispatch sırası: bizim
        // `onError`'umuz→`onSettled`→`dispatch('error')` — hepsi React 18
        // batching'iyle TEK commit'e düşer, remount'un uyguladığı `row.status`
        // zaten NİHAİ/doğru değer olur — bkz. attendance-index.test.tsx
        // "remount OLMAZ" + "rollback" testleri).
        key={mutation.failureCount}
        value={row.status ?? undefined}
        onChange={(status) => mutation.mutate(status)}
        // İnceleme düzeltmesi (Important, E2E ekran görüntüsü kanıtlı) —
        // eşik `sm` (640px) İKEN 768'lik tablette (kenar çubuğu açık, içerik
        // ~464px) toggle `w-auto`'ya geçip ad alanını ("min-w-0 flex-1") "Ç…"ye
        // kırpıyordu. `AttendanceToggle`'ın `grid-cols-4` iç sütunları
        // `minmax(0,1fr)` — içerik-tabanlı bir taban YOK, yani sıkışınca
        // segmentler ≥44px dokunma hedefinin ALTINA inebilirdi (adın etrafına
        // token-ölçekli bir min-genişlik koymak bunu GARANTİ ETMEZDİ). Eşik
        // `lg`'ye (1024px) çekilerek toggle §10.6'nın "öğretmenin ana cihazı"
        // dediği TÜM tablet genişliklerinde (375-1023 — 640-900 kırık aralığı
        // DAHİL) `w-full` kalır: `flex-wrap` sayesinde kendi satırına iner, ad
        // satırı sıkışmadan tam okunur, 4 segment de her zaman TAM satır
        // genişliğini paylaşır (≥44px garanti, ekran genişliğinden bağımsız).
        // Yalnız gerçek masaüstünde (≥1024, örn. 1280) tek-satır kompakt
        // düzene geçer — o genişlikte zaten sıkışma riski yok.
        className="w-full lg:w-auto"
      />
      <Button type="button" variant="ghost" disabled={row.status === null} onClick={() => onDetay(row)}>
        {ATTENDANCE_METIN.satir.detay}
      </Button>
    </li>
  );
}
