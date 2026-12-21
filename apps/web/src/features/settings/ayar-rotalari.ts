// apps/web/src/features/settings/ayar-rotalari.ts — G55 Dalga 0
// Ayarlar rota sözleşmesinin TEK doğru kaynağı (spec §6.1/§8.1, KARAR-023).
// METİN İÇERMEZ: router.tsx ve derin bağlantı kaynakları (topbar,
// notification-bell) bu dosyayı EAGER tüketir; giriş paketine yalnız bu küçük
// modül girer, messages.ts/ayar-gruplari.ts girmez (spec R5). Metinli görünüm
// (ad/açıklama) ayar-gruplari.ts'te birleştirilir (lazy).

export const AYARLAR_KOK = '/settings';
/** KARAR-017 — grup sayısı 5'i geçmez; yeni sayfa mevcut gruba girer. */
export const AYAR_GRUP_TAVANI = 5;
/** Sıra = iş sırası (kurulum → alım → işleyiş → kişisel), spec §3. */
export const GRUP_SLUGLARI = ['okul', 'kayit', 'isleyis', 'hesabim'] as const;
export type GrupSlug = (typeof GRUP_SLUGLARI)[number];

export interface AyarRotasi {
  grup: GrupSlug;
  sayfa: string;
  rota: string;
  /** Kalıcı yönlendirme kaynağı (spec §4) — router bunlardan <Navigate> ÜRETİR. Y8-3 (G16): web döneminden
   * eski adresi olmayan sayfada yazılmaz (ilk örnek Yedekleme). */
  eskiRota?: string;
  /** true → eski adres yönlendirmesi 'herkes' listesinden üretilir (`eskiRotaYonlendirmeleri`). */
  herkes?: true;
  /** Alt rota deseni (ör. ':id'): şeritte NavLink end=false; yönlendirme üretir. */
  altRota?: string;
  /** Y4-8 (F10) — true → yalnız kampüs sayısı 1'den büyükken LİSTELENİR (rota yine adresle açılır). */
  cokKampus?: true;
}

export const AYAR_ROTALARI = [
  { grup: 'okul', sayfa: 'bilgiler', rota: '/settings/okul/bilgiler', eskiRota: '/settings/organization' },
  { grup: 'okul', sayfa: 'kampusler', rota: '/settings/okul/kampusler', eskiRota: '/settings/locations', cokKampus: true },
  // G67-C Görev 2 (Sonnet-B) — cari eğitim yılı + yıl devri sihirbazı; 'okul' grubunun SONUNA.
  { grup: 'okul', sayfa: 'egitim-yili', rota: '/settings/okul/egitim-yili', eskiRota: '/settings/academic-year' },
  // Y8-3 (G16) — yedek, klasör ve "Şimdi yedekle"; eski adresi yoktur. 'okul' grubunun SONUNA.
  { grup: 'okul', sayfa: 'yedekleme', rota: '/settings/okul/yedekleme' },
  // Y8-5 (G16) — kurulu sürüm, "Denetle" ve güncellemeyi kurma; eski adresi yoktur. Yedekleme'den sonra.
  { grup: 'okul', sayfa: 'guncelleme', rota: '/settings/okul/guncelleme' },
  { grup: 'kayit', sayfa: 'evrak', rota: '/settings/kayit/evrak', eskiRota: '/settings/evrak' },
  { grup: 'kayit', sayfa: 'kvkk', rota: '/settings/kayit/kvkk', eskiRota: '/settings/privacy' },
  { grup: 'isleyis', sayfa: 'gunluk-akis', rota: '/settings/isleyis/gunluk-akis', eskiRota: '/settings/bulletins' },
  { grup: 'isleyis', sayfa: 'devamsizlik', rota: '/settings/isleyis/devamsizlik', eskiRota: '/settings/attendance-alerts' },
  { grup: 'hesabim', sayfa: 'profil', rota: '/settings/hesabim', eskiRota: '/settings/profile', herkes: true },
] as const satisfies readonly AyarRotasi[];

type KimlikTuret<T> = T extends { grup: infer G extends string; sayfa: infer S extends string }
  ? `${G}/${S}`
  : never;
/** 'okul/kampusler' gibi TAM çiftler — çapraz eşleşme ('okul/kvkk') derlenmez. */
export type SayfaKimligi = KimlikTuret<(typeof AYAR_ROTALARI)[number]>;

// Düzeltme (tsc): `as const satisfies` her kaydı KENDİ dar literal tipinde tutar
// (SayfaKimligi türetimi bunu GEREKTİRİR — bkz. yukarısı); bu yüzden `AYAR_ROTALARI`
// üzerinde doğrudan gezinip `altRota`/`herkes` gibi bazı kayıtlarda
// hiç YAZILMAMIŞ opsiyonel alanlara erişmek TS2339/"no properties in common"
// hatası verir. Aşağıdaki fonksiyonlar bunun yerine bu GENİŞLETİLMİŞ (AyarRotasi[])
// referansı kullanır; dışa aktarılan `AYAR_ROTALARI`nin tipi DEĞİŞMEZ.
const ROTALAR: readonly AyarRotasi[] = AYAR_ROTALARI;

const KIMLIK_HARITASI = Object.fromEntries(
  AYAR_ROTALARI.map((r) => [`${r.grup}/${r.sayfa}`, r]),
) as Record<SayfaKimligi, AyarRotasi>;

export function sayfaRotasi(kimlik: SayfaKimligi): AyarRotasi {
  return KIMLIK_HARITASI[kimlik];
}
export function sayfaKimligi(r: AyarRotasi): SayfaKimligi {
  return `${r.grup}/${r.sayfa}` as SayfaKimligi;
}
export function grupRotasi(grup: GrupSlug): string {
  return `${AYARLAR_KOK}/${grup}`;
}
export function grupRotalari(grup: GrupSlug): AyarRotasi[] {
  return AYAR_ROTALARI.filter((r) => r.grup === grup);
}
/** Y4-8 (F10) — listelerde (Ayarlar ana sayfası, şeritler, ayar içi arama, komut kutusu) görünür mü:
 * `cokKampus` yok YA DA kampüs sayısı > 1 (rota yine adresle açılır). */
export function listelenirMi(r: Pick<AyarRotasi, 'cokKampus'>, kampusSayisi: number): boolean {
  return !r.cokKampus || kampusSayisi > 1;
}
/** Grubun katalogdaki ilk sayfası (her grubun en az bir sayfası vardır). */
export function grupIlkRotasi(grup: GrupSlug): string {
  return grupRotalari(grup)[0].rota;
}
/** Sayfa rotası olmayan grup kökleri (hesabim tek sayfalıdır — kökü sayfanın kendisi). */
export function grupKokleri(): GrupSlug[] {
  return GRUP_SLUGLARI.filter((g) => !AYAR_ROTALARI.some((r) => r.rota === grupRotasi(g)));
}

export interface AyarKonumu {
  grup: GrupSlug;
  sayfa: AyarRotasi;
}
/** pathname → grup+sayfa; alt rotalı sayfalarda önek eşleşmesi; bilinmeyen yol null. */
export function konumBul(pathname: string): AyarKonumu | null {
  const yol = pathname.replace(/\/+$/, '') || '/';
  for (const r of ROTALAR) {
    if (yol === r.rota || (r.altRota && yol.startsWith(`${r.rota}/`))) return { grup: r.grup, sayfa: r };
  }
  return null;
}

export type YonlendirmeDali = 'herkes' | 'personel';
export interface EskiRotaCifti {
  eski: string;
  yeni: string;
}
/** `herkes` alanına göre ikiye ayrılan eski→yeni çiftleri (alt rotalı sayfa iki çift üretir). */
export function eskiRotaYonlendirmeleri(dal: YonlendirmeDali): EskiRotaCifti[] {
  return ROTALAR.filter((r) => (dal === 'herkes') === Boolean(r.herkes)).flatMap((r) => {
    if (r.eskiRota === undefined) return [];
    const ciftler: EskiRotaCifti[] = [{ eski: r.eskiRota, yeni: r.rota }];
    if (r.altRota) ciftler.push({ eski: `${r.eskiRota}/${r.altRota}`, yeni: `${r.rota}/${r.altRota}` });
    return ciftler;
  });
}
