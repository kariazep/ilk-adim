import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { devirOner, devirKarariUygunMu, devirOzetle, devirHash, devirReferansTarihi } from '@shared/yil-devri';
import type { DevirCocugu, DevirGirdisi, DevirKarari, DevirKarariSatiri, DevirOzeti, DevirSonucu } from '@shared/yil-devri';
import { seedUret, yasHesapla } from '@shared/class-distribution';
import type { DagitimKurallar } from '@shared/class-distribution';
import { yasGrubuAyristir } from '@shared/yas-grubu';
// `./tipler` Sonnet-A'nın ÖNCEDEN yazdığı (görev kartı arayüzler madde 1)
// dosya — yalnız TİP alınır (`import type`); bu dosya A'nın diskte olup
// olmadığından BAĞIMSIZ derlenir/test koşar (görev kartı arayüzler notu
// AYNEN, features/distribution/use-dagitim.ts G66 kalıbı BİREBİR).
import type {
  DevirDurumu,
  PlanSatiri,
  PlanHatalari,
  KararGorunumu,
  PlanSinifOzeti,
  KararKilidi,
  AcikBorcOzeti,
} from './tipler';
import {
  academicYearKeys,
  fetchRolloverRoster,
  saveRollover,
  applyRollover,
  fetchRollovers,
  type RolloverChild,
  type RolloverRoster,
  type RolloverSummary,
  type ApplyRolloverResult,
} from './api';
import { ACADEMIC_YEAR_METIN, mapRolloverError } from './messages';
import { useCariYil, type CariYil } from './use-cari-yil';
import { classKeys } from '../classes/api';
import { childrenKeys } from '../children/api';
import type { AdimTanimi } from '../../components/ui/adim-patikasi';
import { toast } from '../../components/ui/toast';
// G67-D1 (Sonnet-B; B8) — tek kampüslü okulda yeni plan satırının varsayılan
// kampüsü (bkz. `planSatiriEkle`).
import { useLocations } from '../../hooks/use-locations';

// features/academic-year/use-devir.ts — G67-C Görev 2 (Sonnet-B; plan "Dalga
// C", spec §4). Akademik yıl devri sihirbazının (/settings/okul/egitim-yili)
// DURUM MAKİNESİ: sınıf planı (adım 1) → çocuk kararları/öneri (adım 2) →
// önizleme (adım 3) → sonuç (adım 4). `features/distribution/use-dagitim.ts`
// (G66) İLE AYNI iskelet (roster sorgusu, saf türetimler, taslak kaydet/
// uygula sırası, kilitli-doldurma refi); farkı: kapsam SEÇİMİ yok (roster
// org'un cari yılına göre TEK sorgu, kampüs/mod filtresi taşımaz), adım 1 bir
// sınıf PLANI editörüdür, adım 2'nin kararları sunucu önerisinden başlar ve
// elle düzeltilir (öneri üretimi AYNI zamanda adım geçişini de yapar — bkz.
// `oneriUret`).
//
// `organizationId` boş dize ('') geçilirse (çağıran yetkisiz/org henüz hazır
// değilken — routes/settings/okul/egitim-yili.tsx kalıbı) üç sorgu da
// `enabled: false` kalır, hiçbir istek atılmaz (`use-cari-yil.ts`'in
// `Boolean(organizationId)` kapısıyla AYNI ilke) — React Hooks kuralı gereği
// `useDevir` HER render'da koşulsuz çağrılır, sorgunun kendisi devre dışı
// kalır (routes/settings/okul/kampusler.tsx `enabled: yetkili && Boolean(orgId)`
// kalıbının hook-içi eşdeğeri).
//
// KaydedilmemisUyari (route-blocker + beforeunload) BU HOOK'UN İÇİNDE
// KURULMAZ — G66 kalıbı AYNEN: tek kaynak `durum.kirli`, gösterimi çağıran
// bileşenin (routes/settings/okul/egitim-yili.tsx) işidir (dagitim-
// sihirbazi.tsx'in `<KaydedilmemisUyari kirli={durum.kirli} />`sı İLE AYNI
// ilke — iki ayrı yerde iki ayrı `useDevir` örneği AÇILMAZ, tek örnek sayfada
// yaşar ve `DevirSihirbazi`ye `devir` prop'uyla geçirilir; aksi hâlde sayfa
// düzeyindeki "kirli" hiçbir zaman sihirbazın GERÇEK durumunu yansıtmazdı).
//
// G78 K4 — BİLİNEN SINIR (önceki not) KAPANDI: `fetchRollovers`in döndürdüğü
// `RolloverSummary` artık `criteria`/`resultHash` TAŞIR (api.ts `ROLLOVER_
// SELECT` + `criteriaAyristir`, G78 K4). "Taslaktan devam et" düğmesi artık
// `taslaktanDevam()`i çağırır (aşağıda) — taslağın kaydedilmiş planını/
// kurallarını/tohumunu GERİ YÜKLER (`kaynakAd` roster'daki `sourceClassId`
// sınıfının GÜNCEL adından türetilir — taslak kaydedildiğinden beri sınıf adı
// değişmiş olabilir, bu yüzden taslağın KENDİ `name`i DEĞİL roster'ın GÜNCEL
// adı kullanılır); `criteria: null` (bozuk/yabancı jsonb ya da taslak `api.ts`
// öncesi kaydedilmişse) ise HİÇBİR ŞEY YAPMAZ — mevcut "sıfırdan başla"
// davranışı (roster'dan türetilmiş plan) AYNEN korunur.
function cocukDonustur(c: RolloverChild): DevirCocugu {
  return {
    childId: c.childId,
    birthDate: c.birthDate,
    gender: c.gender,
    specialEducation: c.specialEducation,
    familyKey: c.familyKey,
    status: c.status,
    classId: c.classId,
  };
}

function baslangicDurumu(): DevirDurumu {
  return {
    adim: 1,
    plan: [],
    kurallar: { cinsiyet: true, yas: true, kardes: true, ozelEgitimTavan: null },
    seedHex: null,
    oneri: null,
    kararlar: {},
    taslakId: null,
    kirli: false,
    sonuc: null,
  };
}

export interface UseDevir {
  durum: DevirDurumu;
  roster: { veri: RolloverRoster | undefined; isPending: boolean; isError: boolean; refetch: () => void };
  rollovers: { veri: RolloverSummary[]; isPending: boolean };
  cariYil: CariYil;
  adimlar: AdimTanimi[];
  planHatalari: PlanHatalari;
  ileriKilitli: boolean;
  sinifOzetleri: PlanSinifOzeti[];
  mezunlar: KararGorunumu[];
  ayrilanlar: KararGorunumu[];
  sinifsizlar: KararGorunumu[];
  kararKilidi: KararKilidi;
  ozet: DevirOzeti;
  yeniSinifSayisi: number;
  uyarilar: string[];
  // G88-D (Sonnet-B) — mezun/ayrılış kararlı ve açık faturası olan
  // çocukların özeti; hiç yoksa `undefined` (onizleme-adimi.tsx yorumu AYNEN).
  acikBorc: AcikBorcOzeti | undefined;
  oneriVar: boolean;
  uygulanmisDevirVar: boolean;
  taslakVar: boolean;
  // G80 K7 — "son devirden 30 gün" bilgilendirme uyarısı (sihirbazı
  // ENGELLEMEZ, yalnız hatırlatır): `rollovers.veri` içindeki `status ===
  // 'applied'` kayıtların EN YENİ `appliedAt`'ı — uygulanmış kayıt yoksa
  // `null`.
  sonDevir: { toYear: string; gunOnce: number } | null;
  uretiliyor: boolean;
  kaydediliyor: boolean;
  uygulaniyor: boolean;
  planSatiriEkle: () => void;
  planSatiriSil: (key: string) => void;
  planSatiriGuncelle: (key: string, yama: Partial<PlanSatiri>) => void;
  kurallariGuncelle: (yama: Partial<DagitimKurallar>) => void;
  oneriUret: () => Promise<void>;
  yenidenUret: () => Promise<void>;
  karariDegistir: (childId: string, karar: DevirKarari, classKey: string | null) => void;
  taslagiKaydet: () => Promise<void>;
  onizlemeyeGit: () => void;
  karariniGeriAl: () => void;
  planaDon: () => void;
  uygula: () => Promise<void>;
  sifirla: () => void;
  taslaktanDevam: () => void;
}

export function useDevir(organizationId: string): UseDevir {
  const queryClient = useQueryClient();
  const [durum, setDurum] = useState<DevirDurumu>(baslangicDurumu);
  const [uretiliyor, setUretiliyor] = useState(false);
  const [kaydediliyor, setKaydediliyor] = useState(false);
  const [uygulaniyor, setUygulaniyor] = useState(false);

  const cariYil = useCariYil(organizationId);
  const { locations } = useLocations();
  // G78 K5 — `useLocations()` pasif kampüsleri de döndürür (hooks/use-locations.tsx'teki
  // `is_active` filtresi BİLEREK YOK yorumu); sunucu tarafı (apply RPC'si) yalnız erişilebilir/AKTİF
  // kampüsleri sayar. Plan doğrulaması (`planHatalari` içindeki `aktifKampusler.length > 1` koşulu) VE `planSatiriEkle`nin
  // tek-kampüs varsayılanı (`aktifKampusler.length === 1` kolu) bu yüzden `locations.length` DEĞİL
  // AKTİF kampüs sayısını ölçer.
  const aktifKampusler = useMemo(() => locations.filter((l) => l.isActive), [locations]);

  const rosterQuery = useQuery({
    queryKey: academicYearKeys.roster(organizationId || 'yok'),
    queryFn: () => fetchRolloverRoster(organizationId),
    enabled: Boolean(organizationId),
  });

  const rolloversQuery = useQuery({
    queryKey: academicYearKeys.rollovers(organizationId || 'yok'),
    queryFn: () => fetchRollovers(organizationId),
    enabled: Boolean(organizationId),
  });

  // ── Plan varsayılanı: KAYNAK YILA bağlı kilit (G67-D1 B4 düzeltmesi;
  // ÖNCEKİ "bir kez" bayrağı — use-dagitim.ts cariYilUygulandiRef İLE AYNI
  // kalıp — "Yeni devir" sonrası roster YENİ cari yıla ilerlediğinde plan
  // BOŞ kalıyordu, bkz. rapor bulgusu B4) ────────────────────────────────
  // Planın HANGİ `cariYil` için doldurulduğunu tutar (başlangıç null).
  // Roster verisi varsa VE roster'ın `cariYil`i bu ref'ten FARKLIYSA VE
  // kullanıcı planı henüz düzenlemediyse (`durum.kirli === false` ve
  // `durum.adim === 1`) plan roster'ın sınıflarından YENİDEN doldurulur ve
  // ref o yıla ayarlanır — aynı yıl içindeki bir refetch (kirli/adım
  // koşulları sayesinde) kullanıcının düzenlemesini EZMEZ, ama `sifirla()`
  // sonrası roster YENİ bir cari yılla döndüğünde plan yeniden dolar.
  const planKaynakYiliRef = useRef<string | null>(null);
  const planSayaciRef = useRef(0);
  // G67-D1 (Sonnet-B; B2) — `uygula()`nın "taslak zaten güncel mi?" kararı bu
  // ref'ten okunur (React state DEĞİL — `kaydet()`ten HEMEN sonra `durum`u
  // okumak BAYAT olurdu, setState henüz işlenmemiş olabilir). `kaydet()` HER
  // başarılı kayıtta bu ref'i günceller (`taslagiKaydet` VE `uygula` içindeki
  // kaydet yolu — ikisi de `kaydet()`i çağırır).
  const kaydedilenHashRef = useRef<string | null>(null);

  useEffect(() => {
    if (!rosterQuery.data) return;
    if (rosterQuery.data.cariYil === planKaynakYiliRef.current) return;
    if (durum.kirli || durum.adim !== 1) return;
    planKaynakYiliRef.current = rosterQuery.data.cariYil;
    const veriSiniflari = rosterQuery.data.siniflar;
    setDurum((onceki) => ({
      ...onceki,
      plan: veriSiniflari.map((s) => ({
        key: `k-${s.classId}`,
        name: s.name,
        capacity: s.capacity,
        ageGroup: s.ageGroup,
        locationId: s.locationId,
        shift: s.shift,
        color: s.color,
        sourceClassId: s.classId,
        kaynakAd: s.name,
      })),
    }));
  }, [rosterQuery.data, durum.kirli, durum.adim]);

  // ── Türetimler ───────────────────────────────────────────────────────
  const referans = rosterQuery.data ? devirReferansTarihi(rosterQuery.data.toYear) : '';
  const cocuklarHam: RolloverChild[] = rosterQuery.data?.cocuklar ?? [];

  // Kardeş rozeti — TÜM roster nüfusu üzerinden (G66 kardesVarMi İLE AYNI ilke).
  const aileHaritasi = new Map<string, number>();
  for (const c of cocuklarHam) {
    if (c.familyKey !== null) aileHaritasi.set(c.familyKey, (aileHaritasi.get(c.familyKey) ?? 0) + 1);
  }
  function kardesVarMi(c: RolloverChild): boolean {
    return c.familyKey !== null && (aileHaritasi.get(c.familyKey) ?? 0) >= 2;
  }

  // Her çocuk için GÜNCEL karar görünümü — `durum.kararlar`da kayıt yoksa
  // (öneri henüz üretilmedi) varsayılan 'sinifsiz' gösterilir; karar step'i
  // (adım 2) zaten yalnız `oneriVar` (durum.oneri !== null) iken render edilir.
  const tumGorunumler: KararGorunumu[] = cocuklarHam.map((cocuk) => {
    const karar = durum.kararlar[cocuk.childId];
    return {
      cocuk,
      yas: yasHesapla(cocuk.birthDate, referans),
      karar: karar?.karar ?? 'sinifsiz',
      classKey: karar?.classKey ?? null,
      kardes: kardesVarMi(cocuk),
      izinli: cocuk.status === 'on_leave',
    };
  });

  // G88-D (Sonnet-B) — mezun/ayrılış kararlı VE açık faturası olan
  // çocukların özeti (onizleme-adimi.tsx'in UyariKutusu'su). `tumGorunumler`e
  // BAĞIMLI (koşulsuz, erken dönüş yok) — devir faturalara DOKUNMAZ, bu
  // yalnız kullanıcıyı bilgilendirir, hiçbir düğmeyi kilitlemez.
  const acikBorc = useMemo<AcikBorcOzeti | undefined>(() => {
    const satirlar = tumGorunumler
      .filter((g) => (g.karar === 'mezun' || g.karar === 'ayrildi') && (g.cocuk.acikFaturaSayi ?? 0) > 0)
      .map((g) => ({
        childId: g.cocuk.childId,
        ad: `${g.cocuk.firstName} ${g.cocuk.lastName}`,
        tutar: g.cocuk.acikFaturaTutar ?? 0,
      }));
    if (satirlar.length === 0) return undefined;
    return {
      cocukSayisi: satirlar.length,
      toplam: satirlar.reduce((t, s) => t + s.tutar, 0),
      satirlar,
    };
  }, [tumGorunumler]);

  const sinifOzetleri: PlanSinifOzeti[] = durum.plan.map((sinif) => {
    const satirlar = tumGorunumler.filter((g) => g.karar === 'terfi' && g.classKey === sinif.key);
    return {
      sinif,
      satirlar,
      ozet: {
        sayi: satirlar.length,
        kiz: satirlar.filter((s) => s.cocuk.gender === 'female').length,
        erkek: satirlar.filter((s) => s.cocuk.gender === 'male').length,
        ozelEgitim: satirlar.filter((s) => s.cocuk.specialEducation).length,
      },
    };
  });

  const mezunlar = tumGorunumler.filter((g) => g.karar === 'mezun');
  const ayrilanlar = tumGorunumler.filter((g) => g.karar === 'ayrildi');
  const sinifsizlar = tumGorunumler.filter((g) => g.karar === 'sinifsiz');

  // `devirKarariUygunMu`nun (@shared/yil-devri) planDoluluk parametresi —
  // ÖLÇÜLEN çocuğun kendi satırı HARİÇ mevcut kararlardan hesaplanır (aksi
  // hâlde bir çocuk zaten atanmış olduğu sınıfa "taşınamaz" görünürdü).
  const kararKilidi: KararKilidi = (childId, karar, classKey) => {
    const ham = cocuklarHam.find((c) => c.childId === childId);
    if (!ham) return null;
    const planDoluluk: Record<string, number> = {};
    for (const [cid, k] of Object.entries(durum.kararlar)) {
      if (cid === childId) continue;
      if (k.karar === 'terfi' && k.classKey !== null) {
        planDoluluk[k.classKey] = (planDoluluk[k.classKey] ?? 0) + 1;
      }
    }
    return devirKarariUygunMu(cocukDonustur(ham), karar, classKey, durum.plan, planDoluluk, referans);
  };

  // Plan doğrulaması — ad boş/tekrar (trim + toLocaleLowerCase('tr')),
  // kapasite boş değilse 0-200 arası tam sayı, yaş grubu boş değilse
  // `@shared/yas-grubu` desenine uymalı.
  const planHatalari: PlanHatalari = {};
  {
    const adSayilari = new Map<string, number>();
    for (const satir of durum.plan) {
      const ad = satir.name.trim().toLocaleLowerCase('tr');
      if (ad) adSayilari.set(ad, (adSayilari.get(ad) ?? 0) + 1);
    }
    for (const satir of durum.plan) {
      const hatalar: string[] = [];
      const adTrim = satir.name.trim();
      if (adTrim === '') {
        hatalar.push(ACADEMIC_YEAR_METIN.plan.dogrulama.adBos);
      } else if ((adSayilari.get(adTrim.toLocaleLowerCase('tr')) ?? 0) > 1) {
        hatalar.push(ACADEMIC_YEAR_METIN.plan.dogrulama.adTekrar);
      }
      if (
        satir.capacity !== null &&
        (!Number.isInteger(satir.capacity) || satir.capacity < 0 || satir.capacity > 200)
      ) {
        hatalar.push(ACADEMIC_YEAR_METIN.plan.dogrulama.kapasiteAralik);
      }
      const yasGrubuBos = satir.ageGroup === null || satir.ageGroup.trim() === '';
      if (!yasGrubuBos && yasGrubuAyristir(satir.ageGroup) === null) {
        hatalar.push(ACADEMIC_YEAR_METIN.plan.dogrulama.yasGrubuBicim);
      }
      // G67-D2 (Sonnet-B) — çok AKTİF-kampüslü okulda (aktifKampusler.length
      // > 1, G78 K5) her plan satırının bir kampüsü OLMALI: tek aktif
      // kampüslü okulda `planSatiriEkle` varsayılanı zaten dolduruyor (B8,
      // yukarısı), aktif kampüssüz okulda (aktifKampusler.length === 0) kural
      // HİÇ UYGULANMAZ (seçilecek aktif kampüs yok). Sunucu tarafı (apply
      // RPC'si) AYNI durumu (yalnız erişilebilir/aktif kampüsleri sayarak)
      // `gecersiz_girdi` ile reddeder — bu doğrulama kullanıcıyı o hataya
      // düşmeden önce, formda uyarır.
      if (aktifKampusler.length > 1 && satir.locationId === null) {
        hatalar.push(ACADEMIC_YEAR_METIN.plan.dogrulama.kampusGerekli);
      }
      if (hatalar.length > 0) planHatalari[satir.key] = hatalar;
    }
  }
  const ileriKilitli = Object.keys(planHatalari).length > 0;

  const ozet: DevirOzeti = devirOzetle(Object.values(durum.kararlar));
  const yeniSinifSayisi = durum.plan.length;

  const uyarilar: string[] = [];
  for (const ozetSatiri of sinifOzetleri) {
    if (ozetSatiri.sinif.capacity !== null && ozetSatiri.ozet.sayi >= ozetSatiri.sinif.capacity) {
      uyarilar.push(ACADEMIC_YEAR_METIN.onizleme.uyarilar.doluSinif(ozetSatiri.sinif.name));
    }
    if (!ozetSatiri.sinif.ageGroup || ozetSatiri.sinif.ageGroup.trim() === '') {
      uyarilar.push(ACADEMIC_YEAR_METIN.onizleme.uyarilar.yasGrubuYok(ozetSatiri.sinif.name));
    }
  }
  if (sinifsizlar.length > 0) {
    uyarilar.push(ACADEMIC_YEAR_METIN.onizleme.uyarilar.sinifsizVar(sinifsizlar.length));
  }

  const adimlar: AdimTanimi[] = [
    { id: 'plan', etiket: ACADEMIC_YEAR_METIN.adimlar.plan, durum: durum.adim === 1 ? 'sirada' : 'tamam' },
    {
      id: 'karar',
      etiket: ACADEMIC_YEAR_METIN.adimlar.karar,
      durum: durum.adim === 2 ? 'sirada' : durum.adim > 2 ? 'tamam' : 'bekliyor',
    },
    {
      id: 'onizleme',
      etiket: ACADEMIC_YEAR_METIN.adimlar.onizleme,
      durum: durum.adim === 3 ? 'sirada' : durum.adim > 3 ? 'tamam' : 'bekliyor',
    },
    { id: 'sonuc', etiket: ACADEMIC_YEAR_METIN.adimlar.sonuc, durum: durum.adim === 4 ? 'tamam' : 'bekliyor' },
  ];

  const oneriVar = durum.oneri !== null;
  const uygulanmisDevirVar = rosterQuery.data?.uygulanmisDevirVar ?? false;
  const taslakVar = (rolloversQuery.data ?? []).some(
    (r) => r.status === 'draft' && r.fromYear === rosterQuery.data?.cariYil,
  );

  // G80 K7 — uygulanmış kayıtlar arasından EN YENİ `appliedAt`'ı taşıyanı
  // bulur (herhangi bir `fromYear`, taslak filtresinden BİLİNÇLİ FARKLI —
  // bu uyarı "en son NE ZAMAN devredildi"yi anlatır, cari yılla sınırlı
  // değildir). `Date.now()` bağımlılık DİZİSİNDE değil — `rolloversQuery.
  // data` DEĞİŞMEDİĞİ sürece "kaç gün önce" ekranın açık kaldığı sürede
  // yeniden hesaplanmaz, bu kabul edilebilir (uyarı bir saniyelik hassasiyet
  // istemiyor).
  const sonDevir: UseDevir['sonDevir'] = useMemo(() => {
    const uygulanmisKayitlar = (rolloversQuery.data ?? []).filter(
      (r) => r.status === 'applied' && r.appliedAt !== null,
    );
    if (uygulanmisKayitlar.length === 0) return null;
    const enYeni = uygulanmisKayitlar.reduce((enIyi, aday) =>
      Date.parse(aday.appliedAt as string) > Date.parse(enIyi.appliedAt as string) ? aday : enIyi,
    );
    const gunOnce = Math.floor((Date.now() - Date.parse(enYeni.appliedAt as string)) / 86_400_000);
    return { toYear: enYeni.toYear, gunOnce };
  }, [rolloversQuery.data]);

  // ── Eylemler ─────────────────────────────────────────────────────────

  // G67-D1 (Sonnet-B; B8) — okulda TEK AKTİF kampüs varsa (G78 K5) yeni
  // satırın varsayılan kampüsü o kampüs olur (birden çok ya da sıfır AKTİF
  // kampüste `null` kalır — sunucu tarafında da `location_id: null`
  // GEÇERLİDİR, bu yalnız bir KOLAYLIK, zorunluluk değil).
  function planSatiriEkle(): void {
    planSayaciRef.current += 1;
    const key = `y-${planSayaciRef.current}`;
    const locationId = aktifKampusler.length === 1 ? aktifKampusler[0]!.id : null;
    setDurum((onceki) => ({
      ...onceki,
      plan: [
        ...onceki.plan,
        {
          key,
          name: '',
          capacity: null,
          ageGroup: null,
          locationId,
          shift: null,
          color: null,
          sourceClassId: null,
          kaynakAd: null,
        },
      ],
      kirli: true,
    }));
  }

  function planSatiriSil(key: string): void {
    setDurum((onceki) => ({ ...onceki, plan: onceki.plan.filter((p) => p.key !== key), kirli: true }));
  }

  function planSatiriGuncelle(key: string, yama: Partial<PlanSatiri>): void {
    setDurum((onceki) => ({
      ...onceki,
      plan: onceki.plan.map((p) => (p.key === key ? { ...p, ...yama } : p)),
      kirli: true,
    }));
  }

  function kurallariGuncelle(yama: Partial<DagitimKurallar>): void {
    setDurum((onceki) => ({ ...onceki, kurallar: { ...onceki.kurallar, ...yama } }));
  }

  // Tohum yoksa yeni üretir (`oneriUret`), `yenidenUret` HER ZAMAN yeni bir
  // tohum zorlar — `devirOner`i çağırıp `adim: 2`ye geçer (G66 calistirOneri
  // İLE AYNI iskelet; "İleri" (adım 1→2) BU fonksiyonun kendisidir, karar
  // adımının "Öneri üret" düğmesi de AYNI fonksiyona bağlanır).
  async function calistirOneri(zorlaYeniTohum: boolean): Promise<void> {
    if (!rosterQuery.data) return;
    setUretiliyor(true);
    try {
      const seed = zorlaYeniTohum ? seedUret() : (durum.seedHex ?? seedUret());
      const referansTarihiDegeri = devirReferansTarihi(rosterQuery.data.toYear);
      const girdi: DevirGirdisi = {
        cocuklar: rosterQuery.data.cocuklar.map(cocukDonustur),
        plan: durum.plan,
        referansTarihi: referansTarihiDegeri,
        kurallar: durum.kurallar,
        seedHex: seed,
      };
      const oneri = await devirOner(girdi);
      const kararlar: Record<string, DevirKarariSatiri> = {};
      for (const k of oneri.kararlar) kararlar[k.childId] = k;
      setDurum((onceki) => ({ ...onceki, seedHex: seed, oneri, kararlar, adim: 2, kirli: false }));
    } finally {
      setUretiliyor(false);
    }
  }

  async function oneriUret(): Promise<void> {
    await calistirOneri(false);
  }

  async function yenidenUret(): Promise<void> {
    await calistirOneri(true);
  }

  function karariDegistir(childId: string, karar: DevirKarari, classKey: string | null): void {
    const engel = kararKilidi(childId, karar, classKey);
    if (engel !== null) return; // sessiz ret — kilitli hedefe karar YAZILMAZ.
    setDurum((onceki) => ({
      ...onceki,
      kararlar: { ...onceki.kararlar, [childId]: { childId, karar, classKey } },
      kirli: true,
    }));
  }

  // G67-D1 (Sonnet-B; B2) — `kaydet()` VE `uygula()`nın ORTAK girdi/sonuç
  // kurulumu: TEK kaynak, iki yerde KOPYALANMAZ. `seed` DIŞARIDAN alınır
  // (çağıran `durum.seedHex ?? seedUret()`i kendisi çözer) — aksi hâlde iki
  // ayrı çağrı, seedHex null iken, İKİ FARKLI rastgele tohum üretip hash
  // karşılaştırmasını anlamsızlaştırırdı.
  function girdiSonucKur(seed: string): { girdi: DevirGirdisi; sonuc: DevirSonucu; referansTarihiDegeri: string } {
    if (!rosterQuery.data) throw new Error('gecersiz_durum');
    const referansTarihiDegeri = devirReferansTarihi(rosterQuery.data.toYear);
    const kararlarDizisi = Object.values(durum.kararlar);
    const ozetDegeri = devirOzetle(kararlarDizisi);
    const sonuc: DevirSonucu = { kararlar: kararlarDizisi, ozet: ozetDegeri };
    const girdi: DevirGirdisi = {
      cocuklar: rosterQuery.data.cocuklar.map(cocukDonustur),
      plan: durum.plan,
      referansTarihi: referansTarihiDegeri,
      kurallar: durum.kurallar,
      seedHex: seed,
    };
    return { girdi, sonuc, referansTarihiDegeri };
  }

  // `taslagiKaydet` VE `uygula` ortak çekirdeği — `id`yi SENKRON olarak
  // (setState'in asenkron kuyruğa girmesini beklemeden) `uygula`ya döner,
  // böylece "kaydedilmemişse ÖNCE kaydet SONRA uygula" sırası garanti olur
  // (use-dagitim.ts `kaydet()` İLE AYNI kalıp).
  async function kaydet(): Promise<string> {
    const seed = durum.seedHex ?? seedUret();
    const { girdi, sonuc, referansTarihiDegeri } = girdiSonucKur(seed);
    const resultHash = await devirHash(girdi, sonuc);
    // `kaynakAd` sunucuya GÖNDERİLMEZ — yalnız ekranın "Kaynak" sütunu için
    // istemci tarafı bilgisi (`SaveRolloverCriteria.plan: PlanSinifi[]`
    // bu alanı taşımaz, api.ts:saveRollover imzası); bu yüzden alan-alan
    // yeniden kurulur (rest-destructure-omit yerine — lint no-unused-vars'tan kaçınır).
    const { id } = await saveRollover({
      organizationId,
      id: durum.taslakId ?? undefined,
      criteria: {
        plan: durum.plan.map((s) => ({
          key: s.key,
          name: s.name,
          capacity: s.capacity,
          ageGroup: s.ageGroup,
          locationId: s.locationId,
          shift: s.shift,
          color: s.color,
          sourceClassId: s.sourceClassId,
        })),
        kurallar: durum.kurallar,
        seed,
        referansTarihi: referansTarihiDegeri,
      },
      result: sonuc,
      resultHash,
    });
    kaydedilenHashRef.current = resultHash;
    setDurum((onceki) => ({ ...onceki, taslakId: id, seedHex: seed, kirli: false }));
    void queryClient.invalidateQueries({ queryKey: academicYearKeys.rollovers(organizationId) });
    return id;
  }

  async function taslagiKaydet(): Promise<void> {
    setKaydediliyor(true);
    try {
      await kaydet();
      toast.success(ACADEMIC_YEAR_METIN.karar.kaydedildi);
    } catch (err) {
      toast.error(mapRolloverError(err));
    } finally {
      setKaydediliyor(false);
    }
  }

  function onizlemeyeGit(): void {
    setDurum((onceki) => ({ ...onceki, adim: 3 }));
  }

  function karariniGeriAl(): void {
    setDurum((onceki) => ({ ...onceki, adim: 2 }));
  }

  // Adım 1'e (plan) döner — öneri/kararlar sıfırlanır, tohum KORUNUR (aynı
  // plana "Yeniden üret" olmadan dönüldüğünde aynı sonuç üretilebilsin diye).
  //
  // G67-D1 (Sonnet-B; B2 düzeltmesi) — `kirli` ARTIK SIFIRLANMAZ: eskiden
  // buradaki `kirli: false` + `oneriUret`in kendi `kirli: false` sıfırlaması
  // birleşince, "plana dön → planı değiştir → yeniden öneri üret → uygula"
  // akışında `uygula()` taslağı GÜNCEL SANIYORDU (id doluydu, kirli false'du)
  // ve sunucuya ESKİ (kaydedilmiş) taslağı uyguluyordu (rapor bulgusu B2) —
  // artık karar `kirli` bayrağı DEĞİL, `kaydedilenHashRef` karşısında
  // hesaplanan GÜNCEL içerik hash'i (aşağıdaki `uygula()`).
  function planaDon(): void {
    setDurum((onceki) => ({ ...onceki, adim: 1, oneri: null, kararlar: {} }));
  }

  async function uygula(): Promise<void> {
    setUygulaniyor(true);
    try {
      if (!rosterQuery.data) throw new Error('gecersiz_durum');
      // G67-D1 (Sonnet-B; B3) — apply ÇAĞRISINDAN ÖNCE roster'dan yakalanır:
      // apply başarılı olunca `academicYearKeys.all` invalidasyonu roster'ı
      // YENİ cari yıla ilerletir, sonuç ekranının metni bu türetilmiş ESKİ
      // değerleri kullanmalı (kanonik "apply anındaki" yıllar), YENİ
      // roster'ı DEĞİL.
      const fromYear = rosterQuery.data.cariYil;
      const toYear = rosterQuery.data.toYear;

      // G67-D1 (Sonnet-B; B2) — `kirli` bayrağı DEĞİL, GÜNCEL içerik hash'i
      // ile karar verilir: taslak yoksa YA DA son kaydedilen hash'ten
      // FARKLIYSA ÖNCE kaydet (aynı `id` ile güncelleme — `kaydet()` zaten
      // `durum.taslakId`i kullanır), SONRA uygula.
      const seed = durum.seedHex ?? seedUret();
      const { girdi, sonuc: guncelSonuc } = girdiSonucKur(seed);
      const guncelHash = await devirHash(girdi, guncelSonuc);

      let id = durum.taslakId;
      if (id === null || guncelHash !== kaydedilenHashRef.current) {
        setKaydediliyor(true);
        try {
          id = await kaydet();
        } finally {
          setKaydediliyor(false);
        }
      }
      const applyResult: ApplyRolloverResult = await applyRollover({ organizationId, id });
      setDurum((onceki) => ({ ...onceki, adim: 4, kirli: false, sonuc: { ...applyResult, fromYear, toYear } }));
      // `use-dagitim.ts` kalıbı — gerçek anahtar üreticileri (classKeys/
      // childrenKeys), distribution'ın kendi literal öneki (kendi factory'si
      // yok, G66'da da literal) ve bu modülün `all` önekiyle her şeyi (settings/
      // roster/rollovers) TEK çağrıda geçersizler.
      void queryClient.invalidateQueries({ queryKey: classKeys.list(organizationId) });
      void queryClient.invalidateQueries({ queryKey: childrenKeys.all(organizationId) });
      void queryClient.invalidateQueries({ queryKey: ['org', organizationId, 'distribution'] });
      void queryClient.invalidateQueries({ queryKey: academicYearKeys.all(organizationId) });
    } catch (err) {
      toast.error(mapRolloverError(err));
    } finally {
      setUygulaniyor(false);
    }
  }

  // Yeni bir devir turu başlatır ("Yeni devir" düğmesi) — `planKaynakYiliRef`
  // SIFIRLANIR (null): `academicYearKeys.all` invalidasyonuyla roster YENİ
  // cari yıla göre yeniden çekilecek, o yeni veri geldiğinde plan TEKRAR
  // varsayılana dolabilsin diye (B4 — aksi hâlde ref eski yılda kilitli
  // kalır, yeni tur BOŞ planla başlardı).
  function sifirla(): void {
    planKaynakYiliRef.current = null;
    planSayaciRef.current = 0;
    kaydedilenHashRef.current = null;
    setDurum(baslangicDurumu());
  }

  // G78 K4 (Sonnet-B; B2) — "Taslaktan devam et": cari yıl için `draft`
  // durumunda VE `criteria` dolu olan İLK kaydı bulur, planı/kuralları/
  // tohumu/taslakId'yi geri yükler. `criteria === null` ise (bozuk/yabancı
  // jsonb ya da `ROLLOVER_SELECT`e `criteria` eklenmeden ÖNCE kaydedilmiş bir
  // taslaksa) HİÇBİR ŞEY YAPMAZ — mevcut "sıfırdan başla" davranışı
  // (roster'dan türetilmiş plan, yukarıdaki `planKaynakYiliRef` bloğu) AYNEN korunur.
  function taslaktanDevam(): void {
    const kayit = (rolloversQuery.data ?? []).find(
      (r) => r.status === 'draft' && r.fromYear === rosterQuery.data?.cariYil,
    );
    if (!kayit || kayit.criteria === null) return;

    const criteria = kayit.criteria;
    const siniflar = rosterQuery.data?.siniflar ?? [];
    const planGeriYuklenmis: PlanSatiri[] = criteria.plan.map((s) => ({
      ...s,
      kaynakAd: siniflar.find((sinif) => sinif.classId === s.sourceClassId)?.name ?? null,
    }));

    // G67-D1'in kaynak-yılı-kilidi (yukarıdaki `planKaynakYiliRef` bloğu) geri yüklenen planı
    // EZMESİN diye SAVUNMACI olarak burada da cari yıla ayarlanır (normal
    // akışta roster efekti zaten ÖNCE koşmuş, ref dolu olur).
    if (rosterQuery.data) planKaynakYiliRef.current = rosterQuery.data.cariYil;
    kaydedilenHashRef.current = kayit.resultHash;

    setDurum((onceki) => ({
      ...onceki,
      adim: 1,
      plan: planGeriYuklenmis,
      kurallar: criteria.kurallar,
      seedHex: criteria.seed,
      taslakId: kayit.id,
      kirli: false,
      oneri: null,
      kararlar: {},
    }));
  }

  return {
    durum,
    roster: {
      veri: rosterQuery.data,
      isPending: rosterQuery.isPending,
      isError: rosterQuery.isError,
      refetch: () => void rosterQuery.refetch(),
    },
    rollovers: { veri: rolloversQuery.data ?? [], isPending: rolloversQuery.isPending },
    cariYil,
    adimlar,
    planHatalari,
    ileriKilitli,
    sinifOzetleri,
    mezunlar,
    ayrilanlar,
    sinifsizlar,
    kararKilidi,
    ozet,
    yeniSinifSayisi,
    uyarilar,
    acikBorc,
    oneriVar,
    uygulanmisDevirVar,
    taslakVar,
    sonDevir,
    uretiliyor,
    kaydediliyor,
    uygulaniyor,
    planSatiriEkle,
    planSatiriSil,
    planSatiriGuncelle,
    kurallariGuncelle,
    oneriUret,
    yenidenUret,
    karariDegistir,
    taslagiKaydet,
    onizlemeyeGit,
    karariniGeriAl,
    planaDon,
    uygula,
    sifirla,
    taslaktanDevam,
  };
}
