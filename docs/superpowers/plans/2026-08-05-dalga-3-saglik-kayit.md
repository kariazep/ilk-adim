# Dalga 3 — Sağlık & Kayıt Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** İlkadım'ın sağlık/evrak/ilaç/gelişim ekranlarını birebir klonlamak + spec'in
iki YENİ akışını (mazeret bildirimi, acil-kişi talepleri) eklemek — 6 yeni tablo,
1 yeni EF, AI aksiyonu, 6 ekran yüzü.

**Architecture:** Spec: `docs/superpowers/specs/2026-08-05-dalga-3-saglik-kayit-design.md`
(7 bağlayıcı kullanıcı kararı). Dikey dilimler: sağlık (şema+göç→RPC→form→ekran) →
ilaç → gelişim (+AI) → evrak (+EF) → mazeret → acil-kişi → e2e → doküman senkronu.
Her yazma yolu SECURITY DEFINER RPC/EF (ÜÇ KAPI); sağlık yazmaları health_data
rıza-kapılı fail-closed.

**Tech Stack:** React 19 + Vite + Tailwind v4 token'ları · TanStack Query ·
Supabase (Postgres/RLS/EF) · pgTAP · vitest · Playwright.

## Global Kısıtlar

- Görsel kaynak = **canlı yayın commit'i `4ff0a4c`** (`git show 4ff0a4c:src/components/...`);
  `a4ec366~1` yalnız çelişmediğinde. Ham sınıf çevirileri (D1/D2 sözlüğü):
  `font-black`→`font-semibold` · `text-[10px]`→`text-caption` · ham renk aileleri
  (emerald/amber/rose/indigo/sky/orange)→`semantic-*`/`accent-*`/`natural-*` ·
  `bg-white`→`bg-natural-surface-raised` · `dark:` YASAK. **Kaynak sayımı spec'i yener**
  (D2 MEB dersi) — sabit listeleri kaynaktan çıkar, farkı rapora yaz.
- Her domain değişikliğinde: `organization_id not null` İLK kolon · RLS AÇIK ·
  izolasyon NEGATİF pgTAP (`supabase/tests/database/NN_*.sql`, sıradaki NN=31) ·
  iş kuralı SQL/RPC/EF'te (ÜÇ KAPI: rol + abonelik + girdi; `coalesce` fail-closed) ·
  her RPC kendi grant bloğunu taşır (`revoke from public; grant execute to
  authenticated, service_role;`) · enum-benzeri text kolonlarda CHECK.
- Veli/öğretmen YAZMA yolları yalnız RPC/EF (tabloya insert policy açılmaz);
  `service_role` frontend'e girmez; kodda okul adı sabiti yazılmaz.
- **health_data rıza kapısı (spec karar 4):** `save_health_profile` ve
  `log_medication` rıza yoksa `riza_yok` hatasıyla fail-closed reddeder. Rıza durumu
  `consents` tablosundan `revoked_at`'ten türetilir, `granted` kolonundan DEĞİL
  (D1 Görev 9 kuralı): geçerli rıza = `consent_type='health_data' and subject_type='child'
  and subject_id=<child> and granted and revoked_at is null` en GÜNCEL satır.
- **audit_log kapalı katalog (§7.2c):** her yeni `insert into audit_log` ÖNCE
  `packages/shared/src/audit-actions.ts`'e anahtar ekler (bekçi: `audit-actions.test.ts`).
  D3 anahtarları: `health_profile.updated` (G2) · `medication.given` (G5) ·
  `development_report.published` (G8) · `child_document.updated` (G12) ·
  `absence_notice.created`, `absence_notice.resolved` (G15) · `contact.requested`,
  `contact.resolved` (G17).
- Ekranda ham `<button>`/`<input>`/`<select>` yok — `components/ui`; her kart/ekran
  4 durum (yükleniyor iskelet / boş / hata / yetkisiz); iki temada çalışır;
  kategori/kimlik etiketi asla semantic tone almaz (accent pill).
- YENİ npm bağımlılığı YOK. Tüm yeni rotalar lazy; bundle ≤ 260 KB
  (`npm run check:bundle`). Lazy-feature api modülleri EAGER bileşenlere sızmaz
  (D2 final dersi: sidebar-eager tuzağı — eager tüketici gerekiyorsa yaprak modül).
- Türkçe Conventional Commits + trailer `Co-Authored-By: Claude Fable 5
  <noreply@anthropic.com>`; izinli tipler `feat|fix|docs|test|refactor|chore`.
- npm işleri `apps/web` içinde; `npx supabase` kökten. UI metni değişen HER görevde
  `apps/web/e2e` nav-etiketi taraması (Dalga 0.5 dersi).
- Kullanıcı-görünür metinlerde "Öğrenci"; veli-yüzü metinlerde "çocuğunuz" serbest.
- Push YOK — yalnız yerel commit.

## Kaynak envanteri (git-show işaretçileri)

- Sağlık ekranı: `git show 4ff0a4c:src/components/HealthPanel.tsx` (yapı `:387-949`,
  modal `:768-932`, kaydet `:223-262`, maske `:120-132`).
- Sağlık çevirileri + 8 alerji/6 hastalık sabiti:
  `git show 4ff0a4c:src/lib/i18n/translations/health.ts` (sabitler `:82-88` civarı ve
  bileşendeki çoklu-seçim listeleri).
- Evrak ekranı: `git show 4ff0a4c:src/components/CompliancePanel.tsx` (yapı `:418-919`,
  toggle `:118-160`, tebligat modalı `:757-915`); 8 belge türü:
  `git show 4ff0a4c:src/types.ts` (`DocumentChecklist` `:18-26`).
- İlaç: `git show 4ff0a4c:src/components/medication/MedicationTracker.tsx` (`:158-343`) +
  `ParentMedicationCard.tsx`; tip `types.ts:369-383`; `medication.*` çevirileri
  `git show 4ff0a4c:src/lib/i18n/translations/service.ts` (dosya adı yanıltıcı — ilaç
  anahtarları burada).
- Gelişim: `git show 4ff0a4c:src/components/development/DevelopmentReportComposer.tsx` +
  `ParentDevelopmentCard.tsx`; istatistik `src/utils/development.ts:15-34`; tip
  `types.ts:349-363`; çeviriler `translations/devreport.ts`.
- ÜÇ KAPI RPC emsali: `supabase/migrations/20260805104000_mesajlasma_rpc.sql`
  (`send_message` — rol/abonelik/girdi sırası + grant bloğu + audit kalıbı).
- Durum-makinesi emsali: `git grep -n "resolve_kvkk_request" supabase/migrations`
  (pending→approved|rejected + zorunlu not + FOR UPDATE).
- EF HMAC emsali: `supabase/functions/manage-media/index.ts` (upload_sig üretim/doğrulama,
  request-upload/finalize/sign-view/delete aksiyon yapısı).
- AI EF: `supabase/functions/ai-assistant/index.ts` (sayaç + abonelik kapısı + gemini
  çağrı kalıbı). DİKKAT: `supabase/functions/health` BAŞKA şey (uptime ucu) — dokunma.
- Rıza altyapısı: `supabase/migrations/20260804110000_consents.sql` (`set_consent`,
  `consent_type` CHECK) + `apps/web/src/routes/settings/privacy.tsx`.
- Mevcut stub'lar: `apps/web/src/routes/router.tsx:186-187` (`/documents`, `/health`
  YakindaPage) · öğretmen sekmeleri `apps/web/src/features/teacher-portal/components/
  sekme-cubugu.tsx` (`ilac`, `gelisim` id'leri) + `routes/portal/teacher.tsx:52-54` ·
  veli mini-kartları `apps/web/src/routes/portal/parent.tsx:152-194` +
  `features/parent-portal/messages.ts` (`miniKart.ilac`, `miniKart.gelisim`).
- attendance: `unique (child_id, date)`, status `present|absent|late|excused`
  (`supabase/migrations/20260727223254_operations.sql:16,24`).
- Göç kaynağı: `children.blood_type/allergies/medical_notes/special_notes`
  (`20260727221226_domain_core.sql:38-57`) · form `apps/web/src/features/children/
  components/child-form.tsx:237-296` · detay `apps/web/src/routes/children/detail.tsx:308-330` ·
  `upsert_child_with_guardians` (`20260730100000_children.sql:39-250`).

---

### Görev 1: Sağlık şeması + göç + @shared sabitleri

**Files:**
- Create: `supabase/migrations/<ts>_saglik_sema.sql`,
  `packages/shared/src/health.ts`, `supabase/tests/database/31_child_health_profiles.sql`
- Modify: `packages/shared/src/index.ts` (export), `supabase/seed.sql`

**Interfaces:**
- Produces: `child_health_profiles` tablosu (kolonlar spec yapı taşı 1 birebir:
  `organization_id, child_id unique, blood_type, allergies text[], allergy_notes,
  illnesses text[], diet_notes, medication_notes, emergency_notes, special_condition,
  updated_by, updated_at`) · `@shared/health`: `HEALTH_ALLERGIES` (8 slug+etiket),
  `HEALTH_ILLNESSES` (6), `saglikProfiliSchema` (zod), `SaglikProfili` tipi.
  G2 RPC'leri ve G3-G4 UI bu adlara bağlanır.

- [ ] **Adım 1: Sabitleri KAYNAKTAN çıkar** — `git show 4ff0a4c:src/components/HealthPanel.tsx`
  modal çoklu-seçim listeleri + `translations/health.ts` etiketleri: 8 alerji + 6 kronik
  hastalık değerini `packages/shared/src/health.ts`'e `{ slug, etiket }[]` olarak yaz
  (slug ASCII: `sut`, `yumurta`, `fistik`... kaynaktaki Türkçe etiketler aynen).
  Sayı kaynakla uyuşmazsa KAYNAK kazanır, farkı rapora yaz. `saglikProfiliSchema`:
  tüm alanlar opsiyonel/nullable; `allergies`/`illnesses` slug-enum dizisi; metin
  alanları ≤2000. `packages/shared/src/index.ts`'e export ekle;
  `apps/web` içinde `npm run test -- shared` yeşil.
- [ ] **Adım 2: Migration — tablo + RLS + göç** —
  (a) tablo: spec kolonları; `unique (child_id)`; `organization_id` FK + not null İLK;
  CHECK'ler: array elemanları slug listesinde (`allergies <@ ARRAY[...]::text[]`).
  (b) RLS: SELECT owner/admin (org) + teacher (`child_id in (select
  public.current_teacher_child_ids())`); **veli policy'si YOK**; INSERT/UPDATE/DELETE
  policy'si YOK (yalnız RPC).
  (c) GÖÇ: `insert into child_health_profiles (organization_id, child_id, blood_type,
  allergy_notes, emergency_notes, special_condition) select organization_id, id,
  blood_type, allergies, medical_notes, special_notes from children where deleted_at
  is null and (blood_type is not null or allergies is not null or medical_notes is
  not null or special_notes is not null);` — göç ÖNCESİ/SONRASI sayım `raise notice`
  ile; sonra `alter table children drop column blood_type, drop column allergies,
  drop column medical_notes, drop column special_notes;` (bağımlı view/RPC kırıkları
  Adım 3'te yakalanır — `upsert_child_with_guardians` G2'de güncellenecek; bu görevde
  migration içinde geçici uyum gerekiyorsa RPC gövdesinden bu 4 alanı çıkaran
  `create or replace` AYNI migration'a konur, davranış değişikliği raporlanır).
- [ ] **Adım 3: `npx supabase db reset` (kökten)** — temiz geçmeli; seed'deki demo
  çocuklara sağlık verisi ekle (Elif: alerji `fistik` + özel durum metni; göç yolunu
  da kanıtlamak için seed children insert'lerinde eski kolon KULLANILMAZ, doğrudan
  yeni tabloya insert).
- [ ] **Adım 4: pgTAP 31** — plan(N): tablo var/kolonlar/RLS açık; owner görür;
  teacher kendi sınıfındaki çocuğun profilini görür, BAŞKA sınıfınkini görmez;
  **veli (gerçek guardian fixture) 0 satır görür**; org-B izolasyonu; direkt INSERT
  `42501`. Koş: `npx supabase test db` TAMAMI yeşil.
- [ ] **Adım 5: Commit** — `feat(sema): child_health_profiles + children sağlık
  kolonları göçü + @shared sağlık sabitleri + pgTAP`

### Görev 2: Sağlık RPC'leri + rıza kapısı

**Files:**
- Create: `supabase/migrations/<ts>_saglik_rpc.sql`
- Modify: `packages/shared/src/audit-actions.ts` (+`health_profile.updated`),
  `supabase/tests/database/31_child_health_profiles.sql` (plan(N) artar)

**Interfaces:**
- Consumes: G1 tablosu + `@shared/health` slug'ları.
- Produces: `save_health_profile(p_org uuid, p_child uuid, p_profile jsonb) returns void`
  (jsonb anahtarları: blood_type, allergies, allergy_notes, illnesses, diet_notes,
  medication_notes, emergency_notes, special_condition — hepsi ops.) ·
  `get_child_health_summary(p_org uuid, p_child uuid) returns jsonb`
  (`{special_condition: text|null, riza_var: boolean}`). G3-G4 api bunları çağırır.
- Produces (kural): geçerli-rıza SQL ifadesi — `exists (select 1 from consents c
  where c.organization_id=p_org and c.subject_type='child' and c.subject_id=p_child
  and c.consent_type='health_data' and c.granted and c.revoked_at is null and
  c.id=(select id from consents ... order by created_at desc limit 1))` kalıbı;
  G5 `log_medication` AYNI ifadeyi kopyalar.

- [ ] **Adım 1: `save_health_profile`** — security definer, ÜÇ KAPI: rol
  `coalesce(public.current_role(p_org),'')` in `('owner','admin')` VEYA teacher +
  çocuk `current_teacher_child_ids()` içinde; abonelik bloğu `send_message`'takiyle
  BİREBİR; girdi: jsonb alan doğrulamaları (slug'lar `@shared` listesiyle aynı sabit
  dizi SQL'de tekrar, metinler ≤2000, bilinmeyen anahtar `gecersiz_girdi`).
  **RIZA KAPISI:** geçerli health_data rızası yoksa `riza_yok` raise (fail-closed;
  Global Kısıtlar'daki revoked_at kuralı). Upsert `on conflict (child_id) do update`
  + `updated_by/updated_at`. Audit `health_profile.updated` (önce katalog + bekçi
  testi). Grant bloğu.
- [ ] **Adım 2: `get_child_health_summary`** — security definer; owner/admin/teacher-of-child
  → `{special_condition, riza_var}` tam; guardian-of-child → rıza VARSA
  `special_condition`, yoksa `{special_condition: null, riza_var: false}`; hiçbiri
  değilse `yetkisiz`. (Veli maskeleme = null döndürme; UI maske metnini kendisi basar.)
- [ ] **Adım 3: `upsert_child_with_guardians` güncelle** — sağlık parametreleri
  imzadan/gövdeden çıkar (G1 Adım 2'de yapılmadıysa); çağrı yüzeyi
  `apps/web`'de grep'le doğrulanır (`git grep -n "upsert_child_with_guardians"
  apps/web packages`) — imza değişikliği G3'te forma yansıyacak, burada yalnız SQL.
- [ ] **Adım 4: pgTAP ekle** — (1) owner rıza YOKKEN kaydet → `riza_yok`;
  (2) `set_consent` ile rıza ver → kaydet BAŞARILI + audit satırı `health_profile.updated`;
  (3) rıza geri çek (`revoked_at` dolu) → tekrar kaydet `riza_yok` (revoked_at kuralı
  kanıtı); (4) teacher kendi sınıfı başarılı, başka sınıf `yetkisiz`; (5) parent
  `save_health_profile` → `yetkisiz`; (6) summary: veli rıza yokken null+false,
  rıza verilince metin döner; (7) org-B `gecersiz_girdi|yetkisiz`. `db reset` + pgTAP
  TAMAMI yeşil.
- [ ] **Adım 5: Commit** — `feat(rpc): sağlık profili kaydet/özet RPC'leri —
  health_data rıza kapısı fail-closed + audit + pgTAP`

### Görev 3: Çocuk formu/detayı yeni sağlık API'sine + rıza checkbox + künye

**Files:**
- Create: `apps/web/src/features/health/api.ts`, `apps/web/src/features/health/messages.ts`
- Modify: `apps/web/src/features/children/components/child-form.tsx`,
  `apps/web/src/routes/children/detail.tsx`,
  `apps/web/src/features/children/api.ts` (upsert imza uyumu),
  `apps/web/src/features/parent-portal/components/kunye-karti.tsx` (özel-durum kaynağı),
  ilgili vitest dosyaları (`apps/web/tests/routes/children*.test.tsx`,
  `parent-portal.test.tsx`)

**Interfaces:**
- Consumes: G2 RPC'leri.
- Produces: `features/health/api.ts` → `healthKeys{profile(orgId,childId),
  summary(orgId,childId)}`, `fetchHealthProfile(orgId,childId)` (SELECT — personel),
  `saveHealthProfile(orgId,childId,profil)` (RPC), `fetchHealthSummary(orgId,childId)`
  (RPC). G4 ekranı ve veli künyesi bu modülü kullanır. `messages.ts`: alan etiketleri +
  `riza_yok` hata sözlüğü ("Sağlık verisi işlenmesi için veli rızası gerekli").

- [ ] **Adım 1: api + messages modülleri** — kalıp `features/messages/api.ts` (D2);
  hata sözlüğü kalıbı `features/messages/messages.ts`.
- [ ] **Adım 2: child-form** — "Sağlık" kartı yeni yapıya: kan grubu Select +
  alerji ÇOKLU-SEÇİM (8 sabit — `components/ui` checkbox grubu) + hastalık çoklu-seçim
  (6) + 4 metin alanı; form değerleri `child_health_profiles`'tan yüklenir, kayıt
  `saveHealthProfile` AYRI çağrısıyla (upsert_child'dan bağımsız; sıra: önce çocuk
  upsert, sonra sağlık — sağlık hatası çocuğu geri almaz, hata bandı gösterir).
  **KVKK bölümüne `health_data` rıza checkbox'ı** foto rızasının yanına
  (`legal/acik-riza.md` iki-kalem yapısı; işaretlenince `set_consent` çağrılır —
  privacy.tsx'teki çağrı kalıbı). Rıza işaretli DEĞİLKEN sağlık alanları disabled +
  açıklama metni (fail-closed'un form yüzü).
- [ ] **Adım 3: Çocuk detayı + künye** — detay "Genel" sekmesi yeni tablodan okur
  (alerji/hastalık accent-pill listesi, metin alanları); veli künye kartındaki
  özel-durum `fetchHealthSummary`'ye bağlanır (null → "—"). e2e nav-etiketi taraması
  (`grep -rn "Sağlık" apps/web/e2e`).
- [ ] **Adım 4: Vitest** — form: rıza kapalıyken sağlık alanları disabled; rıza +
  alerji seçimi kaydet → `saveHealthProfile` doğru parametrelerle; künye: summary
  null+false iken maske metni ("Rıza bekleniyor" değil — nötr "—"), metin varsa
  gösterir. Koş: `npx vitest run` TAMAMI.
- [ ] **Adım 5: `npx tsc --noEmit` + eslint + tam vitest + Commit** —
  `feat(cocuk): sağlık bölümü child_health_profiles'a bağlandı + health_data rıza
  checkbox'ı + veli künye maskeli özel-durum`

### Görev 4: /health ekranı (HealthPanel klonu)

**Files:**
- Create: `apps/web/src/features/health/components/saglik-paneli.tsx`,
  `saglik-istatistik.tsx`, `saglik-tablosu.tsx`, `saglik-duzenle-modal.tsx`,
  `apps/web/src/routes/health/index.tsx`, `apps/web/tests/routes/health.test.tsx`
- Modify: `apps/web/src/routes/router.tsx:187` (stub → lazy gerçek sayfa),
  `apps/web/src/features/health/api.ts` (+liste sorgusu), `messages.ts`,
  `packages/shared/src/permissions.ts` (+`health.manage`: owner/admin/teacher —
  nav `/health` bağını kontrol et: `git grep -n "'/health'" apps/web/src/components/layout`)

**Interfaces:**
- Consumes: G3 api + `@shared/health` sabitleri.
- Produces: `/health` GERÇEK ekran; `fetchHealthProfiles(orgId)` (org-tüm profiller +
  children join — personel RLS'i sınırlar).

- [ ] **Adım 1: Kaynağı diff'le** — `git show 4ff0a4c:src/components/HealthPanel.tsx`
  yapı sırası BİREBİR: 4 istatistik kartı (Toplam Bildirimli / Gıda Alerjisi /
  Kronik Rahatsızlık / Yemekhane & Revir Yazdır butonu) → sınıf yoğunluk özet
  kartları → arama + 3 filtre (Şube / Grup / Alerji|Hastalık|Özel Durum|Yok) →
  tablo (Ad·Grup·Sınıf·Alerjiler·Hastalıklar·Diyet·İlaç/Acil·Sağlık Kartı yazdır) →
  modal editör. Renk çevirisi Global Kısıtlar sözlüğüyle; `health-highlight-*`
  karşılığı token'lı `<span>` vurguları (yeni token GEREKMEZ — semantic/accent
  aileleri yeter; gerekirse app.css'e ekleme GEREKÇESİYLE rapora).
- [ ] **Adım 2: Ekran + modal** — modal kaydet `saveHealthProfile`; rıza yoksa satır
  "Rıza yok" `semantic-warning` rozeti + modal kaydet disabled + açıklama.
  Yazdırmalar `window.print` (kura tutanak emsali — `git grep -n "window.print"
  apps/web/src`): Yemekhane & Revir listesi + tek-öğrenci Sağlık Kartı.
  4 durum × 2 tema; rota lazy.
- [ ] **Adım 3: Vitest** — istatistik sayımları (fixture 3 profil); filtre daraltması;
  rıza-yok satırında kaydet disabled; yetkisiz durum (parent render → yetkisiz ekranı).
- [ ] **Adım 4: bundle + tarama + Commit** — `npm run check:bundle` ≤260;
  `feat(saglik): Sağlık & Özel Durum ekranı — İlkadım HealthPanel klonu`

### Görev 5: medication_logs şema + RPC

**Files:**
- Create: `supabase/migrations/<ts>_ilac_sema.sql`,
  `supabase/tests/database/32_medication_logs.sql`
- Modify: `packages/shared/src/audit-actions.ts` (+`medication.given`),
  `packages/shared/src/messages.ts` DEĞİL — yeni `packages/shared/src/medication.ts`
  (`ilacKaydiSchema`: medication ≤200 zorunlu, note ≤500 ops.), `supabase/seed.sql`

**Interfaces:**
- Consumes: G2'nin geçerli-rıza SQL ifadesi (BİREBİR kopya).
- Produces: `medication_logs` (organization_id, child_id, medication, note,
  given_by, given_at, created_at) · `log_medication(p_org uuid, p_child uuid,
  p_medication text, p_note text default null) returns uuid`. G6-G7 UI bunları kullanır.

- [ ] **Adım 1: Migration** — tablo (İLK kolon org, FK'ler, index `(child_id,
  given_at desc)`); RLS SELECT: owner/admin + teacher-of-child + guardian-of-child;
  **UPDATE/DELETE policy'si ve RPC'si YOK** (değişmezlik — spec); INSERT policy YOK.
  `log_medication`: ÜÇ KAPI — rol YALNIZ `teacher` (kendi sınıf çocuğu; owner/admin
  `yetkisiz` — send_message emsali) + abonelik + girdi (`ilacKaydiSchema` sınırları
  SQL'de) + **rıza kapısı** (G2 ifadesi). `given_at = now()`, `given_by = auth.uid()`.
  Audit `medication.given`. Grant bloğu.
- [ ] **Adım 2: Seed** — Elif'e demo-ogretmen'den 2 kayıt (biri bugün, biri dün —
  veli kartındaki "Bugün" rozetini besler).
- [ ] **Adım 3: pgTAP 32** — teacher kendi sınıfına yazar (uuid döner) + audit satırı;
  owner → `yetkisiz`; parent → `yetkisiz`; başka sınıf teacher → `yetkisiz`;
  rıza yokken → `riza_yok`; 201-karakter ilaç adı → `gecersiz_girdi`; veli kendi
  çocuğunun kayıtlarını GÖRÜR, başka çocuğu GÖRMEZ; org-B izolasyon; direkt
  UPDATE/DELETE `42501`. `db reset` + pgTAP tamamı.
- [ ] **Adım 4: Commit** — `feat(sema): medication_logs değişmez ilaç kaydı +
  log_medication rıza-kapılı RPC + pgTAP`

### Görev 6: Öğretmen portalı "İlaç Takibi" sekmesi

**Files:**
- Create: `apps/web/src/features/teacher-portal/components/ilac-sekmesi.tsx`,
  `apps/web/src/features/medication/api.ts`, `apps/web/src/features/medication/messages.ts`,
  `apps/web/tests/routes/teacher-portal-ilac.test.tsx`
- Modify: `apps/web/src/routes/portal/teacher.tsx` (Yakında → gerçek),
  `apps/web/src/features/teacher-portal/messages.ts` (sekme metinleri varsa taşı)

**Interfaces:**
- Consumes: G5 RPC + medication_logs SELECT; G3 `fetchHealthProfile`
  (medication_notes → "İlaç planı var" rozeti).
- Produces: `features/medication/api.ts` → `medicationKeys{list(orgId,childId),
  today(orgId)}`, `fetchMedicationLogs`, `logMedication`. G7 veli kartı AYNI api'yi
  kullanır (nötr modül — teacher-portal'a bağımlılık YASAK, D2 sohbet-akisi dersi).

- [ ] **Adım 1: Kaynak diff** — `git show 4ff0a4c:src/components/medication/
  MedicationTracker.tsx` sıra BİREBİR: (1) öğrenci listesi + arama + accordion form
  (ilaç adı + doz-not) — "İlaç planı var" rozeti `accent-orange`
  (health profili `medication_notes` dolu); (2) "Bugünkü Kayıtlar"; (3) "Geçmiş
  Kayıtlar" (son 30, bugün hariç). Kaydet başarısı inline `semantic-success` bandı
  (D2 Görev 8 hükmü — toast DEĞİL).
- [ ] **Adım 2: Sekme + api** — `routes/portal/teacher.tsx`'te `ilac` YakindaSekme →
  `IlacSekmesi`; rıza-yok çocukta form disabled + uyarı satırı (`riza_yok` sözlüğü).
- [ ] **Adım 3: Vitest** — kayıt akışı mock RPC ile; rıza-yok disabled; "Bugün"
  ayrımı; sekme artık Yakında değil.
- [ ] **Adım 4: bundle + Commit** — `feat(ilac): öğretmen İlaç Takibi sekmesi —
  MedicationTracker klonu`

### Görev 7: Veli "İlaç Kayıtları" kartı

**Files:**
- Create: `apps/web/src/features/parent-portal/components/ilac-karti.tsx`
- Modify: `apps/web/src/routes/portal/parent.tsx` (mini-kart → gerçek kart, İlkadım
  kart SIRASINA), `apps/web/src/features/parent-portal/messages.ts`,
  `apps/web/tests/routes/parent-portal.test.tsx`

**Interfaces:**
- Consumes: G6 `features/medication/api.ts` (fetchMedicationLogs — RLS veliyi kendi
  çocuğuna sınırlar).

- [ ] **Adım 1: Kaynak diff** — `git show 4ff0a4c:src/components/medication/
  ParentMedicationCard.tsx`: salt-okunur liste ≤20 kayıt, "Bugün" `semantic-success`
  rozeti, veren kişi + not gösterimi; boş durum metni kaynak-sadık.
- [ ] **Adım 2: Kart + yerleşim** — İlkadım kart sırası: Karne → Mesajlar → Galeri →
  Aidat → ... → **İlaç Kayıtları** → **Gelişim Raporları** → KVKK → Duyurular
  (`ParentPortalPanel.tsx:750-777` sırası); `miniKart.ilac` kaldırılır (5→4 geçici;
  G11'de 4→3).
- [ ] **Adım 3: Vitest + Commit** — kart kayıtları listeler; "Bugün" rozeti; boş durum.
  `feat(ilac): veli İlaç Kayıtları kartı — ParentMedicationCard klonu`

### Görev 8: development_reports şeması + RPC'ler

**Files:**
- Create: `supabase/migrations/<ts>_gelisim_sema.sql`,
  `supabase/tests/database/33_development_reports.sql`,
  `packages/shared/src/development.ts` (`gelisimRaporuSchema`: body ≤10000,
  period_start ≤ period_end)
- Modify: `packages/shared/src/audit-actions.ts` (+`development_report.published`),
  `supabase/seed.sql` (Elif'e 1 yayınlanmış + 1 taslak rapor)

**Interfaces:**
- Produces: `development_reports` tablosu ·
  `save_development_report(p_org uuid, p_child uuid, p_period_start date,
  p_period_end date, p_body text, p_report uuid default null) returns uuid` (taslak
  oluştur/güncelle) · `publish_development_report(p_org uuid, p_report uuid) returns void` ·
  `get_development_stats(p_org uuid, p_child uuid, p_start date, p_end date) returns jsonb`
  (`{days_with_attendance, present_days, absent_days, excused_days, attendance_rate,
  days_with_reports, mood_counts, sleep_counts, food_counts, activity_highlights,
  teacher_notes}` — İlkadım `computeDevelopmentStats` alan adlarının snake_case'i).
  G9 EF + G10-G11 UI bunlara bağlanır.

- [ ] **Adım 1: Migration** — tablo (status CHECK draft|published; index
  `(child_id, status)`); RLS SELECT: personel (teacher kendi sınıfı) + guardian
  YALNIZ `status='published'` ve kendi çocuğu; yazma policy YOK.
  `save_development_report`: teacher-of-child ÜÇ KAPI; `p_report` null → insert
  draft, dolu → SAHİBİ olduğu draft'ı günceller (`published` gövdesi `gecersiz_durum`).
  `publish_development_report`: teacher-of-child; draft → published +
  `published_at=now()` + audit. `get_development_stats`: teacher-of-child +
  owner/admin; attendance + daily_reports agregaları (İlkadım `development.ts:15-34`
  sayaçları; activity_highlights ≤5, teacher_notes ≤3 — metin kırpma ≤200).
- [ ] **Adım 2: pgTAP 33** — taslak veli GÖRMEZ / yayınlanmışı görür; başka çocuk
  görmez; teacher başka sınıfa yazamaz; publish sonrası save `gecersiz_durum`;
  publish audit satırı; stats teacher-of-class döner + parent `yetkisiz`; org-B
  izolasyon. `db reset` + pgTAP.
- [ ] **Adım 3: Commit** — `feat(sema): development_reports taslak/yayın + istatistik
  RPC'leri + pgTAP`

### Görev 9: AI EF genişletmesi — development-report aksiyonu

**Files:**
- Modify: `supabase/functions/ai-assistant/index.ts` (+`development-report` aksiyonu).
  Frontend çağrısı BU GÖREVDE YOK — `generateDevelopmentDraft` sarmalayıcısını G10
  yazar (mevcut assistant çağrı kalıbı: `git grep -n "ai-assistant" apps/web/src`).

**Interfaces:**
- Consumes: G8 `get_development_stats`.
- Produces: EF `development-report` aksiyonu — girdi `{organization_id, child_id,
  period_start, period_end}`; EF stats RPC'sini KENDİ çağırır (istemciden istatistik
  ALMAZ — güven sınırı), prompt = çocuk adı + agrega; çıktı `{text: string}`.
  Sayaç + abonelik: mevcut aksiyonla AYNI havuz/kapılar. G10 "AI ile Oluştur" butonu
  bunu çağırır.

- [ ] **Adım 1: EF aksiyonu** — mevcut aksiyon yapısını incele (`supabase/functions/
  ai-assistant/index.ts`); yeni aksiyon: kimlik + rol (teacher-of-child; user-JWT'li
  sorguyla doğrula) + abonelik + günlük sayaç (AYNI sayaç — sayaç-önce kanıtı Aşama 14
  dersi) → `get_development_stats` (service çağrısı, p_org/p_child EF doğrulamasından) →
  `gemini-3.6-flash` prompt: "Anaokulu gelişim raporu taslağı yaz" + ad + agrega
  İSTATİSTİK JSON'u (ham not metinleri, sağlık verisi, mesaj İÇERİĞİ GİRMEZ —
  activity_highlights/teacher_notes zaten ≤200 kırpık özet; spec karar 3).
- [ ] **Adım 2: Canlı duman** — `npx supabase functions serve` + curl: teacher JWT
  ile taslak döner; parent JWT `403`; sayaç artışı DB'den kanıtlanır (sorgu çıktısı
  rapora).
- [ ] **Adım 3: Commit** — `feat(ai): gelişim raporu taslağı EF aksiyonu — agrega-only
  prompt + ortak sayaç`

### Görev 10: Öğretmen "Gelişim Raporu (AI)" sekmesi

**Files:**
- Create: `apps/web/src/features/development/api.ts`, `messages.ts`,
  `apps/web/src/features/teacher-portal/components/gelisim-sekmesi.tsx`,
  `apps/web/tests/routes/teacher-portal-gelisim.test.tsx`
- Modify: `apps/web/src/routes/portal/teacher.tsx` (`gelisim` → gerçek)

**Interfaces:**
- Consumes: G8 RPC'leri + G9 EF çağrısı.
- Produces: `developmentKeys{list(orgId,childId), stats(...)}`,
  `fetchDevelopmentReports`, `saveDevelopmentReport`, `publishDevelopmentReport`,
  `generateDevelopmentDraft` (EF). G11 veli kartı AYNI api'den `fetchDevelopmentReports`
  kullanır (nötr modül).

- [ ] **Adım 1: Kaynak diff** — `git show 4ff0a4c:src/components/development/
  DevelopmentReportComposer.tsx` akışı BİREBİR: öğrenci seç + dönem (başlangıç/bitiş
  date input) → istatistik önizleme kartı → "AI ile Oluştur" (`Sparkles` ikonu,
  sage→emerald degrade buton → `bg-gradient` token karşılığı; kota/hata durumunda
  dürüst hata bandı — "Simülasyon" rozeti YOK, spec karar 3) → düzenlenebilir
  textarea → "Taslak Kaydet" / "Yayınla" (yayın onayı `components/ui` AlertDialog —
  `window.confirm` DEĞİL, D2 yerleşik konvansiyon); amber Taslak / yeşil Yayınlandı
  rozetleri; geçmiş raporlar listesi.
- [ ] **Adım 2: Vitest** — taslak kaydet çağrısı; yayınla onay diyaloğu; AI hata
  durumunda elle yazmanın açık kaldığı; sekme Yakında değil.
- [ ] **Adım 3: bundle + Commit** — `feat(gelisim): öğretmen Gelişim Raporu (AI)
  sekmesi — Composer klonu`

### Görev 11: Veli "Gelişim Raporları" kartı

**Files:**
- Create: `apps/web/src/features/parent-portal/components/gelisim-karti.tsx`
- Modify: `apps/web/src/routes/portal/parent.tsx` (mini-kart → gerçek; Yakında 4→3),
  `apps/web/src/features/parent-portal/messages.ts`,
  `apps/web/tests/routes/parent-portal.test.tsx`

**Interfaces:**
- Consumes: G10 `features/development/api.ts` (RLS veliyi published+kendi çocuğuna
  sınırlar).

- [ ] **Adım 1: Kaynak diff** — `ParentDevelopmentCard.tsx`: yalnız Yayınlandı
  raporlar, dönem + yazan; "Görüntüle/Yazdır" — yazdırma yeni pencere + İlkadım'ın
  `esc()` XSS kaçışı kalıbının karşılığı (React zaten kaçışlar; yazdırma penceresi
  şablonunda `textContent` kullan, innerHTML'e ham metin BASMA).
- [ ] **Adım 2: Vitest + Commit** — taslak render edilmez (fixture'da published-only
  geldiğini assert eden sorgu-parametre testi); yazdır penceresi çağrısı.
  `feat(gelisim): veli Gelişim Raporları kartı`

### Görev 12: child_documents şeması + toggle RPC

**Files:**
- Create: `supabase/migrations/<ts>_evrak_sema.sql`,
  `supabase/tests/database/34_child_documents.sql`,
  `packages/shared/src/documents.ts` (`DOCUMENT_TYPES` 8 slug+etiket — KAYNAKTAN:
  `git show 4ff0a4c:src/types.ts` DocumentChecklist `:18-26`; `belgeToggleSchema`)
- Modify: `packages/shared/src/audit-actions.ts` (+`child_document.updated`),
  `supabase/seed.sql`

**Interfaces:**
- Produces: `child_documents` (unique(organization_id, child_id, doc_type);
  is_submitted + file_path BAĞIMSIZ) · `set_child_document(p_org uuid, p_child uuid,
  p_doc_type text, p_submitted boolean) returns void`. G13 EF `file_path`'i yazar;
  G14 ekranı ikisini kullanır.

- [ ] **Adım 1: Migration** — tablo + CHECK (8 slug) + RLS SELECT personel
  (teacher-of-child) — veli SELECT'i YOK (İlkadım'da veli evrak matrisini görmez);
  yazma policy YOK. `set_child_document`: teacher-of-child + owner/admin ÜÇ KAPI;
  upsert `on conflict (organization_id, child_id, doc_type)`; audit
  `child_document.updated` (jsonb'de doc_type + yeni durum). Grant.
- [ ] **Adım 2: pgTAP 34** — toggle upsert idempotent (iki kez aynı → tek satır);
  geçersiz doc_type `23514` (CHECK); parent SELECT 0 satır + RPC `yetkisiz`;
  teacher başka sınıf `yetkisiz`; org-B izolasyon; audit satırı; **documents
  bucket'ının storage.policies sayısı DEĞİŞMEDİ** (28_media_items'taki
  storage-policy-yokluğu assert kalıbı). `db reset` + pgTAP.
- [ ] **Adım 3: Commit** — `feat(sema): child_documents 8-belge matrisi +
  set_child_document RPC + pgTAP`

### Görev 13: manage-child-documents EF

**Files:**
- Create: `supabase/functions/manage-child-documents/index.ts`
- Modify: `supabase/config.toml` (EF kaydı — manage-media satırı emsal)

**Interfaces:**
- Consumes: G12 `child_documents.file_path`; `documents` bucket (mevcut, private).
- Produces: 4 aksiyon — `request-upload` `{scope:'child-document'|'absence-notice',
  organization_id, child_id, doc_type?|notice_draft:true, file_name, content_type}`
  → `{path, token, upload_sig}`; `finalize` `{path, upload_sig, ...}` →
  child-document ise `child_documents.file_path` günceller, absence-notice ise
  YALNIZ yol doğrular (satırı G15'in `create_absence_notice`'i yazar — EF
  `{path}` döner); `sign-view` `{path}` → 1sa imzalı URL; `delete` `{path}`.
  Yol şeması: `{organization_id}/children/{child_id}/{doc_type}/{uuid}.{ext}` ve
  `{organization_id}/absence-notices/{child_id}/{uuid}.{ext}`. G14 + G16 UI çağırır.

- [ ] **Adım 1: EF** — `manage-media/index.ts`'ten HMAC `upload_sig` + aksiyon
  iskeleti kopyalanır; YETKİ MATRİSİ yol-önekine göre (spec yapı taşı 6):
  `children/…` → teacher-of-child + owner/admin (yükle/sil/görüntüle);
  `absence-notices/…` → yükleme PARENT (kendi çocuğu; user-JWT'li children
  sorgusu + `current_guardian_child_ids` doğrulaması), sign-view personel + yükleyen
  veli, delete yalnız owner/admin. Dosya sınırı 10MB; content_type beyaz-liste
  (pdf/jpg/png/webp). Audit: finalize'da `child_document.updated` (child-document
  scope'unda; absence-notice scope'unda audit'i G15 RPC'si atar — çift kayıt olmaz).
- [ ] **Adım 2: Canlı duman** — serve + curl: öğretmen evrak yükler-finalize-sign-view;
  veli `children/…` yoluna `403`; veli `absence-notices/…` yükler; org-B her yolda
  `403`. Çıktılar rapora.
- [ ] **Adım 3: Commit** — `feat(ef): manage-child-documents — evrak + mazeret-belgesi
  imzalı yükleme (HMAC, yol-önekli yetki)`

### Görev 14: /documents ekranı (CompliancePanel klonu)

**Files:**
- Create: `apps/web/src/features/documents/api.ts`, `messages.ts`,
  `components/evrak-matrisi.tsx`, `components/evrak-ozet.tsx`,
  `components/tebligat-modal.tsx`, `apps/web/src/routes/documents/index.tsx`,
  `apps/web/tests/routes/documents.test.tsx`
- Modify: `apps/web/src/routes/router.tsx:186` (stub → lazy),
  `packages/shared/src/permissions.ts` (+`documents.manage`: owner/admin/teacher)

**Interfaces:**
- Consumes: G12 RPC + SELECT; G13 EF.
- Produces: `/documents` gerçek ekran; `documentKeys`, `fetchChildDocuments(orgId)`,
  `setChildDocument`, EF sarmalayıcıları (`requestDocumentUpload`, `finalizeDocument`,
  `signDocumentView`).

- [ ] **Adım 1: Kaynak diff** — `git show 4ff0a4c:src/components/CompliancePanel.tsx`
  BİREBİR: 4 özet kartı (Genel Uyum % + ilerleme çubuğu / Tam Uyumlu / Eksik Evraklı /
  İdari Araçlar: toplu rapor Yazdır+Kopyala) → filtreler (arama, Grup, Eksik-Belge
  8-tür, Uyum Tümü|Tam|Eksik) → öğrenci × 8 belge MATRİSİ (hücre tek-tık ✓ yeşil /
  ✗ kırmızı → `semantic-success`/`semantic-danger`; başlık hover tooltip) →
  satır-genişlet: belge başına yükleme widget'ı (EF akışı) + mevcut dosyada
  sign-view linki. **Tebliğ/Bildirim modalı:** tebligat YAZISI üretimi (MEB usulü
  Sayı/Konu/Tarih; kopyala + yazdır) GERÇEK; **SMS bölümü "Yakında"** (devre-dışı +
  Yakında rozeti — D2 sahte-gönderim yasağı).
- [ ] **Adım 2: Vitest** — uyum yüzdesi hesabı (fixture: 2 öğrenci × karışık matris);
  toggle çağrısı optimistic + hata geri-alma; checkbox-dosya BAĞIMSIZLIĞI (dosya
  yüklemek is_submitted'ı değiştirmez); SMS bölümü disabled.
- [ ] **Adım 3: bundle + nav taraması + Commit** — `feat(evrak): Evrak Takibi ekranı —
  CompliancePanel klonu (matris + tebligat; SMS Yakında)`

### Görev 15: absence_notices şeması + RPC'ler

**Files:**
- Create: `supabase/migrations/<ts>_mazeret_sema.sql`,
  `supabase/tests/database/35_absence_notices.sql`,
  `packages/shared/src/absence.ts` (`ABSENCE_REASON_TYPES` 4 slug+etiket,
  `mazeretBildirSchema`: aralık ≤30 gün, geçmişe ≤30 gün, description ≤1000)
- Modify: `packages/shared/src/audit-actions.ts` (+`absence_notice.created`,
  `absence_notice.resolved`), `supabase/seed.sql` (Elif'e 1 pending talep)

**Interfaces:**
- Consumes: G13 EF yol şeması (`document_path` doğrulaması: NULL veya
  `p_org || '/absence-notices/' || p_child || '/%'` LIKE kalıbı).
- Produces: `absence_notices` tablosu · `create_absence_notice(p_org uuid,
  p_child uuid, p_from date, p_to date, p_reason text, p_description text,
  p_document_path text default null) returns uuid` · `resolve_absence_notice(p_org
  uuid, p_notice uuid, p_approve boolean, p_note text default null) returns void`.
  G16 UI bunları çağırır.

- [ ] **Adım 1: Migration** — tablo (CHECK'ler: reason 4-slug, status 3-değer,
  `date_to >= date_from`); RLS SELECT: personel (teacher-of-child) + guardian kendi
  talepleri (`requested_by = auth.uid()` DEĞİL — kendi ÇOCUĞUNUN talepleri:
  `child_id in (select public.current_guardian_child_ids())`); yazma policy YOK.
  `create_absence_notice`: parent ÜÇ KAPI (kendi çocuğu) + `mazeretBildirSchema`
  sınırları SQL'de + document_path LIKE doğrulaması; audit `absence_notice.created`.
  `resolve_absence_notice`: teacher-of-child + owner/admin; `select ... for update`;
  pending değilse `gecersiz_durum`; REDDE `p_note` zorunlu (`coalesce(trim(p_note),'')=''`
  → `gecersiz_girdi`); **ONAYDA:** `date_from..date_to` her günü için attendance
  upsert — mevcut satır `present` ise DOKUNMA, kayıtsız/`absent`/`late` günlere
  `status='excused', note='Mazeret onayı: '||notice.id` `on conflict (child_id, date)
  do update ... where attendance.status is distinct from 'present'`; çakışan present
  günler `resolution_note`'a eklenir. Audit `absence_notice.resolved`. Grant blokları.
- [ ] **Adım 2: pgTAP 35** — veli kendi çocuğuna talep açar (uuid) + audit; başka
  çocuğa `yetkisiz`; 31-gün aralık `gecersiz_girdi`; öğretmen onaylar → aralık
  günleri attendance'da `excused` (SATIR SAYISI + status assert), `present` olan gün
  DEĞİŞMEDİ; redde not zorunlu; çözülmüş talep tekrar `gecersiz_durum`; veli
  `resolve` → `yetkisiz`; org-B izolasyon. `db reset` + pgTAP.
- [ ] **Adım 3: Commit** — `feat(sema): absence_notices durum-makinesi — onayda
  otomatik excused yazımı + pgTAP`

### Görev 16: Mazeret UI — veli kartı + /attendance paneli

**Files:**
- Create: `apps/web/src/features/absence/api.ts`, `messages.ts`,
  `apps/web/src/features/parent-portal/components/mazeret-karti.tsx`,
  `apps/web/src/features/attendance/components/bekleyen-mazeretler.tsx`,
  `apps/web/tests/routes/parent-portal-mazeret.test.tsx`,
  `apps/web/tests/routes/attendance-mazeret.test.tsx`
- Modify: `apps/web/src/routes/portal/parent.tsx` (YENİ kart — Duyurular'dan önce,
  spec: İlkadım'da yoktu, belgeli ekleme), `/attendance` rota bileşeni
  (`git grep -n "attendance" apps/web/src/routes` ile bul; panel yoklama listesinin
  ÜSTÜNE), `apps/web/src/features/parent-portal/messages.ts`,
  `packages/shared/src/permissions.ts` (+`absence.resolve`: owner/admin/teacher —
  panel görünürlük kapısı)

**Interfaces:**
- Consumes: G15 RPC'leri + G13 EF (`absence-notice` scope yükleme).
- Produces: `absenceKeys{mine(orgId), pending(orgId)}`, `fetchMyAbsenceNotices`,
  `fetchPendingAbsenceNotices`, `createAbsenceNotice`, `resolveAbsenceNotice`.

- [ ] **Adım 1: Veli "Mazeret Bildir" kartı** — İlkadım'da karşılığı YOK — mevcut
  veli kart kabuğu (KVKK kartı iskeleti emsal) ile: form (tarih aralığı — day-picker
  "Bugün" öneki konvansiyonu; tür Select 4-slug; açıklama textarea; opsiyonel belge
  yükleme EF akışı) + altında "Taleplerim" listesi (pending `semantic-warning` /
  approved `semantic-success` / rejected `semantic-danger` rozet + red notu görünür).
- [ ] **Adım 2: /attendance "Bekleyen Mazeretler" paneli** — yoklama ekranının üstüne
  daraltılabilir panel: bekleyen talepler (çocuk adı + aralık + tür + açıklama +
  belge sign-view linki) + Onayla/Reddet (red → zorunlu not AlertDialog); onay
  sonrası `attendanceKeys` + `absenceKeys` invalidate (yoklama ekranı excused'ı
  hemen gösterir).
- [ ] **Adım 3: Vitest** — form doğrulamaları (aralık, tür); talep listesi durum
  rozetleri; panel onayı invalidate zinciri; red notu zorunluluğu.
- [ ] **Adım 4: bundle + nav taraması + Commit** — `feat(mazeret): veli mazeret
  bildirimi + yoklama bekleyen-mazeret paneli (onayda otomatik excused)`

### Görev 17: child_contacts şeması + RPC'ler

**Files:**
- Create: `supabase/migrations/<ts>_kisiler_sema.sql`,
  `supabase/tests/database/36_child_contacts.sql`,
  `packages/shared/src/contacts.ts` (`kisiOnerSchema`: name ≤120 zorunlu,
  relationship ≤60 zorunlu, phone E.164-benzeri regex `^\+?[0-9 ]{10,17}$`,
  can_pickup boolean)
- Modify: `packages/shared/src/audit-actions.ts` (+`contact.requested`,
  `contact.resolved`), `supabase/seed.sql` (Elif'e 1 onaylı kişi + 1 pending talep)

**Interfaces:**
- Produces: `child_contacts` tablosu · `add_child_contact(p_org uuid, p_child uuid,
  p_name text, p_relationship text, p_phone text, p_can_pickup boolean) returns uuid`
  (owner/admin → doğrudan approved) · `request_child_contact(aynı imza) returns uuid`
  (parent → pending) · `resolve_child_contact(p_org uuid, p_contact uuid,
  p_approve boolean, p_note text default null) returns void` (owner/admin) ·
  `update_child_contact(p_org uuid, p_contact uuid, p_name text, p_relationship text,
  p_phone text, p_can_pickup boolean) returns void` + `delete_child_contact(p_org uuid,
  p_contact uuid) returns void` (owner/admin, yalnız approved üstünde). G18 UI çağırır.

- [ ] **Adım 1: Migration** — tablo (İLK kolon org; status CHECK; `requested_by uuid`
  null=personel); RLS SELECT: personel (teacher-of-child dahil — teslim listesi) +
  guardian kendi çocuğunun `approved` kayıtları VE kendi çocuğunun `pending|rejected`
  talepleri; yazma policy YOK. 5 RPC — kvkk_requests durum-makinesi kalıbı
  (FOR UPDATE, redde not zorunlu); `request_child_contact` parent ÜÇ KAPI +
  `kisiOnerSchema` sınırları SQL'de; audit'ler. Grant blokları.
- [ ] **Adım 2: pgTAP 36** — personel ekler → status approved; veli önerir → pending
  + audit; veli başka çocuğa `yetkisiz`; resolve reddi not ister; onay → veli
  approved listesinde görür; teacher SELECT görür ama resolve `yetkisiz`; geçersiz
  telefon `gecersiz_girdi`; org-B izolasyon. `db reset` + pgTAP.
- [ ] **Adım 3: Commit** — `feat(sema): child_contacts acil-kişi/teslim-yetkisi
  durum-makinesi + pgTAP`

### Görev 18: Kişiler UI — veli kartı + çocuk detayı bölümü

**Files:**
- Create: `apps/web/src/features/contacts/api.ts`, `messages.ts`,
  `apps/web/src/features/parent-portal/components/kisiler-karti.tsx`,
  `apps/web/src/features/children/components/kisiler-bolumu.tsx`,
  `apps/web/tests/routes/parent-portal-kisiler.test.tsx`,
  `apps/web/tests/routes/children-kisiler.test.tsx`
- Modify: `apps/web/src/routes/portal/parent.tsx` (YENİ kart — Mazeret kartının
  ardına, Duyurular'dan önce), `apps/web/src/routes/children/detail.tsx`
  ("Veliler" sekmesine bölüm: guardian bayrakları listesinin ALTINA child_contacts),
  `apps/web/src/features/parent-portal/messages.ts`,
  `packages/shared/src/permissions.ts` (+`contacts.approve`: owner/admin —
  Onayla/Reddet + düzenle/sil görünürlük kapısı)

**Interfaces:**
- Consumes: G17 RPC'leri.
- Produces: `contactKeys{list(orgId,childId), pending(orgId)}`, `fetchChildContacts`,
  `requestChildContact`, `addChildContact`, `resolveChildContact`,
  `updateChildContact`, `deleteChildContact`.

- [ ] **Adım 1: Veli "Acil Kişiler" kartı** — onaylı kişiler listesi (ad + yakınlık
  accent-pill + telefon + "Teslim Alabilir" `semantic-success` rozeti) + "Yeni kişi
  öner" formu (`kisiOnerSchema`) + "Taleplerim" (pending/rejected + red notu).
- [ ] **Adım 2: Çocuk detayı "Kişiler" bölümü** — guardian satırlarının (Birincil /
  Teslim Alabilir / Acil Kişi rozetleri — MEVCUT) altına: child_contacts onaylı
  liste (personel düzenle/sil — owner/admin'e görünür) + bekleyen talepler
  Onayla/Reddet (red notu AlertDialog).
- [ ] **Adım 3: Vitest** — veli önerisi çağrısı; bekleyen talep onayı listeyi
  invalidate eder; teacher'da düzenle/sil butonları GÖRÜNMEZ; red notu zorunlu.
- [ ] **Adım 4: bundle + nav taraması + Commit** — `feat(kisiler): acil-kişi/teslim-yetkisi
  talep akışı — veli kartı + çocuk detayı işleme bölümü`

### Görev 19: E2E — sağlık/kayıt uçtan uca

**Files:**
- Create: `apps/web/e2e/saglik-kayit.spec.ts`
- Modify: (gerekirse) `apps/web/e2e/helpers` giriş yardımcıları

**Interfaces:**
- Consumes: seed hesapları (demo-mudur / demo-ogretmen / demo-veli @ornek.local ·
  DemoOkul2026!) + tüm D3 yüzeyleri.

- [ ] **Adım 1: Senaryo 1 — mazeret uçtan uca (kabul ölçütü 2)**: veli girer →
  Mazeret Bildir (yarın+2 gün, tür hastalık) → öğretmen girer → /attendance panelinde
  Onayla → yoklamada günler `excused` görünür → veli kartında approved rozeti.
- [ ] **Adım 2: Senaryo 2 — ilaç + gelişim (ölçüt 3-4)**: öğretmen ilaç kaydeder →
  veli kartında görür; öğretmen gelişim taslağı kaydeder → veli GÖRMEZ (kart boş) →
  yayınlar → veli görür.
- [ ] **Adım 3: Senaryo 3 — izolasyon (ölçüt 1/3)**: org-B kullanıcısı hiçbir D3
  yüzeyinde org-A verisi göremez (UI + REST `select` çağrısı 0 satır — iletisim.spec
  kalıbı).
- [ ] **Adım 4: Tam koşu** — `npx playwright test --config=e2e/playwright.config.ts`
  TÜM spec'ler yeşil (Realtime flake'inde bir yeniden-koşu hakkı). Süreler rapora.
- [ ] **Adım 5: Commit** — `test(e2e): sağlık/kayıt uçtan uca — mazeret onayı +
  ilaç/gelişim + org izolasyonu`

### Görev 20: Doküman senkronu + tam kapı

**Files:**
- Modify: `teknik-mimari.md` (§7.2c 8 anahtar · §7.3 altı tablo "D3'te gerçekleşti" ·
  §8.5 documents bucket'ına child-documents/absence-notices yolları + EF satırı ·
  §9.7 yeni ekran/kart anlatıları · §11.1 `/health`+`/documents` ✅ satırları +
  portal satırları güncelle · §14.3 D3 TAMAMLANDI + kapı sayıları · §19 karar
  satırları: ayrı-sağlık-tablosu göçü · rıza-kapısı fail-closed · mazeret "İlkadım'da
  yoktu" + otomatik-excused kuralı · acil-kişi "İlkadım'da yoktu" + onay zorunluluğu ·
  ilaç değişmezliği · AI agrega-only · tebligat-gerçek/SMS-Yakında) ·
  `legal/aydinlatma.md` (satır 38 sağlık kategorisi fiile döndü — gerekirse ifade
  güncelle; avukat 🔒 notu korunur) · `/dev/showcase` (+D3 parçaları: sağlık vurgu
  span'ları, evrak matris hücresi, durum rozetleri, mazeret formu) · spec'te
  düzeltme birikmişse işle (ledger'a bak)
- Not: `.superpowers/sdd/...` (yerel SDD defteri — repoya dahil değildir) ledger'ındaki deferred/karar satırları bu görevin
  girdisidir.

- [ ] **Adım 1: teknik-mimari + aydınlatma + showcase** — mevcut bölüm üsluplarıyla;
  davranış değişikliği YOK.
- [ ] **Adım 2: TAM KAPI** — apps/web: `npm run test` + `npm run build` +
  `npm run check:bundle` + `npm run check:headers`; kökten `npx supabase db reset` +
  `npx supabase test db` TAMAMI; `npx playwright test` TAMAMI. Sayılar rapora.
- [ ] **Adım 3: Commit** — `docs(mimari): Dalga 3 senkronu — sağlık göçü, altı tablo,
  rıza kapısı, §11/§14/§19 güncellemeleri`

---

## Görev sırası ve bağımlılıklar

- Sağlık dikeyi: G1 → G2 → G3 → G4 (G3, G2'nin RPC'lerine; G4, G3'ün api'sine bağlı).
- İlaç: G5 → G6 → G7 (G5, G2'nin rıza ifadesini kopyalar — G2 sonrası).
- Gelişim: G8 → G9 → G10 → G11 (G9, G8'in stats RPC'sine bağlı).
- Evrak: G12 → G13 → G14.
- Mazeret: G15 (G13'ün yol şemasına referans verir — G13 sonrası) → G16.
- Kişiler: G17 → G18 (bağımsız; G16 sonrası sıra korunur — veli portal kart sırası).
- Kapanış: G19 (tümü) → G20.
- Kesin sıra: 1→2→3→4→5→6→7→8→9→10→11→12→13→14→15→16→17→18→19→20.
