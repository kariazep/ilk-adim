# G67 — Akademik Yıl Devri — Uygulama Planı

> **For agentic workers:** Bu plan `fable-opus-sonnet` iş akışıyla dalga dalga koşulur (Opus böler → Sonnet-A ‖ Sonnet-B → Opus denetler).
> Fable kod yazmaz; her dalganın kabul ölçütleri aşağıda, Opus kanıtları yeniden üretir.

**Hedef:** Okulun eğitim yılını tek sihirbazla devretmek: yeni yıl sınıfları (kopya + düzenleme) → yaş kuralıyla terfi/mezun/sınıfsız
önerisi + elle düzeltme → önizleme/onay → tek atomik RPC ile uygulama; org-düzeyi cari yıl (`organization_settings`).
**Mimari:** Spec `docs/superpowers/specs/2026-09-17-g67-akademik-yil-devri-design.md` (K1-K4, F1-F7, §2 algoritma, §3 SQL, §4 ekran, §5 test).
**Stack:** Postgres DEFINER RPC + pgTAP · `packages/shared` saf modül · React 19 + TanStack Query + Radix `Select`/`ConfirmDialog` · Playwright.

## Küresel kısıtlar

- Migration damgaları `20260917140000` (settings) ve `20260917150000` (devir) — dizin maksimumu `20260917130000`. Üçlü `revoke` + `grant … to
  authenticated`; `service_role` grant YOK (tablolara `grant all … to service_role` prereg kalıbı gibi). Yeni tabloda RLS + `mfa_aal2_kapisi`.
- `NOT IN (select …)` yasak (coalesce fail-closed). Yaş grubu SQL deseni G66 literal'i ile BİREBİR (parite testi kapsar).
- UI metni yalnız `features/academic-year/messages.ts` (+ `features/settings/messages.ts` nav etiketi); `dark:`/ham hex/ham `<button>`/`<input>`
  yok; Badge 5 tone; `localStorage` yok; yeni npm bağımlılığı yok.
- Sonnet'ler `npm run build` koşmaz (yalnız e2e dalgasında `npx vite build`); commit atmaz.
- Denetim eylemleri katalogdan (`@shared/audit-actions`), migration literal'leri katalog testine takılmasın.

---

## Dalga A — SQL (1 koşu · `G67-A`)

**Sonnet-A — `supabase/migrations/20260917140000_g67_organization_settings.sql` (YENİ) + `supabase/tests/database/114_g67_organization_settings.sql` (YENİ).**
Spec §3.1 DDL'i birebir; `set_updated_at` trigger; RLS `organization_settings_uye_select` (`public.current_role(organization_id) is not null`);
`mfa_aal2_kapisi` (prereg kalıbı); `revoke all on table … from public, anon, authenticated; grant select … to authenticated; grant all … to
service_role`; `save_organization_settings(p_org uuid, p jsonb)` (yetki `org.settings`, biçim + ardışıklık, upsert, audit `org.settings_updated`
diff eski/yeni, dönüş `{current_academic_year}`; üçlü revoke + grant authenticated); rollback yorumu. pgTAP 114 ≥ 14 assert (spec §3.1 listesi).
**Sonnet-B — `supabase/migrations/20260917150000_g67_yil_devri.sql` (YENİ) + `supabase/tests/database/115_g67_yil_devri.sql` (YENİ) +
`packages/shared/src/audit-actions.ts` (+3 eylem) + `apps/web/src/features/audit/etiketler.ts` (`academic_year_rollover` → "Yıl devri").**
Spec §3.2 DDL + üç RPC + hata kodları; `cari_yil` türetimi SQL'de (settings satırı yoksa: `timezone('Europe/Istanbul', now())` ay ≥ 9 →
`YYYY-(YYYY+1)`); apply'de `pg_advisory_xact_lock(hashtext(organization_id::text))`; öğretmen kopyası; audit üç eylem (ad YOK). pgTAP 115 ≥ 30.
**Arayüz (Opus önceden yazar):** B, A'nın tablosuna `insert … on conflict (organization_id) do update set current_academic_year = excluded.…,
updated_by = auth.uid(), updated_at = now()` ile yazar; kolon adları spec §3.1. Katalog literal'leri: `'org.settings_updated'` (A'nın migration'ı),
`'academic_year.rolled_over'`, `'child.class_assigned'`, `'child.status_changed'` (B) — katalog testi (`tests/shared/audit-actions*.test.ts`) geçmeli.
**Kabul:** `npx -y supabase@2.116.0 db reset` temiz; `test db` TÜM dosyalar PASS (114 ≥ 14, 115 ≥ 30, 95 grant paritesi yeşil); `yas-grubu-sql-paritesi`
yeni migration literal'ini de görür (gerekirse test glob'u genişletilir — Sonnet-B); `tsc` temiz; katalog testi yeşil; `git diff --stat` yalnız 6 dosya.

> **KAPANDI 2026-09-17 — koşu `wf_a2d4413e-9da` (4 ajan, ≈ 0,88 M token, 42,2 dk, kabul tur 0). Commit `9205bbd9`.** Fable kapısı: `db reset`
> temiz · pgTAP **120 / 5769** (114 `plan(21)`, 115 `plan(70)`) · katalog/parite/audit vitest 20 · `tsc` temiz · teknik-mimari yalnız §7.2c satırı.
> Opus düşük ×4 → **A1 artıkları (Dalga B, Sonnet-A'ya eklenir):** `cari_egitim_yili(p_org)` DEFINER'da üyelik kapısı YOK (başka okulun cari yılı
> okunabilir) → `current_role(p_org) is null` ise `yetkisiz` + 115'e negatif/pozitif assert (`plan(72)`); `apply` içindeki `location_id`/`child_id`
> uuid cast'leri `invalid_text_representation` ile sarılı değil (save doğruluyor; savunma için sar) ; `save` içinde `v_keys` yeniden kullanımı +
> yanıltıcı yorum (ayrı değişken); ders: `public`'te yeni tablo `destek_yazma_bekci` statement trigger'ını ister (90 bekçisi kör tarama) — görev
> kartlarına yazılmalı (iki Sonnet de kendi buldu).

---

## Dalga B — Ortak modül + istemci veri katmanı (1 koşu · `G67-B`)

**Sonnet-A — `packages/shared/src/yil-devri.ts` (YENİ) + `apps/web/tests/shared/yil-devri.test.ts` (YENİ, ≥ 12).** Spec §2 sözleşmesi ve vektörleri;
`dagitimOner`/`yasHesapla`/`canonicalJson` yeniden kullanılır; `Date.now` yok.
**Sonnet-B — `apps/web/src/features/academic-year/api.ts`, `messages.ts`, `use-cari-yil.ts` (YENİ ×3) + tüketiciler
`features/classes/components/class-form-dialog.tsx`, `features/distribution/use-dagitim.ts`, `routes/lottery/draw.tsx` (varsayılan yıl `useCariYil`;
kura `cari + 1`) + testler `tests/features/academic-year-api.test.ts` (≥ 14), `tests/features/academic-year/use-cari-yil.test.tsx` (≥ 4) + mevcut
`use-dagitim.test.tsx`/`class-form-dialog` testlerinde hook mock'u (kanonik `importOriginal` kalıbı!).**
`ACADEMIC_YEAR_METIN` sözlüğü Dalga C'nin TÜM ekran metinlerini önceden içerir (adımlar, plan tablosu, karar seçenekleri, kilit sebepleri, önizleme,
sonuç, kart, geçmiş, hatalar 8 kod, yetkisiz, boş, düğmeler). `mapRolloverError` ortak katman (`ortakHataMetni`) ÖNCE.
**Kabul:** listelenen testler yeşil; `distribution`/`classes`/`lottery` mevcut testleri yeşil (varsayılan yıl davranışı korunur: satır yoksa
türetilmiş); `tsc`/lint; UI literal'i yalnız messages; `git diff --stat` yalnız listelenen dosyalar.

> **KAPANDI 2026-09-17 — koşu `wf_f3b75223-4db` (7 ajan, ≈ 1,29 M token, 46,4 dk, kabul tur 1). Commit `10c73492`.** Fable kapısı: `db reset` + pgTAP
> **120 / 5771** (115 `plan(72)`) · vitest 19 dosya / 421 (yil-devri 16, academic-year-api, use-cari-yil, tüketici testleri) · `tsc`/lint · build +
> bütçe 247,62 / 260 KB. Opus tur 0 RET (yüksek): `use-dagitim` cari yıl senkron efektinin "bir kez" kilidi kullanıcı eylemini ölçmüyordu → tur 1'de
> `secimiGuncelle`/`taslakAc` yollarında da kilit; düşük: uuid biçim deseni gevşekti (kapandı), spec §2 çelişkisi (Fable Rev. 1 ile kapandı). Tur 1
> bulguları: (orta → **C1, Dalga C Sonnet-B**) `class-form-dialog` `useForm` `defaultValues`'ı ilk render'da yakalar — ayar satırı geç gelirse form
> türetilmiş yılda kalır; formun dokunulmamış `academicYear` alanı `cariYil.kaynak === 'ayar'` olunca `setValue` ile güncellenir + test;
> (düşük) kura dönemi türetilmiş yol semantiği değişti → spec §4 Rev. 1 notu (bilinçli).

---

## Dalga C — Ekran (1 koşu · `G67-C`)

**Sonnet-A — `features/academic-year/components/{plan-adimi,karar-adimi,karar-satiri,onizleme-adimi,devir-sonuc-adimi}.tsx` + showcase
`routes/dev/showcase/yil-devri-section.tsx` + `showcase.tsx` (SECTIONS) + testler `tests/features/academic-year/{plan-adimi,karar-adimi}.test.tsx` (≥ 6, ≥ 8).**
**Sonnet-B — `features/academic-year/{tipler.ts,use-devir.ts}` + `components/{devir-sihirbazi,cari-yil-karti,devir-gecmisi}.tsx` +
`routes/settings/okul/egitim-yili.tsx` (YENİ) + `routes/router.tsx` (lazy rota) + `features/settings/{ayar-rotalari.ts,ayar-dizini.ts,messages.ts}` +
`routes/settings/eski-rota-yonlendirmesi.tsx` (13. yönlendirme `/settings/academic-year`) + testler `tests/features/academic-year/use-devir.test.tsx` (≥ 10),
`tests/routes/settings-egitim-yili.test.tsx` (≥ 8) + mevcut ayar bekçi testlerinin sayıları (12 → 13).**
**Arayüz (Opus önceden yazar):** `tipler.ts` (`DevirAdim`, `PlanSatiri`, `DevirDurumu`, `KararGorunumu`), `use-devir.ts` dönüş sözleşmesi, bileşen prop'ları.
Sentinel `Select` kalıbı (boş dize YASAK). `AdimPatikasi` + `ConfirmDialog` + `SettingsShell` + `KaydedilmemisUyari`.
**Kabul:** rota testi ≥ 8 (4 durum, kilit [uygulanmış devir], adım 1→2→3→4, onay metni, sonuç, yetkisiz); hook ≥ 10; bekçiler (design-guard, turkce-yerel,
h1-parite, appshell-lazy, token-showcase, ui/showcase, ayar-rotalari-bekci, ayar-gruplari, ayar-hub, use-locations-mock-bekcisi) yeşil; `localStorage` 0;
Opus `npm run build` + `check:bundle` (lazy chunk; bütçe); `git diff --stat` yalnız listelenenler.

> **KAPANDI 2026-09-17 — koşu `wf_9b683b25-326` (4 ajan, ≈ 1,07 M token, 54,8 dk, kabul tur 0). Commit `5d1b361c`.** Fable kapısı: hedefli vitest 20 dosya /
> 227 — **1 bilinen kırmızı** (`ayar-rotalari-bekci` (g): e2e `ayarlar-yonlendirme.spec.ts` 13. çifti Dalga D ekler) · `tsc`/lint · build `egitim-yili-*.js`
> 29,24 kB (gzip 7,86) · bütçe 247,74 / 260 KB · `localStorage` 0 · ham `<button>`/`<input>` 0. Opus düşük ×4: `AYAR_ROTALARI` 12 kayıt = 13 çift
> (`abonelik/destek` `altRota`); `tipler.ts` `RolloverClass` yeniden dışa aktarımı; `DevirSihirbazi` `devir` + `onVazgec` imzası (tek `useDevir` örneği,
> doğru); **taslaktan devam yalnız etiket** (`RolloverSummary` `criteria` taşımıyor → rapor 68 §5 devri: G66 D kalıbıyla `criteria` + tam geri yükleme).

---

## Dalga D — e2e (1 Sonnet · `G67-D`) + Fable görsel tur

`apps/web/e2e/yil-devri.spec.ts` (spec §5 senaryosu; `kurulum.ts` yalnız ekleme: `cocukDurumlariniGetir`, gerekirse `siniflariGetir` yıl süzgeci) +
`apps/web/e2e/ayarlar-yonlendirme.spec.ts` (12 → 13 adres). Sonnet `npx vite build && npx playwright test … yil-devri ayarlar-yonlendirme`.
Fable: 1280/375 × açık/koyu tur (sayfa, kilit, 4 adım, kilitli seçenek, önizleme, onay, sonuç, geçmiş, yetkisiz) → D-1 (kullanıcı kararı).

> **KAPANDI (yükseltildi) 2026-09-18 — koşu `wf_6629f1c7-446` (7 ajan, ≈ 1,01 M token, 42,7 dk, 3 tur RET → `yukseltildi`). Commit `83857a76`.**
> Test DOĞRU yazıldı (Opus her turda kanıtı yeniden üretti: `ayarlar-yonlendirme` 13 çift yeşil, `ayar-rotalari-bekci` 31/31, `kurulum.ts` saf ekleme
> 44/0, `messages.ts` importu Playwright'ta çözülüyor); tek kırmızı satır ÜRÜN kusuru: sonuç ekranı uygulanan yılı değil bir sonrakini gösteriyor
> (`devir-sihirbazi.tsx` `toYear` canlı roster'dan; `uygula()` sonrası `academicYearKeys.all` invalidasyonu roster'ı ilerletiyor). Sonnet assert'i
> gevşetmedi (doğru). Ek bulgular: Ağustos ayında istemci (`defaultAcademicYear`, ay ≥ 8) ile sunucu (`cari_egitim_yili`, ay ≥ 9) türetimi ayrışıyor;
> apply sonrası "Yeni yıla devret" kilidi hiç tetiklenmiyor (cari yıl ilerlediği için `uygulanmis_devir_var` false — semantik olarak yeni yıl için
> devir mümkün; not). **Fable görsel turu** (1280/375 × açık/koyu, `.playwright-mcp/g67/01-14`): B1-B8 (aşağıda D-1) — hepsi kullanıcı kararına.

---

## Dalga D-1 — Görsel tur + e2e bulguları B1-B9 (1 koşu · `G67-D1`; kullanıcı kararı "a) hepsini kapat", 2026-09-18)

**Sonnet-A (SQL + pgTAP + e2e yıl kuralı):** `20260917150000_g67_yil_devri.sql` (B1 apply `location_id` null kabul — `set_location_default` trigger'ı
varsayılan kampüsü atar; B6-sql apply başarısında aynı `from_year` kardeş taslaklar silinir; B9 `cari_egitim_yili` Ağustos kuralı `>= 8` =
`defaultAcademicYear` ile tek kural) · `115_g67_yil_devri.sql` (`plan(76)`: B1 +2, B6 +1, B9 türetim güncel) · `e2e/yil-devri.spec.ts` +
`e2e/sube-dagitimi.spec.ts` (tek yıl yardımcısı `ay >= 8`).
**Sonnet-B (istemci):** `use-devir.ts` (B2 `uygula()` güncel `devirHash` ≠ `kaydedilenHash` ya da taslak yoksa önce kaydet; B3 `sonuc = {…apply,
fromYear, toYear}` apply ÖNCESİ roster'dan; B4 `planKaynakYili` — roster cari yılı değişince ve kullanıcı düzenlemediyse plan yeniden dolar; B6 her
kaydet yolu `rollovers` invalidate; B8 tek kampüs varsayılanı) · `tipler.ts` (`sonuc` tipi) · `devir-sihirbazi.tsx` + `devir-sonuc-adimi.tsx` (B3
`sonuc.toYear`) · `onizleme-adimi.tsx` (B5 onay sonrası diyalog kapanır) · `karar-adimi.tsx` (B7 bölümler `Card` içinde) · showcase · testler
(`use-devir` +5, `karar-adimi` +1, `onizleme-adimi` YENİ ≥ 3, rota gerekirse).
**Kabul:** pgTAP tam süit PASS; vitest hedefli + bekçiler; `tsc`/lint; build + bütçe; **e2e `yil-devri` + `sube-dagitimi` + `ayarlar-yonlendirme`
üçü yeşil** (Opus koşar). Not: apply sonrası "Yeni yıla devret" kilidi cari yıl ilerlediği için tetiklenmez — yeni yıl için devir mümkün (semantik
olarak doğru; rapor 68 §5'e not, spec §4 metni Fable düzeltir).

---

> **KAPANDI 2026-09-18 — koşu `wf_7058e54d-587` (4 ajan, ≈ 0,95 M token, 43,1 dk, kabul tur 0). Commit `e2e6090e`.** Fable kapısı: pgTAP **120 / 5775**
> (115 `plan(76)`) · hedefli vitest 20 dosya / 229 · `tsc`/lint · build + bütçe 247,74 / 260 KB · headers · **e2e `yil-devri` (3,3 s) + `sube-dagitimi` +
> `ayarlar-yonlendirme` yeşil** · tam vitest 346 dosya / 6299: **2 kırmızı** (Dalga C artığı: `settings-shell.test.tsx` + `routes/settings-members.test.tsx`
> "Okul" grubunda 3 link bekliyor, 4 oldu). Opus bulguları: (orta) o 2 test → **D-2**; (orta) çok kampüslü org'da kampüssüz plan satırı `set_location_default`
> tek kampüs şartıyla dolmaz → NOT NULL ihlali (kontrolsüz hata) → **D-2**: apply null + çok kampüs → `gecersiz_girdi`, hook'ta çok kampüsta "kampüs seç"
> doğrulaması; (düşük) pgTAP 25 totolojik → **D-2**: `cari_egitim_yili(p_org, p_bugun date default null)` + gerçek assert. Engel: `public.egitim_yili(date)`
> (G24 devamsızlık şablonu) hâlâ `>= 9` — farklı amaç, rapor 68 §5 notu.

**D-2 — artıklar (1 koşu · `G67-D2`):** Sonnet-A `20260917150000` (`cari_egitim_yili(p_org uuid, p_bugun date default null)` + ACL `(uuid, date)`;
apply: `location_id` null VE org'un aktif kampüs sayısı ≠ 1 → `gecersiz_girdi`) + pgTAP 115 (25 gerçek çağrı 2026-08-01 / 2026-07-31; +1 çok kampüs null →
`gecersiz_girdi`; `plan(78)`); Sonnet-B `tests/features/settings-shell.test.tsx` + `tests/routes/settings-members.test.tsx` (4 sayfa) + `use-devir.ts`
plan doğrulaması `kampusler.length > 1 && !locationId` → `plan.dogrulama.kampusGerekli` (messages ekleme) + test.

---

> **D-2 KAPANDI 2026-09-18 — koşu `wf_01ccc020-109` (4 ajan, ≈ 0,56 M token, 18,9 dk, kabul tur 0). Commit `d04c0b8d`.** Düşük ×2 → rapor 68 §5 #6.

## Dalga E — Fable

> **KAPANDI 2026-09-18.** Tam kapı: `db reset` + pgTAP **120 / 5777** (114 `plan(21)`, 115 `plan(78)`) · vitest **346 dosya / 6301 test** (86 s) ·
> `tsc`/lint · build + bütçe 247,73 / 260 KB · headers · e2e `yil-devri` (3,2 s) + `sube-dagitimi` + `ayarlar-yonlendirme` yeşil. Rapor
> `docs/audit/68-akademik-yil-devri.md`; teknik-mimari §7.2w (YENİ), §7.3, §11.1 #37, §15.1, §19; CLAUDE.md damga `20260917150000`; yol haritası
> 8.1 KAPANDI; spec Rev. 2; hafıza `g67-akademik-yil-devri`. Push + CI kanıtı rapor 68 §4 "Bulut" satırında.


Tam kapı (vitest tam, pgTAP, build/bundle/headers, e2e) → commit → push → CI + otomatik e2e → rapor 68 → teknik-mimari §7.2w (YENİ:
`organization_settings` + `academic_year_rollovers` + RPC'ler + algoritma), §7.3 (ertelenmiş listeden `organization_settings` çıkar), §11.1 #37 ✅,
§15.1 v1.1 "akademik yıl devri" TAMAMLANDI, §19; CLAUDE.md damga `20260917150000`; yol haritası 8.1 KAPANDI; hafıza.
