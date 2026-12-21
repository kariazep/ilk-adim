# Y0 — Hazırlık: uygulama planı

> **For agentic workers:** Bu plan CLAUDE.md "Orkestrasyon" bölümüne göre yürütülür. Y0'da Sonnet koşusu YOKTUR: görevler
> Fable'ın belge/araç görevleri (CLAUDE.md "Fable … commit atar"; önceki örnek: G117 planında §16/§19 ve kapanış raporu
> Fable'ındı) ve 🔒 kullanıcı adımlarıdır. Adımlar `- [ ]` ile izlenir.

**Goal:** Geçişin kararlarını canlı belgelere işlemek, canlı siteyi ve Supabase prod'u kapatma adımlarını kullanıcıya
hazırlamak, Y2–Y5'in gövde kaynağı olacak katalog dökümünü almak, G117'yi kapatmak ve Y2'yi başlatılabilir kılmak.

**Architecture:** Beş Fable görevi (her biri kendi commit'i) + bir 🔒 kullanıcı kontrol listesi. Hiçbir ürün kodu, test ya
da migration değişmez; yalnız `teknik-mimari.md`, CLAUDE.md, `docs/` ve `.claude/araclar/` (Fable aracı).

**Tech Stack:** git, Node 24 (`.claude/araclar/*.mjs`), Docker'lı yerel Supabase yığını (`npx -y supabase@2.122.0`,
`docker exec supabase_db_anaokulu psql -U postgres` salt okunur), GitHub arayüzü (🔒).

**Spec:** `docs/superpowers/specs/2026-11-08-yerel-windows-gecisi-design.md` §10 (K-YW-14 kapatma), §11 (belgeler ve
süreç), §14 Y0 satırı; yol haritası `docs/superpowers/plans/2026-11-11-yerel-windows-gecisi-ana-yol-haritasi.md`.

## Global Constraints

- Fable depo dosyalarını Edit ile düzenler (önce Read); büyük yeni dosyalar Write ile (Bash heredoc 25 KB üstünde düşer,
  ters bölüyü yutar — hafıza `bash-araci-heredoc-siniri`).
- `teknik-mimari.md`, CLAUDE.md canlı belgedir: satır numaralı atıf yasak (bekçi `apps/web/tests/satir-atif-bekcisi.test.ts`
  belge modunda ölçer); markdown tablo hücresinde kod aralığındaki dikey çizgi `\|`.
- Commit tipleri yalnız `docs|chore`; trailer `Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>`; `teknik-mimari.md`
  her davranış kararı için §19 satırı taşır.
- Canlı veritabanına yazılmaz; `supabase db push`/`link` yok; katalog dökümü yerel yığından (`db reset` sonrası) alınır.
- Yeni migration damgası kuralı bu aşamada kullanılmaz (migration yok).
- 🔒 adımları yalnız kullanıcı uygular; Fable komut/arayüz yolunu yazar, sonucu kullanıcının bildirdiği değerle kaydeder.

## Review Focus

1. **Zamanlanmış iş `main`'den koşmaya devam eder** (`trial-emails.yml` `schedule: '15 5 * * *'` `main`'deki dosyadan; `dev`'de
   silmek durdurmaz) → Görev 3 kontrol listesi: GitHub arayüzünde "Disable workflow" + sonraki gün Actions sekmesinde koşu
   olmadığı doğrulanır.
2. **`main`'e yanlışlıkla birleştirme canlıya dağıtır** (`saas-deploy.yml` `push: branches: [main]`) → Görev 2 CLAUDE.md
   geçiş bloğu "teslime dek `main`'e birleştirme yok"; Görev 3 adım 1 iş akışını da kapatır.
3. **Katalog dökümü yerelde eksik kalır** (yerel yığın `db reset` yapılmadan dökülür, eski gövde kalır) → Görev 4: dökümden
   önce `db reset`; sayım kilidi 303 işlev / 90 tablo / 270 politika / 184 tetikleyici (deneme D2/D4a paritesi).
4. **Bekçi kırmızısı** (canlı belgeye satır numaralı atıf yazılır) → her belge görevi `satir-atif-bekcisi` koşusuyla kapanır.
5. **Y2 erken başlar** (prod gizlileri silinmeden Actions'ta `db push` koşabilir) → Y2'nin başlangıç kapısı: Görev 3 adım 1
   ve 2 kullanıcı tarafından "yapıldı" diye bildirilmiş.

---

### Görev 1: Yol haritası ve aşama planları (bu belgeler)

**Files:**
- Create: `docs/superpowers/plans/2026-11-11-yerel-windows-gecisi-ana-yol-haritasi.md`
- Create: `docs/superpowers/plans/2026-11-11-y0-hazirlik-plani.md`
- Create: `docs/superpowers/plans/2026-11-11-y2-abonelik-sokumu-plani.md`

- [ ] **Adım 1:** Üç belge `writing-plans` ile yazılır; öz-denetim (kapsam, adım, ad tutarlılığı, Review Focus, oran).
- [ ] **Adım 2:** Kullanıcı onayı (AskUserQuestion): yol haritası + Y0 + Y2; Y2 silme listesi (§4) ayrıca gösterilir.
- [ ] **Adım 3:** Commit: `docs(gecis): yerel Windows geçişi ana yol haritası (Y0–Y10) + Y0 hazırlık ve Y2 abonelik sökümü planları`.

Kabul: üç dosya depoda; `git status --porcelain` boş; kullanıcı onayı hafızada (`yerel-windows-gecisi`).

### Görev 2: Kararlar canlı belgelere — `teknik-mimari.md` §19 + §1 + §0, CLAUDE.md geçiş bloğu

**Files:**
- Modify: `teknik-mimari.md` — `## 0. Bu Doküman Nasıl Kullanılır` (geçiş notu), `## 1. Aşama Sırası — Üstten Görünüm`
  (10. satır + yeni tablo), `## 19. Karar Kaydı` (yeni satır)
- Modify: `CLAUDE.md` — `## Ürün` bölümünün hemen altına `## GEÇİŞ — yerel Windows uygulaması (2026-11-11 → teslim)` bloğu
- Test: `apps/web/tests/satir-atif-bekcisi.test.ts` (belge modu)

**Interfaces:** Üretir: §19 satırı `| 2026-11-11 | **Yerel Windows geçişi — KARAR (K-YW-1…54)** … |` (tasarım belgesi yolu,
yol haritası yolu, Y0–Y10 başlıkları, K-YW-14/16/43/48/50/51/52/53 tek cümle; K-YW-53 "hukukçuya gidilmez — risk kaydı
tasarım §8" açıkça); §1 tablosunda 10. satır `⬜ AÇIK` →
`❌ KAPANDI — K-05 (a): yalnız kendi okul (2026-11-11)`; §1 altına ikinci tablo "Yerel Windows geçişi (Y0–Y10)" (kolonlar:
Aşama · Çıktı · Kabul kapısı · Durum); §0'a tek paragraf "2026-11-11'den itibaren bu belge geçiş süresince aşama aşama
yeniden yazılır (K-YW-49); web dönemi bölümleri yeniden yazılana dek tarihçedir". CLAUDE.md bloğu (≤ 15 satır): tasarım
belgesi + yol haritası yolları; teslime dek `main`'e birleştirme YOK (yayım hattı K-YW-52); hukuki metin değişikliği
kullanıcı onayı (K-YW-53); gerçek veri ev bilgisayarında yalnız acil durum kipi + Claude oturumu kapalı (K-YW-51); web
bağımlılıkları dondurulur (K-YW-12); kural değişikliği takvimi (G105 Y2'de, G91/G110 Y3'te, "4 durum" Y4'te kalkar);
"Bu Projeye Özel" uygulama adının teslimde "İLK ADIM" olacağı notu.

- [ ] **Adım 1:** Taban ölçümü: `cd apps/web && npx vitest run tests/satir-atif-bekcisi.test.ts` → PASS (3 mod, eşik 0).
- [ ] **Adım 2:** `teknik-mimari.md` üç düzenleme (Edit; §19 satırı listenin sonuna, tarih sırası).
- [ ] **Adım 3:** CLAUDE.md geçiş bloğu (Edit).
- [ ] **Adım 4:** Doğrulama: `grep -c "K-YW-1…54" teknik-mimari.md` ≥ 1; `grep -c "Yerel Windows geçişi (Y0–Y10)" teknik-mimari.md`
  = 1; `grep -c "KAPANDI — K-05" teknik-mimari.md` = 1; `grep -c "## GEÇİŞ" CLAUDE.md` = 1; Adım 1 komutu yeniden → PASS.
- [ ] **Adım 5:** Commit: `docs(gecis): yerel Windows geçişi kararları teknik-mimari §19/§1/§0 ve CLAUDE.md geçiş bloğuna (K-YW-1…54)`.

### Görev 3: Canlı kapatma 🔒 kontrol listesi (K-YW-14)

**Files:**
- Create: `docs/superpowers/checklists/2026-11-12-y0-canli-kapatma-kullanici-adimlari.md`

**Interfaces:** Üretir: numaralı 🔒 adımlar, her biri "nerede (arayüz yolu) · ne yapılır · nasıl doğrulanır · Fable'a ne
bildirilir" dörtlüsüyle:
1. GitHub → Actions → `saas-deploy.yml` ve `trial-emails.yml` → "⋯" → **Disable workflow**; Settings → Secrets and variables →
   Actions → prod'a dağıtım ve deneme e-postası için kullanılan gizliler ve değişkenler silinir (adları Adım 1'de
   `saas-deploy.yml` ve `trial-emails.yml` atıflarından ölçülür; CI'nin yerel yığın için kullandığı gizliler KALIR — liste
   `saas-ci.yml`/`saas-e2e.yml` atıflarından çıkarılır);
   doğrulama: ertesi gün Actions'ta zamanlanmış koşu yok.
2. Supabase → `anaokulu-prod` → Database → Backups → son yedek indirilir (ya da Fable'ın verdiği
   `npx -y supabase@2.122.0 db dump --linked -f …` komutu, 🔒 parola kullanıcıda); dosya ev bilgisayarında iki ayrı yerde;
   bildirilen: dosya boyutu ve tarih.
3. Netlify → `ilkadimportal` sitesi → Site configuration → **Stop builds** ve Deploys → "Unpublish"; 30 gün sonra silme
   hatırlatması (hafıza `hatirlatmalar`); eski `ilkadim.netlify.app` ve Firebase projesi aynı adımda (bekleyen 🔒).
4. Supabase → `anaokulu-prod` **Pause** (sonra `anaokulu-dev`); silme Y10'da.
5. Anahtar iptalleri: Sentry (proje + hesap, K-YW-50), Cloudflare Turnstile widget'ı, Google Cloud OAuth istemcileri,
   Gemini API anahtarı, Netgsm (varsa), Resend (varsa); GitHub gizlileri adım 1'de.
Y2 başlangıç kapısı: adım 1 ve 2 "yapıldı". Adım 3–5 Y0 içinde başlar, en geç Y8'e kadar biter (Fable kararı; canlı veri
uydurma olduğundan risk yalnız maliyet/hesap karmaşası).

- [ ] **Adım 1:** `.github/workflows/saas-ci.yml`, `saas-deploy.yml`, `saas-e2e.yml`, `trial-emails.yml` içindeki
  `secrets.`/`vars.` atıfları listelenir (`grep -ohE '(secrets|vars)\.[A-Z0-9_]+' .github/workflows/*.yml | sort -u`) ve
  listeye "SİL / KALIR" olarak yazılır.
- [ ] **Adım 2:** Kontrol listesi Write ile yazılır; CRLF yok (`tr -cd '\r' | wc -c` = 0).
- [ ] **Adım 3:** Commit: `docs(gecis): Y0 canlı site ve Supabase prod kapatma kullanıcı adımları (K-YW-14)`.
- [ ] **Adım 4 (🔒 kullanıcı):** adımlar uygulanır; sonuçlar Fable'a bildirilir; Fable kontrol listesine "yapıldı (tarih)"
  işler (ayrı `docs` commit'i) ve hafızaya yazar.

### Görev 4: Katalog dökümü (Y2–Y5 gövde kaynağı)

**Files:**
- Create: `.claude/araclar/katalog-dok.mjs` (Fable aracı; `docker exec -i supabase_db_anaokulu psql -U postgres -At` ile
  salt okunur; SQL stdin'den)
- Create: `docs/superpowers/specs/2026-11-12-y0-katalog-dokumu/fonksiyonlar.sql` (`public` şemasındaki tüm işlevlerin
  `pg_get_functiondef` çıktısı, ad sırasıyla, her biri `-- ==== <ad>(<imza>)` başlığıyla)
- Create: `docs/superpowers/specs/2026-11-12-y0-katalog-dokumu/sayim.md` (tablo/işlev/politika/tetikleyici sayımı, abonelik
  ölçümleri — Y2 planındaki sayılar — ve dökümün alındığı migration damgası)

**Interfaces:** Üretir: Y2–Y5 kartlarının "gövde kaynağı" atfı `docs/superpowers/specs/2026-11-12-y0-katalog-dokumu/fonksiyonlar.sql`
(Sonnet gövdeyi buradan ya da yerel katalogdan alır; ikisi aynıdır — kabul ölçütü).

- [ ] **Adım 1:** Yerel yığın: `npx -y supabase@2.122.0 status` (çalışmıyorsa `start`); `npx -y supabase@2.122.0 db reset`
  (tohum dahil); son damga `20261020130000` olduğu `supabase_migrations.schema_migrations`'tan okunur.
- [ ] **Adım 2:** Araç yazılır ve koşulur: `node .claude/araclar/katalog-dok.mjs`; çıktı dosyaları yazılır.
- [ ] **Adım 3:** Sayım kilidi: `sayim.md`'de işlev 303, tablo 90 (`public`), politika 270, tetikleyici 184 (deneme D2/D4a
  parite değerleri); farklıysa neden yazılır. Abonelik ölçümleri (Y2 planı §"Ölçülen olgular") aynı dosyaya.
- [ ] **Adım 4:** `fonksiyonlar.sql` boyutu kaydedilir (`wc -c`); dosya `supabase/` dışında olduğundan migration/pgTAP
  bekçileri taramaz; `satir-atif-bekcisi` belge modunda `docs/superpowers/specs` tarihli olduğundan ölçmez (doğrulama: bekçi
  PASS).
- [ ] **Adım 5:** Commit: `docs(gecis): Y0 katalog dökümü — 303 işlev gövdesi ve sayımlar (Y2–Y5 gövde kaynağı)`.

### Görev 5: G117 kapanış raporu (K-YW-12)

**Files:**
- Create: `docs/audit/117-g116-acik-kalemler.md` (biçim: `docs/audit/116-bagimlilik-yukseltme.md`)
- Modify: `teknik-mimari.md` `## 19. Karar Kaydı` (G117 kapanış satırı: Koşu 1 kapandı, Koşu 2 eritildi K-YW-12)
- Hafıza: `hatirlatmalar` G117 satırı kapanır; `g117-acik-kalemler` kapanış.

- [ ] **Adım 1:** Rapor: kararlar K-G117-1…9, Koşu 1 sonuçları (`8cadafb8`, `f7e62f63`, `88f50afa`; react grubu 281,81 →
  272,52 KB; `tsconfig.node.json`; restore.md pinleri), Koşu 2'nin K-YW-12 ile geçişe eritilmesi (web paketleri dondurulur;
  masaüstü paketleri Y6, kalan Y7), açık kalem kalmadığı.
- [ ] **Adım 2:** §19 satırı; `satir-atif-bekcisi` PASS.
- [ ] **Adım 3:** Commit: `docs(g117): G116 açık kalemleri kapanış raporu — Koşu 2 yerel Windows geçişine eritildi (K-YW-12)`.

### Y0 kapanışı (Fable)

- [ ] Görev 3 adım 1–2 kullanıcı bildirimi alındı (Y2 kapısı).
- [ ] Yol haritası §6 ilerleme satırı güncellendi (Y0 kapandı, koşu 0).
- [ ] `dev`'e toplu push (aşama kapanışı; CLAUDE.md kuralı) — `git push origin dev`; CI (`saas-ci.yml`) yeşil beklenir
  (`gh run watch`); `saas-deploy.yml` kapalı olduğundan dağıtım yok.
- [ ] Hafıza: `yerel-windows-gecisi` Y0 kapanış kaydı; `MEMORY.md` indeks satırı.
