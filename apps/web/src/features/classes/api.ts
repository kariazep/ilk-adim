import type { ClassFormInput } from '@shared/classes';
import type { ClassColorIndex } from '../../components/ui/class-badge';
import { supabase } from '../../lib/supabase';

// features/classes/api.ts — /classes (Görev 5) ve /classes/:id (Görev 6)
// ekranlarının supabase çağrıları. RLS classes_write/update/delete yalnız
// owner/admin (G1 migration); classes_select'in öğretmen dalı
// (current_teacher_class_ids) Y5-3'te kalktı. Burada yalnız gövde eşlemesi (camelCase↔
// snake_case) ve hata normalizasyonu var (settings/api.ts emsali).
//
// PostgREST gömme notu (Y4-7): sınıfın öğretmeni bir PERSONEL KAYDIDIR —
// class_teachers.staff_member_id → staff_members (tabloda staff_members'a tek
// yabancı anahtar var, ipucu gerekmez). Öğretmen adı bu yüzden TEK sorguda
// `class_teachers(staff_member_id,staff_members(name))` gömmesiyle gelir; ayrı bir
// ad çözümü sorgusu yoktur. Gömülü staff_members RLS nedeniyle null gelebilir, o
// satır atlanır; personel kimliği boş (yalnız hesaplı, Y5'e dek yaşayan) satır da
// atlanır. Atanabilir öğretmenler staff_members'tan okunur (fetchTeacherOptions).

export const classKeys = {
  // G20 Faz 5A — `kampus` SON parça, OPSİYONEL VE koşullu eklenir (verilmezse
  // anahtara HİÇ girmez). ÖNEMLİ: sabit bir varsayılan ('all') GÖMÜLSEYDİ,
  // `classKeys.list(orgId)` invalidateQueries çağrılarında (class-form-
  // dialog.tsx, classes/detail.tsx) ARTIK 'all' son ekiyle biterdi ve TanStack'in
  // ÖNEK (prefix) eşleşmesi belirli bir kampüse ('loc-2' gibi) daralmış
  // ÖNBELLEK girdilerini KAÇIRIRDI (dört ekranın DIŞARIDAN — announcements/
  // attendance/children-form/fees/reports/enroll-dialog — kampüs FARKINDA
  // OLMADAN çağırdığı `classKeys.list(orgId)` de AYNI önek kalır, davranışları
  // DEĞİŞMEZ).
  // G88 Dalga D — DÖRDÜNCÜ parça `yil` YALNIZ `kampus` VERİLDİĞİNDE eklenir
  // (varsayılanı 'all' — routes/classes/index.tsx'teki "Tüm yıllar" sentineli).
  // Kampüssüz çağıran ~14 tüketici (announcements/attendance/children-form/
  // children-index/classes-detail/fees/guardians/reports/enroll-dialog/
  // sihirbaz-adimlari/ice-aktar-sihirbazi/use-devir/class-form-dialog) YİNE
  // 3 parçalı anahtarda kalır — invalidateQueries öneki yukarıdaki gerekçeyle
  // AYNI şekilde korunur, davranışları DEĞİŞMEZ. Kampüslü İKİ tüketici
  // (lottery-form-dialog.tsx, routes/ozet/ogretmen.tsx) kendi useQuery'sinin
  // hem anahtarı hem invalidasyonu için AYNI `classKeys.list(orgId, kampus)`
  // çağrısını kullanır — yeni 'all' varsayılan yıl parçasıyla kendi içinde
  // tutarlı kalır (kapsam dışı, dokunulmadı).
  list: (orgId: string, kampus?: string, yil: string = 'all') =>
    kampus === undefined
      ? (['org', orgId, 'classes'] as const)
      : (['org', orgId, 'classes', kampus, yil] as const),
  // G88 Dalga D — yıl-seçenekleri sorgusunun AYRI anahtarı (`list`ten hiç
  // çakışmaz): routes/classes/index.tsx'teki yıl Select'ini doldurmak için
  // TÜM yılları (fetchClasses academicYear'sız) çeken hafif sorgu.
  yillar: (orgId: string, kampus: string) => ['org', orgId, 'classes', kampus, 'yillar'] as const,
  detail: (orgId: string, classId: string) => ['org', orgId, 'classes', 'detail', classId] as const,
  // Y4-5b F5 — sınıf telefon listesi penceresi (fetchSinifTelefonListesi); detay önekinin altında.
  telefonListesi: (orgId: string, classId: string) =>
    ['org', orgId, 'classes', 'detail', classId, 'telefon-listesi'] as const,
  // Görev 6 — /classes/:id atama satırı: fetchTeacherOptions global brief
  // §10.2 anahtar listesinde YOK (o liste o tarihte members/staff-invitations
  // işleri içindi; davet ve üye yönetimi Y5-1'de kalktı); atama/kaldırma bu anahtarı invalidate ETMEZ (fetchTeacherOptions
  // görev+etkinliğe göre filtreler, atama durumundan bağımsızdır — "atanmamış"
  // filtresi istemci tarafında classKeys.detail'in taze `teachers` listesiyle
  // kesişim alınarak yapılır, bkz. routes/classes/detail.tsx).
  teacherOptions: (orgId: string) => ['org', orgId, 'classes', 'teacher-options'] as const,
};

export interface ClassSummary {
  id: string;
  name: string;
  ageGroup: string | null;
  capacity: number | null;
  academicYear: string;
  // Sabah/Öğle grubu (Dalga 0.5 Görev 4 — üst panel sayaçlarının veri
  // temeli, classes.shift). null = belirtilmemiş.
  shift: 'sabah' | 'ogle' | null;
  colorIndex: ClassColorIndex;
  childCount: number;
  teachers: { staffId: string; fullName: string }[];
  // G20 Faz 4C — classes.location_id NOT NULL'dır (Faz 2 backfill'i sonrası,
  // 20260812100000_g20_lokasyon_kolonlar.sql:269); toClassSummary DAİMA
  // GERÇEK bir değer verir. TS alanı yine de OPSİYONEL: repo genelinde
  // ClassSummary'yi `Partial<ClassSummary>` tabanlı yerel fabrikalarla
  // (attendance/fees/lottery/reports/children testleri — konu dışı, KAPSAM
  // dışı) üreten 11 dosya locationId'siz çalışmaya devam eder; zorunlu
  // olsaydı hepsi kırılırdı (scope-dışı dokunma yasağı).
  locationId?: string;
}

const CLASS_SELECT =
  'id,name,age_group,capacity,academic_year,shift,color,location_id,children(count),class_teachers(staff_member_id,staff_members(name))';

interface ClassRow {
  id: string;
  name: string;
  age_group: string | null;
  capacity: number | null;
  academic_year: string;
  shift: 'sabah' | 'ogle' | null;
  color: string | null;
  location_id: string;
  children: { count: number }[];
  class_teachers: { staff_member_id: string | null; staff_members: { name: string } | null }[];
}

// `color` kolonu `class-${colorIndex}` biçiminde bir token adı taşır (DDL
// yorumu "token adı"). Okuma: `class-N` → N; boş/geçersiz (aralık dışı,
// bilinmeyen biçim) → 1 (varsayılan) — ClassBadge'in kapalı 1..6 union'ıyla
// tutarlı, asla geçersiz bir indeks döndürmez.
function toColorIndex(color: string | null): ClassColorIndex {
  const match = color ? /^class-([1-6])$/.exec(color) : null;
  return (match ? Number(match[1]) : 1) as ClassColorIndex;
}

function toColorToken(colorIndex: number): string {
  return `class-${colorIndex}`;
}

function toClassSummary(row: ClassRow): ClassSummary {
  return {
    id: row.id,
    name: row.name,
    ageGroup: row.age_group,
    capacity: row.capacity,
    academicYear: row.academic_year,
    shift: row.shift,
    colorIndex: toColorIndex(row.color),
    childCount: row.children[0]?.count ?? 0,
    // Personel kimliği boş ya da gömülü personeli okunamayan (RLS → null) satır atlanır.
    teachers: row.class_teachers.flatMap((t) =>
      t.staff_member_id && t.staff_members ? [{ staffId: t.staff_member_id, fullName: t.staff_members.name }] : [],
    ),
    locationId: row.location_id,
  };
}

// G20 Faz 5A — `locationId` opsiyonel (features/locations/filter.ts:
// kampusFiltresi). SELECT zaten `location_id` taşıyor (Faz 4C) — burada
// yalnız filtre eklendi.
// G88 Dalga D — `academicYear` opsiyonel ÜÇÜNCÜ parametre: YALNIZ doluysa
// `.eq('academic_year', …)` eklenir (routes/classes/index.tsx yıl Select'i);
// verilmezse mevcut iki-argümanlı çağıranların (14 tüketici) davranışı
// BİREBİR aynı kalır (geriye dönük uyumlu).
export async function fetchClasses(
  orgId: string,
  locationId?: string,
  academicYear?: string,
): Promise<ClassSummary[]> {
  let query = supabase.from('classes').select(CLASS_SELECT).eq('organization_id', orgId).is('deleted_at', null);
  if (locationId) query = query.eq('location_id', locationId);
  if (academicYear) query = query.eq('academic_year', academicYear);

  const { data, error } = await query.order('name');
  if (error) throw new Error(error.message);

  // `unknown` köprüsü — şemasız istemci gömülü staff_members'ı dizi sanır; gerçek yanıt tekil
  // nesnedir (children/api.ts fetchChildrenPage ile aynı gerekçe).
  return (data as unknown as ClassRow[]).map(toClassSummary);
}

export async function fetchClassDetail(orgId: string, classId: string): Promise<ClassSummary> {
  const { data, error } = await supabase
    .from('classes')
    .select(CLASS_SELECT)
    .eq('organization_id', orgId)
    .eq('id', classId)
    .is('deleted_at', null)
    .single();
  if (error) throw new Error(error.message);

  return toClassSummary(data as unknown as ClassRow);
}

export async function createClass(
  orgId: string,
  input: ClassFormInput,
  colorIndex: number,
): Promise<string> {
  const { data, error } = await supabase
    .from('classes')
    .insert({
      organization_id: orgId,
      name: input.name,
      age_group: input.ageGroup || null,
      capacity: input.capacity ?? null,
      academic_year: input.academicYear,
      shift: input.shift,
      color: toColorToken(colorIndex),
      // G20 Faz 4C — tek kampüslü okulda `locationId` null gelir (alan
      // formda GİZLİ); NULL göndermek EKSİK göndermekle AYNI etkiyi
      // yaratır (S2 `set_location_id_default()` trigger'ı yalnız NEW.
      // location_id IS NULL iken devreye girer) — org'un tek aktif
      // kampüsünü otomatik türetir, ekstra kod GEREKMEZ.
      location_id: input.locationId,
    })
    .select('id')
    .single();
  if (error) throw new Error(error.message);
  return (data as { id: string }).id;
}

export async function updateClass(orgId: string, classId: string, input: ClassFormInput): Promise<void> {
  const { error } = await supabase
    .from('classes')
    .update({
      name: input.name,
      age_group: input.ageGroup || null,
      capacity: input.capacity ?? null,
      academic_year: input.academicYear,
      shift: input.shift,
      // G20 Faz 4C — DİKKAT: createClass'taki "null geçince trigger türetir"
      // YOLU BURADA YOK — `set_location_default` YALNIZ `before insert`
      // (20260812100000_g20_lokasyon_kolonlar.sql:143), UPDATE'te ÇALIŞMAZ.
      // classes.location_id NOT NULL olduğundan `location_id: null` göndermek
      // (tek kampüslü okulda alan formda gizliyken) burada bir trigger'la
      // KURTARILMAZ, doğrudan NOT NULL ihlaliyle PATLARDI. Anahtar bu yüzden
      // yalnız GERÇEK bir seçim varken (input.locationId dolu) eklenir —
      // aksi halde tamamen atlanır, sütunun MEVCUT değeri korunur (tek
      // kampüslü okulda zaten değişecek bir şey de yok).
      ...(input.locationId ? { location_id: input.locationId } : {}),
    })
    .eq('id', classId)
    .eq('organization_id', orgId);
  if (error) throw new Error(error.message);
}

// teknik-mimari.md §7 (AYNEN): "silme soft delete (`deleted_at timestamptz`)"
// — classes tablosunun deleted_at kolonu bunun için var; fetchClasses/
// fetchClassDetail zaten `.is('deleted_at', null)` filtreli. Hard DELETE
// KULLANILMAZ.
export async function deleteClass(orgId: string, classId: string): Promise<void> {
  const { error } = await supabase
    .from('classes')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', classId)
    .eq('organization_id', orgId);
  if (error) throw new Error(error.message);
}

// Y4-7 — sınıfa personel kaydı atanır (F3: arayüz tabloya doğrudan yazar, hesap kimliği
// YAZILMAZ). Kampüs eşlemesi yalnız arayüz süzgecidir (routes/classes/detail.tsx); politika
// reddi (42501) ham mesajla fırlar, mapClassError genel hata metnine düşürür.
export async function assignTeacher(orgId: string, classId: string, staffId: string): Promise<void> {
  const { error } = await supabase
    .from('class_teachers')
    .insert({ organization_id: orgId, class_id: classId, staff_member_id: staffId });
  if (error) throw new Error(error.message);
}

export async function removeTeacher(orgId: string, classId: string, staffId: string): Promise<void> {
  const { error } = await supabase
    .from('class_teachers')
    .delete()
    .eq('class_id', classId)
    .eq('staff_member_id', staffId)
    .eq('organization_id', orgId);
  if (error) throw new Error(error.message);
}

// Y4-5b F5 — sınıf telefon listesi: sınıfın ETKİN öğrencileri → velileri (child_guardians →
// guardians) → telefon. Bir çocuğun her velisi ayrı satırdır; silinmiş (deleted_at dolu) ya da
// okunamayan (null) veli atlanır, velisi olmayan çocuk listeye girmez (arama listesidir).
// Erişim RLS'e bırakılır; telefon kişisel veri olduğundan çağıran ekran yazdırmadan önce dışa
// aktarma kaydı yazar.
export interface SinifTelefonSatiri {
  ogrenci: string;
  veliAdi: string;
  telefon: string;
}

interface TelefonListesiCocukRow {
  first_name: string;
  last_name: string;
  child_guardians: { guardians: { full_name: string; phone: string; deleted_at: string | null } | null }[];
}

export async function fetchSinifTelefonListesi(orgId: string, classId: string): Promise<SinifTelefonSatiri[]> {
  const { data, error } = await supabase
    .from('children')
    .select('first_name,last_name,child_guardians(guardians(full_name,phone,deleted_at))')
    .eq('organization_id', orgId)
    .eq('class_id', classId)
    .eq('status', 'active')
    .is('deleted_at', null);
  if (error) throw new Error(error.message);

  // `unknown` köprüsü — children/api.ts fetchChildrenPage ile aynı gerekçe (şemasız istemci).
  const satirlar = (data as unknown as TelefonListesiCocukRow[]).flatMap((cocuk) => {
    const ogrenci = `${cocuk.first_name} ${cocuk.last_name}`;
    return cocuk.child_guardians.flatMap(({ guardians: veli }) =>
      veli && veli.deleted_at === null ? [{ ogrenci, veliAdi: veli.full_name, telefon: veli.phone }] : [],
    );
  });
  // Türkçe abece sırası (Ç, Ş, İ) — sıralama kararlıdır, bir çocuğun velileri sırasını korur.
  return satirlar.sort((a, b) => a.ogrenci.localeCompare(b.ogrenci, 'tr'));
}

// Y4-7 F6 — sınıfa atanabilenler: görevi öğretmen olan, etkin personel (ada göre sıralı).
// Kampüs süzgeci ve "atanmamış" süzgeci istemcide, sınıf detayında yapılır.
export async function fetchTeacherOptions(
  orgId: string,
): Promise<{ staffId: string; fullName: string; locationId: string }[]> {
  const { data, error } = await supabase
    .from('staff_members')
    .select('id,name,location_id')
    .eq('organization_id', orgId)
    .eq('role', 'ogretmen')
    .eq('active', true)
    .order('name');
  if (error) throw new Error(error.message);

  return (data as { id: string; name: string; location_id: string }[]).map((r) => ({
    staffId: r.id,
    fullName: r.name,
    locationId: r.location_id,
  }));
}
