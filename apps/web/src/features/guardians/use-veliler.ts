import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
  type UseQueryResult,
} from '@tanstack/react-query';
import {
  fetchGuardiansPage,
  fetchGuardianDetail,
  updateGuardian,
  linkGuardianChild,
  unlinkGuardianChild,
  fetchChildContactsPage,
  fetchGuardiansCount,
  fetchPendingContactsCount,
  guardianKeys,
} from './api';
import type {
  GuardianRow,
  GuardianFilters,
  GuardianCursor,
  ContactRow,
  ContactFilters,
  UpdateGuardianInput,
  LinkGuardianChildInput,
} from './api';
import { GUARDIANS_METIN, mapGuardianError } from './messages';
import { childrenKeys } from '../children/api';
import { softDeleteGuardian } from '../privacy/api';
import { contactKeys, resolveChildContact, updateChildContact, deleteChildContact } from '../contacts/api';
import type { UpdateChildContactInput } from '../contacts/api';
import { useImlecliListe, type UseImlecliListeSonuc } from '../shared/use-imlecli-liste';
import { toast } from '../../components/ui/toast';

// features/guardians/use-veliler.ts — G68-B Görev 2 (spec §3, plan "Dalga
// B"). /guardians ekranının (Dalga C tüketecek) durum makinesi: sekme URL
// parametresi (Y4-6'da kaldırılan eski Öğretmen Odası sayfasındaki `?sekme=` kalıbı AYNEN — ayrı
// bir useState + senkron efekt YOK, `sekme` doğrudan `useSearchParams`'tan
// TÜRETİLİR), süzgeçler + 300 ms aranan debounce (yerel setTimeout kalıbı),
// imleçli sayfalama (`useImlecliListe` — G62/G64 emsali,
// `use-dagitim.ts`daki "hook'a sorgu yazılmaz, ekran bu hook'u tüketir"
// ilkesi), seçili veli + detay sorgusu, mutasyonlar (`use-dagitim.ts`daki
// mutasyon + toast + invalidate kalıbı).
//
// Debounce notu — YALNIZ veli araması (`suzgecler.search`) 300 ms geciktirilir
// (görev kartı adım 4); kişi süzgeçlerinde (`kisiSuzgecler.search`) ayrı bir
// debounce İSTENMEDİ (görev kartı arayüzler listesi `kisiSuzgecGuncelle`yi
// doğrudan `Partial<ContactFilters>` alır) — kapsam dışına taşınmaz.
//
// Invalidasyon notu — veli mutasyonları `guardianKeys.all` + `childrenKeys.
// all` + (seçiliyse) `guardianKeys.detail`i geçersiz kılar (görev kartı adım
// 7). `guardianKeys.all` zaten `guardianKeys.contacts`in de ÖNEKİdir (TanStack
// Query invalidateQueries varsayılan KISMİ eşleşme) — buna KARŞIN kişi
// mutasyonları AYRICA `../contacts/api`daki `contactKeys.list(orgId, childId)`
// anahtarını da geçersiz kılar: bu, çocuk detayındaki "Kişiler" bölümünün
// (features/contacts) kullandığı FARKLI bir anahtar ailesidir — aynı
// `child_contacts` tablosunun İKİ AYRI tüketicisi (görev kartı adım 7 notu).

export type VelilerSekmesi = 'veliler' | 'kisiler';

const BASLANGIC_SUZGEC: GuardianFilters = { search: '', classId: null, cokCocuk: false };
const BASLANGIC_KISI_SUZGEC: ContactFilters = { status: 'pending', search: '' };
const ARAMA_GECIKME_MS = 300;

export interface UseVelilerSonuc {
  sekme: VelilerSekmesi;
  sekmeDegistir: (s: VelilerSekmesi) => void;
  suzgecler: GuardianFilters;
  suzgecGuncelle: (yama: Partial<GuardianFilters>) => void;
  suzgecSifirla: () => void;
  veliler: UseImlecliListeSonuc<GuardianRow>;
  /** Sekme başlığı sayacı (`GUARDIANS_METIN.sekmeler.sayi`) — süzgeçlerden
   * BAĞIMSIZ okul-geneli toplam; sorgu henüz yerleşmediyse `undefined`. */
  veliSayisi: number | undefined;
  /** Aynı kalıp — "Diğer kişiler" sekmesi, `status='pending'` toplamı. */
  bekleyenKisiSayisi: number | undefined;
  seciliVeliId: string | null;
  sec: (id: string) => void;
  kapat: () => void;
  detay: UseQueryResult<GuardianRow | null>;
  guncelle: UseMutationResult<void, unknown, UpdateGuardianInput>;
  bagla: UseMutationResult<string, unknown, LinkGuardianChildInput>;
  kaldir: UseMutationResult<void, unknown, { childId: string }>;
  kvkkSil: UseMutationResult<void, unknown, void>;
  kisiSuzgecler: ContactFilters;
  kisiSuzgecGuncelle: (yama: Partial<ContactFilters>) => void;
  kisiler: UseImlecliListeSonuc<ContactRow>;
  kisiCoz: UseMutationResult<void, unknown, { contactId: string; childId: string; approve: boolean; note: string | null }>;
  kisiGuncelle: UseMutationResult<void, unknown, UpdateChildContactInput>;
  kisiSil: UseMutationResult<void, unknown, { contactId: string; childId: string }>;
}

export function useVeliler(organizationId: string): UseVelilerSonuc {
  const queryClient = useQueryClient();

  // ── Sekme — URL TEK doğruluk kaynağı (Y4-6'da kaldırılan eski Öğretmen Odası sayfasının `?sekme=` kalıbı AYNEN):
  // tanınmayan/eksik değer sessizce 'veliler'e düşer.
  const [searchParams, setSearchParams] = useSearchParams();
  const sekmeParam = searchParams.get('sekme');
  const sekme: VelilerSekmesi = sekmeParam === 'kisiler' ? 'kisiler' : 'veliler';

  // ── Seçili veli (detay Sheet) ──────────────────────────────────────────
  // Başlangıç değeri URL'den: komut kutusu derin bağlantısı (`/guardians?veli=
  // <id>`, G73-A) mount'ta seçili veliyi açar; aşağıdaki efekt parametreyi
  // hemen siler — URL bu durumu KALICI taşımaz, yalnız bir kerelik giriş
  // sinyalidir (detay Sheet sonrasında `sec`/`kapat` ile yönetilir).
  const [seciliVeliId, setSeciliVeliId] = useState<string | null>(() => searchParams.get('veli'));

  // `searchParams` DEĞİŞTİĞİNDE (mount DAHİL) `veli` parametresini işler:
  // doluysa seçili veliyi günceller VE parametreyi URL'den siler. G73-A
  // düzeltme turu 1 bulgusu: yalnız mount'ta okuyan `useState` başlatıcısı,
  // kullanıcı ZATEN /guardians ekranındayken komut kutusundan yeni bir veli
  // seçtiğinde (`navigate('/guardians?veli=g2')`, bileşen yeniden MOUNT
  // OLMADAN) çalışmıyordu — bu efekt o durumda da seçimi günceller. FONKSİYONEL
  // `setSearchParams` ZORUNLU: nesne biçimi (aşağıdaki `sekmeDegistir`deki
  // gibi) TÜM parametreleri değiştirip `sekme`yi de silerdi. `searchParams`ın
  // kendisi yalnız `location.search` değiştiğinde yeni kimlik alır (react-
  // router `useSearchParams` iç `useMemo`'su) — `veli` silindikten sonra bu
  // efekt bir kez daha çalışsa da erken döner, sonsuz döngü YOK.
  useEffect(() => {
    const v = searchParams.get('veli');
    if (!v) return;
    setSeciliVeliId(v);
    setSearchParams(
      (prev) => {
        prev.delete('veli');
        return prev;
      },
      { replace: true },
    );
  }, [searchParams, setSearchParams]);

  function sekmeDegistir(s: VelilerSekmesi): void {
    setSearchParams({ sekme: s }, { replace: true });
    setSeciliVeliId(null);
  }

  function sec(id: string): void {
    setSeciliVeliId(id);
  }

  function kapat(): void {
    setSeciliVeliId(null);
  }

  // ── Veli süzgeçleri + 300 ms arama debounce
  const [suzgecler, setSuzgecler] = useState<GuardianFilters>(BASLANGIC_SUZGEC);
  const [gecikmeliArama, setGecikmeliArama] = useState(suzgecler.search.trim());

  useEffect(() => {
    const zamanlayici = setTimeout(() => setGecikmeliArama(suzgecler.search.trim()), ARAMA_GECIKME_MS);
    return () => clearTimeout(zamanlayici);
  }, [suzgecler.search]);

  function suzgecGuncelle(yama: Partial<GuardianFilters>): void {
    setSuzgecler((onceki) => ({ ...onceki, ...yama }));
  }

  function suzgecSifirla(): void {
    setSuzgecler(BASLANGIC_SUZGEC);
  }

  // Sorgu anahtarı VE `getir` YALNIZ geciktirilmiş aramayı görür — anlık
  // yazım her tuş vuruşunda yeni sayfa/anahtar TETİKLEMEZ.
  const sorguSuzgecleri: GuardianFilters = { ...suzgecler, search: gecikmeliArama };

  const veliler = useImlecliListe<GuardianRow, GuardianCursor>({
    anahtar: guardianKeys.list(organizationId, sorguSuzgecleri),
    getir: async (imlec) => {
      const sayfa = await fetchGuardiansPage(organizationId, sorguSuzgecleri, imlec ?? null);
      return { satirlar: sayfa.rows, dahaVar: sayfa.nextCursor !== null, sonImlec: sayfa.nextCursor ?? undefined };
    },
    onHata: (hata) => toast.error(mapGuardianError(hata)),
  });

  // ── Sekme sayaçları (G68-F2) — süzgeçlerden BAĞIMSIZ okul-geneli toplam
  // (guardianKeys.list'in filtreli anahtarından AYRI, guardianKeys.count/
  // contactsCount). Mutasyon başarısı sonrası YENİ bir invalidate YAZILMAZ:
  // `invalidateOrtak`/`invalidateKisiOrtak` zaten `guardianKeys.all`i
  // geçersiz kılıyor ve bu iki anahtar `all(orgId)` ÖNEKİYLE kurulduğundan
  // (yukarıdaki `guardianKeys` yorumu) TanStack Query'nin KISMİ eşleşmesiyle
  // otomatik tazelenir.
  const veliSayisiSorgusu = useQuery({
    queryKey: guardianKeys.count(organizationId),
    queryFn: () => fetchGuardiansCount(organizationId),
  });
  const bekleyenKisiSayisiSorgusu = useQuery({
    queryKey: guardianKeys.contactsCount(organizationId),
    queryFn: () => fetchPendingContactsCount(organizationId),
  });

  // ── Kişi süzgeçleri + sayfalama (AYNI kalıp, debounce YOK — görev kartı) ─
  const [kisiSuzgecler, setKisiSuzgecler] = useState<ContactFilters>(BASLANGIC_KISI_SUZGEC);

  function kisiSuzgecGuncelle(yama: Partial<ContactFilters>): void {
    setKisiSuzgecler((onceki) => ({ ...onceki, ...yama }));
  }

  const kisiler = useImlecliListe<ContactRow, GuardianCursor>({
    anahtar: guardianKeys.contacts(organizationId, kisiSuzgecler),
    getir: async (imlec) => {
      const sayfa = await fetchChildContactsPage(organizationId, kisiSuzgecler, imlec ?? null);
      return { satirlar: sayfa.rows, dahaVar: sayfa.nextCursor !== null, sonImlec: sayfa.nextCursor ?? undefined };
    },
    // Veliler sekmesindeyken child_contacts isteği AÇILMAZ (Opus Dalga B bulgusu 4).
    enabled: sekme === 'kisiler',
    onHata: (hata) => toast.error(mapGuardianError(hata)),
  });

  // ── Detay sorgusu — yalnız bir veli seçiliyken açık.
  const detay = useQuery({
    queryKey: guardianKeys.detail(organizationId, seciliVeliId ?? ''),
    queryFn: () => fetchGuardianDetail(organizationId, seciliVeliId as string),
    enabled: seciliVeliId !== null,
  });

  // Seçili veli olmadan çağrılması gereken (kaldir/kvkkSil)
  // mutasyonların ortak koruması — UI bu eylemleri yalnız detay Sheet'i
  // (bir veli seçiliyken) açıkken sunar; savunma amaçlı senkron fırlatma
  // asenkron mutationFn içinde reddedilmiş Promise'e dönüşür.
  function guardianIdGerekli(): string {
    if (seciliVeliId === null) throw new Error('secili_veli_yok');
    return seciliVeliId;
  }

  // Dört veli mutasyonunun ortak başarı yordamı (görev kartı adım 7).
  function invalidateOrtak(): void {
    void queryClient.invalidateQueries({ queryKey: guardianKeys.all(organizationId) });
    void queryClient.invalidateQueries({ queryKey: childrenKeys.all(organizationId) });
    if (seciliVeliId !== null) {
      void queryClient.invalidateQueries({ queryKey: guardianKeys.detail(organizationId, seciliVeliId) });
    }
  }

  const guncelle = useMutation({
    mutationFn: (input: UpdateGuardianInput) => updateGuardian(input),
    onSuccess: () => {
      toast.success(GUARDIANS_METIN.duzenle.kaydedildi);
      invalidateOrtak();
    },
    onError: (hata) => toast.error(mapGuardianError(hata)),
  });

  const bagla = useMutation({
    mutationFn: (input: LinkGuardianChildInput) => linkGuardianChild(input),
    onSuccess: () => {
      toast.success(GUARDIANS_METIN.cocukBagla.baglandi);
      invalidateOrtak();
    },
    onError: (hata) => toast.error(mapGuardianError(hata)),
  });

  const kaldir = useMutation({
    mutationFn: ({ childId }: { childId: string }) =>
      unlinkGuardianChild({ organizationId, guardianId: guardianIdGerekli(), childId }),
    onSuccess: () => {
      toast.success(GUARDIANS_METIN.bagiKaldirOnay.kaldirildi);
      invalidateOrtak();
    },
    onError: (hata) => toast.error(mapGuardianError(hata)),
  });

  const kvkkSil = useMutation({
    mutationFn: () => softDeleteGuardian(organizationId, guardianIdGerekli()),
    onSuccess: () => {
      toast.success(GUARDIANS_METIN.kvkkSilOnay.silindi);
      invalidateOrtak();
      kapat();
    },
    onError: (hata) => toast.error(mapGuardianError(hata)),
  });

  // Üç kişi mutasyonunun ortak başarı yordamı — `guardianKeys.all` (bu ekran)
  // + `contactKeys.list` (çocuk detayının Kişiler bölümü, farklı anahtar
  // ailesi — dosya başı yorumu).
  function invalidateKisiOrtak(childId: string): void {
    void queryClient.invalidateQueries({ queryKey: guardianKeys.all(organizationId) });
    void queryClient.invalidateQueries({ queryKey: contactKeys.list(organizationId, childId) });
  }

  const kisiCoz = useMutation({
    mutationFn: (input: { contactId: string; childId: string; approve: boolean; note: string | null }) =>
      resolveChildContact({
        organizationId,
        contactId: input.contactId,
        approve: input.approve,
        note: input.note,
      }),
    onSuccess: (_veri, degiskenler) => {
      toast.success(GUARDIANS_METIN.kisiler.cozuldu(degiskenler.approve ? 'approved' : 'rejected'));
      invalidateKisiOrtak(degiskenler.childId);
    },
    onError: (hata) => toast.error(mapGuardianError(hata)),
  });

  const kisiGuncelle = useMutation({
    mutationFn: (input: UpdateChildContactInput) => updateChildContact(input),
    onSuccess: (_veri, degiskenler) => {
      toast.success(GUARDIANS_METIN.kisiler.guncellendi);
      invalidateKisiOrtak(degiskenler.childId);
    },
    onError: (hata) => toast.error(mapGuardianError(hata)),
  });

  const kisiSil = useMutation({
    mutationFn: (input: { contactId: string; childId: string }) => deleteChildContact(organizationId, input.contactId),
    onSuccess: (_veri, degiskenler) => {
      toast.success(GUARDIANS_METIN.kisiler.silindi);
      invalidateKisiOrtak(degiskenler.childId);
    },
    onError: (hata) => toast.error(mapGuardianError(hata)),
  });

  return {
    sekme,
    sekmeDegistir,
    suzgecler,
    suzgecGuncelle,
    suzgecSifirla,
    veliler,
    veliSayisi: veliSayisiSorgusu.data,
    bekleyenKisiSayisi: bekleyenKisiSayisiSorgusu.data,
    seciliVeliId,
    sec,
    kapat,
    detay,
    guncelle,
    bagla,
    kaldir,
    kvkkSil,
    kisiSuzgecler,
    kisiSuzgecGuncelle,
    kisiler,
    kisiCoz,
    kisiGuncelle,
    kisiSil,
  };
}
