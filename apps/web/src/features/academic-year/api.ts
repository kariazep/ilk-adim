import { supabase } from '../../lib/supabase';
import type { DagitimKurallar } from '@shared/class-distribution';
import type { PlanSinifi, DevirSonucu, DevirOzeti } from '@shared/yil-devri';

// features/academic-year/api.ts — G67-B Görev 2 (spec §3.2/§4). Akademik yıl
// devri modülünün supabase çağrıları: org-düzeyi cari yıl ayarı (`organization_
// settings` — tüm üye SELECT + `save_organization_settings` RPC, owner/admin)
// + devir taslağı/uygulaması (`get_rollover_roster`/`save_academic_year_
// rollover`/`apply_academic_year_rollover` DEFINER RPC'leri + `academic_year_
// rollovers` SELECT). `@shared/yil-devri`'den (Sonnet-A'nın modülü) YALNIZ
// TİP alınır (`import type`) — bu dosya A'nın modülü henüz diskte olmasa
// bile derlenir/test koşar (görev kartı arayüzler notu; features/distribution/
// api.ts G66 Dalga B kalıbıyla BİREBİR aynı gerekçe).
//
// RPC hata mesajları: Postgres `raise exception 'kod'` metni PostgREST
// üzerinden `error.message`e AYNEN düşer — `throw new Error(error.message)`,
// Türkçeleştirme messages.ts:mapRolloverError'da (G66 kalıbı).

export const academicYearKeys = {
  all: (orgId: string) => ['org', orgId, 'academicYear'] as const,
  settings: (orgId: string) => [...academicYearKeys.all(orgId), 'settings'] as const,
  roster: (orgId: string) => [...academicYearKeys.all(orgId), 'roster'] as const,
  rollovers: (orgId: string) => [...academicYearKeys.all(orgId), 'rollovers'] as const,
};

// ════════════════════════════════════════════════════════════════════
// organization_settings — org-düzeyi cari akademik yıl otoritesi.
// ════════════════════════════════════════════════════════════════════

export interface OrganizationSettings {
  currentAcademicYear: string;
  updatedAt: string;
}

interface OrganizationSettingsRow {
  current_academic_year: string;
  updated_at: string;
}

// Satır yoksa `null` döner (org henüz hiç ayar kaydetmemiş — `useCariYil`
// bu durumda bugünün tarihinden türetir, dosya başı yorumuna bkz.).
export async function fetchOrganizationSettings(orgId: string): Promise<OrganizationSettings | null> {
  const { data, error } = await supabase
    .from('organization_settings')
    .select('current_academic_year,updated_at')
    .eq('organization_id', orgId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;

  const row = data as unknown as OrganizationSettingsRow;
  return { currentAcademicYear: row.current_academic_year, updatedAt: row.updated_at };
}

export async function saveOrganizationSettings(
  orgId: string,
  currentAcademicYear: string,
): Promise<{ currentAcademicYear: string }> {
  const { data, error } = await supabase.rpc('save_organization_settings', {
    p_org: orgId,
    p: { current_academic_year: currentAcademicYear },
  });
  if (error) throw new Error(error.message);

  const row = data as unknown as { current_academic_year: string };
  return { currentAcademicYear: row.current_academic_year };
}

// ════════════════════════════════════════════════════════════════════
// get_rollover_roster
// ════════════════════════════════════════════════════════════════════

export interface RolloverChild {
  childId: string;
  firstName: string;
  lastName: string;
  birthDate: string;
  gender: 'female' | 'male' | 'unspecified' | null;
  specialEducation: boolean;
  status: 'active' | 'on_leave';
  classId: string | null;
  familyKey: string | null;
  // G88 Dalga C (Sonnet-B; görev kartı ADIM 3) — Dalga D tüketecek, bu
  // dalgada UI'da GÖSTERİLMEZ; İSTEĞE BAĞLI (ADIM 1 tip kuralı) — kapsam
  // dışı nesne değişmezleri (use-devir/karar-adimi testleri, showcase) bu
  // alanları ÜRETMEDEN derlenmeye devam eder.
  guardianIds?: string[];
  acikFaturaSayi?: number;
  acikFaturaTutar?: number;
}

export interface RolloverClass {
  classId: string;
  name: string;
  capacity: number | null;
  ageGroup: string | null;
  academicYear: string;
  locationId: string;
  shift: 'sabah' | 'ogle' | null;
  color: string | null;
  ogretmenSayisi: number;
  cocukSayisi: number;
}

export interface RolloverRoster {
  cariYil: string;
  toYear: string;
  uygulanmisDevirVar: boolean;
  cocuklar: RolloverChild[];
  siniflar: RolloverClass[];
}

interface RolloverChildRow {
  child_id: string;
  first_name: string;
  last_name: string;
  birth_date: string;
  gender: 'female' | 'male' | 'unspecified' | null;
  special_education: boolean;
  status: 'active' | 'on_leave';
  class_id: string | null;
  family_key: string | null;
  guardian_ids?: string[];
  acik_fatura_sayi?: number;
  // numeric PostgREST'ten STRING olarak da gelebilir (ör. '230.00') —
  // `toRolloverChild` bu yüzden `Number(...)` ile sarar (görev kartı ADIM 3).
  acik_fatura_tutar?: string | number;
}

interface RolloverClassRow {
  class_id: string;
  name: string;
  capacity: number | null;
  age_group: string | null;
  academic_year: string;
  location_id: string;
  shift: 'sabah' | 'ogle' | null;
  color: string | null;
  ogretmen_sayisi: number;
  cocuk_sayisi: number;
}

interface RolloverRosterResponse {
  cari_yil: string;
  to_year: string;
  uygulanmis_devir_var: boolean;
  cocuklar: RolloverChildRow[];
  siniflar: RolloverClassRow[];
}

function toRolloverChild(row: RolloverChildRow): RolloverChild {
  return {
    childId: row.child_id,
    firstName: row.first_name,
    lastName: row.last_name,
    birthDate: row.birth_date,
    gender: row.gender,
    specialEducation: row.special_education,
    status: row.status,
    classId: row.class_id,
    familyKey: row.family_key,
    guardianIds: row.guardian_ids ?? [],
    acikFaturaSayi: row.acik_fatura_sayi ?? 0,
    // `Number(...)` sarması ZORUNLU — numeric PostgREST'ten STRING gelebilir
    // (görev kartı ADIM 3 AYNEN).
    acikFaturaTutar: Number(row.acik_fatura_tutar ?? 0),
  };
}

function toRolloverClass(row: RolloverClassRow): RolloverClass {
  return {
    classId: row.class_id,
    name: row.name,
    capacity: row.capacity,
    ageGroup: row.age_group,
    academicYear: row.academic_year,
    locationId: row.location_id,
    shift: row.shift,
    color: row.color,
    ogretmenSayisi: row.ogretmen_sayisi,
    cocukSayisi: row.cocuk_sayisi,
  };
}

export async function fetchRolloverRoster(orgId: string): Promise<RolloverRoster> {
  const { data, error } = await supabase.rpc('get_rollover_roster', {
    p: { organization_id: orgId },
  });
  if (error) throw new Error(error.message);

  const row = data as unknown as RolloverRosterResponse;
  return {
    cariYil: row.cari_yil,
    toYear: row.to_year,
    uygulanmisDevirVar: row.uygulanmis_devir_var,
    cocuklar: row.cocuklar.map(toRolloverChild),
    siniflar: row.siniflar.map(toRolloverClass),
  };
}

// ════════════════════════════════════════════════════════════════════
// save_academic_year_rollover
// ════════════════════════════════════════════════════════════════════

export interface SaveRolloverCriteria {
  plan: PlanSinifi[];
  kurallar: DagitimKurallar;
  seed: string;
  referansTarihi: string;
}

export interface SaveRolloverInput {
  organizationId: string;
  id?: string;
  criteria: SaveRolloverCriteria;
  result: DevirSonucu;
  resultHash: string;
}

export async function saveRollover(input: SaveRolloverInput): Promise<{ id: string }> {
  const p = {
    organization_id: input.organizationId,
    id: input.id ?? null,
    criteria: {
      plan: input.criteria.plan.map((s) => ({
        key: s.key,
        name: s.name,
        capacity: s.capacity,
        age_group: s.ageGroup,
        location_id: s.locationId,
        shift: s.shift,
        color: s.color,
        source_class_id: s.sourceClassId,
      })),
      kurallar: {
        cinsiyet: input.criteria.kurallar.cinsiyet,
        yas: input.criteria.kurallar.yas,
        kardes: input.criteria.kurallar.kardes,
        ozel_egitim_tavan: input.criteria.kurallar.ozelEgitimTavan,
      },
      seed: input.criteria.seed,
      referans_tarihi: input.criteria.referansTarihi,
    },
    result: {
      kararlar: input.result.kararlar.map((k) => ({ child_id: k.childId, karar: k.karar, class_key: k.classKey })),
      ozet: input.result.ozet,
    },
    result_hash: input.resultHash,
  };

  const { data, error } = await supabase.rpc('save_academic_year_rollover', { p });
  if (error) throw new Error(error.message);
  return { id: (data as unknown as { id: string }).id };
}

// ════════════════════════════════════════════════════════════════════
// apply_academic_year_rollover
// ════════════════════════════════════════════════════════════════════

export interface ApplyRolloverResult {
  yeniSinif: number;
  terfi: number;
  sinifsiz: number;
  mezun: number;
  ayrildi: number;
}

export async function applyRollover(input: { organizationId: string; id: string }): Promise<ApplyRolloverResult> {
  const { data, error } = await supabase.rpc('apply_academic_year_rollover', {
    p: { organization_id: input.organizationId, id: input.id },
  });
  if (error) throw new Error(error.message);

  const row = data as unknown as {
    yeni_sinif: number;
    terfi: number;
    sinifsiz: number;
    mezun: number;
    ayrildi: number;
  };
  return {
    yeniSinif: row.yeni_sinif,
    terfi: row.terfi,
    sinifsiz: row.sinifsiz,
    mezun: row.mezun,
    ayrildi: row.ayrildi,
  };
}

// ════════════════════════════════════════════════════════════════════
// academic_year_rollovers — geçmiş listesi (son 10, doğrudan `select`,
// RLS `academic_year_rollovers_yonetici_select` owner/admin).
// ════════════════════════════════════════════════════════════════════

export interface RolloverSummary {
  id: string;
  fromYear: string;
  toYear: string;
  status: 'draft' | 'applied';
  ozet: DevirOzeti | null;
  // G78 K4 — "Taslaktan devam et" gerçek geri yükleme: taslağın kaydedilmiş
  // planı/kuralları/tohumu (bkz. `criteriaAyristir`) ve son kaydedilen sonuç
  // hash'i (`use-devir.ts:kaydedilenHashRef`in geri yüklenmesi için).
  criteria: SaveRolloverCriteria | null;
  resultHash: string | null;
  appliedAt: string | null;
  updatedAt: string;
}

interface RolloverSummaryRow {
  id: string;
  from_year: string;
  to_year: string;
  status: 'draft' | 'applied';
  result: unknown;
  result_hash: string | null;
  criteria: unknown;
  applied_at: string | null;
  updated_at: string;
}

const ROLLOVER_SELECT = 'id,from_year,to_year,status,result,result_hash,criteria,applied_at,updated_at';

// SAVUNMACI eşleyici — bozuk/yabancı `criteria` jsonb'si FIRLATMAZ, `null`
// döner (features/distribution/api.ts:toDraftCriteria İLE AYNI ilke; bu
// dosyadaki `toRolloverOzet` İLE AYNI ilke — o fonksiyonun da AYRI bir test
// dosyası YOK, doğrulaması bu yorumla ve aşağıdaki alan-alan tip koruma
// kontrolleriyle sağlanır). `saveRollover`'ın (yukarısı, `criteria` nesnesi) YAZDIĞI
// snake_case jsonb alan adlarının TERSİDİR — yazılan ad neyse okuma onu
// bekler (`age_group`, `location_id`, `source_class_id`, `ozel_egitim_
// tavan`, `referans_tarihi`).
function criteriaAyristir(criteria: unknown): SaveRolloverCriteria | null {
  if (criteria === null || typeof criteria !== 'object' || Array.isArray(criteria)) return null;
  const satir = criteria as Record<string, unknown>;

  const planHam = satir.plan;
  if (!Array.isArray(planHam)) return null;
  const plan: PlanSinifi[] = [];
  for (const p of planHam) {
    if (p === null || typeof p !== 'object' || Array.isArray(p)) return null;
    const s = p as Record<string, unknown>;
    if (typeof s.key !== 'string' || typeof s.name !== 'string') return null;
    if (s.shift !== 'sabah' && s.shift !== 'ogle' && s.shift !== null) return null;
    plan.push({
      key: s.key,
      name: s.name,
      capacity: typeof s.capacity === 'number' ? s.capacity : null,
      ageGroup: typeof s.age_group === 'string' ? s.age_group : null,
      locationId: typeof s.location_id === 'string' ? s.location_id : null,
      shift: s.shift,
      color: typeof s.color === 'string' ? s.color : null,
      sourceClassId: typeof s.source_class_id === 'string' ? s.source_class_id : null,
    });
  }

  const kurallarHam = satir.kurallar;
  if (kurallarHam === null || typeof kurallarHam !== 'object' || Array.isArray(kurallarHam)) return null;
  const k = kurallarHam as Record<string, unknown>;

  if (typeof satir.seed !== 'string') return null;
  if (typeof satir.referans_tarihi !== 'string') return null;

  return {
    plan,
    kurallar: {
      cinsiyet: k.cinsiyet === true,
      yas: k.yas === true,
      kardes: k.kardes === true,
      ozelEgitimTavan: typeof k.ozel_egitim_tavan === 'number' ? k.ozel_egitim_tavan : null,
    },
    seed: satir.seed,
    referansTarihi: satir.referans_tarihi,
  };
}

// SAVUNMACI eşleyici — bozuk/yabancı `result.ozet` jsonb'si FIRLATMAZ, `null`
// döner (features/distribution/api.ts:toDraftCriteria İLE AYNI ilke).
function toRolloverOzet(result: unknown): DevirOzeti | null {
  if (result === null || typeof result !== 'object' || Array.isArray(result)) return null;
  const ozetHam = (result as Record<string, unknown>).ozet;
  if (ozetHam === null || typeof ozetHam !== 'object' || Array.isArray(ozetHam)) return null;
  const o = ozetHam as Record<string, unknown>;
  if (
    typeof o.terfi !== 'number' ||
    typeof o.sinifsiz !== 'number' ||
    typeof o.mezun !== 'number' ||
    typeof o.ayrildi !== 'number'
  ) {
    return null;
  }
  return { terfi: o.terfi, sinifsiz: o.sinifsiz, mezun: o.mezun, ayrildi: o.ayrildi };
}

export async function fetchRollovers(orgId: string): Promise<RolloverSummary[]> {
  const { data, error } = await supabase
    .from('academic_year_rollovers')
    .select(ROLLOVER_SELECT)
    .eq('organization_id', orgId)
    .order('updated_at', { ascending: false })
    .limit(10);
  if (error) throw new Error(error.message);

  return (data as unknown as RolloverSummaryRow[]).map((row) => ({
    id: row.id,
    fromYear: row.from_year,
    toYear: row.to_year,
    status: row.status,
    ozet: toRolloverOzet(row.result),
    criteria: criteriaAyristir(row.criteria),
    resultHash: row.result_hash,
    appliedAt: row.applied_at,
    updatedAt: row.updated_at,
  }));
}

// `mapRolloverError` gerçek tanımı messages.ts'te (ortak-hata-eslemesi
// bekçisi `features/*/messages.ts`'i tarar — G66 distribution/api.ts kalıbı
// AYNEN); burada yalnız yeniden dışa aktarılır.
export { mapRolloverError } from './messages';
