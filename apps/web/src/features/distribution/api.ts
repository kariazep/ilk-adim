import { supabase } from '../../lib/supabase';
import type { DagitimKurallar, DagitimModu, DagitimSonucu, YerlesemeSebebi } from '@shared/class-distribution';

// features/distribution/api.ts — G66 Dalga B (Sonnet-B; spec §3). Şube
// dağıtımı sihirbazının (/branches) supabase çağrıları: üç DEFINER RPC
// (get_distribution_roster/save_distribution/apply_distribution — kapı
// sırası spec §3 AYNEN: organization_id → gecersiz_girdi; class.manage yok →
// yetkisiz) + taslak listesi (RLS select,
// `distributions_select` owner/admin — 20260808120000). `@shared/
// class-distribution`'dan YALNIZ TİP alınır (`import type`) — Dalga A'nın
// modülü (Sonnet-A yazar) henüz diskte olmasa bile bu dosya derlenir/test
// koşar (görev kartı arayüzler notu).
//
// RPC hata mesajları: Postgres `raise exception 'kod'` metni PostgREST
// üzerinden `error.message`e AYNEN düşer (ör. 'kapasite_asimi') — bulletins/
// attendance-alerts/api.ts İLE AYNI kalıp: `throw new Error(error.message)`,
// Türkçeleştirme messages.ts:mapDistributionError'da.

export const distributionKeys = {
  roster: (orgId: string, academicYear: string, locationId?: string) =>
    locationId === undefined
      ? (['org', orgId, 'distribution', 'roster', academicYear] as const)
      : (['org', orgId, 'distribution', 'roster', academicYear, locationId] as const),
  drafts: (orgId: string) => ['org', orgId, 'distribution', 'drafts'] as const,
};

// ════════════════════════════════════════════════════════════════════
// get_distribution_roster
// ════════════════════════════════════════════════════════════════════

export interface DistributionChild {
  childId: string;
  firstName: string;
  lastName: string;
  birthDate: string;
  gender: 'female' | 'male' | 'unspecified' | null;
  classId: string | null;
  specialEducation: boolean;
  familyKey: string | null;
  // G88 Dalga C (Sonnet-B; görev kartı ADIM 2a) — bu dalgada TÜKETİLMEZ
  // (ADIM 1 tip kuralı: yeni alanlar İSTEĞE BAĞLI), yalnız roster eşlemesine
  // eklenir. `guardian_ids` Dalga A'nın `get_distribution_roster` sürümünde
  // ZATEN döner (services/aidat migration'ı, satır — supabase/migrations/
  // 20260924130000_g88_ice_aktarma_servis_aidat.sql).
  guardianIds?: string[];
}

export interface DistributionClass {
  classId: string;
  name: string;
  capacity: number | null;
  ageGroup: string | null;
  academicYear: string;
  locationId: string;
  shift: 'sabah' | 'ogle' | null;
  mevcut: number;
}

export interface DistributionRoster {
  cocuklar: DistributionChild[];
  siniflar: DistributionClass[];
}

interface RosterChildRow {
  child_id: string;
  first_name: string;
  last_name: string;
  birth_date: string;
  gender: 'female' | 'male' | 'unspecified' | null;
  class_id: string | null;
  special_education: boolean;
  family_key: string | null;
  guardian_ids?: string[];
}

interface RosterClassRow {
  class_id: string;
  name: string;
  capacity: number | null;
  age_group: string | null;
  academic_year: string;
  location_id: string;
  shift: 'sabah' | 'ogle' | null;
  mevcut: number;
}

interface RosterResponse {
  cocuklar: RosterChildRow[];
  siniflar: RosterClassRow[];
}

function toDistributionChild(row: RosterChildRow): DistributionChild {
  return {
    childId: row.child_id,
    firstName: row.first_name,
    lastName: row.last_name,
    birthDate: row.birth_date,
    gender: row.gender,
    classId: row.class_id,
    specialEducation: row.special_education,
    familyKey: row.family_key,
    guardianIds: row.guardian_ids ?? [],
  };
}

function toDistributionClass(row: RosterClassRow): DistributionClass {
  return {
    classId: row.class_id,
    name: row.name,
    capacity: row.capacity,
    ageGroup: row.age_group,
    academicYear: row.academic_year,
    locationId: row.location_id,
    shift: row.shift,
    mevcut: row.mevcut,
  };
}

// `locationId` verilmezse `p`'ye anahtar HİÇ eklenmez (RPC gövdesi
// `p->>'location_id'` NULL okur — eklenmek ile `undefined` göndermek
// PostgREST/JSON.stringify düzeyinde eşdeğer olsa da anahtarı baştan
// atlamak niyeti netleştirir, get_distribution_roster.p tipiyle bire bir).
export async function fetchDistributionRoster(
  orgId: string,
  academicYear: string,
  locationId?: string,
): Promise<DistributionRoster> {
  const p: { organization_id: string; academic_year: string; location_id?: string } = {
    organization_id: orgId,
    academic_year: academicYear,
  };
  if (locationId !== undefined) p.location_id = locationId;

  const { data, error } = await supabase.rpc('get_distribution_roster', { p });
  if (error) throw new Error(error.message);

  const row = data as unknown as RosterResponse;
  return {
    cocuklar: row.cocuklar.map(toDistributionChild),
    siniflar: row.siniflar.map(toDistributionClass),
  };
}

// ════════════════════════════════════════════════════════════════════
// save_distribution
// ════════════════════════════════════════════════════════════════════

export interface SaveDistributionCriteria {
  mod: DagitimModu;
  classIds: string[];
  locationId: string | null;
  kurallar: DagitimKurallar;
  seed: string;
  referansTarihi: string;
}

export interface SaveDistributionResult {
  yerlesen: DagitimSonucu['yerlesen'];
  yerlesemeyen: DagitimSonucu['yerlesemeyen'];
}

export interface SaveDistributionInput {
  organizationId: string;
  id?: string;
  title: string;
  period: string;
  criteria: SaveDistributionCriteria;
  result: SaveDistributionResult;
  resultHash: string;
}

export async function saveDistribution(input: SaveDistributionInput): Promise<string> {
  const p = {
    organization_id: input.organizationId,
    id: input.id ?? null,
    title: input.title,
    period: input.period,
    criteria: {
      mod: input.criteria.mod,
      class_ids: input.criteria.classIds,
      location_id: input.criteria.locationId,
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
      yerlesen: input.result.yerlesen.map((y) => ({ child_id: y.childId, class_id: y.classId })),
      yerlesemeyen: input.result.yerlesemeyen.map((y) => ({ child_id: y.childId, sebep: y.sebep as YerlesemeSebebi })),
    },
    result_hash: input.resultHash,
  };

  const { data, error } = await supabase.rpc('save_distribution', { p });
  if (error) throw new Error(error.message);
  return (data as unknown as { id: string }).id;
}

// ════════════════════════════════════════════════════════════════════
// apply_distribution
// ════════════════════════════════════════════════════════════════════

export interface ApplyDistributionResult {
  yerlesen: number;
  degisen: number;
}

export async function applyDistribution(orgId: string, id: string): Promise<ApplyDistributionResult> {
  const { data, error } = await supabase.rpc('apply_distribution', {
    p: { organization_id: orgId, id },
  });
  if (error) throw new Error(error.message);

  const row = data as unknown as { yerlesen: number; degisen: number };
  return { yerlesen: row.yerlesen, degisen: row.degisen };
}

// ════════════════════════════════════════════════════════════════════
// Taslak listesi — doğrudan `select` (RLS `distributions_select`, owner/admin).
// ════════════════════════════════════════════════════════════════════

// G66 Dalga D (Sonnet-B; görev kartı adım 2) — `saveDistribution`in
// gönderdiği criteria jsonb'sinin OKUMA tarafı (seed HARİÇ, o zaten ayrı
// `seed` sütununda taşınıyor — burada tekrarlanmaz).
export interface DistributionDraftCriteria {
  mod: DagitimModu;
  classIds: string[];
  locationId: string | null;
  kurallar: DagitimKurallar;
  referansTarihi: string;
}

export interface DistributionDraft {
  id: string;
  title: string;
  period: string;
  status: 'draft' | 'applied';
  seed: string;
  resultHash: string;
  updatedAt: string;
  appliedAt: string | null;
  criteria: DistributionDraftCriteria | null;
  // G88 Dalga C (Sonnet-B; görev kartı ADIM 2b/c) — İSTEĞE BAĞLI (ADIM 1 tip
  // kuralı): bu alanı ÜRETMEYEN kapsam dışı nesne değişmezleri (ör.
  // tests/features/distribution/use-dagitim.test.tsx) DERLENMEYE devam eder.
  // Eşleyici (`fetchDistributionDrafts`, aşağıda) HER ZAMAN doldurur.
  result?: DistributionDraftResult | null;
}

interface DistributionDraftRow {
  id: string;
  title: string;
  period: string;
  status: 'draft' | 'applied';
  seed: string;
  result_hash: string;
  updated_at: string;
  applied_at: string | null;
  criteria: unknown;
  result: unknown;
}

const DRAFT_SELECT = 'id,title,period,status,seed,result_hash,updated_at,applied_at,criteria,result';

// G88 Dalga C (Sonnet-B; görev kartı ADIM 2c) — taslak karşılaştırma
// dialog'unun (`taslak-karsilastir-dialog.tsx`) tükettiği DAR şekil: yalnız
// `yerlesen` (karşılaştırma yalnız yerleşimle ilgilenir, `yerlesemeyen`
// BURADA OKUNMAZ). Kaynak SNAKE_CASE şekli `saveDistribution`in (yukarısı,
// `result.yerlesen` eşlemesi) yazdığının AYNISI: `{ yerlesen: [{ child_id, class_id }] }`
// (Sonnet-A'nın `distributions.result` sözleşmesi — arayüzler notu BAĞLAYICI).
export interface DistributionDraftResult {
  yerlesen: { childId: string; classId: string }[];
}

// SAVUNMACI eşleyici — `toDraftCriteria` İLE AYNI ilke (yukarısı): bozuk/
// yabancı `result` jsonb'si FIRLATMAZ, `null` döner. Dizideki TEK TEK
// elemanlar da şekle uymuyorsa (ör. `class_id` eksik/yanlış tipte) o eleman
// SESSİZCE ATLANIR — tüm diziyi geçersiz saymak yerine kısmi bir sonuç
// tercih edilir (görev kartı ADIM 2c AYNEN).
function toDraftResult(ham: unknown): DistributionDraftResult | null {
  if (ham === null || typeof ham !== 'object' || Array.isArray(ham)) return null;
  const satir = ham as Record<string, unknown>;

  const yerlesenHam = satir.yerlesen;
  if (!Array.isArray(yerlesenHam)) return null;

  const yerlesen: { childId: string; classId: string }[] = [];
  for (const eleman of yerlesenHam) {
    if (eleman === null || typeof eleman !== 'object' || Array.isArray(eleman)) continue;
    const e = eleman as Record<string, unknown>;
    if (typeof e.child_id !== 'string' || typeof e.class_id !== 'string') continue;
    yerlesen.push({ childId: e.child_id, classId: e.class_id });
  }
  return { yerlesen };
}

// SAVUNMACI eşleyici — bozuk/yabancı `criteria` jsonb'si FIRLATMAZ, `null`
// döner (görev kartı adım 4). Kaynak şekil `saveDistribution`in gönderdiğinin
// AYNISI: `{ mod, class_ids, location_id, kurallar: { cinsiyet, yas, kardes,
// ozel_egitim_tavan }, seed, referans_tarihi }`.
function toDraftCriteria(ham: unknown): DistributionDraftCriteria | null {
  if (ham === null || typeof ham !== 'object' || Array.isArray(ham)) return null;
  const satir = ham as Record<string, unknown>;

  const mod = satir.mod;
  if (mod !== 'sinifsizlar' && mod !== 'yeniden_dengele') return null;

  const classIdsHam = satir.class_ids;
  if (!Array.isArray(classIdsHam) || !classIdsHam.every((v) => typeof v === 'string')) return null;

  const kurallarHam = satir.kurallar;
  if (kurallarHam === null || typeof kurallarHam !== 'object' || Array.isArray(kurallarHam)) return null;
  const kurallarSatir = kurallarHam as Record<string, unknown>;

  return {
    mod,
    classIds: classIdsHam,
    locationId: typeof satir.location_id === 'string' ? satir.location_id : null,
    kurallar: {
      cinsiyet: kurallarSatir.cinsiyet === true,
      yas: kurallarSatir.yas === true,
      kardes: kurallarSatir.kardes === true,
      ozelEgitimTavan: typeof kurallarSatir.ozel_egitim_tavan === 'number' ? kurallarSatir.ozel_egitim_tavan : null,
    },
    referansTarihi: typeof satir.referans_tarihi === 'string' ? satir.referans_tarihi : '',
  };
}

export async function fetchDistributionDrafts(orgId: string): Promise<DistributionDraft[]> {
  const { data, error } = await supabase
    .from('distributions')
    .select(DRAFT_SELECT)
    .eq('organization_id', orgId)
    .order('updated_at', { ascending: false })
    .limit(10);
  if (error) throw new Error(error.message);

  return (data as unknown as DistributionDraftRow[]).map((row) => ({
    id: row.id,
    title: row.title,
    period: row.period,
    status: row.status,
    seed: row.seed,
    resultHash: row.result_hash,
    updatedAt: row.updated_at,
    appliedAt: row.applied_at,
    criteria: toDraftCriteria(row.criteria),
    result: toDraftResult(row.result),
  }));
}

// `mapDistributionError` gerçek tanımı messages.ts'te (ortak-hata-eslemesi
// bekçisi `features/*/messages.ts`'i tarar — kart arayüzler notu AYNEN);
// burada yalnız yeniden dışa aktarılır.
export { mapDistributionError } from './messages';
