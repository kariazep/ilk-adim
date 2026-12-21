// packages/shared/src/class-distribution.ts — G66 Dalga B. Spec
// docs/superpowers/specs/2026-09-17-g66-sube-dagitimi-design.md §1 (K2-K4,
// F1-F5) ve §2 (algoritma adım 1-5 + skor formülü); plan
// docs/superpowers/plans/2026-09-17-g66-sube-dagitimi.md "Dalga B" Arayüz
// bloğu. Saf, TOHUMLU (deterministik) şube dağıtım öneri motoru —
// `packages/shared/src/lottery-engine.ts`e (kura motoru skor mantığı SALT
// OKUNUR emsal, buraya DOKUNULMADI) BENZER bir aile-birimi/skor yaklaşımı
// kullanır ama BAĞIMSIZ bir kural kümesi ve "genel paya uzaklık" skorlama
// formülüyle çalışır (K4). `Date.now`/`Math.random` HİÇ KULLANILMAZ — referans
// tarihi ve tohum (`seedHex`) her zaman DIŞARIDAN gelir; öneri üretimi
// (`dagitimOner`) yalnız girdisine bağlıdır, aynı girdi + aynı tohum HER
// ZAMAN bit-bit aynı sonucu üretir.
//
// Yaş grubu ayrıştırma TEK kaynak `./yas-grubu` (`yasGrubuAyristir`) —
// SQL↔TS parite bekçisinin (apps/web/tests/yas-grubu-sql-paritesi.test.ts)
// tek TS kaynağı olduğundan burada KENDİ regex'i TANIMLANMAZ.
// Tohumlu karıştırma `./lottery-shuffle` (`lotteryShuffle`, kura
// commit-reveal'ıyla BİT-BİT aynı algoritma — asenkron, WebCrypto tabanlı).
// Kanonik JSON `./canonical-json` (`canonicalJson`, RFC 8785 alt kümesi).
//
// `sha256Hex` bu dosyada KOPYA olarak tanımlıdır (`lottery-shuffle.ts#sha256` İLE AYNI
// WebCrypto çağrısı; Y3-3'te `lottery-commitment.ts` silindi, onun `sha256Hex`i de
// aynı gövdeydi); bağımsız kopyalar arasında davranış sapması riski yoktur çünkü
// hepsi aynı WebCrypto `crypto.subtle.digest('SHA-256', ...)` çağrısını
// aynı bayt→hex kodlamasıyla sarar.

import { yasGrubuAyristir } from './yas-grubu';
import { lotteryShuffle } from './lottery-shuffle';
import { canonicalJson } from './canonical-json';

export type Cinsiyet = 'female' | 'male' | 'unspecified' | null;

export interface DagitimCocuk {
  childId: string;
  ad: string;
  soyad: string;
  dogumTarihi: string;
  cinsiyet: Cinsiyet;
  classId: string | null;
  ozelEgitim: boolean;
  aileAnahtari: string | null;
  // G88 Dalga C K5 — zincir kardeş: çocuğun TÜM veli id'leri (sıralı).
  // İSTEĞE BAĞLI (opsiyonel) — `aileAnahtari` YERİNE DEĞİL, ONUNLA BİRLİKTE:
  // bu alanı üreten `apps/web/src/features/distribution/use-dagitim.ts` ve
  // onu tüketen `apps/web/src/routes/dev/showcase/dagitim-section.tsx` +
  // `apps/web/tests/features/distribution/oneri-adimi.test.tsx` bu görevin
  // KAPSAMI DIŞINDADIR (Dalga D) — alanı ZORUNLU yapmak o üç dosyada
  // `tsc --noEmit`i kırardı. `guardianIds` verilmemiş/boş çağıranlarda
  // `aileBirimleri`/`birimleriOlustur` `aileAnahtari`ya GERİ DÜŞER (geriye
  // uyum, davranış AYNEN korunur).
  guardianIds?: readonly string[];
}

export interface DagitimSinif {
  classId: string;
  ad: string;
  kapasite: number | null;
  yasGrubu: string | null;
  mevcut: number;
  academicYear: string;
  locationId: string;
  shift: 'sabah' | 'ogle' | null;
}

export interface DagitimKurallar {
  cinsiyet: boolean;
  yas: boolean;
  kardes: boolean;
  ozelEgitimTavan: number | null;
}

export type DagitimModu = 'sinifsizlar' | 'yeniden_dengele';

export type YerlesemeSebebi = 'kapasite' | 'yas_grubu' | 'kardes';

export interface DagitimGirdisi {
  mod: DagitimModu;
  siniflar: DagitimSinif[];
  cocuklar: DagitimCocuk[];
  kurallar: DagitimKurallar;
  referansTarihi: string;
  seedHex: string;
}

export interface SinifOzeti {
  sayi: number;
  kiz: number;
  erkek: number;
  ozelEgitim: number;
  kovalar: Record<string, number>;
}

export interface DagitimSonucu {
  yerlesen: { childId: string; classId: string }[];
  yerlesemeyen: { childId: string; sebep: YerlesemeSebebi }[];
  sinifOzet: Record<string, SinifOzeti>;
}

const ACADEMIC_YEAR_DESENI = /^[0-9]{4}-[0-9]{4}$/;

/** `'2026-2027'` → `'2026-09-01'` (spec F2 — eğitim yılı ilk yılının 1 Eylül'ü). */
export function referansTarihi(academicYear: string): string {
  if (!ACADEMIC_YEAR_DESENI.test(academicYear)) {
    throw new Error('gecersiz_girdi');
  }
  const ilkYil = academicYear.slice(0, 4);
  return `${ilkYil}-09-01`;
}

/**
 * `dogumTarihi`den `referans` gününe kadar dolan TAM yıl sayısı. İkisi de
 * `'YYYY-MM-DD'` metni, YEREL bileşenlerden (`split('-')` + `Number`)
 * okunur — `new Date(isoString)` ISO girdisini UTC yorumlar ve saat
 * dilimine göre bir gün kayabilir, bu yüzden BURADA KULLANILMAZ; `Date.now`
 * da (şimdiki zaman) hiç okunmaz. SQL `age(referans, birth_date)` ile AYNI
 * kural: doğum günü referans gününde YA DA ÖNCESİNDE ise o yaş dolmuş
 * sayılır (ay/gün karşılaştırması `age()`nin takvim aritmetiğiyle BİREBİR).
 */
export function yasHesapla(dogumTarihi: string, referans: string): number {
  const [dogumYil, dogumAy, dogumGun] = dogumTarihi.split('-').map(Number);
  const [refYil, refAy, refGun] = referans.split('-').map(Number);
  let yas = refYil - dogumYil;
  if (refAy < dogumAy || (refAy === dogumAy && refGun < dogumGun)) {
    yas -= 1;
  }
  return yas;
}

/** 12 aylık yaş kovası etiketi (spec F3): `` `${tamYıl} yaş` ``. */
export function yasKovasi(dogumTarihi: string, referans: string): string {
  return `${yasHesapla(dogumTarihi, referans)} yaş`;
}

/**
 * Bir çocuğun `hedef` sınıfına ELLE taşınmasının önündeki engeli döner
 * (`null` = engel yok). Sıra SABİT (spec K2 — ikisi de "sert"): önce
 * kapasite, sonra yaş grubu. `cocuk` zaten `hedef` sınıfındaysa (hareket
 * yok) hep `null`.
 */
export function tasimaUygunMu(
  cocuk: DagitimCocuk,
  hedef: DagitimSinif,
  hedefSayi: number,
  referans: string,
): YerlesemeSebebi | null {
  if (cocuk.classId === hedef.classId) return null;
  if (hedef.kapasite !== null && hedefSayi + 1 > hedef.kapasite) return 'kapasite';
  const aralik = yasGrubuAyristir(hedef.yasGrubu);
  if (aralik) {
    const yas = yasHesapla(cocuk.dogumTarihi, referans);
    if (yas < aralik[0] || yas > aralik[1]) return 'yas_grubu';
  }
  return null;
}

async function sha256Hex(bytes: Uint8Array): Promise<string> {
  // `new Uint8Array(bytes)` — lottery-shuffle.ts#sha256 İLE AYNI
  // kopyalayan overload seçimi (SubtleCrypto'nun
  // BufferSource beklentisiyle TS'in genel-parametre uyuşmazlığını `as`
  // GEREKMEDEN çözer).
  const digest = await crypto.subtle.digest('SHA-256', new Uint8Array(bytes));
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * `{ yerlesen, yerlesemeyen }`i `canonicalJson` ile kanonikleştirip UTF-8
 * baytlarının sha256 hex özetini döner (`result_hash` — spec §3). Alan
 * adları camelCase AYNEN (`canonicalJson` `null` kabul ETMEZ, bu yüzden
 * tüm alanlar zaten string/number'dır).
 */
export async function sonucHash(sonuc: Pick<DagitimSonucu, 'yerlesen' | 'yerlesemeyen'>): Promise<string> {
  const metin = canonicalJson({ yerlesen: sonuc.yerlesen, yerlesemeyen: sonuc.yerlesemeyen });
  return sha256Hex(new TextEncoder().encode(metin));
}

/**
 * 32 bayt kriptografik rastgele tohum → 64 hex (küçük harf). `Math.random`
 * KULLANILMAZ. Yalnız İSTEMCİDE ("Yeniden üret" düğmesi) çağrılır — testler
 * sabit `seedHex` literalleriyle çalışır, bu fonksiyonu ÇAĞIRMAZ.
 */
export function seedUret(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

// ── dagitimOner iç yardımcıları (dosya-içi, export DEĞİL) ──────────────────

interface SinifDurumu {
  sayi: number;
  kiz: number;
  erkek: number;
  ozelEgitim: number;
  kovalar: Record<string, number>;
}

function bosDurum(): SinifDurumu {
  return { sayi: 0, kiz: 0, erkek: 0, ozelEgitim: 0, kovalar: {} };
}

function durumaEkle(durum: SinifDurumu, cocuk: DagitimCocuk, referans: string): void {
  durum.sayi += 1;
  if (cocuk.cinsiyet === 'female') durum.kiz += 1;
  else if (cocuk.cinsiyet === 'male') durum.erkek += 1;
  if (cocuk.ozelEgitim) durum.ozelEgitim += 1;
  const kova = yasKovasi(cocuk.dogumTarihi, referans);
  durum.kovalar[kova] = (durum.kovalar[kova] ?? 0) + 1;
}

interface Birim {
  members: DagitimCocuk[];
  anahtar: string;
}

/**
 * G88 Dalga C K5 — zincir kardeş: `cocuklar`ı ortak veli id'lerine göre
 * BİRLEŞTİRİR (union-find, saf — `Math.random`/`Date.now` KULLANILMAZ).
 * Her çocuğun anahtar kümesi `guardianIds` (varsa) ya da GERİYE UYUM için
 * `aileAnahtari` (tek elemanlı, `guardianIds` boş/verilmemişse) — A-B ortak
 * bir veliyi, B-C BAŞKA bir ortak veliyi paylaşıyorsa (B köprü) A/B/C ZİNCİR
 * halinde TEK birimde birleşir (transitif kapanış). Dönüş YALNIZ ≥ 2 çocuklu
 * birimler; hem birimlerin kendisi hem içlerindeki çocuklar GİRİŞ SIRASIYLA
 * (ilk üyenin `cocuklar` içindeki konumuna göre).
 */
export function aileBirimleri(cocuklar: readonly DagitimCocuk[]): string[][] {
  const n = cocuklar.length;
  const parent = Array.from({ length: n }, (_, i) => i);
  function bul(x: number): number {
    while (parent[x] !== x) {
      parent[x] = parent[parent[x]];
      x = parent[x];
    }
    return x;
  }
  function birlestir(a: number, b: number): void {
    const ra = bul(a);
    const rb = bul(b);
    if (ra !== rb) parent[rb] = ra;
  }

  const anahtarIlkIndex = new Map<string, number>();
  for (let i = 0; i < n; i += 1) {
    const c = cocuklar[i];
    const anahtarlar =
      c.guardianIds && c.guardianIds.length > 0 ? c.guardianIds : c.aileAnahtari !== null ? [c.aileAnahtari] : [];
    for (const anahtar of anahtarlar) {
      const mevcut = anahtarIlkIndex.get(anahtar);
      if (mevcut === undefined) {
        anahtarIlkIndex.set(anahtar, i);
      } else {
        birlestir(mevcut, i);
      }
    }
  }

  const gruplar = new Map<number, number[]>();
  for (let i = 0; i < n; i += 1) {
    const kok = bul(i);
    const liste = gruplar.get(kok);
    if (liste) liste.push(i);
    else gruplar.set(kok, [i]);
  }

  const sonuc: string[][] = [];
  for (const indeksler of gruplar.values()) {
    if (indeksler.length >= 2) {
      sonuc.push(indeksler.map((i) => cocuklar[i].childId));
    }
  }
  return sonuc;
}

/** Kardeş kuralı açıksa `aileBirimleri` ile bulunan ≥ 2 çocuklu birimler
 * (zincir kardeş dahil) tek birim olur; kalanı (kural kapalıyken HERKES)
 * tekil birim olur. */
function birimleriOlustur(havuz: readonly DagitimCocuk[], kardesAcik: boolean): { aileler: Birim[]; tekler: Birim[] } {
  if (!kardesAcik) {
    return { aileler: [], tekler: havuz.map((c) => ({ members: [c], anahtar: c.childId })) };
  }
  const cocukHaritasi = new Map(havuz.map((c) => [c.childId, c]));
  const birimler = aileBirimleri(havuz);
  const aileUyeIdleri = new Set<string>();
  const aileler: Birim[] = birimler.map((childIdler) => {
    for (const id of childIdler) aileUyeIdleri.add(id);
    return {
      // `anahtar` = birimin İLK childId'si — tohumlu karıştırma anahtarı
      // olarak DETERMİNİSTİK (girdi sırası + tohum SABİTKEN her zaman aynı).
      members: childIdler.map((id) => cocukHaritasi.get(id) as DagitimCocuk),
      anahtar: childIdler[0],
    };
  });
  const tekler: Birim[] = havuz
    .filter((c) => !aileUyeIdleri.has(c.childId))
    .map((c) => ({ members: [c], anahtar: c.childId }));
  return { aileler, tekler };
}

/** `anahtarlar`ı `lotteryShuffle`la tohumlu sıralar, sıradaki INDEX'i döner
 * (tie-break/karıştırma amaçlı — küçük index önce gelir). */
async function tohumluIndex(anahtarlar: readonly string[], seedHex: string): Promise<Map<string, number>> {
  const sirali = await lotteryShuffle(anahtarlar, seedHex);
  return new Map(sirali.map((k, i) => [k, i]));
}

/** Bir birim (aile ya da tekil) için UYGUN sınıfları döner (spec §2 adım 3):
 * `kapasite null || mevcut + boyut <= kapasite` VE (yaş aralığı yok ||
 * birimin HER üyesi aralıkta). */
function uygunSiniflariBul(
  members: readonly DagitimCocuk[],
  siniflar: readonly DagitimSinif[],
  durumlar: Record<string, SinifDurumu>,
  referans: string,
): DagitimSinif[] {
  const boyut = members.length;
  return siniflar.filter((sinif) => {
    const durum = durumlar[sinif.classId];
    if (sinif.kapasite !== null && durum.sayi + boyut > sinif.kapasite) return false;
    const aralik = yasGrubuAyristir(sinif.yasGrubu);
    if (aralik) {
      for (const uye of members) {
        const yas = yasHesapla(uye.dogumTarihi, referans);
        if (yas < aralik[0] || yas > aralik[1]) return false;
      }
    }
    return true;
  });
}

/** Skor (küçük iyi) — spec §2 adım 4, plan Dalga B formülü AYNEN. */
function skorHesapla(
  sinif: DagitimSinif,
  members: readonly DagitimCocuk[],
  durum: SinifDurumu,
  kurallar: DagitimKurallar,
  genelKizPayi: number,
  genelKovaPaylari: Readonly<Record<string, number>>,
  referans: string,
): number {
  const boyut = members.length;
  const toplamSonra = durum.sayi + boyut;
  let kizSonra = durum.kiz;
  let seSonra = durum.ozelEgitim;
  const kovaSonra: Record<string, number> = { ...durum.kovalar };
  for (const uye of members) {
    if (uye.cinsiyet === 'female') kizSonra += 1;
    if (uye.ozelEgitim) seSonra += 1;
    const kova = yasKovasi(uye.dogumTarihi, referans);
    kovaSonra[kova] = (kovaSonra[kova] ?? 0) + 1;
  }

  let skor = 0;

  if (kurallar.ozelEgitimTavan !== null) {
    skor += 5000 * Math.max(0, seSonra - kurallar.ozelEgitimTavan);
  }

  if (kurallar.cinsiyet) {
    const kizPayiSonra = toplamSonra > 0 ? kizSonra / toplamSonra : 0;
    skor += 1000 * Math.abs(kizPayiSonra - genelKizPayi);
  }

  if (kurallar.yas) {
    const kovaAnahtarlari = new Set([...Object.keys(kovaSonra), ...Object.keys(genelKovaPaylari)]);
    let kovaFarkToplami = 0;
    for (const kova of kovaAnahtarlari) {
      const payiSonra = toplamSonra > 0 ? (kovaSonra[kova] ?? 0) / toplamSonra : 0;
      const genelPay = genelKovaPaylari[kova] ?? 0;
      kovaFarkToplami += Math.abs(payiSonra - genelPay);
    }
    skor += 500 * kovaFarkToplami;
  }

  if (sinif.kapasite !== null) {
    skor += 100 * (toplamSonra / sinif.kapasite);
  }

  return skor;
}

/** `uygunlar` içinden en düşük skorlu sınıfı seçer; eşit skorda `sinifSirasi`
 * (tohumlu, bir kez üretilmiş sınıf sırası) içinde daha ERKEN gelen kazanır. */
function enIyiSinifiSec(
  uygunlar: readonly DagitimSinif[],
  members: readonly DagitimCocuk[],
  durumlar: Record<string, SinifDurumu>,
  kurallar: DagitimKurallar,
  genelKizPayi: number,
  genelKovaPaylari: Readonly<Record<string, number>>,
  referans: string,
  sinifSirasi: ReadonlyMap<string, number>,
): DagitimSinif {
  let en: DagitimSinif = uygunlar[0];
  let enSkor = skorHesapla(en, members, durumlar[en.classId], kurallar, genelKizPayi, genelKovaPaylari, referans);
  for (let i = 1; i < uygunlar.length; i += 1) {
    const aday = uygunlar[i];
    const adaySkor = skorHesapla(aday, members, durumlar[aday.classId], kurallar, genelKizPayi, genelKovaPaylari, referans);
    const adayIndex = sinifSirasi.get(aday.classId) ?? 0;
    const enIndex = sinifSirasi.get(en.classId) ?? 0;
    if (adaySkor < enSkor || (adaySkor === enSkor && adayIndex < enIndex)) {
      en = aday;
      enSkor = adaySkor;
    }
  }
  return en;
}

/** Bir sınıfta (kapasite null ya da mevcut+1 sınırı içinde) yer olup
 * olmadığı — yerleşemeyen sebebini `kapasite`/`yas_grubu` arasında ayırt
 * etmek için kullanılır (spec §2 adım 5, task adım 8.5). */
function herhangiBirSinifdaYerVarMi(siniflar: readonly DagitimSinif[], durumlar: Record<string, SinifDurumu>): boolean {
  return siniflar.some((sinif) => sinif.kapasite === null || durumlar[sinif.classId].sayi + 1 <= sinif.kapasite);
}

/**
 * Girdiye göre dengeli sınıf yerleşim önerisi üretir (spec §2, adım 1-5).
 * Saf ve deterministik: aynı `g` (aynı `seedHex` dahil) HER ZAMAN bit-bit
 * aynı `DagitimSonucu`yu döner. `lotteryShuffle` asenkron olduğundan bu
 * fonksiyon da asenkron.
 */
export async function dagitimOner(g: DagitimGirdisi): Promise<DagitimSonucu> {
  const siniflar = g.siniflar;
  const classIdSet = new Set(siniflar.map((s) => s.classId));
  const referans = g.referansTarihi;

  // (1) mod'a göre havuz + sabit dolular.
  let havuz: DagitimCocuk[];
  let sabitCocuklar: DagitimCocuk[];
  if (g.mod === 'yeniden_dengele') {
    havuz = g.cocuklar.filter((c) => c.classId !== null && classIdSet.has(c.classId));
    sabitCocuklar = [];
  } else {
    havuz = g.cocuklar.filter((c) => c.classId === null);
    sabitCocuklar = g.cocuklar.filter((c) => c.classId !== null && classIdSet.has(c.classId));
  }

  const durumlar: Record<string, SinifDurumu> = {};
  for (const sinif of siniflar) {
    durumlar[sinif.classId] = bosDurum();
  }
  for (const cocuk of sabitCocuklar) {
    durumaEkle(durumlar[cocuk.classId as string], cocuk, referans);
  }

  // Genel paylar — havuz + sabit dolular üzerinden BİR KEZ (yerleştirme
  // ilerledikçe DEĞİŞMEZ).
  const ilgiliCocuklar = [...havuz, ...sabitCocuklar];
  const toplamIlgili = ilgiliCocuklar.length;
  let genelKizSayisi = 0;
  const genelKovaSayisi: Record<string, number> = {};
  for (const cocuk of ilgiliCocuklar) {
    if (cocuk.cinsiyet === 'female') genelKizSayisi += 1;
    const kova = yasKovasi(cocuk.dogumTarihi, referans);
    genelKovaSayisi[kova] = (genelKovaSayisi[kova] ?? 0) + 1;
  }
  const genelKizPayi = toplamIlgili > 0 ? genelKizSayisi / toplamIlgili : 0;
  const genelKovaPaylari: Record<string, number> = {};
  for (const kova of Object.keys(genelKovaSayisi)) {
    genelKovaPaylari[kova] = genelKovaSayisi[kova] / toplamIlgili;
  }

  // (2) birimler: aile (kardeş) + tekil, tohumlu sıra.
  const { aileler, tekler } = birimleriOlustur(havuz, g.kurallar.kardes);
  const aileIndex = await tohumluIndex(aileler.map((b) => b.anahtar), g.seedHex);
  const ailelerSirali = [...aileler].sort((a, b) => {
    if (b.members.length !== a.members.length) return b.members.length - a.members.length;
    return (aileIndex.get(a.anahtar) ?? 0) - (aileIndex.get(b.anahtar) ?? 0);
  });
  const tekIndex = await tohumluIndex(tekler.map((b) => b.anahtar), g.seedHex);
  const teklerSirali = [...tekler].sort((a, b) => (tekIndex.get(a.anahtar) ?? 0) - (tekIndex.get(b.anahtar) ?? 0));
  const kuyruk: Birim[] = [...ailelerSirali, ...teklerSirali];

  // Eşitlikte kullanılacak, bir kez üretilen tohumlu sınıf sırası.
  const sinifSirasi = await tohumluIndex(siniflar.map((s) => s.classId), g.seedHex);

  const yerlesen: { childId: string; classId: string }[] = [];
  const yerlesemeyen: { childId: string; sebep: YerlesemeSebebi }[] = [];

  for (const birim of kuyruk) {
    const uygunlar = uygunSiniflariBul(birim.members, siniflar, durumlar, referans);
    if (uygunlar.length > 0) {
      const secilen = enIyiSinifiSec(uygunlar, birim.members, durumlar, g.kurallar, genelKizPayi, genelKovaPaylari, referans, sinifSirasi);
      for (const uye of birim.members) {
        durumaEkle(durumlar[secilen.classId], uye, referans);
        yerlesen.push({ childId: uye.childId, classId: secilen.classId });
      }
      continue;
    }

    if (birim.members.length === 1) {
      const cocuk = birim.members[0];
      const sebep: YerlesemeSebebi = herhangiBirSinifdaYerVarMi(siniflar, durumlar) ? 'yas_grubu' : 'kapasite';
      yerlesemeyen.push({ childId: cocuk.childId, sebep });
      continue;
    }

    // Birim BİRLİKTE sığmıyor (spec §2 adım 3 "kardes") — tekil olarak
    // (mevcut duruma göre, önceden) yeniden denenir. Üyelerden HERHANGİ
    // biri tekil olarak da hiçbir sınıfa sığmıyorsa birimin TÜM üyeleri
    // `kardes` sebebiyle yerleşemeyen sayılır (kısmi yerleştirme yapılmaz).
    const hepsiTekilSigar = birim.members.every((uye) => uygunSiniflariBul([uye], siniflar, durumlar, referans).length > 0);
    if (!hepsiTekilSigar) {
      for (const uye of birim.members) {
        yerlesemeyen.push({ childId: uye.childId, sebep: 'kardes' });
      }
      continue;
    }

    for (const uye of birim.members) {
      const uygunTekil = uygunSiniflariBul([uye], siniflar, durumlar, referans);
      if (uygunTekil.length === 0) {
        // Savunma: önceki üyenin yerleşmesi bu üyenin tek uygun sınıfını
        // doldurmuş olabilir (nadiren) — yukarıdaki ön-kontrol yerleştirme
        // ÖNCESİ duruma göreydi.
        const sebep: YerlesemeSebebi = herhangiBirSinifdaYerVarMi(siniflar, durumlar) ? 'yas_grubu' : 'kapasite';
        yerlesemeyen.push({ childId: uye.childId, sebep });
        continue;
      }
      const secilen = enIyiSinifiSec(uygunTekil, [uye], durumlar, g.kurallar, genelKizPayi, genelKovaPaylari, referans, sinifSirasi);
      durumaEkle(durumlar[secilen.classId], uye, referans);
      yerlesen.push({ childId: uye.childId, classId: secilen.classId });
    }
  }

  const sinifOzet: Record<string, SinifOzeti> = {};
  for (const sinif of siniflar) {
    const durum = durumlar[sinif.classId];
    sinifOzet[sinif.classId] = {
      sayi: durum.sayi,
      kiz: durum.kiz,
      erkek: durum.erkek,
      ozelEgitim: durum.ozelEgitim,
      kovalar: { ...durum.kovalar },
    };
  }

  return { yerlesen, yerlesemeyen, sinifOzet };
}

/**
 * G88 Dalga C K6/K7 — iki taslağın `yerlesen` dizisini karşılaştırır
 * (öğretmen portalı "Şube Taslakları" karşılaştırma diyaloğu). `Pick<
 * DagitimSonucu, 'yerlesen'>` BİLİNÇLİ — kaydedilmiş bir taslağın `result`
 * jsonb'sinde `sinifOzet` YOKTUR (yalnız `{yerlesen, yerlesemeyen}` saklanır,
 * bkz. `save_distribution` — tam `DagitimSonucu` da geçilebilir, fazlası
 * yok sayılır). `ayni` = ikisinde de bulunup AYNI sınıfa yerleşen çocuk
 * sayısı; `tasinan` = ikisinde de bulunup FARKLI sınıfa düşenler (a'nın
 * `yerlesen` sırasıyla); `yalnizA`/`yalnizB` = yalnız o taslakta yerleşmiş
 * `childId`ler (a/b `yerlesen` sırasıyla).
 */
export function taslaklariKarsilastir(
  a: Pick<DagitimSonucu, 'yerlesen'>,
  b: Pick<DagitimSonucu, 'yerlesen'>,
): { ayni: number; tasinan: { childId: string; aSinif: string; bSinif: string }[]; yalnizA: string[]; yalnizB: string[] } {
  const bSinifByChild = new Map(b.yerlesen.map((y) => [y.childId, y.classId]));
  const aChildIdSet = new Set(a.yerlesen.map((y) => y.childId));

  let ayni = 0;
  const tasinan: { childId: string; aSinif: string; bSinif: string }[] = [];
  const yalnizA: string[] = [];
  for (const y of a.yerlesen) {
    const bSinif = bSinifByChild.get(y.childId);
    if (bSinif === undefined) {
      yalnizA.push(y.childId);
    } else if (bSinif === y.classId) {
      ayni += 1;
    } else {
      tasinan.push({ childId: y.childId, aSinif: y.classId, bSinif });
    }
  }

  const yalnizB = b.yerlesen.filter((y) => !aChildIdSet.has(y.childId)).map((y) => y.childId);

  return { ayni, tasinan, yalnizA, yalnizB };
}
