import { supabase } from '../../lib/supabase';
import { EMPTY_HEALTH_PROFILE, fetchHealthProfile, fetchHealthProfiles, fetchHealthSummary } from '../health/api';
import type { HealthProfileRow } from '../health/api';
import { allergyEtiket, illnessEtiket } from '../health/messages';
import { GUN_ETIKETLERI, vardiyaEtiket } from '../staff-members/messages';
import { SHIFT_VALUE_SLUGS } from '@shared/staff-members';
import { COCUK_SAYFA } from './paketler';
import type {
  CocukVerisi,
  HucreDegeri,
  LogCocukExportInput,
  LogOrganizationExportInput,
  LogStaffExportInput,
  OkuTabloArgs,
  PersonelVerisi,
  PiiVerisi,
  Satir,
  SayfaTanimi,
} from './tipler';

// features/data-export/api.ts — G69 Dalga B Görev 1 (Sonnet-A; spec
// docs/superpowers/specs/2026-09-18-g69-veri-disa-aktarma-design.md §2/§3,
// PLAN Dalga B GÖREV 1(b)). Sunucu üçlüsünün (20260918110000_g69_veri_
// disa_aktarma.sql) ince RPC sarmalayıcıları + genel-amaçlı 1000'lik
// dilimlemeli tablo okuyucusu + sağlık/personel için ÖZEL okuyucular.
// jsonb tek parametre `p` kalıbı — guardians/api.ts (updateGuardian/
// linkGuardianChild) İLE AYNI: `supabase.rpc('<ad>', { p: {...} })` +
// `if (error) throw new Error(error.message)`, Türkçeleştirme
// messages.ts:mapDataExportError'da (burada YAPILMAZ).

// ════════════════════════════════════════════════════════════════════
// RPC sarmalayıcıları — üç DEFINER RPC, hata kodu AYNEN taşınır.
// ════════════════════════════════════════════════════════════════════

export async function logOrganizationExport(girdi: LogOrganizationExportInput): Promise<void> {
  const { error } = await supabase.rpc('log_organization_export', {
    p: {
      organization_id: girdi.organizationId,
      paketler: girdi.paketler,
      hassas: { tckn: girdi.hassas.tckn, saglik: girdi.hassas.saglik },
    },
  });
  if (error) throw new Error(error.message);
}

// Rev. 3 (spec §2/§0) — dönüş `{guardians, drivers}`; `children` ANAHTARI
// YOK (şemada `children.national_id` kolonu yoktur, migration başı yorumu).
// Fazladan bir anahtar (ör. RPC ileride yanlışlıkla `children` dönerse)
// mevcut daraltma kalıbıyla SÜZÜLÜR — yalnız iki anahtar döner.
export async function fetchOrganizationPii(orgId: string): Promise<PiiVerisi> {
  const { data, error } = await supabase.rpc('export_organization_pii', {
    p: { organization_id: orgId },
  });
  if (error) throw new Error(error.message);
  const sonuc = data as {
    guardians: PiiVerisi['guardians'];
    drivers: PiiVerisi['drivers'];
  };
  return { guardians: sonuc.guardians, drivers: sonuc.drivers };
}

// Y4-1 — çocuk veri paketinin denetim kapısı: `log_data_export`in yönetici
// dalı (`org.privacy` + çocuk bu okula ait). `useCocukPaketi` bunu tablolardan
// ÖNCE ve AYRI çağırır; hata fırlarsa hiçbir tablo okunmaz (fail-closed).
export async function logCocukExport(girdi: LogCocukExportInput): Promise<void> {
  const { error } = await supabase.rpc('log_data_export', {
    p_organization_id: girdi.organizationId,
    p_child_id: girdi.childId,
  });
  if (error) throw new Error(error.message);
}

export async function logStaffExport(girdi: LogStaffExportInput): Promise<void> {
  const { error } = await supabase.rpc('log_staff_export', {
    p: { organization_id: girdi.organizationId, staff_id: girdi.staffId },
  });
  if (error) throw new Error(error.message);
}

// ════════════════════════════════════════════════════════════════════
// duzlestir — PostgREST'in gömme (embed) şeklindeki ham bir satırını
// `Satir`a (düz anahtar-değer) çevirir (görev kartı adım (b) AYNEN):
//   - ilkel değer (string/number/boolean/null) → OLDUĞU GİBİ korunur.
//   - gömme NESNE (tekil FK — ör. `children(first_name,last_name)` →
//     `{children: {first_name, last_name}}`) → `ust.alt` anahtarına AÇILIR
//     (özyineli — birden çok seviye gömme de desteklenir).
//   - gömme DİZİ (çoğul ilişki):
//       * ilkel eleman dizisi (ör. `text[]` kolonu) → `', '` ile TEK dizeye
//         birleştirilir (boş dizi → null).
//       * nesne eleman dizisi (bire-çok embed, ör. birden çok
//         `class_teachers` satırı) → her eleman ÖNCE kendi içinde
//         düzleştirilir, sonra AYNI yaprak anahtarın TÜM değerleri `', '`
//         ile birleştirilip `ust.alt` anahtarına yazılır (boş dizi → null).
// ════════════════════════════════════════════════════════════════════
export function duzlestir(ham: Record<string, unknown>, onEk = ''): Satir {
  const sonuc: Satir = {};

  for (const [anahtar, deger] of Object.entries(ham)) {
    const tamAnahtar = onEk ? `${onEk}.${anahtar}` : anahtar;

    if (deger === null || deger === undefined) {
      sonuc[tamAnahtar] = null;
    } else if (typeof deger === 'boolean' || typeof deger === 'number' || typeof deger === 'string') {
      sonuc[tamAnahtar] = deger;
    } else if (Array.isArray(deger)) {
      if (deger.length === 0) {
        sonuc[tamAnahtar] = null;
        continue;
      }
      const ilkelMi = deger.every((oge) => oge === null || typeof oge !== 'object');
      if (ilkelMi) {
        const birlesik = deger.filter((oge) => oge !== null && oge !== undefined).map((oge) => String(oge));
        sonuc[tamAnahtar] = birlesik.length > 0 ? birlesik.join(', ') : null;
      } else {
        const altSatirlar = deger
          .filter((oge): oge is Record<string, unknown> => typeof oge === 'object' && oge !== null)
          .map((oge) => duzlestir(oge));
        const yaprakAnahtarlari = new Set<string>();
        altSatirlar.forEach((s) => Object.keys(s).forEach((k) => yaprakAnahtarlari.add(k)));
        for (const yaprak of yaprakAnahtarlari) {
          const degerler = altSatirlar
            .map((s) => s[yaprak])
            .filter((v): v is Exclude<HucreDegeri, null> => v !== null && v !== undefined)
            .map((v) => String(v));
          sonuc[`${tamAnahtar}.${yaprak}`] = degerler.length > 0 ? degerler.join(', ') : null;
        }
      }
    } else if (typeof deger === 'object') {
      Object.assign(sonuc, duzlestir(deger as Record<string, unknown>, tamAnahtar));
    }
  }

  return sonuc;
}

// 1000'lik dilim boyutu — spec §3 (PostgREST `range`, 0-indeksli/kapsayıcı).
const DILIM = 1000;

// `select` dizesinin ÜST-DÜZEY (top-level) alan adlarını çıkarır — embed
// parantezlerinin İÇİNİ (`children(first_name,last_name)`,
// `classes!kisit_adi(name,academic_year)`) derinlik sayarak ATLAR, yalnız
// virgülle ayrılmış EN DIŞ seviyedeki alanları döner. Her alanın `!kisit`/
// `(embed)` sözdizimini de ATIP salt alan/embed ADINI bırakır (ör.
// `'children!fkey(first_name)'` → `'children'`).
function selectUstDuzeyAlanlari(select: string): string[] {
  const alanlar: string[] = [];
  let mevcut = '';
  let derinlik = 0;
  for (const karakter of select) {
    if (karakter === '(') {
      derinlik += 1;
      mevcut += karakter;
    } else if (karakter === ')') {
      derinlik -= 1;
      mevcut += karakter;
    } else if (karakter === ',' && derinlik === 0) {
      alanlar.push(mevcut);
      mevcut = '';
    } else {
      mevcut += karakter;
    }
  }
  if (mevcut) alanlar.push(mevcut);
  return alanlar.map((alan) => alan.split(/[!(]/)[0].trim());
}

// Genel-amaçlı tablo okuyucusu — Sonnet-B'nin `paketler.ts`teki her
// `SayfaTanimi` için ÇAĞIRDIĞI TEK okuma yolu (görev kartı kabul ölçütü).
//
// DÜZELTME TURU 1 (Opus bulgusu, orta ciddiyet): `sira` (çoğu sayfada
// `created_at`) TEK BAŞINA BENZERSİZ DEĞİL — 1000'i aşan tablolarda dilim
// sınırında eşit `sira` değeri olan satırlar arasında sıralama PostgREST
// tarafında GARANTİ EDİLMEZ, bu da dilimler arasında satırın MÜKERRER
// gelmesine ya da hiç gelmemesine (atlanmasına) yol açabilir. İkinci,
// BENZERSİZ bir sıralama anahtarı (`id`) eklenir.
//
// DÜZELTME TURU 2 (Opus bulgusu, KRİTİK — TUR 1'İN KENDİSİ REGRESYON
// ÜRETTİ): TUR 1'in "id, birincil anahtar — TÜM tablolarda var" varsayımı
// YANLIŞTI. `retention_policies` (20260820100000_g26_saklama_sema.sql)
// BİLEŞİK birincil anahtar taşır (`organization_id, data_category`) — `id`
// SÜTUNU YOK. Körü körüne `.order('id')` eklemek bu tabloda PostgREST 42703
// ("column does not exist") fırlatır ve `okuTablo` throw ettiği için KVKK
// paketinin TAMAMI düşer. Düzeltme GENEL kaldı (tablo adına göre ÖZEL DURUM
// YAZILMADI): ikinci sıralama anahtarı yalnız `select` dizesinde GERÇEKTEN
// üst-düzey bir `id` alanı VARSA eklenir (`selectUstDuzeyAlanlari` — embed
// parantezleri İÇİNDEKİ ya da `organization_id` gibi 'id' İÇEREN ama 'id'
// OLMAYAN alanlar YANLIŞ POZİTİF ÜRETMEZ). `select`te `id` yoksa — 33 katalog
// sayfası arasında İKİ sayfa böyledir: `retention_policies` (bileşik anahtar
// `organization_id` + `data_category`; okul başına en fazla birkaç satır) ve G99
// `finance_items` (bileşik anahtar `organization_id` + `slug`; `sira` = `slug`
// okul içinde tek olduğundan sıralama zaten belirlenimci) — ikinci sıralama
// ATLANIR; `retention_policies` çok küçük olduğundan 1000'lik dilim sınırında
// pratikte hiç risk taşımaz.
export async function okuTablo(args: OkuTabloArgs): Promise<Satir[]> {
  const { orgId, tablo, select, sira, silinmisSutunu, signal, onDilim, esit, veya } = args;
  const sonuc: Satir[] = [];
  let from = 0;
  const idIkinciSiraOlarakEklenebilir = sira !== 'id' && selectUstDuzeyAlanlari(select).includes('id');

  for (;;) {
    let sorgu = supabase.from(tablo).select(select).eq('organization_id', orgId);
    // G69 Dalga D-1 (F-3) — soft-silinmiş satırlar (ör. deleted_at DOLU)
    // pakete GİRMESİN; yalnız SayfaTanimi bu kolonu taşıdığını bildirdiyse
    // (tipler.ts:SayfaTanimi.silinmisSutunu) eklenir.
    if (silinmisSutunu) sorgu = sorgu.is(silinmisSutunu, null);
    // Y4-1 — çocuk veri paketi süzgeçleri (tipler.ts:OkuTabloArgs.esit / veya).
    for (const [sutun, deger] of Object.entries(esit ?? {})) sorgu = sorgu.eq(sutun, deger);
    if (veya) sorgu = sorgu.or(veya);
    sorgu = sorgu.order(sira);
    if (idIkinciSiraOlarakEklenebilir) sorgu = sorgu.order('id');
    sorgu = sorgu.range(from, from + DILIM - 1);
    if (signal) sorgu = sorgu.abortSignal(signal);

    const { data, error } = await sorgu;
    if (error) throw new Error(error.message);

    const hamSatirlar = data as unknown as Record<string, unknown>[];
    const satirlar = hamSatirlar.map((r) => duzlestir(r));
    sonuc.push(...satirlar);
    onDilim?.(sonuc.length);

    if (satirlar.length < DILIM) break;
    from += DILIM;
  }

  return sonuc;
}

// ════════════════════════════════════════════════════════════════════
// Sağlık roster'ı — YENİ SORGU YAZMAZ, `fetchHealthProfiles` (health/api.ts)
// ÇAĞIRIR (rıza kapısı + `health.viewed` denetimi RPC'nin içinde, görev
// kartı AYNEN). SABİT 10 anahtarlı `Satir`a çevrilir — B'nin
// `SAGLIK_SAYFALARI` tanımı BU anahtarlara bağımlıdır, DEĞİŞTİRİLEMEZ.
// G69 Dalga F-1 (rapor 70 §5 #2) — `signal` verilirse AYNEN
// `fetchHealthProfiles`e ÜÇÜNCÜ argüman olarak geçirilir (ikinci argüman
// `locationId` burada YOK — okul paketinin roster'ı kampüs filtresiz TAM
// org'u okur); `okuTablo`nun `signal` ile iptal edilebilirliğiyle AYNI
// ilke, iptal `use-okul-paketi.ts`nin MEVCUT sessiz-iptal yoluna düşer.
// ════════════════════════════════════════════════════════════════════
export async function okuSaglikRoster(orgId: string, signal?: AbortSignal): Promise<Satir[]> {
  const profiller = await fetchHealthProfiles(orgId, undefined, signal);

  return profiller.map((p) => ({
    cocuk_id: p.childId,
    ad: p.firstName,
    soyad: p.lastName,
    sinif: p.className,
    kan_grubu: p.bloodType,
    alerjiler: p.allergies && p.allergies.length > 0 ? p.allergies.map(allergyEtiket).join(', ') : null,
    alerji_notu: p.allergyNotes,
    hastaliklar: p.illnesses && p.illnesses.length > 0 ? p.illnesses.map(illnessEtiket).join(', ') : null,
    diyet_notu: p.dietNotes,
    ilac_notu: p.medicationNotes,
  }));
}

// ── okuPersonelVerisi iç yardımcıları ──────────────────────────────────

const STAFF_SELECT = 'id,name,role,phone,email,default_shift,active,created_at,weekly_shifts';

interface StaffQueryRow {
  id: string;
  name: string;
  role: string;
  phone: string | null;
  email: string | null;
  default_shift: string;
  active: boolean;
  created_at: string;
  weekly_shifts: Record<string, string> | null;
}

const HAFTA_GUNLERI = ['1', '2', '3', '4', '5'] as const;

// Bilinen bir vardiya slug'unu Türkçe etikete çevirir, bilinmeyen bir slug
// (şema DEĞİŞMEDİ ama savunmacı) HAM geri düşer — `?? vardiyaSlug` İLE AYNI
// davranış, yalnız kaynak artık `@shared/staff-members`/`features/staff-
// members/messages.ts` (G69 Dalga F-1, rapor 70 §5 #5 — önceden burada
// KÜÇÜK, BİLİNÇLİ bir kopya tutuluyordu, artık personel modülünün TEK
// kaynağı tüketilir).
function vardiyaEtiketiCoz(slug: string): string {
  return (SHIFT_VALUE_SLUGS as readonly string[]).includes(slug)
    ? vardiyaEtiket(slug as (typeof SHIFT_VALUE_SLUGS)[number])
    : slug;
}

function vardiyaSatirlariOlustur(weeklyShifts: Record<string, string> | null, varsayilanVardiya: string): Satir[] {
  const haritalar = weeklyShifts ?? {};
  return HAFTA_GUNLERI.map((gun) => {
    const vardiyaSlug = haritalar[gun] ?? varsayilanVardiya;
    return {
      gun: GUN_ETIKETLERI[gun] ?? gun,
      vardiya: vardiyaEtiketiCoz(vardiyaSlug),
    };
  });
}

const IZIN_SELECT = 'type,start_date,end_date,status,note,resolution_note,created_at';
const SINIF_ATAMA_SELECT = 'is_lead,classes(name,academic_year)';

// ════════════════════════════════════════════════════════════════════
// Personel veri paketi — dört parça: `kimlik` (staff_members tek satır, YENİ
// sorgu — `fetchStaffMembers` KULLANILMAZ, o farklı bir select/amaç taşır),
// `vardiya` (weekly_shifts jsonb'den TÜRETİLEN 5 satır — Pazartesi…Cuma,
// eksik gün default_shift'e düşer, staff-members/api.ts:fullWeeklyShifts İLE
// AYNI ilke), `izinler` (staff_leaves), `sinifAtamalari` (class_teachers —
// Y4-7: `staff_member_id` ile sorgulanır; hesap bağı kolonu `user_id`
// Y5-3b'de kalktı). Kayıt bulunamazsa
// `bulunamadi` fırlatılır (log_staff_export'un kod sözlüğüyle AYNI —
// çağıran zaten o RPC'yi ÖNCE çağırdığından bu dal normalde YARIŞ
// koşuluna, ör. personelin araya silinmesine karşı savunmadır).
// ════════════════════════════════════════════════════════════════════
export async function okuPersonelVerisi(orgId: string, staffId: string): Promise<PersonelVerisi> {
  const { data: staffData, error: staffError } = await supabase
    .from('staff_members')
    .select(STAFF_SELECT)
    .eq('organization_id', orgId)
    .eq('id', staffId)
    .maybeSingle();
  if (staffError) throw new Error(staffError.message);

  const row = staffData as unknown as StaffQueryRow | null;
  if (!row) throw new Error('bulunamadi');

  const kimlik: Satir = {
    id: row.id,
    name: row.name,
    role: row.role,
    phone: row.phone,
    email: row.email,
    default_shift: row.default_shift,
    active: row.active,
    created_at: row.created_at,
  };

  const vardiya = vardiyaSatirlariOlustur(row.weekly_shifts, row.default_shift);

  const { data: izinData, error: izinError } = await supabase
    .from('staff_leaves')
    .select(IZIN_SELECT)
    .eq('organization_id', orgId)
    .eq('staff_id', staffId)
    .order('created_at', { ascending: false });
  if (izinError) throw new Error(izinError.message);
  const izinler = (izinData as unknown as Record<string, unknown>[]).map((r) => duzlestir(r));

  const { data: sinifData, error: sinifError } = await supabase
    .from('class_teachers')
    .select(SINIF_ATAMA_SELECT)
    .eq('organization_id', orgId)
    .eq('staff_member_id', staffId);
  if (sinifError) throw new Error(sinifError.message);
  const sinifAtamalari: Satir[] = (sinifData as unknown as Record<string, unknown>[]).map((r) => {
    const duz = duzlestir(r);
    return {
      is_lead: duz.is_lead,
      sinif: duz['classes.name'] ?? null,
      egitim_yili: duz['classes.academic_year'] ?? null,
    };
  });

  return { kimlik, vardiya, izinler, sinifAtamalari };
}

// ════════════════════════════════════════════════════════════════════
// Çocuk veri paketi (Y4-1) — `COCUK_SAYFA` (paketler.ts) tanımlarını tek
// çocuğun süzgeciyle `okuTablo` üzerinden okur. Önce çocuğun kendi satırı
// okunur (yoksa `bulunamadi`); sınıf ve servis rotası oradan alınır.
//
// Sağlık yolu: `get_child_health_summary` (fetchHealthSummary) — çocuk
// bazında rıza bayrağını döner ve okumayı `health.viewed` olarak denetim
// kaydına yazar. Rıza YOKSA `child_health_profiles` ve `medication_logs` HİÇ
// okunmaz; iki sayfa boş kalır (not satırını uret.ts basar). Rıza varsa
// profil `fetchHealthProfile` ile (RLS: org.admin), ilaç kayıtları tablodan.
// ════════════════════════════════════════════════════════════════════

const VELI_BAGI_SELECT =
  'id,relation,is_primary,can_pickup,is_emergency_contact,guardians(full_name,phone,email,deleted_at)';
const DIGER_KISI_SELECT = 'id,name,relationship,phone,can_pickup,status,created_at';

function metinMi(deger: HucreDegeri | undefined): deger is string {
  return typeof deger === 'string';
}

function saglikSatirlari(profil: HealthProfileRow): Satir[] {
  // Profil hiç oluşturulmamışsa (fetchHealthProfile sabiti) sayfa boş kalır.
  if (profil === EMPTY_HEALTH_PROFILE) return [];
  return [
    {
      kan_grubu: profil.bloodType,
      alerjiler: profil.allergies && profil.allergies.length > 0 ? profil.allergies.map(allergyEtiket).join(', ') : null,
      alerji_notu: profil.allergyNotes,
      hastaliklar:
        profil.illnesses && profil.illnesses.length > 0 ? profil.illnesses.map(illnessEtiket).join(', ') : null,
      diyet_notu: profil.dietNotes,
      ilac_notu: profil.medicationNotes,
      acil_notu: profil.emergencyNotes,
      ozel_durum: profil.specialCondition,
    },
  ];
}

// Y6-7 — `saglikAtla`: disk şifrelemesi kapalıyken sağlık özeti, profil ve
// ilaç kayıtları HİÇ okunmaz; iki sayfa boş gelir.
export async function okuCocukVerisi(
  orgId: string,
  childId: string,
  secenek: { saglikAtla?: boolean } = {},
): Promise<CocukVerisi> {
  const oku = (sayfa: SayfaTanimi, esit: Record<string, string>, veya?: string) =>
    okuTablo({
      orgId,
      tablo: sayfa.tablo,
      select: sayfa.select,
      sira: sayfa.sira,
      silinmisSutunu: sayfa.silinmisSutunu,
      esit,
      veya,
    });
  const cocugun = { child_id: childId };

  const [cocuk] = await oku(COCUK_SAYFA.ogrenci, { id: childId });
  if (!cocuk) throw new Error('bulunamadi');
  const sinifId = metinMi(cocuk.class_id) ? cocuk.class_id : null;
  const rotaId = metinMi(cocuk.service_route_id) ? cocuk.service_route_id : null;

  // Medya: çocuğa özel öğeler + (sınıfı varsa) sınıfın herkese açık öğeleri —
  // `media_items_guardian_select` politikasının çocuk için tanımladığı küme.
  const medyaSuzgeci = sinifId
    ? `target_child_id.eq.${childId},and(class_id.eq.${sinifId},target_child_id.is.null)`
    : `target_child_id.eq.${childId}`;

  const saglikOku = async (): Promise<{ riza: boolean; saglik: Satir[]; ilac: Satir[] }> => {
    if (secenek.saglikAtla) return { riza: false, saglik: [], ilac: [] };
    const ozet = await fetchHealthSummary(orgId, childId);
    if (!ozet.rizaVar) return { riza: false, saglik: [], ilac: [] };
    const [profil, ilac] = await Promise.all([
      fetchHealthProfile(orgId, childId),
      oku(COCUK_SAYFA.ilacKayitlari, cocugun),
    ]);
    return { riza: true, saglik: saglikSatirlari(profil), ilac };
  };

  const [
    veliBaglari,
    digerKisiler,
    yoklama,
    gunlukRaporlar,
    faturalar,
    rizalar,
    kvkkTalepleri,
    gorusmeNotlari,
    mazeretler,
    evraklar,
    servis,
    medya,
    saglik,
  ] = await Promise.all([
    okuTablo({ orgId, tablo: 'child_guardians', select: VELI_BAGI_SELECT, sira: 'id', esit: cocugun }),
    okuTablo({ orgId, tablo: 'child_contacts', select: DIGER_KISI_SELECT, sira: 'created_at', esit: cocugun }),
    oku(COCUK_SAYFA.yoklama, cocugun),
    oku(COCUK_SAYFA.gunlukRaporlar, cocugun),
    oku(COCUK_SAYFA.faturalar, cocugun),
    oku(COCUK_SAYFA.rizalar, { subject_type: 'child', subject_id: childId }),
    oku(COCUK_SAYFA.kvkkTalepleri, cocugun),
    oku(COCUK_SAYFA.gorusmeNotlari, cocugun),
    oku(COCUK_SAYFA.mazeretler, cocugun),
    oku(COCUK_SAYFA.evraklar, cocugun),
    rotaId ? oku(COCUK_SAYFA.servis, { id: rotaId }) : Promise.resolve<Satir[]>([]),
    oku(COCUK_SAYFA.medya, {}, medyaSuzgeci),
    saglikOku(),
  ]);

  const veliler: Satir[] = [
    ...veliBaglari
      .filter((r) => r['guardians.deleted_at'] === null || r['guardians.deleted_at'] === undefined)
      .map((r) => ({
        kisi_turu: 'veli',
        full_name: r['guardians.full_name'] ?? null,
        yakinlik: r.relation ?? null,
        phone: r['guardians.phone'] ?? null,
        email: r['guardians.email'] ?? null,
        can_pickup: r.can_pickup ?? null,
        is_primary: r.is_primary ?? null,
        is_emergency_contact: r.is_emergency_contact ?? null,
        status: null,
      })),
    ...digerKisiler.map((r) => ({
      kisi_turu: 'diger_kisi',
      full_name: r.name ?? null,
      yakinlik: r.relationship ?? null,
      phone: r.phone ?? null,
      email: null,
      can_pickup: r.can_pickup ?? null,
      is_primary: null,
      is_emergency_contact: null,
      status: r.status ?? null,
    })),
  ];

  return {
    satirlar: {
      ogrenci: [cocuk],
      veliler,
      yoklama,
      gunlukRaporlar,
      faturalar,
      rizalar,
      kvkkTalepleri,
      gorusmeNotlari,
      saglik: saglik.saglik,
      ilacKayitlari: saglik.ilac,
      mazeretler,
      evraklar,
      servis,
      medya,
    },
    saglikRizasi: saglik.riza,
  };
}

// `mapDataExportError` gerçek tanımı messages.ts'te (ortak-hata-eslemesi
// bekçisi `features/*/messages.ts`'i tarar — guardians/api.ts satır sonu
// İLE AYNI kalıp); burada yalnız yeniden dışa aktarılır.
export { mapDataExportError } from './messages';
