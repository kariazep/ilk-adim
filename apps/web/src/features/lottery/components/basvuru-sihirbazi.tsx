import { useCallback, useEffect, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router';
import { applicationV2Schema, type ApplicationV2Input } from '@shared/lottery';
import { Card, CardHeader, CardContent } from '../../../components/ui/card';
import { AdimPatikasi, type AdimTanimi } from '../../../components/ui/adim-patikasi';
import { ConfirmDialog } from '../../../components/ui/confirm-dialog';
import { toast } from '../../../components/ui/toast';
import { KaydedilmemisUyari } from '../../settings/components/kaydedilmemis-uyari';
import {
  CocukAdimi,
  VeliAdimi,
  KuraOncelikAdimi,
  OnaylarOzetAdimi,
  konumDegisimTemizligi,
  type KuraOncelikAdimiInput,
  type OnaylarOzetAdimiInput,
} from './sihirbaz-adimlari';
import { LOTTERY_METIN, mapLotteryError } from '../messages';
import { lotteryKeys, saveApplication, type ApplicationRow } from '../api';
import { taslakAnahtari, taslakOku, taslakYaz, taslakSil, taslakDegeriUret, type TaslakDeger } from '../taslak';
import { useOrganization } from '../../../hooks/use-organization';
import { useSession } from '../../../hooks/use-session';
import { useLocations } from '../../../hooks/use-locations';
import { kampusSecimiZorunlu, kampusVarsayilani } from '../../locations/filter';

// features/lottery/components/basvuru-sihirbazi.tsx — G45 Faz 3 Görev 8
// (iskelet + adım 1-2) + Görev 9 (adım 3 mount'u + E1) + Görev 10 (adım 4 —
// Onaylar ve Özet — + oto-taslak + gönderim). Dört adımlı başvuru
// sihirbazının HOST state makinesi (E21 — plan kararı): "çapraz-adım kuplajı
// host state makinesinde yaşar; adım formları dar kalır". Silinecek
// application-form-dialog.tsx ÜÇ senkron `useEffect` taşıyordu (o tarihte :161-205 —
// ozel_egitim seçilince specialEducation otomatik işaretlenir / konum
// 'havuz'a dönünce gerekçe-not-override temizlenir / consentHealthData geri
// çekilince specialEducation+konum sıfırlanır). Birincisi (E1) BURADA
// uygulanır — adım 3 → adım 1 yazımı, dar adım 3 formu specialEducation'ı
// TAŞIMADIĞINDAN (o alan adım 1'in) bunu yapamaz. İkincisi (E2 — konum
// değişince gerekçe/not/override temizliği) adım 3'ün KENDİ alan kümesinde
// yaşadığından KuraOncelikAdimi'nin (sihirbaz-adimlari.tsx) İÇİNDE, kendi
// oncekiKonum kapılı efektiyle uygulanır. Üçüncüsü (consentHealthData⇒SE+konum
// sıfırlanma, E3) BURADA uygulanır — `applyE3SaglikRizasiGeriCekildi`
// (aşağıda), adım 4'ün (sihirbaz-adimlari.tsx OnaylarOzetAdimi)
// `onSaglikRizasiGeriCekildi` callback'iyle tetiklenir. Sunucunun
// `applications_special_education_consent_check` CHECK'i (plan E21) son
// güvenlik ağıdır — istemci tarafında da Kural D/E gönderim ÖNCESİ tam
// `applicationV2Schema.safeParse` ile ZORLANIR (KONTROLÖR KARARI 2, aşağıda
// `onOnaylarOzetSubmit`).
//
// `adimSirasi → AdimTanimi[]` türetmesi (tamam/sirada/bekliyor), `AdimPatikasi`
// montajı (Y3-3'te silinen ön kayıt sihirbazıyla AYNI kalıp).
const ADIM_SIRASI = ['cocuk', 'veli', 'kuraOncelik', 'onaylarOzet'] as const;
type SihirbazAdimNo = 1 | 2 | 3 | 4;

// Görev 10 (E24) — host 10 sn'de bir yazar (debounce); brief AYNEN.
const TASLAK_DEBOUNCE_MS = 10_000;

// applicationV2Schema'nın (ZodEffects sarmalı) alan adları — safeParse
// düşünce hangi ADIMIN düzeltilmesi gerektiğini söylemek için (KONTROLÖR
// KARARI 2, "hata mesajı hangi adımı düzeltmesi gerektiğini söylemeli").
// `period` hiçbir sihirbaz adımında DÜZENLENEBİLİR değil (host-taşınan
// salt-okunur bir değer, route'tan gelir ZATEN geçerli) — safeParse'ı
// pratikte HİÇBİR ZAMAN düşürmez, bu yüzden eşlemede YOK (eşlemesiz bir
// alan mesajı adım öneki OLMADAN gösterilir, aşağıdaki fallback). İnceleme
// düzeltmesi turu 1 (I1) — `note` ARTIK adım 3'e (Bölüm 2'nin sonuna)
// eklendi (sihirbaz-adimlari.tsx `kuraOncelikSchema`), bu yüzden ADIM_3
// listesine katıldı.
function adimEtiketiIcinAlan(alan: string, adimlar: typeof LOTTERY_METIN.basvurular.sihirbaz.adimlar): string | null {
  const ADIM_1: readonly string[] = ['childFirstName', 'childLastName', 'birthDate', 'gender', 'specialEducation'];
  const ADIM_2: readonly string[] = ['guardianName', 'guardianPhone', 'guardianEmail'];
  const ADIM_3: readonly string[] = [
    'lotteryPosition',
    'positionReasonCode',
    'positionNote',
    'ageGroupKeyOverride',
    'priorityFlags',
    'preferredClassIds',
    'note',
  ];
  const ADIM_4: readonly string[] = ['consentKvkkAydinlatma', 'consentPhoto', 'consentHealthData', 'consentChannel'];
  if (ADIM_1.includes(alan)) return adimlar.cocuk;
  if (ADIM_2.includes(alan)) return adimlar.veli;
  if (ADIM_3.includes(alan)) return adimlar.kuraOncelik;
  if (ADIM_4.includes(alan)) return adimlar.onaylarOzet;
  return null;
}

// o tarihte application-form-dialog.tsx:105-129 `bosDegerler(period)` İLE AYNI
// varsayılan küme — dialog silinene kadar (Görev 11) iki yerde AYNI şekil
// yaşar, BİLEREK: dialog import EDİLEMEZ (Görev 11'de silinecek, fonksiyon
// zaten export edilmiyor).
function bosDegerler(period: string): ApplicationV2Input {
  return {
    period,
    childFirstName: '',
    childLastName: '',
    birthDate: '',
    gender: undefined,
    guardianName: '',
    guardianPhone: '',
    guardianEmail: '',
    priorityFlags: {},
    note: '',
    consentKvkkAydinlatma: false,
    consentPhoto: false,
    consentHealthData: false,
    consentChannel: 'panel',
    lotteryPosition: 'havuz',
    positionReasonCode: null,
    positionNote: null,
    ageGroupKeyOverride: null,
    specialEducation: false,
    preferredClassIds: [],
  };
}

// E1 (o tarihte application-form-dialog.tsx:161-169 karşılığı, adım 3 → adım 1
// yazımı) — 'ozel_egitim' gerekçesi seçilince specialEducation otomatik
// true olur. TEK YÖNLÜ: gerekçe sonradan DEĞİŞİRSE specialEducation
// otomatik false'a DÖNMEZ (personel bilinçli işaretli bırakabilir) — bu
// yüzden yalnız 'ozel_egitim' dalı var, `else` dalı `onceki`nin KENDİ
// specialEducation'ını AYNEN korur. specialEducation adım 3'ün DEĞİL adım
// 1'in alanı (`values` — KuraOncelikAdimiInput — içinde YOK) — bu yazım
// BURADA, host'ta yapılmak ZORUNDA (dar adım 3 formu bunu TAŞIYAMAZ).
// SAF fonksiyon (React'siz) — DOM'suz doğrudan test edilebilir.
export function applyKuraOncelikE1(
  onceki: ApplicationV2Input,
  values: KuraOncelikAdimiInput,
): ApplicationV2Input {
  return {
    ...onceki,
    ...values,
    specialEducation: values.positionReasonCode === 'ozel_egitim' ? true : onceki.specialEducation,
  };
}

// Görev 10 — E3 (o tarihte application-form-dialog.tsx:197-205 karşılığı, adım 4 →
// adım 1+3 yazımı). KONTROLÖR KARARI 1 — bu fonksiyon çağrıldığı AN
// "sağlık rızası GERİ ÇEKİLDİ" (true→false geçişi) anlamına gelir —
// çağıranın (OnaylarOzetAdimi) KENDİSİ "yokluk" (hiç verilmemiş rıza) ile
// "geri çekilme"yi ayırır, bu fonksiyon KOŞULSUZ specialEducation'ı
// sıfırlar (dialogun `if (!consentHealthData)` dalı İLE AYNI — buraya
// geldiyse zaten geri çekilme GERÇEKLEŞTİ). KONTROLÖR KARARI 3 — konum
// yazımı `konumDegisimTemizligi('havuz', ...)` ÜZERİNDEN geçer (Görev 9
// incelemesinin somut senaryosu: dogrudan+ozel_egitim+ageGroupKeyOverride
// dolu iken rıza geri çekilirse positionNote/ageGroupKeyOverride de
// TEMİZLENİR — dialogda E2+E3 AYNI formda yaşadığından bu kaskad DOĞALDI,
// sihirbazda E2/E3 AYRI ağaçlarda yaşadığından tek kaynaktan (bu fonksiyon +
// KuraOncelikAdimi'nin kendi oncekiKonum efekti) YENİDEN kurulur). SAF
// fonksiyon — DOM'suz doğrudan test edilebilir.
export function applyE3SaglikRizasiGeriCekildi(onceki: ApplicationV2Input): ApplicationV2Input {
  if (onceki.positionReasonCode !== 'ozel_egitim') {
    return { ...onceki, specialEducation: false };
  }
  const temiz = konumDegisimTemizligi('havuz', onceki);
  return {
    ...onceki,
    specialEducation: false,
    lotteryPosition: 'havuz',
    positionReasonCode: temiz.positionReasonCode,
    positionNote: temiz.positionNote,
    ageGroupKeyOverride: temiz.ageGroupKeyOverride,
  };
}

export interface BasvuruSihirbaziProps {
  // Create modunda liste sayfasından taşınan dönem (E30); edit modunda
  // başvurunun kendi dönemi (route bunu `baslangicDegerleri.period`den
  // türetip AYNI değeri burada da geçirir — ikisi HER ZAMAN eşleşir).
  period: string;
  ariaLabel: string;
  // Verilirse düzenleme modu (route'un fetchApplication'dan eşlediği tam
  // değer nesnesi); verilmezse create modu (bosDegerler(period) kullanılır).
  baslangicDegerleri?: ApplicationV2Input;
}

export function BasvuruSihirbazi({ period, ariaLabel, baslangicDegerleri }: BasvuruSihirbaziProps) {
  // Görev 10 — orgId/applicationId route'tan PROP'la GEÇİRİLMEZ (brief
  // kapsamı yalnız bu iki dosya + taslak.ts + test — route dosyasına
  // dokunulmaz): host zaten Router ağacı İÇİNDE render edildiğinden
  // (routes/lottery/basvuru-sihirbazi.tsx'in EŞLEŞTİRDİĞİ İKİ yol da BU
  // bileşeni monte eder) `useParams`/`useOrganization`'ı KENDİSİ çağırır —
  // KuraOncelikAdimi'nin ZATEN kurduğu "child-form.tsx/health-card.tsx
  // emsali" İLE AYNI ilke.
  const { organization } = useOrganization();
  const orgId = organization?.organizationId ?? '';
  // K-G45-17 — taslak anahtarı artık kullanıcı kimliği taşır (§10.4).
  // Hook KOŞULSUZ, diğer hook'larla AYNI blokta çağrılır (rules-of-hooks).
  // Rota `RequireAuth` arkasında (guards.tsx) — mount'ta session ZATEN
  // çözülmüştür, ama `userId` yine de yoksa (kuramsal) taslak okuma/yazma
  // aşağıdaki kapılarla ATLANIR — anonim anahtara yazmak amaca aykırı.
  const { session } = useSession();
  const userId = session?.user.id;
  const { applicationId } = useParams<{ applicationId?: string }>();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  // G114 Koşu D (C15 / KK17) — kampüs: `ApplicationV2Input`a (@shared/lottery) GİRMEZ, host AYRI bir
  // durumda tutar. Birden çok AKTİF kampüslü okulda "Onaylar ve Özet" adımında çizilir ve zorunludur;
  // tek aktif kampüste alan çizilmez ve `saveApplication` girdisine `locationId` eklenmez. Değer
  // önceliği: kullanıcının seçimi > düzenlenen başvurunun KENDİ kampüsü (route aynı kaydı
  // `lotteryKeys.application` anahtarıyla zaten önbelleğe doldurur; mount anında okunur) > seçili
  // kampüs (aktifse) > boş. Düzenlenen başvurunun kampüsü pasifleşmişse seçeneklerde de kalır.
  const { locations, activeLocationId } = useLocations();
  const kampusZorunlu = kampusSecimiZorunlu(locations);
  const [kayitliKampus] = useState<string>(() =>
    applicationId
      ? (queryClient.getQueryData<ApplicationRow | null>(lotteryKeys.application(orgId, applicationId))?.locationId ?? '')
      : '',
  );
  const [kampusSecimi, setKampusSecimi] = useState<string | null>(null);
  const [kampusHatasi, setKampusHatasi] = useState<string | null>(null);
  const kampus = kampusZorunlu
    ? (kampusSecimi ?? (kayitliKampus || kampusVarsayilani(locations, activeLocationId)))
    : '';
  const kampusSecenekleri = locations.filter((l) => l.isActive || l.id === kampus);
  const kampusDegisti = useCallback((kampusId: string) => {
    setKampusSecimi(kampusId);
    setKampusHatasi(null);
  }, []);

  // Lazy initializer — yalnız İLK render'da hesaplanır (RHF defaultValues
  // İLE AYNI ilke: sonraki render'larda `period`/`baslangicDegerleri` prop'u
  // değişse bile state'i EZMEZ; route zaten bu bileşeni yalnız veri hazır
  // olduğunda mount eder, bkz. routes/lottery/basvuru-sihirbazi.tsx dört
  // durumu).
  const [baslangic] = useState<ApplicationV2Input>(() => baslangicDegerleri ?? bosDegerler(period));
  const [adimNo, setAdimNo] = useState<SihirbazAdimNo>(1);
  const [deger, setDeger] = useState<ApplicationV2Input>(baslangic);
  // Görev 10 (E24) — taslak GERİ YÜKLENİNCE aktif adımın KENDİ RHF formu
  // bunu FARK ETMEZ: `defaultValues` yalnız MOUNT anında okunur (application-
  // form-dialog.tsx'in `key`'li REMOUNT yorumu AYNEN — "fee-plan-dialog.tsx'teki
  // AYNI kontrollü kalıp"). `taslakGeriYukle` bu sayacı artırır, dört adım
  // bileşeninin HEPSİNE `key={taslakSurumu}` verilir — aktif adım (hangisi
  // olursa olsun) REMOUNT olur ve YENİ `deger`i defaultValues olarak okur.
  const [taslakSurumu, setTaslakSurumu] = useState(0);

  // G45 Faz 3 Görev 8 düzeltme turu 1 (Bulgu 1, Important) — İKİ kaynaklı
  // kirlilik: (a) `deger` biriktirilmiş (onNext ile onaylanmış) veri baştaki
  // değerden FARKLILAŞTIYSA, (b) AKTİF adımın kendi RHF formu henüz submit
  // EDİLMEDEN dirty'YSE (`adimKirli`, aktif adımın `onKirliDegisti` ile
  // bildirdiği canlı sinyal). Yalnız (a) yeterli DEĞİLDİ: kullanıcı adım
  // 1'i doldurup İleri'ye HİÇ basmadan gezinirse `deger` hâlâ `baslangic`la
  // aynıydı, uyarı hiç doğmuyordu (inceleyici bulgusu, ampirik kanıtlı —
  // `kirli`'yi sabit `false` yapan mutasyon 9 testin hiçbirini kırmızıya
  // düşürmedi). `onKirliDegisti` referansı `useCallback` ile SABİT (aksi
  // halde adım bileşenlerindeki efekt her render'da yeniden tetiklenirdi).
  const [adimKirli, setAdimKirli] = useState(false);
  const onKirliDegisti = useCallback((k: boolean) => setAdimKirli(k), []);
  // İnceleme düzeltmesi turu 1 (I2) — `kaydedildi` bayrağı BAŞARILI
  // kayıttan HEMEN sonra `kirli`yi KOŞULSUZ false'a düşürür (aşağıdaki
  // `mutation.onSuccess`). Bayrak YOKSA: `deger` hâlâ `baslangic`tan
  // farklı olduğundan (kayıt "değişiklik" olarak SAYILIR) kullanıcı adım
  // 4'te kalır (dialog kapanırdı), listeye dönmek isteyince SAHTE bir
  // "Kaydedilmemiş değişiklikler var" onayı görürdü — PROBE-E ampirik
  // kanıtladı. `navigate` çağrısı (aşağıdaki effect) bu bayrağın
  // `kirli`yi false'a düşürdüğü render'dan SONRA tetiklenir; `useBlocker`
  // (KaydedilmemisUyari) render-sonrası senkronize olduğundan `navigate`
  // ARTIK engellenmez.
  const [kaydedildi, setKaydedildi] = useState(false);
  const kirli = !kaydedildi && (adimKirli || JSON.stringify(deger) !== JSON.stringify(baslangic));

  // Bulgu 5 (E30) — adım 1'in "Listeye Dön" çıkışı AYNI dönemi taşır (liste
  // sayfası varsayılan döneme DÜŞMEZ). Başarılı kayıt SONRASI dönüş de
  // (I2) AYNI hedefi kullanır — E30'un "dönem TAŞINIR" ilkesi ikisinde de.
  const cikisHref = `/lottery/applications?period=${encodeURIComponent(period)}`;

  // İnceleme düzeltmesi turu 1 (I2) — `kaydedildi` true olunca listeye
  // dön. `useEffect` İÇİNDE (`mutation.onSuccess`'in KENDİSİNDE DEĞİL) —
  // React'in state güncellemelerini BATCH'lediği bir olay işleyicisi
  // içinde `navigate()` çağrılsaydı, `useBlocker`'ın router'a kayıtlı
  // ESKİ (henüz `kirli=false` görmeyen) kapatma fonksiyonu navigasyonu
  // YİNE engelleyebilirdi (React child effect'leri PARENT effect'lerden
  // ÖNCE koşar — bu effect commit olduğunda KaydedilmemisUyari'nin kendi
  // senkronu ZATEN tamamlanmış olur).
  useEffect(() => {
    if (kaydedildi) navigate(cikisHref, { replace: true });
  }, [kaydedildi, navigate, cikisHref]);

  // ════════════════════════════════════════════════════════════════════
  // Görev 10 (E24) — oto-taslak. Anahtar org+uid+applicationId'ye göre
  // AYRIŞIR (create modunun 'yeni' taslağı BAŞKA bir başvuruyu düzenlerken
  // YA DA başka bir kullanıcıya YANLIŞLIKLA geri yüklenmez, K-G45-17 +
  // taslak.ts başlık yorumu). `userId` yoksa (kuramsal — bkz. yukarıdaki
  // hook yorumu) anahtar 'anonim' uid'iyle kurulur ama aşağıdaki iki
  // effect `userId` KAPISIYLA okuma/yazmayı ATLAR.
  const taslakAnahtariDegeri = taslakAnahtari(orgId, userId ?? 'anonim', applicationId ?? null);

  // Dönüşte taslak varsa SORULUR — yalnız İLK mount'ta bir kez denetlenir
  // (ref kapısı: `taslakSorulacak` state'i sonradan `null`'a dönse bile
  // BİR DAHA sorulmaz; kullanıcı Vazgeç dediğinde taslak zaten silinir).
  const [taslakSorulacak, setTaslakSorulacak] = useState<TaslakDeger | null>(null);
  const taslakDenetlendiRef = useRef(false);
  useEffect(() => {
    if (taslakDenetlendiRef.current) return;
    // K-G45-17 kapısı — kuramsal (bkz. yukarıdaki hook yorumu): mount'ta
    // session zaten çözülmüş olsa da `userId` yoksa anonim anahtar
    // OKUNMAZ, ref de İŞARETLENMEZ (gerçekte hiç tetiklenmeyen bir dal).
    if (!userId) return;
    taslakDenetlendiRef.current = true;
    const bulunan = taslakOku(taslakAnahtariDegeri, Date.now());
    if (bulunan) setTaslakSorulacak(bulunan);
    // `taslakDenetlendiRef` zaten İLK KEZ gerçekten çalışan geçişi kalıcı
    // olarak kilitliyor — `taslakAnahtariDegeri`/`userId` deps'e eklenmesi
    // (bileşenin ömrü boyunca pratikte sabit olsalar da) döngü/tekrar
    // YARATMAZ; userId mount anında henüz çözülmemişse (kuramsal dal) bu
    // ekleme onu ÇÖZÜLÜR ÇÖZÜLMEZ tek seferlik denetimi tetiklemesini de sağlar.
  }, [taslakAnahtariDegeri, userId]);

  // Host 10 sn'de bir yazar (debounce) — brief AYNEN. `kirli` KAPISI
  // (Düzenleme modunda taslak yalnız kullanıcı bir alana dokunduktan SONRA
  // yazılır brief kuralı): create modunda BOŞ formda `kirli` zaten `false`
  // (deger===baslangic, adimKirli=false) — edit modunda da AYNI (deger
  // henüz dokunulmadıysa baslangic'la BİREBİR aynı) — TEK kapı ikisini de
  // karşılar, ayrı bir "mod" dalı GEREKMEZ. `userId` KAPISI (K-G45-17) —
  // userId yoksa anonim anahtara yazılmaz.
  useEffect(() => {
    if (!kirli) return;
    if (!userId) return;
    const zamanlayici = setTimeout(() => {
      taslakYaz(taslakAnahtariDegeri, taslakDegeriUret(deger), Date.now());
    }, TASLAK_DEBOUNCE_MS);
    return () => clearTimeout(zamanlayici);
  }, [kirli, deger, taslakAnahtariDegeri, userId]);

  // Rıza onayları taslağa YAZILMAZ (`taslakDegeriUret` zaten dört consent*
  // alanını ayıklar) — geri yüklemede bu dört alan `baslangic`taki (ya
  // create modunun varsayılanı ya da düzenlenen başvurunun MEVCUT rızaları)
  // DEĞERİYLE kalır, taslaktan asla ÜZERİNE yazılmaz.
  const taslakGeriYukle = useCallback(() => {
    if (!taslakSorulacak) return;
    setDeger((onceki) => ({ ...onceki, ...taslakSorulacak }));
    setTaslakSorulacak(null);
    // Aktif adımın RHF formu YENİ `deger`i defaultValues olarak okusun diye
    // REMOUNT tetikler (yukarıdaki dosya başı yorumu).
    setTaslakSurumu((n) => n + 1);
  }, [taslakSorulacak]);
  const taslakReddet = useCallback(() => {
    taslakSil(taslakAnahtariDegeri);
    setTaslakSorulacak(null);
  }, [taslakAnahtariDegeri]);

  // Görev 10 — E3: sağlık rızası GERİ ÇEKİLDİĞİNDE (OnaylarOzetAdimi'nin
  // KENDİ true→false geçiş kapısı, sihirbaz-adimlari.tsx) host `deger`i
  // saf `applyE3SaglikRizasiGeriCekildi` ile düzeltir.
  const onSaglikRizasiGeriCekildi = useCallback(() => {
    setDeger((onceki) => applyE3SaglikRizasiGeriCekildi(onceki));
  }, []);

  // ════════════════════════════════════════════════════════════════════
  // Görev 10 — gönderim. Tek `saveApplication` çağrısı BURADA (E21) — dar
  // adım 4 formu (`onaylarOzetSchema`, sihirbaz-adimlari.tsx) yalnız kendi
  // dört consent* alanını doğrular; KONTROLÖR KARARI 2 gereği host BURADA
  // tam `applicationV2Schema.safeParse`'ı koşar (Kural D/E — specialEducation
  // ↔ consentHealthData çapraz kuralları hiçbir dar adımda ZORLANAMAZ).
  // ════════════════════════════════════════════════════════════════════
  const [gonderimHatalari, setGonderimHatalari] = useState<string[]>([]);
  const { adimlar } = LOTTERY_METIN.basvurular.sihirbaz;

  const mutation = useMutation({
    mutationFn: (values: ApplicationV2Input) =>
      saveApplication(orgId, {
        ...values,
        applicationId: applicationId ?? null,
        // G114 Koşu D — kampüs yalnız zorunluyken (birden çok aktif kampüs) ve dolu iken gider.
        ...(kampusZorunlu && kampus ? { locationId: kampus } : {}),
      }),
    onSuccess: () => {
      toast.success(
        applicationId ? LOTTERY_METIN.basvurular.form.basariliGuncelle : LOTTERY_METIN.basvurular.form.basariliOlustur,
      );
      // FINAL bulgu (whole-branch review, Important #1 — TEK GERÇEK HATA,
      // GERİLEME) — ÖNCEDEN `lotteryKeys.applicationsAll(orgId)` invalidate
      // ediyordu; detay anahtarı `lotteryKeys.application` FARKLI bir önek
      // taşır ('application' ≠ 'applications'), invalidate HİÇ EŞLEŞMİYORDU.
      // `createQueryClient` staleTime 30 sn olduğundan aynı başvuru 30 sn
      // içinde tekrar açılınca kayıttan ÖNCEKİ veri önbellekten sessizce
      // gösterilirdi (bir düzeltme geri alınmış gibi görünürdü). KÖK
      // invalidate'e (`lotteryKeys.all`, G35 AP1 kalıbı) çekildi — bekçi:
      // lottery-application-sihirbaz.test.tsx "FINAL Important 1".
      void queryClient.invalidateQueries({ queryKey: lotteryKeys.all(orgId) });
      // E24 — başarılı kayıttan sonra taslak SİLİNİR.
      taslakSil(taslakAnahtariDegeri);
      // I2 — `kirli`yi false'a düşürür + listeye dönüşü tetikler (yukarıdaki effect).
      setKaydedildi(true);
    },
    onError: (error) => {
      toast.error(mapLotteryError(error));
    },
  });

  const onOnaylarOzetSubmit = (values: OnaylarOzetAdimiInput) => {
    // G114 Koşu D (C15 / KK17) — UI düzeyi zorunluluk (şema kampüs sayısını BİLEMEZ, kampüs şemada
    // da yok): birden çok aktif kampüslü okulda kampüs seçilmeden ağ çağrısı yapılmaz.
    if (kampusZorunlu && kampus === '') {
      setKampusHatasi(LOTTERY_METIN.basvurular.form.alanlar.locationId.gerekli);
      return;
    }
    setKampusHatasi(null);
    const aday: ApplicationV2Input = { ...deger, ...values };
    const sonuc = applicationV2Schema.safeParse(aday);
    if (!sonuc.success) {
      const mesajlar = sonuc.error.issues.map((issue) => {
        const alan = String(issue.path[0] ?? '');
        const adimEtiketi = adimEtiketiIcinAlan(alan, adimlar);
        return adimEtiketi ? `${adimEtiketi}: ${issue.message}` : issue.message;
      });
      setGonderimHatalari(Array.from(new Set(mesajlar)));
      return;
    }
    setGonderimHatalari([]);
    setDeger(sonuc.data);
    mutation.mutate(sonuc.data);
  };

  const currentIndex = adimNo - 1;
  const adimlarTanimi: AdimTanimi[] = ADIM_SIRASI.map((id, index) => ({
    id,
    etiket: adimlar[id],
    durum: index < currentIndex ? 'tamam' : index === currentIndex ? 'sirada' : 'bekliyor',
  }));

  // İnceleme düzeltmesi turu 1 (M1) — bir adım DEĞİŞTİĞİNDE (İleri/Geri/
  // Düzenle FARK ETMEZ) bayat `gonderimHatalari` banner'ı TEMİZLENİR.
  // Önceden yalnız BAŞARILI safeParse'ta siliniyordu — kullanıcı hatayı
  // görüp "Düzenle" ile sorunu ÇÖZDÜKTEN sonra adım 4'e dönünce kırmızı
  // banner GEREKSİZ YERE ekranda kalıyordu.
  const adimaGit = useCallback((hedef: SihirbazAdimNo) => {
    setGonderimHatalari([]);
    setKampusHatasi(null);
    setAdimNo(hedef);
  }, []);

  return (
    <>
      <Card className="w-full">
        <CardHeader>
          <AdimPatikasi adimlar={adimlarTanimi} ariaLabel={ariaLabel} />
        </CardHeader>
        <CardContent>
          {adimNo === 1 ? (
            <CocukAdimi
              key={taslakSurumu}
              defaultValues={deger}
              onNext={(values) => {
                setDeger((onceki) => ({ ...onceki, ...values }));
                adimaGit(2);
              }}
              onKirliDegisti={onKirliDegisti}
              cikisHref={cikisHref}
            />
          ) : adimNo === 2 ? (
            <VeliAdimi
              key={taslakSurumu}
              defaultValues={deger}
              onNext={(values) => {
                // E21/E24 — ağ çağrısı (saveApplication) BURADA HİÇ YAPILMAZ;
                // yalnız 4. adımın onNext'i çağırır. Bu adım yalnız host'un
                // birikmiş değerini günceller ve İLERİ gider.
                setDeger((onceki) => ({ ...onceki, ...values }));
                adimaGit(3);
              }}
              onBack={(values) => {
                // C1 (Critical) düzeltmesi — "Geri" bu adımı UNMOUNT etmeden
                // ÖNCE canlı (henüz onNext ile onaylanmamış) değerleri
                // host'a taşır; aksi hâlde adım 3'e gidip buraya dönünce
                // burada yazılan ama İleri'ye HİÇ basılmamış veri
                // SESSİZCE kaybolurdu.
                setDeger((onceki) => ({ ...onceki, ...values }));
                adimaGit(1);
              }}
              onKirliDegisti={onKirliDegisti}
            />
          ) : adimNo === 3 ? (
            <KuraOncelikAdimi
              key={taslakSurumu}
              defaultValues={deger}
              onNext={(values) => {
                setDeger((onceki) => applyKuraOncelikE1(onceki, values));
                adimaGit(4);
              }}
              onBack={(values) => {
                // C1 İLE AYNI gerekçe (yukarı bkz.).
                setDeger((onceki) => ({ ...onceki, ...values }));
                adimaGit(2);
              }}
              onKirliDegisti={onKirliDegisti}
            />
          ) : (
            <OnaylarOzetAdimi
              key={taslakSurumu}
              deger={deger}
              onDuzenle={(hedefAdim, values) => {
                // C1 (Critical) düzeltmesi — dört consent* alanı yalnız
                // gönderim anında (`onNext`) host'a yazılıyordu; "Düzenle"
                // bu adımı UNMOUNT ettiğinden ara değerler (PROBE-B: KVKK+
                // fotoğraf onayı) ve E3'ün canlı sonucu (PROBE-D: geri
                // çekilen sağlık rızası) SESSİZCE kayboluyordu/geri
                // geliyordu. Artık her "Düzenle" `form.getValues()`'ı
                // taşır, host `deger`e MERGE eder.
                setDeger((onceki) => ({ ...onceki, ...values }));
                adimaGit(hedefAdim);
              }}
              onSaglikRizasiGeriCekildi={onSaglikRizasiGeriCekildi}
              onKirliDegisti={onKirliDegisti}
              onBack={(values) => {
                setDeger((onceki) => ({ ...onceki, ...values }));
                adimaGit(3);
              }}
              onNext={onOnaylarOzetSubmit}
              loading={mutation.isPending}
              gonderimHatalari={gonderimHatalari}
              kampus={
                kampusZorunlu
                  ? { secenekler: kampusSecenekleri, deger: kampus, onDegistir: kampusDegisti, hata: kampusHatasi }
                  : undefined
              }
            />
          )}
        </CardContent>
      </Card>
      <KaydedilmemisUyari kirli={kirli} />
      {taslakSorulacak ? (
        <ConfirmDialog
          open
          onOpenChange={(open) => {
            if (!open) taslakReddet();
          }}
          title={LOTTERY_METIN.basvurular.sihirbaz.onaylarOzet.taslak.baslik}
          description={LOTTERY_METIN.basvurular.sihirbaz.onaylarOzet.taslak.aciklama}
          confirmLabel={LOTTERY_METIN.basvurular.sihirbaz.onaylarOzet.taslak.geriYukle}
          onConfirm={taslakGeriYukle}
        />
      ) : null}
    </>
  );
}
