# Devamsızlık Modülü — Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Mevcut yoklama iskeletini first-class devamsızlık modülüne tamamlamak: `'Geç'` durumu + mazeret notu (`attendanceMeta`), veli mazeret bildirimi (`absence_notices`), 4 yönetici raporu ve bilinen 7 sessiz sayım hatasının düzeltilmesi.

**Architecture:** Yaklaşım A (onaylı spec: `docs/superpowers/specs/2026-07-24-devamsizlik-modulu-design.md`): gömülü `Student.attendance` modeli genişler; veli mazereti için tek yeni koleksiyon `absence_notices` (`kvkk_requests` kural/repo deseninin kopyası). Saf hesaplar `src/utils/` altına çıkarılır (test edilebilirlik), BFF'e dokunulmaz.

**Tech Stack:** React 19 + Vite, TypeScript, Firestore (+rules emülatör testleri), vitest (node + jsdom), Tailwind, lucide-react, recharts.

## Global Constraints

- Çalışma dalı: `claude/preschool-security-audit-oo0pkj`. Push serbest; **merge YOK** (GitHub Actions kotası 2026-08-01'de yenilenecek; merge o gün zamanlı rutinle).
- Ham veri değerleri (`'Burada' | 'Yok' | 'İzinli' | 'Geç'`) Firestore'da Türkçe literal olarak durur, ASLA çevrilmez; yalnız görünür etiketler i18n'lenir (bkz. `src/lib/i18n/translations/dashattend.ts` baş yorumu).
- Her yeni i18n anahtarı ÜÇ dosyada birden tanımlanır: `src/lib/i18n/translations/<modül>.ts` (TR) + `src/lib/i18n/locale-en.ts` + `src/lib/i18n/locale-ar.ts` — eksik kalan `npm run lint` (tsc) veya `npm run test:ui`'ı kırar.
- Kapı (her görev sonunda ilgili kısmı, Görev 14'te tamamı): `npm run lint` (tsc --noEmit) · `npm run test:unit` · `npm run test:rules` · `npm run test:ui` · `npm run build`.
- `attendanceMeta.note` serbest metin = potansiyel hassas veri: localStorage'a yazılmaz, AI agregalarına ham gönderilmez, anonimleştirmede düşürülür (Görev 13).
- KRT-7 referans-diff kuralı: öğrenci mutasyonlarında değişmeyen öğrenciler AYNI referansla döner (`saveStudents` diff'i bozulmasın).
- Commit mesajları Türkçe, mevcut stile uygun (`feat(devamsizlik): ...`, `fix: ...`, `docs: ...`); gövde sonuna `Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>`.

---

### Görev 0: Çalışma kopyasını git klonuna çevirme + temel doğrulama

`E:\Proje\Kayıt` şu an git deposu DEĞİL (dosyalar dal içeriğiyle eşleşiyor; CLAUDE.md/spec zaten push'landı). TDD ve sık commit için gerçek git gerekir.

**Files:** (dosya değişikliği yok — depo kurulumu)

- [ ] **Step 1: git kur ve dalı bağla**

```bash
cd "E:\Proje\Kayıt"
git init
git remote add origin https://github.com/kariazep/Anaokulu-Kay-t-ve-Kura-Y-netim-Sistemi
git fetch origin claude/preschool-security-audit-oo0pkj
git checkout -b claude/preschool-security-audit-oo0pkj
git reset --mixed origin/claude/preschool-security-audit-oo0pkj
git status --short
```

Beklenen: `git status` boş ya da yalnız yerel-artifact dosyaları (ör. `node_modules/`, `dist/`) gösterir. Kaynak dosyalarda beklenmedik fark görürsen DUR ve raporla (yerel kopya dal ile uyumsuz demektir).

- [ ] **Step 2: bağımlılıklar + taban çizgisi**

```bash
npm install
npm run lint
npm run test:unit
```

Beklenen: tsc temiz; birim testleri (71+) PASS. `npm run test:rules` için `firebase-tools` + Java gerekir — `npx firebase --version` çalışıyorsa not al; çalışmıyorsa rules testleri Görev 5/14'te "yerelde koşulamadı → 1 Ağustos CI'da doğrulanacak" olarak raporlanır (kapı tanımı bunu açıkça söylemeli).

- [ ] **Step 3: upstream'i bağla**

```bash
git branch --set-upstream-to=origin/claude/preschool-security-audit-oo0pkj
git push --dry-run
```

Beklenen: dry-run "Everything up-to-date".

---

### Görev 1: Paylaşılan eşik modülü `attendanceThresholds.ts`

**Files:**
- Create: `src/utils/attendanceThresholds.ts`
- Modify: `src/utils/reminders.ts:84-86`
- Test: `test/attendanceThresholds.unit.test.ts`

**Interfaces:**
- Produces: `ABSENCE_WINDOW_DAYS = 7`, `ABSENCE_THRESHOLD = 3`, `PERIOD_ABSENCE_THRESHOLD_DEFAULT = 10`, `countRecentUnexcusedAbsences(attendance: Record<string, string> | undefined, todayISO: string): number`, `isChronicAbsent(attendance, todayISO): boolean`. `reminders.ts` mevcut `ABSENCE_WINDOW_DAYS`/`ABSENCE_THRESHOLD` export'larını buradan RE-EXPORT etmeye devam eder (test/reminders.unit.test.ts kırılmaz).

- [ ] **Step 1: Başarısız testi yaz** — `test/attendanceThresholds.unit.test.ts`:

```ts
import { describe, expect, test } from 'vitest';
import {
  ABSENCE_THRESHOLD, ABSENCE_WINDOW_DAYS, PERIOD_ABSENCE_THRESHOLD_DEFAULT,
  countRecentUnexcusedAbsences, isChronicAbsent,
} from '../src/utils/attendanceThresholds';

describe('attendanceThresholds', () => {
  test('sabitler tek kaynak', () => {
    expect(ABSENCE_WINDOW_DAYS).toBe(7);
    expect(ABSENCE_THRESHOLD).toBe(3);
    expect(PERIOD_ABSENCE_THRESHOLD_DEFAULT).toBe(10);
  });

  test('pencere içi yalnız Yok sayılır (İzinli/Geç/Burada sayılmaz)', () => {
    const att = {
      '2026-07-20': 'Yok', '2026-07-21': 'Yok', '2026-07-22': 'İzinli',
      '2026-07-23': 'Geç', '2026-07-10': 'Yok', // pencere dışı
    };
    expect(countRecentUnexcusedAbsences(att, '2026-07-24')).toBe(2);
    expect(isChronicAbsent(att, '2026-07-24')).toBe(false);
  });

  test('7 günde 3 Yok → kronik', () => {
    const att = { '2026-07-20': 'Yok', '2026-07-22': 'Yok', '2026-07-24': 'Yok' };
    expect(isChronicAbsent(att, '2026-07-24')).toBe(true);
  });

  test('boş/undefined attendance → 0 / false', () => {
    expect(countRecentUnexcusedAbsences(undefined, '2026-07-24')).toBe(0);
    expect(isChronicAbsent({}, '2026-07-24')).toBe(false);
  });
});
```

- [ ] **Step 2: Testin FAIL ettiğini gör** — `npm run test:unit -- attendanceThresholds` → "Cannot find module '../src/utils/attendanceThresholds'".

- [ ] **Step 3: Modülü yaz** — `src/utils/attendanceThresholds.ts`:

```ts
// src/utils/attendanceThresholds.ts
//
// Devamsızlık eşikleri — TEK doğruluk kaynağı (spec §4 "Eşik birleştirme").
// Önceden iki bağımsız eşik yaşıyordu: reminders.ts (7 günde 3) ve
// AttendanceTab'in component-local dönem eşiği (10). İkisi de buradan beslenir.
// "Kronik devamsızlık" = son ABSENCE_WINDOW_DAYS günde >= ABSENCE_THRESHOLD
// adet MAZERETSİZ ('Yok') gün. 'İzinli' ve 'Geç' devamsızlık SAYILMAZ.

/** Kronik pencere: bugün dahil son N gün. */
export const ABSENCE_WINDOW_DAYS = 7;
/** Kronik eşik: pencere içinde en az bu kadar 'Yok'. */
export const ABSENCE_THRESHOLD = 3;
/** Yönetici dönem-eşiği varsayılanı (AttendanceTab, kullanıcı ayarlanabilir). */
export const PERIOD_ABSENCE_THRESHOLD_DEFAULT = 10;

function addDaysISO(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d + days);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

/** Bugün dahil son ABSENCE_WINDOW_DAYS gündeki 'Yok' sayısı. */
export function countRecentUnexcusedAbsences(
  attendance: Record<string, string> | undefined,
  todayISO: string
): number {
  if (!attendance) return 0;
  const windowStart = addDaysISO(todayISO, -(ABSENCE_WINDOW_DAYS - 1));
  return Object.keys(attendance).filter(
    (day) => day >= windowStart && day <= todayISO && attendance[day] === 'Yok'
  ).length;
}

export function isChronicAbsent(
  attendance: Record<string, string> | undefined,
  todayISO: string
): boolean {
  return countRecentUnexcusedAbsences(attendance, todayISO) >= ABSENCE_THRESHOLD;
}
```

- [ ] **Step 4: reminders.ts'i tek kaynağa bağla** — `src/utils/reminders.ts:84-86`'daki

```ts
/** Devamsızlık kuralı: son 7 günde en az bu kadar 'Yok'. */
export const ABSENCE_WINDOW_DAYS = 7;
export const ABSENCE_THRESHOLD = 3;
```

satırlarını şununla değiştir:

```ts
/** Devamsızlık kuralı — tek kaynak: src/utils/attendanceThresholds.ts. */
export { ABSENCE_WINDOW_DAYS, ABSENCE_THRESHOLD } from './attendanceThresholds';
```

Not: dosyada bu sabitleri kullanan yerler (satır ~179-199) import edilmiş adlarla aynen çalışır; `export {} from` re-export'u dış tüketicileri (test/reminders.unit.test.ts) kırmaz. tsc "isolatedModules" uyarısı verirse `export { X } from` biçimi zaten uyumludur.

- [ ] **Step 5: Testler PASS + commit**

```bash
npm run test:unit -- attendanceThresholds reminders
git add src/utils/attendanceThresholds.ts src/utils/reminders.ts test/attendanceThresholds.unit.test.ts
git commit -m "feat(devamsizlik): paylaşılan eşik modülü attendanceThresholds — reminders tek kaynağa bağlandı"
```

---

### Görev 2: `'Geç'` durumu + `attendanceMeta` tipi + kiosk ezmeme kuralı

**Files:**
- Modify: `src/types.ts:81-82`
- Modify: `src/utils/checkin.ts:53-56`
- Modify: `src/utils/checkinQueue.ts:85`
- Test: `test/checkin.unit.test.ts`, `test/checkinQueue.unit.test.ts` (fixture union'ları + yeni senaryolar)

**Interfaces:**
- Produces: `export type AttendanceStatus = 'Burada' | 'Yok' | 'İzinli' | 'Geç'` ve `export interface AttendanceMetaEntry { note?: string; noticeId?: string }` (`src/types.ts`). `Student.attendance` değer tipi `AttendanceStatus` olur; `Student.attendanceMeta?: { [date: string]: AttendanceMetaEntry }` eklenir. `checkin.ts` → `isCheckedInToday` `'Geç'`i de "gelmiş" sayar.
- Consumes: — (bağımsız temel görev).

- [ ] **Step 1: Başarısız testleri yaz** — `test/checkin.unit.test.ts` içine (mevcut describe'a) ekle; dosyanın satır ~37'deki yerel fixture tipini `'Burada' | 'Yok' | 'İzinli' | 'Geç'` olarak genişlet:

```ts
test("FAZ-DVM: 'Geç' işaretli öğrenci bugün gelmiş sayılır — kiosk tekrar yazmaz", () => {
  const s = { id: 's1', attendance: { [todayKey()]: 'Geç' } } as any;
  expect(isCheckedInToday(s)).toBe(true);
  const r = resolveCheckin(encodeCheckinPayload('t1', 's1'), 't1', [s]);
  expect(r.ok).toBe(false);
  expect(r.reason).toBe('already');
});
```

`test/checkinQueue.unit.test.ts` içine (yerel fixture tipini aynı şekilde genişletip):

```ts
test("FAZ-DVM: kuyruk 'Geç' işaretli günü 'Burada'ya EZMEZ", () => {
  const students = [{ id: 's1', attendance: { '2026-07-20': 'Geç' } } as any];
  const result = applyQueuedCheckins(students, [
    { id: 'q1', tenantId: 't1', studentId: 's1', dateKey: '2026-07-20' } as any,
  ], 't1');
  expect(result.skippedIds).toContain('q1');
  expect(result.students[0].attendance['2026-07-20']).toBe('Geç');
});
```

(Not: `applyQueuedCheckins` imzasını dosyadaki mevcut testlerden birebir kopyala — parametre sırası oradaki kullanım neyse onu izle.)

- [ ] **Step 2: FAIL doğrula** — `npm run test:unit -- checkin` → yeni iki test FAIL (`isCheckedInToday` false döner; kuyruk ezer).

- [ ] **Step 3: Tipleri genişlet** — `src/types.ts:81-82`'yi şununla değiştir (Student interface içinde):

```ts
  // Attendance tracking field
  // 'Geç' (FAZ-DVM): geç geldi — raporlarda DEVAM sayılır (spec §3.1).
  attendance?: { [date: string]: AttendanceStatus };

  // FAZ-DVM: yoklama meta verisi — mazeret notu ve uygulanan veli bildirimi.
  // note serbest metin (≤500, istemci doğrular); localStorage'a YAZILMAZ (KVKK).
  attendanceMeta?: { [date: string]: AttendanceMetaEntry };
```

ve dosyada `Student` interface'inin ÜSTÜNE (export'lu) ekle:

```ts
/** FAZ-DVM: yoklama durum kümesi — ham Türkçe literaller Firestore sözleşmesidir, çevrilmez. */
export type AttendanceStatus = 'Burada' | 'Yok' | 'İzinli' | 'Geç';

export interface AttendanceMetaEntry {
  /** Mazeret/geç kalma açıklaması (≤500). */
  note?: string;
  /** Uygulanan absence_notices doküman kimliği. */
  noticeId?: string;
}
```

- [ ] **Step 4: Kiosk kuralı** — `src/utils/checkin.ts:53-56`:

```ts
/** Öğrenci bugün zaten giriş yaptı mı? ('Geç' de gelmiş sayılır — FAZ-DVM.) */
export function isCheckedInToday(s: Pick<Student, 'attendance'>, now: Date = new Date()): boolean {
  const status = s.attendance?.[todayKey(now)];
  return status === 'Burada' || status === 'Geç';
}
```

`src/utils/checkinQueue.ts:85`'teki koşulu değiştir:

```ts
    const existing = current.attendance?.[entry.dateKey];
    if (existing === 'Burada' || existing === 'Geç') {
      skippedIds.push(entry.id);
      return;
    }
```

- [ ] **Step 5: PASS + tsc + commit**

```bash
npm run test:unit -- checkin
npm run lint
git add src/types.ts src/utils/checkin.ts src/utils/checkinQueue.ts test/checkin.unit.test.ts test/checkinQueue.unit.test.ts
git commit -m "feat(devamsizlik): AttendanceStatus'a 'Geç' + attendanceMeta tipi; kiosk 'Geç'i ezmiyor"
```

---

### Görev 3: `development.ts` — 'Geç' devam sayılır (`lateDays`)

**Files:**
- Modify: `src/utils/development.ts:58-85` (DevelopmentStats tipi bu dosyada, üstünde)
- Test: `test/development.unit.test.ts`

**Interfaces:**
- Produces: `DevelopmentStats.lateDays: number`; `'Geç'` → `presentDays` VE `lateDays` artar (devam oranı payına girer). Ham `attendanceMeta.note` bu modüle ASLA girmez.

- [ ] **Step 1: Başarısız test** — `test/development.unit.test.ts`'e ekle:

```ts
test("FAZ-DVM: 'Geç' devam sayılır — oran düşmez, lateDays artar", () => {
  const stats = computeDevelopmentStats(
    { attendance: { '2026-07-20': 'Burada', '2026-07-21': 'Geç' }, dailyReports: {} } as any,
    '2026-07-01', '2026-07-31'
  );
  expect(stats.daysWithAttendance).toBe(2);
  expect(stats.presentDays).toBe(2);
  expect(stats.lateDays).toBe(1);
  expect(stats.attendanceRate).toBe(100);
});
```

- [ ] **Step 2: FAIL doğrula** — `npm run test:unit -- development` → `lateDays` undefined, `presentDays` 1, rate 50.

- [ ] **Step 3: Uygula** — `DevelopmentStats` tipine `lateDays: number;` ekle; `computeDevelopmentStats` başlangıç nesnesine `lateDays: 0,` ekle; satır 80-82'deki zinciri şu hale getir:

```ts
    if (value === 'Burada') stats.presentDays++;
    else if (value === 'Geç') { stats.presentDays++; stats.lateDays++; }
    else if (value === 'Yok') stats.absentDays++;
    else if (value === 'İzinli') stats.excusedDays++;
```

- [ ] **Step 4: PASS** — `npm run test:unit -- development` → PASS (mevcut testler de).

- [ ] **Step 5: Commit** — `git add src/utils/development.ts test/development.unit.test.ts && git commit -m "fix(devamsizlik): gelişim istatistiğinde 'Geç' devam sayılır (lateDays agregası)"`

---

### Görev 4: Sınıf sayaçları saf modülü + öğretmen 'Geç' butonu + DailyReportCard rozeti

**Files:**
- Create: `src/utils/attendance.ts` (ilk fonksiyon: `computeClassAttendanceCounts`)
- Modify: `src/components/TeacherPortalPanel.tsx:349,410-413` + AttendanceSection'a `lateCount` prop geçişi
- Modify: `src/components/teacher/AttendanceSection.tsx:36-59,319-360`
- Modify: `src/components/DailyReportCard.tsx:133-146`
- Modify: `src/lib/i18n/translations/teacher.ts`, `src/lib/i18n/translations/dailyreport.ts` (+ `locale-en.ts`, `locale-ar.ts`)
- Test: `test/attendance.unit.test.ts` (yeni)

**Interfaces:**
- Produces: `computeClassAttendanceCounts(students: Array<Pick<Student,'attendance'>>, dateISO: string): ClassAttendanceCounts` — `ClassAttendanceCounts = { present: number; late: number; absent: number; excused: number; notTaken: number }` (`src/utils/attendance.ts`'ten export). `AttendanceSection` prop'ları: `lateCount: number` eklenir; `onToggleAttendance(studentId, status: AttendanceStatus)` imzası `AttendanceStatus`'a genişler.
- Consumes: `AttendanceStatus` (Görev 2).

- [ ] **Step 1: Başarısız test** — `test/attendance.unit.test.ts` (yeni dosya):

```ts
import { describe, expect, test } from 'vitest';
import { computeClassAttendanceCounts } from '../src/utils/attendance';

const D = '2026-07-24';
const mk = (status?: string) => ({ attendance: status ? { [D]: status } : {} } as any);

describe('computeClassAttendanceCounts', () => {
  test("dört durum + alınmamış doğru kovalara düşer — 'Geç' notTaken'a SIZMAZ", () => {
    const c = computeClassAttendanceCounts(
      [mk('Burada'), mk('Geç'), mk('Yok'), mk('İzinli'), mk(undefined)], D
    );
    expect(c).toEqual({ present: 1, late: 1, absent: 1, excused: 1, notTaken: 1 });
  });
});
```

- [ ] **Step 2: FAIL doğrula** — modül yok.

- [ ] **Step 3: Modülü yaz** — `src/utils/attendance.ts`:

```ts
// src/utils/attendance.ts
//
// FAZ-DVM — devamsızlık SAF hesap modülü (computeFinancialSummary emsali:
// bileşen useMemo'larından çıkarılmış, tek başına test edilebilir agregalar).
// Bu dosya React'a ve Firestore'a bağımlı DEĞİLDİR.

import { AttendanceStatus, Student, TeacherClass } from '../types';

export interface ClassAttendanceCounts {
  present: number;   // 'Burada'
  late: number;      // 'Geç' (devam sayılır ama ayrı gösterilir)
  absent: number;    // 'Yok'
  excused: number;   // 'İzinli'
  notTaken: number;  // o gün kaydı olmayan
}

export function computeClassAttendanceCounts(
  students: Array<Pick<Student, 'attendance'>>,
  dateISO: string
): ClassAttendanceCounts {
  const c: ClassAttendanceCounts = { present: 0, late: 0, absent: 0, excused: 0, notTaken: 0 };
  for (const s of students) {
    const status = s.attendance?.[dateISO] as AttendanceStatus | undefined;
    if (status === 'Burada') c.present++;
    else if (status === 'Geç') c.late++;
    else if (status === 'Yok') c.absent++;
    else if (status === 'İzinli') c.excused++;
    else c.notTaken++;
  }
  return c;
}
```

- [ ] **Step 4: PASS** — `npm run test:unit -- attendance` → PASS.

- [ ] **Step 5: TeacherPortalPanel'i bağla** — `src/components/TeacherPortalPanel.tsx`:
  - `import { computeClassAttendanceCounts } from '../utils/attendance';` ekle.
  - Satır 349: `handleToggleAttendance`'ın `status` parametre tipini `AttendanceStatus` yap (`import { AttendanceStatus } from '../types';`). Gövde değişmez.
  - Satır 410-413'ü değiştir:

```ts
  const attendanceCounts = computeClassAttendanceCounts(classStudents, attendanceDate);
  const presentCount = attendanceCounts.present;
  const lateCount = attendanceCounts.late;
  const absentCount = attendanceCounts.absent;
  const excusedCount = attendanceCounts.excused;
  const notTakenCount = attendanceCounts.notTaken;
```

  - `<AttendanceSection ...>` çağrısına `lateCount={lateCount}` prop'unu ekle.

- [ ] **Step 6: AttendanceSection'a 'Geç' butonu** — `src/components/teacher/AttendanceSection.tsx`:
  - Props interface'ine `lateCount: number;` ekle; `onToggleAttendance: (studentId: string, status: AttendanceStatus) => void | Promise<void>;` olarak genişlet (`import { AttendanceStatus } from '../../types';`); satır 57'deki yerel union tanımını SİL, `AttendanceStatus`'u kullan.
  - Özet kartında `excusedCount` satırının yanına aynı desenle `lateCount` göstergesi ekle (`t('teacher.lateCountLabel')`).
  - Satır 347-359'daki 'İzinli' butonunun ÖNÜNE aynı yapıda 'Geç' butonu ekle:

```tsx
                            <button
                              onClick={() => onToggleAttendance(student.id, 'Geç')}
                              className={`px-2.5 py-1.5 rounded-lg text-[10px] font-bold transition-all cursor-pointer flex items-center gap-0.5 ${
                                studentAttendance === 'Geç'
                                  ? 'bg-sky-500 text-white shadow-xs'
                                  : 'text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                              }`}
                              title={t('teacher.lateButtonTitle')}
                              id={`btn-late-${student.id}`}
                            >
                              <Timer size={11} />
                              <span>{t('teacher.lateButtonLabel')}</span>
                            </button>
```

  (`Timer`'ı mevcut lucide import satırına ekle. Dosyadaki gün sayaç istatistiği — satır ~56-58'deki yerel `stat.burada++` zinciri — varsa `'Geç'` dalı ekle: `else if (v === 'Geç') stat.gec++;` ve ilgili tip/başlangıç nesnesini genişlet.)

- [ ] **Step 7: DailyReportCard rozeti** — `src/components/DailyReportCard.tsx:133-146`'daki `attendanceBadge`'i değiştir:

```tsx
  const attendanceBadge = (status?: AttendanceStatus) => {
    if (!status) {
      return (
        <span className="text-slate-500 text-[10px] italic" role="status">
          {t('dailyreport.attendanceNotTaken')}
        </span>
      );
    }
    const cfg =
      status === 'Burada'
        ? { label: t('dailyreport.attendancePresent'), cls: 'bg-emerald-500/10 text-emerald-750 dark:text-emerald-400 border-emerald-500/20', Icon: CheckCircle2 }
        : status === 'Geç'
        ? { label: t('dailyreport.attendanceLate'), cls: 'bg-sky-500/10 text-sky-750 dark:text-sky-400 border-sky-500/20', Icon: Clock }
        : status === 'Yok'
        ? { label: t('dailyreport.attendanceAbsent'), cls: 'bg-rose-500/10 text-rose-750 dark:text-rose-400 border-rose-500/20', Icon: AlertCircle }
        : { label: t('dailyreport.attendanceExcused'), cls: 'bg-amber-500/10 text-amber-750 dark:text-amber-400 border-amber-500/20', Icon: Clock };
```

  (Prop/parametre tipleri `'Burada' | 'Yok' | 'İzinli'` yazan yerlerde `AttendanceStatus` import edilip kullanılır — bu dosyada ve onu besleyen `ParentPortalPanel.tsx:588-594` geçişinde tsc'nin gösterdiği her noktada.)

- [ ] **Step 8: i18n anahtarları (ÜÇ dosya)** —
  - `src/lib/i18n/translations/teacher.ts`: `'teacher.lateButtonLabel': 'Geç'`, `'teacher.lateButtonTitle': 'Geç geldi olarak işaretle'`, `'teacher.lateCountLabel': 'Geç gelen'`.
  - `src/lib/i18n/translations/dailyreport.ts`: `'dailyreport.attendanceLate': 'Geç Geldi'`.
  - `locale-en.ts` (ilgili `teacherEn`/`dailyreportEn` bölümlerine): `'teacher.lateButtonLabel': 'Late'`, `'teacher.lateButtonTitle': 'Mark as arrived late'`, `'teacher.lateCountLabel': 'Arrived late'`, `'dailyreport.attendanceLate': 'Arrived Late'`.
  - `locale-ar.ts` (aynı bölümlere): `'teacher.lateButtonLabel': 'متأخر'`, `'teacher.lateButtonTitle': 'وضع علامة وصل متأخرًا'`, `'teacher.lateCountLabel': 'وصل متأخرًا'`, `'dailyreport.attendanceLate': 'وصل متأخرًا'`.

- [ ] **Step 9: Kapı + commit**

```bash
npm run lint && npm run test:unit && npm run test:ui
git add src/utils/attendance.ts src/components/TeacherPortalPanel.tsx src/components/teacher/AttendanceSection.tsx src/components/DailyReportCard.tsx src/lib/i18n test/attendance.unit.test.ts
git commit -m "feat(devamsizlik): öğretmen yoklamasına 'Geç' butonu; sınıf sayaçları saf modüle çıkarıldı; karne rozeti düzeltildi"
```

---

### Görev 5: Firestore rules — `attendanceMeta` + `absence_notices` + emülatör testleri

**Files:**
- Modify: `firestore.rules:127-137` (isValidStudent hasOnly) ve `kvkk_requests` bloğunun (satır ~741-786) HEMEN ALTINA yeni blok
- Modify: `src/types.ts` (AbsenceNotice tipleri)
- Test: `test/firestore.rules.test.ts` (yeni describe bloğu; mevcut `kvkk_requests` testleri satır ~2174+ desen şablonu)

**Interfaces:**
- Produces: `src/types.ts` içinde:

```ts
export type AbsenceNoticeCategory = 'Hastalık' | 'Seyahat' | 'Diğer';
export type AbsenceNoticeStatus = 'Beklemede' | 'Görüldü';

export interface AbsenceNotice {
  id: string;
  tenantId: string;
  studentId: string;
  startDate: string;   // YYYY-MM-DD
  endDate: string;     // YYYY-MM-DD, startDate <= endDate
  category: AbsenceNoticeCategory;
  note?: string;       // <= 500
  status: AbsenceNoticeStatus;
  createdBy: string;   // veli e-postası
  createdAt: string;   // ISO
  reviewedBy?: string;
  reviewedAt?: string;
}
```

- Kural sözleşmesi: create = Yönetici VEYA (Veli + kendi çocuğu + `status=='Beklemede'`); read = Yönetici/Öğretmen (tenant) VEYA Veli (kendi çocuğu); update = Yönetici/Öğretmen, yalnız `status/reviewedBy/reviewedAt`, geçiş yalnız `'Beklemede'→'Görüldü'`; delete = yalnız Yönetici.

- [ ] **Step 1: Başarısız rules testlerini yaz** — `test/firestore.rules.test.ts` sonuna, `kvkk_requests` describe'ının yapısını (seedUser/seedDoc/authedContext yardımcıları — dosyada mevcut) birebir izleyerek:

```ts
function baseAbsenceNoticePayload(overrides: Record<string, unknown> = {}) {
  return {
    id: 'abs_1', tenantId: TENANT_A, studentId: 'student_abs_1',
    startDate: '2026-07-25', endDate: '2026-07-26', category: 'Hastalık',
    note: 'Ateşi var', status: 'Beklemede',
    createdBy: 'veli_abs@ornek.com', createdAt: '2026-07-24T10:00:00.000Z',
    ...overrides,
  };
}

describe('FAZ-DVM: /absence_notices kural sözleşmesi', () => {
  async function seedParentAndStudent() {
    await seedUser('parent_abs', { role: 'Veli', tenantId: TENANT_A, email: 'veli_abs@ornek.com' });
    await seedDoc('students', 'student_abs_1', { tenantId: TENANT_A, firstName: 'A', lastName: 'B', parentEmail: 'veli_abs@ornek.com' });
  }
  const parentDb = () => authedContext('parent_abs', { email: 'veli_abs@ornek.com', email_verified: true }).firestore();

  test('Veli KENDİ çocuğu için Beklemede CREATE ✓', async () => {
    await seedParentAndStudent();
    await assertSucceeds(parentDb().collection('absence_notices').doc('abs_1').set(baseAbsenceNoticePayload()));
  });
  test('Veli BAŞKA çocuk için CREATE ✗', async () => {
    await seedParentAndStudent();
    await seedDoc('students', 'student_other', { tenantId: TENANT_A, firstName: 'C', lastName: 'D', parentEmail: 'baska@ornek.com' });
    await assertFails(parentDb().collection('absence_notices').doc('abs_2').set(baseAbsenceNoticePayload({ id: 'abs_2', studentId: 'student_other' })));
  });
  test("Veli 'Görüldü' statüsüyle CREATE ✗", async () => {
    await seedParentAndStudent();
    await assertFails(parentDb().collection('absence_notices').doc('abs_3').set(baseAbsenceNoticePayload({ id: 'abs_3', status: 'Görüldü' })));
  });
  test('Ghost field CREATE ✗', async () => {
    await seedParentAndStudent();
    await assertFails(parentDb().collection('absence_notices').doc('abs_4').set(baseAbsenceNoticePayload({ id: 'abs_4', evil: true })));
  });
  test('Veli kendi bildirimini UPDATE/DELETE ✗', async () => {
    await seedParentAndStudent();
    await seedDoc('absence_notices', 'abs_5', baseAbsenceNoticePayload({ id: 'abs_5' }));
    await assertFails(parentDb().collection('absence_notices').doc('abs_5').update({ note: 'değişti' }));
    await assertFails(parentDb().collection('absence_notices').doc('abs_5').delete());
  });
  test("Öğretmen statüyü Görüldü'ye çeker ✓; çekirdek alan değişimi ✗; geri çevirme ✗", async () => {
    await seedParentAndStudent();
    await seedUser('teacher_abs', { role: 'Öğretmen', tenantId: TENANT_A, email: 'ogr_abs@ornek.com' });
    await seedDoc('absence_notices', 'abs_6', baseAbsenceNoticePayload({ id: 'abs_6' }));
    const db = authedContext('teacher_abs', { email: 'ogr_abs@ornek.com', email_verified: true }).firestore();
    await assertFails(db.collection('absence_notices').doc('abs_6').update({ status: 'Görüldü', startDate: '2026-07-01' }));
    await assertSucceeds(db.collection('absence_notices').doc('abs_6').update({ status: 'Görüldü', reviewedBy: 'ogr_abs@ornek.com', reviewedAt: '2026-07-24T11:00:00.000Z' }));
    await assertFails(db.collection('absence_notices').doc('abs_6').update({ status: 'Beklemede' }));
  });
  test('Yönetici DELETE ✓; Öğretmen DELETE ✗', async () => {
    await seedParentAndStudent();
    await seedUser('admin_abs', { role: 'Yönetici', tenantId: TENANT_A, email: 'adm_abs@ornek.com' });
    await seedUser('teacher_abs2', { role: 'Öğretmen', tenantId: TENANT_A, email: 'ogr2_abs@ornek.com' });
    await seedDoc('absence_notices', 'abs_7', baseAbsenceNoticePayload({ id: 'abs_7' }));
    await assertFails(authedContext('teacher_abs2', { email: 'ogr2_abs@ornek.com', email_verified: true }).firestore().collection('absence_notices').doc('abs_7').delete());
    await assertSucceeds(authedContext('admin_abs', { email: 'adm_abs@ornek.com', email_verified: true }).firestore().collection('absence_notices').doc('abs_7').delete());
  });
  test("students.attendanceMeta yazımı hasOnly'e takılmaz ✓", async () => {
    await seedUser('admin_meta', { role: 'Yönetici', tenantId: TENANT_A, email: 'adm_meta@ornek.com' });
    await seedDoc('students', 'student_meta', { tenantId: TENANT_A, firstName: 'A', lastName: 'B', parentEmail: 'x@y.com' });
    const db = authedContext('admin_meta', { email: 'adm_meta@ornek.com', email_verified: true }).firestore();
    await assertSucceeds(db.collection('students').doc('student_meta').update({
      attendance: { '2026-07-24': 'Geç' },
      attendanceMeta: { '2026-07-24': { note: 'Servis gecikti' } },
    }));
  });
});
```

(Sabitler/yardımcılar — `TENANT_A`, `seedUser`, `seedDoc`, `authedContext`, `assertSucceeds`, `assertFails` — dosyada zaten tanımlı; İMZALARI dosyanın başındaki mevcut kullanımlarından doğrula ve birebir aynı biçimde çağır.)

- [ ] **Step 2: FAIL doğrula** — `npm run test:rules` → yeni testler FAIL (koleksiyon kuralı yok → create deny ama "veli create ✓" testi düşer; attendanceMeta hasOnly'e takılır). Emülatör yerelde koşamıyorsa (Java yok): bu adımı "FAIL doğrulanamadı — CI'da koşacak" diye işaretle ve Step 3-4 sonrası kural dosyasını `firebase emulators:exec` yerine gözle + tsc ile doğrula; Görev 14 raporunda açıkça belirt.

- [ ] **Step 3: `isValidStudent`'a alan ekle** — `firestore.rules:136`'daki `'attendance', 'dailyReports'` satırını şu hale getir:

```
        'attendance', 'attendanceMeta', 'dailyReports'
```

- [ ] **Step 4: Yeni koleksiyon bloğu** — `kvkk_requests` match bloğunun kapanışından (satır ~786) sonra ekle:

```
    // --- FAZ-DVM: Veli mazeret bildirimleri (absence_notices) ---
    // kvkk_requests deseninin kopyası (spec §3.3): Veli YALNIZ kendi öğrencisi
    // için ve 'Beklemede' statüsüyle bildirim açar; görüldü işareti (status/
    // reviewedBy/reviewedAt) Yönetici+Öğretmen'de, çekirdek alanlar sabittir.
    // Statü geçişi TEK yönlüdür: 'Beklemede' -> 'Görüldü'.
    function isValidAbsenceNotice(data) {
      return data.tenantId is string && data.tenantId.size() > 0 && data.tenantId.size() <= 128
        && data.studentId is string && data.studentId.size() > 0 && data.studentId.size() <= 128
        && data.startDate is string && data.startDate.size() == 10
        && data.endDate is string && data.endDate.size() == 10
        && data.startDate <= data.endDate
        && data.category in ['Hastalık', 'Seyahat', 'Diğer']
        && data.status in ['Beklemede', 'Görüldü']
        && data.createdBy is string && data.createdBy.size() > 0 && data.createdBy.size() <= 256
        && data.createdAt is string && data.createdAt.size() > 0 && data.createdAt.size() <= 64
        && (!('note' in data) || (data.note is string && data.note.size() <= 500))
        && data.keys().hasOnly([
          'id', 'tenantId', 'studentId', 'startDate', 'endDate', 'category',
          'note', 'status', 'createdBy', 'createdAt', 'reviewedBy', 'reviewedAt'
        ]);
    }

    match /absence_notices/{noticeId} {
      allow read: if isSignedIn() && getUserData() != null && (
        ((isYonetici() || isOgretmen()) && (resource == null || existing().tenantId == getUserData().tenantId)) ||
        (isVeli() && resource != null && existing().tenantId == getUserData().tenantId &&
         isParentOfStudent(existing().studentId))
      );
      allow create: if isSignedIn() && getUserData() != null &&
        isValidAbsenceNotice(incoming()) &&
        incoming().tenantId == getUserData().tenantId && (
          isYonetici() ||
          (isVeli() && incoming().status == 'Beklemede' && isParentOfStudent(incoming().studentId))
        );
      allow update: if (isYonetici() || isOgretmen()) && getUserData() != null &&
        existing().tenantId == getUserData().tenantId &&
        incoming().tenantId == existing().tenantId &&
        isValidAbsenceNotice(incoming()) &&
        incoming().studentId == existing().studentId &&
        incoming().startDate == existing().startDate &&
        incoming().endDate == existing().endDate &&
        incoming().category == existing().category &&
        incoming().createdBy == existing().createdBy &&
        incoming().createdAt == existing().createdAt &&
        (!('note' in existing()) || incoming().note == existing().note) &&
        existing().status == 'Beklemede' && incoming().status == 'Görüldü';
      allow delete: if isYonetici() && getUserData() != null && existing().tenantId == getUserData().tenantId;
    }
```

- [ ] **Step 5: Tipleri ekle** — `src/types.ts`'e (KvkkRequest tipinin yanına) Interfaces bölümündeki `AbsenceNotice` tanımlarını aynen ekle.

- [ ] **Step 6: PASS + commit**

```bash
npm run test:rules   # emülatör yoksa: not düş, tsc ile devam
npm run lint
git add firestore.rules src/types.ts test/firestore.rules.test.ts
git commit -m "feat(devamsizlik): absence_notices koleksiyonu kuralları + attendanceMeta alanı + emülatör testleri"
```

---

### Görev 6: Çevrimdışı kuyruk `attendance_meta` + saf birleştirme modülü

**Files:**
- Modify: `src/utils/indexedDB.ts:12-19`
- Create: `src/utils/offlineMerge.ts`
- Modify: `src/components/TeacherPortalPanel.tsx:128-166` (flush döngüsü saf modüle iner)
- Test: `test/offlineMerge.unit.test.ts`

**Interfaces:**
- Produces: `OfflineUpdate.type` union'ına `'attendance_meta'` eklenir (`data: { note?: string; noticeId?: string }`). `applyOfflineUpdatesToStudents(students: Student[], updates: OfflineUpdate[]): Student[]` (`src/utils/offlineMerge.ts`) — TeacherPortalPanel flush'ı bunu çağırır.
- Consumes: `AttendanceMetaEntry` (Görev 2).

- [ ] **Step 1: Başarısız test** — `test/offlineMerge.unit.test.ts`:

```ts
import { describe, expect, test } from 'vitest';
import { applyOfflineUpdatesToStudents } from '../src/utils/offlineMerge';

const student = (id: string) => ({ id, attendance: {}, attendanceMeta: {}, dailyReports: {}, documents: {} } as any);

describe('applyOfflineUpdatesToStudents', () => {
  test('attendance + attendance_meta + daily_report + student_document dalları', () => {
    const out = applyOfflineUpdatesToStudents([student('s1')], [
      { id: 'u1', type: 'attendance', studentId: 's1', date: '2026-07-24', data: 'Geç', timestamp: 1 },
      { id: 'u2', type: 'attendance_meta', studentId: 's1', date: '2026-07-24', data: { note: 'Servis gecikti' }, timestamp: 2 },
      { id: 'u3', type: 'daily_report', studentId: 's1', date: '2026-07-24', data: { food: 'Tümü', sleep: 'Uyudu', activity: '', mood: 'Mutlu', notes: '' }, timestamp: 3 },
      { id: 'u4', type: 'student_document', studentId: 's1', date: '2026-07-24', data: { docKey: 'asiKarti', value: true }, timestamp: 4 },
    ] as any);
    expect(out[0].attendance['2026-07-24']).toBe('Geç');
    expect(out[0].attendanceMeta['2026-07-24']).toEqual({ note: 'Servis gecikti' });
    expect(out[0].dailyReports['2026-07-24'].food).toBe('Tümü');
    expect(out[0].documents.asiKarti).toBe(true);
  });

  test('eşleşmeyen öğrenci AYNI referansla döner (KRT-7)', () => {
    const s2 = student('s2');
    const out = applyOfflineUpdatesToStudents([student('s1'), s2],
      [{ id: 'u1', type: 'attendance', studentId: 's1', date: '2026-07-24', data: 'Yok', timestamp: 1 }] as any);
    expect(out[1]).toBe(s2);
  });
});
```

- [ ] **Step 2: FAIL doğrula** — modül yok.

- [ ] **Step 3: Uygula** —
  - `src/utils/indexedDB.ts:14`: `type: 'attendance' | 'attendance_meta' | 'daily_report' | 'student_document';` (yorum satırını da güncelle: attendance → status string; attendance_meta → `{ note?, noticeId? }`).
  - `src/utils/offlineMerge.ts` (TeacherPortalPanel:130-162'deki mevcut map mantığının saf kopyası + yeni dal):

```ts
// src/utils/offlineMerge.ts
//
// FAZ-DVM — çevrimdışı kuyruk birleştirmesi SAF modül (TeacherPortalPanel
// flush döngüsünden çıkarıldı; test edilebilirlik + 'attendance_meta' dalı).

import { Student } from '../types';
import { OfflineUpdate } from './indexedDB';

export function applyOfflineUpdatesToStudents(students: Student[], updates: OfflineUpdate[]): Student[] {
  let merged = students;
  for (const update of updates) {
    merged = merged.map((s) => {
      if (s.id !== update.studentId) return s;
      if (update.type === 'attendance') {
        return { ...s, attendance: { ...(s.attendance || {}), [update.date]: update.data } };
      }
      if (update.type === 'attendance_meta') {
        return { ...s, attendanceMeta: { ...(s.attendanceMeta || {}), [update.date]: update.data } };
      }
      if (update.type === 'daily_report') {
        return { ...s, dailyReports: { ...(s.dailyReports || {}), [update.date]: update.data } };
      }
      if (update.type === 'student_document') {
        return { ...s, documents: { ...s.documents, [update.data.docKey]: update.data.value } };
      }
      return s;
    });
  }
  return merged;
}
```

  - `TeacherPortalPanel.tsx:128-166`: `let mergedStudents = [...students]; for (...) {...}` bloğunu şu üç satıra indir (dequeue döngüsü kalır):

```ts
      const mergedStudents = applyOfflineUpdatesToStudents(students, queue);
      for (const update of queue) {
        await dequeueOfflineUpdate(update.id);
      }
```

- [ ] **Step 4: PASS + commit**

```bash
npm run test:unit -- offlineMerge && npm run lint
git add src/utils/indexedDB.ts src/utils/offlineMerge.ts src/components/TeacherPortalPanel.tsx test/offlineMerge.unit.test.ts
git commit -m "feat(devamsizlik): çevrimdışı kuyruğa attendance_meta tipi; flush birleştirmesi saf modüle çıkarıldı"
```

---

### Görev 7: Mazeret doğrulayıcı + `absenceNotices` repository + veli mazeret kartı

**Files:**
- Create: `src/utils/absenceNotices.ts`
- Create: `src/lib/repositories/absenceNotices.ts` (şablon: `src/lib/repositories/kvkkRequests.ts` — birebir desen)
- Create: `src/components/attendance/ParentAbsenceNoticeCard.tsx` (şablon: `src/components/kvkk/ParentDataRightsCard.tsx`)
- Create: `src/lib/i18n/translations/absence.ts` + `translations.ts`'e import/spread + `locale-en.ts` `absenceEn` + `locale-ar.ts` `absenceAr`
- Modify: `src/components/ParentPortalPanel.tsx` (kart grid'ine mount — `ParentDataRightsCard` satırının, ~:791, yanına)
- Test: `test/absenceNotices.unit.test.ts`

**Interfaces:**
- Produces (utils): `MAX_NOTE_LENGTH = 500`, `MAX_PAST_DAYS = 7`, `validateAbsenceNoticeInput(input: { startDate: string; endDate: string; category?: string; note?: string }, todayISO: string): { ok: true } | { ok: false; error: 'dateOrder' | 'tooFarPast' | 'missingCategory' | 'noteTooLong' }`, `findPendingNoticeForDate(notices: AbsenceNotice[], studentId: string, dateISO: string): AbsenceNotice | null`.
- Produces (repo): `subscribeStudentAbsenceNotices(tenantId, studentId, cb, limit?)`, `subscribeTenantAbsenceNotices(tenantId, cb, limit?)`, `addAbsenceNotice(input: Omit<AbsenceNotice, 'id' | 'createdAt'>): Promise<AbsenceNotice>`, `markAbsenceNoticeSeen(notice: AbsenceNotice, reviewedBy: string): Promise<AbsenceNotice>`.
- Consumes: `AbsenceNotice` tipleri (Görev 5).

- [ ] **Step 1: Başarısız test** — `test/absenceNotices.unit.test.ts`:

```ts
import { describe, expect, test } from 'vitest';
import { findPendingNoticeForDate, validateAbsenceNoticeInput } from '../src/utils/absenceNotices';

const T = '2026-07-24';
const notice = (o: Record<string, unknown> = {}) => ({
  id: 'n1', tenantId: 't1', studentId: 's1', startDate: '2026-07-24', endDate: '2026-07-25',
  category: 'Hastalık', status: 'Beklemede', createdBy: 'v@e.com', createdAt: '2026-07-23T10:00:00Z', ...o,
} as any);

describe('validateAbsenceNoticeInput', () => {
  test('geçerli girdi', () => {
    expect(validateAbsenceNoticeInput({ startDate: '2026-07-25', endDate: '2026-07-26', category: 'Hastalık', note: 'x' }, T)).toEqual({ ok: true });
  });
  test('start > end → dateOrder', () => {
    expect(validateAbsenceNoticeInput({ startDate: '2026-07-27', endDate: '2026-07-26', category: 'Diğer' }, T)).toEqual({ ok: false, error: 'dateOrder' });
  });
  test('7 günden eski başlangıç → tooFarPast', () => {
    expect(validateAbsenceNoticeInput({ startDate: '2026-07-16', endDate: '2026-07-16', category: 'Diğer' }, T)).toEqual({ ok: false, error: 'tooFarPast' });
  });
  test('kategori yok → missingCategory; 501 karakter not → noteTooLong', () => {
    expect(validateAbsenceNoticeInput({ startDate: T, endDate: T }, T)).toEqual({ ok: false, error: 'missingCategory' });
    expect(validateAbsenceNoticeInput({ startDate: T, endDate: T, category: 'Diğer', note: 'a'.repeat(501) }, T)).toEqual({ ok: false, error: 'noteTooLong' });
  });
});

describe('findPendingNoticeForDate', () => {
  test('tarih aralığındaki Beklemede bildirim bulunur; Görüldü/başka öğrenci bulunmaz', () => {
    const list = [notice(), notice({ id: 'n2', status: 'Görüldü' }), notice({ id: 'n3', studentId: 's2' })];
    expect(findPendingNoticeForDate(list, 's1', '2026-07-25')?.id).toBe('n1');
    expect(findPendingNoticeForDate(list, 's1', '2026-07-27')).toBeNull();
    expect(findPendingNoticeForDate(list, 's3', '2026-07-24')).toBeNull();
  });
});
```

- [ ] **Step 2: FAIL doğrula.**

- [ ] **Step 3: `src/utils/absenceNotices.ts` yaz:**

```ts
// src/utils/absenceNotices.ts — FAZ-DVM veli mazeret bildirimi SAF yardımcıları.
import { AbsenceNotice } from '../types';

export const MAX_NOTE_LENGTH = 500;
export const MAX_PAST_DAYS = 7;

function addDaysISO(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d + days);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

export type AbsenceNoticeValidation =
  | { ok: true }
  | { ok: false; error: 'dateOrder' | 'tooFarPast' | 'missingCategory' | 'noteTooLong' };

/** İstemci tarafı doğrulama (spec §7) — kural düzeyinde tarih penceresi zorlanmaz. */
export function validateAbsenceNoticeInput(
  input: { startDate: string; endDate: string; category?: string; note?: string },
  todayISO: string
): AbsenceNoticeValidation {
  if (!input.startDate || !input.endDate || input.startDate > input.endDate) return { ok: false, error: 'dateOrder' };
  if (input.startDate < addDaysISO(todayISO, -MAX_PAST_DAYS)) return { ok: false, error: 'tooFarPast' };
  if (!input.category) return { ok: false, error: 'missingCategory' };
  if ((input.note ?? '').length > MAX_NOTE_LENGTH) return { ok: false, error: 'noteTooLong' };
  return { ok: true };
}

/** O gün için bekleyen (Beklemede + tarih aralığı kapsayan) bildirim. */
export function findPendingNoticeForDate(
  notices: AbsenceNotice[],
  studentId: string,
  dateISO: string
): AbsenceNotice | null {
  return (
    notices.find(
      (n) => n.studentId === studentId && n.status === 'Beklemede' && n.startDate <= dateISO && dateISO <= n.endDate
    ) ?? null
  );
}
```

- [ ] **Step 4: PASS doğrula, sonra repository'yi yaz** — `src/lib/repositories/absenceNotices.ts`: `kvkkRequests.ts`'in TAM kopya deseni; farklar: `STORAGE_KEY = 'anaokulu_absence_notices'`, koleksiyon `'absence_notices'`, sıralama alanı `createdAt` DESC, id öneki `abs_`, `decideKvkkRequest` yerine:

```ts
/** Görüldü işareti: yalnız status + reviewedBy/reviewedAt yazılır (çekirdek sabit — rules da zorlar). */
export async function markAbsenceNoticeSeen(notice: AbsenceNotice, reviewedBy: string): Promise<AbsenceNotice> {
  const seen: AbsenceNotice = { ...notice, status: 'Görüldü', reviewedBy, reviewedAt: new Date().toISOString() };
  if (!isOnline()) {
    saveLocalAbsenceNotices(loadLocalAbsenceNotices().map((n) => (n.id === notice.id ? seen : n)));
    notifyOfflineListeners();
    return seen;
  }
  await dbAdapter.saveDoc('absence_notices', seen.id, seen);
  return seen;
}
```

`addAbsenceNotice` de `addKvkkRequest` gibi: `id: 'abs_' + Date.now() + '_' + rasgele`, `createdAt: new Date().toISOString()`, `note === undefined` ise anahtarı düşür.

- [ ] **Step 5: Veli kartı** — `src/components/attendance/ParentAbsenceNoticeCard.tsx` (ParentDataRightsCard iskeleti: props `{ tenantId, student, parentDisplayName }`; `useEffect` ile `subscribeStudentAbsenceNotices(tenantId, student.id, setNotices)` — öğrenci değişiminde liste sıfırlanır + cleanup):
  - Form: `startDate`/`endDate` (`<input type="date">`), kategori (`'Hastalık' | 'Seyahat' | 'Diğer'` seçim butonları), not (`<textarea maxLength={500}>`).
  - Gönder: `navigator.onLine` false ise `toast.error(t('absence.offlineError'))` ve ÇIK (spec §7: veli formu kuyruklanmaz); `validateAbsenceNoticeInput` hatasında ilgili `t('absence.err' + Hata)` toast'ı; geçerliyse:

```ts
      await addAbsenceNotice({
        tenantId, studentId: student.id,
        startDate, endDate, category, note: note.trim() || undefined,
        status: 'Beklemede', createdBy: parentDisplayName,
      });
      toast.success(t('absence.submitted'));
```

  - Altta liste: tarih aralığı + kategori + durum rozeti (`Beklemede` amber `Clock` / `Görüldü` emerald `CheckCircle2`), `aria-label`'lı.
  - `ParentPortalPanel.tsx`: `ParentDataRightsCard`'ın mount edildiği grid'e (satır ~791 civarı) aynı prop'larla `<ParentAbsenceNoticeCard tenantId={tenantId} student={selectedStudent} parentDisplayName={...} />` ekle (aynı satırdaki mevcut prop kaynaklarını birebir kullan).

- [ ] **Step 6: i18n `absence.ts` (ÜÇ dosya)** — `src/lib/i18n/translations/absence.ts`:

```ts
// FAZ-DVM — veli mazeret bildirimi + devam geçmişi kartları.
export const absenceTr = {
  'absence.cardTitle': 'Mazeret Bildirimi',
  'absence.cardHint': 'Çocuğunuz gelmeyecekse önceden bildirin; öğretmen yoklamada görür.',
  'absence.startDate': 'Başlangıç',
  'absence.endDate': 'Bitiş',
  'absence.category': 'Sebep',
  'absence.categoryHastalik': 'Hastalık',
  'absence.categorySeyahat': 'Seyahat',
  'absence.categoryDiger': 'Diğer',
  'absence.note': 'Açıklama (isteğe bağlı)',
  'absence.submit': 'Bildir',
  'absence.submitted': 'Mazeret bildirimi iletildi.',
  'absence.offlineError': 'Bağlantı yok — mazeret bildirimi için internet gerekir.',
  'absence.errDateOrder': 'Tarih aralığı geçersiz (başlangıç bitişten sonra olamaz).',
  'absence.errTooFarPast': 'Başlangıç en fazla 7 gün geçmişte olabilir.',
  'absence.errMissingCategory': 'Lütfen bir sebep seçin.',
  'absence.errNoteTooLong': 'Açıklama 500 karakteri aşamaz.',
  'absence.statusPending': 'Beklemede',
  'absence.statusSeen': 'Görüldü',
  'absence.listTitle': 'Bildirimlerim',
  'absence.listEmpty': 'Henüz mazeret bildirimi yok.',
  'absence.historyTitle': 'Devam Geçmişi',
  'absence.historyEmpty': 'Bu dönemde yoklama kaydı yok.',
  'absence.historyPresent': 'Devam',
  'absence.historyLate': 'Geç',
  'absence.historyExcused': 'İzinli',
  'absence.historyAbsent': 'Devamsız',
} as const;
```

`translations.ts`: `import { absenceTr } from './translations/absence';` + `tr` spread listesine `...absenceTr`. `locale-en.ts`: `const absenceEn: Record<keyof typeof absenceTr, string> = { ... }` (İngilizce karşılıklar: 'Absence Notice', 'Report in advance...', 'Start', 'End', 'Reason', 'Illness', 'Travel', 'Other', 'Note (optional)', 'Submit', 'Notice submitted.', 'No connection — reporting requires internet.', 'Invalid date range (start cannot be after end).', 'Start can be at most 7 days in the past.', 'Please pick a reason.', 'Note cannot exceed 500 characters.', 'Pending', 'Seen', 'My notices', 'No absence notices yet.', 'Attendance History', 'No attendance records in this period.', 'Present', 'Late', 'Excused', 'Absent') ve en spread'ine ekle. `locale-ar.ts`: aynı anahtar kümesinin Arapça karşılıkları (`إشعار الغياب`, `أبلغ مسبقًا...`, `البداية`, `النهاية`, `السبب`, `مرض`, `سفر`, `أخرى`, `ملاحظة (اختياري)`, `إرسال`, `تم إرسال الإشعار.`, `لا يوجد اتصال — يتطلب الإبلاغ اتصالاً بالإنترنت.`, `نطاق التاريخ غير صالح.`, `يمكن أن تكون البداية قبل 7 أيام كحد أقصى.`, `يرجى اختيار السبب.`, `لا يمكن أن تتجاوز الملاحظة 500 حرف.`, `قيد الانتظار`, `تمت المشاهدة`, `إشعاراتي`, `لا توجد إشعارات غياب بعد.`, `سجل الحضور`, `لا توجد سجلات حضور في هذه الفترة.`, `حاضر`, `متأخر`, `بإذن`, `غائب`).

- [ ] **Step 7: Kapı + commit**

```bash
npm run lint && npm run test:unit -- absenceNotices && npm run test:ui
git add src/utils/absenceNotices.ts src/lib/repositories/absenceNotices.ts src/components/attendance/ src/components/ParentPortalPanel.tsx src/lib/i18n test/absenceNotices.unit.test.ts
git commit -m "feat(devamsizlik): veli mazeret bildirimi — doğrulayıcı, absence_notices repository ve veli kartı"
```

---

### Görev 8: Veli devam geçmişi kartı (salt-okunur)

**Files:**
- Modify: `src/utils/attendance.ts` (+`computeStudentAttendanceSummary`)
- Create: `src/components/attendance/ParentAttendanceHistoryCard.tsx`
- Modify: `src/components/ParentPortalPanel.tsx` (mount, mazeret kartının yanına)
- Test: `test/attendance.unit.test.ts` (+describe)

**Interfaces:**
- Produces: `computeStudentAttendanceSummary(student: Pick<Student,'attendance'|'attendanceMeta'>, startISO: string, endISO: string): { days: Array<{ date: string; status: AttendanceStatus; note?: string }>; totals: ClassAttendanceCounts }` — `days` tarihe göre AZALAN sıralı; `totals.notTaken` bu bağlamda 0 sabitlenir (yalnız kayıtlı günler listelenir).
- Consumes: `ClassAttendanceCounts` (Görev 4), i18n `absence.history*` (Görev 7).

- [ ] **Step 1: Başarısız test** — `test/attendance.unit.test.ts`'e:

```ts
describe('computeStudentAttendanceSummary', () => {
  test('aralık filtreli, azalan sıralı, notlar bağlanmış', () => {
    const s = {
      attendance: { '2026-07-01': 'Yok', '2026-07-02': 'Geç', '2026-06-30': 'Burada' },
      attendanceMeta: { '2026-07-02': { note: 'Servis' } },
    } as any;
    const r = computeStudentAttendanceSummary(s, '2026-07-01', '2026-07-31');
    expect(r.days.map((d) => d.date)).toEqual(['2026-07-02', '2026-07-01']);
    expect(r.days[0].note).toBe('Servis');
    expect(r.totals).toEqual({ present: 0, late: 1, absent: 1, excused: 0, notTaken: 0 });
  });
});
```

- [ ] **Step 2: FAIL doğrula; Step 3: uygula** — `src/utils/attendance.ts`'e:

```ts
export interface StudentAttendanceSummary {
  days: Array<{ date: string; status: AttendanceStatus; note?: string }>;
  totals: ClassAttendanceCounts;
}

export function computeStudentAttendanceSummary(
  student: Pick<Student, 'attendance' | 'attendanceMeta'>,
  startISO: string,
  endISO: string
): StudentAttendanceSummary {
  const att = student.attendance || {};
  const days = Object.keys(att)
    .filter((d) => d >= startISO && d <= endISO)
    .sort()
    .reverse()
    .map((date) => ({ date, status: att[date], note: student.attendanceMeta?.[date]?.note }));
  const totals: ClassAttendanceCounts = { present: 0, late: 0, absent: 0, excused: 0, notTaken: 0 };
  for (const d of days) {
    if (d.status === 'Burada') totals.present++;
    else if (d.status === 'Geç') totals.late++;
    else if (d.status === 'Yok') totals.absent++;
    else if (d.status === 'İzinli') totals.excused++;
  }
  return { days, totals };
}
```

- [ ] **Step 4: PASS; Step 5: kart** — `ParentAttendanceHistoryCard.tsx`: props `{ student: Student }`; son 30 gün (`startISO = bugünden 29 gün önce`) özeti; üstte 4 sayaç rozeti (`absence.historyPresent/Late/Excused/Absent` etiketleri), altta gün listesi (tarih `formatDate`, durum rozeti — DailyReportCard renk deseni, varsa not italik). Kayıt yoksa `absence.historyEmpty`. `ParentPortalPanel`'e mount et.

- [ ] **Step 6: Kapı + commit** — `npm run lint && npm run test:unit -- attendance && npm run test:ui`; `git commit -m "feat(devamsizlik): veli devam geçmişi kartı + öğrenci dönem özeti saf fonksiyonu"`.

---

### Görev 9: Öğretmen mazeret rozeti + "Mazereti uygula" + otomatik Görüldü

**Files:**
- Modify: `src/components/TeacherPortalPanel.tsx` (bildirim aboneliği + iki yeni handler + mevcut `handleToggleAttendance` genişletmesi)
- Modify: `src/components/teacher/AttendanceSection.tsx` (rozet + uygula butonu + not girişi)
- Modify: `src/lib/i18n/translations/teacher.ts` + EN/AR
- Test: (saf mantık Görev 7'deki `findPendingNoticeForDate` ile test edildi; burada tsc + test:ui kapısı)

**Interfaces:**
- Consumes: `subscribeTenantAbsenceNotices`, `markAbsenceNoticeSeen`, `findPendingNoticeForDate` (Görev 7); `queueOfflineUpdate('attendance_meta', ...)` (Görev 6).
- Produces: `AttendanceSection` yeni prop'ları: `pendingNoticeByStudentId: Record<string, AbsenceNotice>`, `onApplyNotice(studentId: string, notice: AbsenceNotice): void|Promise<void>`, `onSetAttendanceNote(studentId: string, note: string): void|Promise<void>`.

- [ ] **Step 1: TeacherPortalPanel — abonelik ve handler'lar:**

```ts
  const [absenceNotices, setAbsenceNotices] = React.useState<AbsenceNotice[]>([]);
  React.useEffect(() => {
    if (!tenantId) return;
    const unsub = subscribeTenantAbsenceNotices(tenantId, setAbsenceNotices);
    return unsub;
  }, [tenantId]);

  const pendingNoticeByStudentId = React.useMemo(() => {
    const map: Record<string, AbsenceNotice> = {};
    for (const s of classStudents) {
      const n = findPendingNoticeForDate(absenceNotices, s.id, attendanceDate);
      if (n) map[s.id] = n;
    }
    return map;
  }, [absenceNotices, classStudents, attendanceDate]);
```

  - `handleToggleAttendance`'ı genişlet: yazımdan sonra, o öğrenci+tarih için bekleyen bildirim varsa OTOMATİK `markAbsenceNoticeSeen(notice, user.email ?? user.name)` çağır (spec §5.1 mekanizması — elle işaretleme bildirimi "Görüldü" yapar, uygulamaz). `await` edilir, hata `toast.error` ile yutulur (yoklama yazımı geri alınmaz).
  - Yeni `handleApplyNotice(studentId, notice)`: öğrenciyi map'le — `attendance[attendanceDate] = 'İzinli'`, `attendanceMeta[attendanceDate] = { note: notice.note, noticeId: notice.id }` (note yoksa yalnız noticeId); çevrimdışıysa `queueOfflineUpdate('attendance', ...)` + `queueOfflineUpdate('attendance_meta', ...)`; `onUpdateStudents(updated)`; ardından çevrimiçiyse `markAbsenceNoticeSeen`. (Not: çevrimdışında bildirim 'Görüldü' YAPILMAZ — repository'nin offline dalı yalnız localStorage'ı değiştirir, bilinçli sınırlama; rozet bağlantı gelene dek kalır.)
  - Yeni `handleSetAttendanceNote(studentId, note)`: `attendanceMeta[attendanceDate] = { ...(mevcut meta), note: note.trim() || undefined }` (boşsa anahtar düşer); çevrimdışıysa `queueOfflineUpdate('attendance_meta', studentId, attendanceDate, { note })`; `onUpdateStudents(updated)`.
  - Üç yeni prop'u `<AttendanceSection>`'a geçir.

- [ ] **Step 2: AttendanceSection UI:**
  - Öğrenci satırında `pendingNoticeByStudentId[student.id]` varsa isim yanında amber rozet: `<span aria-label={t('teacher.noticeBadgeAria')} className="...">{t('teacher.noticeBadge')}</span>` + kategori/tarih aralığı title; yanında küçük buton `t('teacher.applyNotice')` → `onApplyNotice(student.id, notice)`.
  - `studentAttendance === 'Yok' || studentAttendance === 'İzinli'` iken satır altında açılan not girişi (`<input maxLength={500}>` + kaydet butonu `t('teacher.noteSave')`) → `onSetAttendanceNote`. Mevcut not `student.attendanceMeta?.[attendanceDate]?.note` ile önceden doldurulur.

- [ ] **Step 3: i18n (ÜÇ dosya)** — `teacher.ts`: `'teacher.noticeBadge': 'Mazeret bildirimi'`, `'teacher.noticeBadgeAria': 'Veliden bekleyen mazeret bildirimi var'`, `'teacher.applyNotice': 'Mazereti uygula'`, `'teacher.noteLabel': 'Mazeret notu'`, `'teacher.noteSave': 'Notu kaydet'`. EN: 'Absence notice', 'A pending absence notice from the parent exists', 'Apply excuse', 'Excuse note', 'Save note'. AR: `'إشعار غياب'`, `'يوجد إشعار غياب معلق من ولي الأمر'`, `'تطبيق العذر'`, `'ملاحظة العذر'`, `'حفظ الملاحظة'`.

- [ ] **Step 4: Kapı + commit** — `npm run lint && npm run test:ui && npm run test:unit`; `git commit -m "feat(devamsizlik): öğretmen yoklamasında mazeret rozeti, tek dokunuş uygulama ve not girişi"`.

---

### Görev 10: Yönetici rapor hesapları — `attendance.ts` genişletmesi

**Files:**
- Modify: `src/utils/attendance.ts`
- Test: `test/attendance.unit.test.ts` (+3 describe)

**Interfaces:**
- Produces:
  - `computeTodayByBranch(students: Student[], teachers: TeacherClass[], dateISO: string): BranchDayRow[]` — `BranchDayRow = { classId: string; branchName: string; group: string; total: number; counts: ClassAttendanceCounts; taken: boolean }`; `teachers` listesindeki HER şube için satır üretir (öğrencisi 0 olsa bile), `taken = total > 0 && counts.notTaken < total` DEĞİL — doğrusu: `taken = (counts.present + counts.late + counts.absent + counts.excused) > 0`.
  - `computeStudentPeriodRows(students: Student[], teachers: TeacherClass[], startISO: string, endISO: string, todayISO: string, periodThreshold: number): StudentPeriodRow[]` — `StudentPeriodRow = { studentId: string; name: string; branchName: string; counts: ClassAttendanceCounts; recorded: number; rate: number; isChronic: boolean; isOverPeriodThreshold: boolean }`; `rate = Math.round(((present + late) / recorded) * 100)`; yalnız `recorded > 0` satırlar; `absent` azalan sıralı.
  - `computeMonthlyMatrix(students: Student[], classId: string, monthISO: string /* 'YYYY-MM' */): { days: string[]; rows: Array<{ studentId: string; name: string; cells: Array<AttendanceStatus | null>; totals: ClassAttendanceCounts }> }` — `days` ayın tüm günleri.
- Consumes: `isChronicAbsent` (Görev 1), `ClassAttendanceCounts` (Görev 4).

- [ ] **Step 1: Başarısız testler** — `test/attendance.unit.test.ts`'e:

```ts
describe('computeTodayByBranch', () => {
  test('kayıtsız şube taken=false; Geç ayrı sayılır', () => {
    const teachers = [
      { id: 'c1', branchName: 'Papatya', group: 'Sabah' },
      { id: 'c2', branchName: 'Menekşe', group: 'Öğle' },
    ] as any;
    const students = [
      { id: 's1', firstName: 'A', lastName: 'B', assignedClassId: 'c1', attendance: { '2026-07-24': 'Geç' } },
      { id: 's2', firstName: 'C', lastName: 'D', assignedClassId: 'c2', attendance: {} },
    ] as any;
    const rows = computeTodayByBranch(students, teachers, '2026-07-24');
    expect(rows.find((r) => r.classId === 'c1')!.taken).toBe(true);
    expect(rows.find((r) => r.classId === 'c1')!.counts.late).toBe(1);
    expect(rows.find((r) => r.classId === 'c2')!.taken).toBe(false);
  });
});

describe('computeStudentPeriodRows', () => {
  test('rate Geç dahil; kronik rozet 7/3 kuralından', () => {
    const teachers = [{ id: 'c1', branchName: 'Papatya', group: 'Sabah' }] as any;
    const students = [{
      id: 's1', firstName: 'A', lastName: 'B', assignedClassId: 'c1',
      attendance: { '2026-07-20': 'Yok', '2026-07-22': 'Yok', '2026-07-24': 'Yok', '2026-07-23': 'Geç' },
    }] as any;
    const rows = computeStudentPeriodRows(students, teachers, '2026-07-01', '2026-07-31', '2026-07-24', 10);
    expect(rows[0].recorded).toBe(4);
    expect(rows[0].rate).toBe(25); // (0+1)/4
    expect(rows[0].isChronic).toBe(true);
    expect(rows[0].isOverPeriodThreshold).toBe(false);
  });
});

describe('computeMonthlyMatrix', () => {
  test('ay günleri tam; hücreler durum/null; toplamlar doğru', () => {
    const students = [{ id: 's1', firstName: 'A', lastName: 'B', assignedClassId: 'c1', attendance: { '2026-02-03': 'Burada', '2026-02-04': 'Yok' } }] as any;
    const m = computeMonthlyMatrix(students, 'c1', '2026-02');
    expect(m.days.length).toBe(28);
    expect(m.days[0]).toBe('2026-02-01');
    expect(m.rows[0].cells[2]).toBe('Burada');
    expect(m.rows[0].cells[0]).toBeNull();
    expect(m.rows[0].totals).toEqual({ present: 1, late: 0, absent: 1, excused: 0, notTaken: 0 });
  });
});
```

- [ ] **Step 2: FAIL doğrula; Step 3: uygula** — `src/utils/attendance.ts`'e üç fonksiyonu Interfaces'teki imza ve kurallarla yaz:

```ts
export interface BranchDayRow {
  classId: string; branchName: string; group: string;
  total: number; counts: ClassAttendanceCounts; taken: boolean;
}

export function computeTodayByBranch(students: Student[], teachers: TeacherClass[], dateISO: string): BranchDayRow[] {
  return teachers.map((tc) => {
    const classStudents = students.filter((s) => s.assignedClassId === tc.id);
    const counts = computeClassAttendanceCounts(classStudents, dateISO);
    const recorded = counts.present + counts.late + counts.absent + counts.excused;
    return { classId: tc.id, branchName: tc.branchName, group: (tc as any).group ?? '', total: classStudents.length, counts, taken: recorded > 0 };
  });
}

export interface StudentPeriodRow {
  studentId: string; name: string; branchName: string;
  counts: ClassAttendanceCounts; recorded: number; rate: number;
  isChronic: boolean; isOverPeriodThreshold: boolean;
}

export function computeStudentPeriodRows(
  students: Student[], teachers: TeacherClass[],
  startISO: string, endISO: string, todayISO: string, periodThreshold: number
): StudentPeriodRow[] {
  const branchById = new Map(teachers.map((t) => [t.id, t.branchName]));
  const rows: StudentPeriodRow[] = [];
  for (const s of students) {
    const att = s.attendance || {};
    const t: ClassAttendanceCounts = { present: 0, late: 0, absent: 0, excused: 0, notTaken: 0 };
    for (const day of Object.keys(att)) {
      if (day < startISO || day > endISO) continue;
      const v = att[day];
      if (v === 'Burada') t.present++;
      else if (v === 'Geç') t.late++;
      else if (v === 'Yok') t.absent++;
      else if (v === 'İzinli') t.excused++;
    }
    const recorded = t.present + t.late + t.absent + t.excused;
    if (recorded === 0) continue;
    rows.push({
      studentId: s.id,
      name: `${s.firstName} ${s.lastName}`,
      branchName: (s.assignedClassId && branchById.get(s.assignedClassId)) || '—',
      counts: t, recorded,
      rate: Math.round(((t.present + t.late) / recorded) * 100),
      isChronic: isChronicAbsent(att, todayISO),
      isOverPeriodThreshold: t.absent >= periodThreshold,
    });
  }
  rows.sort((a, b) => b.counts.absent - a.counts.absent);
  return rows;
}

export function computeMonthlyMatrix(students: Student[], classId: string, monthISO: string) {
  const [y, m] = monthISO.split('-').map(Number);
  const daysInMonth = new Date(y, m, 0).getDate();
  const days = Array.from({ length: daysInMonth }, (_, i) => `${monthISO}-${String(i + 1).padStart(2, '0')}`);
  const rows = students
    .filter((s) => s.assignedClassId === classId)
    .map((s) => {
      const att = s.attendance || {};
      const cells = days.map((d) => (att[d] as AttendanceStatus | undefined) ?? null);
      const totals: ClassAttendanceCounts = { present: 0, late: 0, absent: 0, excused: 0, notTaken: 0 };
      for (const c of cells) {
        if (c === 'Burada') totals.present++;
        else if (c === 'Geç') totals.late++;
        else if (c === 'Yok') totals.absent++;
        else if (c === 'İzinli') totals.excused++;
      }
      return { studentId: s.id, name: `${s.firstName} ${s.lastName}`, cells, totals };
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'tr'));
  return { days, rows };
}
```

(`isChronicAbsent`'ı `./attendanceThresholds`'tan import et. `TeacherClass.group` alanının gerçek adını `src/types.ts:96+`'dan doğrula — `group` değilse oradaki adı kullan ve `as any`'yi kaldır.)

- [ ] **Step 4: PASS + commit** — `npm run test:unit -- attendance`; `git commit -m "feat(devamsizlik): yönetici rapor agregaları — bugün/şube, dönem satırları, aylık matris"`.

---

### Görev 11: AttendanceTab UI — bugün kartı, öğrenci detayı, kronik rozet, eşik bağlama

**Files:**
- Modify: `src/components/dashboard/AttendanceTab.tsx`
- Modify: `src/lib/i18n/translations/dashattend.ts` + EN/AR
- Test: (hesaplar Görev 10'da test edildi; kapı = tsc + test:ui)

**Interfaces:**
- Consumes: `computeTodayByBranch`, `computeStudentPeriodRows`, `computeStudentAttendanceSummary` (Görev 8/10), `PERIOD_ABSENCE_THRESHOLD_DEFAULT` (Görev 1).

- [ ] **Step 1: Eşik bağla** — satır ~91'deki `useState<number>(10)` başlangıcını `useState<number>(PERIOD_ABSENCE_THRESHOLD_DEFAULT)` yap (davranış aynı, kaynak tek).

- [ ] **Step 2: 'Geç' sayaçları** — `AttendanceStatus` yerel tipini sil, `types.ts`'ten import et; `DayStat`'a `gec: number` ekle (`emptyDayStat` dahil); `applyStatus`'a `else if (status === 'Geç') stat.gec++;`; `recorded`/`rate` hesaplarında (satır ~171-184) `gec`'i toplam ve PAY'a dahil et: `recorded = burada + gec + yok + izinli`, `rate = Math.round(((burada + gec) / recorded) * 100)`. Trend grafiği/özet kartlarına `gec` serisi ekle (`dashattend.summaryLate` etiketiyle; grafikte mevcut seriler deseninde sky rengi).

- [ ] **Step 3: "Bugün" kartı** — ana `useMemo` dışında `const todayRows = React.useMemo(() => computeTodayByBranch(students, teachers ?? [], toISODate(new Date())), [students, teachers]);` ve JSX akışının EN ÜSTÜNE yeni kart: şube başına satır (şube adı + grup + `counts` rozetleri); `!taken` satırlar kırmızı arkaplan + `dashattend.todayNotTaken` uyarı etiketi; hiç `!taken` yoksa yeşil `dashattend.todayAllTaken` banner'ı.

- [ ] **Step 4: Öğrenci tablosu** — `studentRows` üretimini `computeStudentPeriodRows(students, teachers ?? [], startISO, endISO, toISODate(new Date()), absenceThreshold)` çağrısına devret (yerel map'leri sil); tabloda iki AYRI rozet göster: `isOverPeriodThreshold` → mevcut kırmızı rozet ama etiketi `dashattend.periodThresholdBadge` ("Dönem eşiği aşıldı ({threshold})"), `isChronic` → yeni turuncu rozet `dashattend.chronicBadge` ("Son 7 günde kronik"). Satıra `onClick` → `setDetailStudentId(studentId)`; seçiliyken satır altında genişleyen panel: `computeStudentAttendanceSummary(student, startISO, endISO)` gün listesi (tarih + durum + not).

- [ ] **Step 5: i18n (ÜÇ dosya)** — `dashattend.ts`'e: `'dashattend.todayCardTitle': 'Bugün — Şube Durumu'`, `'dashattend.todayNotTaken': 'Yoklama alınmadı'`, `'dashattend.todayAllTaken': 'Tüm şubelerde yoklama alındı'`, `'dashattend.summaryLate': 'Geç'`, `'dashattend.periodThresholdBadge': 'Dönem eşiği aşıldı ({threshold})'`, `'dashattend.chronicBadge': 'Son 7 günde kronik'`, `'dashattend.detailTitle': 'Gün Gün Devam'`, `'dashattend.detailNote': 'Not'`. EN/AR karşılıkları aynı anahtar kümesiyle ('Today — Branch Status', 'Attendance not taken', 'Attendance taken in all branches', 'Late', 'Period threshold exceeded ({threshold})', 'Chronic in last 7 days', 'Day-by-Day Attendance', 'Note' / `'اليوم — حالة الفروع'`, `'لم يتم أخذ الحضور'`, `'تم أخذ الحضور في جميع الفروع'`, `'متأخر'`, `'تم تجاوز حد الفترة ({threshold})'`, `'مزمن في آخر 7 أيام'`, `'الحضور يومًا بيوم'`, `'ملاحظة'`).

- [ ] **Step 6: Kapı + commit** — `npm run lint && npm run test:ui && npm run build`; `git commit -m "feat(devamsizlik): yönetici panosu — bugün kartı, öğrenci detay paneli, kronik/dönem rozetleri"`.

---

### Görev 12: Yazdırılabilir aylık devam çizelgesi

**Files:**
- Create: `src/components/dashboard/AttendanceMonthlyPrintModal.tsx`
- Modify: `src/components/dashboard/AttendanceTab.tsx` ("Yazdır" butonu + modal state)
- Modify: `src/lib/i18n/translations/dashattend.ts` + EN/AR
- Test: (matris Görev 10'da test edildi; kapı = tsc + test:ui + build)

**Interfaces:**
- Consumes: `computeMonthlyMatrix` (Görev 10), `printContent` (`src/utils/printHelper.ts:13` — imza: `printContent(html: string, title: string)`), `getLogoSrc` (`src/utils/logo.ts`), `getConfiguredProvinceHeading` (`src/lib/branding.ts`), desen: `src/components/OfficialDocumentPrintModal.tsx` (`.printable-document-mockup` div → `handlePrint` içinde `document.querySelector('.printable-document-mockup')!.innerHTML` → `printContent`).

- [ ] **Step 1: Modal bileşeni** — props `{ students, teachers, onClose }`; state: `classId` (varsayılan ilk şube), `month` (`<input type="month">`, varsayılan bu ay). `const matrix = useMemo(() => computeMonthlyMatrix(students, classId, month), [...]);`
  - `matrix.rows.length === 0 || matrix.rows.every(r => r.cells.every(c => c === null))` ise: `.printable-document-mockup` YERİNE `dashattend.printEmpty` uyarısı göster ve Yazdır butonu disabled (spec §7 boş-ay koruması).
  - Aksi halde A4 yatay mockup (`max-w-[297mm]` landscape — `printContent` çağrısından önce `@page` yönü için `OfficialDocumentPrintModal`'daki A4 deseninin aynısını kullan; landscape gerekirse mockup genişliğini tabloya göre `overflow-x-auto` ile sar): antet (logo + il başlığı + `dashattend.printTitle` + şube + ay), tablo: ilk kolon öğrenci adı, gün kolonları (gün numarası), hücrelerde `B/G/İ/Y` harfleri (null → boş), son 4 kolon toplamlar; altta lejant `dashattend.printLegend` ("B=Burada · G=Geç · İ=İzinli · Y=Yok").
  - `handlePrint`: `OfficialDocumentPrintModal.tsx:303,316` deseninin aynısı: `const el = document.querySelector('.printable-document-mockup'); if (el) printContent(el.innerHTML, t('dashattend.printTitle'));`
- [ ] **Step 2: AttendanceTab'e bağla** — başlık satırına `t('dashattend.printButton')` butonu, `showPrintModal` state, `<AttendanceMonthlyPrintModal students={students} teachers={teachers ?? []} onClose={() => setShowPrintModal(false)} />` koşullu render.
- [ ] **Step 3: i18n (ÜÇ dosya)** — `'dashattend.printButton': 'Aylık Çizelge Yazdır'`, `'dashattend.printTitle': 'Aylık Devam Çizelgesi'`, `'dashattend.printBranch': 'Şube'`, `'dashattend.printMonth': 'Ay'`, `'dashattend.printLegend': 'B=Burada · G=Geç · İ=İzinli · Y=Yok'`, `'dashattend.printEmpty': 'Bu dönemde kayıt yok.'`, `'dashattend.printTotals': 'Toplam'`. EN: 'Print Monthly Sheet', 'Monthly Attendance Sheet', 'Branch', 'Month', 'B=Present · G=Late · İ=Excused · Y=Absent', 'No records in this period.', 'Totals'. AR: `'طباعة الكشف الشهري'`, `'كشف الحضور الشهري'`, `'الفرع'`, `'الشهر'`, `'B=حاضر · G=متأخر · İ=بإذن · Y=غائب'`, `'لا توجد سجلات في هذه الفترة.'`, `'المجموع'`. (Lejanttaki B/G/İ/Y harfleri ham veri kısaltmasıdır, üç dilde de sabit kalır.)
- [ ] **Step 4: Kapı + commit** — `npm run lint && npm run test:ui && npm run build`; `git commit -m "feat(devamsizlik): yazdırılabilir aylık devam çizelgesi (printContent A4 deseni)"`.

---

### Görev 13: KVKK — anonimleştirme, veri paketi, localStorage temizliği

**Files:**
- Modify: `src/utils/kvkk.ts:150-199` (sözleşme yorumu + `anonymizeStudent`), `:218-246` (`collectStudentDataBundle`)
- Modify: `src/lib/repositories/students.ts:96-104` (`sanitizeStudentForStorage`)
- Test: `test/kvkk.unit.test.ts` (+2 test), `test/repositories.unit.test.ts` (+1 test)

**Interfaces:**
- Consumes: `attendanceMeta` (Görev 2), `AbsenceNotice` (Görev 5 — bundle'a veli bildirimleri Görev 7 repo'suyla ParentDataRightsCard'da eklenmez; bundle YALNIZ `attendanceMeta`yı içerir, absence_notices velinin zaten kendi kartında listelidir — spec §6'daki "velinin kendi absence_notices kayıtları" maddesi ParentDataRightsCard'ın bundle çağrısına `absenceNotices` parametresi eklenerek karşılanır).
- Produces: `collectStudentDataBundle(student, ..., absenceNotices?: AbsenceNotice[])` imza genişlemesi (opsiyonel parametre — mevcut çağrılar kırılmaz).

- [ ] **Step 1: Başarısız testler** — `test/kvkk.unit.test.ts`'e:

```ts
test('FAZ-DVM: anonymizeStudent attendanceMeta\'yı DÜŞÜRÜR, attendance korunur', () => {
  const anon = anonymizeStudent({
    ...baseStudent, // dosyadaki mevcut fixture yardımcısını kullan
    attendance: { '2026-07-24': 'Yok' },
    attendanceMeta: { '2026-07-24': { note: 'hassas not' } },
  } as any);
  expect(anon.attendance).toEqual({ '2026-07-24': 'Yok' });
  expect((anon as any).attendanceMeta).toBeUndefined();
});

test('FAZ-DVM: veri paketi attendanceMeta ve absenceNotices içerir', () => {
  const bundle = collectStudentDataBundle(
    { ...baseStudent, attendanceMeta: { '2026-07-24': { note: 'n' } } } as any,
    [], [], [], [], [],       // mevcut parametre listesi neyse birebir koru
    [{ id: 'abs1' } as any]   // yeni opsiyonel absenceNotices
  );
  expect(bundle.attendanceMeta).toEqual({ '2026-07-24': { note: 'n' } });
  expect(bundle.absenceNotices).toEqual([{ id: 'abs1' }]);
});
```

  (`collectStudentDataBundle`'ın gerçek parametre listesini dosyadan oku ve testte birebir aynı sırayla geç; yeni `absenceNotices` EN SONA opsiyonel eklenir.)

  `test/repositories.unit.test.ts`'e: `sanitizeStudentForStorage` doğrudan export edilmiyorsa `saveStudents`'ın localStorage çıktısı üzerinden: attendanceMeta'lı öğrenci kaydet → localStorage'daki kopyada `attendanceMeta` alanı OLMAMALI (dosyadaki mevcut localStorage assert desenini izle).

- [ ] **Step 2: FAIL doğrula; Step 3: uygula** —
  - `kvkk.ts` `anonymizeStudent`: kopyalama bloğuna `delete (anonymized as any).attendanceMeta;` (dailyReports nasıl düşürülüyorsa aynı yerde/desende) + satır 150-160'taki sözleşme yorumuna madde: `attendanceMeta → TAMAMEN DÜŞÜRÜLÜR (serbest metin mazeret notu)`.
  - `kvkk.ts` `collectStudentDataBundle`: imzaya `absenceNotices: AbsenceNotice[] = []` son parametre; dönüş nesnesine `attendanceMeta: s.attendanceMeta ?? {},` ve `absenceNotices,`. `ParentDataRightsCard.tsx`'teki çağrıya kartın Görev 7'de eklenen `notices` state'i geçirilir (kart absence aboneliği yoksa: `subscribeStudentAbsenceNotices` ile aynı desende yerel state ekle).
  - `students.ts` `sanitizeStudentForStorage`: `delete sanitized.attendanceMeta;` satırı (health* silme bloğunun yanına, yorumla: `// FAZ-DVM: mazeret notu serbest metin — localStorage'a yazılmaz`).

- [ ] **Step 4: PASS + commit** — `npm run test:unit -- kvkk repositories`; `git commit -m "feat(devamsizlik): KVKK — attendanceMeta anonimleştirmede düşer, veri paketine girer, localStorage'a yazılmaz"`.

---

### Görev 14: E2E uyumu + tam kapı + push

**Files:**
- Modify (gerekirse): `test/e2e/checkin.spec.ts`, `test/e2e/offlineQueue.spec.ts` (yalnız `'Geç'` kuralıyla çelişen assert'ler)
- Modify: `docs/arsiv/eski-uygulama/ROADMAP.md` (§4 Faz 2 "Devamsızlık" maddesine ✅ + tek satır özet)

- [ ] **Step 1: E2E fixture taraması** — `grep -n "Burada\|İzinli\|attendance" test/e2e/*.spec.ts`; `'Geç'` kuralıyla çelişen (örn. "İzinli günü kiosk Burada yazar" gibi) assert varsa spec §4/6 kuralına göre güncelle; yoksa dokunma. `npx playwright test` YEREL koşullarda koşuyorsa çalıştır; koşamıyorsa (tarayıcı kurulumu yoksa `npx playwright install chromium` dene) sonucu raporla.
- [ ] **Step 2: Tam kapı**

```bash
npm run lint && npm run test:unit && npm run test:ui && npm run build
npm run test:rules   # emülatör varsa
```

Beklenen: tümü PASS. `test:rules` yerelde koşulamadıysa bunu commit/rapor notuna AÇIKÇA yaz — 1 Ağustos CI koşusu doğrulayacak.

- [ ] **Step 3: ROADMAP güncelle + push**

```bash
git add -A
git commit -m "feat(devamsizlik): devamsızlık modülü tamamlandı — e2e uyumu + roadmap işareti"
git push origin claude/preschool-security-audit-oo0pkj
```

Push sonrası NOT: PR #66 bu commit'lerle BÜYÜR → 1 Ağustos rutinindeki "büyük değişiklik freni" devreye girer ve merge için KULLANICI ONAYI gerekir (rutin yalnız raporlar). Bu beklenen davranıştır; kullanıcıya faz kapanış raporunda hatırlatılır.

---

## Görev Bağımlılık Grafiği

```
Görev 0 ─► 1 ─► 2 ─► 3
                 │─► 4 ─► 6 ─► 9
                 │─► 5 ─► 7 ─► 8, 9
                 └─────────► 10 ─► 11 ─► 12
Görev 13: 2+5+7 sonrası herhangi bir anda · Görev 14: en son
```

Paralel yürütmede (subagent-driven) aynı dosyaya dokunan görevler ÇAKIŞIR: TeacherPortalPanel (4, 6, 9), attendance.ts (4, 8, 10), i18n dosyaları (4, 7, 9, 11, 12) — bu görevler SIRALI yürütülmeli. Güvenli paralel çiftler: (3 ∥ 4), (5 ∥ 6), (8 ∥ 10), (12 ∥ 13). CLAUDE.md kuralı: en fazla 3 eş zamanlı ajan, hepsi Sonnet.
