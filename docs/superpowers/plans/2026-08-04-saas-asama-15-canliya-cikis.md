# Aşama 15 — Hafta 18 Canlıya Çıkış Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Hafta 18'i spec'e göre kapatmak — göç iptalinin dokümana işlenmesi (repo işi, şimdi) + deploy-günü runbook'u (Netlify kredisi gelince) + kapanış commit'i.

**Architecture:** Görev 1 salt-doküman revizyonudur (teknik-mimari.md §20/§19/§14 — spec'teki dört kullanıcı kararının tek-doğru-kaynağa işlenmesi). Görev 2 kod üretmeyen operasyonel runbook'tur; kontrolör + kullanıcı birlikte yürütür, subagent DISPATCH EDİLMEZ. Görev 3 deploy sonrası kapanış dokümantasyonudur.

**Tech Stack:** Markdown (teknik-mimari.md) · gh CLI · Supabase/Netlify/Cloudflare panelleri (🔒 kullanıcı).

## Global Constraints

- Spec bağlayıcı: `docs/superpowers/specs/2026-08-04-hafta18-canliya-cikis-design.md` — dört kullanıcı kararı (temiz başlangıç/göç iptali · fotoğraflar taşınmaz · personel davetle · hacim ≈ boş) AYNEN işlenir, yumuşatılmaz.
- İsimli veritabanı adı HARFİYEN: `ai-studio-anaokulukaytveku-f012c523-bca8-4f38-b7b2-dd94cbac7640` (isimsiz export sessizce boş döner — bu uyarı dokümanda KALIR).
- Söküm ölçütü HARFİYEN: "canlıda 2 hafta sorunsuz kullanım + Firestore export arşivi alınmış" (eski "30 gün sonra" ifadesi kalkar).
- Görev 1 YALNIZ `teknik-mimari.md` dosyasına dokunur; kod/test/config değişikliği YOK.
- Commit'ler Türkçe Conventional (`docs` tipi) + trailer `Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>`. Push YOK (toplu-push politikası — push yalnız Görev 2 adım 1'de, kullanıcı onaylı).
- `firebase-guard.test.ts` kalıcı denetim notu ve `[auth.third_party.firebase]` şablon-notu §20'de KORUNUR (silinmez).
- Prod Supabase project ref: `xynjhmbloskdjfkeefjc` · canlı site: `https://anaokulu-yonetim.netlify.app` · eski canlı: ilkadim.netlify.app (DOKUNULMAZ).

---

### Görev 1: teknik-mimari.md revizyonu — göç iptali (§20) + karar satırları (§19) + W18 satırı (§14)

**Files:**
- Modify: `teknik-mimari.md:2095` (W18 satırı)
- Modify: `teknik-mimari.md:2325` sonrası (§19 tabloya 3 satır ekleme)
- Modify: `teknik-mimari.md:2339-2364` (§20 göç planı bloğu + Firebase söküm maddesi)

**Interfaces:**
- Consumes: spec `docs/superpowers/specs/2026-08-04-hafta18-canliya-cikis-design.md` (yalnız çapraz-kontrol; metinler aşağıda verbatim).
- Produces: Görev 3'ün "W18 TAMAMLANDI" işaretini ekleyeceği revize W18 satırı.

- [ ] **Step 1: §14 W18 satırını değiştir**

`teknik-mimari.md` satır 2095'teki `| **18** | ...` satırının TAMAMINI şu tek satırla değiştir:

```markdown
| **18** | **Kendi okulda canlı (REVİZYON 2026-08-04 — veri göçü İPTAL, "temiz başlangıç" §20):** 🔒 Firestore tam export (sigorta) → 🔒 Netlify kredisi → dev→main → saas-ci + saas-deploy → duman testi → 🔒 panel adımları (Site URL/Redirect, Turnstile zorlaması, uptime, PITR, `emails/` panele, Sentry ilk-event) → okul verisi üretim akışlarıyla elle kurulum | Canlı sitede gerçek okul kurulu; §14.2'nin 2 haftalık saati işliyor |
```

- [ ] **Step 2: §19 tabloya 3 karar satırı ekle**

Satır 2325'teki (`| 2026-08-04 | **AI asistan: akışsız...`) satırın HEMEN ALTINA şu üç satırı ekle:

```markdown
| 2026-08-04 | **Hafta 18 veri göçü TAMAMEN İPTAL — "temiz başlangıç"** (§20 revize; kullanıcı kararı): geçmiş işlem verisi (yoklama/rapor/aidat/kura/mesajlaşma/medya) TAŞINMAZ, göç scripti YAZILMAZ; okul verisi canlıda üretim akışlarıyla sıfırdan kurulur. Sigorta: cutover öncesi 🔒 Firestore TAM export arşivi (isimli veritabanı AÇIKÇA seçilerek) | Eski uygulamanın gerçek hacmi neredeyse boş/demo (kullanıcı beyanı 2026-08-04); YAGNI — script+dry-run+doğrulama maliyeti taşınacak veri değerini kat kat aşıyor. Yan fayda: tüm üretim yolları ilk günden gerçek kullanımla doğrulanır. "Sessiz veri kaybı YASAK" ilkesi export arşiviyle karşılanır — taşımama kararı sessiz değil, belgeli üründür |
| 2026-08-04 | **Fotoğraflar ve kullanıcı hesapları da taşınmaz** — Storage göçü YOK; personel canlıda DAVET akışıyla kurulur (Firebase UID → auth.users eşleme scripti YOK) | Temiz-başlangıç kararının devamı; davet akışı Aşama 7'den beri üretimde kanıtlı, eşleme scripti sıfır kullanıcı için ölü maliyet |
| 2026-08-04 | **Legacy söküm ölçütü REVİZE:** "30 gün sonra kapatma kararı" → **"canlıda 2 hafta sorunsuz kullanım + Firestore export arşivi alınmış"** — sağlanınca Firebase tam söküm PR'ı + ilkadim.netlify.app kapatma kararı AYRI iş olarak açılır | Göç scripti iptal olunca söküm artık Firestore erişimine muhtaç değil ("daha erken sökülemez" gerekçesi düştü); ölçüt §14.2'nin 2 haftalık başarı ölçütüne hizalandı |
```

- [ ] **Step 3: §20 göç bloğunu değiştir**

Satır 2339'da başlayan `- **Hafta 18 — göç planı (REVİZYON 2026-08-02: v2.1 §24'ten alınan 7 adımlı disiplin):**` maddesini (7 numaralı alt adımıyla birlikte, satır 2339-2353) şu blokla değiştir:

```markdown
- **Hafta 18 — REVİZYON 2026-08-04 (kullanıcı kararı): veri göçü İPTAL — "temiz başlangıç".**
  Eski uygulamanın gerçek hacmi neredeyse boş/demo olduğundan önceki 7 adımlı göç planı
  (envanter → auth eşleme → dry-run scripti → dosyalar → doğrulama → cutover → legacy)
  YÜRÜTÜLMEZ; göç scripti yazılmaz. Spec:
  `docs/superpowers/specs/2026-08-04-hafta18-canliya-cikis-design.md`.
  - **Taşınmayanlar:** geçmiş işlem verisi (yoklama/rapor/aidat/kura/mesajlaşma/medya),
    fotoğraflar (Storage), kullanıcı hesapları. Personel canlıda DAVET akışıyla; okul
    verisi üretim akışlarıyla sıfırdan kurulur (kayıt → onboarding → sınıflar →
    personel davetleri → çocuk/veli girişleri).
  - **Sigorta ("sessiz veri kaybı YASAK" ilkesi):** cutover öncesi 🔒 Firestore TAM
    export (Firebase Console → Firestore → İçe/Dışa Aktar, ya da `gcloud firestore
    export`); isimli veritabanı
    `ai-studio-anaokulukaytveku-f012c523-bca8-4f38-b7b2-dd94cbac7640` AÇIKÇA seçilir —
    varsayılan `(default)` veritabanı BOŞ olduğundan isimsiz export sessizce boş döner.
    Export çıktısı kalıcı arşivdir.
  - **Arşiv-bilgisi** (2026-08-04 envanteri — ileride export'u okumak gerekirse):
    24 rules-tanımlı + 3 tanımsız koleksiyon; düz koleksiyonlar `tenantId` alanıyla;
    TCKN alanları AES-şifreli + HMAC kör-indeksli (anahtarlar eski uygulamanın sunucu
    env'inde); çift auth katmanı (BFF PBKDF2 + Firebase Auth türetilmiş şifre).
  - **Cutover sonrası:** eski uygulama fiilen salt-okunur sayılır (yeni veri girişi
    yapılmaz — kullanıcı disiplini; teknik kilit YOK, YAGNI).
```

- [ ] **Step 4: Firebase söküm maddesini revize et**

Hemen altındaki `- (REVİZYON 2026-07-29 — kullanıcı kararı) **Firebase tam sökümü Hafta-18'e planlandı:**` maddesinde (satır 2354-2363) YALNIZ şu iki değişikliği yap (firebase-guard ve config.toml notları AYNEN kalır):

1. `**Firebase tam sökümü Hafta-18'e planlandı:**` → `**Firebase tam sökümü (REVİZYON 2026-08-04 — ölçüte bağlandı):**`
2. `veri göçü DOĞRULANDIKTAN sonra tek seferde sökülür (göç scripti Firestore erişimine muhtaç olduğundan daha erken sökülemez).` → `**"canlıda 2 hafta sorunsuz kullanım + Firestore export arşivi alınmış" ölçütü sağlandıktan sonra** ayrı bir söküm PR'ı ile tek seferde sökülür (göç scripti iptal edildiğinden Firestore erişimi engeli kalmadı; ilkadim.netlify.app kapatma kararı aynı PR sürecinde verilir).`

- [ ] **Step 5: Doğrulama**

Şu komutların hepsi beklenen sonucu vermeli:

```bash
# Yeni içerik yerinde (her biri en az 1 eşleşme):
grep -n 'temiz başlangıç' teknik-mimari.md
grep -n 'ai-studio-anaokulukaytveku-f012c523' teknik-mimari.md
grep -n 'canlıda 2 hafta sorunsuz kullanım' teknik-mimari.md
# Eski içerik kalktı (0 eşleşme):
grep -n '7 adımlı disiplin' teknik-mimari.md
grep -n '30 gün sonra' teknik-mimari.md
grep -n 'dry-run + kaynak/hedef satır sayımı' teknik-mimari.md
# Korunanlar duruyor (her biri en az 1 eşleşme):
grep -n 'firebase-guard.test.ts' teknik-mimari.md
grep -n 'auth.third_party.firebase' teknik-mimari.md
```

Ayrıca §14 tablosunun (satır ~2095) hâlâ geçerli Markdown tablo satırı olduğunu (satır `|` ile başlayıp bitiyor) gözle doğrula.

- [ ] **Step 6: Commit**

```bash
git add teknik-mimari.md
git commit -m "docs(mimari): Hafta 18 revizyonu — göç iptali (temiz başlangıç), export sigortası, söküm ölçütü

§20 7-adımlı göç planı yerine 2026-08-04 temiz-başlangıç kararı + Firestore
export sigortası (isimli veritabanı uyarısıyla) + arşiv-bilgisi; §19'a üç
karar satırı; §14 W18 satırı deploy-günü akışına göre yeniden yazıldı;
Firebase söküm ölçütü '2 hafta canlı + export arşivi'ne bağlandı.

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---

### Görev 2: Deploy günü runbook'u (🔒 Netlify kredisi gelince — kontrolör + kullanıcı, subagent YOK)

**Files:** — (repo dosyası değişmez; tamamı operasyon)

**Interfaces:**
- Consumes: dev=2ff5a33 (Aşama 14 dahil tüm kod zaten dev'de — deploy için Görev 1'in dokümanları GEREKMEZ).
- Produces: canlı site + tamamlanmış panel adımları → Görev 3'ün kapanış girdisi.

- [ ] **Step 1: 🔒 Firestore tam export (rehberli):** Firebase Console → Firestore → İçe/Dışa Aktar → TÜM koleksiyonlar → hedef bucket; veritabanı seçiminde `ai-studio-anaokulukaytveku-f012c523-bca8-4f38-b7b2-dd94cbac7640` AÇIKÇA seçili olduğunu ekranda doğrulat. Export bitince çıktı yolunu not al (kalıcı arşiv).
- [ ] **Step 2: dev→main PR (merge commit, squash DEĞİL):** `gh pr create --base main --head dev --title "MVP canlıya çıkış — dev→main"` → kullanıcı onayı → `gh pr merge <no> --merge`. (Politika: main-merge YALNIZ kullanıcı onayıyla.)
- [ ] **Step 3: Actions izle:** `gh run list --branch main --limit 5` → saas-ci + saas-deploy ikisi de yeşil. saas-deploy içinde: build (VITE_* repo Variables'tan) → `supabase db push` (Aşama 13-14 migration'ları prod'a) → `functions deploy` → Netlify yayını.
- [ ] **Step 4: Duman testi:** `https://anaokulu-yonetim.netlify.app` açılıyor · kayıt/giriş çalışıyor · `curl https://xynjhmbloskdjfkeefjc.supabase.co/functions/v1/health` → `{"ok":true}`.
- [ ] **Step 5: 🔒 Panel adımları (rehberli, bu sırayla):** (a) Supabase Auth → Site URL `https://anaokulu-yonetim.netlify.app` + Redirect URLs (`http://localhost:5173/**`, `https://anaokulu-yonetim.netlify.app/**`); (b) Turnstile zorlaması (Bot & Abuse Protection → Cloudflare Turnstile; secret key kullanıcıda); (c) uptime izleyici (app URL + health ucu; aralık ≥5 dk; "429≠down" notu); (d) PITR aç; (e) `emails/` şablonlarını panele kopyala (emails/README.md talimatı); (f) Sentry ilk-event + sourcemap doğrulaması.
- [ ] **Step 6: 🔒 Gerçek okul kurulumu (kullanıcı):** kayıt → onboarding → sınıflar → personel davetleri → çocuk/veli girişleri. §14.2'nin 2 haftalık saati başlar.

---

### Görev 3: Deploy-günü kapanış commit'i + aşama kapanışı

**Files:**
- Modify: `teknik-mimari.md` (§14 W18 satırı sonuna TAMAMLANDI işareti; §8.3 durum notları)

**Interfaces:**
- Consumes: Görev 2'nin fiilî sonuçları (deploy tarihi, panelde yapılan ayarlar).

- [ ] **Step 1: §14 W18 satırına işaret ekle:** Görev 1'in yazdığı W18 satırındaki ilk hücrenin sonuna ` — **TAMAMLANDI <deploy tarihi> (Aşama 15)**` ekle (tarih fiilî deploy günü).
- [ ] **Step 2: §8.3 durum notu:** satır 1141'deki Turnstile bloğunun sonundaki `**🔒 bekliyor:** ...` cümlesini `**TAMAMLANDI <deploy tarihi>:** Turnstile Supabase Auth panelinde zorunlu kılındı (gerçek site-key/secret çifti panelde); Site URL + Redirect URLs canlı domain'le ayarlandı.` ile değiştir.
- [ ] **Step 3: Commit:**

```bash
git add teknik-mimari.md
git commit -m "docs(mimari): W18 TAMAMLANDI — canlıya çıkış + §8.3 panel durum notları

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

- [ ] **Step 4: Aşama kapanışı:** `feat/asama-15` push + `dev`'e PR (squash) — kullanıcıya bildir; hafıza güncellemesi (aşama-15 kapanış notu + bekleyen-actions kuyruğundan tamamlananların düşülmesi). 2 haftalık ölçüt saati ve söküm-PR bekleyişi hafızaya işlenir.
