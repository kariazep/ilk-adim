# Tasarım Sistemi V2 (Öğretmen + Kiosk) Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Onaylı tasarım sistemi spec'inin (docs/superpowers/specs/2026-07-25-tasarim-sistemi-design.md §6) V2 dalgası: öğretmen + kiosk yüzeyinin Kompakt ölçek/rol token'larına göçü, kiosk 44px dokunma standardı, `attendanceBadge.cls` geçiş-dönemi kopyasının emekliye ayrılması.

**Architecture:** V0 altyapısı (token'lar, Badge, design-guard) ve V1'de kanıtlanan mekanik göç kalıpları aynen uygulanır; ek olarak STYLE_GUIDE'daki "Marka vs Durum rengi" kuralı bu dosyalarda İLK kez mekanik uygulanır (durum-bağlamlı ham emerald/rose/amber → `semantic-*`; marka/CTA → `natural-sage/accent`).

**Tech Stack:** V1 ile aynı. Emsal commit'ler: `88f05a7` (AuthGate göçü), `a5c6aab` (PublicForm), `da88b95`+`7e18162` (veli portalı + semantic-info kutuları).

## Global Constraints

- Dal: `claude/preschool-security-audit-oo0pkj`; push serbest, merge yok. Commit Türkçe + `Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>`.
- **STYLE_GUIDE (docs/arsiv/eski-uygulama/STYLE_GUIDE.md) tam bağlayıcı:** 12px taban; 5 ölçek sınıfı; 400/600(+700 title/display); rozet yalnız `Badge`; uppercase+tracking üçlüsü yasak; ham slate/gray/stone/sky/indigo/purple + `dark:` çifti yasak; **YENİ bu dalgada:** ham emerald/rose/amber da göçer — DURUM bağlamı (rozet/uyarı/kutu/sayaç) → `semantic-success/danger/warning` aileleri; MARKA/CTA/gradyan → `natural-sage*/natural-accent` (hover-only vurgu istisnası kalır).
- Göç kuralları (V1 emsali, kural a-e): i18n metnine dokunma · 12px-altı → `text-caption` (dokunulan satırda `text-xs` de caption'a) · rozet-görünümlü → `Badge` veya caption-başlık deseni · zemin/çerçeve → `surface`/`surface-raised`/`border-subtle` · `dark:` çifti token'a devirle SİL · dekoratif ikon renklerine dokunma.
- Her göç görevi sonunda dosya `MIGRATED_FILES`'a girer; design-guard PASS. Görsel doğrulama AÇIK+KOYU zorunlu (kombinasyon listesi rapora).
- Kapı (görev sonlarında ilgili dilim; Görev 6'da tam): `npm run lint && npm run test:unit && npm run test:ui && npm run build` (+e2e ilgili spec'ler; kiosk görevinde `checkin.spec` + `kioskLock.spec` + `offlineQueue.spec`).
- Hayalet-modified dosyalar (git diff boş) yok sayılır. Bundle: entry gzip artışı ≤1 kB (referans ~169.1).

---

### Görev 1: DailyReportCard göçü + `attendanceBadge.cls` emekliliği

**Files:**
- Modify: `src/components/DailyReportCard.tsx` (attendanceBadge span'ı → `<Badge>`; dosya geneli mikro-font/ham-aile göçü)
- Modify: `src/utils/attendanceBadge.ts` (`cls` alanı ve `ATTENDANCE_BADGE` sınıf değerleri kaldırılır — yalnız `labelKey`/`icon`/`tone` kalır)
- Test: `test/attendanceBadge.unit.test.ts` (cls assert'leri çıkar; tone/labelKey/icon kalır), `test/badge.ui.test.tsx` (geçiş-dönemi KİLİT TESTİ SİLİNİR — kendi yorumu "V2'de cls ölünce testle birlikte silinir" diyordu), `test/design-guard.ui.test.ts` (+DailyReportCard)

**Interfaces:**
- Produces: `getAttendanceBadgeConfig(status): { labelKey: string; icon: AttendanceBadgeIcon; tone: BadgeTone }` — `cls` ARTIK YOK. Tüketici sözleşmesi: durum rozetleri `<Badge tone={cfg.tone} icon={IconMap[cfg.icon]}>{t(cfg.labelKey)}</Badge>`.
- Consumes: `Badge`/`BADGE_TONE_CLASSES` (V0), ikon-Record deseni (DailyReportCard'da zaten var).

- [ ] **Step 1: Tüketici envanteri** — `grep -rn "\.cls\b" src/ | grep -i badge` + `grep -rn "getAttendanceBadgeConfig" src/ test/`: `cls` tüketen TEK yer DailyReportCard olmalı (ParentAttendanceHistoryCard V1'de `tone`+`dense`'e geçti — doğrula). Başka tüketici çıkarsa DUR, raporla.
- [ ] **Step 2: DailyReportCard rozeti** — `attendanceBadge` yardımcı fonksiyonundaki elle-span'ı `<Badge tone={cfg.tone} icon={ICONS[cfg.icon]}>{t(cfg.labelKey)}</Badge>` ile değiştir (undefined-status "alınmadı" dalı aynen kalır; `role="status"` sarmalayıcı korunur).
- [ ] **Step 3: cls'i öldür** — attendanceBadge.ts'ten `cls` alanını ve sınıf-değer sözlüğünü sil; dosya başı yorumdan geçiş-dönemi notunu çıkar. badge.ui.test.tsx'teki kilit testini SİL (yorumuyla birlikte); attendanceBadge.unit.test.ts'te cls assert'lerini çıkar, tone/icon/labelKey + 'Geç'≠'İzinli' regresyonu KALIR.
- [ ] **Step 4: Dosya geneli göç** — DailyReportCard'daki kalan mikro-font/uppercase-üçlü/ham aileler (envanter → dönüşüm → 0) — kurallar a-e + emerald/rose/amber bağlam kuralı.
- [ ] **Step 5: Guard + kapı + commit** — MIGRATED_FILES += DailyReportCard; `npm run lint && npm run test:unit && npm run test:ui && npm run build`; görsel: karne kartı öğretmen+veli görünümünde açık/koyu. `git commit -m "feat(tasarim): V2 — DailyReportCard Badge'e geçti; attendanceBadge.cls emekli"`.

---

### Görev 2: AttendanceSection göçü

**Files:**
- Modify: `src/components/teacher/AttendanceSection.tsx`
- Modify: `test/design-guard.ui.test.ts` (+1)

**Interfaces:** Consumes Badge/token'lar; yoklama butonlarının `id` desenleri (`btn-present-*` vb.) ve `onToggleAttendance` sözleşmesi DEĞİŞMEZ (e2e bağımlılığı). Yoklama durum butonlarının renk kimliği (emerald/rose/sky/amber) DURUM bağlamıdır → `semantic-success/danger/info/warning` ailelerine geçer (seçili-durum dolguları dahil); teslim-yetkili bloğu (FAZ-Ü) zaten token'lı — dokunma.

- [ ] **Step 1: Envanter** (mikro-font/uppercase/ham aileler sayıları).
- [ ] **Step 2: Mekanik dönüşüm** (kurallar a-e + emerald bağlam kuralı; mazeret rozeti/`Badge` kullanımları zaten uyumluysa dokunma).
- [ ] **Step 3: Guard + kapı + commit** — görsel: yoklama ekranı 4 buton durumu + karne editörü açık/koyu; `npx playwright test test/e2e/checkin.spec.ts test/e2e/offlineQueue.spec.ts` (yoklama akışına dokunan spec'ler). `git commit -m "feat(tasarim): V2 — AttendanceSection yeni ölçek/rollere taşındı"`.

---

### Görev 3: TeacherPortalPanel göçü (en geniş V2 görevi)

**Files:**
- Modify: `src/components/TeacherPortalPanel.tsx`
- Modify: `test/design-guard.ui.test.ts` (+1)

**Interfaces:** Consumes Badge/token'lar. Sekme/section kimlikleri ve tüm handler sözleşmeleri değişmez. Portal başlık gradyanı MARKA sınıfındadır (veli portalı emsali: `from-natural-sage to-orange-500` benzeri — mevcutsa koru/token'a bağla, hüküm: gradyan a-sınıfı).

- [ ] **Step 1: Envanter** (bu dosya denetimde büyük — sayıları rapora).
- [ ] **Step 2: Mekanik dönüşüm** (kurallar a-e + emerald bağlam kuralı; mesajlaşma/galeri/ilaç alt bölümleri dahil TÜM panel).
- [ ] **Step 3: Guard + kapı + commit** — görsel: 6 iç bölümün her biri açık/koyu (kombinasyon listesi rapora); ilgili e2e (`messaging.spec` varsa + checkin). `git commit -m "feat(tasarim): V2 — TeacherPortalPanel yeni ölçek/rollere taşındı"`.

---

### Görev 4: CheckinKiosk göçü + 44px dokunma standardı

**Files:**
- Modify: `src/components/checkin/CheckinKiosk.tsx`, `src/components/checkin/StudentQrCard.tsx` (kiosk çifti — QR kart yazdırma HTML'ine dokunma, yalnız ekran UI'ı)
- Modify: `test/design-guard.ui.test.ts` (+2)

**Interfaces:** Consumes Badge/token'lar. **44px kuralı yalnız bu yüzeyde:** kiosktaki TÜM etkileşimli öğeler (tarama başlat/durdur, manuel giriş input+buton, PIN tuşları varsa) `min-h-[44px] min-w-[44px]` (veya eşdeğer padding) alır — spec §6 "Kiosk'ta dokunma hedefi ≥44px (yalnız bu yüzeyde)".

- [ ] **Step 1: Envanter** + etkileşimli öğe listesi (buton/input/tuş) mevcut boyut ölçümleriyle.
- [ ] **Step 2: Mekanik dönüşüm** (kurallar a-e + emerald bağlam; FAZ-Ü teslim bloğu zaten token'lı).
- [ ] **Step 3: 44px geçişi** — listedeki her öğeye min boyut; Playwright ile 3 temsili öğenin computed boyutunu ölç (≥44 kanıtı rapora).
- [ ] **Step 4: Guard + kapı + commit** — `npx playwright test test/e2e/checkin.spec.ts test/e2e/kioskLock.spec.ts test/e2e/offlineQueue.spec.ts`; görsel: kiosk tarama/sonuç/kilit ekranları açık/koyu. `git commit -m "feat(tasarim): V2 — kiosk göçü + 44px dokunma standardı"`.

---

### Görev 5: ParentMedicationCard 'bugün' pili (ertelenen V1 kalıntısı)

**Files:**
- Modify: `src/components/medication/ParentMedicationCard.tsx` (dosya V1'de MIGRATED — yalnız emerald-bekleyen pil kalmıştı)

**Interfaces:** Ledger kaydı (tasarım V0+V1 arşivi): "'bugün' pili emerald göçünde Badge'e geçecek". Şimdi geçer: elle `rounded-full border emerald-50/700 dark:` pili → `<Badge tone="success" dense>` (veya bağlam pill istiyorsa dense'siz) + `dark:` çifti silinir.

- [ ] **Step 1:** Pili Badge'e çevir; dosyada başka ham emerald/dark: kalıntısı varsa aynı kuralla temizle (dosya zaten guard'da — yeni yasaklar otomatik denetler).
- [ ] **Step 2: Kapı + commit** — `npm run test:ui` (a11y-panels bu kartı kapsıyor) + görsel veli portalı açık/koyu. `git commit -m "feat(tasarim): V2 — ParentMedicationCard bugün pili Badge'e (emerald bağlam kuralı)"`.

---

### Görev 6: V2 kapanışı — ekran görüntüleri, borç sayacı, tam kapı

**Files:**
- Modify: `test/e2e/design-screenshots.spec.ts` (+öğretmen portalı ve kiosk ekranları, açık+koyu — mevcut DESIGN_SHOTS bayrak deseni ve login yardımcıları aynen)
- Modify: `docs/arsiv/eski-uygulama/STYLE_GUIDE.md` (kapsam satırı: "V0+V1+V2 tamam (tarih); V3 (yönetici) bekliyor")

- [ ] **Step 1: Screenshot genişletmesi** — `DESIGN_SHOTS=1 npx playwright test test/e2e/design-screenshots.spec.ts` → yeni dosyalar `.superpowers/screens/v2-after/` (yerel oturum artefaktı — repoya dahil değildir); bayraksız SKIP kanıtı.
- [ ] **Step 2: Tam kapı** — `npm run lint && npm run test:unit && npm run test:ui && npm run build && node scripts/check-bundle-budget.mjs && npx playwright test`. design-guard borç sayacının ÖNCE/SONRA değerini rapora yaz (V1 sonunda 73 idi).
- [ ] **Step 3: STYLE_GUIDE + commit** — `git commit -m "feat(tasarim): V2 kapanışı — öğretmen+kiosk ekran görüntüleri, kılavuz güncellemesi"`.

---

## Görev Bağımlılıkları

```
1 ─► 2 ─► 3 ─► 4 ─► 5 ─► 6   (sıralı: 1 cls-ölümü sonrakilerin Badge kullanımını sadeleştirir;
                              2-4 aynı guard dosyasına dokunur; 5 bağımsız ama sıra korunur)
```
