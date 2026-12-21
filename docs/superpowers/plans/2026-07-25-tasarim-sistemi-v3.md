# Tasarım Sistemi Göçü V3 (Yönetici Yüzeyi + Kapanış) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Kalan 74 göçmemiş dosyayı (37.686 satır; 1.291 mikro-font, 521 `dark:` çifti, 123 elle rozet) tasarım sistemine taşı, aksan token ailesini aç, design-guard'ı `src/**`'a genişlet ve dalga T göçünü KAPAT.

**Architecture:** V2 ile aynı mekanik göç kuralları (a–e + bağlam kuralı), ancak dosya-başına değil KÜME-başına görevler (menü kümeleri). Yeni altyapı: `@custom-variant dark` (tema düğmesi kopukluğu biter) + `--color-accent-purple/orange/pink` token ailesi (kullanıcı kararı 2026-07-25: "Aksan token ailesi aç"). TelemetryMonitor yalnız tipografi temizliği alır (kullanıcı kararı: renk göçü Sentry kararına kadar yapılmaz). Kapanışta guard listesi `src/**` olur.

**Tech Stack:** React 19 + Vite + TS, Tailwind v4 `@theme` token'ları, vitest (`test:ui` jsdom + design-guard), Playwright (screenshot + e2e), `Badge` primitifi.

**Envanter kaynağı:** 2026-07-25 workflow envanteri (10 ajan, HEAD 1a1f993). Görev tablolarındaki sayılar o envanterden; implementer görev başında KENDİ grep'iyle yeniden doğrular (sapma varsa rapora yazar, işi durdurmaz).

## Global Constraints

- Dal: `claude/preschool-security-audit-oo0pkj`; push serbest, merge yok (PR #66 kapandı — V3 push'ları için kapanışta YENİ PR açılır). Commit Türkçe + `Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>`.
- **STYLE_GUIDE (docs/arsiv/eski-uygulama/STYLE_GUIDE.md) tam bağlayıcı:** 12px taban; 5 ölçek sınıfı (`text-caption/body/subtitle/title/display`); ağırlık 400/600 (+700 yalnız title/display; caption'da `font-bold` YASAK); rozet yalnız `<Badge tone icon? dense?>`; uppercase+tracking+mikro-font üçlüsü yasak; ham slate/gray/stone/sky/indigo/purple + `dark:` çifti yasak; emerald/rose/amber BAĞLAM kuralı (DURUM→`semantic-success/danger/warning`; MARKA/CTA→`natural-sage*/natural-accent`; hover-only indigo istisnası kalır).
- **Göç kuralları (a–e):** (a) i18n metnine dokunma · (b) 12px-altı → `text-caption`, dokunulan satırda `text-xs` de caption'a · (c) rozet-görünümlü → `Badge` veya caption-başlık deseni · (d) zemin/çerçeve → `surface`/`surface-raised`/`border-subtle` · (e) `dark:` çifti token'a devirle SİL. Dekoratif ikon renklerine dokunma.
- **YENİ — aksan kuralı (kullanıcı kararı 2026-07-25):** kategori-tematik purple/orange/pink (durum da marka da olmayan) → `--color-accent-purple/orange/pink` token'ları (G1'de tanımlanır; `bg-accent-purple-bg text-accent-purple` deseni). Ham purple/violet/fuchsia sınıfı hiçbir dosyada KALMAZ. Karne-turuncu ve avatar-pink G1 sonrası accent token'a bağlanabilir; dosyaya dokunan görev bağlar.
- **YENİ — TelemetryMonitor kuralı (kullanıcı kararı 2026-07-25):** yalnız tipografi (mikro-font→caption, font-black/extrabold→600, tracking sil, uppercase üçlüsü çöz); RENK GÖÇÜ YOK (slate:290 vb. kalır; guard aile-genişletmesi bu dosyayı renk için muaf tutar, tipografi için TUTMAZ).
- **Print kuralı (spec §8, V2-G4 emsali):** `document.write`/`printContent` içindeki print-HTML bloklarına DOKUNULMAZ (StudentList, CompliancePanel, HealthPanel, KvkkComplianceSection, AidatReceiptsCard, PrintPreviewModal, OfficialDocumentPrintModal, AttendanceMonthlyPrintModal). Yalnız ekran (screen) JSX'i göçer. Print çıktısı görsel doğrulamada ayrıca kontrol edilir (önizleme aç, A4 düzeni bozulmamış).
- Her göç görevi sonunda dosyalar `MIGRATED_FILES`'a girer; design-guard PASS. Görsel doğrulama AÇIK+KOYU zorunlu (tema DÜĞMESİYLE, OS ayarıyla değil; kombinasyon listesi rapora).
- Kapı (her görevde): `npm run lint && npm run test:ui && npm run build`; `test:unit` yalnız util/tip dokunursa; e2e yalnız dokunulan yüzeyin spec'i varsa. Bundle: entry gzip artışı dalga toplamında ≤1 kB (referans 169.66 kB, `scripts/check-bundle-budget.mjs` ölçümü; AnnouncementsPanel bölmesi lazy chunk'tır, entry'yi etkilememeli).
- Hayalet-modified dosyalar (git diff boş) yok sayılır. Envanter raporları grep-kanıtlı ve birimli (eşleşme adedi).
- Görev sırası bağlayıcı değil (G1 hariç — token'lar önce); implementer tek görevini görür.

---

### Görev 1: Altyapı — `@custom-variant dark` + aksan token ailesi + STYLE_GUIDE

**Files:**
- Modify: `src/index.css` (dosya başına `@custom-variant dark`; `@theme` bloğuna 6 accent token; `.dark` bloğuna koyu değerler — mevcut `--color-natural-surface` V0 desenini birebir izle)
- Modify: `docs/arsiv/eski-uygulama/STYLE_GUIDE.md` (purple satırı → accent kuralı; TelemetryMonitor kararı; park borcu bölümüne "G1'de token açıldı, kapanış G16'da" notu)
- Test: `test/design-guard.ui.test.ts` değişmez (accent token'lar yasak desen değil); `npm run test:ui` yeşil kalmalı

**Interfaces:**
- Produces: `--color-accent-purple`, `--color-accent-purple-bg`, `--color-accent-orange`, `--color-accent-orange-bg`, `--color-accent-pink`, `--color-accent-pink-bg` token'ları → sınıf olarak `text-accent-purple`, `bg-accent-purple-bg`, `border-accent-purple/25` vb. Sonraki TÜM görevler kategori-tematik renkte bunları kullanır.
- Produces: `@custom-variant dark (&:where(.dark, .dark *));` — ham `dark:` sınıfları artık tema DÜĞMESİNE bağlı (bilinen altyapı borcu kapanır).

- [ ] **Step 1:** `src/index.css` dosyasının en üstüne (import'lardan sonra, `@theme`'den önce) ekle: `@custom-variant dark (&:where(.dark, .dark *));`
- [ ] **Step 2:** `@theme` bloğuna 6 accent token ekle. Açık değerler (Tailwind 700/100 tonlarından türet, mevcut semantic ailelerin doygunluk düzeyiyle uyumlu): purple `#7e22ce` / bg `#f3e8ff` · orange `#c2410c` / bg `#ffedd5` · pink `#be185d` / bg `#fce7f3`. Koyu tema değerlerini `.dark` seçicisinde mevcut token'ların yaptığı MEKANİZMAYLA ver (V0 emsalini dosyada bul ve aynısını yap; değerler: purple `#c084fc` / bg `rgba(126,34,206,.25)` · orange `#fdba74` / bg `rgba(194,65,12,.25)` · pink `#f9a8d4` / bg `rgba(190,24,93,.25)`).
- [ ] **Step 3:** Kontrast doğrula (WCAG AA ≥4.5:1): her accent çifti için text-on-bg oranını hesapla (Playwright'ta getComputedStyle veya elle hesap; sonuçları rapora yaz). Oran tutmuyorsa metin tonunu koyulaştır (ör. purple `#6b21a8`).
- [ ] **Step 4:** Görsel sanity: `npm run dev` → ForecastCard'ın olduğu Dashboard ekranı (50 `dark:` çifti — davranış değişiminin en görünür yeri) tema DÜĞMESİYLE açık+koyu; ayrıca OS-koyu + uygulama-açık kombinasyonunda ham `dark:` stillerinin artık YANLIŞLIKLA uygulanmadığını doğrula (borcun düzeldiğinin kanıtı; ekran görüntüsü rapora).
- [ ] **Step 5:** STYLE_GUIDE: "Renk rolleri"ndeki purple yasağına ek satır — "kategori-tematik purple/orange/pink → `accent-*` token'ları (2026-07-25 kullanıcı kararı)"; "Bilinen altyapı borcu"ndaki `@custom-variant dark` paragrafını KAPANDI olarak güncelle (tarih+bu görev); TelemetryMonitor tipografi-only kararını "Kapsam dışı" notu olarak ekle.
- [ ] **Step 6:** Kapı: `npm run lint && npm run test:ui && npm run build` + `node scripts/check-bundle-budget.mjs` (token ekleme CSS'i büyütür, entry ≤1 kB artış).
- [ ] **Step 7:** Commit: `feat(tasarim): V3-G1 — @custom-variant dark + accent token ailesi (purple/orange/pink)`

### Görev 2: Dashboard kabuğu + hafif sekmeler (6 dosya, ~2.468 satır)

**Files:**
- Modify: `src/components/Dashboard.tsx` (906 s; mikro 13, black 3, xbold 10, track 15; gray:133 BASKIN, slate:14, indigo:5, red:6, amber:8)
- Modify: `src/components/dashboard/SummaryTab.tsx` (359 s; mikro 16, xbold 7; gray:46, indigo:11, rose:10, red:6, amber:17)
- Modify: `src/components/dashboard/DemographicsTab.tsx` (270 s; mikro 15; gray:50, blue:3, indigo:3, pink:3, red:7)
- Modify: `src/components/dashboard/DocumentsTab.tsx` (213 s; mikro 14; gray:40, 2 elle rozet → Badge)
- Modify: `src/components/dashboard/FinancialTab.tsx` (430 s; mikro 17, uppercase 17 — en yoğun uppercase/tracking; gray:80)
- Modify: `src/components/dashboard/ClassOccupancyChart.tsx` (290 s; mikro 11; gray:62)
- Test: `test/design-guard.ui.test.ts` → `MIGRATED_FILES` +6

**Interfaces:**
- Consumes: G1 accent token'ları (indigo dekoratif vurgusu DURUM değilse `natural-accent`; kategori kodlaması ise `accent-*`).
- Produces: —

- [ ] **Step 1:** Görev-başı grep envanteri (6 dosya × desenler; komut örneği: `grep -oE 'text-\[(8|9|10|11)px\]' src/components/Dashboard.tsx | wc -l`). Tablo halinde rapora.
- [ ] **Step 2:** Göç: kural a–e + bağlam kuralı. Özel direktifler: gray/slate zemin-çerçeve → `surface/surface-raised/border-subtle`; gray metin → `text-natural-text-secondary`(okunur) / `text-natural-text-muted`(meta); KPI kartlarındaki red/amber/emerald yüzde-durum renkleri DURUM → semantic aileler; indigo grafik/vurgu → `natural-accent` (hover-only istisna hariç); DocumentsTab'daki 2 elle rozet ("eksik" kırmızısı → `<Badge tone="danger">`, gri buton rozeti → buton kalır, rozet değil). SummaryTab progress bar `rounded-full` DIV'leri rozet DEĞİL — dokunma.
- [ ] **Step 3:** `MIGRATED_FILES` +6; `npx vitest run --config vitest.ui.config.ts test/design-guard.ui.test.ts` PASS.
- [ ] **Step 4:** Görsel: Yönetici girişi → Gösterge Paneli; 6 sekme/kartın hepsi açık+koyu (12 kombinasyon listesi rapora).
- [ ] **Step 5:** Kapı: `npm run lint && npm run test:ui && npm run build`.
- [ ] **Step 6:** Commit: `feat(tasarim): V3-G2 — Dashboard kabuğu + 5 sekme yeni ölçek/rollere taşındı`

### Görev 3: Dashboard ağır sekme + kartlar (6 dosya, ~2.255 satır)

**Files:**
- Modify: `src/components/dashboard/AttendanceTab.tsx` (786 s; mikro 39 — kümenin en yoğunu; 5 elle rozet; gray:106, sky:8→`semantic-info`, indigo:12, red:22, amber:22, emerald:26 — devamsızlık eşik renkleri DURUM→semantic)
- Modify: `src/components/dashboard/ForecastCard.tsx` (384 s; `dark:` 50 — hepsi token devriyle SİLİNİR; slate:34+gray:34 karışık→roller)
- Modify: `src/components/dashboard/ChainOverviewCard.tsx` (164 s; dark:15)
- Modify: `src/components/dashboard/SmartRemindersCard.tsx` (436 s; dark:25; 1 elle rozet)
- Modify: `src/components/KpiMetricCard.tsx` (87 s; mikro 1, black 2 — renk prop-enjekte, tipografi temizliği)
- Modify: `src/components/dashboard/AttendanceMonthlyPrintModal.tsx` (398 s; PRINT-HTML dokunulmaz, yalnız ekran JSX; gray:39)
- Test: `MIGRATED_FILES` +6

**Interfaces:**
- Consumes: `getAttendanceBadgeConfig` eşlemesi (AttendanceTab rozetleri `attendanceBadge.ts` üzerinden `Badge`'e — DailyReportCard/AttendanceSection V2 emsali; Geldi=success · Yok=danger · Geç=info · İzinli=warning eşlemesi DEĞİŞMEZ).

- [ ] **Step 1:** Grep envanteri (6 dosya) rapora.
- [ ] **Step 2:** Göç (kural a–e + bağlam). AttendanceTab'daki devamsızlık rozetleri `<Badge>` + mevcut `attendanceBadge` config'i; kronik-devamsız rozeti `tone="danger"`. ForecastCard/ChainOverview/SmartReminders'daki TÜM `dark:` çiftleri token devriyle silinir (90 çift → 0).
- [ ] **Step 3:** AttendanceMonthlyPrintModal: yazdırma önizlemesini AÇ, A4 matris düzeninin değişmediğini doğrula (V0+V1 G12 landscape emsali bozulmasın; ekran görüntüsü rapora).
- [ ] **Step 4:** `MIGRATED_FILES` +6; guard PASS. Görsel: Devamsızlık sekmesi + 3 kart + print önizleme, açık+koyu.
- [ ] **Step 5:** Kapı: `npm run lint && npm run test:ui && npm run build`.
- [ ] **Step 6:** Commit: `feat(tasarim): V3-G3 — devamsızlık sekmesi, öngörü/zincir/hatırlatma kartları; 90 dark: çifti token'a devrildi`

### Görev 4: Öğrenci listesi + detay (4 dosya, ~2.811 satır)

**Files:**
- Modify: `src/components/StudentList.tsx` (1.873 s; mikro 40, textXs 48, **17 elle rozet → Badge**; PRINT bloğu dokunulmaz; indigo:21, rose:21, amber:29)
- Modify: `src/components/StudentDetailDrawer.tsx` (575 s; mikro 34, uppercase 20; pink:9/blue:9 avatar → kategori-tematik: `accent-pink` + ham blue kalır (yasak değil) VEYA mevcut Avatar bileşeni kullanılıyorsa ona dokunma)
- Modify: `src/components/waitlist/WaitlistSection.tsx` (193 s; 3 elle rozet)
- Modify: `src/components/DocumentUpload.tsx` (170 s; en temiz — mikro 6, rose/emerald DURUM→semantic)
- Test: `MIGRATED_FILES` +4

**Interfaces:**
- Consumes: `Badge` (17+3 rozet dönüşümü — tone eşlemesi: kayıt durumu Onaylandı=success/Beklemede=warning(veya `semantic-pending` token'ı zaten varsa Badge tone'una EKLEME yapma, warning kullan)/Reddedildi=danger; evrak eksik=danger; kura=info).

- [ ] **Step 1:** Grep envanteri (4 dosya) + StudentList'teki 17 rozetin konum listesi (satır no) rapora.
- [ ] **Step 2:** Göç. StudentList print-HTML (`document.write`/`printContent` bloğu) BAŞTAN SONA dokunulmaz; tablo/filtre/rozet ekran JSX'i göçer. Rozet dönüşümlerinde tablo hücresi yoğunluğu için `dense` modu değerlendir (V2 kuralı: yoğun tablo → dense).
- [ ] **Step 3:** `MIGRATED_FILES` +4; guard PASS.
- [ ] **Step 4:** Görsel: Öğrenciler sekmesi (liste+filtreler+rozetler), öğrenci detay çekmecesi, bekleme listesi; print önizleme; açık+koyu.
- [ ] **Step 5:** Kapı: `npm run lint && npm run test:ui && npm run build` (+`npx playwright test test/e2e/a11y.spec.ts` — students paneli axe kapsamındaysa).
- [ ] **Step 6:** Commit: `feat(tasarim): V3-G4 — öğrenci listesi/detay/bekleme; 20 elle rozet Badge'e`

### Görev 5: StudentForm (1 dosya, 2.263 satır — en yoğun ihlalci)

**Files:**
- Modify: `src/components/StudentForm.tsx` (mikro 57, **font-black 41 — depo rekoru**, track 34, uppercase 33; rose:55 form-hata→`semantic-danger`, amber:38 uyarı→`semantic-warning`, indigo:20→`natural-accent`/hover-istisna, pink:8/blue:8 cinsiyet → `accent-pink`+blue kalır, 5 elle rozet)
- Test: `MIGRATED_FILES` +1; `test/ui/studentForm*.ui.test.tsx` mevcutsa yeşil kalmalı

**Interfaces:**
- Consumes: G1 accent token'ları (cinsiyet avatar deseni — V2 AttendanceSection emsalinin accent'e bağlanmış hâli).

- [ ] **Step 1:** Grep envanteri + 41 `font-black` konumlarının bölüm dağılımı (hangi form bölümleri) rapora.
- [ ] **Step 2:** Göç: `font-black/extrabold` → 600 (başlık ölçeğindeyse `text-subtitle` 600); adım/bölüm başlıkları caption-başlık desenine (`text-caption font-semibold text-natural-text-secondary`, normal harf); hata metinleri `text-semantic-danger` + `text-caption`; 5 elle rozet → `Badge`.
- [ ] **Step 3:** `MIGRATED_FILES` +1; guard PASS.
- [ ] **Step 4:** Görsel: Yeni kayıt formu TÜM adımlar (stepper) açık+koyu; doğrulama hatası tetikleyip hata stilini doğrula.
- [ ] **Step 5:** Kapı: `npm run lint && npm run test:ui && npm run build` + `npx playwright test test/e2e/checkin.spec.ts` DEĞİL — form e2e'si varsa o (`registration` akışı e2e'de varsa koş, yoksa ui testleri yeter; hangisini koştuğunu rapora yaz).
- [ ] **Step 6:** Commit: `feat(tasarim): V3-G5 — StudentForm göçü (41 font-black temizlendi, hata/uyarı semantic ailelere)`

### Görev 6: Uyum + yönetici işlemleri (3 dosya, ~2.357 satır)

**Files:**
- Modify: `src/components/CompliancePanel.tsx` (1.172 s; mikro 33, xbold 20; PRINT bloğu dokunulmaz; gray:46; FAZ-Ü onay kartları — davranışa (approve/reject/merge akışı) DOKUNMA, yalnız stil)
- Modify: `src/components/AdminOperationPanel.tsx` (888 s; **16 elle rozet**, black 23; purple:4→`accent-purple`, neutral:3→roller)
- Modify: `src/components/BlacklistPanel.tsx` (297 s; red:16 ihlal-durumu→`semantic-danger`)
- Test: `MIGRATED_FILES` +3; `test/ui/compliance*.ui.test.tsx` yeşil kalmalı (FAZ-Ü testleri stil değişiminden etkilenmemeli)

- [ ] **Step 1:** Grep envanteri rapora.
- [ ] **Step 2:** Göç. CompliancePanel'de `contacts.*` onay akışı JSX yapısı/id'leri/handler'ları DEĞİŞMEZ (FAZ-Ü sözleşmesi); yalnız sınıf değişimi. AdminOperationPanel 16 rozet → `Badge` (işlem tipleri kategori ise `accent-*`, sonuç durumu ise semantic).
- [ ] **Step 3:** `MIGRATED_FILES` +3; guard PASS. CompliancePanel print önizleme kontrolü.
- [ ] **Step 4:** Görsel: Uyum paneli (onay kartı dahil), yönetici işlemleri, kara liste; açık+koyu.
- [ ] **Step 5:** Kapı: `npm run lint && npm run test:unit && npm run test:ui && npm run build` (unit: CompliancePanel testleri unit süitindeyse).
- [ ] **Step 6:** Commit: `feat(tasarim): V3-G6 — uyum/yönetici-işlem/kara-liste panelleri`

### Görev 7: Finans A — aidat çekirdeği (4 dosya, ~2.449 satır)

**Files:**
- Modify: `src/components/AidatPanel.tsx` (1.457 s; mikro 37, black 20; rose:24/amber:15/emerald:22 ödeme-durumu→semantic; purple:2→`accent-purple`; 1 elle rozet [gecikmiş sayacı]→`Badge tone="danger"`)
- Modify: `src/components/aidat/AidatPaymentsTable.tsx` (527 s; purple:8→bağlama göre `accent-purple`(kategori) veya `semantic-*`(durum); sky:5→`semantic-info`; 2 elle rozet; tablo yoğun → `dense`)
- Modify: `src/components/aidat/AidatReceiptsCard.tsx` (198 s; PRINT bloğu dokunulmaz)
- Modify: `src/components/aidat/AutopayCard.tsx` (267 s; 2 elle rozet)
- Test: `MIGRATED_FILES` +4

- [ ] **Step 1:** Grep envanteri + purple:8'in bağlam sınıflandırması (hangi kullanım kategori/durum) rapora.
- [ ] **Step 2:** Göç. Ödeme durum renkleri kesin eşleme: Ödendi=success · Gecikmiş=danger · Beklemede=warning · Kısmi=info.
- [ ] **Step 3:** `MIGRATED_FILES` +4; guard PASS. Makbuz print önizleme kontrolü.
- [ ] **Step 4:** Görsel: Aidat sekmesi (tablo+kartlar) açık+koyu; sidebar'daki gecikmiş-aidat rozeti (App.tsx'te — bu görevde App.tsx'e DOKUNMA, yalnız gözle).
- [ ] **Step 5:** Kapı: `npm run lint && npm run test:ui && npm run build`.
- [ ] **Step 6:** Commit: `feat(tasarim): V3-G7 — aidat çekirdeği (panel+tablo+makbuz+otomatik ödeme)`

### Görev 8: Finans B — aidat yardımcıları + ödeme (5 dosya, ~2.006 satır)

**Files:**
- Modify: `src/components/aidat/AidatCronCard.tsx` (605 s; mikro 38, black 23; indigo:8→`natural-accent`)
- Modify: `src/components/aidat/AidatReminderAssistant.tsx` (551 s; mikro 33; AI-vurgu bağlamı → `natural-accent`, `accent-purple` DEĞİL — AI marka vurgusu Gemini deseninde accent'tir)
- Modify: `src/components/aidat/AccountingExportCard.tsx` (230 s; slate:9 tek aile)
- Modify: `src/components/aidat/ReconciliationCard.tsx` (192 s; dark:12→sil)
- Modify: `src/components/PaymentModal.tsx` (428 s; dark:40→sil; slate:41→roller)
- Test: `MIGRATED_FILES` +5

- [ ] **Step 1:** Grep envanteri rapora.
- [ ] **Step 2:** Göç (kural a–e; 52 dark: çifti silinir).
- [ ] **Step 3:** `MIGRATED_FILES` +5; guard PASS.
- [ ] **Step 4:** Görsel: Aidat Analitik/Asistan/Cron sekmeleri + ödeme modalı, açık+koyu.
- [ ] **Step 5:** Kapı: `npm run lint && npm run test:ui && npm run build`.
- [ ] **Step 6:** Commit: `feat(tasarim): V3-G8 — aidat yardımcıları + ödeme modalı`

### Görev 9: Kura + öğretmen havuzu (7 dosya, ~2.792 satır)

**Files:**
- Modify: `src/components/KuraSection.tsx` (1.189 s), `src/components/kura/KuraDrawStage.tsx` (314 s), `src/components/kura/KuraLockStatusPanel.tsx` (104 s), `src/components/kura/KuraPreDrawPanel.tsx` (244 s), `src/components/kura/KuraResultsBoard.tsx` (384 s; pink:8 → kura-grubu kategori ise `accent-pink`), `src/components/kura/KuraSimulationModal.tsx` (249 s; black 2+xbold 13), `src/components/TeacherPool.tsx` (308 s; textXs 17)
- Test: `MIGRATED_FILES` +7; `test/e2e/kura*.spec.ts` varsa koş

**Interfaces:**
- Consumes: kura ALTIN vurgusu → mevcut `--color-natural-gold` token'ı (spec §3'ün "kura altın vurgusu" kaçış kapısı ZATEN karşılanmış — yeni token açma).

- [ ] **Step 1:** Grep envanteri rapora.
- [ ] **Step 2:** Göç. Kura sonuç/kilit durum renkleri: Kilitli=warning · Tamamlandı=success · Çekiliş-canlı=info. Draw-stage animasyon/kutlama renkleri dekoratif — kimliği koru (natural-gold/sage), mikro-tipografiyi düzelt.
- [ ] **Step 3:** `MIGRATED_FILES` +7; guard PASS.
- [ ] **Step 4:** Görsel: Kura sekmesi (ön-çekiliş, çekiliş sahnesi, sonuç panosu, simülasyon modalı), öğretmen havuzu; açık+koyu.
- [ ] **Step 5:** Kapı: `npm run lint && npm run test:ui && npm run build` (+kura e2e varsa).
- [ ] **Step 6:** Commit: `feat(tasarim): V3-G9 — kura akışı + öğretmen havuzu`

### Görev 10: Personel + servis + zincir + mesaj merkezi (6 dosya, ~1.951 satır)

**Files:**
- Modify: `src/components/staff/StaffSection.tsx` (601 s; dark:44→sil), `src/components/staff/LeaveSection.tsx` (407 s; dark:22), `src/components/staff/MyShiftCard.tsx` (130 s), `src/components/service/ServiceSection.tsx` (474 s; dark:18), `src/components/chain/ChainSection.tsx` (230 s), `src/components/MessageCenter.tsx` (109 s; dark:16)
- Test: `MIGRATED_FILES` +6

- [ ] **Step 1:** Grep envanteri rapora (küme dark: toplamı ~106 — silme sayısını rapora).
- [ ] **Step 2:** Göç. İzin durum renkleri: Onaylı=success · Beklemede=warning · Reddedildi=danger. Vardiya/servis kategori renkleri kategori-tematik ise `accent-*`.
- [ ] **Step 3:** `MIGRATED_FILES` +6; guard PASS.
- [ ] **Step 4:** Görsel: Personel, İzin, Servis, Zincir sekmeleri + mesaj merkezi; açık+koyu.
- [ ] **Step 5:** Kapı: `npm run lint && npm run test:ui && npm run build`.
- [ ] **Step 6:** Commit: `feat(tasarim): V3-G10 — personel/izin/servis/zincir/mesaj-merkezi (106 dark: silindi)`

### Görev 11: AnnouncementsPanel — bölme + göç (2.537 satır → alt bileşenler; spec §6 D3 zorunluluğu)

**Files:**
- Create: `src/components/announcements/` altında ≥3 alt bileşen (dosya başına ≤600 satır hedef; doğal bölümlerine göre — beklenen adaylar: compose/editör bölümü, liste+filtre bölümü, hedefleme/zamanlama bölümü, istatistik/okundu bölümü — implementer dosyayı okuyup gerçek bölümlere göre adlandırır)
- Modify: `src/components/AnnouncementsPanel.tsx` (bölme sonrası ≤400 satır kabuk: state + alt bileşen kompozisyonu)
- Test: `MIGRATED_FILES` += yeni dosyalar + kabuk; mevcut `announcements` ui/e2e testleri DEĞİŞMEDEN yeşil

**Interfaces:**
- Produces: alt bileşenler yalnız props ile konuşur (state kabukta kalır); dışa açık sözleşme (panel default export'u, id'ler, i18n anahtarları) AYNEN korunur.

- [ ] **Step 1:** Dosyayı oku; bölüm haritası + `id=`/`aria-` envanteri çıkar (`grep -oE 'id="[^"]+"' | sort` — bölme öncesi/sonrası fark SIFIR olmalı, kanıt rapora).
- [ ] **Step 2:** Bölme (davranış değişikliği YOK): her alt bileşen kendi dosyasına, props tipli; kabuk state'i tutar. `tsc` + `npm run test:ui` her ara adımda yeşil.
- [ ] **Step 3:** Göç (kural a–e + bağlam): emerald:123 duyuru-durum (yayında/taslak/arşiv) → semantic; slate:259 → roller; sky:14 → `semantic-info`; indigo:18 → `natural-accent`/hover-istisna.
- [ ] **Step 4:** `MIGRATED_FILES` += tüm yeni dosyalar; guard PASS. id envanteri bölme-öncesiyle birebir (Step 1 kanıtı).
- [ ] **Step 5:** Görsel: Duyurular sekmesi (oluştur, listele, filtrele) açık+koyu; sidebar okunmamış rozeti çalışıyor.
- [ ] **Step 6:** Kapı: `npm run lint && npm run test:unit && npm run test:ui && npm run build` + bundle (lazy chunk bölünmesi entry'yi etkilememeli — ölçüp rapora).
- [ ] **Step 7:** Commit: `refactor(tasarim): V3-G11 — AnnouncementsPanel alt bileşenlere bölündü + göç (denetim D3)`

### Görev 12: Ayarlar + profil + KVKK onayı (3 dosya, ~2.518 satır)

**Files:**
- Modify: `src/components/SettingsPanel.tsx` (1.287 s; mikro 40, textXs 40, uppercase 23; slate:65, blue:18, emerald:26; dark:6→sil)
- Modify: `src/components/UserProfileModal.tsx` (1.013 s; mikro 35, black 36; purple:3→`accent-purple`)
- Modify: `src/components/KvkkConsentModal.tsx` (218 s; dark:23→sil; slate:30)
- Test: `MIGRATED_FILES` +3

- [ ] **Step 1:** Grep envanteri rapora.
- [ ] **Step 2:** Göç. Settings tehlikeli-işlem kutuları (veri sıfırlama vb.) → `semantic-danger` ailesi; bilgi kutuları → `semantic-info` (V0+V1 G6 emsali: indigo bilgi kutusu YASAK).
- [ ] **Step 3:** `MIGRATED_FILES` +3; guard PASS.
- [ ] **Step 4:** Görsel: Ayarlar (tüm bölümler kaydırılarak), profil modalı, KVKK onay modalı; açık+koyu.
- [ ] **Step 5:** Kapı: `npm run lint && npm run test:ui && npm run build`.
- [ ] **Step 6:** Commit: `feat(tasarim): V3-G12 — ayarlar/profil/KVKK-onay modalları`

### Görev 13: Takvim + KVKK uyum + dürüstlük + AI sohbet (4 dosya, ~2.125 satır)

**Files:**
- Modify: `src/components/CalendarPanel.tsx` (1.219 s; black 34 — ikinci en yoğun; purple:5 etkinlik-kategorisi→`accent-purple`; stone:12/neutral:5→roller)
- Modify: `src/components/kvkk/KvkkComplianceSection.tsx` (449 s; dark:29→sil; PRINT bloğu dokunulmaz)
- Modify: `src/components/about/HonestySection.tsx` (52 s; amber:4)
- Modify: `src/components/GeminiAssistantChat.tsx` (405 s; emerald:29; indigo:8 AI-vurgu→`natural-accent`; dark:12→sil)
- Test: `MIGRATED_FILES` +4

- [ ] **Step 1:** Grep envanteri + CalendarPanel etkinlik-kategori renk haritasının bağlam sınıflandırması rapora.
- [ ] **Step 2:** Göç. Takvim etkinlik kategorileri kategori-tematik → `accent-purple/orange/pink` + semantic (tatil=danger vb. DURUM olanlar semantic).
- [ ] **Step 3:** `MIGRATED_FILES` +4; guard PASS. KVKK print önizleme kontrolü.
- [ ] **Step 4:** Görsel: Takvim (ay görünümü + etkinlik ekleme), KVKK bölümü, hakkında/dürüstlük, AI sohbet; açık+koyu.
- [ ] **Step 5:** Kapı: `npm run lint && npm run test:ui && npm run build`.
- [ ] **Step 6:** Commit: `feat(tasarim): V3-G13 — takvim/KVKK-uyum/dürüstlük/AI-sohbet`

### Görev 14: Sistem + güvenlik panelleri (6 dosya, ~3.740 satır; Telemetry tipografi-only)

**Files:**
- Modify: `src/components/HealthPanel.tsx` (943 s; mikro 40, xbold 22; PRINT bloğu dokunulmaz)
- Modify: `src/components/WafPanel.tsx` (443 s; orange:15 tehdit-seviyesi→`semantic-warning/danger`)
- Modify: `src/components/KmsPanel.tsx` (290 s)
- Modify: `src/components/RlsSimulatorPanel.tsx` (397 s; purple:7+violet:2 rol-simülasyon kategorisi→`accent-purple`; sky:9→`semantic-info`)
- Modify: `src/components/AuditLogsPanel.tsx` (133 s)
- Modify: `src/components/TelemetryMonitor.tsx` (1.534 s; **YALNIZ TİPOGRAFİ** — mikro 82→caption, black 37→600, track 38→sil, uppercase üçlüsü çöz; slate:290 + diğer renk aileleri ve 5 elle rozet DOKUNULMAZ — kullanıcı kararı)
- Test: `MIGRATED_FILES` +5 (TelemetryMonitor GİRMEZ — renk yasakları onu kırar; kapanış görevindeki src/** tipografi taraması onu kapsar)

- [ ] **Step 1:** Grep envanteri rapora.
- [ ] **Step 2:** 5 panel tam göç; TelemetryMonitor yalnız tipografi (renk sınıfına dokunan HİÇBİR değişiklik yok — diff'te renk satırı görünürse hata).
- [ ] **Step 3:** `MIGRATED_FILES` +5; guard PASS.
- [ ] **Step 4:** Görsel: Sağlık, WAF, KMS, RLS, denetim kayıtları, telemetri; açık+koyu.
- [ ] **Step 5:** Kapı: `npm run lint && npm run test:ui && npm run build`.
- [ ] **Step 6:** Commit: `feat(tasarim): V3-G14 — sistem/güvenlik panelleri; Telemetry tipografi-only (kullanıcı kararı)`

### Görev 15: V2 devri + mesajlaşma/medya çiftleri (6 dosya, ~2.346 satır)

**Files:**
- Modify: `src/components/messaging/TeacherMessaging.tsx` (367 s; STYLE_GUIDE envanteri: mikro 13/black 5/xbold 1/track 6; dark:22→sil; 2 elle rozet [cinsiyet avatarı→`accent-pink`+blue, unread→`Badge dense` veya sayaç deseni])
- Modify: `src/components/media/TeacherMediaGallery.tsx` (435 s; mikro 18/black 3/xbold 9/track 10; dark:31→sil)
- Modify: `src/components/medication/MedicationTracker.tsx` (345 s; mikro 17/black 5/xbold 5/track 10; dark:28→sil; ilaç-durum→semantic [ParentMedicationCard V2-G5 emsali])
- Modify: `src/components/development/DevelopmentReportComposer.tsx` (609 s; mikro 26/black 7/xbold 9/track 12; dark:44→sil; karne-turuncu → `accent-orange` [park emsali artık token'a bağlanır])
- Modify: `src/components/messaging/ParentMessaging.tsx` (293 s; dark:18→sil)
- Modify: `src/components/media/ParentMediaGallery.tsx` (297 s; dark:19→sil; 1 elle rozet)
- Test: `MIGRATED_FILES` +6; STYLE_GUIDE V2-kapsam-notu tablosu "KAPANDI" işaretlenir

- [ ] **Step 1:** Grep envanteri; STYLE_GUIDE'daki devir tablosuyla kıyas rapora.
- [ ] **Step 2:** Göç (162 dark: çifti silinir — dalga rekoru).
- [ ] **Step 3:** `MIGRATED_FILES` +6; guard PASS. STYLE_GUIDE "V2 kapsam netliği" bölümüne kapanış satırı.
- [ ] **Step 4:** Görsel: öğretmen portalı 4 sekmesi + veli portalı mesaj/medya kartları; açık+koyu.
- [ ] **Step 5:** Kapı: `npm run lint && npm run test:ui && npm run build`.
- [ ] **Step 6:** Commit: `feat(tasarim): V3-G15 — V2 devri kapandı (öğretmen sekme içerikleri + veli mesaj/medya)`

### Görev 16: Ortak küçükler + print modalları + park borcu kapanışı (12+2 dosya, ~3.771 satır)

**Files:**
- Modify: `src/components/SystemModalWindow.tsx` (379 s; rose:20/amber:14 modal-tipi DURUM→semantic), `src/components/PrintPreviewModal.tsx` (858 s; PRINT dokunulmaz; gray:106 ekran kısmı→roller), `src/components/OfficialDocumentPrintModal.tsx` (1.043 s; PRINT dokunulmaz; gray:145), `src/components/ExportButton.tsx` (45 s), `src/components/ValidatedInputField.tsx` (101 s; rose:6 hata→`semantic-danger`), `src/components/StatusToggleSwitch.tsx` (81 s; inline-style renkler — token CSS değişkenine bağla: `var(--color-semantic-success)`), `src/components/LanguageSwitcher.tsx` (71 s; dark:11→sil), `src/components/PwaUpdatePrompt.tsx` (83 s; dark:8→sil), `src/components/ErrorBoundary.tsx` (110 s; 1 elle rozet→ikon dairesi kalır ama semantic-danger token'ıyla), `src/components/ActionTriggerButton.tsx` (104 s), `src/components/Avatar.tsx` (154 s; zaten temiz — yalnız MIGRATED'a gir), `src/components/HoneypotField.tsx` (39 s; temiz)
- Modify: `src/components/DailyReportCard.tsx` + `src/components/ParentPortalPanel.tsx` — **G1 PARK BORCU KAPANIŞI:** mod/kategori kutularının purple/orange/pink `dark:` çiftleri → `accent-*` token'ları (dark: silinir); DailyReportCard text-xs 1 + TeacherPortalPanel text-xs 2 kalıntısı → caption
- Test: `MIGRATED_FILES` +12

- [ ] **Step 1:** Grep envanteri (14 dosya) rapora.
- [ ] **Step 2:** Göç + park borcu kapanışı. Print modallarında yalnız ekran JSX; her ikisinde print önizleme A4 kontrolü.
- [ ] **Step 3:** `MIGRATED_FILES` +12; guard PASS. STYLE_GUIDE "Park borcu (G1)" bölümü KAPANDI olarak güncellenir.
- [ ] **Step 4:** Görsel: sistem modalı, print önizlemeleri, dil değiştirici, PWA bildirimi (simüle), veli portalı mod kutuları (accent token'da), günlük rapor kartı; açık+koyu.
- [ ] **Step 5:** Kapı: `npm run lint && npm run test:ui && npm run build`.
- [ ] **Step 6:** Commit: `feat(tasarim): V3-G16 — ortak bileşenler + print modalları; G1 park borcu kapandı (accent token)`

### Görev 17: V3 kapanışı — guard `src/**` + köprü blokları temizliği + axe + screenshot + STYLE_GUIDE

**Files:**
- Modify: `test/design-guard.ui.test.ts` — (1) `MIGRATED_FILES` listesi kaldırılır/`src/**` tam taramaya geçilir: mikro-font + weight + tracking + `text-(slate|gray|stone)-400` yasakları TÜM src dosyalarında kırar; (2) YENİ aile yasakları (backlog kapanışı): `(text|bg|border|ring)-(sky|indigo|purple|violet|fuchsia)-[0-9]` + ham `dark:` deseni — `hover:`/`focus:` önekli kullanımlar HARİÇ (hover-only istisnası) ve TelemetryMonitor renk-muafiyeti + belgeli istisnalar (CheckinKiosk native `<option>` slate satırı, `bg-black` vizör, `bg-white` QR) dosya+desen çifti ALLOWLIST sabitinde, her giriş gerekçe yorumuyla; (3) borç sayacı testi artık 0 raporlamalı
- Modify: `src/index.css` — köprü/gece bloklarının temizliği: `@layer overrides` içindeki ham-sınıf köprüleri (383-407 `.bg-[#hex]` eşlemeleri + 414-571 ham gray/rose/emerald/amber/pink/blue-50 zorlamaları) artık ölü — kademeli sil, her silme sonrası görsel kontrol (spec §3: "göçü biten aileler için adım adım küçülür")
- Modify: `test/e2e/a11y.spec.ts` (veya mevcut axe spec'i) — yönetici ana sekmeleri eklenir: dashboard, students, aidat, kura, settings, announcements (spec §5.2)
- Modify: `test/e2e/design-screenshots.spec.ts` — `v3-after/` seti: dashboard, students, StudentForm, aidat, kura, settings, announcements, calendar × açık+koyu (DESIGN_SHOTS bayrak deseni aynen)
- Modify: `docs/arsiv/eski-uygulama/STYLE_GUIDE.md` — kapsam: "V0+V1+V2+V3 TAMAM (tarih) — dalga T göçü kapandı; guard src/** genelinde"; borç bölümleri güncellenir (@custom-variant KAPANDI zaten G1'de, köprü blokları KAPANDI, design-guard boşluğu KAPANDI, text-xs devri KAPANDI); TelemetryMonitor renk-muafiyeti tek kalan belgeli istisna
- Modify: `CLAUDE.md` — dal bilgisi güncellemesi (V3 tamam)

- [ ] **Step 1:** Guard genişletmesi TDD: önce yeni yasak desenleri ekle, `npm run test:ui` koş — hangi dosyalar kırılıyorsa listele. Beklenti: SIFIR kırılma (G2-G16 her şeyi göçtüyse). Kırılan varsa o dosyaları düzelt (bu görevin kapsamında — küçük kaçaklar).
- [ ] **Step 2:** index.css köprü blokları: her bloğu sil → `npm run build` + 3 temsilci ekran (dashboard, aidat, veli portalı) açık+koyu hızlı kontrol → sorun yoksa sonraki blok.
- [ ] **Step 3:** Axe genişletmesi: 6 yönetici sekmesi eklenir; `npx playwright test test/e2e/a11y.spec.ts` yeşil (ihlal çıkarsa düzelt — kontrast ihlali çıkması guard'a rağmen mümkün: satır-içi stiller).
- [ ] **Step 4:** Screenshot seti: `DESIGN_SHOTS=1 npx playwright test test/e2e/design-screenshots.spec.ts` → `.superpowers/screens/v3-after/` (yerel oturum artefaktı — repoya dahil değildir) (≥16 dosya); bayraksız SKIP kanıtı.
- [ ] **Step 5:** TAM kapı: `npm run lint && npm run test:unit && npm run test:ui && npm run build && node scripts/check-bundle-budget.mjs && npx playwright test`. Borç sayacı raporu: 68 → 0 (mikro-font src/** genelinde).
- [ ] **Step 6:** STYLE_GUIDE + CLAUDE.md güncelle.
- [ ] **Step 7:** Commit: `feat(tasarim): V3 kapanışı — guard src/**, köprü blokları silindi, axe+screenshot yönetici seti; dalga T göçü TAMAM`

---

## Self-Review Notları (plan yazarı)

1. **Spec kapsaması:** §3 eşleme tablosu G2-G16'da; §3 `--color-accent-*` kaçış kapısı G1'de (kullanıcı kararıyla genişletildi); §5.1 guard src/** G17'de; §5.2 axe yönetici sekmeleri G17'de; §6 V3 satırı (Dashboard/StudentList/StudentForm/Aidat/Announcements bölme/Settings/kalan paneller) G2-G14'te; §7 TelemetryMonitor sınırı kullanıcı kararıyla tipografi-only'ye çözüldü (G14); §8 print doğrulaması G3/G4/G6/G7/G13/G16'da; night-block küçülmesi G17'de. Kapsam dışı kalan yok.
2. **Sayı tutarlılığı:** 74 dosyanın 73'ü MIGRATED_FILES'a girer (TelemetryMonitor renk-muaf, tipografi src/** taramasıyla güvencede); toplam görev dosya sayısı 6+6+4+1+3+4+5+7+6+(1→N)+3+4+6+6+14 = 76 giriş — StudentDetailDrawer/DailyReportCard/ParentPortalPanel gibi önceden-MIGRATED iki dosya G16'da tekrar dokunulduğundan (park kapanışı) çift sayım normal.
3. **Placeholder taraması:** tüm görevlerde somut dosya+sayı+eşleme+komut var; "uygun şekilde" türü ifade yok. AnnouncementsPanel bölme adayları "beklenen" olarak işaretli — gerçek bölümler dosya okunarak belirlenir, kabul ölçütleri (≤600/≤400 satır, id envanteri birebir, testler değişmeden yeşil) nettir.
