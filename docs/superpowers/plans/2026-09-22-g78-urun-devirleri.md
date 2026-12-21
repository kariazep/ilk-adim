# G78 — Ürün Devirleri: Küçük UX + Kozmetikler (Envanter Rev. 2 P4) — Uygulama Planı

> **For agentic workers:** `fable-opus-sonnet` ile dalga dalga koşulur (Opus böler → Sonnet-A ‖ Sonnet-B → Opus denetler). Fable kod yazmaz; Dalga C
> görsel turu Fable'ın Playwright MCP doğrulamasıdır. Her Workflow çağrısından ÖNCE `cd "E:/Proje/Kayıt"`. Temiz çalışma ağacıyla başlanır
> (`git status` boş, `dev`, HEAD `a57b2b87`). Brainstorming sınıflandırması: **bounded** (var olan akışlara küçük dokunuş); kullanıcı kapsamı
> "Hepsi (kozmetikler dahil)" seçti (2026-09-22).

**Hedef:** Envanter Rev. 2 §B1.3, B1.6, B2.3-B2.7, B2.10, B2.11, B2.14'ün kanıtlı kalemlerini kapatmak: G66 şube dağıtımı `kirli`/`result_hash` uyarısı ·
G67 "Taslaktan devam et" gerçek geri yükleme · use-devir aktif kampüs eşiği · `useOrganization.refetch` sabit referans (exhaustive-deps 7 → 6) · MFA sözlüğü ·
pgTAP 119 fail-open · G70/G71 kozmetik nitler (paket kartı, okul adı hücresi, denetim filtre çubuğu, mobil gün başlığı a11y, `/admin/system` hata düzeni,
cron mesaj etiketi, `?aktor=` 90 gün dışı aktör) · manage-mfa `Retry-After` · prereg çip X.

**Mimari:** Tek migration (aktör listesi RPC'sine isteğe bağlı `p_dahil uuid` — drop + create, üçlü revoke, pgTAP 121). Diğer her şey istemci/EF/test.
Yeni npm paketi YOK. UI metinleri i18n sözlüklerinden (`DISTRIBUTION_METIN`, `ACADEMIC_YEAR_METIN`, `PLATFORM_ADMIN_METIN`).

**Stack:** React 19 + TanStack Query + Radix + Tailwind v4 token'ları; vitest (jsdom/node); Deno EF; PostgreSQL/pgTAP; Playwright MCP (görsel tur).

**Spec:** bu planın §0'ı (keşif + karar). Kaynak: raporlar 56 §6 #4, 63 §5, 66 §5 #1-#2, 67 §5 #2-#4, 68 §5 #1/#6, 71 §5, 72 §5; hafıza G43.

---

## §0 Keşif ve karar kaydı (Fable, 2026-09-22)

| # | Kalem | Bulgu / karar |
|---|---|---|
| K1 | BAYAT (plana girmez) | `srSuresiDoldu` (kaynakta yok — G43 hafızası bayat) · EF `organizationId` UUID kapısı (`platform-admin/index.ts:49` `UUID_PATTERN`, G60-B1) · `errorUpdatedAt` testi (`tests/ui/kabuk-bildirim.test.tsx`) · `assertInviteRate` Sentry asimetrisi (`manage-staff`'ta Sentry çağrısı yok) · sessions `.or(` ikinci operand (kaynakta `.or(` yok) · pgTAP 100 assert 10 (totolojik değil: `durum=tumu` 4 fikstür id'sini kapsar) · "6 istisna" aslında 7 `eslint-disable` |
| K2 | G66 `kirli` (rapor 67 #2) | `use-dagitim.ts:381` otomatik öneri `kirli: true` yazıyor → `false`; yalnız elle taşıma (`:417`, `:427`) `true`. |
| K3 | G66 `result_hash` uyarısı (rapor 67 #4) | `DistributionDraft.resultHash` var, `taslakAc` kopya/asıl açarken tohumu koruyup öneriyi yeniden üretiyor. Durum'a `acilanHash: string \| null` + `kayitliSonuctanFarkli: boolean`; `oneriUret` sonrası `sonucHash(oneri)` ≠ `acilanHash` ise bayrak; `oneri-adimi.tsx` `UyariKutusu` ile metin gösterir. |
| K4 | G67 "Taslaktan devam et" (rapor 68 #1) | `academic_year_rollovers` `criteria`/`result_hash` kolonları `academic_year_rollovers_yonetici_select` + `grant select … authenticated` ile okunabilir (migration `20260917150000:90,109`) — RPC/migration GEREKMEZ. `ROLLOVER_SELECT`'e `criteria,result_hash` eklenir; `useDevir.taslaktanDevam()` planı (`kaynakAd` roster sınıf adından `sourceClassId` ile), kuralları, tohumu, `taslakId`'yi ve `kaydedilenHashRef`'i geri yükler; `egitim-yili.tsx:97` düğmesi `taslakVar` iken bunu çağırır. |
| K5 | use-devir kampüs eşiği (rapor 68 #6) | `useLocations()` pasif kampüsleri de döndürür (`use-locations.tsx:20` bilinçli). Sunucu (`apply` RPC) yalnız erişilebilir/aktif kampüsleri sayar. İstemci `aktifKampusler = locations.filter((l) => l.isActive)` ile `planSatiriEkle` varsayılanı (`:346`) ve doğrulama eşiği (`:294`) ölçer; B8 yorumları güncellenir. |
| K6 | `useOrganization.refetch` (B2.11) | `use-organization.tsx:235` `refetch: () => void query.refetch()` her `value` hesabında yeni referans. `useCallback(() => { void query.refetch(); }, [query.refetch])` (TanStack v5 `refetch` sabit) → `organization-suspended.tsx:62` `useEffect(..., [refetch])`, `eslint-disable` kalkar (7 → 6; kalan 6 gerekçeli veri-kaybı korumaları, DOKUNULMAZ). |
| K7 | MFA sözlüğü (rapor 66 #2) | `MFA_METIN.hatalar.hizSiniriBaslik` kod→metin tablosunun içinde tek istisna; `MFA_METIN.hizSiniriBaslik` (kardeş anahtar) olur, tek tüketici `messages.ts:283`. |
| K8 | pgTAP 119 assert 42 | `isnt((select …), 21, …)` NULL'da geçer → `isnt(coalesce((select …), -1), 21, …)`. Yalnız test dosyası; `plan(N)` değişmez. |
| K9 | Paket kartı düğme sarımı (rapor 71) | `plans.tsx:173` eylem satırı `flex flex-wrap gap-2`; kart içeriği uzunluğuna göre farklı sarıyor. Kart `flex h-full flex-col`, eylem satırı `mt-auto` → düğmeler her kartta alt hizada; 1280'de aynı satır. |
| K10 | Okullar tablosu okul adı iki satır (rapor 71) | `organizations/index.tsx` ad hücresi/başlığı `min-w-48` (spacing token) + kısa hücreler `whitespace-nowrap`; `AdminTablo` `Card` zaten `overflow-x-auto`. |
| K11 | Denetim filtre çubuğu 1280'de 5. alan (rapor 71) | `audit-listesi.tsx:430` `flex flex-wrap` + `w-56`/`w-64` tetikleyiciler → `grid gap-4 sm:grid-cols-2 xl:grid-cols-5`, tetikleyiciler `w-full`. |
| K12 | Mobil gün başlığı a11y (rapor 71) | `audit-listesi.tsx:532` `<h3 role="presentation">` başlık semantiğini siliyor → `<li role="presentation"><h3>…</h3></li>` (ARIA: presentational `li` liste çocuğu olarak geçerli, `h3` başlık olarak duyurulur; `listitem` sayısı değişmez). `tests/routes/admin-audit.test.tsx:288` beklentisi güncellenir. |
| K13 | `?aktor=` 90 gün dışı (rapor 71) | Aktör listesi RPC'si (`20260920100000_g70…:~510`, `returns table (id uuid, email text)`, `created_at > now() - interval '90 days'`) yalnız pencere içi. **Migration `20260923100000_g78_aktor_dahil.sql`:** aynı ada `p_dahil uuid default null` ekli imza (eski imza DROP — 42725 dersi), pencere dışı olsa da `p_dahil` aktörü (platform admin ise) UNION'a girer; üçlü revoke + `grant execute … to authenticated`; rollback yorumu. İstemci: `?aktor=` URL'den geliyorsa RPC'ye `p_dahil` geçer → "Yetkili (listede yok)" yerine e-posta. pgTAP `121_g78_aktor_dahil.sql` (yeni; `plan(4)`). |
| K14 | `/admin/system` isError düzeni (rapor 72) | `system.tsx:47-49` hata kutusu `md:col-span-2` → ilk satırın sağ yarısı boş; hata kutusu `SistemKarti`'nin YANINA (tek hücre). |
| K15 | Cron `return_message` ham (rapor 72) | `cron-isleri-karti.tsx:38` `mesaj = returnMessage ?? '—'` → `cronMesajEtiketi()`: `null` → `'—'`; `/^(\d+ rows?\|CALL\|SELECT \d+\|DO\|INSERT \d+ \d+\|UPDATE \d+\|DELETE \d+)$/i` → `M.cron.mesajTamam` (`'İşlem tamamlandı'`); aksi (hata metni) ham. |
| K16 | manage-mfa `Retry-After` (rapor 66 #1) | `gotrue()` HAM `fetch` (`manage-mfa/index.ts:142`) → `res.headers.get('retry-after')` okunabilir. `{ status, body, retryAfterSec? }`; `over_request_rate_limit` dalı `retryAfterSec` varsa `json(429, { error: 'hiz_siniri', retryAfterSec })` (`:519` `RateLimitExceededError` kalıbıyla AYNI gövde). İstemci eşlemesi (G65 T1, `hiz_siniri:<sn>`) zaten var — Sonnet `grep -rn retryAfterSec apps/web/src` ile teyit eder; yoksa `engeller`. |
| K17 | Prereg çip X (rapor 56 #4) | `sihirbaz-adimlari.tsx:150` `Button ghost sm` + `h-auto w-auto p-0.5` → `size-4 rounded-full p-0 hover:bg-transparent` (spacing/radius token; ~4 px büyüme kalkar). |
| K18 | Onboarding `organization_settings` satırı (rapor 68 #5) — **kullanıcı kararı 2026-09-22: KAPSAMA GİRDİ** | `create-organization` EF `create_organization_with_setup(p)` RPC'sini çağırır (EF değişmez). **Migration `20260923110000_g78_onboarding_organization_settings.sql`:** RPC gövdesi (`20260905120000_g48_onboarding_tek_okul.sql`) aynen + `organization_members` insert'inden SONRA `insert into organization_settings (organization_id, current_academic_year, updated_by) values (v_org_id, coalesce(nullif(v_year, ''), public.cari_egitim_yili(v_org_id)), v_user);` (`v_year` = `p->>'academic_year'`, sınıflarla aynı yıl; boşsa Ağustos kuralı türetimi — üyelik satırı eklendiği için `current_role` dolu, `yetkisiz` fırlamaz); üçlü revoke + `grant execute … to authenticated` (mevcut ACL aynen); rollback yorumu. pgTAP `122_g78_onboarding_ayarlari.sql` (`plan(3)`): (1) onboarding sonrası satır var; (2) `academic_year` verilmişse ona eşit; (3) verilmemişse `cari_egitim_yili(org)` ile eşit. **Kapsam dışı kalan:** `use-devir` dışındaki 6 gerekçeli `eslint-disable`. |
| K19 | Dalga A Opus bulguları (D-1 yerine Dalga B'ye eklendi) | (a) **pgTAP 119 assert 42:** `coalesce(…, -1)` no-op — pgTAP `isnt()` `IS DISTINCT FROM` semantiği ile `NULL` zaten geçer; fail-closed biçim `ok((v) is not null and (v) <> 21, …)` (tek assert, `plan(42)` aynı). (b) **`egitim-yili.tsx` `taslaktanDevam` kablosu testsiz** (Opus mutasyon e: satır silinince 8/8 yeşil kaldı) → `settings-egitim-yili.test.tsx`'e "taslakVar iken düğme `taslaktanDevam` çağırır, `baslat` çağırmaz" testi. (c) **`kapsamaDon` `acilanHash`'i sıfırlıyor** → adım 1'e dönüp yeniden üretince "Kadro değişmiş" uyarısı bir daha çıkmaz; `kapsamaDon` yalnız `kayitliSonuctanFarkli: false` yazar, `acilanHash` KORUNUR (yalnız `baslangicDurumu`/`taslakAc` yazar); test: taslak aç → kapsamaDon → yeniden üret → bayrak yine true. |

## Küresel kısıtlar

- Migration: damga `20260923100000` (> `20260922100000`); başında rollback yorumu; fonksiyon için `revoke all … from public, anon, authenticated;` +
  `grant execute … to authenticated;`; eski imza `drop function if exists`; `not in (select` YASAK; `95_g40` paritesi yeşil. CLAUDE.md damga satırı Fable kapanışta.
- Ham hex, `dark:`, rastgele ölçü (`w-[…px]`) YASAK; yalnız spacing/radius token'ları (`min-w-48`, `size-4`, `rounded-full`). Ham `<button>`/`<input>` YOK.
- Yeni UI metni yalnız sözlüklerden (`DISTRIBUTION_METIN.oneri.kayitliSonuctanFarkli`, `PLATFORM_ADMIN_METIN.sistemEkrani.cron.mesajTamam`).
- `react-hooks/exhaustive-deps` 0 uyarı; yeni `eslint-disable` YOK. Kalan 6 istisnaya DOKUNULMAZ.
- Sonnet'ler `npm run build` koşmaz, commit atmaz, atanmamış dosyaya dokunmaz; hedefli `npx vitest run <dosya>` + `npx tsc --noEmit` + (EF) `npx -y deno@2.9.6 check`
  + (pgTAP) yerel yığın ayaktaysa `npx -y supabase@2.116.0 test db` (yalnız Opus/Fable koşar; Sonnet SQL'i yazar, `db reset` KOŞMAZ).
- Opus kapısı: `git diff --name-only` sahiplik; grep ölçütleri yorum dışı; mutasyon kanıtları Opus'ça yeniden üretilir; her sayısal iddia komut + çıktı.
- `frontend-design` skill'i kozmetik dalga (B) ve görsel tur (C) için devrede: tasarım dili değişmez, token'lar korunur.

---

## Dalga A — Çekirdek (1 koşu · `G78-A`) — Sonnet-A ‖ Sonnet-B

> **A KAPANDI 2026-09-22** — `wf_6caba85e` (4 ajan ≈ 0,73 M, 30 dk, kabul tur 0). Commit'ler `fix(g78)` Sonnet-A · `feat(g78)` Sonnet-B. Opus keşif
> düzeltmeleri: elle taşıma `tasi()` (plan `cocukTasi` yanlış), `kirli` satırı `calistirOneri` çekirdeğinde (oneriUret + yenidenUret), `DISTRIBUTION_METIN`
> top-level `oneri` yeni anahtar, `tests/features/use-organization.test.tsx` YENİ dosya (mevcut suite `tests/hooks/`), `academic-year-api.test.ts` kart dışı ama
> zorunlu (ROLLOVER_SELECT bekçisi). Mutasyon a/b/c/d KIRMIZI. Bulgular → K19 (Dalga B). Fable kapısı: build 3,09 s, bundle 241,87 KB, TAM vitest
> 385 / 6896, lint 0, exhaustive-deps istisnası 6.

**Arayüz (ÖNCEDEN sabit):**

| Öğe | Sözleşme |
|---|---|
| `features/distribution/tipler.ts` `DagitimDurumu` | `+ acilanHash: string \| null` (taslak açılınca `taslak.resultHash`, sıfırlamada `null`) · `+ kayitliSonuctanFarkli: boolean` (varsayılan `false`). |
| `features/distribution/messages.ts` | `DISTRIBUTION_METIN.oneri.kayitliSonuctanFarkli = { baslik: 'Kadro değişmiş', aciklama: 'Yeniden üretilen sonuç kayıtlı taslaktan farklı. Kaydetmeden önce yerleşimi gözden geçir.' }` |
| `features/distribution/components/oneri-adimi.tsx` | `+ kayitliSonuctanFarkli: boolean` prop'u → `true` iken `<UyariKutusu>` (mevcut bileşen API'si) başlık + açıklama; `dagitim-sihirbazi.tsx` durumdan geçirir. |
| `features/academic-year/api.ts` | `ROLLOVER_SELECT = 'id,from_year,to_year,status,result,result_hash,criteria,applied_at,updated_at'`; `RolloverSummary + criteria: SaveRolloverCriteria \| null; resultHash: string \| null` (jsonb → tip koruması `criteriaAyristir(unknown)`: `plan` dizi, `kurallar` nesne, `seed` string, `referansTarihi` string değilse `null`). |
| `features/academic-year/use-devir.ts` | `+ taslaktanDevam(): void` — `rolloversQuery.data` içinde `status === 'draft' && fromYear === cariYil` ilk kaydı alır; `criteria` null ise `baslat()` ile aynı davranır; doluysa `plan = criteria.plan.map((p) => ({ ...p, kaynakAd: rosterSinifAdi(p.sourceClassId) }))`, `kurallar`, `seedHex = criteria.seed`, `taslakId = id`, `referansTarihi` (durumda alan varsa), `adim` plan adımı, `kirli: false`; `kaydedilenHashRef.current = resultHash`. Dönüş değeri `taslakVar` ile aynı `UseDevir` arayüzüne eklenir. |
| `hooks/use-organization.tsx` | `refetch` `useCallback` ile sabit; `OrganizationContextValue.refetch: () => void` imzası aynı. |
| `features/mfa/messages.ts` | `MFA_METIN.hizSiniriBaslik` (kardeş anahtar); `hatalar` yalnız kod→metin. |

### Sonnet-A — G66 dağıtım + useOrganization refetch

**Dosyalar (yalnız bunlar):**
- Modify: `apps/web/src/features/distribution/use-dagitim.ts` (:300-350 `taslakAc`, :372-384 `oneriUret`, sıfırlama/`kapsamaDon` gövdeleri)
- Modify: `apps/web/src/features/distribution/tipler.ts` (:55-66)
- Modify: `apps/web/src/features/distribution/messages.ts` (`oneri` sözlüğü)
- Modify: `apps/web/src/features/distribution/components/oneri-adimi.tsx`, `apps/web/src/features/distribution/components/dagitim-sihirbazi.tsx` (prop geçişi)
- Modify: `apps/web/tests/features/distribution/use-dagitim.test.tsx`, `apps/web/tests/features/distribution/oneri-adimi.test.tsx`, `apps/web/tests/features/distribution/taslak-listesi.test.tsx`
- Modify: `apps/web/src/hooks/use-organization.tsx` (:229-237), `apps/web/src/routes/organization-suspended.tsx` (:60-63)
- Modify: `apps/web/tests/features/use-organization.test.tsx`, `apps/web/tests/routes/organization-suspended.test.tsx`

**Adımlar:**

- [ ] **A1. Önce kırmızı — `kirli`.** `use-dagitim.test.tsx`'e: (a) `oneriUret()` sonrası `durum.kirli === false`; (b) ardından `cocukTasi(childId, classId)` (mevcut elle taşıma eylemi — dosyadaki gerçek ad) sonrası `true`. Koş → (a) KIRMIZI (bugün `true`).
- [ ] **A2. Uygula.** `use-dagitim.ts:381` `kirli: true` → `kirli: false`; `:23-27` yorumu ("kirli yalnız elle taşımada true — G78 K2") ile. Koş → yeşil.
- [ ] **A3. Önce kırmızı — `kayitliSonuctanFarkli`.** `use-dagitim.test.tsx`: taslak (`criteria` dolu, `resultHash: 'eski-hash'`) `taslakAc` → roster hazır → otomatik öneri → `durum.kayitliSonuctanFarkli === true`; aynı akışta `resultHash` = `await sonucHash(uretilenOneri)` (testte önce üretilip alınır) → `false`. `oneri-adimi.test.tsx`: prop `true` → `getByText(DISTRIBUTION_METIN.oneri.kayitliSonuctanFarkli.baslik)`; `false` → yok. Koş → KIRMIZI (alan/prop yok, tsc).
- [ ] **A4. Uygula.** `tipler.ts` iki alan; `use-dagitim.ts`: başlangıç/sıfırlama/`kapsamaDon` gövdelerinde `acilanHash: null, kayitliSonuctanFarkli: false`; `taslakAc`'ta `acilanHash: taslak.resultHash, kayitliSonuctanFarkli: false`; `oneriUret` sonunda `const hash = await sonucHash(oneri); … kayitliSonuctanFarkli: onceki.acilanHash !== null && hash !== onceki.acilanHash`. `messages.ts` sözlük; `oneri-adimi.tsx` `UyariKutusu` (adım başlığının altında, tablo üstünde); `dagitim-sihirbazi.tsx` `kayitliSonuctanFarkli={durum.kayitliSonuctanFarkli}`. Koş → yeşil.
- [ ] **A5. `applied` + `criteria` kesişim testi** (rapor 67 #3): `use-dagitim.test.tsx` — `status: 'applied'` + `criteria` dolu taslak `taslakAc` → `taslakId === null`, `taslakBaslik` kopya ekli, `seedHex === taslak.seed`, `secim.classIds === criteria.classIds`, otomatik öneri tetiklenir. `taslak-listesi.test.tsx`: `applied` satırında düğme metni "Kopya olarak aç" (mevcut sözlük anahtarı).
- [ ] **A6. `refetch` sabit referans — önce kırmızı.** `use-organization.test.tsx`: sağlayıcıyı iki kez `rerender` et (context tüketen bir yardımcı bileşenle), `refetch` referansı `toBe` aynı. Koş → KIRMIZI. Uygula: `use-organization.tsx` `const refetch = useCallback(() => { void query.refetch(); }, [query.refetch]);` ve `value` memo deps'inde `query` → `refetch`. `organization-suspended.tsx` efekt deps `[refetch]`, `eslint-disable` satırı + gerekçe yorumu SİLİNİR (yeni yorum: "refetch useCallback ile sabit — G78 K6"). `organization-suspended.test.tsx` "mount'ta refetch 1 kez" (varsa aynen; yoksa eklenir). Koş → yeşil; `npx eslint src/hooks/use-organization.tsx src/routes/organization-suspended.tsx` 0.
- [ ] **A7. Kapı.** `npx tsc --noEmit` 0 · `npx vitest run tests/features/distribution tests/features/use-organization.test.tsx tests/routes/organization-suspended.test.tsx` yeşil · `npx eslint src/features/distribution src/hooks/use-organization.tsx src/routes/organization-suspended.tsx` 0 · `grep -rn "eslint-disable-next-line react-hooks/exhaustive-deps" apps/web/src | wc -l` = 6.

**Kabul (Sonnet-A):** (1) `kirli` testleri (a)(b) yeşil, kırmızı-önce kanıtı; (2) `kayitliSonuctanFarkli` iki hook testi + iki bileşen testi yeşil; UyariKutusu metni sözlükten; (3) kesişim testi yeşil; (4) `refetch` referans testi yeşil, `eslint-disable` sayısı 6, `organization-suspended` testi yeşil; (5) tsc/eslint 0; diff yalnız 12 dosya.

### Sonnet-B — G67 taslaktan devam + kampüs eşiği + MFA sözlüğü + pgTAP 119

**Dosyalar (yalnız bunlar):**
- Modify: `apps/web/src/features/academic-year/api.ts` (:278-300 `RolloverSummary` + `ROLLOVER_SELECT` + satır dönüşümü)
- Modify: `apps/web/src/features/academic-year/use-devir.ts` (:55-70 yorum, :141 `useLocations`, :284-296 doğrulama, :335 `taslakVar`, :339-352 `planSatiriEkle`, yeni `taslaktanDevam`, dönüş nesnesi :~604)
- Modify: `apps/web/src/routes/settings/okul/egitim-yili.tsx` (:97 düğme `onClick`)
- Modify: `apps/web/tests/features/academic-year/use-devir.test.tsx` (+ varsa `tests/routes/settings-egitim-yili*.test.tsx` — Sonnet `ls apps/web/tests/routes | grep egitim` ile bulur; yoksa hook testi yeter)
- Modify: `apps/web/src/features/mfa/messages.ts` (:26-44 `hatalar`, :283 tüketici), `apps/web/tests/features/mfa-api.test.ts` / `mfa-sdk-error.test.ts` (yalnız gerekirse — `hatalar` anahtar listesi assert'i varsa)
- Modify: `supabase/tests/database/119_g71_egilim_sistem.sql` (:275-278 assert 42) — dosya adı `ls supabase/tests/database | grep ^119` ile teyit

**Adımlar:**

- [ ] **B1. Önce kırmızı — taslaktan devam.** `use-devir.test.tsx`: `fetchRollovers` mock'u `criteria` dolu bir `draft` (cari yıl) + `resultHash: 'h1'` döndürür; `taslaktanDevam()` → `durum.plan.length === criteria.plan.length`, `durum.plan[0].name === criteria.plan[0].name`, `durum.plan[0].kaynakAd` roster'daki `sourceClassId` sınıf adı, `durum.kurallar` eşit, `durum.seedHex === criteria.seed`, `durum.taslakId === id`, `durum.kirli === false`; `criteria: null` taslakta `baslat()` ile aynı durum (plan roster'dan). Koş → KIRMIZI (fonksiyon yok).
- [ ] **B2. Uygula.** `api.ts`: `ROLLOVER_SELECT` + `criteriaAyristir(unknown): SaveRolloverCriteria | null` (alan tipleri kontrolü; geçersizse `null`) + `resultHash`. `use-devir.ts`: `taslaktanDevam` (Arayüz tablosu); `rosterSinifAdi(sourceClassId)` `rosterQuery.data` sınıflarından; roster henüz yoksa `kaynakAd: null` (Kaynak sütunu "—" gösterir — mevcut davranış). `:55-70` "BİLİNEN SINIR" yorumu "G78 K4 ile kapandı" notuyla yeniden yazılır. `egitim-yili.tsx:97` düğme: `onClick={() => (devir.taslakVar ? devir.taslaktanDevam() : devir.baslat())}` (mevcut başlatma fonksiyonunun gerçek adı dosyadan). Koş → yeşil.
- [ ] **B3. Kampüs eşiği — önce kırmızı.** `use-devir.test.tsx`: `useLocations` mock'u 1 aktif + 1 pasif kampüs döndürür → `planSatiriEkle()` yeni satırın `locationId` aktif kampüs id'si; doğrulama `kampusGerekli` hatası ÜRETMEZ (aktif 1). Koş → KIRMIZI (bugün 2 sayılıyor → `null` + hata). Uygula: `const aktifKampusler = useMemo(() => locations.filter((l) => l.isActive), [locations]);` `:294` `aktifKampusler.length > 1`, `:346` `aktifKampusler.length === 1 ? aktifKampusler[0]!.id : null`; B8 yorumları (:30, :289, :341) "aktif kampüs" diliyle. Koş → yeşil.
- [ ] **B4. MFA sözlüğü.** `MFA_METIN.hatalar.hizSiniriBaslik` → `MFA_METIN.hizSiniriBaslik` (yorum bloğu taşınır); `:283` `MFA_METIN.hizSiniriBaslik`. `grep -rn "hatalar.hizSiniriBaslik" apps/web/src apps/web/tests` = 0. `npx vitest run tests/features/mfa-api.test.ts tests/features/mfa-sdk-error.test.ts` yeşil (anahtar listesi assert'i varsa güncellenir — ölçütü gevşetme).
- [ ] **B5. pgTAP 119.** `select isnt(coalesce((select (o->>'istek_48s')::int from … where o->>'aile' = 'g71a'), -1), 21, …)`; yorum: "NULL'da fail-open kapandı (G78 K8)". Yerel yığın ayaktaysa `npx -y supabase@2.116.0 test db` YALNIZ Opus/Fable koşar; Sonnet `git diff` kod-satırı = 1 satır değişimi kanıtlar.
- [ ] **B6. Kapı.** `npx tsc --noEmit` 0 · `npx vitest run tests/features/academic-year tests/features/mfa-api.test.ts tests/features/mfa-sdk-error.test.ts` yeşil · `npx eslint src/features/academic-year src/routes/settings/okul/egitim-yili.tsx src/features/mfa/messages.ts` 0.

**Kabul (Sonnet-B):** (1) `taslaktanDevam` testleri (dolu/null criteria) yeşil, kırmızı-önce kanıtı; `ROLLOVER_SELECT` `criteria,result_hash` içerir; (2) kampüs eşiği testi yeşil; `grep -n "locations.length" apps/web/src/features/academic-year/use-devir.ts` (yorum dışı) = 0; (3) `hatalar.hizSiniriBaslik` 0, MFA testleri yeşil; (4) pgTAP 119 diff yalnız assert 42 (kod satırı 1); (5) tsc/eslint 0; diff yalnız bu kartın dosyaları.

### Opus kapısı (Dalga A)

- Sahiplik ayrık; `npx tsc --noEmit` 0; `npx eslint . && npx eslint ../../packages/shared` 0; listelenen vitest dosyaları yeşil; `eslint-disable-next-line react-hooks/exhaustive-deps` = 6.
- Mutasyonlar (Opus üretir, sha256 ile geri alır): (a) `use-dagitim.ts` otomatik öneri `kirli: true`'ya geri → test (a) KIRMIZI; (b) `oneriUret`'ten hash karşılaştırması çıkarılınca `kayitliSonuctanFarkli` testi KIRMIZI; (c) `use-organization.tsx` `useCallback` kaldırılınca referans testi KIRMIZI; (d) `use-devir.ts` `aktifKampusler` → `locations` geri alınınca kampüs testi KIRMIZI.
- Yerel yığın ayaktaysa `npx -y supabase@2.116.0 test db` → 119 yeşil (Opus ya da Fable).

---

## Dalga B — Kozmetikler + EF + aktör migration'ı (1 koşu · `G78-B`) — Sonnet-A ‖ Sonnet-B

> **B KAPANDI 2026-09-22** — `wf_d64ff232` (4 ajan ≈ 0,85 M, 31 dk, kabul tur 0). Commit'ler `f772147d` (Sonnet-A) · `379c3a5f` (Sonnet-B).
> Opus: 5 mutasyon KIRMIZI (a-e; d: eski `coalesce`+`isnt` biçimi aynı koşulda 'ok 42' verdi → K19-a no-op iddiası psql ile kanıtlandı); `db reset` +
> `test db` 127 / 6093 PASS. Orta bulgu: aktör sorgusunun `queryKey`'i `?aktor=` ile değişince `placeholderData: keepPreviousData` olmadığı için
> seçim anında liste boşalıyor → D-1. Fable kapısı: build 826 ms, bundle 241,88 KB, TAM vitest 385 / 6910, deno 0.

**Arayüz (ÖNCEDEN sabit):**

| Öğe | Sözleşme |
|---|---|
| `PLATFORM_ADMIN_METIN.sistemEkrani.cron.mesajTamam` | `'İşlem tamamlandı'` |
| `cron-isleri-karti.tsx` `export function cronMesajEtiketi(returnMessage: string \| null): string` | `null`/boş → `'—'`; `/^(\d+ rows?\|CALL\|SELECT \d+\|DO\|INSERT \d+ \d+\|UPDATE \d+\|DELETE \d+)$/i` → `mesajTamam`; aksi ham metin. |
| Aktör RPC (yeni imza) | `public.<mevcut_ad>(p_dahil uuid default null) returns table (id uuid, email text)` — pencere içi aktörler ∪ (`p_dahil` platform admin ise o profil). Eski imza `drop function if exists public.<mevcut_ad>();`. İstemci `features/platform-admin/audit-api.ts` (ya da aktör listesini çağıran gerçek dosya) `p_dahil` parametresi; `audit-listesi.tsx` `?aktor=` UUID'sini geçirir. |
| `manage-mfa` `gotrue()` | `{ status, body, retryAfterSec?: number }` (`retry-after` başlığı tam sayıysa); `mapVerifyGotrueError` `over_request_rate_limit` + `retryAfterSec` → `json(429, { error: 'hiz_siniri', retryAfterSec })`. |

### Sonnet-A — Platform paneli kozmetikleri (plans, organizations, system, cron)

**Dosyalar (yalnız bunlar):**
- Modify: `apps/web/src/routes/admin/plans.tsx` (:115-200 kart), `apps/web/src/routes/admin/organizations/index.tsx` (tablo kolon/hücre sınıfları), `apps/web/src/routes/admin/system.tsx` (:47-58),
  `apps/web/src/features/platform-admin/components/cron-isleri-karti.tsx` (:30-45 + dışa aktarım), `apps/web/src/features/platform-admin/messages.ts` (`sistemEkrani.cron`)
- Modify: `apps/web/tests/routes/admin-plans.test.tsx`, `apps/web/tests/routes/admin-organizations.test.tsx`, `apps/web/tests/routes/admin-system.test.tsx`, `apps/web/tests/features/platform-admin-messages.test.ts` (yalnız sözlük bekçisi kırılırsa)
- Modify (K17, Sonnet-B'den taşındı): `apps/web/src/features/prereg/components/sihirbaz-adimlari.tsx` (:150-158), `apps/web/tests/features/prereg-sihirbaz.test.tsx`
- Modify (K19-b): `apps/web/tests/routes/settings-egitim-yili.test.tsx`
- Modify (K19-c): `apps/web/src/features/distribution/use-dagitim.ts` (`kapsamaDon`), `apps/web/tests/features/distribution/use-dagitim.test.tsx`

**Adımlar:**

- [ ] **BA1. Cron etiketi — önce kırmızı.** `admin-system.test.tsx`: `cronMesajEtiketi('1 row')` = `mesajTamam`, `'CALL'` → aynı, `'ERROR: relation x'` → ham, `null` → `'—'`; ekranda `returnMessage: '1 row'` olan iş satırında `mesajTamam` görünür. Koş → KIRMIZI. Uygula: sözlük anahtarı + fonksiyon + `:38` kullanımı. Koş → yeşil.
- [ ] **BA2. `/admin/system` hata düzeni.** `system.tsx:47-49` hata sarmalayıcısı `md:col-span-2` KALKAR (tek hücre, `SistemKarti`'nin yanında). `admin-system.test.tsx` hata durumunda `EmptyState` + tekrar dene düğmesi görünür (mevcut test aynen).
- [ ] **BA3. Paket kartı.** `plans.tsx` kart kökü `flex h-full flex-col`; `CardContent` `flex flex-1 flex-col gap-4`; eylem satırı (`:173`) `mt-auto flex flex-wrap gap-2`. `admin-plans.test.tsx`: eylem düğmeleri aynen bulunur (rol/ad); sınıf asserti: eylem satırı `mt-auto` içerir.
- [ ] **BA4. Okul adı hücresi.** `organizations/index.tsx` ad kolonu başlık + hücre `min-w-48`; tarih/sayı hücreleri `whitespace-nowrap` (kolon tanımı `AdminTabloKolon.className` destekliyorsa oradan, yoksa hücre render fonksiyonundan). `admin-organizations.test.tsx`: ad hücresi `min-w-48` sınıfı taşır.
- [ ] **BA5. Prereg çip (K17).** `sihirbaz-adimlari.tsx:150-158` çip sil düğmesi `className="size-4 rounded-full p-0 text-natural-text-muted hover:bg-transparent hover:text-semantic-danger"` (`h-auto w-auto p-0.5` kalkar). `prereg-sihirbaz.test.tsx`: sil düğmesi (`aria-label`) `size-4` ve `rounded-full` sınıfı taşır.
- [ ] **BA6. `taslaktanDevam` kablosu (K19-b) — önce kırmızı.** `settings-egitim-yili.test.tsx`: `useDevir` mock'u `taslakVar: true` + `taslaktanDevam: vi.fn()` + başlatma fonksiyonu `vi.fn()` → "Taslaktan devam et" düğmesine tıkla → `taslaktanDevam` 1 kez, başlatma 0 kez; `taslakVar: false` → tersi. Koş → KIRMIZI olduğunu (mevcut mock'ta taslaktanDevam yoksa tsc/test) raporla; test yeşile gelene dek yalnız TEST dosyası değişir (rota dosyası Dalga A'da doğru).
- [ ] **BA7. `kapsamaDon` uyarı kalıcılığı (K19-c) — önce kırmızı.** `use-dagitim.test.tsx`: taslak (`resultHash: 'eski-hash'`) aç → otomatik öneri → `kayitliSonuctanFarkli === true` → `kapsamaDon()` → `oneriUret()` → yine `true`. Koş → KIRMIZI. Uygula: `use-dagitim.ts` `kapsamaDon` gövdesinden `acilanHash: null` KALDIRILIR (yalnız `kayitliSonuctanFarkli: false` kalır); yorum "acilanHash yalnız baslangicDurumu/taslakAc'ta yazılır — G78 K19-c". Koş → yeşil; diğer distribution testleri aynen yeşil.
- [ ] **BA8. Kapı.** `npx tsc --noEmit` 0 · `npx vitest run tests/routes/admin-plans.test.tsx tests/routes/admin-organizations.test.tsx tests/routes/admin-system.test.tsx tests/features/platform-admin-messages.test.ts tests/features/kart-basligi-paritesi.test.ts tests/features/prereg-sihirbaz.test.tsx tests/routes/settings-egitim-yili.test.tsx tests/features/distribution/use-dagitim.test.tsx` yeşil · `npx eslint src/routes/admin src/features/platform-admin/components/cron-isleri-karti.tsx src/features/platform-admin/messages.ts src/features/prereg/components/sihirbaz-adimlari.tsx src/features/distribution/use-dagitim.ts` 0 · ham hex/`dark:`/`w-[` grep 0.

**Kabul (Sonnet-A):** (1) `cronMesajEtiketi` 4 durum testi + ekran testi yeşil; sözlük anahtarı var; (2) `system.tsx` hata sarmalayıcısında `md:col-span-2` yok; (3) `plans.tsx` eylem satırı `mt-auto`, kart `h-full`; (4) ad hücresi `min-w-48`; (5) prereg çip `size-4 rounded-full`, `h-auto w-auto p-0.5` 0; (6) egitim-yili düğme testi (taslakVar → taslaktanDevam 1 / başlat 0; tersi) yeşil, kırmızı-önce kanıtı; (7) `kapsamaDon` sonrası yeniden üretimde bayrak true testi yeşil, `kapsamaDon` gövdesinde `acilanHash` yazımı 0; (8) tsc/eslint 0; diff yalnız kart dosyaları.

### Sonnet-B — Denetim (filtre çubuğu, gün başlığı a11y, `?aktor=` migration) + manage-mfa + prereg çip

**Dosyalar (yalnız bunlar):**
- Create: `supabase/migrations/20260923100000_g78_aktor_dahil.sql`, `supabase/tests/database/121_g78_aktor_dahil.sql`
- Modify: aktör listesini çağıran istemci dosyası (`apps/web/src/features/platform-admin/audit-api.ts` ya da `grep -rln "email text\|aktorler\|actors" apps/web/src/features/platform-admin/*.ts` ile bulunan gerçek dosya — Sonnet raporda adı yazar; `apps/web/src/features/platform-admin/` altındaki `*-api.ts` dosyaları bu kartın kapsamındadır), `apps/web/src/features/platform-admin/components/audit-listesi.tsx` (:430-470 filtre çubuğu, :526-536 gün başlığı, aktör sorgusuna `p_dahil`)
- Modify: `apps/web/tests/routes/admin-audit.test.tsx` (:280-300 presentation beklentisi + yeni aktör testi), `apps/web/tests/features/platform-admin-audit-api.test.ts`
- Modify: `supabase/functions/manage-mfa/index.ts` (:142-155 `gotrue`, :168-181 `mapVerifyGotrueError`)
- Create (K18): `supabase/migrations/20260923110000_g78_onboarding_organization_settings.sql`, `supabase/tests/database/122_g78_onboarding_ayarlari.sql`
- Modify (K19-a): `supabase/tests/database/119_g71_egilim_sistem.sql` (assert 42)

**Adımlar:**

- [ ] **BB1. Migration + pgTAP — önce SQL.** Aktör RPC'sinin mevcut adını/gövdesini `20260920100000_g70…:~505-535`'ten al. Yeni dosya: rollback yorumu (eski imzayı geri koyan `create or replace` + yeni imzayı `drop`), `drop function if exists public.<ad>();`, `create function public.<ad>(p_dahil uuid default null) returns table (id uuid, email text) language plpgsql security definer set search_path = …` — gövde: mevcut 90 gün sorgusu `union` `select p.id, p.email from profiles p where p.id = p_dahil and p.is_platform_admin` (yetki kapısı aynen başta); `revoke all on function public.<ad>(uuid) from public, anon, authenticated; grant execute on function public.<ad>(uuid) to authenticated;`. pgTAP `121_g78_aktor_dahil.sql` (`plan(4)`): fikstür: platform admin aktör A (100 gün önce audit satırı) + B (bugün); (1) `p_dahil` yok → yalnız B; (2) `p_dahil = A` → A ve B; (3) `p_dahil = platform admin OLMAYAN uuid` → yalnız B; (4) platform admin olmayan çağıran → `yetkisiz` (`throws_ok`). Kod satırı `not in (select` 0.
- [ ] **BB2. İstemci — önce kırmızı.** `platform-admin-audit-api.test.ts`: aktör listesi çağrısı `p_dahil` ile `rpc(...)`'ye gider (mock assert). `admin-audit.test.tsx`: `?aktor=<uuid>` URL'siyle render → RPC `p_dahil` o uuid; dönen listede e-posta → Select'te e-posta görünür ("Yetkili (listede yok)" yok). Koş → KIRMIZI. Uygula: api parametresi (`{ dahil?: string }`), `audit-listesi.tsx` URL'deki aktörü geçirir, `queryKey`'e ekler. Koş → yeşil.
- [ ] **BB3. Filtre çubuğu.** `audit-listesi.tsx:430` `flex flex-wrap items-end gap-4` → `grid gap-4 sm:grid-cols-2 xl:grid-cols-5`; içindeki `SelectTrigger`/`Input` `w-56`/`w-64` → `w-full`. Test: `admin-audit.test.tsx` filtre alanları rol/etiketle aynen bulunur (davranış değişmez).
- [ ] **BB4. Gün başlığı a11y — önce kırmızı.** `admin-audit.test.tsx` (mobil kart görünümü senaryosu): `getByRole('heading', { level: 3, name: <gün başlığı> })` bulunur; `getAllByRole('listitem')` sayısı satır sayısına eşit (presentational `li` sayılmaz). Koş → KIRMIZI (h3 presentation → heading rolü yok). Uygula: `<li role="presentation" className="list-none"><h3 className="…">…</h3></li>`; `:526-531` yorumu güncellenir; `:288` eski beklenti düzeltilir. Koş → yeşil.
- [ ] **BB5. manage-mfa `Retry-After`.** `gotrue()` `retryAfterSec` (`Number.parseInt(res.headers.get('retry-after') ?? '', 10)`, NaN → undefined); `mapVerifyGotrueError` imzası `{ status, body, retryAfterSec? }`, `over_request_rate_limit` + `retryAfterSec` → `json(429, { error: 'hiz_siniri', retryAfterSec })` (`:519` ile aynı gövde), yoksa `err('hiz_siniri')`. `npx -y deno@2.9.6 check supabase/functions/manage-mfa/index.ts` 0. İstemci eşlemesi: `grep -rn "retryAfterSec" apps/web/src` → varsa değişiklik YOK (raporda dosya:satır); yoksa `engeller`e yaz.
- [ ] **BB6. Onboarding `organization_settings` (K18) — önce SQL.** Migration `20260923110000_g78_onboarding_organization_settings.sql`: başta rollback yorumu (`20260905120000` gövdesini geri koyan `create or replace`); `create or replace function public.create_organization_with_setup(p jsonb)` — gövde `20260905120000_g48_onboarding_tek_okul.sql`'den AYNEN + `insert into organization_members …` satırından hemen sonra `insert into organization_settings (organization_id, current_academic_year, updated_by) values (v_org_id, coalesce(nullif(v_year, ''), public.cari_egitim_yili(v_org_id)), v_user);`; sonda `revoke all on function public.create_organization_with_setup(jsonb) from public, anon, authenticated;` + `grant execute on function public.create_organization_with_setup(jsonb) to authenticated;` (mevcut ACL ile aynı — `20260905120000:112-113` kontrol). pgTAP `122_g78_onboarding_ayarlari.sql` (`plan(3)`, `07_onboarding.sql` fikstür kalıbı): (1) `academic_year` verilmiş onboarding → satır var ve eşit; (2) verilmemiş → `cari_egitim_yili(org)` ile eşit; (3) `updated_by` = kurucu. `not in (select` 0.
- [ ] **BB7. pgTAP 119 fail-closed (K19-a).** assert 42: `select ok((select (o->>'istek_48s')::int from jsonb_array_elements(admin_system_overview()->'oran') o where o->>'aile' = 'g71a') is not null and (select … aynı alt sorgu …) <> 21, 'SISTEM (negatif, fail-closed): g71a istek_48s NULL degil ve 21 DEGIL …');` (alt sorgu bir `with` ya da iki kez yazılır; `plan(42)` aynı). Dalga A'daki `coalesce` sürümü KALDIRILIR.
- [ ] **BB8. Kapı.** `npx tsc --noEmit` 0 · `npx vitest run tests/routes/admin-audit.test.tsx tests/features/platform-admin-audit-api.test.ts tests/migration-not-in-guard.test.ts` yeşil · `npx eslint src/features/platform-admin` 0 · deno check 0 · iki migration: `revoke all on function` ≥ 1 ve rollback yorumu var; damgalar `20260923100000` < `20260923110000`; pgTAP 121/122 sözdizimi (`psql -f` yerel yığında — Opus/Fable koşar).

**Kabul (Sonnet-B):** (1) aktör migration + pgTAP 121 planla birebir (drop eski imza, üçlü revoke, grant, rollback yorumu, `plan(4)`); (2) aktör `p_dahil` api + ekran testleri yeşil, kırmızı-önce kanıtı; (3) filtre çubuğu `grid … xl:grid-cols-5`, `w-56`/`w-64` 0; (4) gün başlığı heading testi yeşil, listitem sayısı sabit; (5) deno check 0, `retryAfterSec` EF'te `retry-after` başlığından; (6) onboarding migration `20260923110000` + pgTAP 122 (`plan(3)`), insert satırı `organization_members`'tan sonra, ACL aynen; (7) pgTAP 119 assert 42 `ok(… is not null and … <> 21)`, `coalesce` 0; (8) tsc/eslint 0; diff yalnız kart dosyaları.

### Opus kapısı (Dalga B)

- Sahiplik ayrık; tsc 0; tam eslint 0; listelenen vitest dosyaları yeşil; `deno check manage-mfa` 0; `tests/migration-not-in-guard.test.ts` yeşil; migration damgaları `20260923100000` ve `20260923110000` > dizindeki en büyük; yerel yığın ayaktaysa `npx -y supabase@2.116.0 db reset` (Opus kararı; paylaşılan DB — e2e sonrası kirlilik kabul) + `test db` → 119, 121, 122, 95 (grant paritesi), 07 (onboarding) yeşil — Opus koşamazsa Fable kapanışta koşar. Mutasyon (d): pgTAP 119 assert 42'de `is not null` şartı kaldırılıp alt sorgu NULL döndürecek şekilde (`aile = 'yok'`) değiştirilince assert KIRMIZI olmalı (fail-closed kanıtı); Opus `psql` ile üretir.
- Mutasyonlar (Opus): (a) `cronMesajEtiketi` regex'i daraltılınca `'CALL'` testi KIRMIZI; (b) gün başlığı `<h3 role="presentation">`'a geri alınınca heading testi KIRMIZI; (c) `p_dahil` geçişi kaldırılınca aktör ekran testi KIRMIZI.
- Anti-pattern grep (5 değişen UI dosyası): ham hex 0, `dark:` 0, `w-[` 0, ham `<button` 0.

---

## Dalga C — Görsel tur (Fable, Playwright MCP; kod yok)

> **C YAPILDI 2026-09-22** (1280 koyu tema + 375 denetim; `.playwright-mcp/g78-*.png` 8 görüntü; platform hesabı `tur-admin-g78@ornek.test` +
> `tur-eski-admin-g78@ornek.test` [100 gün önce denetim satırı], okul `demo-mudur`). ✓ K9 kartlar alt hizalı (4 kart 156–531, eylem satırı 506) ·
> ✓ K12 375'te gün başlıkları (14.06.2026 / Dün / Bugün) a11y ağacında `heading level 3`, listitem 3 · ✓ K13 `?aktor=<100 gün önceki>` Yetkili seçicisinde
> e-posta, 'listede yok' 0 · ✓ K11 5 filtre alanı tek satır (top 174) · ✓ K14 hata kutusu Sağlık kartının yanında (fetch yaması + 70 s) · ✓ K15 cron
> 'İşlem tamamlandı' 1, ham 0 · ✓ K2 'Kapsama dön' onay sormadı (0/3) · ✓ K3 aynı kadroda uyarı yok; Can `left` yapılınca 'Kadro değişmiş' UyariKutusu
> (Elif'in sınıfını değiştirmek 'yeniden dengele' modunda sonucu değiştirmedi = doğru) · ✓ K4 'Taslaktan devam et' planı ('Lale G78', Papatya) + Kaynak
> sütunu geri yükledi · K17 çip görsel tur atlandı (ön kayıt kodu fikstürü yok; birim testi sınıfı doğruluyor). **Kusurlar → Dalga D-1:** V-1 Okullar
> tablosu 1009 px > kart 990 px (19 px yatay kaydırma, 'İşlemler' başlığı kırpık) · V-2 'Excel'e aktar' ızgaranın 6. hücresinde yalnız ve hizasız
> (x 298 vs 264) · V-3 (düşük) paket kartı düğmeleri dar kartta iki satıra sarıyor · + Opus B orta bulgusu (keepPreviousData).

Yerel yığın + `vite preview --port 4174` (e2e 4173 ile çakışmaz). Platform hesabı (scratchpad `g71-tur/create-admin.mjs` + `totp.mjs`) ve seed okul hesabı.
1280 ve 375, açık/koyu:
1. `/admin/plans` — kart düğme satırları alt hizada, aynı satırda (K9).
2. `/admin/organizations` — okul adı tek satır (K10), yatay kaydırma gerekiyorsa `Card` içinde.
3. `/admin/audit` — 1280'de 5 filtre alanı tek satır (K11); 375'te mobil gün başlığı görünür (K12); `?aktor=<eski uuid>` ile e-posta (K13).
4. `/admin/system` — hata durumu (Sistem sorgusunu `route.abort` ile düşür): hata kutusu Sağlık kartının yanında (K14); cron tablosunda "İşlem tamamlandı" (K15).
5. `/on-kayit/form` sağlık adımı çip X (K17) — çip yüksekliği `E2E`-öncesi ile aynı (piksel ölçümü `getBoundingClientRect`).
6. `/branches` — taslak "Aç" sonrası "Kapsama dön" onay sormaz (K2); roster değişmiş taslakta uyarı kutusu (K3, psql ile bir çocuğun sınıfını değiştir).
7. `/settings/okul/egitim-yili` — "Taslaktan devam et" plan/kurallar dolu gelir (K4).
Kusurlar → Dalga D-1 kartı (Opus/Sonnet), yoksa kapanış.

---

## Dalga D-1 — Görsel tur + Opus B bulguları (1 koşu · `G78-D1`) — Sonnet-A ‖ Sonnet-B

> **D-1 KAPANDI 2026-09-22** — `wf_09423dd3` (4 ajan ≈ 0,37 M, 9 dk, kabul tur 0). Commit `a6a531ab`. Opus mutasyon a/b/c KIRMIZI. Görsel tur tekrarı:
> V-1 ✓ tablo 990 = kart 990, kaydırma yok, ad hücresi 192 px · V-2 ✓ ızgara 5 alan tek satır, Excel düğmesi ızgara dışı (right 1256 = ızgara sağı) ·
> V-3 ✓ 4 kartta `flex-col` + `w-full` (186 px) dikey yığın. Fable kapısı: build 811 ms, bundle 241,88 KB, TAM vitest 385 / 6912. **G78 KAPANDI** —
> rapor `docs/audit/78-urun-devirleri.md`.

**Kaynak:** Dalga C V-1/V-2/V-3 + Dalga B Opus orta bulgusu. Ürün davranışı değişmez (yalnız düzen + sorgu önbelleği).

### Sonnet-A — Okullar tablosu + paket kartı (yalnız bu dosyalar)
- Modify: `apps/web/src/routes/admin/organizations/index.tsx`, `apps/web/src/routes/admin/plans.tsx`, `apps/web/tests/routes/admin-organizations.test.tsx`, `apps/web/tests/routes/admin-plans.test.tsx`

- [ ] **D1-A1 (V-1).** Okul adı başlığı/hücresi `min-w-48` → `min-w-40` (160 px; 1280'de tablo 977 px ≤ kart 990 px → yatay kaydırma yok; Tailwind `td` min-width içerik kutusuna uygulandığından render 192 px). `admin-organizations.test.tsx` asserti `min-w-40`.
- [ ] **D1-A2 (V-3, düşük).** `plans.tsx` eylem satırı `mt-auto flex flex-col gap-2`, içindeki `Button`'lar `w-full` (dar kartta tutarlı dikey yığın; 4 kartta aynı görünüm). `admin-plans.test.tsx` asserti `mt-auto` + `flex-col`.
- [ ] Kapı: `npx tsc --noEmit` 0 · `npx vitest run tests/routes/admin-organizations.test.tsx tests/routes/admin-plans.test.tsx` yeşil · eslint 0; ham hex / `w-[` 0.

### Sonnet-B — Denetim listesi (yalnız bu dosyalar)
- Modify: `apps/web/src/features/platform-admin/components/audit-listesi.tsx`, `apps/web/tests/routes/admin-audit.test.tsx`

- [ ] **D1-B1 (Opus B orta) — önce kırmızı.** `admin-audit.test.tsx`: aktör listesi yüklendikten sonra `?aktor=` (ya da Select seçimi) değişince YENİ sorgu beklenirken önceki liste seçeneklerinin görünür kaldığı (Select tetikleyicisi boşalmaz, seçenek sayısı düşmez) testi. Koş → KIRMIZI. Uygula: `aktorlerQuery`'e `placeholderData: keepPreviousData` (`@tanstack/react-query` `keepPreviousData` importu; dosyada `okullarQuery` B4 kalıbı varsa aynısı). Koş → yeşil.
- [ ] **D1-B2 (V-2).** "Excel'e aktar" düğmesi filtre ızgarasının DIŞINA: ızgaradan sonra `<div className="flex justify-end">` içinde (sağa hizalı, kendi satırı); ızgara `xl:grid-cols-5` yalnız 5 alanla. `admin-audit.test.tsx`: düğme rol/adla aynen bulunur; düğmenin `closest('[class*="grid"]')` filtre ızgarası DEĞİL.
- [ ] Kapı: `npx tsc --noEmit` 0 · `npx vitest run tests/routes/admin-audit.test.tsx tests/features/platform-admin-audit-api.test.ts` yeşil · eslint 0.

**Opus kapısı (D-1):** sahiplik ayrık (A 4 dosya, B 2); tsc 0; tam eslint 0; listelenen vitest yeşil; mutasyon: (a) `keepPreviousData` kaldırılınca yeni test KIRMIZI; (b) `min-w-40` → `min-w-48` geri alınınca test KIRMIZI. Fable: görsel tur tekrarı (organizations 1280 yatay kaydırma 0; audit düğme konumu; plans dikey yığın).

---

## Kapanış (Fable)

1. `npm run build` · `npm run lint` · `check:bundle` (≤ 260 KB; `UyariKutusu` zaten paket içinde) · TAM `vitest run` · `npx -y supabase@2.116.0 test db` (119, 121, 95 dahil tüm dosyalar yeşil) · `deno check` (manage-mfa).
2. Commit'ler: `fix(g78): Dalga A — …` (A) + `feat(g78): Dalga A — G67 taslaktan devam …` (B) · `fix(g78): Dalga B — kozmetikler …` (A) + `feat(g78): Dalga B — aktör süzgeci p_dahil migration + a11y + Retry-After + çip` (B) · varsa D-1.
3. Rapor `docs/audit/78-urun-devirleri.md` · teknik-mimari §7.2v (G66 uyarı), §7.2w (G67 devam), §7.2z (aktör RPC imzası), §19 · CLAUDE.md damga `20260923100000` · envanter Rev. 2: B1.3/B1.6/B2.3-B2.7/B2.10/B2.11/B2.14 KAPANDI ya da §0 bayat; K18 kapsam dışı notu · hafıza.
4. `dev`'e toplu push kararı kullanıcıda.

## Dalga D-2 / D-3 — merge öncesi e2e devirleri (2 koşu · `G78-D2`, `G78-D3`) — tek Sonnet

> **D-2 KAPANDI 2026-09-22** — `wf_e4709a23` (3 ajan, tur 0). Commit `fbb8b812`: `yil-devri.spec.ts` cari yıl kartı `kaynakAyar` (K18 sonucu;
> CI e2e `35698989711` 18/19'un tek kırmızısı). Opus kapsam dışı bulgusu → D-3.
> **D-3 KAPANDI 2026-09-22** — `wf_c57c0e1d` (3 ajan ≈ 0,26 M, tur 0). Commit `ee7ba289`: `helpers/kurulum.ts` `cariEgitimYili()` Ağustos
> kuralı; yerel e2e yil-devri + sube-dagitimi + temel-akis 3 passed. Ardından CI + e2e 19/19 yeşil, PR #129 merge `aa9b3fed`, deploy
> `35704096440` yeşil. Rapor 78 §8.
