// apps/web/src/routes/dev/showcase/vasi-section.tsx
// G22 Faz 6 — kampus-section.tsx/sofor-section.tsx anatomisi AYNEN: yerel
// ExampleCard/ControlGroup yardımcıları (o dosyalardan KOPYALANDI, cross-
// import EDİLMEDİ — showcase bölümleri birbirinden İZOLE kalır). (a) rozet
// galerisi ekran-yerel bileşenlerin (routes/children/detail.tsx:VeliRozet/
// VasiMahkemeBolumu, features/children/components/kisiler-bolumu.tsx:
// YakinlikRozet) AYNI sınıflarını burada YENİDEN üretir (o fonksiyonlar dışa
// AÇILMAMIŞ, tek tüketicileri kendi dosyaları — showcase de aynı YAGNI
// gerekçesiyle KOPYALAR, import ETMEZ). (b)/(c) form-section.tsx:
// FormFieldExample İLE AYNI kalıp: showcase'e özgü küçük bir yerel
// useForm/useState ile GERÇEK üretim JSX yapısı (guardians-form.tsx'in
// mahkeme fieldset'i / attendance-detail-sheet.tsx'in iki-gruplu Select'i,
// aynı sınıflar + aynı ui/ bileşenleri) statik örnek veriyle beslenir —
// prod şeması (@shared/children ChildFormInput) İTHAL EDİLMEZ, çünkü o
// şemanın TÜM alanları (guardians dizisi, çocuk alanları) burada YOK.
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { format } from 'date-fns';
import { RELATIONS } from '@shared/children';
import { Badge } from '../../../components/ui/badge';
import { FormField } from '../../../components/ui/form-field';
import { Input } from '../../../components/ui/input';
import { Label } from '../../../components/ui/label';
import { DatePicker } from '../../../components/ui/date-picker';
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
  SelectGroup,
  SelectLabel,
} from '../../../components/ui/select';
import { CHILDREN_METIN } from '../../../features/children/messages';
import { ATTENDANCE_METIN } from '../../../features/attendance/messages';

function ExampleCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-natural-border-subtle bg-natural-surface-raised p-4">
      <p className="text-caption font-semibold text-natural-text-muted">{title}</p>
      {children}
    </div>
  );
}

function ControlGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mb-8">
      <h3 className="text-body font-semibold text-natural-text">{title}</h3>
      <div className="mt-3">{children}</div>
    </div>
  );
}

// --- (a1) İlişki tipi accent pill'leri ------------------------------------
// features/children/components/kisiler-bolumu.tsx:YakinlikRozet İLE AYNI
// tonu (accent-pink) — orada child_contacts.relationship (serbest metin)
// için kullanılıyordu, burada CHILDREN_METIN.yakinlik (guardian RELATIONS
// enum'ı) için AYNI kavramsal kategori (§9.4 kimlik etiketi: yakınlık bir
// DURUM değil, bir KİMLİKTİR). 'babaanne' G22 Faz 2'de RELATIONS'a eklendi —
// bu galeri ilk kez tüm 7 değeri (yenisi dahil) tek yerde gösterir.
function IliskiRozet({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex h-6 items-center rounded-lg bg-accent-pink-bg px-2 text-caption font-semibold text-accent-pink">
      {children}
    </span>
  );
}

// --- (a2) Veli kimlik rozetleri (VeliRozet) -------------------------------
// routes/children/detail.tsx:VELI_ROZET_SINIFLARI/VeliRozet İLE BİREBİR AYNI
// sınıflar (dosya başı yorumu AYNEN): birincil/teslimAlabilir/acilKisi
// MEVCUTTU, yasalTemsilci G22 Faz 5'te eklendi (isLegalRepresentative artık
// kendi form değeri, isPrimary'nin GEÇİCİ aynası SÖKÜLDÜ — task-5-report).
const VELI_ROZET_SINIFLARI = {
  birincil: 'bg-natural-accent/10 text-natural-accent',
  teslimAlabilir: 'bg-accent-purple-bg text-accent-purple',
  acilKisi: 'bg-accent-orange-bg text-accent-orange',
  yasalTemsilci: 'bg-accent-blue-bg text-accent-blue',
} as const;

function VeliRozet({ tone, children }: { tone: keyof typeof VELI_ROZET_SINIFLARI; children: React.ReactNode }) {
  return (
    <span
      className={`inline-flex h-6 items-center rounded-lg px-2 text-caption font-semibold ${VELI_ROZET_SINIFLARI[tone]}`}
    >
      {children}
    </span>
  );
}

// --- (b) Mahkeme kararı fieldset'i — statik örnek --------------------------
// guardians-form.tsx'in relation==='vasi' koşullu fieldset'i (`isVasi` dalı)
// İLE AYNI JSX iskeleti (legend + 3 alanlı grid + FormField/DatePicker/
// Input) — showcase'e ÖZGÜ, yalnız bu 3 alanı taşıyan küçük bir yerel
// useForm/zod şemasıyla beslenir (guardians-form.tsx'in KENDİSİ tam
// ChildFormInput.guardians[i] context'i ister, showcase burada TEK bir
// vasi satırını izole gösterir).
const mahkemeOrnekSemasi = z.object({
  courtDecisionDate: z.string().min(1, 'Mahkeme kararı tarihi zorunludur'),
  courtDecisionNo: z.string().min(1, 'Mahkeme karar no zorunludur'),
  courtName: z.string().min(1, 'Mahkeme adı zorunludur'),
});
type MahkemeOrnekDegerleri = z.infer<typeof mahkemeOrnekSemasi>;

// guardians-form.tsx'teki AYNI DatePicker↔ISO köprüsü (dosya-yerel, o
// dosyanın YORUMUNDAKİ AYNI gerekçe: DatePicker Date tabanlı, form alanı
// 'YYYY-AA-GG' string) — export edilmediğinden KOPYALANIR.
const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function toPickerDate(value: string): Date | undefined {
  if (!ISO_DATE_PATTERN.test(value)) return undefined;
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day);
}

function toFormDate(date: Date): string {
  return format(date, 'yyyy-MM-dd');
}

function MahkemeFieldsetOrnegi() {
  const { control } = useForm<MahkemeOrnekDegerleri>({
    resolver: zodResolver(mahkemeOrnekSemasi),
    defaultValues: { courtDecisionDate: '', courtDecisionNo: '', courtName: '' },
  });
  const { alanlar } = CHILDREN_METIN.veliler;

  return (
    <fieldset className="flex max-w-2xl flex-col gap-3 rounded-lg border border-natural-border-subtle bg-natural-cream/40 p-3">
      <legend className="px-1 text-caption font-semibold text-natural-text-secondary">
        {CHILDREN_METIN.veliler.mahkemeBolumBasligi}
      </legend>
      <div className="grid gap-4 sm:grid-cols-3">
        <FormField control={control} name="courtDecisionDate" label={alanlar.courtDecisionDate.etiket} required>
          {(rowField, meta) => (
            <DatePicker
              ref={rowField.ref}
              id={meta.id}
              value={toPickerDate(rowField.value)}
              onChange={(date) => rowField.onChange(date ? toFormDate(date) : '')}
              onBlur={rowField.onBlur}
              error={meta.invalid}
              aria-describedby={meta.describedBy}
            />
          )}
        </FormField>
        <FormField control={control} name="courtDecisionNo" label={alanlar.courtDecisionNo.etiket} required>
          {(rowField, meta) => (
            <Input {...rowField} id={meta.id} error={meta.invalid} aria-describedby={meta.describedBy} />
          )}
        </FormField>
        <FormField control={control} name="courtName" label={alanlar.courtName.etiket} required>
          {(rowField, meta) => (
            <Input {...rowField} id={meta.id} error={meta.invalid} aria-describedby={meta.describedBy} />
          )}
        </FormField>
      </div>
    </fieldset>
  );
}

// --- (c) Teslim seçici iki-grup görünümü — statik örnek --------------------
// attendance-detail-sheet.tsx'in "Teslim Alan Veli" Select'i İLE AYNI JSX
// iskeleti (g:/c: önekli değerler, VELI_YOK sentinel'i, SelectGroup/
// SelectLabel) — showcase burada sabit iki demo listesiyle (Veliler/Onaylı
// Kişiler) besliyor, gerçek çağrı fetchPickupGuardians/fetchPickupContacts
// (api.ts) org bağlamı ister.
const VELI_YOK = '__yok__';
const GUARDIAN_PREFIX = 'g:';
const CONTACT_PREFIX = 'c:';

const ORNEK_VELILER = [
  { guardianId: 'veli-demo-1', fullName: 'Ayşe Yılmaz' },
  { guardianId: 'veli-demo-2', fullName: 'Mehmet Yılmaz' },
];
const ORNEK_KISILER = [{ contactId: 'kisi-demo-1', name: 'Fatma Kaya (Teyze)' }];

function TeslimSeciciOrnegi() {
  const [pickedUpBy, setPickedUpBy] = useState<string>(VELI_YOK);

  return (
    <div className="flex max-w-xs flex-col gap-1">
      <Label htmlFor="showcase-teslim-veli">{ATTENDANCE_METIN.detay.teslimVeli}</Label>
      <Select value={pickedUpBy} onValueChange={setPickedUpBy}>
        <SelectTrigger id="showcase-teslim-veli" aria-label={ATTENDANCE_METIN.detay.teslimVeli}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={VELI_YOK}>{ATTENDANCE_METIN.detay.veliSecilmedi}</SelectItem>
          <SelectGroup>
            <SelectLabel>{ATTENDANCE_METIN.detay.teslimGrubu.veliler}</SelectLabel>
            {ORNEK_VELILER.map((veli) => (
              <SelectItem key={veli.guardianId} value={`${GUARDIAN_PREFIX}${veli.guardianId}`}>
                {veli.fullName}
              </SelectItem>
            ))}
          </SelectGroup>
          <SelectGroup>
            <SelectLabel>{ATTENDANCE_METIN.detay.teslimGrubu.kisiler}</SelectLabel>
            {ORNEK_KISILER.map((kisi) => (
              <SelectItem key={kisi.contactId} value={`${CONTACT_PREFIX}${kisi.contactId}`}>
                {kisi.name}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
    </div>
  );
}

export default function VasiSection() {
  return (
    <>
      <ControlGroup title="İlişki tipi accent pill'leri (G22 — 'babaanne' YENİ)">
        <p className="mb-3 text-caption text-natural-text-secondary">
          `CHILDREN_METIN.yakinlik` — 7 değerin tamamı (kisiler-bolumu.tsx:YakinlikRozet İLE AYNI ton,
          farklı kaynak: burası guardian RELATIONS enum'ı, orası child_contacts serbest metni).
        </p>
        <div className="flex flex-wrap gap-3">
          {RELATIONS.map((relation) => (
            <IliskiRozet key={relation}>{CHILDREN_METIN.yakinlik[relation]}</IliskiRozet>
          ))}
        </div>
      </ControlGroup>

      <ControlGroup title="Veli kimlik rozetleri (VeliRozet — 'Yasal Temsilci' G22 Faz 5 YENİ)">
        <p className="mb-3 text-caption text-natural-text-secondary">
          Kategori-kimlik ilkesi (§9.4): DURUM değil, KİMLİK — semantic Badge yerine accent pill.
          `yasalTemsilci` (mavi) diğer üçünden BİLİNÇLİ farklı ton: birincil OLMADAN da yasal temsilci
          olunabilir (ör. vasi).
        </p>
        <div className="flex flex-wrap gap-3">
          <VeliRozet tone="birincil">{CHILDREN_METIN.veliler.birincil}</VeliRozet>
          <VeliRozet tone="teslimAlabilir">{CHILDREN_METIN.veliler.teslimAlabilir}</VeliRozet>
          <VeliRozet tone="acilKisi">{CHILDREN_METIN.veliler.acilKisi}</VeliRozet>
          <VeliRozet tone="yasalTemsilci">{CHILDREN_METIN.veliler.yasalTemsilci}</VeliRozet>
        </div>
      </ControlGroup>

      <ControlGroup title='"Mahkeme kararı eksik" — danger Badge (bir DURUM, VeliRozet ile KARIŞTIRILMAZ)'>
        <p className="mb-3 text-caption text-natural-text-secondary">
          routes/children/detail.tsx:VasiMahkemeBolumu — yalnız `courtOrder?.documentPath` boşken
          gösterilir; belge yüklendiğinde rozet TAMAMEN kaybolur (kampus-section.tsx'in "seçici gizli"
          kalıbıyla AYNI ilke: gizlenme bileşenin İÇİNDE, boş görünüm BEKLENEN davranıştır).
        </p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <ExampleCard title="Vasi bağı — mahkeme kararı belgesi henüz yüklenmedi">
            <Badge tone="danger">{CHILDREN_METIN.veliler.mahkemeKarariEksik}</Badge>
          </ExampleCard>
          <ExampleCard title="Vasi bağı — belge yüklü (rozet gösterilmez)">
            <p className="text-caption text-natural-text-muted">(rozet render edilmedi)</p>
          </ExampleCard>
        </div>
      </ControlGroup>

      <ControlGroup title="Mahkeme kararı fieldset'i — vasi seçilince görünür (statik örnek)">
        <p className="mb-3 text-caption text-natural-text-secondary">
          guardians-form.tsx'in `relation === 'vasi'` koşullu fieldset'i — üç zorunlu alan (tarih/no/
          mahkeme adı), aynı FormField + DatePicker/Input bileşenleri.
        </p>
        <MahkemeFieldsetOrnegi />
      </ControlGroup>

      <ControlGroup title="Teslim seçici — iki grup: Veliler / Onaylı Kişiler (statik örnek)">
        <p className="mb-3 text-caption text-natural-text-secondary">
          attendance-detail-sheet.tsx'in "Teslim Alan Veli" seçicisi — `g:`/`c:` ön-ekli değerler iki
          ayrı kaynağı (guardian/child_contact) tek alanda ayırt eder; SelectLabel grup başlıkları
          (G22 Faz 5'in ilk tüketicisi).
        </p>
        <TeslimSeciciOrnegi />
      </ControlGroup>
    </>
  );
}
