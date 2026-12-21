# G103 — Abonelik Modeli, Fiyat Listesi ve Abonelik Sayfası — Uygulama Planı

> **For agentic workers:** Yürütme yöntemi SABİT: `fable-opus-sonnet`, koşu başına bir kart (§3–§5). Sonnet `npm run build`, `db reset`, `test db` ve e2e KOŞMAZ (tek istisna Koşu C'de yazılıdır); `npx tsc --noEmit` + hedefli `npx vitest run <dosya>` + `npx eslint <dosya>` koşar. Opus kapıyı kendisi koşar. Commit'i Fable atar.

**Goal:** Paketleri öğrenci sayısına göre dört kademeye ayırıp onaylı fiyat listesini yüklemek, aylık + yıllık dönemi şemaya, talep akışına ve platform paneline taşımak, ücretsiz denemeyi 30 güne çıkarmak ve `/settings/abonelik/plan` sayfasını durum kartı + fiyat merdiveni olarak yeniden kurmak.

**Architecture:** Yeni kademeler yeni paket kodlarıyla (`baslangic`, `standart`, `gelismis`) eklenir; `starter` satırı anlamca dokunulmadan yayından kalkar, `pro` ve `enterprise` güncellenir. Dönem `subscriptions.billing_period` ve `subscription_requests.billing_period` kolonlarında yaşar; dört işlev varsayılanlı yeni parametreyle (`drop` + `create`), `admin_update_plan` jsonb imzayla yeniden kurulur. Okul sayfası yalnız mevcut `components/ui` parçalarından kurulur; saf karar mantığı `paket-mantik.ts` içinde birim testlidir.

**Tech Stack:** Supabase (Postgres, RLS, pgTAP, Edge Functions / Deno), React 19 + Vite + Tailwind v4 + Radix, TanStack Query, react-hook-form + zod, date-fns, vitest + Testing Library, Playwright.

**Spec:** `docs/superpowers/specs/2026-10-05-g103-abonelik-modeli-design.md` (commit `94a71ad4`, Sürüm 3). Karar numaraları (K-G103-n), paket kataloğu (§4.1), dönem anlam tablosu (§4.3) ve sayfa metinleri (§8) oradadır; plan oradaki adları aynen kullanır.

## 0. Onay kaydı

- Kullanıcı talebi (2026-10-04), birebir: "Abonelik süreleri ve modelleri için benzer uygulamaları inceleyerek önerilerini sun ve bu doğrultuda yeni bir düzenleme yapalım. Abonelik sayfasını daha profesyonel ve kullanışlı bir hale getirelim. Abonelik fiyatlarını da aynı amaçla kullanılan uygulamaların ücretlerini araştırarak benzer fiyat aralıklarında yeniden belirleyelim."
- Karar soruları (2026-10-05), yanıtlar birebir: model "Öğrenci kademeli (Önerilen)"; fiyat düzeyi "Pazar ortası (Önerilen)"; süreler "Aylık + Yıllık (Önerilen)"; deneme "30 güne çıkar".
- Tasarım soruları (2026-10-05), yanıtlar birebir: ödeme bilgisi "E-posta ile iletirim (Önerilen)"; iptal / iade "Kalan aylar iade edilir"; ek bulgular "Deneme şeridinde 'siz' hitabı, Yeni pakette özellik denetimi"; tasarım onayı "Onaylıyorum, planı yaz (Önerilen)".
- Plan onayı: kullanıcı, 2026-10-05; plan onayı sorusuna yanıt birebir "Onayla, Koşu A'yı başlat (Önerilen)". Kod yazımı için kullanıcı onayı VARDIR; koşular sırayla ilerler, yalnız dosya listesi ya da kabul ölçütü değişmesi gerekirse durulup yeniden sorulur.
- Dayanak iş akışları: araştırma `wf_c7945a80-7f0` (6 ajan, 2,55 M token); tasarım doğrulaması `wf_04eb3971-add` (3 ajan, 1,64 M token; 63 bulgu, 62'si işlendi); plan doğrulaması `wf_9ac39aeb-836` (2 ajan, 1,15 M token; 37 bulgu — 8 yüksek, 14 orta, 15 düşük — hepsi bu belgeye işlendi).

### Koşu sonuç kaydı

- **Koşu A** — `wf_e1abe325-241`, kabul (tur 0), devir yok, Fable bulgusu yok; commit `e9494d25` (24 dosya). Kapılar: pgTAP 143 dosya / 6902 test · e2e 29 spec / 49 test · vitest 482 dosya / 8573 test · bundle 243,31 KB. Açık (düşük): `20261005110000_g103_abonelik_rpc.sql` geri alma yorumunda `admin_create_plan` taban aralığı (g70 `:547`) `create function` ile başlar ve 1. adımda düşürülmez; "`create or replace function` olarak uygulanır" notu eksik.
- **Koşu B** — `wf_7a86f478-c47`, kabul (tur 0), devir yok; commit `e9feed21` (47 dosya). Kapılar: vitest 484 dosya / 8858 test · pgTAP 143 / 6902 · e2e 29 / 49 · bundle 245,62 KB (+2,31 KB). Fable görsel doğrulaması (gerçek tarayıcı): okul sayfası altı durum × iki tema × 375 / 768 / 1280 px + platform (paketler, düzenleme, talepler, uygula, pano); talep gönder → platformda Uygula → okulda "Standart · Yıllık · Aktif" uçtan uca çalıştı. Denetçinin kabul ettiği plan dışı küçük sapmalar: `paket-mantik.denemedeMi` (paket `trial` YA DA durum `trialing`); `platform-admin/components/donem-select.tsx` (üç diyaloğun ortak dönem seçimi); `talep.alanlar.tur` / `talep.alanlar.hedefPaket` anahtarlarının silinmesi (tüketicisi kalmadı); talepler yüklenirken düğmelerin kapanmaması (sunucu `zaten_var` ile korur).
- **Koşu C** — `wf_b8fa6158-24f`, kabul (tur 0), devir yok; commit `2792b38c` (11 dosya). Kapılar: vitest 484 dosya / 8859 test · pgTAP 143 / 6902 · e2e 30 spec / 51 test (`abonelik.spec` ardışık iki koşu ve üç tekrar yeşil) · bundle 245,60 KB. Fable bulguları (üçü de düşük): kart etiketi hatası — `:6665` §11.1 değil §11.2 "#### 20 · Abonelik" maddesiydi; üç satırlık güncelleme "Yasaklar — C" bölge listesinin dışındaki TEK değişikliktir, içerik koda uyduğu için kabul edildi ve kullanıcıya raporlandı; §19'daki paket boyutu kapanışta 245,60 KB olarak düzeltildi; `teknik-mimari.md` §7.2t (eski `admin_update_plan` imzası) ve §7.1 (`ai_daily_limit` eksik) bayat anlatımları süpürme adayıdır.
- **Kapanış** — rapor `docs/audit/103-abonelik-modeli.md`; açık bulgular ve 🔒 kullanıcı adımları raporun §7'sindedir. Push yapılmadı.
- **Koşu D (kapanış süpürmesi, §7)** — `wf_27731196-e9f`, kabul (tur 0), devir yok; commit `2f6bc137` (25 dosya). Kapılar: vitest 484 dosya / 8879 test · pgTAP 143 / 6902 · e2e 30 spec / 51 test · bundle 245,66 KB. Fable görsel doğrulaması: süresi dolmuş rozet, "Size uygun" vurgusu, yayında olmayan hedef uyarısı. Fable bulguları (dördü de düşük): §D3'ün "`sablon.ts:33-35` yorumu" maddesi uygulanamazdı (satırlar şablon dizgesi içindeki HTML yorumu ve `emails/deneme-bitis.html` ile eşlik testine bağlı — plan kusuru); D3 ile e2e yasağı çelişti (`abonelik.spec.ts:47-48` yorumu bayat kaldı); `teknik-mimari.md` §7.4 kapanışta Fable tarafından düzeltildi; §D7(b)'deki kaynak yanlıştı (aşağıda düzeltildi). Açık kalanlar raporun §8'inin sonundadır.
- **Koşu D-1 (§8)** — `wf_328fdf05-e6d`, kabul (tur 0), devir yok; commit `87197948` (4 dosya; davranış değişmedi). Kapılar: vitest 484 dosya / 8880 test · pgTAP 143 / 6902 · e2e 30 spec / 51 test · bundle 245,66 KB. E1 mutasyon kanıtı: öncelik ters çevrilince yalnız yeni test düştü. Fable bulgusu (düşük): Kabul D-1 #2'deki `grep -c "Deneme süren "` sayımı tabanda da 0 dönüyordu (eski metinde sözcük satır sonundaydı) — ölçüt değişikliği ayırt etmiyordu; denetçi ayırt edici sayımları (`Deneme süren$` 1 → 0, `{tarih}'te bitiyor` 1 → 0, `Deneme süreniz$` 0 → 1) kendisi koştu. Açık kalanlar raporun §8'inin sonundadır (sunucu tarafındaki tüketicisiz talep listesi yolu; `teknik-mimari.md` §11.2 başlıkları).
- **Fable bulgusu (orta, Koşu B):** §1'deki "`SUBSCRIPTION_EKRAN_METIN` tembel yüklenir" varsayımı YANLIŞ (G103 öncesinde de yanlıştı). `subscription/messages.ts` tek modül olarak giriş paketindedir (derleyici bir modülü parçalara bölmez); ekran metinleri giriş betiğinde ≈ 2,44 KB gzip tutar (taban ≈ 0,93 KB; bu işin net katkısı ≈ 1,5 KB). Bütçe yeterli (245,62 KB ≤ 260 KB), kabul ölçütü ihlal edilmedi. Metinlerin ayrı bir modüle taşınması kullanıcı kararıdır.
- **Açık bulgular (kapanış süpürmesi adayı; dosya listesi değişeceği için kullanıcı onayı gerekir):** (1) Koşu A'nın geri alma notu; (2) `subscription/messages.ts` `:36-44` ve `:58` yorumları ölçümle yanlış; (3) süresi dolmuş ücretli abonelikte durum rozeti "Aktif" kalıyor (hiçbir iş `subscriptions.status` değerini süre dolunca değiştirmez) — Fable görsel bulgusu, tasarım dokümanı §4.6 bu durumu tanımlamamış; (4) `okul-ac-dialog.tsx` dönem bitişini ham `YYYY-AA-GG` gönderiyor, abonelik seçilen günün İstanbul 03:00'ünde bitiyor (G70'ten beri; diğer diyaloglar gün sonunu gönderir); (5) bu işin bayatlattığı yorumlar: `110_g60b_operator_araclari.sql:3`, `88_g36_talep_merkezi.sql` bölüm numaraları, `apps/web/tests/features/dashboard/kampus-kirilimi.test.tsx:4`, `supabase/functions/trial-emails/sablon.ts:34`, `subscription/messages.ts:39-40`; (6) paket değiştir diyaloğunda talebin hedef paketi sonradan yayından kalktıysa seçim boş görünür ama "Kaydet" açık kalır; (7) `platform-admin/api/requests.ts` `fetchAdminSubscriptionRequests` tüketicisiz ölü kod.

## 1. Global Constraints

- Arayüz metni koda gömülmez: okul tarafı `apps/web/src/features/subscription/messages.ts` (`SUBSCRIPTION_EKRAN_METIN`; ⚠ "tembel yüklenir" varsayımı Koşu B ölçümüyle YANLIŞ çıktı — dosya tek modül olarak giriş paketindedir, bkz. §0 Koşu sonuç kaydı), platform tarafı `apps/web/src/features/platform-admin/messages.ts`. Dönem etiketi tek kaynaktan: `@shared/abonelik` `BILLING_PERIOD_ETIKETLERI`. Veritabanı değeri (`monthly`, `yearly`) ekrana yazılmaz.
- Token'lar `app.css`'ten; ham hex, rastgele ölçü (`w-[347px]`), `dark:` öneki YASAK. Ekranda ham `<button>` / `<input>` yok; yalnız `components/ui/`. Yeni `ui/` bileşeni AÇILMAZ, `Button`'a yeni varyant EKLENMEZ, `/dev/showcase` değişmez. Durum bilgisi `Badge` (5 ton); öneri ve dönem etiketi `Badge` tonu ALMAZ (accent pill ya da düz metin). Alt etiketlerde büyük harf / `tracking-widest` yok. Her `CardTitle` `font-display font-bold` taşır.
- Hitap "siz"; ikinci tekil YASAK. Türkçe son ek uyumu gerektiren kalıplardan kaçınılır (tarih ve tutardan sonra kesme işaretli ek yazılmaz).
- Yeni npm paketi YOK. `.env` ve anahtarlara dokunulmaz. Prod'a hiçbir şey uygulanmaz.
- Migration damgaları `20261001110000`'den büyük: `20261005100000_g103_abonelik_sema.sql`, `20261005110000_g103_abonelik_rpc.sql`. Her dosyanın başında yalnız `--` satırlarıyla geri alma bloğu (`/* */` YASAK: parite bekçisi blok yorumu silmez). Yeniden tanımlanan ya da kurulan HER işlevin hemen ardından `revoke all on function … from public, anon, authenticated;` ve §3 A2 tablosundaki grant yazılır.
- Her `admin_*` gövdesinde sıra: bayrak kapısı (`yetkisiz`) → `raise exception 'mfa_gerekli'` → girdi denetimi. Yeni `admin_*` işlevi YOK (G91 bekçisi 46 sayar; `133_g91_platform_mfa_zorlamasi.sql` DEĞİŞMEZ). Yeni denetim aksiyonu YOK.
- `drop` edilen dört işlevin eski imzası gerçekten düşer; aynı adla iki imza kalmaz (PostgREST 42725).
- Hata kodları: `yetkisiz` · `mfa_gerekli` · `gecersiz_girdi` · `bulunamadi` · `cakisma` · `zaten_var`. Sunucudan serbest metin dönmez.
- Yerel Supabase komutları pinli `npx -y supabase@2.116.0 …`; Deno `npx -y deno@2.9.6 check …`; e2e `npx playwright test --config=e2e/playwright.config.ts <spec>`.
- Mevcut testler gevşetilmez ve silinmez; yalnız bu planda adı geçen iddialar, yazılı gerekçeyle güncellenir. Silinen iki test dosyası (`plan-comparison*.test.tsx`) bileşeniyle birlikte kalkar; iddiaları yeni merdiven testine taşınır. Her yeni vitest testi kırmızı-önce koşulur; komut ve çıktı özeti raporda. pgTAP için kırmızı-önce İSTENMEZ.
- Sonnet hiçbir veritabanı koşmaz (proje DB'si, atılabilir kapsayıcı, psql, pgTAP, mutasyon betiği YOK); tam `npx vitest run` YOK.
- e2e locator'ları kapsayıcı üzerinden (`getByRole`, `getByTestId`, `within`) ya da `exact: true`; çıplak `page.getByText` YASAK. e2e spec'i ve değer-import zinciri `zod`'a uzanmaz.
- Kanıtta `grep` kullanılıyorsa yorum satırları da sayılır; ölçütler buna göre yazıldı.
- Değiştirilen her dosyanın satır sonu biçimi korunur (`git ls-files --eol <dosya>` ile ölçülür); `git diff --check` temiz.
- Ara durumlar (yerel `dev` commit'leri, push yok): Koşu A ile B arasında platform panelinde "paket düzenle" 400 döner (Edge Function yeni gövdeyi ister, istemci eskiyi yollar); "paket değiştir" listesinde yayından kalkmış paket görünür. Koşu B bunları kapatır.

## 1b. Review Focus

Tasarımın ima ettiği ama gözden kaçması en olası beş durum; her biri sahibi olan görevde bir testle sabitlenir:

1. **Okulun paketi yayından kalkmış** — sayfa açılır, paket adı görünür, "Süreyi uzat" yoktur, her seçim `upgrade` olur. Test: Koşu A pgTAP 138 (politika) + Koşu B sayfa testi.
2. **Öğrencisi olmayan deneme okulu** — "Size uygun" vurgusu hiç gösterilmez (0 öğrenciye öneri yapılmaz). Test: Koşu B `paket-mantik` + merdiven testi.
3. **Yıllık fiyatı olmayan ya da aylık fiyatı 0 olan paket** — avantaj etiketi yok, yıllık seçenek kapalı, sıfıra bölme yok; sunucu yıllık talebi reddeder. Test: Koşu B `paket-mantik`; Koşu A pgTAP 138.
4. **Toplu paket değiştirme yıllık aboneyi aylığa çevirmesin** — dönem devralınır. Test: Koşu A pgTAP 138.
5. **Ay sonunda dönem ekleme** — 31 Ocak + 1 ay = Şubat'ın son günü; 29 Şubat + 12 ay = 28 Şubat. Test: Koşu B `donem-tarih`.

## 2. Dosya haritası

| Dosya | Sorumluluk | Koşu |
|---|---|---|
| `supabase/migrations/20261005100000_g103_abonelik_sema.sql` (yeni) | Kolonlar, kısıtlar, kolon grant'ı, `plans_abone_select`, katalog verisi | A |
| `supabase/migrations/20261005110000_g103_abonelik_rpc.sql` (yeni) | On işlevin yeniden tanımı + ACL | A |
| `supabase/tests/database/138_g103_abonelik_modeli.sql` (yeni) | G103 pgTAP | A |
| `supabase/tests/database/01_platform.sql`, `07_onboarding.sql`, `24_platform_admin.sql`, `87_g35_platform_panel.sql`, `88_g36_talep_merkezi.sql`, `92_g43_guvenlik_cekirdegi.sql`, `110_g60b_operator_araclari.sql`, `118_g70_platform_sertlestirme_crud.sql` | İmza, sayım ve süre iddialarının güncellenmesi | A |
| `supabase/functions/platform-admin/index.ts` | `extend`, `change_plan`, `update_plan`, `get_org` | A |
| `packages/shared/src/abonelik.ts` (yeni), `apps/web/tests/shared/abonelik.test.ts` (yeni) | Dönem sabiti, tipi, etiket eşlemesi | A |
| `apps/web/tests/platform-sabit-sql-paritesi.test.ts` | `admin_create_plan` paritesi | A |
| `apps/web/src/features/auth/messages.ts`, `apps/web/src/features/onboarding/messages.ts`, `apps/web/src/features/onboarding/components/success-step.tsx`, `apps/web/e2e/temel-akis.spec.ts`, `supabase/seed.sql` | 14 gün → 30 gün | A |
| `apps/web/src/features/legal/metinler.ts`, `apps/web/src/features/legal/surumler.ts`, `legal/README.md` | Kullanım Koşulları süre cümlesi + sürüm | A |
| `CLAUDE.md` | En büyük migration damgası satırı | A |
| `apps/web/src/features/subscription/api.ts`, `paket-mantik.ts` (yeni), `messages.ts` | Okul veri katmanı, saf mantık, metinler | B |
| `apps/web/src/features/subscription/components/abonelik-ozeti.tsx`, `fiyat-merdiveni.tsx`, `paket-icerigi.tsx`, `odeme-adimlari.tsx`, `sik-sorulanlar.tsx` (yeni); `talep-olustur-dialog.tsx`, `talep-karti.tsx`; `plan-comparison.tsx` (SİL) | Okul sayfası parçaları | B |
| `apps/web/src/routes/settings/abonelik/plan.tsx` | Sayfa | B |
| `apps/web/src/features/settings/ayar-dizini.ts`, `apps/web/src/features/settings/messages.ts`, `supabase/functions/help-center/icerik/konular-yonetici.ts` | Arama açıklaması, sayfa açıklaması, yardım konusu | B |
| `apps/web/tests/features/subscription/paket-mantik.test.ts`, `fiyat-merdiveni.test.tsx`, `talep-olustur-dialog.test.tsx` (yeni); `apps/web/tests/features/subscription-api.test.ts`, `apps/web/tests/routes/settings-subscription.test.tsx`, `apps/web/tests/ui/layout.test.tsx`; `apps/web/tests/features/subscription/plan-comparison.test.tsx`, `plan-comparison-kart.test.tsx` (SİL) | Okul tarafı testleri | B |
| `apps/web/src/features/platform-admin/api/plans.ts`, `organizations.ts`, `requests.ts`, `requests-arama.ts`; `donem-tarih.ts` (yeni); `messages.ts` | Platform veri katmanı, tarih yardımcısı, metinler | B |
| `apps/web/src/features/platform-admin/components/manage-org-dialogs.tsx`, `plan-duzenle-dialog.tsx`, `okul-ac-dialog.tsx` | Platform diyalogları | B |
| `apps/web/src/routes/admin/plans.tsx`, `requests.tsx`, `index.tsx`, `organizations/index.tsx`, `organizations/detail.tsx` | Platform sayfaları | B |
| `apps/web/tests/features/platform-admin-donem-tarih.test.ts` (yeni); `platform-admin-plans-api.test.ts`, `plan-duzenle-dialog.test.tsx`, `okul-ac-dialog.test.tsx`, `platform-admin-api.test.ts`; `apps/web/tests/routes/admin-plans.test.tsx`, `admin-requests.test.tsx`, `admin-organizations.test.tsx`, `admin-org-detail.test.tsx`, `admin-dashboard.test.tsx` | Platform tarafı testleri | B |
| `apps/web/src/features/help/messages.ts`, `help/components/taslak-sekmesi.tsx`, `fees/messages.ts`, `lottery/messages.ts`, `assistant/messages.ts`, `development/messages.ts`, `official-letter/messages.ts`, `reminders/messages.ts`; `apps/web/tests/features/help-taslak-sekmesi.test.tsx` | "Pro pakette" metinleri | C |
| `teknik-mimari.md` | §6.1, §6.2, §7.1, §11.1, §19 | C |
| `apps/web/e2e/abonelik.spec.ts` (yeni) | Gerçek tarayıcı kapısı | C |
| `docs/audit/103-abonelik-modeli.md` (yeni) | Kapanış raporu — Fable | kapanış |

## 3. Koşu A — Veritabanı, sunucu sözleşmesi, deneme 30 gün

### A1 — Migration 1: şema, politika, katalog

Dosya: `supabase/migrations/20261005100000_g103_abonelik_sema.sql`. İçerik sırası ve tam metin:

```sql
-- G103 — abonelik modeli: yıllık fiyat, sıra, teklif usulü, fatura dönemi,
-- abone görünürlük politikası ve onaylı paket kataloğu (spec §4.1–§4.5).
--
-- ROLLBACK (önce 20261005110000_g103_abonelik_rpc.sql geri alınır):
--   drop policy if exists plans_abone_select on public.plans;
--   -- yeni paketler SİLİNMEZ (subscriptions.plan_code ve
--   -- subscription_requests.target_plan_code yabancı anahtar hedefi):
--   update public.plans set is_active = false where code in ('baslangic','standart','gelismis');
--   update public.plans set name = 'Başlangıç', is_active = true where code = 'starter';
--   update public.plans set price_monthly = 0, max_staff = 25 where code = 'pro';
--   revoke select (billing_period) on public.subscriptions from authenticated;
--   alter table public.subscription_requests
--     drop constraint subscription_requests_iptal_donem_check,
--     drop constraint subscription_requests_billing_period_check,
--     drop column billing_period;
--   alter table public.subscriptions
--     drop constraint subscriptions_trial_donem_check,
--     drop constraint subscriptions_billing_period_check,
--     drop column billing_period;
--   alter table public.plans
--     drop constraint plans_price_yearly_check,
--     drop column price_on_request, drop column sort_order, drop column price_yearly;

alter table public.plans
  add column price_yearly numeric(12,2),
  add column sort_order int not null default 0,
  add column price_on_request boolean not null default false;
alter table public.plans
  add constraint plans_price_yearly_check check (price_yearly is null or price_yearly >= 0);

alter table public.subscriptions add column billing_period text;
alter table public.subscriptions
  add constraint subscriptions_billing_period_check
    check (billing_period is null or billing_period in ('monthly','yearly')),
  add constraint subscriptions_trial_donem_check
    check (plan_code <> 'trial' or billing_period is null);
-- subscriptions kolon düzeyinde açık (20260804150000_borc_turu.sql:560-564);
-- note / seats kapalı kalır.
grant select (billing_period) on public.subscriptions to authenticated;

alter table public.subscription_requests add column billing_period text;
alter table public.subscription_requests
  add constraint subscription_requests_billing_period_check
    check (billing_period is null or billing_period in ('monthly','yearly')),
  add constraint subscription_requests_iptal_donem_check
    check (type <> 'cancel' or billing_period is null);

-- Abonesi olan paket yayından kalksa da okul üyeleri kendi paket satırını
-- okuyabilsin (fetchSubscription / fetchOrgFeatures / ai-assistant gömmesi).
-- Yalnız authenticated: anon current_org_ids() çalıştıramaz.
create policy plans_abone_select on public.plans
  for select to authenticated using (
    code in (
      select s.plan_code from public.subscriptions s
      where s.organization_id in (select public.current_org_ids())
    )
  );

-- Katalog (spec §4.1). trial satırının sınırlarına ve starter satırının
-- özellik / sınır değerlerine DOKUNULMAZ (pgTAP fikstürleri).
update public.plans set sort_order = 0 where code = 'trial';
update public.plans set name = 'Başlangıç (eski)', is_active = false, sort_order = 90 where code = 'starter';
insert into public.plans
  (code, name, price_monthly, price_yearly, max_children, max_staff, features, ai_daily_limit, sort_order, is_active, price_on_request)
values
  ('baslangic', 'Başlangıç',  890,  8900,  25, null, '{"fees": true, "lottery": true, "ai": true}',  30, 10, true, false),
  ('standart',  'Standart',  1590, 15900,  50, null, '{"fees": true, "lottery": true, "ai": true}',  50, 20, true, false),
  ('gelismis',  'Gelişmiş',  2490, 24900, 100, null, '{"fees": true, "lottery": true, "ai": true}', 100, 30, true, false)
on conflict (code) do nothing;
update public.plans
   set price_monthly = 3490, price_yearly = 34900, max_staff = null, sort_order = 40
 where code = 'pro';
update public.plans set price_on_request = true, sort_order = 50 where code = 'enterprise';
```

### A2 — Migration 2: işlevler

Dosya: `supabase/migrations/20261005110000_g103_abonelik_rpc.sql`. Her işlev taban gövdesinden SATIR SATIR kopyalanır; yalnız aşağıdaki farklar uygulanır. Dosya başında `--` satırlarıyla geri alma bloğu: yeni imzaların `drop`'u, eski gövdelerin taban dosya ve satır aralığıyla geri yüklenmesi, eski ACL satırları. Geri alma bloğunda eski gövdeler KOPYALANMAZ (yalnız dosya:satır başvurusu); böylece dosyada `interval '14 days'` dizgesi hiç geçmez.

| No | İşlev (yeni imza) | Taban gövde | Yöntem | Grant |
|---|---|---|---|---|
| 1 | `create_organization_with_setup(p jsonb)` | `20260928100000_g96_hukuki_metin_v4.sql:381-488` | `create or replace` | `authenticated, service_role` |
| 2 | `admin_create_organization(p jsonb)` | aynı dosya `:500-604` | `create or replace` | `authenticated` |
| 3 | `create_subscription_request(uuid, text, text, text, text)` | `20260828120000_g36_talep_sema.sql:73-133` | `drop function public.create_subscription_request(uuid, text, text, text);` + `create` | `authenticated, service_role` |
| 4 | `admin_change_plan(uuid, text, timestamptz, text, text)` | `20260901130000_g43_aal2_kapisi.sql:86-144` | `drop` (dört parametreli) + `create` | `authenticated, service_role` |
| 5 | `admin_extend_subscription(uuid, timestamptz, text, text)` | aynı dosya `:32-80` | `drop` (üç parametreli) + `create` | `authenticated, service_role` |
| 6 | `admin_update_plan(p jsonb)` | `20260914110000_g60b_plan_ai_limit_siralama.sql:30-95` | `drop function public.admin_update_plan(text, numeric, int, int, jsonb, int);` + `create` | `authenticated, service_role` |
| 7 | `admin_create_plan(p jsonb)` | `20260920100000_g70_platform_sertlestirme_crud.sql:547-630` | `create or replace` | `authenticated` |
| 8 | `admin_search_subscription_requests(p jsonb)` | `20260924170000_g91_platform_mfa_zorlamasi.sql:1670-1757` | `drop function public.admin_search_subscription_requests(jsonb);` + `create` | `authenticated` |
| 9 | `admin_dashboard_stats()` | aynı dosya `:186-268` | `create or replace` | `authenticated, service_role` |
| 10 | `admin_get_organization(uuid)` | `20260924180000_g92_g91_devirleri.sql:59-140` | `create or replace` | `authenticated, service_role` |

Farklar:

1. **`create_organization_with_setup`:** tek fark `now() + interval '14 days'` → `now() + interval '30 days'`.
2. **`admin_create_organization`:** deneme dalında `interval '30 days'` (yorum da "sabit 30 gün" olur). Yeni değişken `v_donem text`. Ücretli dalda `v_donem := nullif(btrim(coalesce(p->>'billing_period', '')), '');` ve `v_donem is not null and v_donem <> all (array['monthly','yearly'])` ise `gecersiz_girdi`; deneme dalında `v_donem := null` (anahtar yok sayılır). `insert into subscriptions (organization_id, plan_code, status, current_period_end, billing_period) values (v_org_id, v_plan, v_status, v_period_end, v_donem);`. Denetim satırı (`org.created`, `diff` yalnız `plan_code`) DEĞİŞMEZ.
3. **`create_subscription_request`:** beşinci parametre `p_billing_period text default null`. Yeni değişkenler `v_donem text := nullif(btrim(coalesce(p_billing_period, '')), '');` ve `v_mevcut_plan text;`. Tür / hedef denetimlerinden SONRA, not uzunluğu denetiminden ÖNCE:

```sql
  if v_donem is not null and v_donem <> all (array['monthly','yearly']) then
    raise exception 'gecersiz_girdi';
  end if;
  if v_type = 'cancel' and v_donem is not null then
    raise exception 'gecersiz_girdi';
  end if;
  if v_target = 'trial' and v_donem is not null then
    raise exception 'gecersiz_girdi';
  end if;

  select sub.plan_code into v_mevcut_plan
  from subscriptions sub
  where sub.organization_id = v_org and sub.status in ('trialing','active','past_due')
  limit 1;

  -- denemedeki okulun uzatma talebi dönem taşımaz
  if v_type = 'extend' and v_mevcut_plan = 'trial' and v_donem is not null then
    raise exception 'gecersiz_girdi';
  end if;

  -- yıllık talep: ilgili paketin yıllık fiyatı olmalı
  if v_donem = 'yearly' then
    if v_type in ('upgrade','downgrade')
       and not exists (select 1 from plans pl where pl.code = v_target and pl.price_yearly is not null) then
      raise exception 'gecersiz_girdi';
    end if;
    if v_type = 'extend' and v_mevcut_plan is not null
       and not exists (select 1 from plans pl where pl.code = v_mevcut_plan and pl.price_yearly is not null) then
      raise exception 'gecersiz_girdi';
    end if;
  end if;
```

   `insert` kolon listesine `billing_period`, değerlere `v_donem`; denetim `diff`'ine `'billing_period', v_donem`. `security definer` ve `set search_path = public` korunur.
4. **`admin_change_plan`:** beşinci parametre `p_billing_period text default null`. Yeni değişkenler `v_donem text := nullif(btrim(coalesce(p_billing_period, '')), '');`, `v_eski_plan text;`, `v_eski_donem text;`. Mevcut `gecersiz_girdi` denetiminden sonra: `v_donem` liste dışıysa `gecersiz_girdi`; `p_plan_code = 'trial' and v_donem is not null` ise `gecersiz_girdi`. Eski açık satır `cancelled` yapılmadan ÖNCE:

```sql
  select sub.plan_code, sub.billing_period into v_eski_plan, v_eski_donem
  from subscriptions sub
  where sub.organization_id = v_org and sub.status in ('trialing','active','past_due')
  limit 1;

  -- dönem verilmediyse önceki açık satırdan devralınır (deneme hariç);
  -- hedef denemeyse dönem yoktur
  if p_plan_code = 'trial' then
    v_donem := null;
  elsif v_donem is null and v_eski_plan is not null and v_eski_plan <> 'trial' then
    v_donem := v_eski_donem;
  end if;
```

   Yeni satır `insert`'ine `billing_period` / `v_donem`; denetim `diff`'ine `'billing_period', v_donem`.
5. **`admin_extend_subscription`:** dördüncü parametre `p_billing_period text default null`; `v_donem` aynı biçimde; `v_plan text`. Girdi denetiminde `v_donem` liste dışıysa `gecersiz_girdi`. Satır seçimi `sub.plan_code`'u da okur (`into v_sub_id, v_old_period_end, v_plan`). `bulunamadi` denetiminden sonra `v_donem is not null and v_plan = 'trial'` ise `gecersiz_girdi`. `update … set current_period_end = p_new_period_end, note = coalesce(p_note, note), billing_period = coalesce(v_donem, billing_period)`. Denetim `diff`'ine `'billing_period', v_donem`.
6. **`admin_update_plan(p jsonb)`:** gövde yeniden yazılır; kapı sırası ve denetim satırı korunur.

```sql
create function public.admin_update_plan(p jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_code text;
  v_name text;
  v_price numeric;
  v_price_yearly numeric;
  v_max_children int;
  v_max_staff int;
  v_features jsonb;
  v_ai_limit int;
  v_sort int;
  v_key text;
  v_val jsonb;
begin
  if coalesce((select pr.is_platform_admin from profiles pr where pr.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  if coalesce((select auth.jwt() ->> 'aal'), 'aal1') <> 'aal2' then
    raise exception 'mfa_gerekli';
  end if;

  if p is null or jsonb_typeof(p) <> 'object' then
    raise exception 'gecersiz_girdi';
  end if;

  -- bilinmeyen üst düzey anahtar reddedilir (bu denetim BİLEREK `not in` ile
  -- yazılmaz: parite bekçisi gövdede tek `not in` literal listesi bekler)
  if exists (
    select 1 from jsonb_object_keys(p) as k(anahtar)
    where k.anahtar <> all (array['code','name','price_monthly','price_yearly','max_children',
                                  'max_staff','features','ai_daily_limit','sort_order','price_on_request'])
  ) then
    raise exception 'gecersiz_girdi';
  end if;

  -- name dışındaki anahtarların hepsi her çağrıda bulunmalı (değer null olabilir)
  if not (p ?& array['code','price_monthly','price_yearly','max_children','max_staff',
                     'features','ai_daily_limit','sort_order','price_on_request']) then
    raise exception 'gecersiz_girdi';
  end if;

  v_code := nullif(btrim(coalesce(p->>'code', '')), '');
  v_features := p->'features';
  begin
    v_price := nullif(p->>'price_monthly', '')::numeric;
    v_price_yearly := nullif(p->>'price_yearly', '')::numeric;
    v_max_children := nullif(p->>'max_children', '')::int;
    v_max_staff := nullif(p->>'max_staff', '')::int;
    v_ai_limit := nullif(p->>'ai_daily_limit', '')::int;
    v_sort := nullif(p->>'sort_order', '')::int;
  exception when invalid_text_representation or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;

  if v_code is null
     or v_price is null or v_price < 0 or v_price > 9999999999.99 or scale(v_price) > 2
     or (v_price_yearly is not null and (v_price_yearly < 0 or v_price_yearly > 9999999999.99 or scale(v_price_yearly) > 2))
     or (v_max_children is not null and v_max_children < 1)
     or (v_max_staff is not null and v_max_staff < 1)
     or v_features is null or jsonb_typeof(v_features) <> 'object'
     or (v_ai_limit is not null and (v_ai_limit < 0 or v_ai_limit > 10000))
     or v_sort is null or v_sort < 0 or v_sort > 10000
     or jsonb_typeof(p->'price_on_request') is distinct from 'boolean'
  then
    raise exception 'gecersiz_girdi';
  end if;

  if p ? 'name' then
    v_name := btrim(coalesce(p->>'name', ''));
    if char_length(v_name) < 1 or char_length(v_name) > 60 then
      raise exception 'gecersiz_girdi';
    end if;
  end if;

  -- Kapalı katalog: packages/shared/src/features.ts → FEATURE_KEYS AYNEN.
  for v_key, v_val in select key, value from jsonb_each(v_features) loop
    if v_key not in ('fees','lottery','ai','parent_portal','excel_export','multi_branch')
       or jsonb_typeof(v_val) <> 'boolean'
    then
      raise exception 'gecersiz_girdi';
    end if;
  end loop;

  if not exists (select 1 from plans where code = v_code) then
    raise exception 'bulunamadi';
  end if;

  update plans
  set price_monthly = v_price,
      price_yearly = v_price_yearly,
      max_children = v_max_children,
      max_staff = v_max_staff,
      features = v_features,
      ai_daily_limit = v_ai_limit,
      sort_order = v_sort,
      price_on_request = (p->>'price_on_request')::boolean,
      name = coalesce(v_name, name)
  where code = v_code;

  insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
  values (null, auth.uid(), 'plan.catalog_updated', 'plan', null,
          jsonb_build_object('code', v_code, 'price_monthly', v_price, 'price_yearly', v_price_yearly,
                             'max_children', v_max_children, 'max_staff', v_max_staff,
                             'features', v_features, 'ai_daily_limit', v_ai_limit,
                             'sort_order', v_sort, 'price_on_request', (p->>'price_on_request')::boolean));
end;
$$;
```

7. **`admin_create_plan`:** üç yeni isteğe bağlı anahtar. Yeni değişkenler (taban gövdenin `declare` bloğuna eklenir; taban gövdede YOKLAR): `v_price_yearly numeric; v_sort int; v_key text; v_val jsonb;`. Cast bloğuna `v_price_yearly := nullif(p->>'price_yearly', '')::numeric;` ve `v_sort := coalesce(nullif(p->>'sort_order', '')::int, 0);`. Denetim: `v_price_yearly is not null and (v_price_yearly < 0 or v_price_yearly > 9999999999.99 or scale(v_price_yearly) > 2)` → `gecersiz_girdi`; `v_sort` 0–10000 dışı → `gecersiz_girdi`; `p ? 'price_on_request'` ise `jsonb_typeof(p->'price_on_request') = 'boolean'` olmalı, aksi `gecersiz_girdi`. `jsonb_typeof(v_features) <> 'object'` denetiminden hemen sonra K-G103-7 döngüsü (gövdede TEK `not in` listesi):

```sql
  for v_key, v_val in select key, value from jsonb_each(v_features) loop
    if v_key not in ('fees','lottery','ai','parent_portal','excel_export','multi_branch')
       or jsonb_typeof(v_val) <> 'boolean'
    then
      raise exception 'gecersiz_girdi';
    end if;
  end loop;
```

   `insert` kolonlarına `price_yearly, sort_order, price_on_request`; değerlere `v_price_yearly, v_sort, coalesce((p->>'price_on_request')::boolean, false)`.
8. **`admin_search_subscription_requests`:** `returns table` listesinde `resolved_at timestamptz` ile `daha_var boolean` arasına `billing_period text, mevcut_bitis timestamptz`. Seçim listesine aynı sırada `sr.billing_period, ms.mevcut_bitis`. `left join plans pl …` satırından sonra:

```sql
  left join lateral (
    select sub.current_period_end as mevcut_bitis
    from subscriptions sub
    where sub.organization_id = sr.organization_id
      and sub.status in ('trialing','active','past_due')
    limit 1
  ) ms on true
```

   Yeni kolon adları plpgsql çıkış değişkeni olur; sorgudaki her kolon başvurusu tablo takma adıyla nitelenir.
9. **`admin_dashboard_stats`:** `guncel` ortak tablo ifadesinin iç ve dış seçimine `billing_period` eklenir (`sub.billing_period` → `s.billing_period`). MRR:

```sql
    'mrr', coalesce((
      select sum(case when pl.price_on_request then 0
                      when g.billing_period = 'yearly'
                      then coalesce(round(pl.price_yearly / 12, 2), pl.price_monthly)
                      else pl.price_monthly end)
      from guncel g join plans pl on pl.code = g.plan_code
      where g.subscription_status = 'active' and g.current_period_end > now()
    ), 0),
```

10. **`admin_get_organization`:** `abonelik_gecmisi` nesnesine `'billing_period', s.billing_period`. Okuma izi (`platform.org_viewed`) aynen kalır.

### A3 — Edge Function `platform-admin`

`supabase/functions/platform-admin/index.ts`:

- `extend`: gövdeden `billingPeriod` da okunur. `undefined` ya da `null` → `null`; `'monthly'` / `'yearly'` → kendisi; başka her değer 400 `gecersiz_girdi`. RPC çağrısına `p_billing_period` eklenir.
- `change_plan`: aynı kural; RPC çağrısına `p_billing_period`.
- `update_plan`: gövde `{ code, name?, priceMonthly, priceYearly, maxChildren, maxStaff, features, aiDailyLimit, sortOrder, priceOnRequest }`. Doğrulama: `code` dize; `name` verilmişse boş olmayan dize; `priceMonthly` sayı; `priceYearly` sayı ya da `null`; `maxChildren` / `maxStaff` sayı ya da `null`; `features` dizi olmayan nesne; `aiDailyLimit` `null` ya da 0–10000 tam sayı (`undefined` da `null` sayılır — bugünkü davranış); `sortOrder` 0–10000 tam sayı; `priceOnRequest` boolean. Aksi 400 `gecersiz_girdi`. RPC:

```ts
      const { error } = await userClient.rpc('admin_update_plan', {
        p: {
          code,
          ...(typeof name === 'string' ? { name } : {}),
          price_monthly: priceMonthly,
          price_yearly: priceYearly,
          max_children: maxChildren,
          max_staff: maxStaff,
          features,
          ai_daily_limit: aiDailyLimitValue,
          sort_order: sortOrder,
          price_on_request: priceOnRequest,
        },
      });
```

- `get_org`: geçmiş satırı eşlemesine `billingPeriod: s.billing_period ?? null`.
- `export-xlsx.ts` ve `list_requests` dalı DEĞİŞMEZ.

### A4 — `@shared/abonelik`

`packages/shared/src/abonelik.ts` (yeni; `zod` YOK, başka modül içe aktarmaz):

```ts
// Fatura dönemi — veritabanı değeri (subscriptions.billing_period,
// subscription_requests.billing_period CHECK listesiyle AYNI) ve ekran etiketi.
export const BILLING_PERIODS = ['monthly', 'yearly'] as const;

export type BillingPeriod = (typeof BILLING_PERIODS)[number];

export const BILLING_PERIOD_ETIKETLERI: Record<BillingPeriod, string> = {
  monthly: 'Aylık',
  yearly: 'Yıllık',
};

export function isBillingPeriod(deger: unknown): deger is BillingPeriod {
  return typeof deger === 'string' && (BILLING_PERIODS as readonly string[]).includes(deger);
}
```

`apps/web/tests/shared/abonelik.test.ts` (yeni): `BILLING_PERIODS` tam olarak `['monthly','yearly']`; her dönemin boş olmayan etiketi var; `isBillingPeriod('yearly')` doğru, `isBillingPeriod('weekly')`, `isBillingPeriod(null)`, `isBillingPeriod(12)` yanlış; SQL paritesi — `20261005100000_g103_abonelik_sema.sql` ham metninde `in ('monthly','yearly')` dizgesi en az iki kez geçer. Dizin derinliği `tests/shared/` olduğundan yol dört basamak yukarıdır (emsal `tests/shared/platform-audit-actions.test.ts`): `import.meta.glob('../../../../supabase/migrations/20261005100000_g103_abonelik_sema.sql', { query: '?raw', import: 'default', eager: true })`; ilk iddia `Object.keys(KAYNAK).length === 1` (kör-tarama sigortası), ardından `(sql.match(/in \('monthly','yearly'\)/g) ?? []).length >= 2`.

### A5 — Deneme 30 gün: metinler, hukuki sürüm, seed, e2e sabiti

| Dosya | Eski | Yeni |
|---|---|---|
| `apps/web/src/features/auth/messages.ts:170` | `'14 gün ücretsiz deneme — kredi kartı gerekmez.'` | `'30 gün ücretsiz deneme — kredi kartı gerekmez.'` |
| `apps/web/src/features/onboarding/messages.ts:53` | `'Okulunuz hazır. 14 günlük deneme başladı.'` | `'Okulunuz hazır. 30 günlük deneme başladı.'` |
| `apps/web/src/features/onboarding/components/success-step.tsx:8` (yorum) | `…14 günlük` | `…30 günlük` |
| `apps/web/src/features/legal/metinler.ts:66` | `on dört günlük ücretsiz bir deneme süresi` | `otuz günlük ücretsiz bir deneme süresi` (cümlenin kalanı ve dosyanın kalanı DEĞİŞMEZ) |
| `apps/web/src/features/legal/surumler.ts:20` | `kullanim_kosullari: 'v0.2-2026-09'` | `kullanim_kosullari: 'v0.3-2026-10'` (`platform_aydinlatma` DEĞİŞMEZ) |
| `legal/README.md:8` | sürüm hücresi `` (`v0.2-2026-09` — G96) `` | `` (Platform Aydınlatma `v0.2-2026-09` — G96; Kullanım Koşulları `v0.3-2026-10` — G103) `` — hücrenin kalanı ve tablonun diğer hücreleri DEĞİŞMEZ |
| `apps/web/e2e/temel-akis.spec.ts:63` | `'Okulunuz hazır. 14 günlük deneme başladı.'` | `'Okulunuz hazır. 30 günlük deneme başladı.'` |
| `supabase/seed.sql:49` | `now() + interval '14 days'` | `now() + interval '30 days'` (satır sonu biçimi korunur) |

### A6 — pgTAP

Güncellenen dosyalar (iddia gevşetilmez; `plan()` değerleri 88 dışında değişmez):

- `01_platform.sql:29` ve `:61`: `array[4]` → `array[6]`; açıklamalar `'plans 6 paket yayında'` ve `'yayındaki paketler herkese okunur (global referans)'`.
- `07_onboarding.sql:59-61`: `interval '13 days'` → `'29 days'`, `'15 days'` → `'31 days'`, açıklama `'trial bitişi ~30 gün sonra'`.
- `24_platform_admin.sql:120`: dizi `array['uuid','timestamptz','text','text']`; `:122`: `array['uuid','text','timestamptz','text','text']`. `:281`'deki `admin_change_plan(…,'starter',…)` çağrısından önce, dosyanın fikstür bölümüne (süper kullanıcı bağlamı) `update plans set is_active = true where code = 'starter';` ve gerekçe yorumu (G103: `starter` yayından kalktı; bu dosya onu hedef paket olarak kullanıyor).
- `87_g35_platform_panel.sql`: `:122` `has_function('public','admin_update_plan', array['jsonb'], 'admin_update_plan var (jsonb)')`; `:197` ve `:200` `pronargs = 1`; altı çağrı (`:69`, `:126`, `:143`, `:146`, `:152`, `:155`) `jsonb_build_object` ile, aynı değerler + `'price_yearly', null, 'sort_order', 90, 'price_on_request', false` (örnek: `admin_update_plan(jsonb_build_object('code','starter','price_monthly',299,'price_yearly',null,'max_children',60,'max_staff',10,'features','{"fees": true}'::jsonb,'ai_daily_limit',null,'sort_order',90,'price_on_request',false))`). Beklenen hata kodları ve sonraki `is(…)` iddiaları aynı kalır.
- `88_g36_talep_merkezi.sql`: `:46` ve `:249` dizileri `array['uuid','text','text','text','text']`; `:129` ve `:132` `pronargs = 5`; `:46`'dan hemen sonra yeni iddia `select hasnt_function('public','create_subscription_request', array['uuid','text','text','text'], 'eski dört parametreli imza düştü (aşırı yükleme yok)');` ve `plan(45)` → `plan(46)`.
- `92_g43_guvenlik_cekirdegi.sql:478`: `admin_update_plan(null::jsonb)`.
- `110_g60b_operator_araclari.sql`: `:443` → `has_function('public','admin_update_plan', array['jsonb'], 'f: admin_update_plan jsonb imza VAR')`; `:444` → `hasnt_function('public','admin_update_plan', array['text','numeric','int4','int4','jsonb','int4'], 'f: eski 6-param YOK')` (beş parametreli imzanın yokluğu yerine bir önceki imzanın yokluğu ölçülür; iddia sayısı 64 kalır); üç çağrı (`:453`, `:456`, `:459`) `jsonb_build_object` ile, aynı değerler + `'price_yearly', null, 'sort_order', 90, 'price_on_request', false`; `:464` iddiası aynı. Bölüm başlığı yorumu (`:441`) "jsonb imza (6-param DROP edildi)" olur.
- `118_g70_platform_sertlestirme_crud.sql:529`: `interval '14 days'` → `'30 days'`, açıklama `'F: trial subscriptions.current_period_end tam 30 gun sonra'`.

Yeni dosya `supabase/tests/database/138_g103_abonelik_modeli.sql`. İskelet: `133_g91_platform_mfa_zorlamasi.sql` (platform yöneticisi: önce doğrulanmış TOTP, sonra bayrak; `aal2` talebi), `88_g36_talep_merkezi.sql` (talep fikstürü), `24_platform_admin.sql` (paket değiştirme). UUID öneki `138`. Fikstür: okul A (kurucu + öğretmen; `starter` paketinde `active` — paket yayında değil), okul B (kurucu; `trial` / `trialing`), okul C (kurucu; `standart` / `active`, `billing_period` NULL), okul D (kurucu; `standart` / `active` / `yearly`), okul E (kurucu; `trial` / `trialing`, `now() + interval '30 days'` — grup 6'nın deneme iddiası için; okul B grup 5'te ücretli pakete geçer), platform yöneticisi. Test paketleri: `insert into plans (code, name, price_monthly, price_yearly, is_active) values ('g103_test', 'G103 Test', 500, null, false), ('g103_mrr', 'G103 MRR', 700, null, false);` — grup 7'nin BÜTÜN `admin_update_plan` çağrıları yalnız `g103_test`'i, grup 10'un "yıllık fiyatı NULL" durumu yalnız `g103_mrr`'yi kullanır (katalog satırlarına dokunulmaz; iki test paketi birbirini etkilemez). Grup 8 yalnız `g103_yeni_…` kodları açar. Grup sırası 1 → 14 dosyada aynen izlenir (grup 3'ün "6 yayında paket" sayımı grup 8'den önce ölçülür). Gruplar:

1. **Şema (8):** beş kolonun varlığı (`has_column`); `billing_period = 'weekly'` abonelik ekleme → `23514`; `trial` + `'monthly'` abonelik → `23514`; `cancel` + `'yearly'` talep ekleme → `23514`.
2. **Kolon grant'ı (3):** `has_column_privilege('authenticated','public.subscriptions','billing_period','SELECT')` doğru; `note` ve `seats` için yanlış.
3. **`plans_abone_select` (6):** okul A kurucusu `plans` içinde `starter` satırını görür (1); okul A öğretmeni görür (1); okul B kurucusu görmez (0); `anon` görmez (0); okul B kurucusu yayındaki 6 paketi görür; politikanın rolü yalnız `authenticated` (`pg_policies.roles`).
4. **`create_subscription_request` (8):** okul C `extend` + `'yearly'` → başarılı ve satırda `billing_period = 'yearly'`; okul D `upgrade` → `'pro'` + `'monthly'` başarılı; `'weekly'` → `gecersiz_girdi`; `cancel` + `'monthly'` → `gecersiz_girdi`; okul B (deneme) `extend` + `'monthly'` → `gecersiz_girdi`; okul B `extend` dönemsiz → başarılı; `upgrade` → `'enterprise'` + `'yearly'` (yıllık fiyat yok) → `gecersiz_girdi`; denetim `diff`'i `billing_period` taşır. (Org başına tek bekleyen talep: her başarılı çağrıdan sonra satır süper kullanıcıyla `resolved` yapılır ya da ayrı okul kullanılır.)
5. **`admin_change_plan` (6):** açık dönem `'yearly'` yeni satıra yazılır; dönemsiz çağrı okul D'de `'yearly'` devralır; dönemsiz çağrı okul B'de (denemeden) NULL bırakır; hedef `'trial'` + `'monthly'` → `gecersiz_girdi`; `'weekly'` → `gecersiz_girdi`; `admin_bulk_change_plan` yıllık okulda dönemi korur.
6. **`admin_extend_subscription` (4):** dönemsiz çağrı dönemi korur; `'monthly'` verilince günceller; okul E (deneme) + `'monthly'` → `gecersiz_girdi`; `'weekly'` → `gecersiz_girdi`.
7. **`admin_update_plan(jsonb)` (6):** eski altı parametreli imza yok (`hasnt_function`); eksik anahtar (`sort_order` yok) → `gecersiz_girdi`; bilinmeyen üst düzey anahtar → `gecersiz_girdi`; geçerli çağrı `price_yearly`, `sort_order`, `price_on_request` yazar ve `name` verilmediğinde adı değiştirmez; `name` verilince ad değişir; `price_on_request` dize (`'true'`) → `gecersiz_girdi`.
8. **`admin_create_plan` (3):** yeni anahtarlar yazılır; yeni anahtarlar olmadan varsayılanlar (NULL, 0, false); bilinmeyen özellik anahtarı → `gecersiz_girdi` (K-G103-7).
9. **`admin_search_subscription_requests` (2):** satır `billing_period` taşır; `mevcut_bitis` okulun açık aboneliğinin bitişine eşit.
10. **MRR (3):** ölçüm öncesi `mrr` değeri alınır (platform yöneticisi, `aal2`). Sonra süper kullanıcıyla üç YENİ okul (F, G, H) açılır ve her birine TEK abonelik satırı eklenir (`active`, `now() + interval '30 days'`): F `standart` / `yearly`, G `standart` / NULL, H `g103_mrr` / `yearly`. Her eklemeden sonra fark ölçülür: 1325.00, 1590.00, 700.00. (Fikstürdeki C ve D ölçüm öncesi değere dahildir; grup 5–6'nın dokunduğu okullar bu ölçümde kullanılmaz: aynı işlemde açılan satırların `created_at` değeri eşittir.)
11. **Katalog (3):** `where code in ('trial','baslangic','standart','gelismis','pro','enterprise','starter')` ile süzülen yedi satırın `code:price_monthly:price_yearly:max_children:max_staff:is_active:sort_order:price_on_request` birleşimi `sort_order` sırasıyla beklenen dizgeye eşit (`trial:0.00::30:5:true:0:false`, `baslangic:890.00:8900.00:25::true:10:false`, `standart:1590.00:15900.00:50::true:20:false`, `gelismis:2490.00:24900.00:100::true:30:false`, `pro:3490.00:34900.00:150::true:40:false`, `enterprise:0.00::::true:50:true`, `starter:0.00::50:8:false:90:false`); `baslangic`, `standart`, `gelismis`, `pro` özellikleri üçü de açık; `starter` adı `'Başlangıç (eski)'` ve özellikleri üçü de kapalı.
12. **`admin_get_organization` (1):** `abonelik_gecmisi` ilk öğesinde `billing_period` anahtarı var.
13. **ACL (5):** beş `drop` + `create` işlevinde `anon` için `has_function_privilege` yanlış.
14. **`admin_create_organization` (3):** ücretli paket (`standart`, `period_end` + 1 yıl) + `'billing_period','yearly'` → yeni abonelik satırında `yearly`; `'billing_period','weekly'` → `gecersiz_girdi`; `trial` + `'billing_period','yearly'` → satırda NULL. Her çağrı için hiçbir okula aktif üye olmayan ayrı bir kayıtlı kurucu hesabı kullanılır (`118_g70…` F bölümü emsali).

`plan()` değeri dosyadaki iddia sayısına eşit olur (yukarıdaki dağılımla 61).

### A7 — Parite bekçisi

`apps/web/tests/platform-sabit-sql-paritesi.test.ts`: öz-test listesine `'admin_create_plan'` eklenir; yeni `it`:

```ts
  it('admin_create_plan özellik kataloğu FEATURE_KEYS ile birebir aynı küme (G103 K-G103-7)', () => {
    const { govde } = sonTanim('admin_create_plan');
    const listeler = notInListeleri(govde);
    expect(listeler.length, 'admin_create_plan gövdesinde tam 1 `not in` literal listesi bekleniyordu').toBe(1);
    expect(listeler[0].slice().sort()).toEqual([...FEATURE_KEYS].sort());
  });
```

Dosya başı yorumuna `admin_create_plan` eklenir.

### A8 — `CLAUDE.md`

"Yeni migration dosyasının zaman damgası…" maddesindeki `(bugün: \`20261001110000\`'den sonra)` → `(bugün: \`20261005110000\`'den sonra)`. Başka satır değişmez.

### Kabul ölçütleri — A

1. Opus kapısı: `npx -y supabase@2.116.0 db reset` çıkış 0 → `npx -y supabase@2.116.0 test db` tüm dosyalar yeşil (`supabase/tests/database` 141 + yeni 138 + `supabase/tests/veli_portali.sql` = 143 dosya; bugün `Files=142`); `138`'in `plan()` değeri dosyadaki iddia sayısına eşit.
2. Opus, `db reset` sonrası: `docker exec supabase_db_anaokulu psql -U postgres -d postgres -Atc "select string_agg(code || ':' || price_monthly || ':' || coalesce(price_yearly::text,'') || ':' || coalesce(max_children::text,'') || ':' || is_active, ' | ' order by sort_order, code) from public.plans"` → `trial:0.00::30:true | baslangic:890.00:8900.00:25:true | standart:1590.00:15900.00:50:true | gelismis:2490.00:24900.00:100:true | pro:3490.00:34900.00:150:true | enterprise:0.00:::true | starter:0.00::50:false`.
3. Opus: `docker exec supabase_db_anaokulu psql -U postgres -d postgres -Atc "select proname || '/' || pronargs from pg_proc where pronamespace = 'public'::regnamespace and proname in ('create_subscription_request','admin_change_plan','admin_extend_subscription','admin_update_plan','admin_search_subscription_requests') order by 1"` → tam beş satır: `admin_change_plan/5`, `admin_extend_subscription/4`, `admin_search_subscription_requests/1`, `admin_update_plan/1`, `create_subscription_request/5`.
4. `grep -c "interval '14 days'" supabase/migrations/20261005110000_g103_abonelik_rpc.sql` → 0 (yorumlar dahil; geri alma bloğu eski gövdeyi kopyalamaz); `grep -c "interval '30 days'" …` → 3 (`create_organization_with_setup`, `admin_create_organization` deneme dalı, `admin_dashboard_stats` içindeki mevcut `yeni_okul_30g` satırı); `grep -c "raise exception 'mfa_gerekli'" …` ≥ 8 (Opus sekiz `admin_*` gövdesinin her birinde bayrak → `mfa_gerekli` → girdi sırasını okuyarak doğrular); `grep -c "^revoke all on function" …` → 10; `grep -c "^drop function" …` → 5; `grep -c "/\*" supabase/migrations/20261005100000_g103_abonelik_sema.sql supabase/migrations/20261005110000_g103_abonelik_rpc.sql` → her iki dosyada 0.
5. `cd apps/web && npx vitest run tests/platform-sabit-sql-paritesi.test.ts tests/shared/abonelik.test.ts tests/legal-sql-paritesi.test.ts tests/features/legal-modal.test.tsx tests/features/auth-api-legal.test.ts tests/functions/hukuki-surum.test.ts tests/e2e-import-zinciri-bekcisi.test.ts tests/e2e-fikstur-deseni.test.ts tests/design-guard.test.ts tests/migration-not-in-guard.test.ts tests/shared/audit-actions.test.ts tests/ef-cors-guard.test.ts tests/sentry-ctx-guard.test.ts` → yeşil; yeni iddialar (`abonelik.test.ts`, parite testinin `admin_create_plan` maddesi) kırmızı-önce.
6. `cd apps/web && npx tsc --noEmit` → 0; `npx eslint ../../packages/shared/src/abonelik.ts tests/shared/abonelik.test.ts tests/platform-sabit-sql-paritesi.test.ts` → 0; `npx -y deno@2.9.6 check supabase/functions/platform-admin/index.ts` (depo kökünden) → 0.
7. `grep -rn "14 günlük\|14 gün ücretsiz\|on dört günlük" apps/web/src apps/web/e2e` → eşleşme yok; `grep -c "v0.3-2026-10" apps/web/src/features/legal/surumler.ts` → 1; `grep -c "20261005110000" CLAUDE.md` → 1.
8. Opus kapısı: `npm run build` (apps/web) → 0; edge runtime yeniden başlatılır (`docker restart supabase_edge_runtime_anaokulu`); TÜM e2e spec'leri (29) yeşil.
9. `git diff --name-only` ve `git --no-optional-locks status --porcelain --untracked-files=all` yalnız Kapsam A.

### Kapsam — A

`supabase/migrations/20261005100000_g103_abonelik_sema.sql`, `supabase/migrations/20261005110000_g103_abonelik_rpc.sql`, `supabase/tests/database/138_g103_abonelik_modeli.sql`, `supabase/tests/database/01_platform.sql`, `supabase/tests/database/07_onboarding.sql`, `supabase/tests/database/24_platform_admin.sql`, `supabase/tests/database/87_g35_platform_panel.sql`, `supabase/tests/database/88_g36_talep_merkezi.sql`, `supabase/tests/database/92_g43_guvenlik_cekirdegi.sql`, `supabase/tests/database/110_g60b_operator_araclari.sql`, `supabase/tests/database/118_g70_platform_sertlestirme_crud.sql`, `supabase/functions/platform-admin/index.ts`, `supabase/seed.sql`, `packages/shared/src/abonelik.ts`, `apps/web/tests/shared/abonelik.test.ts`, `apps/web/tests/platform-sabit-sql-paritesi.test.ts`, `apps/web/src/features/auth/messages.ts`, `apps/web/src/features/onboarding/messages.ts`, `apps/web/src/features/onboarding/components/success-step.tsx`, `apps/web/src/features/legal/metinler.ts`, `apps/web/src/features/legal/surumler.ts`, `apps/web/e2e/temel-akis.spec.ts`, `legal/README.md`, `CLAUDE.md`.

Önerilen bölme: Sonnet-A iki migration + Edge Function + `packages/shared/src/abonelik.ts` + `apps/web/tests/shared/abonelik.test.ts` + `apps/web/tests/platform-sabit-sql-paritesi.test.ts` + `CLAUDE.md` (iki vitest dosyası kendi yazdığı modüle ve migration metnine bağlıdır; kırmızı-önce ve yeşil kanıtını aynı Sonnet üretir); Sonnet-B tüm pgTAP dosyaları (138 + sekiz güncelleme) + A5'in sekiz dosyası. Arayüz: işlev imzaları, parametre adları, hata kodları ve katalog değerleri §A1–§A2'de yazılı; Sonnet-B testleri bu sözleşmeye yazar.

### Yasaklar — A

`apps/web/src/features/subscription/**`, `apps/web/src/features/platform-admin/**`, `apps/web/src/routes/**`; `supabase/functions/platform-admin/export-xlsx.ts`; `admin_bulk_change_plan`, `admin_bulk_extend_subscription`, `admin_list_subscription_requests`, `admin_resolve_subscription_request`, `admin_set_plan_active`, `admin_delete_plan` gövdeleri; `trial` satırının `max_children` / `max_staff` / `features` / `ai_daily_limit` değerleri; `starter` satırının `features` / `max_children` / `max_staff` / `price_monthly` / `ai_daily_limit` değerleri; `plans_select` ve `plans_admin_select` politikaları; `133`, `95`, `134`, `135`, `26`, `25` numaralı pgTAP dosyaları; `platform_aydinlatma` metni ve sürümü.

### Fable kapısı — A

Koşudan önce: plan belgesi `docs(g103): uygulama planı` commit'iyle işlenir (`git --no-optional-locks status --porcelain` boş döner); Docker Desktop + `npx -y supabase@2.116.0 start`. Kusur ölçümü (kırmızı kanıt) 2026-10-05'te YAPILDI: geri alınan işlemde `starter` yayından kaldırıldı; o pakete abone okulun kurucusu rolüyle `select count(*) from plans where code = 'starter'` 1 → 0, abonelik + paket birleşimi 1 → 0, abonelik satırı 1 kaldı. Koşudan sonra: `npx tsc --noEmit` 0, `npm run lint` 0, `npm run build` 0, `npm run check:bundle` bütçe içinde, tam `npx vitest run` yeşil; commit `feat(g103-a): …`.

## 4. Koşu B — Okul sayfası ve platform paneli

### B1 — Okul veri katmanı (`features/subscription/api.ts`)

```ts
import { isBillingPeriod, type BillingPeriod } from '@shared/abonelik';

export interface PlanRow {
  code: string;
  name: string;
  priceMonthly: number;
  priceYearly: number | null;
  maxChildren: number | null;
  maxStaff: number | null;
  features: Record<string, unknown>;
  aiDailyLimit: number | null;
  sortOrder: number;
  priceOnRequest: boolean;
}
```

- `PLAN_SELECT = 'code,name,price_monthly,price_yearly,max_children,max_staff,features,ai_daily_limit,sort_order,price_on_request'`; `fetchPlans()` sorgusu `.eq('is_active', true).order('sort_order', { ascending: true })`; `PLAN_TIER_ORDER`, `planTierIndex` ve üstlerindeki yorum bloğu (`:278-283`) SİLİNİR; `:291-297` yorumu düzeltilir (politika artık okulun kendi yayından kalkmış paketini de açtığı için süzgeç istemcidedir).
- Sorgu satırı tipi `price_yearly: string | null`; eşleme `priceYearly: row.price_yearly === null ? null : Number(row.price_yearly)` (`Number(null)` 0 üretir — YASAK); `features: (row.features ?? {}) as Record<string, unknown>`.
- `subscriptionKeys.donem: (orgId) => ['subscription', orgId, 'donem'] as const`; `fetchSubscriptionDonem(orgId): Promise<BillingPeriod | null>` — `subscriptions` tablosundan `billing_period`, `organization_id` eşit, `created_at` azalan, `limit 1`, `maybeSingle`; değer `isBillingPeriod` değilse `null`. `SUBSCRIPTION_SELECT` ve `fetchSubscription` DEĞİŞMEZ (uygulama geneli kapı sorgusu).
- `SubscriptionRequestRow.billingPeriod: BillingPeriod | null`; `SUBSCRIPTION_REQUEST_SELECT` sonuna `,billing_period`.
- `CreateSubscriptionRequestInput.billingPeriod?: BillingPeriod | null`; RPC çağrısına `p_billing_period: input.billingPeriod ?? null`.
- `isTrialEndingSoon` ve `isRenewalWarning` gün hesabını `import { kalanGun } from './paket-mantik';` ile alır (`const daysLeft = kalanGun(info.currentPeriodEnd, now);`; davranış aynı, mevcut eşik testleri yeşil kalır). `const MS_PER_DAY` (`:18`) SİLİNİR: iki kullanım yeri `kalanGun`'a döndükten sonra okunmaz ve `noUnusedLocals` açık olduğundan `tsc` hata verir. `paket-mantik.ts` `./api`'den yalnız `import type` aldığı için döngüsel değer içe aktarımı oluşmaz.

### B2 — Saf mantık (`features/subscription/paket-mantik.ts`, yeni)

`zod` ve `@shared/fees` içe AKTARILMAZ; `./api`'den yalnız `import type`.

```ts
import type { PlanRow } from './api';

export const DENEME_PAKET_KODU = 'trial';

/** Merdivende gösterilecek paketler: deneme hariç, sortOrder artan; eşitlikte ad (tr). */
export function listelenenPaketler(planlar: PlanRow[]): PlanRow[];

/** Ham PlanRow[] kabul eder; deneme paketini (code === DENEME_PAKET_KODU) KENDİ içinde dışlar.
 *  Önce fiyatlı paketlere (priceOnRequest === false) bakar: kayıtlı öğrenci sayısını karşılayan
 *  (maxChildren null = sınırsız) EN KÜÇÜK kapasiteli paket. Hiçbir fiyatlı paket karşılamıyorsa
 *  sortOrder'ı en küçük teklif usulü paket; o da yoksa null. ogrenciSayisi <= 0 ise null. */
export function onerilenPaket(planlar: PlanRow[], ogrenciSayisi: number): PlanRow | null;

/** Ham PlanRow[] kabul eder; deneme paketini KENDİ içinde dışlar. Mevcut sınırdan DAHA BÜYÜK
 *  kapasiteli (null = sonsuz) en küçük paket; mevcut sınır null (sınırsız) ise null. */
export function birUstPaket(planlar: PlanRow[], mevcutMaxChildren: number | null): PlanRow | null;

export type TalepTuru = 'upgrade' | 'downgrade' | 'extend';

/** hedef.code === mevcut.code → 'extend'; mevcut deneme ya da listede değil → 'upgrade';
 *  hedef kapasitesi mevcuttan küçük → 'downgrade'; büyük ya da eşit → 'upgrade' (null = sonsuz). */
export function talepTuruTuret(
  mevcut: { code: string; maxChildren: number | null; listede: boolean },
  hedef: PlanRow,
): TalepTuru;

export type YillikAvantaj = { tur: 'ay'; deger: number } | { tur: 'yuzde'; deger: number } | null;

/** priceYearly null ya da priceMonthly <= 0 → null. fark = 12 - priceYearly / priceMonthly.
 *  fark <= 0 ya da fark >= 12 → null. Tam sayı denetimi toleranslı:
 *  Math.abs(fark - Math.round(fark)) < 0.005 VE Math.round(fark) 1..11 aralığındaysa
 *  { tur: 'ay', deger: Math.round(fark) }; değilse yuzde = Math.round(fark / 12 * 100);
 *  yuzde < 1 → null, aksi { tur: 'yuzde', deger: yuzde }. */
export function yillikAvantaj(plan: Pick<PlanRow, 'priceMonthly' | 'priceYearly'>): YillikAvantaj;

/** Math.round(priceYearly / 12). */
export function yillikAylikKarsiligi(priceYearly: number): number;

/** Math.ceil((bitiş − şimdi) / gün); süresi dolmuşsa <= 0. */
export function kalanGun(bitisIso: string, simdi?: Date): number;

export type Ton = 'default' | 'warning' | 'danger';

/** kalan <= 3 → 'danger'; kalan <= 14 → 'warning'; aksi 'default'. */
export function sureTonu(kalan: number): Ton;

/** sinir null → 'default'; kullanilan / sinir >= 1 → 'danger'; >= 0.8 → 'warning'; aksi 'default'. */
export function kullanimTonu(kullanilan: number, sinir: number | null): Ton;
```

`sureTonu` eşikleri ≤ 14 ve ≤ 3'tür (üst şeritteki `isTrialEndingSoon` eşiğiyle aynı; tasarımdaki "altında" ifadesi bu anlamdadır).

Test tablosu (`apps/web/tests/features/subscription/paket-mantik.test.ts`; işlevler HAM altı paketlik listeyle çağrılır: Başlangıç 25, Standart 50, Gelişmiş 100, Pro 150, Kurumsal sınırsız + teklif usulü, Deneme 30):

| İşlev | Girdi | Beklenen |
|---|---|---|
| `listelenenPaketler` | altı paket, karışık sıra | beş paket, deneme yok, `sortOrder` artan |
| `onerilenPaket` | 0 | `null` |
| `onerilenPaket` | 1 · 25 · 26 · 38 · 150 · 151 | Başlangıç · Başlangıç · Standart · Standart · Pro · Kurumsal |
| `onerilenPaket` | teklif usulü paketi olmayan liste, 500 | `null` |
| `birUstPaket` | 25 · 50 · 150 · `null` | Standart · Gelişmiş · Kurumsal · `null` |
| `talepTuruTuret` | deneme (30, listede değil) → Başlangıç | `upgrade` |
| `talepTuruTuret` | Standart → Başlangıç · Standart → Standart · Standart → Pro · Pro → Kurumsal | `downgrade` · `extend` · `upgrade` · `upgrade` |
| `talepTuruTuret` | `starter` (50, listede değil) → Başlangıç | `upgrade` |
| `yillikAvantaj` | (890, 8900) · (1000, 10200) · (0, null) · (0, 100) · (1000, 12000) · (1000, 13000) | `{ay, 2}` · `{yuzde, 15}` · `null` · `null` · `null` · `null` |
| `yillikAvantaj` | (1000, 0) · (1000, 11990) · (333.33, 3333.3) | `null` · `null` · `{ay, 2}` |
| `yillikAylikKarsiligi` | 8900 · 15900 | 742 · 1325 |
| `kalanGun` | şimdi + 10 gün · şimdi − 1 gün | 10 · `<= 0` |
| `sureTonu` | 15 · 14 · 4 · 3 · 0 | `default` · `warning` · `warning` · `danger` · `danger` |
| `kullanimTonu` | (39, 50) · (40, 50) · (50, 50) · (5, null) | `default` · `warning` · `danger` · `default` |

### B3 — Okul metinleri (`features/subscription/messages.ts`)

- `SUBSCRIPTION_METIN.serit.denemeBitiyor`: `` (tarih) => `Deneme süreniz ${tarih} tarihinde bitiyor.` `` (K-G103-7). Dosyada başka `SUBSCRIPTION_METIN` anahtarı EKLENMEZ (giriş paketi).
- `formatPaketFiyati(tutar: number): string` — `Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY', minimumFractionDigits: Number.isInteger(tutar) ? 0 : 2, maximumFractionDigits: 2 })`; `1590` → `₺1.590`, `1999.99` → `₺1.999,99` (test, ₺ ile rakam arasında bazı ICU sürümlerinin koyduğu bölünmez boşluğu yok sayarak karşılaştırır — `tests/shared/fees.test.ts` emsali). `@shared/fees` içe aktarılmaz.
- `formatPlanLimiti` (`:213-215`) SİLİNİR (tek tüketicileri silinen `plan-comparison.tsx` ve `plan-comparison-kart.test.tsx`). `karsilastirma` grubunun tamamı kalkar; yalnız `yukleniyor` / `hata` / `bosBaslik` / `bosAciklama` `merdiven` grubuna taşınır. `kullanim` grubu ve `formatKullanim` KALIR.
- Bu dosyaya `@shared/abonelik` DEĞER içe aktarımı EKLENMEZ (dosya giriş paketindeki `SUBSCRIPTION_METIN`'i de taşır); dönem etiketine ihtiyaç duyan bileşen `BILLING_PERIOD_ETIKETLERI`'ni `@shared/abonelik`'ten kendisi içe aktarır.
- `SUBSCRIPTION_EKRAN_METIN` altında yeni gruplar (anahtar adları bağlayıcı; metinler aşağıdaki gibi):
  - `ozet`: `baslik` "Aboneliğiniz" · `denemeEtiketi` "Ücretsiz deneme" · `bitis(tarih)` "Bitiş {tarih}" · `kalan(gun)` "{gun} gün kaldı" · `bugunBitiyor` "Bugün bitiyor" · `suresiDoldu` "Süresi doldu" · öğrenci / personel / sınırsız metinleri için mevcut `kullanim.cocuk` / `kullanim.personel` / `kullanim.sinirsiz` yeniden kullanılır (ikiz AÇILMAZ) · `sinirYaklasti(paket)` "Öğrenci sınırınıza yaklaştınız. Daha büyük paket: {paket}." · `sinirDoldu(paket)` "Öğrenci sınırınız doldu; yeni öğrenci ekleyemezsiniz. Daha büyük paket: {paket}." · `satistaDegil` "Paketiniz artık satışta değil, yeni bir paket seçin." · `suresiDolduBilgi` "Aboneliğinizin süresi doldu. Paketinizi seçip talep oluşturun; verileriniz hemen silinmez." · `bekleyenTalep` (mevcut `talep.bekleyenVar` yeniden kullanılır, ikiz AÇILMAZ) · `eylem.uzat` "Süreyi uzat" · `eylem.degistir` "Paketi değiştir" · `eylem.paketSec` "Paket seç" · `eylem.denemeUzat` "Deneme süresini uzatma talebi". İptal düğmesinin metni mevcut `talep.turEtiketi.cancel` ("İptal talebi") anahtarıdır; `eylem.iptal` AÇILMAZ.
  - `merdiven`: `baslik` "Paketler" · `aciklama` "Öğrenci sayınıza göre tek fiyat. Tüm özellikler her pakette." · `kapasite(n)` "{n} öğrenciye kadar" · `kapasiteSinirsiz` "Sınırsız öğrenci" · aylık / yıllık sütun etiketi `BILLING_PERIOD_ETIKETLERI`'nden (bileşen içe aktarır; burada anahtar AÇILMAZ) · `ayBizden(n)` "{n} ay bizden" · `yuzdeIndirim(y)` "%{y} indirim" · `aylikKarsilik(fiyat)` "Aylık karşılığı {fiyat}" · `uygun(n)` "Şu an kayıtlı {n} öğrencinize uygun" · `denemeNotu(sinir)` "Deneme paketi en çok {sinir} öğrenci alır; okulunuz daha büyükse paketi gerçek öğrenci sayınıza göre seçin." · `mevcut` "Mevcut paketiniz" · `sec` "Seç" · `secEtiketi(paket)` "{paket} paketini seç" · `sinirAsilir(n)` "Kayıtlı {n} öğrenciniz bu paketin sınırını aşıyor." · `ozelTeklif` "Size özel teklif" · `teklifIste` "Teklif isteyin" · `guven`: `['Fiyatlara KDV dahildir', 'Kurulum ücreti yok', 'Yıllık ödemede kullanılmayan aylar iade edilir']` · `yukleniyor` / `hata` / `bosBaslik` / `bosAciklama` (mevcut `karsilastirma` grubundaki dört metin bu gruba TAŞINIR; `karsilastirma` grubu silinir).
  - `icerik`: `baslik` "Her pakette neler var?" · `tumPaketlerde` "Tüm paketlerde" · `yalnizSuPaketlerde(adlar)` "Yalnız şu paketlerde: {adlar}" · `aiSiniri(paket, adet)` "{paket}: günde {adet} istek" · `gruplar` (dört başlık, düz liste): "Günlük işleyiş" [Yoklama ve devamsızlık uyarıları; Günlük akış ve günlük rapor; Duyurular; Öğretmen–veli mesajlaşması; Fotoğraf ve video galerisi; Eğitim takvimi] · "Kayıt ve öğrenci" [Öğrenci ve veli kayıtları; Evrak takibi ve kayıt formları; Sağlık ve ilaç kayıtları; Excel ile toplu içe aktarma; Şube dağıtımı ve yıl devri] · "Mali işler" [Gelir–gider defteri; Ödeme hatırlatmaları] · "Yönetim ve güvenlik" [Veli portalı; Personel, vardiya ve izin; Servis ve şoför takibi; Raporlar ve analiz; Veri dışa aktarma; KVKK araçları; İki aşamalı doğrulama] · `bayrakli`: `fees` "Aidat planları, fatura ve tahsilat" · `lottery` "Kura ile kayıt ve ön kayıt formu" · `ai` "Yapay zekâ yardımcısı".
  - `odeme`: `baslik` "Ödeme nasıl yapılır?" · `adimlar` (spec §8, üç cümle birebir).
  - `sss`: `baslik` "Sık sorulan sorular" · `sorular` (beş çift; yanıtlar spec §8 birebir): "Öğrenci sayım paket sınırını aşarsa ne olur?" · "Dönem bitmeden paket değiştirebilir miyim?" · "Aboneliğim biterse verilerime ne olur?" · "Fatura alabilir miyim?" · "Aboneliğimi iptal edebilir miyim?".
  - `talep` grubuna ekler: `donem` "Dönem" · `yillikYok` "Bu paketin yıllık fiyatı yok." · `ozet(parcalar)` (ör. "Standart · Yıllık · ₺15.900, KDV dahil") · `kdvDahil` "KDV dahil" · `eskiPaket` "Eski paket" · `baslikTur`: `degisiklik` "Paket değişikliği talebi", `uzatma` "Süre uzatma talebi", `teklif` "Teklif talebi" (deneme uzatma diyaloğunun başlığı `ozet.eylem.denemeUzat`, iptal diyaloğunun başlığı `talep.turEtiketi.cancel` — ikiz AÇILMAZ). `talep.aksiyon` ve `talep.dialogBaslik` SİLİNİR (tüketicisi kalmaz).
  - `kartAciklama`: "Paketinizi ve kalan sürenizi görün; aşağıdan paket seçip talep gönderin. Yanıt bu sayfada görünür."

### B4 — Okul bileşenleri ve sayfa

Tümü `features/subscription/components/`; her biri kendi `messages` anahtarlarını kullanır, `fetch` çağırmaz (veri `plan.tsx`'ten prop ile gelir; tek istisna yok).

- **`abonelik-ozeti.tsx`** — kök `data-testid="abonelik-ozeti"`. Prop'lar: `info: SubscriptionInfo`, `donem: BillingPeriod | null`, `usage: SubscriptionUsage`, `listelenen: PlanRow[]`, `planlarHazir: boolean` (paket sorgusu başarıyla bittiyse doğru; değilse "satışta değil" bilgisi ve bir üst paket önerisi GÖSTERİLMEZ), `bekleyenTalepVar: boolean`, `onUzat()`, `onPaketSec()`, `onIptal()`, `onDenemeUzat()`. Davranış spec §4.6 madde 1 ve durum tablosu: paket adı (`CardTitle`), durum `Badge`'i (mevcut `DURUM_TONE` eşlemesi `plan.tsx`'ten bu dosyaya taşınır), dönem etiketi (deneme → `denemeEtiketi`; `donem` NULL → gösterilmez), bitiş + süre satırı — `isExpired(info)` doğruysa `suresiDoldu` (ton `danger`); değilse bitişin İstanbul takvim günü bugüne eşitse `bugunBitiyor`, aksi hâlde `kalan(kalanGun(info.currentPeriodEnd))`; ton `sureTonu(kalan)`. "Bugün bitiyor" `kalan === 0` ile SEÇİLMEZ (`Math.ceil` son 24 saatte dolmuş abonelikte de 0 verir), öğrenci satırı `data-testid="kullanim-ogrenci"` + `IlerlemeCubugu` (`deger` kullanılan, `enBuyuk` sınır, `etiket` mevcut `kullanim.cocukBaslik`, ton `kullanimTonu`; sınır NULL ise çubuk render edilmez), personel satırı (sınır NULL ise `sinirsiz`). %80 ve üzeri → `UyariKutusu` (`warning` / `danger`) `birUstPaket` adıyla; denemede bu kutu YOK. Paket `listelenen` içinde değil ve deneme değilse `satistaDegil` bilgi kutusu ve yalnız "Paket seç". Bekleyen talepte düğmeler `disabled` + `UyariKutusu` `info`. Düğmeler: birincil `Button` (varsayılan varyant), diğerleri `variant="secondary"`.
- **`fiyat-merdiveni.tsx`** — kök `section` `id="paketler"`, `data-testid="fiyat-merdiveni"`, başlık `h2` (`tabIndex={-1}`, "Paket seç" / "Paketi değiştir" buraya odaklar ve kaydırır; `scrollIntoView` varsayılan davranışla). Satırlar `ul role="list"`; her satır `li` `data-testid={`paket-satiri-${code}`}`, öneri satırında `data-uygun="true"`, mevcut pakette `data-mevcut="true"`. Prop'lar: `planlar` sorgu durumu (`isPending`, `isError`, `data`, `refetch`), `mevcutPlanCode: string`, `mevcutMaxChildren: number | null`, `denemede: boolean`, `ogrenciSayisi: number`, `bekleyenTalepVar: boolean`, `onSec(plan)`, `onUzat()`, `onTeklif(plan)`. Satır içeriği spec §4.6 madde 2: ad, kapasite, aylık ve yıllık fiyat (`formatPaketFiyati`, `tabular-nums`), satır bazlı avantaj etiketi (accent pill: `bg-natural-accent-bg text-natural-accent`), `aylikKarsilik`, öneri notu, deneme notu (yalnız `denemede` ve öneri satırında), "Mevcut paketiniz" (`Badge tone="info"`), düğme. Öneri satırı `border-l-4 border-natural-accent bg-natural-accent-bg`; diğer satırlar `border-l-4 border-transparent`. Kapasitesi `ogrenciSayisi`'nın altında kalan satırın düğmesi `disabled`, altında `sinirAsilir`. Mevcut paket teklif usulüyse (Kurumsal) o satırın düğmesi "Süreyi uzat" olur; "Teklif isteyin" yalnız mevcut OLMAYAN teklif usulü satırlarda görünür. Güven satırı liste olarak (`ul`, üç öğe). Dört durum: iskelet · hata + "Tekrar dene" · boş (`EmptyState`) · içerik.
- **`paket-icerigi.tsx`** — `KatlanirBolum id="paket-icerigi"` (kapalı başlar); prop `listelenen: PlanRow[]`. Bayraklı modüller: `plan.features[anahtar] === true` olan paket adları; hepsi açıksa `tumPaketlerde`.
- **`odeme-adimlari.tsx`** — `Card`, `data-testid="odeme-adimlari"`, `ol` ile üç adım.
- **`sik-sorulanlar.tsx`** — `KatlanirBolum id="sik-sorulanlar"` (kapalı başlar), içinde `dl` ile beş soru / yanıt; kök `data-testid="sik-sorulanlar"`.
- **`talep-karti.tsx`** — satırda dönem etiketi (`BILLING_PERIOD_ETIKETLERI`; NULL ise yazılmaz). Yeni prop `planlarHazir: boolean`: `talep.eskiPaket` YALNIZ paket sorgusu başarıyla bittiyse ve hedef kod listede yoksa yazılır; sorgu sürerken ya da hata verdiyse hedef paket satırı hiç yazılmaz. Dosya başı yorumu (`:7-13`) ve `:34-36` yorumu `plan-comparison.tsx` / `PlanComparison` anmasından arındırılır (Kabul B #3 yorumları da sayar).
- **`talep-olustur-dialog.tsx`** — yeni prop'lar: `baslangic: { tur: SubscriptionRequestType; hedef: PlanRow | null; donem: BillingPeriod | null; donemSecilebilir: boolean; baslik: string } | null` (NULL = kapalı). Çağıran `key` ile her açılışta yeniden kurar. Tür ve hedef artık seçilmez; özet satırı `data-testid="talep-ozeti"` gösterir. Dönem `RadioGroup` (`aria-label` `talep.donem`), `donemSecilebilir` değilse hiç render edilmez; yıllık fiyatı olmayan pakette yıllık seçenek `disabled` + `yillikYok`. `extend` girişinde `baslangic.hedef` mevcut paketin `listelenen` içindeki `PlanRow`'udur (özet satırı ve yıllık fiyat denetimi için); `targetPlanCode` YALNIZ `tur` `upgrade` / `downgrade` iken `hedef.code` olarak gönderilir, `extend` ve `cancel`'da gönderilmez. Gönderim: `createSubscriptionRequest({ organizationId, type, targetPlanCode, note, billingPeriod })`; başarıda mevcut toast + `subscriptionKeys.requests` invalidasyonu.
- **`plan-comparison.tsx`** SİLİNİR (kullanıcı onayı spec §4.6'da).
- **`routes/settings/abonelik/plan.tsx`** — sorgular: mevcut dördü + `fetchSubscriptionDonem` (ana yükleme / hata kapısına DAHİL DEĞİL; hata olursa dönem etiketi yazılmaz). Kök sarmalayıcıda `id="ayar-abonelik"` çift tırnaklı literal KALIR (`<div id="ayar-abonelik" className="scroll-mt-24">` içinde `AbonelikOzeti`); aynı dizge dosyanın yorumlarında YAZILMAZ (Kabul B #3 sayımı 1 bekler). Sıra: durum kartı → merdiven → paket içeriği → ödeme adımları → talepler → deneme hatırlatmaları (yalnız denemede) → SSS. Beş giriş için `baslangic` nesnesi `paket-mantik` ile kurulur (spec §4.7 tablosu): merdivende "Seç" → `talepTuruTuret` + `donem: 'yearly'` (yıllık fiyat yoksa `'monthly'`); "Süreyi uzat" → `extend`, `donem: mevcut dönem ?? 'yearly'` (mevcut paketin yıllık fiyatı yoksa `'monthly'`; mevcut paket teklif usulüyse dönemsiz, `donemSecilebilir: false`); "Deneme süresini uzatma talebi" → `extend`, dönemsiz; "Teklif isteyin" → `upgrade` + hedef, dönemsiz; "İptal talebi" → `cancel`.

### B5 — Ayar araması, sayfa açıklaması, yardım konusu

- `apps/web/src/features/settings/ayar-dizini.ts` abonelik kaydı (`cipa: 'ayar-abonelik'`): `aciklama` yeni `kartAciklama` ile birebir; kayıt sayısı 43 kalır.
- `apps/web/src/features/settings/messages.ts`: `abonelik.sayfalar.plan.aciklama` → "Paketiniz, kalan süreniz ve paket seçimi."
- `supabase/functions/help-center/icerik/konular-yonetici.ts` `yonetici-abonelik-plan`:

```ts
    baslik: 'Abonelik planını görüntüleme',   // DEĞİŞMEZ
    ozet: 'Paketinizi, kalan sürenizi ve öğrenci kullanımınızı görür; paket seçip abonelik talebi gönderirsiniz.',
    adimlar: [
      'Menüde Okul Yönetimi başlığı altından Ayarlar ekranını açın.',
      'Abonelik ve Destek grubunda Abonelik sayfasını seçin.',
      'Paketler bölümünde okulunuza uyan paketin satırındaki Seç düğmesine tıklayın.',
      'Dönemi seçip Talebi Gönder düğmesine tıklayın; ödeme bilgileri e-posta adresinize gönderilir.',
      'Mevcut paketinizin süresini uzatmak için Süreyi uzat düğmesini kullanın.',
    ],
    ekran: { etiket: 'Abonelik', yol: '/settings/abonelik/plan' },
    etiketler: ['Abonelik', 'Seç', 'Talebi Gönder', 'Süreyi uzat'],
    anahtarlar: ['abonelik', 'paket', 'plan', 'yükselt', 'fiyat', 'yıllık', 'aylık'],
```

### B6 — Okul tarafı testleri

- `paket-mantik.test.ts` (yeni): B2 tablosu satır satır.
- `fiyat-merdiveni.test.tsx` (yeni): beş satır ve sıra; deneme satırı yok; 38 öğrencide Standart `data-uygun`; 0 öğrencide hiçbir satırda `data-uygun` yok; 151 öğrencide Kurumsal `data-uygun`; mevcut pakette düğme "Süreyi uzat"; kapasitesi küçük satırda düğme `disabled` ve `sinirAsilir` metni; yıllık fiyatı olmayan pakette avantaj etiketi yok; teklif usulü satırda fiyat yok, "Teklif isteyin" var; bekleyen talepte tüm düğmeler `disabled`; dört durum; kart başlığı sınıfı.
- `talep-olustur-dialog.test.tsx` (yeni): beş giriş için gönderilen yük (`type`, `targetPlanCode`, `billingPeriod`); dönem radyosu varsayılanı; yıllık fiyatsız pakette yıllık `disabled`; `extend` ve `cancel`'da `targetPlanCode` yok; özet satırı metni.
- `subscription-api.test.ts`: `PLAN_SELECT`, `is_active` süzgeci ve `sort_order` sıralaması; `PLAN_TIER_ORDER` iddiaları yeni sıralama iddiasına dönüşür; `createSubscriptionRequest` yükünde `p_billing_period`; `fetchSubscriptionDonem` (değer, NULL, geçersiz değer → NULL, hata); `SUBSCRIPTION_REQUEST_SELECT`.
- `settings-subscription.test.tsx`: dört durum; deneme (iki düğme, iptal yok, öneri kutusu yok); ücretli + yayında (üç düğme); süresi dolmuş (tehlike kutusu); satışta olmayan paket (bilgi + yalnız "Paket seç"); paket sorgusu hata verince "satışta değil" bilgisi YOK; bekleyen talep (düğmeler kapalı); %80 uyarısı ve bir üst paket adı; bitişi 5 saat önce dolmuş abonelik → "Süresi doldu"; bitişi bugün İstanbul gün sonu olan abonelik → "Bugün bitiyor"; mevcut paket Kurumsal (teklif usulü) → satır düğmesi "Süreyi uzat", diyalogda dönem seçimi yok; `id="ayar-abonelik"`; dönem sorgusu hata verse de sayfa açılır.
- `apps/web/tests/ui/layout.test.tsx`: beş `/Deneme süren/` deseni (`:377`, `:387`, `:410`, `:433`, `:447`) `/Deneme süreniz/` olur (yalnız desen; gerekçe K-G103-7 — eski desen yeni metne de uyduğu için kırılmaz ama eski hitabı sabitler).
- `plan-comparison.test.tsx`, `plan-comparison-kart.test.tsx` SİLİNİR; içlerindeki dört durum ve kart görünümü iddiaları `fiyat-merdiveni.test.tsx`'e taşınmıştır (raporda eşleme tablosu).

### B7 — Platform veri katmanı

- `api/plans.ts`: `AdminPlanRow` + `priceYearly: number | null`, `sortOrder: number`, `priceOnRequest: boolean`; `fetchAdminPlans` seçimi üç kolonu da alır ve `.order('sort_order', { ascending: true })`; eşleme `priceYearly: row.price_yearly === null ? null : Number(row.price_yearly)` (`Number(null)` 0 üretir — YASAK). `:51-54` yorumu dosya yolu anmadan yeniden yazılır ("okul tarafındaki paket listesi"). `UpdatePlanInput`: `{ code; name?: string; priceMonthly; priceYearly: number | null; maxChildren; maxStaff; features; aiDailyLimit: number | null; sortOrder: number; priceOnRequest: boolean }`; `updatePlan` Edge Function gövdesi §A3. `CreatePlanInput` + `priceYearly`, `sortOrder`, `priceOnRequest`; `createAdminPlan` `p` nesnesine `price_yearly`, `sort_order`, `price_on_request`.
- `api/organizations.ts`: `ExtendSubscriptionInput.billingPeriod?: BillingPeriod | null`, `ChangePlanInput.billingPeriod?: BillingPeriod | null` (gövdeye `billingPeriod: input.billingPeriod ?? null`); `SubscriptionHistoryRow.billingPeriod: BillingPeriod | null`; `CreateOrganizationInput.billingPeriod?: BillingPeriod | null` (`p` nesnesine `billing_period`).
- `api/requests.ts`: `AdminSubscriptionRequestRow` + `billingPeriod?: BillingPeriod | null`, `mevcutBitis?: string | null` (isteğe bağlı: eski `list_requests` yolu bu alanları üretmez). `api/requests-arama.ts`: sorgu satırı tipi ve eşleme iki alanı taşır.
- `donem-tarih.ts` (yeni, saf):

```ts
import { addMonths } from 'date-fns';
import type { BillingPeriod } from '@shared/abonelik';

const ISTANBUL_KAYMA_MS = 3 * 60 * 60 * 1000;

/** ISO anını İstanbul takvim gününün yerel gece yarısı Date'ine çevirir (DatePicker değeriyle aynı biçim). */
export function istanbulGunu(iso: string): Date {
  const kaymis = new Date(new Date(iso).getTime() + ISTANBUL_KAYMA_MS);
  return new Date(kaymis.getUTCFullYear(), kaymis.getUTCMonth(), kaymis.getUTCDate());
}

/** Uzatmanın tabanı: bugünün ve mevcut bitişin İstanbul günlerinden büyük olanı. */
export function uzatmaTabani(mevcutBitisIso: string | null | undefined, simdi: Date = new Date()): Date {
  const bugun = istanbulGunu(simdi.toISOString());
  if (!mevcutBitisIso) return bugun;
  const bitis = istanbulGunu(mevcutBitisIso);
  return bitis.getTime() > bugun.getTime() ? bitis : bugun;
}

/** Tabana takvim ayı / yılı ekler; ay sonu kıstırılır (date-fns addMonths). */
export function donemBitisiOner(taban: Date, donem: BillingPeriod): Date {
  return addMonths(taban, donem === 'yearly' ? 12 : 1);
}

/** Math.ceil((bitiş − şimdi) / gün); süresi dolmuşsa <= 0. Platform tarafı okul tarafındaki
 *  paket-mantik.kalanGun'u İÇE AKTARMAZ (iki taraf bağımsız). */
export function kalanGunSayisi(bitisIso: string, simdi: Date = new Date()): number {
  return Math.ceil((new Date(bitisIso).getTime() - simdi.getTime()) / 86_400_000);
}
```

### B8 — Platform diyalogları ve sayfaları

- `manage-org-dialogs.tsx`: `DialogHedefOrg` + `currentPeriodEnd?: string | null`. `ExtendSubscriptionDialog` ve `ChangePlanDialog`'a `initialBillingPeriod?: BillingPeriod | null` prop'u ve "Dönem" `Select`'i (`id` `uzat-donem` / `plan-degistir-donem`; seçenekler Aylık, Yıllık ve sentinel değerli "Belirtilmedi" — Radix `Select` boş dize kabul etmez, sentinel `'yok'`). Dönem ve tarih, dosyadaki `etkinPlanCode` deseniyle TÜRETİLİR (`useEffect` + `setState` KULLANILMAZ; hedef değişince bayat kalır): `etkinDonem = donem ?? initialBillingPeriod ?? 'yok'`; `etkinTarih = periodEnd ?? (etkinDonem !== 'yok' ? donemBitisiOner(taban, etkinDonem) : undefined)`; taban uzatmada `uzatmaTabani(target.currentPeriodEnd)`, paket değiştirmede `uzatmaTabani(null)`. Kullanıcı tarihi elle seçince `periodEnd` önceliklidir; dönem `Select`'i değişince `setPeriodEnd(undefined)` ile türetilmiş değere dönülür; "Belirtilmedi" seçilirse elle seçilmiş tarih korunur; `sifirla` üç durumu da temizler; kaydet düğmesi `etkinTarih` yokken kapalıdır. `ChangePlanDialog` paketleri `fetchAdminPlans` (`platformAdminKeys.plans()`) ile okur, yalnız `isActive` olanları listeler; `import { fetchPlans } from '../../subscription/api'` KALKAR; hedefin `currentPeriodEnd` değeri varsa `donem.mevcutBitis(tarih, kalanGunSayisi(…))` satırı gösterilir, süresi dolmuşsa aynı satır `donem.mevcutBitisDoldu(tarih)` olur. Gönderimde `billingPeriod` (sentinel → `null`) ve `istanbulGunSonuIso(etkinTarih)`.
- `plan-duzenle-dialog.tsx`: form alanları + `name` (düzenleme kipinde de görünür, zorunlu), `priceYearly` (boş = yıllık yok; doluysa >= 0, iki ondalık), `sortOrder` (0–10000 tam sayı; yeni pakette varsayılan: mevcut en büyük sıra + 10 — çağıran prop ile verir), `priceOnRequest` (`Switch`). Düzenlemede `updatePlan`'a tam küme gider; `name` değişmediyse de gönderilir. `:198-208` yorumu dosya yolu anmadan yeniden yazılır: `['plans']` invalidasyonu okul tarafındaki paket listesinin önbelleği içindir (platform diyalogları artık bu anahtarı kullanmaz).
- `okul-ac-dialog.tsx`: ücretli pakette isteğe bağlı "Dönem" `Select`'i (aynı sentinel); deneme seçiliyken render edilmez.
- `routes/admin/plans.tsx`: `planSirala` yayında olan önce, sonra `sortOrder`, sonra ad; kartta yıllık fiyat satırı (`priceYearly` NULL ise "Yıllık yok"), sıra, `priceOnRequest` ise fiyat yerine "Teklif usulü"; `PlanDuzenleDialog`'a `onerilenSira` prop'u.
- `routes/admin/requests.tsx`: dönem etiketi hem tablo satırında hem `AdminKart` alan listesinde (NULL → "Dönem belirtilmedi"). Diyaloglar sayfa düzeyindedir: `planTarget` / `extendTarget` nesnelerine (`:328-333`) `currentPeriodEnd: planRequest.mevcutBitis ?? null` / `extendRequest.mevcutBitis ?? null`; `<ChangePlanDialog … initialBillingPeriod={planRequest?.billingPeriod ?? null} />` ve `<ExtendSubscriptionDialog … initialBillingPeriod={extendRequest?.billingPeriod ?? null} />`.
- `routes/admin/index.tsx`: uzatma hedefine `currentPeriodEnd`; MRR kartına dipnot; talep mini kartında dönem (varsa).
- `routes/admin/organizations/index.tsx`, `organizations/detail.tsx`: diyalog hedeflerine `currentPeriodEnd`; detayın Abonelik sekmesi geçmiş satırlarında dönem etiketi.
- `features/platform-admin/messages.ts` yeni anahtarlar: `planlar.kart.yillikFiyat(fiyat)` "{fiyat} / yıl" · `planlar.kart.yillikYok` "Yıllık yok" · `planlar.kart.teklifUsulu` "Teklif usulü" · `planlar.kart.sira(n)` "Sıra {n}" · `planlar.duzenleDialog.alanlar.fiyat.etiket` "Aylık Fiyat (₺, KDV dahil)" · `…alanlar.yillikFiyat` etiket "Yıllık Fiyat (₺, KDV dahil)", açıklama "Boş bırakılırsa bu pakette yıllık seçenek olmaz." · `…alanlar.sira` etiket "Sıra", açıklama "Okul sayfasındaki paket sırası; küçük olan üstte." · `…alanlar.teklifUsulu` etiket "Teklif usulü", açıklama "Açıkken okul sayfasında fiyat gösterilmez." · doğrulama hataları `yillikFiyatGecersiz`, `siraGecersiz` · `donem.etiket` "Dönem" · `donem.belirtilmedi` "Belirtilmedi" · `donem.belirtilmediSatir` "Dönem belirtilmedi" · `donem.mevcutBitis(tarih, gun)` "Mevcut bitiş: {tarih} · {gun} gün kaldı" · `donem.mevcutBitisDoldu(tarih)` "Mevcut bitiş: {tarih} · süresi doldu" · `dashboard.stat.mrrDipnot` (mevcut `dashboard.stat.mrr`'nin yanına; yeni üst düzey grup AÇILMAZ) "Yıllık aboneliklerde yıllık fiyatın on ikide biri sayılır; teklif usulü paketler 0 sayılır."

### B9 — Platform tarafı testleri

- `platform-admin-donem-tarih.test.ts` (yeni): 31 Ocak 2027 + aylık → 28 Şubat 2027; 29 Şubat 2028 + yıllık → 28 Şubat 2029; 15 Mart + yıllık → ertesi yıl 15 Mart; `uzatmaTabani` geçmiş bitişte bugünü, gelecekteki bitişte bitişi döner; `istanbulGunu('2026-12-31T21:30:00Z')` → 1 Ocak 2027 (İstanbul günü); `kalanGunSayisi` şimdi + 10 gün → 10, şimdi − 1 gün → `<= 0`. İddialar `getFullYear` / `getMonth` / `getDate` üzerinden yazılır (test ortamının saat dilimine bağlı kalmaz).
- `platform-admin-plans-api.test.ts`: seçim dizgesi ve `sort_order` sıralaması; `updatePlan` gövdesi (tam küme); `createAdminPlan` `p` nesnesi.
- `plan-duzenle-dialog.test.tsx`: yeni dört alan; yıllık boş → `null`; teklif usulü anahtarı; düzenlemede ad gönderilir; yeni pakette önerilen sıra.
- `admin-plans.test.tsx`: kart sırası (`sortOrder`), yıllık fiyat / "Yıllık yok" / "Teklif usulü"; `updatePlan` çağrı nesnesi.
- `admin-requests.test.tsx`: satırda dönem; "Uygula"da diyalog dönem ön seçili ve tarih dolu; "Uzat"ta taban mevcut bitiş.
- `admin-organizations.test.tsx`, `admin-org-detail.test.tsx`, `admin-dashboard.test.tsx`, `okul-ac-dialog.test.tsx`, `platform-admin-api.test.ts`: `billingPeriod` taşıyan çağrı nesneleri; paket değiştir listesinde yayından kalkmış paket YOK; geçmişte dönem; MRR dipnotu.

### Kabul ölçütleri — B

1. `cd apps/web && npx vitest run tests/features/subscription tests/features/subscription-api.test.ts tests/routes/settings-subscription.test.tsx tests/routes/subscription-expired.test.tsx tests/routes/guards.test.tsx tests/routes/dashboard.test.tsx tests/features/platform-admin-donem-tarih.test.ts tests/features/platform-admin-plans-api.test.ts tests/features/plan-duzenle-dialog.test.tsx tests/features/okul-ac-dialog.test.tsx tests/features/platform-admin-api.test.ts tests/routes/admin-plans.test.tsx tests/routes/admin-requests.test.tsx tests/routes/admin-organizations.test.tsx tests/routes/admin-org-detail.test.tsx tests/routes/admin-dashboard.test.tsx tests/ui/layout.test.tsx tests/components/app-shell.test.tsx` → yeşil; yeni test dosyaları kırmızı-önce.
2. Bekçiler: `npx vitest run tests/design-guard.test.ts tests/turkce-yerel-guard.test.ts tests/features/kart-basligi-paritesi.test.ts tests/features/ayar-rotalari-bekci.test.ts tests/functions/yardim-icerik.test.ts tests/e2e-import-zinciri-bekcisi.test.ts` → yeşil.
3. `grep -rn "PLAN_TIER_ORDER\|PlanComparison\|plan-comparison" apps/web/src` → eşleşme yok; `ls apps/web/src/features/subscription/components/plan-comparison.tsx` → dosya yok; `grep -c 'id="ayar-abonelik"' apps/web/src/routes/settings/abonelik/plan.tsx` → 1; `grep -rn "subscription/api" apps/web/src/features/platform-admin` → eşleşme yok (yorumlar dahil; §B7 ve §B8'deki iki yorum yeniden yazılır); `grep -rnw "Abonelik talebi oluştur" apps/web/src supabase/functions/help-center` → eşleşme yok (`-w`: denetim etiketi "Abonelik talebi oluşturuldu" kapsam dışıdır ve eşleşmez); `grep -c "Deneme süren " apps/web/src/features/subscription/messages.ts` → 0; `grep -rn "formatPlanLimiti\|MS_PER_DAY" apps/web/src/features/subscription` → eşleşme yok.
4. `grep -rn "from '@shared/fees'\|from 'zod'" apps/web/src/features/subscription/paket-mantik.ts apps/web/src/features/platform-admin/donem-tarih.ts` → eşleşme yok.
5. `cd apps/web && npx tsc --noEmit` → 0; `npx eslint <değişen dosyalar>` → 0; `npx -y deno@2.9.6 check supabase/functions/help-center/index.ts` (depo kökünden) → 0.
6. Opus kapısı: tam `npx vitest run` yeşil; `npm run build` 0 ve `npm run check:bundle` bütçe içinde (giriş paketi büyümesi ve `subscription/messages.ts`'in giriş paketindeki payı raporda); `db reset` → `test db` (143 dosya) → edge yeniden başlatma → TÜM e2e spec'leri (29) yeşil.
7. `git diff --name-only` ve `git --no-optional-locks status --porcelain --untracked-files=all` yalnız Kapsam B.

### Kapsam — B

Sonnet-A (okul): `apps/web/src/features/subscription/`, `apps/web/src/routes/settings/abonelik/plan.tsx`, `apps/web/src/features/settings/ayar-dizini.ts`, `apps/web/src/features/settings/messages.ts`, `supabase/functions/help-center/icerik/konular-yonetici.ts`, `apps/web/tests/features/subscription/`, `apps/web/tests/features/subscription-api.test.ts`, `apps/web/tests/routes/settings-subscription.test.tsx`, `apps/web/tests/ui/layout.test.tsx`.

Sonnet-B (platform): `apps/web/src/features/platform-admin/`, `apps/web/src/routes/admin/`, `apps/web/tests/features/platform-admin-donem-tarih.test.ts`, `apps/web/tests/features/platform-admin-plans-api.test.ts`, `apps/web/tests/features/plan-duzenle-dialog.test.tsx`, `apps/web/tests/features/okul-ac-dialog.test.tsx`, `apps/web/tests/features/platform-admin-api.test.ts`, `apps/web/tests/routes/admin-plans.test.tsx`, `apps/web/tests/routes/admin-requests.test.tsx`, `apps/web/tests/routes/admin-organizations.test.tsx`, `apps/web/tests/routes/admin-org-detail.test.tsx`, `apps/web/tests/routes/admin-dashboard.test.tsx`.

Arayüz: iki taraf birbirinden içe aktarmaz; ortak tek bağımlılık `@shared/abonelik` (Koşu A). Tip değişikliği yüzünden `tsc`'den düşen ve bu listede olmayan bir test dosyası çıkarsa Sonnet dokunmaz, raporun `engeller` alanına yazar.

### Yasaklar — B

`apps/web/src/components/ui/**`; `apps/web/src/routes/dev/**`; `supabase/migrations/**`, `supabase/tests/**`, `supabase/functions/platform-admin/**`; `SUBSCRIPTION_SELECT`, `fetchSubscription`, `isExpired` gövdeleri; `SUBSCRIPTION_METIN`'e `serit.denemeBitiyor` dışında ekleme; `apps/web/src/routes/guards.tsx`, `subscription-expired.tsx`; `export-xlsx` kolonları; `toplu-dialoglar.tsx`.

### Fable kapısı — B

Görsel doğrulama (Fable, `npm run dev` + yerel yığın, Playwright ile): `/settings/abonelik/plan` iki tema × 375 / 768 / 1280 px; durumlar: deneme, ücretli + yıllık, süresi dolmuş, bekleyen talep, satışta olmayan paket; `/admin/plans`, `/admin/requests` 1280 px. Ardından `tsc`, `lint`, `build`, `check:bundle`, tam vitest; commit `feat(g103-b): …`.

## 5. Koşu C — Paket adı taşıyan metinler, mimari belge, gerçek tarayıcı kapısı

### C1 — "Pro pakette" metinleri (Sonnet-B)

| Dosya | Yeni metin |
|---|---|
| `apps/web/src/features/assistant/messages.ts:23` ve `:63` | `'Yapay Zekâ Asistanı paketinizde açık değil. Açılması için bizimle iletişime geçin.'` |
| `apps/web/src/features/development/messages.ts:100` | `'Yapay Zekâ ile Oluştur paketinizde açık değil. Açılması için bizimle iletişime geçin.'` |
| `apps/web/src/features/fees/messages.ts:33` | `'Aidat modülü paketinizde açık değil. Açılması için bizimle iletişime geçin.'` |
| `apps/web/src/features/lottery/messages.ts:35` | `'Kura modülü paketinizde açık değil. Açılması için bizimle iletişime geçin.'` |
| `apps/web/src/features/official-letter/messages.ts:316` | `'Yapay Zekâ ile Üret paketinizde açık değil. Açılması için bizimle iletişime geçin.'` |
| `apps/web/src/features/reminders/messages.ts:153` | `'Yapay Zekâ ile Taslak Üret paketinizde açık değil. Açılması için bizimle iletişime geçin.'` |
| `apps/web/src/features/help/messages.ts:87` | `paketRozeti` anahtarı SİLİNİR |
| `apps/web/src/features/help/components/taslak-sekmesi.tsx:106-108` | rozet öğesi (`<span className={cn(ROZET_BICIM, …)}>`) kaldırılır; kullanılmaz kalan `ROZET_BICIM` içe aktarımı da kalkar (`import { Badge } from '../../../components/ui/badge';`). `Badge` (`:120`) ve `cn` (`:145`, `:147`) kullanılmaya devam eder, SİLİNMEZ |
| `apps/web/tests/features/help-taslak-sekmesi.test.tsx:39`, `:143-144`, `:149` | iddia `expect(screen.queryByText(/pakette/i)).not.toBeInTheDocument();` olur (literal "Pro pakette" dizgesi YAZILMAZ — Kabul C #1 `tests` altını da tarar); `:39` ve `:143` yorumları ile `:144` test başlığı "başlık ve açıklama görünür; paket rozeti YOK" anlamına çekilir |

### C2 — `teknik-mimari.md` (Sonnet-B)

- §6.1: paket tablosu yedi satır (kod, ad, öğrenci, personel, durum; **fiyat sütunu YOK** — "doküman fiyat tutmaz" cümlesi kalır); `plans` paragrafına `price_yearly`, `sort_order`, `price_on_request` ve üç politika (`plans_select`, `plans_admin_select`, `plans_abone_select` — gerekçesiyle).
- §6.2: deneme 30 gün; talebe dönem; ödeme bilgisinin e-posta ile iletilmesi (K-G103-5); yıllık ödemede kullanılmayan tam ayların iadesi (K-G103-6); dönem anlam tablosu (spec §4.3); MRR kuralı.
- §7.1: `plans`, `subscriptions`, `subscription_requests` tanımlarına yeni kolon ve kısıtlar; kolon grant'ı notuna `billing_period`.
- §11.1: #20 (yeni sayfa bölümleri), #23c (yıllık fiyat, sıra, teklif usulü), #23d (dönem, tarih doldurma).
- §19: yeni satır `| 2026-10-05 | **G103 — Abonelik modeli …** | … |` — K-G103-1…8; tablo hücresindeki kod aralıklarında dikey çizgi `\|` ile kaçışlanır.
- Deneme süresi geçen diğer satırlar: `:731` ("14 gün deneme" → "30 gün deneme") ve `:6525` ("trial 14 gün" → "trial 30 gün"); `:4753` G70 tarihçesidir — "+14 gün" ifadesinin yanına "(G103'ten itibaren +30 gün)" notu eklenir, cümle silinmez. Hukuki sürüm: `:4911` çevresindeki G96 notuna tek cümle — "G103 (2026-10-05): Kullanım Koşulları `v0.3-2026-10` oldu (yalnız deneme süresi cümlesi); Platform Aydınlatma `v0.2-2026-09` kaldı." `:7590` ve `:7938` DEĞİŞMEZ. Satır numaraları koşu anında ölçülür (`grep -nE "14 gün|v0\.2-2026-09" teknik-mimari.md`).

### C3 — `apps/web/e2e/abonelik.spec.ts` (Sonnet-A; bu kartta Sonnet kendi spec'ini KOŞABİLİR: `cd apps/web && npx playwright test --config=e2e/playwright.config.ts e2e/abonelik.spec.ts` — Fable koşudan önce Koşu B commit'i üzerinde `npm run build` koşar [e2e `vite preview` ile `dist/` sunar; Sonnet build koşmaz], yerel yığını, `db reset`'i ve edge yeniden başlatmayı hazırlar)

Yardımcılar: `yeniOkulKur`, `cocukEkle`, `platformYetkilisiKur` (`helpers/kurulum.ts`), `uiGirisYap` (`helpers/giris.ts`), `totpKoduUret` (`helpers/totp.ts`). Metin kaynağı: `SUBSCRIPTION_EKRAN_METIN` ve `PLATFORM_ADMIN_METIN` içe aktarılabilir (yalnız `import type` zincirleri; bekçi doğrular); giriş ekranı metinleri dize sabiti (emsal `platform-export.spec.ts`). Tek `test.describe`, `test.describe.configure({ mode: 'serial' })` (emsal `gelir-gider.spec.ts`); okul, öğrenci ve platform yetkilisi `beforeAll`'da bir kez kurulur; ikinci test birincinin oluşturduğu talebe bağlıdır. Kurucu `uiGirisYap` ile, platform yetkilisi `/admin/login` + TOTP akışıyla (emsal `platform-export.spec.ts`) girer; iki oturum AYRI `browser.newContext()` sayfalarındadır. İki test:

1. **Kurucu paket seçer:** yeni okul (deneme) + en az 1 öğrenci (`cocukEkle`; öğrencisiz okulda öneri vurgusu gösterilmez) → `/settings/abonelik/plan` → `getByTestId('abonelik-ozeti')` içinde "Ücretsiz deneme" ve "Paket seç" → `getByTestId('fiyat-merdiveni')` içinde `paket-satiri-baslangic`, `-standart`, `-gelismis`, `-pro`, `-enterprise` görünür, `paket-satiri-trial` yok → `paket-satiri-baslangic` `data-uygun="true"` → `paket-satiri-standart` içindeki "Seç" → diyalogda dönem radyosu "Yıllık" seçili, `talep-ozeti` "Standart" ve "Yıllık" içerir → "Talebi Gönder" → `getByTestId('talep-karti')` içinde "Bekliyor" (iki rozette geçer: `.first()`) ve "Yıllık" → merdivendeki tüm "Seç" düğmeleri `disabled`.
2. **Platform yöneticisi uygular, okul aktif görür:** platform yetkilisi girişi (TOTP) → `/admin/requests?okul=<organizationId>` → satırda "Yıllık" → "Uygula" → diyalogda paket "Standart" ve dönem "Yıllık" ön seçili, tarih alanı dolu → kaydet → sonuç diyaloğunda yanıt notu yazılır ve sonuçlandırılır → kurucu oturumunda sayfa yenilenir → `abonelik-ozeti` içinde "Standart", "Yıllık", "Aktif"; `paket-satiri-standart` `data-mevcut="true"`.

Fiyat tutarı hiçbir iddiada geçmez. Hesap e-postası `e2e+abonelik-<zaman>@ornek.test`, okul adı `E2E ` önekli (fikstür deseni bekçisi).

### Kabul ölçütleri — C

1. `grep -rn "Pro pakette" apps/web/src apps/web/tests apps/web/e2e supabase/functions` → eşleşme yok; `grep -c "paketRozeti" apps/web/src/features/help/messages.ts apps/web/src/features/help/components/taslak-sekmesi.tsx` → her ikisinde 0.
2. `cd apps/web && npx vitest run tests/features/help-taslak-sekmesi.test.tsx tests/design-guard.test.ts tests/turkce-yerel-guard.test.ts tests/e2e-import-zinciri-bekcisi.test.ts tests/e2e-fikstur-deseni.test.ts tests/functions/yardim-icerik.test.ts` → yeşil; değişen iddia kırmızı-önce.
3. `npx playwright test --config=e2e/playwright.config.ts e2e/abonelik.spec.ts` → 2 / 2 yeşil (Sonnet raporunda komut + özet; Opus tekrar koşar, ardışık ikinci koşu da yeşil); `grep -c "page.getByText(" apps/web/e2e/abonelik.spec.ts` → 0; `grep -c "890\|1590\|8900\|15900" apps/web/e2e/abonelik.spec.ts` → 0.
4. `grep -c "plans_abone_select" teknik-mimari.md` ≥ 1; `grep -c "G103" teknik-mimari.md` ≥ 3; `grep -c "14 gün, tüm özellikler" teknik-mimari.md` → 0; §19 yeni satırı tablo biçimini bozmaz (`node .claude/araclar/tablo-tara.js teknik-mimari.md` — Fable koşar).
5. `cd apps/web && npx tsc --noEmit` → 0; `npx eslint e2e/abonelik.spec.ts <değişen src ve test dosyaları>` → 0.
6. Opus kapısı: tam `npx vitest run` yeşil; `npm run build` 0; `db reset` → `test db` (143 dosya) → edge yeniden başlatma → TÜM e2e spec'leri (30) yeşil.
7. `git diff --name-only` ve `git --no-optional-locks status --porcelain --untracked-files=all` yalnız Kapsam C.

### Kapsam — C

Sonnet-A: `apps/web/e2e/abonelik.spec.ts` (yardımcı gerekiyorsa `apps/web/e2e/helpers/kurulum.ts` yalnız `export` eklenerek).
Sonnet-B: `apps/web/src/features/help/messages.ts`, `apps/web/src/features/help/components/taslak-sekmesi.tsx`, `apps/web/src/features/fees/messages.ts`, `apps/web/src/features/lottery/messages.ts`, `apps/web/src/features/assistant/messages.ts`, `apps/web/src/features/development/messages.ts`, `apps/web/src/features/official-letter/messages.ts`, `apps/web/src/features/reminders/messages.ts`, `apps/web/tests/features/help-taslak-sekmesi.test.tsx`, `teknik-mimari.md`.

### Yasaklar — C

`supabase/**`; `apps/web/src/features/subscription/**`, `apps/web/src/features/platform-admin/**`; diğer e2e spec'leri ve `global-setup.ts`; `teknik-mimari.md` içinde §C2'de adı geçen bölümler (§6.1, §6.2, §7.1, §11.1, §19) ve satırlar (`:731`, `:4753`, `:4911`, `:6525`; koşu anında ölçülür) DIŞINDAKİ her satır; `CLAUDE.md`.

### Fable kapısı — C

`tsc`, `lint`, `build`, tam vitest; `node .claude/araclar/tablo-tara.js teknik-mimari.md`; commit `feat(g103-c): …`.

## 6. Kapanış (Fable)

(Planlı kapsamın kapanışı 2026-10-05'te yapıldı: rapor `docs/audit/103-abonelik-modeli.md`, commit `8e6e81e6`. Kapanış süpürmesi §7'dedir.)

- `docs/audit/103-abonelik-modeli.md`: araştırma tablosu ve kaynak adresleri, kararlar, koşu kimlikleri, kapı çıktıları, devirler, kapsam dışı bulgular.
- Hafıza: `g103-abonelik-modeli.md` ve `MEMORY.md` dizin satırı.
- Kullanıcı adımları (🔒): yayın kararı (dev → main); yayından sonra panelde "Başlangıç (eski)" paketinin silinmesi (isteğe bağlı); ödeme bilgisi e-postası için kendi şablonu; Kullanım Koşulları'na iade kuralının hukukçu incelemesiyle eklenmesi; canlıdaki deneme okullarının süresini panelden uzatma kararı.

## 7. Koşu D — Kapanış süpürmesi (kullanıcı kararları K-G103-9…12)

Onay: kullanıcı, 2026-10-05; soruların yanıtları birebir — kapanış süpürmesi "Hepsini gider (Önerilen)"; ekran metni "Yorum düzeltilsin (Önerilen)"; Size uygun "Küçüğü vurgulama (Önerilen)"; ölü kod "Sil (Önerilen)". Soruyla birlikte sunulan plan altı maddeydi (durum etiketi; okul aç bitiş saati; paket değiştir "Kaydet"; pano şeridi metni; notlar ve yorumlar; tarayıcı testi ısınma listesi) ve kabul ölçütü "değişen her davranış için önce kırmızı görülen test; ardından tüm kapılar yeşil; değişiklikler yalnız listedeki dosyalarda" idi. Tasarım dokümanı Sürüm 4 bu kararları ve §4.6 durum × görsel öğe tablosunu taşır.

### D1 — Durum rozeti (Sonnet-A)

`apps/web/src/features/subscription/components/abonelik-ozeti.tsx` (tasarım §4.6 "Durum × görsel öğe tablosu"):

- `info.status` `active` ya da `trialing` VE `isExpired(info, simdi)` doğruysa rozet `<Badge tone="danger">{ozet.suresiDoldu}</Badge>` olur; diğer her durumda bugünkü rozet (`DURUM_TONE[info.status]` + `durumEtiketi[info.status]`) kalır.
- Süre satırı: rozet "Süresi doldu" yazıyorsa satır yalnız `ozet.bitis(tarih)` olur (tehlike tonu korunur; " · Süresi doldu" eki yazılmaz). `past_due` ve `cancelled` durumlarında satır bugünkü gibidir.
- Rozete `data-testid="durum-rozeti"` verilebilir (`Badge` ek prop geçiriyorsa); başka görsel değişiklik yok. Yeni metin anahtarı AÇILMAZ (`ozet.suresiDoldu` yeniden kullanılır).

Test (`apps/web/tests/routes/settings-subscription.test.tsx`): (a) `active` + bitiş gelecekte → rozet `durumEtiketi.active`; (b) `active` + bitiş geçmiş → rozet `ozet.suresiDoldu`, kartta `durumEtiketi.active` YOK, süre satırında `ozet.suresiDoldu` YOK, tehlike kutusu VAR; (c) `trialing` + bitiş geçmiş → rozet `ozet.suresiDoldu`; (d) `cancelled` → rozet `durumEtiketi.cancelled`, süre satırında `ozet.suresiDoldu` VAR; (e) `past_due` + bitiş geçmiş → rozet `durumEtiketi.past_due`. Mevcut "süresi dolmuş" ve "5 saat önce dolmuş" testlerinde `ozet.suresiDoldu` araması artık rozeti bulur; `toHaveClass('text-semantic-danger')` iddiası süre satırına (bitiş metnine) taşınır — gerekçe: bu tablo.

### D2 — "Size uygun" kuralı (Sonnet-A; K-G103-11)

- `apps/web/src/features/subscription/paket-mantik.ts`: `onerilenPaket(planlar: PlanRow[], ogrenciSayisi: number, mevcutKod?: string | null): PlanRow | null`. Üçüncü parametre verilmezse (ya da `null` ise) davranış AYNIDIR. Verilmişse ve o kod deneme olmayan paketlerden biriyse: bugünkü kuralın adayı `null` değilse ve adayın kapasitesi mevcut paketin kapasitesinden KÜÇÜKSE (`maxChildren`; NULL = sonsuz) mevcut paket döner, aksi hâlde aday döner. `ogrenciSayisi <= 0` → `null` (değişmez). `mevcutKod` listede yoksa (satıştan kalkmış paket) ya da deneme koduysa yok sayılır.
- `apps/web/src/features/subscription/components/fiyat-merdiveni.tsx`: `onerilenPaket(ham, ogrenciSayisi, denemede ? null : mevcutPlanCode)`.

Test tablosu (`paket-mantik.test.ts`; altı paketlik ham liste — Başlangıç 25, Standart 50, Gelişmiş 100, Pro 150, Kurumsal sınırsız + teklif usulü, Deneme 30):

| Öğrenci | `mevcutKod` | Beklenen |
|---|---|---|
| 3 | `'standart'` | Standart |
| 38 | `'standart'` | Standart |
| 60 | `'standart'` | Gelişmiş |
| 3 | `'enterprise'` | Kurumsal |
| 151 | `'pro'` | Kurumsal |
| 3 | `'starter'` (listede yok) | Başlangıç |
| 3 | `'trial'` | Başlangıç |
| 3 | `null` ve verilmemiş | Başlangıç |
| 0 | `'standart'` | `null` |

`fiyat-merdiveni.test.tsx`: Standart'taki 3 öğrencili okul → `paket-satiri-standart` hem `data-uygun` hem `data-mevcut` taşır, `paket-satiri-baslangic` `data-uygun` taşımaz; deneme okulunda 3 öğrenci → Başlangıç `data-uygun` (değişmez); paketi satıştan kalkmış okul (`mevcutPlanCode: 'starter'`) 3 öğrenci → Başlangıç `data-uygun`. Mevcut iddialardan yalnız ücretli okul senaryosunda eski kuralı sabitleyenler güncellenir (raporda eşleme tablosu).

### D3 — Pano şeridi metni, yorumlar, ısınma listesi (Sonnet-A)

- `apps/web/src/features/subscription/messages.ts` `dashboardSeridi.yenilemeYaklasti`: metin "Aboneliğiniz {tarih} tarihinde sona eriyor. Zamanında yenilemeyi unutmayın." olur (tarihten sonra kesme işaretli ek yazılmaz — §1); işlev imzası `(tarih: string) => string` aynı kalır.
- Aynı dosyadaki giriş paketi yorumları (bugün `:36-47`, `:53-58`, `:301-305`; koşu anında ölçülür) ölçülen gerçeğe göre yeniden yazılır: dosya TEK modüldür ve giriş paketine tümüyle girer (2026-10-05 ölçümü; ekran metinleri ≈ 2,4 KB gzip, ilk yükleme 245,60 KB / bütçe 260 KB). "giriş paketine GİRMEZ" ve "DIŞINDA tutar" iddiaları kalmaz; `SUBSCRIPTION_METIN` üstündeki yorumdaki "karşılaştırma" anması kalkar. `SUBSCRIPTION_METIN` içeriği (anahtar ve metin) DEĞİŞMEZ; metinler başka dosyaya TAŞINMAZ (K-G103-10).
- `supabase/migrations/20261005110000_g103_abonelik_rpc.sql` geri alma bloğu: `admin_create_plan(jsonb)` başvurusunun altına yalnız `--` satırlarıyla not — bu aralık `create function` ile başlar; imza 1. adımda düşürülmediği için "create or replace function olarak uygulanır" (bu dört sözcük notta AYNEN geçer; Kabul D #3 sayar). Dosyanın `--` ile başlamayan HİÇBİR satırı değişmez.
- `supabase/tests/database/110_g60b_operator_araclari.sql:3` başlık yorumu: "admin_update_plan 6-param" ifadesi, G103'te imzanın `admin_update_plan(p jsonb)` olduğunu söyleyecek biçimde güncellenir. `supabase/tests/database/88_g36_talep_merkezi.sql`: bölüm başlığı yorumlarındaki iddia numaraları gerçek sıraya göre düzeltilir. İki dosyada da yalnız `--` yorum satırları değişir; `plan()` değeri ve iddialar değişmez.
- `apps/web/tests/features/dashboard/kampus-kirilimi.test.tsx:4`: silinen `plan-comparison.tsx` anması `fiyat-merdiveni.tsx` olur (yalnız yorum).
- `supabase/functions/trial-emails/sablon.ts:33-35` yorumu: şerit metni "Deneme süreniz {tarih} tarihinde bitiyor.", CTA hedefi `/settings/abonelik/plan` (yalnız yorum; şablon ve dışa aktarımlar değişmez).
- `apps/web/e2e/global-setup.ts`: `hedefler` dizisine `create-organization` satırıyla aynı biçimde `platform-admin` Edge Function'ı için `OPTIONS` isteği eklenir; dosya başı yorumundaki "üç uç nokta" sayısı güncellenir.

### D4 — Okul aç: dönem bitişi gün sonu (Sonnet-B)

`apps/web/src/features/platform-admin/components/okul-ac-dialog.tsx` gönderimi: ücretli pakette `periodEnd`, form değerindeki `YYYY-AA-GG` dizgesi PARÇALANARAK (`new Date(yil, ay - 1, gun)`; `new Date('YYYY-AA-GG')` KULLANILMAZ — UTC gece yarısı üretir ve negatif saat dilimlerinde bir gün kayar) `istanbulGunSonuIso(...)` ile gönderilir (`@shared/date-utils`; süre uzat ve paket değiştir diyaloglarıyla aynı). Deneme dalı `null` (değişmez).

Test (`apps/web/tests/features/okul-ac-dialog.test.tsx`): bugünkü `'2027-10-05'` beklentileri (`:334`, `:358`) `'2027-10-05T20:59:59.999Z'` olur — gerekçe: G70'ten beri abonelik seçilen günün İstanbul 03:00'ünde bitiyordu; diğer diyaloglar G82-D1'den beri gün sonunu gönderir.

### D5 — Paket değiştir: yayında olmayan hedef (Sonnet-B)

`apps/web/src/features/platform-admin/components/manage-org-dialogs.tsx` `ChangePlanDialog`: `seciliPlanListede = aktifPlanlar.some((plan) => plan.code === etkinPlanCode)`. "Kaydet" `disabled` koşuluna `!seciliPlanListede` eklenir. Paket sorgusu başarıyla bitmiş, `etkinPlanCode` dolu ve listede değilse `UyariKutusu tone="warning"` içinde yeni anahtar `PLATFORM_ADMIN_METIN.planDegistirDialog.hedefYayindaDegil` — "Talepteki paket artık yayında değil. Listeden başka bir paket seçin." (`apps/web/src/features/platform-admin/messages.ts`). Sorgu sürerken uyarı gösterilmez; "Kaydet" kapalıdır.

Test (`apps/web/tests/routes/admin-requests.test.tsx`): hedefi yayında olmayan pakete (fikstürdeki `isActive: false` paket) işaret eden talepte "Uygula" → uyarı görünür, "Kaydet" kapalı; listeden yayındaki bir paket seçilince uyarı kalkar ve "Kaydet" açılır. Mevcut diyalog testlerinde (`admin-requests`, `admin-organizations`, `admin-org-detail`) "Kaydet"e basılmadan önce paket listesinin yüklenmesi beklenmiyorsa düğmenin etkinleşmesi `await` ile beklenir (iddia gevşetilmez).

### D6 — Ölü kod (Sonnet-B; K-G103-12)

`apps/web/src/features/platform-admin/api/requests.ts`: `fetchAdminSubscriptionRequests` ve yalnız ona ait yorum silinir; `AdminSubscriptionRequestRow` ve `resolveSubscriptionRequest` kalır; `billingPeriod?` / `mevcutBitis?` isteğe bağlı kalır, yorumu eski yolu anmadan yeniden yazılır. `api/requests-arama.ts:11-12` ve `apps/web/src/routes/admin/requests.tsx:340` yorumlarındaki eski işlev anması kalkar. Edge Function `platform-admin`'in `list_requests` dalı ve `admin_list_subscription_requests` RPC'si DEĞİŞMEZ (sunucu tarafı ayrı karar).

### D7 — Sözlük yorumları ve mimari belge (Sonnet-B)

- `apps/web/src/features/fees/messages.ts:29-32`, `lottery/messages.ts:33-34`, `assistant/messages.ts:20` yorumları: "starter" anması "özelliği kapalı paket" anlamına çekilir (yalnız yorum; metinler değişmez).
- `teknik-mimari.md`: (a) §7.2t `admin_update_plan(text, numeric, int, int, jsonb, int)` satırının son hücresine not — G103'ten beri imza `admin_update_plan(p jsonb)` (§6.2); satır silinmez. (b) §7.1 `plans` bloğuna `ai_daily_limit` kolonu (DÜZELTME, koşu sonrası: kolon `20260805100000_ai_daily_limit.sql` ile geldi — Aşama 14; `20260914110000_g60b_plan_ai_limit_siralama.sql` yalnız `admin_update_plan` parametresini ekledi. İlk metin G60b dosyasını gösteriyordu; teslimat doğru kaynağı yazdı). (c) §11.1 #20, #23c / #23d hücrelerinde ve §6.2 G103 maddesinde D1, D2, D4 ve D5'i anlatan kısa cümleler (süresi dolmuş rozet kuralı; "Size uygun" kuralının ücretli okul istisnası — K-G103-11; okul aç bitişi gün sonu; paket değiştir diyaloğunda yayında olmayan hedef). §19'a DOKUNULMAZ (Fable kapanışta yazar); §11.2 başlıkları değişmez; fiyat tutarı yazılmaz.

### Kabul ölçütleri — D

1. `cd apps/web && npx vitest run tests/features/subscription tests/routes/settings-subscription.test.tsx tests/features/okul-ac-dialog.test.tsx tests/routes/admin-requests.test.tsx tests/routes/admin-organizations.test.tsx tests/routes/admin-org-detail.test.tsx tests/routes/dashboard.test.tsx tests/features/dashboard/kampus-kirilimi.test.tsx tests/features/platform-admin-api.test.ts tests/functions/trial-emails-sablon.test.ts` → yeşil; D1, D2, D4 ve D5'in yeni ya da değişen iddiaları kırmızı-önce (komut + çıktı özeti raporda).
2. Bekçiler: `cd apps/web && npx vitest run tests/design-guard.test.ts tests/turkce-yerel-guard.test.ts tests/features/kart-basligi-paritesi.test.ts tests/e2e-import-zinciri-bekcisi.test.ts tests/e2e-fikstur-deseni.test.ts tests/platform-sabit-sql-paritesi.test.ts tests/migration-not-in-guard.test.ts tests/features/platform-admin/export-kolon-paritesi.test.ts tests/functions/yardim-icerik.test.ts` → yeşil.
3. Yorum satırları DAHİL (depo kökünden): `grep -rn "fetchAdminSubscriptionRequests" apps/web/src apps/web/tests` → eşleşme yok; `grep -c -e "GİRMEZ" -e "DIŞINDA tutar" apps/web/src/features/subscription/messages.ts` → 0; `grep -c "'te sona eriyor" apps/web/src/features/subscription/messages.ts` → 0; `grep -rnF "plan-comparison.tsx" apps/web/src apps/web/tests` → eşleşme yok (silinen bileşen dosyasının anması; `fiyat-merdiveni.test.tsx` başındaki silinen TEST dosyası adları tarihçe notudur ve eşleşmez); `grep -c "platform-admin" apps/web/e2e/global-setup.ts` ≥ 1; `grep -c "create or replace function olarak uygulanır" supabase/migrations/20261005110000_g103_abonelik_rpc.sql` → 1.
4. Migration ve pgTAP dosyalarında yalnız yorum değişti: `git diff -U0 -- supabase/migrations supabase/tests | grep "^[+-]" | grep -v -e "^+++" -e "^---" | grep -v -e "^[+-]--" | wc -l` → 0; rpc dosyasında `grep -c "^drop function"` → 5, `grep -c "^revoke all on function"` → 10, `grep -c "interval '30 days'"` → 3, `grep -c "interval '14 days'"` → 0.
5. `cd apps/web && npx tsc --noEmit` → 0; `npx eslint <değişen dosyalar>` → 0; depo kökünden `npx -y deno@2.9.6 check supabase/functions/trial-emails/index.ts` → 0.
6. Opus kapısı: tam `npx vitest run` yeşil; `npm run build` 0; `npm run check:bundle` bütçe içinde (taban 245,60 KB); `db reset` → `test db` (143 dosya) → edge yeniden başlatma → TÜM e2e spec'leri (30) yeşil.
7. `git diff --name-only` ve `git --no-optional-locks status --porcelain --untracked-files=all` yalnız Kapsam D.

### Kapsam — D

Sonnet-A (okul tarafı, yorumlar, ısınma listesi): `apps/web/src/features/subscription/components/abonelik-ozeti.tsx`, `apps/web/src/features/subscription/components/fiyat-merdiveni.tsx`, `apps/web/src/features/subscription/paket-mantik.ts`, `apps/web/src/features/subscription/messages.ts`, `apps/web/tests/features/subscription/paket-mantik.test.ts`, `apps/web/tests/features/subscription/fiyat-merdiveni.test.tsx`, `apps/web/tests/routes/settings-subscription.test.tsx`, `apps/web/tests/features/dashboard/kampus-kirilimi.test.tsx`, `apps/web/e2e/global-setup.ts`, `supabase/migrations/20261005110000_g103_abonelik_rpc.sql`, `supabase/tests/database/110_g60b_operator_araclari.sql`, `supabase/tests/database/88_g36_talep_merkezi.sql`, `supabase/functions/trial-emails/sablon.ts`.

Sonnet-B (platform, sözlük yorumları, mimari belge): `apps/web/src/features/platform-admin/components/okul-ac-dialog.tsx`, `apps/web/src/features/platform-admin/components/manage-org-dialogs.tsx`, `apps/web/src/features/platform-admin/messages.ts`, `apps/web/src/features/platform-admin/api/requests.ts`, `apps/web/src/features/platform-admin/api/requests-arama.ts`, `apps/web/src/routes/admin/requests.tsx`, `apps/web/tests/features/okul-ac-dialog.test.tsx`, `apps/web/tests/routes/admin-requests.test.tsx`, `apps/web/tests/routes/admin-organizations.test.tsx`, `apps/web/tests/routes/admin-org-detail.test.tsx`, `apps/web/src/features/fees/messages.ts`, `apps/web/src/features/lottery/messages.ts`, `apps/web/src/features/assistant/messages.ts`, `teknik-mimari.md`.

### Yasaklar — D

İleri yöndeki SQL: migration dosyasında yalnız geri alma YORUM bloğu, pgTAP dosyalarında yalnız yorum satırları değişir (iddia, `plan()` ve SQL metni değişmez); `supabase/functions/trial-emails/sablon.ts` içinde yalnız yorum; Edge Function `platform-admin` ve `admin_list_subscription_requests`; `SUBSCRIPTION_EKRAN_METIN`'in başka dosyaya taşınması; `SUBSCRIPTION_METIN` içeriği; `apps/web/src/components/ui/**`; `apps/web/e2e/` altında `global-setup.ts` dışındaki her dosya; `teknik-mimari.md` §19 ve §11.2 başlıkları; `CLAUDE.md`; yeni npm paketi; mevcut test iddialarının gevşetilmesi (değişebilecek iddialar yalnız D1, D2, D4 ve D5'te adı geçenlerdir).

### Fable kapısı — D

Gerçek tarayıcıda (yerel yığın): süresi dolmuş `active` ve `trialing` abonelikte rozet ve süre satırı; Standart'taki 3 öğrencili okulda vurgu; paket değiştir diyaloğunda yayında olmayan hedef. Ardından `tsc`, `lint`, `build`, `check:bundle`, tam vitest, `node .claude/araclar/tablo-tara.js teknik-mimari.md`; commit `fix(g103-d): …`; rapor 103'e "Kapanış sonrası" bölümü ve §19 satırı.

## 8. Koşu D-1 — Koşu D'den kalan üç düşük kalem

Onay: kullanıcı, 2026-10-05; soruya yanıt birebir "Evet, mini koşu aç (Önerilen)". Soruda sunulan kapsam: dört dosya — `settings-subscription` testi (yeni test), `trial-emails` şablonu + eşi `emails/deneme-bitis.html` (yalnız not), `abonelik.spec.ts` (yalnız yorum); davranış değişmez; tüm kapılar yeniden koşulur.

### E1 — Eksik bekçi testi (Sonnet-A)

`apps/web/tests/routes/settings-subscription.test.tsx`, "bitişi 5 saat önce dolmuş abonelik…" testinin bulunduğu `describe` içine YENİ bir test (mevcut hiçbir iddia değişmez): `standartInfo({ status: 'past_due', currentPeriodEnd: '2026-10-05T04:00:00Z' })` (dosyada saat `2026-10-05T09:00:00Z`'ye sabittir: bitiş aynı İstanbul günü, 5 saat önce) → rozet `durumEtiketi.past_due`; süre satırı TAM OLARAK `` `${ozet.bitis(formatAbonelikBitisi('2026-10-05T04:00:00Z'))} · ${ozet.suresiDoldu}` `` ve `text-semantic-danger` sınıfı taşır; kartta `ozet.bugunBitiyor` YOK.

Gerekçe: Koşu D'den (D1) sonra bitişi geçmiş `active` / `trialing` abonelikte süre satırı süre metnini göstermediği için mevcut "5 saat önce" testi `Süresi doldu` > `Bugün bitiyor` önceliğini artık korumuyor; öncelik yalnız `past_due` (ve `cancelled`) durumunda görünür.

Mutasyon kanıtı (kırmızı-önce yerine; test mevcut davranışı korur): `apps/web/src/features/subscription/components/abonelik-ozeti.tsx` içindeki `sureMetni` satırında öncelik GEÇİCİ olarak ters çevrilir (`bugunBitiyor ? ozet.bugunBitiyor : suresiDoldu ? ozet.suresiDoldu : ozet.kalan(kalan)`) → yeni test KIRMIZI; değişiklik geri alınır → YEŞİL. Koşu sonunda `git --no-optional-locks diff --stat -- apps/web/src` BOŞ olmalıdır (komut + iki çıktı özeti raporda).

### E2 — Tarayıcı testi başlık yorumu (Sonnet-A)

`apps/web/e2e/abonelik.spec.ts` "SOĞUK EDGE FUNCTION" yorumu (bugün `:47-51`): "`platform-admin` … global-setup.ts ısınma listesinde YOKTUR" cümlesi yanlış (Koşu D ısınma listesine ekledi). Yorum şu anlama çekilir: `platform-admin` ısınma listesindedir (G103 Koşu D; yalnız `OPTIONS` isteğiyle uyandırılır), yine de edge runtime yeniden başlatıldıktan sonraki ilk gerçek çağrı yavaş olabileceği için 30 sn pay korunur. YALNIZ yorum satırları değişir; bekleme süreleri, locator'lar ve iddialar değişmez. Dosyanın hiçbir satırında (yorum dahil) `page.getByText(` dizgesi ve fiyat rakamı geçmez (Koşu C ölçütleri geçerliliğini korur).

### E3 — Deneme e-postası şablonundaki eski not (Sonnet-B)

İki dosya BİRLİKTE ve BİREBİR aynı biçimde değişir (eşlik testi `apps/web/tests/functions/trial-emails-sablon.test.ts`):

- `emails/deneme-bitis.html:17-19` ve `supabase/functions/trial-emails/sablon.ts` içindeki `DENEME_BITIS_HTML` şablon dizgesinin aynı üç satırı (bugün `:42-44`). Yeni üç satır (satır sayısı DEĞİŞMEZ — HTML dosyası 103 satır kalır):

```
  Ekrandaki "deneme şeridi" metniyle uyumlu (apps/web/src/features/subscription/
  messages.ts → SUBSCRIPTION_METIN.serit.denemeBitiyor: "Deneme süreniz
  {tarih} tarihinde bitiyor.") — aynı ton, aynı CTA hedefi (/settings/abonelik/plan).
```

- `supabase/functions/trial-emails/sablon.ts:17-24` — Koşu D'de eklenen `// G103 notu: …` bloğu (sekiz satır; önündeki boş `//` satırıyla birlikte) KALKAR: anlattığı bayatlık bu koşuda gideriliyor. Dosya başındaki diğer açıklamalar (kaynak, 103 satır, backtick kaçışı) aynen kalır ve doğru olmaya devam eder.
- Bu not, HTML yorumunun İÇİNDEDİR ve gönderimden önce `doldur()` tarafından çıkarılır (`BASTAKI_YORUM`): alıcının gördüğü e-posta değişmez. `<!DOCTYPE html>` satırından itibaren şablon gövdesi, `SÜRÜM:` satırı, `KONU`, `doldur`, `htmlKacis` ve dosyanın diğer dışa aktarımları DEĞİŞMEZ.

### Kabul ölçütleri — D-1

1. `cd apps/web && npx vitest run tests/routes/settings-subscription.test.tsx tests/functions/trial-emails-sablon.test.ts tests/e2e-import-zinciri-bekcisi.test.ts tests/e2e-fikstur-deseni.test.ts` → yeşil; E1 mutasyon kanıtı raporda (ters öncelikle yeni test kırmızı, geri alınınca yeşil).
2. Yorum satırları DAHİL (depo kökünden): `grep -c "ısınma listesinde YOKTUR" apps/web/e2e/abonelik.spec.ts` → 0; `grep -c "page.getByText(" apps/web/e2e/abonelik.spec.ts` → 0; `grep -rn "settings/subscription" supabase/functions emails` → eşleşme yok; `grep -c "Deneme süren " emails/deneme-bitis.html` → 0 ve `grep -c "Deneme süren " supabase/functions/trial-emails/sablon.ts` → 0 (sondaki boşluk "süreniz" ile eşleşmeyi önler); `grep -c "G103 notu" supabase/functions/trial-emails/sablon.ts` → 0; `wc -l emails/deneme-bitis.html` → 103.
3. `cd apps/web && npx tsc --noEmit` → 0; `npx eslint tests/routes/settings-subscription.test.tsx e2e/abonelik.spec.ts` → 0; depo kökünden `npx -y deno@2.9.6 check supabase/functions/trial-emails/index.ts` → 0.
4. Opus kapısı: tam `npx vitest run` yeşil; `npm run build` 0; `db reset` → `test db` (143 dosya) → edge yeniden başlatma → TÜM e2e spec'leri (30) yeşil.
5. `git diff --name-only` ve `git --no-optional-locks status --porcelain --untracked-files=all` yalnız Kapsam D-1'in dört dosyasını gösterir; `git --no-optional-locks diff --stat -- apps/web/src` boştur.

### Kapsam — D-1

Sonnet-A: `apps/web/tests/routes/settings-subscription.test.tsx`, `apps/web/e2e/abonelik.spec.ts`. Sonnet-B: `emails/deneme-bitis.html`, `supabase/functions/trial-emails/sablon.ts`.

### Yasaklar — D-1

`apps/web/src/**` (E1 mutasyonu geçicidir ve geri alınır; koşu sonunda fark kalmaz); test dosyasında mevcut iddiaların değişmesi ya da silinmesi (yalnız ekleme); `abonelik.spec.ts` içinde yorum dışındaki her satır; e-posta şablonunun not dışındaki içeriği ve `sablon.ts`'in diğer dışa aktarımları; `emails/` altındaki diğer dosyalar; `supabase/migrations/**`, `supabase/tests/**`; `teknik-mimari.md`; yeni npm paketi. Sonnet veritabanı, e2e, `npm run build` ve tam vitest koşmaz.

### Fable kapısı — D-1

`tsc`, `lint`, `build`, `check:bundle`, tam vitest, `deno check`; commit `test(g103-d1): …`; rapor 103 §8'deki açık listesinin güncellenmesi.
