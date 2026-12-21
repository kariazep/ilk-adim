# G66 — Şube dağıtımı ekranı · Uygulama Planı

> **Ajan dağıtımı:** her dalga `fable-opus-sonnet` (Opus böler → Sonnet-A ‖ Sonnet-B → Opus denetler, ≤ 2 düzeltme turu). Fable kod yazmaz;
> kapı + commit Fable'ındır. Dalga D'nin görsel turu ve Dalga E (belgeler) Fable'ındır.

**Hedef:** Kurucu/Yönetici'nin `/branches` sihirbazında kapsam + kuralları seçip dengeli sınıf yerleşimi önerisi alması, satırdaki sınıf
seçiciyle düzeltmesi (kapasite/yaş grubu sert), taslağı kaydedip tek transaction'da uygulaması.

**Mimari:** öneri istemcide saf `@shared/class-distribution.ts` (tohumlu, deterministik; kura motorunun skor mantığı, motora dokunulmaz);
üç DEFINER RPC (`get_distribution_roster` · `save_distribution` · `apply_distribution`); `distributions` tablosu taslak/uygulandı; iki yeni
denetim eylemi; `features/distribution/` 3 adımlı sihirbaz.

**Spec:** `docs/superpowers/specs/2026-09-17-g66-sube-dagitimi-design.md` (K1-K4, F1-F7; §0-§6 — §2 algoritma, §3 RPC sözleşmeleri, §4 ekran).

## Küresel kısıtlar (her görev kartına dahil)

- CLAUDE.md: Fable kod yazmaz; Sonnet `npm run build` koşmaz (D dalgasında tek Sonnet istisnası), commit atmaz, atanmamış dosyaya dokunmaz;
  UI metni yalnız `messages.ts`; ham hex/`dark:`/ham `<button>`/`<input>` yok; Badge 5 tone; yeni bağımlılık YOK; `NOT IN (select` yok;
  `service_role` istemcide yok; kişisel veri `localStorage`'a yazılmaz; `lottery-engine.ts` DOKUNULMAZ.
- Migration damgası **`20260917120000`** (en büyük `20260917110000`); baş yorumda geri alma; üçlü `revoke` + `grant … to authenticated`
  (HEAD'de olmayan `service_role` EKLENMEZ). pgTAP `113_g66_sube_dagitimi.sql`; `plan(N)` gerçek; `throws_ok` 4-argümanlı; `has_index` yasak;
  K4 sahte-yeşil kuralı.
- Deno yok. Supabase CLI pinli. Grep ölçütleri kod satırında/dar dizin (yorum sayılır). Her iddia komut + çıktı özeti. Opus düşük bulguları
  sonraki dalgaya. Plan taslak kod blokları HEAD'den kopyalanır (G65 ACL dersi).
- Tarih/rastgelelik: shared modül `Date.now`/`Math.random` KULLANMAZ (referans tarihi ve tohum girdidir).

## Faz 0 — Keşif çapaları

| Alan | Bulgu |
|---|---|
| `distributions` | `20260803110000:143-170`; RLS `distributions_select` owner/admin (`20260808120000:72`); `grant all … anon, authenticated, service_role` mirası (yazma politikası yok → RPC dışı yazma RLS'de düşer); `set_updated_at` trigger var |
| Kura motoru skoru | `lottery-engine.ts:704-1000`: `DistributionUnit` (aile birimi), skor 5000 (SE tavanı) / 3000 (ayrı) / 500 (SE ideal) / cinsiyet+kova terimleri; `lotteryShuffle(ids, seedHex)` (`lottery-shuffle.ts:80`, async, SHA-256 tabanlı) |
| sha256 | `lottery-commitment.ts:45` `sha256Hex(bytes)` (dosya-içi, export DEĞİL) → shared modül kendi küçük `sha256Hex` yardımcısını `crypto.subtle.digest` ile yazar (kopya gerekçesi yorumda) ya da `lottery-shuffle.ts`'in `sha256`ü export edilirse onu kullanır (ihracat DEĞİŞİKLİĞİ motoru etkilemez — plan: `lottery-commitment.ts`'e dokunma, `canonicalJson` + yeni `sha256Hex` shared modülde) |
| Kapılar | `role_can(current_role(org),'class.manage')`; aktif abonelik (`subscriptions status in ('active','trialing')`); `current_location_ids(org)`; `children.status='active' and deleted_at is null` |
| Kardeş | `child_guardians(child_id, guardian_id)` → `min(guardian_id)` = `family_key` |
| Yaş | referans = `academic_year` ilk yılı `-09-01`; tam yıl = `extract(year from age(referans, birth_date))` (SQL) / yerel bileşenlerle (TS, `date-utils` kalıbı) |
| Nav | `nav-items.ts` Kayıt grubu (`/lottery/applications`, `/lottery/draw`, `/lottery/prereg`); `NavItem { label, to, icon, izin }`; `NAV_METIN.oge.*` |
| Router | `router.tsx:545` `{ path: '/branches', element: <Navigate to="/" replace /> }` → lazy sayfa; `RequireNotAccounting` bloğu içinde |
| UI | `AdimPatikasi`, `KaydedilmemisUyari`, `UyariKutusu`, `Badge`, `Select`, `RadioGroup`, `Checkbox`, `Input`, `ConfirmDialog`, `Card`, `Skeleton`, `EmptyState`, `UnauthorizedState`, `PageHeader`, `PageContainer` |
| Test harness | `tests/routes/children-import.test.tsx` (G64) — QueryClient + memory router + `use-organization`/`use-locations` mock + api `importOriginal` |
| e2e | `kurulum.ts` `yeniOkulKur()` (1 sınıf `Kelebekler`), `iceAktarDosyasiUret` (G64); sınıf ekleme UI `/classes` ya da REST (`classes` insert service_role) |
| Denetim | `entity_type` varlık adı: `'distribution'`, `'child'`; katalog 4 yer |

---

## Dalga A — SQL (1 koşu · `G66-A`)

> **KAPANDI 2026-09-17 — koşu `wf_ea96eefe-227` (4 ajan, ≈ 0,77 M token, 45,4 dk, kabul tur 0).** Fable kapısı: `db reset` temiz · pgTAP
> **118 / 5675 PASS** (113 `plan(39)`) · vitest 4 dosya / 19 · `tsc`/lint temiz · 8 dosya. Sonnet-A kırmızı-önce dersi: ilk yazımda 3 assert
> MVCC/RLS bağlamı yüzünden kırmızı (rol geçişi sonrası okuma) — düzeltildi. **Opus bulguları → Dalga B'ye (B0 "A artıkları"):** (orta) yaş
> grubu deseni migration'da iki yerde (`substring` + `regexp_match`) — tek literal'e indirilir ve parite testi TÜM eşleşmeleri denetler;
> (düşük) `save_distribution` `criteria` doğrulaması `location_id`/`referans_tarihi` anahtarlarını da ölçer; (düşük) `result.yerlesen`'de aynı
> `child_id` iki kez → `gecersiz_girdi` (+ pgTAP assert); (düşük) `AUDIT_KAYIT_TURU_ETIKETLERI`'ne `'distribution'` etiketi.

**Dosyalar:** `supabase/migrations/20260917120000_g66_sube_dagitimi.sql` (YENİ; Sonnet-A) · `supabase/tests/database/113_g66_sube_dagitimi.sql`
(YENİ; Sonnet-A) · `packages/shared/src/audit-actions.ts` + `apps/web/src/features/audit/etiketler.ts` + `teknik-mimari.md` §7.2c Katalog satırı
(Sonnet-B) · `apps/web/tests/legal-sql-paritesi.test.ts` kalıbıyla YENİ `apps/web/tests/yas-grubu-sql-paritesi.test.ts` (Sonnet-B — SQL deseni
`import.meta.glob ?raw` ile migration'dan okunur, TS deseni `@shared/class-distribution`'dan; B dalgası modülü yazana dek test DESENİ
`packages/shared/src/yas-grubu.ts` küçük saf modülde (Sonnet-B yazar: `YAS_GRUBU_DESENI`, `yasGrubuAyristir(s): [number, number] | null`)).

**RPC sözleşmeleri:** spec §3 AYNEN. Ek ayrıntı:
- `get_distribution_roster`: `p->>'academic_year'` zorunlu (`^\d{4}-\d{4}$` değilse `gecersiz_girdi`); `location_id` verildiyse `current_location_ids`
  içinde olmalı (değilse `yetkisiz`); dönüş sıralı (`last_name, first_name`; sınıflar `name`).
- `save_distribution`: `criteria`/`result` jsonb doğrulaması (anahtar varlığı; `yerlesen` dizisi; `class_ids` dizisi); `period` = `academic_year`;
  `seed` = `criteria->>'seed'` (64 hex) ayrıca `distributions.seed` kolonuna; `result_hash` 64 hex zorunlu; `created_by = auth.uid()`.
- `apply_distribution`: kapılar spec §3; kapasite sayımı `count(*) filter (where status='active' and deleted_at is null)` + `yerlesen`
  hareketleri; yaş deseni `substring(age_group from E'^\\s*(\\d{1,2})\\s*-\\s*(\\d{1,2})\\s*[yY][aA][şŞsS]\\s*$')`; referans
  `to_date(split_part(period,'-',1)||'-09-01','YYYY-MM-DD')`; yaş `extract(year from age(referans, birth_date))`.
**pgTAP (≥ 24 assert):** spec §3 listesi + izolasyon (org2 taslağı org1'den `apply` → `gecersiz_girdi`) + K4 pozitif eşleri.
**Kabul:** `db reset` temiz; `test db` tam yeşil; 113 `plan(N)` = assert sayısı; katalog 2 eylem 4 yerde (`audit-actions.test`, parite testi yeşil);
`yas-grubu-sql-paritesi.test.ts` (6 örnek: `"3-4 yaş"`, `"3 - 4 YAŞ"`, `" 4-5 yas "` geçer; `"karışık"`, `"3+"`, `""` null) yeşil; `tsc`/lint;
`git diff --stat` tam 7 dosya. **Yasaklar:** `lottery-engine.ts`, mevcut migration'lar, `distributions` politikası/grant'i değiştirmek.

---

## Dalga B — Ortak modül + api + metinler (1 koşu · `G66-B`)

> **KAPANDI 2026-09-17 — koşu `wf_b48667de-cbb` (4 ajan, ≈ 0,80 M token, 31,4 dk, kabul tur 0).** Fable kapısı: pgTAP **118 / 5677** (113
> `plan(41)`) · vitest 10 dosya / 145 (class-distribution 24) · `tsc`/lint temiz · 11 dosya. Opus: `sonucHash` pinli vektörü node crypto ile
> bağımsız üretti. Bulgular (ret yok): (orta, süreç) Sonnet-B api testi kırmızı-önce kanıtı sunmadı — Opus testlerin davranış ölçtüğünü
> okuyarak doğruladı; (düşük) api hata kalıbı repo emsaliyle (`throw new Error(error.message)` + `in` eşleme) tutarlı; (düşük) yeni modülde
> kırmızı-önce yalnız "modül yok" biçimindeydi.

**B0 — Dalga A artıkları (Sonnet-B'ye eklenir):** `supabase/migrations/20260917120000_g66_sube_dagitimi.sql` (yaş grubu deseni TEK literal:
`v_bounds := regexp_match(age_group, E'…')` sonucu hem varlık hem sınırlar için kullanılır, `substring` satırı kalkar; `save_distribution`
`criteria` şekli `location_id` (null ya da uuid metni) + `referans_tarihi` (`YYYY-MM-DD`) anahtarlarını da doğrular; `apply_distribution`
`yerlesen` içinde tekrar eden `child_id` → `gecersiz_girdi`) · `supabase/tests/database/113_g66_sube_dagitimi.sql` (+2 assert: mükerrer
child_id reddi; `criteria` eksik `referans_tarihi` reddi — `plan(41)`) · `apps/web/tests/yas-grubu-sql-paritesi.test.ts` (migrasyondaki
`E'^…$'` literal'lerinin TÜMÜ toplanır, hepsi birebir aynı ve TS deseniyle 6 örnekte eşit) · `apps/web/src/features/audit/etiketler.ts`
(`AUDIT_KAYIT_TURU_ETIKETLERI['distribution'] = 'Şube dağıtımı'`). Not: `NAV_METIN` `apps/web/src/components/layout/messages.ts`'tedir.

**Dosyalar:** `packages/shared/src/class-distribution.ts` (YENİ; Sonnet-A; `yas-grubu.ts`'i tüketir) · `apps/web/tests/shared/class-distribution.test.ts`
(YENİ; Sonnet-A) · `apps/web/src/features/distribution/api.ts` (YENİ; Sonnet-B) · `apps/web/src/features/distribution/messages.ts` (YENİ; Sonnet-B) ·
`apps/web/tests/features/distribution-api.test.ts` (YENİ; Sonnet-B) · `apps/web/src/components/layout/nav-items.ts` + `apps/web/src/features/nav/messages.ts`
(`NAV_METIN.oge.subeDagitimi` — dosya adı Faz 0'da doğrulanır; Sonnet-B).

**Arayüz (`@shared/class-distribution.ts`):**
```ts
export type Cinsiyet = 'female' | 'male' | 'unspecified' | null;
export interface DagitimCocuk { childId: string; ad: string; soyad: string; dogumTarihi: string; cinsiyet: Cinsiyet; classId: string | null; ozelEgitim: boolean; aileAnahtari: string | null }
export interface DagitimSinif { classId: string; ad: string; kapasite: number | null; yasGrubu: string | null; mevcut: number; academicYear: string; locationId: string; shift: 'sabah' | 'ogle' | null }
export interface DagitimKurallar { cinsiyet: boolean; yas: boolean; kardes: boolean; ozelEgitimTavan: number | null }
export type DagitimModu = 'sinifsizlar' | 'yeniden_dengele';
export type YerlesemeSebebi = 'kapasite' | 'yas_grubu' | 'kardes';
export interface DagitimGirdisi { mod: DagitimModu; siniflar: DagitimSinif[]; cocuklar: DagitimCocuk[]; kurallar: DagitimKurallar; referansTarihi: string; seedHex: string }
export interface SinifOzeti { sayi: number; kiz: number; erkek: number; ozelEgitim: number; kovalar: Record<string, number> }
export interface DagitimSonucu { yerlesen: { childId: string; classId: string }[]; yerlesemeyen: { childId: string; sebep: YerlesemeSebebi }[]; sinifOzet: Record<string, SinifOzeti> }
export function referansTarihi(academicYear: string): string;             // 'YYYY-09-01'
export function yasHesapla(dogumTarihi: string, referans: string): number;  // tam yıl (yerel bileşenler)
export function yasKovasi(dogumTarihi: string, referans: string): string;   // `${tamYıl} yaş`
export function tasimaUygunMu(cocuk: DagitimCocuk, hedef: DagitimSinif, hedefSayi: number, referans: string): YerlesemeSebebi | null;
export async function dagitimOner(g: DagitimGirdisi): Promise<DagitimSonucu>;   // lotteryShuffle async
export async function sonucHash(sonuc: Pick<DagitimSonucu, 'yerlesen' | 'yerlesemeyen'>): Promise<string>; // canonicalJson + sha256 hex
export function seedUret(): string;   // 32 bayt → 64 hex (crypto.getRandomValues; yalnız İSTEMCİDE çağrılır, test tohumu sabittir)
```
Skor ve akış spec §2. `cocuklar` `mod`'a göre havuza ayrılır; sabit dolular (`mod=sinifsizlar`'da seçili sınıfların mevcut çocukları `cocuklar`
içinde `classId` doluyken) sayaçlara girer ama yeniden yerleşmez.
**Testler (≥ 14):** spec §5 shared listesi + `sonucHash` sabit vektör + `seedUret` 64 hex.
**api.ts:** `fetchDistributionRoster`, `saveDistribution`, `applyDistribution`, `fetchDistributionDrafts` (RLS select), `distributionKeys`;
hata eşleme `mapDistributionError` (`kapasite_asimi`, `yas_grubu_uyumsuz`, `gecersiz_durum`, `yetkisiz`, `abonelik_yok`, `gecersiz_girdi` + `ortakHataMetni`).
**messages.ts:** `DISTRIBUTION_METIN` (başlık, adımlar, mod etiketleri + uyarı, kural etiketleri, sınıf kartı, satır, taşıma engeli sebepleri,
yerleşemedi sebepleri, taslak listesi, onay diyaloğu `(n, m) =>`, sonuç, hatalar, yetkisiz) — jargonsuz Türkçe.
**Kabul:** shared test ≥ 14 yeşil (kırmızı-önce); `grep -n "Date.now\|Math.random" packages/shared/src/class-distribution.ts` = 0 (kod satırı);
api testi 4 (rpc adları/gövdeleri); `nav-items` Kayıt grubunda `/branches` `izin: 'class.manage'`; `tsc`/lint; bekçiler (`nav-items-ozet`, design/turkce).

---

## Dalga C — Ekran (1 koşu · `G66-C`)

**Dosyalar:** `features/distribution/tipler.ts` (Opus ÖNCEDEN: `DagitimAdim`, `DagitimDurumu` {adim, secim, kurallar, oneri, taslakId, seedHex,
kaydedilmemis}, `SatirGorunumu`) · `use-dagitim.ts` (hook: roster sorgusu, öneri üretimi `dagitimOner`, taşıma `tasimaUygunMu`, kaydet/uygula mutasyonları,
`distributionKeys` + `childrenKeys.all` invalidation; Sonnet-B) · `components/kapsam-adimi.tsx` (Sonnet-A) · `components/oneri-adimi.tsx` + `sinif-karti.tsx`
+ `yerlesemedi-listesi.tsx` (Sonnet-A) · `components/sonuc-adimi.tsx` + `taslak-listesi.tsx` (Sonnet-B) · `components/dagitim-sihirbazi.tsx` (Sonnet-B) ·
`routes/branches.tsx` (YENİ, lazy; `class.manage` → `UnauthorizedState`; Sonnet-B) · `router.tsx` (redirect → sayfa; Sonnet-B) · showcase
`routes/dev/showcase/dagitim-section.tsx` + `showcase.tsx` (Sonnet-A) · testler: `tests/features/distribution/*.test.tsx` (A: kapsam/öneri/kart/yerleşemedi;
B: hook + sihirbaz), `tests/routes/branches.test.tsx` (B).
**Kabul:** rota testi ≥ 8 (4 durum, mod uyarısı, öneri, `Select` kilidi + sebep, uygula onayı, sonuç, yetkisiz); hook ≥ 8 (öneri, taşıma reddi,
kaydet, uygula başarı/`kapasite_asimi` → yenile, yeniden üret farklı tohum, taslak açma); design-guard/turkce-yerel/h1-parite/appshell-lazy yeşil;
`localStorage` 0; `router.tsx`'te `/branches` `Navigate` YOK; bundle: Opus `npm run build` + `check:bundle` (lazy chunk); `git diff --stat` Opus sayar.

---

> **KAPANDI 2026-09-17 — koşu `wf_be9bbbeb-fae` (6 ajan, ≈ 1,14 M token, 47 dk, kabul tur 1). Commit `eb4ca639`.** Fable kapısı: vitest
> 11 dosya / 116 (distribution 4 dosya / 37; bekçiler yeşil) · `tsc`/lint temiz · build `branches-*.js` 31,19 kB (gzip 9,43) · bütçe 247,59 /
> 260 KB · `localStorage` 0 · ham `<button>/<input>` 0 · `/branches` `Navigate` yok. Opus tur 0 RET (üçü Sonnet-A dosyalarında, tur 1'de
> kapandı): (yüksek) kampüs `Select` `value=''` + `SelectItem value=''` Radix `shouldShowPlaceholder('')` tuzağı → sentinel `__tumu__` (depo
> kalıbı `SENTINEL_TUMU`); (yüksek) yerleşemedi `Select` `value`siz + `placeholder`sız boş tetikleyici → `placeholder` (`yerlesemedi.secPlaceholder`);
> (düşük) taşıma seçicisinde aynı boş-dize kalıbı → sentinel. Tur 1 (düşük, bilgi): `DistributionDraft` `criteria`/`result` taşımıyor →
> `taslakAc` yalnız period/id/title/seed yükler, kapsam/kurallar elle yeniden seçilir → **Dalga D'ye taşındı (Sonnet-B işi)**. Ders: Radix
> Select'te boş dize hem `value` hem `SelectItem` için yasak; "tümü/yok" seçeneği sentinel sabitle yazılır.

---

## Dalga D — e2e (1 Sonnet · `G66-D`) + Fable görsel tur
`apps/web/e2e/sube-dagitimi.spec.ts` (spec §5 senaryosu; ikinci sınıf `classes` insert'i service_role REST ile `kurulum.ts` yardımcısı
`sinifEkle(okul, name, academicYear?, {capacity, ageGroup})` 4. opsiyonel parametre), `kurulum.ts` (yalnız ekleme; `CocukGirdisi.classId: string | null`).
Sonnet-A `npm run build && npm run test:e2e -- sube-dagitimi`. Fikstür yorumu: "2 sınıf (kapasite 2)" = toplam kapasite 2 (Arılar 1 + Uğur Böcekleri
1, `age_group` null), varsayılan Kelebekler kapsam dışı bırakılır; 3 sınıfsız çocuk `cocukEkle(classId: null)`. **Sonnet-B (C tur-1 düşük bulgusu):**
`api.ts` `DistributionDraft.criteria` (jsonb → camelCase, bozuksa null) + `use-dagitim.ts` `taslakAc` tam geri yükleme (mod/classIds/locationId/kurallar);
`distribution-api.test.ts` +2, `use-dagitim.test.tsx` +2.
Fable: 1280/375 × açık/koyu tur (3 adım, kilitli seçenek, yerleşemedi, uygula onayı, sonuç, yetkisiz) → D-1 (kullanıcı kararı).

> **KAPANDI 2026-09-17 — koşu `wf_f56ebb03-55b` (4 ajan, ≈ 0,62 M token, 25,8 dk, kabul tur 0). Commit `3ef725b8`.** Fable kapısı: vitest 7 dosya / 88
> (distribution-api 16→18, use-dagitim 9→11) · `tsc`/lint temiz · build + bütçe 247,59 / 260 KB · e2e `sube-dagitimi` yeşil (2,6 s; Opus 3 koşu + Fable 1).
> `messages.ts` importu Playwright yükleyicisinde ÇÖZÜLDÜ (G64'ün aksine; `support-session/messages` @shared'a uzanmıyor) — metinler üründen okunuyor.
> Opus bulguları: (orta, kapsam dışı → D-1) onay diyaloğu "0 değişecek" / sonuç "2 değişti": istemci `degisenSayisi` yalnız sınıf değiştirenleri,
> `apply_distribution` `degisen` yazılan her satırı sayıyor; e2e gözlenen davranışa (`sonuc(2,2)`) göre yazıldı, D-1 ile düzeltilecek; (düşük) kartın
> HEAD `it()` sayımı 17 yerine 16 (toplam +4 sağlandı); (düşük) `kurulum.ts` imza/tip genişletmesi iki satır "sildi" (katı genişleme).
> **Fable görsel turu** (1280/375 × açık/koyu; demo org'a 3. sınıf + 8 sınıfsız çocuk fikstürü, `.playwright-mcp/g66/01-18`): kapsam, öneri, kilitli
> `Select` seçenekleri (+sebep), yerleşemedi, onay, sonuç, taslak listesi, taslak açma (kriter geri yükleme çalışıyor), yetkisiz — iki temada düzgün,
> konsol temiz, 375'te yatay taşma yok. Bulgular T-1..T-5 → **D-1 (kullanıcı kararı)**.

---

## Dalga D-1 — Görsel tur bulguları T-1..T-5 (1 koşu · `G66-D1`; kullanıcı kararı "a) hepsini kapat", 2026-09-17)

**Sonnet-A (SQL + e2e):** `supabase/migrations/20260917130000_g66_d1_sayac_tanimi.sql` (YENİ; `create or replace function public.apply_distribution(jsonb)`
gövdesi `20260917120000` satır 272-480'den BİREBİR kopyalanır, YALNIZ sayaçlar değişir: `v_yerlesen_count` = `updated` içinde `old_class_id is null` olan
satır sayısı (sınıfsızdan sınıfa), `v_degisen_count` = `old_class_id is not null` olanlar (sınıftan sınıfa); `jsonb_array_length(v_yerlesen)` satırı kalkar;
audit diff ve dönüş anahtarları AYNI; başta rollback yorumu; üçlü `revoke` + `grant … to authenticated` (HEAD ACL birebir, `service_role` YOK) ·
`supabase/tests/database/113_g66_sube_dagitimi.sql` (assert 31 `'2:1'` → `'1:0'`; 36'nın açıklaması "= yazılan satır"; +1 assert: önceden sınıflı bir
çocuğu BAŞKA sınıfa taşıyan yeni taslak fikstürü → `'0:1'`; `plan(42)`) · `apps/web/e2e/sube-dagitimi.spec.ts` (sonuç assert'i `sonuc(2, 0)`, uzun
"gözlenen davranış" yorumu tek cümleye iner). Sonnet-A koşar: `npx -y supabase@2.116.0 db reset` → `npx -y supabase@2.116.0 test db` (113 dahil tüm
pgTAP) → `npx vite build && npx playwright test --config=e2e/playwright.config.ts sube-dagitimi --reporter=list`.
**Kabul A:** pgTAP 113 `plan(42)` yeşil ve tam süit yeşil (sayı raporda); e2e `sonuc(2,0)` ile yeşil; yeni migration damgası dizin maksimumundan büyük;
ACL satırları HEAD ile birebir; `git diff --stat` yalnız 3 dosya.

**Sonnet-B (istemci):** `features/distribution/messages.ts` (YALNIZ ekleme: `dugmeler.kapsamaDon` "Kapsama dön", `taslakAlani.kaydedildi` "Taslak kaydedildi.",
`taslakListesi.uygulandi` "Uygulandı", `taslakListesi.kopyaOlarakAc` "Kopya olarak aç", `taslakListesi.kopyaEki` " (kopya)", `kapsamaDonOnay`
{baslik, aciklama, onayla, vazgec} — kaydedilmemiş elle taşımalar kaybolur uyarısı) · `use-dagitim.ts` (T-1: `taslagiKaydet` başarıda
`toast.success(M.taslakAlani.kaydedildi)`; T-2: `kapsamaDon()` → adim 1, `oneri` null, `atamalar` {}, `kirli` false, `seedHex`/`taslakId`/`taslakBaslik`
KORUNUR; T-4: `taslakAc` criteria doluysa kapsam+kurallar yüklenir ve roster hazır olunca AYNI tohumla `oneriUret` otomatik koşar → adim 2 (bekleyen
bayrak + `useEffect`, roster anahtarı değişebileceği için `rosterQuery.data` beklenir; criteria null ya da `classIds` boşsa adim 1'de kalır); T-5:
`status === 'applied'` taslak "kopya" olarak açılır — `taslakId` null, `taslakBaslik` = başlık + `kopyaEki`, tohum korunur) · `components/oneri-adimi.tsx`
(T-2: eylem çubuğuna `Kapsama dön` `Button variant="ghost"`; `kirli` true ise `ConfirmDialog` ile onay, değilse doğrudan `onKapsamaDon`) ·
`components/taslak-listesi.tsx` (T-5: `applied` satırda `<Badge tone="success">` "Uygulandı" + düğme metni "Kopya olarak aç") ·
`components/dagitim-sihirbazi.tsx` (`kirli`/`onKapsamaDon` kablolama) · `routes/dev/showcase/dagitim-section.tsx` (yeni zorunlu prop'lar) · testler:
`tests/features/distribution/use-dagitim.test.tsx` (+4: kaydet toast'u, kapsamaDon durum, taslakAc → otomatik öneri + adim 2 aynı tohum, applied →
kopya), `tests/features/distribution/oneri-adimi.test.tsx` (+2: düğme çağrısı, kirli → onay diyaloğu), `tests/features/distribution/taslak-listesi.test.tsx`
(YENİ, ≥3: rozet, düğme metni, `onAc`).
**Kabul B:** listelenen testler yeşil ve sayılar (+4/+2/+3); `tsc`/lint; design-guard/turkce-yerel/h1-parite/token-showcase/ui-showcase yeşil; UI metni yalnız
`messages.ts`; Badge 5 tone dışına çıkılmaz; Opus `npm run build` + `check:bundle`.

---

> **KAPANDI 2026-09-17 — koşu `wf_6d9b0169-8de` (4 ajan, ≈ 0,59 M token, 19,8 dk, kabul tur 0). Commit `5d3e4b68`.** Fable kapısı: hedefli vitest 12
> dosya / 119 (use-dagitim 11→16, oneri-adimi 11→13, taslak-listesi YENİ 5) · `tsc`/lint · build `branches-*.js` 33,32 kB (gzip 10,07) · bütçe 247,59 /
> 260 KB · headers · e2e `sonuc(2,0)` yeşil · pgTAP `db reset` + **118 / 5678** (113 `plan(42)`). Tam vitest 337 dosya / 6186: **1 kırmızı** —
> `use-locations-mock-bekcisi` bekçisi `tests/routes/branches.test.tsx`'teki çıplak `vi.mock(use-locations, () => …)` fabrikasını yakaladı (Dalga C
> artığı; Opus C/D/D-1 hedefli kapıları bu bekçiyi koşmamıştı) → **D-2** tek-Sonnet koşusu. Opus D-1 bulguları (düşük ×3, rapor 67 §5'e):
> `kapsamaDonOnay.vazgec` ölü anahtar (ConfirmDialog vazgeç metni `UI_METIN`den); otomatik öneri `kirli: true` bırakıyor (taslağı açar açmaz
> "Kapsama dön" onay soruyor); applied+criteria kesişimi testsiz. Opus, yeni pgTAP assert'inin yaş/kapasite kapılarını hak ederek geçtiğini elle
> hesapladı (408 → 4 yaş, Lale '3-4 yaş' 1/5).

**D-2 — bekçi düzeltmesi (tek Sonnet · `G66-D2`):** `apps/web/tests/routes/branches.test.tsx` satır 22 → kanonik `async (ithalAt) => ({ ...(await
ithalAt<…>()), useLocations: vi.fn() })` kalıbı. Kabul: bekçi 3/3 + branches 8/8, `tsc`, tek satır diff. Ders: Opus hedefli kapısına depo bekçileri
(`tests/shared/*-bekcisi*`) da eklenmeli — Dalga E kapısı tam vitest'i zaten koşuyor.

---

## Dalga E — Fable

> **KAPANDI 2026-09-17.** D-2 koşusu `wf_1dfc923a-fef` (3 ajan, ≈ 0,22 M token, 3,9 dk, kabul tur 0) → commit `351ca504`. Tam kapı: vitest
> **337 dosya / 6186 test** yeşil (82 s) · `tsc`/lint temiz · build + bütçe 247,59 / 260 KB · headers · pgTAP 118 / 5678 · e2e `sube-dagitimi` yeşil ·
> D-1 düzeltmeleri tarayıcıda yeniden doğrulandı (`.playwright-mcp/g66/19-20`). Rapor `docs/audit/67-sube-dagitimi.md`; teknik-mimari §7.2v (YENİ),
> §11.1 #25e + Yakında notu, §15.1, §19; CLAUDE.md damga `20260917130000`; yol haritası 8.5 KAPANDI; hafıza `g66-sube-dagitimi`. Push + CI kanıtı
> rapor 67 §4 "Bulut" satırında.

Tam kapı → commit → push → CI + otomatik e2e → rapor 67 → teknik-mimari §7.2b (`distributions` kullanımı, RPC'ler), §7.2c, §11.1 `/branches`
satırı ✅, §19; yol haritası 8.5; CLAUDE.md damga `20260917120000`; hafıza.
