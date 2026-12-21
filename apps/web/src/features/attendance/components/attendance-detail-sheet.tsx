import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import type { AttendanceStatus } from '@shared/attendance';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetFooter } from '../../../components/ui/sheet';
import { Label } from '../../../components/ui/label';
import { Input } from '../../../components/ui/input';
import { Textarea } from '../../../components/ui/textarea';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem, SelectGroup, SelectLabel } from '../../../components/ui/select';
import { Button } from '../../../components/ui/button';
import { toast } from '../../../components/ui/toast';
import { attendanceKeys, fetchPickupGuardians, fetchPickupContacts, saveAttendance, type DailySheetRow } from '../api';
import { ATTENDANCE_METIN, mapAttendanceError } from '../messages';

// features/attendance/components/attendance-detail-sheet.tsx — /attendance
// (Görev 5) satırının "Detay" butonuyla açılan paneli: Geliş/Çıkış saati +
// Teslim Alan Veli + Not. Yalnız `row.status !== null` iken açılabilir
// (attendance-row.tsx'te Detay butonu o durumda disabled) — bu yüzden Kaydet
// her zaman MEVCUT status'u (row.status) korur, DEĞİŞTİRMEZ (Kararlaştırılmış
// çözümler: "mevcut satırın status'u entries[0].status olarak gönderilir").
export interface AttendanceDetailSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  orgId: string;
  classId: string;
  /** yyyy-MM-dd — saat girdileri BU günün YEREL tarihiyle ISO'ya çevrilir. */
  date: string;
  /** null iken Sheet boş render eder (kapalıyken de row anlık null olabilir). */
  row: DailySheetRow | null;
}

// Radix Select boş string value KABUL ETMEZ (children/index.tsx'teki TUMU
// sentinel'iyle AYNI kalıp) — "seçilmedi" durumu bu sentinel'le temsil edilir,
// kaydederken `null`'a çevrilir.
const VELI_YOK = '__yok__';

// G22 Faz 5 (task-5-brief §5) — Select TEK listede iki kaynağı (fetchPickup
// Guardians + fetchPickupContacts) birleştirir; guardianId/contactId İKİ
// AYRI tablonun uuid'i olduğundan (çakışma/ayrım güvenliği) değerler ön-ekli
// gider: `g:{uuid}` / `c:{uuid}`. VELI_YOK sentinel'i bu önekleri
// TAŞIMADIĞINDAN (`__yok__` hiçbiriyle başlamaz) çakışma riski yok.
const GUARDIAN_PREFIX = 'g:';
const CONTACT_PREFIX = 'c:';

interface PickupSelection {
  guardianId: string | null;
  contactId: string | null;
}

// Kaydedilmiş satırdan Select'in başlangıç değeri kurulur — G22 Faz 5 fix
// turu 1 (Opus incelemesi CRITICAL 1): `pickedUpBy`/`pickedUpByContact`
// karşılıklı dışlamalı (DB CHECK) olduğundan ikisi AYNI ANDA dolu OLAMAZ,
// bu yüzden kontrol SIRASI davranışı ETKİLEMEZ — yine de contact ÖNCE
// kontrol edilir (yeni alan, okunabilirlik için üstte).
function pickupValue(row: DailySheetRow | null): string {
  if (row?.pickedUpByContact) return `${CONTACT_PREFIX}${row.pickedUpByContact}`;
  if (row?.pickedUpBy) return `${GUARDIAN_PREFIX}${row.pickedUpBy}`;
  return VELI_YOK;
}

// Select değerinden (ön-ekli veya sentinel) saveAttendance'ın iki AYRI
// alanına (guardianId/contactId — karşılıklı dışlamalı, RPC'nin exclusive
// check'i) çözümlenir.
function parsePickupValue(value: string): PickupSelection {
  if (value.startsWith(GUARDIAN_PREFIX)) return { guardianId: value.slice(GUARDIAN_PREFIX.length), contactId: null };
  if (value.startsWith(CONTACT_PREFIX)) return { guardianId: null, contactId: value.slice(CONTACT_PREFIX.length) };
  return { guardianId: null, contactId: null };
}

// ISO → "HH:mm" (gösterim) — new Date(iso) MUTLAK ANI tutar, date-fns format
// yerel saat dilimini okur (children/api.ts'teki AYNI yerel-okuma yaklaşımı).
function isoToSaat(iso: string | null): string {
  if (!iso) return '';
  return format(new Date(iso), 'HH:mm');
}

// "HH:mm" + günün YEREL tarihi → ISO. Kararlaştırılmış çözümler AYNEN:
// `new Date('YYYY-MM-DDTHH:mm')` STRING-PARSE KULLANILMAZ (motora göre UTC/
// yerel belirsizliği taşır) — bileşenler ayrı ayrı okunup `new Date(y, m-1, d,
// h, min)` ile YEREL tarih kurulur, sonra `.toISOString()`.
function saatToIso(dateStr: string, saat: string): string | null {
  if (!saat) return null;
  const [year, month, day] = dateStr.split('-').map(Number);
  const [hour, minute] = saat.split(':').map(Number);
  return new Date(year, month - 1, day, hour, minute).toISOString();
}

export function AttendanceDetailSheet({ open, onOpenChange, orgId, classId, date, row }: AttendanceDetailSheetProps) {
  const queryClient = useQueryClient();
  const [checkInTime, setCheckInTime] = useState('');
  const [checkOutTime, setCheckOutTime] = useState('');
  const [pickedUpBy, setPickedUpBy] = useState<string>(VELI_YOK);
  const [note, setNote] = useState('');

  // Sheet her açılışta (veya farklı bir satıra geçildiğinde) row'un GÜNCEL
  // değerleriyle sıfırlanır — önceki satırın taslak girdileri sızmaz.
  useEffect(() => {
    if (!row) return;
    setCheckInTime(isoToSaat(row.checkInAt));
    setCheckOutTime(isoToSaat(row.checkOutAt));
    setPickedUpBy(pickupValue(row));
    setNote(row.note ?? '');
  }, [row]);

  const guardiansQuery = useQuery({
    queryKey: ['org', orgId, 'attendance', 'pickup-guardians', row?.childId ?? 'yok'] as const,
    queryFn: () => fetchPickupGuardians(orgId, row?.childId as string),
    enabled: open && Boolean(row),
  });

  // G22 Faz 5 (task-5-brief §5) — "Onaylı Kişiler" grubu; guardiansQuery İLE
  // AYNI `enabled` kalıbı.
  const contactsQuery = useQuery({
    queryKey: ['org', orgId, 'attendance', 'pickup-contacts', row?.childId ?? 'yok'] as const,
    queryFn: () => fetchPickupContacts(orgId, row?.childId as string),
    enabled: open && Boolean(row),
  });
  const contacts = contactsQuery.data ?? [];
  const guardians = guardiansQuery.data ?? [];

  const mutation = useMutation({
    mutationFn: () => {
      const selection = parsePickupValue(pickedUpBy);
      return saveAttendance({
        organizationId: orgId,
        classId,
        date,
        entries: [
          {
            childId: row?.childId as string,
            status: row?.status as AttendanceStatus,
            checkInAt: saatToIso(date, checkInTime),
            checkOutAt: saatToIso(date, checkOutTime),
            pickedUpBy: selection.guardianId,
            pickedUpByContact: selection.contactId,
            note: note.trim() === '' ? null : note.trim(),
          },
        ],
      });
    },
    onSuccess: () => {
      toast.success(ATTENDANCE_METIN.detay.basarili);
      void queryClient.invalidateQueries({ queryKey: attendanceKeys.daily(orgId, classId, date) });
      onOpenChange(false);
    },
    onError: (error) => {
      toast.error(mapAttendanceError(error));
    },
  });

  const fullName = row ? `${row.firstName} ${row.lastName}` : '';

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent>
        <SheetHeader>
          <SheetTitle>{fullName}</SheetTitle>
        </SheetHeader>
        {row ? (
          <div className="mt-6 flex flex-col gap-4">
            <div className="flex flex-col gap-1">
              <Label htmlFor="yoklama-detay-gelis">{ATTENDANCE_METIN.detay.gelisSaati}</Label>
              <Input
                id="yoklama-detay-gelis"
                type="time"
                value={checkInTime}
                onChange={(event) => setCheckInTime(event.target.value)}
              />
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor="yoklama-detay-cikis">{ATTENDANCE_METIN.detay.cikisSaati}</Label>
              <Input
                id="yoklama-detay-cikis"
                type="time"
                value={checkOutTime}
                onChange={(event) => setCheckOutTime(event.target.value)}
              />
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor="yoklama-detay-veli">{ATTENDANCE_METIN.detay.teslimVeli}</Label>
              <Select value={pickedUpBy} onValueChange={setPickedUpBy}>
                <SelectTrigger id="yoklama-detay-veli" aria-label={ATTENDANCE_METIN.detay.teslimVeli}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={VELI_YOK}>{ATTENDANCE_METIN.detay.veliSecilmedi}</SelectItem>
                  {/* G22 Faz 5 fix turu 1 (Opus incelemesi MINOR 5) — teslim
                      alabilecek veli yoksa "Veliler" grup başlığı da (Onaylı
                      Kişiler grubuyla AYNI ilke) hiç render edilmez. */}
                  {guardians.length > 0 ? (
                    <SelectGroup>
                      <SelectLabel>{ATTENDANCE_METIN.detay.teslimGrubu.veliler}</SelectLabel>
                      {guardians.map((veli) => (
                        <SelectItem key={veli.guardianId} value={`${GUARDIAN_PREFIX}${veli.guardianId}`}>
                          {veli.fullName}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  ) : null}
                  {contacts.length > 0 ? (
                    <SelectGroup>
                      <SelectLabel>{ATTENDANCE_METIN.detay.teslimGrubu.kisiler}</SelectLabel>
                      {contacts.map((kisi) => (
                        <SelectItem key={kisi.contactId} value={`${CONTACT_PREFIX}${kisi.contactId}`}>
                          {kisi.name}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  ) : null}
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor="yoklama-detay-not">{ATTENDANCE_METIN.detay.not}</Label>
              <Textarea
                id="yoklama-detay-not"
                value={note}
                onChange={(event) => setNote(event.target.value)}
                maxLength={500}
              />
            </div>
          </div>
        ) : null}
        <SheetFooter>
          <Button type="button" loading={mutation.isPending} disabled={!row} onClick={() => mutation.mutate()}>
            {ATTENDANCE_METIN.detay.kaydet}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
