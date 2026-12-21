// packages/shared/src/yil-devri.ts — G67 Dalga B (Sonnet-A). Spec
// docs/superpowers/specs/2026-09-17-g67-akademik-yil-devri-design.md §2
// (algoritma + tip sözleşmesi + sabit vektörler). Plan docs/superpowers/
// plans/2026-09-17-g67-akademik-yil-devri.md "Dalga B".
//
// Ne yapar: bir okulun EĞİTİM YILI DEVRİNİ (cari yılın çocuklarının bir
// sonraki yılın sınıf planına dağıtılması — terfi/sınıfsız/mezun) saf,
// tohumlu (deterministik) biçimde ÖNERİR. Yazma YOK — sunucudaki
// `apply_academic_year_rollover` (20260917150000_g67_yil_devri.sql) sert
// kuralları (kapasite, yaş grubu, ad çakışması, kampüs) YENİDEN doğrulayıp
// kesin uygulamayı yapar; bu modül yalnız İSTEMCİDE önizleme/öneri üretir.
//
// G66 (`./class-distribution`) ile ilişki: dağıtım/skor/tohum ALGORİTMASI
// BURADA YENİDEN YAZILMAZ — `dagitimOner` doğrudan ÇAĞRILIR (aday çocuklar,
// gelecek yılın plan sınıflarına aynı G66 kuralları [cinsiyet/yaş/kardeş/
// özel eğitim tavanı dengesi + tohumlu tie-break] ile dağıtılır). Bu dosya
// yalnız G66'nın GİRDİSİNE gelmeyen iki adımı ekler: (1) yaş eşiğine göre
// MEZUN ayıklaması (G66'da yok — sınıf planı yalnız bir yıl içindir, yıl
// atlama kavramı yok), (2) G66 sonucunu `DevirKarari` sözlüğüne çevirme.
//
// Sistem saatini okuyan (küresel "şimdi" çağrısı) ya da sözde-rastgele
// üreten HİÇBİR yardımcı BURADA KULLANILMAZ (G66 ile AYNI gerekçe): referans
// tarihi (`g.referansTarihi`, hep `'YYYY-MM-DD'` metni) ve tohum
// (`g.seedHex`) her zaman DIŞARIDAN gelir — `devirOner` yalnız girdisine
// bağlıdır, aynı girdi + aynı tohum HER ZAMAN bit-bit aynı `DevirSonucu`yu
// üretir (görsel önizleme ve "Yeniden üret" arasındaki fark SADECE tohumun
// değişmesidir, saatin değil).

import { dagitimOner, referansTarihi, yasHesapla } from './class-distribution';
import type { DagitimKurallar, YerlesemeSebebi } from './class-distribution';
import { yasGrubuAyristir } from './yas-grubu';
import { canonicalJson } from './canonical-json';

export type DevirKarari = 'terfi' | 'sinifsiz' | 'mezun' | 'ayrildi';

export interface PlanSinifi {
  key: string;
  name: string;
  capacity: number | null;
  ageGroup: string | null;
  locationId: string | null;
  shift: 'sabah' | 'ogle' | null;
  color: string | null;
  sourceClassId: string | null;
}

export interface DevirCocugu {
  childId: string;
  birthDate: string;
  gender: 'female' | 'male' | 'unspecified' | null;
  specialEducation: boolean;
  familyKey: string | null;
  status: 'active' | 'on_leave';
  classId: string | null;
  // G88 Dalga C K5 — zincir kardeş: çocuğun TÜM veli id'leri (sıralı).
  // İSTEĞE BAĞLI (opsiyonel) — `familyKey` YERİNE DEĞİL, ONUNLA BİRLİKTE:
  // bu alanı üreten `apps/web/src/features/academic-year/use-devir.ts` bu
  // görevin KAPSAMI DIŞINDADIR (Dalga D), `apps/web/tests/features/
  // academic-year/use-devir.test.tsx` ve `apps/web/tests/routes/settings-
  // egitim-yili.test.tsx` de kapsam dışıdır. `devirHash`E GİRMEZ (bkz.
  // `hashIcinCocuk` — aksi hâlde mevcut `devirHash` beklentileri ve
  // kaydedilmiş taslak hash'leri bozulurdu).
  guardianIds?: readonly string[];
}

export interface DevirGirdisi {
  cocuklar: DevirCocugu[];
  plan: PlanSinifi[];
  referansTarihi: string;
  kurallar: DagitimKurallar;
  seedHex: string;
}

export interface DevirKarariSatiri {
  childId: string;
  karar: DevirKarari;
  classKey: string | null;
}

export interface DevirOzeti {
  terfi: number;
  sinifsiz: number;
  mezun: number;
  ayrildi: number;
}

export interface DevirSonucu {
  kararlar: DevirKarariSatiri[];
  ozet: DevirOzeti;
}

/** `'2027-2028'` → `'2027-09-01'` — G66 `referansTarihi` (`./class-distribution`)
 * İLE AYNI davranış (kopyalanmaz, doğrudan devredilir): biçim `^[0-9]{4}-[0-9]{4}$`
 * değilse `Error('gecersiz_girdi')` fırlatır. */
export function devirReferansTarihi(toYear: string): string {
  return referansTarihi(toYear);
}

/**
 * Plan sınıflarının yaş gruplarından MEZUNİYET üst sınırını türetir (spec §2).
 * Plan boşsa YA DA plan içinde yaş grubu YAZILMAMIŞ (ayrıştırma `null`) en az
 * bir sınıf varsa `null` döner — bu durumda kimse yaşından ötürü mezun
 * SAYILMAZ (üst sınır tanımsız). Aksi hâlde ayrıştırılan üst sınırların en
 * büyüğü döner.
 */
function ustYasSiniriBul(plan: readonly PlanSinifi[]): number | null {
  if (plan.length === 0) return null;
  let enBuyuk: number | null = null;
  for (const p of plan) {
    const aralik = yasGrubuAyristir(p.ageGroup);
    if (aralik === null) return null; // yaş grubu yazılmamış sınıf VAR → üst sınır tanımsız.
    if (enBuyuk === null || aralik[1] > enBuyuk) enBuyuk = aralik[1];
  }
  return enBuyuk;
}

/**
 * Girdiye göre yıl devri önerisi üretir (spec §2, adım 1-4). Saf ve
 * deterministik: aynı `g` (aynı `seedHex` dahil) HER ZAMAN bit-bit aynı
 * `DevirSonucu`yu döner (G66 `dagitimOner`in determinizmine devreder).
 * `kararlar` dizisinin sırası GİRDİDEKİ `g.cocuklar` sırasıyla AYNIDIR.
 * `ayrildi` kararı BURADAN HİÇ ÜRETİLMEZ — yalnız elle (kullanıcı) atanır.
 */
export async function devirOner(g: DevirGirdisi): Promise<DevirSonucu> {
  const ustSinir = ustYasSiniriBul(g.plan);

  const mezunSet = new Set<string>();
  const adaylar: DevirCocugu[] = [];
  for (const c of g.cocuklar) {
    const yas = yasHesapla(c.birthDate, g.referansTarihi);
    if (ustSinir !== null && yas > ustSinir) {
      mezunSet.add(c.childId);
    } else {
      adaylar.push(c);
    }
  }

  const dagitimSonucu = await dagitimOner({
    mod: 'sinifsizlar',
    siniflar: g.plan.map((p) => ({
      classId: p.key,
      ad: p.name, // motor uygunluk/skor yollarında OKUNMAZ — yalnız tip dolgusu.
      kapasite: p.capacity,
      yasGrubu: p.ageGroup,
      mevcut: 0, // motor kendi durumunu `cocuklar`dan hesaplar — bu alan OKUNMAZ.
      academicYear: '', // motor uygunluk/skor yollarında OKUNMAZ — yalnız tip dolgusu.
      locationId: p.locationId ?? '', // motor uygunluk/skor yollarında OKUNMAZ — yalnız tip dolgusu.
      shift: p.shift,
    })),
    cocuklar: adaylar.map((c) => ({
      childId: c.childId,
      ad: '', // motor uygunluk/skor yollarında OKUNMAZ — yalnız tip dolgusu.
      soyad: '', // motor uygunluk/skor yollarında OKUNMAZ — yalnız tip dolgusu.
      dogumTarihi: c.birthDate,
      cinsiyet: c.gender,
      classId: null, // hepsi HAVUZA girer — geçen yılın sınıfı yeni yılda anlamsız.
      ozelEgitim: c.specialEducation,
      aileAnahtari: c.familyKey,
      // G88 Dalga C K5 — motor `guardianIds`i tercih eder, boş/verilmemişse
      // `aileAnahtari`ya (yukarıdaki alan) GERİ DÜŞER (`aileBirimleri`).
      guardianIds: c.guardianIds,
    })),
    kurallar: g.kurallar,
    referansTarihi: g.referansTarihi,
    seedHex: g.seedHex,
  });

  const terfiMap = new Map(dagitimSonucu.yerlesen.map((y) => [y.childId, y.classId]));

  const kararlar: DevirKarariSatiri[] = g.cocuklar.map((c) => {
    if (mezunSet.has(c.childId)) {
      return { childId: c.childId, karar: 'mezun', classKey: null };
    }
    const classKey = terfiMap.get(c.childId);
    if (classKey !== undefined) {
      return { childId: c.childId, karar: 'terfi', classKey };
    }
    // Aday ne mezun ne terfi ettiyse `dagitimOner.yerlesemeyen`dedir (sebep
    // kapasite/yaş grubu/kardeş fark etmez) — üçü de burada "sinifsiz" olur.
    return { childId: c.childId, karar: 'sinifsiz', classKey: null };
  });

  return { kararlar, ozet: devirOzetle(kararlar) };
}

/**
 * Bir çocuğun kararının ELLE değiştirilmesinin önündeki engeli döner (`null`
 * = engel yok). `karar !== 'terfi'` için HER ZAMAN `null` (sınıfsız/mezun/
 * ayrıldı kararları kapasite ya da yaş kısıtı TAŞIMAZ). `terfi` için sıra G66
 * `tasimaUygunMu` ile AYNI: önce kapasite, sonra yaş grubu.
 */
export function devirKarariUygunMu(
  cocuk: DevirCocugu,
  karar: DevirKarari,
  classKey: string | null,
  plan: PlanSinifi[],
  planDoluluk: Record<string, number>,
  referansTarihi: string,
): YerlesemeSebebi | null {
  if (karar !== 'terfi') return null;
  if (classKey === null) return 'kapasite'; // hedef sınıf seçilmemiş — "yer yok" anlamında kapasite sebebiyle engellenir.

  const planSatiri = plan.find((p) => p.key === classKey);
  if (planSatiri === undefined) return 'kapasite'; // hedef planda yok (silinmiş satır) — aynı gerekçe.

  if (planSatiri.capacity !== null && (planDoluluk[classKey] ?? 0) + 1 > planSatiri.capacity) {
    return 'kapasite';
  }

  const aralik = yasGrubuAyristir(planSatiri.ageGroup);
  if (aralik) {
    const yas = yasHesapla(cocuk.birthDate, referansTarihi);
    if (yas < aralik[0] || yas > aralik[1]) return 'yas_grubu';
  }

  return null;
}

/** `kararlar` dizisini dört sayaca indirger. */
export function devirOzetle(kararlar: DevirKarariSatiri[]): DevirOzeti {
  const ozet: DevirOzeti = { terfi: 0, sinifsiz: 0, mezun: 0, ayrildi: 0 };
  for (const k of kararlar) {
    ozet[k.karar] += 1;
  }
  return ozet;
}

async function sha256Hex(bytes: Uint8Array): Promise<string> {
  // `class-distribution.ts#sha256Hex` İLE
  // AYNI gövde (kopya gerekçesi: dosya başı yorumu — hiçbiri bu yardımcıyı
  // export ETMİYOR). `new Uint8Array(bytes)` SubtleCrypto'nun BufferSource
  // beklentisiyle TS'in genel-parametre uyuşmazlığını `as` GEREKMEDEN çözer.
  const digest = await crypto.subtle.digest('SHA-256', new Uint8Array(bytes));
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

// ── devirHash normalizasyonu ────────────────────────────────────────────
// `canonicalJson` `null` DEĞERİNİ KABUL ETMEZ (hata fırlatır — bkz.
// canonical-json.ts dosya başı yorumu); girdi/sonuç tiplerindeki HER
// nullable alan burada `null` → `undefined` çevrilir (nesne ALANI olarak
// `undefined` `canonicalJson`da SESSİZCE atlanır — `JSON.stringify` ile
// aynı davranış). Bu AÇIK normalizasyon olmadan `devirHash` çoğu gerçek
// girdide (age_group/capacity/location_id/shift/color/source_class_id/
// familyKey/classId/gender/classKey null olduğunda) Error fırlatırdı.

function hashIcinCocuk(c: DevirCocugu) {
  return {
    childId: c.childId,
    birthDate: c.birthDate,
    gender: c.gender ?? undefined,
    specialEducation: c.specialEducation,
    familyKey: c.familyKey ?? undefined,
    status: c.status,
    classId: c.classId ?? undefined,
  };
}

function hashIcinPlan(p: PlanSinifi) {
  return {
    key: p.key,
    name: p.name,
    capacity: p.capacity ?? undefined,
    ageGroup: p.ageGroup ?? undefined,
    locationId: p.locationId ?? undefined,
    shift: p.shift ?? undefined,
    color: p.color ?? undefined,
    sourceClassId: p.sourceClassId ?? undefined,
  };
}

function hashIcinKurallar(k: DagitimKurallar) {
  return {
    cinsiyet: k.cinsiyet,
    yas: k.yas,
    kardes: k.kardes,
    ozelEgitimTavan: k.ozelEgitimTavan ?? undefined,
  };
}

function hashIcinKarar(k: DevirKarariSatiri) {
  return {
    childId: k.childId,
    karar: k.karar,
    classKey: k.classKey ?? undefined,
  };
}

/**
 * `{ girdi: {cocuklar, plan, referansTarihi, kurallar}, sonuc: s }`i
 * `canonicalJson` ile kanonikleştirip UTF-8 baytlarının sha256 hex özetini
 * döner (G66 `sonucHash` ile AYNI yol — canonical JSON + sha256). TOHUM
 * (`g.seedHex`) HASH'E GİRMEZ — aynı kararlarla farklı tohumdan üretilmiş iki
 * `DevirSonucu` AYNI hash'i taşır (spec §2).
 */
export async function devirHash(g: DevirGirdisi, s: DevirSonucu): Promise<string> {
  const metin = canonicalJson({
    girdi: {
      cocuklar: g.cocuklar.map(hashIcinCocuk),
      plan: g.plan.map(hashIcinPlan),
      referansTarihi: g.referansTarihi,
      kurallar: hashIcinKurallar(g.kurallar),
    },
    sonuc: {
      kararlar: s.kararlar.map(hashIcinKarar),
      ozet: s.ozet,
    },
  });
  return sha256Hex(new TextEncoder().encode(metin));
}
