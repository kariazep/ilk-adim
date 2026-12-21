# Plan 30 — Tema v2 Entegrasyonu (G30)

- **Durum:** KAPANDI (2026-08-21 kaydı) — Faz 0-7 tamamlandı; G30 serisi 2026-08-20'de
  PR #103 ile `dev`'e, PR #105 ile `main`'e (`main` = `4bdee86`) girdi, saas-deploy
  SUCCESS — Tema v2 CANLIDA. Kapanış raporu: `docs/audit/30-tema-v2.md`. (Plan yazıldığında:
  YÜRÜRLÜKTE — kullanıcı 2026-08-19'da "Başla: Faz 0'ı uygula" dedi.) Faz numaralaması,
  teslim paketinin `IMPLEMENTATION_PLAN.md` dizilimiyle (Faz 0–7) birebir hizalıdır
  (kullanıcı talebi).
- **Dal:** `feat/g30-tema-v2` (`feat/g29-hukuki-metinler` ucu `0974788` üstüne)
- **Kaynak paket:** `docs/arsiv/design-handoff-tema-v2/` — `README.md` (kapsam + kesin ölçüler),
  `IMPLEMENTATION_PLAN.md` (teslim planı Faz 0–7), `TOKENS.css` (ham token değerleri),
  `design/Anaokulu Uygulama v2.dc.html` (gezilebilir hifi prototip — kod KOPYALANMAZ)
- **Fidelity:** HIGH — renk, tipografi (Nunito/Inter/JetBrains Mono), boşluk,
  radius, gölge ve mikro-etkileşimler prototiple birebir (kullanıcı kuralı + K1).
- **Keşif tarihi:** 2026-08-19. Üç paralel keşif ajanının repo-doğrulanmış
  bulgularıyla yazıldı; her iddia dosya:satır kanıtına dayanır.
- **Yürütme modeli:** CLAUDE.md orkestrasyonu — Fable plan/rapor (kod yazmaz),
  Opus görev kartı + inceleme, Sonnet kod. **Her fazın sonunda değişen dosyalar
  özetlenir, `typecheck + build` (ve ilgili test kapıları) koşulur, kullanıcı
  onayı alınmadan sonraki faza GEÇİLMEZ** (kullanıcı kuralı). DB değişikliklerinde
  migration taslağı koda inmeden ÖNCE kullanıcıya gösterilir.
- **Bozulmayacaklar (kullanıcı kuralı):** nav ağaçları, izin anahtarları, RLS/RPC
  kapıları, `?sekme=` adresleme, messages.ts kalıpları — aynen korunur; yeni
  metinler kataloglara eklenir.

---

## KEŞİF ÇIKTISI (referans — kod öncesi tamamlandı)

### A. İzinli API'ler ve kalıplar (kanıt konumlarıyla)

**Token sistemi**
- Tek kaynak: `apps/web/src/styles/app.css` — `@theme` (satır 14–260) + `.dark`
  override (330–426). Tailwind v4; `dark:` öneki bileşende YASAK
  (`tests/design-guard.test.ts:14,46`).
- Mevcut token aileleri: `natural-*` (surface/raised/cream/border/subtle/text/
  text-secondary/text-muted/text-strong/sage/sage-light/accent/gold/hover/beige/
  on-accent/overlay), `semantic-*` (5 + danger-solid/info-text/info-border/neutral),
  `accent-*` (6 kategori çifti), `class-1..6`, `path-*` (4), `attendance-*` (4),
  `sidebar` + `sidebar-foreground` + `sidebar-item-active`, `logo-*` (5),
  `shadow-card/popover/card-hover`, `radius-md..3xl`, `spacing-touch/badge/chat/lightbox`,
  `font-sans/display/mono`, 5 kademeli tip ölçeği.
- Animasyon: `fadeIn`/`fadeInUp` keyframes + `animate-fadeIn`/`animate-fade-in-up`/
  `hover-lift`/`tabular-mono` utility'leri (`app.css:283–309`); `prefers-reduced-motion`
  kill-switch (311–317). `nabiz` YOK — yeni eklenecek.
- Tema anahtarı: `lib/theme.ts` — `Tema='acik'|'koyu'`, localStorage `anaokulu_tema`,
  mekanizma `<html>` üzerinde `.dark` sınıfı (`uygulaTema`, theme.ts:30–31).
  İlk boya: `public/theme-init.js` — sidebar hex'lerini SABİT kodlar (satır 29:
  `#020617`/`#12A150`); design-guard taramaz, token değişince ELLE senkronlanmalı.
- Prototipteki `.t-koyu` ≙ repodaki `.dark`. Yeni sınıf AÇILMAZ.

**Bileşen kütüphanesi** (`apps/web/src/components/ui/` — 42 dosya)
- `Button` (variant `primary|secondary|ghost|danger`, size `sm|md|lg`, `loading`,
  `asChild` — button.tsx:23–46), `Badge` (**tone zorunlu, kapalı 5'li** —
  badge.tsx:9; `ROZET_BICIM` sabiti :28), `Card/CardHeader/CardTitle/CardContent/
  CardFooter` (tek eksen `interactive` — card.tsx:17–21), `Input` (`error` —
  input.tsx:22), `Stat` (label/value/hint/tone(4'lü)/action; değer `tabular-mono` —
  stat.tsx:9–43), `EmptyState` (`titleAs: 'p'|'h1'` — empty-state.tsx:19),
  `SekmeCubugu<T>` (sekme-cubugu.tsx:24–31), `Skeleton` (`animate-pulse` sınıfı ~50
  rota testinin sorgu çapası — ADI DEĞİŞMEZ), `UnauthorizedState`, `AttendanceToggle`
  (h-12, DB sözleşmesi `present|absent|late|excused`), `MaskeliDeger` (fail-closed),
  `RoleBadge` (rol→accent eşlemesi role-badge.tsx:13–19), `ClassBadge`
  (**literal Record zorunlu** — dinamik `bg-class-${n}` JIT'te derlenmez,
  class-badge.tsx:8–10).
- `PageContainer` `components/layout/page-container.tsx:11` (title→`PageHeader`→
  tek `<h1>` `page-header.tsx:31`, sarmalayıcı `print:hidden`); `FullPageLoading`
  `routes/guards.tsx:15`.

**Rota/kabuk**
- Router tek dosya: `routes/router.tsx` (459 satır). Lazy yardımcı `suspended(node)`
  (:171–173); adlandırılmış export kalıbı `lazy(() => import('...').then((m) =>
  ({ default: m.X })))`.
- Guard zinciri: `RequireAuth → suspended(MfaChallengeGate) → RequireOrg →
  suspended(MfaEnrollGate) → RequireActiveSubscription → element:
  suspended(<AppShell/>)` (router.tsx:201–263). **AppShell lazy (K4-C)** —
  `tests/appshell-lazy-guard.test.ts` kaynak-metin bekçisi: router.tsx'e AppShell'e
  statik import SOKULMAZ, guard sırası DEĞİŞMEZ.
- Kabuk: `components/layout/app-shell.tsx` (+`TrialBanner`), `sidebar.tsx`
  (kategori aç/kapa localStorage `anaokulu_kapali_kategoriler`, rozetler
  `sidebar-badge.tsx` + 60sn poll sorguları sidebar.tsx:279–316, footer kullanıcı
  kartı + `ThemeToggle` :477–496), `topbar.tsx` (mobil Sheet, daralt düğmesi, okul
  adı, `KampusSecici` (>1 kampüs), Sabah/Öğle sayaçları `use-shift-counts.ts`,
  profil menüsü — zil/hızlı-eylem YOK).
- Nav: `nav-items.ts` — `NavItem {label,to,icon,izin?,end?}` + `NavKategori`;
  4 rol ağacı; yalnız yönetici ağacı `can(item.izin)` ile süzülür (sidebar.tsx:355–374).
- Metinler: özellik başına `messages.ts` (39 dosya) — `*_METIN as const` +
  `map<Feature>Error`; nav etiketleri `components/layout/messages.ts` (`NAV_METIN`).
- İzinler: `packages/shared/src/permissions.ts` (`PERMISSIONS`, `roleCan`,
  `PermissionKey`); UI'da `usePermission().can(...)`. `calendar.manage` VAR (:38).
  `summaries.view` YOK. Bazı anahtarlar SQL `role_can` aynasıdır — yeni anahtar
  DB kapısı da gerektirirse eş migration ister (permissions.ts:136–169 yorumları).
- Sekme kalıbı: `?sekme=` + `{replace:true}` — kanonik örnek
  `routes/portal/teacher.tsx:91–103`.

**Veri katmanı**
- Migration adı: `YYYYMMDDHHMMSS_snake_turkce.sql`, saat-dilimi kalıbı
  (`100000/110000/…`). En yeni: `20260824100000_varsayilan_hukuki_metinler.sql` →
  **sıradaki önek `20260825100000_`**. Başa `-- GERİ ALMA (ters sırada):` bloğu
  (kopya kaynağı: `20260824100000_…:11–17`).
- RPC kalıbı: SECURITY DEFINER + `set search_path = public` (pgcrypto çağıranlar
  `public, extensions` — `20260823120000_g27_search_path.sql:37–60`); DÖRT-KAPI
  yorumlu en yeni örnek `20260816120000_g24_uyari_rpc.sql:181–251`
  (`cancel_attendance_alert`); kapalı hata sözlüğü
  `yetkisiz|abonelik_yok|gecersiz_girdi|gecersiz_durum`; `FOR UPDATE` kilidi;
  audit anahtarı `packages/shared/src/audit-actions.ts` kapalı kataloğuna kayıt
  (testi: `apps/web/tests/shared/audit-actions.test.ts`); grant: üçlü-revoke +
  `grant execute … to authenticated` (`20260816120000_…:640–653`), `service_role`
  yalnız EF çağırıyorsa.
- `expenses`: `20260806180000_gider_sema.sql:124–152` + `location_id`
  (`20260812100000`); yazma yalnız DEFINER RPC (`save_expense`/`delete_expense`);
  özet `get_finance_summary(uuid,date,date,uuid)` (`20260812170000:115–251`).
  **`incomes` YOK; belge/dekont kolonu YOK.**
- pgTAP: `supabase/tests/database/NN_slug.sql` — en yeni `79_…` → **sıradaki `80_`**;
  izolasyon/negatif kopya kaynağı `40_expenses.sql` (532 satır, plan(60)); yeni
  üslup kuralları (K4 sahte-yeşil + UUID-önek) `79_…:20–30`.
- Grafik: `recharts` YALNIZ `features/finance/components/finans-grafikler.tsx`'te
  (satır 27–28 kuralı); renkler runtime `temaRengi()` ile token'dan.
- Takvim: `events` tablosu + RLS-doğrudan insert + `EtkinlikModal` —
  **manuel etkinlik ekleme ZATEN VAR** (`features/calendar/api.ts:110–131`,
  `routes/calendar/index.tsx:56`).
- Bildirim veri kaynakları: mazeret `fetchPendingAbsenceNotices`
  (`features/absence/api.ts:111`), uyarı `fetchAttendanceAlerts(durum='bekliyor')`,
  geciken fatura `v_dashboard_stats.overdue_invoices`, okunmamış mesaj
  `features/messages/unread.ts` → YENİDEN KULLANILIR. İzin bekleyen-sayısı ve
  eksik-rıza sorgusu YENİ.
- EF: 18 fonksiyon + `_shared` (`corsUygula` 18/18 doğrulandı); imzalı yükleme
  kalıbı `manage-child-documents` (+ `magic-bytes.ts`).

**Kapılar (CI = `.github/workflows/saas-ci.yml:35–50`)**
- `npm run lint` · `typecheck` · `test` (vitest ~3568) · `build` ·
  `check:bundle` (**260 KB gzip giriş bütçesi** — `scripts/check-bundle-budget.mjs:36`;
  lazy chunk'lar hariç) · `check:headers` · `npx supabase test db` (pgTAP).
- `tests/design-guard.test.ts` (ham hex/px/dark:/renk ailesi/bg-white/font-black/
  tracking-wide yasakları; tek allowlist: showcase `tokens-section.tsx`),
  `tests/tokens.test.ts` (palet değer kilitleri + silinen sidebar token bekçisi
  :231–236), `tests/kontrast.test.ts` (**sayısal WCAG kapısı — app.css'ten
  hesaplar**), `tests/appshell-lazy-guard.test.ts`, `tests/print-baslik.test.ts`,
  `tests/ui/showcase.test.tsx` (`SECTION_TITLES`'tan türetilir — yeni bölüm test
  düzenlemesi gerektirmez).

### B. Handoff ↔ repo çatışmaları (bağlayıcı düzeltmeler)

1. **Google Fonts KULLANILMAZ.** Handoff Faz 0 "Google Fonts ağırlıkları" der;
   repo `@fontsource-variable/{inter,nunito,jetbrains-mono}` ile self-host eder
   (`main.tsx:1–3`) ve CSP `font-src 'self' data:` Google Fonts'u engeller
   (`public/_headers:45`). Variable fontlar 400–800 aralığını zaten kapsar —
   font işi SIFIR.
2. **`lang="tr"` zaten var** (`index.html:2`). İş yok.
3. **Takvim manuel etkinlik ekleme zaten var** — handoff Faz 5/1 kalemi görsel
   pariteye küçülür (Faz 4'te ele alınır).
4. **Login rol seçici zaten var** (`GIRIS_ROL_KARTLARI`, iki adımlı tek sütun) —
   iş "sıfırdan" değil, iki sütunlu v2 düzenine dönüştürmedir.
5. **Palet çatışması:** TOKENS.css bazı değerlerde G17/G28'de bilinçli düzeltilen
   erişilebilirlik değerlerini geri sarar → K1 kararı: bire-bir uygulanır,
   gevşetilen kontrast assert'leri raporda listelenir. Somut liste:
   - `--warn #E65100` → repo `#BF360C` (eski değer 3.46:1 AA-altı, app.css:95–98)
   - dark `--border #22302A` → repo `#5E7467` (kart-üstü ≥3:1 kapısı,
     kontrast.test.ts:94)
   - `--sbact #586B4D` → repo türetilmiş `#4B7C65` (fg %20 alfa harmanı kanıtı,
     kontrast.test.ts:213)
   - gölge mürekkebi `rgba(22,36,28,…)` → tokens.test.ts:294–299 bu değeri
     AÇIKÇA yasaklar (`rgb(13 38 26` zorunlu) — yasak kaldırılacak
   - `--c2 #B45309` → repo `#92400E` (G17 T33: /10 kompozitte 4.39:1)
   - dark durum renkleri/`--dangbg` benzer şekilde sayısal kapılara tabidir.
6. **Silinen sidebar token adları geri GELMEZ:** `sidebar-muted/item/item-hover/
   hairline` adları tokens.test.ts:231–236 ile yasak; alt-yüzeyler
   `sidebar-foreground/N` opaklık sınıflarıyla yazılır. v2'nin dark solid değerleri
   (`#0F172A` vb.) gerekirse FARKLI adla token açılır ve bekçi bilinçli güncellenir.
7. **TOKENS.css tam küme DEĞİLDİR:** repoda olup v2'de olmayan token'lar
   (class-5/6, path-*, attendance-*, semantic-neutral/danger-solid/info-text/
   info-border, spacing-*, radius-*, natural-hover/beige/overlay, logo-*)
   canlı bileşenlerce kullanılır — SİLİNMEZ; yeni palete uyumlu değerlerle
   güncellenir (class-5/6 ve path-* için v2 ailesinden türetme).
8. **Topbar'a H1 TAŞINMAZ** — K4 kararı: topbar aktif nav etiketini h1 OLMAYAN
   dekoratif metin olarak gösterir; ekran içi H1 (`PageContainer`) ve print
   sözleşmesi aynen kalır.
9. **`SECTION_TITLES` diye bir sabit repoda yok** (yalnız showcase'te bölüm
   listesi var) — handoff'un ima ettiği merkezi başlık kaynağı aranmaz.
10. **Dekont onay akışı repoda hiç yok** (tablo/ekran/parent-upload sıfır) —
    K2 kararıyla Faz 5/B'de tam özellik olarak yapılır.
11. **Rapor arşivi rotası yok** — prototipte var; Faz 4 parite turunda küçük yeni
    ekran olarak ele alınır (mevcut `reports/view.tsx` sorgularıyla, yeni DB işi yok).

### C. Anti-pattern korkulukları (TÜM fazlarda geçerli)

- Prototip HTML'inden kod KOPYALANMAZ; yalnız görsel referans.
- Bileşen içine ham hex/px YAZILMAZ (design-guard); `dark:` öneki YASAK.
- Yeni npm paketi YOK (recharts/lucide/radix mevcut yeterli); recharts importu
  `finans-grafikler.tsx` dışına ÇIKMAZ — pano mini-grafikleri saf div/CSS bar.
- `router.tsx`/`guards.tsx`'e AppShell'e veya ekranlara statik import EKLENMEZ
  (appshell-lazy-guard + 260 KB giriş bütçesi).
- `Badge` tone'ları genişletilmez; kategori/kimlik etiketi semantic tone ALMAZ
  (accent pill kuralı). `Stat`/`Badge` kapalı birlikleri korunur.
- `animate-pulse` sınıf adı ve `Skeleton` yapısı değişmez (test çapası).
- Veritabanı enum/slug değerleri DEĞİŞMEZ; etiketler label map ile.
- Yeni arayüz metni koda gömülmez → ilgili `*_METIN` kataloğuna.
- `theme-init.js` sidebar hex'i, `--color-sidebar` değişirse AYNI committe güncellenir.
- Migration'da `create or replace` yerine gerekiyorsa `alter function … set …`
  (hosted auto-grant tuzağı — `20260823120000_g27_search_path.sql` dersi).
- Ekran 4 durumu (yükleniyor/boş/hata/yetkisiz) her yeni/yeniden-giydirilen
  ekranda korunur.

---

## KARARLAR (kullanıcı, 2026-08-19 — bağlayıcı)

- **K1 — Palet: PROTOTİP BİRE-BİR.** TOKENS.css hex'leri aynen uygulanır.
  `tokens.test.ts` VE `kontrast.test.ts` beklentileri yeni değerlere göre
  güncellenir; bir v2 değeri sayısal eşiği geçemiyorsa ilgili assert'in eşiği/
  değeri bilinçli gevşetilir ve **her gevşetme `docs/audit/30-tema-v2.md`'de
  "AA-altı kombinasyon" listesine yazılır** (bilinen adaylar: B.5 listesi).
  Kontrast testinin v2 değerleriyle ZATEN geçen assert'leri aynen korunur —
  toptan silme yok, yalnız nokta güncellemesi. `kontrast.test.ts` bundan böyle
  yeni paletin spec-kilidi olarak yaşar.
  **K1-istisna (kullanıcı, 2026-08-19, Faz 0 incelemesi sonrası — iki kalem):**
  (a) açık tema `sidebar` tonu, v2 hue'su korunarak beyaz 12px nav metni
  ≥4.5:1 verecek kadar (en az miktarda) koyulaştırılır; `theme-init.js` +
  `index.html` theme-color AYNI committe senkronlanır; (b) açık
  `semantic-warning` G17 değeri `#BF360C`'de kalır (v2 `#E65100` uygulanmaz).
  İlgili test/showcase/teknik-mimari kayıtları güncellenir; bu iki kalem
  AA-altı listesinde "istisna uygulandı" notuyla yer alır.
- **K2 — Dekont onay akışı: TAM ÖZELLİK bu seride.** Veli dekont yükleme +
  muhasebeci onay kuyruğu Faz 5/B'ye girer. Faz 3'teki muhasebeci panosunun
  dekont bloğu Faz 3'te boş-durum iskeletiyle kurulur, Faz 5/B'de gerçek
  veriye bağlanır.
- **K3 — Rol Özetleri: ONAY** (handoff'un "Faz 2 Rol Özetleri ↔ Öğretmen Odası"
  ve "Faz 6 rota adları" karar noktaları böylece kapandı). `/ozet/ogretmen` +
  `/ozet/veli`, yeni anahtar `summaries.view: ['owner','admin']` (yalnız UI
  kapısı; veri mevcut RLS-süzgeçli okumalardan). Sidebar footer "Rol Özetleri"
  satırı; "Öğretmen Odası" (`/portal/teacher`) olduğu gibi kalır.
- **K5 — Veli ön-kayıt public akışı: BU SERİDE (kullanıcı, 2026-08-19, Faz 1
  sonrası).** Prototipin varsaydığı ama repoda olmayan veli ön-kayıt public
  akışı Faz 5/C olarak eklenir (public form → kura başvurusu; Turnstile +
  RLS/RPC tasarımı görev kartında keşifle netleşir). Login sol panelindeki
  "ön kayıt başvurunuzu" cümlesi Faz 5/C tamamlanınca gerçek bağlantıya döner.
  Faz 1'deki iki AA-altı marka kalemi (altın yıl etiketi 1.92, çip metni 3.89)
  kullanıcı kararıyla KAYITLI kalır — istisna uygulanmaz.
- **K4 — Topbar başlığı: GÖRSEL BAŞLIK.** Topbar, aktif rotanın nav etiketini
  h1 OLMAYAN dekoratif metin (`<p>`/`<span>`) olarak gösterir; ekran içi H1
  (`PageContainer`) ve print sözleşmesi aynen kalır. Başlık kaynağı: nav
  ağaçlarında `ogeAktifMi` (sidebar.tsx:136–160) eşleşen öğenin `label`'ı;
  eşleşme yoksa boş bırakılır (uydurma başlık üretme). Aynı metnin iki kez
  görünmesi kullanıcı kararıyla kabul edildi.

Ön-çözülmüş küçük kararlar (itiraz yoksa böyle uygulanır): `.dark` korunur
(`.t-koyu` alınmaz); fontsource korunur; class-5/6 ve path-* türetilir, silinmez;
bildirim sayıları tek `get_pending_counts(p_org uuid, p_location uuid)` DEFINER
RPC'siyle (rol-bazlı içerik, 60sn poll — sidebar rozet kalıbı) sunulur;
`docs/arsiv/design-handoff-tema-v2/` klasörü dalda commit edilir (referans).

---

## Faz 0 — Token katmanı ve global taban

**Amaç (handoff Faz 0):** TOKENS.css değerlerini mevcut token ADLARINA eşleyerek
`app.css`'i yeni palete geçirmek; global davranışları (focus, selection,
scrollbar, spinner, nabiz) eklemek. Görsel dilin temeli; ekran işi YOK.
Handoff'un "Google Fonts" ve "lang=tr" kalemleri B.1/B.2 gereği DÜŞTÜ.

**Kapsam:** `apps/web/src/styles/app.css`, `public/theme-init.js`,
`tests/tokens.test.ts`, `tests/kontrast.test.ts`,
`routes/dev/showcase/tokens-section.tsx`, `teknik-mimari.md` §9 (değer senkonu).

**Görevler:**
1. Eşleme tablosunu uygula (A'daki ad envanteri × TOKENS.css değerleri):
   birebir aynı olanlar (sage/accent/dark-sidebar seti/accent-* aileleri/…)
   DOKUNULMAZ; değişenler (`surface #F4FAF6`, `cream #FAF8F5`,
   `border/subtle #DCEAE0`, `text-strong #16241C`, `gold #DF9A28`, sidebar
   `#12A150`, dark raised/cream, dark class-1/2/4, gölgeler…) TOKENS.css
   değerleriyle BİRE-BİR güncellenir (K1).
2. Yeni token'lar: `natural-accent-bg`, `natural-gold-bg`, `class-N-bg`
   (literal 6'lı), `hero-grad-1/2`; sidebar alt-yüzeyleri için B.6 kuralı.
3. `@keyframes nabiz` + `animate-nabiz` utility; `::selection`, focus halkası
   (`border-color accent + 0 0 0 3px accentbg` — input/select/textarea),
   9px scrollbar, number-spinner gizleme, placeholder opaklığı —
   `@layer base`/`@utility` içinde, reduced-motion kapsamına dahil.
4. `theme-init.js:29` sidebar hex'lerini yeni değerlerle senkronla.
5. `tokens.test.ts` beklenen değerlerini yeni palete taşı (silinen-token bekçisi
   :231–236 KORUNUR); `kontrast.test.ts` assert'lerini v2 değerlerine göre
   nokta-güncelle (K1: geçemeyen eşikler gevşetilir, HER gevşetme kapanış
   raporundaki AA-altı listesine işlenir; geçenler aynen kalır).
6. Showcase `tokens-section.tsx` tablosunu güncelle; `duzen`/`imza` bölümleri
   görsel kontrol.

**Doğrulama:** vitest (tokens + kontrast + design-guard yeşil) · typecheck ·
build + check:bundle · `/dev/showcase` açık+koyu ekran görüntüsü ·
theme-init/app.css sidebar değeri grep-eşit · değişen dosya özeti kullanıcıya.

**Yasaklar:** token SİLME yok; `attendance-*`/`path-*`/`semantic-danger-solid`
override edilmeyenler listesi (app.css yorumları) korunur.

## Faz 1 — Giriş + public akışlar

**Amaç (handoff Faz 1):** README §Ekranlar/1'in tamamı: iki sütunlu login (sol
marka paneli: gradyan+doku+canlı çip+4 adımlı "Nasıl çalışır?" zaman çizgisi +
ön kayıt bağlantısı; sağ: Kurucu büyük kart + 2×2 rol gridi, şifre göster/gizle,
beni hatırla, rol-renkli buton, "Kura Tutanağı Doğrula" → `/dogrula`, güven
şeridi) + şifre sıfırlama/kayıt/davet/onboarding/404/abonelik-doldu ekranlarının
aynı dile çekilmesi + public sayfalara tema düğmesi.

**Kapsam:** `routes/auth/login.tsx`, `components/layout/auth-layout.tsx`,
`features/auth/giris-rolleri.ts` (+messages), `routes/dogrula.tsx`,
`register/forgot/reset/verify/invite`, `routes/onboarding.tsx`,
`routes/not-found.tsx`, `routes/subscription-expired.tsx`.

**Notlar:** Rol seçici mevcut iki-adımlı akıştan v2 düzenine evrilir; rol yalnız
görsel ön-seçimdir (login.tsx:37–41 sözleşmesi korunur). Turnstile widget'ı ve
`RedirectIfAuth` zinciri aynen kalır. Login eager'dır (router.tsx:182) — sol
panel SVG/doku maliyeti giriş bütçesine girer; doku inline-SVG data-URI küçük
tutulur, bütçe aşımında doku lazy bileşene alınır.

**Doğrulama:** vitest auth testleri · typecheck · build + check:bundle (login
eager!) · açık+koyu + 360px/768px/1280px görsel tur · klavye odak halkası ·
"Beni hatırla" yalnız UI-tercihiyse davranışı görev kartında netleştir (oturum
kalıcılığına DOKUNMA) · değişen dosya özeti kullanıcıya.

## Faz 2 — Kabuk: sidebar + topbar + bildirim zili + "+ Yeni"

**Amaç (handoff Faz 2):** README §Ekranlar/2. Sidebar v2 görsel dili (parlak
yeşil / dark lacivert — dark seti zaten bugünkü değerler; kategori başlıkları
10px uppercase, aktif öğe, okul adı Nunito 2 satır, footer "Rol Özetleri"
satırı [K3 — link Faz 6'da canlanır]); topbar'a bildirim zili (rol-bazlı
satırlar + sayaç + derin bağlantı), "+ Yeni" hızlı eylem menüsü (staff) ve K4
görsel başlığı.

**Kapsam:** `components/layout/sidebar.tsx`, `topbar.tsx`, `app-shell.tsx`,
`layout/messages.ts`, YENİ `components/layout/notification-bell.tsx` +
`quick-actions.tsx` + `features/notifications/api.ts`; DB: YENİ
`get_pending_counts` RPC migration'ı (`20260825100000_g30_bildirim_sayaclari.sql`)
+ pgTAP `80_g30_bildirim_sayaclari.sql`. **Migration taslağı önce kullanıcıya.**

**Görevler:**
1. Zil verisi: `get_pending_counts(p_org, p_location)` — SECURITY DEFINER,
   dört-kapı kalıbı (kopya: `20260816120000_g24_uyari_rpc.sql:181–251`),
   rol-bazlı jsonb döner (owner/admin: bekleyen mazeret + izin + uyarı + geciken
   fatura + eksik rıza; teacher: kendi sınıf kalemleri; accounting: finans
   kalemleri; parent: veli kalemleri). Yalnız SAYI döner — satır listeleri
   mevcut feature sorgularından. Grant üçlü-revoke kalıbı; audit GEREKMEZ (okuma).
2. Zil UI: `DropdownMenu` tabanlı; satır → derin bağlantı (`/attendance/alerts`,
   `/leave`, `/settings/privacy`, `/fees` …); sayaç rozeti `SidebarBadge`
   kalıbı; 60sn poll (`sidebar.tsx:279–306` örneği).
3. "+ Yeni": `can()` süzgeçli menü → `/children/new`, `/announcements/new`,
   `/reports/new`, `/staff`.
4. Topbar görsel başlık (K4): aktif rotanın nav etiketi h1 OLMAYAN metin
   olarak; kaynak `ogeAktifMi` eşleşmesi, eşleşme yoksa boş.
5. Nav ağaçları DEĞİŞMEZ (G15 hizası); yalnız görsel.

**Doğrulama:** pgTAP 80 (izolasyon + rol negatifleri + pozitif ikizleri, K4
sahte-yeşil kuralı) · vitest kabuk testleri · appshell-lazy-guard yeşil ·
typecheck · build + check:bundle (zil AppShell chunk'ında kalır — router'a
statik import yok) · dört rolde görsel tur · değişen dosya özeti kullanıcıya.

## Faz 3 — Rol panoları (dashboard 5 varyant)

**Amaç (handoff Faz 3):** README §Ekranlar/3. `routes/dashboard.tsx` tek bileşen
+ rol dalları yapısı KORUNARAK beş varyant: Kurucu (mor rol-gradyan banner,
tıklanır 4 stat, kura geri sayımı [gerçek `events`/kura tarihinden], Dikkat
Gerektirenler → derin bağlantı, gelir-gider mini grafiği, genişleyen başvuru
satırı); Yönetici (turuncu banner, Bugünkü Görevler checklist'i, Günün Akışı
"ŞİMDİ", Kura Hazırlığı, servis şeridi, haftalık trend barları); Muhasebeci
Finans Paneli (tahsilat özeti + gecikenler + kategori kırılımı + hızlı
bağlantılar + "Bekleyen Dekontlar" bloğu — bu fazda boş-durum İSKELETİ,
Faz 5/B'de gerçek veriye bağlanır [K2]); Öğretmen (mevcut yoklama-odaklı yapı
v2 diliyle); Veli (çocuk künyesi + bugünkü durum + kart seti).

**Kapsam:** `routes/dashboard.tsx`, `features/dashboard/*` (yeni bileşenler
`components/` altına), `features/dashboard/messages.ts`.

**Notlar:** Mini grafikler saf CSS bar (`title` tooltip) — recharts YOK.
"Bugünkü Görevler" işaret durumu localStorage (org+gün anahtarı) — DB işi yok.
Veri: mevcut `v_dashboard_stats`, `fetchPendingAbsenceNotices`,
`fetchAttendanceAlerts`, `get_finance_summary`, `useEtkinlikler` +
Faz 2'nin `get_pending_counts`'u. Yeni migration BEKLENMİYOR; gerekirse önce
kullanıcıya taslak sunulur.

**Doğrulama:** vitest dashboard testleri (4 durum × 5 rol) · typecheck · build ·
görsel tur 5 rol × 2 tema · değişen dosya özeti kullanıcıya.

## Faz 4 — Ekran paritesi (mevcut rotalar, 4 parti)

**Amaç (handoff Faz 4):** Mevcut ekranları v2 görsel diline çekmek (kart/tablo
başlığı 10.5px uppercase cream zemin/rozet/boş durum/buton kalıpları). Yapısal
değişiklik yok; her ekranda prototiple yan-yana karşılaştırma.

**Partiler** (her parti ayrı görev kartı + Opus incelemesi):
- **4a Öğrenci-takip:** children (liste/form/detay), classes (+detay), attendance
  (+history+alerts), reports (new/view + YENİ küçük arşiv görünümü — mevcut
  sorgularla, rota kararı görev kartında), health, documents.
- **4b İletişim/portal:** announcements, messages, calendar (yalnız görsel —
  işlev var), assistant, portal/teacher (7 sekme), portal/parent (kart seti +
  `#çıpa` doğrulaması — `#onaylar`/`#gunluk-akis`/`#mesajlar` id'leri keşifte
  DOĞRULANAMADI, bu partide kontrol edilip eksikse eklenir).
- **4c Muhasebe/operasyon:** fees (+plans), finance/analytics, reminders, staff,
  leave, transport, lottery (applications/draw/results) + `/dogrula` (Faz 1'de
  giydirildiyse atla).
- **4d Ayarlar+kalanlar:** settings 8 sekme, onboarding (Faz 1'den kalan),
  platform-admin, 404/subscription-expired rötuşları.

**Doğrulama (her parti):** ilgili vitest paketleri · design-guard · typecheck ·
build · görsel tur açık+koyu · `?sekme=`/çıpa adresleme bozulmadı kanıtı ·
değişen dosya özeti kullanıcıya.

## ARA GÖREV — Veli UI/UX & RBAC denetimi + refactoring (kullanıcı, 2026-08-19, Faz 4b sonrası)

Kullanıcı, veli portalının tek-sayfa 18-kart düzenini karışık/göz yorucu buldu
ve kapsamlı denetim istedi (verdiği prompt bağlayıcı): navigasyon/menü
mimarisi, RBAC/rol sızıntısı, özet-kart dönüşümleri, tablo/metin/tema
tutarlılığı. Çıktı: 5 bölümlü yapılandırılmış rapor (kritik bulgular + menü
matrisi + dönüşüm planı + refactoring yol haritası + 3 stratejik öneri) →
`docs/audit/30-veli-ux-denetimi.md`. Rapor sunulduktan sonra refactoring
başlangıç noktası KULLANICIYLA kararlaştırılır; onaysız uygulama yok.
4b'nin ÖNEMLİ-1 bulgusu (18 kart başlığının Nunito dönüşümü) bu göreve
devredildi. Faz 4c/4d bu görevin ARDINDAN sürer.

**Kararlar (kullanıcı, 2026-08-19, rapor sonrası):**
- **ALT-ROTA modeli** (rapor önerisi `?sekme=` REDDEDİLDİ): her sekme
  `/portal/parent/<ad>` gerçek alt-rotası olur (index = "Bugün"). Bu görev
  özelinde `router.tsx` dondurması KALKAR — ancak appshell-lazy-guard'ın
  gerçek kısıtları (app-shell'e statik import yasağı, guard zinciri sırası,
  `suspended(lazy())` kalıbı) aynen korunur; yalnız parent rotasına çocuk
  rotalar eklenir.
- Başlangıç **P1** (iskelet + Bugün özeti); P2-P5 sırayla, her aşama sonunda
  kullanıcı onayı.
- Menü adları TOPLU ONAYLI: Aidat→Ödemeler, Gelişim & Karne→Gelişim
  Raporları, İlaç Takibi→Sağlık, Mazeret Bildir→Devamsızlık & Mazeret;
  Duyurular menüye eklenir; iki "Yakında" kartı KALDIRILIR (silme onayı
  verildi).

**DB süreç kuralı (kullanıcı):** Migration ve EF taslakları koda inmeden ÖNCE
kullanıcıya gösterilir, onay alınır, sonra uygulanır. Prod'a uygulama YOK
(yalnız Actions).

### 5/A — Gelir-Gider Pro (handoff Faz 5/2)

**Amaç:** `incomes` tablosu (Bağış/Kermes-OAB/Etkinlik/Kira-diğer + otomatik
Aidat kalemi özetten), gelir VE giderde zorunlu belge alanları
(`belge_turu: fatura|makbuz|dekont` + `belge_no`), analitik ekranında kategori
kırılımı + gelir girişi formu.

**Kapsam:** YENİ migration'lar (`20260825110000_g30_gelir_sema.sql`,
`20260825120000_g30_gider_belge.sql` — sıra/önek fiilî dizilime göre kayar),
pgTAP `81_g30_gelir.sql` (+`82` gider-belge), `packages/shared/src/finance.ts`
(zod + tipler), `features/finance/api.ts` + bileşenler + messages,
`routes/finance/analytics.tsx`, `audit-actions.ts` (+`income.saved`/`income.deleted`).

**Görevler:**
1. `incomes`: `expenses` DDL'i birebir kalıp (`20260806180000:124–152`) +
   `location_id not null` + `set_location_default` trigger'ı + kategori CHECK
   (yeni slug seti — DB slug'ları mevcut gelenekte: örn. `bagis`,`kermes-oab`,
   `etkinlik`,`kira-diger` — görev kartında sabitlenir) + belge kolonları
   (`document_type` CHECK + `document_no text not null`). SELECT-only grant +
   RLS `expense.manage` kalıbı; yazma DEFINER RPC `save_income`/`delete_income`
   (dört-kapı, kopya `g24_uyari_rpc`).
2. `expenses`'e belge kolonları: mevcut satırlar için nullable + yeni girişte
   zorunlu (RPC kapısı) — geriye dönük doldurma YOK (rollback notu başlıkta).
   `save_expense` yeni gövdeyle yeniden tanımlanır (en son gövde
   `20260812120000` tabanı; **rol asimetrisi düzeltmesi:** literal
   `('owner','admin')` → `role_can(…, 'expense.manage')` — accounting'i
   permissions.ts:127 ile hizalar; görev kartında ayrı madde + pgTAP pozitifi).
3. `get_finance_summary` genişletmesi: gelir kategori kırılımı (`incomes` +
   aidat otomatik kalemi) — ORAN KURALI (0–100 puan) korunur.
4. UI: analitik ekranına "Gelir Ekle" formu (gider formu ikizi), kategori
   kırılım grafiği `finans-grafikler.tsx` İÇİNDE genişler (recharts kuralı),
   hatalı giriş uyarıları `mapFinanceError` sözlüğüyle.

### 5/B — Dekont onay akışı (K2: tam özellik)

**Amaç:** Veli, aidat ödemesine dekont (PDF/JPG/PNG/WebP) yükler; muhasebeci
onay kuyruğunda Onayla/Reddet (ret notu zorunlu); onay `record_payment`'a
bağlanır; muhasebeci panosundaki "Bekleyen Dekontlar" bloğu (Faz 3 iskeleti)
canlanır. Veli aidat kartında dekont durumu rozeti görünür.

**Kapsam:** YENİ migration `20260825130000_g30_dekont_sema.sql` — tablo
`payment_receipts` (`organization_id` İLK kolon, `invoice_id`, `file_path`,
`status: bekliyor|onaylandi|reddedildi`, `resolution_note`, `resolved_by/at`,
`location_id not null` + trigger, soft-delete); RLS SELECT (veli kendi çocuğu,
muhasebe `fees.manage`); yazma DEFINER RPC'ler `submit_payment_receipt` /
`resolve_payment_receipt` (dört-kapı; durum makinesi kopya kaynağı
`resolve_absence_notice` — `20260806110000_mazeret_sema.sql:243–373`); audit
`receipt.submitted`/`receipt.resolved` (+ katalog kaydı). YENİ EF
`manage-payment-receipts` — imzalı yükleme kalıbı `manage-child-documents`
ikizi (`_shared/magic-bytes.ts`, `corsUygula`, `documents` bucket MIME seti
`20260823110000_g27_bucket_mime.sql:97` zaten uygun). pgTAP `83_g30_dekont.sql`.
UI: `features/parent-portal/components/aidat-karti.tsx` (yükleme),
`features/fees/` onay kuyruğu bileşeni + `routes/fees/index.tsx` sekmesi
(`?sekme=` kalıbı), dashboard muhasebeci bloğu bağlanır, bildirim ziline
`bekleyen dekont` sayısı (`get_pending_counts` genişletmesi — Faz 2 RPC'sine
ek migration).

### 5/D — Kura planlanan-tarih + dashboard geri sayımı (kullanıcı kararı 2026-08-19, Faz 3 sonrası)

`lotteries`'e planlanan çekiliş tarihi kolonu (migration, taslak-önce kuralı) +
kura ekranında tarih girişi + Kurucu panosundaki "Kura Durumu" şeridinin
gerçek geri sayıma yükseltilmesi. Not (Faz 3 kaydı): veli dashboard dalı
kullanıcı onayıyla SİLİNDİ (RequireStaff redirect'i nedeniyle canlıda
erişilemezdi — G12 emsali); haftalık trend view'i devir listesinde ayrı
görev adayı.

### 5/C — Veli ön-kayıt public akışı (K5)

**Amaç:** Public (girişsiz) veli ön-kayıt formu → kura başvurusu oluşturma;
login sol panelindeki "ön kayıt başvurunuzu" cümlesi bu akışa bağlanır.

**Kapsam (görev kartında keşifle netleşir):** Mevcut kura başvuru veri modeli
(`lottery/applications` ekranının okuduğu tablo/RPC'ler) incelenir; public
INSERT asla doğrudan RLS ile açılmaz — Turnstile korumalı Edge Function
(corsUygula + rate-limit `_shared/rate-limit.ts`) → DEFINER RPC (dört-kapı,
org/dönem doğrulama, idempotency) kalıbı. Yeni public rota (örn.
`/on-kayit/:orgSlug?` — rota adı kartta sabitlenir), AuthSplitLayout/kendi
kabuğu, 4 durum, başarı ekranında başvuru takip kodu. Migration + pgTAP
taslak-önce kuralına tabi. KVKK aydınlatma metni bağlantısı (legal_texts
G29 altyapısı) form altında zorunlu.

**Doğrulama (5/A + 5/B + 5/C):** pgTAP 81/82/83 (izolasyon negatifleri + üç/dört-kapı
negatif+pozitif ikizleri + audit diff eşitliği + dekont durum-makinesi
negatifleri: bekliyor-dışı çöz, ret notsuz, çapraz-org) · vitest finance/fees/
parent-portal · typecheck · build · `supabase test db` yerel · tarayıcı duman:
gelir gir → özet değişir; veli dekont yükle → muhasebeci kuyruğunda gör →
onayla → ödeme kaydı + rozet değişimi · değişen dosya özeti kullanıcıya.

## Faz 6 — Rol Özet Raporları (K3)

**Amaç (handoff Faz 6):** `/ozet/ogretmen` + `/ozet/veli` (owner/admin): rapor
yazım durumu, sınıf bazlı ilerleme, veli etkileşim yüzdeleri, bekleyen
dekontlar, sorun/aksiyon listeleri — rapor düzeninde salt-okunur özetler.

**Kapsam:** YENİ `routes/ozet/ogretmen.tsx` + `veli.tsx` (suspended+lazy,
RequireStaff altı), `features/summaries/*` (api+messages+bileşenler),
`permissions.ts` (+`summaries.view`), sidebar footer satırı bağlantısı
(Faz 2'de yer açıldı), router.tsx (+2 rota).

**Veri:** yeni tablo YOK; mevcut RLS-süzgeçli okumalar + `v_dashboard_stats`
ailesi. Sunucu tarafı gerekirse INVOKER view migration'ı (taslak-önce kuralı).

**Doğrulama:** vitest (4 durum + yetkisiz: teacher/parent/accounting
`UnauthorizedState`) · typecheck · build (rota lazy kanıtı) · görsel tur ·
değişen dosya özeti kullanıcıya.

## Faz 7 — QA + kapanış doğrulaması

1. Anti-pattern süpürmesi (grep): `#[0-9a-fA-F]{6}` src'de (allowlist hariç) ·
   `dark:` · `\[\d+px\]` · `from 'recharts'` (tek dosya) · `fonts.googleapis` —
   hepsi design-guard/testlerle zaten kilitli, elle teyit.
2. Tam kapı seti: `lint + typecheck + vitest + build + check:bundle +
   check:headers + supabase test db` — çıktılar rapora.
3. Görsel tur: 5 rol × 2 tema × 3 kırılım; klavye odak turu; İ/i uppercase
   kontrolü; `tr-TR` tarih/para.
4. Playwright görsel kapı (G28'deki açık+koyu koşusu tekrarı).
5. Kapanış raporu `docs/audit/30-tema-v2.md`: K1 AA-altı kombinasyon listesi
   (gevşetilen her kontrast assert'i), prototipten bilinçli sapmalar (topbar
   başlığı h1 değil; Google Fonts yerine fontsource), kapsam dışı bulgular,
   devir maddeleri.
6. `teknik-mimari.md` §9 token değerleri + yeni özellik bölümleri güncellenir
   (doküman tek doğru kaynak kuralı).

---

## Süreç özeti

- Her faz: Opus görev kartı → Sonnet kod → Opus inceleme → Fable raporu
  (değişen dosyalar + typecheck/build çıktısı) → **kullanıcı onayı** → sonraki
  faz. En fazla 3 eşzamanlı ajan.
- Commitler yerel, Türkçe gövde, tip `feat|fix|docs|test|refactor|chore`,
  trailer `Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>`. Push/PR yok
  (aşama kapanışında toplu).
- `frontend-design` skill'i tüm UI fazlarında devrede.
- Faz sırası: 0 → 1/2 (ayrı dosya kümeleri, gerekirse paralel) → 3 → 4a–4d →
  5 → 6 → 7. Migration önekleri fiilî sıraya göre atanır.
