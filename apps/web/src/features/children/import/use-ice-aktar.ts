import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ImportDenemeSonucu as SharedImportDenemeSonucu, ImportRpcRow } from '@shared/children-import';
import { IMPORT_DOSYA_SATIR_TAVAN } from '@shared/children-import';
import { childrenKeys, importChildren } from '../api';
import { CHILDREN_METIN, mapChildError } from '../messages';
import { toast } from '../../../components/ui/toast';
import type { AdimTanimi } from '../../../components/ui/adim-patikasi';
import { dosyayiAyristir } from './ayristir';
import {
  satirlariDogrula,
  sunucuSonucunuBirlestir,
  ozetHesapla,
  iceAktarKilidi,
  partileriOlustur,
  guncellenecekSayisi,
  type IceAktarOzeti,
  type IceAktarKilitSebebi,
} from './dogrula';
import type { IceAktarDurumu, ImportDenemeSonucu, ImportYazmaSonucu, OnizlemeSatiri, PartiSonucu } from './tipler';

// features/children/import/use-ice-aktar.ts — G64 Dalga C Görev C4 (Sonnet-B)
// + G85-A (T1 güncelle, T3 partili önizleme/yazma, T4 kampüs). Sihirbazın
// DURUM MAKİNESİ: dosya seçimi → istemci doğrulaması (ayristir/dogrula,
// Sonnet-A) → sunucu önizlemesi (import_children RPC, dry_run, gerekirse
// birden çok PARTİ hâlinde) → yazma (Idempotency-Key ile, aynı anahtar
// yeniden denemelerde KORUNUR) → sonuç. Ekran bileşenleri (ice-aktar-
// sihirbazi.tsx) bu hook'u tüketir, KENDİ sorgusunu KURMAZ (teknik-mimari.md
// §10.2 "bileşen içine sorgu yazılmaz" ilkesi).

// G88-B DÜZELTME TURU 1 (kritik bulgu) — YEREL kopya, cross-feature import
// YOK (bulletins/api.ts'teki `bugunTarihIstanbul` AYNEN, "her feature kendi bugunTarihIstanbul'unu
// taşır" gerekçesiyle). Europe/Istanbul takvim günü (TR DST uygulamadığından
// sabit UTC+3) — plan eşleşen bir satır varken kullanıcı henüz vade
// seçmediyse dry_run/yazma gövdesine gönderilecek VARSAYILAN tarih için
// (aşağıda `effectiveAidatVade`).
function bugunTarihIstanbul(): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Istanbul',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).formatToParts(new Date());
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

const BASLANGIC_DURUMU: IceAktarDurumu = { adim: 1, satirlar: [] };

export interface UseIceAktarSonucu {
  durum: IceAktarDurumu;
  dosyaSec(file: File): Promise<void>;
  sifirla(): void;
  iceAktar(): void;
  kilit: IceAktarKilitSebebi | null;
  ozet: IceAktarOzeti;
  kalanKota: number | null;
  denemeYukleniyor: boolean;
  denemeHatasi: boolean;
  denemeyiYenile(): void;
  yaziliyor: boolean;
  adimlar: AdimTanimi[];
  // G85-A eklentileri —
  guncelle: boolean;
  setGuncelle(v: boolean): void;
  kampus: string | null;
  setKampus(v: string | null): void;
  partiler: PartiSonucu[];
  guncellenecek: number;
  // G88-B eklentileri (K3/K4) —
  aidatVade: string | null;
  setAidatVade(v: string | null): void;
  planliSatirVar: boolean;
  aidatFatura: number;
  aidatOzellikKapali: boolean;
}

// Satırları IMPORT_SATIR_TAVAN'lık partilere böler ve her satıra (yalnız
// rpc'li/geçerli olanlara) 1-tabanlı parti numarasını DAMGALAR — dosyaSec'te
// BİR KEZ hesaplanır (sıra dosya boyunca sabit kaldığından yeniden hesaplamaya
// gerek yok), tablo/parti gösterimi bunu okur (tipler.ts:OnizlemeSatiri.parti).
function partiNumaralariniDamgala(satirlar: OnizlemeSatiri[]): OnizlemeSatiri[] {
  const partiler = partileriOlustur(satirlar.filter((s) => s.rpc));
  // Tek parti (ya da hiç geçerli satır yok) İSE satırlar HİÇ DEĞİŞTİRİLMEZ
  // (`.parti` alanı eklenmez) — bu hem gereksizdir (tablo parti sütununu
  // zaten yalnız partiSayisi>1 iken gösterir) hem de kapsam dışı
  // use-ice-aktar.test.tsx'in `toHaveBeenCalledWith([gecerli.rpc])` /
  // `sunucuSonucunuBirlestir` çağrılarındaki nesne referanslarının (ek
  // `.parti` alanı OLMADAN) BİREBİR eşleşmesini korur.
  if (partiler.length <= 1) return satirlar;
  const partiNoHaritasi = new Map<number, number>();
  partiler.forEach((parti, partiIndex) => {
    parti.forEach((satir) => partiNoHaritasi.set(satir.index, partiIndex + 1));
  });
  return satirlar.map((satir) => {
    const parti = partiNoHaritasi.get(satir.index);
    return parti === undefined ? satir : { ...satir, parti };
  });
}

// Birden çok partinin dry_run sonuçlarını TEK bir ImportDenemeSonucu'na
// toplar (yeni/guncellenecek/atlanan/hatali TOPLANIR, kota SON partininki,
// satirlar BİRLEŞİR) — K3. Tek partili (bugünkü) durumda döngü BİR kez
// koşar ve `sonuc` AYNEN döner (referans/şekil DEĞİŞMEZ).
function partiSonuclariniBirlestir(
  onceki: SharedImportDenemeSonucu | null,
  sonuc: SharedImportDenemeSonucu,
): SharedImportDenemeSonucu {
  if (!onceki) return sonuc;
  return {
    dry_run: true,
    yeni: onceki.yeni + sonuc.yeni,
    guncellenecek: (onceki.guncellenecek ?? 0) + (sonuc.guncellenecek ?? 0),
    atlanan: onceki.atlanan + sonuc.atlanan,
    hatali: onceki.hatali + sonuc.hatali,
    kota: sonuc.kota,
    cok_kampuslu: sonuc.cok_kampuslu,
    satirlar: [...onceki.satirlar, ...sonuc.satirlar],
    // G88-B (K3) — aidat_fatura TOPLANIR (plan eşleşen yeni satır sayısı,
    // parti başına), aidat_ozellik_kapali OR'lanır (herhangi bir partide
    // özellik kapalıysa sonuç true kalır).
    aidat_fatura: (onceki.aidat_fatura ?? 0) + (sonuc.aidat_fatura ?? 0),
    aidat_ozellik_kapali: (onceki.aidat_ozellik_kapali ?? false) || (sonuc.aidat_ozellik_kapali ?? false),
  };
}

export function useIceAktar(organizationId: string): UseIceAktarSonucu {
  const queryClient = useQueryClient();
  const [durum, setDurum] = useState<IceAktarDurumu>(BASLANGIC_DURUMU);
  // G85-A — guncelle/kampus BİLİNÇLİ olarak `durum`'un DIŞINDA (madde 0/c:
  // durum'a adım 1/2'de dolan yeni ZORUNLU alan eklenmez); dosya değişse
  // bile (yeni dosya yükle) kullanıcının bu iki tercihi KORUNUR — yeniden
  // seçmesi gerekmez.
  const [guncelle, setGuncelle] = useState(false);
  const [kampus, setKampus] = useState<string | null>(null);
  // G88-B (K3) — aidatVade İLE AYNI gerekçe (guncelle/kampus'un YANINA,
  // `durum`'un DIŞINDA): dosya değişse bile (yeni dosya yükle) kullanıcının
  // seçtiği ilk vade tarihi KORUNUR.
  const [aidatVade, setAidatVade] = useState<string | null>(null);
  // Parti sonuçları da hook'un KENDİ dönüş alanıdır, `durum`'un içinde DEĞİL
  // (madde 0/c) — yalnız yazma (dryRun:false) çok partiliyken doldurulur.
  const [partiler, setPartiler] = useState<PartiSonucu[]>([]);

  // İstemci doğrulaması geçen (rpc üretilmiş) satırlar — yalnız bunlar
  // sunucuya (dry_run VE gerçek yazma) gönderilir; istemci hatası olan
  // satırlar EF'e hiç gitmez (kilit zaten 'hatali' ile yazmayı engeller,
  // ama önizleme sorgusu da boşuna büyük/geçersiz bir gövde taşımasın).
  const gecerliSatirlar = durum.satirlar.filter((satir) => satir.rpc);
  const onizlemePartileri = partileriOlustur(gecerliSatirlar);

  // G88-B DÜZELTME TURU 1 (kritik bulgu) — planliSatirVar burada, denemeQuery/
  // yazmaMutasyonu TANIMLARINDAN ÖNCE hesaplanır (ikisi de effectiveAidatVade
  // üzerinden onu kullanır); AŞAĞIDA (dönüş değerinin yanında) TEKRAR
  // hesaplanmaz — hatalı satırlar HARİÇ, rpc.child.aidat_plani_ref dolu en
  // az bir satır varsa true.
  const planliSatirVar = durum.satirlar.some((s) => s.durum !== 'hata' && !!s.rpc?.child.aidat_plani_ref);
  // RPC'nin (supabase/migrations/20260924130000_g88_ice_aktarma_servis_aidat.sql:393)
  // `if v_aidat_fatura > 0 and v_aidat_vade is null then raise exception
  // 'gecersiz_girdi'` kuralı DRY_RUN'DA DA, aidat özelliği AÇIK/KAPALI FARK
  // ETMEKSİZİN koşar (yalnız gerçek fatura ÜRETİMİ — generate_invoices iç
  // çağrısı — özellik kapalıyken atlanır, 20260924130000_g88_ice_aktarma_servis_aidat.sql:507; bu ZORUNLULUK
  // kontrolü DEĞİL). Bu yüzden planlı satır varken kullanıcı henüz vade
  // SEÇMEDİYSE (aidatVade null) hem önizleme hem yazma gövdesine "bugün"
  // (Europe/Istanbul) VARSAYILAN olarak gönderilir — aksi hâlde ilk dry_run
  // çağrısı ÖNİZLEME HİÇ DÖNMEDEN 'gecersiz_girdi' ile çöker (kullanıcı
  // vadeyi seçebileceği ekrana hiç ulaşamaz — tavuk-yumurta kilidi, DÜZELTME
  // TURU 1 kritik bulgu). Kullanıcı AÇIKÇA bir tarih seçtiyse (aidatVade
  // dolu) o değer AYNEN gönderilir — fallback yalnız aidatVade null İKEN
  // devreye girer. Planlı satır YOKSA (planliSatirVar false) effectiveAidatVade
  // HER ZAMAN null — aidatVade state'i önceki dosyadan KORUNMUŞ olsa bile
  // plan sütunu olmayan bir dosyada gövdeye eklenmez (NEGATİF kabul ölçütü).
  const effectiveAidatVade = planliSatirVar ? (aidatVade ?? bugunTarihIstanbul()) : null;

  const denemeQuery = useQuery({
    // DİKKAT — anahtar BİLİNÇLİ OLARAK `childrenKeys.all(organizationId)`
    // (`['org', orgId, 'children']`) ÖNEKİYLE ÇAKIŞMAZ: yazma başarısında
    // `invalidateQueries({ queryKey: childrenKeys.all(orgId) })` TanStack'in
    // varsayılan ÖNEK eşlemesiyle çalışır — anahtarın 3. parçası da
    // `'children'` olsaydı bu önizleme sorgusu da geçersiz sayılır ve hâlâ
    // `enabled` olduğu (satırlar henüz değişmediği) için invalidate'in
    // KENDİSİ senkron bir arka plan yeniden-getirme başlatırdı; yazma
    // çağrısı "son çağrı" olmaktan çıkar, sonuç adımına geçişten SONRA
    // fazladan bir dry-run isteği atılırdı (ampirik doğrulandı: rapor).
    // G85-A — anahtara `guncelle`/`kampus` EKLENDİ: kullanıcı checkbox/Select
    // değerini değiştirince önizleme OTOMATİK yeniden koşar. G88-B DÜZELTME
    // TURU 1 — `aidatVade`/`effectiveAidatVade` BİLİNÇLİ olarak anahtara
    // EKLENMEDİ: RPC'nin dry_run dönüşü (yeni/atlanan/hatali/aidat_fatura/
    // aidat_ozellik_kapali) vade'nin DEĞERİNE değil yalnız VARLIĞINA/
    // BİÇİMİNE bakar (20260924130000_g88_ice_aktarma_servis_aidat.sql:393/146-154) — kullanıcı gerçek
    // tarihi seçtiğinde önizleme İÇERİĞİ değişmez, gereksiz yeniden getirme
    // önlenir (aynı gerekçe önceki turda da geçerliydi, yalnız artık gövdede
    // TAŞINDIĞI için burada tekrar doğrulandı).
    queryKey: ['org', organizationId, 'children-import-deneme', durum.dosyaAdi, durum.satirlar.length, guncelle, kampus],
    // G85-A (T3) — geçerli satırlar partilere bölünür, her parti SIRAYLA
    // (tek sorgu İÇİNDE, ardışık) dry_run çağrılır; sonuçlar TEK bir
    // ImportDenemeSonucu'na toplanır. Tek partili (bugünkü) durumda döngü
    // BİR kez koşar — `importChildren`'a giden gövde `guncelle`/`locationId`
    // varsayılan (false/null) DEĞERLERİNDE HİÇ eklenmez (api.ts madde 0/d),
    // bu yüzden kapsam dışı use-ice-aktar.test.tsx'in `toHaveBeenCalledWith`
    // (3 alanlı, guncelle/locationId'siz) beklentisi BİREBİR korunur.
    queryFn: async (): Promise<ImportDenemeSonucu> => {
      let birlesik: SharedImportDenemeSonucu | null = null;
      for (const parti of onizlemePartileri) {
        const rows = parti.map((satir) => satir.rpc as ImportRpcRow);
        const sonuc = (await importChildren({
          organizationId,
          dryRun: true,
          rows,
          ...(guncelle ? { guncelle } : {}),
          ...(kampus ? { locationId: kampus } : {}),
          // DÜZELTME TURU 1 (kritik) — bkz. effectiveAidatVade yorumu yukarıda.
          ...(effectiveAidatVade ? { aidatVade: effectiveAidatVade } : {}),
        })) as SharedImportDenemeSonucu;
        birlesik = partiSonuclariniBirlestir(birlesik, sonuc);
      }
      return birlesik as ImportDenemeSonucu;
    },
    enabled: gecerliSatirlar.length > 0,
    retry: false,
  });

  // Deneme (dry_run) başarıyla dönünce istemci satırlarıyla SUNUCUNUN
  // sonucu birleştirilir (dogrula.ts, Sonnet-A). `onceki.deneme` referans
  // eşitliğiyle korunur ki AYNI sorgu sonucu ikinci kez işlenip sonsuz
  // render döngüsüne girilmesin (queryFn yeniden koşmadıkça `data` referansı
  // sabit kalır — react-hooks/exhaustive-deps AYNEN karşılanır: burada
  // kullanılan tek dış değer `denemeQuery.data`, `sunucuSonucunuBirlestir`
  // modül düzeyinde sabit bir import).
  useEffect(() => {
    if (!denemeQuery.data) return;
    setDurum((onceki) => {
      if (onceki.deneme === denemeQuery.data) return onceki;
      return {
        ...onceki,
        deneme: denemeQuery.data,
        satirlar: sunucuSonucunuBirlestir(onceki.satirlar, denemeQuery.data),
      };
    });
  }, [denemeQuery.data]);

  const yazmaMutasyonu = useMutation({
    mutationFn: async (): Promise<ImportYazmaSonucu> => {
      const yazilacakSatirlar = durum.satirlar.filter(
        (satir) => satir.durum === 'hazir' || satir.durum === 'guncellenecek',
      );
      const yazmaPartileri = partileriOlustur(yazilacakSatirlar);

      // Tek parti (≤1) — BUGÜNKÜ davranışla BİREBİR (madde 0/kabul: kapsam
      // dışı use-ice-aktar.test.tsx yeşil kalmalı). Hata react-query'nin
      // KENDİ retry/onError akışına (aşağıda) doğrudan FIRLATILIR — çok
      // partili dalın AKSİNE burada YUTULMAZ.
      if (yazmaPartileri.length <= 1) {
        const rows = (yazmaPartileri[0] ?? []).map((satir) => satir.rpc as ImportRpcRow);
        const sonuc = (await importChildren(
          {
            organizationId,
            dryRun: false,
            rows,
            ...(guncelle ? { guncelle } : {}),
            ...(kampus ? { locationId: kampus } : {}),
            // DÜZELTME TURU 1 — `aidatVade` DEĞİL `effectiveAidatVade`:
            // DÜZELTME TURU 1 (yüksek bulgu) sonrası kilit, aidat özelliği
            // KAPALIYKEN kullanıcı vade SEÇMEDEN de kalkabilir (aşağıda
            // `kilit` hesaplaması) — bu durumda gövde YİNE DE RPC'nin
            // koşulsuz zorunluluk kontrolünü (20260924130000_g88_ice_aktarma_servis_aidat.sql:393) karşılamalıdır,
            // aksi hâlde yazma sunucuda 'gecersiz_girdi' ile çöker. Plan
            // satırı yoksa (effectiveAidatVade null) davranış BİREBİR eski.
            ...(effectiveAidatVade ? { aidatVade: effectiveAidatVade } : {}),
          },
          { idempotencyKey: durum.idempotencyKey },
        )) as ImportYazmaSonucu;
        setPartiler([]);
        return sonuc;
      }

      // Çok parti (K3) — SIRAYLA, İLK HATADA DUR: bir parti hata verirse
      // döngü kırılır (`break`), o parti 'hata'+kod alır, kalanlar
      // 'bekliyor' KALIR (hiç çağrılmaz). Mutasyon HER ZAMAN BAŞARIYLA
      // döner (adım 3'e geçilir — react-query'nin retry/onError akışı BU
      // DALDA devreye GİRMEZ, hata BURADA YUTULUR); her parti KENDİ
      // (kararlı, partiye özgü) Idempotency-Key'iyle çağrılır.
      const yeniPartiler: PartiSonucu[] = yazmaPartileri.map((parti, i) => ({
        no: i + 1,
        baslangic: parti[0]?.index ?? 0,
        bitis: parti[parti.length - 1]?.index ?? 0,
        durum: 'bekliyor',
      }));
      let toplamEklenen = 0;
      let toplamGuncellenen = 0;
      let toplamAtlanan = 0;
      for (let i = 0; i < yazmaPartileri.length; i += 1) {
        const parti = yazmaPartileri[i];
        const rows = parti.map((satir) => satir.rpc as ImportRpcRow);
        try {
          // MUTASYON HEDEFİ — bu try/catch + `break` kaldırılırsa (yani
          // döngü ilk hatada DURMAZSA) kalan partiler 'bekliyor' yerine
          // çağrılmaya devam eder ve "kalan yüklenmedi" testi KIRMIZI olur.
          const sonuc = (await importChildren(
            {
              organizationId,
              dryRun: false,
              rows,
              ...(guncelle ? { guncelle } : {}),
              ...(kampus ? { locationId: kampus } : {}),
              // DÜZELTME TURU 1 — tek-parti daldaki AYNI gerekçe (yukarıda).
              ...(effectiveAidatVade ? { aidatVade: effectiveAidatVade } : {}),
            },
            { idempotencyKey: `${durum.idempotencyKey}-${i + 1}` },
          )) as ImportYazmaSonucu;
          toplamEklenen += sonuc.eklenen;
          toplamGuncellenen += sonuc.guncellenen ?? 0;
          toplamAtlanan += sonuc.atlanan;
          yeniPartiler[i] = {
            ...yeniPartiler[i],
            durum: 'yazildi',
            eklenen: sonuc.eklenen,
            guncellenen: sonuc.guncellenen,
            atlanan: sonuc.atlanan,
          };
        } catch (hata) {
          yeniPartiler[i] = {
            ...yeniPartiler[i],
            durum: 'hata',
            kod: hata instanceof Error ? hata.message : 'bilinmeyen',
          };
          break;
        }
      }
      setPartiler(yeniPartiler);
      return { dry_run: false, eklenen: toplamEklenen, guncellenen: toplamGuncellenen, atlanan: toplamAtlanan };
    },
    // Yalnız belirsiz ("bilinmeyen") ağ/sunucu hatasında BİR kez otomatik
    // yeniden dene — AYNI idempotencyKey ile (mutationFn her çağrıda
    // `durum.idempotencyKey`'i okur, dosyaSec bunu tek seferde ürettiği için
    // yeniden denemeler arasında DEĞİŞMEZ). Diğer kodlar (gecersiz_girdi, …)
    // iş kuralı hatasıdır — yeniden deneme
    // sonucu DEĞİŞTİRMEZ. Yalnız TEK-parti dalı hata FIRLATTIĞINDA devreye
    // girer (çok partili dal hatayı içeride YUTAR, hiçbir zaman reddetmez).
    retry: (denemeSayisi, hata) => denemeSayisi < 1 && hata instanceof Error && hata.message === 'bilinmeyen',
    retryDelay: 0,
    onSuccess: (sonuc) => {
      setDurum((onceki) => ({ ...onceki, adim: 3, sonuc }));
      void queryClient.invalidateQueries({ queryKey: childrenKeys.all(organizationId) });
    },
    onError: (hata) => {
      const kod = hata instanceof Error ? hata.message : '';
      // gecersiz_girdi — listenin DEĞİŞTİĞİ anlamına gelir (bir başka
      // sekme/kullanıcı araya girdi): önizleme sessizce yenilenir, kullanıcı
      // güncel duruma göre yeniden dener.
      if (kod === 'gecersiz_girdi') {
        toast.error(CHILDREN_METIN.iceAktar.hataToast.listeDegisti);
        void denemeQuery.refetch();
        return;
      }
      toast.error(mapChildError(hata));
    },
  });

  async function dosyaSec(file: File): Promise<void> {
    // G85-A (T3) — dosya tavanı artık IMPORT_DOSYA_SATIR_TAVAN (2000);
    // dosyayiAyristir'in kendi (Dalga B personel sihirbazının kullanacağı)
    // varsayılanı IMPORT_SATIR_TAVAN (500) — bu yüzden burada AÇIKÇA geçilir.
    const sonuc = await dosyayiAyristir(file, IMPORT_DOSYA_SATIR_TAVAN);
    setPartiler([]);
    if (sonuc.tur === 'hata') {
      setDurum({
        adim: 2,
        dosyaAdi: file.name,
        dosyaHatasi: { kod: sonuc.kod, eksikBasliklar: sonuc.eksikBasliklar },
        satirlar: [],
      });
      return;
    }
    const satirlarHam = satirlariDogrula(sonuc.satirlar);
    const satirlar = partiNumaralariniDamgala(satirlarHam);
    setDurum({ adim: 2, dosyaAdi: file.name, satirlar, idempotencyKey: crypto.randomUUID() });
  }

  function sifirla(): void {
    yazmaMutasyonu.reset();
    setPartiler([]);
    setDurum(BASLANGIC_DURUMU);
  }

  const ozet = ozetHesapla(durum.satirlar);
  const guncellenecek = guncellenecekSayisi(durum.satirlar);
  const kalanKota = durum.deneme?.kota.kalan ?? null;
  const aidatFatura = durum.deneme?.aidat_fatura ?? 0;
  const aidatOzellikKapali = durum.deneme?.aidat_ozellik_kapali ?? false;
  // G88-B (K3) — hatalı satırlar HARİÇ, rpc.child.aidat_plani_ref dolu en az
  // bir satır varsa yazmadan önce ilk vade tarihi ZORUNLUDUR (`planliSatirVar`
  // yukarıda, denemeQuery/yazmaMutasyonu'ndan ÖNCE hesaplandı, burada TEKRAR
  // hesaplanmaz). DÜZELTME TURU 1 (yüksek bulgu) — `!aidatOzellikKapali`
  // EKLENDİ: aidat özelliği KAPALIYKEN kilit HİÇ OLUŞMAZ. Gerekçe: sihirbaz
  // DatePicker'ı AYNI koşulla (components/ice-aktar-sihirbazi.tsx'teki `planliSatirVar &&
  // !aidatOzellikKapali`) GİZLİYOR — özellik kapalıyken kilit yine de
  // `!aidatVade` üzerinden oluşsaydı kullanıcı kilidi kaldıracağı alanı hiç
  // GÖREMEZ, dosyayı asla içe aktaramazdı (çıkışsız durum). Sunucu tarafında
  // bu güvenlidir: generate_invoices özellik kapalıyken zaten ATLANIR
  // (20260924130000_g88_ice_aktarma_servis_aidat.sql:507); yazma gövdesi yine de RPC'nin koşulsuz
  // zorunluluk kontrolünü (20260924130000_g88_ice_aktarma_servis_aidat.sql:393) `effectiveAidatVade` fallback'iyle
  // (yukarıda) karşılar, sunucu 'gecersiz_girdi' İLE ÇÖKMEZ.
  const kilit = iceAktarKilidi(ozet, guncellenecek, planliSatirVar && !aidatOzellikKapali && !aidatVade);

  function iceAktar(): void {
    if (kilit !== null) return;
    yazmaMutasyonu.mutate();
  }

  function denemeyiYenile(): void {
    void denemeQuery.refetch();
  }

  const M = CHILDREN_METIN.iceAktar.adimlar;
  const adimlar: AdimTanimi[] = [
    { id: 'sablon', etiket: M.sablon, durum: durum.adim === 1 ? 'sirada' : 'tamam' },
    {
      id: 'yukle',
      etiket: M.yukle,
      durum: durum.adim === 2 ? 'sirada' : durum.adim === 3 ? 'tamam' : 'bekliyor',
    },
    // F-2: adım 3'e ulaşınca patika 3/3 gösterir — 'sirada' değil 'tamam' (yazma zaten bitti).
    { id: 'sonuc', etiket: M.sonuc, durum: durum.adim === 3 ? 'tamam' : 'bekliyor' },
  ];

  return {
    durum,
    dosyaSec,
    sifirla,
    iceAktar,
    kilit,
    ozet,
    kalanKota,
    denemeYukleniyor: denemeQuery.isLoading,
    denemeHatasi: denemeQuery.isError,
    denemeyiYenile,
    yaziliyor: yazmaMutasyonu.isPending,
    adimlar,
    guncelle,
    setGuncelle,
    kampus,
    setKampus,
    partiler,
    guncellenecek,
    aidatVade,
    setAidatVade,
    planliSatirVar,
    aidatFatura,
    aidatOzellikKapali,
  };
}
