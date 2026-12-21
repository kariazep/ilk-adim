import type { Mood, MealKey, MealLevel } from '@shared/reports';
import { MEAL_KEYS } from '@shared/reports';
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '../../../components/ui/card';
import { Badge } from '../../../components/ui/badge';
import { Button } from '../../../components/ui/button';
import { Label } from '../../../components/ui/label';
import { Input } from '../../../components/ui/input';
import { Textarea } from '../../../components/ui/textarea';
import { MoodPicker } from '../../../components/ui/mood-picker';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '../../../components/ui/select';
import { ReportPhotos } from './report-photos';
import { REPORTS_METIN, REPORT_DURUM_TONE } from '../messages';

// features/reports/components/report-child-card.tsx — Görev 7 (/reports/new,
// "aşamanın kalbi") çocuk başına form kartı. routes/reports/new.tsx bu
// bileşeni sınıftaki HER çocuk için render eder; kartın kendi state'i YOK
// (RHF ZORUNLU DEĞİL brief kararı) — TAMAMEN kontrollü (`value`/`onChange`),
// gerçek kaynak route'un `entries` map'i (childId → ReportEntryValue).
export interface ReportEntryValue {
  mood: Mood | null;
  meals: Partial<Record<MealKey, MealLevel>>;
  napStart: string | null; // "HH:MM" | null
  napEnd: string | null; // "HH:MM" | null
  toiletCount: number | null;
  toiletNotes: string | null;
  activities: string | null;
  teacherNote: string | null;
  photoUrls: string[];
}

export interface ReportChildCardProps {
  orgId: string;
  childId: string;
  fullName: string;
  publishedAt: string | null;
  value: ReportEntryValue;
  onChange: (value: ReportEntryValue) => void;
  onApplyToAll: () => void;
}

// Radix Select boş string value KABUL ETMEZ — attendance-detail-sheet.tsx'teki
// VELI_YOK sentinel'iyle AYNI kalıp: "hiç seçim yok" (mealsSchema'da anahtarın
// hiç olmaması) bu sentinel'le temsil edilir, onValueChange'te gerçek
// meals objesine çevrilirken anahtar TAMAMEN SİLİNİR (undefined ATANMAZ —
// mealsSchema z.strictObject bilinmeyen anahtarı reddeder, `{breakfast:
// undefined}` göndermek riskli olurdu).
const MEAL_BOS = '__bos__';

export function ReportChildCard({
  orgId,
  childId,
  fullName,
  publishedAt,
  value,
  onChange,
  onApplyToAll,
}: ReportChildCardProps) {
  const { alanlar } = REPORTS_METIN;
  const durum = publishedAt ? 'yayinlandi' : 'taslak';

  function handleMealChange(key: MealKey, raw: string) {
    const nextMeals = { ...value.meals };
    if (raw === MEAL_BOS) {
      delete nextMeals[key];
    } else {
      nextMeals[key] = raw as MealLevel;
    }
    onChange({ ...value, meals: nextMeals });
  }

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between">
        <CardTitle className="font-display font-bold">{fullName}</CardTitle>
        <Badge tone={REPORT_DURUM_TONE[durum]}>{REPORTS_METIN.rozet[durum]}</Badge>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <Label>{alanlar.ruhHali}</Label>
          <MoodPicker value={value.mood ?? undefined} onChange={(mood) => onChange({ ...value, mood })} />
        </div>

        <div className="flex flex-col gap-1">
          <Label>{alanlar.ogunler.baslik}</Label>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {MEAL_KEYS.map((key) => {
              const id = `rapor-${childId}-ogun-${key}`;
              return (
                <div key={key} className="flex flex-col gap-1">
                  <Label htmlFor={id}>{alanlar.ogunler.etiketler[key]}</Label>
                  <Select value={value.meals[key] ?? MEAL_BOS} onValueChange={(raw) => handleMealChange(key, raw)}>
                    <SelectTrigger id={id} aria-label={alanlar.ogunler.etiketler[key]}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={MEAL_BOS}>{alanlar.ogunler.secilmedi}</SelectItem>
                      <SelectItem value="all">{alanlar.ogunler.seviyeler.all}</SelectItem>
                      <SelectItem value="some">{alanlar.ogunler.seviyeler.some}</SelectItem>
                      <SelectItem value="none">{alanlar.ogunler.seviyeler.none}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-1">
            <Label htmlFor={`rapor-${childId}-uyku-baslangic`}>{alanlar.uyku.baslangic}</Label>
            <Input
              id={`rapor-${childId}-uyku-baslangic`}
              type="time"
              value={value.napStart ?? ''}
              onChange={(event) => onChange({ ...value, napStart: event.target.value === '' ? null : event.target.value })}
            />
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor={`rapor-${childId}-uyku-bitis`}>{alanlar.uyku.bitis}</Label>
            <Input
              id={`rapor-${childId}-uyku-bitis`}
              type="time"
              value={value.napEnd ?? ''}
              onChange={(event) => onChange({ ...value, napEnd: event.target.value === '' ? null : event.target.value })}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-1">
            <Label htmlFor={`rapor-${childId}-tuvalet-sayi`}>{alanlar.tuvalet.sayi}</Label>
            <Input
              id={`rapor-${childId}-tuvalet-sayi`}
              type="number"
              min={0}
              max={20}
              value={value.toiletCount ?? ''}
              onChange={(event) => {
                const raw = event.target.value;
                onChange({ ...value, toiletCount: raw === '' ? null : Number(raw) });
              }}
            />
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor={`rapor-${childId}-tuvalet-not`}>{alanlar.tuvalet.not}</Label>
            <Input
              id={`rapor-${childId}-tuvalet-not`}
              type="text"
              maxLength={200}
              value={value.toiletNotes ?? ''}
              onChange={(event) => onChange({ ...value, toiletNotes: event.target.value === '' ? null : event.target.value })}
            />
          </div>
        </div>

        <div className="flex flex-col gap-1">
          <Label htmlFor={`rapor-${childId}-etkinlik`}>{alanlar.etkinlik}</Label>
          <Textarea
            id={`rapor-${childId}-etkinlik`}
            maxLength={2000}
            value={value.activities ?? ''}
            onChange={(event) => onChange({ ...value, activities: event.target.value === '' ? null : event.target.value })}
          />
        </div>

        <div className="flex flex-col gap-1">
          <Label htmlFor={`rapor-${childId}-ogretmen-notu`}>{alanlar.ogretmenNotu}</Label>
          <Textarea
            id={`rapor-${childId}-ogretmen-notu`}
            maxLength={2000}
            value={value.teacherNote ?? ''}
            onChange={(event) => onChange({ ...value, teacherNote: event.target.value === '' ? null : event.target.value })}
          />
        </div>

        <ReportPhotos
          orgId={orgId}
          childId={childId}
          photoUrls={value.photoUrls}
          onChange={(photoUrls) => onChange({ ...value, photoUrls })}
        />
      </CardContent>
      <CardFooter>
        <Button type="button" variant="secondary" onClick={onApplyToAll}>
          {REPORTS_METIN.uygula}
        </Button>
      </CardFooter>
    </Card>
  );
}
