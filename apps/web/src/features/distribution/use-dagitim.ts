import { useCallback, useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  dagitimOner,
  tasimaUygunMu,
  referansTarihi,
  yasHesapla,
  yasKovasi,
  sonucHash,
  seedUret,
} from '@shared/class-distribution';
import { defaultAcademicYear } from '@shared/onboarding';
// `./tipler` Opus'un ÖNCEDEN yazdığı (görev kartı arayüzler madde 1) dosya —
// yalnız TİP alınır (`import type`), bu dosya A'nın diskte olup olmadığından
// BAĞIMSIZ derlenir/test koşar (görev kartı arayüzler notu AYNEN).
import type {
  DagitimSecimi,
  SatirGorunumu,
  SinifGorunumu,
  DagitimDurumu,
  YerlesemediSatiri,
  TasimaHedefi,
  DagitimCocuk,
  DagitimSinif,
  DagitimKurallar,
  YerlesemeSebebi,
} from './tipler';
import {
  distributionKeys,
  fetchDistributionRoster,
  saveDistribution,
  applyDistribution,
  fetchDistributionDrafts,
  type DistributionChild,
  type DistributionClass,
  type DistributionRoster,
  type DistributionDraft,
} from './api';
import { DISTRIBUTION_METIN, mapDistributionError } from './messages';
import { childrenKeys } from '../children/api';
import type { AdimTanimi } from '../../components/ui/adim-patikasi';
import { toast } from '../../components/ui/toast';
// G67-B Görev 2 — dağıtım varsayılan eğitim yılı artık org'un cari eğitim
// yılı (bkz. aşağıdaki `cariYil` efekti + `yillar` türetimi).
import { useCariYil } from '../academic-year/use-cari-yil';

// features/distribution/use-dagitim.ts — G66 Dalga C (Sonnet-B; plan "Dalga
// C", spec §4). Şube dağıtımı sihirbazının (/branches) DURUM MAKİNESİ: kapsam
// seçimi → roster okuma → öneri üretimi (`dagitimOner`, saf/tohumlu) → elle
// düzeltme (`tasimaUygunMu` ile satırda `Select`) → taslak kaydet → uygula
// (RPC `apply_distribution`). Ekran bileşenleri (`dagitim-sihirbazi.tsx` +
// Sonnet-A'nın adım bileşenleri) bu hook'u tüketir, KENDİ sorgusunu KURMAZ
// (teknik-mimari.md §10.2 "bileşen içine sorgu yazılmaz" ilkesi,
// `use-ice-aktar.ts` İLE AYNI kalıp).
//
// G66 Dalga D (Sonnet-B) — `taslakAc`: taslağın `criteria` alanı doluysa
// kapsam (`secim.mod`/`classIds`/`locationId`) ve `kurallar` taslaktan TAM
// geri yüklenir; `criteria` yoksa (eski/yabancı satır) yalnız eğitim yılı
// (`academicYear`) yüklenir ve mevcut kapsam/kurallar korunur.
//
// G66 Dalga D-1 (Sonnet-B; görsel tur T-1/T-2/T-4/T-5) — dört düzeltme:
// T-1 `taslagiKaydet` başarıda toast; T-2 yeni `kapsamaDon` (adım 2 → 1,
// kirli sıfırlanır); T-4 `taslakAc` criteria doluyken roster hazır olunca
// KAYITLI tohumla otomatik öneri üretip adım 2'ye geçer (`otomatikOneriBekleniyor`
// bayrağı + aşağıdaki `useEffect` — use-ice-aktar.ts'teki "sunucu sonucu
// hazır olunca birleştir" efekti İLE AYNI kalıp: tek dış veri kaynağı hazır
// olunca BİR KEZ tetiklenen efekt); T-5 uygulanmış (status='applied') taslak
// KOPYA olarak açılır (taslakId null, başlık ' (kopya)' ekli, seed korunur).

/** Bugünün tarihinden varsayılan eğitim yılını türetir — Ağustos kuralı TEK
 * kaynak: `@shared/onboarding.defaultAcademicYear` (G80 K6, envanter Rev. 2
 * §A6). Yalnız bu hook'un varsayılan seçim değerini türetmek için kullanılır
 * — saf `@shared/class-distribution` modülü `Date.now`'a ASLA dokunmaz
 * (dosya başlığı), burası öneri ALGORİTMASI değil ekran VARSAYILANI. */
function varsayilanAkademikYil(): string {
  return defaultAcademicYear(new Date());
}

function baslangicDurumu(): DagitimDurumu {
  return {
    adim: 1,
    secim: { academicYear: varsayilanAkademikYil(), locationId: null, mod: 'sinifsizlar', classIds: [] },
    kurallar: { cinsiyet: true, yas: true, kardes: true, ozelEgitimTavan: null },
    seedHex: null,
    oneri: null,
    atamalar: {},
    taslakId: null,
    taslakBaslik: '',
    kirli: false,
    sonuc: null,
    // G78 K3 — henüz açılmış bir taslak yok, karşılaştırılacak hash yok.
    acilanHash: null,
    kayitliSonuctanFarkli: false,
  };
}

// `api.ts`'in İngilizce alan adlı satırlarını `@shared/class-distribution`
// tiplerine çevirir (görev kartı arayüzler madde 3 eşlemesi AYNEN).
function cocukDonustur(c: DistributionChild): DagitimCocuk {
  return {
    childId: c.childId,
    ad: c.firstName,
    soyad: c.lastName,
    dogumTarihi: c.birthDate,
    cinsiyet: c.gender,
    classId: c.classId,
    ozelEgitim: c.specialEducation,
    aileAnahtari: c.familyKey,
  };
}

function sinifDonustur(s: DistributionClass): DagitimSinif {
  return {
    classId: s.classId,
    ad: s.name,
    kapasite: s.capacity,
    yasGrubu: s.ageGroup,
    mevcut: s.mevcut,
    academicYear: s.academicYear,
    locationId: s.locationId,
    shift: s.shift,
  };
}

function ozetHesaplaSinif(satirlar: SatirGorunumu[]): SinifGorunumu['ozet'] {
  const ozet: SinifGorunumu['ozet'] = { sayi: satirlar.length, kiz: 0, erkek: 0, ozelEgitim: 0, kovalar: {} };
  for (const satir of satirlar) {
    if (satir.cocuk.cinsiyet === 'female') ozet.kiz += 1;
    else if (satir.cocuk.cinsiyet === 'male') ozet.erkek += 1;
    if (satir.cocuk.ozelEgitim) ozet.ozelEgitim += 1;
    ozet.kovalar[satir.kova] = (ozet.kovalar[satir.kova] ?? 0) + 1;
  }
  return ozet;
}

export interface UseDagitim {
  durum: DagitimDurumu;
  roster: { veri: DistributionRoster | undefined; isPending: boolean; isError: boolean; refetch: () => void };
  taslaklar: { veri: DistributionDraft[]; isPending: boolean };
  yillar: string[];
  adimlar: AdimTanimi[];
  sinifGorunumleri: SinifGorunumu[];
  yerlesemeyenler: YerlesemediSatiri[];
  hedefler: TasimaHedefi[];
  secilebilirSiniflar: DagitimSinif[];
  referans: string;
  yerlesenSayisi: number;
  degisenSayisi: number;
  uretiliyor: boolean;
  kaydediliyor: boolean;
  uygulaniyor: boolean;
  secimiGuncelle: (yama: Partial<DagitimSecimi>) => void;
  kurallariGuncelle: (yama: Partial<DagitimKurallar>) => void;
  baslikGuncelle: (baslik: string) => void;
  oneriUret: () => Promise<void>;
  yenidenUret: () => Promise<void>;
  tasi: (childId: string, classId: string | null) => void;
  taslagiKaydet: () => Promise<void>;
  taslakAc: (taslak: DistributionDraft) => void;
  uygula: () => Promise<void>;
  sifirla: () => void;
  // G66 Dalga D-1 (T-2) — adım 2'den adım 1'e (kapsam) döner; oneri/atamalar/
  // sonuc sıfırlanır, kirli false olur; secim/kurallar/seedHex/taslakId/
  // taslakBaslik KORUNUR.
  kapsamaDon: () => void;
}

export function useDagitim(organizationId: string): UseDagitim {
  const queryClient = useQueryClient();
  const [durum, setDurum] = useState<DagitimDurumu>(baslangicDurumu);
  const [uretiliyor, setUretiliyor] = useState(false);
  const [kaydediliyor, setKaydediliyor] = useState(false);
  const [uygulaniyor, setUygulaniyor] = useState(false);
  // G66 Dalga D-1 (T-4) — `taslakAc` criteria dolu bir taslak açtığında true
  // olur; DagitimDurumu DIŞINDA tutulur (durum makinesinin AYNI render'ında
  // henüz hazır olmayan roster'ı BEKLEMESİ gerektiği için — aşağıdaki efekt).
  const [otomatikOneriBekleniyor, setOtomatikOneriBekleniyor] = useState(false);

  // G67-B Görev 2 — org'un cari eğitim yılı (bkz. use-cari-yil.ts). Ayar
  // satırı hazır olur olmaz (`kaynak === 'ayar'`) VE kullanıcı henüz kendi
  // seçimini DEĞİŞTİRMEDİYSE (`cariYilUygulandiRef`) `secim.academicYear`
  // BİR KEZ bu değere senkronlanır (aşağıdaki efekt) — kullanıcı seçim
  // yaptıktan SONRA ayar değeri onu EZMEZ.
  // DÜZELTME TURU 1 (Opus denetimi, yüksek bulgu) — ref ÖNCEDEN yalnız efekt
  // koştuğunda true oluyordu, kullanıcı eylemiyle HİÇ ilişkilendirilmiyordu
  // (yorum kanıtsız beyandı). Artık her KULLANICI KAYNAKLI eylemde de
  // (`secimiGuncelle` gövdesi + `taslakAc`, aşağıda) ref true'ya çekiliyor —
  // sorgu geç/hatalı çözülüp `kaynak` sonradan 'ayar'a dönse bile kullanıcının
  // o ana kadar yaptığı seçim/üretim/taslak-açma EZİLMEZ.
  const cariYil = useCariYil(organizationId);
  const cariYilUygulandiRef = useRef(false);

  const rosterQuery = useQuery({
    queryKey: distributionKeys.roster(organizationId, durum.secim.academicYear, durum.secim.locationId ?? undefined),
    queryFn: () =>
      fetchDistributionRoster(organizationId, durum.secim.academicYear, durum.secim.locationId ?? undefined),
  });

  const draftsQuery = useQuery({
    queryKey: distributionKeys.drafts(organizationId),
    queryFn: () => fetchDistributionDrafts(organizationId),
  });

  // ── Türetimler (görev kartı adım 2) ───────────────────────────────────
  const referans = referansTarihi(durum.secim.academicYear);

  const cocuklarHam: DagitimCocuk[] = (rosterQuery.data?.cocuklar ?? []).map(cocukDonustur);
  const siniflarHam: DagitimSinif[] = (rosterQuery.data?.siniflar ?? []).map(sinifDonustur);
  const siniflarMap = new Map(siniflarHam.map((s) => [s.classId, s] as const));

  // Bir çocuğun GÜNCEL sınıfı: elle/öneriyle düzeltilmişse `atamalar`daki
  // değer, değilse roster'daki ham (orijinal) değer.
  function guncelSinifId(childId: string, hamClassId: string | null): string | null {
    return childId in durum.atamalar ? durum.atamalar[childId] : hamClassId;
  }

  // `dagitimOner`in havuz tanımıyla BİREBİR (packages/shared/src/
  // class-distribution.ts dagitimOner adım 1) — HAM (orijinal) sınıfa göre,
  // güncel atamaya göre DEĞİL: bir çocuğun havuzda olup olmadığı, elle
  // düzeltmelerden ETKİLENMEZ.
  const secilenSet = new Set(durum.secim.classIds);
  function havuzdaMi(ham: DagitimCocuk): boolean {
    if (durum.secim.mod === 'yeniden_dengele') {
      return ham.classId !== null && secilenSet.has(ham.classId);
    }
    return ham.classId === null;
  }

  // Kardeş rozeti — TÜM roster nüfusu üzerinden (mod/havuzdan bağımsız):
  // aynı `aileAnahtari`na sahip ≥ 2 çocuk varsa ikisi de "kardeşli" sayılır.
  const aileHaritasi = new Map<string, number>();
  for (const c of cocuklarHam) {
    if (c.aileAnahtari !== null) aileHaritasi.set(c.aileAnahtari, (aileHaritasi.get(c.aileAnahtari) ?? 0) + 1);
  }
  function kardesVarMi(c: DagitimCocuk): boolean {
    return c.aileAnahtari !== null && (aileHaritasi.get(c.aileAnahtari) ?? 0) >= 2;
  }

  const sinifGorunumleri: SinifGorunumu[] = durum.secim.classIds
    .map((classId) => siniflarMap.get(classId))
    .filter((s): s is DagitimSinif => s !== undefined)
    .map((sinif) => {
      const satirlar: SatirGorunumu[] = cocuklarHam
        .filter((ham) => guncelSinifId(ham.childId, ham.classId) === sinif.classId)
        .map((ham) => {
          const cocukGuncel: DagitimCocuk = { ...ham, classId: sinif.classId };
          return {
            cocuk: cocukGuncel,
            classId: sinif.classId,
            yas: yasHesapla(ham.dogumTarihi, referans),
            kova: yasKovasi(ham.dogumTarihi, referans),
            kardes: kardesVarMi(ham),
            sabit: durum.secim.mod === 'sinifsizlar' && ham.classId !== null,
          };
        });
      return { sinif, satirlar, ozet: ozetHesaplaSinif(satirlar) };
    });

  const sinifSayilari = new Map(sinifGorunumleri.map((g) => [g.sinif.classId, g.ozet.sayi] as const));

  const yerlesemeSebepMap = new Map<string, YerlesemeSebebi>(
    (durum.oneri?.yerlesemeyen ?? []).map((y) => [y.childId, y.sebep] as const),
  );
  const yerlesemeyenler: YerlesemediSatiri[] = cocuklarHam
    .filter((ham) => havuzdaMi(ham) && guncelSinifId(ham.childId, ham.classId) === null)
    .map((ham) => ({
      cocuk: { ...ham, classId: null },
      sebep: yerlesemeSebepMap.get(ham.childId) ?? 'kapasite',
      yas: yasHesapla(ham.dogumTarihi, referans),
    }));

  const hedefler: TasimaHedefi[] = sinifGorunumleri.map((g) => ({ sinif: g.sinif, sayi: g.ozet.sayi }));

  const yerlesenSayisi = cocuklarHam.filter((ham) => {
    const guncel = guncelSinifId(ham.childId, ham.classId);
    return guncel !== null && ham.classId === null;
  }).length;

  const degisenSayisi = cocuklarHam.filter((ham) => {
    const guncel = guncelSinifId(ham.childId, ham.classId);
    return guncel !== null && ham.classId !== null && guncel !== ham.classId;
  }).length;

  // G67-B Görev 2 — `varsayilanAkademikYil()` yerine org'un cari eğitim yılı
  // (`cariYil.yil`; ayar satırı yoksa/hata/beklemedeyse zaten aynı türetim
  // mantığına düşer, bkz. use-cari-yil.ts).
  const yillar = Array.from(
    new Set([cariYil.yil, ...siniflarHam.map((s) => s.academicYear)]),
  ).sort((a, b) => (a < b ? 1 : a > b ? -1 : 0));

  const adimlar: AdimTanimi[] = [
    { id: 'kapsam', etiket: DISTRIBUTION_METIN.adimlar.kapsam, durum: durum.adim === 1 ? 'sirada' : 'tamam' },
    {
      id: 'oneri',
      etiket: DISTRIBUTION_METIN.adimlar.oneri,
      durum: durum.adim === 2 ? 'sirada' : durum.adim === 3 ? 'tamam' : 'bekliyor',
    },
    { id: 'sonuc', etiket: DISTRIBUTION_METIN.adimlar.sonuc, durum: durum.adim === 3 ? 'tamam' : 'bekliyor' },
  ];

  // ── Eylemler (görev kartı adım 3-4) ───────────────────────────────────

  // G67-B Görev 2 — `useCallback` ile SARILDI (önceden düz `function`):
  // aşağıdaki cari-yıl senkron efekti bunu bağımlılığında taşır
  // (react-hooks/exhaustive-deps gereği, `calistirOneri`'nin yukarıdaki AYNI
  // gerekçesi) — gövde yalnız fonksiyonel `setDurum` güncelleyicisi
  // kullandığından (`durum`u kapatmaz) bağımlılık listesi BOŞ kalabilir.
  // DÜZELTME TURU 1 — `cariYilUygulandiRef`i true'ya çeker: bu KULLANICI
  // KAYNAKLI bir eylem (kapsam seçimi, mod/sınıf değişimi, vb.), aşağıdaki
  // ayar-senkron efektinin BİR DAHA tetiklenmemesi gerekir (efektin kendisi
  // de aynı ref'i true'ya çekiyor — iki kaynağın da idempotent yazması
  // güvenli, sıra ÖNEMSİZ).
  const secimiGuncelle = useCallback((yama: Partial<DagitimSecimi>): void => {
    cariYilUygulandiRef.current = true;
    setDurum((onceki) => ({
      ...onceki,
      secim: { ...onceki.secim, ...yama },
      oneri: null,
      atamalar: {},
      adim: 1,
      kirli: false,
    }));
  }, []);

  // G67-B Görev 2 — org'un cari eğitim yılı (ayar satırı) hazır olur olmaz
  // `secim.academicYear`ı BİR KEZ bu değere senkronlar; kullanıcı bu arada
  // KENDİ seçimini yaptıysa (`secimiGuncelle`/`taslakAc` çağrıldıysa — ikisi
  // de DÜZELTME TURU 1 ile ref'i true'ya çeker) bu efekt ONU EZMEZ: ref artık
  // hem "efekt bir kez koştu" hem "kullanıcı bir eylemde bulundu" durumlarının
  // ORTAK kilididir (use-ice-aktar.ts'teki "bir kez" kalıbının kullanıcı-eylemi
  // de sayan hâli).
  useEffect(() => {
    if (cariYilUygulandiRef.current) return;
    if (cariYil.kaynak !== 'ayar') return;
    cariYilUygulandiRef.current = true;
    secimiGuncelle({ academicYear: cariYil.yil });
  }, [cariYil.kaynak, cariYil.yil, secimiGuncelle]);

  function kurallariGuncelle(yama: Partial<DagitimKurallar>): void {
    setDurum((onceki) => ({
      ...onceki,
      kurallar: { ...onceki.kurallar, ...yama },
      oneri: null,
      atamalar: {},
      adim: 1,
      kirli: false,
    }));
  }

  function baslikGuncelle(baslik: string): void {
    setDurum((onceki) => ({ ...onceki, taslakBaslik: baslik }));
  }

  // G66 Dalga D-1 (T-4) — `useCallback` ile SARILDI (önceden düz `function`):
  // aşağıdaki otomatik-öneri `useEffect`i `oneriUret`i bağımlılığında taşır,
  // react-hooks/exhaustive-deps her render'da DEĞİŞEN bir fonksiyon referansını
  // KABUL ETMEZ ("wrap … in its own useCallback()" hatası) — deps listesi
  // fonksiyon GÖVDESİNİN okuduğu her reaktif değeri (roster verisi + durum
  // alanları + referans) BİREBİR taşır, eksiksiz.
  const calistirOneri = useCallback(
    async (zorlaYeniTohum: boolean): Promise<void> => {
      if (!rosterQuery.data) return;
      setUretiliyor(true);
      try {
        const seed = zorlaYeniTohum ? seedUret() : (durum.seedHex ?? seedUret());
        const cocuklar = rosterQuery.data.cocuklar.map(cocukDonustur);
        const siniflar = rosterQuery.data.siniflar
          .filter((s) => durum.secim.classIds.includes(s.classId))
          .map(sinifDonustur);
        const oneri = await dagitimOner({
          mod: durum.secim.mod,
          siniflar,
          cocuklar,
          kurallar: durum.kurallar,
          referansTarihi: referans,
          seedHex: seed,
        });
        const atamalar: Record<string, string | null> = {};
        for (const y of oneri.yerlesen) atamalar[y.childId] = y.classId;
        for (const y of oneri.yerlesemeyen) atamalar[y.childId] = null;
        // G78 K3 — az önce üretilen (henüz elle DÜZELTİLMEMİŞ) sonucun hash'i,
        // taslak açılırken kaydedilen `acilanHash` ile karşılaştırılır.
        const hash = await sonucHash({ yerlesen: oneri.yerlesen, yerlesemeyen: oneri.yerlesemeyen });
        setDurum((onceki) => ({
          ...onceki,
          seedHex: seed,
          oneri,
          atamalar,
          adim: 2,
          // G78 K2 — üretim (otomatik/yeniden üretim) kirli DEĞİL; `kirli`
          // yalnız elle taşımada (aşağıdaki `tasi`'nin iki `kirli: true` dalı) true olur.
          kirli: false,
          kayitliSonuctanFarkli: onceki.acilanHash !== null && hash !== onceki.acilanHash,
        }));
      } finally {
        setUretiliyor(false);
      }
    },
    [rosterQuery.data, durum.seedHex, durum.secim.classIds, durum.secim.mod, durum.kurallar, referans],
  );

  const oneriUret = useCallback(async (): Promise<void> => {
    await calistirOneri(false);
  }, [calistirOneri]);

  const yenidenUret = useCallback(async (): Promise<void> => {
    await calistirOneri(true);
  }, [calistirOneri]);

  // G66 Dalga D-1 (T-4) — `taslakAc` criteria dolu bir taslak açtığında
  // `otomatikOneriBekleniyor`u kurar; roster YENİ kapsamla (`taslakAc`ın
  // güncellediği academicYear/locationId) hazır olunca (`rosterQuery.data`
  // var VE `isFetching` false) bayrak düşürülür ve `oneriUret` KAYITLI
  // tohumla (`durum.seedHex`, taslakAc'ta zaten taslağın seed'i) koşar →
  // adim 2. `oneriUret` her render'da yeniden oluşan bir fonksiyon referansı
  // olduğundan bağımlılıkta durur (exhaustive-deps GEREĞİ) — efekt bayrak
  // false olduğunda hemen erken döner, bu yüzden fazladan render'larda
  // çalışması ZARARSIZDIR (use-ice-aktar.ts'teki "tek dış veri kaynağı hazır
  // olunca BİR KEZ tetiklenen efekt" kalıbının AYNISI, yalnız burada ek
  // olarak bir açık bayrakla kapı KAPALI tutulur).
  useEffect(() => {
    if (!otomatikOneriBekleniyor) return;
    if (!rosterQuery.data || rosterQuery.isFetching) return;
    setOtomatikOneriBekleniyor(false);
    void oneriUret();
  }, [otomatikOneriBekleniyor, rosterQuery.data, rosterQuery.isFetching, oneriUret]);

  function tasi(childId: string, classId: string | null): void {
    if (classId === null) {
      setDurum((onceki) => ({ ...onceki, atamalar: { ...onceki.atamalar, [childId]: null }, kirli: true }));
      return;
    }
    const ham = cocuklarHam.find((c) => c.childId === childId);
    const hedef = siniflarMap.get(classId);
    if (!ham || !hedef) return;
    const cocukGuncel: DagitimCocuk = { ...ham, classId: guncelSinifId(childId, ham.classId) };
    const hedefSayi = sinifSayilari.get(classId) ?? hedef.mevcut;
    const engel = tasimaUygunMu(cocukGuncel, hedef, hedefSayi, referans);
    if (engel !== null) return; // K2 — sert kısıt: ihlal eden taşıma sessizce reddedilir.
    setDurum((onceki) => ({ ...onceki, atamalar: { ...onceki.atamalar, [childId]: classId }, kirli: true }));
  }

  // `taslagiKaydet` VE `uygula` ortak çekirdeği — `id`yi SENKRON olarak
  // (setState'in asenkron kuyruğa girmesini beklemeden) `uygula`ya döner,
  // böylece "kaydedilmemişse ÖNCE kaydet SONRA uygula" sırası garanti olur.
  async function kaydet(): Promise<string> {
    const yerlesen: { childId: string; classId: string }[] = [];
    const yerlesemeyen: { childId: string; sebep: YerlesemeSebebi }[] = [];
    const sebepMap = new Map<string, YerlesemeSebebi>(
      (durum.oneri?.yerlesemeyen ?? []).map((y) => [y.childId, y.sebep] as const),
    );
    for (const [childId, classId] of Object.entries(durum.atamalar)) {
      if (classId !== null) yerlesen.push({ childId, classId });
      else yerlesemeyen.push({ childId, sebep: sebepMap.get(childId) ?? 'kapasite' });
    }
    const seed = durum.seedHex ?? seedUret();
    const resultHash = await sonucHash({ yerlesen, yerlesemeyen });
    const id = await saveDistribution({
      organizationId,
      id: durum.taslakId ?? undefined,
      title: durum.taslakBaslik.trim() || durum.secim.academicYear,
      period: durum.secim.academicYear,
      criteria: {
        mod: durum.secim.mod,
        classIds: durum.secim.classIds,
        locationId: durum.secim.locationId,
        kurallar: durum.kurallar,
        seed,
        referansTarihi: referans,
      },
      result: { yerlesen, yerlesemeyen },
      resultHash,
    });
    setDurum((onceki) => ({ ...onceki, taslakId: id, seedHex: seed, kirli: false }));
    void queryClient.invalidateQueries({ queryKey: distributionKeys.drafts(organizationId) });
    return id;
  }

  async function taslagiKaydet(): Promise<void> {
    setKaydediliyor(true);
    try {
      await kaydet();
      // G66 Dalga D-1 (T-1) — attendance-detail-sheet.tsx'teki
      // `toast.success(... .basarili)` kalıbı AYNEN.
      toast.success(DISTRIBUTION_METIN.taslakAlani.kaydedildi);
    } catch (err) {
      toast.error(mapDistributionError(err));
    } finally {
      setKaydediliyor(false);
    }
  }

  function taslakAc(taslak: DistributionDraft): void {
    // DÜZELTME TURU 1 — taslak açmak `secim.academicYear`ı DOĞRUDAN yazar
    // (aşağıda `taslak.period`), `secimiGuncelle`den GEÇMEZ; bu yüzden ref
    // burada da ayrıca true'ya çekilir — yoksa ayar-senkron efekti sonradan
    // tetiklenip taslaktan yüklenen yılı sessizce ezebilirdi.
    cariYilUygulandiRef.current = true;
    const kriter = taslak.criteria;
    // G66 Dalga D-1 (T-5) — uygulanmış (status='applied') taslak KOPYA olarak
    // açılır: taslakId null (yeni bir taslak olarak kaydedilecek — apply
    // edilmiş satırın üstüne YAZILMAZ, save_distribution zaten 'gecersiz_durum'
    // fırlatırdı), başlığa kopya eki, seed KORUNUR (aynı kapsamla aynı sonuç).
    const kopya = taslak.status === 'applied';
    // G66 Dalga D-1 (T-4) — criteria dolu VE en az bir sınıf seçiliyse roster
    // hazır olur olmaz KAYITLI tohumla otomatik öneri üretilir (aşağıdaki efekt).
    if (kriter !== null && kriter.classIds.length > 0) {
      setOtomatikOneriBekleniyor(true);
    }
    setDurum((onceki) => ({
      ...onceki,
      secim:
        kriter !== null
          ? { academicYear: taslak.period, locationId: kriter.locationId, mod: kriter.mod, classIds: kriter.classIds }
          : { ...onceki.secim, academicYear: taslak.period },
      kurallar: kriter !== null ? kriter.kurallar : onceki.kurallar,
      taslakId: kopya ? null : taslak.id,
      taslakBaslik: kopya ? `${taslak.title}${DISTRIBUTION_METIN.taslakListesi.kopyaEki}` : taslak.title,
      seedHex: taslak.seed,
      oneri: null,
      atamalar: {},
      adim: 1,
      kirli: false,
      // G78 K3 — bu taslağın KAYITLI sonucunun hash'i; roster hazır olup
      // otomatik öneri üretildiğinde (aşağıdaki efekt) bununla karşılaştırılır.
      acilanHash: taslak.resultHash,
      kayitliSonuctanFarkli: false,
    }));
  }

  // G66 Dalga D-1 (T-2) — adım 2'den kapsama dön; secim/kurallar/seedHex/
  // taslakId/taslakBaslik KORUNUR, yalnız üretim çıktısı sıfırlanır.
  function kapsamaDon(): void {
    setDurum((onceki) => ({
      ...onceki,
      adim: 1,
      oneri: null,
      atamalar: {},
      kirli: false,
      sonuc: null,
      // G78 K19-c — acilanHash YALNIZ baslangicDurumu/taslakAc'ta yazılır;
      // kapsama dönmek açılan taslağın hash'ini unutturmaz (yeniden
      // üretimde "Kadro değişmiş" uyarısı kalıcı kalır).
      kayitliSonuctanFarkli: false,
    }));
  }

  async function uygula(): Promise<void> {
    setUygulaniyor(true);
    try {
      let id = durum.taslakId;
      if (id === null || durum.kirli) {
        setKaydediliyor(true);
        try {
          id = await kaydet();
        } finally {
          setKaydediliyor(false);
        }
      }
      const sonuc = await applyDistribution(organizationId, id);
      setDurum((onceki) => ({
        ...onceki,
        adim: 3,
        kirli: false,
        sonuc: { yerlesen: sonuc.yerlesen, degisen: sonuc.degisen },
      }));
      void queryClient.invalidateQueries({ queryKey: childrenKeys.all(organizationId) });
      void queryClient.invalidateQueries({ queryKey: ['org', organizationId, 'distribution'] });
    } catch (err) {
      toast.error(mapDistributionError(err));
      void rosterQuery.refetch();
    } finally {
      setUygulaniyor(false);
    }
  }

  function sifirla(): void {
    setDurum(baslangicDurumu());
  }

  return {
    durum,
    roster: {
      veri: rosterQuery.data,
      isPending: rosterQuery.isPending,
      isError: rosterQuery.isError,
      refetch: () => void rosterQuery.refetch(),
    },
    taslaklar: { veri: draftsQuery.data ?? [], isPending: draftsQuery.isPending },
    yillar,
    adimlar,
    sinifGorunumleri,
    yerlesemeyenler,
    hedefler,
    secilebilirSiniflar: siniflarHam,
    referans,
    yerlesenSayisi,
    degisenSayisi,
    uretiliyor,
    kaydediliyor,
    uygulaniyor,
    secimiGuncelle,
    kurallariGuncelle,
    baslikGuncelle,
    oneriUret,
    yenidenUret,
    tasi,
    taslagiKaydet,
    taslakAc,
    uygula,
    sifirla,
    kapsamaDon,
  };
}
