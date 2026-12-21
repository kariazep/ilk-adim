# G55 — Ayarlar yeniden tasarımı (gruplu rotalar) Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Bu plan CLAUDE.md "Orkestrasyon" bölümü gereği
> `fable-opus-sonnet` iş akışıyla dalga dalga koşturulur (Fable planlar/denetler, Opus böler,
> Sonnet-A ‖ Sonnet-B yazar, Opus kabul ölçütlerine karşı denetler). superpowers'ın kendi
> `subagent-driven-development` dağıtımı KULLANILMAZ. Adımlar `- [ ]` ile izlenir.

**Goal:** Owner'ın 11 sekmelik tek yatay şeritte gördüğü Ayarlar'ı, 5 gruplu iki seviyeli
rota yapısına (`/settings/<grup>/<sayfa>`, Türkçe dizinler) ve gerçek bir ana sayfaya (hub)
dönüştürmek; 12 eski adresi veriden üretilen kalıcı yönlendirmelerle korumak; uzun
sayfaları katlanır bölümlerle kompaktlaştırmak; `org.privacy`'yi yöneticiye açıp denetim
izini yeni ve dar `org.audit` anahtarında kurucuda bırakmak.

**Architecture:** Tek doğru kaynak iki dosyaya ayrılır: `features/settings/ayar-rotalari.ts`
(metinsiz rota sözleşmesi — `router.tsx`, `guards.tsx` ve derin bağlantılar bunu **eager**
tüketir; giriş paketine yalnız ~1 KB girer) ve `features/settings/ayar-gruplari.ts`
(sözleşme + `messages.ts` metinlerinin birleşimi — kabuk, hub, şeritler, arama dizini bunu
**lazy** tüketir). `SettingsShell` konumunu URL'den türetir (`konumBul`), H1 = grup adı,
breadcrumb + iki şerit (≤5 + ≤3), mobilde grup şeridi yerine "‹ Ayarlar". Guard ağacı
DEĞİŞMEZ: `/settings/hesabim` (eski `/settings/profile`) `RequireStaff` DIŞINDA kalır;
`/settings` hub'ı `RequireStaff` içinde, `RequireNotAccounting` dışında. Sayfa içi
kompaktlık `components/ui/katlanir-bolum.tsx` (saf React, `aria-expanded` + `hidden`) ve
`bu-sayfada.tsx` bölüm listesiyle; kabuğun hash döngüsü katlı hedefi DOM üzerinden açar.
Güvenlik yüzeyi (Dalga 4) tek migration: `role_can` yeniden tanımı + `get_audit_entries`
ve iki RESTRICTIVE policy `org.audit`'e bağlanır; pgTAP negatifleri korunur.

**Tech Stack:** React 19 + react-router 7 (`NavLink`/`Link`/`Navigate`/`generatePath`) +
TanStack Query 5 + Tailwind v4 token'ları + lucide-react; vitest + Testing Library;
Playwright e2e; Supabase migrations + pgTAP (`npx -y supabase@2.116.0`). Yeni npm paketi YOK.

**Spec:** `docs/superpowers/specs/2026-09-06-g55-ayarlar-yeniden-tasarim-design.md`
(KARAR-016..023 spec sonunda). Bu plan spec'ten argüman üretir; uygulayıcı ikisini de okur.

## Global Constraints

- CLAUDE.md: yalnız yerel commit; tip `feat|fix|docs|test|refactor|chore` (İngilizce),
  gövde Türkçe; trailer `Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>`; dal `dev`;
  feature dalı YOK; push YOK (G55 kapanışında kullanıcı kararı).
- Her dalga KENDİ commit'iyle kapanır; her dalga sonunda çalışma ağacı temiz, tam doğrulama
  şeridi yeşil: `cd apps/web && npx tsc --noEmit && npm run lint && npx vitest run &&
  npm run build && npm run check:bundle`.
- Ekranda ham metin YOK — tüm yeni metinler `features/settings/messages.ts` (ya da ilgili
  feature'ın `messages.ts`'i) üzerinden. Ham hex / `[Npx]` / `dark:` / `bg-white` YOK
  (`tests/design-guard.test.ts`). Ekranda ham `<button>`/`<input>` YOK (yalnız `components/ui/`
  içinde serbest). `Badge` 5 tone'u kategori etiketi için KULLANILMAZ.
- Yeni `ui/` bileşeni `/dev/showcase`'e kaydedilir (`routes/dev/showcase.tsx` `SECTIONS`).
- **Bundle:** `router.tsx` / `guards.tsx` / `app-shell.tsx` / `sidebar.tsx` / `topbar.tsx` /
  `notification-bell.tsx` içine `features/settings/ayar-rotalari.ts` DIŞINDA hiçbir settings
  modülü (özellikle `messages.ts`, `ayar-gruplari.ts`, ikon) eager import EDİLMEZ. Bütçe
  260 KB gzip (`scripts/check-bundle-budget.mjs`); bugün 242.22 KB. Her dalgada ölçülür.
- Guard ağacı sözleşmesi (spec §6.2): `/settings/hesabim` + `/settings/profile` yönlendirmesi
  `RequireStaff` DIŞINDA; hub `RequireStaff` içinde `RequireNotAccounting` DIŞINDA; diğer 10
  sayfa + destek detayı + 11 eski-yol yönlendirmesi `RequireNotAccounting` İÇİNDE. Tek
  `Outlet` layout rotasına GEÇİLMEZ; her sayfa kendi içinde `<SettingsShell>` çağırır.
- Arama sözleşmesi (spec §7.1): mevcut `ayar-*` DOM çıpa id'leri AYNEN korunur.
- Ayar sayfalarının işlevi DEĞİŞMEZ (spec §9): kaydetme davranışı, dialoglar, RPC'ler aynen.
- Sidebar (`nav-items.ts`) DEĞİŞMEZ; `NavItem`'a `children` EKLENMEZ.
- Test komutları `apps/web` içinde: `cd e:/Proje/Kayıt/apps/web && npx vitest run <dosya>`.
  Sonnet `npm run build` KOŞMAZ; yalnız hedefli vitest + `npx tsc --noEmit`.
- Migration damgası dizindeki en büyükten (`20260905120000`) BÜYÜK: `20260908100000`.
  `role_can` **policy istisnası**dır (G40): üçlü revoke YAZILMAZ, `grant execute … to
  authenticated, anon` aynen; `get_audit_entries(jsonb)` create-or-replace sonrası mevcut
  ACL satırları (revoke public/anon/authenticated + grant authenticated) migration'da
  TEKRAR yazılır.

## Keşif kanıtı (2026-09-08 kod okuması — spec'e EK bulgular)

Spec'te olmayan, kart yazımında kaybolmaması gereken gerçekler:

1. **`guards.tsx:230-241` abonelik muafiyet listesi** (`SUBSCRIPTION_EXEMPT_PATHS` =
   `/settings/subscription|profile|privacy|support`, `SUBSCRIPTION_EXEMPT_PREFIXES` =
   `/settings/support/`) spec §6.1'in "değişen dosyalar" listesinde YOK. Yeni yollar
   eklenmezse süresi bitmiş okulun owner'ı KVKK/abonelik/destek/profil sayfalarına
   ulaşamaz; **eski yollar da listede KALMALI** — yönlendirme rotası
   `RequireActiveSubscription`'ın İÇİNDE olduğundan guard `<Navigate>` render edilmeden önce
   `/subscription-expired`'a atar. Çözüm: liste `ayar-rotalari.ts`'ten türetilir
   (`abonelikMuafYollar()` / `abonelikMuafOnekler()`), elle satır kalmaz.
2. **`payments_kisit_kapisi`** (`20260821100000:305-311`) da `org.privacy`'ye bağlı —
   spec §7.2 yalnız `invoices_kisit_kapisi`'nden söz ediyor; **ikisi birden** `org.audit`'e
   çevrilir (aynı KVKK kısıtlama özelliği, aynı gerekçe).
3. **`docs/route-redirects.md`** tüm rota yönlendirmelerinin kaydı (router.tsx yorumları ona
   atıf yapıyor) — 12 yeni satır eklenir.
4. **Alt bileşenlerin kendi `<h2>`'si var:** `OturumListesi`, `SistemdekiVerilerimBolumu`,
   `SablonDuzenleyici`, `KuralListesi`, `GuvenlikBolumu`. Katlanır bölüme sarılan üçü
   (`OturumListesi`, `SistemdekiVerilerimBolumu`, `SablonDuzenleyici`) çift başlık üretmesin
   diye `baslikGizli?: boolean` prop'u alır (yalnız kendi `<h2>`'sini atlar; başka davranış
   değişmez).
5. **Testlerin kabuk kalıbı:** 8 rota testi `createMemoryRouter`'a eski kardeş yolları
   (`/settings/members`, `/settings/profile` …) ekleyip sekme linklerine tıklıyor ve
   `SETTINGS_METIN.sekmeler.*` / `SETTINGS_METIN.baslik` ile başlık/link arıyor. Bu yüzden
   `sekmeler` bloğu Dalga 0'da SİLİNMEZ (Dalga 2'de kalkar); Dalga 1 yalnız yolları,
   Dalga 2 metin referanslarını günceller.
6. **`settings-bulletins.test.tsx:246-320`** "4 dokunuş senkron bekçisi" `settings-tabs.tsx`
   ve `index.tsx`'in ternary-spread stiline regex'le bağlı — Dalga 1'de SİLİNİR, yerine
   `tests/features/ayar-rotalari-bekci.test.ts` (c)(d)(e)(f) gelir.
7. **`kart-basligi-paritesi.test.ts`** globu `/src/routes/settings/*.tsx` (tek seviye) +
   `endsWith('/settings/privacy.tsx')` + eşik 77 — Dalga 0'da glob `**`, Dalga 1'de çıpa
   `/settings/kayit/kvkk.tsx` + eşik yeniden ölçülür (spec R3).
8. **`role_can` son tanımı** `20260816100000_g24_uyari_sema.sql:278-316` (31 anahtar;
   `summaries.view` SQL'de bilinçli YOK — `permissions-bekci.test.ts` notu). Yeni migration
   gövdeyi BİREBİR kopyalar, yalnız `org.privacy` satırını değiştirir ve `org.audit`
   satırını ekler.
9. **`get_audit_entries`** DEFINER, `(p jsonb)`, gövde `20260822120000:39-146`; KAPI 4 satırı
   `:93`. Create-or-replace ile yalnız o satır değişir.
10. **`erisim-kayitlari.tsx:49`** bileşen içi kapı `can('org.privacy')` → `org.audit`.
    `hukuki-metin-modal.tsx:44` `sahipMi = can('org.privacy')` AYNEN (admin artık sahip — K6).
11. **Evrak listesi** satır başına 8+ kontrol (`evrak-katalog-listesi.tsx:294-420`, her satır
    bir `Card` + tam form). `docs/audit/45:678` açık bulgu "kart yoğunluğu".
12. `PageHeader` (`components/ui/page-header.tsx`) tek başına kullanılabilir; breadcrumb'ı
    H1'in ÜSTÜNE koymak için `PageContainer` `title`'sız çağrılıp `PageHeader` elle render
    edilir (`h1-parite-guard` yalnız `routes/**`'ı tarar; boş `title=""` yasak, title'sız
    `PageContainer` serbest).

## Tasarım kararları (bu planın spec'e eklediği/netleştirdiği noktalar — onaya sunulur)

| # | Karar | Gerekçe |
|---|---|---|
| D-1 | Sözleşme İKİ dosya: `ayar-rotalari.ts` (metinsiz, eager-güvenli) + `ayar-gruplari.ts` (metinli, lazy). Spec'in tek `ayar-gruplari.ts`'i kavramsal olarak korunur; bölünme yalnız bundle içindir. | `router.tsx`/`guards.tsx`/`notification-bell.tsx` eager; `messages.ts` giriş paketine girmemeli (R5). |
| D-2 | Grup kökü (`/settings/okul` vb.) 404 kalmaz: veriden üretilen `GrupYonlendirmesi` grubun ilk erişilebilir sayfasına, yoksa hub'a yönlendirir. | Breadcrumb "Ayarlar › Okul" yazınca kullanıcı `/settings/okul`'u yazabilir; 4 rota, tek bileşen. |
| D-3 | Evrak satır yoğunluğu: her belge kartı varsayılan KAPALI (ad + zorunluluk pill + yenileme/son-teslim/tarama özeti + sıra/sil düğmeleri), "Düzenle" ile form açılır. Üç arama kaydına gerçek çıpa: liste başlığı (`ayar-belge-katalogu`) + başlığın altında 2 satırlık açıklama listesi (`ayar-belge-zorunluluk`, `ayar-belge-tarama-izni`). | G45 açık bulgusu; kaydetme semantiği (blur/anında) DEĞİŞMEZ, yalnız görünürlük. |
| D-4 | KVKK "Veri dışa aktarma ve silme" bilgi kartı da katlı (spec §5.4 tablosu 7 bölüm sayıyor, sayfada 8 var). Sayfa sırası: Güncel Durum → Tarihçe(katlı, çocuk bloğunda) → Veli Talepleri (açık) → Hukuki Metinler → Yeniden Onay → Saklama ve İmha → İşlem ve Erişim Kayıtları → Dışa aktarma notu (hepsi katlı). | Açık bölümler üstte; statik not en altta. |
| D-5 | Yönlendirme `search` + `hash`'i korur (`/settings/privacy#ayar-saklama` → `/settings/kayit/kvkk#ayar-saklama`). | Arama sonuçları ve yer imleri çıpa taşır. |
| D-6 | İkinci şerit (grup içi) görsel olarak ALT seviye: alt çizgili sekme (aktif `border-natural-accent`), birinci şerit mevcut segment/pill dili. | İki özdeş pill satırı üst üste hiyerarşiyi siler. |
| D-7 | Hub kartı: sol sütun grup adı (display font) + tek cümle, sağ sütun sayfa satırları (ad + açıklama + chevron); `md:grid-cols-4` (1+3). Grup adı bağlantı DEĞİL (tek tık = sayfa). | Spec §5.1 "tek tıkla hedef sayfa". |

---

## Dosya haritası

**Yeni**
- `apps/web/src/features/settings/ayar-rotalari.ts` — rota sözleşmesi (Dalga 0)
- `apps/web/src/features/settings/ayar-gruplari.ts` — metinli gruplar + yardımcılar (Dalga 0)
- `apps/web/tests/features/ayar-rotalari-bekci.test.ts` — sözleşme/rota/yönlendirme bekçisi (Dalga 0 → 1'de genişler)
- `apps/web/tests/features/ayar-gruplari.test.ts` — görünürlük/konum yardımcıları (Dalga 0)
- `apps/web/src/routes/settings/eski-rota-yonlendirmesi.tsx` — param/search/hash koruyan `<Navigate>` (Dalga 1)
- `apps/web/src/routes/settings/grup-yonlendirmesi.tsx` — grup kökü → ilk sayfa (Dalga 1)
- `apps/web/e2e/ayarlar-yonlendirme.spec.ts` — 12 eski adres dumanı (Dalga 1)
- `apps/web/src/features/settings/components/konum-cubugu.tsx` — breadcrumb (Dalga 2)
- `apps/web/src/features/settings/components/grup-seridi.tsx` (Dalga 2)
- `apps/web/src/features/settings/components/sayfa-seridi.tsx` (Dalga 2)
- `apps/web/src/features/settings/components/ayar-hub.tsx` (Dalga 2)
- `apps/web/tests/features/settings-shell.test.tsx`, `apps/web/tests/features/ayar-hub.test.tsx` (Dalga 2)
- `apps/web/src/components/ui/katlanir-bolum.tsx` + `apps/web/src/routes/dev/showcase/katlanir-bolum-section.tsx` + `apps/web/tests/ui/katlanir-bolum.test.tsx` (Dalga 3)
- `apps/web/src/features/settings/components/bu-sayfada.tsx` (Dalga 3)
- `supabase/migrations/20260908100000_g55_org_audit.sql` (Dalga 4)
- `docs/audit/55-ayarlar-yeniden-tasarim.md` (G-kapanışı, Fable yazar)

**Taşınan (`git mv`, Dalga 1)** — `apps/web/src/routes/settings/…`
| Eski | Yeni |
|---|---|
| `organization.tsx` | `okul/bilgiler.tsx` |
| `locations.tsx` | `okul/kampusler.tsx` |
| `members.tsx` | `okul/hesaplar.tsx` |
| `prereg.tsx` | `kayit/on-kayit.tsx` |
| `evrak.tsx` | `kayit/evrak.tsx` |
| `privacy.tsx` | `kayit/kvkk.tsx` |
| `bulletins.tsx` | `isleyis/gunluk-akis.tsx` |
| `attendance-alerts.tsx` | `isleyis/devamsizlik.tsx` |
| `subscription.tsx` | `abonelik/plan.tsx` |
| `support.tsx` | `abonelik/destek.tsx` |
| `support-detail.tsx` | `abonelik/destek-detay.tsx` |
| `profile.tsx` | `hesabim/profil.tsx` |

Test dosyaları taşınmaz (adları kalır); yalnız import yolları ve rotalar güncellenir.

**Değişen** — dalga başlığında listelenir.

**Silinen** — `features/settings/components/settings-tabs.tsx` (Dalga 2; kullanıcı onayı bu
plan onayıyla alınır — spec §6.1 "değiştirilir").

---

## Sözleşme — `ayar-rotalari.ts` (Dalga 0'da yazılır; sonraki her dalga buna yaslanır)

```ts
// apps/web/src/features/settings/ayar-rotalari.ts — G55 Dalga 0
// Ayarlar rota sözleşmesinin TEK doğru kaynağı (spec §6.1/§8.1, KARAR-023).
// METİN İÇERMEZ: router.tsx, guards.tsx ve derin bağlantı kaynakları (topbar,
// notification-bell) bu dosyayı EAGER tüketir; giriş paketine yalnız bu küçük
// modül girer, messages.ts/ayar-gruplari.ts girmez (spec R5). Metinli görünüm
// (ad/açıklama) ayar-gruplari.ts'te birleştirilir (lazy).
import type { PermissionKey } from '@shared/permissions';

export const AYARLAR_KOK = '/settings';
/** KARAR-017 — grup sayısı 5'i geçmez; yeni sayfa mevcut gruba girer. */
export const AYAR_GRUP_TAVANI = 5;
/** Sıra = iş sırası (kurulum → alım → işleyiş → ticari → kişisel), spec §3. */
export const GRUP_SLUGLARI = ['okul', 'kayit', 'isleyis', 'abonelik', 'hesabim'] as const;
export type GrupSlug = (typeof GRUP_SLUGLARI)[number];

export interface AyarRotasi {
  grup: GrupSlug;
  sayfa: string;
  rota: string;
  /** Kalıcı yönlendirme kaynağı (spec §4) — router bunlardan <Navigate> ÜRETİR. */
  eskiRota: string;
  /** Verilmezse herkes görür; verilirse usePermission ile süzülür. */
  izin?: PermissionKey;
  /** true → guard ağacında RequireStaff DIŞINDA (veli + muhasebe erişir), spec §6.2. */
  herkes?: true;
  /** true → RequireActiveSubscription muafiyeti (guards.tsx listesi buradan türer). */
  abonelikMuaf?: true;
  /** Alt rota deseni (ör. ':id'): şeritte NavLink end=false; yönlendirme + muafiyet öneki üretir. */
  altRota?: string;
}

export const AYAR_ROTALARI = [
  { grup: 'okul', sayfa: 'bilgiler', rota: '/settings/okul/bilgiler', eskiRota: '/settings/organization', izin: 'org.settings' },
  { grup: 'okul', sayfa: 'kampusler', rota: '/settings/okul/kampusler', eskiRota: '/settings/locations', izin: 'locations.manage' },
  { grup: 'okul', sayfa: 'hesaplar', rota: '/settings/okul/hesaplar', eskiRota: '/settings/members', izin: 'member.invite' },
  { grup: 'kayit', sayfa: 'on-kayit', rota: '/settings/kayit/on-kayit', eskiRota: '/settings/prereg', izin: 'lottery.manage' },
  { grup: 'kayit', sayfa: 'evrak', rota: '/settings/kayit/evrak', eskiRota: '/settings/evrak', izin: 'org.settings' },
  { grup: 'kayit', sayfa: 'kvkk', rota: '/settings/kayit/kvkk', eskiRota: '/settings/privacy', izin: 'org.privacy', abonelikMuaf: true },
  { grup: 'isleyis', sayfa: 'gunluk-akis', rota: '/settings/isleyis/gunluk-akis', eskiRota: '/settings/bulletins', izin: 'org.settings' },
  { grup: 'isleyis', sayfa: 'devamsizlik', rota: '/settings/isleyis/devamsizlik', eskiRota: '/settings/attendance-alerts', izin: 'org.settings' },
  { grup: 'abonelik', sayfa: 'plan', rota: '/settings/abonelik/plan', eskiRota: '/settings/subscription', izin: 'org.subscription', abonelikMuaf: true },
  { grup: 'abonelik', sayfa: 'destek', rota: '/settings/abonelik/destek', eskiRota: '/settings/support', izin: 'org.settings', abonelikMuaf: true, altRota: ':id' },
  { grup: 'hesabim', sayfa: 'profil', rota: '/settings/hesabim', eskiRota: '/settings/profile', herkes: true, abonelikMuaf: true },
] as const satisfies readonly AyarRotasi[];

type KimlikTuret<T> = T extends { grup: infer G extends string; sayfa: infer S extends string }
  ? `${G}/${S}`
  : never;
/** 'okul/kampusler' gibi TAM çiftler — çapraz eşleşme ('okul/kvkk') derlenmez. */
export type SayfaKimligi = KimlikTuret<(typeof AYAR_ROTALARI)[number]>;

export type IzinKontrol = (izin: PermissionKey) => boolean;

// Düzeltme (tsc): `as const satisfies` her kaydı KENDİ dar literal tipinde tutar
// (SayfaKimligi türetimi bunu GEREKTİRİR — bkz. yukarısı); bu yüzden `AYAR_ROTALARI`
// üzerinde doğrudan gezinip `altRota`/`herkes`/`abonelikMuaf` gibi bazı kayıtlarda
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
export function erisebilirMi(r: Pick<AyarRotasi, 'izin'>, can: IzinKontrol): boolean {
  return r.izin ? can(r.izin) : true;
}
/** Grubun ilk erişilebilir sayfası; hiçbiri yoksa null (hub'a düşülür). */
export function grupIlkRotasi(grup: GrupSlug, can: IzinKontrol): string | null {
  return grupRotalari(grup).find((r) => erisebilirMi(r, can))?.rota ?? null;
}
/** Tüm sayfalar içinde ilk erişilebilir olan; hesabim/profil her zaman erişilebilir. */
export function ilkErisilebilirRota(can: IzinKontrol): string {
  return ROTALAR.find((r) => erisebilirMi(r, can))?.rota ?? sayfaRotasi('hesabim/profil').rota;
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
/** Guard dalına göre eski→yeni çiftleri (alt rotalı sayfa iki çift üretir). */
export function eskiRotaYonlendirmeleri(dal: YonlendirmeDali): EskiRotaCifti[] {
  return ROTALAR.filter((r) => (dal === 'herkes') === Boolean(r.herkes)).flatMap((r) => {
    const ciftler: EskiRotaCifti[] = [{ eski: r.eskiRota, yeni: r.rota }];
    if (r.altRota) ciftler.push({ eski: `${r.eskiRota}/${r.altRota}`, yeni: `${r.rota}/${r.altRota}` });
    return ciftler;
  });
}
/** guards.tsx SUBSCRIPTION_EXEMPT_PATHS — yeni VE eski yollar (yönlendirme guard'ın içinde). */
export function abonelikMuafYollar(): string[] {
  return ROTALAR.filter((r) => r.abonelikMuaf).flatMap((r) => [r.rota, r.eskiRota]);
}
/** guards.tsx SUBSCRIPTION_EXEMPT_PREFIXES — alt rotalı muaf sayfalar. */
export function abonelikMuafOnekler(): string[] {
  return ROTALAR.filter((r) => r.abonelikMuaf && r.altRota).flatMap((r) => [`${r.rota}/`, `${r.eskiRota}/`]);
}
```

---

## Dalga 0 — Sözleşme + bekçiler (commit: `feat(g55): dalga 0 — ayar rota sözleşmesi ve bekçiler`)

Amaç: sonraki dört dalganın yaslanacağı sözleşme, metinler ve bekçi testleri. Router/kabuk
DOKUNULMAZ; uygulama davranışı bu commit'te değişmez.

### Görev 0.1: `ayar-rotalari.ts` + `ayar-gruplari.ts` + `messages.ts` grup metinleri

**Files:**
- Create: `apps/web/src/features/settings/ayar-rotalari.ts` (yukarıdaki "Sözleşme" bloğu BİREBİR)
- Create: `apps/web/src/features/settings/ayar-gruplari.ts`
- Modify: `apps/web/src/features/settings/messages.ts` (`gruplar` + `kabuk` blokları, `arama.konumAyraci`; `sekmeler` bloğu AYNEN KALIR — Dalga 2'de kalkar)

**Interfaces:**
- Consumes: `@shared/permissions` (`PermissionKey`), `SETTINGS_METIN`.
- Produces (Dalga 1-3 bunlara yaslanır):
  - `ayar-rotalari.ts`: `AYARLAR_KOK`, `AYAR_GRUP_TAVANI`, `GRUP_SLUGLARI`, `GrupSlug`, `AyarRotasi`,
    `AYAR_ROTALARI`, `SayfaKimligi`, `IzinKontrol`, `sayfaRotasi`, `sayfaKimligi`, `grupRotasi`,
    `grupRotalari`, `erisebilirMi`, `grupIlkRotasi`, `ilkErisilebilirRota`, `grupKokleri`,
    `AyarKonumu`, `konumBul`, `YonlendirmeDali`, `EskiRotaCifti`, `eskiRotaYonlendirmeleri`,
    `abonelikMuafYollar`, `abonelikMuafOnekler`.
  - `ayar-gruplari.ts`: `AyarSayfasi`, `AyarGrubu`, `AYAR_GRUPLARI`, `grupBul(slug)`,
    `gorunurGruplar(can)`, `sayfaBul(kimlik)`, `sayfaKonumMetni(kimlik)`.

- [ ] **Adım 1: `ayar-rotalari.ts`'i yaz** — "Sözleşme" bloğu birebir (yorumlar dâhil).

- [ ] **Adım 2: `messages.ts`'e metin bloklarını ekle** (`sekmeler` bloğundan HEMEN SONRA):

```ts
  // G55 Dalga 0 (spec §3, KARAR-016) — beş grup + on bir sayfa. Grup adı alt
  // sayfanın H1'idir (KARAR-018); sayfa adı grup içi şeritte ve hub satırında,
  // açıklama yalnız hub satırında görünür. Anahtarlar ayar-rotalari.ts'teki
  // `grup`/`sayfa` slug'larıyla BİREBİR (ayar-gruplari.ts bunları birleştirir;
  // eksik anahtar modül yüklenirken fırlatır, bekçi testi yakalar).
  gruplar: {
    okul: {
      ad: 'Okul',
      aciklama: 'Okulun kimliği, kampüsleri ve çalışanları.',
      sayfalar: {
        bilgiler: { ad: 'Okul Bilgileri', aciklama: 'Ad, şehir, adres, telefon ve logo.' },
        kampusler: { ad: 'Kampüsler', aciklama: 'Şubeler ve her şubeye atanan personel.' },
        hesaplar: { ad: 'Hesaplar ve Davetler', aciklama: 'Personel hesapları, roller ve davet bağlantıları.' },
      },
    },
    kayit: {
      ad: 'Kayıt ve Onaylar',
      aciklama: 'Başvurudan veli onayına kadar öğrenci alım süreci.',
      sayfalar: {
        'on-kayit': { ad: 'Ön Kayıt', aciklama: 'Ön kayıt formunun durumu ve erişim kodu.' },
        evrak: { ad: 'Evrak', aciklama: 'Kayıtta istenen belgeler ve zorunluluk düzeyleri.' },
        kvkk: { ad: 'KVKK ve Onaylar', aciklama: 'Rızalar, hukuki metinler, saklama süreleri ve veli talepleri.' },
      },
    },
    isleyis: {
      ad: 'Günlük İşleyiş',
      aciklama: 'Modüllerin veliye dönük günlük davranışı.',
      sayfalar: {
        'gunluk-akis': { ad: 'Günlük Akış', aciklama: 'Günlük bültende hangi bölümlerin yer alacağı.' },
        devamsizlik: { ad: 'Devamsızlık', aciklama: 'Devamsızlık uyarı kuralları ve mesaj şablonları.' },
      },
    },
    abonelik: {
      ad: 'Abonelik ve Destek',
      aciklama: 'Planın, talepler ve destek kayıtların.',
      sayfalar: {
        plan: { ad: 'Abonelik', aciklama: 'Mevcut plan, süre ve yükseltme talebi.' },
        destek: { ad: 'Destek', aciklama: 'Destek talepleri ve platform ekibiyle yazışma.' },
      },
    },
    hesabim: {
      ad: 'Hesabım',
      aciklama: 'Kişisel bilgilerin, güvenlik ve oturumların.',
      sayfalar: {
        profil: { ad: 'Profilim', aciklama: 'Ad, tema, iki aşamalı doğrulama ve oturumlar.' },
      },
    },
  },
  // G55 Dalga 0 — kabuk metinleri (breadcrumb + iki şerit + bölüm listesi).
  kabuk: {
    konum: 'Konum',
    grupSeridi: 'Ayar grupları',
    sayfaSeridi: 'Bu gruptaki sayfalar',
    buSayfada: 'Bu sayfada',
  },
```
  ve `arama` bloğuna `konumAyraci: '›',` ekle (`sekmeOneki` Dalga 1'e kadar KALIR).

- [ ] **Adım 3: `ayar-gruplari.ts`'i yaz:**

```ts
// apps/web/src/features/settings/ayar-gruplari.ts — G55 Dalga 0
// ayar-rotalari.ts sözleşmesi + messages.ts metinlerinin birleşimi. Kabuk,
// şeritler, hub ve arama dizini BURADAN okur (lazy — settings chunk'ında).
// router.tsx/guards.tsx bu dosyayı İTHAL ETMEZ (bkz. ayar-rotalari.ts başlığı).
import { SETTINGS_METIN } from './messages';
import {
  AYAR_ROTALARI,
  GRUP_SLUGLARI,
  erisebilirMi,
  grupRotasi,
  sayfaKimligi,
  type AyarRotasi,
  type GrupSlug,
  type IzinKontrol,
  type SayfaKimligi,
} from './ayar-rotalari';

export interface AyarSayfasi extends AyarRotasi {
  kimlik: SayfaKimligi;
  ad: string;
  aciklama: string;
}
export interface AyarGrubu {
  slug: GrupSlug;
  rota: string;
  ad: string;
  aciklama: string;
  sayfalar: AyarSayfasi[];
}

interface SayfaMetni {
  ad: string;
  aciklama: string;
}
function sayfaMetni(r: AyarRotasi): SayfaMetni {
  const metin = (SETTINGS_METIN.gruplar[r.grup].sayfalar as Record<string, SayfaMetni>)[r.sayfa];
  if (!metin) throw new Error(`ayar-gruplari: '${r.grup}/${r.sayfa}' için messages.ts gruplar metni yok`);
  return metin;
}

export const AYAR_GRUPLARI: readonly AyarGrubu[] = GRUP_SLUGLARI.map((slug) => ({
  slug,
  rota: grupRotasi(slug),
  ad: SETTINGS_METIN.gruplar[slug].ad,
  aciklama: SETTINGS_METIN.gruplar[slug].aciklama,
  sayfalar: AYAR_ROTALARI.filter((r) => r.grup === slug).map((r) => ({ ...r, kimlik: sayfaKimligi(r), ...sayfaMetni(r) })),
}));

export function grupBul(slug: GrupSlug): AyarGrubu {
  return AYAR_GRUPLARI.find((g) => g.slug === slug) as AyarGrubu;
}
/** İzinle süzülmüş gruplar; görünür sayfası kalmayan grup LİSTEDE YOK (spec §5.1 "ölü sekme kalmaz"). */
export function gorunurGruplar(can: IzinKontrol): AyarGrubu[] {
  return AYAR_GRUPLARI.map((g) => ({ ...g, sayfalar: g.sayfalar.filter((s) => erisebilirMi(s, can)) })).filter(
    (g) => g.sayfalar.length > 0,
  );
}
export function sayfaBul(kimlik: SayfaKimligi): AyarSayfasi {
  return AYAR_GRUPLARI.flatMap((g) => g.sayfalar).find((s) => s.kimlik === kimlik) as AyarSayfasi;
}
/** Arama sonucu satırı: "Okul › Kampüsler" (spec §7.1). */
export function sayfaKonumMetni(kimlik: SayfaKimligi): string {
  const sayfa = sayfaBul(kimlik);
  return `${grupBul(sayfa.grup).ad} ${SETTINGS_METIN.arama.konumAyraci} ${sayfa.ad}`;
}
```

- [ ] **Adım 4: Derle** — `npx tsc --noEmit` → hata yok.

**Kabul ölçütleri:**
- `npx tsc --noEmit` temiz; `npx eslint src/features/settings` temiz.
- `git diff --name-only` yalnız bu üç dosya.

### Görev 0.2: Sözleşme bekçisi + grup yardımcı testleri

**Files:**
- Create: `apps/web/tests/features/ayar-rotalari-bekci.test.ts`
- Create: `apps/web/tests/features/ayar-gruplari.test.ts`

**Interfaces:** Consumes Görev 0.1'in tüm dışa aktarımlarını; `@shared/permissions` `roleCan`, `@shared/roles` `Role`.

- [ ] **Adım 1: `ayar-rotalari-bekci.test.ts`'i yaz** (Dalga 1'de (c)-(g) bölümleri EKLENİR):

```ts
// apps/web/tests/features/ayar-rotalari-bekci.test.ts — G55 (spec R2/R3, KARAR-023)
// Ayar rota sözleşmesinin bekçisi. Dalga 0: (a) tavan, (b) tekillik/şema/12 çift.
// Dalga 1 ekler: (c) her rota router'da kayıtlı, (d) eski yol elle yazılmamış,
// (e) kaynakta eski literal kalmamış, (f) arama dizini ↔ sözleşme ↔ çıpa, (g) e2e duman senkron.
import { describe, it, expect } from 'vitest';
import { roleCan, type PermissionKey } from '@shared/permissions';
import type { Role } from '@shared/roles';
import {
  AYARLAR_KOK,
  AYAR_GRUP_TAVANI,
  AYAR_ROTALARI,
  GRUP_SLUGLARI,
  abonelikMuafOnekler,
  abonelikMuafYollar,
  eskiRotaYonlendirmeleri,
  grupIlkRotasi,
  grupKokleri,
  ilkErisilebilirRota,
  konumBul,
  sayfaRotasi,
} from '../../src/features/settings/ayar-rotalari';

const can = (rol: Role) => (izin: PermissionKey) => roleCan(rol, izin);

// Spec §4 tablosu — 12 satır, ELLE yazılı beklenti (sözleşme bunu üretmek zorunda).
const SPEC_TABLOSU = [
  ['/settings/organization', '/settings/okul/bilgiler'],
  ['/settings/locations', '/settings/okul/kampusler'],
  ['/settings/members', '/settings/okul/hesaplar'],
  ['/settings/prereg', '/settings/kayit/on-kayit'],
  ['/settings/evrak', '/settings/kayit/evrak'],
  ['/settings/privacy', '/settings/kayit/kvkk'],
  ['/settings/bulletins', '/settings/isleyis/gunluk-akis'],
  ['/settings/attendance-alerts', '/settings/isleyis/devamsizlik'],
  ['/settings/subscription', '/settings/abonelik/plan'],
  ['/settings/support', '/settings/abonelik/destek'],
  ['/settings/support/:id', '/settings/abonelik/destek/:id'],
  ['/settings/profile', '/settings/hesabim'],
] as const;

describe('(a) grup tavanı (KARAR-017)', () => {
  it('grup sayısı 5 ve tavanı aşmıyor', () => {
    expect(AYAR_GRUP_TAVANI).toBe(5);
    expect(GRUP_SLUGLARI.length).toBeLessThanOrEqual(AYAR_GRUP_TAVANI);
  });
  it('her grubun en az bir sayfası var (boş grup yok)', () => {
    for (const g of GRUP_SLUGLARI) expect(AYAR_ROTALARI.some((r) => r.grup === g)).toBe(true);
  });
});

describe('(b) rota şeması ve tekillik', () => {
  it('rota/eskiRota tekil, /settings/ ile başlıyor, kümeler kesişmiyor', () => {
    const rotalar = AYAR_ROTALARI.map((r) => r.rota);
    const eskiler = AYAR_ROTALARI.map((r) => r.eskiRota);
    expect(new Set(rotalar).size).toBe(rotalar.length);
    expect(new Set(eskiler).size).toBe(eskiler.length);
    expect(rotalar.filter((r) => eskiler.includes(r))).toEqual([]);
    for (const r of AYAR_ROTALARI) {
      expect(r.rota.startsWith(`${AYARLAR_KOK}/`)).toBe(true);
      expect(r.eskiRota.startsWith(`${AYARLAR_KOK}/`)).toBe(true);
    }
  });
  it('çok sayfalı grup /settings/<grup>/<sayfa>, tek sayfalı grup /settings/<grup> (KARAR-020)', () => {
    for (const r of AYAR_ROTALARI) {
      const grupSayfaSayisi = AYAR_ROTALARI.filter((x) => x.grup === r.grup).length;
      expect(r.rota).toBe(grupSayfaSayisi === 1 ? `${AYARLAR_KOK}/${r.grup}` : `${AYARLAR_KOK}/${r.grup}/${r.sayfa}`);
    }
    expect(grupKokleri()).toEqual(['okul', 'kayit', 'isleyis', 'abonelik']);
  });
  it('yalnız hesabim/profil herkese açık ve izinsiz; diğer her sayfa izinli', () => {
    for (const r of AYAR_ROTALARI) {
      if (r.grup === 'hesabim') {
        expect(r.herkes).toBe(true);
        expect(r.izin).toBeUndefined();
      } else {
        expect(r.herkes).toBeUndefined();
        expect(r.izin).toBeDefined();
      }
    }
  });
  it('spec §4 tablosu: 12 eski→yeni çifti veriden üretiliyor (elle 12 satır YOK)', () => {
    const uretilen = [...eskiRotaYonlendirmeleri('herkes'), ...eskiRotaYonlendirmeleri('personel')].map((c) => [c.eski, c.yeni]);
    expect(uretilen).toHaveLength(SPEC_TABLOSU.length);
    for (const [eski, yeni] of SPEC_TABLOSU) expect(uretilen).toContainEqual([eski, yeni]);
    expect(eskiRotaYonlendirmeleri('herkes')).toEqual([{ eski: '/settings/profile', yeni: '/settings/hesabim' }]);
  });
  it('abonelik muafiyeti: guards.tsx listesinin dört sayfası, yeni VE eski yollarıyla', () => {
    expect(abonelikMuafYollar().sort()).toEqual(
      [
        '/settings/abonelik/plan', '/settings/subscription',
        '/settings/hesabim', '/settings/profile',
        '/settings/kayit/kvkk', '/settings/privacy',
        '/settings/abonelik/destek', '/settings/support',
      ].sort(),
    );
    expect(abonelikMuafOnekler().sort()).toEqual(['/settings/abonelik/destek/', '/settings/support/'].sort());
  });
});

describe('konum ve erişim yardımcıları', () => {
  it('konumBul: tam yol, sondaki eğik çizgi, alt rota öneki, bilinmeyen yol', () => {
    expect(konumBul('/settings/okul/kampusler')?.sayfa.sayfa).toBe('kampusler');
    expect(konumBul('/settings/okul/kampusler/')?.sayfa.sayfa).toBe('kampusler');
    expect(konumBul('/settings/abonelik/destek/tk-1')?.sayfa.sayfa).toBe('destek');
    expect(konumBul('/settings/hesabim')?.grup).toBe('hesabim');
    expect(konumBul('/settings')).toBeNull();
    expect(konumBul('/settings/okul')).toBeNull();
    expect(konumBul('/settings/organization')).toBeNull();
  });
  it('ilkErisilebilirRota rol bazında', () => {
    expect(ilkErisilebilirRota(can('owner'))).toBe('/settings/okul/bilgiler');
    expect(ilkErisilebilirRota(can('admin'))).toBe('/settings/okul/bilgiler');
    expect(ilkErisilebilirRota(can('teacher'))).toBe('/settings/hesabim');
    expect(ilkErisilebilirRota(can('accounting'))).toBe('/settings/hesabim');
    expect(ilkErisilebilirRota(can('parent'))).toBe('/settings/hesabim');
  });
  it('grupIlkRotasi: admin abonelik grubunda plan yok → destek; teacher okul → null', () => {
    expect(grupIlkRotasi('abonelik', can('owner'))).toBe('/settings/abonelik/plan');
    expect(grupIlkRotasi('abonelik', can('admin'))).toBe('/settings/abonelik/destek');
    expect(grupIlkRotasi('okul', can('teacher'))).toBeNull();
  });
  it('sayfaRotasi tip düzeyinde yalnız gerçek çiftleri kabul eder', () => {
    expect(sayfaRotasi('okul/kampusler').eskiRota).toBe('/settings/locations');
    // @ts-expect-error — çapraz eşleşme (okul grubunda kvkk yok) DERLENMEZ; tsc bunu doğrular.
    expect(sayfaRotasi('okul/kvkk')).toBeUndefined();
  });
});
```

- [ ] **Adım 2: `ayar-gruplari.test.ts`'i yaz:**

```ts
// apps/web/tests/features/ayar-gruplari.test.ts — G55 Dalga 0
import { describe, it, expect } from 'vitest';
import { roleCan, type PermissionKey } from '@shared/permissions';
import type { Role } from '@shared/roles';
import { AYAR_ROTALARI, GRUP_SLUGLARI } from '../../src/features/settings/ayar-rotalari';
import { AYAR_GRUPLARI, gorunurGruplar, grupBul, sayfaKonumMetni } from '../../src/features/settings/ayar-gruplari';
import { SETTINGS_METIN } from '../../src/features/settings/messages';

const can = (rol: Role) => (izin: PermissionKey) => roleCan(rol, izin);
const kimlikler = (rol: Role) => gorunurGruplar(can(rol)).flatMap((g) => g.sayfalar.map((s) => s.kimlik));

describe('AYAR_GRUPLARI — sözleşme × metin birleşimi', () => {
  it('her rota bir grupta, ad/açıklama dolu, sıra sözleşmeyle aynı', () => {
    const duz = AYAR_GRUPLARI.flatMap((g) => g.sayfalar);
    expect(duz.map((s) => s.rota)).toEqual(AYAR_ROTALARI.map((r) => r.rota));
    for (const s of duz) {
      expect(s.ad.trim()).not.toBe('');
      expect(s.aciklama.trim()).not.toBe('');
    }
    expect(AYAR_GRUPLARI.map((g) => g.slug)).toEqual([...GRUP_SLUGLARI]);
    for (const g of AYAR_GRUPLARI) expect(g.ad).toBe(SETTINGS_METIN.gruplar[g.slug].ad);
  });
});

describe('gorunurGruplar — rol bazında (Dalga 4 sonrası admin listesine kvkk eklenir)', () => {
  it('owner 5 grup / 11 sayfa', () => {
    expect(gorunurGruplar(can('owner'))).toHaveLength(5);
    expect(kimlikler('owner')).toHaveLength(11);
  });
  it('admin: abonelik/plan ve kayit/kvkk (org.privacy henüz owner-only) YOK', () => {
    const k = kimlikler('admin');
    expect(k).not.toContain('abonelik/plan');
    expect(k).not.toContain('kayit/kvkk');
    expect(k).toContain('abonelik/destek');
    expect(gorunurGruplar(can('admin'))).toHaveLength(5);
  });
  it.each(['teacher', 'accounting', 'parent'] as const)('%s yalnız hesabim grubunu görür', (rol) => {
    const gruplar = gorunurGruplar(can(rol));
    expect(gruplar.map((g) => g.slug)).toEqual(['hesabim']);
    expect(kimlikler(rol)).toEqual(['hesabim/profil']);
  });
});

describe('sayfaKonumMetni', () => {
  it('"Okul › Kampüsler" biçimi', () => {
    expect(sayfaKonumMetni('okul/kampusler')).toBe(`Okul ${SETTINGS_METIN.arama.konumAyraci} Kampüsler`);
    expect(sayfaKonumMetni('hesabim/profil')).toBe(`Hesabım ${SETTINGS_METIN.arama.konumAyraci} Profilim`);
    expect(grupBul('kayit').ad).toBe('Kayıt ve Onaylar');
  });
});
```

- [ ] **Adım 3: Koş** — `npx vitest run tests/features/ayar-rotalari-bekci.test.ts tests/features/ayar-gruplari.test.ts` → hepsi PASS; `npx tsc --noEmit` temiz (`@ts-expect-error` satırı gerçekten bir hatayı bastırıyor; tsc "Unused '@ts-expect-error'" DEMİYOR).

**Kabul ölçütleri:**
- İki test dosyası PASS; kanıt: komut + "Tests N passed" satırı.
- `npx tsc --noEmit` temiz.

### Görev 0.3: `kart-basligi-paritesi` globunu derinleştir (spec R3 ön adımı)

**Files:**
- Modify: `apps/web/tests/features/kart-basligi-paritesi.test.ts:56` (`'/src/routes/settings/*.tsx'` → `'/src/routes/settings/**/*.tsx'`; üstüne yorum: "G55 Dalga 0 — Dalga 1'de dosyalar grup klasörlerine taşınır; tek seviyeli desen sahte-yeşile düşerdi — G35 AP1 admin/organizations emsali").

- [ ] **Adım 1: Deseni değiştir; eşik (77) ve `'/settings/privacy.tsx'` çıpası bu dalgada AYNEN kalır** (dosyalar henüz taşınmadı).
- [ ] **Adım 2: Koş** — `npx vitest run tests/features/kart-basligi-paritesi.test.ts` → PASS.

**Kabul ölçütleri:** test PASS; diff yalnız glob satırı + yorum.

### Dalga 0 kapanışı (Fable)
- [ ] Opus denetimi: `git diff --name-only` = {ayar-rotalari.ts, ayar-gruplari.ts, messages.ts, 2 yeni test, kart-basligi test}.
- [ ] Fable: `npx tsc --noEmit && npm run lint && npx vitest run && npm run build && npm run check:bundle` → hepsi yeşil; bundle ölçümü değişmemeli (yeni modüller henüz eager ithal edilmedi).
- [ ] Commit: `feat(g55): dalga 0 — ayar rota sözleşmesi, grup metinleri ve bekçiler`

---

## Dalga 1 — Rota ağacı + 12 yönlendirme + derin bağlantılar (commit: `feat(g55): dalga 1 — gruplu rota ağacı, kalıcı yönlendirmeler, derin bağlantılar`)

Amaç: adres katmanı tek seferde tutarlı. Bu dalganın sonunda tüm sayfalar YENİ adreslerde
yaşar, 12 eski adres yönlendirir, kabuk henüz eski sekme şeridini (yeni hedeflerle) gösterir.

### Görev 1.1: Dosya taşıma + router + yönlendirme bileşenleri + guards

**Files:**
- Move (`git mv`, "Dosya haritası" tablosu): 12 dosya → `routes/settings/<grup>/<sayfa>.tsx`;
  her taşınan dosyada göreli importlar bir seviye derinleşir (`'../../features/…'` →
  `'../../../features/…'`, `'../../components/…'` → `'../../../components/…'`, `'../../hooks/…'` →
  `'../../../hooks/…'`, `'../../lib/…'` → `'../../../lib/…'`). Başlık yorumlarındaki eski
  rota adları `(eski /settings/x)` notuyla güncellenir — yalnız yorum.
- Create: `apps/web/src/routes/settings/eski-rota-yonlendirmesi.tsx`
- Create: `apps/web/src/routes/settings/grup-yonlendirmesi.tsx`
- Modify: `apps/web/src/routes/router.tsx` (lazy import yolları; :427, :454, :535-570 blokları)
- Modify: `apps/web/src/routes/guards.tsx:230-241` (liste türetilir)
- Modify: `apps/web/src/routes/settings/index.tsx` (ternary zinciri → `ilkErisilebilirRota`)

**Interfaces:**
- Consumes: `ayar-rotalari.ts` (`eskiRotaYonlendirmeleri`, `grupKokleri`, `grupRotasi`,
  `grupIlkRotasi`, `abonelikMuafYollar`, `abonelikMuafOnekler`, `ilkErisilebilirRota`, `AYARLAR_KOK`).
- Produces: `EskiRotaYonlendirmesi({ hedef })`, `GrupYonlendirmesi({ grup })` bileşenleri;
  router'daki 12 literal `path:` satırı (bekçi (c) bunları arar).

- [ ] **Adım 1: `git mv` ile 12 dosyayı taşı** (dizinleri `okul/ kayit/ isleyis/ abonelik/ hesabim/` oluştur), importları düzelt, `npx tsc --noEmit` ile derle.

- [ ] **Adım 2: `eski-rota-yonlendirmesi.tsx`:**

```tsx
// routes/settings/eski-rota-yonlendirmesi.tsx — G55 Dalga 1 (KARAR-023, spec R2).
// router.tsx'in ayar-rotalari.ts `eskiRotaYonlendirmeleri()` listesinden ÜRETTİĞİ
// kalıcı yönlendirme öğesi. `generatePath` ':id' gibi alt-rota parametrelerini
// hedefe taşır; search + hash KORUNUR (D-5: arama sonuçları ve yer imleri
// `#ayar-*` çıpası taşır). Eager import edilir — yalnız react-router'a bağlıdır,
// giriş paketine ek yük yok.
import { Navigate, generatePath, useLocation, useParams } from 'react-router';

export function EskiRotaYonlendirmesi({ hedef }: { hedef: string }) {
  const params = useParams();
  const { search, hash } = useLocation();
  const pathname = generatePath(hedef, params as Record<string, string>);
  return <Navigate to={{ pathname, search, hash }} replace />;
}
```

- [ ] **Adım 3: `grup-yonlendirmesi.tsx`:**

```tsx
// routes/settings/grup-yonlendirmesi.tsx — G55 Dalga 1 (plan D-2). Grup kökü
// (/settings/okul gibi) sayfa değildir; rolün o gruptaki ilk erişilebilir
// sayfasına, hiçbiri yoksa hub'a (/settings) yönlendirir. usePermission
// eager grafikte zaten var (sidebar), ek yük yok.
import { Navigate } from 'react-router';
import { usePermission } from '../../hooks/use-permission';
import { AYARLAR_KOK, grupIlkRotasi, type GrupSlug } from '../../features/settings/ayar-rotalari';

export function GrupYonlendirmesi({ grup }: { grup: GrupSlug }) {
  const { can } = usePermission();
  return <Navigate to={grupIlkRotasi(grup, can) ?? AYARLAR_KOK} replace />;
}
```

- [ ] **Adım 4: `router.tsx`** — lazy import yollarını yeni dosyalara çevir (bileşen adları
  AYNEN kalır: `OrganizationSettingsPage`, `MembersSettingsPage` … — testler bunları default
  import eder, isim değiştirmek gereksiz diff). Üst-seviye importlara ekle:

```tsx
import { EskiRotaYonlendirmesi } from './settings/eski-rota-yonlendirmesi';
import { GrupYonlendirmesi } from './settings/grup-yonlendirmesi';
import { eskiRotaYonlendirmeleri, grupKokleri, grupRotasi } from '../features/settings/ayar-rotalari';
```
  Üç blok:

```tsx
// (1) :427 — AppShell'in DOĞRUDAN çocuğu (RequireStaff DIŞI — veli + muhasebe erişir, spec §6.2):
{ path: '/settings/hesabim', element: suspended(<ProfileSettingsPage />) },
// G55 — eski /settings/profile AYNI dalda yönlendirir (guard davranışı değişmesin).
...eskiRotaYonlendirmeleri('herkes').map(({ eski, yeni }) => ({
  path: eski,
  element: <EskiRotaYonlendirmesi hedef={yeni} />,
})),

// (2) :454 — RequireStaff içi, RequireNotAccounting DIŞI: değişmez (Dalga 2'de hub olur)
{ path: '/settings', element: suspended(<SettingsIndexPage />) },

// (3) :535-570 — RequireNotAccounting içi; eski 11 satırın YERİNE:
{ path: '/settings/okul/bilgiler', element: suspended(<OrganizationSettingsPage />) },
{ path: '/settings/okul/kampusler', element: suspended(<LocationsSettingsPage />) },
{ path: '/settings/okul/hesaplar', element: suspended(<MembersSettingsPage />) },
{ path: '/settings/kayit/on-kayit', element: suspended(<PreregSettingsPage />) },
{ path: '/settings/kayit/evrak', element: suspended(<EvrakSettingsPage />) },
{ path: '/settings/kayit/kvkk', element: suspended(<PrivacySettingsPage />) },
{ path: '/settings/isleyis/gunluk-akis', element: suspended(<BulletinSettingsPage />) },
{ path: '/settings/isleyis/devamsizlik', element: suspended(<AttendanceAlertsSettingsPage />) },
{ path: '/settings/abonelik/plan', element: suspended(<SubscriptionSettingsPage />) },
{ path: '/settings/abonelik/destek', element: suspended(<SupportSettingsPage />) },
{ path: '/settings/abonelik/destek/:id', element: suspended(<SupportDetailSettingsPage />) },
// G55 D-2 — grup kökleri (hesabim hariç: onun kökü sayfanın kendisi) ilk erişilebilir sayfaya.
...grupKokleri().map((grup) => ({ path: grupRotasi(grup), element: <GrupYonlendirmesi grup={grup} /> })),
// G55 KARAR-023 — 11 eski personel yolu VERİDEN üretilir; elle satır YOK (spec R2 #1).
...eskiRotaYonlendirmeleri('personel').map(({ eski, yeni }) => ({
  path: eski,
  element: <EskiRotaYonlendirmesi hedef={yeni} />,
})),
```
  Mevcut yorum blokları (G16/G20/G23/G24/G30/G37/G45 gerekçeleri) tek bir "G55 — Ayarlar grup
  rotaları; tarihçe docs/route-redirects.md" yorumuna sadeleştirilir.

- [ ] **Adım 5: `guards.tsx:230-241`:**

```ts
import { abonelikMuafOnekler, abonelikMuafYollar } from '../features/settings/ayar-rotalari';
// G55 Dalga 1 — ayarlar muafiyetleri ayar-rotalari.ts `abonelikMuaf` bayrağından
// TÜRETİLİR (yeni + eski yol: eski yolun <Navigate>'i bu guard'ın İÇİNDE render
// edilir, listede olmasa guard önce /subscription-expired'a atardı). Eski
// gerekçeler (privacy: set_consent ÜÇ KAPI'sız; support: open/reply ÜÇ KAPI'sız;
// subscription/profile: owner durumu görebilsin, çıkış yapabilsin) AYNEN geçerli.
const SUBSCRIPTION_EXEMPT_PATHS = ['/subscription-expired', ...abonelikMuafYollar()];
const SUBSCRIPTION_EXEMPT_PREFIXES = abonelikMuafOnekler();
```
  `ayar-rotalari.ts` metinsizdir; `guards.tsx` eager kalır, bundle etkisi ~1 KB (ölçülür).

- [ ] **Adım 6: `routes/settings/index.tsx`** — ternary zinciri ve `locations.manage` ölü dalı (spec §7.4) kaldırılır:

```tsx
import { Navigate } from 'react-router';
import { usePermission } from '../../hooks/use-permission';
import { ilkErisilebilirRota } from '../../features/settings/ayar-rotalari';

// routes/settings/index.tsx — G55 Dalga 1: çıplak /settings rolün ilk erişilebilir
// ayar sayfasına yönlendirir (sözleşme sırası: okul → kayıt → işleyiş → abonelik →
// hesabım). Dalga 2'de gerçek hub sayfası olur; tek-gruplu roller yönlenmeye devam eder.
export default function SettingsIndexPage() {
  const { can } = usePermission();
  return <Navigate to={ilkErisilebilirRota(can)} replace />;
}
```

- [ ] **Adım 7: `npx tsc --noEmit`** temiz; `npx vitest run tests/appshell-lazy-guard.test.ts tests/h1-parite-guard.test.ts` PASS.

**Kabul ölçütleri:**
- `git status` 12 dosyayı `renamed:` gösterir (git benzerlik ≥ %90 — içerik yalnız import yolu değişti).
- `router.tsx`'te `path: '/settings/organization'` … 11 eski literal YOK; `eskiRotaYonlendirmeleri('herkes')` ve `('personel')` çağrıları VAR; 12 yeni literal VAR.
- `router.tsx` üst-seviye importlarında settings'ten yalnız `ayar-rotalari` ve iki yönlendirme bileşeni; `messages`/`ayar-gruplari`/ikon YOK.
- `guards.tsx`'te elle yazılı `/settings/...` literal YOK.

### Görev 1.2: Sekme şeridi hedefleri + arama dizini yeni sözleşmeye

**Files:**
- Modify: `apps/web/src/features/settings/components/settings-tabs.tsx` (`to:` literal'leri → `sayfaRotasi('…').rota`; `end: false` → `!sayfaRotasi('abonelik/destek').altRota`; etiketler `SETTINGS_METIN.sekmeler.*` AYNEN)
- Modify: `apps/web/src/features/settings/ayar-dizini.ts`
- Modify: `apps/web/src/features/settings/components/settings-shell.tsx` (yalnız sonuç satırı: `Sekme: X` → `konum`)
- Modify: `apps/web/src/features/settings/messages.ts` (`arama.sekmeOneki` KALDIR)

**Interfaces:**
- Produces: `AyarKaydi { cipa; sayfa: SayfaKimligi; izin?; ad; aciklama }`,
  `AramaSonucu extends AyarKaydi { rota: string; konum: string }`,
  `aramaEslesenler(sorgu, can): AramaSonucu[]`.

- [ ] **Adım 1: `ayar-dizini.ts`** — arayüz:

```ts
import type { PermissionKey } from '@shared/permissions';
import { SETTINGS_METIN } from './messages';
import { erisebilirMi, sayfaRotasi, type SayfaKimligi } from './ayar-rotalari';
import { sayfaKonumMetni } from './ayar-gruplari';

export interface AyarKaydi {
  /** Hedef sayfadaki DOM çıpası (id) — arama sonucu tıklanınca kaydırılır. KORUNUR (spec §7.1). */
  cipa: string;
  /** Sözleşmedeki sayfa ('okul/kampusler'); rota ve konum metni BURADAN türer. */
  sayfa: SayfaKimligi;
  /** Verilmezse SAYFANIN izni geçerlidir; verilirse sayfanınkinden DAR olabilir (ör. org.audit). */
  izin?: PermissionKey;
  ad: string;
  aciklama: string;
}
export interface AramaSonucu extends AyarKaydi {
  rota: string;
  konum: string;
}
export const AYAR_DIZINI: AyarKaydi[] = [ /* 39 kayıt — aşağıdaki eşleme (G55 DÜZELTME TURU 1: plan 38 diyordu, gerçek sayım 39) */ ];

export function aramaEslesenler(sorgu: string, izinKontrol: (izin: PermissionKey) => boolean): AramaSonucu[] {
  const aranan = sorgu.trim().toLocaleLowerCase('tr');
  if (!aranan) return [];
  return AYAR_DIZINI.filter((ayar) => erisebilirMi({ izin: ayar.izin ?? sayfaRotasi(ayar.sayfa).izin }, izinKontrol))
    .filter((ayar) => ayar.ad.toLocaleLowerCase('tr').includes(aranan) || ayar.aciklama.toLocaleLowerCase('tr').includes(aranan))
    .map((ayar) => ({ ...ayar, rota: sayfaRotasi(ayar.sayfa).rota, konum: sayfaKonumMetni(ayar.sayfa) }));
}
```
  39 kayıtta `rota` + `sekme` + (sayfa izniyle AYNI olan) `izin` alanları SİLİNİR, `sayfa` eklenir:

| Eski `rota` | `sayfa` |
|---|---|
| `/settings/members` | `'okul/hesaplar'` |
| `/settings/privacy` | `'kayit/kvkk'` |
| `/settings/organization` | `'okul/bilgiler'` |
| `/settings/locations` | `'okul/kampusler'` |
| `/settings/bulletins` | `'isleyis/gunluk-akis'` |
| `/settings/attendance-alerts` | `'isleyis/devamsizlik'` |
| `/settings/prereg` | `'kayit/on-kayit'` |
| `/settings/evrak` | `'kayit/evrak'` |
| `/settings/profile` | `'hesabim/profil'` |
| `/settings/support` | `'abonelik/destek'` |
| `/settings/subscription` | `'abonelik/plan'` |

  `ayar-on-kayit-durum` kaydının "Ekran SALT-OKUNUR" yorumu düzeltilir (spec §7.4: kod
  `savePreregSettings` + `yeniKodMutation` ile yazıyor) — açıklama metni değişmez.
  Dosya başındaki "eager/lazy" yorumu güncellenir: settings kabuğu lazy; cross-feature
  messages import yasağı AYNEN (ayar-gruplari'nden import serbest — aynı feature).

- [ ] **Adım 2: `settings-shell.tsx`** sonuç satırı: `{SETTINGS_METIN.arama.sekmeOneki}: {ayar.sekme}` → `{ayar.konum}`; `sonucSec` `ayar.rota` kullanmaya devam eder (artık `AramaSonucu`).

- [ ] **Adım 3: `settings-tabs.tsx`** — 11 `to:` değeri `sayfaRotasi('<kimlik>').rota`; sıra/etiket/izin DEĞİŞMEZ (Dalga 2'de dosya silinir).

- [ ] **Adım 4:** `npx tsc --noEmit`; `npx vitest run tests/routes/settings-support.test.tsx` (kayit?.sekme satırı Görev 1.4'te güncellenir — burada kırmızı olması beklenir, 1.4'te yeşile döner).

**Kabul ölçütleri:** `ayar-dizini.ts`'te `rota:` ve `sekme:` alanı KALMAZ (`grep -c "rota: '" ayar-dizini.ts` = 0); 39 kayıt sayısı korunur (`grep -c "cipa: '"` = 39) — **DÜZELTME TURU 1, 2026-09-08:** plandaki asıl sayım hatalıydı (38), ölçüm 39'u doğruladı; kayıt silinmedi.

### Görev 1.3: Yedi derin bağlantı

**Files:** (her biri `sayfaRotasi('…').rota` ile)
- `apps/web/src/components/layout/topbar.tsx:266` → `'hesabim/profil'`
- `apps/web/src/components/layout/notification-bell.tsx:66,74,77` → `'kayit/kvkk'`, `'abonelik/destek'` ×2
- `apps/web/src/routes/dashboard.tsx:430` → `'abonelik/plan'`
- `apps/web/src/routes/classes/detail.tsx:255` → `'okul/hesaplar'`
- `apps/web/src/routes/subscription-expired.tsx:141` → `'abonelik/plan'`
- `apps/web/src/features/dashboard/components/dikkat-gerektirenler.tsx:36` → `'kayit/kvkk'`
- `apps/web/src/features/lottery/components/aday-karti.tsx:247` → `'hesabim/profil'`

- [ ] **Adım 1:** Yedi dosyada literal → `sayfaRotasi(...)`. `topbar.tsx`/`notification-bell.tsx` eager: import yalnız `ayar-rotalari` (metinsiz).
- [ ] **Adım 2:** `npx tsc --noEmit`.

**Kabul ölçütleri:** `grep -rn "'/settings/" src --include=*.tsx --include=*.ts | grep -v "features/settings/ayar-rotalari.ts\|routes/router.tsx\|^\s*//"` → yalnız yorum satırları (bekçi (e) bunu kalıcı kılar).

### Görev 1.4: Testler + e2e duman + belgeler

**Files:**
- Modify (8 rota testi; `initialEntries` + kardeş yollar + import yolu; metin referansları DEĞİŞMEZ):
  `tests/routes/settings-{organization,locations,members,prereg,evrak,privacy,bulletins,attendance-alerts,subscription,support,support-detail,profile}.test.tsx`
  (12 dosya — hepsi taşınan sayfayı import eder). Kardeş yol tablosu: eski → yeni (spec §4).
  `settings-support.test.tsx:182` href `/settings/abonelik/destek`; `:334` `kayit?.sekme` → `kayit?.konum` = `sayfaKonumMetni('abonelik/destek')`.
- Modify (koşullu, href/rota iddiaları): `tests/routes/guards.test.tsx` (:502 `/settings/hesabim`; :637-649 + :720-738 yeni yollar EKLENİR, eskiler KALIR — ikisi de muaf), `tests/ui/layout.test.tsx:727,1044`, `tests/routes/dashboard.test.tsx:372,582,1004`, `tests/routes/classes-detail.test.tsx:362`, `tests/routes/subscription-expired.test.tsx`, `tests/ui/kabuk-bildirim.test.tsx:188,195,246,253`, `tests/features/dikkat-href-senkron.test.tsx:99`, `tests/routes/lottery-application-sihirbaz.test.tsx`.
- Modify: `tests/routes/settings-bulletins.test.tsx:243-320` — "4 dokunuş senkron bekçisi" describe bloğu SİLİNİR (yerine bekçi (c)/(f)); `readFileSync/path/fileURLToPath` importları kullanılmıyorsa kaldırılır.
- Modify: `tests/features/kart-basligi-paritesi.test.ts` — çıpa `'/settings/kayit/kvkk.tsx'`; eşik sahte-üst-sınır yöntemiyle (9999 → AssertionError "expected N") YENİDEN ÖLÇÜLÜR (yeni dosyalar: eski-rota-yonlendirmesi, grup-yonlendirmesi → ≥79 beklenir; ölçülen yazılır).
- Modify: `tests/features/ayar-rotalari-bekci.test.ts` — (c)(d)(e)(f)(g) EKLENİR (aşağıda).
- Create: `apps/web/e2e/ayarlar-yonlendirme.spec.ts`
- Modify: `apps/web/e2e/davet-giris.spec.ts:73`, `e2e/iletisim.spec.ts:70` → `/settings/okul/hesaplar`; `e2e/muhasebe.spec.ts:158-159` → `/settings/okul/bilgiler`.
- Modify: `docs/route-redirects.md` (12 satırlık G55 tablosu + `/settings` satırı güncellenir), `teknik-mimari.md` §11.1 tablo satırları 18/18d/19/19a/19b/19c/20/20a/21/36 (yeni yol + "eski yol yönlendirir"), §6.2 çevresi (:1030 muafiyet listesi türetilir notu).

- [ ] **Adım 1: Bekçi (c)-(g)** — `ayar-rotalari-bekci.test.ts`'e ekle:

```ts
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { AYAR_DIZINI } from '../../src/features/settings/ayar-dizini';

const dirname = path.dirname(fileURLToPath(import.meta.url));
const oku = (rel: string) => readFileSync(path.resolve(dirname, rel), 'utf8');
const ROUTER = oku('../../src/routes/router.tsx');
const GUARDS = oku('../../src/routes/guards.tsx');
const E2E_DUMAN = oku('../../e2e/ayarlar-yonlendirme.spec.ts');

const TUM_KAYNAK = import.meta.glob('/src/**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const ROTA_DOSYALARI = import.meta.glob('/src/routes/settings/**/*.tsx', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const AYAR_BILESENLERI = import.meta.glob('/src/features/settings/components/*.tsx', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

describe('(c) her yeni rota router.tsx\'te literal kayıtlı', () => {
  it.each(AYAR_ROTALARI.map((r) => [r.rota, r] as const))('%s', (_, r) => {
    expect(ROUTER).toContain(`path: '${r.rota}'`);
    if (r.altRota) expect(ROUTER).toContain(`path: '${r.rota}/${r.altRota}'`);
  });
});

describe('(d) eski yollar elle yazılmaz — veriden üretilir', () => {
  it('router.tsx\'te hiçbir eskiRota literal\'i yok; iki üretim çağrısı var', () => {
    for (const r of AYAR_ROTALARI) expect(ROUTER).not.toContain(`path: '${r.eskiRota}'`);
    expect(ROUTER).toContain("eskiRotaYonlendirmeleri('herkes')");
    expect(ROUTER).toContain("eskiRotaYonlendirmeleri('personel')");
    expect(ROUTER).toContain('grupKokleri()');
  });
  it('guards.tsx muafiyet listesi türetilmiş (elle /settings literal yok)', () => {
    expect(GUARDS).toContain('abonelikMuafYollar()');
    expect(GUARDS).toContain('abonelikMuafOnekler()');
    expect(GUARDS).not.toMatch(/['"]\/settings\//);
  });
});

describe('(e) kaynak ağacında eski /settings literal\'i kalmadı (yorum satırları hariç)', () => {
  const eskiler = AYAR_ROTALARI.map((r) => r.eskiRota.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  // Yalnız dizge literal'leri: tırnak + eski yol + (tırnak | / | # | ?). Yorum satırları atlanır.
  const DESEN = new RegExp(`['"\`](?:${eskiler.join('|')})(?=['"\`/#?])`);
  const YORUM = /^\s*(\/\/|\*|\/\*|\{\/\*)/;
  const MUAF = ['/src/features/settings/ayar-rotalari.ts'];
  it('öz-test: desen literal\'i yakalar, yeni yolu ve yorumu yakalamaz', () => {
    expect(DESEN.test("to: '/settings/privacy'")).toBe(true);
    expect(DESEN.test("href: '/settings/support/'")).toBe(true);
    expect(DESEN.test("to: '/settings/kayit/kvkk'")).toBe(false);
    expect(DESEN.test("'/settings/evraklar'")).toBe(false);
    expect(YORUM.test("  // `/settings/privacy`'den yönetilir")).toBe(true);
  });
  it('ihlal listesi boş', () => {
    const ihlaller: string[] = [];
    for (const [dosya, kaynak] of Object.entries(TUM_KAYNAK)) {
      if (MUAF.includes(dosya)) continue;
      kaynak.split('\n').forEach((satir, i) => {
        if (!YORUM.test(satir) && DESEN.test(satir)) ihlaller.push(`${dosya}:${i + 1}: ${satir.trim()}`);
      });
    }
    expect(ihlaller).toEqual([]);
  });
});

describe('(f) arama dizini ↔ sözleşme ↔ DOM çıpası', () => {
  it('39 kayıt; her kayıt gerçek bir sayfaya bağlı; herkes-sayfasında dar izin yok', () => {
    expect(AYAR_DIZINI).toHaveLength(39);
    for (const k of AYAR_DIZINI) {
      const sayfa = sayfaRotasi(k.sayfa);
      expect(sayfa).toBeDefined();
      if (!sayfa.izin) expect(k.izin).toBeUndefined();
    }
  });
  it('her çıpa hedef sayfanın dosyasında ya da ayar bileşenlerinde id olarak geçiyor', () => {
    const eksikler: string[] = [];
    for (const k of AYAR_DIZINI) {
      const s = sayfaRotasi(k.sayfa);
      const dosya = `/src/routes/settings/${s.grup}/${s.sayfa}.tsx`;
      const rotaKaynak = ROTA_DOSYALARI[dosya];
      if (!rotaKaynak) { eksikler.push(`${k.cipa}: dosya yok ${dosya}`); continue; }
      const sablonOneki = '`' + k.cipa.replace(/-[^-]+$/, '-${');
      const kaynaklar = [rotaKaynak, ...Object.values(AYAR_BILESENLERI)];
      const var_ = kaynaklar.some((src) => src.includes(`id="${k.cipa}"`) || src.includes(sablonOneki));
      if (!var_) eksikler.push(`${k.cipa} (${dosya})`);
    }
    expect(eksikler).toEqual([]);
  });
});

describe('(g) e2e duman spec\'i 12 çifti taşıyor', () => {
  it('her eski ve yeni yol e2e dosyasında geçiyor', () => {
    for (const c of [...eskiRotaYonlendirmeleri('herkes'), ...eskiRotaYonlendirmeleri('personel')]) {
      expect(E2E_DUMAN).toContain(`'${c.eski.replace(':id', 'tk-1')}'`);
      expect(E2E_DUMAN).toContain(`'${c.yeni.replace(':id', 'tk-1')}'`);
    }
  });
});
```
  NOT: Dosya yolu türetimi `routes/settings/<grup>/<sayfa>.tsx` — `hesabim/profil.tsx` dâhil
  (kabul: `AYAR_ROTALARI` sayfa slug'ı = dosya adı; `destek-detay.tsx` dizinde YOK, çıpa taşımaz).

- [ ] **Adım 2: e2e duman** `e2e/ayarlar-yonlendirme.spec.ts`:

```ts
import { test, expect } from '@playwright/test';
import { yeniOkulKur } from './helpers/kurulum';

// G55 Dalga 1 (KARAR-023 azaltım #3) — 12 eski Ayarlar adresi tek tek gezilir, yeni
// yola düştüğü doğrulanır. Çiftler ayar-rotalari.ts ile SENKRON tutulur; senkronu
// tests/features/ayar-rotalari-bekci.test.ts (g) zorlar (buradaki her literal orada aranır).
const CIFTLER: [string, string][] = [
  ['/settings/organization', '/settings/okul/bilgiler'],
  ['/settings/locations', '/settings/okul/kampusler'],
  ['/settings/members', '/settings/okul/hesaplar'],
  ['/settings/prereg', '/settings/kayit/on-kayit'],
  ['/settings/evrak', '/settings/kayit/evrak'],
  ['/settings/privacy', '/settings/kayit/kvkk'],
  ['/settings/bulletins', '/settings/isleyis/gunluk-akis'],
  ['/settings/attendance-alerts', '/settings/isleyis/devamsizlik'],
  ['/settings/subscription', '/settings/abonelik/plan'],
  ['/settings/support', '/settings/abonelik/destek'],
  ['/settings/support/tk-1', '/settings/abonelik/destek/tk-1'],
  ['/settings/profile', '/settings/hesabim'],
];

test('12 eski Ayarlar adresi yeni yola yönlenir (search + hash korunur)', async ({ page }) => {
  const okul = await yeniOkulKur();
  await page.goto('/login');
  await page.getByLabel('E-posta').fill(okul.email);
  await page.getByLabel('Şifre', { exact: true }).fill(okul.password);
  await page.getByRole('button', { name: 'Giriş Yap' }).click();
  await expect(page.getByRole('heading', { name: 'Genel Durum' })).toBeVisible();

  for (const [eski, yeni] of CIFTLER) {
    await test.step(`${eski} → ${yeni}`, async () => {
      await page.goto(`${eski}?k=1#ayar-x`);
      await expect(page).toHaveURL(new RegExp(`${yeni.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\?k=1#ayar-x$`));
    });
  }
  // Sondaki eğik çizgi ve grup kökü de ölü uç değil (D-2).
  await page.goto('/settings/okul');
  await expect(page).toHaveURL(/\/settings\/okul\/bilgiler$/);
});
```
  (`yeniOkulKur` kurucu hesabı döndürür — `e2e/helpers/kurulum.ts:80-130`; destek detayı
  `tk-1` var olmayan bir kimliktir, yönlendirme adresi yeterlidir; sayfanın "bulunamadı"
  durumu ayrı bir iddia DEĞİLDİR.)

- [ ] **Adım 3:** Rota testlerini yeni yollara çevir; `settings-bulletins` bekçi bloğunu sil; kart-basligi çıpa+eşik; koşullu testler.
- [ ] **Adım 4:** `docs/route-redirects.md` + `teknik-mimari.md` satırları.
- [ ] **Adım 5:** `npx vitest run` (TAMAMI) → yeşil. Kanıt: özet satırı.

**Kabul ölçütleri:**
- `npx vitest run` tamamı yeşil; `ayar-rotalari-bekci.test.ts` (a)-(g) PASS ve (e) öz-testi kırmızı üretebiliyor.
- `kart-basligi-paritesi` öz-testinin eşiği ÖLÇÜLMÜŞ sayı (rapor: AssertionError satırı).
- `settings-bulletins.test.tsx`'te `settings-tabs.tsx` kaynağını okuyan kod KALMADI.
- e2e dosyası (g) bekçisinden geçer (Playwright koşusu Fable'ın kapanış adımı — Docker/yerel yığın gerektirir).

### Dalga 1 kapanışı (Fable)
- [ ] Opus denetimi: `git diff --name-only` + `git status` (12 rename) + `npx tsc --noEmit` + `npx vitest run`.
- [ ] Fable: tam şerit + `npm run check:bundle` (beklenti: +≤2 KB; 260 KB altında) + `npx playwright test e2e/ayarlar-yonlendirme.spec.ts` (yerel Supabase yığını gerekir: `npx -y supabase@2.116.0 start`).
- [ ] Commit: `feat(g55): dalga 1 — gruplu rota ağacı, kalıcı yönlendirmeler, derin bağlantılar`

---

## Dalga 2 — Kabuk: breadcrumb + iki şerit + hub + H1 (commit: `feat(g55): dalga 2 — ayarlar kabuğu, grup şeritleri ve ana sayfa`)

Amaç: görünen değişimin gövdesi. `frontend-design` yaklaşımı: mevcut token dili içinde tek
belirgin öğe **hub'ın "içindekiler" ritmi** (sol sütunda display-font grup adı, sağda satır
satır hedefler). Şeritlerde hiyerarşi: üst = segment/pill (bugünkü dil), alt = alt çizgili
sekme (D-6). Motion: yalnız `transition-colors`; `animate-fadeIn` PageContainer'dan gelir.

### Görev 2.1: Kabuk bileşenleri (konum çubuğu, iki şerit, hub)

**Files:**
- Create: `apps/web/src/features/settings/components/konum-cubugu.tsx`
- Create: `apps/web/src/features/settings/components/grup-seridi.tsx`
- Create: `apps/web/src/features/settings/components/sayfa-seridi.tsx`
- Create: `apps/web/src/features/settings/components/ayar-hub.tsx`

**Interfaces:**
- Consumes: `ayar-gruplari.ts` (`AyarGrubu`, `AyarSayfasi`), `ayar-rotalari.ts` (`AYARLAR_KOK`, `GrupSlug`), `SETTINGS_METIN.kabuk/baslik`, `components/ui/card`, `lib/cn`, lucide `ChevronLeft/ChevronRight`.
- Produces: `KonumCubugu({ grup: AyarGrubu })`, `GrupSeridi({ gruplar: AyarGrubu[]; aktif: GrupSlug })`,
  `SayfaSeridi({ sayfalar: AyarSayfasi[] })`, `AyarHub({ gruplar: AyarGrubu[] })`.

- [ ] **Adım 1: `konum-cubugu.tsx`** (tek DOM, iki görünüm: mobilde "‹ Ayarlar", masaüstünde "Ayarlar › Okul" — spec §5.2/§5.3):

```tsx
import { Link } from 'react-router';
import { ChevronLeft } from 'lucide-react';
import { AYARLAR_KOK } from '../ayar-rotalari';
import type { AyarGrubu } from '../ayar-gruplari';
import { SETTINGS_METIN } from '../messages';

// G55 Dalga 2 — breadcrumb. Tek <nav>/<ol>: dar ekranda (md altı) yalnız
// "‹ Ayarlar" geri bağlantısı görünür (grup şeridi gizlenir, spec §5.3 liste →
// detay → geri kalıbı); md ve üstünde "Ayarlar › <Grup>". Ekran okuyucu her iki
// genişlikte AYNI ağacı okur — çift bağlantı yok. 44px dokunma hedefi mobilde
// (min-h-touch), masaüstünde satır yüksekliğine iner (md:min-h-0).
export function KonumCubugu({ grup }: { grup: AyarGrubu }) {
  return (
    <nav aria-label={SETTINGS_METIN.kabuk.konum}>
      <ol className="flex items-center gap-2 text-caption text-natural-text-muted">
        <li>
          <Link
            to={AYARLAR_KOK}
            className="inline-flex min-h-touch items-center gap-1 rounded-md underline-offset-4 transition-colors hover:text-natural-text hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-natural-accent md:min-h-0"
          >
            <ChevronLeft aria-hidden className="size-4 md:hidden" />
            {SETTINGS_METIN.baslik}
          </Link>
        </li>
        <li aria-hidden className="hidden md:block">
          {SETTINGS_METIN.arama.konumAyraci}
        </li>
        <li aria-current="page" className="hidden font-semibold text-natural-text md:block">
          {grup.ad}
        </li>
      </ol>
    </nav>
  );
}
```

- [ ] **Adım 2: `grup-seridi.tsx`** (≤5; `settings-tabs.tsx`'in segment dili AYNEN; aktiflik URL'den değil gruptan — `Link` + `aria-current`):

```tsx
import { Link } from 'react-router';
import type { GrupSlug } from '../ayar-rotalari';
import type { AyarGrubu } from '../ayar-gruplari';
import { SETTINGS_METIN } from '../messages';
import { cn } from '../../../lib/cn';

// G55 Dalga 2 — grup şeridi (spec §5.2, ≤5 öğe). settings-tabs.tsx'in segment
// dili (bg-natural-cream p-1, aktif öğe yüzeye çıkar, h-11 dokunma hedefi —
// ui/tabs.tsx TabsTrigger ile aynı) KORUNUR; Radix Tabs KULLANILMAZ (gerçek
// rotalar, geri/ileri çalışmalı). Aktiflik URL eşleşmesinden DEĞİL, konumun
// grubundan gelir (NavLink yalnız ilk sayfayı aktif sayardı) — bu yüzden Link
// + aria-current. Hedef grubun ilk GÖRÜNÜR sayfasıdır (gorunurGruplar boş grup
// döndürmez). md altında GİZLENİR (KonumCubugu'nun geri bağlantısı devralır).
const OGE =
  'inline-flex h-11 items-center justify-center whitespace-nowrap rounded-md px-3 text-caption font-semibold transition-colors ' +
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-natural-accent';

export function GrupSeridi({ gruplar, aktif }: { gruplar: AyarGrubu[]; aktif: GrupSlug }) {
  return (
    <div className="hidden overflow-x-auto md:block">
      <nav aria-label={SETTINGS_METIN.kabuk.grupSeridi} className="inline-flex items-center gap-1 rounded-lg bg-natural-cream p-1">
        {gruplar.map((grup) => {
          const aktifMi = grup.slug === aktif;
          return (
            <Link
              key={grup.slug}
              to={grup.sayfalar[0].rota}
              aria-current={aktifMi ? 'page' : undefined}
              className={cn(OGE, aktifMi ? 'bg-natural-surface-raised text-natural-text' : 'text-natural-text-secondary hover:text-natural-text')}
            >
              {grup.ad}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
```
  (`grup.sayfalar[0]` — `noUncheckedIndexedAccess` açıksa `as AyarSayfasi` ile daralt.)

- [ ] **Adım 3: `sayfa-seridi.tsx`** (≤3; alt çizgili sekme — D-6; `NavLink`, `end` alt rotaya göre):

```tsx
import { NavLink } from 'react-router';
import type { AyarSayfasi } from '../ayar-gruplari';
import { SETTINGS_METIN } from '../messages';
import { cn } from '../../../lib/cn';

// G55 Dalga 2 — grup içi şerit (spec §5.2, ≤3 öğe). Grup şeridinin ALTINDA
// ikinci bir pill satırı hiyerarşiyi silerdi (D-6): burada alt çizgili sekme —
// aktif öğe accent alt çizgi + koyu metin, hairline altta tüm genişlikte.
// NavLink: gerçek rota, `end` alt rotalı sayfada (destek/:id) false — detayda
// da "Destek" aktif kalır. Tek sayfalı grupta kabuk bu bileşeni HİÇ render etmez.
// Mobilde KALIR (spec §5.3); dar ekranda yatay kaydırılır, sayfa taşmaz.
const OGE =
  '-mb-px inline-flex h-11 items-center whitespace-nowrap border-b-2 px-3 text-body font-semibold transition-colors ' +
  'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-natural-accent';

export function SayfaSeridi({ sayfalar }: { sayfalar: AyarSayfasi[] }) {
  return (
    <nav aria-label={SETTINGS_METIN.kabuk.sayfaSeridi} className="flex gap-1 overflow-x-auto border-b border-natural-border-subtle">
      {sayfalar.map((sayfa) => (
        <NavLink
          key={sayfa.kimlik}
          to={sayfa.rota}
          end={!sayfa.altRota}
          className={({ isActive }) =>
            cn(OGE, isActive ? 'border-natural-accent text-natural-text' : 'border-transparent text-natural-text-secondary hover:text-natural-text')
          }
        >
          {sayfa.ad}
        </NavLink>
      ))}
    </nav>
  );
}
```

- [ ] **Adım 4: `ayar-hub.tsx`** (spec §5.1 + D-7):

```tsx
import { Link } from 'react-router';
import { ChevronRight } from 'lucide-react';
import { Card } from '../../../components/ui/card';
import type { AyarGrubu } from '../ayar-gruplari';

// G55 Dalga 2 — /settings ana sayfası (spec §5.1). Beş grup kartı, her kart iki
// sütun: sol grup adı (display font — sayfanın imzası, "içindekiler" ritmi) +
// tek cümle; sağ sayfa satırları (ad + açıklama + chevron), her satır TEK TIKLA
// hedef sayfaya gider (grup adı bağlantı DEĞİL — ikinci tık yok). Kartlar
// gorunurGruplar'dan gelir: görünür sayfası olmayan grup HİÇ render edilmez.
// Grup adı kategori etiketidir: Badge semantic tone KULLANILMAZ (§9.4 md.7).
// Sütun oranı md:grid-cols-4 (1+3) — rastgele ölçü yok (design-guard).
export function AyarHub({ gruplar }: { gruplar: AyarGrubu[] }) {
  return (
    <ul className="flex flex-col gap-4">
      {gruplar.map((grup) => {
        const baslikId = `ayar-grup-${grup.slug}`;
        return (
          <li key={grup.slug}>
            <Card className="grid overflow-hidden md:grid-cols-4" aria-labelledby={baslikId} role="region">
              <div className="border-b border-natural-border-subtle p-5 md:border-b-0 md:border-r">
                <h2 id={baslikId} className="font-display text-subtitle font-bold text-natural-text">
                  {grup.ad}
                </h2>
                <p className="mt-1 text-caption text-natural-text-secondary">{grup.aciklama}</p>
              </div>
              <ul className="divide-y divide-natural-border-subtle md:col-span-3">
                {grup.sayfalar.map((sayfa) => (
                  <li key={sayfa.kimlik}>
                    <Link
                      to={sayfa.rota}
                      className="flex min-h-touch items-center justify-between gap-4 px-5 py-3 transition-colors hover:bg-natural-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-natural-accent"
                    >
                      <span className="flex min-w-0 flex-col gap-0.5">
                        <span className="text-body font-semibold text-natural-text">{sayfa.ad}</span>
                        <span className="text-caption text-natural-text-secondary">{sayfa.aciklama}</span>
                      </span>
                      <ChevronRight aria-hidden className="size-4 shrink-0 text-natural-text-muted" />
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          </li>
        );
      })}
    </ul>
  );
}
```

- [ ] **Adım 5:** `npx tsc --noEmit`; `npx vitest run tests/design-guard.test.ts` PASS.

**Kabul ölçütleri:** dört dosya derlenir; design-guard yeşil; hiçbir dosyada `SETTINGS_METIN.sekmeler` referansı yok.

### Görev 2.2: `SettingsShell` yeniden yazımı + hub sayfası + `settings-tabs.tsx` silme

**Files:**
- Modify: `apps/web/src/features/settings/components/settings-shell.tsx`
- Modify: `apps/web/src/routes/settings/index.tsx` (hub)
- Delete: `apps/web/src/features/settings/components/settings-tabs.tsx`
- Modify: `apps/web/src/features/settings/messages.ts` (`sekmeler` bloğu SİLİNİR; `arama.etiket/placeholder/sonucYok` AYNEN)
- Modify: `apps/web/src/components/layout/messages.ts:148` (yorum `sekmeler` atfı → `gruplar`)

**Interfaces:**
- Consumes: Görev 2.1 bileşenleri, `konumBul`, `gorunurGruplar`, `grupBul`, `aramaEslesenler`, `PageContainer`, `PageHeader`.
- Produces: `SettingsShell({ children })` — dış imza DEĞİŞMEZ (12 sayfa dokunulmadan çalışır).

- [ ] **Adım 1: `settings-shell.tsx`:**

```tsx
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { Search } from 'lucide-react';
import { PageContainer } from '../../../components/layout/page-container';
import { PageHeader } from '../../../components/ui/page-header';
import { Input } from '../../../components/ui/input';
import { EmptyState } from '../../../components/ui/empty-state';
import { KonumCubugu } from './konum-cubugu';
import { GrupSeridi } from './grup-seridi';
import { SayfaSeridi } from './sayfa-seridi';
import { SETTINGS_METIN } from '../messages';
import { aramaEslesenler, type AramaSonucu } from '../ayar-dizini';
import { konumBul } from '../ayar-rotalari';
import { gorunurGruplar, grupBul } from '../ayar-gruplari';
import { usePermission } from '../../../hooks/use-permission';

// features/settings/components/settings-shell.tsx — G55 Dalga 2: 12 /settings/*
// rotasının ORTAK kabuğu. Konum URL'den türer (konumBul): breadcrumb + H1 = GRUP
// ADI (KARAR-018) + arama + grup şeridi (≤5, md+) + grup içi şerit (≤3, grup
// tek sayfalıysa HİÇ render edilmez). Hub'da (/settings) konum yok: H1 "Ayarlar",
// şerit yok. Yetkisiz sayfada da breadcrumb/H1 grup adını gösterir (sayfa kendi
// UnauthorizedState'ini basar), şeritler yalnız görünür grupları listeler.
//
// Layout route (Outlet) AÇILMADI: /settings/hesabim guard ağacında kardeşlerinden
// farklı dalda yaşar (RequireStaff DIŞINDA — veli + muhasebe erişir, router.tsx);
// ortak bir sarmalayıcı rota guard dizilimini bozardı (spec §6.2). Kabuk bu
// yüzden bileşen kompozisyonuyla her sayfada kullanılır.
//
// Arama: AYAR_DIZINI üzerinde ad+açıklama araması; sonuç satırı "Okul › Kampüsler"
// konumunu gösterir (spec §7.1); tıklanınca hedef rotaya #çıpa ile gidilir, effect
// ilgili ayara kaydırır.
export function SettingsShell({ children }: { children: ReactNode }) {
  const { can } = usePermission();
  const navigate = useNavigate();
  const location = useLocation();
  const [aranan, setAranan] = useState('');

  const konum = useMemo(() => konumBul(location.pathname), [location.pathname]);
  const gruplar = useMemo(() => gorunurGruplar(can), [can]);
  const grup = konum ? grupBul(konum.grup) : null;
  const gorunurGrup = konum ? gruplar.find((g) => g.slug === konum.grup) : undefined;

  const sonuclar = useMemo(() => aramaEslesenler(aranan, can), [aranan, can]);
  const aramada = aranan.trim() !== '';

  // #çıpa hedefine kaydırma + odak taşıma (G16; 20 deneme × 200 ms, reduced-motion
  // duyarlı; location.key bağımlılığı aynı çıpaya ikinci gidişte yeniden dener).
  useEffect(() => {
    const id = location.hash.slice(1);
    if (!id) return;
    const azaltilmisHareket = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let deneme = 0;
    const zamanlayici = window.setInterval(() => {
      deneme += 1;
      const hedef = document.getElementById(id);
      if (hedef) {
        if (!hedef.hasAttribute('tabindex')) hedef.setAttribute('tabindex', '-1');
        hedef.focus({ preventScroll: true });
        hedef.scrollIntoView({ behavior: azaltilmisHareket ? 'auto' : 'smooth', block: 'start' });
        window.clearInterval(zamanlayici);
      } else if (deneme >= 20) {
        window.clearInterval(zamanlayici);
      }
    }, 200);
    return () => window.clearInterval(zamanlayici);
  }, [location.key, location.hash]);

  const sonucSec = (ayar: AramaSonucu) => {
    setAranan('');
    void navigate(`${ayar.rota}#${ayar.cipa}`);
  };

  return (
    <PageContainer>
      {grup ? <KonumCubugu grup={grup} /> : null}
      <PageHeader title={grup ? grup.ad : SETTINGS_METIN.baslik} />
      <div className="flex flex-col gap-4">
        <div className="relative max-w-sm">
          <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-natural-text-muted" />
          <Input
            type="search"
            value={aranan}
            onChange={(e) => setAranan(e.target.value)}
            aria-label={SETTINGS_METIN.arama.etiket}
            placeholder={SETTINGS_METIN.arama.placeholder}
            className="pl-10"
          />
        </div>
        {konum ? <GrupSeridi gruplar={gruplar} aktif={konum.grup} /> : null}
        {gorunurGrup && gorunurGrup.sayfalar.length > 1 ? <SayfaSeridi sayfalar={gorunurGrup.sayfalar} /> : null}
      </div>
      {aramada ? (
        sonuclar.length === 0 ? (
          <EmptyState title={SETTINGS_METIN.arama.sonucYok.baslik} description={SETTINGS_METIN.arama.sonucYok.aciklama} />
        ) : (
          <ul className="max-w-2xl divide-y divide-natural-border-subtle rounded-xl border border-natural-border-subtle bg-natural-surface-raised">
            {sonuclar.map((ayar) => (
              <li key={`${ayar.cipa}-${ayar.ad}`}>
                <button
                  type="button"
                  onClick={() => sonucSec(ayar)}
                  className="flex min-h-touch w-full flex-col gap-0.5 px-4 py-3 text-left transition-colors hover:bg-natural-cream focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-natural-accent"
                >
                  <span className="text-body font-semibold text-natural-text">{ayar.ad}</span>
                  <span className="text-caption text-natural-text-secondary">{ayar.aciklama}</span>
                  <span className="text-caption text-natural-text-muted">{ayar.konum}</span>
                </button>
              </li>
            ))}
          </ul>
        )
      ) : (
        children
      )}
    </PageContainer>
  );
}
```
  (Sonuç satırındaki `<button>` G16'dan kalır — mevcut istisna; bu dalgada `Button asChild`'a
  çevrilmez, işlev değişmez.)

- [ ] **Adım 2: `routes/settings/index.tsx` → hub:**

```tsx
import { Navigate } from 'react-router';
import { SettingsShell } from '../../features/settings/components/settings-shell';
import { AyarHub } from '../../features/settings/components/ayar-hub';
import { gorunurGruplar } from '../../features/settings/ayar-gruplari';
import { ilkErisilebilirRota } from '../../features/settings/ayar-rotalari';
import { usePermission } from '../../hooks/use-permission';

// routes/settings/index.tsx — G55 Dalga 2: /settings artık gerçek bir sayfa
// (spec §5.1): beş grup kartı, her satır tek tıkla hedefe. Tek gruba erişen
// roller (öğretmen, muhasebe; veli RequireStaff'tan zaten dönmüştür) hub'ı HİÇ
// görmez — doğrudan /settings/hesabim'e yönlenir (eski index davranışının devamı).
// H1 kabukta ("Ayarlar" — konum yok).
export default function SettingsIndexPage() {
  const { can } = usePermission();
  const gruplar = gorunurGruplar(can);
  if (gruplar.length <= 1) return <Navigate to={ilkErisilebilirRota(can)} replace />;
  return (
    <SettingsShell>
      <AyarHub gruplar={gruplar} />
    </SettingsShell>
  );
}
```

- [ ] **Adım 3:** `git rm apps/web/src/features/settings/components/settings-tabs.tsx`; `messages.ts` `sekmeler` bloğunu sil; `grep -rn "sekmeler" src/features/settings src/components/layout` → yalnız yorum kalmaz.
- [ ] **Adım 4:** `npx tsc --noEmit` — `SETTINGS_METIN.sekmeler` tüketen testler kırmızı (Görev 2.3 düzeltir).

**Kabul ölçütleri:** `settings-tabs.tsx` repoda YOK; `messages.ts`'te `sekmeler:` YOK; `settings-shell.tsx` `PageContainer`'ı `title`'sız çağırır ve `PageHeader` tek `<h1>` üretir (`h1-parite-guard` yeşil — features dizinini taramaz, rota dosyaları değişmedi).

### Görev 2.3: Testler + belgeler

**Files:**
- Create: `apps/web/tests/features/settings-shell.test.tsx`
- Create: `apps/web/tests/features/ayar-hub.test.tsx`
- Modify: 8 rota testi — `SETTINGS_METIN.baslik` başlık iddiaları → ilgili grup adı (`SETTINGS_METIN.gruplar.<grup>.ad`); `SETTINGS_METIN.sekmeler.*` link iddiaları → grup şeridi (`gruplar.<grup>.ad`) veya sayfa şeridi (`gruplar.<grup>.sayfalar.<sayfa>.ad`) adları; sekme-görünürlük testleri (ör. `settings-members.test.tsx:645-690` "admin Abonelik sekmesini görmez") grup/sayfa şeridi eşdeğerine çevrilir. Kaydedilmemiş-uyarı testleri (`Profilim` linkine tıklama) grup şeridindeki "Hesabım" bağlantısını kullanır (`getByRole('link', { name: SETTINGS_METIN.gruplar.hesabim.ad })`).
- Modify: `teknik-mimari.md` §9.4 — yeni madde 12 (grup tavanı 5, KARAR-017; "yeni ayar sayfası mevcut gruba girer, yeni grup açmak ayrı karardır") + madde 11'e ek ("Ayarlar alt sayfalarında H1 = GRUP ADI, KARAR-018; menü öğesi 'Ayarlar' hub H1'iyle eşleşir; alt sayfalar ◇ sınıfı gibi konteyner istisnasıdır"); §11.1 satır 18d (hub açıklaması).
- Modify: `docs/route-redirects.md` `/settings` satırı (hub; tek-gruplu roller yönlenir).

- [ ] **Adım 1: `settings-shell.test.tsx`** — `useOrganization` mock'u (bulletins testindeki `orgValue`/`membership` kalıbı), `createMemoryRouter` ile şu iddialar:
  1. `/settings/okul/kampusler`'de (owner) `heading level 1` = "Okul"; breadcrumb `nav[aria-label=Konum]` içinde "Ayarlar" linki `href=/settings` ve `aria-current=page` öğesi "Okul".
  2. Grup şeridi (`nav[aria-label=Ayar grupları]`) 5 link; "Okul" `aria-current=page`; "Abonelik ve Destek" linki `href=/settings/abonelik/plan` (owner); sarmalayıcı `hidden md:block` sınıflarını taşır.
  3. Sayfa şeridi (`nav[aria-label=Bu gruptaki sayfalar]`) 3 link, "Kampüsler" `aria-current=page`.
  4. admin'de grup şeridi "Abonelik ve Destek" linki `href=/settings/abonelik/destek` (plan görünmez); teacher'da `/settings/hesabim`: grup şeridi 1 link, sayfa şeridi HİÇ YOK (`queryByRole('navigation', { name: 'Bu gruptaki sayfalar' })` null).
  5. `/settings/abonelik/destek/tk-1`'de H1 "Abonelik ve Destek", sayfa şeridinde "Destek" aktif.
  6. Arama: "kampüs" yazınca sonuç satırında "Okul › Kampüsler" görünür; tıklanınca `router.state.location` = `/settings/okul/kampusler#ayar-kampus-liste`.
  7. Hash effect: `initialEntries: ['/settings/okul/bilgiler#ayar-x']` + DOM'da `id="ayar-x"` olan çocuk → `scrollIntoView` mock'u çağrılır, öğe `tabindex=-1` alır ve odaklanır (vi.useFakeTimers + advanceTimersByTime(200)).
- [ ] **Adım 2: `ayar-hub.test.tsx`** — `/settings`'te owner: 5 `region` (aria-labelledby), 11 link; her link `href` sözleşmedeki rota; admin: "Abonelik" (plan) satırı YOK, "Destek" VAR; teacher: `router.state.location.pathname === '/settings/hesabim'` (hub render edilmez); accounting aynı.
- [ ] **Adım 3:** 8 rota testi + koşullu testler güncellenir; `npx vitest run` tamamı yeşil.
- [ ] **Adım 4:** teknik-mimari.md + route-redirects.md.

**Kabul ölçütleri:** `npx vitest run` tamamı yeşil; `grep -rn "sekmeler" apps/web/tests` = 0; iki yeni test dosyası en az 7 + 4 `it`.

### Görev 2.4: Görsel tur (Fable — Playwright MCP; spec R6)

- [ ] Yerel: `npx -y supabase@2.116.0 start` + `npm run dev`; owner ile giriş.
- [ ] Açık + koyu tema × 1280px + 375px: `/settings` (hub), 5 grubun ilk sayfası, `/settings/kayit/kvkk`, `/settings/okul/hesaplar`, `/settings/hesabim`. Bakılacaklar: şeritlerin sarma/taşma davranışı, hub kartı sınırları koyu temada, breadcrumb mobil geri bağlantısı, odak halkası (Tab ile), `-mb-px` alt çizgi hizası.
- [ ] Bulgular Dalga 2 commit'inden ÖNCE düzeltilir (küçükse aynı workflow'un düzeltme turu; büyükse yeni görev kartı).

### Dalga 2 kapanışı (Fable)
- [ ] Opus denetimi + tam şerit + bundle ölçümü (beklenti: entry değişmez — hub/şeritler settings chunk'ında).
- [ ] Commit: `feat(g55): dalga 2 — ayarlar kabuğu, grup şeritleri ve ana sayfa`

---

## Dalga 3 — Sayfa içi kompaktlık (commit: `feat(g55): dalga 3 — katlanır bölümler, bölüm listesi, evrak çıpaları`)

Amaç: "sayfa çok uzun" derdi (spec §5.4). Katlama durumu HATIRLANMAZ (her girişte
varsayılan; localStorage YOK). Katlı bölüme çıpa ile gelme otomatik açar.

### Görev 3.1: `KatlanirBolum` (ui) + showcase + `BuSayfada`

**Files:**
- Create: `apps/web/src/components/ui/katlanir-bolum.tsx`
- Create: `apps/web/src/routes/dev/showcase/katlanir-bolum-section.tsx`; Modify: `apps/web/src/routes/dev/showcase.tsx` (`SECTIONS`'a `{ id: 'katlanir-bolum', title: 'KatlanirBolum (G55 Dalga 3)', element: <KatlanirBolumSection /> }`)
- Create: `apps/web/src/features/settings/components/bu-sayfada.tsx`
- Create: `apps/web/tests/ui/katlanir-bolum.test.tsx`

**Interfaces:**
- Produces:
  ```ts
  export interface KatlanirBolumProps extends Omit<React.HTMLAttributes<HTMLElement>, 'title'> {
    id: string;              // DOM çıpası (section) — arama sözleşmesi
    baslik: string;
    aciklama?: string;
    acikBaslangic?: boolean; // varsayılan false; yalnız İLK render'da okunur
    ozet?: React.ReactNode;  // kapalıyken başlığın sağında kısa bilgi ("2 bekleyen davet")
    baslikSeviyesi?: 'h2' | 'h3'; // varsayılan 'h2'
    children: React.ReactNode;
  }
  export const KatlanirBolum: ForwardRefExoticComponent<KatlanirBolumProps & RefAttributes<HTMLElement>>;
  export interface BuSayfadaBolumu { id: string; ad: string }
  export function BuSayfada({ bolumler }: { bolumler: BuSayfadaBolumu[] }): JSX.Element;
  ```
  DOM sözleşmesi (kabuk buna yaslanır): kök `<section id data-katlanir-bolum data-acik="true|false">`;
  içinde `<button data-katlanir-dugme aria-expanded aria-controls>`; içerik `<div id="{id}-icerik" hidden={!acik}>`.

- [ ] **Adım 1: `katlanir-bolum.tsx`:**

```tsx
import { forwardRef, useState } from 'react';
import type * as React from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '../../lib/cn';

// components/ui/katlanir-bolum.tsx — G55 Dalga 3 (spec §5.4). Nadir bölümleri
// varsayılan katlı gösteren kart: başlık düğmesi (aria-expanded/aria-controls)
// + `hidden` içerik. Radix Accordion/Collapsible repoda KURULU DEĞİL; saf React,
// yeni bağımlılık YOK. Durum HATIRLANMAZ (localStorage yok — cihazlar arası
// "ayar kayboldu" algısı). SettingsShell'in hash döngüsü `data-katlanir-bolum`
// + `data-katlanir-dugme` üzerinden katlı hedefi DOM'dan açar (bileşen bağlam
// gerektirmez). Ham <button> ui/ İÇİNDE serbesttir (§9.4 md.3).
export interface KatlanirBolumProps extends Omit<React.HTMLAttributes<HTMLElement>, 'title'> {
  id: string;
  baslik: string;
  aciklama?: string;
  acikBaslangic?: boolean;
  ozet?: React.ReactNode;
  baslikSeviyesi?: 'h2' | 'h3';
  children: React.ReactNode;
}

export const KatlanirBolum = forwardRef<HTMLElement, KatlanirBolumProps>(
  ({ id, baslik, aciklama, acikBaslangic = false, ozet, baslikSeviyesi = 'h2', className, children, ...props }, ref) => {
    const [acik, setAcik] = useState(acikBaslangic);
    const icerikId = `${id}-icerik`;
    const Baslik = baslikSeviyesi;
    return (
      <section
        ref={ref}
        id={id}
        data-katlanir-bolum
        data-acik={acik ? 'true' : 'false'}
        className={cn('scroll-mt-24 rounded-2xl border border-natural-border-subtle bg-natural-surface-raised shadow-card', className)}
        {...props}
      >
        <Baslik className="m-0">
          <button
            type="button"
            data-katlanir-dugme
            aria-expanded={acik}
            aria-controls={icerikId}
            onClick={() => setAcik((v) => !v)}
            className={cn(
              'flex min-h-touch w-full items-center justify-between gap-4 px-6 py-4 text-left transition-colors hover:bg-natural-hover',
              'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-natural-accent',
              acik ? 'rounded-t-2xl' : 'rounded-2xl',
            )}
          >
            <span className="flex min-w-0 flex-col gap-1">
              <span className="font-display text-subtitle font-bold text-natural-text">{baslik}</span>
              {aciklama ? <span className="text-caption text-natural-text-muted">{aciklama}</span> : null}
            </span>
            <span className="flex shrink-0 items-center gap-3 text-caption text-natural-text-secondary">
              {ozet}
              <ChevronDown
                aria-hidden
                className={cn('size-4 text-natural-text-muted transition-transform motion-reduce:transition-none', acik && 'rotate-180')}
              />
            </span>
          </button>
        </Baslik>
        <div id={icerikId} hidden={!acik} className="px-6 pb-6">
          {children}
        </div>
      </section>
    );
  },
);
KatlanirBolum.displayName = 'KatlanirBolum';
```

- [ ] **Adım 2: `bu-sayfada.tsx`:**

```tsx
import { Link } from 'react-router';
import { SETTINGS_METIN } from '../messages';

// G55 Dalga 3 (spec §5.4 #1) — uzun sayfanın başındaki bölüm listesi. Çıpa
// bağlantıları (Link to="#id") location.hash'i değiştirir; SettingsShell'in
// hash döngüsü hedefi (katlıysa açıp) kaydırır. Mevcut `ayar-*` id'leri AYNEN.
export interface BuSayfadaBolumu {
  id: string;
  ad: string;
}
export function BuSayfada({ bolumler }: { bolumler: BuSayfadaBolumu[] }) {
  return (
    <nav aria-label={SETTINGS_METIN.kabuk.buSayfada} className="flex flex-wrap items-center gap-x-4 gap-y-1 text-caption">
      <span className="font-semibold text-natural-text-muted">{SETTINGS_METIN.kabuk.buSayfada}:</span>
      <ul className="flex flex-wrap gap-x-4 gap-y-1">
        {bolumler.map((b) => (
          <li key={b.id}>
            <Link
              to={`#${b.id}`}
              className="inline-flex min-h-touch items-center text-natural-accent underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-natural-accent md:min-h-0"
            >
              {b.ad}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
```

- [ ] **Adım 3: showcase bölümü** — üç örnek: varsayılan kapalı; `acikBaslangic`; `ozet` ile ("2 bekleyen davet"); `baslikSeviyesi="h3"`. Mevcut `ExampleCard/ControlGroup` kalıbı (`uyari-kutusu-section.tsx`).

- [ ] **Adım 4: `katlanir-bolum.test.tsx`:** (1) kapalı başlar: düğme `aria-expanded=false`, içerik `hidden`; (2) tıkla → `true`, içerik görünür, chevron `rotate-180`; (3) `acikBaslangic` açık başlar; (4) `aria-controls` içerik id'siyle eşleşir, başlık `h2` (varsayılan) / `h3`; (5) `ozet` kapalıyken görünür; (6) `data-katlanir-bolum`/`data-katlanir-dugme` öznitelikleri var (kabuk sözleşmesi).

- [ ] **Adım 5:** `npx vitest run tests/ui/katlanir-bolum.test.tsx tests/ui/showcase.test.tsx tests/design-guard.test.ts` PASS.

**Kabul ölçütleri:** testler PASS; showcase bölüm sayısı otomatik +1; `katlanir-bolum.tsx` forwardRef + cn (§9.4 md.1).

### Görev 3.2: Kabuk hash döngüsü — katlı hedefi aç

**Files:**
- Modify: `apps/web/src/features/settings/components/settings-shell.tsx` (yalnız effect)
- Modify: `apps/web/tests/features/settings-shell.test.tsx` (+2 `it`)

- [ ] **Adım 1:** effect'te `if (hedef) {` bloğunun BAŞINA:

```ts
        // G55 Dalga 3 (spec §5.4) — hedef katlı bir bölümün içindeyse (ya da
        // bölümün kendisiyse) önce AÇ, kaydırmayı sonraki tike bırak (React
        // state güncellemesi asenkron; 200 ms sonra `hidden` kalkmış olur).
        // Deneme sayacı ilerler — 20 tavanı korunur. Bu adım olmadan arama
        // sonucu sessizce ölürdü (hidden öğeye scrollIntoView etkisiz).
        const kapaliDugme = hedef
          .closest('[data-katlanir-bolum]')
          ?.querySelector<HTMLButtonElement>('[data-katlanir-dugme][aria-expanded="false"]');
        if (kapaliDugme) {
          kapaliDugme.click();
          return;
        }
```
- [ ] **Adım 2: testler** — (a) `KatlanirBolum id="ayar-k"` kapalı + hash `#ayar-k` → 200 ms sonra `aria-expanded=true`, 400 ms sonra scrollIntoView çağrıldı; (b) hedef katlı bölümün İÇİNDE (`<div id="ayar-ic">` çocuk) → aynı davranış; hedef `tabindex=-1` + odak.

**Kabul ölçütleri:** iki test PASS; mevcut 7 kabuk testi PASS.

### Görev 3.3: Sayfa içi düzenlemeler (5 sayfa)

**Files:**
- Modify: `apps/web/src/routes/settings/kayit/kvkk.tsx` (D-4 sırası; 6 `Card` → `KatlanirBolum`; `BuSayfada`; 3 yeni id)
- Modify: `apps/web/src/routes/settings/hesabim/profil.tsx` ("Kişisel bilgiler" `Card`; `BuSayfada`; `OturumListesi` + `SistemdekiVerilerimBolumu` katlı)
- Modify: `apps/web/src/routes/settings/isleyis/devamsizlik.tsx` (`BuSayfada`; iki `SablonDuzenleyici` katlı)
- Modify: `apps/web/src/routes/settings/okul/hesaplar.tsx` (Davetler katlı — bekleyen davet yoksa)
- Modify: `apps/web/src/features/settings/components/evrak-katalog-listesi.tsx` (D-3: satır kartı katlı + açıklama listesi çıpaları)
- Modify: `apps/web/src/features/settings/ayar-dizini.ts` (evrak: `ayar-belge-zorunluluk`, `ayar-belge-tarama-izni`)
- Modify: `apps/web/src/features/mfa/components/oturum-listesi.tsx`, `apps/web/src/features/privacy/components/sistemdeki-verilerim.tsx`, `apps/web/src/features/attendance-alerts/components/sablon-duzenleyici.tsx` — `baslikGizli?: boolean` prop'u: `true` iken bileşenin KENDİ `<h2>`'si render edilmez (başka davranış değişmez; `aria-labelledby` bu h2'ye bağlıysa `aria-label` metnine düşülür).
- Modify: `apps/web/src/features/settings/messages.ts` (`profil.kisiselBilgiler: 'Kişisel bilgiler'`, `evrak.aciklamalar.zorunluluk/taramaIzni` başlık+metin), `apps/web/src/features/staff-members/messages.ts` (`davetler.bekleyenOzet(n)`), `apps/web/src/features/privacy/messages.ts` (yalnız gerekiyorsa "Bu sayfada" adları — mevcut `baslik` alanları yeterli), `apps/web/src/features/attendance-alerts/messages.ts` (gerekirse).

**Interfaces:** Consumes `KatlanirBolum`, `BuSayfada`. Çıpa id'leri: MEVCUT 38 AYNEN + yeni
`ayar-guncel-durum`, `ayar-riza-tarihcesi`, `ayar-disa-aktarma-silme` (kvkk),
`ayar-kisisel-bilgiler` (profil), `ayar-belge-zorunluluk`, `ayar-belge-tarama-izni` (evrak).

- [ ] **Adım 1: kvkk.tsx** — Sıra ve durum:
  | Bölüm | id | Durum |
  |---|---|---|
  | Çocuk seçici + Güncel Durum | `ayar-guncel-durum` (Card, açık) | açık |
  | Tarihçe (çocuk bloğu içinde) | `ayar-riza-tarihcesi` | katlı |
  | Veli Talepleri | `ayar-veli-talepleri` | açık (Card kalır) |
  | Hukuki Metinler | `ayar-hukuki-metinler` | katlı |
  | Yeniden Onay Bekleyenler | `ayar-yeniden-onay` | katlı; `ozet`: bekleyen sayısı (>0 ise) |
  | Saklama ve İmha | `ayar-saklama` | katlı |
  | İşlem ve Erişim Kayıtları | `ayar-erisim-kayitlari` | katlı |
  | Veri dışa aktarma ve silme (not) | `ayar-disa-aktarma-silme` | katlı |
  `KatlanirBolum baslik={PRIVACY_METIN.<bölüm>.baslik} aciklama={…aciklama}`; `CardHeader/CardTitle/CardContent` bu altı kartta KALKAR (CardTitle sayısı azalır — kart-basligi bekçisi etkilenmez). `BuSayfada` sayfa üstünde (KaydedilmemisUyari'dan sonra), 8 bölüm. `KaydedilmemisUyari` + hukuki metin `onDirtyChange` AYNEN.
- [ ] **Adım 2: profil.tsx** — `<Card id="ayar-kisisel-bilgiler">` içinde: form (ad-soyad, e-posta, Kaydet) + tema satırı (`ayar-ad-soyad/ayar-eposta/ayar-tema` id'leri KORUNUR). `GuvenlikBolumu` açık (`ayar-guvenlik`, değişmez). `KatlanirBolum id="ayar-oturumlar" baslik={<OturumListesi'nin K.baslik metni — mfa/messages'tan>}`
  içinde `<OturumListesi baslikGizli />`; `KatlanirBolum id="ayar-sistemdeki-verilerim"` içinde `<SistemdekiVerilerimBolumu baslikGizli />`. `BuSayfada`: Kişisel bilgiler · İki aşamalı doğrulama · Oturumlar · Sistemdeki verilerim.
- [ ] **Adım 3: devamsizlik.tsx** — Kurallar açık; `KatlanirBolum id="ayar-uyari-sms-sablonu"` + `id="ayar-uyari-resmi-yazi-sablonu"` içinde `<SablonDuzenleyici baslikGizli … />` (mevcut `<section>` sarmalayıcıları KatlanirBolum olur; `onDirtyChange` AYNEN). `BuSayfada` 3 bölüm.
- [ ] **Adım 4: hesaplar.tsx** — `#ayar-davetler` başlık bloğu + davet formu `Card` + davet tablosu tek `KatlanirBolum id="ayar-davetler" baslik={STAFF_METIN.sekmeler.davetler} aciklama={STAFF_METIN.davetler.aciklama} acikBaslangic={invitations.length > 0} ozet={invitations.length > 0 ? STAFF_METIN.davetler.bekleyenOzet(invitations.length) : undefined}` içine alınır. Boş üye durumundaki `<a href="#ayar-davetler">` AYNEN (hash → kabuk açar).
- [ ] **Adım 5: evrak (D-3)** — `evrak-katalog-listesi.tsx`: (a) başlığın altına `<dl>` iki satır: `<div id="ayar-belge-zorunluluk" className="scroll-mt-24">` (dt: `S.aciklamalar.zorunluluk.baslik`, dd: metin) ve `<div id="ayar-belge-tarama-izni">` (mevcut `saglikRizasiUyarisi` cümlesi dd'nin sonuna). (b) `EvrakKatalogSatir`: yerel `const [acik, setAcik] = useState(false)`; başlık satırına `Button variant="ghost" size="sm" aria-expanded aria-controls={`evrak-${row.docType}-form`}` "Düzenle"/"Kapat" (`S.satirEtiket.duzenle(etiket)` aria-label); kapalıyken özet satırı (`text-caption`): yenileme etiketi · son teslim günü · "Tarama: açık/kapalı" (metinler messages'a); iki form grid'i `<div id=… hidden={!acik}>` içinde. Blur/anında kaydetme davranışı DEĞİŞMEZ. Sil dialogu/sıra düğmeleri kapalıyken de görünür.
  `ayar-dizini.ts`: "Belge zorunluluğu" → `ayar-belge-zorunluluk`, "Tarama yükleme izni" → `ayar-belge-tarama-izni`.
- [ ] **Adım 6:** `npx tsc --noEmit`; bekçi (f) (`ayar-rotalari-bekci.test.ts`) PASS — yeni çıpalar `AYAR_BILESENLERI` glob'unda bulunur.

**Kabul ölçütleri:**
- `grep -c 'id="ayar-' <5 dosya + evrak-katalog-listesi>` toplamı önceki 38 çıpayı kapsar + 6 yeni; bekçi (f) PASS.
- `npx vitest run tests/routes/settings-privacy.test.tsx tests/routes/settings-profile.test.tsx tests/routes/settings-attendance-alerts.test.tsx tests/routes/settings-members.test.tsx tests/routes/settings-evrak.test.tsx` — Görev 3.4 ile birlikte yeşil.

### Görev 3.4: Sayfa testleri

**Files:** `tests/routes/settings-privacy.test.tsx`, `settings-profile.test.tsx`, `settings-attendance-alerts.test.tsx`, `settings-members.test.tsx`, `settings-evrak.test.tsx`; `tests/features/kart-basligi-paritesi.test.ts` (eşik YENİDEN ölçülür — CardTitle azaldı ama dosya sayısı ölçülür, değişmemesi beklenir).

- [ ] **Adım 1:** Katlı bölümlerin içeriğine erişen mevcut testler önce düğmeye tıklar (`getByRole('button', { name: /Oturumlar/ })` vb.) ya da `hidden` içeriği `{ hidden: true }` seçeneğiyle sorgular — davranış iddiası DEĞİŞMEZ.
- [ ] **Adım 2:** Yeni iddialar: kvkk — varsayılan 6 `aria-expanded=false`, Veli Talepleri açık, `BuSayfada` 8 link; profil — "Kişisel bilgiler" kartı 3 çıpayı içerir; hesaplar — bekleyen davet varsa Davetler açık + özet "2 bekleyen davet", yoksa kapalı; evrak — satır kapalı başlar, "Düzenle" sonrası input'lar görünür, özet satırı yenileme etiketini gösterir; "Belge zorunluluğu" arama kaydı `#ayar-belge-zorunluluk`'a gider.
- [ ] **Adım 3:** `npx vitest run` tamamı yeşil.

### Görev 3.5: Görsel tur (Fable) — Dalga 2.4 ile aynı düzen; ek: kvkk (katlı/açık), profil, evrak satırı kapalı/açık, `BuSayfada` sarması 375px'te.

### Dalga 3 kapanışı (Fable)
- [ ] Opus denetimi + tam şerit + bundle.
- [ ] Commit: `feat(g55): dalga 3 — katlanır bölümler, bölüm listesi, evrak çıpaları`

---

## Dalga 4 — `org.privacy` genişlemesi + `org.audit` ayrımı (commit: `feat(g55): dalga 4 — org.privacy yöneticiye, org.audit kurucuda`)

**GÜVENLİK YÜZEYİ — CLAUDE.md insan kapısı #4.** Bu dalga, Dalga 0-3 kapandıktan sonra
kullanıcıdan AYRICA onay alınarak başlar (KARAR-019/022 alındı; bu onay uygulama anıdır).
Kapsam: spec §7.2 tablosu + keşif #2 (`payments_kisit_kapisi`).

### Görev 4.1: Migration + pgTAP

**Files:**
- Create: `supabase/migrations/20260908100000_g55_org_audit.sql`
- Modify: `supabase/tests/database/43_role_can.sql` (`plan(20)` → `plan(25)`; 5 yeni assert)
- Modify: `supabase/tests/database/70_g26_riza_sema.sql:308-311` (admin `save_legal_text` negatifi → POZİTİF: `lives_ok` + sonrasında `legal_texts` sayacı bir artar — takip eden "sigorta" sayaçları varsa +1 güncellenir)
- Modify: `supabase/tests/database/72_g26_saklama.sql:207-210` (admin `retention_policies` görür → 2), `:776-782` (admin `save_retention_policy` → `lives_ok`), `:926-931` (admin `get_retention_summary` → `lives_ok`) — plan sayısı DEĞİŞMEZ (1:1), fikstür yan etkileri (admin'in yazdığı satır) sonraki assert'lerde hesaba katılır
- Modify: `supabase/tests/database/73_g26_haklar.sql:200` (C12 mesajı: "org.audit YALNIZ owner" — assert AYNEN NEGATİF), `:200` civarına `payments` için admin negatifi (varsa güncelle, yoksa ekle → plan +1)
- Modify: `supabase/tests/database/74_g26_erisim_logu.sql:557` bloğu (admin `get_audit_entries` → `yetkisiz` AYNEN; gerekçe metni `org.audit`) + `owner` pozitifi zaten var

**Interfaces:** `public.role_can(text,text)`: `org.privacy` → `('owner','admin')`, **yeni** `org.audit` → `'owner'`.

- [ ] **Adım 1: Migration** (rollback başta; `role_can` gövdesi `20260816100000:278-316`'dan BİREBİR kopya, yalnız iki satır farklı; `get_audit_entries` gövdesi `20260822120000:39-146`'dan BİREBİR, yalnız KAPI 4 satırı; iki policy `alter policy … using`):

```sql
-- supabase/migrations/20260908100000_g55_org_audit.sql
-- G55 Dalga 4 (spec §7.2, KARAR-019 + KARAR-022): `org.privacy` yöneticiye açılır
-- (hukuki metin yayımlama, saklama/imha yazma+özet, saklama tablosu RLS — dört
-- operasyonel kapı); denetim izi (`get_audit_entries`) ve KVKK kısıtlı fatura/
-- ödeme görünürlüğü (invoices_kisit_kapisi + payments_kisit_kapisi RESTRICTIVE)
-- YENİ ve DAR `org.audit` anahtarına taşınır — yalnız owner. Gerekçe: denetlenen
-- kişi kendi izini okumamalı; kısıtlama özelliğinin varlık sebebi görünürlüğü
-- daraltmak. Bekçiler: 73_g26_haklar.sql C12 + 74_g26_erisim_logu.sql admin
-- negatifleri KORUNUR.
--
-- ROLLBACK (geri alma):
--   create or replace function public.role_can(p_role text, p_permission text) … -- 20260816100000:278-316 gövdesi
--     (org.privacy → p_role = 'owner'; org.audit satırı YOK)
--   create or replace function public.get_audit_entries(p jsonb) … -- 20260822120000:39-146 gövdesi (KAPI 4: 'org.privacy')
--   alter policy invoices_kisit_kapisi on public.invoices using (restricted_at is null or public.role_can(coalesce(public.current_role(organization_id), ''), 'org.privacy'));
--   alter policy payments_kisit_kapisi on public.payments using (restricted_at is null or public.role_can(coalesce(public.current_role(organization_id), ''), 'org.privacy'));
--
-- G40 notu: role_can POLİCY İSTİSNASIDIR (20260828260000:164-178) — üçlü revoke
-- YAZILMAZ; grant satırı mevcut tanımın birebir aynısı. get_audit_entries
-- DEFINER'dır; create-or-replace ACL'i korur ama G40 kuralı gereği revoke/grant
-- satırları burada TEKRAR yazılır.

create or replace function public.role_can(p_role text, p_permission text)
returns boolean
language sql
stable
as $$
  select case p_permission
    when 'org.settings'         then p_role in ('owner','admin')
    when 'org.subscription'     then p_role = 'owner'
    when 'org.privacy'          then p_role in ('owner','admin')   -- G55 KARAR-019
    when 'org.audit'            then p_role = 'owner'              -- G55 KARAR-022 (YENİ)
    when 'member.invite'        then p_role in ('owner','admin')
    -- … 20260816100000:286-315 satırları BİREBİR (child.create … attendance.alerts) …
    else false
  end;
$$;

grant execute on function public.role_can(text, text) to authenticated, anon;

create or replace function public.get_audit_entries(p jsonb)
returns table ( -- 20260822120000:40-50 BİREBİR
)
language plpgsql
security definer
set search_path = public
as $$
  -- gövde 20260822120000:55-145 BİREBİR; tek fark KAPI 4:
  --   if not public.role_can(coalesce(public.current_role(v_org), ''), 'org.audit') then
$$;

revoke execute on function public.get_audit_entries(jsonb) from public;
revoke execute on function public.get_audit_entries(jsonb) from anon;
revoke execute on function public.get_audit_entries(jsonb) from authenticated;
grant  execute on function public.get_audit_entries(jsonb) to authenticated;

alter policy invoices_kisit_kapisi on public.invoices
  using (restricted_at is null or public.role_can(coalesce(public.current_role(organization_id), ''), 'org.audit'));
alter policy payments_kisit_kapisi on public.payments
  using (restricted_at is null or public.role_can(coalesce(public.current_role(organization_id), ''), 'org.audit'));
```
  Uygulayıcı "BİREBİR" yerlerde kaynak migration'ı açıp kopyalar; özetleme YASAK.

- [ ] **Adım 2: `43_role_can.sql`** ekle:
```sql
-- G55 Dalga 4 — org.privacy owner+admin; org.audit YALNIZ owner (KARAR-019/022)
select is(public.role_can('admin','org.privacy'),  true,  'admin org.privacy geçer (G55)');
select is(public.role_can('teacher','org.privacy'), false, 'teacher org.privacy GEÇEMEZ');
select is(public.role_can('owner','org.audit'),     true,  'owner org.audit geçer');
select is(public.role_can('admin','org.audit'),     false, 'admin org.audit GEÇEMEZ (denetim izi yalnız owner)');
select is(public.role_can('accounting','org.audit'), false, 'accounting org.audit GEÇEMEZ');
```
- [ ] **Adım 3:** 70/72/73/74 düzenlemeleri (yukarıdaki satırlar). Her dosyada `plan(N)` gerçek assert sayısıyla eşleşir.
- [ ] **Adım 4: Koş** — `npx -y supabase@2.116.0 db reset && npx -y supabase@2.116.0 test db` → tüm dosyalar PASS (kanıt: özet satırı; 43/70/72/73/74/95 dosyaları adlarıyla). `95_g40_grant_paritesi.sql` (G40 bekçisi) YEŞİL kalmalı — `get_audit_entries` ACL'i değişmedi, `role_can` istisnası korundu.

**Kabul ölçütleri:** `supabase test db` tamamı PASS; 73:C12 ve 74 admin negatifleri kaynakta `is(...,0` / `throws_ok(...'yetkisiz'` olarak DURUYOR (pozitife çevrilmedi — `git diff` ile kanıt); `95` yeşil.

### Görev 4.2: Frontend izin matrisi + KVKK ekran kapısı + belgeler

**Files:**
- Modify: `packages/shared/src/permissions.ts:14` (`'org.privacy': ['owner', 'admin']`, yorum güncellenir) + yeni `'org.audit': ['owner']` (yorum: G55 KARAR-022; SQL aynası `20260908100000`; `get_audit_entries` + iki RESTRICTIVE policy)
- Modify: `apps/web/tests/shared/permissions-bekci.test.ts` (fikstür: iki satır)
- Modify: `apps/web/src/features/privacy/components/erisim-kayitlari.tsx:49` (`can('org.audit')`; yorum)
- Modify: `apps/web/src/routes/settings/kayit/kvkk.tsx` — "İşlem ve Erişim Kayıtları" `KatlanirBolum`'u `can('org.audit')` ile SARILIR: admin'e HİÇ render edilmez (kilitli boş kutu yok — spec §7.2); `BuSayfada` listesinden de düşer (liste izinle süzülür)
- Modify: `apps/web/src/features/settings/ayar-dizini.ts` (`ayar-erisim-kayitlari` kaydı `izin: 'org.audit'`)
- Modify: `apps/web/tests/features/ayar-gruplari.test.ts` (admin listesine `kayit/kvkk` EKLENİR — 10 sayfa), `apps/web/tests/routes/settings-privacy.test.tsx` (admin: sayfa görünür, erişim kayıtları bölümü YOK, hukuki metin yayımlayabilir; owner: bölüm VAR), `apps/web/tests/features/ayar-rotalari-bekci.test.ts` (f) ("dar izin" kuralı: `org.audit` kaydı `kayit/kvkk` sayfasında geçerli)
- Modify: `teknik-mimari.md` §5.1.1 (`org.privacy` owner-only listesinden ÇIKAR; `org.audit` EKLE), §5.2 (yeni satır "KVKK yönetimi" owner ✅ admin ✅; "Denetim izi / kısıtlı fatura" owner ✅ admin ❌), §11.1 satır 36 (owner, admin), §7.2m/§7.2 ilgili notlar (`get_audit_entries` kapısı `org.audit`)
- Modify: `CLAUDE.md` "Hesap/altyapı" DEĞİŞMEZ; yalnız yeni migration damgası notu güncellenir (`20260908100000`'den sonra)

- [ ] **Adım 1:** permissions.ts + fikstür; `npx vitest run tests/shared/permissions-bekci.test.ts`.
- [ ] **Adım 2:** erisim-kayitlari + kvkk.tsx + ayar-dizini; `npx tsc --noEmit`.
- [ ] **Adım 3:** testler; `npx vitest run` tamamı.
- [ ] **Adım 4:** belgeler.
- [ ] **Adım 5 (doğrulama, Fable):** admin hesabıyla `/settings/kayit/kvkk` — sayfa açılır, "İşlem ve Erişim Kayıtları" YOK, hukuki metin düzenleyici yazılabilir; bildirim zili `bayat_riza` bağlantısı admin'de ölü uç değil (spec §7.2 son madde). Owner'da bölüm VAR.

**Kabul ölçütleri:** `permissions-bekci` PASS; `settings-privacy.test.tsx` admin/owner ayrımı iki `it` ile kanıtlı; `npx vitest run` + `supabase test db` yeşil; teknik-mimari §5.2 tablosunda `org.audit` satırı.

### Dalga 4 kapanışı (Fable)
- [ ] Opus denetimi + tam şerit + pgTAP + bundle.
- [ ] Commit: `feat(g55): dalga 4 — org.privacy yöneticiye, org.audit kurucuda`
- [ ] **Prod'a migration uygulanmaz** (yalnız Actions, dev→main merge'de) — CLAUDE.md.

---

## G55 kapanışı (Fable)

- [ ] `docs/audit/55-ayarlar-yeniden-tasarim.md`: dalga özetleri, ölçümler (bundle önce/sonra, kart-basligi eşiği, test sayıları), görsel tur bulguları, açık kalemler, 🔒 kullanıcı adımları (dev→main merge + deploy kararı; prod'da `org.audit` migration'ı Actions ile).
- [ ] Hafıza: `g55-ayarlar-yeniden-tasarim.md` → KAPANDI; `MEMORY.md` satırı.
- [ ] Push: toplu-push politikası — kullanıcı "şimdi push et" derse `dev`'e push; `main` merge yalnız kullanıcı onayıyla.

## Self-review (Fable, 2026-09-08)

- **Spec kapsamı:** §3 gruplar/sıra → Sözleşme + 0.1; §3.1 tavan → 0.2(a) + 2.3 teknik-mimari; §4 rota tablosu → 1.1 + 0.2(b) SPEC_TABLOSU; §5.1 hub → 2.1/2.2; §5.2 alt sayfa düzeni + H1 → 2.1/2.2; §5.3 mobil → KonumCubugu + GrupSeridi `hidden md:block`; §5.4 kompaktlık tablosu → 3.3 (5 sayfa) + katlı-çıpa açma 3.2 + "hatırlanmaz" 3.1; §5.5 görsel → 2.4/3.5; §6.1 dosyalar → haritada (D-1 bölünmesi gerekçeli); §6.2 guard → 1.1 üç blok; §6.3 bundle → Global + her dalga ölçüm; §7.1 arama → 1.2 + bekçi (f) + evrak çıpaları 3.3; §7.2 → Dalga 4 (+payments); §7.3 testler → 1.4/2.3/3.4 + kart-basligi + bulletins bekçi yeniden yazımı; §7.4 borçlar → 1.1 Adım 6 (locations dalı), 1.2 (prereg yorumu), 3.3 (evrak çıpaları + yoğunluk); §8.1 tek kaynak → Sözleşme; R1-R6 → Dalga 4 negatifler / 1.4 bekçi + e2e / 0.3+1.4 eşik / 5 dalga / bundle / görsel tur.
- **Yer tutucu taraması:** "BİREBİR kopya" atıfları kaynak satır aralığı verilmiş (migration gövdeleri, 38 kayıt eşleme tablosu); "gerekirse" ifadeleri yalnız messages dosyalarında ve karar Sonnet'e bırakılmış küçük metinler için.
- **Tip tutarlılığı:** `IzinKontrol`, `AyarRotasi.altRota`, `SayfaKimligi`, `AramaSonucu.konum`, `KatlanirBolum` data-öznitelikleri (`data-katlanir-bolum`/`data-katlanir-dugme`) 0.1 → 1.2 → 2.2 → 3.1/3.2 boyunca aynı adla kullanıldı. `gorunurGruplar` dönüşü `AyarGrubu[]` (sayfalar süzülmüş) — GrupSeridi `sayfalar[0]` buna yaslanır.
- **Sıra riski:** Dalga 1'de `settings-tabs.tsx` yeni hedeflere geçer ama Dalga 2'de silinir — bilinçli ara adım (her dalga yeşil kapanır).
