# G86 — Kalan C kalemleri küçük süpürme (C5-T4 · C10 Realtime · C9 kan grubu seed · C8 kura bağlantısı) — Uygulama Planı

> **For agentic workers:** `fable-opus-sonnet` ile İKİ dalga (A: birleşik arama RPC'si · B: Realtime şerit + kura düğmesi + seed). Fable kod
> yazmaz. Her Workflow çağrısından ÖNCE `cd "E:/Proje/Kayıt"`. Temiz çalışma ağacıyla başlanır (`git status` boş, `dev`; canlı `aa9b3fed`).
> Brainstorming sınıflandırması: **bounded** (dört mevcut akışa birer ekleme; yeni alt sistem yok). Kullanıcı 2026-09-22 "Kalan C kalemlerini
> halledelim" → paketleme G86 → G87 → G88 → G89 → G90 (önerilen sıra, kullanıcı seçimi).

**Hedef:** (T1) **C5-T4 birleşik sunucu araması** — komut kutusunun tuşlama başına 5 sorgusu TEK `security invoker` RPC'ye iner
(`search_komut_kutusu`), her bölüm sunucuda en çok 5 satır; (T2) **C10 Realtime** — platform duyuru şeridi, duyuru yayınlanınca/geri
çekilince 60 sn beklemeden tazelenir (Realtime **broadcast**, tetikleyici `realtime.send`; 60 sn yoklama YEDEK olarak kalır); (T3) **C9 kan
grubu seed** — demo çocuk Elif'in `child_health_profiles.blood_type` değeri seed'de dolu (rapor 60 notu); (T4) **C8 kura başlatma
bağlantısı** — devir sihirbazının sonuç adımında "Kura dönemini aç" düğmesi (`/lottery/draw`; yalnız `lottery.manage` + `lottery` özelliği).

**Mimari (A):** `public.search_komut_kutusu(p_org uuid, p_varyantlar text[], p_location_id uuid, p_bolumler text[]) returns jsonb`
(INVOKER — RLS'e uyar; rol kapısı sunucuda da: parent → hep boş, `veli` yalnız `role_can(rol,'child.create')`, `personel` yalnız
`role_can(rol,'staff.manage')`); `@shared/komut-arama` zod sözleşmesi; istemci `komut-arama-api.ts` tek `useQuery`; `bolumleriBirlestir`
girdi tipleri RPC satır tiplerine döner; `siniflariSuz`/`duyurulariSuz` SİLİNİR (tek tüketicisi kalkıyor). **Mimari (B):** tetikleyici
`platform_duyuru_yayin` (statement, insert/update/delete) → `realtime.send('{op}', 'degisti', 'platform-duyuru', true)`; `realtime.messages`
üzerinde `select` politikası (authenticated, yalnız bu topic); istemci `usePlatformDuyuruRealtime` özel kanal (`private: true`) →
`invalidateQueries(platformDuyuruKeys.aktif(hedef))`; şerit `data-realtime` işareti (e2e bekleme kalıbı, G13); devir sonuç adımı
`onKuraGit?` isteğe bağlı prop; seed tek satır.

**Stack:** PostgreSQL/pgTAP (Realtime `realtime.send` yerelde MEVCUT — `send(payload jsonb, event text, topic text, private boolean)`,
hata yerine `WARNING` üretir; partisyon 5); supabase-js Realtime broadcast; React 19 + TanStack Query; vitest/RTL; Playwright.

**Spec:** bu planın §0'ı. Kaynaklar: rapor 84 §6 (T4), rapor 82 §6 (Realtime), rapor 60 notu (kan grubu), G67 spec F7 (kura başlatma).

---

## §0 Keşif ve karar kaydı (Fable, 2026-09-22)

| # | Kalem | Bulgu / karar |
|---|---|---|
| K1 | **T1 bugünkü davranış** | `komut-kutusu.tsx:121-183` — öğrenci `fetchChildrenPage` (first_name/last_name ilike, Türkçe varyantlar, kampüs `location_id`), veli `fetchGuardiansPage` (full_name/phone/email ilike, kampüs YOK), personel `fetchStaffMembers` tam liste + `filterStaffRows` (name, kampüs), sınıf `fetchClasses` + `siniflariSuz` (name), duyuru `fetchAnnouncements(…,50)` + `duyurulariSuz` (`duyuruAramaEslesir` title). Kapılar: `veriArar = sorgu ≥ 2 && orgId`; öğrenci/sınıf/duyuru `rol !== 'parent'`; veli `can('child.create')`; personel `can('staff.manage')`. **Karar:** RPC aynı kolonları, aynı kampüs kuralını ve aynı kapıları sunucuda uygular; istemci varyantları (`turkishSearchVariants`) `p_varyantlar` olarak gönderir (SQL Türkçe İ/ı kuralı yazmaz — tek kaynak istemcide kalır). `like` kaçışı sunucuda (`%`, `_`, `\`). Her bölüm `limit 5` (= `BOLUM_TAVANI`). |
| K2 | **T1 dönüş şekli** | `bolumleriBirlestir` (`komut-kutusu-mantik.ts:98-175`) etiketler için: öğrenci `firstName,lastName,status`; veli `fullName, cocuklar.length`; personel `name, role`; sınıf `name, ageGroup, academicYear`; duyuru `title, publishedAt`. **Karar:** RPC jsonb `{ogrenciler:[{id,first_name,last_name,status}], veliler:[{id,full_name,cocuk_sayisi}], personel:[{id,name,role}], siniflar:[{id,name,age_group,academic_year}], duyurular:[{id,title,published_at}]}` — beş anahtar HER ZAMAN var (istenmeyen/kapılı bölüm boş dizi). `cocuk_sayisi` = `child_guardians` × `children.deleted_at is null`. Sıra: ad artan (öğrenci `last_name,first_name`), duyuru `published_at desc`. |
| K3 | **T1 önbellek** | Bugün öğrenci/veli anahtarları `childrenKeys.all`/`guardianKeys.all` öneki altında (kök invalidasyonla tazelenir). **Karar:** yeni anahtar `['org', orgId, 'komut-arama', sorgu, kampus, bolumlerAnahtari]` (`komutAramaKeys.ara`), `staleTime: 30_000`, `placeholderData: keepPreviousData`. Bir çocuk eklendikten sonra AYNI sorgu 30 sn bayat kalabilir — kabul (arama kutusu, liste ekranı değil). |
| K4 | **T2 erişim** | `platform_announcements` RLS açık, authenticated SELECT YOK (`95_g40` listesi; okuma DEFINER RPC `get_active_platform_announcements`) → `postgres_changes` bu tabloda OLAY VERMEZ. Grant açmak G40 duruşunu bozar (`updated_by`/`created_by` sızar). **Karar:** Realtime **broadcast from database**: statement tetikleyicisi `realtime.send(jsonb_build_object('op', TG_OP), 'degisti', 'platform-duyuru', true)`; `realtime.messages` üzerinde `platform_duyuru_dinle` politikası (`for select to authenticated using (realtime.topic() = 'platform-duyuru' and extension = 'broadcast')`) — INSERT politikası YOK (istemci bu kanala YAZAMAZ, yalnız dinler). Kimliksiz giriş ekranı (`hedef='giris'`) Realtime'a KATILMAZ (yoklama yeter). Yoklama 60 sn AYNEN yedek (mevcut test `refetchInterval` korunur). |
| K5 | **T2 yazan taraf** | Yönetim yazımları DEFINER RPC'lerden (`admin_save_platform_announcement`, `admin_unpublish_platform_announcement` — `20260914100000`) → tetikleyici `postgres` bağlamında koşar; `realtime.messages` insert hakkı `postgres`'te VAR (yerel kanıt). `realtime.send` başarısızlığı `WARNING`dır, duyuru yazımını GERİ ALMAZ. |
| K6 | **T3** | `supabase/seed.sql:100-110` Elif'in `child_health_profiles` satırı `allergies`+`special_condition` ile doğar, `blood_type` boş. **Karar:** aynı insert'e `blood_type` `'A Rh+'` eklenir (serbest metin şeması `saglikMetniSchema`). |
| K7 | **T4** | `devir-sonuc-adimi.tsx` SAF bileşen, 4 düğme; `DevirSonucAdimiProps` (`tipler.ts:107-113`); kabuk `devir-sihirbazi.tsx:101-104` navigate'leri verir. `/lottery/draw` dönemi `defaultApplicationPeriod(new Date(), cariYil.yil)` ile TÜRETİR (`draw.tsx:74-76`) — devir sonrası cari yıl ilerlediğinden ek parametre GEREKMEZ. Kapı `can('lottery.manage')` + `orgFeaturesQueryOptions(orgId).data.lottery`. **Karar:** `onKuraGit?: () => void` isteğe bağlı; kabuk yalnız iki kapı doğruyken verir; düğme yalnız prop varsa render edilir. |
| K8 | Damgalar | A: `20260923230000_g86_komut_arama.sql` · B: `20260924100000_g86_platform_duyuru_realtime.sql`; pgTAP `125_g86_komut_arama.sql`, `126_g86_platform_duyuru_realtime.sql`; CLAUDE.md damga Fable kapanışta (`20260924100000`). |
| K9 | Kapsam dışı | evrak/aidat araması · platform paneli ⌘K · Realtime ile duyuru içeriği taşıma (yalnız "değişti" sinyali) · giriş ekranında Realtime · kura döneminin sihirbazdan yaratılması (yalnız yönlendirme) · seed'de başka çocuklara sağlık satırı · `refetchInterval` değişikliği. |

## Küresel kısıtlar

- CLAUDE.md aynen: ham `<button>`/hex yok; metinler `messages.ts`; migration başında rollback yorumu; fonksiyon yaratan migration üçlü
  revoke (`public, anon, authenticated`) + açık grant; `not in (select` yasak; damga sırası K8.
- Yeni npm paketi YOK. supabase-js Realtime broadcast mevcut sürümle (`^2.110.9`) çalışır (`channel(name, {config:{private:true}})`).
- e2e spec'leri `../src/` altından YALNIZ zod'a uzanmayan modülleri DEĞER olarak ithal eder (`tests/e2e-import-zinciri-bekcisi.test.ts`
  kırmızıya düşmez); `@shared/komut-arama` zod'lu olduğundan `komut-kutusu-mantik.ts` onu **`import type`** ile alır (`components/layout/messages.ts`
  DEĞİŞMEZ — `komut-kutusu.spec.ts` onu değer olarak ithal ediyor).
- Sonnet'ler `npm run build` KOŞMAZ; hedefli `vitest run <dosya>` + `tsc --noEmit`. Sonnet-A DB kanıtı: `npx -y supabase@2.116.0 db reset`
  + `npx -y supabase@2.116.0 test db` çıktısı (dosya/test sayısı).
- Kabul ölçütü ölçülebilir: komut + çıktı özeti. Kanıtsız beyan = ret.

## Arayüzler (Opus bölmeden ÖNCE sabit)

**A-A ↔ A-B — RPC sözleşmesi (`packages/shared/src/komut-arama.ts`, Sonnet-A yazar; Sonnet-B `import type` + değer olarak yalnız
`komut-arama-api.ts` içinden `komutAramaSonucuSchema.parse`):**

```ts
import { z } from 'zod';
export const KOMUT_ARAMA_BOLUMLERI = ['ogrenci', 'veli', 'personel', 'sinif', 'duyuru'] as const;
export type KomutAramaBolumu = (typeof KOMUT_ARAMA_BOLUMLERI)[number];
export const KOMUT_ARAMA_TAVAN = 5;          // = BOLUM_TAVANI (mantik.ts bu sabiti BURADAN alır)
export const KOMUT_ARAMA_EN_KISA = 2;        // = EN_KISA_SORGU
export const komutAramaSonucuSchema = z.object({
  ogrenciler: z.array(z.object({ id: z.string().uuid(), first_name: z.string(), last_name: z.string(), status: z.string() })),
  veliler:    z.array(z.object({ id: z.string().uuid(), full_name: z.string(), cocuk_sayisi: z.number().int().nonnegative() })),
  personel:   z.array(z.object({ id: z.string().uuid(), name: z.string(), role: z.string() })),
  siniflar:   z.array(z.object({ id: z.string().uuid(), name: z.string(), age_group: z.string().nullable(), academic_year: z.string().nullable() })),
  duyurular:  z.array(z.object({ id: z.string().uuid(), title: z.string(), published_at: z.string().nullable() })),
});
export type KomutAramaSonucu = z.infer<typeof komutAramaSonucuSchema>;
export type KomutAramaOgrenci = KomutAramaSonucu['ogrenciler'][number];  // veli/personel/sinif/duyuru için aynı kalıp
export const BOS_KOMUT_ARAMA: KomutAramaSonucu = { ogrenciler: [], veliler: [], personel: [], siniflar: [], duyurular: [] };
```

`status` `ChildRow['status']` ile aynı sözlükten (`CHILDREN_METIN.durum[...]` indeksi için Sonnet-B `as` daraltır ya da
`z.enum` kullanır — Sonnet-A `@shared/children-sabitler` içindeki durum listesini bulursa `z.enum(...)`, yoksa `z.string()`). `role` için
`personelRolEtiket(role)` aynı biçimde.

**SQL imza:** `public.search_komut_kutusu(p_org uuid, p_varyantlar text[], p_location_id uuid default null, p_bolumler text[] default
array['ogrenci','veli','personel','sinif','duyuru']) returns jsonb` — `stable`, `security invoker`, `set search_path = public`, `language
plpgsql`. Kurallar: `p_varyantlar` boş ya da her öğesi trim sonrası < 2 karakter → `BOS`; en fazla 8 varyant (fazlası atılır); her
varyant `replace(replace(replace(v,'\','\\'),'%','\%'),'_','\_')` ile kaçılır, eşleşme `col ilike '%'||v||'%'` (herhangi bir varyant); çağıran
`p_org` üyesi değilse `BOS` (RLS zaten hiç satır vermez; açık kontrol ek güvence); rol parent → `BOS`.

**A-B istemci:** `apps/web/src/components/layout/komut-arama-api.ts` — `fetchKomutArama(orgId, varyantlar: string[], locationId: string |
undefined, bolumler: KomutAramaBolumu[]): Promise<KomutAramaSonucu>` (`supabase.rpc('search_komut_kutusu', {p_org, p_varyantlar,
p_location_id: locationId ?? null, p_bolumler})` + `komutAramaSonucuSchema.parse`), `komutAramaKeys.ara(orgId, sorgu, kampusAnahtari,
bolumler.join(','))`.

**B-A ↔ B-B — Realtime sözleşmesi:** topic `'platform-duyuru'`, event `'degisti'`, payload `{op: 'INSERT'|'UPDATE'|'DELETE', id}`
(`id` `realtime.send` tarafından eklenir); kanal adı istemcide `platform-duyuru` (`{ config: { private: true } }`). Hook imzası:
`usePlatformDuyuruRealtime(etkin: boolean, hedef: PlatformDuyuruRpcHedef): boolean` (hazır bayrağı; `etkin=false` → kanal AÇILMAZ, `false`
döner).

**B-B iç arayüz:** `DevirSonucAdimiProps.onKuraGit?: () => void`; `ACADEMIC_YEAR_METIN.sonuc.kuraGit = 'Kura dönemini aç'`.

---

## Dalga A — Birleşik arama RPC'si (1 koşu · `G86-A`) — Sonnet-A ‖ Sonnet-B

### Sonnet-A — SQL + shared (yalnız bu dosyalar)

- Create: `supabase/migrations/20260923230000_g86_komut_arama.sql`
- Create: `supabase/tests/database/125_g86_komut_arama.sql`
- Create: `packages/shared/src/komut-arama.ts`
- Create: `apps/web/tests/shared/komut-arama.test.ts`

Adımlar:
1. Migration: rollback yorumu (`drop function public.search_komut_kutusu(uuid,text[],uuid,text[])`); fonksiyon (Arayüzler); çağıranın
   rolü `public.current_role(p_org)` ile (`import_staff` — `20260923220000:71` — kalıbı: `role_can(coalesce(public.current_role(v_org), ''),
   '<izin>')`; `current_role` boş/null → üye değil → `BOS`; `'parent'` → `BOS`);
   bölüm sorguları K1/K2 kolonları; kampüs: `p_location_id` verilirse öğrenci/personel/sınıf/duyuru `location_id = p_location_id`,
   veli kampüssüz; `deleted_at is null` (children/guardians/classes/announcements); duyuru `published_at is not null`; her bölüm
   `limit 5`; sonuç `jsonb_build_object` + `coalesce(jsonb_agg(...), '[]')`; sonda
   `revoke all on function public.search_komut_kutusu(uuid,text[],uuid,text[]) from public, anon, authenticated; grant execute … to authenticated;`.
2. pgTAP 125 `plan(N)` (N ≥ 14), fikstür kalıbı `124_g85_import_staff.sql` (JWT claims `set_config`): has_function · `prosecdef = false`
   (INVOKER) · anon EXECUTE yok · **org izolasyonu**: org B'de "Ayşe" varken org A kurucusu `['Ayşe']` arar → `ogrenciler` boş ·
   kurucu beş bölümde de eşleşme (her tablodan 1 satır) · öğretmen: `veliler`/`personel` boş, `ogrenciler` dolu · veli (parent): beş
   bölüm boş · 6 eşleşen çocukta `ogrenciler` uzunluğu 5 · `p_location_id` ile başka kampüsün sınıfı gelmez · tek karakterli varyant →
   `BOS` · `['%']` → boş (kaçış) · `cocuk_sayisi` silinmiş çocuğu SAYMAZ · `p_bolumler=['sinif']` → yalnız `siniflar` dolu, diğer dört
   anahtar VAR ve boş.
3. `komut-arama.ts` Arayüzler'deki gibi; `tests/shared/komut-arama.test.ts` (node projesi): şema geçerli örneği parse eder, `cocuk_sayisi`
   negatif/`id` uuid-dışı reddedilir, `BOS_KOMUT_ARAMA` beş boş dizi.
4. Kanıt: `npx -y supabase@2.116.0 db reset` + `npx -y supabase@2.116.0 test db` (beklenen 130 dosya / ≥ 6188 test PASS); `npx vitest run
   tests/shared/komut-arama.test.ts`; `tsc --noEmit` (packages/shared).

### Sonnet-B — İstemci (yalnız bu dosyalar)

- Create: `apps/web/src/components/layout/komut-arama-api.ts`
- Modify: `apps/web/src/components/layout/komut-kutusu.tsx`
- Modify: `apps/web/src/components/layout/komut-kutusu-mantik.ts`
- Modify: `apps/web/tests/components/komut-kutusu.test.tsx`
- Modify: `apps/web/tests/components/komut-kutusu-mantik.test.ts`
- (Değişmez: `komut-kutusu.spec.ts`, `hizli-eylemler-katalog.ts`, `son-kullanilanlar.ts`, `components/layout/messages.ts`,
  `features/*/api.ts`, `features/announcements/messages.ts`)

Adımlar:
1. `komut-arama-api.ts` (Arayüzler). Sonnet-A'nın dosyası henüz yoksa Sonnet-B `packages/shared/src/komut-arama.ts`e DOKUNMAZ; tip
   ithalleri plandaki isimlerle yazılır (Opus denetimi ikisi birlikte derler).
2. `komut-kutusu.tsx`: beş `useQuery` → tek `useQuery` (`enabled: veriArar && bolumler.length > 0`); `bolumler` mevcut kapılardan
   (`ogrenciEtkin→'ogrenci'`, `veliEtkin→'veli'`, `personelEtkin→'personel'`, `sinifEtkin→'sinif'`, `duyuruEtkin→'duyuru'`); `varyantlar =
   turkishSearchVariants(gecikmeliSorgu)`; `locationId = kampusFiltresi(activeLocationId)`; `genelYukleniyor = enabled && query.isPending`;
   veri: `query.data ?? BOS_KOMUT_ARAMA`. Beş `fetch*` ithali ve `filterStaffRows`/`siniflariSuz`/`duyurulariSuz` ithalleri KALKAR.
3. `komut-kutusu-mantik.ts`: `bolumleriBirlestir` girdi tipleri `KomutAramaOgrenci[]` vb. (`import type` — zod zinciri bekçisi);
   `BOLUM_TAVANI`/`EN_KISA_SORGU` `@shared/komut-arama` sabitlerinden (`export const BOLUM_TAVANI = KOMUT_ARAMA_TAVAN` — dış tüketiciler
   aynı adı görmeye devam eder); etiketler K2 eşlemesiyle (`row.first_name`…); `siniflariSuz` ve `duyurulariSuz` SİLİNİR (grep ile başka
   tüketici olmadığı kanıtlanır: `grep -rn "siniflariSuz\|duyurulariSuz" apps/web/src apps/web/tests`); `ChildRow/GuardianRow/…` tip
   ithalleri kalkar.
4. Testler: `komut-kutusu.test.tsx` — beş `vi.mock` yerine `vi.mock('../../src/components/layout/komut-arama-api', …)` (`fetchKomutArama`);
   mevcut 16 senaryo davranışı korunur + yeni: (a) kurucu "ay" yazınca RPC TEK kez `{orgId, varyantlar: turkishSearchVariants('ay'),
   locationId, bolumler: 5 bölüm}` ile çağrılır; (b) öğretmen → `bolumler` `['ogrenci','sinif','duyuru']`; (c) parent → RPC HİÇ çağrılmaz;
   (d) 6 öğrenci döndüğünde 5 satır (tavan — sunucu 5 verse de istemci `slice` kalır). `komut-kutusu-mantik.test.ts` fikstürleri yeni
   tiplere; `siniflariSuz`/`duyurulariSuz` testleri (varsa) silinir.
5. Kanıt: `npx vitest run tests/components/komut-kutusu.test.tsx tests/components/komut-kutusu-mantik.test.ts tests/components/
   hizli-eylemler-katalog.test.ts tests/components/son-kullanilanlar.test.ts tests/e2e-import-zinciri-bekcisi.test.ts`; `tsc --noEmit`.

### Opus kapısı (Dalga A)

`git diff --name-only` sahiplik; `tsc --noEmit` (web + shared); `npx eslint .`; Sonnet-A `db reset` + `test db` (130 / ≥ 6188) kendisi
koşar; Sonnet-B'nin beş testi + `tests/e2e-import-zinciri-bekcisi.test.ts` kendisi koşar; `npm run build`; e2e
`npx playwright test --config=e2e/playwright.config.ts komut-kutusu` (1 passed); mutasyon: (a) migration'da öğretmen için `veliler`
kapısını kaldır → pgTAP kırmızı; (b) `komut-kutusu.tsx`'te `bolumler` her zaman 5 → öğretmen testi kırmızı; (c) kaçış satırını sil →
`['%']` testi kırmızı. Kanıtsız beyan bulgudur. Ayrıca: `grep -rn "fetchChildrenPage\|fetchGuardiansPage\|fetchStaffMembers\|fetchClasses\|
fetchAnnouncements" apps/web/src/components/layout/komut-kutusu.tsx` → 0 satır.

**Kabul (Dalga A):** yukarıdaki kapıların tamamı yeşil; `95_g40` yeşil (anon EXECUTE listesi DEĞİŞMEZ); `komut-kutusu.spec.ts` 1/1.

---

## Dalga B — Realtime şerit + kura düğmesi + seed (1 koşu · `G86-B`, Dalga A commit'lendikten sonra) — Sonnet-A ‖ Sonnet-B

### Sonnet-A — SQL + seed (yalnız bu dosyalar)

- Create: `supabase/migrations/20260924100000_g86_platform_duyuru_realtime.sql`
- Create: `supabase/tests/database/126_g86_platform_duyuru_realtime.sql`
- Modify: `supabase/seed.sql` (yalnız satır 105-110 bloğu)

Adımlar:
1. Migration: rollback yorumu (`drop trigger platform_duyuru_yayin on public.platform_announcements; drop function
   public.platform_duyuru_degisti(); drop policy platform_duyuru_dinle on realtime.messages;`); fonksiyon `public.platform_duyuru_degisti()
   returns trigger language plpgsql security definer set search_path = ''` gövde `perform realtime.send(jsonb_build_object('op', tg_op),
   'degisti', 'platform-duyuru', true); return null;`; `revoke all on function public.platform_duyuru_degisti() from public, anon,
   authenticated, service_role;` (yalnız-tetikleyici saf fonksiyon — dar duruş); `create trigger platform_duyuru_yayin after insert or
   update or delete on public.platform_announcements for each statement execute function public.platform_duyuru_degisti();`; `create policy
   platform_duyuru_dinle on realtime.messages for select to authenticated using (realtime.topic() = 'platform-duyuru' and extension =
   'broadcast');` (INSERT politikası BİLEREK yok).
2. pgTAP 126 `plan(N)` (N ≥ 8): tetikleyici var (`pg_trigger` `tgname='platform_duyuru_yayin'`, `tgenabled`) · fonksiyon `prosecdef` +
   `proconfig` `search_path=` · anon/authenticated/service_role EXECUTE yok · `pg_policies` `schemaname='realtime' and tablename='messages'
   and policyname='platform_duyuru_dinle'` `cmd='SELECT'` · yalnız `authenticated` rolü · **işlev**: `postgres` olarak
   `platform_announcements`a bir satır insert → `realtime.messages` içinde `topic='platform-duyuru' and event='degisti' and
   extension='broadcast' and private` satır sayısı +1 (before/after) · `update … set yayinda=false` → +1 daha · INSERT politikası YOK
   (`pg_policies` `cmd='INSERT'` bu topic için 0).
3. `seed.sql`: Elif insert'ine `blood_type` kolonu + `'A Rh+'` değeri.
4. Kanıt: `db reset` + `test db` (131 / ≥ 6196 PASS); `docker exec supabase_db_anaokulu psql -U postgres -d postgres -Atc "select
   p.blood_type from child_health_profiles p join children c on c.id=p.child_id where c.first_name='Elif'"` → `A Rh+`; `95_g40` yeşil.

### Sonnet-B — İstemci (yalnız bu dosyalar)

- Create: `apps/web/src/features/platform-duyuru/use-platform-duyuru-realtime.ts`
- Modify: `apps/web/src/components/layout/platform-duyuru-seridi.tsx`
- Modify: `apps/web/tests/components/platform-duyuru-seridi.test.tsx`
- Create: `apps/web/tests/features/platform-duyuru-realtime.test.ts`
- Modify: `apps/web/src/features/academic-year/tipler.ts`
- Modify: `apps/web/src/features/academic-year/components/devir-sonuc-adimi.tsx`
- Modify: `apps/web/src/features/academic-year/components/devir-sihirbazi.tsx`
- Modify: `apps/web/src/features/academic-year/messages.ts`
- Create: `apps/web/tests/features/academic-year/devir-sonuc-adimi.test.tsx`
- Modify: `apps/web/tests/routes/settings-egitim-yili.test.tsx` (yalnız kura düğmesi için gereken mock/assert eklemesi)
- Create: `apps/web/e2e/platform-duyuru-realtime.spec.ts`

Adımlar:
1. Hook (`use-messages-realtime.ts` kalıbı: StrictMode temizliği `removeChannel`, `SUBSCRIBED` → `hazir`): `supabase.channel('platform-duyuru',
   { config: { private: true } }).on('broadcast', { event: 'degisti' }, () => void queryClient.invalidateQueries({ queryKey:
   platformDuyuruKeys.aktif(hedef) })).subscribe(...)`; `etkin=false` → efekt erken döner, `false`.
2. Şerit: `PlatformDuyuruSeridiIc` içinde `const hazir = usePlatformDuyuruRealtime(hedef !== 'giris', rpcHedef)`; bileşen boş listede
   de HER ZAMAN `<span data-realtime={hazir ? 'ready' : 'pending'} className="hidden" />` basar (e2e bekleme çıpası; görsel etkisi yok).
   `refetchInterval: 60_000` AYNEN.
3. Testler: `platform-duyuru-realtime.test.ts` (node projesi; `messages.test.ts` kanal mock'u kalıbı): kanal adı/`private:true`, event
   `degisti` dinlenir, callback `invalidateQueries` doğru anahtarla, `SUBSCRIBED` → `true`, `etkin=false` → `channel` HİÇ çağrılmaz,
   unmount → `removeChannel`. `platform-duyuru-seridi.test.tsx`: hook `vi.mock` ile sahte; `giris` hedefinde `etkin=false`, diğerlerinde
   `true`; `data-realtime` işareti her durumda DOM'da.
4. Devir: `tipler.ts` `onKuraGit?`; `devir-sonuc-adimi.tsx` `{onKuraGit ? <Button variant="secondary" onClick={onKuraGit}>{M.sonuc.kuraGit}
   </Button> : null}` (Şube dağıtımı düğmesinden sonra); `devir-sihirbazi.tsx` `usePermission` + `useQuery(orgFeaturesQueryOptions(orgId))`
   → `onKuraGit={can('lottery.manage') && features.data?.lottery ? () => navigate('/lottery/draw') : undefined}`; `messages.ts`
   `sonuc.kuraGit`.
5. Testler: `devir-sonuc-adimi.test.tsx`: prop yokken düğme YOK; prop varken var ve tıklanınca çağrılır; dört mevcut düğme aynen.
   `settings-egitim-yili.test.tsx`: mevcut senaryolar yeşil (features mock'u gerekiyorsa `orgFeaturesQueryOptions` için `vi.mock` kısmi,
   `importOriginal`lı).
6. e2e `platform-duyuru-realtime.spec.ts` (ithaller: `./helpers/kurulum` `yeniOkulKur`/`platformYetkilisiKur`, `./helpers/giris`;
   `../src/` altından yalnız zod'suz sözlükler — `PLATFORM_ADMIN_METIN` `platform-sistem-egilim.spec.ts`te kanıtlı): iki bağlam —
   (1) okul kurucusu `/dashboard`ta, `[data-realtime]` `ready` beklenir (20 s); (2) platform yetkilisi `/admin/login` → `/admin/announcements`
   → yeni duyuru (tür bilgi, hedef tümü, başlık benzersiz) yayınlar; (1) SAYFA YENİLENMEDEN başlık şeritte görünür (`toBeVisible`, 15 s —
   60 sn yoklamadan KISA olduğu için Realtime'ı kanıtlar); temizlik: duyuru geri çekilir (yayından kaldır) ve teardown kalıbı.
7. Kanıt: hedefli vitest (6 dosya) + `tsc --noEmit` + e2e spec 1/1 (`npx playwright test --config=e2e/playwright.config.ts
   platform-duyuru-realtime`; Sonnet-B e2e koşabilir — yerel yığın açık, `edge_runtime` ayakta).

### Opus kapısı (Dalga B)

Sahiplik; `tsc`; eslint; Sonnet-A `db reset`+`test db` (131 / ≥ 6196); Sonnet-B'nin 6 vitest dosyası + `design-guard` + `e2e-import-zinciri-bekcisi`;
`npm run build`; e2e `platform-duyuru-realtime` 1/1 + `kura-kabul` (dokunulmadı, regresyon); mutasyon: (a) politikayı `to anon` yap → pgTAP
kırmızı; (b) hook'ta `invalidateQueries` sil → hook testi kırmızı; (c) `onKuraGit` koşulunu kaldır → sonuç adımı testi kırmızı; (d) seed
`blood_type` sil → psql kanıtı boş. Görsel: Opus `/settings/okul/egitim-yili` sonuç adımı düğme dizilişini rapor eder (yalnız DOM).

**Kabul (Dalga B):** kapılar yeşil; `27_messages.sql` yayın üyeliği testi (yalnız `messages`) yeşil — `platform_announcements` yayına
EKLENMEZ (broadcast, publication değil).

---

> **A KAPANDI 2026-09-22** — `wf_e21ec0ff` (6 ajan ≈ 1,09 M / 40 dk, kabul tur 1); commit'ler `73c5867c` · `0cd53a92`.
> **B KAPANDI 2026-09-22** — `wf_64aae7c3` (7 ajan ≈ 1,11 M / 40 dk, kabul tur 1); commit'ler `55322375` · `4e320040`. **G86 KAPANDI** — rapor `docs/audit/86-kucuk-supurme.md`.

## Kapanış (Fable)

Her dalga: build + lint + bundle + TAM vitest + `db reset`/`test db` + deno check + e2e (`komut-kutusu`, `platform-duyuru-realtime`,
`kura-kabul`) → iki `feat(g86)` commit (sahip başına) → Dalga B sonra rapor `docs/audit/86-kucuk-supurme.md` + teknik-mimari §11.1
(komut kutusu notu, duyuru şeridi Realtime, devir sonuç adımı) + §19 + CLAUDE.md damga `20260924100000` + envanter Rev. 2 (C5-T4 ✅,
C10 Realtime ✅, C9 kan grubu ✅, C8 kura bağlantısı ✅) + hafıza. Push YOK.
